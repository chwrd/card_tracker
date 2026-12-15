"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CardArtwork } from "@/components/cards/card-artwork";
import {
  calculateBenefitUsedValue,
  cn,
  formatCurrency,
  getBenefitPerceivedValue,
  getCardSurfaceGradient,
  getIssuerLabel,
  isBenefitEnded,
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
  const now = referenceDate ?? new Date();
  const currentYear = now.getFullYear();

  const activeBenefits = card.benefits.filter((b) => !isBenefitEnded(b, now));
  const credits = activeBenefits.filter((b) => b.type === "credit");
  const totalCreditValue = credits.reduce(
    (sum, b) => sum + getBenefitPerceivedValue(b),
    0
  );
  const faceCreditValue = credits.reduce((sum, b) => sum + b.annualValue, 0);
  const totalUsedValue = credits.reduce(
    (sum, b) =>
      sum +
      Math.min(
        calculateBenefitUsedValue(b, currentYear),
        getBenefitPerceivedValue(b)
      ),
    0
  );

  const hasCredits = totalCreditValue > 0 || credits.length > 0;
  const utilization =
    totalCreditValue > 0
      ? Math.round((totalUsedValue / totalCreditValue) * 100)
      : 0;
  const utilizationDisplay =
    totalUsedValue > 0 && utilization === 0 ? "<1%" : `${utilization}%`;
  const hasCustomPerceived = faceCreditValue !== totalCreditValue;

  const netValue = totalUsedValue - card.annualFee;
  const breakEvenVariant = netValue >= 0 ? "success" : "warning";
  const formattedNet = `${netValue >= 0 ? "+" : ""}${formatCurrency(netValue)} net`;
  const breakEvenLabel =
    card.annualFee === 0 && totalCreditValue === 0 ? "No AF" : formattedNet;

  return (
    <div
      data-user-card-id={userCard?.id}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-default bg-surface shadow-sm transition-all hover:border-border-strong hover:shadow-md"
    >
      {/* Card Visual Header (My Cards gradient + scrim, artwork only) */}
      <Link
        href={`/cards/${card.id}`}
        className="relative flex items-center justify-center p-3 transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        style={{
          background: getCardSurfaceGradient(card.color),
        }}
        aria-label={`View ${card.name} details`}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/35 via-white/10 to-white/5 dark:from-black/55 dark:via-black/15 dark:to-black/70"
          aria-hidden="true"
        />
        <div className="relative z-10 flex items-center justify-center">
          <CardArtwork
            card={card}
            size="lg"
            className="w-56 sm:w-60 max-w-full rounded-xl ring-1 ring-white/10 transition-transform duration-300 group-hover:scale-[1.03]"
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
                {card.annualFee === 0
                  ? "No AF"
                  : `${formatCurrency(card.annualFee)}/yr`}
              </span>
            </p>
          </div>

          <Badge
            variant={breakEvenVariant}
            className="shrink-0 text-[11px] tabular-nums"
            title={
              card.annualFee === 0 && totalCreditValue === 0
                ? "No annual fee"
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
