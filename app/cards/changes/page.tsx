"use client";

import * as React from "react";
import Link from "next/link";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { FilterModal } from "@/components/ui/filter-modal";
import { EmptyState } from "@/components/ui/empty-state";
import { CardChangeCard } from "@/components/cards/card-change-card";
import { loadCardChangesData } from "@/lib/data-loaders";
import { cn, getIssuerLabel } from "@/lib/utils";
import type { CardIssuer } from "@/lib/types";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  History,
  Search,
  TrendingUp,
  XCircle,
} from "lucide-react";

type CardChangesModule = typeof import("@/lib/card-changes-data");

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

  const [changesMod, setChangesMod] = React.useState<CardChangesModule | null>(null);
  const [search, setSearch] = React.useState("");
  const [issuerFilter, setIssuerFilter] = React.useState("all");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [impactFilter, setImpactFilter] = React.useState("all");
  const [walletOnlyOverride, setWalletOnlyOverride] = React.useState<boolean | null>(null);
  const [sortBy, setSortBy] = React.useState("date_desc");
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE);
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(() => new Set());

  React.useEffect(() => {
    let cancelled = false;
    loadCardChangesData()
      .then((mod) => {
        if (!cancelled) setChangesMod(mod);
      })
      .catch((err) => {
        console.error("Failed to load card changes data:", err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allChanges = React.useMemo(
    () => changesMod?.CREDIT_CARD_CHANGES ?? [],
    [changesMod]
  );
  const categoryOptions = React.useMemo(
    () => changesMod?.CARD_CHANGE_CATEGORY_OPTIONS ?? [{ value: "all", label: "All Categories" }],
    [changesMod]
  );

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

    if (changesMod) {
      for (const c of allChanges) {
        if (c.issuer) issuers.add(c.issuer);
        if (
          changesMod.isChangeRelevantToWallet(c, {
            walletCardIds,
            walletEcosystemIds,
            walletPartnerIds,
          })
        ) {
          walletCount++;
        }
        if (c.impact === "positive") positiveCount++;
        if (c.impact === "negative") negativeCount++;
        if (c.isUpcoming) upcomingCount++;
      }
    }

    return {
      total: allChanges.length,
      walletCount,
      positiveCount,
      negativeCount,
      upcomingCount,
      uniqueIssuers: issuers.size,
    };
  }, [allChanges, changesMod, walletCardIds, walletEcosystemIds, walletPartnerIds]);

  const defaultWalletOnly = walletCardIds.size > 0 && stats.walletCount > 0;
  const walletOnly = walletOnlyOverride ?? defaultWalletOnly;

  const toggleWalletOnly = () => {
    setWalletOnlyOverride((prev) => !(prev ?? defaultWalletOnly));
    setVisibleCount(PAGE_SIZE);
  };

  // Filtered and sorted changes
  const filteredChanges = React.useMemo(() => {
    if (!changesMod) return [];
    const list = changesMod.filterCardChanges(allChanges, {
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
  }, [allChanges, categoryFilter, changesMod, impactFilter, issuerFilter, search, sortBy, walletCardIds, walletEcosystemIds, walletPartnerIds, walletOnly]);

  const modalFilterCount =
    (issuerFilter !== "all" ? 1 : 0) +
    (categoryFilter !== "all" ? 1 : 0) +
    (impactFilter !== "all" ? 1 : 0) +
    (walletOnly !== defaultWalletOnly ? 1 : 0) +
    (sortBy !== "date_desc" ? 1 : 0);

  const hasActiveFilters = search.trim() !== "" || modalFilterCount > 0;

  const resetModalFilters = () => {
    setIssuerFilter("all");
    setCategoryFilter("all");
    setImpactFilter("all");
    setWalletOnlyOverride(null);
    setSortBy("date_desc");
    setVisibleCount(PAGE_SIZE);
  };

  const resetFilters = () => {
    setSearch("");
    resetModalFilters();
  };

  const displayedChanges = React.useMemo(
    () => filteredChanges.slice(0, visibleCount),
    [filteredChanges, visibleCount]
  );
  const remainingCount = Math.max(0, filteredChanges.length - displayedChanges.length);

  if (loading || !changesMod) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-muted" />
        </div>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
        <div className="h-28 animate-pulse rounded-xl bg-muted" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl flex items-center gap-2.5">
            <History className="h-7 w-7 shrink-0 text-primary" />
            <span>Credit Card Changes</span>
          </h1>
          <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
            Comprehensive log of annual fee adjustments, newly added statement credits, benefit devaluations, and transfer partner ratio updates.
          </p>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="rounded-xl border border-default bg-surface p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Tracked</span>
            <History className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {stats.total}
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            Across {stats.uniqueIssuers} major issuers
          </div>
        </div>

        <button
          type="button"
          onClick={toggleWalletOnly}
          aria-pressed={walletOnly}
          className={cn(
            "text-left cursor-pointer rounded-xl border p-3.5 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {stats.walletCount}
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {walletOnly ? "Filter active (click to clear)" : "Click to view wallet only"}
          </div>
        </button>

        <div className="rounded-xl border border-default bg-surface p-3.5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Added Perks</span>
            <TrendingUp className="h-4 w-4 text-emerald" />
          </div>
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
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
          <div className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">
            {stats.upcomingCount}
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            Scheduled ahead
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search credit card changes"
            placeholder="Search by card name, credit, partner, or keyword..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            className="pl-9"
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <FilterModal
            title="Filter Card Changes"
            description="Filter and sort tracked policy, fee, benefit, and partner changes. Changes apply immediately."
            activeCount={modalFilterCount}
            onReset={resetModalFilters}
          >
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-muted-foreground">Scope</span>
              <Button
                type="button"
                variant="outline"
                aria-pressed={walletOnly}
                onClick={toggleWalletOnly}
                className={cn(
                  "w-full justify-between gap-1.5 text-xs font-medium transition-colors",
                  walletOnly
                    ? "border-border-strong bg-elevated text-foreground font-semibold"
                    : "border-default hover:bg-hover"
                )}
              >
                <span className="inline-flex items-center gap-1.5">
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>{walletOnly ? "Wallet Only" : "All Cards"}</span>
                </span>
                <span className="rounded bg-subtle px-1.5 py-0.5 text-xs font-semibold text-foreground tabular-nums">
                  {walletOnly ? stats.walletCount : stats.total}
                </span>
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-muted-foreground">
                  Issuer
                </label>
                <Select
                  aria-label="Filter by issuer"
                  wrapperClassName="w-full"
                  options={ISSUER_OPTIONS}
                  value={issuerFilter}
                  onChange={(e) => {
                    setIssuerFilter(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-muted-foreground">
                  Category
                </label>
                <Select
                  aria-label="Filter by category"
                  wrapperClassName="w-full"
                  options={categoryOptions}
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-muted-foreground">
                  Impact
                </label>
                <Select
                  aria-label="Filter by impact"
                  wrapperClassName="w-full"
                  options={IMPACT_OPTIONS}
                  value={impactFilter}
                  onChange={(e) => {
                    setImpactFilter(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-muted-foreground">
                  Sort
                </label>
                <Select
                  aria-label="Sort changes"
                  wrapperClassName="w-full"
                  options={SORT_OPTIONS}
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                />
              </div>
            </div>
          </FilterModal>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="min-h-10 sm:min-h-9 text-xs text-muted-foreground hover:text-foreground"
            >
              <XCircle className="h-3.5 w-3.5 mr-1" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Results Header */}
      <h2 className="sr-only">Tracked Credit Card Changes</h2>
      <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
        <span className="tabular-nums">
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
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {displayedChanges.map((change) => {
              const inWallet = change.cardId ? walletCardIds.has(change.cardId) : false;
              const hasDetails = Boolean(change.details && change.details.length > 0);
              const isExpanded = expandedIds.has(change.id);

              return (
                <CardChangeCard
                  key={change.id}
                  change={change}
                  showInWalletBadge={inWallet && !walletOnly}
                  titleSize="base"
                  summaryClassName="line-clamp-3"
                  comparisonLayout="stacked"
                  extraContent={
                    hasDetails ? (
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
                    ) : null
                  }
                  footer={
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

                      {!change.sourceUrl && change.source ? (
                        <span className="text-xs text-muted-foreground truncate max-w-[150px]">
                          {change.source}
                        </span>
                      ) : null}
                    </div>
                  }
                />
              );
            })}
          </div>

          {remainingCount > 0 && (
            <div className="flex justify-center pt-2">
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto tabular-nums"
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
