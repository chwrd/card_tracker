"use client";

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CardArtwork } from "@/components/cards/card-artwork";
import { FeeBreakEvenBar } from "@/components/cards/fee-break-even-bar";
import { ValuationNumberInput } from "@/components/valuations/valuation-number-input";
import type { BreakEvenMode, BreakEvenResult } from "@/lib/break-even";
import { formatCurrency } from "@/lib/utils";
import type { CardWithDetails, SpendCategory } from "@/lib/types";
import type { EverydayCategory, RankedCategoryCard } from "./overview-tab";
import { RotateCcw, TrendingUp, Wallet } from "lucide-react";

export interface PortfolioRow {
  category: EverydayCategory;
  spend: number;
  winner: RankedCategoryCard | undefined;
  monthlyValue: number;
  annualValue: number;
}

export interface PortfolioTotals {
  monthlySpendSum: number;
  annualValueSum: number;
  flat2PctBaseline: number;
  extraVsFlat: number;
}

export interface CheatsheetTabProps {
  candidateCards: CardWithDetails[];
  portfolioRows: PortfolioRow[];
  portfolioTotals: PortfolioTotals;
  breakEvenSummary: BreakEvenResult;
  breakEvenMode: BreakEvenMode;
  onBreakEvenModeChange: (mode: BreakEvenMode) => void;
  onMonthlySpendChange: (category: SpendCategory, amount: number) => void;
  onResetMonthlySpend: (preset: "default" | "empty") => Promise<void> | void;
  onRestoreDefaultWalletCards: () => Promise<void> | void;
}

export function CheatsheetTab({
  candidateCards,
  portfolioRows,
  portfolioTotals,
  breakEvenSummary,
  breakEvenMode,
  onBreakEvenModeChange,
  onMonthlySpendChange,
  onResetMonthlySpend,
  onRestoreDefaultWalletCards,
}: CheatsheetTabProps) {
  if (candidateCards.length === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title="No spend optimizer card data"
        description="Add cards to your wallet or load sample starter cards to run category recommendations."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/cards/browse">
              <Button>Browse Catalog</Button>
            </Link>
            <Link href="/cards">
              <Button variant="outline">Go to My Cards</Button>
            </Link>
            <Button variant="outline" onClick={() => void onRestoreDefaultWalletCards()}>
              Load Sample 5 Cards
            </Button>
          </div>
        }
      />
    );
  }

  const roundedExtra = Math.round(portfolioTotals.extraVsFlat);

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Annual Spend Modeled</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(portfolioTotals.monthlySpendSum * 12)}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatCurrency(portfolioTotals.monthlySpendSum)} / month
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Optimal Annual Rewards Value</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald">
              {formatCurrency(Math.round(portfolioTotals.annualValueSum))}
            </div>
            <p className="text-xs text-muted-foreground">
              Using your best card per category
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Gain vs. Flat 2% Card</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-1.5 text-2xl font-bold">
              <TrendingUp className="h-5 w-5 text-emerald" />
              <span>
                {roundedExtra > 0 ? "+" : ""}
                {formatCurrency(roundedExtra)}/yr
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Flat 2% baseline: {formatCurrency(Math.round(portfolioTotals.flat2PctBaseline))}
            </p>
          </CardContent>
        </Card>
      </div>

      <FeeBreakEvenBar
        variant="summary"
        result={breakEvenSummary}
        mode={breakEvenMode}
        onModeChange={onBreakEvenModeChange}
        showModeToggle
      />

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Category Cheat Sheet &amp; Monthly Budget</CardTitle>
            <CardDescription>
              Adjust your monthly spending per everyday category to see which card wins and total annual value.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => void onResetMonthlySpend("default")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Load Sample Budget
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void onResetMonthlySpend("empty")}
            >
              Clear ($0)
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full min-w-[620px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase text-muted-foreground">
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 px-3">Monthly Spend</th>
                  <th className="py-2.5 px-3">Best Card</th>
                  <th className="py-2.5 px-3 text-right">Multiplier</th>
                  <th className="py-2.5 px-3 text-right">Eff. Return</th>
                  <th className="py-2.5 pl-3 text-right">Annual Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {portfolioRows.map(({ category, spend, winner, annualValue }) => {
                  const CategoryIcon = category.icon;
                  return (
                    <tr key={category.value}>
                      <td className="py-3 sm:py-2.5 pr-4 font-medium">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-elevated border border-border-subtle text-muted-foreground">
                            <CategoryIcon className="h-3.5 w-3.5" />
                          </span>
                          <span>{category.label}</span>
                        </div>
                      </td>
                      <td className="py-3 sm:py-2.5 px-3">
                        <ValuationNumberInput
                          value={spend}
                          adornment="dollar"
                          decimals={0}
                          min={0}
                          max={100000}
                          step={25}
                          ariaLabel={`${category.label} monthly spend`}
                          className="h-8 w-28 text-xs"
                          onValueChange={(nextVal) =>
                            onMonthlySpendChange(category.value, Math.round(nextVal))
                          }
                        />
                      </td>
                      <td className="py-3 sm:py-2.5 px-3">
                        {winner ? (
                          <Link
                            href={`/cards/${winner.card.id}`}
                            className="flex items-center gap-2.5 font-medium hover:underline min-w-0"
                          >
                            <CardArtwork card={winner.card} size="xs" />
                            <span className="flex-1 min-w-0 truncate">{winner.card.name}</span>
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 sm:py-2.5 px-3 text-right font-semibold">
                        {winner ? `${winner.multiplier}x` : "—"}
                      </td>
                      <td className="py-3 sm:py-2.5 px-3 text-right font-semibold text-emerald">
                        {winner ? `${winner.effectiveReturnPct.toFixed(2)}%` : "—"}
                      </td>
                      <td className="py-3 sm:py-2.5 pl-3 text-right font-semibold">
                        {formatCurrency(Math.round(annualValue))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View (< md) */}
          <div className="space-y-2.5 md:hidden">
            {portfolioRows.map(({ category, spend, winner, annualValue }) => {
              const CategoryIcon = category.icon;
              return (
                <div
                  key={category.value}
                  className="rounded-lg border border-border bg-surface p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-elevated border border-border-subtle text-muted-foreground">
                        <CategoryIcon className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-semibold text-sm truncate">{category.label}</span>
                    </div>
                    <ValuationNumberInput
                      value={spend}
                      adornment="dollar"
                      decimals={0}
                      min={0}
                      max={100000}
                      step={25}
                      ariaLabel={`${category.label} monthly spend`}
                      className="h-8 w-28 text-xs"
                      onValueChange={(nextVal) =>
                        onMonthlySpendChange(category.value, Math.round(nextVal))
                      }
                    />
                  </div>

                  {winner ? (
                    <div className="flex items-center justify-between gap-2.5 rounded-md border border-border-subtle bg-elevated/60 px-2.5 py-2">
                      <Link
                        href={`/cards/${winner.card.id}`}
                        className="flex items-center gap-2 min-w-0 flex-1 hover:underline"
                      >
                        <CardArtwork card={winner.card} size="xs" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-foreground">
                            {winner.card.name}
                          </div>
                          <div className="text-[11px] text-emerald font-medium">
                            {winner.multiplier}x · {winner.effectiveReturnPct.toFixed(2)}%
                          </div>
                        </div>
                      </Link>
                      <div className="shrink-0 text-right text-xs font-semibold text-foreground">
                        {formatCurrency(Math.round(annualValue))}/yr
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">—</div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </>
  );
}
