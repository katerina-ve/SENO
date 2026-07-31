"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Download, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { deleteDocument } from "@/lib/knowledge/actions";

export function DocumentActions({
  documentId,
  title,
  hasFile,
  canEdit,
}: {
  documentId: string;
  title: string;
  hasFile: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteDocument(documentId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Документ удалён");
      setConfirmOpen(false);
      router.refresh();
    });
  };

  return (
    <div className="flex shrink-0 items-center gap-1">
      {hasFile ? (
        <Button variant="ghost" size="sm" asChild>
          <a href={`/api/knowledge/file/${documentId}`} download>
            <Download />
            <span className="sr-only sm:not-sr-only">Скачать</span>
          </a>
        </Button>
      ) : null}

      {canEdit ? (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreHorizontal />
                <span className="sr-only">Действия с документом</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onSelect={() => router.push(`/knowledge/${documentId}`)}
              >
                <Pencil />
                Открыть и редактировать
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onSelect={(event) => {
                  event.preventDefault();
                  setConfirmOpen(true);
                }}
              >
                <Trash2 />
                Удалить
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Удалить документ?</DialogTitle>
                <DialogDescription>
                  «{title}» будет удалён вместе с файлом и всеми фрагментами
                  поиска. Действие необратимо.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setConfirmOpen(false)}
                  disabled={isPending}
                >
                  Отмена
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={isPending}
                >
                  {isPending ? "Удаляем…" : "Удалить"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      ) : null}
    </div>
  );
}
