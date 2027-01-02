"use client";

import * as React from "react";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { useLocalStorageFlag } from "@/lib/hooks/use-local-storage-flag";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { FilterModal } from "@/components/ui/filter-modal";
import { renderEmptyWalletState } from "@/components/cards/empty-wallet-state";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BenefitTrackerCard } from "@/components/cards/benefit-tracker-card";
import { BenefitActionDialog } from "@/components/cards/benefit-action-dialog";
import { CardArtwork } from "@/components/cards/card-artwork";
import {
  collectBenefitSunsetNotices,
  SunsetNoticesCard,
} from "@/components/cards/sunset-notices-card";
import {
  calculateBenefitUsedValue,
  cn,
  formatCurrency,
  getAnnualBenefitCycleYear,
  getBenefitPerceivedValue,
  getBenefitRawAnnualValueUsed,
  getBenefitTermResetInfo,
  getQuarterIndexFromMonth,
  getSemiAnnualCompletionTargetRaw,
  isAnnualCredit,
  isBenefitCompleteForPeriod,
  isBenefitEnded,
  isBenefitEndedForMonth,
  isBenefitHidden,
  isBenefitMonthCompleted,
  isBenefitQuarterCompleted,
  isOtherCredit,
  isYearTrackedCredit,
  MIN_BENEFIT_YEAR,
  MONTH_NAMES,
  parseLocalDate,
  resolveBenefitUsageYear,
} from "@/lib/utils";
import type { Benefit, UserCard } from "@/lib/types";
import { exportCalendarToFile } from "@/lib/ics-export";
import { showToast } from "@/components/providers/database-provider";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Lightbulb,
  RotateCcw,
  X,
} from "lucide-react";

const TIP_DISMISS_KEY = "howcard_dismiss_posting_tip";

export default function CalendarPage() {
  const {
    loading,
    todayStr,
    activeWalletCards,
    resetBenefitsUsage,
    restoreDefaultWalletCards,
    setBenefitMonthCompletion,
    setBenefitQuarterCompletion,
    updateBenefitUsage,
    transferBonuses,
    transferPartners,
  } = useTrackerData();

  const isHydrated = useHydrated();
  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : isHydrated ? new Date() : null),
    [todayStr, isHydrated]
  );
  const [selectedYearOverride, setSelectedYearOverride] = React.useState<number | null>(null);
  const [selectedMonthOverride, setSelectedMonthOverride] = React.useState<number | null>(null);
  const selectedYear = selectedYearOverride ?? (today ? today.getFullYear() : 0);
  const selectedMonth = selectedMonthOverride ?? (today ? today.getMonth() : 0);
  const [cardFilter, setCardFilter] = React.useState("all");
  const [kindFilterOverride, setKindFilterOverride] = React.useState<
    "credits" | "benefits" | "all" | null
  >(null);
  const [statusFilter, setStatusFilter] = React.useState<"all" | "remaining" | "completed">("all");
  const [pendingBenefitIds, setPendingBenefitIds] = React.useState<Set<string>>(() => new Set());

  const { hasWalletCredits, hasWalletPerks } = React.useMemo(() => {
    let creditsFound = false;
    let perksFound = false;
    for (const { card } of activeWalletCards) {
      for (const b of card.benefits) {
        if (isBenefitHidden(b)) continue;
        if (today && isBenefitEnded(b, today)) continue;
        if (b.type === "credit") creditsFound = true;
        else perksFound = true;
      }
    }
    return { hasWalletCredits: creditsFound, hasWalletPerks: perksFound };
  }, [activeWalletCards, today]);

  const defaultKindFilter: "credits" | "benefits" | "all" =
    !hasWalletCredits && hasWalletPerks ? "all" : "credits";
  const kindFilter: "credits" | "benefits" | "all" =
    kindFilterOverride ?? defaultKindFilter;
  const setKindFilter = setKindFilterOverride;
  const activeCalendarFilterCount =
    (cardFilter !== "all" ? 1 : 0) +
    (kindFilter !== defaultKindFilter ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0);

  const [pinnedStatuses, setPinnedStatuses] = React.useState<Record<string, boolean>>({});
  const filterScopeKey = `${selectedYear}-${selectedMonth}-${cardFilter}-${kindFilter}-${statusFilter}`;
  const [prevFilterScopeKey, setPrevFilterScopeKey] = React.useState(filterScopeKey);
  if (filterScopeKey !== prevFilterScopeKey) {
    setPrevFilterScopeKey(filterScopeKey);
    if (Object.keys(pinnedStatuses).length > 0) {
      setPinnedStatuses({});
    }
  }
  const [resetConfirmOpen, setResetConfirmOpen] = React.useState(false);
  const [isResetting, setIsResetting] = React.useState(false);

  const [isTipDismissed, setIsTipDismissed] = useLocalStorageFlag(TIP_DISMISS_KEY, true, true);
  const tipDismissed = isTipDismissed;

  const handleDismissTip = React.useCallback(() => {
    setIsTipDismissed(true);
  }, [setIsTipDismissed]);

  const handleToggleTip = React.useCallback(() => {
    setIsTipDismissed((prev) => !prev);
  }, [setIsTipDismissed]);

  const handleExportCalendar = React.useCallback(async () => {
    try {
      const outcome = await exportCalendarToFile(
        {
          walletCards: activeWalletCards,
          transferBonuses,
          transferPartners,
          year: selectedYear,
          referenceDate: today ?? new Date(),
        },
        `howcard-calendar-${selectedYear}.ics`
      );
      if (outcome === "cancelled") return;
      showToast({
        type: "success",
        title: "Calendar Exported",
        message: `Exported ${selectedYear} statement credit expirations, card renewals, and transfer bonus deadlines to .ics.`,
      });
    } catch (err) {
      console.error("Failed to export calendar:", err);
      showToast({
        type: "warning",
        title: "Export Failed",
        message: "Could not export calendar file.",
      });
    }
  }, [activeWalletCards, selectedYear, today, transferBonuses, transferPartners]);

  const selectedCard = React.useMemo(() => {
    if (cardFilter === "all") return null;
    return activeWalletCards.find((c) => c.card.id === cardFilter)?.card || null;
  }, [activeWalletCards, cardFilter]);

  // Dialog for modifying credit completion and viewing details
  const [selectedBenefitAction, setSelectedBenefitAction] = React.useState<{
    benefit: Benefit;
    card: (typeof activeWalletCards)[number]["card"];
    userCard?: (typeof activeWalletCards)[number]["userCard"];
  } | null>(null);

  const handleEditCredit = React.useCallback(
    (
      card: (typeof activeWalletCards)[number]["card"],
      benefit: Benefit,
      userCard?: (typeof activeWalletCards)[number]["userCard"]
    ) => {
      setSelectedBenefitAction({ benefit, card, userCard });
    },
    []
  );

  const pinStatusBeforeMutation = React.useCallback(
    (benefit: Benefit, userCard?: UserCard) => {
      const wasComplete = isBenefitCompleteForPeriod(
        benefit,
        today ? resolveBenefitUsageYear(benefit, selectedYear, userCard?.renewalDate, today) : selectedYear,
        selectedMonth,
        today ?? undefined,
        userCard?.renewalDate
      );
      setPinnedStatuses((prev) =>
        benefit.id in prev ? prev : { ...prev, [benefit.id]: wasComplete }
      );
    },
    [selectedMonth, selectedYear, today]
  );

  const handleQuickComplete = React.useCallback(
    async (benefit: Benefit, userCard?: UserCard) => {
      if (pendingBenefitIds.has(benefit.id)) return;
      setPendingBenefitIds((prev) => {
        const next = new Set(prev);
        next.add(benefit.id);
        return next;
      });
      try {
        pinStatusBeforeMutation(benefit, userCard);
        if (benefit.resetPeriod === "monthly") {
          const prevCompleted = isBenefitMonthCompleted(benefit, selectedYear, selectedMonth);
          await setBenefitMonthCompletion(benefit.id, selectedYear, selectedMonth, true);
          showToast({
            type: "success",
            title: "Credit Marked Complete",
            message: `${benefit.name} (${MONTH_NAMES[selectedMonth]} ${selectedYear}) marked used.`,
            action: {
              label: "Undo",
              onClick: async () => {
                await setBenefitMonthCompletion(
                  benefit.id,
                  selectedYear,
                  selectedMonth,
                  prevCompleted
                );
              },
            },
          });
          return;
        }

        if (benefit.resetPeriod === "quarterly") {
          const quarterIdx = getQuarterIndexFromMonth(selectedMonth);
          const prevCompleted = isBenefitQuarterCompleted(benefit, selectedYear, quarterIdx);
          await setBenefitQuarterCompletion(benefit.id, selectedYear, quarterIdx, true);
          showToast({
            type: "success",
            title: "Credit Marked Complete",
            message: `${benefit.name} (Q${quarterIdx + 1} ${selectedYear}) marked used.`,
            action: {
              label: "Undo",
              onClick: async () => {
                await setBenefitQuarterCompletion(
                  benefit.id,
                  selectedYear,
                  quarterIdx,
                  prevCompleted
                );
              },
            },
          });
          return;
        }

        const cycleYear = isAnnualCredit(benefit)
          ? (today
              ? resolveBenefitUsageYear(benefit, selectedYear, userCard?.renewalDate, today)
              : getAnnualBenefitCycleYear(benefit, userCard?.renewalDate, undefined))
          : selectedYear;
        const prevRawUsed = isYearTrackedCredit(benefit)
          ? getBenefitRawAnnualValueUsed(
              benefit,
              cycleYear,
              isAnnualCredit(benefit) ? userCard?.renewalDate : undefined,
              today ?? undefined
            )
          : benefit.usedValue;
        const targetUsed =
          benefit.resetPeriod === "semi_annual"
            ? getSemiAnnualCompletionTargetRaw(
                { annualValue: benefit.annualValue, usedValue: prevRawUsed },
                selectedMonth
              )
            : benefit.annualValue > 0
              ? benefit.annualValue
              : 1;
        const periodSuffix =
          benefit.resetPeriod === "semi_annual"
            ? `${selectedMonth < 6 ? "Jan–Jun" : "Jul–Dec"} ${selectedYear}`
            : String(cycleYear);
        await updateBenefitUsage(benefit.id, targetUsed, undefined, cycleYear, "face");
        showToast({
          type: "success",
          title: "Credit Marked Complete",
          message: `${benefit.name} (${periodSuffix}) marked used.`,
          action: {
            label: "Undo",
            onClick: async () => {
              await updateBenefitUsage(benefit.id, prevRawUsed, undefined, cycleYear, "face");
            },
          },
        });
      } finally {
        setPendingBenefitIds((prev) => {
          const next = new Set(prev);
          next.delete(benefit.id);
          return next;
        });
      }
    },
    [
      pendingBenefitIds,
      pinStatusBeforeMutation,
      selectedMonth,
      selectedYear,
      setBenefitMonthCompletion,
      setBenefitQuarterCompletion,
      today,
      updateBenefitUsage,
    ]
  );

  const handleQuickClear = React.useCallback(
    async (benefit: Benefit, userCard?: UserCard) => {
      if (pendingBenefitIds.has(benefit.id)) return;
      setPendingBenefitIds((prev) => {
        const next = new Set(prev);
        next.add(benefit.id);
        return next;
      });
      try {
        pinStatusBeforeMutation(benefit, userCard);
        if (benefit.resetPeriod === "monthly") {
          const prevCompleted = isBenefitMonthCompleted(benefit, selectedYear, selectedMonth);
          await setBenefitMonthCompletion(benefit.id, selectedYear, selectedMonth, false);
          showToast({
            type: "success",
            title: "Credit Usage Cleared",
            message: `Cleared ${MONTH_NAMES[selectedMonth]} ${selectedYear} usage for ${benefit.name}.`,
            action: {
              label: "Undo",
              onClick: async () => {
                await setBenefitMonthCompletion(
                  benefit.id,
                  selectedYear,
                  selectedMonth,
                  prevCompleted
                );
              },
            },
          });
          return;
        }

        if (benefit.resetPeriod === "quarterly") {
          const quarterIdx = getQuarterIndexFromMonth(selectedMonth);
          const prevCompleted = isBenefitQuarterCompleted(benefit, selectedYear, quarterIdx);
          await setBenefitQuarterCompletion(benefit.id, selectedYear, quarterIdx, false);
          showToast({
            type: "success",
            title: "Credit Usage Cleared",
            message: `Cleared Q${quarterIdx + 1} ${selectedYear} usage for ${benefit.name}.`,
            action: {
              label: "Undo",
              onClick: async () => {
                await setBenefitQuarterCompletion(
                  benefit.id,
                  selectedYear,
                  quarterIdx,
                  prevCompleted
                );
              },
            },
          });
          return;
        }

        const cycleYear = isAnnualCredit(benefit)
          ? (today
              ? resolveBenefitUsageYear(benefit, selectedYear, userCard?.renewalDate, today)
              : getAnnualBenefitCycleYear(benefit, userCard?.renewalDate, undefined))
          : selectedYear;
        const prevRawUsed = isYearTrackedCredit(benefit)
          ? getBenefitRawAnnualValueUsed(
              benefit,
              cycleYear,
              isAnnualCredit(benefit) ? userCard?.renewalDate : undefined,
              today ?? undefined
            )
          : benefit.usedValue;
        const nextRawUsed =
          benefit.resetPeriod === "semi_annual"
            ? selectedMonth >= 6
              ? Math.min(prevRawUsed, Math.round(benefit.annualValue / 2))
              : 0
            : 0;
        const periodSuffix =
          benefit.resetPeriod === "semi_annual"
            ? `${selectedMonth < 6 ? "Jan–Jun" : "Jul–Dec"} ${selectedYear}`
            : String(cycleYear);
        await updateBenefitUsage(benefit.id, nextRawUsed, undefined, cycleYear, "face");
        showToast({
          type: "success",
          title: "Credit Usage Cleared",
          message: `Cleared ${periodSuffix} usage for ${benefit.name}.`,
          action: {
            label: "Undo",
            onClick: async () => {
              await updateBenefitUsage(benefit.id, prevRawUsed, undefined, cycleYear, "face");
            },
          },
        });
      } finally {
        setPendingBenefitIds((prev) => {
          const next = new Set(prev);
          next.delete(benefit.id);
          return next;
        });
      }
    },
    [
      pendingBenefitIds,
      pinStatusBeforeMutation,
      selectedMonth,
      selectedYear,
      setBenefitMonthCompletion,
      setBenefitQuarterCompletion,
      today,
      updateBenefitUsage,
    ]
  );

  // Keep live benefit state updated when toggling
  const liveBenefitForAction = React.useMemo(() => {
    if (!selectedBenefitAction) return null;
    for (const { card } of activeWalletCards) {
      const match = card.benefits.find((b) => b.id === selectedBenefitAction.benefit.id);
      if (match) return match;
    }
    return null;
  }, [activeWalletCards, selectedBenefitAction]);

  // All credits utilization overview (strictly excludes ended credits/benefits for the viewed month)
  const {
    allCredits,
    endedCount,
    endingItems,
    calendarSummary,
  } = React.useMemo(() => {
    const items: {
      card: (typeof activeWalletCards)[number]["card"];
      userCard: (typeof activeWalletCards)[number]["userCard"];
      benefit: Benefit;
    }[] = [];
    let hiddenEnded = 0;
    let totalCredits = 0;
    let usedCredits = 0;

    if (!today) {
      return {
        allCredits: items,
        endedCount: 0,
        endingItems: [],
        calendarSummary: {
          totalCredits: 0,
          usedCredits: 0,
          remainingCredits: 0,
          utilizationPct: 0,
        },
      };
    }

    for (const { card, userCard } of activeWalletCards) {
      if (cardFilter !== "all" && card.id !== cardFilter) continue;
      for (const b of card.benefits) {
        if (isBenefitHidden(b)) continue;
        const isEnded =
          isBenefitEnded(b, today) ||
          isBenefitEndedForMonth(b, selectedYear, selectedMonth, today);
        if (isEnded) {
          if (
            (kindFilter === "credits" && b.type === "credit") ||
            (kindFilter === "benefits" && b.type !== "credit") ||
            kindFilter === "all"
          ) {
            hiddenEnded++;
          }
          continue;
        }

        const usageYear = resolveBenefitUsageYear(b, selectedYear, userCard.renewalDate, today);
        const perceivedMax = getBenefitPerceivedValue(b);
        if (b.type === "credit") {
          totalCredits += perceivedMax;
          usedCredits += Math.min(
            calculateBenefitUsedValue(b, usageYear, today, userCard.renewalDate),
            perceivedMax
          );
        }

        if (kindFilter === "credits" && b.type !== "credit") continue;
        if (kindFilter === "benefits" && b.type === "credit") continue;
        if (kindFilter === "credits" && perceivedMax <= 0 && b.annualValue <= 0) continue;

        const isFull =
          b.id in pinnedStatuses
            ? pinnedStatuses[b.id]
            : isBenefitCompleteForPeriod(b, usageYear, selectedMonth, today, userCard.renewalDate);
        if (statusFilter === "remaining" && isFull) continue;
        if (statusFilter === "completed" && !isFull) continue;

        items.push({ card, userCard, benefit: b });
      }
    }

    items.sort((a, b) => a.benefit.resetDate.localeCompare(b.benefit.resetDate));

    const remainingCredits = Math.max(0, totalCredits - usedCredits);
    const utilizationPct =
      totalCredits > 0 ? Math.round((usedCredits / totalCredits) * 100) : 0;

    return {
      allCredits: items,
      endedCount: hiddenEnded,
      endingItems: collectBenefitSunsetNotices(items),
      calendarSummary: {
        totalCredits,
        usedCredits,
        remainingCredits,
        utilizationPct,
      },
    };
  }, [activeWalletCards, cardFilter, kindFilter, pinnedStatuses, selectedYear, selectedMonth, statusFilter, today]);

  // Group credits by frequency: monthly, quarterly, semi-annual (if any), annual
  // and sort items complete-for-the-term to the bottom of each section
  const creditSections = React.useMemo(() => {
    const sortByCompletion = (
      a: {
        card: (typeof activeWalletCards)[number]["card"];
        userCard: (typeof activeWalletCards)[number]["userCard"];
        benefit: Benefit;
      },
      b: {
        card: (typeof activeWalletCards)[number]["card"];
        userCard: (typeof activeWalletCards)[number]["userCard"];
        benefit: Benefit;
      }
    ) => {
      const aDone =
        a.benefit.id in pinnedStatuses
          ? pinnedStatuses[a.benefit.id]
          : isBenefitCompleteForPeriod(
              a.benefit,
              today
                ? resolveBenefitUsageYear(a.benefit, selectedYear, a.userCard?.renewalDate, today)
                : selectedYear,
              selectedMonth,
              today ?? undefined,
              a.userCard?.renewalDate
            );
      const bDone =
        b.benefit.id in pinnedStatuses
          ? pinnedStatuses[b.benefit.id]
          : isBenefitCompleteForPeriod(
              b.benefit,
              today
                ? resolveBenefitUsageYear(b.benefit, selectedYear, b.userCard?.renewalDate, today)
                : selectedYear,
              selectedMonth,
              today ?? undefined,
              b.userCard?.renewalDate
            );
      if (aDone !== bDone) {
        return aDone ? 1 : -1; // incomplete first, completed to the bottom
      }
      if (!today) {
        return a.benefit.resetDate.localeCompare(b.benefit.resetDate);
      }
      const aTerm = getBenefitTermResetInfo(
        a.benefit,
        selectedYear,
        selectedMonth,
        today,
        a.userCard?.renewalDate
      );
      const bTerm = getBenefitTermResetInfo(
        b.benefit,
        selectedYear,
        selectedMonth,
        today,
        b.userCard?.renewalDate
      );
      return aTerm.dateStr.localeCompare(bTerm.dateStr);
    };

    const monthly = allCredits
      .filter((c) => c.benefit.resetPeriod === "monthly" && !isOtherCredit(c.benefit))
      .sort(sortByCompletion);
    const quarterly = allCredits
      .filter((c) => c.benefit.resetPeriod === "quarterly" && !isOtherCredit(c.benefit))
      .sort(sortByCompletion);
    const semiAnnual = allCredits
      .filter((c) => c.benefit.resetPeriod === "semi_annual" && !isOtherCredit(c.benefit))
      .sort(sortByCompletion);
    const annual = allCredits
      .filter(
        (c) =>
          !["monthly", "quarterly", "semi_annual"].includes(c.benefit.resetPeriod) &&
          !isOtherCredit(c.benefit)
      )
      .sort(sortByCompletion);
    const other = allCredits
      .filter((c) => isOtherCredit(c.benefit))
      .sort(sortByCompletion);

    return [
      {
        id: "monthly",
        title: "Monthly Credits",
        description: "Credits that reset every month",
        items: monthly,
      },
      {
        id: "quarterly",
        title: "Quarterly Credits",
        description: "Credits that reset each quarter",
        items: quarterly,
      },
      ...(semiAnnual.length > 0
        ? [
          {
            id: "semi_annual",
            title: "Semi-Annual Credits",
            description: "Credits that reset twice per year",
            items: semiAnnual,
          },
        ]
        : []),
      {
        id: "annual",
        title: "Annual Credits",
        description: "Credits that reset once per calendar or cardmember year",
        items: annual,
      },
      {
        id: "other",
        title: "Other Credits",
        description: "One-time credits, Global Entry / TSA PreCheck, and multi-year credits",
        items: other,
      },
    ];
  }, [allCredits, pinnedStatuses, selectedMonth, selectedYear, today]);

  const navigateMonth = (delta: number) => {
    const maxYear = today ? today.getFullYear() : new Date().getFullYear();
    const baseYear = selectedYear || maxYear;
    const d = new Date(baseYear, selectedMonth + delta, 1);
    if (d.getFullYear() < MIN_BENEFIT_YEAR || d.getFullYear() > maxYear) return;
    setSelectedYearOverride(d.getFullYear());
    setSelectedMonthOverride(d.getMonth());
  };

  if (!isHydrated || loading || !today) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading benefit calendar">
        {/* Header skeleton */}
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="space-y-2">
            <div className="h-8 w-52 animate-pulse rounded-lg bg-muted" />
            <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="h-9 w-20 animate-pulse rounded-lg bg-muted" />
            <div className="h-9 w-40 animate-pulse rounded-lg bg-muted" />
            <div className="h-9 w-44 animate-pulse rounded-lg bg-muted" />
          </div>
        </div>

        {/* Filter bar skeleton */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <div className="h-10 animate-pulse rounded-lg bg-muted" />
          <div className="h-10 animate-pulse rounded-lg bg-muted" />
          <div className="h-10 animate-pulse rounded-lg bg-muted" />
          <div className="h-10 animate-pulse rounded-lg bg-muted xl:w-64" />
        </div>

        {/* Main tracker card + 2-column grid skeleton */}
        <div className="rounded-xl border border-default bg-surface p-6 space-y-6">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="space-y-2">
              <div className="h-6 w-60 animate-pulse rounded-md bg-muted" />
              <div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
            </div>
            <div className="h-10 w-80 max-w-full animate-pulse rounded-lg bg-muted" />
          </div>
          <div className="space-y-3">
            <div className="h-5 w-40 animate-pulse rounded bg-muted" />
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-40 animate-pulse rounded-lg bg-muted" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeWalletCards.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Benefit Calendar</h1>
          <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
            Track monthly &amp; annual credits, reset dates, and card renewals.
          </p>
        </div>
        {renderEmptyWalletState("calendar", restoreDefaultWalletCards)}
      </div>
    );
  }

  const renderTipButton = (className?: string) => (
    <Button
      type="button"
      variant={tipDismissed ? "outline" : "secondary"}
      size="sm"
      onClick={handleToggleTip}
      className={cn(
        "min-h-10 shrink-0 gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors sm:min-h-9",
        !tipDismissed
          ? "border-amber/35 bg-amber/12 text-amber-800 hover:bg-amber/20 dark:text-amber-300"
          : "border-default bg-elevated text-muted-foreground hover:bg-hover hover:text-foreground",
        className
      )}
      title={tipDismissed ? "Show statement credit tip" : "Hide statement credit tip"}
      aria-label={tipDismissed ? "Show statement credit tip" : "Hide statement credit tip"}
      aria-pressed={!tipDismissed}
    >
      <Lightbulb
        className={cn(
          "h-3.5 w-3.5 shrink-0 transition-colors",
          !tipDismissed ? "text-amber fill-amber/30" : "text-muted-foreground"
        )}
      />
      <span>Tip</span>
    </Button>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Benefit Calendar</h1>
            {renderTipButton("xl:hidden")}
          </div>
          <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
            Track expiring credits, recurring resets, and annual fee renewal dates.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2">
          {renderTipButton("hidden xl:inline-flex")}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleExportCalendar()}
            className="min-h-10 gap-1.5 whitespace-nowrap px-3 text-xs font-medium sm:min-h-9"
            title="Export credit expirations, card renewals, and transfer bonus deadlines to .ics"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>Add to Calendar (.ics)</span>
          </Button>
        </div>
      </div>

      {/* Pro Tip Banner */}
      {!tipDismissed && (
        <div
          className="relative flex items-start gap-3 rounded-xl border border-amber/25 bg-amber/8 p-3.5 pr-12 text-xs text-foreground transition-colors"
        >
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber fill-amber/25" />
          <div className="space-y-0.5 flex-1 min-w-0">
            <p className="font-semibold text-foreground">
              Pro Tip: Statement Credit Posting Cutoffs
            </p>
            <p className="leading-relaxed text-muted-foreground">
              Monthly, quarterly, and semi-annual credits expire on the final calendar day of their term (e.g. Nov 30 or Dec 31). However, purchases must <strong className="text-foreground">post</strong> (settle) to your account before the cutoff—pending authorizations on the last day may post 1–2 days late and count toward the following cycle. Aim to use your credits a few days before the countdown hits 0.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleDismissTip}
            aria-label="Dismiss tip"
            title="Dismiss tip"
            className="absolute right-1.5 top-1.5 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Filters & Month Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <FilterModal
          title="Filter Calendar"
          description="Narrow credits and benefits by card, type, and completion status. Changes apply immediately."
          activeCount={activeCalendarFilterCount}
          onReset={() => {
            setCardFilter("all");
            setKindFilterOverride(null);
            setStatusFilter("all");
          }}
        >
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted-foreground">
              Card
            </label>
            <Select
              aria-label="Filter by card"
              wrapperClassName="w-full"
              options={[
                {
                  value: "all",
                  label: "All Wallet Cards",
                  icon: (
                    <span className="inline-flex w-5 items-center justify-center text-muted-foreground">
                      <CreditCard className="h-3.5 w-3.5" />
                    </span>
                  ),
                },
                ...activeWalletCards.map(({ card }) => ({
                  value: card.id,
                  label: card.name,
                  icon: <CardArtwork card={card} size="2xs" />,
                })),
              ]}
              value={cardFilter}
              onChange={(e) => setCardFilter(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted-foreground">
              Type
            </label>
            <Select
              aria-label="Filter by benefit type"
              wrapperClassName="w-full"
              options={[
                { value: "credits", label: "Credits Only (Statement Credits)" },
                { value: "benefits", label: "Benefits & Perks Only" },
                { value: "all", label: "All Credits & Benefits" },
              ]}
              value={kindFilter}
              onChange={(e) =>
                setKindFilter(e.target.value as "credits" | "benefits" | "all")
              }
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-muted-foreground">
              Status
            </label>
            <Select
              aria-label="Filter by completion status"
              wrapperClassName="w-full"
              options={[
                { value: "all", label: "All Statuses" },
                { value: "remaining", label: "Unused / Available Only" },
                { value: "completed", label: "Fully Used Only" },
              ]}
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "remaining" | "completed")
              }
            />
          </div>
        </FilterModal>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className="flex min-w-0 items-center gap-1 rounded-lg border border-default bg-surface p-0.5">
            <Button
              variant="ghost"
              size="icon"
              disabled={selectedYear < MIN_BENEFIT_YEAR || (selectedYear === MIN_BENEFIT_YEAR && selectedMonth <= 0)}
              onClick={() => navigateMonth(-1)}
              title="Previous month"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[112px] text-center text-xs font-semibold tabular-nums text-foreground">
              {MONTH_NAMES[selectedMonth]} {selectedYear}
            </span>
            <Button
              variant="ghost"
              size="icon"
              disabled={selectedYear > today.getFullYear() || (selectedYear === today.getFullYear() && selectedMonth >= 11)}
              onClick={() => navigateMonth(1)}
              title="Next month"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="min-h-10 sm:min-h-9 text-xs"
            onClick={() => {
              setSelectedYearOverride(null);
              setSelectedMonthOverride(null);
            }}
          >
            Today
          </Button>
        </div>
      </div>

      {/* Full Credit Utilization Tracker Grouped by Section */}
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="min-w-0">
              <CardTitle>All Wallet Credits &amp; Utilization</CardTitle>
              <CardDescription>
                Update used amounts directly and track balances, grouped by reset frequency.
              </CardDescription>
            </div>
            {kindFilter !== "benefits" && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-default bg-elevated px-3 py-2.5 text-xs xl:shrink-0">
                <div>
                  <span className="text-muted-foreground">Active Credits (<span className="tabular-nums">{selectedYear}</span>): </span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatCurrency(calendarSummary.totalCredits)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Used: </span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatCurrency(calendarSummary.usedCredits)} ({calendarSummary.utilizationPct}%)
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Remaining: </span>
                  <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                    {formatCurrency(calendarSummary.remainingCredits)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-8">
          {creditSections.every((s) => s.items.length === 0) ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No credits match the current filter.
            </p>
          ) : (
            creditSections.map((section) => {
              if (section.items.length === 0) return null;
              const creditItems = section.items.filter((item) => item.benefit.type === "credit");
              const sectionTotal = creditItems.reduce(
                (sum, item) => sum + getBenefitPerceivedValue(item.benefit),
                0
              );
              const sectionUsed = creditItems.reduce(
                (sum, item) =>
                  sum +
                  Math.min(
                    calculateBenefitUsedValue(
                      item.benefit,
                      today
                        ? resolveBenefitUsageYear(
                            item.benefit,
                            selectedYear,
                            item.userCard?.renewalDate,
                            today
                          )
                        : selectedYear,
                      today ?? undefined,
                      item.userCard?.renewalDate
                    ),
                    getBenefitPerceivedValue(item.benefit)
                  ),
                0
              );

              return (
                <div key={section.id} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold tracking-tight text-foreground">
                        {section.title}
                      </h3>
                      <Badge variant="secondary" className="h-5 px-1.5 text-[11px] font-medium tabular-nums">
                        {section.items.length}
                      </Badge>
                    </div>
                    {creditItems.length > 0 ? (
                      <span className="text-xs text-muted-foreground">
                        Used / Value:{" "}
                        <span className="font-medium tabular-nums text-foreground">
                          {formatCurrency(sectionUsed)} / {formatCurrency(sectionTotal)}
                          {section.id === "other" ? "" : "/yr"}
                        </span>
                      </span>
                    ) : (
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {section.items.length} benefit{section.items.length === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-stretch">
                    {section.items.map(({ card, userCard, benefit }) => (
                      <BenefitTrackerCard
                        key={benefit.id}
                        benefit={benefit}
                        card={card}
                        userCard={userCard}
                        year={selectedYear}
                        month={selectedMonth}
                        referenceDate={today ?? undefined}
                        linkCard
                        disabled={pendingBenefitIds.has(benefit.id)}
                        onEdit={() => handleEditCredit(card, benefit, userCard)}
                        onComplete={(b) => void handleQuickComplete(b, userCard)}
                        onClear={(b) => void handleQuickClear(b, userCard)}
                      />
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <SunsetNoticesCard
        items={endingItems}
        endedSummary={
          endedCount > 0
            ? `${endedCount} ended ${endedCount === 1 ? "credit/benefit is" : "credits/benefits are"} excluded for ${MONTH_NAMES[selectedMonth]} ${selectedYear} (past scheduled end date).`
            : null
        }
      />

      <div className="flex justify-end pt-2">
        <Button
          type="button"
          variant="destructive"
          size="sm"
          onClick={() => setResetConfirmOpen(true)}
          className="min-h-10 w-full gap-1.5 whitespace-nowrap px-3 text-xs font-medium sm:min-h-9 sm:w-auto"
          title="Clear all logged used amounts back to $0"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          <span>Clear Used Amounts ($0)</span>
        </Button>
      </div>

      {/* Unified Benefit Action Dialog */}
      <BenefitActionDialog
        benefit={liveBenefitForAction}
        card={selectedBenefitAction?.card}
        userCard={selectedBenefitAction?.userCard}
        year={selectedYear}
        open={liveBenefitForAction !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setSelectedBenefitAction(null);
        }}
      />

      {/* Reset Benefits Confirmation Dialog */}
      <Dialog
        open={resetConfirmOpen}
        preventClose={isResetting}
        onOpenChange={(open) => {
          if (!isResetting) setResetConfirmOpen(open);
        }}
      >
        <DialogContent className="relative space-y-4">
          <DialogClose
            disabled={isResetting}
            onClose={() => {
              if (!isResetting) setResetConfirmOpen(false);
            }}
          />
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-amber/12 p-2.5 text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle>Clear Used Amounts ($0)?</DialogTitle>
                <DialogDescription>
                  Clear all logged credit and perk usage back to $0 used.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="rounded-lg border border-amber/25 bg-amber/10 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <p className="font-semibold">Warning: This will clear your logged benefit usage.</p>
            <p className="text-muted-foreground">
              {selectedCard
                ? `You can reset credits for ${selectedCard.name} only, or reset all wallet cards. Used amounts will be set to $0 and monthly/quarterly completion checkboxes will be unchecked. Expiration and renewal dates will remain unchanged.`
                : "All used credit amounts will be set to $0 and monthly/quarterly completion checkboxes will be unchecked. Expiration and renewal dates will remain unchanged."}
            </p>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto min-h-10 sm:min-h-9"
              disabled={isResetting}
              onClick={() => setResetConfirmOpen(false)}
            >
              Cancel
            </Button>
            {selectedCard && (
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto min-h-10 sm:min-h-9"
                disabled={isResetting}
                onClick={async () => {
                  setIsResetting(true);
                  try {
                    await resetBenefitsUsage(selectedCard.id);
                    setResetConfirmOpen(false);
                  } finally {
                    setIsResetting(false);
                  }
                }}
              >
                Reset {selectedCard.name} to Default
              </Button>
            )}
            <Button
              type="button"
              variant="destructive"
              className="w-full sm:w-auto min-h-10 sm:min-h-9"
              disabled={isResetting}
              onClick={async () => {
                setIsResetting(true);
                try {
                  await resetBenefitsUsage();
                  setResetConfirmOpen(false);
                } finally {
                  setIsResetting(false);
                }
              }}
            >
              {isResetting
                ? "Clearing..."
                : selectedCard
                  ? "Clear All Cards"
                  : "Clear Used Amounts ($0)"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

