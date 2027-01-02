"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { renderEmptyWalletState } from "@/components/cards/empty-wallet-state";
import { CardArtwork } from "@/components/cards/card-artwork";
import { TpgValuationHelp } from "@/components/valuations/tpg-valuation-help";
import { formatCurrency } from "@/lib/utils";
import type { CardWithDetails, EarnRate, SpendCategory } from "@/lib/types";
import {
  Award,
  ChevronRight,
  CreditCard as CreditCardIcon,
  Fuel,
  Plane,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  TrainFront,
  Tv,
  Utensils,
  Wallet,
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

export interface RankedCategoryCard {
  card: CardWithDetails;
  rate: EarnRate | undefined;
  multiplier: number;
  cpp: number;
  tpgCpp: number | null;
  isCustomized: boolean;
  currencyDisplayName: string;
  effectiveReturnPct: number;
}

export interface OverviewCategoryRow {
  category: EverydayCategory;
  topCard: RankedCategoryCard | undefined;
  altCard: RankedCategoryCard | undefined;
  spread: number;
}

export interface OtherUniqueSpendRow {
  id: string;
  card: CardWithDetails;
  rate: EarnRate;
  cpp: number;
  currencyDisplayName: string;
  effectiveReturnPct: number;
}

export interface OverviewTabProps {
  candidateCards: CardWithDetails[];
  overviewData: OverviewCategoryRow[];
  overviewHighlights: {
    bestCategory: OverviewCategoryRow | undefined;
    bestCategories: OverviewCategoryRow[];
    everythingElse: OverviewCategoryRow | undefined;
  } | null;
  otherUniqueSpendRows: OtherUniqueSpendRow[];
  onSelectCategoryAndOpenBreakdown: (category: SpendCategory) => void;
  onRestoreDefaultWalletCards: () => Promise<void> | void;
}

const UNIQUE_SPEND_DEFAULT_LIMIT = 10;

export function OverviewTab({
  candidateCards,
  overviewData,
  overviewHighlights,
  otherUniqueSpendRows,
  onSelectCategoryAndOpenBreakdown,
  onRestoreDefaultWalletCards,
}: OverviewTabProps) {
  const [showAllUniqueSpend, setShowAllUniqueSpend] = React.useState(false);

  if (candidateCards.length === 0) {
    return renderEmptyWalletState("optimizer", onRestoreDefaultWalletCards);
  }

  const hasMultipleCards = candidateCards.length > 1;
  const hasMoreUniqueSpend = otherUniqueSpendRows.length > UNIQUE_SPEND_DEFAULT_LIMIT;
  const visibleUniqueSpendRows =
    showAllUniqueSpend || !hasMoreUniqueSpend
      ? otherUniqueSpendRows
      : otherUniqueSpendRows.slice(0, UNIQUE_SPEND_DEFAULT_LIMIT);
  const bestCategories = overviewHighlights?.bestCategories ?? [];
  const bestCategoryLabels = bestCategories.map((row) => row.category.label);
  const bestCardNames = Array.from(
    new Set(
      bestCategories
        .map((row) => row.topCard?.card.name)
        .filter((name): name is string => Boolean(name))
    )
  );

  return (
    <>
      {/* Overview Highlights */}
      {overviewHighlights && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Card className="flex flex-col border-border p-5 sm:col-span-2 xl:col-span-1">
            <div className="flex min-h-[20px] items-center justify-between gap-2">
              <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <span>Top Category</span>
                <TpgValuationHelp />
              </div>
              <Sparkles className="h-4 w-4 shrink-0 text-amber" />
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="shrink-0 text-2xl font-bold tracking-tight text-emerald tabular-nums">
                {overviewHighlights.bestCategory?.topCard?.effectiveReturnPct.toFixed(2)}%
              </span>
              <span className="text-base font-semibold leading-snug text-foreground">
                {bestCategoryLabels.join(", ")}
              </span>
            </div>
            <p className="mt-1 truncate text-xs leading-snug text-foreground">
              {bestCardNames.join(", ")}
            </p>
          </Card>

          <Card className="flex flex-col border-border p-5 sm:col-span-2 xl:col-span-1">
            <div className="flex min-h-[20px] items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Best Baseline Card
              </span>
              <Award className="h-4 w-4 shrink-0 text-emerald" />
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="shrink-0 text-2xl font-bold tracking-tight tabular-nums">
                {overviewHighlights.everythingElse?.topCard?.effectiveReturnPct.toFixed(2)}%
              </span>
              <span className="text-base font-semibold leading-snug text-foreground tabular-nums">
                Everything Else ({overviewHighlights.everythingElse?.topCard?.multiplier}x)
              </span>
            </div>
            <p className="mt-1 truncate text-xs leading-snug text-foreground">
              {overviewHighlights.everythingElse?.topCard?.card.name}
            </p>
          </Card>

          <Card className="flex flex-col border-border p-5 sm:col-span-2 xl:col-span-1">
            <div className="flex min-h-[20px] items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Everyday Categories
              </span>
              <Wallet className="h-4 w-4 shrink-0 text-muted-foreground" />
            </div>
            <div className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums">
              {candidateCards.length} {candidateCards.length === 1 ? "Card Active" : "Cards Active"}
            </div>
            <p className="mt-1 text-xs leading-snug text-muted-foreground">
              7 everyday categories × Valuation
            </p>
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
                {hasMultipleCards
                  ? "Quick at-a-glance guide showing your #1 card and runner-up alternative for everyday spend."
                  : "Quick at-a-glance guide showing your card's return across everyday spend categories."}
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
                  {hasMultipleCards && (
                    <>
                      <th className="py-3 px-4 font-medium w-[28%]">Alternative Card (#2)</th>
                      <th className="py-3 px-4 font-medium text-right w-[9%]">Advantage</th>
                    </>
                  )}
                  <th className="py-3 px-4 text-right font-medium w-[9%]">Compare</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {overviewData.map(({ category, topCard, altCard, spread }) => {
                  const CategoryIcon = category.icon;
                  const isTie = Boolean(
                    topCard &&
                      altCard &&
                      Math.abs(topCard.effectiveReturnPct - altCard.effectiveReturnPct) < 0.005
                  );
                  return (
                    <tr
                      key={category.value}
                      className="group hover:bg-muted/40 transition-colors cursor-pointer"
                      onClick={() => onSelectCategoryAndOpenBreakdown(category.value)}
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
                                <span className="font-medium shrink-0 tabular-nums">{topCard.multiplier}x</span>
                                <span className="shrink-0">•</span>
                                <span className="truncate">{topCard.rate?.categoryLabel ?? "Base Earn"}</span>
                              </div>
                            </div>
                            <div className="ml-auto text-right pl-2 shrink-0">
                              <span className="text-sm font-bold text-emerald tabular-nums">
                                {topCard.effectiveReturnPct.toFixed(2)}%
                              </span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>

                      {hasMultipleCards && (
                        <>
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
                                    <span className="font-medium shrink-0 tabular-nums">{altCard.multiplier}x</span>
                                    <span className="shrink-0">•</span>
                                    <span className="truncate">{altCard.rate?.categoryLabel ?? "Base Earn"}</span>
                                  </div>
                                </div>
                                <div className="ml-auto text-right pl-2 shrink-0">
                                  <span className="text-sm font-semibold text-muted-foreground tabular-nums">
                                    {altCard.effectiveReturnPct.toFixed(2)}%
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground italic">No alternative in wallet</span>
                            )}
                          </td>

                          {/* Advantage */}
                          <td className="py-3.5 px-4 text-right">
                            {isTie ? (
                              <Badge
                                variant="outline"
                                className="text-[11px] font-medium text-muted-foreground tabular-nums"
                              >
                                Tie
                              </Badge>
                            ) : altCard && spread > 0 ? (
                              <Badge
                                variant="secondary"
                                className="text-[11px] font-semibold text-emerald bg-emerald/15 border border-emerald/25 tabular-nums"
                              >
                                +{spread.toFixed(2)}%
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                        </>
                      )}

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 px-2 text-xs text-muted-foreground group-hover:text-emerald"
                          onClick={() => onSelectCategoryAndOpenBreakdown(category.value)}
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
          const isTie = Boolean(
            topCard &&
              altCard &&
              Math.abs(topCard.effectiveReturnPct - altCard.effectiveReturnPct) < 0.005
          );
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
                  className="h-9 sm:h-7 px-2 text-xs shrink-0"
                  onClick={() => onSelectCategoryAndOpenBreakdown(category.value)}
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
                          <span className="rounded bg-emerald text-white dark:text-zinc-950 text-[11px] font-bold px-1.5 py-0.5 leading-none shrink-0 tabular-nums">
                            #1
                          </span>
                          <span className="font-semibold text-xs truncate">{topCard.card.name}</span>
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5 truncate tabular-nums">
                          {topCard.multiplier}x • {topCard.rate?.categoryLabel ?? "Base Earn"}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold text-emerald tabular-nums">
                        {topCard.effectiveReturnPct.toFixed(2)}%
                      </div>
                    </div>
                  </div>
                )}

                {/* Alternative Card */}
                {hasMultipleCards && (
                  altCard ? (
                    <div className="flex items-center justify-between gap-2 rounded-md bg-muted/40 border border-border p-2.5">
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <CardArtwork card={altCard.card} size="xs" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-muted text-muted-foreground text-[11px] font-bold px-1.5 py-0.5 leading-none shrink-0 tabular-nums">
                              #2
                            </span>
                            <span className="font-medium text-xs truncate">{altCard.card.name}</span>
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-0.5 truncate tabular-nums">
                            {altCard.multiplier}x • {altCard.rate?.categoryLabel ?? "Base Earn"}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-semibold text-muted-foreground tabular-nums">
                          {altCard.effectiveReturnPct.toFixed(2)}%
                        </div>
                        {isTie ? (
                          <Badge
                            variant="outline"
                            className="mt-0.5 px-1.5 py-0 text-[11px] font-medium text-muted-foreground"
                          >
                            Tie
                          </Badge>
                        ) : spread > 0 ? (
                          <div className="text-[11px] text-muted-foreground tabular-nums">
                            -{spread.toFixed(2)}%
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-1 text-xs text-muted-foreground italic">
                      No alternative card in wallet
                    </div>
                  )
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
                <Badge variant="secondary" className="w-fit text-xs tabular-nums">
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
                    {visibleUniqueSpendRows.map(({ id, card, rate, cpp, currencyDisplayName, effectiveReturnPct }) => (
                      <tr key={id} className="hover:bg-muted/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-foreground">
                            {rate.categoryLabel}
                          </div>
                          {rate.capAmount != null && (
                            <div className="text-[11px] text-muted-foreground tabular-nums">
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
                              <div className="text-[11px] text-muted-foreground truncate tabular-nums">
                                {currencyDisplayName} ({cpp.toFixed(2)}¢/pt)
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-semibold tabular-nums">
                          {rate.multiplier}x
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span className="text-sm font-bold text-emerald tabular-nums">
                            {effectiveReturnPct.toFixed(2)}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {hasMoreUniqueSpend && (
                <div className="flex justify-center border-t border-border px-4 py-2.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-xs text-muted-foreground hover:text-foreground tabular-nums"
                    onClick={() => setShowAllUniqueSpend((prev) => !prev)}
                  >
                    {showAllUniqueSpend
                      ? "Show top 10"
                      : `Show all (${otherUniqueSpendRows.length})`}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Other Unique Spend: Mobile (< md) */}
          <Card className="md:hidden">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base font-semibold">
                  Other Unique Spend
                </CardTitle>
                <Badge variant="secondary" className="text-xs tabular-nums">
                  {otherUniqueSpendRows.length}
                </Badge>
              </div>
              <CardDescription className="text-xs">
                Portal travel, online grocery, rotating, entertainment, and niche bonus rates.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 pt-1">
              {visibleUniqueSpendRows.map(({ id, card, rate, cpp, currencyDisplayName, effectiveReturnPct }) => (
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
                        className="text-[11px] text-muted-foreground hover:underline block truncate tabular-nums"
                      >
                        {card.name} · {currencyDisplayName} ({cpp.toFixed(2)}¢)
                      </Link>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-emerald tabular-nums">
                      {effectiveReturnPct.toFixed(2)}%
                    </div>
                    <div className="text-[11px] text-muted-foreground tabular-nums">
                      {rate.multiplier}x
                    </div>
                  </div>
                </div>
              ))}
              {hasMoreUniqueSpend && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full min-h-9 text-xs tabular-nums"
                  onClick={() => setShowAllUniqueSpend((prev) => !prev)}
                >
                  {showAllUniqueSpend
                    ? "Show top 10"
                    : `Show all (${otherUniqueSpendRows.length})`}
                </Button>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </>
  );
}
