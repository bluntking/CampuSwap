export function PageLoader() {
  return (
    <div
      className="flex min-h-[70vh] flex-col items-center justify-center px-4"
      role="status"
      aria-label="Loading CampuSwap"
    >
      <div className="flex w-full max-w-[320px] flex-col items-center gap-3.5 text-center">
        <div className="overflow-hidden">
          <span className="inline-block font-display text-[clamp(2.1rem,5vw,2.75rem)] font-normal leading-[1.05] tracking-normal text-foreground animate-[curtainUp_650ms_var(--ease-out)_both]">
            Campu<span className="text-primary">Swap</span>
          </span>
        </div>
        <div className="relative h-[1.5px] w-full overflow-hidden bg-border">
          <div className="absolute inset-0 origin-left bg-primary animate-[ruleSweep_1.5s_var(--ease-in-out)_infinite]" />
        </div>
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground animate-[curtainFade_850ms_var(--ease-out)_both]">
          Great Lakes · Chennai
        </span>
      </div>
    </div>
  );
}
