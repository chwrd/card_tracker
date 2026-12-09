"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { ValuationNumberInput } from "@/components/valuations/valuation-number-input";
import { TpgValuationHelp } from "@/components/valuations/tpg-valuation-help";
import type { CardValuationEntry, ValuationPreset } from "@/lib/valuations";
import { cn, formatCurrency } from "@/lib/utils";
import type { CardWithDetails } from "@/lib/types";
import { RotateCcw, Search, Wallet, Zap } from "lucide-react";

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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
              onClick={() => void onApplyValuationPreset("conservative")}
            >
              Default (1¢/pt)
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void onApplyValuationPreset("balanced")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              TPG Value
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void onApplyValuationPreset("aspirational")}
            >
              <Zap className="h-3.5 w-3.5" />
              High Value
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="Filter currencies by scope"
            className="grid w-full grid-cols-2 rounded-lg border border-border bg-elevated p-0.5 sm:inline-flex sm:w-auto"
          >
            <button
              type="button"
              onClick={() => setValuationScope("wallet")}
              className={cn(
                "rounded-md px-3 py-2 sm:py-1.5 text-xs font-medium transition-colors text-center",
                valuationScope === "wallet"
                  ? "bg-surface text-foreground shadow-xs border border-border-subtle"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              My Wallet Currencies ({walletCardValuations.length})
            </button>
            <button
              type="button"
              onClick={() => setValuationScope("all")}
              className={cn(
                "rounded-md px-3 py-2 sm:py-1.5 text-xs font-medium transition-colors text-center",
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
              className="h-9 sm:h-8 pl-8 text-xs"
              value={valuationSearch}
              onChange={(e) => setValuationSearch(e.target.value)}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {valuationScope === "wallet" && candidateCards.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="No active cards in your wallet"
            description="Add cards to customize your wallet currency valuations, or switch to All Currencies."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="outline" onClick={() => setValuationScope("all")}>
                  View All Currencies
                </Button>
                <Link href="/cards/browse">
                  <Button>Browse Catalog</Button>
                </Link>
                <Button variant="outline" onClick={() => void onRestoreDefaultWalletCards()}>
                  Load Sample 5 Cards
                </Button>
              </div>
            }
          />
        ) : visibleCardValuations.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-10 text-center">
            <p className="text-sm font-medium text-foreground">
              Point valuations have been cleared locally.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Load TPG Value or choose a valuation preset above to restore ¢/pt rates.
            </p>
            <Button
              size="sm"
              className="mt-4"
              onClick={() => void onApplyValuationPreset("balanced")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Load TPG Value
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
                  <div className="text-xs text-muted-foreground">
                    10,000 pts = {formatCurrency(Math.round(100 * val.centsPerPoint))}
                    {val.tpgValuationCpp != null && ` • TPG: ${val.tpgValuationCpp}¢`}
                  </div>
                </div>
                <div className="shrink-0">
                  <ValuationNumberInput
                    value={val.centsPerPoint}
                    ariaLabel={`${val.label} valuation in cents per point`}
                    className="h-9 sm:h-8 w-24 text-right text-sm"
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
