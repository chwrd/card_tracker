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
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { CardArtwork } from "@/components/cards/card-artwork";
import { ValuationNumberInput } from "@/components/valuations/valuation-number-input";
import { getVisibleCardValuations } from "@/lib/valuations";
import {
  cn,
  formatCurrency,
  getCardSurfaceGradient,
  isLightHexColor,
} from "@/lib/utils";
import type { CardWithDetails, CreditCard, SpendCategory } from "@/lib/types";
import {
  Award,
  ChevronRight,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
  Zap,
} from "lucide-react";

export interface EverydayCategory {
  value: SpendCategory;
  label: string;
  emoji: string;
  description: string;
}

export const EVERYDAY_SPEND_CATEGORIES: EverydayCategory[] = [
  {
    value: "dining",
    label: "Dining",
    emoji: "🍽️",
    description: "Restaurants, cafes, takeout & delivery",
  },
  {
    value: "groceries",
    label: "Groceries",
    emoji: "🛒",
    description: "Supermarkets & physical grocery stores",
  },
  {
    value: "gas",
    label: "Gas & EV",
    emoji: "⛽",
    description: "Gas stations & EV charging stations",
  },
  {
    value: "travel",
    label: "Travel",
    emoji: "🧳",
    description: "Flights, hotels, car rentals & travel purchases",
  },
  {
    value: "transit",
    label: "Transit",
    emoji: "🚇",
    description: "Subways, commuter trains, rideshare, taxis & tolls",
  },
  {
    value: "streaming",
    label: "Streaming",
    emoji: "📺",
    description: "Select digital streaming & audio subscriptions",
  },
  {
    value: "other",
    label: "Everything Else",
    emoji: "💳",
    description: "Retail, pharmacy, bills, home & unbonused spend",
  },
];

export default function OptimizerPage() {
  const {
    loading,
    cards,
    activeWalletCards,
    cardValuationsMap,
    pointValuations,
    programValuations,
    transferPartners,
    transferEcosystems,
    optimizerMonthlySpend,
    updateCardValuation,
    applyValuationPreset,
    resetPointValuations,
    updateOptimizerMonthlySpend,
    resetOptimizerMonthlySpend,
    restoreDefaultWalletCards,
  } = useTrackerData();

  const [activeTab, setActiveTab] = React.useState<string>("overview");
  const [selectedCategory, setSelectedCategory] = React.useState<SpendCategory>("dining");
  const [purchaseAmount, setPurchaseAmount] = React.useState("100");
  const mounted = useHydrated();

  const candidateCards: CardWithDetails[] = React.useMemo(
    () => activeWalletCards.map((w) => w.card),
    [activeWalletCards]
  );

  const valuationCtx = React.useMemo(
    () => ({
      pointValuations,
      programValuations,
      transferPartners,
      transferEcosystems,
    }),
    [pointValuations, programValuations, transferPartners, transferEcosystems]
  );

  const visibleCardValuations = React.useMemo(() => {
    // Derive point currencies to show from all cards in user's active wallet and catalog
    const seen = new Set<string>();
    const combinedCards: Pick<CreditCard, "id" | "pointsCurrency" | "pointsCurrencyName" | "ecosystemId">[] = [];
    for (const w of activeWalletCards) {
      if (w.card && !seen.has(w.card.id)) {
        seen.add(w.card.id);
        combinedCards.push(w.card);
      }
    }
    for (const c of cards) {
      if (!seen.has(c.id)) {
        seen.add(c.id);
        combinedCards.push(c);
      }
    }
    return getVisibleCardValuations(combinedCards, valuationCtx);
  }, [activeWalletCards, cards, valuationCtx]);

  const hasCustomValuations = React.useMemo(
    () => visibleCardValuations.some((v) => v.isCustomized),
    [visibleCardValuations]
  );

  const getCardCategoryBest = React.useCallback(
    (card: CardWithDetails, category: SpendCategory) => {
      let exactRates = card.earnRates.filter((r) => r.category === category);

      // Invariant: Physical in-person groceries must only rank cards with genuine supermarket earn rates,
      // NOT online-only grocery rates (such as CSP's 3x online-only grocery).
      if (category === "groceries") {
        exactRates = exactRates.filter((r) => {
          const label = (r.categoryLabel || "").toLowerCase();
          return !label.includes("online");
        });
      }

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

  // Overview tab data: top card and runner-up alternative for each everyday spend category
  const overviewData = React.useMemo(() => {
    return EVERYDAY_SPEND_CATEGORIES.map((cat) => {
      const ranked = candidateCards
        .map((card) => getCardCategoryBest(card, cat.value))
        .sort((a, b) => b.effectiveReturnPct - a.effectiveReturnPct);

      const topCard = ranked[0];
      const altCard = ranked[1];
      const spread =
        topCard && altCard
          ? Math.max(0, topCard.effectiveReturnPct - altCard.effectiveReturnPct)
          : 0;

      return {
        category: cat,
        topCard,
        altCard,
        spread,
      };
    });
  }, [candidateCards, getCardCategoryBest]);

  const overviewHighlights = React.useMemo(() => {
    if (overviewData.length === 0 || candidateCards.length === 0) return null;

    const bestCategory = [...overviewData].sort(
      (a, b) => (b.topCard?.effectiveReturnPct ?? 0) - (a.topCard?.effectiveReturnPct ?? 0)
    )[0];

    const everythingElse = overviewData.find((d) => d.category.value === "other");

    return {
      bestCategory,
      everythingElse,
    };
  }, [overviewData, candidateCards.length]);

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

  // Portfolio monthly planner (consolidates niche categories into 'other')
  const portfolioRows = React.useMemo(() => {
    return EVERYDAY_SPEND_CATEGORIES.map((cat) => {
      let spend = optimizerMonthlySpend[cat.value] ?? 0;
      // Consolidate niche spend into 'other' (Everything Else)
      if (cat.value === "other") {
        const nicheKeys: SpendCategory[] = [
          "airfare",
          "hotels",
          "online_shopping",
          "drugstores",
          "home_improvement",
          "rent",
        ];
        const nicheTotal = nicheKeys.reduce(
          (sum, k) => sum + (optimizerMonthlySpend[k] ?? 0),
          0
        );
        spend += nicheTotal;
      }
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

  const handleMonthlySpendChange = (catValue: SpendCategory, amount: number) => {
    const nextSpend = {
      ...optimizerMonthlySpend,
      [catValue]: Math.max(0, amount),
    };
    if (catValue === "other") {
      // Clear niche entries so they are consolidated cleanly into 'other'
      nextSpend.airfare = 0;
      nextSpend.hotels = 0;
      nextSpend.online_shopping = 0;
      nextSpend.drugstores = 0;
      nextSpend.home_improvement = 0;
      nextSpend.rent = 0;
    }
    void updateOptimizerMonthlySpend(nextSpend);
  };

  if (loading) {
    return <div className="h-96 animate-pulse rounded-xl bg-muted" />;
  }

  const selectedCatInfo = EVERYDAY_SPEND_CATEGORIES.find((c) => c.value === selectedCategory);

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

        <div className="text-xs font-medium text-muted-foreground">
          Comparing {candidateCards.length} saved wallet {candidateCards.length === 1 ? "card" : "cards"}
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

      <Tabs defaultValue="overview" value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 lg:w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="breakdown">Breakdown</TabsTrigger>
          <TabsTrigger value="portfolio">Monthly Wallet Cheat Sheet</TabsTrigger>
          <TabsTrigger value="valuations">Point Valuations (¢/pt)</TabsTrigger>
        </TabsList>

        {/* Tab 1: Overview */}
        <TabsContent value="overview" className="mt-4 space-y-6">
          {candidateCards.length === 0 ? (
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
                  <Button variant="outline" onClick={() => void restoreDefaultWalletCards()}>
                    Load Sample 5 Cards
                  </Button>
                </div>
              }
            />
          ) : (
            <>
              {/* Overview Highlights */}
              {overviewHighlights && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <Card className="border-border">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardDescription className="text-xs font-medium">Top Category Return</CardDescription>
                        <Sparkles className="h-4 w-4 text-amber-500" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                        {overviewHighlights.bestCategory?.topCard?.effectiveReturnPct.toFixed(2)}%
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {overviewHighlights.bestCategory?.category.emoji} {overviewHighlights.bestCategory?.category.label} via{" "}
                        <span className="font-medium text-foreground">
                          {overviewHighlights.bestCategory?.topCard?.card.name}
                        </span>
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="border-border">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardDescription className="text-xs font-medium">Best Baseline Card</CardDescription>
                        <Award className="h-4 w-4 text-primary" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {overviewHighlights.everythingElse?.topCard?.effectiveReturnPct.toFixed(2)}%
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        Everything Else via{" "}
                        <span className="font-medium text-foreground">
                          {overviewHighlights.everythingElse?.topCard?.card.name}
                        </span>{" "}
                        ({overviewHighlights.everythingElse?.topCard?.multiplier}x)
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="border-border">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardDescription className="text-xs font-medium">Everyday Categories</CardDescription>
                        <Wallet className="h-4 w-4 text-blue-500" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {candidateCards.length} {candidateCards.length === 1 ? "Card Active" : "Cards Active"}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        7 everyday categories ranked by multiplier × TPG valuation
                      </p>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Summary Table: Desktop / Tablet */}
              <Card className="hidden md:block">
                <CardHeader className="pb-3">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <CardTitle className="text-base font-semibold">Everyday Category Wallet Summary</CardTitle>
                      <CardDescription>
                        Quick at-a-glance guide showing your #1 card and runner-up alternative for everyday spend.
                      </CardDescription>
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Physical supermarket rates verified</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                          <th className="py-3 px-4 font-medium">Category</th>
                          <th className="py-3 px-4 font-medium">Top Card (#1)</th>
                          <th className="py-3 px-4 font-medium">Alternative Card (#2)</th>
                          <th className="py-3 px-4 font-medium text-right">Spread</th>
                          <th className="py-3 px-4 text-right font-medium">Deep Dive</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {overviewData.map(({ category, topCard, altCard, spread }) => (
                          <tr
                            key={category.value}
                            className="group hover:bg-muted/40 transition-colors cursor-pointer"
                            onClick={() => {
                              setSelectedCategory(category.value);
                              setActiveTab("breakdown");
                            }}
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <span className="text-2xl shrink-0">{category.emoji}</span>
                                <div>
                                  <div className="font-semibold text-foreground group-hover:text-primary transition-colors">
                                    {category.label}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {category.description}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Top Card */}
                            <td className="py-3.5 px-4">
                              {topCard ? (
                                <div className="flex items-center gap-3">
                                  <CardArtwork card={topCard.card} size="xs" />
                                  <div className="min-w-0">
                                    <div className="font-semibold text-foreground truncate max-w-[170px] lg:max-w-[210px]">
                                      {topCard.card.name}
                                    </div>
                                    <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                                      <span className="tabular-nums font-medium">{topCard.multiplier}x</span>
                                      <span>•</span>
                                      <span className="truncate">{topCard.rate?.categoryLabel ?? "Base Earn"}</span>
                                    </div>
                                  </div>
                                  <div className="ml-auto text-right pl-2 shrink-0">
                                    <span className="tabular-nums text-sm font-bold text-emerald-600 dark:text-emerald-400">
                                      {topCard.effectiveReturnPct.toFixed(2)}%
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-muted-foreground text-xs">—</span>
                              )}
                            </td>

                            {/* Alternative Card */}
                            <td className="py-3.5 px-4">
                              {altCard ? (
                                <div className="flex items-center gap-3">
                                  <CardArtwork card={altCard.card} size="xs" />
                                  <div className="min-w-0">
                                    <div className="font-medium text-foreground truncate max-w-[170px] lg:max-w-[210px]">
                                      {altCard.card.name}
                                    </div>
                                    <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                                      <span className="tabular-nums font-medium">{altCard.multiplier}x</span>
                                      <span>•</span>
                                      <span className="truncate">{altCard.rate?.categoryLabel ?? "Base Earn"}</span>
                                    </div>
                                  </div>
                                  <div className="ml-auto text-right pl-2 shrink-0">
                                    <span className="tabular-nums text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                                      {altCard.effectiveReturnPct.toFixed(2)}%
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground italic">No alternative in wallet</span>
                              )}
                            </td>

                            {/* Spread */}
                            <td className="py-3.5 px-4 text-right">
                              {altCard && spread > 0 ? (
                                <Badge
                                  variant="secondary"
                                  className="tabular-nums text-[11px] font-semibold text-emerald-700 bg-emerald-100/70 dark:text-emerald-300 dark:bg-emerald-950/60"
                                >
                                  +{spread.toFixed(2)}%
                                </Badge>
                              ) : (
                                <span className="text-xs text-muted-foreground tabular-nums">—</span>
                              )}
                            </td>

                            {/* Action */}
                            <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-8 px-2 text-xs text-muted-foreground group-hover:text-primary"
                                onClick={() => {
                                  setSelectedCategory(category.value);
                                  setActiveTab("breakdown");
                                }}
                              >
                                Details
                                <ChevronRight className="h-3.5 w-3.5 ml-1" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              {/* Summary Cards: Mobile Grid (< md) */}
              <div className="space-y-3 md:hidden">
                {overviewData.map(({ category, topCard, altCard, spread }) => (
                  <Card key={category.value} className="overflow-hidden">
                    <div className="flex items-center justify-between border-b border-border bg-muted/30 px-3.5 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{category.emoji}</span>
                        <div>
                          <span className="font-semibold text-sm">{category.label}</span>
                          <span className="block text-[10px] text-muted-foreground">{category.description}</span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => {
                          setSelectedCategory(category.value);
                          setActiveTab("breakdown");
                        }}
                      >
                        Details
                        <ChevronRight className="h-3.5 w-3.5 ml-0.5" />
                      </Button>
                    </div>
                    <CardContent className="p-3 space-y-2">
                      {/* Top Card */}
                      {topCard && (
                        <div className="flex items-center justify-between gap-2 rounded-md bg-emerald-500/10 border border-emerald-500/20 dark:bg-emerald-950/30 dark:border-emerald-800/40 p-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CardArtwork card={topCard.card} size="xs" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="rounded bg-emerald-600 text-white text-[9px] font-bold px-1 py-0.5 leading-none">
                                  #1
                                </span>
                                <span className="font-semibold text-xs truncate">{topCard.card.name}</span>
                              </div>
                              <div className="text-[11px] text-muted-foreground mt-0.5">
                                {topCard.multiplier}x • {topCard.rate?.categoryLabel ?? "Base Earn"}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="tabular-nums text-sm font-bold text-emerald-600 dark:text-emerald-400">
                              {topCard.effectiveReturnPct.toFixed(2)}%
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Alternative Card */}
                      {altCard ? (
                        <div className="flex items-center justify-between gap-2 rounded-md bg-muted/40 border border-border p-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CardArtwork card={altCard.card} size="xs" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="rounded bg-muted text-muted-foreground text-[9px] font-bold px-1 py-0.5 leading-none">
                                  #2
                                </span>
                                <span className="font-medium text-xs truncate">{altCard.card.name}</span>
                              </div>
                              <div className="text-[11px] text-muted-foreground mt-0.5">
                                {altCard.multiplier}x • {altCard.rate?.categoryLabel ?? "Base Earn"}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="tabular-nums text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                              {altCard.effectiveReturnPct.toFixed(2)}%
                            </div>
                            {spread > 0 && (
                              <div className="text-[10px] text-muted-foreground tabular-nums">
                                -{spread.toFixed(2)}%
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-1 text-xs text-muted-foreground italic">
                          No alternative card in wallet
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </>
          )}
        </TabsContent>

        {/* Tab 2: Breakdown */}
        <TabsContent value="breakdown" className="mt-4 space-y-6">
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
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
                {EVERYDAY_SPEND_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setSelectedCategory(cat.value)}
                    className={cn(
                      "flex flex-col items-center justify-center gap-1 rounded-lg border p-2.5 text-center transition-all",
                      selectedCategory === cat.value
                        ? "border-zinc-400 bg-zinc-100 text-zinc-950 font-semibold shadow-xs ring-1 ring-zinc-300 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50 dark:ring-zinc-700"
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
                    </div>
                    <div className="my-3 flex justify-center">
                      <CardArtwork card={topPick.card} size="hero" />
                    </div>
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
              description="Add cards to your wallet or load sample starter cards to run category recommendations."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Link href="/cards/browse">
                    <Button>Browse Catalog</Button>
                  </Link>
                  <Link href="/cards">
                    <Button variant="outline">Go to My Cards</Button>
                  </Link>
                  <Button variant="outline" onClick={() => void restoreDefaultWalletCards()}>
                    Load Sample 5 Cards
                  </Button>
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
                        <div className="tabular-nums text-sm font-bold">{item.multiplier}x</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">Eff. Return</div>
                        <div className="tabular-nums text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {item.effectiveReturnPct.toFixed(2)}%
                        </div>
                      </div>
                      <div className="hidden sm:block">
                        <div className="text-xs text-muted-foreground">
                          Value / {formatCurrency(spendNum)}
                        </div>
                        <div className="tabular-nums text-sm font-semibold">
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

        {/* Tab 3: Monthly Wallet Cheat Sheet */}
        <TabsContent value="portfolio" className="mt-4 space-y-6">
          {candidateCards.length === 0 ? (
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
                  <Button variant="outline" onClick={() => void restoreDefaultWalletCards()}>
                    Load Sample 5 Cards
                  </Button>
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
                      Adjust your monthly spending per everyday category to see which card wins and total annual value.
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
                                handleMonthlySpendChange(
                                  category.value,
                                  Number(e.target.value) || 0
                                )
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
                          <td className="py-2.5 px-3 text-right tabular-nums font-semibold">
                            {winner ? `${winner.multiplier}x` : "—"}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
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

        {/* Tab 4: Point Valuations */}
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
                  description="Add cards to customize your program valuations or load sample starter cards."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Link href="/cards/browse">
                        <Button>Browse Catalog</Button>
                      </Link>
                      <Link href="/cards">
                        <Button variant="outline">Go to My Cards</Button>
                      </Link>
                      <Button variant="outline" onClick={() => void restoreDefaultWalletCards()}>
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
                            <span className="shrink-0 rounded bg-zinc-200/80 px-1.5 py-0.5 text-[10px] font-medium text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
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
                          className="h-8 w-20 text-right tabular-nums text-sm"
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
