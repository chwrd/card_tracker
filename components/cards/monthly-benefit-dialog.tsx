"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BenefitDialogShell,
  useBenefitDialogYear,
  type BenefitDialogCardSummary,
} from "@/components/cards/benefit-dialog-shell";
import { BenefitDescriptionEditor } from "@/components/cards/benefit-description-editor";
import { BenefitActivationEditor } from "@/components/cards/benefit-activation-editor";
import { BenefitPerceivedValueEditor } from "@/components/cards/benefit-perceived-value-editor";
import { showToast } from "@/components/providers/database-provider";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import {
  calculateBenefitUsedValue,
  formatCurrency,
  getBenefitEffectiveEndDate,
  getBenefitMonthlyValue,
  getBenefitPerceivedValue,
  hasCustomPerceivedValue,
  isBenefitMonthCompleted,
  countBenefitCompletedMonths,
  MIN_BENEFIT_YEAR,
  MONTH_NAMES,
  parseLocalDate,
  cn,
} from "@/lib/utils";
import type { Benefit } from "@/lib/types";
import { Check, RotateCcw } from "lucide-react";

interface MonthlyBenefitDialogProps {
  benefit: Benefit | null;
  card?: BenefitDialogCardSummary;
  year?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleMonth: (
    benefitId: string,
    year: number,
    monthIdx: number,
    completed: boolean
  ) => void;
  onSetAllMonths: (benefitId: string, year: number, completed: boolean) => void;
  onUpdateBenefit?: (
    benefitId: string,
    patch: Partial<Omit<Benefit, "id" | "cardId">>
  ) => Promise<void> | void;
  onDelete?: () => void;
}

export function MonthlyBenefitDialog({
  benefit,
  card,
  year,
  open,
  onOpenChange,
  onToggleMonth,
  onSetAllMonths,
  onUpdateBenefit,
  onDelete,
}: MonthlyBenefitDialogProps) {
  const isHydrated = useHydrated();
  const { updateBenefit, setBenefitMonthsCompletion, todayStr } = useTrackerData();
  const handleUpdateBenefit = onUpdateBenefit ?? updateBenefit;

  const currentYear = React.useMemo(() => {
    if (todayStr) return parseLocalDate(todayStr).getFullYear();
    return isHydrated ? new Date().getFullYear() : null;
  }, [todayStr, isHydrated]);
  const resolvedYear =
    year !== undefined && currentYear !== null
      ? Math.max(MIN_BENEFIT_YEAR, Math.min(year, currentYear))
      : (year ?? currentYear);

  const [selectedYear, setSelectedYear] = useBenefitDialogYear(resolvedYear);

  if (!benefit || selectedYear === null) return null;

  const perceivedValue = getBenefitPerceivedValue(benefit);
  const isCustomPerceived = hasCustomPerceivedValue(benefit);
  const monthlyValue = getBenefitMonthlyValue(benefit);
  const completedCount = countBenefitCompletedMonths(benefit, selectedYear);
  const percent = Math.min(100, Math.round((completedCount / 12) * 100));
  const usedDollars = calculateBenefitUsedValue(benefit, selectedYear);
  const isLowMonthlyValue = perceivedValue > 0 && perceivedValue < 6;
  const normalizedEndDate = getBenefitEffectiveEndDate(benefit);
  const isValidEndDate = Boolean(normalizedEndDate);
  const isMonthPostEnd = (mIdx: number) =>
    Boolean(
      isValidEndDate &&
        normalizedEndDate &&
        `${selectedYear}-${String(mIdx + 1).padStart(2, "0")}-01` > normalizedEndDate
    );
  const activeMonthIndices = MONTH_NAMES.map((_, idx) => idx).filter((idx) => !isMonthPostEnd(idx));
  const allMonthsPostEnd = activeMonthIndices.length === 0;

  const handleMarkAllActiveUsed = () => {
    if (allMonthsPostEnd) return;
    if (activeMonthIndices.length === 12) {
      onSetAllMonths(benefit.id, selectedYear, true);
      return;
    }
    const uncompletedActiveMonths = activeMonthIndices.filter(
      (mIdx) => !isBenefitMonthCompleted(benefit, selectedYear, mIdx)
    );
    if (uncompletedActiveMonths.length === 0) return;
    void setBenefitMonthsCompletion(
      benefit.id,
      selectedYear,
      uncompletedActiveMonths,
      true
    ).catch(() => {
      showToast({
        type: "warning",
        message: "Failed to mark active months as used.",
      });
    });
  };

  return (
    <BenefitDialogShell
      open={open}
      onOpenChange={onOpenChange}
      benefit={benefit}
      card={card}
      badgeLabel="Monthly Credit"
      onDelete={onDelete}
      description={
        <>
          {card?.name} • {isLowMonthlyValue ? "<$1" : formatCurrency(monthlyValue)}/month (
          {formatCurrency(perceivedValue)}{" "}
          {isCustomPerceived ? "perceived" : "total"} annual{" "}
          {benefit.type === "credit" ? "credit" : "value"})
          {isCustomPerceived && (
            <span className="ml-1">
              • Face value: {formatCurrency(benefit.annualValue)}
            </span>
          )}
        </>
      }
      progressSummary={{
        left: (
          <>
            {selectedYear} Utilization Progress:{" "}
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              {completedCount} of 12 months used
            </span>{" "}
            ({percent}%)
          </>
        ),
        right: (
          <>
            {formatCurrency(usedDollars)} / {formatCurrency(perceivedValue)}
            {isCustomPerceived && (
              <span className="ml-1 font-normal text-muted-foreground">
                ({formatCurrency(benefit.annualValue)} face)
              </span>
            )}
          </>
        ),
        value: perceivedValue > 0 ? usedDollars : completedCount,
        max: perceivedValue > 0 ? perceivedValue : 12,
      }}
      yearBar={{
        selectedYear,
        minYear: MIN_BENEFIT_YEAR,
        maxYear: currentYear ?? undefined,
        onYearChange: (delta) =>
          setSelectedYear((y) => {
            if (y === null) return null;
            const next = y + delta;
            if (next < MIN_BENEFIT_YEAR) return y;
            return currentYear !== null && next > currentYear ? y : next;
          }),
        actions: (
          <>
            <Button
              type="button"
              variant="subtle"
              size="sm"
              disabled={allMonthsPostEnd}
              className="min-h-10 sm:min-h-8 text-xs"
              onClick={handleMarkAllActiveUsed}
            >
              <Check className="h-3.5 w-3.5 mr-1 text-emerald" />
              {activeMonthIndices.length < 12 && activeMonthIndices.length > 0
                ? `Mark ${activeMonthIndices.length} Active Used`
                : "Mark All 12 Used"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-10 sm:min-h-8 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => onSetAllMonths(benefit.id, selectedYear, false)}
            >
              <RotateCcw className="h-3 w-3 mr-1" />
              Mark All Unused
            </Button>
          </>
        ),
      }}
    >
        {/* 12-Month Interactive Grid */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {MONTH_NAMES.map((name, mIdx) => {
            const isCompleted = isBenefitMonthCompleted(benefit, selectedYear, mIdx);
            const isPostEnd = isMonthPostEnd(mIdx);

            return (
              <div
                key={name}
                className={cn(
                  "flex flex-col items-stretch justify-between gap-2 rounded-lg border p-2.5 transition-colors sm:flex-row sm:items-center",
                  isPostEnd
                    ? "border-border/50 bg-muted/20 opacity-60"
                    : isCompleted
                      ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/40 dark:bg-emerald-950/20"
                      : "border-border bg-muted/10 hover:bg-muted/30"
                )}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
                    <span className="text-xs font-semibold leading-none">
                      {name}
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      ({isLowMonthlyValue ? "<$1" : formatCurrency(monthlyValue)})
                    </span>
                    {isPostEnd && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        Ended
                      </Badge>
                    )}
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  disabled={isPostEnd}
                  variant={isCompleted ? "outline" : "subtle"}
                  className={cn(
                    "min-h-9 w-full shrink-0 px-2.5 text-xs font-medium transition-colors sm:min-h-8 sm:w-auto",
                    isCompleted &&
                      "border-emerald/40 bg-emerald/15 text-emerald-700 hover:bg-emerald/25 dark:text-emerald-300"
                  )}
                  onClick={() =>
                    onToggleMonth(benefit.id, selectedYear, mIdx, !isCompleted)
                  }
                  title={isPostEnd ? "Benefit ended before this month" : isCompleted ? "Mark unused" : "Mark used"}
                >
                  {isPostEnd ? (
                    "Ended"
                  ) : isCompleted ? (
                    <>
                      <Check className="h-3.5 w-3.5 mr-1" />
                      Used
                    </>
                  ) : (
                    "Unused"
                  )}
                </Button>
              </div>
            );
          })}
        </div>

        {/* Secondary Details & Settings */}
        <div className="space-y-3 border-t border-border/60 pt-3.5">
          <BenefitPerceivedValueEditor
            benefit={benefit}
            open={open}
            onSave={(nextPerceivedValue) =>
              handleUpdateBenefit(benefit.id, { perceivedValue: nextPerceivedValue })
            }
            helperText={
              isLowMonthlyValue
                ? `Counts as <$1/month (pro-rated toward ${formatCurrency(perceivedValue)}/yr perceived value; face value: ${formatCurrency(benefit.annualValue)}/yr).`
                : `Counts as ${formatCurrency(monthlyValue)}/month toward utilization and break-even (face value: ${formatCurrency(benefit.annualValue)}/yr).`
            }
          />

          <BenefitActivationEditor
            benefit={benefit}
            open={open}
            onSave={(activatedDate) =>
              handleUpdateBenefit(benefit.id, { activatedDate })
            }
          />

          <BenefitDescriptionEditor
            benefitId={benefit.id}
            description={benefit.description}
            open={open}
            onSave={(nextDescription) =>
              handleUpdateBenefit(benefit.id, { description: nextDescription })
            }
          />
        </div>
    </BenefitDialogShell>
  );
}
