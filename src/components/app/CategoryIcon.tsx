import {
  BookOpen,
  Coffee,
  Shirt,
  BedDouble,
  Laptop,
  Bike,
  Gift,
  Package,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "book-open": BookOpen,
  coffee: Coffee,
  shirt: Shirt,
  "bed-double": BedDouble,
  laptop: Laptop,
  bike: Bike,
  gift: Gift,
  package: Package,
};

export const CATEGORY_ICON_OPTIONS = Object.keys(ICONS);

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Package;
  return <Icon className={className} />;
}
