"use client";

import * as React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { CardArtwork } from "@/components/cards/card-artwork";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import {
  calculateBenefitUsedValue,
  cleanBenefitDescription,
  cn,
  countBenefitCompletedMonths,
  countBenefitCompletedQuarters,
  formatCurrency,
  formatDate,
  getBenefitAnnualLabel,
  getBenefitFrequencyBadgeLabel,
  getBenefitMonthlyValue,
  getBenefitPerceivedValue,
  getBenefitQuarterlyValue,
  getBenefitRawAnnualValueUsed,
  getBenefitSemiAnnualHalfValue,
  getBenefitTermResetInfo,
  getQuarterIndexFromMonth,
  getSemiAnnualCompletionTargetRaw,
  hasCustomPerceivedValue,
  isAnnualCredit,
  isBenefitMonthCompleted,
  isBenefitQuarterCompleted,
  isSemiAnnualPeriodCompleted,
  MONTH_NAMES,
  QUARTER_DEFINITIONS,
} from "@/lib/utils";
import type { Benefit, CreditCard, UserCard } from "@/lib/types";
import { Check, Pencil, Trash2 } from "lucide-react";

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
  onComplete,
  onClear,
}: BenefitTrackerCardProps) {
  const {
    setBenefitMonthCompletion,
    setBenefitQuarterCompletion,
    updateBenefitUsage,
  } = useTrackerData();

  const now = referenceDate ?? new Date();
  const effectiveYear = year ?? now.getFullYear();
  const effectiveMonth = typeof month === "number" ? month : now.getMonth();
  const effectiveQuarter = getQuarterIndexFromMonth(effectiveMonth);

  const { dateStr: termResetDate, daysLeft: dLeft } = getBenefitTermResetInfo(
    benefit,
    effectiveYear,
    effectiveMonth,
    now,
    userCard?.renewalDate
  );

  const displayedUsedValue = calculateBenefitUsedValue(
    benefit,
    effectiveYear,
    now,
    userCard?.renewalDate
  );
  const perceivedValue = getBenefitPerceivedValue(benefit);
  const isCustomPerceived = hasCustomPerceivedValue(benefit);
  const rawUsed = isAnnualCredit(benefit)
    ? getBenefitRawAnnualValueUsed(benefit, effectiveYear, userCard?.renewalDate, now)
    : benefit.usedValue;

  const isBenefitComplete =
    benefit.resetPeriod === "monthly"
      ? isBenefitMonthCompleted(benefit, effectiveYear, effectiveMonth)
      : benefit.resetPeriod === "quarterly"
        ? isBenefitQuarterCompleted(benefit, effectiveYear, effectiveQuarter)
        : benefit.resetPeriod === "semi_annual"
          ? isSemiAnnualPeriodCompleted(benefit, effectiveMonth, effectiveYear)
          : perceivedValue > 0
            ? displayedUsedValue >= perceivedValue
            : benefit.annualValue > 0
              ? rawUsed >= benefit.annualValue
              : rawUsed > 0;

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

  const countdownVariant = isBenefitComplete
    ? "success"
    : dLeft <= 0
      ? "destructive"
      : dLeft <= 30
        ? "warning"
        : "secondary";

  const countdownLabel = isBenefitComplete
    ? benefit.resetPeriod === "monthly"
      ? `${MONTH_NAMES[effectiveMonth]} Used`
      : benefit.resetPeriod === "quarterly"
        ? `Q${effectiveQuarter + 1} Used`
        : benefit.resetPeriod === "semi_annual"
          ? `${effectiveMonth < 6 ? "Jan–Jun" : "Jul–Dec"} Used`
          : "Used"
    : dLeft < 0
      ? `Expired ${Math.abs(dLeft)}d ago`
      : dLeft === 0
        ? "Today"
        : `${dLeft}d left`;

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
        getSemiAnnualCompletionTargetRaw(benefit, effectiveMonth),
        undefined,
        effectiveYear,
        "face"
      );
    } else {
      void updateBenefitUsage(
        benefit.id,
        benefit.annualValue > 0 ? benefit.annualValue : 1,
        undefined,
        effectiveYear,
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
      void updateBenefitUsage(benefit.id, nextRaw, undefined, effectiveYear, "face");
    } else {
      void updateBenefitUsage(benefit.id, 0, undefined, effectiveYear, "face");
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

  return (
    <div
      className={cn(
        "flex h-full flex-col justify-between gap-3 rounded-lg border p-3.5 transition-all",
        isBenefitComplete
          ? "border-emerald/30 bg-emerald/5 opacity-65 hover:opacity-90"
          : "border-default bg-surface",
        className
      )}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <CardArtwork card={card} size="sm" className="mt-0.5 shrink-0" />
            {linkCard ? (
              <Link
                href={`/cards/${card.id}`}
                className="min-w-0 flex-1 [overflow-wrap:anywhere] rounded-sm text-sm font-semibold leading-snug text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {benefit.name}
              </Link>
            ) : (
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere] text-sm font-semibold leading-snug text-foreground">
                {benefit.name}
              </span>
            )}
          </div>

          <div className="flex flex-wrap shrink-0 items-center gap-1.5">
            <Badge variant="outline" className="whitespace-nowrap">
              {getBenefitFrequencyBadgeLabel(benefit)}
            </Badge>
            <Badge variant={countdownVariant} className="whitespace-nowrap">
              {countdownLabel}
            </Badge>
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

        <div className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
          {card.name} • {card.pointsCurrencyName} • Resets {formatDate(termResetDate)}
        </div>

        <div className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
          {benefit.resetPeriod === "monthly"
            ? `${periodCreditValue !== null ? `${formatCurrency(periodCreditValue)}/mo • ` : ""}${countBenefitCompletedMonths(benefit, effectiveYear)} of 12 months used in ${effectiveYear} • ${detailsText}`
            : benefit.resetPeriod === "quarterly"
              ? `${periodCreditValue !== null ? `${formatCurrency(periodCreditValue)}/qtr • ` : ""}${countBenefitCompletedQuarters(benefit, effectiveYear)} of 4 quarters used in ${effectiveYear} • ${detailsText}`
              : benefit.resetPeriod === "semi_annual"
                ? `${periodCreditValue !== null ? `${formatCurrency(periodCreditValue)}/6mo • ` : ""}${detailsText}`
                : detailsText}
        </div>

        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
          <Progress
            value={perceivedValue > 0 ? displayedUsedValue : isBenefitComplete ? 1 : 0}
            max={Math.max(1, perceivedValue)}
            className="w-full sm:w-auto sm:flex-1"
          />
          <span className="text-xs font-medium text-foreground sm:shrink-0">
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
