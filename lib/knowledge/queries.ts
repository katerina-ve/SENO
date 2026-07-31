import "server-only";

import { and, desc, eq, sql, type SQL } from "drizzle-orm";

import { getDb } from "@/lib/db";
import {
  knowledgeChunks,
  knowledgeDocuments,
  type KnowledgeDocument,
} from "@/lib/db/schema";
import type { KnowledgeDocType } from "@/shared/constants";

export type KnowledgeFilters = {
  query?: string;
  type?: KnowledgeDocType;
  tag?: string;
};

export type DocumentListItem = KnowledgeDocument;

export type ChunkSearchHit = {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  documentType: KnowledgeDocType;
  chunkIndex: number;
  /** Фрагмент с подсветкой совпадений (<mark>) — экранирован на сервере */
  highlight: string;
  rank: number;
};

/*
  Полнотекстовый поиск — PostgreSQL FTS с русской конфигурацией.
  Векторные embeddings — вторая очередь (ARCHITECTURE.md, раздел 5).
*/
const RU = sql`'russian'`;

/** Список документов бренда с фильтрами по типу и тегу. */
export async function listDocuments(
  brandId: string,
  filters: KnowledgeFilters = {}
): Promise<DocumentListItem[] | null> {
  try {
    const db = getDb();
    const conditions: SQL[] = [eq(knowledgeDocuments.brandId, brandId)];

    if (filters.type) {
      conditions.push(eq(knowledgeDocuments.type, filters.type));
    }
    if (filters.tag) {
      conditions.push(
        sql`${knowledgeDocuments.tags} @> ${JSON.stringify([filters.tag])}::jsonb`
      );
    }
    if (filters.query?.trim()) {
      const q = filters.query.trim();
      conditions.push(
        sql`(
          to_tsvector(${RU}, coalesce(${knowledgeDocuments.title}, '') || ' ' || coalesce(${knowledgeDocuments.parsedText}, ''))
            @@ plainto_tsquery(${RU}, ${q})
          or ${knowledgeDocuments.title} ilike ${"%" + q + "%"}
        )`
      );
    }

    return await db
      .select()
      .from(knowledgeDocuments)
      .where(and(...conditions))
      .orderBy(desc(knowledgeDocuments.createdAt));
  } catch (error) {
    console.error("База знаний: не удалось загрузить документы:", error);
    return null;
  }
}

/** Поиск по фрагментам — то, что затем попадёт в AI-контекст. */
export async function searchChunks(
  brandId: string,
  query: string,
  limit = 20
): Promise<ChunkSearchHit[] | null> {
  const q = query.trim();
  if (!q) return [];

  try {
    const db = getDb();
    const rows = await db
      .select({
        chunkId: knowledgeChunks.id,
        documentId: knowledgeChunks.documentId,
        documentTitle: knowledgeDocuments.title,
        documentType: knowledgeDocuments.type,
        chunkIndex: knowledgeChunks.chunkIndex,
        highlight: sql<string>`ts_headline(
          ${RU},
          ${knowledgeChunks.chunkText},
          plainto_tsquery(${RU}, ${q}),
          'StartSel=<mark>, StopSel=</mark>, MaxFragments=2, MinWords=12, MaxWords=32, FragmentDelimiter=" … "'
        )`,
        rank: sql<number>`ts_rank(
          to_tsvector(${RU}, ${knowledgeChunks.chunkText}),
          plainto_tsquery(${RU}, ${q})
        )`,
      })
      .from(knowledgeChunks)
      .innerJoin(
        knowledgeDocuments,
        eq(knowledgeChunks.documentId, knowledgeDocuments.id)
      )
      .where(
        and(
          eq(knowledgeChunks.brandId, brandId),
          sql`to_tsvector(${RU}, ${knowledgeChunks.chunkText}) @@ plainto_tsquery(${RU}, ${q})`
        )
      )
      .orderBy(
        desc(
          sql`ts_rank(to_tsvector(${RU}, ${knowledgeChunks.chunkText}), plainto_tsquery(${RU}, ${q}))`
        )
      )
      .limit(limit);

    return rows as ChunkSearchHit[];
  } catch (error) {
    console.error("База знаний: поиск не выполнен:", error);
    return null;
  }
}

/** Все теги бренда для фильтра. */
export async function listTags(brandId: string): Promise<string[]> {
  try {
    const db = getDb();
    const rows = await db.execute<{ tag: string }>(
      sql`select distinct jsonb_array_elements_text(${knowledgeDocuments.tags}) as tag
          from ${knowledgeDocuments}
          where ${knowledgeDocuments.brandId} = ${brandId}
            and ${knowledgeDocuments.tags} is not null
          order by tag`
    );
    return Array.from(rows).map((row) => row.tag);
  } catch (error) {
    console.error("База знаний: не удалось загрузить теги:", error);
    return [];
  }
}

export async function getDocument(
  id: string,
  brandId: string
): Promise<KnowledgeDocument | null> {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(knowledgeDocuments)
      .where(
        and(eq(knowledgeDocuments.id, id), eq(knowledgeDocuments.brandId, brandId))
      )
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error("База знаний: не удалось загрузить документ:", error);
    return null;
  }
}

export async function getDocumentChunks(documentId: string) {
  try {
    const db = getDb();
    return await db
      .select()
      .from(knowledgeChunks)
      .where(eq(knowledgeChunks.documentId, documentId))
      .orderBy(knowledgeChunks.chunkIndex);
  } catch (error) {
    console.error("База знаний: не удалось загрузить фрагменты:", error);
    return [];
  }
}
