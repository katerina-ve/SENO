"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

import type { Competitor } from "@/lib/db/schema";
import { createCompetitor, updateCompetitor } from "@/lib/competitors/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function CompetitorDialog({ competitor }: { competitor?: Competitor }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const isEdit = Boolean(competitor);

  /*
    Действие вызывается напрямую в transition: результат обрабатывается
    там же, где произошло событие, без синхронизации через эффект.
  */
  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = isEdit
        ? await updateCompetitor({}, formData)
        : await createCompetitor({}, formData);

      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(isEdit ? "Карточка обновлена" : "Конкурент добавлен");
      if (!isEdit) formRef.current?.reset();
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {isEdit ? (
          <Button variant="outline">
            <Pencil />
            Редактировать
          </Button>
        ) : (
          <Button>
            <Plus />
            Добавить конкурента
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Карточка конкурента" : "Новый конкурент"}
          </DialogTitle>
          <DialogDescription>
            Публикации и метрики добавляются внутри карточки — вручную или
            импортом CSV/XLSX.
          </DialogDescription>
        </DialogHeader>

        <form ref={formRef} action={handleSubmit} className="space-y-4">
          {competitor ? (
            <input type="hidden" name="id" value={competitor.id} />
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="competitor-name">Название</Label>
            <Input
              id="competitor-name"
              name="name"
              defaultValue={competitor?.name}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="competitor-username">Аккаунт</Label>
              <Input
                id="competitor-username"
                name="username"
                defaultValue={competitor?.username ?? ""}
                placeholder="@studio"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="competitor-category">Категория</Label>
              <Input
                id="competitor-category"
                name="category"
                defaultValue={competitor?.category ?? ""}
                placeholder="Ландшафтная студия"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="competitor-url">Ссылка на профиль</Label>
            <Input
              id="competitor-url"
              name="url"
              type="url"
              defaultValue={competitor?.url ?? ""}
              placeholder="https://www.instagram.com/studio/"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="competitor-description">Описание</Label>
            <Textarea
              id="competitor-description"
              name="description"
              rows={3}
              defaultValue={competitor?.description ?? ""}
              placeholder="Чем занимается, на какой сегмент работает"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="competitor-notes">Заметки</Label>
            <Textarea
              id="competitor-notes"
              name="notes"
              rows={2}
              defaultValue={competitor?.notes ?? ""}
              placeholder="Наблюдения, на что обратить внимание"
            />
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Сохраняем…" : isEdit ? "Сохранить" : "Добавить"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
