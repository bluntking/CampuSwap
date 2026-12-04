import { LogoMark } from "@/components/app/Logo";

export function PageLoader() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
      <LogoMark className="size-12 animate-pulse" />
      <div className="h-1 w-24 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/2 animate-[fade-up_1s_ease-in-out_infinite_alternate] rounded-full bg-teal" />
      </div>
    </div>
  );
}
