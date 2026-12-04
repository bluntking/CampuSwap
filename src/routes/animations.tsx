import { createFileRoute, Link } from "@tanstack/react-router";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { flushSync } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Eye,
  Gauge,
  LayoutList,
  MapPin,
  MessageCircle,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  UserRound,
} from "lucide-react";
import { Logo } from "@/components/app/Logo";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  PAGE_TRANSITION_PRESETS,
  type PageTransitionDirection,
  type PageTransitionPreset,
  usePageTransitionPreset,
} from "@/lib/page-transitions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/animations")({
  head: () => ({
    meta: [
      { title: "Page Transitions Prototype — CampuSwap" },
      {
        name: "description",
        content:
          "Interactive CampuSwap page-change animation workbench. Compare seven GPU-composited transitions and sync your preferred preset across the app.",
      },
    ],
  }),
  component: AnimationsPrototypePage,
});

interface SimulatedTab {
  id: string;
  label: string;
  path: string;
}

const SIMULATED_TABS: readonly SimulatedTab[] = [
  { id: "market", label: "Marketplace", path: "/market" },
  { id: "iso", label: "ISO Board", path: "/wishboard" },
  { id: "my-listings", label: "My Listings", path: "/my-listings" },
  { id: "detail", label: "Item Detail", path: "/listing/ti-ba-ii" },
  { id: "profile", label: "Profile", path: "/profile" },
] as const;

const FALLBACK_TAB: SimulatedTab = { id: "market", label: "Marketplace", path: "/market" };

const MARKET_SAMPLE = [
  {
    id: "calc",
    title: "TI-BA II Plus Financial Calculator",
    price: "₹1,850",
    badge: "Sell" as const,
    meta: "Like New · Block C · Room 214",
    ago: "18m ago",
  },
  {
    id: "kettle",
    title: "Bajaj 1.5L Stainless Electric Kettle",
    price: "₹450",
    badge: "Sell" as const,
    meta: "Gently Used · Block A · Room 108",
    ago: "2h ago",
  },
  {
    id: "book",
    title: "Principles of Corporate Finance (Brealey Myers)",
    price: "₹0",
    badge: "Freebie" as const,
    meta: "Freebie · Academic Block Locker",
    ago: "4h ago",
  },
];

const ISO_SAMPLE = [
  {
    id: "blazer",
    title: "Black tailored blazer (40R) for Thursday placement panel",
    urgency: "Urgent · Today",
    variant: "urgent" as const,
    meta: "PGDM 2026–28 · Block D · Borrow or rent for 48h",
  },
  {
    id: "stat",
    title: "Scientific calculator or HP 12C before Quant mid-term",
    urgency: "This Week",
    variant: "week" as const,
    meta: "PGPM 2026–27 · Willing to rent for ₹150",
  },
  {
    id: "lamp",
    title: "Warm desk lamp + 4-socket surge strip",
    urgency: "Flexible",
    variant: "flexible" as const,
    meta: "PGDM 2025–27 · Block B · Pickup after 6 PM",
  },
];

const MY_LISTINGS_SAMPLE = [
  {
    id: "l1",
    title: "Logitech MX Keys Mini (Graphite)",
    price: "₹4,200",
    status: "Active",
    views: "38 views · 4 WhatsApp taps",
    stale: false,
  },
  {
    id: "l2",
    title: "IKEA Tertial Study Lamp (Matte Black)",
    price: "₹650",
    status: "Expired · 14+ days (hidden from market)",
    views: "19 views · Ready to relist",
    stale: true,
  },
  {
    id: "l3",
    title: "Casio fx-991EX ClassWiz",
    price: "₹700",
    status: "Sold",
    views: "Handed over on campus",
    stale: false,
  },
];

type SpeedMultiplier = 1 | 2.5;

function AnimationsPrototypePage() {
  const { preset, setPreset, getTransitionClass } = usePageTransitionPreset();

  const [speed, setSpeed] = useState<SpeedMultiplier>(1);
  const [activeIndex, setActiveIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState(0);
  const [direction, setDirection] = useState<PageTransitionDirection>("forward");
  const [replayNonce, setReplayNonce] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [supportsViewTransition, setSupportsViewTransition] = useState(false);

  const navRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [thumb, setThumb] = useState({ left: 0, width: 0, visible: false });

  useEffect(() => {
    setSupportsViewTransition(typeof document !== "undefined" && "startViewTransition" in document);
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const syncThumb = useCallback(() => {
    const el = tabRefs.current[activeIndex];
    if (!el) return;
    const next = { left: el.offsetLeft, width: el.offsetWidth, visible: true };
    setThumb((prev) =>
      prev.left === next.left && prev.width === next.width && prev.visible === next.visible
        ? prev
        : next,
    );
  }, [activeIndex]);

  useLayoutEffect(() => {
    syncThumb();
    const navEl = navRef.current;
    if (!navEl || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => syncThumb());
    ro.observe(navEl);
    for (const el of tabRefs.current) {
      if (el) ro.observe(el);
    }
    return () => ro.disconnect();
  }, [syncThumb]);

  const activeMeta = useMemo(
    () =>
      PAGE_TRANSITION_PRESETS.find((p) => p.id === preset) ??
      PAGE_TRANSITION_PRESETS[0] ?? {
        id: "glide" as const,
        label: "Directional Glide",
        durationMs: 120,
        curve: "cubic-bezier(0.23, 1, 0.32, 1)",
        description: "Directional horizontal glide and opacity settle.",
        properties: ["transform (translate3d)", "opacity"],
      },
    [preset],
  );

  const runViewportTransition = useCallback(
    (
      nextIdx: number,
      dir: PageTransitionDirection,
      activePreset: PageTransitionPreset = preset,
    ) => {
      const canUseNativeVt =
        activePreset === "view" &&
        !reducedMotion &&
        typeof document !== "undefined" &&
        typeof document.startViewTransition === "function";

      if (canUseNativeVt) {
        const root = document.documentElement;
        const prevScale = root.style.getPropertyValue("--page-transition-scale");
        const cleanupVt = () => {
          root.classList.remove("vt-page-swap");
          root.removeAttribute("data-vt-dir");
          if (prevScale) {
            root.style.setProperty("--page-transition-scale", prevScale);
          } else {
            root.style.removeProperty("--page-transition-scale");
          }
        };

        root.classList.add("vt-page-swap");
        root.setAttribute("data-vt-dir", dir);
        root.style.setProperty("--page-transition-scale", String(speed));

        try {
          const transition = document.startViewTransition(() => {
            flushSync(() => {
              setPrevIndex(activeIndex);
              setActiveIndex(nextIdx);
              setDirection(dir);
              setReplayNonce((n) => n + 1);
            });
          });
          transition.finished.finally(cleanupVt);
          return;
        } catch {
          cleanupVt();
        }
      }

      setPrevIndex(activeIndex);
      setActiveIndex(nextIdx);
      setDirection(dir);
      setReplayNonce((n) => n + 1);
    },
    [activeIndex, preset, reducedMotion, speed],
  );

  const handleSelectPreset = (nextPreset: PageTransitionPreset) => {
    setPreset(nextPreset);
    // Step or replay so the user sees the newly chosen curve immediately.
    runViewportTransition(activeIndex, direction, nextPreset);
  };

  const handleSelectTab = (nextIdx: number) => {
    if (nextIdx === activeIndex) {
      runViewportTransition(nextIdx, direction);
      return;
    }
    const dir: PageTransitionDirection = nextIdx < activeIndex ? "backward" : "forward";
    runViewportTransition(nextIdx, dir);
  };

  const handlePrev = () => {
    const nextIdx = (activeIndex - 1 + SIMULATED_TABS.length) % SIMULATED_TABS.length;
    runViewportTransition(nextIdx, "backward");
  };

  const handleNext = () => {
    const nextIdx = (activeIndex + 1) % SIMULATED_TABS.length;
    runViewportTransition(nextIdx, "forward");
  };

  const handleReplay = () => {
    runViewportTransition(activeIndex, direction);
  };

  const currentTab = SIMULATED_TABS[activeIndex] ?? FALLBACK_TAB;
  const previousTab = SIMULATED_TABS[prevIndex] ?? FALLBACK_TAB;
  const effectiveDuration = Math.round(activeMeta.durationMs * speed);
  const stageClass =
    preset === "view" && supportsViewTransition && !reducedMotion
      ? ""
      : getTransitionClass(direction);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/92 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-2 px-4 py-2.5 md:px-7">
          <Link
            to="/"
            className="inline-flex min-h-[44px] shrink-0 items-center"
            aria-label="CampuSwap home"
          >
            <Logo />
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="outline" className="min-h-[44px] px-3 text-xs sm:text-sm">
              <Link to="/">
                <ArrowLeft className="size-4" />
                <span className="hidden sm:inline">Back to landing</span>
                <span className="sm:hidden">Home</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] px-4 py-6 md:px-7 md:py-10">
        {/* Editorial intro */}
        <section className="flex flex-col justify-between gap-4 border-b border-border pb-6 md:flex-row md:items-end">
          <div className="max-w-[660px]">
            <h1 className="font-display text-[clamp(2rem,4.5vw,3.1rem)] font-normal leading-[1.02] tracking-[-0.025em] text-balance">
              Page transitions, tuned on the broadsheet.
            </h1>
            <p className="mt-2.5 text-[0.96rem] leading-relaxed text-muted-foreground text-pretty">
              Compare all seven CampuSwap route transitions in an interactive five-tab campus
              viewport. Selecting a preset saves it to this browser and updates real navigation
              across the app immediately.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {reducedMotion && (
              <Badge variant="urgent" className="min-h-[32px] px-2.5">
                OS reduced motion active
              </Badge>
            )}
            <Badge variant="verified" className="min-h-[32px] px-2.5 font-mono text-[11px]">
              <Check className="size-3.5" />
              Active: {activeMeta.label}
            </Badge>
          </div>
        </section>

        {/* Main workbench: Preset picker + Simulated viewport */}
        <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-start lg:gap-8">
          {/* Preset selector */}
          <div aria-label="Page transition presets">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-sans text-sm font-semibold tracking-tight text-foreground">
                Transition presets (7)
              </h2>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {speed === 1 ? "1x Real" : "2.5x Slow-mo"}
              </span>
            </div>

            <div className="divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card">
              {PAGE_TRANSITION_PRESETS.map((item, idx) => {
                const selected = item.id === preset;
                const scaledMs = Math.round(item.durationMs * speed);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectPreset(item.id)}
                    className={cn(
                      "flex min-h-[56px] w-full cursor-pointer items-start gap-3 px-3.5 py-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring active:scale-[0.99]",
                      selected ? "bg-surface-2" : "bg-card hover:bg-surface-2/60",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 font-mono text-xs font-medium tabular-nums",
                        selected ? "text-primary" : "text-ink-faint",
                      )}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={cn(
                            "text-sm font-semibold",
                            selected ? "text-foreground" : "text-foreground/90",
                          )}
                        >
                          {item.label}
                        </span>
                        <span
                          className={cn(
                            "rounded-[4px] border px-1.5 py-0.5 font-mono text-[11px] tabular-nums",
                            selected
                              ? "border-primary/40 bg-accent-soft text-primary"
                              : "border-border bg-background text-muted-foreground",
                          )}
                        >
                          {scaledMs}ms
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive viewport + live spec readout */}
          <div className="min-w-0 space-y-4">
            {/* Transport & speed controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-card p-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrev}
                  className="min-h-[44px] px-3"
                >
                  <ArrowLeft className="size-4" />
                  Prev
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleNext}
                  className="min-h-[44px] px-3"
                >
                  Next
                  <ArrowRight className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="soft"
                  onClick={handleReplay}
                  className="min-h-[44px] px-3"
                >
                  <RotateCcw className="size-4" />
                  Replay
                </Button>
              </div>

              {/* Speed multiplier segmented toggle */}
              <div
                role="group"
                aria-label="Animation speed multiplier"
                className="inline-flex rounded-[8px] border border-border bg-background p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={speed === 1}
                  onClick={() => setSpeed(1)}
                  className={cn(
                    "inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[6px] px-3 font-mono text-xs font-medium tabular-nums transition-colors",
                    speed === 1
                      ? "bg-surface-2 text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Gauge className="size-3.5" />
                  1x Real
                </button>
                <button
                  type="button"
                  aria-pressed={speed === 2.5}
                  onClick={() => setSpeed(2.5)}
                  className={cn(
                    "inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-[6px] px-3 font-mono text-xs font-medium tabular-nums transition-colors",
                    speed === 2.5
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  2.5x Slow-mo
                </button>
              </div>
            </div>

            {/* Simulated CampuSwap App Viewport */}
            <div
              className="overflow-hidden rounded-[12px] border border-hairline-strong bg-background shadow-card"
              style={
                {
                  "--page-transition-scale": String(speed),
                } as CSSProperties
              }
            >
              {/* Simulated AppShell Header */}
              <div className="border-b border-border bg-card/80 px-3.5 py-2.5 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex size-6 items-center justify-center rounded-[6px] bg-primary font-display text-xs text-primary-foreground">
                      C
                    </span>
                    <span className="font-display text-lg leading-none tracking-[-0.02em]">
                      Campu<span className="text-primary">Swap</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                    <Badge
                      variant={direction === "forward" ? "secondary" : "outline"}
                      className="font-mono text-[11px] tabular-nums"
                    >
                      {direction === "forward" ? "Forward ->" : "<- Backward"}
                    </Badge>
                    <span className="hidden tabular-nums sm:inline">
                      {previousTab.path} -&gt; {currentTab.path}
                    </span>
                  </div>
                </div>

                {/* 5-Tab Simulated Nav with sliding segmented thumb */}
                <div
                  ref={navRef}
                  role="tablist"
                  aria-label="Simulated CampuSwap pages"
                  className="no-scrollbar relative flex items-center gap-0.5 overflow-x-auto rounded-[9px] border border-border bg-background p-[3px]"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[3px] bottom-[3px] left-0 rounded-[6px] border border-border bg-surface-2"
                    style={{
                      width: `${thumb.width}px`,
                      transform: `translateX(${thumb.left}px)`,
                      opacity: thumb.visible ? 1 : 0,
                      transition:
                        "transform 170ms var(--ease-out), width 160ms var(--ease-out), opacity 100ms ease",
                    }}
                  />
                  {SIMULATED_TABS.map((tab, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={tab.id}
                        ref={(el) => {
                          tabRefs.current[idx] = el;
                        }}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => handleSelectTab(idx)}
                        className={cn(
                          "relative z-10 inline-flex min-h-[40px] shrink-0 cursor-pointer items-center whitespace-nowrap px-3 text-xs font-medium transition-colors duration-150 sm:text-[0.82rem]",
                          isActive
                            ? "text-foreground"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Animated Page Stage */}
              <div className="relative min-h-[340px] overflow-hidden bg-background p-4 sm:min-h-[360px] sm:p-6">
                <div
                  key={`${currentTab.id}-${replayNonce}`}
                  className={stageClass}
                  style={
                    preset === "view" && supportsViewTransition && !reducedMotion
                      ? ({ viewTransitionName: "proto-stage" } as CSSProperties)
                      : undefined
                  }
                >
                  <SimulatedPageView tabId={currentTab.id} activePresetLabel={activeMeta.label} />
                </div>
              </div>
            </div>

            {/* Live Transition Spec Readout */}
            <div className="rounded-[10px] border border-border bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Live transition spec · {activeMeta.label}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">{activeMeta.description}</p>
                </div>
                {preset === "view" && (
                  <Badge variant={supportsViewTransition ? "verified" : "secondary"}>
                    {supportsViewTransition
                      ? "document.startViewTransition() active"
                      : "CSS fallback active"}
                  </Badge>
                )}
              </div>

              <dl className="mt-3.5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    Duration
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-foreground">
                    {activeMeta.durationMs}ms
                    {speed > 1 && activeMeta.durationMs > 0 && (
                      <span className="ml-1.5 text-xs text-primary">
                        ({effectiveDuration}ms @ 2.5x)
                      </span>
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    Easing curve
                  </dt>
                  <dd className="mt-1 break-all font-mono text-xs text-foreground">
                    {activeMeta.curve}
                  </dd>
                </div>

                <div>
                  <dt className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    GPU properties
                  </dt>
                  <dd className="mt-1 flex flex-wrap gap-1.5">
                    {activeMeta.properties.map((prop) => (
                      <span
                        key={prop}
                        className="rounded-[4px] border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground"
                      >
                        {prop}
                      </span>
                    ))}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function SimulatedPageView({
  tabId,
  activePresetLabel,
}: {
  tabId: string;
  activePresetLabel: string;
}) {
  if (tabId === "market") {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border pb-3">
          <div>
            <h3 className="font-display text-2xl leading-none tracking-[-0.02em]">Marketplace</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Verified listings from Great Lakes students · Active last 14 days
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="default">All (24)</Badge>
            <Badge variant="secondary">Freebies</Badge>
            <Badge variant="secondary">Under ₹500</Badge>
          </div>
        </div>

        <div className="divide-y divide-border rounded-[8px] border border-border bg-card">
          {MARKET_SAMPLE.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Store className="size-3.5 shrink-0 text-primary" />
                  <span className="truncate text-sm font-semibold">{item.title}</span>
                  <Badge variant={item.badge === "Freebie" ? "freebie" : "sell"}>
                    {item.badge}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{item.meta}</p>
              </div>
              <div className="text-right">
                <div className="font-mono text-sm font-semibold tabular-nums">{item.price}</div>
                <div className="font-mono text-[11px] text-muted-foreground">{item.ago}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tabId === "iso") {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border pb-3">
          <div>
            <h3 className="font-display text-2xl leading-none tracking-[-0.02em]">ISO Board</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Urgent requests pin to the top so classmates can lend or pass items down.
            </p>
          </div>
          <Badge variant="iso">
            <Sparkles className="size-3" /> 3 active asks
          </Badge>
        </div>

        <div className="divide-y divide-border rounded-[8px] border border-border bg-card">
          {ISO_SAMPLE.map((iso) => (
            <div key={iso.id} className="space-y-1.5 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground">{iso.title}</span>
                <Badge variant={iso.variant}>{iso.urgency}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{iso.meta}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tabId === "my-listings") {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border pb-3">
          <div>
            <h3 className="font-display text-2xl leading-none tracking-[-0.02em]">My Listings</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Listings auto-hide after 14 days without an update; relist anytime with a price drop.
            </p>
          </div>
          <Badge variant="secondary">
            <LayoutList className="size-3" /> 3 items
          </Badge>
        </div>

        <div className="divide-y divide-border rounded-[8px] border border-border bg-card">
          {MY_LISTINGS_SAMPLE.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-semibold">{item.title}</span>
                  <Badge
                    variant={item.stale ? "urgent" : item.status === "Sold" ? "sold" : "verified"}
                  >
                    {item.status}
                  </Badge>
                </div>
                <p className="mt-1 font-mono text-[11px] tabular-nums text-muted-foreground">
                  {item.views}
                </p>
              </div>
              <span className="font-mono text-sm font-semibold tabular-nums">{item.price}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tabId === "detail") {
    return (
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-[180px_minmax(0,1fr)]">
        <div className="flex aspect-square items-center justify-center rounded-[10px] border border-border bg-card p-4">
          <svg
            viewBox="0 0 120 120"
            className="size-24 text-primary"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            aria-hidden="true"
          >
            <rect x="24" y="14" width="72" height="92" rx="8" className="stroke-foreground/60" />
            <rect
              x="34"
              y="24"
              width="52"
              height="22"
              rx="3"
              className="fill-accent-soft stroke-primary"
            />
            <circle cx="42" cy="62" r="4" />
            <circle cx="60" cy="62" r="4" />
            <circle cx="78" cy="62" r="4" />
            <circle cx="42" cy="78" r="4" />
            <circle cx="60" cy="78" r="4" />
            <circle cx="78" cy="78" r="4" />
            <rect
              x="38"
              y="90"
              width="44"
              height="8"
              rx="3"
              className="fill-primary/20 stroke-primary"
            />
          </svg>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="sell">
              <Tag className="size-3" /> Sell
            </Badge>
            <Badge variant="verified">
              <ShieldCheck className="size-3" /> Verified Great Lakes
            </Badge>
          </div>
          <h3 className="font-display text-2xl leading-tight tracking-[-0.02em]">
            TI-BA II Plus Financial Calculator
          </h3>
          <div className="font-mono text-xl font-semibold tabular-nums text-foreground">₹1,850</div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Used for Term 1 & Term 2 corporate finance exams. Fresh battery installed last week,
            protective slide cover included.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" /> Academic Block Atrium
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" /> Posted 18m ago
            </span>
            <span className="inline-flex items-center gap-1 text-whatsapp">
              <MessageCircle className="size-3.5" /> WhatsApp ready
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex items-center gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 font-mono text-sm font-semibold">
            GL
          </div>
          <div>
            <h3 className="font-display text-2xl leading-none tracking-[-0.02em]">
              Campus Profile
            </h3>
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              student@greatlakes.edu.in · PGDM 2026–28
            </p>
          </div>
        </div>
        <Badge variant="verified">
          <UserRound className="size-3" /> Active Member
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-[8px] border border-border bg-card p-3.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            Page transition preset
          </div>
          <div className="mt-1 flex items-center gap-2 text-sm font-semibold">
            <Eye className="size-4 text-primary" />
            {activePresetLabel}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Synced live via localStorage and custom window event.
          </p>
        </div>

        <div className="rounded-[8px] border border-border bg-card p-3.5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            Campus WhatsApp handoff
          </div>
          <div className="mt-1 font-mono text-sm font-semibold tabular-nums">+91 98765 43210</div>
          <p className="mt-1 text-xs text-muted-foreground">
            Only visible to verified @greatlakes.edu.in members.
          </p>
        </div>
      </div>
    </div>
  );
}
