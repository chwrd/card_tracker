"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CardArtwork } from "@/components/cards/card-artwork";
import { FeeBreakEvenBar } from "@/components/cards/fee-break-even-bar";
import { useValuationsSettings } from "@/lib/hooks/use-tracker-data";
import { calculateCardBreakEven, type BreakEvenResult } from "@/lib/break-even";
import {
  calculateCardCreditStats,
  cn,
  daysUntil,
  formatCurrency,
  formatDate,
  getCardSurfaceGradient,
  getEffectiveAnnualFee,
  getIssuerLabel,
  getNextAnnualRefreshDate,
  isBenefitEnded,
  isBenefitHidden,
  isLightHexColor,
} from "@/lib/utils";
import type { CardWithDetails, EarnRate, UserCard } from "@/lib/types";
import { Calendar, ArrowUpRight } from "lucide-react";

function EarnRatePills({ rates }: { rates: EarnRate[] }) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mirrorRef = React.useRef<HTMLDivElement>(null);
  const ratesKey = React.useMemo(
    () => rates.map((r) => `${r.id}:${r.multiplier}:${r.categoryLabel}`).join("|"),
    [rates]
  );

  const [visibleCount, setVisibleCount] = React.useState(rates.length);
  const [prevRatesKey, setPrevRatesKey] = React.useState(ratesKey);
  if (prevRatesKey !== ratesKey) {
    setPrevRatesKey(ratesKey);
    setVisibleCount(rates.length);
  }

  React.useEffect(() => {
    const container = containerRef.current;
    const mirror = mirrorRef.current;
    if (!container || !mirror || rates.length === 0) return;

    const measure = () => {
      const children = Array.from(mirror.children) as HTMLElement[];
      const pillNodes = children.slice(0, rates.length);
      const ellipsisNode = children[rates.length];
      if (pillNodes.length === 0) return;

      const containerWidth = mirror.clientWidth;
      if (containerWidth <= 0) return;

      const firstRowTop = pillNodes[0].offsetTop;
      let secondRowTop: number | null = null;
      let firstOverflowIndex = rates.length;

      for (let i = 0; i < pillNodes.length; i++) {
        const top = pillNodes[i].offsetTop;
        if (top <= firstRowTop + 2) continue;
        if (secondRowTop === null) {
          secondRowTop = top;
        } else if (top > secondRowTop + 2) {
          firstOverflowIndex = i;
          break;
        }
      }

      if (firstOverflowIndex === rates.length) {
        setVisibleCount((prev) => (prev === rates.length ? prev : rates.length));
        return;
      }

      const gapPx = 6;
      const ellipsisWidth = ellipsisNode?.offsetWidth ?? 24;
      let nextCount = firstOverflowIndex;

      while (nextCount > 1) {
        const lastPill = pillNodes[nextCount - 1];
        const onSecondRow = secondRowTop !== null && lastPill.offsetTop > firstRowTop + 2;
        if (!onSecondRow) break;
        if (
          lastPill.offsetLeft + lastPill.offsetWidth + gapPx + ellipsisWidth <=
          containerWidth + 1
        ) {
          break;
        }
        nextCount--;
      }

      setVisibleCount((prev) => (prev === nextCount ? prev : nextCount));
    };

    const observer = new ResizeObserver(() => {
      measure();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [rates.length, ratesKey]);

  const displayedRates = rates.slice(0, visibleCount);
  const hiddenRates = rates.slice(visibleCount);

  return (
    <div ref={containerRef} className="relative min-h-[46px] max-h-[46px] overflow-hidden">
      {/* Invisible full list mirror to measure exact 2-row pill fit on any width */}
      <div
        ref={mirrorRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute inset-x-0 top-0 flex flex-wrap content-start gap-1.5"
      >
        {rates.map((rate) => (
          <span
            key={rate.id}
            className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11px] leading-4 font-medium"
          >
            <span className="font-semibold">{rate.multiplier}x</span>
            <span className="max-w-[110px] truncate">{rate.categoryLabel}</span>
          </span>
        ))}
        <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-[11px] leading-4 font-medium">
          ...
        </span>
      </div>

      <div className="flex flex-wrap content-start gap-1.5">
        {displayedRates.map((rate) => (
          <span
            key={rate.id}
            className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[11px] leading-4 font-medium text-foreground"
          >
            <span className="font-semibold">{rate.multiplier}x</span>
            <span className="max-w-[110px] truncate text-muted-foreground">
              {rate.categoryLabel}
            </span>
          </span>
        ))}
        {hiddenRates.length > 0 && (
          <span
            className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-[11px] leading-4 font-medium text-muted-foreground"
            title={hiddenRates.map((r) => `${r.multiplier}x ${r.categoryLabel}`).join(" • ")}
            aria-label={`${hiddenRates.length} more earn ${hiddenRates.length === 1 ? "rate" : "rates"}`}
          >
            ...
          </span>
        )}
      </div>
    </div>
  );
}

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
  showPerksCount = false,
  showCreditsUsed = true,
  referenceDate,
  breakEven,
}: CreditCardTileProps) {
  const { creditRecoveryPeriod } = useValuationsSettings();
  const now = referenceDate ?? new Date();
  const activeBenefits = card.benefits.filter(
    (b) => !isBenefitHidden(b) && !isBenefitEnded(b, now)
  );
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
  const perks = activeBenefits.filter((b) => b.type !== "credit");
  const totalCreditValue = stats.totalCreditValue;
  const faceCreditValue = stats.faceCreditValue;
  const totalUsedValue = stats.totalUsedValue;
  const utilizationDisplay = stats.utilizationDisplay;
  const hasCustomPerceived = stats.hasCustomPerceived;
  const isLightCard = isLightHexColor(card.color);

  const resolvedBreakEven =
    breakEven ??
    calculateCardBreakEven({
      card,
      mode: "credits-only",
      referenceDate: now,
      renewalDate: userCard?.renewalDate,
      annualFeeWaived: userCard?.annualFeeWaived,
      creditRecoveryPeriod,
    });
  const nextRefreshDate = userCard ? getNextAnnualRefreshDate(userCard.renewalDate, now) : null;
  const renewalDays = nextRefreshDate ? daysUntil(nextRefreshDate, now) : null;

  const topEarnRates = card.earnRates
    .filter((r) => r.multiplier > 1)
    .slice()
    .sort((a, b) => b.multiplier - a.multiplier);

  return (
    <div className="group flex h-full flex-col overflow-hidden rounded-xl border border-default bg-surface shadow-sm transition-all hover:shadow-md motion-reduce:transition-none">
      {/* Card Visual Header */}
      <Link
        href={`/cards/${card.id}`}
        className="relative isolate flex flex-col justify-between p-3 text-white transition-opacity [transform:translateZ(0)] hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        style={{
          background: getCardSurfaceGradient(card.color),
        }}
      >
        <div
          className={cn(
            "pointer-events-none absolute inset-0 bg-gradient-to-b",
            isLightCard
              ? "from-black/60 via-black/35 to-black/75"
              : "from-black/35 via-transparent to-black/55 dark:from-black/55 dark:via-black/15 dark:to-black/70"
          )}
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate text-xs font-medium uppercase tracking-wider text-white/90">
              {getIssuerLabel(card.issuer)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="rounded border border-white/15 bg-black/50 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white">
              {card.network}
            </span>
            <ArrowUpRight className="h-4 w-4 text-white/85 opacity-60 transition-opacity sm:opacity-0 sm:group-hover:opacity-100" />
          </div>
        </div>

        <div className="relative z-10 my-2 flex items-center justify-center">
          <CardArtwork
            card={card}
            size="lg"
            className="w-56 sm:w-60 max-w-full rounded-xl ring-1 ring-white/10 transition-transform duration-300 [backface-visibility:hidden] group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        </div>

        <div className="relative z-10">
          <h3 className="text-base font-semibold leading-snug tracking-tight text-white line-clamp-1">
            {card.name}
          </h3>
          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-white/90">
            <span className="truncate">{card.pointsCurrencyName}</span>
            <span className="font-semibold shrink-0 tabular-nums">
              {isFeeWaived
                ? "$0 (Waived)"
                : effectiveFee === 0
                  ? "No AF"
                  : `${formatCurrency(effectiveFee)}/yr`}
            </span>
          </div>
        </div>
      </Link>

      {/* Card Body */}
      <div
        className={cn(
          "flex flex-1 flex-col justify-start",
          !showCreditsUsed && compact ? "px-3 py-2" : "p-3",
          compact ? "gap-2" : "gap-2.5"
        )}
      >
        {/* Top earn rates capped to max 2 rows with ellipsis truncation (hidden in compact mode or when showEarnRates is false) */}
        {showEarnRates && !compact && <EarnRatePills rates={topEarnRates} />}

        {/* Break-even & perks summary */}
        {showCreditsUsed &&
          (!compact || breakEven ? (
            <div className="space-y-1.5">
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
            <div className="space-y-1.5">
              {totalCreditValue > 0 || credits.length > 0 ? (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Credits Used</span>
                    <span className="font-medium tabular-nums">
                      {formatCurrency(totalUsedValue)} / {formatCurrency(totalCreditValue)}{" "}
                      <span className="text-muted-foreground">({utilizationDisplay})</span>
                    </span>
                  </div>
                  <Progress
                    aria-label={`${card.name} credits used`}
                    value={totalUsedValue}
                    max={Math.max(1, totalCreditValue)}
                    indicatorClassName={totalUsedValue > 0 ? "min-w-1.5" : undefined}
                  />
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Statement Credits</span>
                    <span className="font-medium text-muted-foreground">$0 / $0</span>
                  </div>
                  <Progress aria-label={`${card.name} credits used`} value={0} max={1} />
                </>
              )}
            </div>
          ))}

        {/* Renewal date & actions */}
        {(userCard || actions) && (
          <div
            className={cn(
              "mt-auto flex flex-wrap items-center justify-between gap-2 text-xs",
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
              <div className="ml-auto flex items-center gap-1.5 shrink-0">
                {actions}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

