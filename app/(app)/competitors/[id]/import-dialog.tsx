"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { toast } from "sonner";

import { importPosts } from "@/lib/competitors/actions";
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

export function ImportDialog({ competitorId }: { competitorId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [warnings, setWarnings] = useState<string[]>([]);

  const handleSubmit = (formData: FormData) => {
    startTransition(async () => {
      const result = await importPosts({}, formData);
      setWarnings(result.warnings ?? []);

      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(`Импортировано публикаций: ${result.importedCount}`, {
        description: result.warnings?.length
          ? `Замечаний: ${result.warnings.length} — показаны в окне импорта.`
          : undefined,
      });
      router.refresh();
      // Окно остаётся открытым, если есть замечания — иначе их не прочитать
      if (!result.warnings?.length) setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Upload />
          Импорт CSV/XLSX
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Импорт публикаций</DialogTitle>
          <DialogDescription>
            Первая строка файла — заголовки колонок. Понимаются русские и
            английские названия: дата, формат, тема, хук, текст, лайки,
            комментарии, просмотры, сохранения, репосты, ссылка. Порядок колонок
            любой, лишние игнорируются.
          </DialogDescription>
        </DialogHeader>

        <form action={handleSubmit} className="space-y-4">
          <input type="hidden" name="competitorId" value={competitorId} />

          <div className="space-y-2">
            <Label htmlFor="import-file">Файл</Label>
            <Input
              id="import-file"
              name="file"
              type="file"
              accept=".csv,.xlsx,.xls"
              required
              className="file:mr-3 file:rounded file:border-0 file:bg-secondary file:px-2 file:py-1 file:text-xs file:font-medium"
            />
            <p className="text-xs text-muted-foreground">
              CSV или XLSX, до 10 МБ. Шаблон можно скачать на странице
              конкурента.
            </p>
          </div>

          {warnings.length > 0 ? (
            <div className="space-y-1 rounded-md border border-warning/40 bg-warning/5 p-3">
              <p className="text-xs font-medium">Замечания по импорту</p>
              <ul className="space-y-0.5 text-xs text-muted-foreground">
                {warnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Импортируем…" : "Импортировать"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
