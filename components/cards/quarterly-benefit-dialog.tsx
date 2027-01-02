"use client";

import * as React from "react";
import {
  BenefitDialogShell,
  useBenefitDialogYear,
  type BenefitDialogCardSummary,
} from "@/components/cards/benefit-dialog-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  getBenefitPerceivedValue,
  getBenefitQuarterlyValue,
  hasCustomPerceivedValue,
  isBenefitQuarterCompleted,
  countBenefitCompletedQuarters,
  MIN_BENEFIT_YEAR,
  parseLocalDate,
  QUARTER_DEFINITIONS,
  cn,
} from "@/lib/utils";
import type { Benefit } from "@/lib/types";
import { Check, RotateCcw } from "lucide-react";

interface QuarterlyBenefitDialogProps {
  benefit: Benefit | null;
  card?: BenefitDialogCardSummary;
  year?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleQuarter: (
    benefitId: string,
    year: number,
    quarterIdx: number,
    completed: boolean
  ) => void;
  onSetAllQuarters: (benefitId: string, year: number, completed: boolean) => void;
  onUpdateBenefit?: (
    benefitId: string,
    patch: Partial<Omit<Benefit, "id" | "cardId">>
  ) => Promise<void> | void;
  onDelete?: () => void;
}

export function QuarterlyBenefitDialog({
  benefit,
  card,
  year,
  open,
  onOpenChange,
  onToggleQuarter,
  onSetAllQuarters,
  onUpdateBenefit,
  onDelete,
}: QuarterlyBenefitDialogProps) {
  const isHydrated = useHydrated();
  const { updateBenefit, setBenefitQuartersCompletion, todayStr } = useTrackerData();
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
  const quarterlyValue = getBenefitQuarterlyValue(benefit);
  const completedCount = countBenefitCompletedQuarters(benefit, selectedYear);
  const percent = Math.min(100, Math.round((completedCount / 4) * 100));
  const usedDollars = calculateBenefitUsedValue(benefit, selectedYear);
  const normalizedEndDate = getBenefitEffectiveEndDate(benefit);
  const isValidEndDate = Boolean(normalizedEndDate);
  const isQuarterPostEnd = (qIdx: number) =>
    Boolean(
      isValidEndDate &&
        normalizedEndDate &&
        `${selectedYear}-${String(qIdx * 3 + 1).padStart(2, "0")}-01` > normalizedEndDate
    );
  const activeQuarterIndices = QUARTER_DEFINITIONS.map((q) => q.index).filter(
    (qIdx) => !isQuarterPostEnd(qIdx)
  );
  const allQuartersPostEnd = activeQuarterIndices.length === 0;

  const handleMarkAllActiveUsed = () => {
    if (allQuartersPostEnd) return;
    if (activeQuarterIndices.length === 4) {
      onSetAllQuarters(benefit.id, selectedYear, true);
      return;
    }
    const uncompletedActiveQuarters = activeQuarterIndices.filter(
      (qIdx) => !isBenefitQuarterCompleted(benefit, selectedYear, qIdx)
    );
    if (uncompletedActiveQuarters.length === 0) return;
    void setBenefitQuartersCompletion(
      benefit.id,
      selectedYear,
      uncompletedActiveQuarters,
      true
    ).catch(() => {
      showToast({
        type: "warning",
        message: "Failed to mark active quarters as used.",
      });
    });
  };

  return (
    <BenefitDialogShell
      open={open}
      onOpenChange={onOpenChange}
      benefit={benefit}
      card={card}
      badgeLabel="Quarterly Credit"
      onDelete={onDelete}
      description={
        <>
          {card?.name} • {formatCurrency(quarterlyValue)}/quarter (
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
              {completedCount} of 4 quarters used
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
        max: perceivedValue > 0 ? perceivedValue : 4,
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
              disabled={allQuartersPostEnd}
              className="min-h-10 sm:min-h-8 text-xs"
              onClick={handleMarkAllActiveUsed}
            >
              <Check className="h-3.5 w-3.5 mr-1 text-emerald" />
              {activeQuarterIndices.length < 4 && activeQuarterIndices.length > 0
                ? `Mark ${activeQuarterIndices.length} Active Used`
                : "Mark All 4 Used"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-10 sm:min-h-8 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => onSetAllQuarters(benefit.id, selectedYear, false)}
            >
              <RotateCcw className="h-3 w-3 mr-1" />
              Mark All Unused
            </Button>
          </>
        ),
      }}
    >
        {/* 4-Quarter Interactive Grid */}
        <div className="grid gap-2.5 sm:grid-cols-2">
          {QUARTER_DEFINITIONS.map((q) => {
            const isCompleted = isBenefitQuarterCompleted(
              benefit,
              selectedYear,
              q.index
            );
            const isPostEnd = isQuarterPostEnd(q.index);

            return (
              <div
                key={q.name}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors",
                  isPostEnd
                    ? "border-border/50 bg-muted/20 opacity-60"
                    : isCompleted
                      ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/40 dark:bg-emerald-950/20"
                      : "border-border bg-muted/10 hover:bg-muted/30"
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold leading-none text-foreground">
                      {q.label}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      ({formatCurrency(quarterlyValue)})
                    </span>
                    {isPostEnd && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        Ended
                      </Badge>
                    )}
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {q.longMonths}
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  disabled={isPostEnd}
                  variant={isCompleted ? "outline" : "subtle"}
                  className={cn(
                    "min-h-10 sm:min-h-8 shrink-0 px-2.5 text-xs font-medium transition-colors",
                    isCompleted &&
                      "border-emerald/40 bg-emerald/15 text-emerald-700 hover:bg-emerald/25 dark:text-emerald-300"
                  )}
                  onClick={() =>
                    onToggleQuarter(benefit.id, selectedYear, q.index, !isCompleted)
                  }
                  title={isPostEnd ? "Benefit ended before this quarter" : isCompleted ? "Mark unused" : "Mark used"}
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
            helperText={`Counts as ${formatCurrency(quarterlyValue)}/quarter toward utilization and break-even (face value: ${formatCurrency(benefit.annualValue)}/yr).`}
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
