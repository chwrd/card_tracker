"use client";

import * as React from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CreditCardTile } from "@/components/cards/credit-card-tile";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { WalletReferenceTable } from "@/components/cards/wallet-reference-table";
import { TransferBonusesTable } from "@/components/bonuses/transfer-bonuses-table";
import { QuickAddCardDialog } from "@/components/cards/quick-add-card-dialog";
import {
  cn,
  daysUntil,
  formatCurrency,
  formatDate,
  formatRatio,
  getBenefitAnnualLabel,
  getBenefitMonthlyValue,
  getBenefitQuarterlyValue,
  getBenefitTermResetInfo,
  getNextAnnualRefreshDate,
  getResetPeriodLabel,
  isAnnualCredit,
  isBenefitMonthCompleted,
  isBenefitQuarterCompleted,
  parseLocalDate,
  trackAnnualCreditRenewal,
} from "@/lib/utils";
import type { BenefitResetPeriod, TransferBonus } from "@/lib/types";
import {
  CreditCard,
  Plus,
  Sparkles,
  CalendarClock,
  TrendingUp,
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

export default function DashboardPage() {
  const {
    loading,
    todayStr,
    allCardsWithDetails,
    cardDetailsMap,
    partnerMap,
    walletByCardId,
    walletCards,
    activeWalletCards,
    activeBonuses,
    expiredBonuses,
    addCardToWallet,
    createCustomCard,
    restoreDefaultWalletCards,
    updateBenefitUsage,
    setBenefitMonthCompletion,
    setBenefitQuarterCompletion,
  } = useTrackerData();

  const [cardsView, setCardsView] = React.useState<"grid" | "table">("grid");
  const [bonusesView, setBonusesView] = React.useState<"grid" | "table">("grid");
  const [quickAddOpen, setQuickAddOpen] = React.useState(false);
  const mounted = useHydrated();

  const starterCards = React.useMemo(() => {
    return POPULAR_STARTER_IDS.map((id) => cardDetailsMap.get(id)).filter(
      (card): card is NonNullable<typeof card> => card !== undefined
    );
  }, [cardDetailsMap]);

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

    for (const { card } of activeWalletCards) {
      totalAnnualFees += card.annualFee;
      for (const benefit of card.benefits) {
        if (benefit.type === "credit" && benefit.annualValue > 0) {
          totalCreditValue += benefit.annualValue;
          totalUsedValue += Math.min(benefit.usedValue, benefit.annualValue);
        }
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
  }, [activeWalletCards]);

  // Upcoming expiring credits + upcoming renewals
  const upcomingItems = React.useMemo(() => {
    if (!today) return [];

    type UpcomingItem =
      | {
          kind: "benefit";
          id: string;
          date: string;
          days: number;
          title: string;
          cardId: string;
          cardName: string;
          cardEmoji: string;
          cardColor: string;
          cardImageUrl?: string;
          remaining: number;
          termValue: number;
          isRecurring: boolean;
          resetPeriod: BenefitResetPeriod;
          annualValue: number;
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

    const items: UpcomingItem[] = [];

    for (const { userCard, card } of activeWalletCards) {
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
              ? `Annual fee renewal (${formatCurrency(card.annualFee)})`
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
        if (benefit.type !== "credit" || benefit.annualValue <= 0) continue;

        const isRecurring =
          benefit.resetPeriod === "monthly" ||
          benefit.resetPeriod === "quarterly" ||
          benefit.resetPeriod === "semi_annual";

        let termDate = benefit.resetDate;
        let d = daysUntil(benefit.resetDate);
        let termValue = benefit.annualValue;
        let remaining = Math.max(0, benefit.annualValue - benefit.usedValue);

        if (isAnnualCredit(benefit)) {
          const track = trackAnnualCreditRenewal(benefit, userCard.renewalDate, today);
          termDate = track.renewalDate;
          d = track.daysUntilRenewal;
          termValue = track.annualValue;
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
          termValue = Math.round(benefit.annualValue / 2);
          const usedInCurrentHalf =
            currentMonth < 6
              ? Math.min(termValue, benefit.usedValue)
              : Math.max(0, benefit.usedValue - termValue);
          remaining = Math.max(0, termValue - usedInCurrentHalf);
        }

        if (remaining <= 0) continue;
        if (d >= -7 && d <= 60) {
          items.push({
            kind: "benefit",
            id: benefit.id,
            date: termDate,
            days: d,
            title: benefit.name,
            cardId: card.id,
            cardName: card.name,
            cardEmoji: card.iconEmoji,
            cardColor: card.color,
            cardImageUrl: card.imageUrl,
            remaining,
            termValue,
            isRecurring,
            resetPeriod: benefit.resetPeriod,
            annualValue: benefit.annualValue,
            usedValue: benefit.usedValue,
            resetPeriodLabel: getResetPeriodLabel(benefit.resetPeriod),
            annualLabel: getBenefitAnnualLabel(benefit),
          });
        }
      }
    }

    return items.sort((a, b) => a.days - b.days).slice(0, 8);
  }, [activeWalletCards, currentMonth, currentQuarter, currentYear, today]);

  // Recharts break-even data for cards with annualFee > 0 or credits > 0
  const breakEvenChartData = React.useMemo(() => {
    return activeWalletCards
      .filter(({ card }) => card.annualFee > 0 || card.benefits.some((b) => b.type === "credit"))
      .map(({ card }) => {
        const cardCredits = card.benefits.filter((b) => b.type === "credit");
        const creditsAvailable = cardCredits.reduce((sum, b) => sum + b.annualValue, 0);
        const creditsUsed = cardCredits.reduce(
          (sum, b) => sum + Math.min(b.usedValue, b.annualValue),
          0
        );
        const shortName =
          card.name.length > 18 ? `${card.name.slice(0, 16)}…` : card.name;
        return {
          name: shortName,
          "Annual Fee": card.annualFee,
          "Credits Used": creditsUsed,
          "Total Value": creditsAvailable,
        };
      });
  }, [activeWalletCards]);

  const renderBonusPromotionCard = (bonus: TransferBonus) => {
    const card = cardDetailsMap.get(bonus.cardId);
    const partner = partnerMap.get(bonus.partnerId);
    const daysLeft = daysUntil(bonus.endDate);
    const baseTransfer = card?.transfers.find((t) => t.partnerId === bonus.partnerId);
    const baseRatio = baseTransfer?.ratio ?? 1;

    return (
      <div
        key={bonus.id}
        className="flex flex-col justify-between rounded-lg border border-border p-3.5"
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <Badge variant="success" className="text-xs font-bold">
              +{bonus.bonusPercent}% Bonus
            </Badge>
            <Badge variant={daysLeft <= 7 ? "destructive" : "outline"}>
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
                  {card?.pointsCurrencyName ?? card?.name ?? "Points"} →{" "}
                  <span className="font-mono font-semibold text-foreground">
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
        <div className="mt-3 flex items-center justify-between border-t border-border pt-2 text-[11px] text-muted-foreground">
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
          <Button onClick={() => setQuickAddOpen(true)} size="sm">
            <Plus className="h-4 w-4" />
            Quick Add Card
          </Button>
          <Link href="/optimizer">
            <Button variant="outline" size="sm">
              <Zap className="h-4 w-4" />
              Spend Optimizer
            </Button>
          </Link>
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
                  <Button>
                    <Search className="h-4 w-4" />
                    Browse Catalog
                  </Button>
                </Link>
                <Button variant="outline" onClick={() => setQuickAddOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Quick Add
                </Button>
                <Button variant="outline" onClick={restoreDefaultWalletCards}>
                  <RotateCcw className="h-4 w-4" />
                  Load Sample 5 Cards
                </Button>
                <Link href="/cards">
                  <Button variant="outline">Go to My Cards</Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Popular Starter Cards Grid */}
          {starterCards.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">Popular Starter Cards</h2>
                  <p className="text-xs text-muted-foreground">
                    Curated top picks for travel rewards, dining, and everyday spending.
                  </p>
                </div>
                <Link href="/cards/browse">
                  <Button variant="ghost" size="sm" className="text-xs">
                    Browse All Cards
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {starterCards.map((card) => (
                  <CreditCardTile
                    key={card.id}
                    card={card}
                    compact
                    actions={
                      <Button
                        size="sm"
                        onClick={() => addCardToWallet(card.id)}
                        className="gap-1 text-xs"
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
          {/* KPI Summary Grid */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Active Wallet Cards</CardDescription>
                <CreditCard className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{activeWalletCards.length}</div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Total Annual Fees:{" "}
                  <span className="font-semibold text-foreground">
                    {formatCurrency(stats.totalAnnualFees)}/yr
                  </span>
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Credits Used</CardDescription>
                <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {formatCurrency(stats.totalUsedValue)}
                  <span className="text-sm font-normal text-muted-foreground">
                    {" "}
                    / {formatCurrency(stats.totalCreditValue)}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Progress value={stats.totalUsedValue} max={Math.max(1, stats.totalCreditValue)} />
                  <span className="text-xs font-medium text-muted-foreground">
                    {stats.utilizationPct}%
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Break-Even Net Value</CardDescription>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div
                  className={cn(
                    "text-2xl font-bold",
                    stats.netUsed >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-600 dark:text-amber-400"
                  )}
                >
                  {stats.netUsed >= 0
                    ? `+${formatCurrency(stats.netUsed)}`
                    : formatCurrency(stats.netUsed)}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Max potential:{" "}
                  <span className="font-medium text-foreground">
                    {stats.netPotential >= 0
                      ? `+${formatCurrency(stats.netPotential)}`
                      : formatCurrency(stats.netPotential)}
                  </span>
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription>Active Transfer Bonuses</CardDescription>
                <Sparkles className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{walletActiveBonuses.length}</div>
                <p className="mt-1 text-xs text-muted-foreground">
                  For cards in your wallet ({activeBonuses.length} total across all issuers)
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Wallet Cards Grid / Reference Table */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold tracking-tight">Your Cards</h2>
              <div className="flex items-center gap-3">
                <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs">
                  <button
                    type="button"
                    aria-pressed={cardsView === "grid"}
                    onClick={() => setCardsView("grid")}
                    className={cn(
                      "rounded-md px-2.5 py-1 font-medium transition-colors",
                      cardsView === "grid"
                        ? "bg-card text-foreground shadow-sm"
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
                      "rounded-md px-2.5 py-1 font-medium transition-colors",
                      cardsView === "table"
                        ? "bg-card text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Reference Table
                  </button>
                </div>
                <Link
                  href="/cards"
                  className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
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
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {activeWalletCards.map(({ userCard, card }) => (
                  <CreditCardTile key={userCard.id} card={card} userCard={userCard} compact />
                ))}
              </div>
            ) : (
              <WalletReferenceTable walletCards={activeWalletCards} />
            )}
          </section>

          {/* Break-even Chart & Upcoming Expirations */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Break-even Analysis */}
            <Card>
              <CardHeader>
                <CardTitle>Annual Fee &amp; Break-Even Analysis</CardTitle>
                <CardDescription>
                  Compare annual fees against total available and used benefit value per card.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {breakEvenChartData.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    Add cards with annual fees or statement credits to view break-even analytics.
                  </p>
                ) : mounted ? (
                  <div className="h-[270px] w-full">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <BarChart
                        data={breakEvenChartData}
                        margin={{ top: 8, right: 8, left: -12, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v}`} />
                        <Tooltip
                          formatter={(value) => formatCurrency(Number(value ?? 0))}
                          contentStyle={{
                            borderRadius: "0.5rem",
                            fontSize: "12px",
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: "12px" }} />
                        <Bar dataKey="Annual Fee" fill="#ef4444" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Credits Used" fill="#10b981" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="Total Value" fill="#6366f1" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-[270px] w-full animate-pulse rounded-lg bg-muted" />
                )}
              </CardContent>
            </Card>

            {/* Upcoming Expirations & Renewals */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Upcoming Expirations &amp; Renewals</CardTitle>
                  <CardDescription>
                    Unused credits resetting within 60 days and upcoming card renewals.
                  </CardDescription>
                </div>
                <Link href="/calendar">
                  <Button variant="outline" size="sm">
                    <CalendarClock className="h-4 w-4" />
                    Calendar
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {upcomingItems.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">
                    No expiring credits or renewals in the next 60 days!
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {upcomingItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <CardArtwork
                            card={{
                              id: item.cardId,
                              name: item.cardName,
                              color: item.cardColor,
                              iconEmoji: item.cardEmoji,
                              imageUrl: item.cardImageUrl,
                            }}
                            size="sm"
                            className="mt-0.5"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                href={`/cards/${item.cardId}`}
                                className="truncate text-sm font-medium hover:underline"
                              >
                                {item.title}
                              </Link>
                              <Badge
                                variant={
                                  item.days <= 7
                                    ? "destructive"
                                    : item.days <= 21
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
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {item.cardName} • {formatDate(item.date)}
                              {item.kind === "benefit" &&
                                ` • ${item.resetPeriodLabel} • ${item.isRecurring ? `${formatCurrency(item.termValue)} credit` : item.annualLabel}`}
                            </p>
                          </div>
                        </div>

                        {item.kind === "benefit" ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(item.remaining)} left
                              </span>
                              {item.isRecurring && (
                                <div className="text-[10px] text-muted-foreground">
                                  {formatCurrency(item.termValue)} term credit
                                </div>
                              )}
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                if (item.resetPeriod === "monthly") {
                                  setBenefitMonthCompletion(item.id, currentYear, currentMonth, true);
                                } else if (item.resetPeriod === "quarterly") {
                                  setBenefitQuarterCompletion(item.id, currentYear, currentQuarter, true);
                                } else {
                                  updateBenefitUsage(item.id, item.annualValue);
                                }
                              }}
                              title="Mark benefit as used"
                            >
                              Mark Used
                            </Button>
                          </div>
                        ) : (
                          <Badge variant="outline" className="shrink-0">
                            Renewal
                          </Badge>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Current Transfer Bonus Promotions */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Current Transfer Bonus Promotions</CardTitle>
            <CardDescription>
              Active and past transfer bonuses for cards in your wallet.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-muted p-0.5 text-xs">
              <button
                type="button"
                aria-pressed={bonusesView === "grid"}
                onClick={() => setBonusesView("grid")}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  bonusesView === "grid"
                    ? "bg-card text-foreground shadow-sm"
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
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  bonusesView === "table"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Reference Table
              </button>
            </div>
            <Link href="/transfer-partners">
              <Button variant="outline" size="sm">
                Manage Bonuses
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {bonusesView === "table" ? (
            walletActiveBonuses.length === 0 && walletExpiredBonuses.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No transfer bonuses logged for your wallet cards. Visit Transfer Bonuses to see all promotions.
              </p>
            ) : (
              <div className="space-y-6">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold tracking-tight text-foreground">
                      Current Bonuses
                    </h3>
                    <Badge variant="success">{walletActiveBonuses.length}</Badge>
                  </div>
                  <TransferBonusesTable
                    bonuses={walletActiveBonuses}
                    cardDetailsMap={cardDetailsMap}
                    partnerMap={partnerMap}
                    walletByCardId={activeWalletByCardId}
                    embedded
                    emptyMessage="No current transfer bonuses logged for your wallet cards."
                  />
                </div>

                {walletExpiredBonuses.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold tracking-tight text-foreground">
                        Past Bonuses
                      </h3>
                      <Badge variant="secondary">{walletExpiredBonuses.length}</Badge>
                    </div>
                    <TransferBonusesTable
                      bonuses={walletExpiredBonuses}
                      cardDetailsMap={cardDetailsMap}
                      partnerMap={partnerMap}
                      walletByCardId={activeWalletByCardId}
                      embedded
                    />
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="space-y-6">
              {walletActiveBonuses.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No active transfer bonuses logged for your wallet cards. Visit Transfer Bonuses to see all promotions.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {walletActiveBonuses.map((bonus) => renderBonusPromotionCard(bonus))}
                </div>
              )}

              {walletExpiredBonuses.length > 0 && (
                <div className="space-y-3 border-t border-border pt-5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold tracking-tight text-foreground">
                      Past Bonuses
                    </h3>
                    <Badge variant="secondary">{walletExpiredBonuses.length}</Badge>
                  </div>
                  <TransferBonusesTable
                    bonuses={walletExpiredBonuses}
                    cardDetailsMap={cardDetailsMap}
                    partnerMap={partnerMap}
                    walletByCardId={activeWalletByCardId}
                    embedded
                  />
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Add Card Dialog */}
      <QuickAddCardDialog
        open={quickAddOpen}
        onOpenChange={setQuickAddOpen}
        cards={allCardsWithDetails}
        walletByCardId={walletByCardId}
        onAddExistingCard={addCardToWallet}
        onCreateCustomCard={createCustomCard}
      />
    </div>
  );
}
