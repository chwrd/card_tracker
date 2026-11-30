"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CardArtwork } from "@/components/cards/card-artwork";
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
  isLightHexColor,
} from "@/lib/utils";
import type { CardWithDetails, UserCard } from "@/lib/types";
import { Calendar, ArrowUpRight, CheckCircle2 } from "lucide-react";

interface CreditCardTileProps {
  card: CardWithDetails;
  userCard?: UserCard;
  compact?: boolean;
  actions?: React.ReactNode;
  showEarnRates?: boolean;
  showPerksCount?: boolean;
  referenceDate?: Date;
}

export function CreditCardTile({
  card,
  userCard,
  compact = false,
  actions,
  showEarnRates = true,
  showPerksCount = true,
  referenceDate,
}: CreditCardTileProps) {
  const now = referenceDate ?? new Date();
  const currentYear = now.getFullYear();
  const activeBenefits = card.benefits.filter((b) => !isBenefitEnded(b, now));
  const credits = activeBenefits.filter((b) => b.type === "credit");
  const perks = activeBenefits.filter((b) => b.type !== "credit");
  const totalCreditValue = credits.reduce((sum, b) => sum + getBenefitPerceivedValue(b), 0);
  const faceCreditValue = credits.reduce((sum, b) => sum + b.annualValue, 0);
  const totalUsedValue = credits.reduce(
    (sum, b) => sum + calculateBenefitUsedValue(b, currentYear),
    0
  );
  const utilization =
    totalCreditValue > 0 ? Math.round((totalUsedValue / totalCreditValue) * 100) : 0;
  const hasCustomPerceived = faceCreditValue !== totalCreditValue;

  const netValue = totalUsedValue - card.annualFee;
  const potentialNet = totalCreditValue - card.annualFee;
  const showBreakEven = (totalCreditValue > 0 || credits.length > 0) && card.annualFee > 0;
  const breakEvenLabel =
    netValue >= 0 ? `+${formatCurrency(netValue)} ahead` : formatCurrency(netValue);
  const breakEvenClassName = cn(
    "font-semibold shrink-0",
    netValue >= 0
      ? "text-emerald-600 dark:text-emerald-400"
      : potentialNet >= 0
      ? "text-amber-600 dark:text-amber-400"
      : "text-zinc-500"
  );
  const nextRefreshDate = userCard ? getNextAnnualRefreshDate(userCard.renewalDate) : null;
  const renewalDays = nextRefreshDate ? daysUntil(nextRefreshDate) : null;

  const topEarnRates = card.earnRates
    .filter((r) => r.multiplier > 1)
    .slice(0, 3);
  const isLight = isLightHexColor(card.color);

  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all hover:shadow-md">
      {/* Card Visual Header */}
      <Link
        href={`/cards/${card.id}`}
        className={cn(
          "relative flex flex-col justify-between p-4 transition-opacity hover:opacity-95",
          isLight ? "text-zinc-950" : "text-white"
        )}
        style={{
          background: getCardSurfaceGradient(card.color),
          minHeight: compact ? "116px" : "136px",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={cn(
                "truncate text-xs font-medium uppercase tracking-wider",
                isLight ? "text-zinc-800" : "text-white/80"
              )}
            >
              {getIssuerLabel(card.issuer)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={cn(
                "rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-sm",
                isLight ? "bg-black/10 text-zinc-900" : "bg-white/15 text-white"
              )}
            >
              {card.network}
            </span>
            <ArrowUpRight
              className={cn(
                "h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100",
                isLight ? "text-zinc-800" : "text-white/75"
              )}
            />
          </div>
        </div>

        <div className={cn("flex items-center justify-center", compact ? "my-3.5" : "my-4")}>
          <CardArtwork
            card={card}
            size="sm"
            className={cn(
              "transition-transform duration-300 group-hover:scale-[1.03]",
              compact ? "w-56 sm:w-60" : "w-64 sm:w-72"
            )}
          />
        </div>

        <div>
          <h3
            className={cn(
              "text-base font-semibold leading-snug tracking-tight line-clamp-1",
              isLight ? "text-zinc-950" : "text-white"
            )}
          >
            {card.name}
          </h3>
          <div
            className={cn(
              "mt-1 flex items-center justify-between text-xs",
              isLight ? "text-zinc-800" : "text-white/85"
            )}
          >
            <span className="truncate">{card.pointsCurrencyName}</span>
            <span className="font-mono font-semibold shrink-0">
              {card.annualFee === 0 ? "No AF" : `${formatCurrency(card.annualFee)}/yr`}
            </span>
          </div>
        </div>
      </Link>

      {/* Card Body */}
      <div className={cn("flex flex-1 flex-col justify-between p-4", compact ? "gap-2.5" : "gap-3")}>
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

        {/* Credit utilization & break-even */}
        {totalCreditValue > 0 || credits.length > 0 ? (
          <div className="space-y-1.5">
            <div
              className="flex items-center justify-between text-xs"
              title={
                hasCustomPerceived
                  ? `Perceived credit value: ${formatCurrency(totalCreditValue)} (Face value: ${formatCurrency(faceCreditValue)})`
                  : undefined
              }
            >
              <span className="text-muted-foreground">Credits Used</span>
              <span className="font-medium">
                {formatCurrency(totalUsedValue)} / {formatCurrency(totalCreditValue)}{" "}
                <span className="text-muted-foreground">({utilization}%)</span>
              </span>
            </div>
            <Progress value={totalUsedValue} max={Math.max(1, totalCreditValue)} />
            {!compact && hasCustomPerceived && (
              <div className="text-[11px] text-muted-foreground">
                Face value: {formatCurrency(faceCreditValue)}
              </div>
            )}
            {!compact && showBreakEven && (
              <div className="flex items-center justify-between pt-0.5 text-[11px]">
                <span className="text-muted-foreground">Break-even (credits vs AF)</span>
                <span className={breakEvenClassName}>{breakEvenLabel}</span>
              </div>
            )}
            {!compact && showPerksCount && perks.length > 0 && (
              <div className="text-[11px] text-muted-foreground pt-0.5">
                + {perks.length} card benefit{perks.length === 1 ? "" : "s"} &amp; perk{perks.length === 1 ? "" : "s"}
              </div>
            )}
          </div>
        ) : (
          (card.annualFee === 0 || showPerksCount) && (
            <div className="text-xs text-muted-foreground">
              {card.annualFee === 0 ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  $0 annual fee — pure earn card
                </span>
              ) : (
                <span>{perks.length} benefits &amp; perks tracked</span>
              )}
            </div>
          )
        )}

        {/* Renewal date & actions */}
        {(userCard || actions) && (
          <div className="flex items-center justify-between gap-2 border-t border-border pt-3 text-xs">
            {userCard && nextRefreshDate ? (
              <div
                className="flex items-center gap-1.5 text-muted-foreground min-w-0"
                title={`Last Annual Payment / Card Open Date: ${formatDate(userCard.renewalDate)} • Next Annual Refresh: ${formatDate(nextRefreshDate)}`}
              >
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Renews {formatDate(nextRefreshDate)}</span>
                {renewalDays !== null && renewalDays <= 45 && (
                  <Badge variant={renewalDays <= 14 ? "warning" : "secondary"} className="px-1.5 py-0 text-[10px]">
                    {renewalDays}d
                  </Badge>
                )}
              </div>
            ) : (
              <span />
            )}
            {((compact && showBreakEven && userCard && nextRefreshDate) || actions) && (
              <div className="flex items-center gap-1.5 shrink-0">
                {compact && showBreakEven && userCard && nextRefreshDate && (
                  <span
                    className={cn("text-[11px]", breakEvenClassName)}
                    title={`Break-even (credits vs AF): ${breakEvenLabel}`}
                  >
                    {breakEvenLabel}
                  </span>
                )}
                {actions}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

