"use client";

import * as React from "react";
import Link from "next/link";
import {
  CreditCard,
  Plus,
  Check,
  Search,
  ArrowLeft,
  Sparkles,
  ArrowUpRight,
  ShieldCheck,
  Loader2,
  DollarSign,
  Gift,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CardArtwork } from "@/components/cards/card-artwork";
import { CardFilterBar, filterCards } from "@/components/cards/card-filter-bar";
import { CardSearchDialog } from "@/components/cards/card-search-dialog";
import { AffiliateDisclosure } from "@/components/referral/affiliate-disclosure";
import { useReferralLinks } from "@/lib/referral-links";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import {
  cn,
  formatCurrency,
  getIssuerLabel,
  getCardSurfaceGradient,
  isLightHexColor,
} from "@/lib/utils";

export default function BrowseCardsPage() {
  const {
    allCardsWithDetails,
    walletCards,
    walletByCardId,
    addCardToWallet,
    loading,
  } = useTrackerData();

  const isHydrated = useHydrated();
  const { getCardReferralUrl } = useReferralLinks();

  // Search & Filter state
  const [search, setSearch] = React.useState("");
  const [issuer, setIssuer] = React.useState("all");
  const [feeTier, setFeeTier] = React.useState("all");
  const [modalSearchOpen, setModalSearchOpen] = React.useState(false);
  const [addingCardId, setAddingCardId] = React.useState<string | null>(null);

  // Filtered cards
  const filteredCards = React.useMemo(() => {
    return filterCards(allCardsWithDetails, { search, issuer, feeTier });
  }, [allCardsWithDetails, search, issuer, feeTier]);

  // Catalog KPI statistics
  const catalogStats = React.useMemo(() => {
    let zeroFeeCount = 0;
    let creditsCount = 0;
    const issuers = new Set<string>();

    for (const card of allCardsWithDetails) {
      if (card.issuer) issuers.add(card.issuer);
      if (card.annualFee === 0) zeroFeeCount++;
      if (card.benefits.some((b) => b.type === "credit")) creditsCount++;
    }

    return {
      total: allCardsWithDetails.length,
      inWallet: walletByCardId.size,
      zeroFeeCount,
      creditsCount,
      uniqueIssuers: issuers.size,
    };
  }, [allCardsWithDetails, walletByCardId]);

  const handleAddCard = async (cardId: string) => {
    if (addingCardId || walletByCardId.has(cardId)) return;
    try {
      setAddingCardId(cardId);
      await addCardToWallet(cardId);
    } catch (err) {
      console.error("Failed to add card to wallet:", err);
    } finally {
      setAddingCardId(null);
    }
  };

  const handleResetFilters = () => {
    setSearch("");
    setIssuer("all");
    setFeeTier("all");
  };

  if (!isHydrated || loading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-2">
          <div className="h-4 w-32 animate-pulse rounded bg-muted" />
          <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-96 animate-pulse rounded bg-muted" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
        <div className="h-32 animate-pulse rounded-xl bg-muted" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header and Navigation */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/cards"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to My Cards</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl text-foreground">
            Card Catalog &amp; Discovery
          </h1>
          <p className="mt-1 text-sm text-muted-foreground max-w-2xl">
            Browse all {allCardsWithDetails.length} curated credit cards across {catalogStats.uniqueIssuers} issuers.
            Compare annual fees, multipliers, and statement credits, and add cards to your wallet with one click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setModalSearchOpen(true)}
            className="gap-1.5 text-xs font-medium"
          >
            <Search className="h-3.5 w-3.5" />
            <span>Modal Search</span>
          </Button>
          <Link href="/cards">
            <Button variant="default" className="gap-1.5 text-xs font-medium">
              <CreditCard className="h-3.5 w-3.5" />
              <span>My Wallet ({walletCards.length})</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Catalog</span>
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {catalogStats.total}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            Across {catalogStats.uniqueIssuers} major issuers
          </div>
        </div>

        <Link
          href="/cards"
          className="rounded-xl border border-border bg-card p-3.5 shadow-sm transition-colors hover:border-primary/50"
          title="Click to view your wallet cards"
        >
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>In Your Wallet</span>
            <CreditCard className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {catalogStats.inWallet}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            Active in dashboard &amp; optimizer
          </div>
        </Link>

        <div
          onClick={() => setFeeTier((prev) => (prev === "zero" ? "all" : "zero"))}
          className={cn(
            "cursor-pointer rounded-xl border p-3.5 shadow-sm transition-colors",
            feeTier === "zero"
              ? "border-zinc-400 bg-zinc-100/90 ring-1 ring-zinc-300 dark:border-zinc-600 dark:bg-zinc-800/80 dark:ring-zinc-700"
              : "border-border bg-card hover:border-zinc-300 dark:hover:border-zinc-700"
          )}
          title="Click to toggle $0 Annual Fee filter"
        >
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>$0 Annual Fee</span>
            <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {catalogStats.zeroFeeCount}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {feeTier === "zero" ? "Filter active (click to clear)" : "Click to view no-fee cards"}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Statement Credits</span>
            <ShieldCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {catalogStats.creditsCount}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            Cards with coupon book credits
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <CardFilterBar
        search={search}
        onSearchChange={setSearch}
        issuer={issuer}
        onIssuerChange={setIssuer}
        feeTier={feeTier}
        onFeeTierChange={setFeeTier}
        totalCards={allCardsWithDetails.length}
        filteredCount={filteredCards.length}
        onReset={handleResetFilters}
      />

      {/* Cards Grid or Empty State */}
      {filteredCards.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No cards match your filters"
          description="Try broadening your search query or clicking 'All Issuers' or 'All Fees' to see more cards."
          action={
            <Button variant="outline" onClick={handleResetFilters}>
              Reset Filters
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCards.map((card) => {
            const isInWallet = walletByCardId.has(card.id);
            const referralUrl = getCardReferralUrl(card.id);
            const isAdding = addingCardId === card.id;
            const isLight = isLightHexColor(card.color);

            const credits = card.benefits.filter((b) => b.type === "credit");
            const perks = card.benefits.filter((b) => b.type !== "credit");
            const totalCreditValue = credits.reduce((sum, b) => sum + b.annualValue, 0);

            const topEarnRates = card.earnRates
              .filter((r) => r.multiplier > 1)
              .slice(0, 3);

            return (
              <div
                key={card.id}
                className={cn(
                  "group flex flex-col justify-between overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all hover:shadow-md",
                  isInWallet && "ring-1 ring-emerald-500/30"
                )}
              >
                {/* Visual Card Header */}
                <Link
                  href={`/cards/${card.id}`}
                  className={cn(
                    "relative flex flex-col justify-between p-4 transition-opacity hover:opacity-95",
                    isLight ? "text-zinc-950" : "text-white"
                  )}
                  style={{
                    background: getCardSurfaceGradient(card.color),
                    minHeight: "136px",
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "truncate text-xs font-semibold uppercase tracking-wider",
                          isLight ? "text-zinc-800" : "text-white/80"
                        )}
                      >
                        {getIssuerLabel(card.issuer)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-sm",
                          isLight ? "bg-black/10 text-zinc-900" : "bg-white/15 text-white"
                        )}
                      >
                        {card.network}
                      </span>
                      <ArrowUpRight
                        className={cn(
                          "h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100",
                          isLight ? "text-zinc-800" : "text-white/75"
                        )}
                      />
                    </div>
                  </div>

                  <div className="my-3 flex items-center justify-center">
                    <CardArtwork
                      card={card}
                      size="sm"
                      className="w-28 transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>

                  <div>
                    <h3
                      className={cn(
                        "text-base font-semibold leading-snug tracking-tight line-clamp-1",
                        isLight ? "text-zinc-950" : "text-white"
                      )}
                    >
                      {card.name}
                    </h3>
                    <div
                      className={cn(
                        "mt-1 flex items-center justify-between text-xs",
                        isLight ? "text-zinc-800" : "text-white/85"
                      )}
                    >
                      <span className="truncate">{card.pointsCurrencyName}</span>
                      <span className="tabular-nums font-semibold shrink-0">
                        {card.annualFee === 0 ? "No AF ($0)" : `${formatCurrency(card.annualFee)}/yr`}
                      </span>
                    </div>
                  </div>
                </Link>

                {/* Card Body */}
                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div className="space-y-2.5">
                    {/* Top Earn Rates */}
                    {topEarnRates.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {topEarnRates.map((rate) => (
                          <span
                            key={rate.id}
                            className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground"
                          >
                            <span className="font-semibold">{rate.multiplier}x</span>
                            <span className="text-muted-foreground truncate max-w-[120px]">
                              {rate.categoryLabel}
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[11px] text-muted-foreground">
                        Standard earn multipliers apply
                      </div>
                    )}

                    {/* Statement Credits and Benefits count */}
                    <div className="rounded-lg border border-border/70 bg-muted/30 p-2.5 text-xs space-y-1">
                      {credits.length > 0 ? (
                        <>
                          <div className="flex items-center justify-between font-medium">
                            <span className="text-muted-foreground">Statement Credits:</span>
                            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                              {credits.length} credit{credits.length === 1 ? "" : "s"} ({formatCurrency(totalCreditValue)}/yr)
                            </span>
                          </div>
                          {perks.length > 0 && (
                            <div className="text-[11px] text-muted-foreground">
                              + {perks.length} additional benefit{perks.length === 1 ? "" : "s"} &amp; protections
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span>Statement Credits:</span>
                          <span>None ($0/yr)</span>
                        </div>
                      )}

                      {credits.length === 0 && perks.length > 0 && (
                        <div className="text-[11px] text-muted-foreground">
                          {perks.length} perks &amp; protections included
                        </div>
                      )}
                    </div>

                    {/* Signup Bonus preview if available */}
                    {card.signupBonus && (
                      <div className="flex items-center gap-1.5 rounded-md bg-zinc-100 px-2.5 py-1 text-[11px] text-foreground dark:bg-zinc-800/80">
                        <Gift className="h-3.5 w-3.5 text-zinc-600 dark:text-zinc-300 shrink-0" />
                        <span className="truncate">{card.signupBonus}</span>
                      </div>
                    )}
                  </div>

                  {/* Card Tile Footer / Action */}
                  <div className="border-t border-border pt-3">
                    {isInWallet ? (
                      <div className="flex items-center justify-between">
                        <Badge
                          variant="outline"
                          className="gap-1 border-emerald-500/40 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>In Wallet</span>
                        </Badge>
                        <div className="flex items-center gap-2.5">
                          {referralUrl && (
                            <a
                              href={referralUrl}
                              target="_blank"
                              rel="noopener noreferrer sponsored"
                              className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 transition-colors"
                              title="Apply with referral offer"
                            >
                              <span>Apply</span>
                              <ArrowUpRight className="h-3 w-3" />
                            </a>
                          )}
                          <Link
                            href={`/cards/${card.id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <span>Manage</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleAddCard(card.id)}
                          disabled={isAdding}
                          className="w-full gap-1.5 font-medium"
                        >
                          {isAdding ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Adding to Wallet...</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              <span>Add to Wallet</span>
                            </>
                          )}
                        </Button>
                        {referralUrl && (
                          <a
                            href={referralUrl}
                            target="_blank"
                            rel="noopener noreferrer sponsored"
                            className="flex items-center justify-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 transition-colors py-0.5"
                          >
                            <span>Apply with Referral Offer</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* FTC Affiliate Disclosure */}
      <AffiliateDisclosure className="mt-8" />

      {/* Reusable Card Search Dialog Modal */}
      <CardSearchDialog
        open={modalSearchOpen}
        onOpenChange={setModalSearchOpen}
      />
    </div>
  );
}
