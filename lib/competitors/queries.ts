import "server-only";

import { and, asc, desc, eq, sql, type SQL } from "drizzle-orm";

import { getDb } from "@/lib/db";
import {
  competitorAnalyses,
  competitorPosts,
  competitors,
  type Competitor,
  type CompetitorPost,
} from "@/lib/db/schema";
import type { ContentFormat } from "@/shared/constants";

export type CompetitorWithStats = Competitor & {
  postCount: number;
  lastPostDate: string | null;
};

export async function listCompetitors(
  brandId: string
): Promise<CompetitorWithStats[] | null> {
  try {
    const db = getDb();
    const rows = await db
      .select({
        competitor: competitors,
        postCount: sql<number>`count(${competitorPosts.id})`,
        lastPostDate: sql<string | null>`max(${competitorPosts.publicationDate})`,
      })
      .from(competitors)
      .leftJoin(
        competitorPosts,
        eq(competitorPosts.competitorId, competitors.id)
      )
      .where(eq(competitors.brandId, brandId))
      .groupBy(competitors.id)
      .orderBy(asc(competitors.name));

    return rows.map((row) => ({
      ...row.competitor,
      postCount: Number(row.postCount ?? 0),
      lastPostDate: row.lastPostDate,
    }));
  } catch (error) {
    console.error("Конкуренты: не удалось загрузить список:", error);
    return null;
  }
}

export async function getCompetitor(
  id: string,
  brandId: string
): Promise<Competitor | null> {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(competitors)
      .where(and(eq(competitors.id, id), eq(competitors.brandId, brandId)))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error("Конкуренты: не удалось загрузить карточку:", error);
    return null;
  }
}

export type PostFilters = {
  format?: ContentFormat;
  /** Сортировка: по дате или по вовлечённости */
  sort?: "date" | "likes" | "views" | "saves";
};

export async function listPosts(
  competitorId: string,
  filters: PostFilters = {}
): Promise<CompetitorPost[] | null> {
  try {
    const db = getDb();
    const conditions: SQL[] = [eq(competitorPosts.competitorId, competitorId)];
    if (filters.format) {
      conditions.push(eq(competitorPosts.format, filters.format));
    }

    const metric = (key: string) =>
      sql`coalesce((${competitorPosts.metrics} ->> ${key})::numeric, 0)`;

    const order =
      filters.sort === "likes"
        ? desc(metric("likes"))
        : filters.sort === "views"
          ? desc(metric("views"))
          : filters.sort === "saves"
            ? desc(metric("saves"))
            : desc(sql`coalesce(${competitorPosts.publicationDate}, '1970-01-01'::date)`);

    return await db
      .select()
      .from(competitorPosts)
      .where(and(...conditions))
      .orderBy(order);
  } catch (error) {
    console.error("Конкуренты: не удалось загрузить публикации:", error);
    return null;
  }
}

/** Все публикации бренда — вход для AI-анализа. */
export async function listAllPostsForBrand(brandId: string) {
  try {
    const db = getDb();
    return await db
      .select({
        post: competitorPosts,
        competitorId: competitors.id,
        competitorName: competitors.name,
      })
      .from(competitorPosts)
      .innerJoin(competitors, eq(competitorPosts.competitorId, competitors.id))
      .where(eq(competitors.brandId, brandId))
      .orderBy(desc(competitorPosts.publicationDate));
  } catch (error) {
    console.error("Конкуренты: не удалось загрузить публикации бренда:", error);
    return null;
  }
}

export async function getLatestAnalysis(brandId: string) {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(competitorAnalyses)
      .where(eq(competitorAnalyses.brandId, brandId))
      .orderBy(desc(competitorAnalyses.createdAt))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error("Конкуренты: не удалось загрузить отчёт анализа:", error);
    return null;
  }
}

export async function listAnalyses(brandId: string, limit = 10) {
  try {
    const db = getDb();
    return await db
      .select({
        id: competitorAnalyses.id,
        status: competitorAnalyses.status,
        createdAt: competitorAnalyses.createdAt,
        confirmedAt: competitorAnalyses.confirmedAt,
        competitorCount: competitorAnalyses.competitorCount,
        postCount: competitorAnalyses.postCount,
        isDemo: competitorAnalyses.isDemo,
        model: competitorAnalyses.model,
      })
      .from(competitorAnalyses)
      .where(eq(competitorAnalyses.brandId, brandId))
      .orderBy(desc(competitorAnalyses.createdAt))
      .limit(limit);
  } catch (error) {
    console.error("Конкуренты: не удалось загрузить историю анализов:", error);
    return [];
  }
}

export async function getAnalysis(id: string, brandId: string) {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(competitorAnalyses)
      .where(
        and(
          eq(competitorAnalyses.id, id),
          eq(competitorAnalyses.brandId, brandId)
        )
      )
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error("Конкуренты: не удалось загрузить отчёт:", error);
    return null;
  }
}
