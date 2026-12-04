import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { PageLoader } from "./components/app/PageLoader";
import { getRouteDirection, readStoredPageTransition } from "./lib/page-transitions";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60_000,
        gcTime: 15 * 60_000,
        refetchOnWindowFocus: false,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadDelay: 0,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    defaultPendingComponent: PageLoader,
    defaultPendingMs: 250,
    defaultPendingMinMs: 120,
  });

  if (typeof window !== "undefined") {
    let cleanupTimer: number | undefined;

    const clearVtAttributes = () => {
      const root = document.documentElement;
      root.classList.remove("vt-page-swap");
      root.removeAttribute("data-vt-dir");
    };

    router.subscribe("onBeforeNavigate", ({ fromLocation, toLocation }) => {
      if (cleanupTimer !== undefined) {
        window.clearTimeout(cleanupTimer);
        cleanupTimer = undefined;
      }
      const useVt =
        readStoredPageTransition() === "view" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
        typeof document.startViewTransition === "function" &&
        !!fromLocation &&
        fromLocation.pathname !== toLocation.pathname;

      router.shouldViewTransition = useVt;

      if (useVt && fromLocation) {
        const dir = getRouteDirection(fromLocation.pathname, toLocation.pathname);
        const root = document.documentElement;
        root.classList.add("vt-page-swap");
        root.setAttribute("data-vt-dir", dir);
      } else {
        clearVtAttributes();
      }
    });

    router.subscribe("onResolved", () => {
      if (!document.documentElement.classList.contains("vt-page-swap")) return;
      cleanupTimer = window.setTimeout(clearVtAttributes, 280);
    });
  }

  return router;
};
