"use client";

import * as React from "react";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { TransferBonusesTable } from "@/components/bonuses/transfer-bonuses-table";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { daysUntil, formatDate, formatRatio, toISODateString } from "@/lib/utils";
import type { TransferBonus } from "@/lib/types";
import {
  Calendar,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Power,
  RotateCcw,
} from "lucide-react";

export default function TransferBonusesPage() {
  const {
    loading,
    cardsWithDetails,
    allCardsWithDetails,
    cardDetailsMap,
    partnerMap,
    transferPartners,
    walletByCardId,
    activeBonuses,
    upcomingBonuses,
    expiredBonuses,
    addTransferBonus,
    updateTransferBonus,
    deleteTransferBonus,
    seedSampleBonusesOnly,
  } = useTrackerData();

  const isHydrated = useHydrated();
  const [walletOnly, setWalletOnly] = React.useState(true);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingBonus, setEditingBonus] = React.useState<TransferBonus | null>(null);

  // Form state
  const transferableCards = React.useMemo(
    () =>
      (allCardsWithDetails ?? cardsWithDetails)
        .filter((c) => c.transfers.length > 0)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [allCardsWithDetails, cardsWithDetails]
  );

  const [cardId, setCardId] = React.useState("");
  const [partnerId, setPartnerId] = React.useState("");
  const [bonusPercent, setBonusPercent] = React.useState("30");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [dateError, setDateError] = React.useState<string | null>(null);

  const openNewBonusModal = (prefill?: TransferBonus) => {
    setDateError(null);
    const defaultCard = transferableCards[0]?.id ?? cardsWithDetails[0]?.id ?? "";
    const chosenCardId = prefill?.cardId ?? defaultCard;
    const chosenCard = cardDetailsMap.get(chosenCardId);
    const defaultPartner =
      prefill?.partnerId ??
      chosenCard?.transfers[0]?.partnerId ??
      transferPartners[0]?.id ??
      "";

    setEditingBonus(prefill ?? null);
    setCardId(chosenCardId);
    setPartnerId(defaultPartner);
    setBonusPercent(prefill ? String(prefill.bonusPercent) : "30");
    setStartDate(prefill?.startDate ?? toISODateString(new Date()));
    if (prefill) {
      setEndDate(prefill.endDate);
      setNotes(prefill.notes);
      setIsActive(prefill.isActive);
    } else {
      const d = new Date();
      d.setDate(d.getDate() + 30);
      setEndDate(toISODateString(d));
      setNotes("");
      setIsActive(true);
    }
    setModalOpen(true);
  };

  const selectedCard = cardDetailsMap.get(cardId);
  const partnerOptions = React.useMemo(() => {
    let opts: { value: string; label: string }[];
    if (selectedCard && selectedCard.transfers.length > 0) {
      opts = selectedCard.transfers.map((t) => ({
        value: t.partnerId,
        label: `${t.partner.logoEmoji} ${t.partner.name} (base ${formatRatio(t.ratio)})`,
      }));
    } else {
      opts = transferPartners
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => ({
          value: p.id,
          label: `${p.logoEmoji} ${p.name}`,
        }));
    }

    if (partnerId && !opts.some((o) => o.value === partnerId)) {
      const partner = transferPartners.find((p) => p.id === partnerId) ?? partnerMap.get(partnerId);
      if (partner) {
        opts.push({
          value: partner.id,
          label: `${partner.logoEmoji} ${partner.name}`,
        });
      }
    }

    return opts;
  }, [partnerId, partnerMap, selectedCard, transferPartners]);

  const baseRatioForSelection = React.useMemo(() => {
    const tr = selectedCard?.transfers.find((t) => t.partnerId === partnerId);
    return tr?.ratio ?? 1;
  }, [partnerId, selectedCard]);

  const handleSaveBonus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardId || !partnerId) return;

    if (!startDate.trim() || !endDate.trim()) {
      setDateError("Start date and end date are required.");
      return;
    }

    if (endDate < startDate) {
      setDateError("End date cannot be earlier than start date.");
      return;
    }
    setDateError(null);

    const payload = {
      cardId,
      partnerId,
      bonusPercent: Math.max(1, Number(bonusPercent) || 0),
      startDate,
      endDate,
      notes: notes.trim(),
      isActive,
    };

    if (editingBonus) {
      await updateTransferBonus(editingBonus.id, payload);
    } else {
      await addTransferBonus(payload);
    }
    setModalOpen(false);
    setEditingBonus(null);
  };

  const filterList = React.useCallback(
    (list: TransferBonus[]) =>
      walletOnly ? list.filter((b) => walletByCardId.has(b.cardId)) : list,
    [walletByCardId, walletOnly]
  );

  const visibleActive = filterList(activeBonuses);
  const visibleUpcoming = filterList(upcomingBonuses);
  const visibleExpired = filterList(expiredBonuses);

  const handleToggleBonusActive = (bonus: TransferBonus, makeActive: boolean) => {
    const today = toISODateString(new Date());
    if (!makeActive) {
      void updateTransferBonus(bonus.id, { isActive: false });
    } else {
      const future = new Date();
      future.setDate(future.getDate() + 30);
      void updateTransferBonus(bonus.id, {
        isActive: true,
        startDate: bonus.endDate < today ? today : bonus.startDate,
        endDate: bonus.endDate < today ? toISODateString(future) : bonus.endDate,
      });
    }
  };

  const renderBonusCard = (bonus: TransferBonus, mode: "active" | "upcoming") => {
    const card = cardDetailsMap.get(bonus.cardId);
    const partner = partnerMap.get(bonus.partnerId);
    const inWallet = walletByCardId.has(bonus.cardId);
    const daysLeft = daysUntil(bonus.endDate);
    const daysToStart = daysUntil(bonus.startDate);
    const baseRatio =
      card?.transfers.find((t) => t.partnerId === bonus.partnerId)?.ratio ?? 1;

    return (
      <Card key={bonus.id}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="success" className="text-xs font-bold">
                +{bonus.bonusPercent}% Bonus
              </Badge>
              {inWallet && <Badge variant="outline">In Your Wallet</Badge>}
            </div>

            {mode === "active" ? (
              <Badge variant={daysLeft <= 7 ? "destructive" : "warning"}>
                {daysLeft === 0 ? "Ends today" : `${daysLeft}d remaining`}
              </Badge>
            ) : (
              <Badge variant="secondary">Starts in {daysToStart}d</Badge>
            )}
          </div>

          <CardTitle className="mt-2 flex items-center gap-2.5 text-base">
            <PartnerLogo partner={partner} size="md" />
            <span className="truncate">{partner?.name ?? "Transfer Partner"}</span>
          </CardTitle>
          <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
            {card ? (
              <CardArtwork card={card} size="sm" />
            ) : (
              <span>💳</span>
            )}
            <span>
              {card ? `${card.name} (${card.pointsCurrencyName})` : "Card"}
            </span>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-xs">
            <span className="text-muted-foreground">Effective Transfer Ratio</span>
            <span className="font-mono font-bold text-foreground">
              {formatRatio(baseRatio)} → {formatRatio(baseRatio, bonus.bonusPercent)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Calendar className="h-3.5 w-3.5" />
            <span>
              {formatDate(bonus.startDate)} – {formatDate(bonus.endDate)}
            </span>
          </div>

          {bonus.notes && (
            <p className="text-xs text-muted-foreground leading-relaxed">{bonus.notes}</p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-border pt-3">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => openNewBonusModal(bonus)}
              title="Edit bonus"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleToggleBonusActive(bonus, mode !== "active")}
              title={mode === "active" ? "End promotion early" : "Activate promotion"}
            >
              {mode === "active" ? (
                <>
                  <Power className="h-3.5 w-3.5" />
                  End
                </>
              ) : (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Activate
                </>
              )}
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={() => deleteTransferBonus(bonus.id)}
              className="text-red-600 hover:text-red-700 dark:text-red-400"
              title="Delete bonus"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  if (loading || !isHydrated) {
    return <div className="h-96 animate-pulse rounded-xl bg-muted" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Transfer Bonuses
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track active transfer promotions, expiration countdowns, and historical bonus rates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => setWalletOnly((v) => !v)}
            title={walletOnly ? "Click to show all bonuses" : "Click to show only cards in wallet"}
            className={`w-52 justify-center whitespace-nowrap ${
              walletOnly
                ? "bg-zinc-200 text-zinc-900 hover:bg-zinc-300/80 border border-zinc-300 font-semibold shadow-xs dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200 dark:border-zinc-200"
                : "bg-white text-zinc-700 border border-zinc-200 hover:bg-zinc-50 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-700"
            }`}
          >
            {walletOnly ? "Showing: My wallet only" : "Showing: All bonuses"}
          </Button>
          <Button size="sm" onClick={() => openNewBonusModal()}>
            <Plus className="h-4 w-4" />
            Log Transfer Bonus
          </Button>
        </div>
      </div>

      {/* Current Bonuses */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-semibold tracking-tight">Current Bonuses</h2>
          <Badge variant="success">{visibleActive.length}</Badge>
        </div>

        {visibleActive.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No active transfer bonuses"
            description="Log a current airline or hotel transfer promotion to track its countdown and boosted ratio."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => openNewBonusModal()}>
                  <Plus className="h-4 w-4" />
                  Add Transfer Bonus
                </Button>
                <Button variant="outline" onClick={() => void seedSampleBonusesOnly()}>
                  <RotateCcw className="h-4 w-4" />
                  Load Default Bonuses
                </Button>
              </div>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visibleActive.map((b) => renderBonusCard(b, "active"))}
          </div>
        )}

        {visibleUpcoming.length > 0 && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-muted-foreground">
                Upcoming Bonuses
              </h3>
              <Badge variant="secondary">{visibleUpcoming.length}</Badge>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visibleUpcoming.map((b) => renderBonusCard(b, "upcoming"))}
            </div>
          </div>
        )}
      </section>

      {/* Current Bonuses Table */}
      <TransferBonusesTable
        bonuses={[...visibleActive, ...visibleUpcoming]}
        cardDetailsMap={cardDetailsMap}
        partnerMap={partnerMap}
        walletByCardId={walletByCardId}
        title="Current Bonuses Table"
        description="Active and upcoming transfer promotions with effective ratios and windows."
        emptyMessage="No current transfer bonuses."
        onEdit={(bonus) => openNewBonusModal(bonus)}
        onToggleActive={handleToggleBonusActive}
        onDelete={(id) => void deleteTransferBonus(id)}
      />

      {/* Past Bonuses Table */}
      <TransferBonusesTable
        bonuses={visibleExpired}
        cardDetailsMap={cardDetailsMap}
        partnerMap={partnerMap}
        walletByCardId={walletByCardId}
        title="Past Bonuses"
        description="Ended and historical transfer promotions for reference."
        emptyMessage="No past bonuses yet — ended or expired transfer bonuses appear here."
        onEdit={(bonus) => openNewBonusModal(bonus)}
        onToggleActive={handleToggleBonusActive}
        onDelete={(id) => void deleteTransferBonus(id)}
      />

      {/* Add / Edit Bonus Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="relative">
          <DialogClose onClose={() => setModalOpen(false)} />
          <DialogHeader>
            <DialogTitle>
              {editingBonus ? "Edit Transfer Bonus" : "Log New Transfer Bonus"}
            </DialogTitle>
            <DialogDescription>
              Example: 30% bonus from Chase Ultimate Rewards to Virgin Atlantic.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveBonus} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Card / Points Program
              </label>
              <Select
                options={(transferableCards.length > 0 ? transferableCards : allCardsWithDetails ?? cardsWithDetails).map(
                  (c) => ({
                    value: c.id,
                    label: `${c.iconEmoji} ${c.name} (${c.pointsCurrencyName})`,
                  })
                )}
                value={cardId}
                onChange={(e) => {
                  const newCardId = e.target.value;
                  setCardId(newCardId);
                  const newCard = cardDetailsMap.get(newCardId);
                  if (newCard && newCard.transfers.length > 0) {
                    const hasCurr = newCard.transfers.some((t) => t.partnerId === partnerId);
                    if (!hasCurr) {
                      setPartnerId(newCard.transfers[0].partnerId);
                    }
                  }
                }}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Transfer Partner
              </label>
              <Select
                options={partnerOptions}
                value={partnerId}
                onChange={(e) => setPartnerId(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Bonus (%)
                </label>
                <Input
                  type="number"
                  min="1"
                  max="200"
                  required
                  value={bonusPercent}
                  onChange={(e) => setBonusPercent(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Start Date
                </label>
                <Input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (dateError) setDateError(null);
                  }}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  End Date
                </label>
                <Input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    if (dateError) setDateError(null);
                  }}
                />
              </div>
            </div>

            {dateError && (
              <p className="text-xs font-medium text-destructive">{dateError}</p>
            )}

            <div className="rounded-lg bg-muted/60 px-3 py-2 text-xs flex items-center justify-between">
              <span className="text-muted-foreground">Preview (1,000 points transferred):</span>
              <span className="font-mono font-semibold">
                {Math.round(
                  1000 * baseRatioForSelection * (1 + (Number(bonusPercent) || 0) / 100)
                ).toLocaleString()}{" "}
                partner miles/pts ({formatRatio(baseRatioForSelection, Number(bonusPercent) || 0)})
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Notes (optional)
              </label>
              <Input
                placeholder="e.g., Targeted offer, minimum 1,000 points..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              <span>Promotion is active</span>
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{editingBonus ? "Save Changes" : "Add Bonus"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

