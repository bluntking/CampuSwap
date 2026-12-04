import { useCallback, useEffect, useState } from "react";

export type PageTransitionPreset = "glide" | "blur" | "lift" | "spring" | "wipe" | "view" | "none";

export type PageTransitionDirection = "forward" | "backward";

export interface PageTransitionMeta {
  id: PageTransitionPreset;
  label: string;
  durationMs: number;
  curve: string;
  description: string;
  properties: readonly string[];
}

export const PAGE_TRANSITION_STORAGE_KEY = "campuswap-page-transition";
export const PAGE_TRANSITION_EVENT = "campuswap-transition-change";
export const DEFAULT_PAGE_TRANSITION: PageTransitionPreset = "view";

export const ROUTE_ORDER = [
  "/market",
  "/wishboard",
  "/my-listings",
  "/moderation",
  "/admin",
  "/sell",
  "/profile",
] as const;

export function getRouteIndex(path: string): number {
  const idx = ROUTE_ORDER.findIndex((r) => path === r || path.startsWith(`${r}/`));
  return idx === -1 ? 0 : idx;
}

export function getRouteDirection(fromPath: string, toPath: string): PageTransitionDirection {
  return getRouteIndex(toPath) < getRouteIndex(fromPath) ? "backward" : "forward";
}

export function supportsNativeViewTransition(): boolean {
  return typeof document !== "undefined" && typeof document.startViewTransition === "function";
}

export const PAGE_TRANSITION_PRESETS: readonly PageTransitionMeta[] = [
  {
    id: "glide",
    label: "Directional Glide",
    durationMs: 120,
    curve: "cubic-bezier(0.23, 1, 0.32, 1)",
    description:
      "Subtle 10px directional horizontal glide and opacity settle that tracks tab order without delaying interaction.",
    properties: ["transform (translate3d)", "opacity"],
  },
  {
    id: "blur",
    label: "Masking Blur Crossfade",
    durationMs: 190,
    curve: "cubic-bezier(0.23, 1, 0.32, 1)",
    description:
      "Optical 3px blur veil paired with a 0.985 scale settle to soften dense marketplace-to-detail swaps.",
    properties: ["filter (blur)", "transform (translate3d, scale)", "opacity"],
  },
  {
    id: "lift",
    label: "Editorial Paper Lift",
    durationMs: 210,
    curve: "cubic-bezier(0.23, 1, 0.32, 1)",
    description:
      "Broadsheet sheet lifts 10px upward from 0.985 scale with --ease-out, giving every page an ink-on-paper settle.",
    properties: ["transform (translateY, scale)", "opacity"],
  },
  {
    id: "spring",
    label: "Tactile Spring Snap",
    durationMs: 280,
    curve:
      "linear(0, 0.009, 0.035 2.1%, 0.281 6.7%, 0.938 16.7%, 1.149 24.3%, 1.051 39.6%, 0.974 53.8%, 1)",
    description:
      "Directional slide powered by a multi-stop CSS linear() spring curve with controlled transform overshoot and --ease-out fallback.",
    properties: ["transform (translate3d, scale)", "opacity"],
  },
  {
    id: "wipe",
    label: "Broadsheet Inset Wipe",
    durationMs: 220,
    curve: "cubic-bezier(0.77, 0, 0.175, 1)",
    description:
      "Crisp directional editorial reveal using GPU-composited clip-path: inset(...) along the reading axis.",
    properties: ["clip-path (inset)", "transform (translate3d)", "opacity"],
  },
  {
    id: "view",
    label: "Native View Transition",
    durationMs: 220,
    curve: "cubic-bezier(0.23, 1, 0.32, 1)",
    description:
      "Uses document.startViewTransition() for simultaneous old-out and new-in crossfade, with directional CSS fallback.",
    properties: ["ViewTransition API", "transform (translate3d)", "opacity"],
  },
  {
    id: "none",
    label: "Instant Baseline",
    durationMs: 0,
    curve: "none",
    description:
      "Zero-duration hard cut with no animated frames — ideal for comparison or reduced-motion expectations.",
    properties: ["none (0ms)"],
  },
] as const;

const PRESET_CLASS_MAP: Record<
  Exclude<PageTransitionPreset, "none">,
  Record<PageTransitionDirection, string>
> = {
  glide: {
    forward: "page-transition-glide-forward",
    backward: "page-transition-glide-backward",
  },
  blur: {
    forward: "page-transition-blur-forward",
    backward: "page-transition-blur-backward",
  },
  lift: {
    forward: "page-transition-lift-forward",
    backward: "page-transition-lift-backward",
  },
  spring: {
    forward: "page-transition-spring-forward",
    backward: "page-transition-spring-backward",
  },
  wipe: {
    forward: "page-transition-wipe-forward",
    backward: "page-transition-wipe-backward",
  },
  view: {
    forward: "page-transition-view-forward",
    backward: "page-transition-view-backward",
  },
};

export function isPageTransitionPreset(value: unknown): value is PageTransitionPreset {
  return (
    value === "glide" ||
    value === "blur" ||
    value === "lift" ||
    value === "spring" ||
    value === "wipe" ||
    value === "view" ||
    value === "none"
  );
}

export function readStoredPageTransition(): PageTransitionPreset {
  if (typeof window === "undefined") return DEFAULT_PAGE_TRANSITION;
  try {
    const raw = window.localStorage.getItem(PAGE_TRANSITION_STORAGE_KEY);
    return isPageTransitionPreset(raw) ? raw : DEFAULT_PAGE_TRANSITION;
  } catch {
    return DEFAULT_PAGE_TRANSITION;
  }
}

export function getTransitionClassForPreset(
  preset: PageTransitionPreset,
  dir: PageTransitionDirection,
): string {
  if (preset === "none") return "";
  return PRESET_CLASS_MAP[preset][dir];
}

export function usePageTransitionPreset() {
  const [preset, setPresetState] = useState<PageTransitionPreset>(DEFAULT_PAGE_TRANSITION);

  useEffect(() => {
    setPresetState(readStoredPageTransition());

    const handleCustomEvent = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (isPageTransitionPreset(detail)) {
        setPresetState(detail);
      } else {
        setPresetState(readStoredPageTransition());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== PAGE_TRANSITION_STORAGE_KEY) return;
      setPresetState(
        isPageTransitionPreset(event.newValue) ? event.newValue : DEFAULT_PAGE_TRANSITION,
      );
    };

    window.addEventListener(PAGE_TRANSITION_EVENT, handleCustomEvent);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(PAGE_TRANSITION_EVENT, handleCustomEvent);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const setPreset = useCallback((next: PageTransitionPreset) => {
    setPresetState(next);
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(PAGE_TRANSITION_STORAGE_KEY, next);
    } catch {
      /* ignore storage errors in private browsing */
    }
    window.dispatchEvent(
      new CustomEvent<PageTransitionPreset>(PAGE_TRANSITION_EVENT, { detail: next }),
    );
  }, []);

  const getTransitionClass = useCallback(
    (dir: PageTransitionDirection) => getTransitionClassForPreset(preset, dir),
    [preset],
  );

  return { preset, setPreset, getTransitionClass };
}
