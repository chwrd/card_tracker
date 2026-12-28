"use client";

import * as React from "react";
import Link from "next/link";
import { getButtonClasses } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { CardChangeCard } from "@/components/cards/card-change-card";
import { CREDIT_CARD_CHANGES_COUNT } from "@/lib/catalog-constants";
import { loadCardChangesData } from "@/lib/data-loaders";
import { isSafeHttpUrl } from "@/lib/input-validation";
import { getIssuerLabel } from "@/lib/utils";
import {
  ArrowRight,
  ArrowUpRight,
  CreditCard as CreditCardIcon,
  ExternalLink,
  History,
  Sparkles,
} from "lucide-react";

type CardChangesModule = typeof import("@/lib/card-changes-data");

interface SelectedCardChangesProps {
  walletCardIds: Set<string>;
  walletEcosystemIds?: Set<string>;
  walletPartnerIds?: Set<string>;
  cardNamesById?: Map<string, string>;
  limit?: number;
}

export function SelectedCardChanges({
  walletCardIds,
  walletEcosystemIds,
  walletPartnerIds,
  cardNamesById,
  limit = 6,
}: SelectedCardChangesProps) {
  const [changesMod, setChangesMod] = React.useState<CardChangesModule | null>(null);
  const [scopeOverride, setScopeOverride] = React.useState<"wallet" | "all" | null>(null);
  const scope: "wallet" | "all" = scopeOverride ?? (walletCardIds.size > 0 ? "wallet" : "all");
  const [selectedCardId, setSelectedCardId] = React.useState<string>("all");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");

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

  const totalChangesCount = changesMod ? allChanges.length : CREDIT_CARD_CHANGES_COUNT;

  // Filter options for the card dropdown
  const cardFilterOptions = React.useMemo(() => {
    const options = [{ value: "all", label: "All Cards in View" }];
    const seenCardIds = new Set<string>();

    for (const change of allChanges) {
      if (!change.cardId) continue;
      if (scope === "wallet" && !walletCardIds.has(change.cardId)) continue;
      if (seenCardIds.has(change.cardId)) continue;
      seenCardIds.add(change.cardId);

      const label = cardNamesById?.get(change.cardId) || change.cardName;
      options.push({ value: change.cardId, label });
    }
    return options;
  }, [allChanges, cardNamesById, scope, walletCardIds]);

  const filteredChanges = React.useMemo(() => {
    if (!changesMod) return [];
    const list = changesMod.filterCardChanges(allChanges, {
      walletOnly: scope === "wallet",
      walletCardIds,
      walletEcosystemIds,
      walletPartnerIds,
      cardId: selectedCardId,
      category: categoryFilter,
    });

    return [...list].sort((a, b) => {
      if (Boolean(a.isUpcoming) !== Boolean(b.isUpcoming)) {
        return a.isUpcoming ? -1 : 1;
      }
      return b.effectiveDate.localeCompare(a.effectiveDate);
    });
  }, [allChanges, categoryFilter, changesMod, scope, selectedCardId, walletCardIds, walletEcosystemIds, walletPartnerIds]);

  const displayedChanges = React.useMemo(() => {
    return filteredChanges.slice(0, limit);
  }, [filteredChanges, limit]);

  const walletMatchesCount = React.useMemo(() => {
    if (!changesMod) return 0;
    return allChanges.filter((c) =>
      changesMod.isChangeRelevantToWallet(c, { walletCardIds, walletEcosystemIds, walletPartnerIds })
    ).length;
  }, [allChanges, changesMod, walletCardIds, walletEcosystemIds, walletPartnerIds]);

  return (
    <Card className="border-border">
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-elevated text-foreground">
              <History className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-lg">Selected Credit Card Changes</CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Recent annual fee refreshes, added statement credits, and upcoming transfer ratio shifts.
              </CardDescription>
            </div>
          </div>
        </div>

        {/* Link to Full Changes Page */}
        <Link
          href="/cards/changes"
          className={getButtonClasses({
            variant: "outline",
            size: "sm",
            className: "shrink-0 gap-1.5 font-medium group",
          })}
        >
          <span>View All Card Changes</span>
          <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground group-hover:bg-accent">
            {totalChangesCount}
          </span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </Link>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Quick Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3">
          {/* Scope Selector */}
          <div
            role="group"
            aria-label="Filter changes by wallet"
            className="flex flex-wrap items-center gap-1.5 rounded-lg bg-subtle p-0.5 text-xs font-medium"
          >
            <button
              type="button"
              aria-pressed={scope === "wallet"}
              onClick={() => {
                setScopeOverride("wallet");
                setSelectedCardId("all");
              }}
              className={`flex min-h-10 sm:min-h-8 items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                scope === "wallet"
                  ? "bg-elevated text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <CreditCardIcon className="h-3.5 w-3.5" />
              <span>My Wallet Cards</span>
              <span className="rounded-full bg-muted-foreground/20 px-1.5 text-xs">
                {walletMatchesCount}
              </span>
            </button>
            <button
              type="button"
              aria-pressed={scope === "all"}
              onClick={() => {
                setScopeOverride("all");
                setSelectedCardId("all");
              }}
              className={`flex min-h-10 sm:min-h-8 items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                scope === "all"
                  ? "bg-elevated text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>All Selected</span>
              <span className="rounded-full bg-muted-foreground/20 px-1.5 text-xs">
                {totalChangesCount}
              </span>
            </button>
          </div>

          {/* Dropdown Filters */}
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            {cardFilterOptions.length > 2 && (
              <Select
                wrapperClassName="w-full sm:w-48"
                options={cardFilterOptions}
                value={selectedCardId}
                onChange={(e) => setSelectedCardId(e.target.value)}
              />
            )}

            <Select
              wrapperClassName="w-full sm:w-44"
              options={categoryOptions}
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            />
          </div>
        </div>

        {/* Change List */}
        {!changesMod ? (
          <div className="grid gap-3 sm:grid-cols-2" aria-hidden="true">
            {[1, 2].map((i) => (
              <div key={i} className="h-36 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : displayedChanges.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No card changes found for the selected filter. Try switching between wallet cards and all selected.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {displayedChanges.map((change) => {
              const isWalletCard = change.cardId ? walletCardIds.has(change.cardId) : false;
              const safeSourceUrl = isSafeHttpUrl(change.sourceUrl) ? change.sourceUrl : undefined;

              return (
                <CardChangeCard
                  key={change.id}
                  change={change}
                  showInWalletBadge={isWalletCard}
                  titleSize="sm"
                  comparisonLayout="inline"
                  footer={
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-default pt-2.5 text-xs">
                      {change.cardId ? (
                        <Link
                          href={`/cards/${change.cardId}`}
                          className="relative z-10 inline-flex min-h-10 sm:min-h-8 items-center gap-1 rounded-sm text-primary hover:underline focus-visible:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring font-medium text-xs"
                        >
                          <span>Card Details</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {getIssuerLabel(change.issuer)}
                        </span>
                      )}

                      {safeSourceUrl ? (
                        <a
                          href={safeSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-10 sm:min-h-8 items-center gap-1 rounded-sm text-muted-foreground transition-colors hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring text-xs font-medium"
                          title={change.source || "Read Article"}
                        >
                          <span className="truncate max-w-[140px]">
                            {change.source || "Read Article"}
                          </span>
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                        </a>
                      ) : change.source ? (
                        <span className="text-xs text-muted-foreground truncate max-w-[140px]">
                          {change.source}
                        </span>
                      ) : null}
                    </div>
                  }
                />
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
