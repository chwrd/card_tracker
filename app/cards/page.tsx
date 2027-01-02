"use client";

import * as React from "react";
import Link from "next/link";
import { useTrackerData, useDatabaseActions } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { useBreakEven } from "@/lib/hooks/use-break-even";
import { CreditCardTile } from "@/components/cards/credit-card-tile";
import { FeeBreakEvenBar } from "@/components/cards/fee-break-even-bar";
import { WalletReferenceTable } from "@/components/cards/wallet-reference-table";
import { SelectedCardChanges } from "@/components/cards/selected-card-changes";
import { renderEmptyWalletState } from "@/components/cards/empty-wallet-state";
import { openCardSearchDialog } from "@/components/cards/card-search-dialog";
import { SampleCardsBanner } from "@/components/cards/sample-cards-banner";
import { EditWalletCardDialog } from "@/components/cards/edit-wallet-card-dialog";
import { RemoveWalletCardDialog } from "@/components/cards/remove-wallet-card-dialog";
import { TARGET_CARD_IDS } from "@/lib/catalog-constants";
import { getCardIssuerDisplayLabel } from "@/lib/input-validation";
import { Button, getButtonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { MultiSelect } from "@/components/ui/multi-select";
import { FilterModal } from "@/components/ui/filter-modal";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import {
  calculateWalletCreditSummary,
  cn,
  formatCurrency,
  getEffectiveAnnualFee,
  getTotalCatalogCardCount,
  parseLocalDate,
} from "@/lib/utils";
import type { UserCard } from "@/lib/types";
import {
  CheckCircle2,
  CreditCard,
  DollarSign,
  Eye,
  EyeOff,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Pencil,
} from "lucide-react";
import { IssuerLogo } from "@/components/partners/issuer-logo";

const ISSUER_FILTER_OPTIONS = [
  { value: "chase", label: "Chase" },
  { value: "amex", label: "Amex" },
  { value: "citi", label: "Citi" },
  { value: "capital_one", label: "Capital One" },
  { value: "bilt", label: "Bilt" },
  { value: "us_bank", label: "U.S. Bank" },
  { value: "wells_fargo", label: "Wells Fargo" },
  { value: "bank_of_america", label: "Bank of America" },
  { value: "barclays", label: "Barclays" },
  { value: "discover", label: "Discover" },
  { value: "custom", label: "Custom" },
];

const FEE_FILTER_OPTIONS = [
  { value: "all", label: "Any Annual Fee" },
  { value: "zero", label: "$0 Annual Fee" },
  { value: "mid", label: "$1 – $199" },
  { value: "premium", label: "$200+" },
];

export default function CardsPage() {
  const {
    loading,
    todayStr,
    allCardsWithDetails,
    walletByCardId,
    walletCards,
    activeWalletCards,
    optimizerMonthlySpend,
    pointValuations,
    programValuations,
    transferPartners,
    transferEcosystems,
    creditRecoveryPeriod,
    removeCardFromWallet,
    deleteCustomCard,
    resetCardToDefault,
    updateUserCard,
    restoreDefaultWalletCards,
    removeStarterWalletCards,
  } = useTrackerData();
  const { showToast } = useDatabaseActions();

  const isHydrated = useHydrated();
  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : isHydrated ? new Date() : null),
    [isHydrated, todayStr]
  );

  const {
    mode: breakEvenMode,
    setMode: setBreakEvenMode,
    summary: breakEvenSummary,
    getCardBreakEven,
  } = useBreakEven({
    activeWalletCards,
    optimizerMonthlySpend,
    pointValuations,
    programValuations,
    transferPartners,
    transferEcosystems,
    todayStr,
    loading,
  });

  const walletCardIds = React.useMemo(() => {
    return new Set(activeWalletCards.map((w) => w.card.id));
  }, [activeWalletCards]);

  const cardNamesById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const card of allCardsWithDetails) {
      map.set(card.id, card.name);
    }
    return map;
  }, [allCardsWithDetails]);

  const [search, setSearch] = React.useState("");
  const [deselectedIssuers, setDeselectedIssuers] = React.useState<Set<string>>(() => new Set());
  const [feeFilter, setFeeFilter] = React.useState("all");
  const [cardsView, setCardsView] = React.useState<"grid" | "table">("grid");
  const [cardToRemove, setCardToRemove] = React.useState<{
    userCardId: string;
    cardId: string;
    cardName: string;
    isCustom: boolean;
  } | null>(null);

  const hasAllSampleCards = React.useMemo(
    () =>
      walletCards.length > 0 &&
      TARGET_CARD_IDS.every((id) => walletByCardId.has(id)),
    [walletCards.length, walletByCardId]
  );

  // Edit wallet metadata modal
  const [editingWallet, setEditingWallet] = React.useState<{
    userCard: UserCard;
    cardName: string;
    annualFee: number;
  } | null>(null);

  const openEditWallet = (userCard: UserCard, cardName: string, annualFee: number) => {
    setEditingWallet({ userCard, cardName, annualFee });
  };

  const walletEcosystemIds = React.useMemo(
    () =>
      new Set(
        activeWalletCards
          .map((w) => w.card.ecosystemId)
          .filter((id): id is string => Boolean(id))
      ),
    [activeWalletCards]
  );

  const walletPartnerIds = React.useMemo(
    () =>
      new Set(
        activeWalletCards.flatMap((w) =>
          w.card.transfers.filter((t) => !t.disabled).map((t) => t.partnerId)
        )
      ),
    [activeWalletCards]
  );

  const matchesFilters = React.useCallback(
    (card: (typeof allCardsWithDetails)[number], userCard?: UserCard) => {
      const effectiveFee = getEffectiveAnnualFee(card, userCard);
      if (deselectedIssuers.has(card.issuer)) return false;
      if (feeFilter === "zero" && effectiveFee !== 0) return false;
      if (feeFilter === "mid" && (effectiveFee === 0 || effectiveFee >= 200)) return false;
      if (feeFilter === "premium" && effectiveFee < 200) return false;

      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        card.name.toLowerCase().includes(q) ||
        getCardIssuerDisplayLabel(card).toLowerCase().includes(q) ||
        card.pointsCurrencyName.toLowerCase().includes(q)
      );
    },
    [deselectedIssuers, feeFilter, search]
  );

  const hiddenWalletCards = React.useMemo(
    () => walletCards.filter(({ userCard }) => !userCard.isActive),
    [walletCards]
  );

  const filteredActiveWallet = React.useMemo(
    () => activeWalletCards.filter(({ card, userCard }) => matchesFilters(card, userCard)),
    [activeWalletCards, matchesFilters]
  );

  const filteredHiddenWallet = React.useMemo(
    () => hiddenWalletCards.filter(({ card, userCard }) => matchesFilters(card, userCard)),
    [hiddenWalletCards, matchesFilters]
  );

  const filteredWallet = React.useMemo(
    () => [...filteredActiveWallet, ...filteredHiddenWallet],
    [filteredActiveWallet, filteredHiddenWallet]
  );

  const handleToggleCardHidden = async (userCard: UserCard, cardName: string) => {
    const nextActive = !userCard.isActive;
    await updateUserCard(userCard.id, { isActive: nextActive });
    if (!nextActive) {
      showToast({
        type: "info",
        title: "Card hidden from wallet",
        message: `${cardName} is hidden from dashboard and calculations.`,
        action: {
          label: "Undo",
          onClick: () => {
            void updateUserCard(userCard.id, { isActive: true });
          },
        },
      });
    } else {
      showToast({
        type: "success",
        title: "Card restored to wallet",
        message: `${cardName} is visible on dashboard and included in calculations.`,
      });
    }
  };

  // Hidden: non-target Card Database view
  // const filteredDatabase = React.useMemo(...);

  const walletSummary = React.useMemo(() => {
    const summary = calculateWalletCreditSummary(activeWalletCards, today, creditRecoveryPeriod);
    return {
      ...summary,
      remainingValue: Math.max(0, summary.totalCreditValue - summary.totalUsedValue),
    };
  }, [activeWalletCards, today, creditRecoveryPeriod]);

  const totalAnnualFees = walletSummary.totalAnnualFees;

  const selectedIssuers = ISSUER_FILTER_OPTIONS.filter((o) => !deselectedIssuers.has(o.value));
  const allIssuersSelected =
    ISSUER_FILTER_OPTIONS.length > 0 && selectedIssuers.length === ISSUER_FILTER_OPTIONS.length;
  let issuerButtonLabel = `${selectedIssuers.length} Issuers`;
  if (allIssuersSelected) {
    issuerButtonLabel = "All Issuers";
  } else if (selectedIssuers.length === 1) {
    issuerButtonLabel = selectedIssuers[0].label;
  }
  const activeModalFilterCount =
    (!allIssuersSelected ? 1 : 0) + (feeFilter !== "all" ? 1 : 0);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-muted" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My Cards</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {hiddenWalletCards.length > 0
              ? `${activeWalletCards.length} active · ${hiddenWalletCards.length} hidden`
              : `${walletCards.length} in wallet`}{" "}
            ({formatCurrency(totalAnnualFees)}/yr total fees) •{" "}
            {getTotalCatalogCardCount(allCardsWithDetails)} cards in local database
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:flex-wrap sm:items-center">
          <Link
            href="/cards/browse"
            className={getButtonClasses({
              variant: "outline",
              size: "sm",
              className: "min-h-10 whitespace-nowrap sm:min-h-9",
            })}
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="truncate">Browse Catalog</span>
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

      {hasAllSampleCards && (
        <SampleCardsBanner onRemoveSamples={removeStarterWalletCards} />
      )}

      {walletCards.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 items-stretch gap-2.5 sm:gap-4 xl:grid-cols-4">
            <Card className="flex min-w-0 flex-col justify-between border-default bg-surface p-3.5 sm:p-5">
              <div className="flex min-h-[20px] items-start justify-between gap-1.5 sm:items-center sm:gap-2">
                <span className="text-xs font-medium leading-tight text-muted-foreground sm:text-sm">
                  Credits Available
                </span>
                <DollarSign className="h-3.5 w-3.5 shrink-0 text-muted-foreground sm:h-4 sm:w-4" />
              </div>
              <div className="mt-1 flex min-h-[28px] flex-wrap items-baseline gap-x-1.5 sm:min-h-[30px]">
                <span className="text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
                  {formatCurrency(walletSummary.totalCreditValue)}
                </span>
              </div>
              <p className="mt-auto pt-1.5 text-[11px] leading-tight text-muted-foreground sm:text-xs">
                Active statement credits
              </p>
            </Card>

            <Card className="flex min-w-0 flex-col justify-between border-default bg-surface p-3.5 sm:p-5">
              <div className="flex min-h-[20px] items-start justify-between gap-1.5 sm:items-center sm:gap-2">
                <span className="text-xs font-medium leading-tight text-muted-foreground sm:text-sm">
                  Credits Used
                </span>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground sm:h-4 sm:w-4" />
              </div>
              <div className="mt-1 flex min-h-[28px] flex-wrap items-baseline gap-x-1 sm:min-h-[30px] sm:gap-x-1.5">
                <span className="text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
                  {formatCurrency(walletSummary.totalUsedValue)}
                </span>
                <span className="text-xs font-normal text-muted-foreground tabular-nums sm:text-sm">
                  / {formatCurrency(walletSummary.totalCreditValue)}
                </span>
              </div>
              <div className="mt-auto flex items-center gap-2 pt-1.5">
                <Progress
                  value={walletSummary.totalUsedValue}
                  max={Math.max(1, walletSummary.totalCreditValue)}
                  indicatorClassName={walletSummary.totalUsedValue > 0 ? "min-w-1.5" : undefined}
                />
                <span className="shrink-0 text-[11px] font-medium text-muted-foreground tabular-nums sm:text-xs">
                  {walletSummary.totalUsedValue > 0 && walletSummary.utilizationPct === 0
                    ? "<1%"
                    : `${walletSummary.utilizationPct}%`}
                </span>
              </div>
            </Card>

            <Card className="flex min-w-0 flex-col justify-between border-default bg-surface p-3.5 sm:p-5">
              <div className="flex min-h-[20px] items-start justify-between gap-1.5 sm:items-center sm:gap-2">
                <span className="text-xs font-medium leading-tight text-muted-foreground sm:text-sm">
                  Remaining
                </span>
                <CreditCard className="h-3.5 w-3.5 shrink-0 text-muted-foreground sm:h-4 sm:w-4" />
              </div>
              <div className="mt-1 flex min-h-[28px] flex-wrap items-baseline gap-x-1.5 sm:min-h-[30px]">
                <span className="text-xl font-bold tracking-tight text-emerald-700 tabular-nums dark:text-emerald-400 sm:text-2xl">
                  {formatCurrency(walletSummary.remainingValue)}
                </span>
              </div>
              <p className="mt-auto pt-1.5 text-[11px] leading-tight text-muted-foreground sm:text-xs">
                Left this cycle
              </p>
            </Card>

            <Card className="flex min-w-0 flex-col justify-between border-default bg-surface p-3.5 sm:p-5">
              <div className="flex min-h-[20px] items-start justify-between gap-1.5 sm:items-center sm:gap-2">
                <span className="text-xs font-medium leading-tight text-muted-foreground sm:text-sm">
                  Break-Even Net
                </span>
                <TrendingUp className="h-3.5 w-3.5 shrink-0 text-muted-foreground sm:h-4 sm:w-4" />
              </div>
              <div className="mt-1 flex min-h-[28px] flex-wrap items-baseline gap-x-1.5 sm:min-h-[30px]">
                <span
                  className={cn(
                    "text-xl font-bold tracking-tight tabular-nums sm:text-2xl",
                    breakEvenSummary.netValue >= 0
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-amber-700 dark:text-amber-400"
                  )}
                >
                  {breakEvenSummary.netValue >= 0
                    ? `+${formatCurrency(breakEvenSummary.netValue)}`
                    : formatCurrency(breakEvenSummary.netValue)}
                </span>
              </div>
              <p className="mt-auto pt-1.5 text-[11px] leading-tight text-muted-foreground tabular-nums sm:text-xs">
                {breakEvenSummary.status === "zero-fee" ||
                breakEvenSummary.recoveryPercent === null
                  ? "$0 annual fees"
                  : `${breakEvenSummary.recoveryPercent}% of ${formatCurrency(breakEvenSummary.annualFee)} recovered`}
              </p>
            </Card>
          </div>

          <FeeBreakEvenBar
            variant="summary"
            result={breakEvenSummary}
            mode={breakEvenMode}
            onModeChange={setBreakEvenMode}
            showModeToggle
          />
        </div>
      )}

      {/* Filters */}
      {walletCards.length > 0 && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by card name, issuer, or points currency..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <FilterModal
            title="Filter Wallet Cards"
            description="Narrow your wallet by issuer and annual fee tier. Changes apply immediately."
            activeCount={activeModalFilterCount}
            onReset={() => {
              setDeselectedIssuers(new Set());
              setFeeFilter("all");
            }}
          >
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted-foreground">
                Issuer
              </label>
              <MultiSelect
                className="w-full"
                options={ISSUER_FILTER_OPTIONS.map((opt) => ({
                  value: opt.value,
                  label: opt.label,
                  icon: <IssuerLogo issuer={opt.label} size="sm" />,
                }))}
                deselectedIds={deselectedIssuers}
                onToggle={(val) =>
                  setDeselectedIssuers((prev) => {
                    const next = new Set(prev);
                    if (next.has(val)) next.delete(val);
                    else next.add(val);
                    return next;
                  })
                }
                presets={[
                  {
                    id: "all",
                    label: "All Issuers",
                    active: allIssuersSelected,
                    onSelect: () => setDeselectedIssuers(new Set()),
                  },
                  {
                    id: "clear",
                    label: "Clear",
                    active: selectedIssuers.length === 0,
                    onSelect: () =>
                      setDeselectedIssuers(new Set(ISSUER_FILTER_OPTIONS.map((o) => o.value))),
                  },
                ]}
                leadingIcon={<CreditCard className="h-4 w-4 text-muted-foreground" />}
                buttonLabel={issuerButtonLabel}
                ariaLabel="Filter by issuer"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted-foreground">
                Annual Fee
              </label>
              <Select
                aria-label="Filter by annual fee"
                options={FEE_FILTER_OPTIONS}
                value={feeFilter}
                onChange={(e) => setFeeFilter(e.target.value)}
                wrapperClassName="w-full"
              />
            </div>
          </FilterModal>
        </div>
      )}

      {walletCards.length === 0 ? (
        renderEmptyWalletState("cards", restoreDefaultWalletCards)
      ) : filteredWallet.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No matching cards"
          description="Try clearing your search or issuer filter."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setDeselectedIssuers(new Set());
                setFeeFilter("all");
              }}
            >
              Clear Filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Wallet Cards{" "}
              <span className="tabular-nums text-muted-foreground">
                ({filteredActiveWallet.length})
              </span>
            </h2>
            <div
              role="group"
              aria-label="Wallet cards view"
              className="inline-flex max-w-full overflow-x-auto rounded-lg border border-default bg-subtle p-0.5 text-xs"
            >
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
          </div>

          {filteredActiveWallet.length === 0 ? (
            <Card className="border-dashed">
              <div className="flex flex-col items-center justify-center px-6 py-8 text-center">
                <EyeOff className="h-7 w-7 text-muted-foreground" />
                <p className="mt-2.5 text-sm font-medium text-foreground">
                  All matching cards are currently hidden.
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  See Hidden Cards below to view or unhide them.
                </p>
              </div>
            </Card>
          ) : cardsView === "grid" ? (
            <div
              className={cn(
                "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
                filteredActiveWallet.length >= 6 &&
                  !(filteredActiveWallet.length <= 9 && filteredActiveWallet.length % 3 === 0)
                  ? "xl:grid-cols-4"
                  : undefined
              )}
            >
              {filteredActiveWallet.map(({ userCard, card }) => (
                <div key={userCard.id}>
                  <CreditCardTile
                    card={card}
                    userCard={userCard}
                    showPerksCount={false}
                    breakEven={getCardBreakEven(card)}
                    actions={
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => void handleToggleCardHidden(userCard, card.name)}
                          title="Hide card"
                          aria-label={`Hide ${card.name}`}
                          className="h-11 w-11 md:h-9 md:w-9 text-muted-foreground hover:bg-hover hover:text-foreground dark:hover:bg-black/45 dark:hover:text-white"
                        >
                          <EyeOff className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openEditWallet(userCard, card.name, card.annualFee)}
                          title="Edit last annual payment, card open date, or notes"
                          aria-label={`Edit ${card.name} settings`}
                          className="h-11 w-11 md:h-9 md:w-9 text-muted-foreground hover:bg-hover hover:text-foreground dark:hover:bg-black/45 dark:hover:text-white"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            setCardToRemove({
                              userCardId: userCard.id,
                              cardId: card.id,
                              cardName: card.name,
                              isCustom: card.isCustom,
                            })
                          }
                          title="Remove from wallet"
                          aria-label={`Remove ${card.name} from wallet`}
                          className="h-11 w-11 md:h-9 md:w-9 text-crimson hover:bg-crimson/15 hover:text-red-700 dark:hover:bg-crimson/25 dark:hover:text-red-200 focus-visible:ring-crimson/60"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    }
                  />
                </div>
              ))}
            </div>
          ) : (
            <WalletReferenceTable
              walletCards={filteredActiveWallet}
              referenceDate={today ?? undefined}
            />
          )}

          {filteredHiddenWallet.length > 0 && (
            <section className="mt-10 space-y-4 rounded-2xl border border-dashed border-zinc-400/70 bg-zinc-200/70 p-5 sm:p-6 dark:border-border-strong dark:bg-muted/25">
              <div className="flex min-w-0 items-center gap-2.5">
                <EyeOff className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <h2 className="text-base font-semibold tracking-tight text-muted-foreground">
                    Hidden Cards{" "}
                    <span className="tabular-nums">({filteredHiddenWallet.length})</span>
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Excluded from dashboard, calendar, optimizer, fees, and calculations.
                  </p>
                </div>
              </div>

              <div
                className={cn(
                  "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
                  filteredActiveWallet.length >= 6 &&
                    !(filteredActiveWallet.length <= 9 && filteredActiveWallet.length % 3 === 0)
                    ? "xl:grid-cols-4"
                    : filteredActiveWallet.length === 0 &&
                        filteredHiddenWallet.length >= 6 &&
                        !(
                          filteredHiddenWallet.length <= 9 &&
                          filteredHiddenWallet.length % 3 === 0
                        )
                      ? "xl:grid-cols-4"
                      : undefined
                )}
              >
                {filteredHiddenWallet.map(({ userCard, card }) => (
                  <div
                    key={userCard.id}
                    className="grayscale brightness-90 contrast-75 opacity-60 transition-all duration-200 hover:grayscale-0 hover:brightness-100 hover:contrast-100 hover:opacity-100 focus-within:grayscale-0 focus-within:brightness-100 focus-within:contrast-100 focus-within:opacity-100 dark:brightness-100 dark:contrast-100"
                  >
                    <CreditCardTile
                      card={card}
                      userCard={userCard}
                      showPerksCount={false}
                      breakEven={getCardBreakEven(card, {
                        annualFeeWaived: userCard.annualFeeWaived,
                        renewalDate: userCard.renewalDate,
                      })}
                      actions={
                        <>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => void handleToggleCardHidden(userCard, card.name)}
                            title="Show card"
                            aria-label={`Show ${card.name}`}
                            className="h-11 w-11 md:h-9 md:w-9 text-muted-foreground hover:bg-hover hover:text-foreground dark:hover:bg-black/45 dark:hover:text-white"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEditWallet(userCard, card.name, card.annualFee)}
                            title="Edit last annual payment, card open date, or notes"
                            aria-label={`Edit ${card.name} settings`}
                            className="h-11 w-11 md:h-9 md:w-9 text-muted-foreground hover:bg-hover hover:text-foreground dark:hover:bg-black/45 dark:hover:text-white"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() =>
                              setCardToRemove({
                                userCardId: userCard.id,
                                cardId: card.id,
                                cardName: card.name,
                                isCustom: card.isCustom,
                              })
                            }
                            title="Remove from wallet"
                            aria-label={`Remove ${card.name} from wallet`}
                            className="h-11 w-11 md:h-9 md:w-9 text-crimson hover:bg-crimson/15 hover:text-red-700 dark:hover:bg-crimson/25 dark:hover:text-red-200 focus-visible:ring-crimson/60"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </>
                      }
                    />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {walletCards.length > 0 && (
        <SelectedCardChanges
          walletCardIds={walletCardIds}
          walletEcosystemIds={walletEcosystemIds}
          walletPartnerIds={walletPartnerIds}
          cardNamesById={cardNamesById}
        />
      )}

      <EditWalletCardDialog
        open={editingWallet !== null}
        onOpenChange={(open) => {
          if (!open) setEditingWallet(null);
        }}
        description={editingWallet?.cardName}
        renewalDate={editingWallet?.userCard.renewalDate ?? ""}
        notes={editingWallet?.userCard.notes ?? ""}
        annualFee={editingWallet?.annualFee}
        annualFeeWaived={editingWallet?.userCard.annualFeeWaived ?? false}
        isActive={editingWallet?.userCard.isActive ?? true}
        showActiveToggle
        today={today}
        onSave={async (patch) => {
          if (!editingWallet) return;
          await updateUserCard(editingWallet.userCard.id, patch);
        }}
      />

      <RemoveWalletCardDialog
        open={Boolean(cardToRemove)}
        onOpenChange={(open) => {
          if (!open) setCardToRemove(null);
        }}
        cardName={cardToRemove?.cardName ?? "card"}
        isCustom={cardToRemove?.isCustom}
        idPrefix="wallet-remove"
        onConfirm={async (clearCardData) => {
          if (!cardToRemove) return;
          if (clearCardData) {
            if (cardToRemove.isCustom) {
              await deleteCustomCard(cardToRemove.cardId);
            } else {
              await removeCardFromWallet(cardToRemove.userCardId);
              await resetCardToDefault(cardToRemove.cardId);
            }
            return;
          }
          await removeCardFromWallet(cardToRemove.userCardId);
        }}
      />
    </div>
  );
}

