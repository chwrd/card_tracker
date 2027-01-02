"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CardArtwork } from "@/components/cards/card-artwork";
import { useDatabaseActions, useSyncMetadata } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import {
  calculateBenefitUsedValue,
  cleanBenefitDescription,
  cn,
  countBenefitCompletedMonths,
  countBenefitCompletedQuarters,
  formatCurrency,
  formatDate,
  formatDaysCountdown,
  getBenefitAnnualLabel,
  getBenefitFrequencyBadgeLabel,
  getBenefitMonthlyValue,
  getBenefitPerceivedValue,
  getBenefitQuarterlyValue,
  getBenefitRawAnnualValueUsed,
  getBenefitSemiAnnualHalfValue,
  getBenefitTermResetInfo,
  getFourYearRedeemedYears,
  getNextResetDate,
  getQuarterIndexFromMonth,
  getSemiAnnualCompletionTargetRaw,
  hasCustomPerceivedValue,
  isAnnualCredit,
  isBenefitCompleteForPeriod,
  isTrustedTravelerCredit,
  isYearTrackedCredit,
  MONTH_NAMES,
  parseLocalDate,
  QUARTER_DEFINITIONS,
  resolveBenefitUsageYear,
} from "@/lib/utils";
import type { Benefit, CreditCard, UserCard } from "@/lib/types";
import { Check, Eye, EyeOff, Pencil, Trash2 } from "lucide-react";

export interface BenefitTrackerCardProps {
  benefit: Benefit;
  card: CreditCard;
  userCard?: UserCard | null;
  year?: number;
  month?: number; // 0-indexed month (0-11)
  referenceDate?: Date;
  linkCard?: boolean;
  disabled?: boolean;
  className?: string;
  onEdit?: (benefit: Benefit) => void;
  onDelete?: (benefit: Benefit) => void;
  onHide?: (benefit: Benefit) => void;
  onUnhide?: (benefit: Benefit) => void;
  onComplete?: (benefit: Benefit) => void;
  onClear?: (benefit: Benefit) => void;
}

/**
 * Unified visual card item for a benefit/credit.
 * Supports monthly, quarterly, and annual statement credits with:
 * - Dynamic countdown badges & term reset information
 * - Visual utilization progress bars
 * - Quick "Complete" and "Clear $0" actions
 * - Link to card page or in-place edit modal
 */
export function BenefitTrackerCard({
  benefit,
  card,
  userCard,
  year,
  month,
  referenceDate,
  linkCard = false,
  disabled = false,
  className,
  onEdit,
  onDelete,
  onHide,
  onUnhide,
  onComplete,
  onClear,
}: BenefitTrackerCardProps) {
  const isHydrated = useHydrated();
  const { todayStr } = useSyncMetadata();
  const {
    setBenefitMonthCompletion,
    setBenefitQuarterCompletion,
    updateBenefitUsage,
  } = useDatabaseActions();

  const now = React.useMemo(
    () => referenceDate ?? (todayStr ? parseLocalDate(todayStr) : isHydrated ? new Date() : null),
    [referenceDate, todayStr, isHydrated]
  );

  if (!now) return null;

  const effectiveYear = year ?? now.getFullYear();
  const effectiveMonth = typeof month === "number" ? month : now.getMonth();
  const effectiveQuarter = getQuarterIndexFromMonth(effectiveMonth);
  const usageYear = resolveBenefitUsageYear(benefit, effectiveYear, userCard?.renewalDate, now);

  const { dateStr: termResetDate, daysLeft: dLeft } = getBenefitTermResetInfo(
    benefit,
    effectiveYear,
    effectiveMonth,
    now,
    userCard?.renewalDate
  );

  const displayedUsedValue = calculateBenefitUsedValue(
    benefit,
    usageYear,
    now,
    userCard?.renewalDate
  );
  const perceivedValue = getBenefitPerceivedValue(benefit);
  const isCustomPerceived = hasCustomPerceivedValue(benefit);
  const rawUsed = isYearTrackedCredit(benefit)
    ? getBenefitRawAnnualValueUsed(
        benefit,
        usageYear,
        isAnnualCredit(benefit) ? userCard?.renewalDate : undefined,
        now
      )
    : benefit.usedValue;
  const isBenefitComplete = isBenefitCompleteForPeriod(
    benefit,
    usageYear,
    effectiveMonth,
    now,
    userCard?.renewalDate
  );

  const pct =
    perceivedValue > 0
      ? Math.min(100, Math.round((displayedUsedValue / perceivedValue) * 100))
      : isBenefitComplete
        ? 100
        : 0;

  const hasAnyUsage =
    displayedUsedValue > 0 ||
    rawUsed > 0 ||
    (benefit.resetPeriod === "monthly" && countBenefitCompletedMonths(benefit, effectiveYear) > 0) ||
    (benefit.resetPeriod === "quarterly" && countBenefitCompletedQuarters(benefit, effectiveYear) > 0);

  const detailsText = cleanBenefitDescription(benefit.description) || getBenefitAnnualLabel(benefit);
  const periodCreditValue =
    benefit.resetPeriod === "monthly"
      ? getBenefitMonthlyValue(benefit)
      : benefit.resetPeriod === "quarterly"
        ? getBenefitQuarterlyValue(benefit)
        : benefit.resetPeriod === "semi_annual"
          ? getBenefitSemiAnnualHalfValue(benefit)
          : null;

  const isFourYear =
    benefit.resetPeriod === "four_years" || isTrustedTravelerCredit(benefit);
  const fourYearRedeemedYears = isFourYear ? getFourYearRedeemedYears(benefit, now) : [];
  const lastFourYearRedeemedYear =
    fourYearRedeemedYears.length > 0
      ? fourYearRedeemedYears[fourYearRedeemedYears.length - 1]
      : null;

  const showCountdownBadge = true;

  const countdownVariant = isFourYear
    ? isBenefitComplete
      ? "success"
      : "secondary"
    : isBenefitComplete
      ? "success"
      : dLeft <= 0
        ? "destructive"
        : dLeft <= 30
          ? "warning"
          : "secondary";

  const countdownLabel = isFourYear
    ? isBenefitComplete
      ? dLeft > 0
        ? `${formatDaysCountdown(dLeft)} left`
        : "Used"
      : "Available"
    : isBenefitComplete
      ? benefit.resetPeriod === "monthly"
        ? `${MONTH_NAMES[effectiveMonth]} Used`
        : benefit.resetPeriod === "quarterly"
          ? `Q${effectiveQuarter + 1} Used`
          : benefit.resetPeriod === "semi_annual"
            ? `${effectiveMonth < 6 ? "Jan–Jun" : "Jul–Dec"} Used`
            : "Used"
      : dLeft < 0
        ? `Expired ${formatDaysCountdown(Math.abs(dLeft))} ago`
        : dLeft === 0
          ? "Today"
          : `${formatDaysCountdown(dLeft)} left`;

  const handleComplete = () => {
    if (onComplete) {
      onComplete(benefit);
      return;
    }
    if (benefit.resetPeriod === "monthly") {
      void setBenefitMonthCompletion(benefit.id, effectiveYear, effectiveMonth, true);
    } else if (benefit.resetPeriod === "quarterly") {
      void setBenefitQuarterCompletion(benefit.id, effectiveYear, effectiveQuarter, true);
    } else if (benefit.resetPeriod === "semi_annual") {
      void updateBenefitUsage(
        benefit.id,
        getSemiAnnualCompletionTargetRaw(
          { annualValue: benefit.annualValue, usedValue: rawUsed },
          effectiveMonth
        ),
        undefined,
        usageYear,
        "face"
      );
    } else {
      const nextReset = isFourYear
        ? getNextResetDate("four_years", now)
        : undefined;
      void updateBenefitUsage(
        benefit.id,
        benefit.annualValue > 0 ? benefit.annualValue : 1,
        nextReset,
        usageYear,
        "face"
      );
    }
  };

  const handleClear = () => {
    if (onClear) {
      onClear(benefit);
      return;
    }
    if (benefit.resetPeriod === "monthly") {
      void setBenefitMonthCompletion(benefit.id, effectiveYear, effectiveMonth, false);
    } else if (benefit.resetPeriod === "quarterly") {
      void setBenefitQuarterCompletion(benefit.id, effectiveYear, effectiveQuarter, false);
    } else if (benefit.resetPeriod === "semi_annual") {
      const halfFace = Math.round(benefit.annualValue / 2);
      const nextRaw = effectiveMonth < 6 ? 0 : Math.min(rawUsed, halfFace);
      void updateBenefitUsage(benefit.id, nextRaw, undefined, usageYear, "face");
    } else {
      void updateBenefitUsage(
        benefit.id,
        0,
        undefined,
        isFourYear ? (lastFourYearRedeemedYear ?? usageYear) : usageYear,
        "face"
      );
    }
  };

  const showClearButton =
    benefit.resetPeriod === "monthly" ||
    benefit.resetPeriod === "quarterly" ||
    benefit.resetPeriod === "semi_annual"
      ? isBenefitComplete
      : hasAnyUsage;

  const clearButtonLabel =
    benefit.resetPeriod === "monthly"
      ? `Undo ${MONTH_NAMES[effectiveMonth].slice(0, 3)}`
      : benefit.resetPeriod === "quarterly"
        ? `Undo Q${effectiveQuarter + 1}`
        : benefit.resetPeriod === "semi_annual"
          ? `Undo ${effectiveMonth < 6 ? "Jan–Jun" : "Jul–Dec"}`
          : "Clear $0";

  const descriptionLine =
    benefit.resetPeriod === "monthly"
      ? `${periodCreditValue !== null ? `${formatCurrency(periodCreditValue)}/mo • ` : ""}${countBenefitCompletedMonths(benefit, effectiveYear)} of 12 months used in ${effectiveYear} • ${detailsText}`
      : benefit.resetPeriod === "quarterly"
        ? `${periodCreditValue !== null ? `${formatCurrency(periodCreditValue)}/qtr • ` : ""}${countBenefitCompletedQuarters(benefit, effectiveYear)} of 4 quarters used in ${effectiveYear} • ${detailsText}`
        : benefit.resetPeriod === "semi_annual"
          ? `${periodCreditValue !== null ? `${formatCurrency(periodCreditValue)}/6mo • ` : ""}${detailsText}`
          : detailsText;

  return (
    <div
      className={cn(
        "flex h-full flex-col justify-between gap-3 rounded-lg border p-3.5 transition-all",
        isBenefitComplete
          ? "border-emerald/30 bg-emerald/5"
          : "border-default bg-surface",
        className
      )}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
          <div className="flex min-w-[180px] flex-1 items-start gap-2.5">
            <CardArtwork card={card} size="sm" className="mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1 space-y-1">
              {linkCard ? (
                <Link
                  href={`/cards/${card.id}`}
                  className={cn(
                    "block min-w-0 [overflow-wrap:anywhere] rounded-sm text-sm font-semibold leading-snug hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                    isBenefitComplete ? "text-muted-foreground" : "text-foreground"
                  )}
                >
                  {benefit.name}
                </Link>
              ) : (
                <span
                  className={cn(
                    "block min-w-0 [overflow-wrap:anywhere] text-sm font-semibold leading-snug",
                    isBenefitComplete ? "text-muted-foreground" : "text-foreground"
                  )}
                >
                  {benefit.name}
                </span>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={cn(
                    "inline-flex max-w-full items-center rounded-md border border-border-subtle bg-elevated px-1.5 py-0.5 text-[11px] font-medium leading-tight [overflow-wrap:anywhere]",
                    isBenefitComplete ? "text-muted-foreground" : "text-foreground/85"
                  )}
                >
                  {card.name}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap shrink-0 items-center gap-1.5">
            <Badge variant="outline" className="whitespace-nowrap">
              {getBenefitFrequencyBadgeLabel(benefit)}
            </Badge>
            {showCountdownBadge && (
              <Badge variant={countdownVariant} className="whitespace-nowrap">
                {countdownLabel}
              </Badge>
            )}
            {onHide && !benefit.isHidden && (
              <Button
                variant="ghost"
                size="icon"
                disabled={disabled}
                onClick={() => onHide(benefit)}
                className="text-muted-foreground hover:bg-hover hover:text-foreground"
                title="Hide credit"
                aria-label={`Hide ${benefit.name}`}
              >
                <EyeOff className="h-4 w-4" />
              </Button>
            )}
            {onUnhide && benefit.isHidden && (
              <Button
                variant="ghost"
                size="icon"
                disabled={disabled}
                onClick={() => onUnhide(benefit)}
                className="text-muted-foreground hover:bg-hover hover:text-foreground"
                title="Show credit"
                aria-label={`Show ${benefit.name}`}
              >
                <Eye className="h-4 w-4" />
              </Button>
            )}
            {onDelete && (
              <Button
                variant="ghost"
                size="icon"
                disabled={disabled}
                onClick={() => onDelete(benefit)}
                className="text-muted-foreground hover:text-crimson"
                title="Delete credit"
                aria-label="Delete credit"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>

        <div
          className={cn(
            "text-xs [overflow-wrap:anywhere]",
            isBenefitComplete ? "text-muted-foreground/80" : "text-muted-foreground"
          )}
        >
          {card.pointsCurrencyName} •{" "}
          {isFourYear
            ? isBenefitComplete
              ? lastFourYearRedeemedYear !== null
                ? `Redeemed ${lastFourYearRedeemedYear} • Next eligible ${formatDate(termResetDate)}`
                : `Next eligible ${formatDate(termResetDate)}`
              : "Available to redeem"
            : `Resets ${formatDate(termResetDate)}`}
        </div>

        <div
          className={cn(
            "line-clamp-2 text-xs [overflow-wrap:anywhere]",
            isBenefitComplete ? "text-muted-foreground/80" : "text-muted-foreground"
          )}
          title={descriptionLine}
        >
          {descriptionLine}
        </div>

        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <Progress
            value={perceivedValue > 0 ? displayedUsedValue : isBenefitComplete ? 1 : 0}
            max={Math.max(1, perceivedValue)}
            className="w-full sm:w-auto sm:flex-1"
          />
          <span
            className={cn(
              "text-xs font-medium tabular-nums sm:shrink-0",
              isBenefitComplete ? "text-muted-foreground" : "text-foreground"
            )}
          >
            {formatCurrency(displayedUsedValue)} / {formatCurrency(perceivedValue)} ({pct}%)
            {isCustomPerceived && (
              <span className="ml-1 text-[11px] font-normal text-muted-foreground">
                ({formatCurrency(benefit.annualValue)} face value)
              </span>
            )}
          </span>
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-1">
        {onEdit && (
          <Button
            size="sm"
            variant="secondary"
            disabled={disabled}
            className="min-h-10 sm:min-h-9"
            onClick={() => onEdit(benefit)}
          >
            <Pencil className="mr-1 h-3.5 w-3.5" />
            Log / Edit
          </Button>
        )}

        {!isBenefitComplete && (
          <Button
            size="sm"
            variant="subtle"
            disabled={disabled}
            className="min-h-10 sm:min-h-9"
            onClick={handleComplete}
            title={
              benefit.resetPeriod === "monthly"
                ? `Mark ${MONTH_NAMES[effectiveMonth]} complete`
                : benefit.resetPeriod === "quarterly"
                  ? `Mark Q${effectiveQuarter + 1} (${QUARTER_DEFINITIONS[effectiveQuarter]?.months || ""}) complete`
                  : "Mark credit complete"
            }
          >
            <Check className="h-3.5 w-3.5" />
            Complete
          </Button>
        )}

        {showClearButton && (
          <Button
            size="sm"
            variant="outline"
            disabled={disabled}
            className="min-h-10 sm:min-h-9"
            onClick={handleClear}
          >
            {clearButtonLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
