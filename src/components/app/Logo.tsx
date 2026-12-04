import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-navy text-on-navy shadow-card",
        className,
      )}
      aria-hidden="true"
    >
      <span className="absolute -bottom-3 -right-3 size-8 rounded-full bg-teal/70 blur-md" />
      <svg
        viewBox="0 0 24 24"
        className="relative size-[58%]"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 10a8 8 0 0 1 14.5-3.5" />
        <path d="M19 3v4h-4" />
        <path d="M20 14a8 8 0 0 1-14.5 3.5" />
        <path d="M5 21v-4h4" />
      </svg>
    </span>
  );
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span
        className={cn(
          "font-display text-xl font-bold tracking-tight",
          light ? "text-on-navy" : "text-foreground",
        )}
      >
        Campu<span className="text-teal">Swap</span>
      </span>
    </span>
  );
}
