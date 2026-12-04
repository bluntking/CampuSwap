import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  tone = "teal",
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  tone?: "teal" | "amber";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-3xl border border-dashed bg-card/60 px-6 py-14 text-center animate-fade-up",
        className,
      )}
    >
      <div className="relative mb-5">
        <div
          className={cn(
            "absolute inset-0 rounded-full blur-2xl",
            tone === "amber" ? "bg-amber/40" : "bg-teal/30",
          )}
        />
        <div
          className={cn(
            "relative flex size-16 items-center justify-center rounded-2xl animate-float",
            tone === "amber" ? "bg-amber-soft text-amber-foreground" : "bg-teal-soft text-teal",
          )}
        >
          <Icon className="size-8" />
        </div>
      </div>
      <h3 className="font-sans text-lg font-semibold tracking-normal">{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
