import type { Metadata } from "next";
import { Library } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/vetiver/page-header";
import { EmptyState } from "@/components/vetiver/empty-state";

export const metadata: Metadata = { title: "Библиотека" };

export default async function LibraryPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Контент-библиотека"
        description="Все материалы со статусами от идеи до публикации: карточки с текстом, сценариями, промтами, версиями и комментариями. Экспорт в PDF, DOCX, CSV и Markdown."
      />
      <EmptyState
        icon={Library}
        title="Материалов пока нет"
        description="Созданные карусели, Reels, Stories и посты будут собираться здесь и проходить статусы согласования."
        stage="Появится на этапе 6 «Библиотека и статусы»"
      />
    </>
  );
}
