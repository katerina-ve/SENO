import type { LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  stage,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  /** Номер и название будущего этапа, если раздел ещё не реализован */
  stage?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-card/50 px-6 py-16 text-center",
        className
      )}
    >
      {Icon ? (
        <div className="flex size-12 items-center justify-center rounded-full bg-accent">
          <Icon className="size-5 text-accent-foreground" aria-hidden />
        </div>
      ) : null}
      <div className="space-y-1.5">
        <p className="font-medium text-foreground">{title}</p>
        {description ? (
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {stage ? <Badge variant="secondary">{stage}</Badge> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
