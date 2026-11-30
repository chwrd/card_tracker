"use client";

import * as React from "react";
import Link from "next/link";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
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
import {
  collectBenefitSunsetNotices,
  SunsetNoticesCard,
} from "@/components/cards/sunset-notices-card";
import {
  calculateBenefitUsedValue,
  cn,
  formatCurrency,
  getBenefitPerceivedValue,
  getBenefitTermResetInfo,
  isBenefitEnded,
  isBenefitEndedForMonth,
  isBenefitMonthCompleted,
  isBenefitQuarterCompleted,
  isOtherCredit,
  parseLocalDate,
} from "@/lib/utils";
import type { Benefit } from "@/lib/types";
import { exportCalendarToFile } from "@/lib/ics-export";
import { showToast } from "@/components/providers/database-provider";
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  Lightbulb,
  RotateCcw,
  X,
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

const TIP_DISMISS_KEY = "howcard_dismiss_posting_tip";
const TIP_MINIMIZE_KEY = "howcard_minimize_posting_tip";

function subscribeTip(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getTipDismissedSnapshot(): boolean {
  try {
    return localStorage.getItem(TIP_DISMISS_KEY) === "true";
  } catch {
    return false;
  }
}

function getTipServerSnapshot(): boolean {
  return false;
}

function getTipMinimizedSnapshot(): boolean {
  try {
    return localStorage.getItem(TIP_MINIMIZE_KEY) === "true";
  } catch {
    return false;
  }
}

function isCalendarBenefitComplete(b: Benefit, year: number, month: number): boolean {
  if (b.resetPeriod === "monthly") {
    return isBenefitMonthCompleted(b, year, month);
  }
  if (b.resetPeriod === "quarterly") {
    return isBenefitQuarterCompleted(b, year, Math.floor(month / 3));
  }
  const perceivedMax = getBenefitPerceivedValue(b);
  const used = calculateBenefitUsedValue(b, year);
  if (perceivedMax > 0) {
    return used >= perceivedMax;
  }
  return b.annualValue > 0 ? b.usedValue >= b.annualValue : b.usedValue > 0;
}

export default function CalendarPage() {
  const {
    loading,
    todayStr,
    activeWalletCards,
    resetBenefitsUsage,
    restoreDefaultWalletCards,
    transferBonuses,
    transferPartners,
  } = useTrackerData();

  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : null),
    [todayStr]
  );
  const [selectedYearOverride, setSelectedYearOverride] = React.useState<number | null>(null);
  const [selectedMonthOverride, setSelectedMonthOverride] = React.useState<number | null>(null);
  const selectedYear = selectedYearOverride ?? (today ? today.getFullYear() : 2026);
  const selectedMonth = selectedMonthOverride ?? (today ? today.getMonth() : 0);
  const [cardFilter, setCardFilter] = React.useState("all");
  const [kindFilter, setKindFilter] = React.useState<"credits" | "benefits" | "all">("credits");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "remaining" | "completed">("all");
  const [resetConfirmOpen, setResetConfirmOpen] = React.useState(false);
  const [isResetting, setIsResetting] = React.useState(false);

  const tipDismissedFromStorage = React.useSyncExternalStore(
    subscribeTip,
    getTipDismissedSnapshot,
    getTipServerSnapshot
  );
  const [tipDismissedLocal, setTipDismissedLocal] = React.useState<boolean | null>(null);
  const tipDismissed = tipDismissedLocal !== null ? tipDismissedLocal : tipDismissedFromStorage;

  const tipMinimizedFromStorage = React.useSyncExternalStore(
    subscribeTip,
    getTipMinimizedSnapshot,
    getTipServerSnapshot
  );
  const [tipMinimizedLocal, setTipMinimizedLocal] = React.useState<boolean | null>(null);
  const tipMinimized = tipMinimizedLocal !== null ? tipMinimizedLocal : tipMinimizedFromStorage;

  const handleDismissTip = React.useCallback(() => {
    setTipDismissedLocal(true);
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(TIP_DISMISS_KEY, "true");
        window.dispatchEvent(new Event("storage"));
      }
    } catch {
      // ignore
    }
  }, []);

  const handleToggleMinimizeTip = React.useCallback(() => {
    const nextMinimized = !tipMinimized;
    setTipMinimizedLocal(nextMinimized);
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(TIP_MINIMIZE_KEY, String(nextMinimized));
        window.dispatchEvent(new Event("storage"));
      }
    } catch {
      // ignore
    }
  }, [tipMinimized]);

  const handleToggleTip = React.useCallback(() => {
    const nextDismissed = !tipDismissed;
    setTipDismissedLocal(nextDismissed);
    if (!nextDismissed) {
      setTipMinimizedLocal(false);
      try {
        if (typeof window !== "undefined") {
          localStorage.setItem(TIP_MINIMIZE_KEY, "false");
        }
      } catch {
        // ignore
      }
    }
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(TIP_DISMISS_KEY, String(nextDismissed));
        window.dispatchEvent(new Event("storage"));
      }
    } catch {
      // ignore
    }
  }, [tipDismissed]);

  const handleExportCalendar = React.useCallback(() => {
    try {
      exportCalendarToFile(
        {
          walletCards: activeWalletCards,
          transferBonuses,
          transferPartners,
          year: selectedYear,
          referenceDate: today ?? new Date(),
        },
        `howcard-calendar-${selectedYear}.ics`
      );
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

  // Keep live benefit state updated when toggling
  const liveBenefitForAction = React.useMemo(() => {
    if (!selectedBenefitAction) return null;
    for (const { card } of activeWalletCards) {
      const match = card.benefits.find((b) => b.id === selectedBenefitAction.benefit.id);
      if (match) return match;
    }
    return selectedBenefitAction.benefit;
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

        const perceivedMax = getBenefitPerceivedValue(b);
        if (b.type === "credit") {
          totalCredits += perceivedMax;
          usedCredits += Math.min(calculateBenefitUsedValue(b, selectedYear), perceivedMax);
        }

        if (kindFilter === "credits" && b.type !== "credit") continue;
        if (kindFilter === "benefits" && b.type === "credit") continue;
        if (kindFilter === "credits" && perceivedMax <= 0 && b.annualValue <= 0) continue;

        const isFull = isCalendarBenefitComplete(b, selectedYear, selectedMonth);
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
  }, [activeWalletCards, cardFilter, kindFilter, selectedYear, selectedMonth, statusFilter, today]);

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
      const aDone = isCalendarBenefitComplete(a.benefit, selectedYear, selectedMonth);
      const bDone = isCalendarBenefitComplete(b.benefit, selectedYear, selectedMonth);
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
  }, [allCredits, selectedMonth, selectedYear, today]);

  const navigateMonth = (delta: number) => {
    const d = new Date(selectedYear, selectedMonth + delta, 1);
    setSelectedYearOverride(d.getFullYear());
    setSelectedMonthOverride(d.getMonth());
  };

  if (loading) {
    return <div className="h-96 animate-pulse rounded-xl bg-muted" />;
  }

  if (activeWalletCards.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Benefit Calendar</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track monthly &amp; annual credits, reset dates, and card renewals.
          </p>
        </div>
        <EmptyState
          icon={CalendarIcon}
          title="No cards in wallet yet"
          description="Add cards to your wallet or load sample starter cards to visualize expiring credits and annual fee renewal dates."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/cards/browse">
                <Button>Browse Catalog</Button>
              </Link>
              <Link href="/cards">
                <Button variant="outline">Go to My Cards</Button>
              </Link>
              <Button type="button" variant="outline" onClick={() => void restoreDefaultWalletCards()}>
                Load Sample 5 Cards
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Benefit Calendar</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track expiring credits, recurring resets, and annual fee renewal dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={tipDismissed ? "outline" : "secondary"}
            size="sm"
            onClick={handleToggleTip}
            className={cn(
              "h-8 gap-1.5 px-2.5 text-xs font-medium rounded-lg transition-all",
              !tipDismissed
                ? "border-amber-300/80 bg-amber-50 text-amber-900 hover:bg-amber-100 hover:text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-950/70"
                : "border-zinc-200 text-muted-foreground hover:border-zinc-300 hover:bg-zinc-100 hover:text-foreground dark:border-zinc-700 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
            )}
            title={tipDismissed ? "Show statement credit tip" : "Hide statement credit tip"}
            aria-label={tipDismissed ? "Show statement credit tip" : "Hide statement credit tip"}
            aria-pressed={!tipDismissed}
          >
            <Lightbulb
              className={cn(
                "h-3.5 w-3.5 shrink-0 transition-colors",
                !tipDismissed
                  ? "text-amber-500 fill-amber-400 dark:text-amber-400 dark:fill-amber-400"
                  : "text-muted-foreground"
              )}
            />
            <span>Tip</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCalendar}
            className="h-8 gap-1.5 px-2.5 text-xs font-medium"
            title="Export credit expirations, card renewals, and transfer bonus deadlines to .ics"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export to Calendar (.ics)</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setResetConfirmOpen(true)}
            className="h-8 gap-1.5 px-2.5 text-xs"
            title="Reset benefits to default of 0 used"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Benefits to Default
          </Button>
        </div>
      </div>

      {/* Pro Tip Banner */}
      {!tipDismissed && (
        tipMinimized ? (
          <div className="relative flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2 text-xs text-sky-950 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200 transition-all">
            <div className="flex items-center gap-2 min-w-0">
              <Lightbulb className="h-4 w-4 shrink-0 text-amber-500 fill-amber-400/40 dark:text-amber-400 dark:fill-amber-400/30" />
              <span className="font-semibold text-sky-900 dark:text-sky-100 truncate">
                Pro Tip: Statement Credit Posting Cutoffs
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleToggleMinimizeTip}
                className="h-6 px-2 text-xs font-medium text-sky-800 hover:bg-sky-100 hover:text-sky-900 dark:text-sky-300 dark:hover:bg-sky-900/50 dark:hover:text-sky-100"
              >
                Expand
              </Button>
              <button
                type="button"
                onClick={handleDismissTip}
                aria-label="Dismiss tip"
                title="Dismiss tip"
                className="rounded-md p-1 text-sky-700/60 hover:bg-sky-100 hover:text-sky-900 dark:text-sky-400/60 dark:hover:bg-sky-900/50 dark:hover:text-sky-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div
            className="relative flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 pr-20 text-xs text-sky-950 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200 transition-all"
          >
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500 fill-amber-400/40 dark:text-amber-400 dark:fill-amber-400/30" />
            <div className="space-y-0.5 flex-1 min-w-0">
              <p className="font-semibold text-sky-900 dark:text-sky-100">
                Pro Tip: Statement Credit Posting Cutoffs
              </p>
              <p className="leading-relaxed text-sky-800/90 dark:text-sky-300/90">
                Monthly, quarterly, and semi-annual credits expire on the final calendar day of their term (e.g. Nov 30 or Dec 31). However, purchases must <strong>post</strong> (settle) to your account before the cutoff—pending authorizations on the last day may post 1–2 days late and count toward the following cycle. Aim to use your credits a few days before the countdown hits 0.
              </p>
            </div>
            <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleToggleMinimizeTip}
                className="h-6 px-1.5 text-xs text-sky-700/70 hover:bg-sky-100 hover:text-sky-900 dark:text-sky-400/70 dark:hover:bg-sky-900/50 dark:hover:text-sky-200"
                title="Minimize tip"
              >
                Minimize
              </Button>
              <button
                type="button"
                onClick={handleDismissTip}
                aria-label="Dismiss tip"
                title="Dismiss tip"
                className="rounded-md p-1 text-sky-700/60 hover:bg-sky-100 hover:text-sky-900 dark:text-sky-400/60 dark:hover:bg-sky-900/50 dark:hover:text-sky-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )
      )}

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Select
          options={[
            { value: "all", label: "All Wallet Cards" },
            ...activeWalletCards.map(({ card }) => ({
              value: card.id,
              label: `${card.iconEmoji} ${card.name}`,
            })),
          ]}
          value={cardFilter}
          onChange={(e) => setCardFilter(e.target.value)}
        />
        <Select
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
        <Select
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
        <div className="flex items-center justify-between sm:justify-end gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-border bg-card p-0.5">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => navigateMonth(-1)}
              title="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[120px] text-center text-xs font-semibold">
              {MONTH_NAMES[selectedMonth]} {selectedYear}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              onClick={() => navigateMonth(1)}
              title="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-9 text-xs"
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
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>All Wallet Credits &amp; Utilization</CardTitle>
              <CardDescription>
                Update used amounts directly and track balances, grouped by reset frequency.
              </CardDescription>
            </div>
            {kindFilter !== "benefits" && (
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
                <div>
                  <span className="text-muted-foreground">Active Credits ({selectedYear}): </span>
                  <span className="font-semibold text-foreground">
                    {formatCurrency(calendarSummary.totalCredits)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Used: </span>
                  <span className="font-semibold text-foreground">
                    {formatCurrency(calendarSummary.usedCredits)} ({calendarSummary.utilizationPct}%)
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">Remaining: </span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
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
                    calculateBenefitUsedValue(item.benefit, selectedYear),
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
                      <Badge variant="secondary" className="h-5 px-1.5 text-[11px] font-medium">
                        {section.items.length}
                      </Badge>
                    </div>
                    {creditItems.length > 0 ? (
                      <span className="text-xs text-muted-foreground">
                        Used / Value:{" "}
                        <span className="font-medium text-foreground">
                          {formatCurrency(sectionUsed)} / {formatCurrency(sectionTotal)}
                          {section.id === "other" ? "" : "/yr"}
                        </span>
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {section.items.length} benefit{section.items.length === 1 ? "" : "s"}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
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
                        onEdit={() => handleEditCredit(card, benefit, userCard)}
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

      {/* Unified Benefit Action Dialog */}
      <BenefitActionDialog
        benefit={liveBenefitForAction}
        card={selectedBenefitAction?.card}
        userCard={selectedBenefitAction?.userCard}
        year={selectedYear}
        open={selectedBenefitAction !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setSelectedBenefitAction(null);
        }}
      />

      {/* Reset Benefits Confirmation Dialog */}
      <Dialog
        open={resetConfirmOpen}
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
              <div className="rounded-full bg-amber-100 p-2.5 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle>Reset Benefits to Default?</DialogTitle>
                <DialogDescription>
                  Reset credit and perk usage back to the default of 0 used.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200 space-y-1">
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
              disabled={isResetting}
              onClick={() => setResetConfirmOpen(false)}
            >
              Cancel
            </Button>
            {selectedCard && (
              <Button
                type="button"
                variant="outline"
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
                ? "Resetting..."
                : selectedCard
                  ? "Reset All Cards"
                  : "Reset Benefits to 0 Used"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

