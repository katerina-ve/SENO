"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

import type { CompetitorAnalysisReport } from "@/shared/analysis";
import {
  confirmAnalysis,
  saveEditedReport,
} from "@/lib/competitors/analysis-actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/*
  Правка и подтверждение выводов (шаги 6–7 сценария 1 раздела 20 ТЗ).
  Редактируются те разделы, которые дальше используются в стратегии:
  оценка данных, пробелы, возможности, антирекомендации и ниша.
*/
export function ReportEditor({
  analysisId,
  report,
  isConfirmed,
}: {
  analysisId: string;
  report: CompetitorAnalysisReport;
  isConfirmed: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [saving, setSaving] = useState(false);

  const handleSave = (formData: FormData) => {
    setSaving(true);
    startTransition(async () => {
      const result = await saveEditedReport({}, formData);
      setSaving(false);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Правки сохранены");
      setOpen(false);
      router.refresh();
    });
  };

  const handleConfirm = () => {
    startTransition(async () => {
      const result = await confirmAnalysis(analysisId);
      if (result.error) toast.error(result.error);
      else {
        toast.success("Выводы подтверждены", {
          description:
            "Подтверждённый отчёт станет источником для контент-стратегии.",
        });
        router.refresh();
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Проверка выводов</CardTitle>
        <CardDescription>
          Отчёт — черновик до тех пор, пока вы его не подтвердите. Выводы можно
          отредактировать: в стратегию попадёт именно ваша версия.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {open ? (
          <form action={handleSave} className="space-y-4">
            <input type="hidden" name="analysisId" value={analysisId} />

            <div className="space-y-2">
              <Label htmlFor="verdict">Оценка достаточности данных</Label>
              <Textarea
                id="verdict"
                name="verdict"
                rows={2}
                defaultValue={report.dataSufficiency.verdict}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="contentGaps">Пробелы в контенте</Label>
              <Textarea
                id="contentGaps"
                name="contentGaps"
                rows={5}
                defaultValue={report.contentGaps.join("\n")}
              />
              <p className="text-xs text-muted-foreground">
                По одному пункту на строку.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="opportunities">Возможности для Vetiver</Label>
              <Textarea
                id="opportunities"
                name="opportunities"
                rows={5}
                defaultValue={report.opportunities.join("\n")}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="antiRecommendations">Антирекомендации</Label>
              <Textarea
                id="antiRecommendations"
                name="antiRecommendations"
                rows={4}
                defaultValue={report.antiRecommendations.join("\n")}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="nicheStatement">Рекомендованная ниша</Label>
              <Textarea
                id="nicheStatement"
                name="nicheStatement"
                rows={3}
                defaultValue={report.recommendedNiche.statement}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="nicheReasoning">Обоснование ниши</Label>
              <Textarea
                id="nicheReasoning"
                name="nicheReasoning"
                rows={3}
                defaultValue={report.recommendedNiche.reasoning}
              />
            </div>

            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? "Сохраняем…" : "Сохранить правки"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Отмена
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setOpen(true)}>
              Отредактировать выводы
            </Button>
            {!isConfirmed ? (
              <Button onClick={handleConfirm} disabled={isPending}>
                <CheckCircle2 />
                {isPending ? "Подтверждаем…" : "Подтвердить выводы"}
              </Button>
            ) : (
              <p className="self-center text-sm text-muted-foreground">
                Выводы подтверждены — их использует контент-стратегия.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
