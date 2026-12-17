"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { renderEmptyWalletState } from "@/components/cards/empty-wallet-state";
import { ValuationNumberInput } from "@/components/valuations/valuation-number-input";
import { TpgValuationHelp } from "@/components/valuations/tpg-valuation-help";
import {
  ASPIRATIONAL_CURRENCY_VALUATIONS,
  CONSERVATIVE_CURRENCY_VALUATIONS,
  getPresetProgramCpp,
  type CardValuationEntry,
  type ValuationPreset,
} from "@/lib/valuations";
import { cn, formatCurrency } from "@/lib/utils";
import type { CardWithDetails } from "@/lib/types";
import { RotateCcw, Search, Zap } from "lucide-react";

export interface ValuationsTabProps {
  candidateCards: CardWithDetails[];
  walletCardValuations: CardValuationEntry[];
  visibleCardValuations: CardValuationEntry[];
  onUpdateCardValuation: (entry: CardValuationEntry, centsPerPoint: number) => Promise<void> | void;
  onApplyValuationPreset: (preset: ValuationPreset) => Promise<void> | void;
  onRestoreDefaultWalletCards: () => Promise<void> | void;
}

export function ValuationsTab({
  candidateCards,
  walletCardValuations,
  visibleCardValuations,
  onUpdateCardValuation,
  onApplyValuationPreset,
  onRestoreDefaultWalletCards,
}: ValuationsTabProps) {
  const [valuationScope, setValuationScope] = React.useState<"wallet" | "all">("wallet");
  const [valuationSearch, setValuationSearch] = React.useState("");

  const scopedValuations =
    valuationScope === "wallet" ? walletCardValuations : visibleCardValuations;

  const activePreset = React.useMemo<ValuationPreset | null>(() => {
    if (visibleCardValuations.length === 0) return null;
    if (visibleCardValuations.every((val) => !val.isCustomized)) {
      return "balanced";
    }
    const matchesPreset = (preset: Exclude<ValuationPreset, "balanced">): boolean => {
      const currencyMap =
        preset === "conservative"
          ? CONSERVATIVE_CURRENCY_VALUATIONS
          : ASPIRATIONAL_CURRENCY_VALUATIONS;
      return visibleCardValuations.every((val) => {
        const expected =
          val.kind === "program"
            ? getPresetProgramCpp(preset, val)
            : Math.max(0.1, currencyMap[val.currency] ?? val.centsPerPoint);
        return Math.abs(val.centsPerPoint - expected) < 0.005;
      });
    };
    if (matchesPreset("conservative")) return "conservative";
    if (matchesPreset("aspirational")) return "aspirational";
    return null;
  }, [visibleCardValuations]);

  const filteredValuations = React.useMemo(() => {
    const query = valuationSearch.trim().toLowerCase();
    if (!query) return scopedValuations;
    return scopedValuations.filter((val) =>
      val.label.toLowerCase().includes(query)
    );
  }, [scopedValuations, valuationSearch]);

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between lg:flex-col lg:items-start xl:flex-row xl:items-center">
          <div>
            <CardTitle className="text-base">Point Valuations (¢ per point)</CardTitle>
            <CardDescription>
              Defaults to each program&apos;s TPG value{" "}
              <TpgValuationHelp className="mx-0.5" />. Customize any valuation below to override effective return calculations.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              aria-pressed={activePreset === "conservative"}
              className={cn(
                activePreset === "conservative" &&
                  "border-border-strong bg-elevated font-semibold text-foreground shadow-xs"
              )}
              onClick={() => void onApplyValuationPreset("conservative")}
            >
              Conservative (1¢ bank)
            </Button>
            <Button
              size="sm"
              variant="outline"
              aria-pressed={activePreset === "balanced"}
              className={cn(
                activePreset === "balanced" &&
                  "border-border-strong bg-elevated font-semibold text-foreground shadow-xs"
              )}
              onClick={() => void onApplyValuationPreset("balanced")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              TPG Travel Value
            </Button>
            <Button
              size="sm"
              variant="outline"
              aria-pressed={activePreset === "aspirational"}
              className={cn(
                activePreset === "aspirational" &&
                  "border-border-strong bg-elevated font-semibold text-foreground shadow-xs"
              )}
              onClick={() => void onApplyValuationPreset("aspirational")}
            >
              <Zap className="h-3.5 w-3.5" />
              Max Travel Value
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between lg:flex-col lg:items-start xl:flex-row xl:items-center">
          <div
            role="group"
            aria-label="Filter currencies by scope"
            className="grid w-full grid-cols-2 rounded-lg border border-border bg-elevated p-0.5 sm:inline-flex sm:w-auto"
          >
            <button
              type="button"
              aria-pressed={valuationScope === "wallet"}
              onClick={() => setValuationScope("wallet")}
              className={cn(
                "min-h-10 sm:min-h-8 rounded-md px-3 py-2 sm:py-1.5 text-xs font-medium transition-colors text-center tabular-nums",
                valuationScope === "wallet"
                  ? "bg-surface text-foreground shadow-xs border border-border-subtle"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              My Wallet Currencies ({walletCardValuations.length})
            </button>
            <button
              type="button"
              aria-pressed={valuationScope === "all"}
              onClick={() => setValuationScope("all")}
              className={cn(
                "min-h-10 sm:min-h-8 rounded-md px-3 py-2 sm:py-1.5 text-xs font-medium transition-colors text-center tabular-nums",
                valuationScope === "all"
                  ? "bg-surface text-foreground shadow-xs border border-border-subtle"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              All Currencies ({visibleCardValuations.length})
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Filter currencies..."
              aria-label="Filter point currencies"
              className="h-10 sm:h-8 pl-8 text-base sm:text-xs"
              value={valuationSearch}
              onChange={(e) => setValuationSearch(e.target.value)}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {valuationScope === "wallet" && candidateCards.length === 0 ? (
          renderEmptyWalletState("optimizer", onRestoreDefaultWalletCards, {
            description:
              "Add cards to customize your wallet currency valuations, or switch to All Currencies.",
            extraActions: (
              <Button
                variant="outline"
                className="min-h-10 sm:min-h-9"
                onClick={() => setValuationScope("all")}
              >
                View All Currencies
              </Button>
            ),
          })
        ) : visibleCardValuations.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-10 text-center">
            <p className="text-sm font-medium text-foreground">
              Point valuations have been cleared locally.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Load TPG Travel Value or choose a valuation preset above to restore ¢/pt rates.
            </p>
            <Button
              size="sm"
              className="mt-4"
              onClick={() => void onApplyValuationPreset("balanced")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Load TPG Travel Value
            </Button>
          </div>
        ) : filteredValuations.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-8 text-center">
            <p className="text-sm font-medium text-foreground">
              No currencies match &ldquo;{valuationSearch}&rdquo;.
            </p>
            <Button
              size="sm"
              variant="ghost"
              className="mt-2 text-xs"
              onClick={() => setValuationSearch("")}
            >
              Clear search
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
            {filteredValuations.map((val) => (
              <div
                key={val.key}
                className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 min-w-0"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 truncate text-sm font-semibold">
                    <span className="truncate">{val.label}</span>
                    {val.isCustomized && (
                      <span className="shrink-0 rounded bg-emerald/15 border border-emerald/25 px-1.5 py-0.5 text-[11px] font-medium text-emerald">
                        Custom
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    10,000 pts = {formatCurrency(Math.round(100 * val.centsPerPoint))}
                    {val.tpgValuationCpp != null && ` • TPG: ${val.tpgValuationCpp}¢`}
                  </div>
                </div>
                <div className="shrink-0">
                  <ValuationNumberInput
                    value={val.centsPerPoint}
                    ariaLabel={`${val.label} valuation in cents per point`}
                    className="h-10 sm:h-8 w-24 text-right text-base sm:text-sm"
                    onValueChange={(nextValue) =>
                      void onUpdateCardValuation(val, nextValue)
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
