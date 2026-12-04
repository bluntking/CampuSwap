import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[7px] text-sm font-medium cursor-pointer transition-[transform,background-color,border-color,color,opacity] duration-150 ease-[var(--ease-out)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "border border-primary bg-primary text-primary-foreground font-semibold hover:brightness-105",
        primary:
          "border border-primary bg-primary text-primary-foreground font-semibold hover:brightness-105",
        destructive:
          "border border-destructive bg-destructive text-destructive-foreground font-semibold hover:brightness-105",
        outline: "border border-hairline-strong bg-surface text-foreground hover:border-foreground",
        secondary:
          "border border-hairline bg-secondary text-secondary-foreground hover:border-hairline-strong",
        ghost: "border border-transparent hover:bg-surface-2 hover:text-foreground",
        link: "border border-transparent text-primary underline-offset-4 hover:underline",
        teal: "border border-primary bg-primary text-primary-foreground font-semibold hover:brightness-105",
        whatsapp:
          "border border-whatsapp bg-whatsapp text-whatsapp-foreground font-semibold hover:brightness-105",
        amber:
          "border border-hairline-strong bg-surface-2 text-foreground hover:border-primary hover:text-primary",
        hero: "border border-primary bg-primary text-primary-foreground font-semibold hover:brightness-105",
        heroOutline:
          "border border-hairline-strong bg-surface text-foreground hover:border-foreground",
        soft: "border border-primary/25 bg-accent-soft text-primary hover:bg-accent-soft/80",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-[6px] px-3 text-xs",
        lg: "h-12 rounded-[7px] px-6 text-base",
        xl: "h-12 rounded-[7px] px-7 text-base",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8 rounded-[6px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
