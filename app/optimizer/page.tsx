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
import { TpgValuationHelp } from "@/components/valuations/tpg-valuation-help";
import {
  getVisibleCardValuations,
  resolveEffectiveWalletCardValuation,
} from "@/lib/valuations";
import {
  isOtherUniqueSpendRate,
  selectBestCategoryRate,
} from "@/lib/optimizer-rates";
import { cn, formatCurrency } from "@/lib/utils";
import type { CardWithDetails, CreditCard, SpendCategory } from "@/lib/types";
import {
  Award,
  ChevronRight,
  CreditCard as CreditCardIcon,
  Fuel,
  Plane,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  TrainFront,
  TrendingUp,
  Tv,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

export interface EverydayCategory {
  value: SpendCategory;
  label: string;
  icon: LucideIcon;
  description: string;
}

export const EVERYDAY_SPEND_CATEGORIES: EverydayCategory[] = [
  {
    value: "dining",
    label: "Dining",
    icon: Utensils,
    description: "Restaurants, cafes, takeout & delivery",
  },
  {
    value: "groceries",
    label: "Groceries",
    icon: ShoppingCart,
    description: "Supermarkets & physical grocery stores",
  },
  {
    value: "gas",
    label: "Gas & EV",
    icon: Fuel,
    description: "Gas stations & EV charging stations",
  },
  {
    value: "travel",
    label: "Travel",
    icon: Plane,
    description: "Flights, hotels, car rentals & travel purchases",
  },
  {
    value: "transit",
    label: "Transit",
    icon: TrainFront,
    description: "Subways, commuter trains, rideshare, taxis & tolls",
  },
  {
    value: "streaming",
    label: "Streaming",
    icon: Tv,
    description: "Select digital streaming & audio subscriptions",
  },
  {
    value: "other",
    label: "Everything Else",
    icon: CreditCardIcon,
    description: "Retail, pharmacy, bills, home & unbonused spend",
  },
];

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

const OPTIMIZER_HASH_TABS = new Set(["overview", "breakdown", "portfolio", "valuations"]);

function subscribeOptimizerHash(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("hashchange", callback);
  window.addEventListener("popstate", callback);
  window.addEventListener("howcard:open-valuations-tab", callback);
  return () => {
    window.removeEventListener("hashchange", callback);
    window.removeEventListener("popstate", callback);
    window.removeEventListener("howcard:open-valuations-tab", callback);
  };
}

function getOptimizerHashSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  const raw = window.location.hash.replace(/^#/, "");
  return OPTIMIZER_HASH_TABS.has(raw) ? raw : null;
}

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

  const hashTab = React.useSyncExternalStore(
    subscribeOptimizerHash,
    getOptimizerHashSnapshot,
    () => null
  );
  const activeTab = hashTab ?? "overview";
  const setActiveTab = React.useCallback((nextTab: string) => {
    if (typeof window === "undefined") return;
    const base = window.location.pathname + window.location.search;
    const nextUrl = nextTab === "overview" ? base : `${base}#${nextTab}`;
    const currentUrl = window.location.pathname + window.location.search + window.location.hash;
    if (nextUrl !== currentUrl) {
      window.history.pushState(null, "", nextUrl);
      window.dispatchEvent(new Event("hashchange"));
    }
  }, []);
  const [selectedCategory, setSelectedCategory] = React.useState<SpendCategory>("dining");
  const [purchaseAmount, setPurchaseAmount] = React.useState("100");
  const [includePortalRates, setIncludePortalRates] = React.useState(false);
  const [valuationScope, setValuationScope] = React.useState<"wallet" | "all">("wallet");
  const [valuationSearch, setValuationSearch] = React.useState("");
  const mounted = useHydrated();
  const isSmallScreen = React.useSyncExternalStore(
    subscribeSmallScreen,
    getSmallScreenSnapshot,
    () => false
  );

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

  const walletCardValuations = React.useMemo(
    () => getVisibleCardValuations(candidateCards, valuationCtx),
    [candidateCards, valuationCtx]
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

  const scopedValuations = valuationScope === "wallet" ? walletCardValuations : visibleCardValuations;

  const filteredValuations = React.useMemo(() => {
    const query = valuationSearch.trim().toLowerCase();
    if (!query) return scopedValuations;
    return scopedValuations.filter((val) =>
      val.label.toLowerCase().includes(query)
    );
  }, [scopedValuations, valuationSearch]);

  const hasCustomValuations = React.useMemo(
    () => visibleCardValuations.some((v) => v.isCustomized),
    [visibleCardValuations]
  );

  const getCardCategoryBest = React.useCallback(
    (card: CardWithDetails, category: SpendCategory) => {
      const chosen = selectBestCategoryRate(card, category, {
        includePortalAndPromoRates: includePortalRates,
      });

      const multiplier = chosen?.multiplier ?? 1;
      const valuation = resolveEffectiveWalletCardValuation(
        card,
        candidateCards,
        cardValuationsMap,
        valuationCtx
      );
      const cpp =
        valuation?.centsPerPoint ?? (visibleCardValuations.length === 0 ? 0 : 1.0);
      const tpgCpp = valuation?.tpgValuationCpp ?? null;
      const isCustomized = valuation?.isCustomized ?? false;
      const currencyDisplayName = valuation?.pooledViaCardName
        ? `${valuation.label} via ${valuation.pooledViaCardName}`
        : card.pointsCurrencyName;
      const effectiveReturnPct = multiplier * cpp;

      return {
        card,
        rate: chosen,
        multiplier,
        cpp,
        tpgCpp,
        isCustomized,
        currencyDisplayName,
        effectiveReturnPct,
      };
    },
    [candidateCards, cardValuationsMap, includePortalRates, valuationCtx, visibleCardValuations.length]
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

  const otherUniqueSpendRows = React.useMemo(() => {
    const rows = candidateCards.flatMap((card) => {
      const valuation = resolveEffectiveWalletCardValuation(
        card,
        candidateCards,
        cardValuationsMap,
        valuationCtx
      );
      const cpp =
        valuation?.centsPerPoint ?? (visibleCardValuations.length === 0 ? 0 : 1.0);
      const currencyDisplayName = valuation?.pooledViaCardName
        ? `${valuation.label} via ${valuation.pooledViaCardName}`
        : card.pointsCurrencyName;

      return card.earnRates
        .filter((rate) => isOtherUniqueSpendRate(rate))
        .map((rate) => ({
          id: `${card.id}:${rate.id}`,
          card,
          rate,
          cpp,
          currencyDisplayName,
          effectiveReturnPct: rate.multiplier * cpp,
        }));
    });

    return rows.sort((a, b) => {
      const effDiff = b.effectiveReturnPct - a.effectiveReturnPct;
      if (Math.abs(effDiff) > 1e-6) return effDiff;
      if (b.rate.multiplier !== a.rate.multiplier) {
        return b.rate.multiplier - a.rate.multiplier;
      }
      return a.rate.categoryLabel.localeCompare(b.rate.categoryLabel);
    });
  }, [candidateCards, cardValuationsMap, valuationCtx, visibleCardValuations.length]);

  const rankedForSelected = React.useMemo(() => {
    return candidateCards
      .map((card) => getCardCategoryBest(card, selectedCategory))
      .sort((a, b) => b.effectiveReturnPct - a.effectiveReturnPct);
  }, [candidateCards, getCardCategoryBest, selectedCategory]);

  const topPick = rankedForSelected[0];
  const spendNum = Math.max(0, Number(purchaseAmount) || 0);

  const chartData = React.useMemo(() => {
    const maxLen = isSmallScreen ? 16 : 26;
    return rankedForSelected.slice(0, 7).map((item, idx) => ({
      name:
        item.card.name.length > maxLen
          ? `${item.card.name.slice(0, maxLen - 2)}…`
          : item.card.name,
      "Effective Return %": Number(item.effectiveReturnPct.toFixed(2)),
      isTop: idx === 0,
    }));
  }, [rankedForSelected, isSmallScreen]);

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
            Find which card maximizes your effective return by category using earn multipliers and point / TPG valuations{" "}
            <TpgValuationHelp />.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setIncludePortalRates((prev) => !prev)}
            aria-pressed={includePortalRates}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              includePortalRates
                ? "border-emerald/40 bg-emerald/12 text-emerald-700 dark:text-emerald-300"
                : "border-default bg-elevated text-muted-foreground hover:text-foreground"
            )}
            title="Toggle portal-only travel and single-merchant promo multipliers"
          >
            <span>{includePortalRates ? "Portals & Promos: Included" : "General Everyday Rates"}</span>
          </button>
          <div className="text-xs font-medium text-muted-foreground">
            Comparing {candidateCards.length} saved wallet {candidateCards.length === 1 ? "card" : "cards"}
          </div>
        </div>
      </div>

      {candidateCards.length > 0 && visibleCardValuations.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber/40 bg-amber/10 px-4 py-3 text-xs text-foreground">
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
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4 lg:w-auto">
          <TabsTrigger value="overview" className="whitespace-normal text-center leading-tight">
            Overview
          </TabsTrigger>
          <TabsTrigger value="breakdown" className="whitespace-normal text-center leading-tight">
            Breakdown
          </TabsTrigger>
          <TabsTrigger value="portfolio" className="whitespace-normal text-center leading-tight">
            Monthly Budget
          </TabsTrigger>
          <TabsTrigger value="valuations" className="whitespace-normal text-center leading-tight">
            Valuations (¢/pt)
          </TabsTrigger>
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
                        <CardDescription className="flex items-center gap-1 text-xs font-medium">
                          <span>Top Category Return</span>
                          <TpgValuationHelp />
                        </CardDescription>
                        <Sparkles className="h-4 w-4 text-amber" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-emerald">
                        {overviewHighlights.bestCategory?.topCard?.effectiveReturnPct.toFixed(2)}%
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {overviewHighlights.bestCategory?.category.label} via{" "}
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
                        <Award className="h-4 w-4 text-emerald" />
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
                        <Wallet className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {candidateCards.length} {candidateCards.length === 1 ? "Card Active" : "Cards Active"}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        7 everyday categories × Valuation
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
                      <ShieldCheck className="h-4 w-4 text-emerald" />
                      <span>Physical supermarket rates verified</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                          <th className="py-3 px-4 font-medium w-[24%]">Category</th>
                          <th className="py-3 px-4 font-medium w-[30%]">Top Card (#1)</th>
                          <th className="py-3 px-4 font-medium w-[28%]">Alternative Card (#2)</th>
                          <th className="py-3 px-4 font-medium text-right w-[9%]">Spread</th>
                          <th className="py-3 px-4 text-right font-medium w-[9%]">Deep Dive</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {overviewData.map(({ category, topCard, altCard, spread }) => {
                          const CategoryIcon = category.icon;
                          return (
                            <tr
                              key={category.value}
                              className="group hover:bg-muted/40 transition-colors cursor-pointer"
                              onClick={() => {
                                setSelectedCategory(category.value);
                                setActiveTab("breakdown");
                              }}
                            >
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-3">
                                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-elevated border border-border-subtle text-muted-foreground group-hover:text-emerald group-hover:border-emerald/30 transition-colors">
                                    <CategoryIcon className="h-4 w-4" />
                                  </span>
                                  <div className="min-w-0">
                                    <div className="font-semibold text-foreground group-hover:text-emerald transition-colors">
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
                                    <div className="flex-1 min-w-0">
                                      <div className="font-semibold text-foreground truncate">
                                        {topCard.card.name}
                                      </div>
                                      <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 min-w-0">
                                        <span className="font-medium shrink-0">{topCard.multiplier}x</span>
                                        <span className="shrink-0">•</span>
                                        <span className="truncate">{topCard.rate?.categoryLabel ?? "Base Earn"}</span>
                                      </div>
                                    </div>
                                    <div className="ml-auto text-right pl-2 shrink-0">
                                      <span className="text-sm font-bold text-emerald">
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
                                    <div className="flex-1 min-w-0">
                                      <div className="font-medium text-foreground truncate">
                                        {altCard.card.name}
                                      </div>
                                      <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 min-w-0">
                                        <span className="font-medium shrink-0">{altCard.multiplier}x</span>
                                        <span className="shrink-0">•</span>
                                        <span className="truncate">{altCard.rate?.categoryLabel ?? "Base Earn"}</span>
                                      </div>
                                    </div>
                                    <div className="ml-auto text-right pl-2 shrink-0">
                                      <span className="text-sm font-semibold text-muted-foreground">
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
                                    className="text-[11px] font-semibold text-emerald bg-emerald/15 border border-emerald/25"
                                  >
                                    +{spread.toFixed(2)}%
                                  </Badge>
                                ) : (
                                  <span className="text-xs text-muted-foreground">—</span>
                                )}
                              </td>

                              {/* Action */}
                              <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 px-2 text-xs text-muted-foreground group-hover:text-emerald"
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
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              {/* Summary Cards: Mobile Grid (< md) */}
              <div className="space-y-3 md:hidden">
                {overviewData.map(({ category, topCard, altCard, spread }) => {
                  const CategoryIcon = category.icon;
                  return (
                    <Card key={category.value} className="overflow-hidden">
                      <div className="flex items-center justify-between border-b border-border bg-muted/30 px-3.5 py-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-elevated border border-border-subtle text-muted-foreground">
                            <CategoryIcon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0">
                            <span className="font-semibold text-sm block">{category.label}</span>
                            <span className="block text-[11px] text-muted-foreground truncate">{category.description}</span>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs shrink-0"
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
                          <div className="flex items-center justify-between gap-2 rounded-md bg-emerald/10 border border-emerald/25 p-2.5">
                            <div className="flex items-center gap-2.5 flex-1 min-w-0">
                              <CardArtwork card={topCard.card} size="xs" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="rounded bg-emerald text-white text-[11px] font-bold px-1.5 py-0.5 leading-none shrink-0">
                                    #1
                                  </span>
                                  <span className="font-semibold text-xs truncate">{topCard.card.name}</span>
                                </div>
                                <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                                  {topCard.multiplier}x • {topCard.rate?.categoryLabel ?? "Base Earn"}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-sm font-bold text-emerald">
                                {topCard.effectiveReturnPct.toFixed(2)}%
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Alternative Card */}
                        {altCard ? (
                          <div className="flex items-center justify-between gap-2 rounded-md bg-muted/40 border border-border p-2.5">
                            <div className="flex items-center gap-2.5 flex-1 min-w-0">
                              <CardArtwork card={altCard.card} size="xs" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="rounded bg-muted text-muted-foreground text-[11px] font-bold px-1.5 py-0.5 leading-none shrink-0">
                                    #2
                                  </span>
                                  <span className="font-medium text-xs truncate">{altCard.card.name}</span>
                                </div>
                                <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                                  {altCard.multiplier}x • {altCard.rate?.categoryLabel ?? "Base Earn"}
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-xs font-semibold text-muted-foreground">
                                {altCard.effectiveReturnPct.toFixed(2)}%
                              </div>
                              {spread > 0 && (
                                <div className="text-[11px] text-muted-foreground">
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
                  );
                })}
              </div>

              {otherUniqueSpendRows.length > 0 && (
                <>
                  {/* Other Unique Spend: Desktop / Tablet */}
                  <Card className="hidden md:block">
                    <CardHeader className="pb-3">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <CardTitle className="text-base font-semibold">
                            Other Unique Spend
                          </CardTitle>
                          <CardDescription>
                            Bonus multipliers outside the 7 everyday categories—such as portal travel, online grocery, rotating categories, entertainment, and drugstores.
                          </CardDescription>
                        </div>
                        <Badge variant="secondary" className="w-fit text-xs">
                          {otherUniqueSpendRows.length} {otherUniqueSpendRows.length === 1 ? "Rate" : "Rates"}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="p-0">
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[640px] text-sm">
                          <thead>
                            <tr className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                              <th className="py-3 px-4 font-medium w-[34%]">Unique Category</th>
                              <th className="py-3 px-4 font-medium w-[40%]">Card</th>
                              <th className="py-3 px-4 font-medium text-right w-[12%]">Multiplier</th>
                              <th className="py-3 px-4 font-medium text-right w-[14%]">Eff. Return</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {otherUniqueSpendRows.map(({ id, card, rate, cpp, currencyDisplayName, effectiveReturnPct }) => (
                              <tr key={id} className="hover:bg-muted/40 transition-colors">
                                <td className="py-3 px-4">
                                  <div className="font-semibold text-foreground">
                                    {rate.categoryLabel}
                                  </div>
                                  {rate.capAmount != null && (
                                    <div className="text-[11px] text-muted-foreground">
                                      Cap: {formatCurrency(rate.capAmount)}
                                      {rate.capPeriod ? `/${rate.capPeriod}` : ""}
                                    </div>
                                  )}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <CardArtwork card={card} size="xs" />
                                    <div className="min-w-0">
                                      <Link
                                        href={`/cards/${card.id}`}
                                        className="font-semibold text-foreground hover:underline block truncate"
                                      >
                                        {card.name}
                                      </Link>
                                      <div className="text-[11px] text-muted-foreground truncate">
                                        {currencyDisplayName} ({cpp.toFixed(2)}¢/pt)
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-right font-semibold">
                                  {rate.multiplier}x
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <span className="text-sm font-bold text-emerald">
                                    {effectiveReturnPct.toFixed(2)}%
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Other Unique Spend: Mobile (< md) */}
                  <Card className="md:hidden">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-base font-semibold">
                          Other Unique Spend
                        </CardTitle>
                        <Badge variant="secondary" className="text-xs">
                          {otherUniqueSpendRows.length}
                        </Badge>
                      </div>
                      <CardDescription className="text-xs">
                        Portal travel, online grocery, rotating, entertainment, and niche bonus rates.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2.5 pt-1">
                      {otherUniqueSpendRows.map(({ id, card, rate, cpp, currencyDisplayName, effectiveReturnPct }) => (
                        <div
                          key={id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <CardArtwork card={card} size="xs" />
                            <div className="min-w-0 flex-1">
                              <div className="font-semibold text-xs text-foreground truncate">
                                {rate.categoryLabel}
                              </div>
                              <Link
                                href={`/cards/${card.id}`}
                                className="text-[11px] text-muted-foreground hover:underline block truncate"
                              >
                                {card.name} · {currencyDisplayName} ({cpp.toFixed(2)}¢)
                              </Link>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-sm font-bold text-emerald">
                              {effectiveReturnPct.toFixed(2)}%
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {rate.multiplier}x
                            </div>
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </>
              )}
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
                      min="1"
                      aria-label="Purchase amount in dollars"
                      className="h-8 w-full pl-6 text-xs appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield]"
                      value={purchaseAmount}
                      onChange={(e) => setPurchaseAmount(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7">
                {EVERYDAY_SPEND_CATEGORIES.map((cat) => {
                  const CategoryIcon = cat.icon;
                  const isSelected = selectedCategory === cat.value;
                  return (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => setSelectedCategory(cat.value)}
                      className={cn(
                        "flex flex-col items-center justify-center gap-1.5 rounded-lg border p-2.5 text-center transition-all",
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
            <div className="grid gap-6 lg:grid-cols-5">
              <Card className="lg:col-span-2 min-w-0 relative overflow-hidden bg-surface border border-emerald/30 shadow-md">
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
                  <CardDescription className="text-muted-foreground">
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
                      <div className="text-2xl font-bold text-foreground">{topPick.multiplier}x</div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">
                        Effective Return
                      </div>
                      <div className="text-2xl font-bold text-emerald">
                        {topPick.effectiveReturnPct.toFixed(2)}%
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      On a {formatCurrency(spendNum)} purchase:
                    </span>
                    <span className="font-semibold text-foreground">
                      {Math.round(spendNum * topPick.multiplier).toLocaleString()} pts (≈ $
                      {(spendNum * (topPick.effectiveReturnPct / 100)).toFixed(2)})
                    </span>
                  </div>

                  {topPick.rate?.capAmount && (
                    <div className="text-xs text-muted-foreground">
                      Cap: {formatCurrency(topPick.rate.capAmount)} / {topPick.rate.capPeriod}
                    </div>
                  )}

                  <Link href={`/cards/${topPick.card.id}`} className="inline-block">
                    <Button variant="outline" size="sm" className="btn-action-subtle">
                      View Card Details
                    </Button>
                  </Link>
                </CardContent>
              </Card>

              <Card className="lg:col-span-3 min-w-0">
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
                            width={isSmallScreen ? 112 : 155}
                            tick={{ fontSize: 11, fill: "var(--foreground)" }}
                            axisLine={{ stroke: "var(--border-default)" }}
                            tickLine={false}
                          />
                          <Tooltip
                            cursor={{ fill: "var(--bg-hover)", opacity: 0.4 }}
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
                      idx === 0 ? "border-emerald/40 bg-emerald/10" : "border-border"
                    )}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <span
                        className={cn(
                          "w-7 text-center text-xs font-bold shrink-0 rounded py-0.5",
                          idx === 0 ? "bg-emerald text-white" : "text-muted-foreground"
                        )}
                      >
                        #{idx + 1}
                      </span>
                      <CardArtwork card={item.card} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/cards/${item.card.id}`}
                            className="truncate text-sm font-semibold hover:underline"
                          >
                            {item.card.name}
                          </Link>
                        </div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground min-w-0">
                          <span className="truncate">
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

                    <div className="flex items-center gap-4 shrink-0 text-right">
                      <div>
                        <div className="text-xs text-muted-foreground">Multiplier</div>
                        <div className="text-sm font-bold">{item.multiplier}x</div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground">Eff. Return</div>
                        <div className="text-sm font-bold text-emerald">
                          {item.effectiveReturnPct.toFixed(2)}%
                        </div>
                      </div>
                      <div className="hidden sm:block">
                        <div className="text-xs text-muted-foreground">
                          Value / {formatCurrency(spendNum)}
                        </div>
                        <div className="text-sm font-semibold">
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
                    {(() => {
                      const roundedExtra = Math.round(portfolioTotals.extraVsFlat);
                      return (
                        <div className="flex items-center gap-1.5 text-2xl font-bold">
                          <TrendingUp className="h-5 w-5 text-emerald" />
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
                                    handleMonthlySpendChange(category.value, Math.round(nextVal))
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
                                handleMonthlySpendChange(category.value, Math.round(nextVal))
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
          )}
        </TabsContent>

        {/* Tab 4: Point Valuations */}
        <TabsContent value="valuations" className="mt-4 space-y-4">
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
                    onClick={() => void applyValuationPreset("conservative")}
                  >
                    Default (1¢/pt)
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void applyValuationPreset("balanced")}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    TPG Value
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void applyValuationPreset("aspirational")}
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
                    Load TPG Value or choose a valuation preset above to restore ¢/pt rates.
                  </p>
                  <Button
                    size="sm"
                    className="mt-4"
                    onClick={() => void applyValuationPreset("balanced")}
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
                            void updateCardValuation(val, nextValue)
                          }
                        />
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
