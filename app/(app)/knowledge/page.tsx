import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, FileText, Link2, PenLine, TriangleAlert } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { getActiveBrand } from "@/lib/brands/queries";
import {
  listDocuments,
  listTags,
  searchChunks,
} from "@/lib/knowledge/queries";
import {
  KNOWLEDGE_DOC_TYPES,
  KNOWLEDGE_DOC_TYPE_LABELS,
  KNOWLEDGE_DOC_STATUS_LABELS,
  KNOWLEDGE_SOURCE_KIND_LABELS,
  type KnowledgeDocType,
} from "@/shared/constants";
import { PageHeader } from "@/components/vetiver/page-header";
import { EmptyState } from "@/components/vetiver/empty-state";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { AddDocumentDialog } from "./add-document-dialog";
import { KnowledgeFilters } from "./knowledge-filters";
import { DocumentActions } from "./document-actions";

export const metadata: Metadata = { title: "База знаний" };

function formatSize(bytes: number | null) {
  if (!bytes) return null;
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`;
}

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export default async function KnowledgePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; tag?: string }>;
}) {
  const user = await requireUser();
  const canEdit = user.role !== "maker";
  const brand = await getActiveBrand();
  const params = await searchParams;

  const query = params.q?.trim() ?? "";
  const type = (KNOWLEDGE_DOC_TYPES as readonly string[]).includes(
    params.type ?? ""
  )
    ? (params.type as KnowledgeDocType)
    : undefined;
  const tag = params.tag?.trim() || undefined;

  if (!brand) {
    return (
      <>
        <PageHeader
          title="База знаний Vetiver"
          description="Приоритетный источник фактов для AI: услуги, прайс, этапы работы, портфолио, брендбук."
        />
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" />
            <div className="space-y-1 text-sm">
              <p className="font-medium">База данных недоступна</p>
              <p className="text-muted-foreground">
                Проверьте DATABASE_URL и выполните <code>npm run db:migrate</code>.
              </p>
            </div>
          </CardContent>
        </Card>
      </>
    );
  }

  const [documents, tags, hits] = await Promise.all([
    listDocuments(brand.id, { query, type, tag }),
    listTags(brand.id),
    query ? searchChunks(brand.id, query) : Promise.resolve([]),
  ]);

  const hasFilters = Boolean(query || type || tag);

  return (
    <>
      <PageHeader
        title="База знаний Vetiver"
        description={`${brand.name}. Приоритетный источник фактов для AI. Форматы: PDF, DOCX, TXT, Markdown, CSV, XLSX, изображения, ссылки и ручной ввод. Чего нет в базе — AI помечает «[нужно уточнить]» и не придумывает.`}
        actions={canEdit ? <AddDocumentDialog /> : undefined}
      />

      <KnowledgeFilters tags={tags} />

      {query ? (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            Найденные фрагменты
            {hits && hits.length > 0 ? ` (${hits.length})` : ""}
          </h2>
          {hits === null ? (
            <p className="text-sm text-destructive">
              Поиск не выполнен: база данных недоступна.
            </p>
          ) : hits.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              По запросу «{query}» фрагментов не найдено. Попробуйте другие
              слова — поиск учитывает словоформы русского языка.
            </p>
          ) : (
            <div className="space-y-2">
              {hits.map((hit) => (
                <Card key={hit.chunkId} className="gap-2 py-4">
                  <CardContent className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Link
                        href={`/knowledge/${hit.documentId}`}
                        className="font-medium text-foreground hover:underline"
                      >
                        {hit.documentTitle}
                      </Link>
                      <Badge variant="secondary">
                        {KNOWLEDGE_DOC_TYPE_LABELS[hit.documentType]}
                      </Badge>
                      <span>фрагмент {hit.chunkIndex + 1}</span>
                    </div>
                    <p
                      className="text-sm leading-relaxed text-foreground [&_mark]:rounded [&_mark]:bg-accent [&_mark]:px-0.5 [&_mark]:text-accent-foreground"
                      // ts_headline возвращает только теги <mark>, текст экранирован PostgreSQL
                      dangerouslySetInnerHTML={{ __html: hit.highlight }}
                    />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">
          Документы
          {documents && documents.length > 0 ? ` (${documents.length})` : ""}
        </h2>

        {documents === null ? (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardContent className="text-sm text-destructive">
              Не удалось загрузить документы: база данных недоступна.
            </CardContent>
          </Card>
        ) : documents.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={
              hasFilters ? "Ничего не найдено" : "Документов пока нет"
            }
            description={
              hasFilters
                ? "Измените запрос или сбросьте фильтры."
                : canEdit
                  ? "Загрузите информацию о компании, услуги, прайс, этапы работы, портфолио и брендбук — они станут источником фактов для всех AI-материалов."
                  : "Документы добавляют администратор и SMM-специалист."
            }
            action={!hasFilters && canEdit ? <AddDocumentDialog /> : undefined}
          />
        ) : (
          <div className="space-y-2">
            {documents.map((document) => (
              <Card key={document.id} className="gap-0 py-4">
                <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2">
                      {document.sourceKind === "link" ? (
                        <Link2 className="size-4 shrink-0 text-muted-foreground" />
                      ) : document.sourceKind === "manual" ? (
                        <PenLine className="size-4 shrink-0 text-muted-foreground" />
                      ) : (
                        <FileText className="size-4 shrink-0 text-muted-foreground" />
                      )}
                      <Link
                        href={`/knowledge/${document.id}`}
                        className="truncate font-medium hover:underline"
                      >
                        {document.title}
                      </Link>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary">
                        {KNOWLEDGE_DOC_TYPE_LABELS[document.type]}
                      </Badge>
                      <Badge variant="outline" className="font-normal">
                        {KNOWLEDGE_SOURCE_KIND_LABELS[document.sourceKind]}
                      </Badge>
                      {document.status === "ready" ? (
                        <Badge variant="success">
                          {document.chunkCount} фрагм.
                        </Badge>
                      ) : (
                        <Badge variant="warning">
                          {KNOWLEDGE_DOC_STATUS_LABELS[document.status]}
                        </Badge>
                      )}
                      {(document.tags ?? []).map((t) => (
                        <Badge key={t} variant="outline" className="font-normal">
                          {t}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {dateFormatter.format(document.createdAt)}
                      {document.fileName ? ` · ${document.fileName}` : ""}
                      {formatSize(document.fileSize)
                        ? ` · ${formatSize(document.fileSize)}`
                        : ""}
                    </p>
                    {document.errorMessage ? (
                      <p className="text-xs text-warning-foreground/80 text-muted-foreground">
                        {document.errorMessage}
                      </p>
                    ) : null}
                  </div>
                  <DocumentActions
                    documentId={document.id}
                    title={document.title}
                    hasFile={Boolean(document.fileUrl)}
                    canEdit={canEdit}
                  />
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
