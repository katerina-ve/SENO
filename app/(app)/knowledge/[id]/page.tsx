import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { getActiveBrand } from "@/lib/brands/queries";
import { getDocument, getDocumentChunks } from "@/lib/knowledge/queries";
import {
  KNOWLEDGE_DOC_STATUS_LABELS,
  KNOWLEDGE_SOURCE_KIND_LABELS,
} from "@/shared/constants";
import { PageHeader } from "@/components/vetiver/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DocumentForm } from "./document-form";

export const metadata: Metadata = { title: "Документ базы знаний" };

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default async function KnowledgeDocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const canEdit = user.role !== "maker";
  const brand = await getActiveBrand();
  const { id } = await params;

  if (!brand) notFound();

  const document = await getDocument(id, brand.id);
  if (!document) notFound();

  const chunks = await getDocumentChunks(document.id);

  return (
    <>
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit">
        <Link href="/knowledge">
          <ArrowLeft />
          Все документы
        </Link>
      </Button>

      <PageHeader
        title={document.title}
        description={`${KNOWLEDGE_SOURCE_KIND_LABELS[document.sourceKind]} · добавлен ${dateFormatter.format(document.createdAt)}${
          document.fileName ? ` · ${document.fileName}` : ""
        }`}
        actions={
          <div className="flex gap-2">
            {document.sourceUrl ? (
              <Button variant="outline" asChild>
                <a
                  href={document.sourceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  <ExternalLink />
                  Источник
                </a>
              </Button>
            ) : null}
            {document.fileUrl ? (
              <Button variant="outline" asChild>
                <a href={`/api/knowledge/file/${document.id}`} download>
                  <Download />
                  Скачать
                </a>
              </Button>
            ) : null}
          </div>
        }
      />

      {document.status !== "ready" ? (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="space-y-1 text-sm">
            <p className="font-medium">
              {KNOWLEDGE_DOC_STATUS_LABELS[document.status]}
            </p>
            <p className="text-muted-foreground">
              {document.errorMessage ??
                "Текст документа пуст — он не попадёт в AI-контекст."}
            </p>
          </CardContent>
        </Card>
      ) : null}

      <DocumentForm document={document} readOnly={!canEdit} />

      <Card>
        <CardHeader>
          <CardTitle>Фрагменты для поиска ({chunks.length})</CardTitle>
          <CardDescription>
            В AI-запрос попадает не весь документ, а только фрагменты,
            релевантные задаче (раздел 17 ТЗ). Фрагменты пересобираются при
            каждом сохранении текста.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {chunks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Фрагментов нет — в документе не найден текст.
            </p>
          ) : (
            <ol className="space-y-3">
              {chunks.map((chunk) => (
                <li key={chunk.id} className="space-y-1.5">
                  <Badge variant="outline" className="font-normal">
                    Фрагмент {chunk.chunkIndex + 1}
                  </Badge>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">
                    {chunk.chunkText}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </>
  );
}
