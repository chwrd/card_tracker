"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  CreditCard,
  Gift,
  LayoutGrid,
  List,
  Loader2,
  Plus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button, getButtonClasses } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CardArtwork } from "@/components/cards/card-artwork";
import { CardFilterBar, filterCards } from "@/components/cards/card-filter-bar";
import { useReferralLinks } from "@/lib/referral-links";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { getCardIssuerDisplayLabel } from "@/lib/input-validation";
import {
  cn,
  formatCurrency,
  getCardSurfaceGradient,
  getTotalCatalogCardCount,
  isBenefitEnded,
  isBenefitHidden,
  isCuratedCatalogCard,
  isLightHexColor,
  parseLocalDate,
} from "@/lib/utils";

export interface BrowseCatalogSectionProps {
  feeTier?: string;
  onFeeTierChange?: (value: string) => void;
  heading?: string;
  description?: string;
}

export function BrowseCatalogSection({
  feeTier: controlledFeeTier,
  onFeeTierChange,
  heading,
  description,
}: BrowseCatalogSectionProps) {
  const { todayStr, allCardsWithDetails, walletByCardId, addCardToWallet } = useTrackerData();
  const { getCardReferralUrl } = useReferralLinks();

  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : null),
    [todayStr]
  );

  const [search, setSearch] = React.useState("");
  const [issuer, setIssuer] = React.useState("all");
  const [internalFeeTier, setInternalFeeTier] = React.useState("all");
  const [catalogScope, setCatalogScope] = React.useState<"curated" | "all">("curated");
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid");
  const [addingCardId, setAddingCardId] = React.useState<string | null>(null);

  const feeTier = controlledFeeTier ?? internalFeeTier;
  const setFeeTier = onFeeTierChange ?? setInternalFeeTier;

  const curatedCards = React.useMemo(
    () => allCardsWithDetails.filter(isCuratedCatalogCard),
    [allCardsWithDetails]
  );

  const scopedCards = React.useMemo(
    () => (catalogScope === "curated" && curatedCards.length > 0 ? curatedCards : allCardsWithDetails),
    [allCardsWithDetails, catalogScope, curatedCards]
  );

  const filteredCards = React.useMemo(
    () => filterCards(scopedCards, { search, issuer, feeTier }),
    [scopedCards, search, issuer, feeTier]
  );

  const totalCatalogCards = getTotalCatalogCardCount(allCardsWithDetails);
  const hasRatesOnlyCards = allCardsWithDetails.length > curatedCards.length;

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

  return (
    <div className="space-y-6">
      {heading && (
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            {heading}
          </h2>
          {description && (
            <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
          )}
        </div>
      )}

      {/* Filter and Search Bar */}
      <CardFilterBar
        search={search}
        onSearchChange={setSearch}
        issuer={issuer}
        onIssuerChange={setIssuer}
        feeTier={feeTier}
        onFeeTierChange={setFeeTier}
        totalCards={totalCatalogCards}
        filteredCount={filteredCards.length}
        onReset={handleResetFilters}
      />

      {/* Results Bar & View Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs text-muted-foreground">
            Showing{" "}
            <span className="font-semibold text-foreground">{filteredCards.length}</span> matching card
            {filteredCards.length === 1 ? "" : "s"}
          </div>

          {hasRatesOnlyCards && (
            <div
              role="group"
              aria-label="Catalog scope"
              className="inline-flex items-center rounded-lg border border-default bg-surface p-0.5 text-xs"
            >
              <button
                type="button"
                onClick={() => setCatalogScope("curated")}
                aria-pressed={catalogScope === "curated"}
                className={cn(
                  "inline-flex min-h-9 items-center rounded-md px-2.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  catalogScope === "curated"
                    ? "bg-elevated text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Curated ({curatedCards.length})
              </button>
              <button
                type="button"
                onClick={() => setCatalogScope("all")}
                aria-pressed={catalogScope === "all"}
                className={cn(
                  "inline-flex min-h-9 items-center rounded-md px-2.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  catalogScope === "all"
                    ? "bg-elevated text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                All ({totalCatalogCards})
              </button>
            </div>
          )}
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
          description={
            catalogScope === "curated" && hasRatesOnlyCards
              ? "No curated cards match your filters. You can reset filters or search the full Rates Only catalog."
              : "Try broadening your search query or clicking 'All Issuers' or 'All Fees' to see more cards."
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {catalogScope === "curated" && hasRatesOnlyCards && (
                <Button onClick={() => setCatalogScope("all")}>
                  Show Rates Only catalog
                </Button>
              )}
              <Button variant="outline" onClick={handleResetFilters}>
                Reset Filters
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-6">
          {viewMode === "grid" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCards.map((card) => {
                const isInWallet = walletByCardId.has(card.id);
                const referralUrl = getCardReferralUrl(card.id);
                const isAdding = addingCardId === card.id;

                const activeBenefits = today
                  ? card.benefits.filter((b) => !isBenefitHidden(b) && !isBenefitEnded(b, today))
                  : card.benefits.filter((b) => !isBenefitHidden(b));
                const credits = activeBenefits.filter((b) => b.type === "credit");
                const perks = activeBenefits.filter((b) => b.type !== "credit");
                const totalCreditValue = credits.reduce((sum, b) => sum + b.annualValue, 0);

                const topEarnRates = card.earnRates
                  .filter((r) => r.multiplier > 1)
                  .slice()
                  .sort((a, b) => b.multiplier - a.multiplier)
                  .slice(0, 3);

                const isLightCard = isLightHexColor(card.color);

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
                      className="relative flex flex-col justify-between p-3 text-white transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                      style={{
                        background: getCardSurfaceGradient(card.color),
                      }}
                    >
                      <div
                        className={cn(
                          "pointer-events-none absolute inset-0 bg-gradient-to-b",
                          isLightCard
                            ? "from-black/60 via-black/35 to-black/75"
                            : "from-black/35 via-transparent to-black/55 dark:from-black/55 dark:via-black/15 dark:to-black/70"
                        )}
                        aria-hidden="true"
                      />

                      <div className="relative z-10 flex items-start justify-between gap-2 drop-shadow-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-xs font-semibold uppercase tracking-wider text-white/90">
                            {getCardIssuerDisplayLabel(card)}
                          </span>
                          {!isCuratedCatalogCard(card) && (
                            <span className="rounded border border-white/20 bg-black/40 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                              Rates Only
                            </span>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="rounded border border-white/15 bg-black/35 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
                            {card.network}
                          </span>
                          <ArrowUpRight className="h-4 w-4 text-white/85 opacity-70 transition-opacity sm:opacity-0 sm:group-hover:opacity-100" />
                        </div>
                      </div>

                      <div className="relative z-10 my-2 flex items-center justify-center">
                        <CardArtwork
                          card={card}
                          size="md"
                          className="w-28 rounded-lg ring-1 ring-white/10 transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                        />
                      </div>

                      <div className="relative z-10 drop-shadow-xs">
                        <h3 className="line-clamp-1 text-base font-semibold leading-snug tracking-tight text-white">
                          {card.name}
                        </h3>
                        <div className="mt-1 flex items-center justify-between text-xs text-white/90">
                          <span className="truncate">{card.pointsCurrencyName}</span>
                          <span className="shrink-0 font-semibold tabular-nums">
                            {card.annualFee === 0 ? "No Annual Fee" : `${formatCurrency(card.annualFee)}/yr`}
                          </span>
                        </div>
                      </div>
                    </Link>

                    {/* Card Body */}
                    <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5">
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
                                <span className="max-w-[120px] truncate text-muted-foreground">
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
                        <div className="space-y-1 rounded-lg border border-border/70 bg-muted/30 p-2.5 text-xs">
                          {credits.length > 0 ? (
                            <>
                              <div className="flex items-center justify-between font-medium">
                                <span className="text-muted-foreground">Statement Credits:</span>
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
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
                            <Gift className="h-3.5 w-3.5 shrink-0 text-zinc-600 dark:text-zinc-300" />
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
                                  className="inline-flex min-h-10 sm:min-h-8 items-center gap-0.5 text-xs font-semibold text-emerald-600 transition-colors hover:text-emerald-500 dark:text-emerald-400"
                                  title="Apply with referral offer"
                                >
                                  <span>Apply</span>
                                  <ArrowUpRight className="h-3 w-3" />
                                </a>
                              )}
                              <Link
                                href={`/cards/${card.id}`}
                                className="inline-flex min-h-10 sm:min-h-8 items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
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
                                className="flex min-h-10 sm:min-h-8 items-center justify-center gap-1 py-0.5 text-xs font-medium text-emerald-600 transition-colors hover:text-emerald-500 dark:text-emerald-400"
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
              {filteredCards.map((card) => {
                const isInWallet = walletByCardId.has(card.id);
                const referralUrl = getCardReferralUrl(card.id);
                const isAdding = addingCardId === card.id;
                const activeBenefits = today
                  ? card.benefits.filter((b) => !isBenefitHidden(b) && !isBenefitEnded(b, today))
                  : card.benefits.filter((b) => !isBenefitHidden(b));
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
                            {getCardIssuerDisplayLabel(card)}
                          </span>
                          {!isCuratedCatalogCard(card) && (
                            <Badge variant="secondary" className="text-[10px]">
                              Rates Only
                            </Badge>
                          )}
                          <span className="text-xs font-semibold text-foreground">
                            {card.annualFee === 0 ? "No Annual Fee" : `${formatCurrency(card.annualFee)}/yr`}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                          <span>{card.pointsCurrencyName}</span>
                          {credits.length > 0 && (
                            <span className="font-medium text-emerald-600 dark:text-emerald-400">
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

                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 self-stretch sm:self-center sm:justify-end">
                      {referralUrl && (
                        <a
                          href={referralUrl}
                          target="_blank"
                          rel="noopener noreferrer sponsored"
                          className="inline-flex min-h-10 sm:min-h-8 items-center gap-0.5 px-2 py-1 text-xs font-semibold text-emerald-600 transition-colors hover:text-emerald-500 dark:text-emerald-400"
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
                          <Link
                            href={`/cards/${card.id}`}
                            className={getButtonClasses({ variant: "outline", size: "sm" })}
                          >
                            Manage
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
        </div>
      )}
    </div>
  );
}
