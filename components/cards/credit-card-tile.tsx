"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CardArtwork } from "@/components/cards/card-artwork";
import { FeeBreakEvenBar } from "@/components/cards/fee-break-even-bar";
import { calculateCardBreakEven, type BreakEvenResult } from "@/lib/break-even";
import {
  calculateBenefitUsedValue,
  cn,
  daysUntil,
  formatCurrency,
  formatDate,
  getBenefitPerceivedValue,
  getCardSurfaceGradient,
  getIssuerLabel,
  getNextAnnualRefreshDate,
  isBenefitEnded,
} from "@/lib/utils";
import type { CardWithDetails, UserCard } from "@/lib/types";
import { Calendar, ArrowUpRight } from "lucide-react";

interface CreditCardTileProps {
  card: CardWithDetails;
  userCard?: UserCard;
  compact?: boolean;
  actions?: React.ReactNode;
  showEarnRates?: boolean;
  showPerksCount?: boolean;
  showCreditsUsed?: boolean;
  referenceDate?: Date;
  breakEven?: BreakEvenResult;
}

export function CreditCardTile({
  card,
  userCard,
  compact = false,
  actions,
  showEarnRates = true,
  showPerksCount = true,
  showCreditsUsed = true,
  referenceDate,
  breakEven,
}: CreditCardTileProps) {
  const now = referenceDate ?? new Date();
  const currentYear = now.getFullYear();
  const activeBenefits = card.benefits.filter((b) => !isBenefitEnded(b, now));
  const credits = activeBenefits.filter((b) => b.type === "credit");
  const perks = activeBenefits.filter((b) => b.type !== "credit");
  const totalCreditValue = credits.reduce((sum, b) => sum + getBenefitPerceivedValue(b), 0);
  const faceCreditValue = credits.reduce((sum, b) => sum + b.annualValue, 0);
  const totalUsedValue = credits.reduce(
    (sum, b) =>
      sum +
      Math.min(calculateBenefitUsedValue(b, currentYear), getBenefitPerceivedValue(b)),
    0
  );
  const utilization =
    totalCreditValue > 0 ? Math.round((totalUsedValue / totalCreditValue) * 100) : 0;
  const hasCustomPerceived = faceCreditValue !== totalCreditValue;

  const resolvedBreakEven =
    breakEven ??
    calculateCardBreakEven({
      card,
      mode: "credits-only",
      referenceDate: now,
    });
  const nextRefreshDate = userCard ? getNextAnnualRefreshDate(userCard.renewalDate, now) : null;
  const renewalDays = nextRefreshDate ? daysUntil(nextRefreshDate, now) : null;

  const topEarnRates = card.earnRates
    .filter((r) => r.multiplier > 1)
    .slice()
    .sort((a, b) => b.multiplier - a.multiplier)
    .slice(0, 3);

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-xl border border-default bg-surface shadow-sm transition-all hover:shadow-md">
      {/* Card Visual Header */}
      <Link
        href={`/cards/${card.id}`}
        className="relative flex flex-col justify-between p-3 text-white transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        style={{
          background: getCardSurfaceGradient(card.color),
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-black/35 dark:from-black/55 dark:via-black/15 dark:to-black/70"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate text-xs font-medium uppercase tracking-wider text-white/90">
              {getIssuerLabel(card.issuer)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="rounded border border-white/15 bg-black/35 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white backdrop-blur-sm">
              {card.network}
            </span>
            <ArrowUpRight className="h-4 w-4 text-white/85 opacity-60 transition-opacity sm:opacity-0 sm:group-hover:opacity-100" />
          </div>
        </div>

        <div className="relative z-10 my-2 flex items-center justify-center">
          <CardArtwork
            card={card}
            size="sm"
            className="w-56 sm:w-60 max-w-full transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>

        <div className="relative z-10">
          <h3 className="text-base font-semibold leading-snug tracking-tight text-white line-clamp-1">
            {card.name}
          </h3>
          <div className="mt-1 flex items-center justify-between text-xs text-white/85">
            <span className="truncate">{card.pointsCurrencyName}</span>
            <span className="font-semibold shrink-0">
              {card.annualFee === 0 ? "No AF" : `${formatCurrency(card.annualFee)}/yr`}
            </span>
          </div>
        </div>
      </Link>

      {/* Card Body */}
      <div
        className={cn(
          "flex flex-1 flex-col",
          !showCreditsUsed && compact ? "justify-start px-3 py-2" : "justify-between p-3",
          compact ? "gap-2" : "gap-2.5"
        )}
      >
        {/* Top earn rates (hidden in compact mode or when showEarnRates is false) */}
        {showEarnRates && !compact && topEarnRates.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {topEarnRates.map((rate) => (
              <span
                key={rate.id}
                className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground"
              >
                <span className="font-semibold">{rate.multiplier}x</span>
                <span className="text-muted-foreground truncate max-w-[110px]">
                  {rate.categoryLabel}
                </span>
              </span>
            ))}
          </div>
        )}

        {/* Break-even & perks summary */}
        {showCreditsUsed &&
          (!compact || breakEven ? (
            <div className="mt-auto space-y-1.5">
              <FeeBreakEvenBar result={resolvedBreakEven} variant="compact" />
              {!compact && hasCustomPerceived && (totalCreditValue > 0 || credits.length > 0) && (
                <div className="text-[11px] text-muted-foreground">
                  Perceived credits: {formatCurrency(totalCreditValue)} ({formatCurrency(faceCreditValue)} face)
                </div>
              )}
              {!compact && showPerksCount && perks.length > 0 && (
                <div className="text-[11px] text-muted-foreground pt-0.5">
                  + {perks.length} card benefit{perks.length === 1 ? "" : "s"} &amp; perk{perks.length === 1 ? "" : "s"}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-auto space-y-1.5">
              {totalCreditValue > 0 || credits.length > 0 ? (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Credits Used</span>
                    <span className="font-medium">
                      {formatCurrency(totalUsedValue)} / {formatCurrency(totalCreditValue)}{" "}
                      <span className="text-muted-foreground">({utilization}%)</span>
                    </span>
                  </div>
                  <Progress value={totalUsedValue} max={Math.max(1, totalCreditValue)} />
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Statement Credits</span>
                    <span className="font-medium text-muted-foreground">$0 / $0</span>
                  </div>
                  <Progress value={0} max={1} />
                </>
              )}
            </div>
          ))}

        {/* Renewal date & actions */}
        {(userCard || actions) && (
          <div
            className={cn(
              "flex flex-wrap items-center justify-between gap-2 text-xs",
              showCreditsUsed && "border-t border-border pt-2.5"
            )}
          >
            {userCard && nextRefreshDate ? (
              <div
                className="flex items-center gap-1.5 text-muted-foreground min-w-0"
                title={`Last Annual Payment / Card Open Date: ${formatDate(userCard.renewalDate)} • Next Annual Refresh: ${formatDate(nextRefreshDate)}`}
              >
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Renews {formatDate(nextRefreshDate)}</span>
                {renewalDays !== null && renewalDays <= 45 && (
                  <Badge
                    variant={
                      renewalDays <= 0
                        ? "destructive"
                        : renewalDays <= 30
                          ? "warning"
                          : "secondary"
                    }
                    className="px-1.5 py-0 text-[11px]"
                  >
                    {renewalDays === 0 ? "Today" : `${renewalDays}d`}
                  </Badge>
                )}
              </div>
            ) : (
              <span />
            )}
            {actions && (
              <div className="flex items-center gap-1.5 shrink-0">
                {actions}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

