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
  const hasCustomPerceived = faceCreditValue !== totalCreditValue;

  const netValue = totalUsedValue - card.annualFee;
  const breakEvenVariant = netValue >= 0 ? "success" : "warning";
  const breakEvenLabel =
    card.annualFee === 0 && totalCreditValue === 0
      ? "No AF"
      : netValue >= 0
        ? `+${formatCurrency(netValue)}`
        : formatCurrency(netValue);

  return (
    <div
      data-user-card-id={userCard?.id}
      className="group flex h-full flex-col justify-between gap-3.5 rounded-xl border border-default bg-surface p-4 shadow-sm transition-colors hover:border-border-strong"
    >
      {/* Top Header: Artwork + Title + Issuer/Fee + Break-Even Badge */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={`/cards/${card.id}`}
            className="shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            aria-label={`View ${card.name} details`}
          >
            <CardArtwork
              card={card}
              size="sm"
              className="transition-transform duration-200 group-hover:scale-[1.03]"
            />
          </Link>
          <div className="min-w-0">
            <Link
              href={`/cards/${card.id}`}
              className="block truncate text-sm font-semibold text-foreground transition-colors hover:text-emerald focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-sm"
              title={card.name}
            >
              {card.name}
            </Link>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {getIssuerLabel(card.issuer)} &bull;{" "}
              {card.annualFee === 0
                ? "No AF"
                : `${formatCurrency(card.annualFee)}/yr`}
            </p>
          </div>
        </div>

        <Badge
          variant={breakEvenVariant}
          className="shrink-0 text-[11px]"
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
              "font-medium",
              hasCredits ? "text-foreground" : "text-muted-foreground/80"
            )}
          >
            {hasCredits ? (
              <>
                {formatCurrency(totalUsedValue)} /{" "}
                {formatCurrency(totalCreditValue)}{" "}
                <span className="text-muted-foreground">({utilization}%)</span>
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
        />
      </div>
    </div>
  );
}
