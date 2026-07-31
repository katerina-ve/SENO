import type { Metadata } from "next";
import { MessageSquare } from "lucide-react";

import { requireUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/vetiver/page-header";
import { EmptyState } from "@/components/vetiver/empty-state";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "AI-чат" };

const QUICK_COMMANDS = [
  "Проанализируй этих конкурентов",
  "Составь план на следующую неделю",
  "Создай карусель про дренаж",
  "Переделай текст спокойнее",
  "Добавь больше экспертности",
  "Какие темы мы давно не публиковали?",
];

export default async function ChatPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="AI-чат"
        description="Чат с быстрыми командами: анализ, планы, генерация материалов. Всё созданное сохраняется в проект."
      />
      <EmptyState
        icon={MessageSquare}
        title="Чат ещё не подключён"
        description="AI-чат станет доступен после генераторов контента — он использует те же промты и базу знаний."
        stage="Появится на этапе 8 «AI-чат»"
      />
      <div className="space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          Примеры будущих команд:
        </p>
        <div className="flex flex-wrap gap-2">
          {QUICK_COMMANDS.map((command) => (
            <Badge key={command} variant="outline" className="font-normal">
              {command}
            </Badge>
          ))}
        </div>
      </div>
    </>
  );
}
