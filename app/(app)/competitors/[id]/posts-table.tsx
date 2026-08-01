"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { ExternalLink, Inbox, Trash2 } from "lucide-react";
import { toast } from "sonner";

import type { CompetitorPost } from "@/lib/db/schema";
import { deletePost } from "@/lib/competitors/actions";
import {
  CONTENT_FORMATS,
  CONTENT_FORMAT_LABELS,
  type ContentFormat,
} from "@/shared/constants";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/vetiver/empty-state";

const ALL = "__all__";

const SORT_LABELS: Record<string, string> = {
  date: "По дате",
  likes: "По лайкам",
  views: "По просмотрам",
  saves: "По сохранениям",
};

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
});

function metric(value: number | undefined) {
  return value == null ? "—" : new Intl.NumberFormat("ru-RU").format(value);
}

export function PostsTable({
  posts,
  competitorId,
  canEdit,
  activeFormat,
  activeSort,
}: {
  posts: CompetitorPost[] | null;
  competitorId: string;
  canEdit: boolean;
  activeFormat?: ContentFormat;
  activeSort: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [expanded, setExpanded] = useState<string | null>(null);

  const apply = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (!value || value === ALL) next.delete(key);
      else next.set(key, value);
    }
    const qs = next.toString();
    startTransition(() =>
      router.push(
        qs ? `/competitors/${competitorId}?${qs}` : `/competitors/${competitorId}`
      )
    );
  };

  const handleDelete = (postId: string) => {
    startTransition(async () => {
      const result = await deletePost(postId, competitorId);
      if (result.error) toast.error(result.error);
      else {
        toast.success("Публикация удалена");
        router.refresh();
      }
    });
  };

  if (posts === null) {
    return (
      <Card className="border-destructive/40 bg-destructive/5">
        <CardContent className="text-sm text-destructive">
          Не удалось загрузить публикации: база данных недоступна.
        </CardContent>
      </Card>
    );
  }

  const hasFilter = Boolean(activeFormat);

  if (posts.length === 0 && !hasFilter) {
    return (
      <EmptyState
        icon={Inbox}
        title="Публикаций пока нет"
        description={
          canEdit
            ? "Добавьте публикации вручную или импортируйте таблицу CSV/XLSX: дата, формат, тема, текст и метрики. Без них AI-анализ невозможен."
            : "Публикации загружают администратор и SMM-специалист."
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Select
          value={activeFormat ?? ALL}
          onValueChange={(value) => apply({ format: value })}
        >
          <SelectTrigger size="sm" className="w-[170px]" aria-label="Формат">
            <SelectValue placeholder="Формат" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Все форматы</SelectItem>
            {CONTENT_FORMATS.map((format) => (
              <SelectItem key={format} value={format}>
                {CONTENT_FORMAT_LABELS[format]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={activeSort} onValueChange={(value) => apply({ sort: value })}>
          <SelectTrigger size="sm" className="w-[180px]" aria-label="Сортировка">
            <SelectValue placeholder="Сортировка" />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(SORT_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {posts.length === 0 ? (
        <Card>
          <CardContent className="text-sm text-muted-foreground">
            С выбранным фильтром публикаций нет.
          </CardContent>
        </Card>
      ) : (
        <Card className="py-0">
          <CardContent className="px-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Дата</TableHead>
                  <TableHead>Формат</TableHead>
                  <TableHead className="min-w-[220px]">Тема</TableHead>
                  <TableHead className="text-right">Лайки</TableHead>
                  <TableHead className="text-right">Комм.</TableHead>
                  <TableHead className="text-right">Просм.</TableHead>
                  <TableHead className="text-right">Сохр.</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {posts.map((post) => (
                  <TableRow
                    key={post.id}
                    className="cursor-pointer align-top"
                    onClick={() =>
                      setExpanded(expanded === post.id ? null : post.id)
                    }
                  >
                    <TableCell className="text-muted-foreground">
                      {post.publicationDate
                        ? dateFormatter.format(new Date(post.publicationDate))
                        : "—"}
                    </TableCell>
                    <TableCell>
                      {post.format ? (
                        <Badge variant="secondary">
                          {CONTENT_FORMAT_LABELS[post.format]}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-[420px] whitespace-normal">
                      <span className="font-medium">
                        {post.topic ?? "Без темы"}
                      </span>
                      {post.hook ? (
                        <span className="block text-xs text-muted-foreground">
                          Хук: {post.hook}
                        </span>
                      ) : null}
                      {expanded === post.id && post.caption ? (
                        <span className="mt-2 block text-xs whitespace-pre-wrap text-muted-foreground">
                          {post.caption}
                        </span>
                      ) : null}
                      {post.sourceType !== "manual" ? (
                        <Badge variant="outline" className="mt-1 font-normal">
                          импорт
                        </Badge>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {metric(post.metrics?.likes)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {metric(post.metrics?.comments)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {metric(post.metrics?.views)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {metric(post.metrics?.saves)}
                    </TableCell>
                    <TableCell>
                      <div
                        className="flex items-center justify-end gap-1"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {post.url ? (
                          <Button variant="ghost" size="icon" asChild>
                            <a
                              href={post.url}
                              target="_blank"
                              rel="noreferrer noopener"
                            >
                              <ExternalLink />
                              <span className="sr-only">Открыть публикацию</span>
                            </a>
                          </Button>
                        ) : null}
                        {canEdit ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(post.id)}
                          >
                            <Trash2 />
                            <span className="sr-only">Удалить публикацию</span>
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      <p className="text-xs text-muted-foreground">
        Нажмите на строку, чтобы раскрыть текст публикации.
      </p>
    </div>
  );
}
