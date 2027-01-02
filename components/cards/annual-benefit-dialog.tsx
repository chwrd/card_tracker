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
  getFourYearRedeemedYears,
  getNextResetDate,
  hasCustomPerceivedValue,
  isAnnualCredit,
  isTrustedTravelerCredit,
  MIN_BENEFIT_YEAR,
  parseLocalDate,
  pruneFourYearCooldownEntries,
  reconcileFourYearBenefitState,
  stepFourYearCreditYear,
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
  const isFourYearCredit = benefit
    ? benefit.resetPeriod === "four_years" || isTrustedTravelerCredit(benefit)
    : false;
  const currentYear = referenceDate ? referenceDate.getFullYear() : null;
  const fourYearRedeemedYears = React.useMemo(() => {
    if (!benefit || !isFourYearCredit || !referenceDate) return [];
    return getFourYearRedeemedYears(benefit, referenceDate);
  }, [benefit, isFourYearCredit, referenceDate]);
  const lastFourYearRedeemedYear =
    fourYearRedeemedYears.length > 0
      ? fourYearRedeemedYears[fourYearRedeemedYears.length - 1]
      : null;
  const activeFourYearRedemptionDate = React.useMemo(() => {
    if (!benefit || !isFourYearCredit || !referenceDate) return "";
    if (!isValidIsoDateString(benefit.resetDate)) return "";
    if (benefit.resetDate <= toISODateString(referenceDate)) return "";
    if (benefit.usedValue <= 0 && lastFourYearRedeemedYear === null) return "";
    const parsedReset = parseLocalDate(benefit.resetDate);
    if (Number.isNaN(parsedReset.getTime())) return "";
    const targetYear = parsedReset.getFullYear() - 4;
    const targetMonth = parsedReset.getMonth();
    const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    return toISODateString(
      new Date(targetYear, targetMonth, Math.min(parsedReset.getDate(), daysInMonth))
    );
  }, [benefit, isFourYearCredit, referenceDate, lastFourYearRedeemedYear]);
  const activeFourYearRedemptionYear = activeFourYearRedemptionDate
    ? parseLocalDate(activeFourYearRedemptionDate).getFullYear()
    : lastFourYearRedeemedYear !== null &&
        currentYear !== null &&
        lastFourYearRedeemedYear + 4 > currentYear
      ? lastFourYearRedeemedYear
      : null;
  const fallbackYear =
    year !== undefined && currentYear !== null
      ? Math.max(MIN_BENEFIT_YEAR, Math.min(year, currentYear))
      : (year ?? currentYear);
  const rawDefaultYear = isFourYearCredit
    ? (activeFourYearRedemptionYear ?? fallbackYear)
    : isAnniversaryCredit
      ? (cycle?.cycleStartYear ?? fallbackYear)
      : fallbackYear;
  const defaultYear =
    rawDefaultYear !== null && currentYear !== null
      ? Math.max(MIN_BENEFIT_YEAR, Math.min(rawDefaultYear, currentYear))
      : rawDefaultYear;

  const [selectedYear, setSelectedYear] = useBenefitDialogYear(
    defaultYear,
    `${open}-${benefit?.id ?? ""}-${year ?? ""}`
  );

  const [prevTrackKey, setPrevTrackKey] = React.useState<string>("");
  const [customAmount, setCustomAmount] = React.useState<string>("");
  const [usageError, setUsageError] = React.useState<string | null>(null);
  const [redemptionDraft, setRedemptionDraft] = React.useState<string>("");
  const [redemptionError, setRedemptionError] = React.useState<string | null>(null);

  const derivedRedemptionDate = React.useMemo(() => {
    if (!benefit || !isFourYearCredit || selectedYear === null) return "";
    const storedForYear = benefit.redemptionDates?.[String(selectedYear)];
    if (storedForYear && isValidIsoDateString(storedForYear)) {
      return storedForYear;
    }
    if (activeFourYearRedemptionDate && activeFourYearRedemptionYear === selectedYear) {
      return activeFourYearRedemptionDate;
    }
    if (
      benefit.annualCompletion &&
      Number(benefit.annualCompletion[String(selectedYear)]) > 0 &&
      isValidIsoDateString(benefit.resetDate)
    ) {
      const parsedReset = parseLocalDate(benefit.resetDate);
      if (!Number.isNaN(parsedReset.getTime())) {
        const targetYear = parsedReset.getFullYear() - 4;
        if (targetYear === selectedYear) {
          const targetMonth = parsedReset.getMonth();
          const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
          return toISODateString(
            new Date(targetYear, targetMonth, Math.min(parsedReset.getDate(), daysInMonth))
          );
        }
      }
    }
    return "";
  }, [
    benefit,
    isFourYearCredit,
    activeFourYearRedemptionDate,
    activeFourYearRedemptionYear,
    selectedYear,
  ]);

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
    : isFourYearCredit && derivedRedemptionDate
      ? (() => {
          const dateStr = getNextResetDate("four_years", parseLocalDate(derivedRedemptionDate));
          const target = parseLocalDate(dateStr);
          const ref = new Date(
            referenceDate.getFullYear(),
            referenceDate.getMonth(),
            referenceDate.getDate()
          );
          const daysLeft = Math.round(
            (target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24)
          );
          return { dateStr, daysLeft };
        })()
      : getBenefitTermResetInfo(
          benefit,
          selectedYear,
          referenceDate.getMonth(),
          referenceDate,
          userCard?.renewalDate
        );
  const daysLeft = termInfo.daysLeft;
  const nextResetDisplayDate = termInfo.dateStr;
  const isHistoricalFourYearRedemption =
    isFourYearCredit &&
    (isCompleted || currentUsed > 0) &&
    !derivedRedemptionDate;
  const isFourYearResetMatch =
    isFourYearCredit &&
    (Boolean(derivedRedemptionDate) ||
      (isValidIsoDateString(benefit.resetDate) &&
        parseLocalDate(benefit.resetDate).getFullYear() - 4 === selectedYear));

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
    if (isFourYearCredit) {
      const todayIso = toISODateString(referenceDate);
      const nextAnnualCompletion: Record<string, number> = {
        ...(benefit.annualCompletion || {}),
      };
      const nextRedemptionDates: Record<string, string> = {
        ...(benefit.redemptionDates || {}),
      };
      if (newPerceivedVal <= 0) {
        delete nextAnnualCompletion[String(selectedYear)];
        delete nextRedemptionDates[String(selectedYear)];
        const reconciled = reconcileFourYearBenefitState({
          annualCompletion: nextAnnualCompletion,
          todayStr: todayIso,
          currentResetDate: benefit.resetDate,
          redemptionDates: nextRedemptionDates,
        });
        setCustomAmount("0");
        setRedemptionDraft("");
        await handleUpdateBenefit(benefit.id, {
          usedValue: reconciled.usedValue,
          resetDate: reconciled.resetDate,
          annualCompletion: nextAnnualCompletion,
          redemptionDates: nextRedemptionDates,
        });
        return;
      }

      const fallbackDate =
        selectedYear === referenceDate.getFullYear()
          ? todayIso
          : toISODateString(
              new Date(
                selectedYear,
                referenceDate.getMonth(),
                Math.min(
                  referenceDate.getDate(),
                  new Date(selectedYear, referenceDate.getMonth() + 1, 0).getDate()
                )
              )
            );
      const activeRedemptionDate =
        redemptionDateOverride && isValidIsoDateString(redemptionDateOverride)
          ? redemptionDateOverride
          : derivedRedemptionDate || fallbackDate;
      const newRedemptionYear = parseLocalDate(activeRedemptionDate).getFullYear();
      const clamped = totalValue > 0 ? Math.min(totalValue, Math.max(0, newPerceivedVal)) : 0;
      const rawTarget =
        totalValue === 0
          ? benefit.annualValue > 0
            ? benefit.annualValue
            : Math.max(1, newPerceivedVal)
          : convertPerceivedUsedToRawUsed(benefit, clamped);

      if (selectedYear !== newRedemptionYear) {
        delete nextAnnualCompletion[String(selectedYear)];
        delete nextRedemptionDates[String(selectedYear)];
      }
      nextAnnualCompletion[String(newRedemptionYear)] = rawTarget;
      nextRedemptionDates[String(newRedemptionYear)] = activeRedemptionDate;
      const prunedAnnualCompletion = pruneFourYearCooldownEntries(
        nextAnnualCompletion,
        newRedemptionYear
      );
      const prunedRedemptionDates = pruneFourYearCooldownEntries(
        nextRedemptionDates,
        newRedemptionYear
      );

      const reconciled = reconcileFourYearBenefitState({
        annualCompletion: prunedAnnualCompletion,
        todayStr: todayIso,
        changedRedemptionDate: activeRedemptionDate,
        currentResetDate: benefit.resetDate,
        redemptionDates: prunedRedemptionDates,
      });

      setCustomAmount(totalValue === 0 ? "0" : String(clamped));
      setRedemptionDraft(activeRedemptionDate);
      setSelectedYear(newRedemptionYear);
      await handleUpdateBenefit(benefit.id, {
        usedValue: reconciled.usedValue,
        resetDate: reconciled.resetDate,
        annualCompletion: prunedAnnualCompletion,
        redemptionDates: prunedRedemptionDates,
      });
      return;
    }

    const nextResetDateArg =
      isAnniversaryCredit && selectedYear === cycle.cycleStartYear
        ? cycle.nextAnniversaryDate
        : undefined;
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
    const maxYear = referenceDate.getFullYear();
    const parsedYear = parseLocalDate(nextDate).getFullYear();
    if (parsedYear < MIN_BENEFIT_YEAR) {
      setRedemptionError(`Redemption year cannot be before ${MIN_BENEFIT_YEAR}.`);
      return;
    }
    if (parsedYear > maxYear) {
      setRedemptionError(`Redemption year cannot be after ${maxYear}.`);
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

  const maxYear = referenceDate.getFullYear();
  const prevSteppedYear = isFourYearCredit
    ? stepFourYearCreditYear(selectedYear, -1, fourYearRedeemedYears, maxYear, MIN_BENEFIT_YEAR)
    : Math.max(MIN_BENEFIT_YEAR, selectedYear - 1);
  const canGoPrevYear = prevSteppedYear !== selectedYear && prevSteppedYear >= MIN_BENEFIT_YEAR;
  const nextSteppedYear = isFourYearCredit
    ? stepFourYearCreditYear(selectedYear, 1, fourYearRedeemedYears, maxYear, MIN_BENEFIT_YEAR)
    : Math.min(maxYear, selectedYear + 1);
  const canGoNextYear = nextSteppedYear !== selectedYear && nextSteppedYear <= maxYear;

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
            {benefit.resetPeriod === "one_time"
              ? "Utilization Progress: "
              : `${selectedYear} Utilization Progress: `}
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
                {isFourYearCredit && !isCompleted && currentUsed <= 0 ? (
                  <>
                    <span>Available to redeem</span>
                    <Badge variant="secondary" className="px-2 py-0.5 text-xs">
                      Available
                    </Badge>
                  </>
                ) : isHistoricalFourYearRedemption ? (
                  <>
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span>Next eligible {selectedYear + 4}</span>
                    <Badge variant="outline" className="px-2 py-0.5 text-xs">
                      Cycle Complete
                    </Badge>
                  </>
                ) : (
                  <>
                    <CalendarClock className="h-3.5 w-3.5" />
                    <span>
                      {isFourYearCredit
                        ? `Next eligible ${formatDate(nextResetDisplayDate)}`
                        : `Resets ${formatDate(nextResetDisplayDate)}`}
                    </span>
                    <Badge
                      variant={
                        isCompleted
                          ? isFourYearCredit && isFourYearResetMatch && daysLeft > 0
                            ? "success"
                            : "outline"
                          : daysLeft <= 0
                            ? "destructive"
                            : daysLeft <= 30
                              ? "warning"
                              : "secondary"
                      }
                      className="px-2 py-0.5 text-xs tabular-nums"
                    >
                      {isCompleted
                        ? isFourYearCredit && isFourYearResetMatch && daysLeft > 0
                          ? `${formatDaysCountdown(daysLeft)} left`
                          : "Cycle Complete"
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
        minYear: MIN_BENEFIT_YEAR,
        prevYearDisabled: !canGoPrevYear,
        maxYear,
        nextYearDisabled: !canGoNextYear,
        hideStepper: benefit.resetPeriod === "one_time" && !isFourYearCredit,
        onYearChange: (delta) =>
          setSelectedYear((y) => {
            if (y === null) return null;
            return isFourYearCredit
              ? stepFourYearCreditYear(y, delta, fourYearRedeemedYears, maxYear, MIN_BENEFIT_YEAR)
              : delta < 0 && y + delta < MIN_BENEFIT_YEAR
                ? y
                : delta > 0 && y + delta > maxYear
                  ? y
                  : y + delta;
          }),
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
                ) : isHistoricalFourYearRedemption ? (
                  <Badge variant="success" className="text-xs px-2 py-0.5 font-medium">
                    Redeemed in {selectedYear}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-surface text-xs px-2 py-0.5 font-medium text-muted-foreground">
                    Not redeemed
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {!derivedRedemptionDate && !isHistoricalFourYearRedemption ? (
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
              min={`${MIN_BENEFIT_YEAR}-01-01`}
              max={`${maxYear}-12-31`}
              value={redemptionDraft}
              onChange={(e) => {
                const next = e.target.value;
                setRedemptionDraft(next);
                if (redemptionError) setRedemptionError(null);
                const trimmed = next.trim();
                if (!trimmed) {
                  if (derivedRedemptionDate || isHistoricalFourYearRedemption) {
                    void handleCommitRedemptionDate(undefined);
                  }
                  return;
                }
                if (isValidIsoDateString(trimmed) && trimmed !== derivedRedemptionDate) {
                  const parsedYear = Number(trimmed.slice(0, 4));
                  if (parsedYear >= MIN_BENEFIT_YEAR && parsedYear <= maxYear) {
                    void handleCommitRedemptionDate(trimmed);
                  } else if (parsedYear < MIN_BENEFIT_YEAR) {
                    setRedemptionError(`Redemption year cannot be before ${MIN_BENEFIT_YEAR}.`);
                  } else if (parsedYear > maxYear) {
                    setRedemptionError(`Redemption year cannot be after ${maxYear}.`);
                  }
                }
              }}
              onBlur={() => {
                const trimmed = redemptionDraft.trim();
                if (!trimmed) return;
                if (!isValidIsoDateString(trimmed)) {
                  setRedemptionError("Enter a valid redemption date.");
                } else {
                  const parsedYear = Number(trimmed.slice(0, 4));
                  if (parsedYear < MIN_BENEFIT_YEAR) {
                    setRedemptionError(`Redemption year cannot be before ${MIN_BENEFIT_YEAR}.`);
                  } else if (parsedYear > maxYear) {
                    setRedemptionError(`Redemption year cannot be after ${maxYear}.`);
                  }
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
              Sets the next eligible reset date 4 years after redemption and skips the years in between.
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
