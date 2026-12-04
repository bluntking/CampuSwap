import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";

export function ThemeToggle({
  variant = "ghost",
}: {
  variant?: "ghost" | "heroOutline" | "outline";
}) {
  const { theme, toggle } = useTheme();
  return (
    <Button
      variant={variant}
      size="icon"
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    >
      {theme === "dark" ? <Sun /> : <Moon />}
    </Button>
  );
}
