"use client";

import * as React from "react";
import Link from "next/link";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { useBreakEven } from "@/lib/hooks/use-break-even";
import { CreditCardTile } from "@/components/cards/credit-card-tile";
import { FeeBreakEvenBar } from "@/components/cards/fee-break-even-bar";
import { WalletReferenceTable } from "@/components/cards/wallet-reference-table";
import { SelectedCardChanges } from "@/components/cards/selected-card-changes";
import { renderEmptyWalletState } from "@/components/cards/empty-wallet-state";
import { openCardSearchDialog } from "@/components/cards/card-search-dialog";
import { SampleCardsBanner } from "@/components/cards/sample-cards-banner";
import { CustomCardDialog } from "@/components/cards/custom-card-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TARGET_CARD_IDS } from "@/lib/seed-data";
import { getCardIssuerDisplayLabel } from "@/lib/input-validation";
import { Button, getButtonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { MultiSelect } from "@/components/ui/multi-select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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
import {
  calculateBenefitUsedValue,
  cn,
  daysUntil,
  formatCurrency,
  formatDate,
  getBenefitPerceivedValue,
  getNextAnnualRefreshDate,
  getTotalCatalogCardCount,
  isBenefitEnded,
  parseLocalDate,
} from "@/lib/utils";
import type { UserCard } from "@/lib/types";
import {
  CheckCircle2,
  CreditCard,
  DollarSign,
  Plus,
  Search,
  Sparkles,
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
  { value: "free", label: "$0 Annual Fee" },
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
    removeCardFromWallet,
    updateUserCard,
    createCustomCard,
    restoreDefaultWalletCards,
    removeStarterWalletCards,
  } = useTrackerData();

  const isHydrated = useHydrated();
  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : isHydrated ? new Date() : null),
    [isHydrated, todayStr]
  );
  const currentYear = today?.getFullYear();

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
    return new Set(walletByCardId.keys());
  }, [walletByCardId]);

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
  const [customDialogOpen, setCustomDialogOpen] = React.useState(false);
  const [cardToRemove, setCardToRemove] = React.useState<{
    userCardId: string;
    cardName: string;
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
  } | null>(null);
  const [editRenewalDate, setEditRenewalDate] = React.useState("");
  const [editNotes, setEditNotes] = React.useState("");
  const [editActive, setEditActive] = React.useState(true);

  const openEditWallet = (userCard: UserCard, cardName: string) => {
    setEditingWallet({ userCard, cardName });
    setEditRenewalDate(userCard.renewalDate || "");
    setEditNotes(userCard.notes || "");
    setEditActive(userCard.isActive);
  };

  const handleSaveWalletEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWallet) return;
    await updateUserCard(editingWallet.userCard.id, {
      renewalDate: editRenewalDate,
      notes: editNotes,
      isActive: editActive,
    });
    setEditingWallet(null);
  };

  const matchesFilters = React.useCallback(
    (card: (typeof allCardsWithDetails)[number]) => {
      if (deselectedIssuers.has(card.issuer)) return false;
      if (feeFilter === "free" && card.annualFee !== 0) return false;
      if (feeFilter === "mid" && (card.annualFee === 0 || card.annualFee >= 200)) return false;
      if (feeFilter === "premium" && card.annualFee < 200) return false;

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

  const filteredWallet = React.useMemo(
    () =>
      walletCards
        .filter(({ card }) => matchesFilters(card))
        .sort((a, b) => Number(b.userCard.isActive) - Number(a.userCard.isActive)),
    [walletCards, matchesFilters]
  );

  // Hidden: non-target Card Database view
  // const filteredDatabase = React.useMemo(...);

  const walletSummary = React.useMemo(() => {
    let totalAnnualFees = 0;
    let totalCreditValue = 0;
    let totalUsedValue = 0;

    for (const { userCard, card } of walletCards) {
      if (!userCard.isActive) continue;
      totalAnnualFees += card.annualFee;
      for (const benefit of card.benefits) {
        if (benefit.type !== "credit") continue;
        if (today && isBenefitEnded(benefit, today)) continue;
        const perceivedMax = getBenefitPerceivedValue(benefit);
        totalCreditValue += perceivedMax;
        totalUsedValue += Math.min(
          currentYear !== undefined
            ? calculateBenefitUsedValue(
                benefit,
                currentYear,
                today ?? undefined,
                userCard.renewalDate
              )
            : 0,
          perceivedMax
        );
      }
    }

    const remainingValue = Math.max(0, totalCreditValue - totalUsedValue);
    const utilizationPct =
      totalCreditValue > 0 ? Math.round((totalUsedValue / totalCreditValue) * 100) : 0;
    const netUsed = totalUsedValue - totalAnnualFees;
    const netPotential = totalCreditValue - totalAnnualFees;

    return {
      totalAnnualFees,
      totalCreditValue,
      totalUsedValue,
      remainingValue,
      utilizationPct,
      netUsed,
      netPotential,
    };
  }, [walletCards, currentYear, today]);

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
            {walletCards.length} in wallet ({formatCurrency(totalAnnualFees)}/yr total fees) •{" "}
            {getTotalCatalogCardCount(allCardsWithDetails)} cards in local database
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/cards/browse"
            className={getButtonClasses({
              variant: "outline",
              size: "sm",
              className: "min-h-10 sm:min-h-9",
            })}
          >
            <Search className="h-4 w-4" />
            Browse Catalog
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCustomDialogOpen(true)}
            className="min-h-10 sm:min-h-9"
          >
            <Sparkles className="h-4 w-4" />
            + Custom Card
          </Button>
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

      {hasAllSampleCards && (
        <SampleCardsBanner onRemoveSamples={removeStarterWalletCards} />
      )}

      {walletCards.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="flex flex-col justify-between border-default bg-surface p-5">
              <div className="flex min-h-[20px] items-center justify-between gap-2">
                <span className="text-sm font-medium text-muted-foreground">
                  Credits Available
                </span>
                <DollarSign className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <div className="mt-1 flex min-h-[30px] items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                  {formatCurrency(walletSummary.totalCreditValue)}
                </span>
              </div>
              <p className="mt-auto pt-1.5 text-xs text-muted-foreground">
                Active wallet statement credits
              </p>
            </Card>

            <Card className="flex flex-col justify-between border-default bg-surface p-5">
              <div className="flex min-h-[20px] items-center justify-between gap-2">
                <span className="text-sm font-medium text-muted-foreground">
                  Credits Used
                </span>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <div className="mt-1 flex min-h-[30px] items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                  {formatCurrency(walletSummary.totalUsedValue)}
                </span>
                <span className="text-sm font-normal text-muted-foreground tabular-nums">
                  / {formatCurrency(walletSummary.totalCreditValue)}
                </span>
              </div>
              <div className="mt-auto flex items-center gap-2 pt-1.5">
                <Progress
                  value={walletSummary.totalUsedValue}
                  max={Math.max(1, walletSummary.totalCreditValue)}
                  indicatorClassName={walletSummary.totalUsedValue > 0 ? "min-w-1.5" : undefined}
                />
                <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                  {walletSummary.totalUsedValue > 0 && walletSummary.utilizationPct === 0
                    ? "<1%"
                    : `${walletSummary.utilizationPct}%`}
                </span>
              </div>
            </Card>

            <Card className="flex flex-col justify-between border-default bg-surface p-5">
              <div className="flex min-h-[20px] items-center justify-between gap-2">
                <span className="text-sm font-medium text-muted-foreground">
                  Remaining Credits
                </span>
                <CreditCard className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <div className="mt-1 flex min-h-[30px] items-baseline gap-1.5">
                <span className="text-2xl font-bold tracking-tight text-emerald-700 tabular-nums dark:text-emerald-400">
                  {formatCurrency(walletSummary.remainingValue)}
                </span>
              </div>
              <p className="mt-auto pt-1.5 text-xs text-muted-foreground">
                Left to redeem this cycle
              </p>
            </Card>

            <Card className="flex flex-col justify-between border-default bg-surface p-5">
              <div className="flex min-h-[20px] items-center justify-between gap-2">
                <span className="text-sm font-medium text-muted-foreground">
                  Break-Even Net Value
                </span>
                <TrendingUp className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              <div className="mt-1 flex min-h-[30px] items-baseline gap-1.5">
                <span
                  className={cn(
                    "text-2xl font-bold tracking-tight tabular-nums",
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
              <p className="mt-auto pt-1.5 text-xs text-muted-foreground tabular-nums">
                {breakEvenSummary.status === "zero-fee" ||
                breakEvenSummary.recoveryPercent === null
                  ? "$0 total annual fees"
                  : `${breakEvenSummary.recoveryPercent}% of ${formatCurrency(breakEvenSummary.annualFee)} fees recovered`}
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
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by card name, issuer, or points currency..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <MultiSelect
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
          <Select
            options={FEE_FILTER_OPTIONS}
            value={feeFilter}
            onChange={(e) => setFeeFilter(e.target.value)}
            wrapperClassName="w-full"
          />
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
              Wallet Cards <span className="tabular-nums text-muted-foreground">({filteredWallet.length})</span>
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

          {cardsView === "grid" ? (
            <div
              className={cn(
                "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
                filteredWallet.length >= 6 &&
                  !(filteredWallet.length <= 9 && filteredWallet.length % 3 === 0)
                  ? "xl:grid-cols-4"
                  : undefined
              )}
            >
              {filteredWallet.map(({ userCard, card }) => (
                <div key={userCard.id} className={!userCard.isActive ? "opacity-65" : undefined}>
                  <CreditCardTile
                    card={card}
                    userCard={userCard}
                    showPerksCount={false}
                    breakEven={getCardBreakEven(card)}
                    actions={
                      <>
                        {!userCard.isActive && <Badge variant="outline">Inactive</Badge>}
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openEditWallet(userCard, card.name)}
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
                            setCardToRemove({ userCardId: userCard.id, cardName: card.name })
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
              walletCards={filteredWallet}
              referenceDate={today ?? undefined}
            />
          )}
        </div>
      )}

      {walletCards.length > 0 && (
        <SelectedCardChanges
          walletCardIds={walletCardIds}
          walletEcosystemIds={
            new Set(
              walletCards
                .map((w) => w.card.ecosystemId)
                .filter((id): id is string => Boolean(id))
            )
          }
          walletPartnerIds={
            new Set(
              walletCards.flatMap((w) =>
                w.card.transfers.filter((t) => !t.disabled).map((t) => t.partnerId)
              )
            )
          }
          cardNamesById={cardNamesById}
        />
      )}

      {/* Edit Wallet Card Dialog */}
      <Dialog
        open={editingWallet !== null}
        onOpenChange={(open) => !open && setEditingWallet(null)}
      >
        <DialogContent className="relative">
          <DialogClose onClose={() => setEditingWallet(null)} />
          <DialogHeader>
            <DialogTitle>Edit Wallet Settings</DialogTitle>
            <DialogDescription>{editingWallet?.cardName}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveWalletEdit} className="space-y-4">
            <div>
              <label
                htmlFor="edit-wallet-renewal-date"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Last Annual Payment / Card Open Date
              </label>
              <Input
                id="edit-wallet-renewal-date"
                type="date"
                value={editRenewalDate}
                onChange={(e) => setEditRenewalDate(e.target.value)}
                required
              />
              {editRenewalDate && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Refreshes every year automatically. Next refresh:{" "}
                  <span className="font-semibold text-foreground">
                    {formatDate(getNextAnnualRefreshDate(editRenewalDate, today ?? undefined))}
                  </span>{" "}
                  ({daysUntil(getNextAnnualRefreshDate(editRenewalDate, today ?? undefined), today ?? undefined)}d left)
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="edit-wallet-notes"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Personal Notes (e.g., retention offer, downgrade plan, last 4 digits)
              </label>
              <Input
                id="edit-wallet-notes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Optional notes..."
              />
            </div>

            <label htmlFor="edit-wallet-active" className="flex items-center gap-2 text-sm">
              <input
                id="edit-wallet-active"
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              <span>Card is active (included in dashboard &amp; optimizer)</span>
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingWallet(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <CustomCardDialog
        open={customDialogOpen}
        onOpenChange={setCustomDialogOpen}
        onCreateCustomCard={createCustomCard}
      />

      <ConfirmDialog
        open={Boolean(cardToRemove)}
        onOpenChange={(open) => {
          if (!open) setCardToRemove(null);
        }}
        title={`Remove ${cardToRemove?.cardName ?? "card"}?`}
        description="This removes the card from your wallet. You can add it back from the catalog anytime."
        confirmLabel="Remove"
        variant="destructive"
        onConfirm={() => {
          if (cardToRemove) {
            return removeCardFromWallet(cardToRemove.userCardId);
          }
        }}
      />
    </div>
  );
}

