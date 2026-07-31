import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/vetiver/page-header";
import { EmptyState } from "@/components/vetiver/empty-state";

export const metadata: Metadata = { title: "Контент-план" };

export default async function PlanPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Контент-план"
        description="Календарь на месяц и неделю с фильтрами по аккаунту, формату и статусу. Генерация плана на 7/14/30 дней или квартал с проверкой на повторы и баланс воронки."
      />
      <EmptyState
        icon={CalendarDays}
        title="Плана пока нет"
        description="Контент-календарь и генерация плана появятся после создания стратегии."
        stage="Появится на этапе 4 «Стратегия и план»"
      />
    </>
  );
}
