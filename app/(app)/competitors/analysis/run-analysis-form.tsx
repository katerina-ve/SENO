"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";

import { runAnalysis } from "@/lib/competitors/analysis-actions";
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

export function RunAnalysisForm({
  disabled,
  hasPrevious,
}: {
  disabled: boolean;
  hasPrevious: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = await runAnalysis({}, formData);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Анализ готов", {
        description: result.warnings?.length
          ? result.warnings.join(" ")
          : undefined,
      });
      router.refresh();
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Запуск анализа</CardTitle>
        <CardDescription>
          Агент разберёт загруженные публикации, найдёт закономерности и
          подготовит отчёт. Он не копирует контент конкурентов и честно
          сообщает, если данных недостаточно для уверенных выводов.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="constraints">Ограничения (необязательно)</Label>
            <Textarea
              id="constraints"
              name="constraints"
              rows={2}
              placeholder="Например: не используй слово «премиальный»; обрати особое внимание на Reels"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={disabled || isPending}>
              <Sparkles />
              {isPending
                ? "Анализируем…"
                : hasPrevious
                  ? "Запустить анализ заново"
                  : "Запустить анализ"}
            </Button>
            {isPending ? (
              <span className="text-xs text-muted-foreground">
                Это занимает до минуты — не закрывайте страницу.
              </span>
            ) : hasPrevious ? (
              <span className="text-xs text-muted-foreground">
                Прошлые отчёты сохраняются в истории.
              </span>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
