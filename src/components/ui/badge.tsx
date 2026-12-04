import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide transition-colors [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        destructive: "border-transparent bg-destructive text-destructive-foreground",
        outline: "text-foreground",
        sell: "border-transparent bg-navy text-navy-foreground",
        freebie: "border-transparent bg-freebie text-card",
        rent: "border-transparent bg-rent text-card",
        sold: "border-transparent bg-foreground/80 text-background",
        removed: "border-transparent bg-destructive/15 text-destructive",
        verified: "border-teal/30 bg-teal-soft text-teal normal-case tracking-normal font-semibold",
        urgent: "border-transparent bg-urgent text-card",
        week: "border-transparent bg-amber text-amber-foreground",
        flexible: "border-amber/40 bg-amber-soft text-amber-foreground",
        iso: "border-amber/40 bg-amber-soft text-amber-foreground",
        muted: "border-transparent bg-muted text-muted-foreground",
        role: "border-teal/30 bg-teal-soft text-teal",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
