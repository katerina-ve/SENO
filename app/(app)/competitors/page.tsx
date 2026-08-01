import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, TriangleAlert, Users } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { getActiveBrand } from "@/lib/brands/queries";
import { listCompetitors } from "@/lib/competitors/queries";
import { PageHeader } from "@/components/vetiver/page-header";
import { EmptyState } from "@/components/vetiver/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CompetitorDialog } from "./competitor-dialog";

export const metadata: Metadata = { title: "Конкуренты" };

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export default async function CompetitorsPage() {
  const user = await requireUser();
  const canEdit = user.role !== "maker";
  const brand = await getActiveBrand();

  if (!brand) {
    return (
      <>
        <PageHeader
          title="Конкуренты"
          description="Карточки конкурентов, публикации и метрики."
        />
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" />
            <p className="text-sm text-muted-foreground">
              База данных недоступна. Проверьте DATABASE_URL и выполните{" "}
              <code>npm run db:migrate</code>.
            </p>
          </CardContent>
        </Card>
      </>
    );
  }

  const competitors = await listCompetitors(brand.id);
  const totalPosts =
    competitors?.reduce((sum, competitor) => sum + competitor.postCount, 0) ?? 0;

  return (
    <>
      <PageHeader
        title="Конкуренты"
        description={`${brand.name}. Рекомендуется 5–20 аккаунтов. Данные добавляются вручную, импортом CSV/XLSX или скриншотами — Instagram запрещает парсинг, поэтому автоматической выгрузки нет.`}
        actions={
          <div className="flex gap-2">
            {competitors && competitors.length > 0 ? (
              <Button variant="outline" asChild>
                <Link href="/competitors/analysis">
                  <BarChart3 />
                  Анализ
                </Link>
              </Button>
            ) : null}
            {canEdit ? <CompetitorDialog /> : null}
          </div>
        }
      />

      {competitors === null ? (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="text-sm text-destructive">
            Не удалось загрузить конкурентов: база данных недоступна.
          </CardContent>
        </Card>
      ) : competitors.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Конкуренты пока не добавлены"
          description={
            canEdit
              ? "Добавьте 5–20 аккаунтов, за которыми хотите следить: имя, ссылка на профиль и короткое описание. Публикации и метрики загружаются внутри карточки."
              : "Конкурентов добавляют администратор и SMM-специалист."
          }
          action={canEdit ? <CompetitorDialog /> : undefined}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>
              Конкурентов: <strong className="text-foreground">{competitors.length}</strong>
            </span>
            <span aria-hidden>·</span>
            <span>
              Публикаций загружено:{" "}
              <strong className="text-foreground">{totalPosts}</strong>
            </span>
            {competitors.length < 5 ? (
              <Badge variant="warning">
                Для устойчивых выводов нужно от 5 конкурентов
              </Badge>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {competitors.map((competitor) => (
              <Card key={competitor.id} className="gap-3 py-5">
                <CardContent className="space-y-3">
                  <div className="space-y-1">
                    <Link
                      href={`/competitors/${competitor.id}`}
                      className="font-medium hover:underline"
                    >
                      {competitor.name}
                    </Link>
                    {competitor.username ? (
                      <p className="text-xs text-muted-foreground">
                        @{competitor.username}
                      </p>
                    ) : null}
                  </div>

                  {competitor.description ? (
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {competitor.description}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-1.5">
                    {competitor.category ? (
                      <Badge variant="secondary">{competitor.category}</Badge>
                    ) : null}
                    <Badge
                      variant={competitor.postCount > 0 ? "success" : "warning"}
                    >
                      {competitor.postCount > 0
                        ? `${competitor.postCount} публ.`
                        : "нет публикаций"}
                    </Badge>
                    {competitor.lastPostDate ? (
                      <Badge variant="outline" className="font-normal">
                        последняя{" "}
                        {dateFormatter.format(new Date(competitor.lastPostDate))}
                      </Badge>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </>
  );
}
