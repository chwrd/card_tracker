"use client";

import * as React from "react";
import Link from "next/link";
import { CalendarClock, Check } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CardArtwork } from "@/components/cards/card-artwork";
import {
  useDatabaseActions,
  useSyncMetadata,
  useWalletCards,
} from "@/lib/hooks/use-tracker-data";
import {
  calculateBenefitUsedValue,
  cn,
  daysUntil,
  formatCurrency,
  formatDate,
  getAnnualBenefitCycleYear,
  getBenefitAnnualLabel,
  getBenefitMonthKey,
  getBenefitMonthlyValue,
  getBenefitPerceivedValue,
  getBenefitQuarterKey,
  getBenefitQuarterlyValue,
  getBenefitTermResetInfo,
  getNextAnnualRefreshDate,
  getResetPeriodLabel,
  getSemiAnnualCompletionTargetRaw,
  hasCustomPerceivedValue,
  isAnnualCredit,
  isBenefitEnded,
  isBenefitMonthCompleted,
  isBenefitQuarterCompleted,
  parseLocalDate,
  trackAnnualCreditRenewal,
} from "@/lib/utils";
import type { Benefit, BenefitResetPeriod } from "@/lib/types";

type UpcomingSortMode = "date" | "value";

type OptimisticBenefitOverride = {
  usedValue: number;
  monthlyCompletion?: Record<string, boolean>;
  quarterlyCompletion?: Record<string, boolean>;
  annualCompletion?: Record<string, number>;
};

type OptimisticEntry = {
  patch: OptimisticBenefitOverride;
  settled: boolean;
};

type UpcomingItem =
  | {
      kind: "benefit";
      id: string;
      benefit: Benefit;
      date: string;
      days: number;
      title: string;
      cardId: string;
      cardName: string;
      cardEmoji: string;
      cardColor: string;
      cardImageUrl?: string;
      remaining: number;
      sortValue: number;
      termValue: number;
      isRecurring: boolean;
      isMarkedDone: boolean;
      cycleYear: number;
      resetPeriod: BenefitResetPeriod;
      annualValue: number;
      faceAnnualValue: number;
      perceivedValue: number;
      hasCustomPerceivedValue: boolean;
      usedValue: number;
      resetPeriodLabel: string;
      annualLabel: string;
    }
  | {
      kind: "renewal";
      id: string;
      date: string;
      days: number;
      title: string;
      cardId: string;
      cardName: string;
      cardEmoji: string;
      cardColor: string;
      cardImageUrl?: string;
      annualFee: number;
    };

function getUpcomingItemValue(item: UpcomingItem): number {
  return item.kind === "benefit" ? item.sortValue : item.annualFee;
}

/**
 * 3-column sortable Upcoming Expirations & Renewals section (up to 15 items)
 * with optimistic Mark Used / Undo, H1/H2 semi-annual handling, endDate clamping,
 * and Undo toast feedback via `useDatabaseActions().showToast`.
 */
export const UpcomingExpirations = React.memo(function UpcomingExpirations() {
  const { activeWalletCards } = useWalletCards();
  const { todayStr } = useSyncMetadata();
  const {
    showToast,
    updateBenefitUsage,
    setBenefitMonthCompletion,
    setBenefitQuarterCompletion,
  } = useDatabaseActions();

  const [upcomingSort, setUpcomingSort] = React.useState<UpcomingSortMode>("date");
  const [pendingBenefitIds, setPendingBenefitIds] = React.useState<Set<string>>(() => new Set());
  const pendingBenefitIdsRef = React.useRef<Set<string>>(new Set());
  const [optimisticBenefits, setOptimisticBenefits] = React.useState<
    Record<string, OptimisticEntry>
  >({});
  const [prevActiveWalletCards, setPrevActiveWalletCards] = React.useState(activeWalletCards);
  if (activeWalletCards !== prevActiveWalletCards) {
    setPrevActiveWalletCards(activeWalletCards);
    if (Object.values(optimisticBenefits).some((entry) => entry.settled)) {
      setOptimisticBenefits((prev) => {
        const next: Record<string, OptimisticEntry> = {};
        for (const [id, entry] of Object.entries(prev)) {
          if (!entry.settled) next[id] = entry;
        }
        return next;
      });
    }
  }
  const [undoSnapshots, setUndoSnapshots] = React.useState<
    Record<string, OptimisticBenefitOverride>
  >({});
  const [sessionMarkedIds, setSessionMarkedIds] = React.useState<Record<string, boolean>>({});
  const [sessionMarkedRemaining, setSessionMarkedRemaining] = React.useState<
    Record<string, number>
  >({});

  const effectiveActiveWalletCards = React.useMemo(() => {
    if (Object.keys(optimisticBenefits).length === 0) return activeWalletCards;
    return activeWalletCards.map((entry) => ({
      ...entry,
      card: {
        ...entry.card,
        benefits: entry.card.benefits.map((b) => {
          const override = optimisticBenefits[b.id];
          return override ? { ...b, ...override.patch } : b;
        }),
      },
    }));
  }, [activeWalletCards, optimisticBenefits]);

  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : null),
    [todayStr]
  );
  const currentYear = today ? today.getFullYear() : 2026;
  const currentMonth = today ? today.getMonth() : 0;
  const currentQuarter = Math.floor(currentMonth / 3);

  const upcomingItems = React.useMemo(() => {
    if (!today) return [];

    const items: UpcomingItem[] = [];

    for (const { userCard, card } of effectiveActiveWalletCards) {
      const nextRenewalDate = getNextAnnualRefreshDate(userCard.renewalDate, today);
      const renewalDays = daysUntil(nextRenewalDate, today);
      if (renewalDays <= 90) {
        items.push({
          kind: "renewal",
          id: `renewal-${userCard.id}`,
          date: nextRenewalDate,
          days: renewalDays,
          title: card.annualFee > 0 ? "Annual fee renewal" : "Card anniversary",
          cardId: card.id,
          cardName: card.name,
          cardEmoji: card.iconEmoji,
          cardColor: card.color,
          cardImageUrl: card.imageUrl,
          annualFee: card.annualFee,
        });
      }

      for (const benefit of card.benefits) {
        if (benefit.type !== "credit") continue;
        if (isBenefitEnded(benefit, today)) continue;

        const perceivedValue = getBenefitPerceivedValue(benefit);
        if (perceivedValue <= 0) continue;

        const isRecurring =
          benefit.resetPeriod === "monthly" ||
          benefit.resetPeriod === "quarterly" ||
          benefit.resetPeriod === "semi_annual";

        const cycleYear = getAnnualBenefitCycleYear(benefit, userCard.renewalDate, today);
        const perceivedUsed = calculateBenefitUsedValue(
          benefit,
          cycleYear,
          today,
          userCard.renewalDate
        );
        let termDate = benefit.resetDate;
        let d = daysUntil(benefit.resetDate, today);
        let termValue = perceivedValue;
        let remaining = Math.max(0, perceivedValue - perceivedUsed);

        if (isAnnualCredit(benefit)) {
          const track = trackAnnualCreditRenewal(benefit, userCard.renewalDate, today);
          termDate = track.renewalDate;
          d = track.daysUntilRenewal;
          termValue = track.perceivedValue;
          remaining = track.remainingValue;
        } else if (benefit.resetPeriod === "monthly") {
          const resetInfo = getBenefitTermResetInfo(benefit, currentYear, currentMonth, today);
          termDate = resetInfo.dateStr;
          d = resetInfo.daysLeft;
          termValue = getBenefitMonthlyValue(benefit);
          const isCompleted = isBenefitMonthCompleted(benefit, currentYear, currentMonth);
          remaining = isCompleted ? 0 : termValue;
        } else if (benefit.resetPeriod === "quarterly") {
          const resetInfo = getBenefitTermResetInfo(benefit, currentYear, currentMonth, today);
          termDate = resetInfo.dateStr;
          d = resetInfo.daysLeft;
          termValue = getBenefitQuarterlyValue(benefit);
          const isCompleted = isBenefitQuarterCompleted(benefit, currentYear, currentQuarter);
          remaining = isCompleted ? 0 : termValue;
        } else if (benefit.resetPeriod === "semi_annual") {
          const resetInfo = getBenefitTermResetInfo(benefit, currentYear, currentMonth, today);
          termDate = resetInfo.dateStr;
          d = resetInfo.daysLeft;
          termValue = Math.round(perceivedValue / 2);
          const usedInCurrentHalf =
            currentMonth < 6
              ? Math.min(termValue, perceivedUsed)
              : Math.max(0, perceivedUsed - termValue);
          remaining = Math.max(0, termValue - usedInCurrentHalf);
        } else {
          const resetInfo = getBenefitTermResetInfo(benefit, currentYear, currentMonth, today);
          termDate = resetInfo.dateStr;
          d = resetInfo.daysLeft;
        }

        const normalizedEndDate = benefit.endDate?.trim().split("T")[0];
        if (normalizedEndDate && (!termDate || normalizedEndDate < termDate)) {
          termDate = normalizedEndDate;
          d = daysUntil(normalizedEndDate, today);
        }

        const isMarkedDone = remaining <= 0 && Boolean(sessionMarkedIds[benefit.id]);
        if (remaining <= 0 && !isMarkedDone) continue;
        if (d >= -7) {
          items.push({
            kind: "benefit",
            id: benefit.id,
            benefit,
            date: termDate,
            days: d,
            title: benefit.name,
            cardId: card.id,
            cardName: card.name,
            cardEmoji: card.iconEmoji,
            cardColor: card.color,
            cardImageUrl: card.imageUrl,
            remaining,
            sortValue: isMarkedDone
              ? (sessionMarkedRemaining[benefit.id] ?? termValue)
              : remaining,
            termValue,
            isRecurring,
            isMarkedDone,
            cycleYear,
            resetPeriod: benefit.resetPeriod,
            annualValue: benefit.annualValue,
            faceAnnualValue: benefit.annualValue,
            perceivedValue,
            hasCustomPerceivedValue: hasCustomPerceivedValue(benefit),
            usedValue: perceivedUsed,
            resetPeriodLabel: getResetPeriodLabel(benefit.resetPeriod),
            annualLabel: getBenefitAnnualLabel(benefit),
          });
        }
      }
    }

    return items;
  }, [
    effectiveActiveWalletCards,
    currentMonth,
    currentQuarter,
    currentYear,
    sessionMarkedIds,
    sessionMarkedRemaining,
    today,
  ]);

  const sortedUpcomingItems = React.useMemo(() => {
    return [...upcomingItems]
      .sort((a, b) => {
        if (upcomingSort === "date") {
          return a.days - b.days || getUpcomingItemValue(b) - getUpcomingItemValue(a);
        }
        return (
          getUpcomingItemValue(b) - getUpcomingItemValue(a) ||
          a.days - b.days ||
          a.cardName.localeCompare(b.cardName)
        );
      })
      .slice(0, 15);
  }, [upcomingItems, upcomingSort]);

  const clearOptimisticOverride = React.useCallback((benefitId: string) => {
    setOptimisticBenefits((prev) => {
      if (!(benefitId in prev)) return prev;
      const next = { ...prev };
      delete next[benefitId];
      return next;
    });
  }, []);

  const markOptimisticSettled = React.useCallback((benefitId: string) => {
    setOptimisticBenefits((prev) => {
      const existing = prev[benefitId];
      if (!existing || existing.settled) return prev;
      return { ...prev, [benefitId]: { ...existing, settled: true } };
    });
  }, []);

  const handleUndoBenefit = React.useCallback(
    async (
      item: Extract<UpcomingItem, { kind: "benefit" }>,
      snapshotOverride?: OptimisticBenefitOverride
    ) => {
      if (pendingBenefitIdsRef.current.has(item.id)) return;
      pendingBenefitIdsRef.current.add(item.id);
      setPendingBenefitIds((prev) => {
        const next = new Set(prev);
        next.add(item.id);
        return next;
      });

      const snapshot = snapshotOverride ?? undoSnapshots[item.id] ?? { usedValue: 0 };

      setOptimisticBenefits((prev) => ({
        ...prev,
        [item.id]: { patch: snapshot, settled: false },
      }));
      setSessionMarkedIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      setSessionMarkedRemaining((prev) => {
        if (!(item.id in prev)) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });

      try {
        if (item.resetPeriod === "monthly") {
          await setBenefitMonthCompletion(item.id, currentYear, currentMonth, false);
        } else if (item.resetPeriod === "quarterly") {
          await setBenefitQuarterCompletion(item.id, currentYear, currentQuarter, false);
        } else {
          const targetYear = isAnnualCredit(item.benefit) ? item.cycleYear : currentYear;
          const prevRawUsed = isAnnualCredit(item.benefit)
            ? (snapshot.annualCompletion?.[String(targetYear)] ?? snapshot.usedValue)
            : snapshot.usedValue;
          await updateBenefitUsage(item.id, prevRawUsed, undefined, targetYear, "face");
        }
        markOptimisticSettled(item.id);
      } catch {
        clearOptimisticOverride(item.id);
        setSessionMarkedIds((prev) => ({ ...prev, [item.id]: true }));
        showToast({
          type: "warning",
          title: "Undo failed",
          message: `Could not revert ${item.title}.`,
        });
      } finally {
        pendingBenefitIdsRef.current.delete(item.id);
        setPendingBenefitIds((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
      }
    },
    [
      clearOptimisticOverride,
      currentMonth,
      currentQuarter,
      currentYear,
      markOptimisticSettled,
      setBenefitMonthCompletion,
      setBenefitQuarterCompletion,
      showToast,
      undoSnapshots,
      updateBenefitUsage,
    ]
  );

  const handleMarkBenefitUsed = React.useCallback(
    async (item: Extract<UpcomingItem, { kind: "benefit" }>) => {
      if (pendingBenefitIdsRef.current.has(item.id)) return;
      pendingBenefitIdsRef.current.add(item.id);
      setPendingBenefitIds((prev) => {
        const next = new Set(prev);
        next.add(item.id);
        return next;
      });

      const { benefit } = item;
      const targetYear = isAnnualCredit(benefit) ? item.cycleYear : currentYear;
      const prevSnapshot: OptimisticBenefitOverride = {
        usedValue: benefit.usedValue,
        monthlyCompletion: benefit.monthlyCompletion
          ? { ...benefit.monthlyCompletion }
          : undefined,
        quarterlyCompletion: benefit.quarterlyCompletion
          ? { ...benefit.quarterlyCompletion }
          : undefined,
        annualCompletion: benefit.annualCompletion
          ? { ...benefit.annualCompletion }
          : undefined,
      };

      const targetRawUsed =
        item.resetPeriod === "semi_annual"
          ? getSemiAnnualCompletionTargetRaw(benefit, currentMonth)
          : item.faceAnnualValue;

      let nextOverride: OptimisticBenefitOverride;
      if (item.resetPeriod === "monthly") {
        const monthKey = getBenefitMonthKey(currentYear, currentMonth);
        const monthlyCompletion = {
          ...(benefit.monthlyCompletion || {}),
          [monthKey]: true,
        };
        nextOverride = {
          ...prevSnapshot,
          monthlyCompletion,
          usedValue: calculateBenefitUsedValue({ ...benefit, monthlyCompletion }, currentYear),
        };
      } else if (item.resetPeriod === "quarterly") {
        const quarterKey = getBenefitQuarterKey(currentYear, currentQuarter);
        const quarterlyCompletion = {
          ...(benefit.quarterlyCompletion || {}),
          [quarterKey]: true,
        };
        nextOverride = {
          ...prevSnapshot,
          quarterlyCompletion,
          usedValue: calculateBenefitUsedValue({ ...benefit, quarterlyCompletion }, currentYear),
        };
      } else {
        const annualCompletion = isAnnualCredit(benefit)
          ? {
              ...(benefit.annualCompletion || {}),
              [String(targetYear)]: targetRawUsed,
            }
          : prevSnapshot.annualCompletion;
        nextOverride = {
          ...prevSnapshot,
          usedValue: targetRawUsed,
          annualCompletion,
        };
      }

      setUndoSnapshots((prev) => ({ ...prev, [item.id]: prevSnapshot }));
      setOptimisticBenefits((prev) => ({
        ...prev,
        [item.id]: { patch: nextOverride, settled: false },
      }));
      setSessionMarkedIds((prev) => ({ ...prev, [item.id]: true }));
      setSessionMarkedRemaining((prev) => ({ ...prev, [item.id]: item.remaining }));

      try {
        if (item.resetPeriod === "monthly") {
          await setBenefitMonthCompletion(item.id, currentYear, currentMonth, true);
        } else if (item.resetPeriod === "quarterly") {
          await setBenefitQuarterCompletion(item.id, currentYear, currentQuarter, true);
        } else {
          await updateBenefitUsage(item.id, targetRawUsed, undefined, targetYear, "face");
        }

        markOptimisticSettled(item.id);
        showToast({
          type: "success",
          title: "Credit marked used",
          message: `${item.title} (${item.cardName})`,
          action: {
            label: "Undo",
            onClick: () => handleUndoBenefit(item, prevSnapshot),
          },
        });
      } catch {
        clearOptimisticOverride(item.id);
        setSessionMarkedIds((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
        setSessionMarkedRemaining((prev) => {
          if (!(item.id in prev)) return prev;
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
        showToast({
          type: "warning",
          title: "Update failed",
          message: `Could not mark ${item.title} as used.`,
        });
      } finally {
        pendingBenefitIdsRef.current.delete(item.id);
        setPendingBenefitIds((prev) => {
          const next = new Set(prev);
          next.delete(item.id);
          return next;
        });
      }
    },
    [
      clearOptimisticOverride,
      currentMonth,
      currentQuarter,
      currentYear,
      handleUndoBenefit,
      markOptimisticSettled,
      setBenefitMonthCompletion,
      setBenefitQuarterCompletion,
      showToast,
      updateBenefitUsage,
    ]
  );

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Upcoming Expirations &amp; Renewals</CardTitle>
          <CardDescription>
            {upcomingSort === "value"
              ? `Top ${sortedUpcomingItems.length > 10 ? 15 : 10} highest-value expiring credits and renewals.`
              : `Next ${sortedUpcomingItems.length > 10 ? 15 : 10} expiring credits and upcoming card renewals.`}
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex max-w-full flex-wrap items-center rounded-lg border border-default bg-subtle p-0.5 text-xs"
            role="group"
            aria-label="Sort upcoming expirations and renewals"
          >
            <span className="px-2 py-1 font-medium text-muted-foreground">Sort:</span>
            {(
              [
                { value: "date", label: "Soonest" },
                { value: "value", label: "Value" },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={upcomingSort === option.value}
                onClick={() => setUpcomingSort(option.value)}
                className={cn(
                  "min-h-9 rounded-md px-2.5 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8",
                  upcomingSort === option.value
                    ? "bg-elevated text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          <Link href="/calendar">
            <Button variant="outline" size="sm" className="min-h-10 sm:min-h-9">
              <CalendarClock className="h-4 w-4" />
              View All
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        {sortedUpcomingItems.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            {upcomingSort === "value"
              ? "No upcoming expiring credits!"
              : "No upcoming expiring credits or renewals!"}
          </div>
        ) : (
          <div className="grid grid-cols-1 items-stretch gap-3.5 md:grid-cols-2 xl:grid-cols-3">
            {sortedUpcomingItems.map((item) => {
              const urgencyBadge =
                item.kind === "benefit" && item.isMarkedDone ? (
                  <Badge variant="success" className="shrink-0 text-[11px]">
                    Used
                  </Badge>
                ) : (
                  <Badge
                    className="shrink-0 text-[11px]"
                    variant={
                      item.days <= 0
                        ? "destructive"
                        : item.days <= 30
                          ? "warning"
                          : "secondary"
                    }
                  >
                    {item.days < 0
                      ? `${Math.abs(item.days)}d ago`
                      : item.days === 0
                        ? "Today"
                        : `${item.days}d left`}
                  </Badge>
                );

              const benefitDetailsTitle =
                item.kind === "benefit"
                  ? [
                      `${item.resetPeriodLabel} • ${item.isRecurring ? `${formatCurrency(item.termValue)} credit` : item.annualLabel}`,
                      item.hasCustomPerceivedValue
                        ? `Valued at ${formatCurrency(item.perceivedValue)}/yr (${formatCurrency(item.faceAnnualValue)} face value)`
                        : undefined,
                    ]
                      .filter(Boolean)
                      .join(" • ")
                  : undefined;

              return (
                <div
                  key={item.id}
                  className="flex h-full flex-col justify-between gap-3 rounded-xl border border-default bg-surface p-4"
                >
                  {/* Top row: Artwork + 1-line truncated title + urgency Badge */}
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <CardArtwork
                        card={{
                          id: item.cardId,
                          name: item.cardName,
                          color: item.cardColor,
                          iconEmoji: item.cardEmoji,
                          imageUrl: item.cardImageUrl,
                        }}
                        size="xs"
                        className="shrink-0"
                      />
                      <Link
                        href={`/cards/${item.cardId}`}
                        className="block truncate rounded-sm text-sm font-semibold text-foreground transition-colors hover:text-emerald focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        title={item.title}
                      >
                        {item.title}
                      </Link>
                    </div>
                    {urgencyBadge}
                  </div>

                  {/* Bottom row: Grouped card name + remaining/cadence/date (left) aligned with Mark Used / Renewal (right) */}
                  <div className="mt-auto flex items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div
                        className="truncate text-xs leading-snug text-muted-foreground"
                        title={item.cardName}
                      >
                        {item.cardName}
                      </div>
                      {item.kind === "benefit" ? (
                        <div className="truncate text-xs leading-snug" title={benefitDetailsTitle}>
                          <span
                            className={cn(
                              "font-semibold",
                              item.isMarkedDone
                                ? "text-muted-foreground"
                                : "text-emerald-600 dark:text-emerald-400"
                            )}
                          >
                            {formatCurrency(item.remaining)}
                          </span>{" "}
                          <span className="font-medium text-foreground">
                            {item.resetPeriodLabel}
                          </span>{" "}
                          <span className="text-muted-foreground">
                            &bull; {formatDate(item.date)}
                          </span>
                        </div>
                      ) : (
                        <div className="truncate text-xs leading-snug">
                          <span className="font-semibold text-foreground">
                            {item.annualFee > 0
                              ? `${formatCurrency(item.annualFee)}/yr`
                              : "No Annual Fee"}
                          </span>{" "}
                          <span className="text-muted-foreground">
                            &bull; {formatDate(item.date)}
                          </span>
                        </div>
                      )}
                    </div>
                    {item.kind === "benefit" ? (
                      <Button
                        size="sm"
                        variant="subtle"
                        disabled={pendingBenefitIds.has(item.id)}
                        className="min-h-10 shrink-0 sm:min-h-9"
                        onClick={() => {
                          if (item.isMarkedDone) {
                            void handleUndoBenefit(item);
                          } else {
                            void handleMarkBenefitUsed(item);
                          }
                        }}
                        title={item.isMarkedDone ? "Undo mark used" : "Mark benefit complete"}
                      >
                        {item.isMarkedDone ? (
                          "Undo"
                        ) : (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Complete
                          </>
                        )}
                      </Button>
                    ) : (
                      <Badge variant="outline" className="shrink-0 text-[11px]">
                        Renewal
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
});
