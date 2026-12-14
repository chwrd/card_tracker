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
import { Input } from "@/components/ui/input";
import { CardArtwork } from "@/components/cards/card-artwork";
import { BenefitDescriptionEditor } from "@/components/cards/benefit-description-editor";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { parseBoundedNumber } from "@/lib/input-validation";
import {
  calculateBenefitUsedValue,
  formatBenefitEndNote,
  formatCurrency,
  getBenefitMonthlyValue,
  getBenefitPerceivedValue,
  hasCustomPerceivedValue,
  isBenefitMonthCompleted,
  countBenefitCompletedMonths,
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

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface MonthlyBenefitDialogProps {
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
}

export function MonthlyBenefitDialog({
  benefit,
  card,
  year = 2026,
  open,
  onOpenChange,
  onToggleMonth,
  onSetAllMonths,
  onUpdateBenefit,
}: MonthlyBenefitDialogProps) {
  const { updateBenefit } = useTrackerData();
  const handleUpdateBenefit = onUpdateBenefit ?? updateBenefit;

  const [selectedYear, setSelectedYear] = React.useState<number>(year);
  const [prevYear, setPrevYear] = React.useState<number>(year);
  if (prevYear !== year) {
    setPrevYear(year);
    setSelectedYear(year);
  }

  const perceivedSyncKey = `${open}-${benefit?.id ?? ""}-${benefit?.perceivedValue ?? ""}-${benefit?.annualValue ?? ""}`;
  const [prevPerceivedSyncKey, setPrevPerceivedSyncKey] = React.useState<string>("");
  const [perceivedInput, setPerceivedInput] = React.useState<string>("");
  const [perceivedError, setPerceivedError] = React.useState<string | null>(null);
  const [isSavingPerceived, setIsSavingPerceived] = React.useState(false);

  if (prevPerceivedSyncKey !== perceivedSyncKey) {
    setPrevPerceivedSyncKey(perceivedSyncKey);
    setPerceivedInput(benefit ? String(getBenefitPerceivedValue(benefit)) : "");
    setPerceivedError(null);
  }

  if (!benefit) return null;

  const perceivedValue = getBenefitPerceivedValue(benefit);
  const isCustomPerceived = hasCustomPerceivedValue(benefit);
  const monthlyValue = getBenefitMonthlyValue(benefit);
  const completedCount = countBenefitCompletedMonths(benefit, selectedYear);
  const percent = Math.min(100, Math.round((completedCount / 12) * 100));
  const usedDollars = calculateBenefitUsedValue(benefit, selectedYear);
  const endBannerText = formatBenefitEndNote(benefit);
  const showPerceivedEditor = benefit.type === "credit" || benefit.annualValue > 0;
  const isLowMonthlyValue = perceivedValue > 0 && perceivedValue < 6;
  const normalizedEndDate = benefit.endDate?.trim().split("T")[0];
  const isValidEndDate = Boolean(normalizedEndDate && /^\d{4}-\d{2}-\d{2}$/.test(normalizedEndDate));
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
    for (const mIdx of activeMonthIndices) {
      if (!isBenefitMonthCompleted(benefit, selectedYear, mIdx)) {
        onToggleMonth(benefit.id, selectedYear, mIdx, true);
      }
    }
  };

  const handleSavePerceivedValue = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = perceivedInput.trim();
    setPerceivedError(null);
    setIsSavingPerceived(true);
    try {
      if (trimmed === "") {
        await handleUpdateBenefit(benefit.id, { perceivedValue: undefined });
        setPerceivedInput(String(benefit.annualValue));
        return;
      }
      const parsedResult = parseBoundedNumber(trimmed, {
        min: 0,
        max: 100000,
        label: "Perceived value",
      });
      if (!parsedResult.ok) {
        setPerceivedError(parsedResult.reason);
        return;
      }
      const normalized = parsedResult.value;
      if (normalized === benefit.annualValue) {
        await handleUpdateBenefit(benefit.id, { perceivedValue: undefined });
      } else {
        await handleUpdateBenefit(benefit.id, { perceivedValue: normalized });
      }
    } finally {
      setIsSavingPerceived(false);
    }
  };

  const handleResetPerceivedValue = async () => {
    setPerceivedError(null);
    setIsSavingPerceived(true);
    try {
      await handleUpdateBenefit(benefit.id, { perceivedValue: undefined });
      setPerceivedInput(String(benefit.annualValue));
    } finally {
      setIsSavingPerceived(false);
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
                <DialogTitle className="text-lg font-bold leading-tight">
                  {benefit.name}
                </DialogTitle>
                <Badge variant="outline" className="text-xs capitalize">
                  Monthly Credit
                </Badge>
              </div>
              <DialogDescription className="mt-1 text-xs">
                {card?.name} • {isLowMonthlyValue ? "<$1" : formatCurrency(monthlyValue)}/month (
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

        <BenefitDescriptionEditor
          benefitId={benefit.id}
          description={benefit.description}
          open={open}
          onSave={(nextDescription) =>
            handleUpdateBenefit(benefit.id, { description: nextDescription })
          }
        />

        {endBannerText && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-300/80 bg-amber-50/80 p-2.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <span className="font-semibold">Scheduled to end: </span>
              <span>{endBannerText.replace(/^Ends\s+/i, "")}</span>
            </div>
          </div>
        )}

        {/* Progress & Utilization Summary */}
        <div className="rounded-lg border border-border bg-card p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-foreground">
              {selectedYear} Utilization Progress:{" "}
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                {completedCount} of 12 months used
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
            max={perceivedValue > 0 ? perceivedValue : 12}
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
              onClick={() => setSelectedYear((y) => y - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[50px] text-center text-xs font-semibold">
              {selectedYear}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Next year"
              onClick={() => setSelectedYear((y) => y + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2">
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
          </div>
        </div>

        {/* 12-Month Interactive Grid */}
        <div className="grid gap-2 sm:grid-cols-2 sm:max-h-[360px] sm:overflow-y-auto pr-1">
          {MONTH_NAMES.map((name, mIdx) => {
            const isCompleted = isBenefitMonthCompleted(benefit, selectedYear, mIdx);
            const isPostEnd = isMonthPostEnd(mIdx);

            return (
              <div
                key={name}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-lg border p-2.5 transition-colors",
                  isPostEnd
                    ? "border-border/50 bg-muted/20 opacity-60"
                    : isCompleted
                      ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/40 dark:bg-emerald-950/20"
                      : "border-border bg-muted/10 hover:bg-muted/30"
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold leading-none">
                      {name}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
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
                    "min-h-10 sm:min-h-8 shrink-0 px-2.5 text-xs font-medium transition-colors",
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

        {/* Perceived Value ($) Override */}
        {showPerceivedEditor && (
          <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-foreground">
                  Perceived Value ($)
                </span>
                {isCustomPerceived && (
                  <Badge variant="secondary" className="text-[11px] px-2 py-0.5">
                    Customized (face {formatCurrency(benefit.annualValue)})
                  </Badge>
                )}
              </div>
              {isCustomPerceived && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isSavingPerceived}
                  onClick={handleResetPerceivedValue}
                  className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="mr-1 h-3 w-3" />
                  Reset to face value ({formatCurrency(benefit.annualValue)})
                </Button>
              )}
            </div>
            <form noValidate onSubmit={handleSavePerceivedValue} className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  $
                </span>
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  aria-label="Perceived annual value in dollars"
                  value={perceivedInput}
                  onChange={(e) => {
                    setPerceivedInput(e.target.value);
                    if (perceivedError) setPerceivedError(null);
                  }}
                  placeholder={String(benefit.annualValue)}
                  className="h-10 sm:h-7 pl-6 text-base sm:text-xs"
                />
              </div>
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                disabled={isSavingPerceived}
                className="min-h-10 sm:min-h-7 px-3 text-xs"
              >
                Apply
              </Button>
            </form>
            {perceivedError && (
              <p className="text-xs text-crimson" role="alert">
                {perceivedError}
              </p>
            )}
            <p className="text-[11px] text-muted-foreground">
              {isLowMonthlyValue
                ? `Counts as <$1/month (pro-rated toward ${formatCurrency(perceivedValue)}/yr perceived value; face value: ${formatCurrency(benefit.annualValue)}/yr).`
                : `Counts as ${formatCurrency(monthlyValue)}/month toward utilization and break-even (face value: ${formatCurrency(benefit.annualValue)}/yr).`}
            </p>
          </div>
        )}

        <DialogFooter className="mt-4">
          <Button
            type="button"
            variant="default"
            size="sm"
            className="min-h-10 sm:min-h-8"
            onClick={() => onOpenChange(false)}
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
