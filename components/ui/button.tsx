"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const buttonVariants = {
  variant: {
    default:
      "border border-zinc-300 bg-zinc-200 text-zinc-900 hover:bg-zinc-300 dark:border-transparent dark:bg-primary dark:text-primary-foreground dark:hover:opacity-90",
    secondary: "border border-border-subtle bg-elevated text-foreground hover:bg-hover",
    outline: "border border-default bg-transparent text-foreground hover:bg-hover",
    ghost: "text-foreground hover:bg-hover",
    subtle:
      "border border-default bg-elevated text-foreground hover:border-emerald/40 hover:text-emerald",
    destructive:
      "border border-crimson/30 bg-crimson/12 text-red-700 hover:border-crimson hover:bg-crimson hover:text-white dark:text-red-300 dark:hover:text-white",
    link: "text-foreground underline-offset-4 hover:underline",
  },
  size: {
    default: "h-10 px-4 py-2 text-sm",
    sm: "h-10 lg:h-9 px-3 text-sm",
    lg: "h-12 px-6 text-base",
    icon: "h-11 w-11 lg:h-9 lg:w-9",
  },
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof buttonVariants.variant;
  size?: keyof typeof buttonVariants.size;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    return (
      <button
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50",
          buttonVariants.variant[variant],
          buttonVariants.size[size],
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, type ButtonProps };
