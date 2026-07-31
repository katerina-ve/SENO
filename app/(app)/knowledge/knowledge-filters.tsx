"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  KNOWLEDGE_DOC_TYPES,
  KNOWLEDGE_DOC_TYPE_LABELS,
} from "@/shared/constants";

const ALL = "__all__";

export function KnowledgeFilters({ tags }: { tags: string[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  /*
    Поле поиска неуправляемое: key завязан на адрес, поэтому при переходе
    «назад» или сбросе фильтров React пересоздаёт input с актуальным значением —
    синхронизация через эффект не нужна.
  */
  const urlQuery = searchParams.get("q") ?? "";

  const currentType = searchParams.get("type") ?? ALL;
  const currentTag = searchParams.get("tag") ?? ALL;
  const hasFilters = Boolean(
    searchParams.get("q") || searchParams.get("type") || searchParams.get("tag")
  );

  const apply = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (!value || value === ALL) next.delete(key);
      else next.set(key, value);
    }
    const qs = next.toString();
    startTransition(() => router.push(qs ? `/knowledge?${qs}` : "/knowledge"));
  };

  return (
    <form
      className="flex flex-col gap-2 sm:flex-row sm:items-center"
      onSubmit={(event) => {
        event.preventDefault();
        const value = new FormData(event.currentTarget).get("q");
        apply({ q: String(value ?? "").trim() || null });
      }}
    >
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          key={urlQuery}
          name="q"
          defaultValue={urlQuery}
          placeholder="Поиск по документам и фрагментам…"
          aria-label="Поиск по базе знаний"
          className="pl-9"
        />
      </div>

      <Select
        value={currentType}
        onValueChange={(value) => apply({ type: value })}
      >
        <SelectTrigger className="w-full sm:w-[190px]" aria-label="Категория">
          <SelectValue placeholder="Категория" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>Все категории</SelectItem>
          {KNOWLEDGE_DOC_TYPES.map((type) => (
            <SelectItem key={type} value={type}>
              {KNOWLEDGE_DOC_TYPE_LABELS[type]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {tags.length > 0 ? (
        <Select value={currentTag} onValueChange={(value) => apply({ tag: value })}>
          <SelectTrigger className="w-full sm:w-[160px]" aria-label="Тег">
            <SelectValue placeholder="Тег" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Все теги</SelectItem>
            {tags.map((tag) => (
              <SelectItem key={tag} value={tag}>
                {tag}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      <Button type="submit" variant="secondary" disabled={isPending}>
        Найти
      </Button>

      {hasFilters ? (
        <Button
          type="button"
          variant="ghost"
          onClick={() => startTransition(() => router.push("/knowledge"))}
        >
          <X />
          Сбросить
        </Button>
      ) : null}
    </form>
  );
}
