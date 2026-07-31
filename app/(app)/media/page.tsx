import type { Metadata } from "next";
import { Image } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/vetiver/page-header";
import { EmptyState } from "@/components/vetiver/empty-state";

export const metadata: Metadata = { title: "Медиа" };

export default async function MediaPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Медиа-библиотека"
        description="Фотографии и видео проектов с тегами, правами использования и статусами. Источник визуальных материалов для публикаций."
      />
      <EmptyState
        icon={Image}
        title="Медиафайлов пока нет"
        description="Загрузка фото и видео появится вместе с хранилищем файлов."
        stage="Появится на этапе 6 «Библиотека и статусы»"
      />
    </>
  );
}
