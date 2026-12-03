"use client";

import * as React from "react";
import Link from "next/link";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CreditCardTile } from "@/components/cards/credit-card-tile";
import { DashboardCardTile } from "@/components/cards/dashboard-card-tile";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { WalletReferenceTable } from "@/components/cards/wallet-reference-table";
import { TransferBonusesTable } from "@/components/bonuses/transfer-bonuses-table";
import { openCardSearchDialog } from "@/components/cards/card-search-dialog";
import { showToast } from "@/components/providers/database-provider";
import {
  collectBenefitSunsetNotices,
  SunsetNoticesCard,
} from "@/components/cards/sunset-notices-card";
import {
  calculateBenefitUsedValue,
  cn,
  daysUntil,
  formatCurrency,
  formatDate,
  formatRatio,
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
  isOtherCredit,
  parseLocalDate,
  trackAnnualCreditRenewal,
} from "@/lib/utils";
import type { Benefit, BenefitResetPeriod, CardWithDetails, TransferBonus } from "@/lib/types";
import {
  getDefaultBenefits,
  getDefaultCards,
  getDefaultEarnRates,
} from "@/lib/seed-data";
import {
  CreditCard,
  Plus,
  Sparkles,
  CalendarClock,
  TrendingUp,
  Check,
  CheckCircle2,
  ArrowRight,
  Zap,
  Wallet,
  RotateCcw,
  Search,
} from "lucide-react";

const POPULAR_STARTER_IDS: readonly string[] = [
  "card-chase-sapphire-preferred",
  "card-capital-one-venture-x",
  "card-amex-gold",
  "card-chase-freedom-unlimited",
  "card-bilt-mastercard",
  "card-amex-platinum",
  "card-amex-hilton-surpass",
  "card-chase-united-explorer",
];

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

export default function DashboardPage() {
  const {
    loading,
    todayStr,
    cardDetailsMap,
    partnerMap,
    walletCards,
    activeWalletCards,
    activeBonuses,
    expiredBonuses,
    addCardToWallet,
    restoreDefaultWalletCards,
    updateBenefitUsage,
    setBenefitMonthCompletion,
    setBenefitQuarterCompletion,
  } = useTrackerData();

  const [cardsView, setCardsView] = React.useState<"grid" | "table">("grid");
  const [bonusesTab, setBonusesTab] = React.useState<"active" | "past">("active");
  const [bonusesView, setBonusesView] = React.useState<"grid" | "table">("grid");
  const [upcomingSort, setUpcomingSort] = React.useState<UpcomingSortMode>("value");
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
  const [sessionMarkedIds, setSessionMarkedIds] = React.useState<
    Record<string, boolean>
  >({});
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

  const starterCards = React.useMemo(() => {
    const fromDb = POPULAR_STARTER_IDS.map((id) => cardDetailsMap.get(id)).filter(
      (card): card is CardWithDetails => card !== undefined
    );
    if (fromDb.length === POPULAR_STARTER_IDS.length || !todayStr) {
      return fromDb;
    }

    const defaultCardsById = new Map(getDefaultCards().map((c) => [c.id, c]));
    const defaultRates = getDefaultEarnRates();
    const defaultBenefits = getDefaultBenefits();

    return POPULAR_STARTER_IDS.map((id) => {
      const existing = cardDetailsMap.get(id);
      if (existing) return existing;
      const base = defaultCardsById.get(id);
      if (!base) return undefined;
      return {
        ...base,
        earnRates: defaultRates.filter((r) => r.cardId === id),
        benefits: defaultBenefits.filter((b) => b.cardId === id),
        transfers: [],
      } satisfies CardWithDetails;
    }).filter((card): card is CardWithDetails => card !== undefined);
  }, [cardDetailsMap, todayStr]);

  const activeWalletCardIds = React.useMemo(
    () => new Set(activeWalletCards.map((c) => c.card.id)),
    [activeWalletCards]
  );

  const activeWalletByCardId = React.useMemo(() => {
    const map = new Map<string, (typeof activeWalletCards)[number]["userCard"]>();
    for (const { userCard, card } of activeWalletCards) {
      map.set(card.id, userCard);
    }
    return map;
  }, [activeWalletCards]);

  const walletActiveBonuses = React.useMemo(
    () => activeBonuses.filter((b) => activeWalletCardIds.has(b.cardId)),
    [activeBonuses, activeWalletCardIds]
  );

  const walletExpiredBonuses = React.useMemo(
    () => expiredBonuses.filter((b) => activeWalletCardIds.has(b.cardId)),
    [expiredBonuses, activeWalletCardIds]
  );

  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : null),
    [todayStr]
  );
  const currentYear = today ? today.getFullYear() : 2026;
  const currentMonth = today ? today.getMonth() : 0;
  const currentQuarter = Math.floor(currentMonth / 3);

  const stats = React.useMemo(() => {
    let totalAnnualFees = 0;
    let totalCreditValue = 0;
    let totalUsedValue = 0;

    for (const { card } of effectiveActiveWalletCards) {
      totalAnnualFees += card.annualFee;
      for (const benefit of card.benefits) {
        if (benefit.type !== "credit") continue;
        if (today && isBenefitEnded(benefit, today)) continue;
        const perceivedValue = getBenefitPerceivedValue(benefit);
        totalCreditValue += perceivedValue;
        totalUsedValue += Math.min(
          calculateBenefitUsedValue(benefit, currentYear),
          perceivedValue
        );
      }
    }

    const utilizationPct =
      totalCreditValue > 0 ? Math.round((totalUsedValue / totalCreditValue) * 100) : 0;
    const netUsed = totalUsedValue - totalAnnualFees;
    const netPotential = totalCreditValue - totalAnnualFees;

    return {
      totalAnnualFees,
      totalCreditValue,
      totalUsedValue,
      utilizationPct,
      netUsed,
      netPotential,
    };
  }, [effectiveActiveWalletCards, currentYear, today]);

  // Upcoming expiring credits + upcoming renewals (up to closest 15)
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
          title:
            card.annualFee > 0
              ? "Annual fee renewal"
              : "Card anniversary",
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

        const perceivedUsed = calculateBenefitUsedValue(benefit, currentYear);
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
  }, [effectiveActiveWalletCards, currentMonth, currentQuarter, currentYear, sessionMarkedIds, sessionMarkedRemaining, today]);

  const sortedUpcomingItems = React.useMemo(() => {
    const filtered =
      upcomingSort === "value"
        ? upcomingItems.filter(
            (item) => item.kind === "benefit" && !isOtherCredit(item.benefit)
          )
        : upcomingItems;

    return [...filtered]
      .sort((a, b) => {
        if (upcomingSort === "date") {
          return (
            a.days - b.days ||
            getUpcomingItemValue(b) - getUpcomingItemValue(a)
          );
        }
        return (
          getUpcomingItemValue(b) - getUpcomingItemValue(a) ||
          a.days - b.days ||
          a.cardName.localeCompare(b.cardName)
        );
      })
      .slice(0, 15);
  }, [upcomingItems, upcomingSort]);

  const dashboardEndingItems = React.useMemo(() => {
    if (!today) return [];
    return collectBenefitSunsetNotices(
      effectiveActiveWalletCards.flatMap(({ card }) =>
        card.benefits
          .filter((benefit) => !isBenefitEnded(benefit, today))
          .map((benefit) => ({ card, benefit }))
      )
    );
  }, [effectiveActiveWalletCards, today]);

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
          await setBenefitQuarterCompletion(
            item.id,
            currentYear,
            currentQuarter,
            false
          );
        } else {
          const prevRawUsed = isAnnualCredit(item.benefit)
            ? (snapshot.annualCompletion?.[String(currentYear)] ?? snapshot.usedValue)
            : snapshot.usedValue;
          await updateBenefitUsage(
            item.id,
            prevRawUsed,
            undefined,
            currentYear,
            "face"
          );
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
      undoSnapshots,
      updateBenefitUsage,
    ]
  );

  const handleMarkBenefitUsed = React.useCallback(
    async (item: Extract<UpcomingItem, { kind: "benefit" }>) => {
      const { benefit } = item;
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
              [String(currentYear)]: targetRawUsed,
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
          await setBenefitQuarterCompletion(
            item.id,
            currentYear,
            currentQuarter,
            true
          );
        } else {
          await updateBenefitUsage(
            item.id,
            targetRawUsed,
            undefined,
            currentYear,
            "face"
          );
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
      updateBenefitUsage,
    ]
  );

  const renderBonusPromotionCard = (bonus: TransferBonus) => {
    const card = cardDetailsMap.get(bonus.cardId);
    const partner = partnerMap.get(bonus.partnerId);
    const daysLeft = daysUntil(bonus.endDate, today ?? undefined);
    const baseTransfer = card?.transfers.find((t) => t.partnerId === bonus.partnerId);
    const baseRatio = baseTransfer?.ratio ?? 1;

    return (
      <div
        key={bonus.id}
        className="flex flex-col justify-between rounded-lg border border-default bg-surface p-3.5"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <Badge variant="success" className="text-xs font-bold">
              +{bonus.bonusPercent}% Bonus
            </Badge>
            <Badge
              variant={
                daysLeft <= 0
                  ? "destructive"
                  : daysLeft <= 30
                    ? "warning"
                    : "outline"
              }
            >
              {daysLeft === 0 ? "Ends today" : `${daysLeft}d left`}
            </Badge>
          </div>
          <div className="mt-2.5 flex items-center gap-2.5">
            <PartnerLogo partner={partner} size="md" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">
                {partner?.name ?? "Transfer Partner"}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                {card && <CardArtwork card={card} size="2xs" />}
                <span className="truncate">
                  {card?.pointsCurrencyName ?? card?.name ?? "Points"} &rarr;{" "}
                  <span className="font-semibold text-foreground">
                    {formatRatio(baseRatio, bonus.bonusPercent)}
                  </span>
                </span>
              </div>
            </div>
          </div>
          {bonus.notes && (
            <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
              {bonus.notes}
            </p>
          )}
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-2 text-[11px] text-muted-foreground">
          <span>Ends {formatDate(bonus.endDate)}</span>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-muted" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your wallet cards, benefit credits, break-even value, and active transfer bonuses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/optimizer">
            <Button variant="outline" size="sm" className="min-h-10 sm:min-h-9">
              <Zap className="h-4 w-4" />
              Spend Optimizer
            </Button>
          </Link>
          <Button
            onClick={() => openCardSearchDialog()}
            size="sm"
            className="min-h-10 sm:min-h-9"
          >
            <Plus className="h-4 w-4" />
            Quick Add Card
          </Button>
        </div>
      </div>

      {/* Empty Wallet Onboarding */}
      {walletCards.length === 0 ? (
        <div className="space-y-6">
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="rounded-full bg-muted p-4">
                <Wallet className="h-8 w-8 text-muted-foreground" />
              </div>
              <h2 className="mt-4 text-xl font-semibold">Your wallet is empty</h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Get started by adding cards from the catalog below, quick adding custom cards, or loading sample starter cards.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Link href="/cards/browse">
                  <Button className="min-h-10 sm:min-h-9">
                    <Search className="h-4 w-4" />
                    Browse Catalog
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  className="min-h-10 sm:min-h-9"
                  onClick={() => openCardSearchDialog()}
                >
                  <Plus className="h-4 w-4" />
                  Quick Add
                </Button>
                <Button
                  variant="outline"
                  className="min-h-10 sm:min-h-9"
                  onClick={restoreDefaultWalletCards}
                >
                  <RotateCcw className="h-4 w-4" />
                  Load Sample 5 Cards
                </Button>
                <Link href="/cards">
                  <Button variant="outline" className="min-h-10 sm:min-h-9">
                    Go to My Cards
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Popular Starter Cards Grid */}
          {starterCards.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">Popular Starter Cards</h2>
                  <p className="text-xs text-muted-foreground">
                    Curated top picks for travel rewards, dining, and everyday spending.
                  </p>
                </div>
                <Link href="/cards/browse">
                  <Button variant="ghost" size="sm" className="min-h-10 text-xs sm:min-h-9">
                    Browse All Cards
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {starterCards.map((card) => (
                  <CreditCardTile
                    key={card.id}
                    card={card}
                    compact
                    showEarnRates={false}
                    showPerksCount={false}
                    actions={
                      <Button
                        size="sm"
                        variant="subtle"
                        onClick={() => addCardToWallet(card.id)}
                        className="min-h-10 gap-1 text-xs sm:min-h-9"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add to Wallet
                      </Button>
                    }
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* KPI Summary Grid — Uniform 3-row flex anatomy */}
          <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="flex flex-col justify-between p-5">
              <div className="flex min-h-[20px] items-center justify-between gap-2">
                <span className="text-sm font-medium text-muted-foreground">
                  Active Wallet Cards
                </span>
                <CreditCard className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <div className="mt-1 flex min-h-[30px] items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight text-foreground">
                  {activeWalletCards.length}
                </span>
              </div>
              <div className="mt-auto pt-1.5 text-xs text-muted-foreground">
                Total Annual Fees:{" "}
                <span className="font-semibold text-foreground">
                  {formatCurrency(stats.totalAnnualFees)}/yr
                </span>
              </div>
            </Card>

            <Card className="flex flex-col justify-between p-5">
              <div className="flex min-h-[20px] items-center justify-between gap-2">
                <span className="text-sm font-medium text-muted-foreground">
                  Credits Used
                </span>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <div className="mt-1 flex min-h-[30px] items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight text-foreground">
                  {formatCurrency(stats.totalUsedValue)}
                </span>
                <span className="text-sm font-normal text-muted-foreground">
                  / {formatCurrency(stats.totalCreditValue)}
                </span>
              </div>
              <div className="mt-auto flex items-center gap-2 pt-1.5">
                <Progress
                  value={stats.totalUsedValue}
                  max={Math.max(1, stats.totalCreditValue)}
                />
                <span className="shrink-0 text-xs font-medium text-muted-foreground">
                  {stats.utilizationPct}%
                </span>
              </div>
            </Card>

            <Card className="flex flex-col justify-between p-5">
              <div className="flex min-h-[20px] items-center justify-between gap-2">
                <span className="text-sm font-medium text-muted-foreground">
                  Active Transfer Bonuses
                </span>
                <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <div className="mt-1 flex min-h-[30px] items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight text-foreground">
                  {walletActiveBonuses.length}
                </span>
              </div>
              <div className="mt-auto pt-1.5 text-xs text-muted-foreground">
                For wallet cards ({activeBonuses.length} total across issuers)
              </div>
            </Card>

            <Card className="flex flex-col justify-between p-5">
              <div className="flex min-h-[20px] items-center justify-between gap-2">
                <span className="text-sm font-medium text-muted-foreground">
                  Break-Even Net Value
                </span>
                <TrendingUp className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <div className="mt-1 flex min-h-[30px] items-baseline gap-1.5">
                <span
                  className={cn(
                    "text-2xl font-bold tracking-tight",
                    stats.netUsed >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-600 dark:text-amber-400"
                  )}
                >
                  {stats.netUsed >= 0
                    ? `+${formatCurrency(stats.netUsed)}`
                    : formatCurrency(stats.netUsed)}
                </span>
              </div>
              <div className="mt-auto pt-1.5 text-xs text-muted-foreground">
                Max potential:{" "}
                <span className="font-medium text-foreground">
                  {stats.netPotential >= 0
                    ? `+${formatCurrency(stats.netPotential)}`
                    : formatCurrency(stats.netPotential)}
                </span>
              </div>
            </Card>
          </div>

          {/* Wallet Cards Grid / Reference Table */}
          <section className="space-y-3">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-lg font-semibold tracking-tight">Your Cards</h2>
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-default bg-subtle p-0.5 text-xs">
                  <button
                    type="button"
                    aria-pressed={cardsView === "grid"}
                    onClick={() => setCardsView("grid")}
                    className={cn(
                      "min-h-9 rounded-md px-2.5 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8",
                      cardsView === "grid"
                        ? "bg-elevated text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Cards
                  </button>
                  <button
                    type="button"
                    aria-pressed={cardsView === "table"}
                    onClick={() => setCardsView("table")}
                    className={cn(
                      "min-h-9 rounded-md px-2.5 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8",
                      cardsView === "table"
                        ? "bg-elevated text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Reference Table
                  </button>
                </div>
                <Link
                  href="/cards"
                  className="inline-flex min-h-9 items-center gap-1 rounded-sm text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8"
                >
                  Manage all cards
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
            {walletCards.length > 0 && activeWalletCards.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center py-8 text-center">
                  <CreditCard className="h-8 w-8 text-muted-foreground" />
                  <p className="mt-3 text-sm font-medium text-foreground">
                    All cards in your wallet are currently set to inactive. Manage your cards in My Cards
                  </p>
                  <Link href="/cards" className="mt-4">
                    <Button variant="outline" size="sm">
                      Go to My Cards
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ) : cardsView === "grid" ? (
              <div
                className={cn(
                  "grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3",
                  effectiveActiveWalletCards.length >= 6 && "xl:grid-cols-4"
                )}
              >
                {effectiveActiveWalletCards.map(({ userCard, card }) => (
                  <DashboardCardTile
                    key={userCard.id}
                    card={card}
                    userCard={userCard}
                    referenceDate={today ?? undefined}
                  />
                ))}
              </div>
            ) : (
              <WalletReferenceTable walletCards={effectiveActiveWalletCards} />
            )}
          </section>

          {/* Upcoming Expirations & Renewals */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Upcoming Expirations &amp; Renewals</CardTitle>
                <CardDescription>
                  {upcomingSort === "value"
                    ? `Top ${sortedUpcomingItems.length > 10 ? 15 : 10} highest-value expiring credits.`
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
                              <div
                                className="truncate text-xs leading-snug"
                                title={benefitDetailsTitle}
                              >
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
                                    : "No AF"}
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
                              className="min-h-10 shrink-0 sm:min-h-9"
                              onClick={() => {
                                if (item.isMarkedDone) {
                                  void handleUndoBenefit(item);
                                } else {
                                  void handleMarkBenefitUsed(item);
                                }
                              }}
                              title={
                                item.isMarkedDone
                                  ? "Undo mark used"
                                  : "Mark benefit complete"
                              }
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
        </>
      )}

      {/* Current Transfer Bonus Promotions — Active | Past Tabs */}
      {activeWalletCards.length > 0 && (
        <Card>
          <Tabs
            defaultValue="active"
            value={bonusesTab}
            onValueChange={(v) => setBonusesTab(v as "active" | "past")}
          >
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <div>
                  <CardTitle>Transfer Bonus Promotions</CardTitle>
                  <CardDescription>
                    Active and past transfer bonuses for cards in your wallet.
                  </CardDescription>
                </div>
                <TabsList className="max-w-full overflow-x-auto">
                  <TabsTrigger value="active">
                    Active ({walletActiveBonuses.length})
                  </TabsTrigger>
                  <TabsTrigger value="past">
                    Past ({walletExpiredBonuses.length})
                  </TabsTrigger>
                </TabsList>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {bonusesTab === "active" && (
                  <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-default bg-subtle p-0.5 text-xs">
                    <button
                      type="button"
                      aria-pressed={bonusesView === "grid"}
                      onClick={() => setBonusesView("grid")}
                      className={cn(
                        "min-h-9 rounded-md px-2.5 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8",
                        bonusesView === "grid"
                          ? "bg-elevated text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Cards
                    </button>
                    <button
                      type="button"
                      aria-pressed={bonusesView === "table"}
                      onClick={() => setBonusesView("table")}
                      className={cn(
                        "min-h-9 rounded-md px-2.5 py-1 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8",
                        bonusesView === "table"
                          ? "bg-elevated text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Reference Table
                    </button>
                  </div>
                )}
                <Link href="/transfer-partners">
                  <Button variant="outline" size="sm" className="min-h-10 sm:min-h-9">
                    Manage Bonuses
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              <TabsContent value="active" className="mt-0">
                {walletActiveBonuses.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No active transfer bonuses logged for your wallet cards. Visit Transfer Bonuses to see all promotions.
                  </p>
                ) : bonusesView === "table" ? (
                  <TransferBonusesTable
                    bonuses={walletActiveBonuses}
                    cardDetailsMap={cardDetailsMap}
                    partnerMap={partnerMap}
                    walletByCardId={activeWalletByCardId}
                    embedded
                    emptyMessage="No current transfer bonuses logged for your wallet cards."
                  />
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {walletActiveBonuses.map((bonus) => renderBonusPromotionCard(bonus))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="past" className="mt-0">
                {walletExpiredBonuses.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No past transfer bonuses recorded for your wallet cards.
                  </p>
                ) : (
                  <TransferBonusesTable
                    bonuses={walletExpiredBonuses}
                    cardDetailsMap={cardDetailsMap}
                    partnerMap={partnerMap}
                    walletByCardId={activeWalletByCardId}
                    embedded
                  />
                )}
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      )}

      <SunsetNoticesCard items={dashboardEndingItems} />
    </div>
  );
}
