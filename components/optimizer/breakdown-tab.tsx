"use client";

import * as React from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getButtonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { renderEmptyWalletState } from "@/components/cards/empty-wallet-state";
import { CardArtwork } from "@/components/cards/card-artwork";
import { TpgValuationHelp } from "@/components/valuations/tpg-valuation-help";
import { cn, formatCurrency, formatCurrencyExact } from "@/lib/utils";
import type { CardWithDetails, SpendCategory } from "@/lib/types";
import { EVERYDAY_SPEND_CATEGORIES, type RankedCategoryCard } from "./overview-tab";
import { Award } from "lucide-react";

function subscribeSmallScreen(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia("(max-width: 639px)");
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getSmallScreenSnapshot() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 639px)").matches;
}

export interface BreakdownTabProps {
  candidateCards: CardWithDetails[];
  selectedCategory: SpendCategory;
  onSelectCategory: (category: SpendCategory) => void;
  purchaseAmount: string;
  onPurchaseAmountChange: (value: string) => void;
  rankedForSelected: RankedCategoryCard[];
  hasCustomValuations: boolean;
  onRestoreDefaultWalletCards: () => Promise<void> | void;
}

export function BreakdownTab({
  candidateCards,
  selectedCategory,
  onSelectCategory,
  purchaseAmount,
  onPurchaseAmountChange,
  rankedForSelected,
  hasCustomValuations,
  onRestoreDefaultWalletCards,
}: BreakdownTabProps) {
  const mounted = useHydrated();
  const isSmallScreen = React.useSyncExternalStore(
    subscribeSmallScreen,
    getSmallScreenSnapshot,
    () => false
  );

  const topPick = rankedForSelected[0];
  const rawSpend = Number(purchaseAmount);
  const spendNum = Number.isFinite(rawSpend) ? Math.min(10_000_000, Math.max(0, rawSpend)) : 0;
  const selectedCatInfo = EVERYDAY_SPEND_CATEGORIES.find((c) => c.value === selectedCategory);

  const chartData = React.useMemo(() => {
    const maxLen = isSmallScreen ? 13 : 26;
    return rankedForSelected.slice(0, 7).map((item, idx) => ({
      name:
        item.card.name.length > maxLen
          ? `${item.card.name.slice(0, maxLen - 2)}…`
          : item.card.name,
      "Effective Return %": Number(item.effectiveReturnPct.toFixed(2)),
      isTop: idx === 0,
    }));
  }, [rankedForSelected, isSmallScreen]);

  return (
    <>
      {/* Category Selector Grid */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Select Spend Category</CardTitle>
              <CardDescription>
                Tap a category to rank your best card by effective return (%).
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Spend</span>
              <div className="relative flex items-center w-28">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-2.5 select-none text-xs font-medium text-muted-foreground"
                >
                  $
                </span>
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="10000000"
                  aria-label="Purchase amount in dollars"
                  className="h-9 sm:h-8 w-full pl-6 text-base sm:text-xs tabular-nums appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield]"
                  value={purchaseAmount}
                  onChange={(e) => onPurchaseAmountChange(e.target.value)}
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
            {EVERYDAY_SPEND_CATEGORIES.map((cat) => {
              const CategoryIcon = cat.icon;
              const isSelected = selectedCategory === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectCategory(cat.value)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1.5 rounded-lg border p-2.5 text-center transition-all last:col-span-2 xl:last:col-span-1",
                    isSelected
                      ? "border-emerald/50 bg-emerald/10 text-foreground font-semibold shadow-xs ring-1 ring-emerald/30"
                      : "border-border hover:bg-muted/60 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-md border",
                      isSelected
                        ? "bg-emerald/15 border-emerald/30 text-emerald"
                        : "bg-elevated border-border-subtle text-muted-foreground"
                    )}
                  >
                    <CategoryIcon className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-xs font-medium leading-tight">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Top Pick Hero + Comparison Chart */}
      {topPick && (
        <div className="grid gap-6 xl:grid-cols-5">
          <Card className="xl:col-span-2 min-w-0 relative overflow-hidden bg-surface border border-emerald/30 shadow-md">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-20 -right-20 h-44 w-44 rounded-full bg-emerald/10 blur-3xl"
            />
            <CardHeader className="relative">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald/30 bg-emerald/15 px-2.5 py-0.5 text-xs font-semibold text-emerald">
                  <Award className="h-3.5 w-3.5" />
                  #1 Best Card for {selectedCatInfo?.label}
                </span>
              </div>
              <div className="my-3 flex justify-center">
                <CardArtwork card={topPick.card} size="hero" />
              </div>
              <CardTitle className="mt-1 text-2xl text-foreground">
                {topPick.card.name}
              </CardTitle>
              <CardDescription className="text-muted-foreground tabular-nums">
                {topPick.rate?.categoryLabel ?? "Base Earn"} • {topPick.currencyDisplayName} (
                {topPick.cpp.toFixed(2)}¢/pt{topPick.isCustomized ? " custom" : " TPG"}){" "}
                <TpgValuationHelp className="ml-0.5" />
              </CardDescription>
            </CardHeader>
            <CardContent className="relative space-y-4">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-border-subtle bg-elevated/80 p-3.5">
                <div>
                  <div className="text-xs text-muted-foreground">
                    Earn Multiplier
                  </div>
                  <div className="text-2xl font-bold text-foreground tabular-nums">{topPick.multiplier}x</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">
                    Effective Return
                  </div>
                  <div className="text-2xl font-bold text-emerald tabular-nums">
                    {topPick.effectiveReturnPct.toFixed(2)}%
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-muted-foreground tabular-nums">
                  On a {formatCurrency(spendNum)} purchase:
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {Math.round(spendNum * topPick.multiplier).toLocaleString()} pts (≈{" "}
                  {formatCurrencyExact(spendNum * (topPick.effectiveReturnPct / 100))})
                </span>
              </div>

              {topPick.rate?.capAmount && (
                <div className="text-xs text-muted-foreground tabular-nums">
                  Cap: {formatCurrency(topPick.rate.capAmount)} / {topPick.rate.capPeriod}
                </div>
              )}

              <Link
                href={`/cards/${topPick.card.id}`}
                className={getButtonClasses({
                  variant: "outline",
                  size: "sm",
                  className:
                    "bg-elevated border-default text-foreground transition-colors duration-150 hover:border-emerald/40 hover:text-emerald",
                })}
              >
                View Card Details
              </Link>
            </CardContent>
          </Card>

          <Card className="xl:col-span-3 min-w-0">
            <CardHeader>
              <CardTitle className="text-base">
                Effective Return Comparison ({selectedCatInfo?.label})
              </CardTitle>
              <CardDescription>
                Effective Return % = Earn Multiplier × TPG Value (¢/pt) <TpgValuationHelp className="ml-0.5" />
                {hasCustomValuations ? " (with custom valuation overrides)" : ""}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {mounted ? (
                <div className="h-[240px] sm:h-[260px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      data={chartData}
                      layout="vertical"
                      margin={{ top: 4, right: isSmallScreen ? 12 : 24, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid stroke="var(--border-subtle)" strokeDasharray="3 3" />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                        axisLine={{ stroke: "var(--border-default)" }}
                        tickLine={{ stroke: "var(--border-default)" }}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={isSmallScreen ? 96 : 155}
                        tick={{ fontSize: 11, fill: "var(--foreground)" }}
                        axisLine={{ stroke: "var(--border-default)" }}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "var(--bg-hover)", opacity: 0.4 }}
                        allowEscapeViewBox={{ x: false, y: false }}
                        wrapperStyle={{
                          maxWidth: "min(280px, calc(100vw - 32px))",
                          zIndex: 20,
                        }}
                        contentStyle={{
                          backgroundColor: "var(--bg-elevated)",
                          borderColor: "var(--border-default)",
                          borderRadius: "8px",
                          color: "var(--foreground)",
                          fontSize: "12px",
                        }}
                        formatter={(v) => [`${Number(v ?? 0).toFixed(2)}%`, "Effective Return"]}
                      />
                      <Bar dataKey="Effective Return %" radius={[0, 4, 4, 0]}>
                        {chartData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={entry.isTop ? "#10b981" : "#71717a"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[260px] w-full animate-pulse rounded-lg bg-muted" />
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Full Ranked List / Empty Wallet State */}
      {candidateCards.length === 0 ? (
        renderEmptyWalletState("optimizer", onRestoreDefaultWalletCards)
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              All Ranked Cards for {selectedCatInfo?.label}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {rankedForSelected.slice(0, 15).map((item, idx) => (
              <div
                key={item.card.id}
                className={cn(
                  "flex flex-col items-stretch justify-between gap-2.5 rounded-lg border p-3 sm:flex-row sm:items-center sm:gap-3",
                  idx === 0 ? "border-emerald/40 bg-emerald/10" : "border-border"
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                  <span
                    className={cn(
                      "w-7 shrink-0 rounded py-0.5 text-center text-xs font-bold tabular-nums",
                      idx === 0 ? "bg-emerald text-white dark:text-zinc-950" : "text-muted-foreground"
                    )}
                  >
                    #{idx + 1}
                  </span>
                  <CardArtwork card={item.card} size="sm" className="shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/cards/${item.card.id}`}
                        className="truncate text-sm font-semibold hover:underline"
                      >
                        {item.card.name}
                      </Link>
                    </div>
                    <div className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                      <span className="truncate tabular-nums">
                        {item.rate?.categoryLabel ?? "Base rate"} •{" "}
                        {item.currencyDisplayName} ({item.cpp.toFixed(2)}¢/pt
                        {item.isCustomized && item.tpgCpp != null
                          ? ` custom • TPG ${item.tpgCpp.toFixed(2)}¢`
                          : item.isCustomized
                          ? " custom"
                          : " TPG"}
                        )
                      </span>
                      <TpgValuationHelp className="shrink-0" />
                    </div>
                  </div>
                </div>

                <div className="grid shrink-0 grid-cols-3 gap-2 border-t border-border/60 pt-2 text-left sm:flex sm:items-center sm:gap-4 sm:border-t-0 sm:pt-0 sm:text-right">
                  <div>
                    <div className="text-[11px] text-muted-foreground sm:text-xs">Multiplier</div>
                    <div className="text-sm font-bold tabular-nums">{item.multiplier}x</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground sm:text-xs">Eff. Return</div>
                    <div className="text-sm font-bold text-emerald tabular-nums">
                      {item.effectiveReturnPct.toFixed(2)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground tabular-nums sm:text-xs">
                      Value / {formatCurrency(spendNum)}
                    </div>
                    <div className="text-sm font-semibold tabular-nums">
                      {formatCurrencyExact(spendNum * (item.effectiveReturnPct / 100))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  );
}
