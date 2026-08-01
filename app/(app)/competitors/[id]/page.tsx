import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, FileSpreadsheet } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { getActiveBrand } from "@/lib/brands/queries";
import { getCompetitor, listPosts } from "@/lib/competitors/queries";
import { CONTENT_FORMATS, type ContentFormat } from "@/shared/constants";
import { PageHeader } from "@/components/vetiver/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CompetitorDialog } from "../competitor-dialog";
import { DeleteCompetitorButton } from "./delete-competitor-button";
import { PostDialog } from "./post-dialog";
import { ImportDialog } from "./import-dialog";
import { PostsTable } from "./posts-table";

export const metadata: Metadata = { title: "Карточка конкурента" };

export default async function CompetitorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ format?: string; sort?: string }>;
}) {
  const user = await requireUser();
  const canEdit = user.role !== "maker";
  const brand = await getActiveBrand();
  const { id } = await params;
  const query = await searchParams;

  if (!brand) notFound();

  const competitor = await getCompetitor(id, brand.id);
  if (!competitor) notFound();

  const format = (CONTENT_FORMATS as readonly string[]).includes(
    query.format ?? ""
  )
    ? (query.format as ContentFormat)
    : undefined;
  const sort = (["date", "likes", "views", "saves"] as const).includes(
    (query.sort ?? "") as "date"
  )
    ? (query.sort as "date" | "likes" | "views" | "saves")
    : "date";

  const posts = await listPosts(competitor.id, { format, sort });

  return (
    <>
      <Button variant="ghost" size="sm" asChild className="-ml-2 w-fit">
        <Link href="/competitors">
          <ArrowLeft />
          Все конкуренты
        </Link>
      </Button>

      <PageHeader
        title={competitor.name}
        description={
          competitor.description ??
          "Описание не заполнено — добавьте его, чтобы AI точнее понимал позиционирование конкурента."
        }
        actions={
          canEdit ? (
            <div className="flex flex-wrap gap-2">
              <CompetitorDialog competitor={competitor} />
              <DeleteCompetitorButton
                competitorId={competitor.id}
                name={competitor.name}
              />
            </div>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {competitor.username ? (
          <Badge variant="secondary">@{competitor.username}</Badge>
        ) : null}
        {competitor.category ? (
          <Badge variant="outline" className="font-normal">
            {competitor.category}
          </Badge>
        ) : null}
        {competitor.url ? (
          <Button variant="ghost" size="sm" asChild>
            <a href={competitor.url} target="_blank" rel="noreferrer noopener">
              <ExternalLink />
              Профиль
            </a>
          </Button>
        ) : null}
      </div>

      {competitor.notes ? (
        <Card>
          <CardContent className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground">Заметки</p>
            <p className="text-sm whitespace-pre-wrap">{competitor.notes}</p>
          </CardContent>
        </Card>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-sm font-medium text-muted-foreground">
          Публикации{posts && posts.length > 0 ? ` (${posts.length})` : ""}
        </h2>
        {canEdit ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <a href="/api/competitors/template" download>
                <FileSpreadsheet />
                Шаблон CSV
              </a>
            </Button>
            <ImportDialog competitorId={competitor.id} />
            <PostDialog competitorId={competitor.id} />
          </div>
        ) : null}
      </div>

      <PostsTable
        posts={posts}
        competitorId={competitor.id}
        canEdit={canEdit}
        activeFormat={format}
        activeSort={sort}
      />
    </>
  );
}
