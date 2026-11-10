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
import { getDefaultPointValuations } from "@/lib/seed-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
// import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import {
  cn,
  formatCurrency,
  SPEND_CATEGORIES,
} from "@/lib/utils";
import type { CardWithDetails, PointsCurrency, SpendCategory } from "@/lib/types";
import { Award, RotateCcw, Sparkles, TrendingUp, Wallet, Zap } from "lucide-react";

export default function OptimizerPage() {
  const {
    loading,
    cardsWithDetails,
    activeWalletCards,
    // walletByCardId,
    pointValuations,
    valuationsMap,
    activeBonuses,
    optimizerMonthlySpend,
    updatePointValuation,
    resetPointValuations,
    updateOptimizerMonthlySpend,
    resetOptimizerMonthlySpend,
    restoreDefaultWalletCards,
  } = useTrackerData();

  // Locked to saved wallet cards; cleared when local data is deleted
  // const [scope, setScope] = React.useState<"wallet" | "all">("wallet");
  const [selectedCategory, setSelectedCategory] = React.useState<SpendCategory>("dining");
  const [purchaseAmount, setPurchaseAmount] = React.useState("100");
  const [includeBonusFactor, setIncludeBonusFactor] = React.useState(true);
  const mounted = useHydrated();

  const candidateCards: CardWithDetails[] = React.useMemo(
    () => activeWalletCards.map((w) => w.card),
    [activeWalletCards]
  );

  const targetCurrencies = React.useMemo(
    () => new Set(cardsWithDetails.map((c) => c.pointsCurrency)),
    [cardsWithDetails]
  );

  const visibleValuations = React.useMemo(
    () => pointValuations.filter((v) => targetCurrencies.has(v.currency)),
    [pointValuations, targetCurrencies]
  );

  // Max active bonus per card
  const bestBonusByCard = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const b of activeBonuses) {
      const prev = map.get(b.cardId) ?? 0;
      if (b.bonusPercent > prev) map.set(b.cardId, b.bonusPercent);
    }
    return map;
  }, [activeBonuses]);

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
      const baseCpp =
        valuationsMap.get(card.pointsCurrency) ?? (valuationsMap.size === 0 ? 0 : 1.0);
      const bonusPct = includeBonusFactor ? bestBonusByCard.get(card.id) ?? 0 : 0;
      // Modest realistic weight for transfer bonuses (or full transfer boost display)
      const effectiveCpp = bonusPct > 0 ? baseCpp * (1 + bonusPct / 100) : baseCpp;
      const effectiveReturnPct = multiplier * effectiveCpp;
      const baseReturnPct = multiplier * baseCpp;

      return {
        card,
        rate: chosen,
        multiplier,
        baseCpp,
        effectiveCpp,
        bonusPct,
        baseReturnPct,
        effectiveReturnPct,
      };
    },
    [bestBonusByCard, includeBonusFactor, valuationsMap]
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
      "Base Return %": Number(item.baseReturnPct.toFixed(2)),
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

  const applyPreset = async (preset: "conservative" | "balanced" | "aspirational") => {
    if (preset === "balanced") {
      await resetPointValuations();
      return;
    }
    const multipliers: Record<PointsCurrency, number> =
      preset === "conservative"
        ? {
            ultimate_rewards: 1.25,
            membership_rewards: 1.1,
            bilt_points: 1.25,
            capital_one_miles: 1.0,
            thankyou_points: 1.0,
            wells_fargo_rewards: 1.0,
            us_bank_points: 1.5,
            airline_miles: 1.1,
            hotel_points: 0.5,
            cash_back: 1.0,
            custom: 1.0,
          }
        : {
            ultimate_rewards: 2.3,
            membership_rewards: 2.4,
            bilt_points: 2.5,
            capital_one_miles: 2.1,
            thankyou_points: 2.0,
            wells_fargo_rewards: 1.9,
            us_bank_points: 1.5,
            airline_miles: 1.7,
            hotel_points: 0.9,
            cash_back: 1.0,
            custom: 1.8,
          };

    const sourceValuations =
      pointValuations.length > 0 ? pointValuations : getDefaultPointValuations();
    for (const v of sourceValuations) {
      await updatePointValuation(v.currency, v.currencyName, multipliers[v.currency]);
    }
  };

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
            Find which card maximizes your return by category, point valuations, and active transfer bonuses.
          </p>
        </div>

        {/* Hidden: All-cards scope toggle (non-target cards hidden) */}
        <div className="text-xs font-medium text-muted-foreground">
          Comparing {candidateCards.length} saved wallet cards
        </div>
      </div>

      {candidateCards.length > 0 && visibleValuations.length === 0 && (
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
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={includeBonusFactor}
                      onChange={(e) => setIncludeBonusFactor(e.target.checked)}
                      className="h-4 w-4 rounded border-border"
                    />
                    <span>Factor in active transfer bonuses</span>
                  </label>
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
          {topPick && (
            <div className="grid gap-6 lg:grid-cols-5">
              <Card
                className="lg:col-span-2 text-white border-0 shadow-md"
                style={{
                  background: `linear-gradient(135deg, ${topPick.card.color} 0%, ${topPick.card.color}dd 65%, #09090b 125%)`,
                }}
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold">
                      <Award className="h-3.5 w-3.5" />
                      #1 Best Card for {selectedCatInfo?.label}
                    </span>
                    <span className="text-2xl">{topPick.card.iconEmoji}</span>
                  </div>
                  <CardTitle className="mt-3 text-2xl text-white">
                    {topPick.card.name}
                  </CardTitle>
                  <CardDescription className="text-white/80">
                    {topPick.rate?.categoryLabel ?? "Base Earn"} • {topPick.card.pointsCurrencyName}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-black/25 p-3.5">
                    <div>
                      <div className="text-xs text-white/75">Earn Multiplier</div>
                      <div className="text-2xl font-bold">{topPick.multiplier}x</div>
                    </div>
                    <div>
                      <div className="text-xs text-white/75">Effective Return</div>
                      <div className="text-2xl font-bold">
                        {topPick.effectiveReturnPct.toFixed(1)}%
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-white/80">
                      On a {formatCurrency(spendNum)} purchase:
                    </span>
                    <span className="font-semibold">
                      {Math.round(spendNum * topPick.multiplier).toLocaleString()} pts (≈ $
                      {(spendNum * (topPick.effectiveReturnPct / 100)).toFixed(2)})
                    </span>
                  </div>

                  {topPick.bonusPct > 0 && (
                    <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/25 px-3 py-2 text-xs font-medium">
                      <Sparkles className="h-4 w-4 shrink-0" />
                      <span>
                        Includes +{topPick.bonusPct}% active transfer bonus boost (base{" "}
                        {topPick.baseReturnPct.toFixed(1)}%)
                      </span>
                    </div>
                  )}

                  {topPick.rate?.capAmount && (
                    <div className="text-xs text-white/80">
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
                    Return % = Earn Multiplier × Point Valuation (¢/pt)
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
          )}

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
                      <span className="text-xl">{item.card.iconEmoji}</span>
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
                          {item.card.pointsCurrencyName} ({item.baseCpp.toFixed(2)}¢/pt)
                          {item.bonusPct > 0 && ` • +${item.bonusPct}% transfer promo`}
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
                <div className="flex items-center gap-1.5 text-2xl font-bold">
                  <TrendingUp className="h-5 w-5 text-emerald-500" />
                  <span>
                    {portfolioTotals.extraVsFlat >= 0 ? "+" : ""}
                    {formatCurrency(Math.round(portfolioTotals.extraVsFlat))}/yr
                  </span>
                </div>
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
                            className="inline-flex items-center gap-1.5 font-medium hover:underline"
                          >
                            <span>{winner.card.iconEmoji}</span>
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
                        {winner ? `${winner.effectiveReturnPct.toFixed(1)}%` : "—"}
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
        </TabsContent>

        {/* Tab 3: Point Valuations */}
        <TabsContent value="valuations" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Point Currency Valuations (¢ per point)</CardTitle>
                <CardDescription>
                  Customize how much each points currency is worth to you based on your transfer habits.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => applyPreset("conservative")}
                >
                  Conservative
                </Button>
                <Button size="sm" variant="outline" onClick={() => applyPreset("balanced")}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Balanced Defaults
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => applyPreset("aspirational")}
                >
                  <Zap className="h-3.5 w-3.5" />
                  High Transfer Value
                </Button>
              </div>
            </CardHeader>

            <CardContent>
              {visibleValuations.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-10 text-center">
                  <p className="text-sm font-medium text-foreground">
                    Point valuations have been cleared locally.
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Load Balanced Defaults or choose a valuation preset above to restore ¢/pt rates.
                  </p>
                  <Button
                    size="sm"
                    className="mt-4"
                    onClick={() => void applyPreset("balanced")}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Load Balanced Defaults
                  </Button>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleValuations.map((val) => (
                    <div
                      key={val.currency}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{val.currencyName}</div>
                        <div className="text-xs text-muted-foreground">
                          10,000 pts = {formatCurrency(Math.round(100 * val.centsPerPoint))}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Input
                          type="number"
                          step="0.05"
                          min="0.1"
                          max="10"
                          className="h-8 w-20 text-right font-mono text-sm"
                          value={val.centsPerPoint}
                          onChange={(e) =>
                            updatePointValuation(
                              val.currency,
                              val.currencyName,
                              Number(e.target.value)
                            )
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

