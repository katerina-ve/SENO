import type { Metadata } from "next";
import { BarChart3 } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/vetiver/page-header";
import { EmptyState } from "@/components/vetiver/empty-state";

export const metadata: Metadata = { title: "Анализ конкурентов" };

export default async function CompetitorAnalysisPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Анализ конкурентов"
        description="AI-отчёт: сильные и слабые стороны, топ публикаций, успешные хуки, пробелы в контенте, сравнительная таблица и карта позиционирования."
      />
      <EmptyState
        icon={BarChart3}
        title="Анализ ещё не проводился"
        description="Отчёт формируется после добавления конкурентов и загрузки их публикаций. При нехватке данных агент честно напишет «Недостаточно данных для уверенного вывода»."
        stage="Появится на этапе 3 «Конкуренты»"
      />
    </>
  );
}
