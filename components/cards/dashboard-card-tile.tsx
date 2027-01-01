"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CardArtwork } from "@/components/cards/card-artwork";
import { useValuationsSettings } from "@/lib/hooks/use-tracker-data";
import {
  calculateCardCreditStats,
  cn,
  formatCurrency,
  formatSignedCurrency,
  getCardSurfaceGradient,
  getEffectiveAnnualFee,
  getIssuerLabel,
} from "@/lib/utils";
import type { CardWithDetails, UserCard } from "@/lib/types";

interface DashboardCardTileProps {
  card: CardWithDetails;
  userCard?: UserCard;
  referenceDate?: Date;
}

export function DashboardCardTile({
  card,
  userCard,
  referenceDate,
}: DashboardCardTileProps) {
  const { creditRecoveryPeriod } = useValuationsSettings();
  const now = referenceDate ?? new Date();
  const isFeeWaived = Boolean(userCard?.annualFeeWaived && card.annualFee > 0);
  const effectiveFee = getEffectiveAnnualFee(card, userCard);
  const stats = calculateCardCreditStats(
    card,
    now,
    userCard?.renewalDate,
    userCard?.annualFeeWaived,
    creditRecoveryPeriod
  );
  const credits = stats.activeCredits;
  const totalCreditValue = stats.totalCreditValue;
  const faceCreditValue = stats.faceCreditValue;
  const totalUsedValue = stats.totalUsedValue;

  const hasCredits = totalCreditValue > 0 || credits.length > 0;
  const utilizationDisplay = stats.utilizationDisplay;
  const hasCustomPerceived = stats.hasCustomPerceived;

  const netValue = stats.netUsed;
  const breakEvenVariant = netValue >= 0 ? "success" : "warning";
  const formattedNet = `${formatSignedCurrency(netValue)} net`;
  const breakEvenLabel =
    effectiveFee === 0 && totalCreditValue === 0 ? "No AF" : formattedNet;

  return (
    <div
      data-user-card-id={userCard?.id}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-default bg-surface shadow-sm transition-all hover:border-border-strong hover:shadow-md"
    >
      {/* Card Visual Header (My Cards gradient + scrim, artwork only) */}
      <Link
        href={`/cards/${card.id}`}
        className="relative isolate flex items-center justify-center px-5 py-4 transition-opacity [transform:translateZ(0)] hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-3 sm:py-5 lg:py-3 xl:py-5"
        style={{
          background: getCardSurfaceGradient(card.color),
        }}
        aria-label={`View ${card.name} details`}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/35 via-white/10 to-white/5 dark:from-black/55 dark:via-black/15 dark:to-black/70"
          aria-hidden="true"
        />
        <div className="relative z-10 flex w-full items-center justify-center sm:w-auto">
          <CardArtwork
            card={card}
            size="lg"
            className="w-full max-w-[264px] rounded-xl ring-1 ring-white/10 transition-transform duration-300 [backface-visibility:hidden] group-hover:scale-[1.03] sm:w-60 sm:max-w-full"
          />
        </div>
      </Link>

      {/* Card Body: Title + Issuer/Fee + Break-Even Badge + Credits Used */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              href={`/cards/${card.id}`}
              className="block truncate rounded-sm text-sm font-semibold text-foreground transition-colors hover:text-emerald focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              title={card.name}
            >
              {card.name}
            </Link>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {getIssuerLabel(card.issuer)} &bull;{" "}
              <span className="tabular-nums">
                {isFeeWaived
                  ? "$0 (Waived)"
                  : effectiveFee === 0
                    ? "No AF"
                    : `${formatCurrency(effectiveFee)}/yr`}
              </span>
            </p>
          </div>

          <Badge
            variant={breakEvenVariant}
            className="shrink-0 text-[11px] tabular-nums"
            title={
              effectiveFee === 0 && totalCreditValue === 0
                ? isFeeWaived
                  ? "Annual fee waived"
                  : "No annual fee"
                : `Break-even net value (credits used minus annual fee): ${breakEvenLabel}`
            }
          >
            {breakEvenLabel}
          </Badge>
        </div>

        {/* Bottom Footer: Uniform-height Credits Used + Progress Bar */}
        <div className="mt-auto space-y-1.5 pt-1">
          <div
            className="flex items-center justify-between gap-2 text-xs"
            title={
              hasCustomPerceived
                ? `Perceived credit value: ${formatCurrency(totalCreditValue)} (Face value: ${formatCurrency(faceCreditValue)})`
                : undefined
            }
          >
            <span
              className={cn(
                hasCredits ? "text-muted-foreground" : "text-muted-foreground/80"
              )}
            >
              {hasCredits ? "Credits Used" : "$0 statement credits"}
            </span>
            <span
              className={cn(
                "font-medium tabular-nums",
                hasCredits ? "text-foreground" : "text-muted-foreground/80"
              )}
            >
              {hasCredits ? (
                <>
                  {formatCurrency(totalUsedValue)} /{" "}
                  {formatCurrency(totalCreditValue)}{" "}
                  <span className="text-muted-foreground">({utilizationDisplay})</span>
                </>
              ) : (
                "0%"
              )}
            </span>
          </div>
          <Progress
            value={hasCredits ? totalUsedValue : 0}
            max={hasCredits ? Math.max(1, totalCreditValue) : 1}
            className={hasCredits ? undefined : "opacity-45"}
            indicatorClassName={hasCredits && totalUsedValue > 0 ? "min-w-1.5" : undefined}
          />
        </div>
      </div>
    </div>
  );
}
