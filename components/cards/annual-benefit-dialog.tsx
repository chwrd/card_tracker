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
  convertPerceivedUsedToRawUsed,
  formatBenefitEndNote,
  formatCurrency,
  formatDate,
  getAnnualAnniversaryCycle,
  getBenefitAnnualValueUsed,
  getBenefitPerceivedValue,
  getBenefitRawAnnualValueUsed,
  getBenefitTermResetInfo,
  hasCustomPerceivedValue,
  isAnnualCredit,
  cn,
} from "@/lib/utils";
import type { Benefit } from "@/lib/types";
import {
  AlertTriangle,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

interface AnnualBenefitDialogProps {
  benefit: Benefit | null;
  card?: {
    id: string;
    name: string;
    color: string;
    iconEmoji: string;
    imageUrl?: string;
  };
  userCard?: {
    renewalDate?: string;
    addedDate?: string;
  };
  year?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdateUsage: (
    benefitId: string,
    usedValue: number,
    resetDate?: string,
    year?: number
  ) => Promise<void> | void;
  onUpdateBenefit?: (
    benefitId: string,
    patch: Partial<Omit<Benefit, "id" | "cardId">>
  ) => Promise<void> | void;
}

export function AnnualBenefitDialog({
  benefit,
  card,
  userCard,
  year = 2026,
  open,
  onOpenChange,
  onUpdateUsage,
  onUpdateBenefit,
}: AnnualBenefitDialogProps) {
  const { updateBenefit } = useTrackerData();
  const handleUpdateBenefit = onUpdateBenefit ?? updateBenefit;

  const effectiveBaseDate = userCard?.renewalDate || benefit?.resetDate;
  const cycle = React.useMemo(
    () => getAnnualAnniversaryCycle(effectiveBaseDate),
    [effectiveBaseDate]
  );

  const isAnniversaryCredit = benefit ? isAnnualCredit(benefit) : false;
  const defaultYear = isAnniversaryCredit ? cycle.cycleStartYear : year;

  const [selectedYear, setSelectedYear] = React.useState<number>(defaultYear);
  const [prevYear, setPrevYear] = React.useState<number>(defaultYear);
  if (prevYear !== defaultYear) {
    setPrevYear(defaultYear);
    setSelectedYear(defaultYear);
  }

  const [prevTrackKey, setPrevTrackKey] = React.useState<string>("");
  const [customAmount, setCustomAmount] = React.useState<string>("");
  const [usageError, setUsageError] = React.useState<string | null>(null);

  const currentTrackKey = `${open}-${benefit?.id ?? ""}-${selectedYear}-${benefit?.perceivedValue ?? ""}-${benefit?.annualValue ?? ""}`;
  if (prevTrackKey !== currentTrackKey) {
    setPrevTrackKey(currentTrackKey);
    const initialUsed = benefit
      ? getBenefitAnnualValueUsed(benefit, selectedYear, effectiveBaseDate)
      : 0;
    setCustomAmount(benefit ? String(initialUsed) : "");
    setUsageError(null);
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
  const currentUsed = getBenefitAnnualValueUsed(benefit, selectedYear, effectiveBaseDate);
  const rawUsed = getBenefitRawAnnualValueUsed(benefit, selectedYear, effectiveBaseDate);
  const totalValue = perceivedValue;
  const remaining = Math.max(0, totalValue - currentUsed);
  const isCompleted =
    totalValue > 0
      ? currentUsed >= totalValue
      : benefit.annualValue > 0
        ? rawUsed >= benefit.annualValue
        : rawUsed > 0;
  const percent =
    totalValue > 0
      ? Math.min(100, Math.round((currentUsed / totalValue) * 100))
      : isCompleted
        ? 100
        : 0;
  const now = new Date();
  const termInfo = isAnniversaryCredit
    ? { dateStr: cycle.nextAnniversaryDate, daysLeft: cycle.daysUntilNextRefresh }
    : getBenefitTermResetInfo(benefit, selectedYear, now.getMonth(), now, userCard?.renewalDate);
  const daysLeft = termInfo.daysLeft;
  const nextResetDisplayDate = termInfo.dateStr;
  const endBannerText = formatBenefitEndNote(benefit);
  const showPerceivedEditor = benefit.type === "credit" || benefit.annualValue > 0;

  const getResetPeriodBadge = () => {
    if (benefit.resetPeriod === "cardmember_year") return "Cardmember Year Credit";
    if (benefit.resetPeriod === "calendar_year") return "Calendar Year Credit";
    if (benefit.resetPeriod === "semi_annual") return "Semi-Annual Credit";
    if (benefit.resetPeriod === "four_years") return "Every 4 Years Credit";
    if (benefit.resetPeriod === "one_time") return "One-Time Credit";
    if (benefit.resetPeriod === "annual") return "Annual Credit";
    if (benefit.type === "perk") return "Annual Perk";
    if (benefit.type === "access") return "Lounge Access";
    if (benefit.type === "insurance") return "Protection / Insurance";
    return "Annual Benefit";
  };

  const handleSetUsage = async (newPerceivedVal: number) => {
    setUsageError(null);
    const nextResetDateArg = isAnniversaryCredit ? cycle.nextAnniversaryDate : undefined;
    if (newPerceivedVal <= 0) {
      setCustomAmount("0");
      await onUpdateUsage(benefit.id, 0, nextResetDateArg, selectedYear);
      return;
    }
    if (totalValue === 0) {
      const rawTarget = benefit.annualValue > 0 ? benefit.annualValue : Math.max(1, newPerceivedVal);
      setCustomAmount("0");
      await onUpdateUsage(benefit.id, rawTarget, nextResetDateArg, selectedYear);
      return;
    }
    const clamped = Math.min(totalValue, Math.max(0, newPerceivedVal));
    const rawTarget = convertPerceivedUsedToRawUsed(benefit, clamped);
    setCustomAmount(String(clamped));
    await onUpdateUsage(benefit.id, rawTarget, nextResetDateArg, selectedYear);
  };

  const handleAddIncrement = async (increment: number) => {
    const target =
      totalValue > 0
        ? Math.min(totalValue, currentUsed + increment)
        : currentUsed + increment;
    await handleSetUsage(target);
  };

  const handleSaveCustomAmount = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedResult = parseBoundedNumber(customAmount, {
      min: 0,
      max: 100000,
      label: "Used amount",
    });
    if (!parsedResult.ok) {
      setUsageError(parsedResult.reason);
      return;
    }
    setUsageError(null);
    await handleSetUsage(parsedResult.value);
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
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-xl">
      <DialogContent className="relative space-y-3">
        <DialogClose onClose={() => onOpenChange(false)} />

        {/* Dialog Header */}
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
                  {getResetPeriodBadge()}
                </Badge>
              </div>
              <DialogDescription className="mt-1 text-xs">
                {card?.name} •{" "}
                {benefit.annualValue > 0 || isCustomPerceived || benefit.type === "credit" ? (
                  <>
                    {formatCurrency(totalValue)}{" "}
                    {isCustomPerceived ? "perceived" : "annual"}{" "}
                    {benefit.type === "credit" ? "credit" : "value"}
                    {isCustomPerceived && (
                      <span className="ml-1">
                        ({formatCurrency(benefit.annualValue)} face value)
                      </span>
                    )}
                  </>
                ) : (
                  "Annual Card Perk"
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
          className="p-2"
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

        {/* Progress & Renewal Summary Card (Compact bottom padding) */}
        <div className="rounded-lg border border-border bg-card p-2.5 pb-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-foreground">
              {selectedYear} Utilization:{" "}
              {isCompleted ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  100% Used
                </span>
              ) : (
                <span className="font-semibold text-foreground">
                  {percent}% ({formatCurrency(currentUsed)} used)
                </span>
              )}
            </span>
            <span className="font-semibold text-foreground">
              {formatCurrency(currentUsed)} / {formatCurrency(totalValue)}
              {isCustomPerceived && (
                <span className="ml-1 font-normal text-muted-foreground">
                  ({formatCurrency(benefit.annualValue)} face)
                </span>
              )}
            </span>
          </div>

          <Progress
            value={totalValue > 0 ? currentUsed : isCompleted ? 1 : 0}
            max={Math.max(1, totalValue)}
            className="h-2"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground pt-1 border-t border-border/50">
            <span>
              {totalValue > 0 ? (
                remaining > 0 ? (
                  <>
                    <span className="font-medium text-foreground">{formatCurrency(remaining)}</span> remaining to use
                  </>
                ) : (
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">✓ Fully redeemed</span>
                )
              ) : isCompleted ? (
                "Perk utilized"
              ) : (
                "Perk available"
              )}
            </span>

            <div className="flex items-center gap-1.5">
              <CalendarClock className="h-3 w-3" />
              <span>Resets {formatDate(nextResetDisplayDate)}</span>
              <Badge
                variant={
                  isCompleted
                    ? "outline"
                    : daysLeft <= 0
                      ? "destructive"
                      : daysLeft <= 30
                        ? "warning"
                        : "secondary"
                }
                className="text-[11px] px-2 py-0.5"
              >
                {isCompleted
                  ? "Cycle Complete"
                  : daysLeft > 0
                    ? `${daysLeft}d left`
                    : "Resets Today"}
              </Badge>
            </div>
          </div>

          {isAnniversaryCredit ? (
            <div className="text-[11px] text-muted-foreground flex flex-wrap items-center justify-between gap-1 pt-0.5 border-t border-border/40">
              <span>
                Anniversary cycle: <span className="font-medium text-foreground">{cycle.cycleLabel}</span>
              </span>
              <span>Refreshes every year after anniversary</span>
            </div>
          ) : (
            <div className="text-[11px] text-muted-foreground flex flex-wrap items-center justify-between gap-1 pt-0.5 border-t border-border/40">
              <span>
                {benefit.resetPeriod === "semi_annual"
                  ? "Semi-annual schedule (Jan–Jun / Jul–Dec)"
                  : benefit.resetPeriod === "calendar_year"
                    ? "Calendar year schedule (Jan 1 – Dec 31)"
                    : benefit.resetPeriod === "four_years"
                      ? "Every 4 years schedule"
                      : benefit.resetPeriod === "one_time"
                        ? "One-time benefit"
                        : "Recurring benefit"}
              </span>
            </div>
          )}
        </div>

        {/* Year Navigator & Primary One-Touch Toggle (Matching Monthly/Quarterly UX) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 pt-0.5">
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
              size="sm"
              variant={isCompleted ? "outline" : "subtle"}
              className={cn(
                "min-h-10 sm:min-h-8 px-3 text-xs font-medium transition-colors",
                isCompleted &&
                  "border-emerald/40 bg-emerald/15 text-emerald-700 hover:bg-emerald/25 dark:text-emerald-300"
              )}
              onClick={() => handleSetUsage(isCompleted ? 0 : (totalValue > 0 ? totalValue : 1))}
            >
              {isCompleted ? (
                <>
                  <Check className="h-3.5 w-3.5 mr-1" />
                  Marked Used
                </>
              ) : (
                "Mark Used"
              )}
            </Button>
            {(isCompleted || currentUsed > 0 || rawUsed > 0) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-h-10 sm:min-h-8 text-xs px-2.5 text-muted-foreground hover:text-foreground"
                onClick={() => handleSetUsage(0)}
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1" />
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Quick Amount Logging & Presets (Compact bottom padding) */}
        {totalValue > 0 && (
          <div className="rounded-lg border border-border bg-muted/10 p-2.5 pb-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-xs font-medium text-foreground">
                Quick Redemptions
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-6 text-[11px] px-2"
                  onClick={() => handleSetUsage(Math.round(totalValue / 2))}
                >
                  Half ({formatCurrency(Math.round(totalValue / 2))})
                </Button>
                {totalValue >= 100 && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-6 text-[11px] px-2"
                      onClick={() => handleAddIncrement(50)}
                    >
                      + $50
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-6 text-[11px] px-2"
                      onClick={() => handleAddIncrement(100)}
                    >
                      + $100
                    </Button>
                  </>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-6 text-[11px] px-2"
                  onClick={() => handleSetUsage(totalValue)}
                >
                  Full ({formatCurrency(totalValue)})
                </Button>
              </div>
            </div>

            {/* Custom Amount Form */}
            <form
              noValidate
              onSubmit={handleSaveCustomAmount}
              className="flex items-center gap-2 pt-1.5 border-t border-border/60"
            >
              <div className="relative flex-1">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  $
                </span>
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={customAmount}
                  onChange={(e) => {
                    setCustomAmount(e.target.value);
                    if (usageError) setUsageError(null);
                  }}
                  placeholder="Custom used amount"
                  className="h-10 sm:h-7 pl-6 text-base sm:text-xs"
                />
              </div>
              <Button type="submit" size="sm" variant="secondary" className="min-h-10 sm:min-h-7 text-xs px-3">
                Update
              </Button>
            </form>
            {usageError && (
              <p className="text-xs text-crimson" role="alert">
                {usageError}
              </p>
            )}
          </div>
        )}

        {/* Perceived Value ($) Override */}
        {showPerceivedEditor && (
          <div className="rounded-lg border border-border bg-muted/20 p-2.5 space-y-1.5">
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
              Defaults to {formatCurrency(benefit.annualValue)} face value. Adjusting this updates break-even and utilization totals.
            </p>
          </div>
        )}

        <DialogFooter className="mt-2">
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
