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
  LayoutGrid,
  List,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CardArtwork } from "@/components/cards/card-artwork";
import { CardFilterBar, filterCards } from "@/components/cards/card-filter-bar";
import { openCardSearchDialog } from "@/components/cards/card-search-dialog";
import { AffiliateDisclosure } from "@/components/referral/affiliate-disclosure";
import { useReferralLinks } from "@/lib/referral-links";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import {
  cn,
  formatCurrency,
  getIssuerLabel,
  getCardSurfaceGradient,
  getTotalCatalogCardCount,
  isBenefitEnded,
  parseLocalDate,
} from "@/lib/utils";

const PAGE_SIZE = 24;

export default function BrowseCardsPage() {
  const {
    todayStr,
    allCardsWithDetails,
    walletCards,
    walletByCardId,
    addCardToWallet,
    loading,
  } = useTrackerData();

  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : null),
    [todayStr]
  );

  const isHydrated = useHydrated();
  const { getCardReferralUrl } = useReferralLinks();

  // Search, Filter, Pagination & View state
  const [search, setSearch] = React.useState("");
  const [issuer, setIssuer] = React.useState("all");
  const [feeTier, setFeeTier] = React.useState("all");
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE);
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid");
  const [addingCardId, setAddingCardId] = React.useState<string | null>(null);

  // Filtered & paginated cards
  const filteredCards = React.useMemo(() => {
    return filterCards(allCardsWithDetails, { search, issuer, feeTier });
  }, [allCardsWithDetails, search, issuer, feeTier]);

  const visibleCards = React.useMemo(() => {
    return filteredCards.slice(0, visibleCount);
  }, [filteredCards, visibleCount]);

  const remainingCount = Math.max(0, filteredCards.length - visibleCards.length);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setVisibleCount(PAGE_SIZE);
  };

  const handleIssuerChange = (value: string) => {
    setIssuer(value);
    setVisibleCount(PAGE_SIZE);
  };

  const handleFeeTierChange = (value: string) => {
    setFeeTier(value);
    setVisibleCount(PAGE_SIZE);
  };

  const totalCatalogCards = getTotalCatalogCardCount(allCardsWithDetails);

  // Catalog KPI statistics
  const catalogStats = React.useMemo(() => {
    let zeroFeeCount = 0;
    let creditsCount = 0;
    const issuers = new Set<string>();

    for (const card of allCardsWithDetails) {
      if (card.issuer) issuers.add(card.issuer);
      if (card.annualFee === 0) zeroFeeCount++;
      if (card.benefits.some((b) => b.type === "credit" && (!today || !isBenefitEnded(b, today)))) creditsCount++;
    }

    return {
      total: totalCatalogCards,
      inWallet: walletByCardId.size,
      zeroFeeCount,
      creditsCount,
      uniqueIssuers: issuers.size,
    };
  }, [allCardsWithDetails, totalCatalogCards, walletByCardId, today]);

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
    setVisibleCount(PAGE_SIZE);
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
            Browse all {totalCatalogCards} credit cards across {catalogStats.uniqueIssuers} issuers.
            Compare annual fees, multipliers, and statement credits, and add cards to your wallet with one click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => openCardSearchDialog()}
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
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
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

        <button
          type="button"
          onClick={() => handleFeeTierChange(feeTier === "zero" ? "all" : "zero")}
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
            <span>$0 Annual Fee</span>
            <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {catalogStats.zeroFeeCount}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {feeTier === "zero" ? "Filter active (click to clear)" : "Click to view no-fee cards"}
          </div>
        </button>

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
        onSearchChange={handleSearchChange}
        issuer={issuer}
        onIssuerChange={handleIssuerChange}
        feeTier={feeTier}
        onFeeTierChange={handleFeeTierChange}
        totalCards={totalCatalogCards}
        filteredCount={filteredCards.length}
        onReset={handleResetFilters}
      />

      {/* Results Bar & View Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-muted-foreground">
          Showing{" "}
          <span className="font-semibold text-foreground">{visibleCards.length}</span> of{" "}
          <span className="font-semibold text-foreground">{filteredCards.length}</span> matching card
          {filteredCards.length === 1 ? "" : "s"}
        </div>

        <div
          role="group"
          aria-label="Catalog view mode"
          className="inline-flex items-center rounded-lg border border-default bg-surface p-0.5 text-xs"
        >
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-pressed={viewMode === "grid"}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-md px-3 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              viewMode === "grid"
                ? "bg-elevated text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Grid</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-pressed={viewMode === "list"}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-md px-3 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              viewMode === "list"
                ? "bg-elevated text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <List className="h-3.5 w-3.5" />
            <span>Compact List</span>
          </button>
        </div>
      </div>

      {/* Cards Grid / List or Empty State */}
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
        <div className="space-y-6">
          {viewMode === "grid" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleCards.map((card) => {
                const isInWallet = walletByCardId.has(card.id);
                const referralUrl = getCardReferralUrl(card.id);
                const isAdding = addingCardId === card.id;

                const activeBenefits = today
                  ? card.benefits.filter((b) => !isBenefitEnded(b, today))
                  : card.benefits;
                const credits = activeBenefits.filter((b) => b.type === "credit");
                const perks = activeBenefits.filter((b) => b.type !== "credit");
                const totalCreditValue = credits.reduce((sum, b) => sum + b.annualValue, 0);

                const topEarnRates = card.earnRates
                  .filter((r) => r.multiplier > 1)
                  .slice()
                  .sort((a, b) => b.multiplier - a.multiplier)
                  .slice(0, 3);

                return (
                  <div
                    key={card.id}
                    className={cn(
                      "group flex flex-col justify-between overflow-hidden rounded-xl border border-default bg-surface shadow-sm transition-all hover:shadow-md",
                      isInWallet && "ring-1 ring-emerald-500/30"
                    )}
                  >
                    {/* Visual Card Header */}
                    <Link
                      href={`/cards/${card.id}`}
                      className="relative flex flex-col justify-between p-4 text-white transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                      style={{
                        background: getCardSurfaceGradient(card.color),
                        minHeight: "136px",
                      }}
                    >
                      <div
                        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-black/35 dark:from-black/55 dark:via-black/15 dark:to-black/70"
                        aria-hidden="true"
                      />

                      <div className="relative z-10 flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="truncate text-xs font-semibold uppercase tracking-wider text-white/90">
                            {getIssuerLabel(card.issuer)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="rounded border border-white/15 bg-black/35 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
                            {card.network}
                          </span>
                          <ArrowUpRight className="h-4 w-4 text-white/85 opacity-0 transition-opacity group-hover:opacity-100" />
                        </div>
                      </div>

                      <div className="relative z-10 my-3 flex items-center justify-center">
                        <CardArtwork
                          card={card}
                          size="sm"
                          className="w-28 transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>

                      <div className="relative z-10">
                        <h3 className="text-base font-semibold leading-snug tracking-tight text-white line-clamp-1">
                          {card.name}
                        </h3>
                        <div className="mt-1 flex items-center justify-between text-xs text-white/85">
                          <span className="truncate">{card.pointsCurrencyName}</span>
                          <span className="font-semibold shrink-0">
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
                            <Badge variant="success" className="gap-1 px-2.5 py-1 text-xs">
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
                              variant="subtle"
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
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-default bg-surface">
              {visibleCards.map((card) => {
                const isInWallet = walletByCardId.has(card.id);
                const referralUrl = getCardReferralUrl(card.id);
                const isAdding = addingCardId === card.id;
                const activeBenefits = today
                  ? card.benefits.filter((b) => !isBenefitEnded(b, today))
                  : card.benefits;
                const credits = activeBenefits.filter((b) => b.type === "credit");
                const totalCreditValue = credits.reduce((sum, b) => sum + b.annualValue, 0);
                const topEarnRates = card.earnRates
                  .filter((r) => r.multiplier > 1)
                  .slice()
                  .sort((a, b) => b.multiplier - a.multiplier)
                  .slice(0, 3);

                return (
                  <div
                    key={card.id}
                    className={cn(
                      "flex flex-col gap-3 p-3.5 transition-colors hover:bg-elevated sm:flex-row sm:items-center sm:justify-between",
                      isInWallet && "bg-emerald/5"
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Link href={`/cards/${card.id}`} className="shrink-0">
                        <CardArtwork card={card} size="sm" />
                      </Link>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/cards/${card.id}`}
                            className="truncate text-sm font-semibold text-foreground hover:underline"
                          >
                            {card.name}
                          </Link>
                          <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                            {getIssuerLabel(card.issuer)}
                          </span>
                          <span className="text-xs font-semibold text-foreground">
                            {card.annualFee === 0 ? "$0 AF" : `${formatCurrency(card.annualFee)}/yr`}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                          <span>{card.pointsCurrencyName}</span>
                          {credits.length > 0 && (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              {credits.length} credit{credits.length === 1 ? "" : "s"} ({formatCurrency(totalCreditValue)}/yr)
                            </span>
                          )}
                          {topEarnRates.length > 0 && (
                            <span className="truncate">
                              {topEarnRates.map((r) => `${r.multiplier}x ${r.categoryLabel}`).join(" · ")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap shrink-0 items-center justify-between gap-2 self-stretch sm:self-center sm:justify-end">
                      {referralUrl && (
                        <a
                          href={referralUrl}
                          target="_blank"
                          rel="noopener noreferrer sponsored"
                          className="inline-flex items-center gap-0.5 px-2 py-1 text-xs font-semibold text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 transition-colors"
                          title="Apply with referral offer"
                        >
                          <span>Apply</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </a>
                      )}
                      {isInWallet ? (
                        <>
                          <Badge variant="success" className="gap-1">
                            <Check className="h-3 w-3" />
                            <span>In Wallet</span>
                          </Badge>
                          <Link href={`/cards/${card.id}`}>
                            <Button variant="outline" size="sm">
                              Manage
                            </Button>
                          </Link>
                        </>
                      ) : (
                        <Button
                          type="button"
                          variant="subtle"
                          size="sm"
                          onClick={() => handleAddCard(card.id)}
                          disabled={isAdding}
                          className="gap-1.5 font-medium"
                        >
                          {isAdding ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Adding...</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              <span>Add to Wallet</span>
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {remainingCount > 0 && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="w-full sm:w-auto sm:min-w-[220px]"
              >
                Load More ({remainingCount} remaining)
              </Button>
            </div>
          )}
        </div>
      )}

      {/* FTC Affiliate Disclosure */}
      <AffiliateDisclosure className="mt-8" />
    </div>
  );
}
