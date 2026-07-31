import type { Metadata } from "next";
import { BookOpen } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/vetiver/page-header";
import { EmptyState } from "@/components/vetiver/empty-state";

export const metadata: Metadata = { title: "База знаний" };

export default async function KnowledgePage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="База знаний Vetiver"
        description="Приоритетный источник фактов для AI: услуги, прайс, этапы работы, портфолио, брендбук. Форматы: PDF, DOCX, TXT, Markdown, CSV, XLSX, изображения, ссылки и ручной ввод."
      />
      <EmptyState
        icon={BookOpen}
        title="Документов пока нет"
        description="Загрузка документов, парсинг текста, теги и полнотекстовый поиск — следующий этап разработки. Факты, которых нет в базе, AI помечает «[нужно уточнить]» и не придумывает."
        stage="Появится на этапе 2 «База знаний»"
      />
    </>
  );
}
