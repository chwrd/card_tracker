"use client";

import * as React from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
// import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { CardArtwork } from "@/components/cards/card-artwork";
import { ValuationNumberInput } from "@/components/valuations/valuation-number-input";
import {
  cn,
  formatCurrency,
  getCardSurfaceGradient,
  isLightHexColor,
  SPEND_CATEGORIES,
} from "@/lib/utils";
import type { CardWithDetails, SpendCategory } from "@/lib/types";
import { Award, RotateCcw, TrendingUp, Wallet, Zap } from "lucide-react";

export default function OptimizerPage() {
  const {
    loading,
    activeWalletCards,
    // walletByCardId,
    cardValuationsMap,
    visibleCardValuations,
    optimizerMonthlySpend,
    updateCardValuation,
    applyValuationPreset,
    resetPointValuations,
    updateOptimizerMonthlySpend,
    resetOptimizerMonthlySpend,
    restoreDefaultWalletCards,
  } = useTrackerData();

  // Locked to saved wallet cards; cleared when local data is deleted
  // const [scope, setScope] = React.useState<"wallet" | "all">("wallet");
  const [selectedCategory, setSelectedCategory] = React.useState<SpendCategory>("dining");
  const [purchaseAmount, setPurchaseAmount] = React.useState("100");
  const mounted = useHydrated();

  const candidateCards: CardWithDetails[] = React.useMemo(
    () => activeWalletCards.map((w) => w.card),
    [activeWalletCards]
  );

  const hasCustomValuations = React.useMemo(
    () => visibleCardValuations.some((v) => v.isCustomized),
    [visibleCardValuations]
  );

  const getCardCategoryBest = React.useCallback(
    (card: CardWithDetails, category: SpendCategory) => {
      const exactRates = card.earnRates.filter((r) => r.category === category);
      const fallbackRates = card.earnRates.filter((r) => r.category === "other");
      const bestExact = exactRates.sort((a, b) => b.multiplier - a.multiplier)[0];
      const bestFallback = fallbackRates.sort((a, b) => b.multiplier - a.multiplier)[0];

      // Choose whichever gives the higher multiplier (for example, a flat 2x card beats 1x)
      const chosen =
        bestExact && (!bestFallback || bestExact.multiplier >= bestFallback.multiplier)
          ? bestExact
          : bestFallback;

      const multiplier = chosen?.multiplier ?? 1;
      const valuation = cardValuationsMap.get(card.id);
      const cpp =
        valuation?.centsPerPoint ?? (visibleCardValuations.length === 0 ? 0 : 1.0);
      const tpgCpp = valuation?.tpgValuationCpp ?? null;
      const isCustomized = valuation?.isCustomized ?? false;
      const effectiveReturnPct = multiplier * cpp;

      return {
        card,
        rate: chosen,
        multiplier,
        cpp,
        tpgCpp,
        isCustomized,
        effectiveReturnPct,
      };
    },
    [cardValuationsMap, visibleCardValuations.length]
  );

  const rankedForSelected = React.useMemo(() => {
    return candidateCards
      .map((card) => getCardCategoryBest(card, selectedCategory))
      .sort((a, b) => b.effectiveReturnPct - a.effectiveReturnPct);
  }, [candidateCards, getCardCategoryBest, selectedCategory]);

  const topPick = rankedForSelected[0];
  const spendNum = Math.max(0, Number(purchaseAmount) || 0);

  const chartData = React.useMemo(() => {
    return rankedForSelected.slice(0, 7).map((item) => ({
      name:
        item.card.name.length > 18
          ? `${item.card.name.slice(0, 16)}…`
          : item.card.name,
      "Effective Return %": Number(item.effectiveReturnPct.toFixed(2)),
    }));
  }, [rankedForSelected]);

  // Portfolio monthly planner
  const portfolioRows = React.useMemo(() => {
    return SPEND_CATEGORIES.map((cat) => {
      const spend = optimizerMonthlySpend[cat.value] ?? 0;
      const ranked = candidateCards
        .map((c) => getCardCategoryBest(c, cat.value))
        .sort((a, b) => b.effectiveReturnPct - a.effectiveReturnPct);
      const winner = ranked[0];
      const monthlyValue = winner ? spend * (winner.effectiveReturnPct / 100) : 0;
      return {
        category: cat,
        spend,
        winner,
        monthlyValue,
        annualValue: monthlyValue * 12,
      };
    });
  }, [candidateCards, getCardCategoryBest, optimizerMonthlySpend]);

  const portfolioTotals = React.useMemo(() => {
    const monthlySpendSum = portfolioRows.reduce((s, r) => s + r.spend, 0);
    const annualValueSum = portfolioRows.reduce((s, r) => s + r.annualValue, 0);
    const flat2PctBaseline = monthlySpendSum * 12 * 0.02;
    return {
      monthlySpendSum,
      annualValueSum,
      flat2PctBaseline,
      extraVsFlat: annualValueSum - flat2PctBaseline,
    };
  }, [portfolioRows]);

  if (loading) {
    return <div className="h-96 animate-pulse rounded-xl bg-muted" />;
  }

  const selectedCatInfo = SPEND_CATEGORIES.find((c) => c.value === selectedCategory);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Category Spend Optimizer
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Find which card maximizes your effective return by category using earn multipliers and TPG point valuations.
          </p>
        </div>

        {/* Hidden: All-cards scope toggle (non-target cards hidden) */}
        <div className="text-xs font-medium text-muted-foreground">
          Comparing {candidateCards.length} saved wallet cards
        </div>
      </div>

      {candidateCards.length > 0 && visibleCardValuations.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          <span>
            Point currency valuations are currently cleared, so effective returns calculate as
            0¢/pt until you restore or set valuations.
          </span>
          <Button size="sm" variant="outline" onClick={() => void resetPointValuations()}>
            Load Default Valuations
          </Button>
        </div>
      )}

      <Tabs defaultValue="advisor">
        <TabsList>
          <TabsTrigger value="advisor">Which Card Should I Use?</TabsTrigger>
          <TabsTrigger value="portfolio">Monthly Wallet Cheat Sheet</TabsTrigger>
          <TabsTrigger value="valuations">Point Valuations (¢/pt)</TabsTrigger>
        </TabsList>

        {/* Tab 1: Category Advisor */}
        <TabsContent value="advisor" className="mt-4 space-y-6">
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
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">Spend $</span>
                  <Input
                    type="number"
                    min="1"
                    className="h-8 w-24 text-xs"
                    value={purchaseAmount}
                    onChange={(e) => setPurchaseAmount(e.target.value)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
                {SPEND_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setSelectedCategory(cat.value)}
                    className={cn(
                      "flex flex-col items-center justify-center gap-1 rounded-lg border p-2.5 text-center transition-all",
                      selectedCategory === cat.value
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border hover:bg-muted/60"
                    )}
                  >
                    <span className="text-lg">{cat.emoji}</span>
                    <span className="text-xs font-medium leading-tight">{cat.label}</span>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Top Pick Hero + Comparison Chart */}
          {topPick && (() => {
            const topPickIsLight = isLightHexColor(topPick.card.color);
            return (
            <div className="grid gap-6 lg:grid-cols-5">
              <Card
                className={cn(
                  "lg:col-span-2 border-0 shadow-md",
                  topPickIsLight ? "text-zinc-950" : "text-white"
                )}
                style={{
                  background: getCardSurfaceGradient(topPick.card.color),
                }}
              >
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        topPickIsLight ? "bg-black/10 text-zinc-900" : "bg-white/20 text-white"
                      )}
                    >
                      <Award className="h-3.5 w-3.5" />
                      #1 Best Card for {selectedCatInfo?.label}
                    </span>
                    {!topPick.card.imageUrl && (
                      <CardArtwork card={topPick.card} size="sm" />
                    )}
                  </div>
                  {topPick.card.imageUrl && (
                    <div className="my-3 flex justify-center">
                      <CardArtwork card={topPick.card} size="lg" className="w-56 sm:w-64" />
                    </div>
                  )}
                  <CardTitle className={cn("mt-1 text-2xl", topPickIsLight ? "text-zinc-950" : "text-white")}>
                    {topPick.card.name}
                  </CardTitle>
                  <CardDescription className={topPickIsLight ? "text-zinc-800" : "text-white/80"}>
                    {topPick.rate?.categoryLabel ?? "Base Earn"} • {topPick.card.pointsCurrencyName} (
                    {topPick.cpp.toFixed(2)}¢/pt{topPick.isCustomized ? " custom" : " TPG"})
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div
                    className={cn(
                      "grid grid-cols-2 gap-3 rounded-xl p-3.5",
                      topPickIsLight ? "bg-white/45" : "bg-black/25"
                    )}
                  >
                    <div>
                      <div className={cn("text-xs", topPickIsLight ? "text-zinc-700" : "text-white/75")}>
                        Earn Multiplier
                      </div>
                      <div className="text-2xl font-bold">{topPick.multiplier}x</div>
                    </div>
                    <div>
                      <div className={cn("text-xs", topPickIsLight ? "text-zinc-700" : "text-white/75")}>
                        Effective Return
                      </div>
                      <div className="text-2xl font-bold">
                        {topPick.effectiveReturnPct.toFixed(2)}%
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className={topPickIsLight ? "text-zinc-800" : "text-white/80"}>
                      On a {formatCurrency(spendNum)} purchase:
                    </span>
                    <span className="font-semibold">
                      {Math.round(spendNum * topPick.multiplier).toLocaleString()} pts (≈ $
                      {(spendNum * (topPick.effectiveReturnPct / 100)).toFixed(2)})
                    </span>
                  </div>

                  {topPick.rate?.capAmount && (
                    <div className={cn("text-xs", topPickIsLight ? "text-zinc-800" : "text-white/80")}>
                      Cap: {formatCurrency(topPick.rate.capAmount)} / {topPick.rate.capPeriod}
                    </div>
                  )}

                  <Link href={`/cards/${topPick.card.id}`} className="inline-block">
                    <Button variant="secondary" size="sm">
                      View Card Details
                    </Button>
                  </Link>
                </CardContent>
              </Card>

              <Card className="lg:col-span-3">
                <CardHeader>
                  <CardTitle className="text-base">
                    Effective Return Comparison ({selectedCatInfo?.label})
                  </CardTitle>
                  <CardDescription>
                    Effective Return % = Earn Multiplier × TPG Value (¢/pt)
                    {hasCustomValuations ? " (with custom valuation overrides)" : ""}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {mounted ? (
                    <div className="h-[260px] w-full">
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        <BarChart
                          data={chartData}
                          layout="vertical"
                          margin={{ top: 4, right: 20, left: 20, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                          <XAxis
                            type="number"
                            tick={{ fontSize: 11 }}
                            tickFormatter={(v) => `${v}%`}
                          />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={125}
                            tick={{ fontSize: 11 }}
                          />
                          <Tooltip formatter={(v) => `${Number(v ?? 0).toFixed(2)}%`} />
                          <Bar
                            dataKey="Effective Return %"
                            fill="#6366f1"
                            radius={[0, 4, 4, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-[260px] w-full animate-pulse rounded-lg bg-muted" />
                  )}
                </CardContent>
              </Card>
            </div>
            );
          })()}

          {/* Full Ranked List / Empty Wallet State */}
          {candidateCards.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No spend optimizer card data"
              description="Your saved wallet cards and optimizer data have been cleared locally. Restore your default 5 cards or visit My Cards to run category recommendations."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button onClick={() => void restoreDefaultWalletCards()}>
                    Restore Default 5 Cards
                  </Button>
                  <Link href="/cards">
                    <Button variant="outline">Go to My Cards</Button>
                  </Link>
                </div>
              }
            />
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
                      "flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3",
                      idx === 0 ? "border-primary bg-accent/40" : "border-border"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 text-center text-sm font-bold text-muted-foreground">
                        #{idx + 1}
                      </span>
                      <CardArtwork card={item.card} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/cards/${item.card.id}`}
                            className="truncate text-sm font-semibold hover:underline"
                          >
                            {item.card.name}
                          </Link>
                          {/* Hidden: Owned badge when All Cards toggle was active */}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {item.rate?.categoryLabel ?? "Base rate"} •{" "}
                          {item.card.pointsCurrencyName} ({item.cpp.toFixed(2)}¢/pt
                          {item.isCustomized && item.tpgCpp != null
                            ? ` custom • TPG ${item.tpgCpp.toFixed(2)}¢`
                            : item.isCustomized
                            ? " custom"
                            : " TPG"}
                          )
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 text-right">
                      <div>
                        <div className="text-xs text-muted-foreground">Multiplier</div>
                        <div className="font-mono text-sm font-bold">{item.multiplier}x</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">Eff. Return</div>
                        <div className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {item.effectiveReturnPct.toFixed(2)}%
                        </div>
                      </div>
                      <div className="hidden sm:block">
                        <div className="text-xs text-muted-foreground">
                          Value / {formatCurrency(spendNum)}
                        </div>
                        <div className="font-mono text-sm font-semibold">
                          ${(spendNum * (item.effectiveReturnPct / 100)).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Tab 2: Monthly Wallet Cheat Sheet */}
        <TabsContent value="portfolio" className="mt-4 space-y-6">
          {candidateCards.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No spend optimizer card data"
              description="Your saved wallet cards and optimizer data have been cleared locally. Restore your default 5 cards or visit My Cards to run category recommendations."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button onClick={() => void restoreDefaultWalletCards()}>
                    Restore Default 5 Cards
                  </Button>
                  <Link href="/cards">
                    <Button variant="outline">Go to My Cards</Button>
                  </Link>
                </div>
              }
            />
          ) : (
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
                    <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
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
                    {(() => {
                      const roundedExtra = Math.round(portfolioTotals.extraVsFlat);
                      return (
                        <div className="flex items-center gap-1.5 text-2xl font-bold">
                          <TrendingUp className="h-5 w-5 text-emerald-500" />
                          <span>
                            {roundedExtra > 0 ? "+" : ""}
                            {formatCurrency(roundedExtra)}/yr
                          </span>
                        </div>
                      );
                    })()}
                    <p className="text-xs text-muted-foreground">
                      Flat 2% baseline: {formatCurrency(Math.round(portfolioTotals.flat2PctBaseline))}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Category Cheat Sheet &amp; Monthly Budget</CardTitle>
                <CardDescription>
                  Adjust your monthly spending per category to see which card wins and total annual value.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void resetOptimizerMonthlySpend("default")}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Load Sample Budget
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void resetOptimizerMonthlySpend("empty")}
                >
                  Clear ($0)
                </Button>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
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
                  {portfolioRows.map(({ category, spend, winner, annualValue }) => (
                    <tr key={category.value}>
                      <td className="py-2.5 pr-4 font-medium">
                        <span className="mr-2">{category.emoji}</span>
                        {category.label}
                      </td>
                      <td className="py-2.5 px-3">
                        <Input
                          type="number"
                          min="0"
                          step="25"
                          className="h-8 w-28 text-xs"
                          value={spend}
                          onChange={(e) =>
                            void updateOptimizerMonthlySpend({
                              ...optimizerMonthlySpend,
                              [category.value]: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        {winner ? (
                          <Link
                            href={`/cards/${winner.card.id}`}
                            className="inline-flex items-center gap-2 font-medium hover:underline"
                          >
                            <CardArtwork card={winner.card} size="xs" />
                            <span>{winner.card.name}</span>
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold">
                        {winner ? `${winner.multiplier}x` : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400">
                        {winner ? `${winner.effectiveReturnPct.toFixed(2)}%` : "—"}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-semibold">
                        {formatCurrency(Math.round(annualValue))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
          </>
        )}
        </TabsContent>

        {/* Tab 3: Point Valuations */}
        <TabsContent value="valuations" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Point Valuations (¢ per point)</CardTitle>
                <CardDescription>
                  Defaults to each program&apos;s TPG value. Customize any valuation below to override effective return calculations.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void applyValuationPreset("conservative")}
                >
                  Conservative
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void applyValuationPreset("balanced")}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  TPG Defaults
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void applyValuationPreset("aspirational")}
                >
                  <Zap className="h-3.5 w-3.5" />
                  High Transfer Value
                </Button>
              </div>
            </CardHeader>

            <CardContent>
              {candidateCards.length === 0 ? (
                <EmptyState
                  icon={Wallet}
                  title="No active cards in your wallet"
                  description="Add cards to customize your program valuations."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button onClick={() => void restoreDefaultWalletCards()}>
                        Restore Default 5 Cards
                      </Button>
                      <Link href="/cards">
                        <Button variant="outline">Go to My Cards</Button>
                      </Link>
                    </div>
                  }
                />
              ) : visibleCardValuations.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-10 text-center">
                  <p className="text-sm font-medium text-foreground">
                    Point valuations have been cleared locally.
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Load TPG Defaults or choose a valuation preset above to restore ¢/pt rates.
                  </p>
                  <Button
                    size="sm"
                    className="mt-4"
                    onClick={() => void applyValuationPreset("balanced")}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Load TPG Defaults
                  </Button>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleCardValuations.map((val) => (
                    <div
                      key={val.key}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 truncate text-sm font-semibold">
                          <span className="truncate">{val.label}</span>
                          {val.isCustomized && (
                            <span className="shrink-0 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                              Custom
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          10,000 pts = {formatCurrency(Math.round(100 * val.centsPerPoint))}
                          {val.tpgValuationCpp != null && ` • TPG: ${val.tpgValuationCpp}¢`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <ValuationNumberInput
                          value={val.centsPerPoint}
                          ariaLabel={`${val.label} valuation in cents per point`}
                          className="h-8 w-20 text-right font-mono text-sm"
                          onValueChange={(nextValue) =>
                            void updateCardValuation(val, nextValue)
                          }
                        />
                        <span className="text-xs text-muted-foreground">¢</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

