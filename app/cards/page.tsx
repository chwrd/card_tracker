"use client";

import * as React from "react";
import Link from "next/link";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { CreditCardTile } from "@/components/cards/credit-card-tile";
import { WalletReferenceTable } from "@/components/cards/wallet-reference-table";
import { SelectedCardChanges } from "@/components/cards/selected-card-changes";
import { QuickAddCardDialog } from "@/components/cards/quick-add-card-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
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
  getIssuerLabel,
  getNextAnnualRefreshDate,
  isBenefitEnded,
  parseLocalDate,
} from "@/lib/utils";
import type { UserCard } from "@/lib/types";
import {
  CreditCard,
  Plus,
  Search,
  Trash2,
  Pencil,
} from "lucide-react";

const ISSUER_FILTER_OPTIONS = [
  { value: "all", label: "All Issuers" },
  { value: "chase", label: "Chase" },
  { value: "amex", label: "Amex" },
  { value: "citi", label: "Citi" },
  { value: "capital_one", label: "Capital One" },
  { value: "bilt", label: "Bilt" },
  { value: "us_bank", label: "U.S. Bank" },
  { value: "wells_fargo", label: "Wells Fargo" },
  { value: "bank_of_america", label: "Bank of America" },
  { value: "barclays", label: "Barclays" },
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
    addCardToWallet,
    removeCardFromWallet,
    updateUserCard,
    createCustomCard,
    restoreDefaultWalletCards,
  } = useTrackerData();

  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : null),
    [todayStr]
  );
  const currentYear = today ? today.getFullYear() : 2026;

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

  const [quickAddOpen, setQuickAddOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [issuerFilter, setIssuerFilter] = React.useState("all");
  const [feeFilter, setFeeFilter] = React.useState("all");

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
      if (issuerFilter !== "all" && card.issuer !== issuerFilter) return false;
      if (feeFilter === "free" && card.annualFee !== 0) return false;
      if (feeFilter === "mid" && (card.annualFee === 0 || card.annualFee >= 200)) return false;
      if (feeFilter === "premium" && card.annualFee < 200) return false;

      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        card.name.toLowerCase().includes(q) ||
        getIssuerLabel(card.issuer).toLowerCase().includes(q) ||
        card.pointsCurrencyName.toLowerCase().includes(q)
      );
    },
    [feeFilter, issuerFilter, search]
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
          calculateBenefitUsedValue(benefit, currentYear),
          perceivedMax
        );
      }
    }

    const remainingValue = Math.max(0, totalCreditValue - totalUsedValue);
    const netUsed = totalUsedValue - totalAnnualFees;
    const netPotential = totalCreditValue - totalAnnualFees;

    return {
      totalAnnualFees,
      totalCreditValue,
      totalUsedValue,
      remainingValue,
      netUsed,
      netPotential,
    };
  }, [walletCards, currentYear, today]);

  const totalAnnualFees = walletSummary.totalAnnualFees;

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-muted" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My Cards</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {walletCards.length} in wallet ({formatCurrency(totalAnnualFees)}/yr total fees) •{" "}
            {allCardsWithDetails.length} cards in local database
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/cards/browse">
            <Button variant="outline">
              <Search className="h-4 w-4" />
              Browse Catalog
            </Button>
          </Link>
          <Button onClick={() => setQuickAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Quick Add
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by card name, issuer, or points currency..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          options={ISSUER_FILTER_OPTIONS}
          value={issuerFilter}
          onChange={(e) => setIssuerFilter(e.target.value)}
        />
        <Select
          options={FEE_FILTER_OPTIONS}
          value={feeFilter}
          onChange={(e) => setFeeFilter(e.target.value)}
        />
      </div>

      {walletCards.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <span className="text-muted-foreground">Credits Available: </span>
              <span className="font-semibold text-foreground">
                {formatCurrency(walletSummary.totalCreditValue)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">Credits Used: </span>
              <span className="font-semibold text-foreground">
                {formatCurrency(walletSummary.totalUsedValue)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">Remaining: </span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {formatCurrency(walletSummary.remainingValue)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">Net Value: </span>
              <span
                className={cn(
                  "font-semibold",
                  walletSummary.netUsed >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600 dark:text-amber-400"
                )}
              >
                {walletSummary.netUsed >= 0
                  ? `+${formatCurrency(walletSummary.netUsed)}`
                  : formatCurrency(walletSummary.netUsed)}
              </span>
              <span className="ml-1 text-muted-foreground">
                (max{" "}
                {walletSummary.netPotential >= 0
                  ? `+${formatCurrency(walletSummary.netPotential)}`
                  : formatCurrency(walletSummary.netPotential)}
                )
              </span>
            </div>
          </div>
          <span className="text-[11px] text-muted-foreground">
            Active wallet cards only • Statement credits
          </span>
        </div>
      )}

      {filteredWallet.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title={walletCards.length === 0 ? "Your wallet is empty" : "No matching cards"}
          description={
            walletCards.length === 0
              ? "Add cards from the catalog or quick add custom cards to your wallet."
              : "Try clearing your search or issuer filter."
          }
          action={
            walletCards.length === 0 ? (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Link href="/cards/browse">
                  <Button>Browse Catalog</Button>
                </Link>
                <Button variant="outline" onClick={() => setQuickAddOpen(true)}>
                  Quick Add
                </Button>
                <Button variant="outline" onClick={restoreDefaultWalletCards}>
                  Load Sample 5 Cards
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setIssuerFilter("all");
                  setFeeFilter("all");
                }}
              >
                Clear Filters
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-6">
          <div
            className={cn(
              "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
              filteredWallet.length >= 6 && "xl:grid-cols-4"
            )}
          >
            {filteredWallet.map(({ userCard, card }) => (
              <div key={userCard.id} className={!userCard.isActive ? "opacity-65" : undefined}>
                <CreditCardTile
                  card={card}
                  userCard={userCard}
                  actions={
                    <>
                      {!userCard.isActive && <Badge variant="outline">Inactive</Badge>}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditWallet(userCard, card.name)}
                        title="Edit last annual payment, card open date, or notes"
                        aria-label={`Edit ${card.name} settings`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (window.confirm(`Remove ${card.name} from your wallet?`)) {
                            removeCardFromWallet(userCard.id);
                          }
                        }}
                        title="Remove from wallet"
                        aria-label={`Remove ${card.name} from wallet`}
                        className="text-red-600 hover:text-red-700 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  }
                />
              </div>
            ))}
          </div>

          <WalletReferenceTable walletCards={filteredWallet} />
        </div>
      )}

      {/* Selected Card Changes */}
      <SelectedCardChanges
        walletCardIds={walletCardIds}
        cardNamesById={cardNamesById}
      />

      {/* Hidden: Card Database tab & QuickAddCardDialog for non-target cards */}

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
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Last Annual Payment / Card Open Date
              </label>
              <Input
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
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Personal Notes (e.g., retention offer, downgrade plan, last 4 digits)
              </label>
              <Input
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Optional notes..."
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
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

