"use client";

import * as React from "react";
import Link from "next/link";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import {
  CREDIT_CARD_CHANGES,
  filterCardChanges,
  getCategoryLabel,
  getImpactBadgeInfo,
  isChangeRelevantToWallet,
} from "@/lib/card-changes-data";
import { cn, formatDate, getIssuerLabel } from "@/lib/utils";
import type { CardIssuer } from "@/lib/types";
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  ExternalLink,
  History,
  Search,
  TrendingUp,
  XCircle,
} from "lucide-react";

const PAGE_SIZE = 12;

const ISSUER_OPTIONS = [
  { value: "all", label: "All Issuers" },
  { value: "chase", label: "Chase" },
  { value: "amex", label: "Amex" },
  { value: "capital_one", label: "Capital One" },
  { value: "citi", label: "Citi" },
  { value: "bilt", label: "Bilt" },
  { value: "us_bank", label: "U.S. Bank" },
  { value: "wells_fargo", label: "Wells Fargo" },
  { value: "bank_of_america", label: "Bank of America" },
  { value: "barclays", label: "Barclays" },
  { value: "discover", label: "Discover" },
  { value: "custom", label: "Industry & Program Shifts" },
];

const CATEGORY_OPTIONS = [
  { value: "all", label: "All Categories" },
  { value: "refresh", label: "Card Overhaul / Refresh" },
  { value: "annual_fee", label: "Annual Fee" },
  { value: "new_benefit", label: "New Benefits & Credits" },
  { value: "removed_benefit", label: "Removed Benefits & Cuts" },
  { value: "transfer_partner", label: "Transfer Partners" },
  { value: "transfer_ratio", label: "Transfer Ratio Shifts" },
  { value: "points_devaluation", label: "Points Devaluations" },
  { value: "earn_rate", label: "Earn Multiplier" },
  { value: "policy", label: "Policy Updates" },
];

const IMPACT_OPTIONS = [
  { value: "all", label: "All Impacts" },
  { value: "positive", label: "Added Perks / Positive" },
  { value: "negative", label: "Devaluations / Negative" },
  { value: "mixed", label: "Overhauls / Mixed" },
  { value: "neutral", label: "Policy / Neutral" },
];

const SORT_OPTIONS = [
  { value: "date_desc", label: "Effective Date (Newest First)" },
  { value: "date_asc", label: "Effective Date (Oldest First)" },
  { value: "card_asc", label: "Card Name (A – Z)" },
  { value: "issuer_asc", label: "Issuer (A – Z)" },
];

export default function CardChangesPage() {
  const { walletByCardId, activeWalletCards, loading } = useTrackerData();

  const [search, setSearch] = React.useState("");
  const [issuerFilter, setIssuerFilter] = React.useState("all");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [impactFilter, setImpactFilter] = React.useState("all");
  const [walletOnlyOverride, setWalletOnlyOverride] = React.useState<boolean | null>(null);
  const [sortBy, setSortBy] = React.useState("date_desc");
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE);
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(() => new Set());

  const toggleDetails = React.useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const walletCardIds = React.useMemo(() => {
    return new Set(walletByCardId.keys());
  }, [walletByCardId]);

  const { walletEcosystemIds, walletPartnerIds } = React.useMemo(() => {
    const ecosystemIds = new Set<string>();
    const partnerIds = new Set<string>();
    for (const { card } of activeWalletCards) {
      if (card.ecosystemId) ecosystemIds.add(card.ecosystemId);
      for (const transfer of card.transfers) {
        if (!transfer.disabled) {
          partnerIds.add(transfer.partnerId);
        }
      }
    }
    return { walletEcosystemIds: ecosystemIds, walletPartnerIds: partnerIds };
  }, [activeWalletCards]);

  // Overall KPI stats
  const stats = React.useMemo(() => {
    let walletCount = 0;
    let positiveCount = 0;
    let negativeCount = 0;
    let upcomingCount = 0;
    const issuers = new Set<string>();

    for (const c of CREDIT_CARD_CHANGES) {
      if (c.issuer) issuers.add(c.issuer);
      if (isChangeRelevantToWallet(c, { walletCardIds, walletEcosystemIds, walletPartnerIds })) {
        walletCount++;
      }
      if (c.impact === "positive") positiveCount++;
      if (c.impact === "negative") negativeCount++;
      if (c.isUpcoming) upcomingCount++;
    }

    return {
      total: CREDIT_CARD_CHANGES.length,
      walletCount,
      positiveCount,
      negativeCount,
      upcomingCount,
      uniqueIssuers: issuers.size,
    };
  }, [walletCardIds, walletEcosystemIds, walletPartnerIds]);

  const defaultWalletOnly = walletCardIds.size > 0 && stats.walletCount > 0;
  const walletOnly = walletOnlyOverride ?? defaultWalletOnly;

  const toggleWalletOnly = () => {
    setWalletOnlyOverride((prev) => !(prev ?? defaultWalletOnly));
    setVisibleCount(PAGE_SIZE);
  };

  // Filtered and sorted changes
  const filteredChanges = React.useMemo(() => {
    const list = filterCardChanges(CREDIT_CARD_CHANGES, {
      query: search,
      issuer: issuerFilter,
      category: categoryFilter,
      impact: impactFilter,
      walletOnly,
      walletCardIds,
      walletEcosystemIds,
      walletPartnerIds,
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === "date_desc") {
        if (Boolean(a.isUpcoming) !== Boolean(b.isUpcoming)) {
          return a.isUpcoming ? -1 : 1;
        }
        cmp = b.effectiveDate.localeCompare(a.effectiveDate);
      } else if (sortBy === "date_asc") {
        cmp = a.effectiveDate.localeCompare(b.effectiveDate);
      } else if (sortBy === "card_asc") {
        cmp = a.cardName.localeCompare(b.cardName);
      } else if (sortBy === "issuer_asc") {
        cmp = getIssuerLabel(a.issuer as CardIssuer).localeCompare(getIssuerLabel(b.issuer as CardIssuer));
      }
      if (cmp !== 0) return cmp;
      return a.cardName.localeCompare(b.cardName) || a.title.localeCompare(b.title);
    });
  }, [categoryFilter, impactFilter, issuerFilter, search, sortBy, walletCardIds, walletEcosystemIds, walletPartnerIds, walletOnly]);

  const hasActiveFilters =
    search.trim() !== "" ||
    issuerFilter !== "all" ||
    categoryFilter !== "all" ||
    impactFilter !== "all" ||
    walletOnly !== defaultWalletOnly ||
    sortBy !== "date_desc";

  const resetFilters = () => {
    setSearch("");
    setIssuerFilter("all");
    setCategoryFilter("all");
    setImpactFilter("all");
    setWalletOnlyOverride(null);
    setSortBy("date_desc");
    setVisibleCount(PAGE_SIZE);
  };

  const displayedChanges = React.useMemo(
    () => filteredChanges.slice(0, visibleCount),
    [filteredChanges, visibleCount]
  );
  const remainingCount = Math.max(0, filteredChanges.length - displayedChanges.length);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="h-4 w-28 animate-pulse rounded bg-muted" />
          <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-96 animate-pulse rounded bg-muted" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
        <div className="h-28 animate-pulse rounded-xl bg-muted" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Header */}
      <div className="space-y-2">
        <Link
          href="/cards"
          className="inline-flex min-h-10 sm:min-h-8 items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to My Cards</span>
        </Link>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl flex items-center gap-2.5">
              <History className="h-7 w-7 shrink-0 text-primary" />
              <span>Credit Card Changes</span>
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Comprehensive log of annual fee adjustments, newly added statement credits, benefit devaluations, and transfer partner ratio updates.
            </p>
          </div>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-default bg-surface p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Tracked</span>
            <History className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {stats.total}
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            Across {stats.uniqueIssuers} major issuers
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={toggleWalletOnly}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              toggleWalletOnly();
            }
          }}
          className={cn(
            "cursor-pointer rounded-xl border p-3.5 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            walletOnly
              ? "border-border-strong bg-elevated ring-1 ring-border-strong"
              : "border-default bg-surface hover:border-border-strong"
          )}
          title="Click to toggle wallet cards filter"
        >
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>In Your Wallet</span>
            <CreditCard className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {stats.walletCount}
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {walletOnly ? "Filter active (click to clear)" : "Click to view wallet only"}
          </div>
        </div>

        <div className="rounded-xl border border-default bg-surface p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Added Perks</span>
            <TrendingUp className="h-4 w-4 text-emerald" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {stats.positiveCount}
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            Credits, status &amp; partners
          </div>
        </div>

        <div className="rounded-xl border border-default bg-surface p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Upcoming Shifts</span>
            <Clock className="h-4 w-4 text-amber" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {stats.upcomingCount}
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            Upcoming in 2026–2027
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <Card className="border-default bg-surface">
        <CardContent className="p-4 pt-4 sm:p-5 sm:pt-5 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            {/* Search Input */}
            <div className="relative sm:col-span-2 lg:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by card name, credit, partner, or keyword..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                className="pl-9"
              />
            </div>

            {/* Scope Button */}
            <div className="lg:col-span-2">
              <Button
                type="button"
                variant="outline"
                onClick={toggleWalletOnly}
                className={cn(
                  "w-full gap-1.5 text-xs font-medium transition-colors",
                  walletOnly
                    ? "border-border-strong bg-elevated text-foreground font-semibold"
                    : "border-default hover:bg-hover"
                )}
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>{walletOnly ? "Wallet Only" : "All Cards"}</span>
                {walletOnly && (
                  <span className="rounded bg-subtle px-1.5 py-0.5 text-xs font-semibold text-foreground">
                    {stats.walletCount}
                  </span>
                )}
              </Button>
            </div>

            {/* Issuer Filter */}
            <div className="lg:col-span-2">
              <Select
                wrapperClassName="w-full"
                options={ISSUER_OPTIONS}
                value={issuerFilter}
                onChange={(e) => {
                  setIssuerFilter(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
              />
            </div>

            {/* Category Filter */}
            <div className="lg:col-span-3">
              <Select
                wrapperClassName="w-full"
                options={CATEGORY_OPTIONS}
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2.5 pt-3 border-t border-default text-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="flex items-center gap-2">
                <span className="shrink-0 font-medium text-muted-foreground">Impact:</span>
                <Select
                  wrapperClassName="min-w-0 flex-1 sm:w-48 sm:flex-none"
                  options={IMPACT_OPTIONS}
                  value={impactFilter}
                  onChange={(e) => {
                    setImpactFilter(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                />
              </div>

              <div className="flex items-center gap-2 sm:ml-2">
                <span className="shrink-0 font-medium text-muted-foreground">Sort:</span>
                <Select
                  wrapperClassName="min-w-0 flex-1 sm:w-56 sm:flex-none"
                  options={SORT_OPTIONS}
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                />
              </div>
            </div>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-9 text-xs text-muted-foreground hover:text-foreground"
              >
                <XCircle className="h-3.5 w-3.5 mr-1" />
                Reset Filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
        <span>
          Showing <span className="font-semibold text-foreground">{displayedChanges.length}</span> of{" "}
          <span className="font-semibold text-foreground">{filteredChanges.length}</span> matching changes ({stats.total} total)
        </span>
        {walletOnly && (
          <span className="text-primary font-medium">Filtered to cards in your wallet</span>
        )}
      </div>

      {/* Change Cards Grid */}
      {filteredChanges.length === 0 ? (
        <EmptyState
          icon={History}
          title="No credit card changes match your filters"
          description="Try adjusting your search query, clearing issuer or category filters, or turning off the wallet-only filter."
          action={
            <Button variant="outline" onClick={resetFilters}>
              Clear All Filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {displayedChanges.map((change) => {
              const impact = getImpactBadgeInfo(change.impact);
              const inWallet = change.cardId ? walletCardIds.has(change.cardId) : false;
              const hasDetails = Boolean(change.details && change.details.length > 0);
              const isExpanded = expandedIds.has(change.id);

              return (
                <div
                  key={change.id}
                  className="relative group flex flex-col justify-between rounded-xl border border-default bg-surface p-4 shadow-sm transition-all hover:border-border-strong hover:shadow-md focus-within:ring-2 focus-within:ring-ring"
                >
                  <div className="space-y-3">
                    {/* Top Badges */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={impact.variant}>{impact.label}</Badge>
                        <Badge variant="outline">{getCategoryLabel(change.category)}</Badge>
                        {change.isUpcoming && (
                          <Badge variant="warning" className="gap-1 font-semibold">
                            <Clock className="h-3 w-3" />
                            Upcoming
                          </Badge>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1 pt-0.5 text-xs text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        <span>{formatDate(change.effectiveDate)}</span>
                      </div>
                    </div>

                    {/* Issuer & Card Title */}
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <span>{getIssuerLabel(change.issuer as CardIssuer)}</span>
                        <span>•</span>
                        <span className="text-foreground">{change.cardName}</span>
                        {inWallet && (
                          <span className="inline-flex items-center rounded-full border border-border-subtle bg-elevated px-2 py-0.5 text-[11px] font-medium text-foreground">
                            In Wallet
                          </span>
                        )}
                      </div>
                      {change.sourceUrl ? (
                        <a
                          href={change.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <h3 className="flex items-start justify-between gap-2 text-base font-semibold tracking-tight text-foreground leading-snug transition-colors hover:text-primary">
                            <span className="hover:underline decoration-primary/40 underline-offset-2">
                              {change.title}
                            </span>
                            <ExternalLink
                              className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-70 transition-all group-hover:text-primary group-hover:opacity-100"
                              aria-hidden="true"
                            />
                          </h3>
                          <span className="sr-only"> (opens source article in new tab)</span>
                        </a>
                      ) : (
                        <h3 className="mt-1 text-base font-semibold tracking-tight text-foreground leading-snug">
                          {change.title}
                        </h3>
                      )}
                    </div>

                    {/* Summary */}
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {change.summary}
                    </p>

                    {/* Before & After Value Comparison */}
                    {(change.previousValue || change.newValue) && (
                      <div className="rounded-lg border border-border-subtle bg-subtle/60 px-3 py-2 space-y-1 text-xs">
                        {change.previousValue && (
                          <div className="text-muted-foreground">
                            <span className="font-medium">Previous: </span>
                            <span className="line-through">{change.previousValue}</span>
                          </div>
                        )}
                        {change.newValue && (
                          <div className="font-semibold text-foreground">
                            <span className="font-medium text-muted-foreground">New: </span>
                            <span
                              className={cn(
                                change.impact === "positive"
                                  ? "text-emerald"
                                  : change.impact === "negative"
                                    ? "text-crimson"
                                    : "text-foreground"
                              )}
                            >
                              {change.newValue}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Collapsible Bulleted Details */}
                    {hasDetails && (
                      <div className="relative z-10 pt-0.5">
                        <button
                          type="button"
                          onClick={() => toggleDetails(change.id)}
                          aria-expanded={isExpanded}
                          className="-ml-2 inline-flex min-h-10 sm:min-h-8 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="h-3.5 w-3.5" />
                              <span>Hide Details</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3.5 w-3.5" />
                              <span>Show Details ({change.details!.length})</span>
                            </>
                          )}
                        </button>

                        {isExpanded && (
                          <ul className="mt-2 space-y-1.5 border-t border-border-subtle pt-2.5 text-xs text-muted-foreground">
                            {change.details!.map((detail, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
                                <span className="leading-relaxed">{detail}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Footer Links & Source */}
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-default pt-3 text-xs">
                    {change.cardId ? (
                      <Link
                        href={`/cards/${change.cardId}`}
                        className="relative z-10 inline-flex min-h-10 sm:min-h-8 items-center gap-1 rounded-sm text-primary hover:underline focus-visible:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring font-medium text-xs"
                      >
                        <span>View Card</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {getIssuerLabel(change.issuer as CardIssuer)}
                      </span>
                    )}

                    {change.sourceUrl ? (
                      <a
                        href={change.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 sm:min-h-8 items-center gap-1 rounded-sm text-muted-foreground transition-colors hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring text-xs font-medium"
                        title={change.source || "Read Article"}
                      >
                        <span className="truncate max-w-[150px]">
                          {change.source || "Read Article"}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </a>
                    ) : change.source ? (
                      <span className="text-xs text-muted-foreground truncate max-w-[150px]">
                        {change.source}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {remainingCount > 0 && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
              >
                Load More ({remainingCount} remaining)
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
