import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 font-mono text-[11px] font-medium tracking-wide transition-colors [&_svg]:size-3 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-hairline bg-surface-2 text-muted-foreground",
        destructive: "border-transparent bg-accent-soft text-primary",
        outline: "border-hairline-strong text-foreground",
        sell: "border-hairline bg-surface-2 text-foreground",
        freebie: "border-transparent bg-freebie-soft text-freebie",
        rent: "border-transparent bg-rent-soft text-rent",
        sold: "border-hairline bg-foreground/10 text-muted-foreground",
        removed: "border-transparent bg-accent-soft text-primary",
        verified:
          "border-freebie/30 bg-freebie-soft text-freebie font-sans font-semibold tracking-normal",
        urgent: "border-transparent bg-accent-soft text-primary",
        week: "border-hairline-strong bg-surface-2 text-foreground",
        flexible: "border-hairline bg-surface-2 text-muted-foreground",
        iso: "border-primary/30 bg-accent-soft text-primary",
        muted: "border-transparent bg-surface-2 text-muted-foreground",
        role: "border-primary/30 bg-accent-soft text-primary",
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
