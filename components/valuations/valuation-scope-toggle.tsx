"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface ValuationScopeToggleProps {
  scope: "wallet" | "all";
  onScopeChange: (scope: "wallet" | "all") => void;
  walletCount: number;
  allCount: number;
  walletLabel?: string;
  allLabel?: string;
  ariaLabel?: string;
  fullWidthOnMobile?: boolean;
}

export function ValuationScopeToggle({
  scope,
  onScopeChange,
  walletCount,
  allCount,
  walletLabel = "My Wallet",
  allLabel = "All",
  ariaLabel = "Filter point valuations",
  fullWidthOnMobile = false,
}: ValuationScopeToggleProps) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "rounded-lg border border-border bg-elevated p-0.5 text-xs",
        fullWidthOnMobile
          ? "grid w-full grid-cols-2 sm:inline-flex sm:w-auto"
          : "inline-flex"
      )}
    >
      <button
        type="button"
        aria-pressed={scope === "wallet"}
        onClick={() => onScopeChange("wallet")}
        className={cn(
          "min-h-10 rounded-md px-2.5 text-center font-medium transition-colors tabular-nums sm:min-h-8",
          fullWidthOnMobile && "px-3 py-2 sm:py-1.5",
          scope === "wallet"
            ? "border border-border-subtle bg-surface text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        {walletLabel} ({walletCount})
      </button>
      <button
        type="button"
        aria-pressed={scope === "all"}
        onClick={() => onScopeChange("all")}
        className={cn(
          "min-h-10 rounded-md px-2.5 text-center font-medium transition-colors tabular-nums sm:min-h-8",
          fullWidthOnMobile && "px-3 py-2 sm:py-1.5",
          scope === "all"
            ? "border border-border-subtle bg-surface text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        {allLabel} ({allCount})
      </button>
    </div>
  );
}
