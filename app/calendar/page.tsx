"use client";

import * as React from "react";
import Link from "next/link";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CardArtwork } from "@/components/cards/card-artwork";
import { MonthlyBenefitDialog } from "@/components/cards/monthly-benefit-dialog";
import {
  cleanBenefitDescription,
  cn,
  countBenefitCompletedMonths,
  formatCurrency,
  formatDate,
  getBenefitAnnualLabel,
  getBenefitFrequencyBadgeLabel,
  getBenefitTermResetInfo,
  isBenefitMonthCompleted,
  isOtherCredit,
  parseLocalDate,
} from "@/lib/utils";
import type { Benefit } from "@/lib/types";
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Pencil,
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

function getTipMinimizedSnapshot(): boolean {
  try {
    return localStorage.getItem(TIP_MINIMIZE_KEY) === "true";
  } catch {
    return false;
  }
}

function getTipServerSnapshot(): boolean {
  return false;
}

export default function CalendarPage() {
  const {
    loading,
    todayStr,
    activeWalletCards,
    updateBenefitUsage,
    setBenefitMonthCompletion,
    setAllBenefitMonthsCompletion,
    resetBenefitsUsage,
    resetCardToDefault,
    restoreDefaultWalletCards,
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

  const handleToggleTip = React.useCallback(() => {
    if (tipDismissed) {
      setTipDismissedLocal(false);
      setTipMinimizedLocal(false);
      try {
        if (typeof window !== "undefined") {
          localStorage.setItem(TIP_DISMISS_KEY, "false");
          localStorage.setItem(TIP_MINIMIZE_KEY, "false");
          window.dispatchEvent(new Event("storage"));
        }
      } catch {
        // ignore
      }
    } else {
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
    }
  }, [tipDismissed, tipMinimized]);

  const selectedCard = React.useMemo(() => {
    if (cardFilter === "all") return null;
    return activeWalletCards.find((c) => c.card.id === cardFilter)?.card || null;
  }, [activeWalletCards, cardFilter]);

  // Dialog for modifying monthly completion and viewing details
  const [selectedBenefitForDetails, setSelectedBenefitForDetails] = React.useState<{
    benefit: Benefit;
    card: {
      id: string;
      name: string;
      color: string;
      iconEmoji: string;
      imageUrl?: string;
    };
  } | null>(null);

  // Dialog for editing non-monthly credit usage
  const [editingBenefit, setEditingBenefit] = React.useState<{
    benefit: Benefit;
    card: {
      id: string;
      name: string;
      color: string;
      iconEmoji: string;
      imageUrl?: string;
    };
  } | null>(null);
  const [usageValue, setUsageValue] = React.useState("");
  const [usageDate, setUsageDate] = React.useState("");

  const handleEditCredit = React.useCallback(
    (
      card: (typeof activeWalletCards)[number]["card"],
      benefit: Benefit
    ) => {
      const cardData = {
        id: card.id,
        name: card.name,
        color: card.color,
        iconEmoji: card.iconEmoji,
        imageUrl: card.imageUrl,
      };
      if (benefit.resetPeriod === "monthly") {
        setSelectedBenefitForDetails({ benefit, card: cardData });
      } else {
        setEditingBenefit({ benefit, card: cardData });
        setUsageValue(String(benefit.usedValue));
        setUsageDate(benefit.resetDate);
      }
    },
    []
  );

  // Keep live benefit state updated when toggling
  const liveBenefitForDetails = React.useMemo(() => {
    if (!selectedBenefitForDetails) return null;
    for (const { card } of activeWalletCards) {
      const match = card.benefits.find((b) => b.id === selectedBenefitForDetails.benefit.id);
      if (match) return match;
    }
    return selectedBenefitForDetails.benefit;
  }, [activeWalletCards, selectedBenefitForDetails]);

  // All credits utilization overview
  const allCredits = React.useMemo(() => {
    const items: { card: (typeof activeWalletCards)[number]["card"]; benefit: Benefit }[] = [];
    for (const { card } of activeWalletCards) {
      if (cardFilter !== "all" && card.id !== cardFilter) continue;
      for (const b of card.benefits) {
        if (kindFilter === "credits" && b.type !== "credit") continue;
        if (kindFilter === "benefits" && b.type === "credit") continue;
        if (kindFilter === "credits" && b.annualValue <= 0) continue;
        const isFull =
          b.resetPeriod === "monthly"
            ? countBenefitCompletedMonths(b, selectedYear) === 12
            : b.annualValue > 0
            ? b.usedValue >= b.annualValue
            : false;
        if (statusFilter === "remaining" && isFull) continue;
        if (statusFilter === "completed" && !isFull) continue;
        items.push({ card, benefit: b });
      }
    }
    return items.sort((a, b) => a.benefit.resetDate.localeCompare(b.benefit.resetDate));
  }, [activeWalletCards, cardFilter, kindFilter, selectedYear, statusFilter]);

  // Group credits by frequency: monthly, quarterly, semi-annual (if any), annual
  // and sort items complete-for-the-term to the bottom of each section
  const creditSections = React.useMemo(() => {
    const isCompleteForTerm = (b: Benefit) => {
      return b.resetPeriod === "monthly"
        ? isBenefitMonthCompleted(b, selectedYear, selectedMonth)
        : b.usedValue >= b.annualValue;
    };

    const sortByCompletion = (
      a: { card: (typeof activeWalletCards)[number]["card"]; benefit: Benefit },
      b: { card: (typeof activeWalletCards)[number]["card"]; benefit: Benefit }
    ) => {
      const aDone = isCompleteForTerm(a.benefit);
      const bDone = isCompleteForTerm(b.benefit);
      if (aDone !== bDone) {
        return aDone ? 1 : -1; // incomplete first, completed to the bottom
      }
      const aTerm = getBenefitTermResetInfo(
        a.benefit,
        selectedYear,
        selectedMonth,
        today || new Date()
      );
      const bTerm = getBenefitTermResetInfo(
        b.benefit,
        selectedYear,
        selectedMonth,
        today || new Date()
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
          description="Restore your default 5 cards or visit My Cards to visualize expiring credits and annual fee renewal dates."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" onClick={() => void restoreDefaultWalletCards()}>
                Restore Default 5 Cards
              </Button>
              <Link href="/cards">
                <Button variant="outline">Go to My Cards</Button>
              </Link>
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
            variant="outline"
            size="sm"
            onClick={handleToggleTip}
            className="text-xs"
            title={
              tipDismissed
                ? "Show statement credit tip"
                : tipMinimized
                ? "Expand statement credit tip text"
                : "Minimize statement credit tip text"
            }
          >
            <Info className="mr-1.5 h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            <span className="hidden sm:inline"> </span>
            Tip
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setResetConfirmOpen(true)}
            className="text-xs"
            title="Reset benefits to default of 0 used"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Reset Benefits to Default
          </Button>
        </div>
      </div>

      {/* Pro Tip Banner */}
      {!tipDismissed && (
        <div
          className={cn(
            "relative flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5 pr-8 text-xs text-sky-950 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200 transition-all",
            tipMinimized && "py-2.5"
          )}
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
          <div className="space-y-0.5 flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-semibold text-sky-900 dark:text-sky-100">
                Pro Tip: Statement Credit Posting Cutoffs
              </p>
              {tipMinimized && (
                <button
                  type="button"
                  onClick={handleToggleTip}
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-sky-700 hover:text-sky-900 hover:underline dark:text-sky-300 dark:hover:text-sky-100"
                >
                  (Click to expand)
                </button>
              )}
            </div>
            {!tipMinimized && (
              <p className="leading-relaxed text-sky-800/90 dark:text-sky-300/90">
                Monthly, quarterly, and semi-annual credits expire on the final calendar day of their term (e.g. Nov 30 or Dec 31). However, purchases must <strong>post</strong> (settle) to your account before the cutoff—pending authorizations on the last day may post 1–2 days late and count toward the following cycle. Aim to use your credits a few days before the countdown hits 0.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleDismissTip}
            aria-label="Dismiss tip"
            title="Dismiss tip"
            className="absolute right-2.5 top-2.5 rounded-md p-1 text-sky-700/60 hover:bg-sky-100 hover:text-sky-900 dark:text-sky-400/60 dark:hover:bg-sky-900/50 dark:hover:text-sky-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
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
        <CardHeader>
          <CardTitle>All Wallet Credits &amp; Utilization</CardTitle>
          <CardDescription>
            Update used amounts directly and track balances, grouped by reset frequency.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
          {creditSections.every((s) => s.items.length === 0) ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No credits match the current filter.
            </p>
          ) : (
            creditSections.map((section) => {
              if (section.items.length === 0) return null;
              const sectionTotal = section.items.reduce(
                (sum, item) => sum + item.benefit.annualValue,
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
                    <span className="text-xs text-muted-foreground">
                      Total Value:{" "}
                      <span className="font-medium text-foreground">
                        {formatCurrency(sectionTotal)}
                        {section.id === "other" ? "" : "/yr"}
                      </span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {section.items.map(({ card, benefit }) => {
                      const { dateStr: termResetDate, daysLeft: dLeft } = getBenefitTermResetInfo(
                        benefit,
                        selectedYear,
                        selectedMonth,
                        today || new Date()
                      );
                      const pct = Math.min(
                        100,
                        Math.round((benefit.usedValue / Math.max(1, benefit.annualValue)) * 100)
                      );
                      const isBenefitComplete =
                        benefit.resetPeriod === "monthly"
                          ? isBenefitMonthCompleted(benefit, selectedYear, selectedMonth)
                          : benefit.usedValue >= benefit.annualValue;

                      return (
                        <div
                          key={benefit.id}
                          className={cn(
                            "flex flex-col justify-between gap-3 rounded-lg border p-3.5 transition-colors",
                            isBenefitComplete
                              ? "border-emerald-200 bg-emerald-50/30 dark:border-emerald-900/30 dark:bg-emerald-950/10"
                              : "border-border"
                          )}
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <CardArtwork card={card} size="sm" />
                              <Link
                                href={`/cards/${card.id}`}
                                className="text-sm font-semibold hover:underline"
                              >
                                {benefit.name}
                              </Link>
                              <Badge variant="outline">{getBenefitFrequencyBadgeLabel(benefit)}</Badge>
                              <Badge
                                variant={
                                  isBenefitComplete
                                    ? "success"
                                    : dLeft <= 14
                                      ? "destructive"
                                      : "secondary"
                                }
                              >
                                {isBenefitComplete
                                  ? benefit.resetPeriod === "monthly"
                                    ? `${MONTH_NAMES[selectedMonth]} Used`
                                    : "Used"
                                  : dLeft < 0
                                    ? `Expired ${Math.abs(dLeft)}d ago`
                                    : dLeft === 0
                                      ? "Expires today"
                                      : `${dLeft}d left`}
                              </Badge>
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {card.name} • Resets {formatDate(termResetDate)}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {benefit.resetPeriod === "monthly"
                                ? `${countBenefitCompletedMonths(benefit, selectedYear)} of 12 months used in ${selectedYear} • ${cleanBenefitDescription(benefit.description) || getBenefitAnnualLabel(benefit)}`
                                : cleanBenefitDescription(benefit.description) || getBenefitAnnualLabel(benefit)}
                            </div>
                            <div className="flex items-center gap-3">
                              <Progress value={benefit.usedValue} max={benefit.annualValue} className="flex-1" />
                              <span className="shrink-0 text-xs font-medium">
                                {formatCurrency(benefit.usedValue)} / {formatCurrency(benefit.annualValue)} (
                                {pct}%)
                              </span>
                            </div>
                          </div>

                          <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-1">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleEditCredit(card, benefit)}
                            >
                              <Pencil className="mr-1 h-3.5 w-3.5" />
                              Edit
                            </Button>
                            {!isBenefitComplete && (
                              <Button
                                size="sm"
                                onClick={() => {
                                  if (benefit.resetPeriod === "monthly") {
                                    void setBenefitMonthCompletion(benefit.id, selectedYear, selectedMonth, true);
                                  } else {
                                    void updateBenefitUsage(benefit.id, benefit.annualValue);
                                  }
                                }}
                                title={
                                  benefit.resetPeriod === "monthly"
                                    ? `Mark ${MONTH_NAMES[selectedMonth]} complete`
                                    : "Mark benefit complete"
                                }
                              >
                                <Check className="h-3.5 w-3.5" />
                                Complete
                              </Button>
                            )}
                            {benefit.usedValue > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => updateBenefitUsage(benefit.id, 0)}
                              >
                                Clear $0
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Monthly Benefit Completion & Details Modal */}
      <MonthlyBenefitDialog
        benefit={liveBenefitForDetails}
        card={selectedBenefitForDetails?.card}
        year={selectedYear}
        open={selectedBenefitForDetails !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setSelectedBenefitForDetails(null);
        }}
        onToggleMonth={setBenefitMonthCompletion}
        onSetAllMonths={setAllBenefitMonthsCompletion}
      />

      {/* Edit Non-Monthly Credit Usage Modal */}
      <Dialog
        open={editingBenefit !== null}
        onOpenChange={(open) => !open && setEditingBenefit(null)}
      >
        <DialogContent className="relative space-y-4">
          <DialogClose onClose={() => setEditingBenefit(null)} />
          <DialogHeader>
            <div className="flex items-center gap-3">
              {editingBenefit && (
                <CardArtwork card={editingBenefit.card} size="xs" />
              )}
              <div>
                <DialogTitle>Edit Credit Usage</DialogTitle>
                <DialogDescription>
                  {editingBenefit?.benefit.name} (
                  {editingBenefit ? getBenefitAnnualLabel(editingBenefit.benefit) : ""}) •{" "}
                  {editingBenefit?.card.name}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editingBenefit) return;
              const val = Math.max(0, Number(usageValue) || 0);
              await updateBenefitUsage(editingBenefit.benefit.id, val, usageDate);
              setEditingBenefit(null);
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Used Amount ($)
              </label>
              <Input
                type="number"
                min="0"
                step="1"
                value={usageValue}
                onChange={(e) => setUsageValue(e.target.value)}
                placeholder="0"
                required
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                {editingBenefit?.benefit.resetPeriod === "four_years"
                  ? "Total credit value (every 4 years): "
                  : editingBenefit?.benefit.resetPeriod === "one_time"
                  ? "Total one-time value: "
                  : "Total annual credit value: "}
                {editingBenefit ? formatCurrency(editingBenefit.benefit.annualValue) : "$0"}
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Next Reset / Expiration Date
              </label>
              <Input
                type="date"
                value={usageDate}
                onChange={(e) => setUsageDate(e.target.value)}
                required
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Frequency:{" "}
                {editingBenefit ? getBenefitFrequencyBadgeLabel(editingBenefit.benefit) : ""}
              </p>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingBenefit(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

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
                ? `You can reset credits for ${selectedCard.name} only, or reset all wallet cards. Used amounts will be set to $0 and monthly completion checkboxes will be unchecked. Expiration and renewal dates will remain unchanged.`
                : "All used credit amounts will be set to $0 and monthly completion checkboxes will be unchecked. Expiration and renewal dates will remain unchanged."}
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
                    await resetCardToDefault(selectedCard.id);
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

