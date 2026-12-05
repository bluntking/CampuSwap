export type PageTransitionDirection = "forward" | "backward";

export const ROUTE_ORDER = [
  "/market",
  "/wishboard",
  "/lost-and-found",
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
