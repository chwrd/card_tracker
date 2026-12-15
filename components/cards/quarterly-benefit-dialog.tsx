"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CardArtwork } from "@/components/cards/card-artwork";
import { BenefitDescriptionEditor } from "@/components/cards/benefit-description-editor";
import { BenefitActivationEditor } from "@/components/cards/benefit-activation-editor";
import { BenefitPerceivedValueEditor } from "@/components/cards/benefit-perceived-value-editor";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import {
  calculateBenefitUsedValue,
  formatBenefitEndNote,
  formatCurrency,
  getBenefitEffectiveEndDate,
  getBenefitPerceivedValue,
  getBenefitQuarterlyValue,
  hasCustomPerceivedValue,
  isBenefitQuarterCompleted,
  countBenefitCompletedQuarters,
  parseLocalDate,
  QUARTER_DEFINITIONS,
  cn,
} from "@/lib/utils";
import type { Benefit } from "@/lib/types";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

interface QuarterlyBenefitDialogProps {
  benefit: Benefit | null;
  card?: {
    id: string;
    name: string;
    color: string;
    iconEmoji: string;
    imageUrl?: string;
  };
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
}: QuarterlyBenefitDialogProps) {
  const isHydrated = useHydrated();
  const { updateBenefit, todayStr } = useTrackerData();
  const handleUpdateBenefit = onUpdateBenefit ?? updateBenefit;

  const fallbackYear = React.useMemo(() => {
    if (todayStr) return parseLocalDate(todayStr).getFullYear();
    return isHydrated ? new Date().getFullYear() : null;
  }, [todayStr, isHydrated]);
  const resolvedYear = year ?? fallbackYear;

  const [selectedYear, setSelectedYear] = React.useState<number | null>(resolvedYear);
  const [prevYear, setPrevYear] = React.useState<number | null>(resolvedYear);
  if (prevYear !== resolvedYear) {
    setPrevYear(resolvedYear);
    setSelectedYear(resolvedYear);
  }

  if (!benefit || selectedYear === null) return null;

  const perceivedValue = getBenefitPerceivedValue(benefit);
  const isCustomPerceived = hasCustomPerceivedValue(benefit);
  const quarterlyValue = getBenefitQuarterlyValue(benefit);
  const completedCount = countBenefitCompletedQuarters(benefit, selectedYear);
  const percent = Math.min(100, Math.round((completedCount / 4) * 100));
  const usedDollars = calculateBenefitUsedValue(benefit, selectedYear);
  const endBannerText = formatBenefitEndNote(benefit);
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
    for (const qIdx of activeQuarterIndices) {
      if (!isBenefitQuarterCompleted(benefit, selectedYear, qIdx)) {
        onToggleQuarter(benefit.id, selectedYear, qIdx, true);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-2xl">
      <DialogContent className="relative space-y-4">
        <DialogClose onClose={() => onOpenChange(false)} />

        <DialogHeader>
          <div className="flex items-start gap-3 pr-8">
            {card && (
              <CardArtwork
                card={card}
                size="md"
                className="shrink-0 rounded-lg shadow-sm"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-lg font-semibold leading-snug">
                  {benefit.name}
                </DialogTitle>
                <Badge variant="outline" className="text-xs capitalize">
                  Quarterly Credit
                </Badge>
              </div>
              <DialogDescription className="mt-1 text-xs sm:text-sm leading-relaxed">
                {card?.name} • {formatCurrency(quarterlyValue)}/quarter (
                {formatCurrency(perceivedValue)}{" "}
                {isCustomPerceived ? "perceived" : "total"} annual{" "}
                {benefit.type === "credit" ? "credit" : "value"})
                {isCustomPerceived && (
                  <span className="ml-1">
                    • Face value: {formatCurrency(benefit.annualValue)}
                  </span>
                )}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {endBannerText && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300/80 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <span className="font-semibold">Scheduled to end: </span>
              <span>{endBannerText.replace(/^Ends\s+/i, "")}</span>
            </div>
          </div>
        )}

        {/* Progress & Utilization Summary */}
        <div className="rounded-lg border border-border bg-card p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-foreground">
              {selectedYear} Utilization Progress:{" "}
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                {completedCount} of 4 quarters used
              </span>{" "}
              ({percent}%)
            </span>
            <span className="font-semibold text-foreground">
              {formatCurrency(usedDollars)} / {formatCurrency(perceivedValue)}
              {isCustomPerceived && (
                <span className="ml-1 font-normal text-muted-foreground">
                  ({formatCurrency(benefit.annualValue)} face)
                </span>
              )}
            </span>
          </div>
          <Progress
            value={perceivedValue > 0 ? usedDollars : completedCount}
            max={perceivedValue > 0 ? perceivedValue : 4}
            className="h-2"
          />
        </div>

        {/* Year Selector & Bulk Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 pt-1">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Previous year"
              onClick={() => setSelectedYear((y) => (y === null ? null : y - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[56px] text-center text-sm font-semibold">
              {selectedYear}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Next year"
              onClick={() => setSelectedYear((y) => (y === null ? null : y + 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2">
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
          </div>
        </div>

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

        <DialogFooter className="mt-4">
          <Button
            type="button"
            variant="default"
            size="sm"
            className="h-10 sm:h-9 px-5"
            onClick={() => onOpenChange(false)}
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
