import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, CheckCircle2, TriangleAlert, Users } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { getActiveBrand } from "@/lib/brands/queries";
import {
  getAnalysis,
  getLatestAnalysis,
  listAnalyses,
  listCompetitors,
} from "@/lib/competitors/queries";
import { isAiConfigured, resolveProviderName } from "@/lib/ai/provider";
import { PageHeader } from "@/components/vetiver/page-header";
import { EmptyState } from "@/components/vetiver/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RunAnalysisForm } from "./run-analysis-form";
import { AnalysisReport } from "./analysis-report";

export const metadata: Metadata = { title: "Анализ конкурентов" };

const dateTimeFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default async function CompetitorAnalysisPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const user = await requireUser();
  const canEdit = user.role !== "maker";
  const brand = await getActiveBrand();
  const params = await searchParams;

  if (!brand) {
    return (
      <>
        <PageHeader title="Анализ конкурентов" />
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" />
            <p className="text-sm text-muted-foreground">
              База данных недоступна. Проверьте DATABASE_URL и миграции.
            </p>
          </CardContent>
        </Card>
      </>
    );
  }

  const [competitors, history] = await Promise.all([
    listCompetitors(brand.id),
    listAnalyses(brand.id),
  ]);

  const analysis = params.id
    ? await getAnalysis(params.id, brand.id)
    : await getLatestAnalysis(brand.id);

  const postCount =
    competitors?.reduce((sum, competitor) => sum + competitor.postCount, 0) ?? 0;
  const aiReady = isAiConfigured();
  const providerName = resolveProviderName();

  return (
    <>
      <PageHeader
        title="Анализ конкурентов"
        description={`${brand.name}. Отчёт по разделам 5.2–5.3 ТЗ: карточки конкурентов, сильные и слабые стороны, топ публикаций, хуки, пробелы в контенте, сравнительная таблица, карта позиционирования и рекомендованная ниша.`}
      />

      {!aiReady ? (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" />
            <div className="space-y-1 text-sm">
              <p className="font-medium">AI-провайдер не настроен</p>
              <p className="text-muted-foreground">
                Добавьте <code>ANTHROPIC_API_KEY</code> в файл <code>.env</code>{" "}
                (ключ создаётся в console.anthropic.com) и перезапустите
                приложение. Чтобы посмотреть, как выглядит отчёт, можно временно
                указать <code>AI_PROVIDER=demo</code> — результаты будут явно
                помечены как демонстрационные.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : providerName === "demo" ? (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="flex items-start gap-3">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warning" />
            <div className="space-y-1 text-sm">
              <p className="font-medium">Демонстрационный режим</p>
              <p className="text-muted-foreground">
                Включён <code>AI_PROVIDER=demo</code>: модель не вызывается,
                отчёт заполняется заглушками. Для настоящего анализа укажите
                ключ AI-провайдера.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {!competitors || competitors.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Сначала добавьте конкурентов"
          description="Анализ строится на реальных данных: нужны карточки конкурентов и загруженные публикации с метриками."
          action={
            <Button asChild>
              <Link href="/competitors">Перейти к конкурентам</Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>
              Конкурентов:{" "}
              <strong className="text-foreground">{competitors.length}</strong>
            </span>
            <span aria-hidden>·</span>
            <span>
              Публикаций: <strong className="text-foreground">{postCount}</strong>
            </span>
            {postCount === 0 ? (
              <Badge variant="warning">
                Без публикаций анализ невозможен
              </Badge>
            ) : competitors.length < 5 ? (
              <Badge variant="warning">
                Меньше 5 конкурентов — выводы будут осторожными
              </Badge>
            ) : null}
          </div>

          {canEdit ? (
            <RunAnalysisForm
              disabled={!aiReady || postCount === 0}
              hasPrevious={Boolean(analysis)}
            />
          ) : null}

          {history.length > 1 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">История:</span>
              {history.map((item) => (
                <Button
                  key={item.id}
                  variant={analysis?.id === item.id ? "secondary" : "ghost"}
                  size="sm"
                  asChild
                >
                  <Link href={`/competitors/analysis?id=${item.id}`}>
                    {dateTimeFormatter.format(item.createdAt)}
                    {item.confirmedAt ? (
                      <CheckCircle2 className="size-3.5" />
                    ) : null}
                  </Link>
                </Button>
              ))}
            </div>
          ) : null}

          {!analysis ? (
            <EmptyState
              icon={BarChart3}
              title="Анализ ещё не проводился"
              description={
                postCount === 0
                  ? "Загрузите публикации конкурентов — вручную или импортом CSV. Без данных агент честно откажется делать выводы."
                  : "Нажмите «Запустить анализ»: агент разберёт загруженные публикации и соберёт отчёт. Если данных мало, он прямо напишет об этом."
              }
            />
          ) : (
            <AnalysisReport analysis={analysis} canEdit={canEdit} />
          )}
        </>
      )}
    </>
  );
}
