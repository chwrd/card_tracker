"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  BenefitDialogShell,
  useBenefitDialogYear,
  type BenefitDialogCardSummary,
} from "@/components/cards/benefit-dialog-shell";
import { BenefitDescriptionEditor } from "@/components/cards/benefit-description-editor";
import { BenefitActivationEditor } from "@/components/cards/benefit-activation-editor";
import { BenefitPerceivedValueEditor } from "@/components/cards/benefit-perceived-value-editor";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { isValidIsoDateString, parseBoundedNumber } from "@/lib/input-validation";
import {
  convertPerceivedUsedToRawUsed,
  formatCurrency,
  formatDate,
  formatDaysCountdown,
  getAnnualAnniversaryCycle,
  getBenefitAnnualValueUsed,
  getBenefitPerceivedValue,
  getBenefitRawAnnualValueUsed,
  getBenefitTermResetInfo,
  getNextResetDate,
  hasCustomPerceivedValue,
  isAnnualCredit,
  parseLocalDate,
  toISODateString,
  cn,
} from "@/lib/utils";
import type { Benefit } from "@/lib/types";
import { CalendarCheck, CalendarClock, Check, RotateCcw, X } from "lucide-react";

interface AnnualBenefitDialogProps {
  benefit: Benefit | null;
  card?: BenefitDialogCardSummary;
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
  onDelete?: () => void;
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
  onDelete,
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
  const isFourYearCredit = benefit?.resetPeriod === "four_years";
  const fallbackYear = year ?? (referenceDate ? referenceDate.getFullYear() : null);
  const defaultYear = isAnniversaryCredit ? (cycle?.cycleStartYear ?? fallbackYear) : fallbackYear;

  const [selectedYear, setSelectedYear] = useBenefitDialogYear(defaultYear);

  const [prevTrackKey, setPrevTrackKey] = React.useState<string>("");
  const [customAmount, setCustomAmount] = React.useState<string>("");
  const [usageError, setUsageError] = React.useState<string | null>(null);
  const [redemptionDraft, setRedemptionDraft] = React.useState<string>("");
  const [redemptionError, setRedemptionError] = React.useState<string | null>(null);

  const derivedRedemptionDate = React.useMemo(() => {
    if (!benefit || !isFourYearCredit || selectedYear === null || !referenceDate) return "";
    const used = getBenefitRawAnnualValueUsed(
      benefit,
      selectedYear,
      effectiveBaseDate,
      referenceDate
    );
    if (used <= 0 || !isValidIsoDateString(benefit.resetDate)) return "";
    const parsedReset = parseLocalDate(benefit.resetDate);
    if (Number.isNaN(parsedReset.getTime())) return "";
    const targetYear = parsedReset.getFullYear() - 4;
    const targetMonth = parsedReset.getMonth();
    const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    return toISODateString(
      new Date(targetYear, targetMonth, Math.min(parsedReset.getDate(), daysInMonth))
    );
  }, [benefit, isFourYearCredit, selectedYear, effectiveBaseDate, referenceDate]);

  const currentTrackKey = `${open}-${benefit?.id ?? ""}-${selectedYear ?? ""}-${Boolean(referenceDate)}-${benefit?.perceivedValue ?? ""}-${benefit?.annualValue ?? ""}-${derivedRedemptionDate}`;
  if (prevTrackKey !== currentTrackKey) {
    setPrevTrackKey(currentTrackKey);
    const initialUsed =
      benefit && selectedYear !== null && referenceDate
        ? getBenefitAnnualValueUsed(benefit, selectedYear, effectiveBaseDate, referenceDate)
        : 0;
    setCustomAmount(benefit ? String(initialUsed) : "");
    setUsageError(null);
    setRedemptionDraft(derivedRedemptionDate);
    setRedemptionError(null);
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

  const handleSetUsage = async (newPerceivedVal: number, redemptionDateOverride?: string) => {
    setUsageError(null);
    const activeRedemptionDate = isFourYearCredit
      ? (redemptionDateOverride && isValidIsoDateString(redemptionDateOverride)
          ? redemptionDateOverride
          : derivedRedemptionDate || toISODateString(referenceDate))
      : undefined;
    const nextResetDateArg = isFourYearCredit
      ? newPerceivedVal <= 0
        ? toISODateString(referenceDate)
        : getNextResetDate("four_years", parseLocalDate(activeRedemptionDate!))
      : isAnniversaryCredit && selectedYear === cycle.cycleStartYear
        ? cycle.nextAnniversaryDate
        : undefined;
    if (newPerceivedVal <= 0) {
      setCustomAmount("0");
      if (isFourYearCredit) setRedemptionDraft("");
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
    if (isFourYearCredit && activeRedemptionDate) setRedemptionDraft(activeRedemptionDate);
    await onUpdateUsage(benefit.id, rawTarget, nextResetDateArg, selectedYear);
  };

  const handleCommitRedemptionDate = async (nextDate: string | undefined) => {
    if (nextDate === undefined) {
      setRedemptionError(null);
      setRedemptionDraft("");
      await handleSetUsage(0);
      return;
    }
    if (!isValidIsoDateString(nextDate)) {
      setRedemptionError("Enter a valid redemption date.");
      return;
    }
    setRedemptionError(null);
    setRedemptionDraft(nextDate);
    await handleSetUsage(totalValue > 0 ? totalValue : 1, nextDate);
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
    <BenefitDialogShell
      open={open}
      onOpenChange={onOpenChange}
      benefit={benefit}
      card={card}
      badgeLabel={getResetPeriodBadge()}
      onDelete={onDelete}
      description={
        <>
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
        </>
      }
      progressSummary={{
        left: (
          <>
            {selectedYear} Utilization Progress:{" "}
            {isCompleted ? (
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                100% Used
              </span>
            ) : (
              <span className="font-semibold text-foreground">
                {percent}% ({formatCurrency(currentUsed)} used)
              </span>
            )}
          </>
        ),
        right: (
          <>
            {formatCurrency(currentUsed)} / {formatCurrency(totalValue)}
            {isCustomPerceived && (
              <span className="ml-1 font-normal text-muted-foreground">
                ({formatCurrency(benefit.annualValue)} face)
              </span>
            )}
          </>
        ),
        value: totalValue > 0 ? currentUsed : isCompleted ? 1 : 0,
        max: Math.max(1, totalValue),
        footer: (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-2 text-xs text-muted-foreground">
              <span>
                {totalValue > 0 ? (
                  remaining > 0 ? (
                    <>
                      <span className="font-medium text-foreground">{formatCurrency(remaining)}</span> remaining to use
                    </>
                  ) : (
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">✓ Fully redeemed</span>
                  )
                ) : isCompleted ? (
                  "Perk utilized"
                ) : (
                  "Perk available"
                )}
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                {isFourYearCredit && !isCompleted && daysLeft <= 0 ? (
                  <span>Available to redeem</span>
                ) : (
                  <>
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
                      className="px-2 py-0.5 text-xs"
                    >
                      {isCompleted
                        ? "Cycle Complete"
                        : daysLeft > 0
                          ? `${formatDaysCountdown(daysLeft)} left`
                          : "Resets Today"}
                    </Badge>
                  </>
                )}
              </div>
            </div>

            {isAnniversaryCredit ? (
              <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border/40 pt-1.5 text-xs text-muted-foreground">
                <span>
                  Anniversary cycle: <span className="font-medium text-foreground">{cycle.cycleLabel}</span>
                </span>
                <span>Refreshes every year after anniversary</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-border/40 pt-1.5 text-xs text-muted-foreground">
                <span>
                  {benefit.resetPeriod === "semi_annual"
                    ? "Semi-annual schedule (Jan–Jun / Jul–Dec)"
                    : benefit.resetPeriod === "calendar_year"
                      ? "Calendar year schedule (Jan 1 – Dec 31)"
                      : benefit.resetPeriod === "four_years"
                        ? "Resets 4 years after redemption date"
                        : benefit.resetPeriod === "one_time"
                          ? "One-time benefit"
                          : "Recurring benefit"}
                </span>
              </div>
            )}
          </>
        ),
      }}
      yearBar={{
        selectedYear,
        onYearChange: (delta) =>
          setSelectedYear((y) => (y === null ? null : y + delta)),
        actions: (
          <>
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
          </>
        ),
      }}
    >

        {/* Quick Amount Logging & Presets (only for recurring monetary credits) */}
        {totalValue > 0 && benefit.type === "credit" && benefit.resetPeriod !== "one_time" && (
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

        {/* 4-Year Redemption Date Editor */}
        {isFourYearCredit && (
          <div className="rounded-lg border border-border bg-subtle/50 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <CalendarCheck className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="text-xs font-semibold text-foreground">
                  Redemption Date
                </span>
                {derivedRedemptionDate ? (
                  <Badge variant="success" className="text-xs px-2 py-0.5 font-medium">
                    Next eligible {formatDate(nextResetDisplayDate)}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-surface text-xs px-2 py-0.5 font-medium text-muted-foreground">
                    Not redeemed
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {!derivedRedemptionDate ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCommitRedemptionDate(toISODateString(referenceDate))}
                    className="h-9 min-h-9 sm:min-h-0 sm:h-7 lg:h-7 px-2.5 text-xs font-medium"
                  >
                    Set Today
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCommitRedemptionDate(undefined)}
                    className="h-9 min-h-9 sm:min-h-0 sm:h-7 lg:h-7 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    <X className="mr-1 h-3.5 w-3.5" />
                    Clear
                  </Button>
                )}
              </div>
            </div>

            <Input
              type="date"
              aria-label="Credit redemption date"
              value={redemptionDraft}
              onChange={(e) => {
                const next = e.target.value;
                setRedemptionDraft(next);
                if (redemptionError) setRedemptionError(null);
                const trimmed = next.trim();
                if (!trimmed) {
                  if (derivedRedemptionDate) void handleCommitRedemptionDate(undefined);
                  return;
                }
                if (isValidIsoDateString(trimmed) && trimmed !== derivedRedemptionDate) {
                  void handleCommitRedemptionDate(trimmed);
                }
              }}
              onBlur={() => {
                const trimmed = redemptionDraft.trim();
                if (trimmed && !isValidIsoDateString(trimmed)) {
                  setRedemptionError("Enter a valid redemption date.");
                }
              }}
              className="h-10 sm:h-9 w-full text-base sm:text-sm"
            />
            {redemptionError && (
              <p className="text-xs text-crimson" role="alert">
                {redemptionError}
              </p>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">
              Sets the next eligible reset date to 4 years from the date your credit posted.
            </p>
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
            onSave={async (activatedDate) => {
              await handleUpdateBenefit(benefit.id, { activatedDate });
              if (benefit.resetPeriod === "one_time") {
                if (activatedDate && !isCompleted) {
                  const fullRaw =
                    benefit.annualValue > 0 ? benefit.annualValue : Math.max(1, totalValue);
                  await onUpdateUsage(benefit.id, fullRaw, undefined, selectedYear);
                } else if (!activatedDate && isCompleted) {
                  await onUpdateUsage(benefit.id, 0, undefined, selectedYear);
                }
              }
            }}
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
