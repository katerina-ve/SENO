import type { Metadata } from "next";
import { Users } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/vetiver/page-header";
import { EmptyState } from "@/components/vetiver/empty-state";

export const metadata: Metadata = { title: "Конкуренты" };

export default async function CompetitorsPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Конкуренты"
        description="5–20 аккаунтов для анализа: карточки, публикации, метрики. Данные добавляются вручную, через CSV/XLSX или скриншоты — без парсинга Instagram."
      />
      <EmptyState
        icon={Users}
        title="Конкуренты пока не добавлены"
        description="Здесь появится список конкурентов с карточками, загрузкой публикаций и метрик."
        stage="Появится на этапе 3 «Конкуренты»"
      />
    </>
  );
}
