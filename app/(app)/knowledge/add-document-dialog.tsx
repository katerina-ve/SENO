"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  createLinkDocument,
  createManualDocument,
  uploadDocument,
  type KnowledgeFormState,
} from "@/lib/knowledge/actions";
import { ACCEPT_ATTRIBUTE } from "@/lib/parsing/accept";
import {
  KNOWLEDGE_DOC_TYPES,
  KNOWLEDGE_DOC_TYPE_LABELS,
} from "@/shared/constants";

const initialState: KnowledgeFormState = {};

function TypeAndTags({ idPrefix }: { idPrefix: string }) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-type`}>Категория</Label>
        <Select name="type" defaultValue="other">
          <SelectTrigger id={`${idPrefix}-type`} className="w-full">
            <SelectValue placeholder="Выберите категорию" />
          </SelectTrigger>
          <SelectContent>
            {KNOWLEDGE_DOC_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {KNOWLEDGE_DOC_TYPE_LABELS[type]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-tags`}>Теги</Label>
        <Input
          id={`${idPrefix}-tags`}
          name="tags"
          placeholder="дренаж, освещение, смета"
        />
        <p className="text-xs text-muted-foreground">
          Через запятую — по ним можно фильтровать документы.
        </p>
      </div>
    </>
  );
}

export function AddDocumentDialog() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus />
          Добавить документ
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Добавить в базу знаний</DialogTitle>
          <DialogDescription>
            Документы становятся приоритетным источником фактов для всех
            AI-материалов. Текст разбивается на фрагменты и индексируется для
            поиска.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="file">
          <TabsList className="w-full">
            <TabsTrigger value="file">Файл</TabsTrigger>
            <TabsTrigger value="manual">Текст</TabsTrigger>
            <TabsTrigger value="link">Ссылка</TabsTrigger>
          </TabsList>

          <TabsContent value="file" className="mt-4">
            <FileForm onDone={() => setOpen(false)} />
          </TabsContent>
          <TabsContent value="manual" className="mt-4">
            <ManualForm onDone={() => setOpen(false)} />
          </TabsContent>
          <TabsContent value="link" className="mt-4">
            <LinkForm onDone={() => setOpen(false)} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function useFormResult(
  state: KnowledgeFormState,
  onDone: () => void,
  formRef: React.RefObject<HTMLFormElement | null>,
  successMessage: string
) {
  const router = useRouter();
  useEffect(() => {
    if (state.success) {
      toast.success(successMessage, { description: state.warning });
      formRef.current?.reset();
      onDone();
      router.refresh();
    } else if (state.error) {
      toast.error(state.error);
    }
    // onDone/router стабильны в пределах диалога
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
}

function FileForm({ onDone }: { onDone: () => void }) {
  const [state, formAction, pending] = useActionState(
    uploadDocument,
    initialState
  );
  const formRef = useRef<HTMLFormElement>(null);
  useFormResult(state, onDone, formRef, "Документ загружен и проиндексирован");

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="file-input">Файл</Label>
        <Input
          id="file-input"
          name="file"
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          required
          className="file:mr-3 file:rounded file:border-0 file:bg-secondary file:px-2 file:py-1 file:text-xs file:font-medium"
        />
        <p className="text-xs text-muted-foreground">
          PDF, DOCX, TXT, Markdown, CSV, XLSX, изображения. До 25 МБ.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="file-title">Название</Label>
        <Input
          id="file-title"
          name="title"
          placeholder="Если не заполнить — возьмём имя файла"
        />
      </div>
      <TypeAndTags idPrefix="file" />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Загружаем и разбираем…" : "Загрузить"}
      </Button>
    </form>
  );
}

function ManualForm({ onDone }: { onDone: () => void }) {
  const [state, formAction, pending] = useActionState(
    createManualDocument,
    initialState
  );
  const formRef = useRef<HTMLFormElement>(null);
  useFormResult(state, onDone, formRef, "Документ сохранён");

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="manual-title">Название</Label>
        <Input id="manual-title" name="title" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="manual-content">Текст</Label>
        <Textarea id="manual-content" name="content" rows={10} required />
      </div>
      <TypeAndTags idPrefix="manual" />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Сохраняем…" : "Сохранить"}
      </Button>
    </form>
  );
}

function LinkForm({ onDone }: { onDone: () => void }) {
  const [state, formAction, pending] = useActionState(
    createLinkDocument,
    initialState
  );
  const formRef = useRef<HTMLFormElement>(null);
  useFormResult(state, onDone, formRef, "Ссылка сохранена");

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="link-title">Название</Label>
        <Input id="link-title" name="title" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="link-url">Ссылка</Label>
        <Input
          id="link-url"
          name="url"
          type="url"
          placeholder="https://vetiver-interior.com/"
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="link-content">Содержание</Label>
        <Textarea id="link-content" name="content" rows={6} />
        <p className="text-xs text-muted-foreground">
          Страницы не скачиваются автоматически — вставьте нужный текст, иначе
          в AI-контекст попадёт только сама ссылка.
        </p>
      </div>
      <TypeAndTags idPrefix="link" />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Сохраняем…" : "Сохранить"}
      </Button>
    </form>
  );
}
