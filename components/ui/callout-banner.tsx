import * as React from "react";
import { cn } from "@/lib/utils";

export type CalloutBannerVariant = "warning" | "error" | "success" | "info";

interface CalloutBannerProps {
  variant?: CalloutBannerVariant;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  role?: "alert" | "status";
}

const VARIANT_CLASSES: Record<CalloutBannerVariant, string> = {
  warning: "border-amber/30 bg-amber/10 text-amber-800 dark:text-amber-300",
  error: "border-crimson/30 bg-crimson/10 text-crimson",
  success: "border-emerald/30 bg-emerald/10 text-emerald-700 dark:text-emerald-300",
  info: "border-border bg-muted/50 text-foreground",
};

export function CalloutBanner({
  variant = "warning",
  icon,
  children,
  className,
  role,
}: CalloutBannerProps) {
  const resolvedRole = role ?? (variant === "error" ? "alert" : undefined);
  return (
    <div
      role={resolvedRole}
      className={cn(
        "rounded-lg border px-3 py-2 text-xs leading-relaxed",
        icon && "flex items-start gap-2",
        VARIANT_CLASSES[variant],
        className
      )}
    >
      {icon}
      {icon ? <div className="min-w-0 flex-1">{children}</div> : children}
    </div>
  );
}
