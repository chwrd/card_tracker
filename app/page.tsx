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
// Hidden: non-target card add dialog
// import { QuickAddCardDialog } from "@/components/cards/quick-add-card-dialog";
import {
  cn,
  daysUntil,
  formatCurrency,
  formatDate,
  formatRatio,
  getBenefitAnnualLabel,
  getResetPeriodLabel,
} from "@/lib/utils";
import type { TransferBonus } from "@/lib/types";
import {
  // Plus,
  CreditCard,
  Sparkles,
  CalendarClock,
  TrendingUp,
  CheckCircle2,
  ArrowRight,
  Zap,
  Wallet,
} from "lucide-react";

// Hidden: other popular starter cards
// const POPULAR_STARTER_IDS = [ ... ];

export default function DashboardPage() {
  const {
    loading,
    // cardsWithDetails,
    cardDetailsMap,
    partnerMap,
    walletByCardId,
    walletCards,
    activeWalletCards,
    activeBonuses,
    expiredBonuses,
    // addCardToWallet,
    // createCustomCard,
    restoreDefaultWalletCards,
    updateBenefitUsage,
  } = useTrackerData();

  // const [quickAddOpen, setQuickAddOpen] = React.useState(false);
  const [cardsView, setCardsView] = React.useState<"grid" | "table">("grid");
  const [bonusesView, setBonusesView] = React.useState<"grid" | "table">("grid");
  const mounted = useHydrated();

  const walletActiveBonuses = React.useMemo(
    () => activeBonuses.filter((b) => walletByCardId.has(b.cardId)),
    [activeBonuses, walletByCardId]
  );

  const walletExpiredBonuses = React.useMemo(
    () => expiredBonuses.filter((b) => walletByCardId.has(b.cardId)),
    [expiredBonuses, walletByCardId]
  );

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
      const renewalDays = daysUntil(userCard.renewalDate);
      if (renewalDays >= -7 && renewalDays <= 90) {
        items.push({
          kind: "renewal",
          id: `renewal-${userCard.id}`,
          date: userCard.renewalDate,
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
        const remaining = Math.max(0, benefit.annualValue - benefit.usedValue);
        if (remaining <= 0) continue;
        const d = daysUntil(benefit.resetDate);
        if (d >= -7 && d <= 60) {
          items.push({
            kind: "benefit",
            id: benefit.id,
            date: benefit.resetDate,
            days: d,
            title: benefit.name,
            cardId: card.id,
            cardName: card.name,
            cardEmoji: card.iconEmoji,
            cardColor: card.color,
            cardImageUrl: card.imageUrl,
            remaining,
            annualValue: benefit.annualValue,
            usedValue: benefit.usedValue,
            resetPeriodLabel: getResetPeriodLabel(benefit.resetPeriod),
            annualLabel: getBenefitAnnualLabel(benefit),
          });
        }
      }
    }

    return items.sort((a, b) => a.days - b.days).slice(0, 8);
  }, [activeWalletCards]);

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

  // Hidden: non-target starter cards lookup
  // const starterCards = React.useMemo(...);

  const renderBonusPromotionCard = (bonus: TransferBonus) => {
    const card = cardDetailsMap.get(bonus.cardId);
    const partner = partnerMap.get(bonus.partnerId);
    const inWallet = walletByCardId.has(bonus.cardId);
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
          {inWallet && <Badge variant="secondary">In Wallet</Badge>}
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
            <Button variant="outline" size="sm">
              <Zap className="h-4 w-4" />
              Spend Optimizer
            </Button>
          </Link>
          {/* Hidden: Quick Add Card (browse other cards)
          <Button onClick={() => setQuickAddOpen(true)} size="sm">
            <Plus className="h-4 w-4" />
            Quick Add Card
          </Button>
          */}
        </div>
      </div>

      {/* Empty Wallet Onboarding */}
      {walletCards.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="rounded-full bg-muted p-4">
              <Wallet className="h-8 w-8 text-muted-foreground" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">Restore your default 5-card wallet</h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Load your 5 configured cards (Hilton Surpass, Delta SkyMiles Platinum, Venture X,
              Chase Sapphire Preferred, and United Explorer).
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button onClick={restoreDefaultWalletCards}>
                Restore Default 5 Cards
              </Button>
              <Link href="/cards">
                <Button variant="outline">Go to My Cards</Button>
              </Link>
            </div>
            {/* Hidden: Browse All / One-Click Quick Add Popular Cards */}
          </CardContent>
        </Card>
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
                <CardDescription>Credits &amp; Perks Used</CardDescription>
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
            {cardsView === "grid" ? (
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
                                ` • ${item.resetPeriodLabel} • ${item.annualLabel}`}
                            </p>
                          </div>
                        </div>

                        {item.kind === "benefit" ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(item.remaining)} left
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateBenefitUsage(item.id, item.annualValue)}
                              title="Mark benefit as fully used"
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
            <Link href="/transfer-bonuses">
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
                    walletByCardId={walletByCardId}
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
                      walletByCardId={walletByCardId}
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
                    walletByCardId={walletByCardId}
                    embedded
                  />
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Hidden: QuickAddCardDialog (non-target cards) */}
    </div>
  );
}
