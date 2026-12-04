import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";

type Theme = "light" | "dark";
type ThemeTrigger = HTMLElement | ReactMouseEvent<HTMLElement> | null;
const KEY = "campuswap-theme";

/** Inline script for <head>: applies the saved theme before first paint. */
export const themeInitScript = `(function(){try{var t=localStorage.getItem('${KEY}');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}if(t==='dark'){document.documentElement.classList.add('dark')}}catch(e){}})();`;

const ThemeContext = createContext<{
  theme: Theme;
  toggle: (triggerOrEvent?: ThemeTrigger) => void;
}>({
  theme: "light",
  toggle: () => {},
});

function syncThemeColorMeta(theme: Theme) {
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", theme === "dark" ? "#121110" : "#F6F3EC");
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const initial: Theme = document.documentElement.classList.contains("dark") ? "dark" : "light";
    setTheme(initial);
    syncThemeColorMeta(initial);
  }, []);

  const toggle = useCallback(
    (triggerOrEvent?: ThemeTrigger) => {
      const next: Theme = theme === "dark" ? "light" : "dark";
      const el =
        triggerOrEvent && "currentTarget" in triggerOrEvent
          ? triggerOrEvent.currentTarget
          : triggerOrEvent;
      const rect = el?.getBoundingClientRect();
      const cx = rect ? rect.left + rect.width / 2 : window.innerWidth - 24;
      const cy = rect ? rect.top + rect.height / 2 : 24;
      const maxR = Math.ceil(
        Math.hypot(Math.max(cx, window.innerWidth - cx), Math.max(cy, window.innerHeight - cy)),
      );
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty("--vt-x", `${cx}px`);
      rootStyle.setProperty("--vt-y", `${cy}px`);
      rootStyle.setProperty("--vt-r", `${maxR}px`);

      const applyTheme = () => {
        document.documentElement.classList.toggle("dark", next === "dark");
        syncThemeColorMeta(next);
        try {
          localStorage.setItem(KEY, next);
        } catch {
          /* ignore */
        }
        flushSync(() => setTheme(next));
      };

      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!prefersReduced && typeof document.startViewTransition === "function") {
        try {
          document.startViewTransition(() => {
            applyTheme();
          });
          return;
        } catch {
          /* fallback */
        }
      }
      applyTheme();
    },
    [theme],
  );

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
