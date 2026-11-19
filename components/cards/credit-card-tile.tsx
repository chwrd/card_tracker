"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CardArtwork } from "@/components/cards/card-artwork";
import {
  cn,
  daysUntil,
  formatCurrency,
  formatDate,
  getCardSurfaceGradient,
  getIssuerLabel,
  getNextAnnualRefreshDate,
  isLightHexColor,
} from "@/lib/utils";
import type { CardWithDetails, UserCard } from "@/lib/types";
import { Calendar, ArrowUpRight, CheckCircle2 } from "lucide-react";

interface CreditCardTileProps {
  card: CardWithDetails;
  userCard?: UserCard;
  compact?: boolean;
  actions?: React.ReactNode;
}

export function CreditCardTile({
  card,
  userCard,
  compact = false,
  actions,
}: CreditCardTileProps) {
  const credits = card.benefits.filter((b) => b.type === "credit");
  const perks = card.benefits.filter((b) => b.type !== "credit");
  const totalCreditValue = credits.reduce((sum, b) => sum + b.annualValue, 0);
  const totalUsedValue = credits.reduce((sum, b) => sum + Math.min(b.usedValue, b.annualValue), 0);
  const utilization = totalCreditValue > 0 ? Math.round((totalUsedValue / totalCreditValue) * 100) : 0;

  const netValue = totalUsedValue - card.annualFee;
  const potentialNet = totalCreditValue - card.annualFee;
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
            {!card.imageUrl && (
              <span className="text-xl leading-none" aria-hidden>
                {card.iconEmoji}
              </span>
            )}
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

        {card.imageUrl && (
          <div className={cn("flex items-center justify-center", compact ? "my-3.5" : "my-4")}>
            <CardArtwork
              card={card}
              size="lg"
              className={cn(
                "transition-transform duration-300 group-hover:scale-[1.03]",
                compact ? "w-56 sm:w-60" : "w-64 sm:w-72"
              )}
            />
          </div>
        )}

        <div className={card.imageUrl ? undefined : "mt-4"}>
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
      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        {/* Top earn rates */}
        {topEarnRates.length > 0 && (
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
        {totalCreditValue > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Credits Used</span>
              <span className="font-medium">
                {formatCurrency(totalUsedValue)} / {formatCurrency(totalCreditValue)}{" "}
                <span className="text-muted-foreground">({utilization}%)</span>
              </span>
            </div>
            <Progress value={totalUsedValue} max={totalCreditValue} />
            {card.annualFee > 0 && (
              <div className="flex items-center justify-between pt-0.5 text-[11px]">
                <span className="text-muted-foreground">Break-even (credits vs AF)</span>
                <span
                  className={cn(
                    "font-semibold",
                    netValue >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : potentialNet >= 0
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-zinc-500"
                  )}
                >
                  {netValue >= 0 ? `+${formatCurrency(netValue)} ahead` : `${formatCurrency(netValue)}`}
                </span>
              </div>
            )}
            {perks.length > 0 && (
              <div className="text-[11px] text-muted-foreground pt-0.5">
                + {perks.length} card benefit{perks.length === 1 ? "" : "s"} &amp; perk{perks.length === 1 ? "" : "s"}
              </div>
            )}
          </div>
        ) : (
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
            {actions && <div className="flex items-center gap-1.5 shrink-0">{actions}</div>}
          </div>
        )}
      </div>
    </div>
  );
}

