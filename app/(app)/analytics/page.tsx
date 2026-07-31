import type { Metadata } from "next";
import { LineChart } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/vetiver/page-header";
import { EmptyState } from "@/components/vetiver/empty-state";

export const metadata: Metadata = { title: "Аналитика" };

export default async function AnalyticsPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Аналитика"
        description="Ручной ввод метрик опубликованного контента и AI-рекомендации. Приоритет — сохранения, репосты, досмотры, переходы и заявки, а не только лайки."
      />
      <EmptyState
        icon={LineChart}
        title="Статистики пока нет"
        description="После публикации материалов сюда вносятся охват, лайки, сохранения, репосты, переходы и заявки — агент скорректирует следующий план."
        stage="Появится на этапе 7 «Аналитика»"
      />
    </>
  );
}
