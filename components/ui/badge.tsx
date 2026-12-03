import * as React from "react";
import { cn } from "@/lib/utils";

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "outline" | "success" | "warning" | "destructive";
}

function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const variants = {
    default: "border border-default bg-elevated text-foreground",
    secondary: "border border-border-subtle bg-subtle text-foreground",
    outline: "border border-default bg-transparent text-foreground",
    success: "border border-emerald/25 bg-emerald/12 text-emerald-700 dark:text-emerald-300",
    warning: "border border-amber/25 bg-amber/12 text-amber-800 dark:text-amber-300",
    destructive: "border border-crimson/25 bg-crimson/12 text-red-700 dark:text-red-300",
  };

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

export { Badge, type BadgeProps };
