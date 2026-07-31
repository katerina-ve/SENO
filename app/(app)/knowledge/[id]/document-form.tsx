"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import type { KnowledgeDocument } from "@/lib/db/schema";
import {
  updateDocument,
  type KnowledgeFormState,
} from "@/lib/knowledge/actions";
import {
  KNOWLEDGE_DOC_TYPES,
  KNOWLEDGE_DOC_TYPE_LABELS,
} from "@/shared/constants";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

const initialState: KnowledgeFormState = {};

export function DocumentForm({
  document,
  readOnly,
}: {
  document: KnowledgeDocument;
  readOnly: boolean;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    updateDocument,
    initialState
  );

  useEffect(() => {
    if (state.success) {
      toast.success("Документ сохранён и переиндексирован");
      router.refresh();
    } else if (state.error) {
      toast.error(state.error);
    }
    // router стабилен
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={document.id} />
      <Card>
        <CardHeader>
          <CardTitle>Содержание</CardTitle>
          <CardDescription>
            {readOnly
              ? "Контент-мейкер может читать документы, но не изменять их."
              : "Текст можно исправить — например, дополнить распознанный PDF или убрать лишнее. После сохранения фрагменты пересобираются."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="doc-title">Название</Label>
              <Input
                id="doc-title"
                name="title"
                defaultValue={document.title}
                disabled={readOnly}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="doc-type">Категория</Label>
              <Select
                name="type"
                defaultValue={document.type}
                disabled={readOnly}
              >
                <SelectTrigger id="doc-type" className="w-full">
                  <SelectValue />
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="doc-tags">Теги</Label>
            <Input
              id="doc-tags"
              name="tags"
              defaultValue={(document.tags ?? []).join(", ")}
              disabled={readOnly}
              placeholder="через запятую"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="doc-content">Текст документа</Label>
            <Textarea
              id="doc-content"
              name="content"
              rows={16}
              defaultValue={document.parsedText ?? ""}
              disabled={readOnly}
              className="font-mono text-xs"
            />
          </div>

          {!readOnly ? (
            <div className="flex justify-end">
              <Button type="submit" disabled={pending}>
                {pending ? "Сохраняем…" : "Сохранить и переиндексировать"}
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </form>
  );
}
