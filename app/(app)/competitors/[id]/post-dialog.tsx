"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { createPost } from "@/lib/competitors/actions";
import { CONTENT_FORMATS, CONTENT_FORMAT_LABELS } from "@/shared/constants";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export function PostDialog({ competitorId }: { competitorId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = await createPost({}, formData);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Публикация добавлена");
      // Диалог не закрывается: публикации обычно вносят подряд
      formRef.current?.reset();
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus />
          Добавить публикацию
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Публикация конкурента</DialogTitle>
          <DialogDescription>
            Форма не закрывается после сохранения — можно вносить публикации
            подряд. Для больших объёмов используйте импорт CSV.
          </DialogDescription>
        </DialogHeader>

        <form ref={formRef} action={handleSubmit} className="space-y-4">
          <input type="hidden" name="competitorId" value={competitorId} />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="post-date">Дата публикации</Label>
              <Input id="post-date" name="publicationDate" type="date" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="post-format">Формат</Label>
              <Select name="format">
                <SelectTrigger id="post-format" className="w-full">
                  <SelectValue placeholder="Выберите формат" />
                </SelectTrigger>
                <SelectContent>
                  {CONTENT_FORMATS.map((format) => (
                    <SelectItem key={format} value={format}>
                      {CONTENT_FORMAT_LABELS[format]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="post-topic">Тема</Label>
            <Input
              id="post-topic"
              name="topic"
              placeholder="Ошибки при планировании дорожек"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="post-hook">Хук</Label>
            <Input
              id="post-hook"
              name="hook"
              placeholder="Первая фраза или текст на обложке"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="post-caption">Текст публикации</Label>
            <Textarea id="post-caption" name="caption" rows={5} />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Метрики</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {(
                [
                  ["likes", "Лайки"],
                  ["comments", "Комм."],
                  ["views", "Просмотры"],
                  ["saves", "Сохранения"],
                  ["shares", "Репосты"],
                ] as const
              ).map(([name, label]) => (
                <div key={name} className="space-y-1">
                  <Label htmlFor={`post-${name}`} className="text-xs">
                    {label}
                  </Label>
                  <Input
                    id={`post-${name}`}
                    name={name}
                    inputMode="numeric"
                    placeholder="—"
                  />
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Сохранения и репосты важнее лайков — заполняйте их, если данные
              доступны.
            </p>
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="post-url">Ссылка на публикацию</Label>
            <Input id="post-url" name="url" type="url" />
          </div>

          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={isPending}>
              {isPending ? "Сохраняем…" : "Сохранить и продолжить"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Закрыть
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
