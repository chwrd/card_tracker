"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import {
  CREDIT_CARD_CHANGES,
  filterCardChanges,
  getCategoryLabel,
  getImpactBadgeInfo,
} from "@/lib/card-changes-data";
import { formatDate, getIssuerLabel } from "@/lib/utils";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Clock,
  CreditCard as CreditCardIcon,
  ExternalLink,
  History,
  Sparkles,
} from "lucide-react";

interface SelectedCardChangesProps {
  walletCardIds: Set<string>;
  cardNamesById?: Map<string, string>;
  limit?: number;
}

export function SelectedCardChanges({
  walletCardIds,
  cardNamesById,
  limit = 6,
}: SelectedCardChangesProps) {
  const [scope, setScope] = React.useState<"wallet" | "all">("wallet");
  const [selectedCardId, setSelectedCardId] = React.useState<string>("all");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");

  const totalChangesCount = CREDIT_CARD_CHANGES.length;

  // Filter options for the card dropdown
  const cardFilterOptions = React.useMemo(() => {
    const options = [{ value: "all", label: "All Cards in View" }];
    const seenCardIds = new Set<string>();

    for (const change of CREDIT_CARD_CHANGES) {
      if (!change.cardId) continue;
      if (scope === "wallet" && !walletCardIds.has(change.cardId)) continue;
      if (seenCardIds.has(change.cardId)) continue;
      seenCardIds.add(change.cardId);

      const label = cardNamesById?.get(change.cardId) || change.cardName;
      options.push({ value: change.cardId, label });
    }
    return options;
  }, [cardNamesById, scope, walletCardIds]);

  const filteredChanges = React.useMemo(() => {
    const list = filterCardChanges(CREDIT_CARD_CHANGES, {
      walletOnly: scope === "wallet",
      walletCardIds,
      cardId: selectedCardId,
      category: categoryFilter,
    });

    return [...list].sort((a, b) => {
      if (Boolean(a.isUpcoming) !== Boolean(b.isUpcoming)) {
        return a.isUpcoming ? -1 : 1;
      }
      return b.effectiveDate.localeCompare(a.effectiveDate);
    });
  }, [categoryFilter, scope, selectedCardId, walletCardIds]);

  const displayedChanges = React.useMemo(() => {
    return filteredChanges.slice(0, limit);
  }, [filteredChanges, limit]);

  const walletMatchesCount = React.useMemo(() => {
    return CREDIT_CARD_CHANGES.filter((c) => c.cardId && walletCardIds.has(c.cardId)).length;
  }, [walletCardIds]);

  return (
    <Card className="border-border">
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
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
        <Link href="/cards/changes" className="shrink-0">
          <Button variant="outline" size="sm" className="gap-1.5 font-medium group">
            <span>View All Card Changes</span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground group-hover:bg-accent">
              {totalChangesCount}
            </span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Button>
        </Link>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Quick Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3">
          {/* Scope Selector */}
          <div className="flex items-center gap-1.5 p-0.5 rounded-lg bg-muted text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setScope("wallet");
                setSelectedCardId("all");
              }}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                scope === "wallet"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <CreditCardIcon className="h-3.5 w-3.5" />
              <span>My Wallet Cards</span>
              <span className="rounded-full bg-muted-foreground/20 px-1.5 text-[10px]">
                {walletMatchesCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setScope("all");
                setSelectedCardId("all");
              }}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                scope === "all"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>All Selected</span>
              <span className="rounded-full bg-muted-foreground/20 px-1.5 text-[10px]">
                {totalChangesCount}
              </span>
            </button>
          </div>

          {/* Dropdown Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {cardFilterOptions.length > 2 && (
              <div className="w-48">
                <Select
                  options={cardFilterOptions}
                  value={selectedCardId}
                  onChange={(e) => setSelectedCardId(e.target.value)}
                />
              </div>
            )}

            <div className="w-40">
              <Select
                options={[
                  { value: "all", label: "All Categories" },
                  { value: "refresh", label: "Card Overhaul" },
                  { value: "annual_fee", label: "Annual Fee" },
                  { value: "new_benefit", label: "New Benefits" },
                  { value: "removed_benefit", label: "Removed Benefits" },
                  { value: "transfer_partner", label: "Transfer Partners" },
                  { value: "transfer_ratio", label: "Ratio Shifts" },
                  { value: "earn_rate", label: "Earn Multiplier" },
                  { value: "policy", label: "Policy Update" },
                ]}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Change List */}
        {displayedChanges.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No card changes found for the selected filter. Try switching between wallet cards and all selected.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {displayedChanges.map((change) => {
              const impact = getImpactBadgeInfo(change.impact);
              const isWalletCard = change.cardId ? walletCardIds.has(change.cardId) : false;

              return (
                <div
                  key={change.id}
                  className="relative group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-sm focus-within:ring-2 focus-within:ring-primary/50"
                >
                  <div className="space-y-2">
                    {/* Top Row: Badges & Timing */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={impact.variant}>{impact.label}</Badge>
                        <Badge variant="outline">{getCategoryLabel(change.category)}</Badge>
                        {change.isUpcoming && (
                          <Badge variant="warning" className="gap-1">
                            <Clock className="h-3 w-3" />
                            Upcoming
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        <span>{formatDate(change.effectiveDate)}</span>
                      </div>
                    </div>

                    {/* Card Title & Link */}
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <span>{getIssuerLabel(change.issuer)}</span>
                        <span>•</span>
                        <span>{change.cardName}</span>
                        {isWalletCard && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-zinc-200/80 px-1 py-0.2 text-[10px] font-medium text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                            In Wallet
                          </span>
                        )}
                      </div>
                      {change.sourceUrl ? (
                        <a
                          href={change.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-0.5 block focus:outline-none"
                        >
                          <span className="absolute inset-0 rounded-xl" aria-hidden="true" />
                          <h4 className="flex items-start justify-between gap-2 text-sm font-semibold tracking-tight text-foreground leading-snug transition-colors group-hover:text-primary">
                            <span className="group-hover:underline decoration-primary/40 underline-offset-2">
                              {change.title}
                            </span>
                            <ExternalLink
                              className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground opacity-70 transition-all group-hover:text-primary group-hover:opacity-100"
                              aria-hidden="true"
                            />
                          </h4>
                          <span className="sr-only"> (opens source article in new tab)</span>
                        </a>
                      ) : (
                        <h4 className="mt-0.5 text-sm font-semibold tracking-tight text-foreground leading-snug">
                          {change.title}
                        </h4>
                      )}
                    </div>

                    {/* Summary */}
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {change.summary}
                    </p>

                    {/* Value Shift Callout if present */}
                    {(change.previousValue || change.newValue) && (
                      <div className="rounded-lg bg-muted/60 px-2.5 py-1.5 text-[11px] text-foreground">
                        <span className="font-medium text-muted-foreground">Change: </span>
                        {change.previousValue && (
                          <span className="line-through text-muted-foreground mr-1.5">
                            {change.previousValue}
                          </span>
                        )}
                        <span className="font-semibold text-primary">{change.newValue}</span>
                      </div>
                    )}
                  </div>

                  {/* Card Footer with Quick Links */}
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2 text-xs">
                    {change.cardId ? (
                      <Link
                        href={`/cards/${change.cardId}`}
                        className="relative z-10 inline-flex items-center gap-1 rounded-sm text-primary hover:underline focus-visible:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 font-medium text-[11px]"
                      >
                        <span>Card Details</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">
                        {getIssuerLabel(change.issuer)}
                      </span>
                    )}

                    {change.sourceUrl ? (
                      <span
                        className="inline-flex items-center gap-1 text-muted-foreground transition-colors group-hover:text-primary text-[11px] font-medium"
                        title={change.source || "Read Article"}
                      >
                        <span className="truncate max-w-[140px]">
                          {change.source || "Read Article"}
                        </span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      </span>
                    ) : change.source ? (
                      <span className="text-[11px] text-muted-foreground truncate max-w-[140px]">
                        {change.source}
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Banner Call-to-Action to View All */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-dashed border-border bg-muted/30 p-4">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              Looking for full credit card policy changes &amp; history?
            </div>
            <p className="text-xs text-muted-foreground">
              Explore all {totalChangesCount} tracked fee shifts, partner additions, and devaluations across Chase, Amex, Capital One, Citi, Bilt, and more.
            </p>
          </div>

          <Link href="/cards/changes" className="shrink-0">
            <Button size="sm" className="w-full sm:w-auto gap-1.5 font-medium">
              <span>View All Credit Card Changes</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
