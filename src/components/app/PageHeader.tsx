import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
      <div className="min-w-0">
        <span className="block font-mono text-[11px] font-medium uppercase leading-none tracking-[0.14em] text-primary">
          {eyebrow}
        </span>
        <h1 className="mt-1.5 font-display text-4xl font-normal leading-tight tracking-normal text-foreground">
          {title}
        </h1>
        <p className="mt-1.5 truncate text-sm leading-5 text-muted-foreground">{subtitle}</p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
