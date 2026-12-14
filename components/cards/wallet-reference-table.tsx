"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CardArtwork } from "@/components/cards/card-artwork";
import { getCardIssuerDisplayLabel } from "@/lib/input-validation";
import {
  calculateBenefitUsedValue,
  cleanBenefitDescription,
  cn,
  formatBenefitEndNote,
  formatCurrency,
  formatDate,
  getAnnualBenefitCycleYear,
  getBenefitAnnualLabel,
  getBenefitPerceivedValue,
  getNextAnnualRefreshDate,
  hasCustomPerceivedValue,
  isBenefitEnded,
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
  renewalDate?: string
) {
  const safeFee = Math.max(0, Number.isFinite(card.annualFee) ? card.annualFee : 0);
  const credits = card.benefits.filter(
    (b) =>
      b.type === "credit" &&
      !isBenefitEnded(b, referenceDate) &&
      (b.annualValue > 0 || getBenefitPerceivedValue(b) > 0)
  );
  const totalValue = credits.reduce((s, b) => s + getBenefitPerceivedValue(b), 0);
  const usedValue = credits.reduce((s, b) => {
    const cycleYear = getAnnualBenefitCycleYear(b, renewalDate, referenceDate);
    const perceived = getBenefitPerceivedValue(b);
    return (
      s +
      Math.min(
        calculateBenefitUsedValue(b, cycleYear, referenceDate, renewalDate),
        perceived
      )
    );
  }, 0);
  const netUsed = usedValue - safeFee;
  return { totalValue, usedValue, netUsed, safeFee };
}

export function WalletReferenceTable({
  walletCards,
  title = "Wallet Reference Table",
  description = "At-a-glance comparison of annual fees, credits & perks, earn multipliers, and break-even status.",
  headerAction,
  referenceDate,
}: WalletReferenceTableProps) {
  const [benefitSelection, setBenefitSelection] = React.useState<"all" | "credits" | "benefits">(
    "all"
  );
  const today = React.useMemo(() => referenceDate ?? new Date(), [referenceDate]);

  const totals = React.useMemo(() => {
    let annualFees = 0;
    let totalBenefitValue = 0;
    let totalUsedValue = 0;
    let activeCount = 0;

    for (const { userCard, card } of walletCards) {
      if (!userCard.isActive) continue;
      activeCount++;
      const stats = calculateCardStats(card, today, userCard.renewalDate);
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
  }, [walletCards, today]);

  if (walletCards.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-3">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Filter benefits table"
            className="inline-flex items-center rounded-lg border border-border bg-muted p-0.5 text-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={benefitSelection === "all"}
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
              role="tab"
              aria-selected={benefitSelection === "credits"}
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
              role="tab"
              aria-selected={benefitSelection === "benefits"}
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
                <th className="sticky top-0 left-0 z-30 min-w-[160px] max-w-[168px] sm:min-w-[210px] sm:max-w-[280px] border-b border-border bg-surface px-4 py-3 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.18)]">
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
                  userCard.renewalDate
                );

                const activeBenefits = card.benefits.filter((b) => !isBenefitEnded(b, today));
                const cardCredits = activeBenefits.filter((b) => b.type === "credit");
                const cardPerks = activeBenefits.filter((b) => b.type !== "credit");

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
                  const cycleYear = getAnnualBenefitCycleYear(b, userCard.renewalDate, today);
                  const used = Math.min(
                    calculateBenefitUsedValue(b, cycleYear, today, userCard.renewalDate),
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
                    <td className="sticky left-0 z-10 min-w-[160px] max-w-[168px] sm:min-w-[210px] sm:max-w-[280px] bg-surface px-4 py-3 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.18)] transition-colors group-hover:bg-elevated">
                      <div className="flex items-start gap-2.5">
                        <CardArtwork card={card} size="sm" className="mt-0.5 shrink-0" />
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

                    <td className="px-3 py-3 text-right font-semibold whitespace-nowrap">
                      {safeFee === 0 ? "$0" : formatCurrency(safeFee)}
                    </td>

                    <td className="px-4 py-3">
                      {benefitSelection === "credits" ? (
                        <div className="flex flex-wrap gap-1.5">
                          {cardCredits.slice(0, 6).map(renderCreditBadge)}
                          {cardCredits.length > 6 && (
                            <Link href={`/cards/${card.id}`}>
                              <Badge variant="outline" className="text-[11px]">
                                +{cardCredits.length - 6} more
                              </Badge>
                            </Link>
                          )}
                          {cardCredits.length === 0 && (
                            <span className="text-xs text-muted-foreground italic">
                              No statement credits
                            </span>
                          )}
                        </div>
                      ) : benefitSelection === "benefits" ? (
                        <div className="flex flex-wrap gap-1.5">
                          {cardPerks.slice(0, 6).map(renderPerkBadge)}
                          {cardPerks.length > 6 && (
                            <Link href={`/cards/${card.id}`}>
                              <Badge variant="outline" className="text-[11px]">
                                +{cardPerks.length - 6} more
                              </Badge>
                            </Link>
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
                                {cardCredits.slice(0, 4).map(renderCreditBadge)}
                                {cardCredits.length > 4 && (
                                  <Link href={`/cards/${card.id}`}>
                                    <Badge variant="outline" className="text-[11px]">
                                      +{cardCredits.length - 4} more
                                    </Badge>
                                  </Link>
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
                                {cardPerks.slice(0, 4).map(renderPerkBadge)}
                                {cardPerks.length > 4 && (
                                  <Link href={`/cards/${card.id}`}>
                                    <Badge variant="outline" className="text-[11px]">
                                      +{cardPerks.length - 4} more
                                    </Badge>
                                  </Link>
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
                            <span className="font-semibold text-foreground">{rate.multiplier}x</span>{" "}
                            <span className="text-muted-foreground">{rate.categoryLabel}</span>
                          </li>
                        ))}
                      </ul>
                    </td>

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="font-semibold">
                        {formatCurrency(usedValue)} / {formatCurrency(totalValue)}
                      </div>
                      <div
                        className={cn(
                          "text-xs font-medium",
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
                <td className="sticky left-0 z-10 max-w-[168px] sm:max-w-[280px] bg-elevated px-4 py-3 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.18)]">
                  Total ({totals.activeCount} active card{totals.activeCount === 1 ? "" : "s"})
                </td>
                <td className="px-3 py-3 text-right">
                  {formatCurrency(totals.annualFees)}/yr
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground font-normal">
                  Potential net if all statement credits used:{" "}
                  <span className="font-semibold text-foreground">
                    {totals.netPotential >= 0
                      ? `+${formatCurrency(totals.netPotential)}`
                      : formatCurrency(totals.netPotential)}
                  </span>
                </td>
                <td className="px-4 py-3" />
                <td className="px-4 py-3 text-right">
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

