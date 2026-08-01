import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Lightbulb,
  Target,
  TrendingUp,
} from "lucide-react";

import type { competitorAnalyses } from "@/lib/db/schema";
import type { CompetitorAnalysisReport } from "@/shared/analysis";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PositioningMap } from "./positioning-map";
import { ReportEditor } from "./report-editor";

type Analysis = typeof competitorAnalyses.$inferSelect;

const dateTimeFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function BulletCard({
  icon: Icon,
  title,
  description,
  items,
}: {
  icon: typeof Info;
  title: string;
  description?: string;
  items: string[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="size-4 text-muted-foreground" />
          {title}
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Пункты не заполнены.</p>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {items.map((item, index) => (
              <li key={index} className="flex gap-2">
                <span className="text-muted-foreground" aria-hidden>
                  —
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function AnalysisReport({
  analysis,
  canEdit,
}: {
  analysis: Analysis;
  canEdit: boolean;
}) {
  if (analysis.status === "running") {
    return (
      <Card>
        <CardContent className="space-y-1 text-sm">
          <p className="font-medium">Анализ выполняется…</p>
          <p className="text-muted-foreground">
            Запущен {dateTimeFormatter.format(analysis.createdAt)}. Обновите
            страницу через минуту.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (analysis.status === "error") {
    return (
      <Card className="border-destructive/40 bg-destructive/5">
        <CardContent className="space-y-1 text-sm">
          <p className="font-medium text-destructive">Анализ не выполнен</p>
          <p className="text-muted-foreground">
            {analysis.errorMessage ??
              "Неизвестная ошибка. Попробуйте запустить анализ ещё раз."}
          </p>
        </CardContent>
      </Card>
    );
  }

  const report: CompetitorAnalysisReport | null =
    analysis.editedReport ?? analysis.report;

  if (!report) {
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground">
          Отчёт пуст. Запустите анализ заново.
        </CardContent>
      </Card>
    );
  }

  const isEdited = Boolean(analysis.editedReport);
  const insufficient = /недостаточно данных/i.test(
    report.dataSufficiency.verdict
  );

  return (
    <div className="space-y-4">
      {/* Служебная информация об отчёте */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>{dateTimeFormatter.format(analysis.createdAt)}</span>
        <span aria-hidden>·</span>
        <span>
          конкурентов {analysis.competitorCount}, публикаций {analysis.postCount}
        </span>
        {analysis.model ? (
          <>
            <span aria-hidden>·</span>
            <span>{analysis.model}</span>
          </>
        ) : null}
        {analysis.isDemo ? (
          <Badge variant="warning">Демонстрационные данные</Badge>
        ) : null}
        {isEdited ? <Badge variant="secondary">С правками</Badge> : null}
        {analysis.confirmedAt ? (
          <Badge variant="success">
            <CheckCircle2 className="size-3" />
            Подтверждено {dateTimeFormatter.format(analysis.confirmedAt)}
          </Badge>
        ) : (
          <Badge variant="outline">Черновик — требует подтверждения</Badge>
        )}
      </div>

      {/* Достаточность данных — правило раздела 5.3 ТЗ */}
      <Card
        className={
          insufficient ? "border-warning/40 bg-warning/5" : "border-border"
        }
      >
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {insufficient ? (
              <AlertTriangle className="size-4 text-warning" />
            ) : (
              <Info className="size-4 text-muted-foreground" />
            )}
            Достаточность данных
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>{report.dataSufficiency.verdict || "Оценка не заполнена."}</p>
          {report.dataSufficiency.missing.length > 0 ? (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Чего не хватает:
              </p>
              <ul className="space-y-0.5 text-muted-foreground">
                {report.dataSufficiency.missing.map((item, index) => (
                  <li key={index}>— {item}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Рекомендованная ниша */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="size-4 text-muted-foreground" />
            Рекомендованная контент-ниша Vetiver
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>{report.recommendedNiche.statement || "Не заполнено."}</p>
          {report.recommendedNiche.reasoning ? (
            <p className="text-muted-foreground">
              {report.recommendedNiche.reasoning}
            </p>
          ) : null}
          {report.recommendedNiche.basedOn.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {report.recommendedNiche.basedOn.map((item, index) => (
                <Badge
                  key={index}
                  variant="outline"
                  className="font-normal whitespace-normal text-left"
                >
                  {item}
                </Badge>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Карточки конкурентов */}
      <div className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">
          Карточки конкурентов ({report.cards.length})
        </h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {report.cards.map((card) => (
            <Card key={card.competitorId}>
              <CardHeader>
                <CardTitle>{card.name}</CardTitle>
                <CardDescription>{card.summary}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {card.positioning ? (
                  <p className="text-muted-foreground">{card.positioning}</p>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Сильные стороны
                    </p>
                    <ul className="space-y-0.5">
                      {card.strengths.map((item, index) => (
                        <li key={index}>— {item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Слабые стороны
                    </p>
                    <ul className="space-y-0.5">
                      {card.weaknesses.map((item, index) => (
                        <li key={index}>— {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {card.rubrics.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {card.rubrics.map((rubric, index) => (
                      // Текст рубрики приходит от модели и может быть длинным
                      <Badge
                        key={index}
                        variant="secondary"
                        className="whitespace-normal text-left"
                      >
                        {rubric}
                      </Badge>
                    ))}
                  </div>
                ) : null}

                {card.topPosts.length > 0 ? (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">
                      Топ публикаций
                    </p>
                    {card.topPosts.map((post, index) => (
                      <div key={index} className="rounded-md bg-muted/50 p-2">
                        <p className="font-medium">{post.topic}</p>
                        <p className="text-xs text-muted-foreground">
                          {[post.format, post.metric].filter(Boolean).join(" · ")}
                        </p>
                        {post.reason ? (
                          <p className="mt-1 text-xs">{post.reason}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}

                {card.hooks.length > 0 ? (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Успешные хуки
                    </p>
                    <ul className="space-y-0.5">
                      {card.hooks.map((hook, index) => (
                        <li key={index}>— {hook}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {card.dataNote ? (
                  <p className="text-xs text-muted-foreground italic">
                    {card.dataNote}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Выводы по рынку */}
      <div className="grid gap-3 lg:grid-cols-2">
        <BulletCard
          icon={TrendingUp}
          title="Повторяющиеся темы"
          description="Что рынок публикует чаще всего."
          items={report.recurringTopics}
        />
        <BulletCard
          icon={Lightbulb}
          title="Пробелы в контенте"
          description="Темы, раскрытые поверхностно или не раскрытые вовсе."
          items={report.contentGaps}
        />
        <BulletCard
          icon={Target}
          title="Возможности для Vetiver"
          items={report.opportunities}
        />
        <BulletCard
          icon={AlertTriangle}
          title="Антирекомендации"
          description="Чего делать не стоит."
          items={report.antiRecommendations}
        />
      </div>

      {report.adaptableIdeas.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Идеи для адаптации</CardTitle>
            <CardDescription>
              Закономерности рынка, переложенные на Vetiver без копирования.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3 text-sm">
              {report.adaptableIdeas.map((item, index) => (
                <li key={index} className="space-y-0.5">
                  <p className="font-medium">{item.idea}</p>
                  <p className="text-muted-foreground">{item.howToAdapt}</p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {/* Сравнительная таблица */}
      {report.comparison.length > 0 ? (
        <Card className="py-0">
          <CardHeader className="pt-6">
            <CardTitle>Сравнительная таблица</CardTitle>
          </CardHeader>
          <CardContent className="px-0 pb-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Конкурент</TableHead>
                  <TableHead>Позиционирование</TableHead>
                  <TableHead>Форматы</TableHead>
                  <TableHead>Частота</TableHead>
                  <TableHead>Сильная сторона</TableHead>
                  <TableHead>Слабая сторона</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.comparison.map((row) => (
                  <TableRow key={row.competitorId} className="align-top">
                    <TableCell className="font-medium whitespace-normal">
                      {row.name}
                    </TableCell>
                    <TableCell className="max-w-[220px] whitespace-normal">
                      {row.positioning}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {row.mainFormats}
                    </TableCell>
                    <TableCell className="whitespace-normal">
                      {row.frequency}
                    </TableCell>
                    <TableCell className="max-w-[200px] whitespace-normal">
                      {row.strength}
                    </TableCell>
                    <TableCell className="max-w-[200px] whitespace-normal">
                      {row.weakness}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      {/* Карта позиционирования */}
      <Card>
        <CardHeader>
          <CardTitle>Карта позиционирования</CardTitle>
          <CardDescription>
            Где находятся конкуренты и какое место может занять Vetiver.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PositioningMap map={report.positioningMap} />
        </CardContent>
      </Card>

      {canEdit ? (
        <ReportEditor
          analysisId={analysis.id}
          report={report}
          isConfirmed={Boolean(analysis.confirmedAt)}
        />
      ) : null}
    </div>
  );
}
