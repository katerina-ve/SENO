import { cn } from "@/lib/utils";

export function VetiverLogo({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-baseline gap-2 select-none", className)}>
      <span className="font-display text-xl leading-none tracking-wide text-foreground">
        Vetiver
      </span>
      <span className="text-[0.65rem] font-medium tracking-[0.2em] uppercase text-muted-foreground max-[400px]:hidden">
        Content OS
      </span>
    </div>
  );
}
