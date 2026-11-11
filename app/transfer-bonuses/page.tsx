"use client";

import * as React from "react";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { TransferBonusesTable } from "@/components/bonuses/transfer-bonuses-table";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

  const [walletOnly, setWalletOnly] = React.useState(false);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingBonus, setEditingBonus] = React.useState<TransferBonus | null>(null);

  // Form state
  const transferableCards = React.useMemo(
    () =>
      cardsWithDetails
        .filter((c) => c.transfers.length > 0)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [cardsWithDetails]
  );

  const [cardId, setCardId] = React.useState("");
  const [partnerId, setPartnerId] = React.useState("");
  const [bonusPercent, setBonusPercent] = React.useState("30");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);

  const openNewBonusModal = (prefill?: TransferBonus) => {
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
    if (selectedCard && selectedCard.transfers.length > 0) {
      return selectedCard.transfers.map((t) => ({
        value: t.partnerId,
        label: `${t.partner.logoEmoji} ${t.partner.name} (base ${formatRatio(t.ratio)})`,
      }));
    }
    return transferPartners
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((p) => ({
        value: p.id,
        label: `${p.logoEmoji} ${p.name}`,
      }));
  }, [selectedCard, transferPartners]);

  const baseRatioForSelection = React.useMemo(() => {
    const tr = selectedCard?.transfers.find((t) => t.partnerId === partnerId);
    return tr?.ratio ?? 1;
  }, [partnerId, selectedCard]);

  const handleSaveBonus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardId || !partnerId) return;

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

  const renderBonusCard = (bonus: TransferBonus, mode: "active" | "upcoming" | "expired") => {
    const card = cardDetailsMap.get(bonus.cardId);
    const partner = partnerMap.get(bonus.partnerId);
    const inWallet = walletByCardId.has(bonus.cardId);
    const daysLeft = daysUntil(bonus.endDate);
    const daysToStart = daysUntil(bonus.startDate);
    const baseRatio =
      card?.transfers.find((t) => t.partnerId === bonus.partnerId)?.ratio ?? 1;

    return (
      <Card key={bonus.id} className={mode === "expired" ? "opacity-80" : undefined}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge
                variant={mode === "expired" ? "secondary" : "success"}
                className="text-xs font-bold"
              >
                +{bonus.bonusPercent}% Bonus
              </Badge>
              {inWallet && <Badge variant="outline">In Your Wallet</Badge>}
            </div>

            {mode === "active" && (
              <Badge variant={daysLeft <= 7 ? "destructive" : "warning"}>
                {daysLeft === 0 ? "Ends today" : `${daysLeft}d remaining`}
              </Badge>
            )}
            {mode === "upcoming" && (
              <Badge variant="secondary">Starts in {daysToStart}d</Badge>
            )}
            {mode === "expired" && <Badge variant="outline">Ended</Badge>}
          </div>

          <CardTitle className="mt-2 flex items-center gap-2.5 text-base">
            <PartnerLogo partner={partner} size="md" />
            <span className="truncate">{partner?.name ?? "Transfer Partner"}</span>
          </CardTitle>
          <CardDescription className="flex items-center gap-2.5">
            {card ? (
              <CardArtwork card={card} size="sm" />
            ) : (
              <span>💳</span>
            )}
            <span>
              {card?.name ?? "Card"} ({card?.pointsCurrencyName})
            </span>
          </CardDescription>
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

            {mode === "active" ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => updateTransferBonus(bonus.id, { isActive: false })}
                title="End promotion early"
              >
                <Power className="h-3.5 w-3.5" />
                End
              </Button>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  const today = toISODateString(new Date());
                  const future = new Date();
                  future.setDate(future.getDate() + 30);
                  updateTransferBonus(bonus.id, {
                    isActive: true,
                    startDate: bonus.endDate < today ? today : bonus.startDate,
                    endDate: bonus.endDate < today ? toISODateString(future) : bonus.endDate,
                  });
                }}
                title="Reactivate promotion"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reactivate
              </Button>
            )}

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

  if (loading) {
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
            variant={walletOnly ? "default" : "outline"}
            onClick={() => setWalletOnly((v) => !v)}
          >
            {walletOnly ? "Showing Wallet Cards" : "Filter: My Wallet Only"}
          </Button>
          <Button size="sm" onClick={() => openNewBonusModal()}>
            <Plus className="h-4 w-4" />
            Log Transfer Bonus
          </Button>
        </div>
      </div>

      <Tabs defaultValue="active">
        <TabsList>
          <TabsTrigger value="active">Active ({visibleActive.length})</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming ({visibleUpcoming.length})</TabsTrigger>
          <TabsTrigger value="history">History ({visibleExpired.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-4">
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
        </TabsContent>

        <TabsContent value="upcoming" className="mt-4">
          {visibleUpcoming.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No upcoming bonuses scheduled"
              description="Add a transfer bonus with a future start date to see it here."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visibleUpcoming.map((b) => renderBonusCard(b, "upcoming"))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          {visibleExpired.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No historical bonuses yet"
              description="Ended or expired transfer bonuses automatically move here for future reference."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visibleExpired.map((b) => renderBonusCard(b, "expired"))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <TransferBonusesTable
        bonuses={[...visibleActive, ...visibleUpcoming, ...visibleExpired]}
        cardDetailsMap={cardDetailsMap}
        partnerMap={partnerMap}
        walletByCardId={walletByCardId}
        title="Transfer Bonuses Reference Table"
        description="Complete table of active, upcoming, and historical transfer promotions."
        onEdit={(bonus) => openNewBonusModal(bonus)}
        onToggleActive={(bonus, makeActive) => {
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
        }}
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
                options={(transferableCards.length > 0 ? transferableCards : cardsWithDetails).map(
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
                  onChange={(e) => setStartDate(e.target.value)}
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
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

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

