"use client";

import * as React from "react";
import Link from "next/link";
import {
  useCatalogData,
  useDatabaseActions,
  useSyncMetadata,
  useTransferBonuses,
  useWalletCards,
} from "@/lib/hooks/use-tracker-data";
import { loadSeedCatalog } from "@/lib/data-loaders";
import { TARGET_CARD_IDS } from "@/lib/catalog-constants";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, getButtonClasses } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CreditCardTile } from "@/components/cards/credit-card-tile";
import { DashboardCardTile } from "@/components/cards/dashboard-card-tile";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { WalletReferenceTable } from "@/components/cards/wallet-reference-table";
import { TransferBonusesTable } from "@/components/bonuses/transfer-bonuses-table";
import { openCardSearchDialog } from "@/components/cards/card-search-dialog";
import { SampleCardsBanner } from "@/components/cards/sample-cards-banner";
import { renderEmptyWalletState } from "@/components/cards/empty-wallet-state";
import {
  collectBenefitSunsetNotices,
  SunsetNoticesCard,
} from "@/components/cards/sunset-notices-card";
import { KpiRow } from "@/components/dashboard/kpi-row";
import { UpcomingExpirations } from "@/components/dashboard/upcoming-expirations";
import {
  cn,
  daysUntil,
  formatDate,
  formatRatio,
  isBenefitEnded,
  isBenefitHidden,
  parseLocalDate,
} from "@/lib/utils";
import type {
  Benefit,
  CardWithDetails,
  CreditCard as CreditCardType,
  EarnRate,
  TransferBonus,
} from "@/lib/types";
import {
  ArrowRight,
  CreditCard,
  Plus,
  Zap,
} from "lucide-react";

const POPULAR_STARTER_IDS: readonly string[] = [
  "card-chase-sapphire-reserve",
  "card-chase-sapphire-preferred",
  "card-amex-gold",
  "card-amex-platinum",
  "card-capital-one-venture-x",
  "card-bilt-palladium",
  "card-wf-autograph-journey",
  "card-citi-strata-premier",
  "card-chase-freedom-unlimited",
  "card-citi-double-cash",
  "card-capital-one-savor",
  "card-discover-it-cash-back",
];

export default function DashboardPage() {
  const { loading, todayStr } = useSyncMetadata();
  const { cardDetailsMap, partnerMap } = useCatalogData();
  const { walletCards, activeWalletCards } = useWalletCards();
  const { activeBonuses, expiredBonuses } = useTransferBonuses();
  const { addCardToWallet, restoreDefaultWalletCards, removeStarterWalletCards } =
    useDatabaseActions();

  const [cardsView, setCardsView] = React.useState<"grid" | "table">("grid");
  const [bonusesTab, setBonusesTab] = React.useState<"active" | "past">("active");
  const [bonusesView, setBonusesView] = React.useState<"grid" | "table">("grid");
  const [addingCardIds, setAddingCardIds] = React.useState<Set<string>>(() => new Set());
  const [fallbackCatalog, setFallbackCatalog] = React.useState<{
    cards: CreditCardType[];
    earnRates: EarnRate[];
    benefits: Benefit[];
  } | null>(null);

  const needsStarterFallback =
    !loading &&
    walletCards.length === 0 &&
    Boolean(todayStr) &&
    POPULAR_STARTER_IDS.some((id) => !cardDetailsMap.has(id));

  React.useEffect(() => {
    if (!needsStarterFallback || fallbackCatalog) return;
    let cancelled = false;
    void loadSeedCatalog().then((mod) => {
      if (cancelled) return;
      setFallbackCatalog({
        cards: mod.getDefaultCards(),
        earnRates: mod.getDefaultEarnRates(),
        benefits: mod.getDefaultBenefits(),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [needsStarterFallback, fallbackCatalog]);

  const starterCards = React.useMemo(() => {
    const fromDb = POPULAR_STARTER_IDS.map((id) => cardDetailsMap.get(id)).filter(
      (card): card is CardWithDetails => card !== undefined
    );
    if (fromDb.length === POPULAR_STARTER_IDS.length || !todayStr || !fallbackCatalog) {
      return fromDb;
    }

    const defaultCardsById = new Map(fallbackCatalog.cards.map((c) => [c.id, c]));

    return POPULAR_STARTER_IDS.map((id) => {
      const existing = cardDetailsMap.get(id);
      if (existing) return existing;
      const base = defaultCardsById.get(id);
      if (!base) return undefined;
      return {
        ...base,
        earnRates: fallbackCatalog.earnRates.filter((r) => r.cardId === id),
        benefits: fallbackCatalog.benefits.filter((b) => b.cardId === id),
        transfers: [],
      } satisfies CardWithDetails;
    }).filter((card): card is CardWithDetails => card !== undefined);
  }, [cardDetailsMap, fallbackCatalog, todayStr]);

  const activeWalletCardIds = React.useMemo(
    () => new Set(activeWalletCards.map((c) => c.card.id)),
    [activeWalletCards]
  );

  const hasAllSampleCards = React.useMemo(
    () =>
      walletCards.length > 0 &&
      TARGET_CARD_IDS.every((id) => walletCards.some((w) => w.card.id === id)),
    [walletCards]
  );

  const handleAddStarterCard = async (cardId: string) => {
    if (addingCardIds.has(cardId)) return;
    setAddingCardIds((prev) => {
      const next = new Set(prev);
      next.add(cardId);
      return next;
    });
    try {
      await addCardToWallet(cardId);
    } finally {
      setAddingCardIds((prev) => {
        const next = new Set(prev);
        next.delete(cardId);
        return next;
      });
    }
  };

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

  const dashboardEndingItems = React.useMemo(() => {
    if (!today) return [];
    return collectBenefitSunsetNotices(
      activeWalletCards.flatMap(({ card }) =>
        card.benefits
          .filter((benefit) => !isBenefitHidden(benefit) && !isBenefitEnded(benefit, today))
          .map((benefit) => ({ card, benefit }))
      )
    );
  }, [activeWalletCards, today]);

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
                daysLeft <= 0 ? "destructive" : daysLeft <= 30 ? "warning" : "outline"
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
            <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{bonus.notes}</p>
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
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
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
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Dashboard</h1>
          <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
            Track your wallet cards, benefit credits, break-even value, and active transfer bonuses.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:flex-wrap sm:items-center">
          <Link
            href="/optimizer"
            className={getButtonClasses({
              variant: "outline",
              size: "sm",
              className: "min-h-10 whitespace-nowrap sm:min-h-9",
            })}
          >
            <Zap className="h-4 w-4 shrink-0" />
            <span className="truncate">Spend Optimizer</span>
          </Link>
          <Button
            onClick={() => openCardSearchDialog()}
            size="sm"
            className="min-h-10 whitespace-nowrap sm:min-h-9"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="truncate">Quick Add Card</span>
          </Button>
        </div>
      </div>

      {/* Empty Wallet Onboarding */}
      {walletCards.length === 0 ? (
        <div className="space-y-6">
          {renderEmptyWalletState("dashboard", restoreDefaultWalletCards)}

          {/* Popular Starter Cards Grid */}
          {starterCards.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">Popular Starter Cards</h2>
                  <p className="text-xs text-muted-foreground">
                    Top travel cards and popular $0-annual-fee everyday picks.
                  </p>
                </div>
                <Link
                  href="/cards/browse"
                  className={getButtonClasses({
                    variant: "ghost",
                    size: "sm",
                    className: "min-h-10 text-xs sm:min-h-9",
                  })}
                >
                  Browse All Cards
                  <ArrowRight className="h-3.5 w-3.5" />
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
                    showCreditsUsed={false}
                    actions={
                      <Button
                        size="sm"
                        variant="subtle"
                        disabled={addingCardIds.has(card.id)}
                        onClick={() => void handleAddStarterCard(card.id)}
                        className="min-h-10 gap-1 text-xs sm:min-h-9"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {addingCardIds.has(card.id) ? "Adding..." : "Add to Wallet"}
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
          {hasAllSampleCards && (
            <SampleCardsBanner onRemoveSamples={removeStarterWalletCards} />
          )}

          {/* KPI Summary Grid — Uniform 3-row flex anatomy */}
          <KpiRow />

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
                    All cards in your wallet are currently hidden. Unhide them in My Cards.
                  </p>
                </CardContent>
              </Card>
            ) : cardsView === "grid" ? (
              <div
                className={cn(
                  "grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3",
                  activeWalletCards.length >= 6 &&
                    !(activeWalletCards.length <= 9 && activeWalletCards.length % 3 === 0)
                    ? "xl:grid-cols-4"
                    : undefined
                )}
              >
                {activeWalletCards.map(({ userCard, card }) => (
                  <DashboardCardTile
                    key={userCard.id}
                    card={card}
                    userCard={userCard}
                    referenceDate={today ?? undefined}
                  />
                ))}
              </div>
            ) : (
              <WalletReferenceTable
                walletCards={activeWalletCards}
                referenceDate={today ?? undefined}
              />
            )}
          </section>

          {/* Upcoming Expirations & Renewals */}
          <UpcomingExpirations />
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
            <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="min-w-0 space-y-2">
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
              <div className="flex shrink-0 flex-wrap items-center gap-2">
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
                <Link
                  href="/transfer-partners"
                  className={getButtonClasses({
                    variant: "outline",
                    size: "sm",
                    className: "min-h-10 sm:min-h-9",
                  })}
                >
                  Manage Bonuses
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              <TabsContent value="active" className="mt-0">
                {walletActiveBonuses.length === 0 ? (
                  <div className="flex flex-col items-center gap-3 py-6 text-center">
                    <p className="text-sm text-muted-foreground">
                      {activeBonuses.length > 0
                        ? "No active transfer bonuses for your wallet cards."
                        : "No active transfer bonuses right now. Check back after the daily sync."}
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {walletExpiredBonuses.length > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setBonusesTab("past")}
                        >
                          View Past ({walletExpiredBonuses.length})
                        </Button>
                      )}
                      {activeBonuses.length > 0 && (
                        <Link
                          href="/transfer-partners"
                          className={getButtonClasses({ variant: "outline", size: "sm" })}
                        >
                          View All Active ({activeBonuses.length})
                        </Link>
                      )}
                    </div>
                  </div>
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
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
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
                    hideInWalletBadge
                    hideStatusColumn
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
