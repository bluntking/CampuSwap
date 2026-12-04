import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex size-[34px] shrink-0 items-center justify-center rounded-[9px] bg-primary text-primary-foreground transition-transform duration-200",
        className,
      )}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        className="relative size-[56%]"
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

export function Logo({ className }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("group inline-flex items-center gap-2.5", className)}>
      <LogoMark className="group-active:scale-90 group-active:-rotate-12" />
      <span className="font-display text-[1.55rem] font-normal leading-none tracking-[-0.02em] text-foreground">
        Campu<span className="text-primary">Swap</span>
      </span>
    </span>
  );
}
