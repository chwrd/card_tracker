"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  cn,
  daysUntil,
  formatCurrency,
  formatDate,
  getIssuerLabel,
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
  const creditBenefits = card.benefits.filter((b) => b.annualValue > 0);
  const totalBenefitValue = creditBenefits.reduce((sum, b) => sum + b.annualValue, 0);
  const totalUsedValue = creditBenefits.reduce((sum, b) => sum + Math.min(b.usedValue, b.annualValue), 0);
  const utilization = totalBenefitValue > 0 ? Math.round((totalUsedValue / totalBenefitValue) * 100) : 0;

  const netValue = totalUsedValue - card.annualFee;
  const potentialNet = totalBenefitValue - card.annualFee;
  const renewalDays = userCard ? daysUntil(userCard.renewalDate) : null;

  const topEarnRates = card.earnRates
    .filter((r) => r.multiplier > 1)
    .slice(0, 3);

  return (
    <div className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all hover:shadow-md">
      {/* Card Visual Header */}
      <Link
        href={`/cards/${card.id}`}
        className="relative flex flex-col justify-between p-4 text-white transition-opacity hover:opacity-95"
        style={{
          background: `linear-gradient(135deg, ${card.color} 0%, ${card.color}dd 65%, #09090b 125%)`,
          minHeight: compact ? "116px" : "136px",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xl leading-none" aria-hidden>
              {card.iconEmoji}
            </span>
            <span className="truncate text-xs font-medium uppercase tracking-wider text-white/80">
              {getIssuerLabel(card.issuer)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-sm">
              {card.network}
            </span>
            <ArrowUpRight className="h-4 w-4 text-white/75 opacity-0 transition-opacity group-hover:opacity-100" />
          </div>
        </div>

        <div className="mt-4">
          <h3 className="text-base font-semibold leading-snug tracking-tight text-white line-clamp-1">
            {card.name}
          </h3>
          <div className="mt-1 flex items-center justify-between text-xs text-white/85">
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

        {/* Benefit utilization & break-even */}
        {totalBenefitValue > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Credits / Perks Used</span>
              <span className="font-medium">
                {formatCurrency(totalUsedValue)} / {formatCurrency(totalBenefitValue)}{" "}
                <span className="text-muted-foreground">({utilization}%)</span>
              </span>
            </div>
            <Progress value={totalUsedValue} max={totalBenefitValue} />
            {card.annualFee > 0 && (
              <div className="flex items-center justify-between pt-0.5 text-[11px]">
                <span className="text-muted-foreground">Break-even (used vs AF)</span>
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
          </div>
        ) : (
          <div className="text-xs text-muted-foreground">
            {card.annualFee === 0 ? (
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                $0 annual fee — pure earn card
              </span>
            ) : (
              <span>{card.benefits.length} perks tracked</span>
            )}
          </div>
        )}

        {/* Renewal date & actions */}
        {(userCard || actions) && (
          <div className="flex items-center justify-between gap-2 border-t border-border pt-3 text-xs">
            {userCard ? (
              <div className="flex items-center gap-1.5 text-muted-foreground min-w-0">
                <Calendar className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Renews {formatDate(userCard.renewalDate)}</span>
                {renewalDays !== null && renewalDays <= 45 && renewalDays >= 0 && (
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

