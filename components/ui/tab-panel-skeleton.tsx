import * as React from "react";
import { cn } from "@/lib/utils";

interface TabPanelSkeletonProps {
  variant?: "cards" | "grid" | "compact";
  className?: string;
}

export function TabPanelSkeleton({
  variant = "cards",
  className,
}: TabPanelSkeletonProps) {
  if (variant === "grid") {
    return (
      <div className={cn("space-y-4", className)} aria-busy="true">
        <div className="h-10 w-64 animate-pulse rounded-lg bg-muted" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div className={cn("space-y-3", className)} aria-busy="true">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-muted" />
        <div className="h-44 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  return (
    <div className={cn("space-y-4", className)} aria-busy="true">
      <div className="h-20 animate-pulse rounded-xl bg-muted" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
