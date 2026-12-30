"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-[background-color,color,border-color,box-shadow,transform] duration-200 disabled:pointer-events-none disabled:opacity-50 active:translate-y-px",
  {
    variants: {
      variant: {
        primary:
          "bg-ink text-canvas hover:bg-ink/90 shadow-[0_1px_0_0_rgba(255,255,255,0.12)_inset]",
        scan: "bg-scan text-canvas hover:bg-scan/90",
        seal: "bg-seal text-white hover:bg-seal/90",
        outline:
          "border border-line-strong bg-transparent text-ink hover:border-scan/60 hover:text-scan",
        subtle: "bg-surface text-ink hover:bg-surface-hover border border-line",
        ghost: "text-ink-muted hover:bg-surface-hover hover:text-ink",
        link: "text-scan underline-offset-4 hover:underline",
        danger: "border border-crit/40 bg-crit/10 text-crit hover:bg-crit/20",
      },
      size: {
        sm: "h-8 px-3 text-[13px]",
        md: "h-10 px-4 text-sm",
        lg: "h-12 px-6 text-[15px]",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Component = asChild ? Slot : "button";
    return (
      <Component
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
