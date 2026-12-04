import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";

export function ThemeToggle({
  variant = "outline",
}: {
  variant?: "ghost" | "heroOutline" | "outline";
}) {
  const { theme, toggle } = useTheme();
  return (
    <Button
      variant={variant}
      size="icon"
      onClick={(e) => toggle(e.currentTarget)}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className="size-10 rounded-[7px]"
    >
      {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}
