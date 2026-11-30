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
  getBenefitPerceivedValue,
  getBenefitRawAnnualValueUsed,
  getBenefitTermResetInfo,
  getQuarterIndexFromMonth,
  hasCustomPerceivedValue,
  isAnnualCredit,
  isBenefitMonthCompleted,
  isBenefitQuarterCompleted,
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
  className,
  onEdit,
  onDelete,
  onComplete,
  onClear,
}: BenefitTrackerCardProps) {
  const {
    setBenefitMonthCompletion,
    setAllBenefitMonthsCompletion,
    setBenefitQuarterCompletion,
    setAllBenefitQuartersCompletion,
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

  const displayedUsedValue = calculateBenefitUsedValue(benefit, effectiveYear);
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

  const handleComplete = () => {
    if (onComplete) {
      onComplete(benefit);
      return;
    }
    if (benefit.resetPeriod === "monthly") {
      void setBenefitMonthCompletion(benefit.id, effectiveYear, effectiveMonth, true);
    } else if (benefit.resetPeriod === "quarterly") {
      void setBenefitQuarterCompletion(benefit.id, effectiveYear, effectiveQuarter, true);
    } else {
      void updateBenefitUsage(
        benefit.id,
        benefit.annualValue > 0 ? benefit.annualValue : 1
      );
    }
  };

  const handleClear = () => {
    if (onClear) {
      onClear(benefit);
      return;
    }
    if (benefit.resetPeriod === "monthly") {
      void setAllBenefitMonthsCompletion(benefit.id, effectiveYear, false);
    } else if (benefit.resetPeriod === "quarterly") {
      void setAllBenefitQuartersCompletion(benefit.id, effectiveYear, false);
    } else {
      void updateBenefitUsage(benefit.id, 0);
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-3 rounded-lg border p-3.5 transition-colors",
        isBenefitComplete
          ? "border-emerald-200 bg-emerald-50/30 dark:border-emerald-900/30 dark:bg-emerald-950/10"
          : "border-border",
        className
      )}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <CardArtwork card={card} size="sm" />
            {linkCard ? (
              <Link
                href={`/cards/${card.id}`}
                className="text-sm font-semibold hover:underline"
              >
                {benefit.name}
              </Link>
            ) : (
              <span className="text-sm font-semibold">{benefit.name}</span>
            )}
            <Badge variant="outline">{getBenefitFrequencyBadgeLabel(benefit)}</Badge>
            <Badge
              variant={
                isBenefitComplete
                  ? "success"
                  : dLeft <= 14
                    ? "destructive"
                    : "secondary"
              }
            >
              {isBenefitComplete
                ? benefit.resetPeriod === "monthly"
                  ? `${MONTH_NAMES[effectiveMonth]} Used`
                  : benefit.resetPeriod === "quarterly"
                    ? `Q${effectiveQuarter + 1} Used`
                    : "Used"
                : dLeft < 0
                  ? `Expired ${Math.abs(dLeft)}d ago`
                  : dLeft === 0
                    ? "Expires today"
                    : `${dLeft}d left`}
            </Badge>
          </div>

          {onDelete && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDelete(benefit)}
              className="h-7 w-7 p-0 text-muted-foreground hover:text-red-600"
              title="Delete credit"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>

        <div className="text-xs text-muted-foreground">
          {card.name} • Resets {formatDate(termResetDate)}
        </div>

        <div className="text-xs text-muted-foreground">
          {benefit.resetPeriod === "monthly"
            ? `${countBenefitCompletedMonths(benefit, effectiveYear)} of 12 months used in ${effectiveYear} • ${detailsText}`
            : benefit.resetPeriod === "quarterly"
              ? `${countBenefitCompletedQuarters(benefit, effectiveYear)} of 4 quarters used in ${effectiveYear} • ${detailsText}`
              : detailsText}
        </div>

        <div className="flex items-center gap-3">
          <Progress
            value={perceivedValue > 0 ? displayedUsedValue : isBenefitComplete ? 1 : 0}
            max={Math.max(1, perceivedValue)}
            className="flex-1"
          />
          <span className="shrink-0 text-xs font-medium">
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
            onClick={() => onEdit(benefit)}
          >
            <Pencil className="mr-1 h-3.5 w-3.5" />
            Edit
          </Button>
        )}

        {!isBenefitComplete && (
          <Button
            size="sm"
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

        {hasAnyUsage && (
          <Button
            size="sm"
            variant="outline"
            onClick={handleClear}
          >
            Clear $0
          </Button>
        )}
      </div>
    </div>
  );
}
