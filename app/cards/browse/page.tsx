"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CreditCard,
  DollarSign,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button, getButtonClasses } from "@/components/ui/button";
import { BrowseCatalogSection } from "@/components/cards/browse-catalog-section";
import { openCardSearchDialog } from "@/components/cards/card-search-dialog";
import { CustomCardDialog } from "@/components/cards/custom-card-dialog";
import { AffiliateDisclosure } from "@/components/referral/affiliate-disclosure";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import {
  cn,
  getTotalCatalogCardCount,
  isBenefitEnded,
  parseLocalDate,
} from "@/lib/utils";

export default function BrowseCardsPage() {
  const {
    todayStr,
    allCardsWithDetails,
    walletCards,
    walletByCardId,
    createCustomCard,
    loading,
  } = useTrackerData();

  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : null),
    [todayStr]
  );

  const isHydrated = useHydrated();
  const [feeTier, setFeeTier] = React.useState("all");
  const [customDialogOpen, setCustomDialogOpen] = React.useState(false);

  const totalCatalogCards = getTotalCatalogCardCount(allCardsWithDetails);

  const catalogStats = React.useMemo(() => {
    let zeroFeeCount = 0;
    let creditsCount = 0;
    const issuers = new Set<string>();

    for (const card of allCardsWithDetails) {
      if (card.issuer) issuers.add(card.issuer);
      if (card.annualFee === 0) zeroFeeCount++;
      if (card.benefits.some((b) => b.type === "credit" && (!today || !isBenefitEnded(b, today)))) {
        creditsCount++;
      }
    }

    return {
      total: totalCatalogCards,
      inWallet: walletByCardId.size,
      zeroFeeCount,
      creditsCount,
      uniqueIssuers: issuers.size,
    };
  }, [allCardsWithDetails, totalCatalogCards, walletByCardId, today]);

  if (!isHydrated || loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-2">
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
          <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-96 animate-pulse rounded bg-muted" />
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header and Navigation */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <Link
            href="/cards"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to My Cards</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Card Catalog &amp; Discovery
          </h1>
          <p className="mt-1 hidden max-w-2xl text-sm text-muted-foreground sm:block">
            Browse all {totalCatalogCards} credit cards across {catalogStats.uniqueIssuers} issuers.
            Compare annual fees, multipliers, and statement credits, and add cards to your wallet with one click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setCustomDialogOpen(true)}
            className="min-h-10 sm:min-h-9 gap-1.5 text-xs font-medium"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>+ Custom Card</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => openCardSearchDialog()}
            className="min-h-10 sm:min-h-9 gap-1.5 text-xs font-medium"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Modal Search</span>
          </Button>
          <Link
            href="/cards"
            className={getButtonClasses({
              variant: "default",
              className: "min-h-10 sm:min-h-9 gap-1.5 text-xs font-medium",
            })}
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>My Wallet ({walletCards.length})</span>
          </Link>
        </div>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="rounded-xl border border-default bg-surface p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Catalog</span>
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {catalogStats.total}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            Across {catalogStats.uniqueIssuers} major issuers
          </div>
        </div>

        <Link
          href="/cards"
          className="rounded-xl border border-default bg-surface p-3.5 shadow-sm transition-colors hover:border-border-strong"
          title="Click to view your wallet cards"
        >
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>In Your Wallet</span>
            <CreditCard className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {catalogStats.inWallet}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            Active in dashboard &amp; optimizer
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setFeeTier(feeTier === "zero" ? "all" : "zero")}
          aria-pressed={feeTier === "zero"}
          className={cn(
            "cursor-pointer rounded-xl border p-3.5 text-left shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            feeTier === "zero"
              ? "border-emerald/40 bg-emerald/10 ring-1 ring-emerald/30"
              : "border-default bg-surface hover:border-border-strong"
          )}
          title="Click to toggle $0 Annual Fee filter"
        >
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>No Annual Fee ($0)</span>
            <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {catalogStats.zeroFeeCount}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {feeTier === "zero" ? "Filter active (click to clear)" : "Click to view no-fee cards"}
          </div>
        </button>

        <div className="rounded-xl border border-default bg-surface p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Statement Credits</span>
            <ShieldCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {catalogStats.creditsCount}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            Cards with statement credits
          </div>
        </div>
      </div>

      <BrowseCatalogSection feeTier={feeTier} onFeeTierChange={setFeeTier} />

      {/* FTC Affiliate Disclosure */}
      <AffiliateDisclosure className="mt-8" />

      <CustomCardDialog
        open={customDialogOpen}
        onOpenChange={setCustomDialogOpen}
        onCreateCustomCard={createCustomCard}
      />
    </div>
  );
}
