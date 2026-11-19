"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CardArtwork } from "@/components/cards/card-artwork";
import {
  cleanBenefitDescription,
  cn,
  formatCurrency,
  formatDate,
  getBenefitAnnualLabel,
  getNextAnnualRefreshDate,
} from "@/lib/utils";
import type { WalletCardWithDetails } from "@/lib/types";

interface WalletReferenceTableProps {
  walletCards: WalletCardWithDetails[];
  title?: string;
  description?: string;
  headerAction?: React.ReactNode;
}

export function calculateCardStats(card: WalletCardWithDetails["card"]) {
  const credits = card.benefits.filter((b) => b.type === "credit" && b.annualValue > 0);
  const totalValue = credits.reduce((s, b) => s + b.annualValue, 0);
  const usedValue = credits.reduce(
    (s, b) => s + Math.min(b.usedValue, b.annualValue),
    0
  );
  const netUsed = usedValue - card.annualFee;
  return { totalValue, usedValue, netUsed };
}

export function WalletReferenceTable({
  walletCards,
  title = "Wallet Reference Table",
  description = "At-a-glance comparison of annual fees, credits & perks, earn multipliers, and break-even status.",
  headerAction,
}: WalletReferenceTableProps) {
  const [benefitSelection, setBenefitSelection] = React.useState<"all" | "credits" | "benefits">(
    "all"
  );
  const totals = React.useMemo(() => {
    let annualFees = 0;
    let totalBenefitValue = 0;
    let totalUsedValue = 0;

    for (const { card } of walletCards) {
      annualFees += card.annualFee;
      const stats = calculateCardStats(card);
      totalBenefitValue += stats.totalValue;
      totalUsedValue += stats.usedValue;
    }

    return {
      annualFees,
      totalBenefitValue,
      totalUsedValue,
      netUsed: totalUsedValue - annualFees,
      netPotential: totalBenefitValue - annualFees,
    };
  }, [walletCards]);

  if (walletCards.length === 0) return null;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-3">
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
            {/* eslint-disable-next-line jsx-a11y/role-supports-aria-props */}
            <button
              type="button"
              role="tab"
              aria-selected={benefitSelection === "all"}
              aria-pressed={benefitSelection === "all"}
              onClick={() => setBenefitSelection("all")}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition-colors",
                benefitSelection === "all"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              All
            </button>
            {/* eslint-disable-next-line jsx-a11y/role-supports-aria-props */}
            <button
              type="button"
              role="tab"
              aria-selected={benefitSelection === "credits"}
              aria-pressed={benefitSelection === "credits"}
              onClick={() => setBenefitSelection("credits")}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition-colors",
                benefitSelection === "credits"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Credits Only
            </button>
            {/* eslint-disable-next-line jsx-a11y/role-supports-aria-props */}
            <button
              type="button"
              role="tab"
              aria-selected={benefitSelection === "benefits"}
              aria-pressed={benefitSelection === "benefits"}
              onClick={() => setBenefitSelection("benefits")}
              className={cn(
                "rounded-md px-2.5 py-1 font-medium transition-colors",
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
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-y border-border bg-muted/50 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3 min-w-[210px]">Card</th>
                <th className="px-3 py-3 text-right whitespace-nowrap">Annual Fee</th>
                <th className="px-4 py-3 min-w-[300px]">
                  {benefitSelection === "credits"
                    ? "Key Statement Credits"
                    : benefitSelection === "benefits"
                    ? "Key Card Benefits & Perks"
                    : "Credits & Benefits"}
                </th>
                <th className="px-4 py-3 min-w-[230px]">Key Earn Multipliers</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Used / Value &amp; Renewal</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {walletCards.map(({ userCard, card }) => {
                const { totalValue, usedValue, netUsed } = calculateCardStats(card);

                const cardCredits = card.benefits.filter((b) => b.type === "credit");
                const cardPerks = card.benefits.filter((b) => b.type !== "credit");

                return (
                  <tr
                    key={userCard.id}
                    className={cn(
                      "align-top transition-colors hover:bg-muted/30",
                      !userCard.isActive && "opacity-60"
                    )}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-2.5">
                        <CardArtwork card={card} size="sm" className="mt-0.5" />
                        <div className="min-w-0">
                          <Link
                            href={`/cards/${card.id}`}
                            className="font-semibold hover:underline"
                          >
                            {card.name}
                          </Link>
                          <div className="text-xs text-muted-foreground">
                            {card.pointsCurrencyName}
                          </div>
                          {!userCard.isActive && (
                            <Badge variant="outline" className="mt-1 text-[10px]">
                              Inactive
                            </Badge>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3 text-right font-mono font-semibold whitespace-nowrap">
                      {card.annualFee === 0 ? "$0" : formatCurrency(card.annualFee)}
                    </td>

                    <td className="px-4 py-3">
                      {benefitSelection === "credits" ? (
                        <div className="flex flex-wrap gap-1.5">
                          {cardCredits.slice(0, 6).map((b) => {
                            const isFull = b.annualValue > 0 && b.usedValue >= b.annualValue;
                            return (
                              <Badge
                                key={b.id}
                                variant={isFull ? "success" : "secondary"}
                                className="font-normal text-[11px]"
                                title={cleanBenefitDescription(b.description) || getBenefitAnnualLabel(b)}
                              >
                                {b.name}
                              </Badge>
                            );
                          })}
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
                          {cardPerks.slice(0, 6).map((b) => (
                            <Badge
                              key={b.id}
                              variant="outline"
                              className="font-normal text-[11px] bg-muted/40"
                              title={cleanBenefitDescription(b.description)}
                            >
                              {b.name}
                            </Badge>
                          ))}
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
                          {cardCredits.length > 0 && (
                            <div>
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Credits ({cardCredits.length})
                              </div>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {cardCredits.slice(0, 4).map((b) => {
                                  const isFull = b.annualValue > 0 && b.usedValue >= b.annualValue;
                                  return (
                                    <Badge
                                      key={b.id}
                                      variant={isFull ? "success" : "secondary"}
                                      className="font-normal text-[11px]"
                                      title={cleanBenefitDescription(b.description) || getBenefitAnnualLabel(b)}
                                    >
                                      {b.name}
                                    </Badge>
                                  );
                                })}
                                {cardCredits.length > 4 && (
                                  <Link href={`/cards/${card.id}`}>
                                    <Badge variant="outline" className="text-[10px]">
                                      +{cardCredits.length - 4} more
                                    </Badge>
                                  </Link>
                                )}
                              </div>
                            </div>
                          )}

                          {cardPerks.length > 0 && (
                            <div>
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                                Benefits ({cardPerks.length})
                              </div>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {cardPerks.slice(0, 4).map((b) => (
                                  <Badge
                                    key={b.id}
                                    variant="outline"
                                    className="font-normal text-[11px] bg-muted/40"
                                    title={cleanBenefitDescription(b.description)}
                                  >
                                    {b.name}
                                  </Badge>
                                ))}
                                {cardPerks.length > 4 && (
                                  <Link href={`/cards/${card.id}`}>
                                    <Badge variant="outline" className="text-[10px]">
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
                      <div className="flex flex-wrap gap-1">
                        {card.earnRates.map((rate) => (
                          <span
                            key={rate.id}
                            className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[11px]"
                          >
                            <span className="font-mono font-semibold">{rate.multiplier}x</span>
                            <span className="text-muted-foreground">{rate.categoryLabel}</span>
                          </span>
                        ))}
                      </div>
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
                            : "text-muted-foreground"
                        )}
                      >
                        Net: {netUsed >= 0 ? `+${formatCurrency(netUsed)}` : formatCurrency(netUsed)}
                      </div>
                      <div
                        className="mt-0.5 text-[11px] text-muted-foreground"
                        title={`Last Annual Payment / Card Open Date: ${formatDate(userCard.renewalDate)}`}
                      >
                        Renews {formatDate(getNextAnnualRefreshDate(userCard.renewalDate))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            <tfoot>
              <tr className="border-t border-border bg-muted/40 font-semibold">
                <td className="px-4 py-3">
                  Total ({walletCards.length} card{walletCards.length === 1 ? "" : "s"})
                </td>
                <td className="px-3 py-3 text-right font-mono">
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

