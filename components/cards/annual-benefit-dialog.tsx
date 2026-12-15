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
import { BenefitActivationEditor } from "@/components/cards/benefit-activation-editor";
import { BenefitPerceivedValueEditor } from "@/components/cards/benefit-perceived-value-editor";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { parseBoundedNumber } from "@/lib/input-validation";
import {
  convertPerceivedUsedToRawUsed,
  formatBenefitEndNote,
  formatCurrency,
  formatDate,
  formatDaysCountdown,
  getAnnualAnniversaryCycle,
  getBenefitAnnualValueUsed,
  getBenefitPerceivedValue,
  getBenefitRawAnnualValueUsed,
  getBenefitTermResetInfo,
  hasCustomPerceivedValue,
  isAnnualCredit,
  parseLocalDate,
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
  year,
  open,
  onOpenChange,
  onUpdateUsage,
  onUpdateBenefit,
}: AnnualBenefitDialogProps) {
  const isHydrated = useHydrated();
  const { updateBenefit, todayStr } = useTrackerData();
  const handleUpdateBenefit = onUpdateBenefit ?? updateBenefit;

  const referenceDate = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : isHydrated ? new Date() : null),
    [todayStr, isHydrated]
  );

  const effectiveBaseDate = userCard?.renewalDate || benefit?.resetDate;
  const cycle = React.useMemo(
    () => (referenceDate ? getAnnualAnniversaryCycle(effectiveBaseDate, referenceDate) : null),
    [effectiveBaseDate, referenceDate]
  );

  const isAnniversaryCredit = benefit ? isAnnualCredit(benefit) : false;
  const fallbackYear = year ?? (referenceDate ? referenceDate.getFullYear() : null);
  const defaultYear = isAnniversaryCredit ? (cycle?.cycleStartYear ?? fallbackYear) : fallbackYear;

  const [selectedYear, setSelectedYear] = React.useState<number | null>(defaultYear);
  const [prevYear, setPrevYear] = React.useState<number | null>(defaultYear);
  if (prevYear !== defaultYear) {
    setPrevYear(defaultYear);
    setSelectedYear(defaultYear);
  }

  const [prevTrackKey, setPrevTrackKey] = React.useState<string>("");
  const [customAmount, setCustomAmount] = React.useState<string>("");
  const [usageError, setUsageError] = React.useState<string | null>(null);

  const currentTrackKey = `${open}-${benefit?.id ?? ""}-${selectedYear ?? ""}-${Boolean(referenceDate)}-${benefit?.perceivedValue ?? ""}-${benefit?.annualValue ?? ""}`;
  if (prevTrackKey !== currentTrackKey) {
    setPrevTrackKey(currentTrackKey);
    const initialUsed =
      benefit && selectedYear !== null && referenceDate
        ? getBenefitAnnualValueUsed(benefit, selectedYear, effectiveBaseDate, referenceDate)
        : 0;
    setCustomAmount(benefit ? String(initialUsed) : "");
    setUsageError(null);
  }

  if (!benefit || selectedYear === null || !referenceDate || !cycle) return null;

  const perceivedValue = getBenefitPerceivedValue(benefit);
  const isCustomPerceived = hasCustomPerceivedValue(benefit);
  const currentUsed = getBenefitAnnualValueUsed(
    benefit,
    selectedYear,
    effectiveBaseDate,
    referenceDate
  );
  const rawUsed = getBenefitRawAnnualValueUsed(
    benefit,
    selectedYear,
    effectiveBaseDate,
    referenceDate
  );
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
  const termInfo = isAnniversaryCredit
    ? { dateStr: cycle.nextAnniversaryDate, daysLeft: cycle.daysUntilNextRefresh }
    : getBenefitTermResetInfo(
        benefit,
        selectedYear,
        referenceDate.getMonth(),
        referenceDate,
        userCard?.renewalDate
      );
  const daysLeft = termInfo.daysLeft;
  const nextResetDisplayDate = termInfo.dateStr;
  const endBannerText = formatBenefitEndNote(benefit);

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-2xl">
      <DialogContent className="relative space-y-4">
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
                <DialogTitle className="text-lg font-semibold leading-snug">
                  {benefit.name}
                </DialogTitle>
                <Badge variant="outline" className="text-xs capitalize">
                  {getResetPeriodBadge()}
                </Badge>
              </div>
              <DialogDescription className="mt-1 text-xs sm:text-sm leading-relaxed">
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

        {endBannerText && (
          <div className="flex items-start gap-2.5 rounded-lg border border-amber-300/80 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <span className="font-semibold">Scheduled to end: </span>
              <span>{endBannerText.replace(/^Ends\s+/i, "")}</span>
            </div>
          </div>
        )}

        {/* Progress & Renewal Summary Card */}
        <div className="rounded-lg border border-border bg-card p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-foreground">
              {selectedYear} Utilization Progress:{" "}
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

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground pt-2 border-t border-border/50">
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

            <div className="flex flex-wrap items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5" />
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
                className="text-xs px-2 py-0.5"
              >
                {isCompleted
                  ? "Cycle Complete"
                  : daysLeft > 0
                    ? `${formatDaysCountdown(daysLeft)} left`
                    : "Resets Today"}
              </Badge>
            </div>
          </div>

          {isAnniversaryCredit ? (
            <div className="text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-border/40">
              <span>
                Anniversary cycle: <span className="font-medium text-foreground">{cycle.cycleLabel}</span>
              </span>
              <span>Refreshes every year after anniversary</span>
            </div>
          ) : (
            <div className="text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-border/40">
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

        {/* Year Navigator & Primary One-Touch Toggle */}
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

        {/* Quick Amount Logging & Presets */}
        {totalValue > 0 && (
          <div className="rounded-lg border border-border bg-subtle/50 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                Quick Redemptions
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 min-h-9 sm:min-h-0 sm:h-7 lg:h-7 px-2.5 text-xs"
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
                      className="h-9 min-h-9 sm:min-h-0 sm:h-7 lg:h-7 px-2.5 text-xs"
                      onClick={() => handleAddIncrement(50)}
                    >
                      + $50
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 min-h-9 sm:min-h-0 sm:h-7 lg:h-7 px-2.5 text-xs"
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
                  className="h-9 min-h-9 sm:min-h-0 sm:h-7 lg:h-7 px-2.5 text-xs"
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
              className="flex items-center gap-2 pt-2 border-t border-border/60"
            >
              <div className="relative flex-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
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
                  className="h-10 sm:h-9 pl-7 text-base sm:text-sm"
                />
              </div>
              <Button type="submit" size="sm" variant="secondary" className="h-10 sm:h-9 px-3.5 text-xs font-medium">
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

        {/* Secondary Details & Settings */}
        <div className="space-y-3 border-t border-border/60 pt-3.5">
          <BenefitPerceivedValueEditor
            benefit={benefit}
            open={open}
            onSave={(nextPerceivedValue) =>
              handleUpdateBenefit(benefit.id, { perceivedValue: nextPerceivedValue })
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
