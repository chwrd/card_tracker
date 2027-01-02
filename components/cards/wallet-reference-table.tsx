"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CardArtwork } from "@/components/cards/card-artwork";
import { getCardIssuerDisplayLabel } from "@/lib/input-validation";
import { useValuationsSettings } from "@/lib/hooks/use-tracker-data";
import {
  calculateBenefitUsedValueForRecovery,
  calculateCardCreditStats,
  cleanBenefitDescription,
  cn,
  formatBenefitEndNote,
  formatCurrency,
  formatDate,
  getBenefitAnnualLabel,
  getBenefitPerceivedValue,
  getNextAnnualRefreshDate,
  hasCustomPerceivedValue,
  isBenefitEnded,
  isBenefitHidden,
  type CreditRecoveryPeriod,
} from "@/lib/utils";
import type { WalletCardWithDetails } from "@/lib/types";
import { Clock } from "lucide-react";

interface WalletReferenceTableProps {
  walletCards: WalletCardWithDetails[];
  title?: string;
  description?: string;
  headerAction?: React.ReactNode;
  referenceDate?: Date;
}

export function calculateCardStats(
  card: WalletCardWithDetails["card"],
  referenceDate: Date = new Date(),
  renewalDate?: string,
  annualFeeWaived?: boolean,
  creditRecoveryPeriod: CreditRecoveryPeriod = "cardmember"
) {
  const stats = calculateCardCreditStats(
    card,
    referenceDate,
    renewalDate,
    annualFeeWaived,
    creditRecoveryPeriod
  );
  return {
    totalValue: stats.totalCreditValue,
    usedValue: stats.totalUsedValue,
    netUsed: stats.netUsed,
    safeFee: stats.safeFee,
  };
}

const PERKS_ROW_CAP = 3;

export function WalletReferenceTable({
  walletCards,
  title = "Wallet Reference Table",
  description = "At-a-glance comparison of annual fees, credits & perks, earn multipliers, and break-even status.",
  headerAction,
  referenceDate,
}: WalletReferenceTableProps) {
  const { creditRecoveryPeriod } = useValuationsSettings();
  const [benefitSelection, setBenefitSelection] = React.useState<"all" | "credits" | "benefits">(
    "all"
  );
  const [expandedPerksIds, setExpandedPerksIds] = React.useState<Set<string>>(() => new Set());
  const [expandedCreditsIds, setExpandedCreditsIds] = React.useState<Set<string>>(() => new Set());
  const today = React.useMemo(() => referenceDate ?? new Date(), [referenceDate]);

  const togglePerksExpanded = React.useCallback((userCardId: string) => {
    setExpandedPerksIds((prev) => {
      const next = new Set(prev);
      if (next.has(userCardId)) next.delete(userCardId);
      else next.add(userCardId);
      return next;
    });
  }, []);

  const toggleCreditsExpanded = React.useCallback((userCardId: string) => {
    setExpandedCreditsIds((prev) => {
      const next = new Set(prev);
      if (next.has(userCardId)) next.delete(userCardId);
      else next.add(userCardId);
      return next;
    });
  }, []);

  const totals = React.useMemo(() => {
    let annualFees = 0;
    let totalBenefitValue = 0;
    let totalUsedValue = 0;
    let activeCount = 0;

    for (const { userCard, card } of walletCards) {
      if (!userCard.isActive) continue;
      activeCount++;
      const stats = calculateCardStats(
        card,
        today,
        userCard.renewalDate,
        userCard.annualFeeWaived,
        creditRecoveryPeriod
      );
      annualFees += stats.safeFee;
      totalBenefitValue += stats.totalValue;
      totalUsedValue += stats.usedValue;
    }

    return {
      activeCount,
      annualFees,
      totalBenefitValue,
      totalUsedValue,
      netUsed: totalUsedValue - annualFees,
      netPotential: totalBenefitValue - annualFees,
    };
  }, [walletCards, today, creditRecoveryPeriod]);

  if (walletCards.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-3">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
          <p className="mt-1 text-[11px] text-muted-foreground sm:hidden">
            Scroll horizontally to view all columns.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Filter benefits table"
            className="inline-flex max-w-full items-center overflow-x-auto rounded-lg border border-border bg-muted p-0.5 text-xs"
          >
            <button
              type="button"
              aria-pressed={benefitSelection === "all"}
              onClick={() => setBenefitSelection("all")}
              className={cn(
                "min-h-9 sm:min-h-8 rounded-md px-2.5 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                benefitSelection === "all"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              All
            </button>
            <button
              type="button"
              aria-pressed={benefitSelection === "credits"}
              onClick={() => setBenefitSelection("credits")}
              className={cn(
                "min-h-9 sm:min-h-8 rounded-md px-2.5 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                benefitSelection === "credits"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Credits Only
            </button>
            <button
              type="button"
              aria-pressed={benefitSelection === "benefits"}
              onClick={() => setBenefitSelection("benefits")}
              className={cn(
                "min-h-9 sm:min-h-8 rounded-md px-2.5 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                benefitSelection === "benefits"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Benefits Only
            </button>
          </div>
          {headerAction}
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="max-h-[min(640px,70dvh)] overflow-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-y border-border bg-surface text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="sticky top-0 left-0 z-30 min-w-[132px] max-w-[152px] sm:min-w-[210px] sm:max-w-[280px] border-b border-border bg-surface px-2.5 sm:px-4 py-3 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.18)]">
                  Card
                </th>
                <th className="sticky top-0 z-20 border-b border-border bg-surface px-3 py-3 text-right whitespace-nowrap">
                  Annual Fee
                </th>
                <th className="sticky top-0 z-20 min-w-[300px] border-b border-border bg-surface px-4 py-3">
                  {benefitSelection === "credits"
                    ? "Key Statement Credits"
                    : benefitSelection === "benefits"
                    ? "Key Card Benefits & Perks"
                    : "Credits & Benefits"}
                </th>
                <th className="sticky top-0 z-20 min-w-[230px] border-b border-border bg-surface px-4 py-3">
                  Key Earn Multipliers
                </th>
                <th className="sticky top-0 z-20 border-b border-border bg-surface px-4 py-3 text-right whitespace-nowrap">
                  Used / Value &amp; Renewal
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {walletCards.map(({ userCard, card }) => {
                const { totalValue, usedValue, netUsed, safeFee } = calculateCardStats(
                  card,
                  today,
                  userCard.renewalDate,
                  userCard.annualFeeWaived,
                  creditRecoveryPeriod
                );

                const activeBenefits = card.benefits.filter(
                  (b) => !isBenefitHidden(b) && !isBenefitEnded(b, today)
                );
                const cardCredits = activeBenefits.filter((b) => b.type === "credit");
                const cardPerks = activeBenefits.filter((b) => b.type !== "credit");
                const isPerksExpanded = expandedPerksIds.has(userCard.id);
                const isCreditsExpanded = expandedCreditsIds.has(userCard.id);
                const creditsPreviewLimit = benefitSelection === "credits" ? 6 : 4;
                const visibleCredits = isCreditsExpanded
                  ? cardCredits
                  : cardCredits.slice(0, creditsPreviewLimit);
                const visiblePerks = isPerksExpanded
                  ? cardPerks
                  : cardPerks.slice(0, PERKS_ROW_CAP);

                const buildBenefitTooltip = (b: WalletCardWithDetails["card"]["benefits"][number]) => {
                  const base = cleanBenefitDescription(b.description) || getBenefitAnnualLabel(b);
                  const endText = formatBenefitEndNote(b);
                  const perceived = getBenefitPerceivedValue(b);
                  const parts = [base];
                  if (hasCustomPerceivedValue(b)) {
                    parts.push(`Perceived: ${formatCurrency(perceived)} (face ${formatCurrency(b.annualValue)})`);
                  }
                  if (endText) {
                    parts.push(endText);
                  }
                  return parts.filter(Boolean).join(" • ");
                };

                const renderCreditBadge = (b: WalletCardWithDetails["card"]["benefits"][number]) => {
                  const perceived = getBenefitPerceivedValue(b);
                  const used = Math.min(
                    calculateBenefitUsedValueForRecovery(
                      b,
                      today,
                      userCard.renewalDate,
                      creditRecoveryPeriod
                    ),
                    perceived
                  );
                  const isFull =
                    perceived > 0
                      ? used >= perceived
                      : b.annualValue > 0 && b.usedValue >= b.annualValue;
                  const hasEnd = Boolean(b.endDate || b.endNote);
                  return (
                    <Link key={b.id} href={`/cards/${card.id}`}>
                      <Badge
                        variant={isFull ? "success" : "secondary"}
                        className={cn(
                          "font-normal text-[11px] hover:opacity-85 transition-opacity",
                          hasEnd && "border border-amber-300/80 dark:border-amber-700/60"
                        )}
                        title={buildBenefitTooltip(b)}
                      >
                        {hasEnd && (
                          <Clock className="mr-1 h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                        )}
                        {b.name}
                      </Badge>
                    </Link>
                  );
                };

                const renderPerkBadge = (b: WalletCardWithDetails["card"]["benefits"][number]) => {
                  const hasEnd = Boolean(b.endDate || b.endNote);
                  return (
                    <Link key={b.id} href={`/cards/${card.id}`}>
                      <Badge
                        variant="outline"
                        className={cn(
                          "font-normal text-[11px] bg-muted/40 hover:bg-muted/70 transition-colors",
                          hasEnd && "border-amber-300/80 dark:border-amber-700/60"
                        )}
                        title={buildBenefitTooltip(b)}
                      >
                        {hasEnd && (
                          <Clock className="mr-1 h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                        )}
                        {b.name}
                      </Badge>
                    </Link>
                  );
                };

                return (
                  <tr
                    key={userCard.id}
                    className={cn(
                      "group align-top transition-colors hover:bg-elevated",
                      !userCard.isActive && "opacity-60"
                    )}
                  >
                    <td className="sticky left-0 z-10 min-w-[132px] max-w-[152px] sm:min-w-[210px] sm:max-w-[280px] bg-surface px-2.5 sm:px-4 py-3 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.18)] transition-colors group-hover:bg-elevated">
                      <div className="flex items-start gap-2 sm:gap-2.5">
                        <CardArtwork card={card} size="xs" className="mt-0.5 shrink-0 sm:hidden" />
                        <CardArtwork card={card} size="sm" className="mt-0.5 hidden shrink-0 sm:inline-block" />
                        <div className="min-w-0">
                          <Link
                            href={`/cards/${card.id}`}
                            className="line-clamp-2 font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
                          >
                            {card.name}
                          </Link>
                          <div className="truncate text-xs text-muted-foreground">
                            {getCardIssuerDisplayLabel(card)} • {card.pointsCurrencyName}
                          </div>
                          {!userCard.isActive && (
                            <Badge variant="outline" className="mt-1 text-[11px]">
                              Inactive
                            </Badge>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                      {userCard.annualFeeWaived && card.annualFee > 0 ? (
                        <span
                          className="inline-flex flex-col items-end leading-tight"
                          title={`Regular annual fee: ${formatCurrency(card.annualFee)}/yr (waived)`}
                        >
                          <span className="text-emerald-600 dark:text-emerald-400">$0</span>
                          <span className="text-[11px] font-normal text-muted-foreground">
                            Waived
                          </span>
                        </span>
                      ) : safeFee === 0 ? (
                        "$0"
                      ) : (
                        formatCurrency(safeFee)
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {benefitSelection === "credits" ? (
                        <div className="flex flex-wrap gap-1.5">
                          {visibleCredits.map(renderCreditBadge)}
                          {cardCredits.length > creditsPreviewLimit && (
                            <button
                              type="button"
                              aria-expanded={isCreditsExpanded}
                              onClick={() => toggleCreditsExpanded(userCard.id)}
                              className="inline-flex min-h-7 items-center rounded-full border border-default bg-transparent px-2.5 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0 sm:py-0.5"
                            >
                              {isCreditsExpanded
                                ? "Show less"
                                : `+${cardCredits.length - creditsPreviewLimit} more`}
                            </button>
                          )}
                          {cardCredits.length === 0 && (
                            <span className="text-xs text-muted-foreground italic">
                              No statement credits
                            </span>
                          )}
                        </div>
                      ) : benefitSelection === "benefits" ? (
                        <div className="flex flex-wrap gap-1.5">
                          {visiblePerks.map(renderPerkBadge)}
                          {cardPerks.length > PERKS_ROW_CAP && (
                            <button
                              type="button"
                              aria-expanded={isPerksExpanded}
                              onClick={() => togglePerksExpanded(userCard.id)}
                              className="inline-flex min-h-7 items-center rounded-full border border-default bg-transparent px-2.5 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0 sm:py-0.5"
                            >
                              {isPerksExpanded
                                ? "Show less"
                                : `+${cardPerks.length - PERKS_ROW_CAP} more`}
                            </button>
                          )}
                          {cardPerks.length === 0 && (
                            <span className="text-xs text-muted-foreground italic">
                              No additional perks
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {cardCredits.length === 0 && cardPerks.length === 0 && (
                            <span className="text-xs text-muted-foreground italic">
                              None
                            </span>
                          )}
                          {cardCredits.length > 0 && (
                            <div>
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Credits ({cardCredits.length})
                              </div>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {visibleCredits.map(renderCreditBadge)}
                                {cardCredits.length > creditsPreviewLimit && (
                                  <button
                                    type="button"
                                    aria-expanded={isCreditsExpanded}
                                    onClick={() => toggleCreditsExpanded(userCard.id)}
                                    className="inline-flex items-center rounded-full border border-default bg-transparent px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    {isCreditsExpanded
                                      ? "Show less"
                                      : `+${cardCredits.length - creditsPreviewLimit} more`}
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {cardPerks.length > 0 && (
                            <div>
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Benefits ({cardPerks.length})
                              </div>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {visiblePerks.map(renderPerkBadge)}
                                {cardPerks.length > PERKS_ROW_CAP && (
                                  <button
                                    type="button"
                                    aria-expanded={isPerksExpanded}
                                    onClick={() => togglePerksExpanded(userCard.id)}
                                    className="inline-flex items-center rounded-full border border-default bg-transparent px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  >
                                    {isPerksExpanded
                                      ? "Show less"
                                      : `+${cardPerks.length - PERKS_ROW_CAP} more`}
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <ul className="space-y-0.5 text-xs">
                        {card.earnRates.map((rate) => (
                          <li key={rate.id} className="leading-snug">
                            <span className="font-semibold text-foreground tabular-nums">{rate.multiplier}x</span>{" "}
                            <span className="text-muted-foreground">{rate.categoryLabel}</span>
                          </li>
                        ))}
                      </ul>
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="font-semibold tabular-nums">
                        {formatCurrency(usedValue)} / {formatCurrency(totalValue)}
                      </div>
                      <div
                        className={cn(
                          "text-xs font-medium tabular-nums",
                          netUsed >= 0
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        )}
                      >
                        Net: {netUsed >= 0 ? `+${formatCurrency(netUsed)}` : formatCurrency(netUsed)}
                      </div>
                      <div
                        className="mt-0.5 text-[11px] text-muted-foreground"
                        title={`Last Annual Payment / Card Open Date: ${formatDate(userCard.renewalDate)}`}
                      >
                        Renews {formatDate(getNextAnnualRefreshDate(userCard.renewalDate, today))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            <tfoot>
              <tr className="border-t border-border bg-elevated font-semibold">
                <td className="sticky left-0 z-10 max-w-[152px] sm:max-w-[280px] bg-elevated px-2.5 sm:px-4 py-3 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.18)]">
                  Total ({totals.activeCount} active card{totals.activeCount === 1 ? "" : "s"})
                </td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {formatCurrency(totals.annualFees)}/yr
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground font-normal">
                  Potential net if all statement credits used:{" "}
                  <span className="font-semibold text-foreground tabular-nums">
                    {totals.netPotential >= 0
                      ? `+${formatCurrency(totals.netPotential)}`
                      : formatCurrency(totals.netPotential)}
                  </span>
                </td>
                <td className="px-4 py-3" />
                <td className="px-4 py-3 text-right tabular-nums">
                  <div>
                    {formatCurrency(totals.totalUsedValue)} / {formatCurrency(totals.totalBenefitValue)}
                  </div>
                  <div
                    className={cn(
                      "text-xs",
                      totals.netUsed >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-amber-600 dark:text-amber-400"
                    )}
                  >
                    Net Used:{" "}
                    {totals.netUsed >= 0
                      ? `+${formatCurrency(totals.netUsed)}`
                      : formatCurrency(totals.netUsed)}
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

