"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import {
  useCatalogData,
  useDatabaseActions,
  useSyncMetadata,
  useValuationsSettings,
  useWalletCards,
} from "@/lib/hooks/use-tracker-data";
import { useBreakEven } from "@/lib/hooks/use-break-even";
import { Button } from "@/components/ui/button";
import { DynamicTabErrorBoundary } from "@/components/ui/dynamic-tab-error-boundary";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TpgValuationHelp } from "@/components/valuations/tpg-valuation-help";
import { Info, X } from "lucide-react";
import {
  OverviewTab,
  EVERYDAY_SPEND_CATEGORIES,
  type EverydayCategory,
} from "@/components/optimizer/overview-tab";
import {
  getVisibleCardValuations,
  resolveEffectiveWalletCardValuation,
} from "@/lib/valuations";
import {
  isOtherUniqueSpendRate,
  selectBestCategoryRate,
} from "@/lib/optimizer-rates";
import { cn } from "@/lib/utils";
import type { CardWithDetails, CreditCard, SpendCategory } from "@/lib/types";

export { EVERYDAY_SPEND_CATEGORIES, type EverydayCategory };

function OptimizerTabSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-96 animate-pulse rounded-xl border border-border bg-[var(--bg-surface)]"
    />
  );
}

const BreakdownTab = dynamic(
  () => import("@/components/optimizer/breakdown-tab").then((mod) => mod.BreakdownTab),
  { loading: () => <OptimizerTabSkeleton /> }
);

const CheatsheetTab = dynamic(
  () => import("@/components/optimizer/cheatsheet-tab").then((mod) => mod.CheatsheetTab),
  { loading: () => <OptimizerTabSkeleton /> }
);

const ValuationsTab = dynamic(
  () => import("@/components/optimizer/valuations-tab").then((mod) => mod.ValuationsTab),
  { loading: () => <OptimizerTabSkeleton /> }
);

const OPTIMIZER_HASH_TABS = new Set(["overview", "breakdown", "portfolio", "valuations"]);
const RANKING_BANNER_STORAGE_KEY = "howcard:optimizer-ranking-banner-dismissed";
const RANKING_BANNER_EVENT = "howcard:optimizer-ranking-banner-change";

function subscribeRankingBannerDismissed(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === RANKING_BANNER_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(RANKING_BANNER_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(RANKING_BANNER_EVENT, callback);
  };
}

function getRankingBannerDismissedSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(RANKING_BANNER_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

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
  const { loading, todayStr } = useSyncMetadata();
  const { cards, transferPartners, transferEcosystems } = useCatalogData();
  const { activeWalletCards } = useWalletCards();
  const {
    cardValuationsMap,
    pointValuations,
    programValuations,
    optimizerMonthlySpend,
  } = useValuationsSettings();
  const {
    updateCardValuation,
    applyValuationPreset,
    resetPointValuations,
    updateOptimizerMonthlySpend,
    resetOptimizerMonthlySpend,
    restoreDefaultWalletCards,
  } = useDatabaseActions();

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

  const isRankingBannerDismissed = React.useSyncExternalStore(
    subscribeRankingBannerDismissed,
    getRankingBannerDismissedSnapshot,
    () => false
  );
  const dismissRankingBanner = React.useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(RANKING_BANNER_STORAGE_KEY, "1");
    } catch {
      // Ignore storage quota or privacy-mode errors
    }
    window.dispatchEvent(new Event(RANKING_BANNER_EVENT));
  }, []);

  const {
    mode: breakEvenMode,
    setMode: setBreakEvenMode,
    summary: breakEvenSummary,
  } = useBreakEven({
    activeWalletCards,
    optimizerMonthlySpend,
    pointValuations,
    programValuations,
    transferPartners,
    transferEcosystems,
    todayStr,
    loading,
    includePortalAndPromoRates: includePortalRates,
  });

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

    const sorted = [...overviewData].sort(
      (a, b) => (b.topCard?.effectiveReturnPct ?? 0) - (a.topCard?.effectiveReturnPct ?? 0)
    );
    const bestCategory = sorted[0];
    const topReturnPct = bestCategory?.topCard?.effectiveReturnPct ?? 0;
    const bestCategories = sorted.filter(
      (row) => Math.abs((row.topCard?.effectiveReturnPct ?? 0) - topReturnPct) < 0.005
    );

    const everythingElse = overviewData.find((d) => d.category.value === "other");

    return {
      bestCategory,
      bestCategories,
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

  const handleMonthlySpendChange = React.useCallback(
    (catValue: SpendCategory, amount: number) => {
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
    },
    [optimizerMonthlySpend, updateOptimizerMonthlySpend]
  );

  const handleSelectCategoryAndOpenBreakdown = React.useCallback(
    (category: SpendCategory) => {
      setSelectedCategory(category);
      setActiveTab("breakdown");
    },
    [setActiveTab]
  );

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const conn = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    if (
      conn?.saveData ||
      conn?.effectiveType === "2g" ||
      conn?.effectiveType === "slow-2g"
    ) {
      return;
    }

    const prewarm = () => {
      void import("@/components/optimizer/breakdown-tab");
      void import("@/components/optimizer/cheatsheet-tab");
      void import("@/components/optimizer/valuations-tab");
    };

    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(prewarm, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(prewarm, 1200);
    return () => clearTimeout(timer);
  }, []);

  if (loading) {
    return (
      <div className="space-y-6" aria-hidden="true">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="h-8 w-64 max-w-full animate-pulse rounded-lg bg-muted" />
            <div className="h-4 w-96 max-w-full animate-pulse rounded bg-muted" />
          </div>
          <div className="flex items-center gap-3">
            <div className="h-9 w-44 animate-pulse rounded-lg bg-muted" />
            <div className="h-4 w-32 animate-pulse rounded bg-muted" />
          </div>
        </div>
        <div className="h-10 w-full animate-pulse rounded-lg bg-muted sm:w-[430px]" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className={cn(
                "h-28 animate-pulse rounded-xl bg-muted",
                i === 3 && "sm:col-span-2 xl:col-span-1"
              )}
            />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between lg:flex-col lg:items-start xl:flex-row xl:items-center">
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
              "inline-flex min-h-10 sm:min-h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              includePortalRates
                ? "border-emerald/40 bg-emerald/12 text-emerald-700 dark:text-emerald-300"
                : "border-default bg-elevated text-muted-foreground hover:text-foreground"
            )}
            title={
              includePortalRates
                ? "Currently including travel-portal-only and single-merchant promo multipliers. Click to show general everyday rates only."
                : "General Everyday Rates excludes travel-portal-only and single-merchant promo multipliers. Click to include them."
            }
          >
            <span>{includePortalRates ? "Portals & Promos: Included" : "General Everyday Rates"}</span>
            <Info className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
          </button>
          <div className="text-xs font-medium text-muted-foreground">
            Comparing {candidateCards.length} saved wallet {candidateCards.length === 1 ? "card" : "cards"}
          </div>
        </div>
      </div>

      {candidateCards.length > 0 && visibleCardValuations.length > 0 && !isRankingBannerDismissed && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-default bg-elevated/60 px-4 py-2.5 text-xs text-muted-foreground sm:items-center">
          <span>
            <strong className="font-medium text-foreground">How returns are ranked:</strong>{" "}
            Cash-back cards use 1.00¢/pt (e.g. 2% = 2¢ per $1). Travel points use TPG travel
            benchmarks by default — switch to Conservative or customize any card in{" "}
            <button
              type="button"
              onClick={() => setActiveTab("valuations")}
              className="font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-300"
            >
              Valuations (¢/pt)
            </button>
            .
          </span>
          <button
            type="button"
            onClick={dismissRankingBanner}
            aria-label="Dismiss ranking explanation"
            className="-mr-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-7 sm:w-7"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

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
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:w-fit sm:grid-cols-4">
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
          <OverviewTab
            candidateCards={candidateCards}
            overviewData={overviewData}
            overviewHighlights={overviewHighlights}
            otherUniqueSpendRows={otherUniqueSpendRows}
            onSelectCategoryAndOpenBreakdown={handleSelectCategoryAndOpenBreakdown}
            onRestoreDefaultWalletCards={restoreDefaultWalletCards}
          />
        </TabsContent>

        {/* Tab 2: Breakdown */}
        <TabsContent value="breakdown" className="mt-4 space-y-6">
          <DynamicTabErrorBoundary tabName="Breakdown">
            <BreakdownTab
              candidateCards={candidateCards}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              purchaseAmount={purchaseAmount}
              onPurchaseAmountChange={setPurchaseAmount}
              rankedForSelected={rankedForSelected}
              hasCustomValuations={hasCustomValuations}
              onRestoreDefaultWalletCards={restoreDefaultWalletCards}
            />
          </DynamicTabErrorBoundary>
        </TabsContent>

        {/* Tab 3: Monthly Wallet Cheat Sheet */}
        <TabsContent value="portfolio" className="mt-4 space-y-6">
          <DynamicTabErrorBoundary tabName="Monthly Budget">
            <CheatsheetTab
              candidateCards={candidateCards}
              portfolioRows={portfolioRows}
              portfolioTotals={portfolioTotals}
              breakEvenSummary={breakEvenSummary}
              breakEvenMode={breakEvenMode}
              onBreakEvenModeChange={setBreakEvenMode}
              onMonthlySpendChange={handleMonthlySpendChange}
              onResetMonthlySpend={resetOptimizerMonthlySpend}
              onRestoreDefaultWalletCards={restoreDefaultWalletCards}
            />
          </DynamicTabErrorBoundary>
        </TabsContent>

        {/* Tab 4: Point Valuations */}
        <TabsContent value="valuations" className="mt-4 space-y-4">
          <DynamicTabErrorBoundary tabName="Valuations">
            <ValuationsTab
              candidateCards={candidateCards}
              walletCardValuations={walletCardValuations}
              visibleCardValuations={visibleCardValuations}
              onUpdateCardValuation={updateCardValuation}
              onApplyValuationPreset={applyValuationPreset}
              onRestoreDefaultWalletCards={restoreDefaultWalletCards}
            />
          </DynamicTabErrorBoundary>
        </TabsContent>
      </Tabs>
    </div>
  );
}
