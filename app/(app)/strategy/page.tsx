import type { Metadata } from "next";
import { Compass } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/vetiver/page-header";
import { EmptyState } from "@/components/vetiver/empty-state";

export const metadata: Metadata = { title: "Стратегия" };

export default async function StrategyPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Контент-стратегия"
        description="Цели на период, ключевые сообщения, воронка, рубрики, форматы и гипотезы. Версии стратегии сохраняются, история изменений доступна."
      />
      <EmptyState
        icon={Compass}
        title="Стратегия ещё не создана"
        description="Генерация стратегии опирается на базу знаний и анализ конкурентов, поэтому раздел откроется после их готовности."
        stage="Появится на этапе 4 «Стратегия и план»"
      />
    </>
  );
}
