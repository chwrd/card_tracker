"use client";

import * as React from "react";
import {
  useCatalogData,
  useDatabaseActions,
  useTransferBonuses,
  useWalletCards,
} from "@/lib/hooks/use-tracker-data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CalloutBanner } from "@/components/ui/callout-banner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { renderEmptyWalletState } from "@/components/cards/empty-wallet-state";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TransferBonusesTable } from "@/components/bonuses/transfer-bonuses-table";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { isValidIsoDateString, parseBoundedNumber } from "@/lib/input-validation";
import { cn, daysUntil, formatDate, formatRatio, toISODateString } from "@/lib/utils";
import type { TransferBonus } from "@/lib/types";
import {
  AlertTriangle,
  Calendar,
  Eye,
  EyeOff,
  LayoutGrid,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Table2,
  Trash2,
  Wallet,
} from "lucide-react";

export function BonusesTab() {
  const bonusFormId = React.useId();
  const { transferBonuses, activeBonuses, upcomingBonuses, expiredBonuses } = useTransferBonuses();
  const {
    transferPartners,
    allCardsWithDetails,
    cardsWithDetails,
    cardDetailsMap,
    partnerMap,
  } = useCatalogData();
  const { walletByCardId } = useWalletCards();
  const {
    addTransferBonus,
    updateTransferBonus,
    deleteTransferBonus,
    seedSampleBonusesOnly,
    restoreDefaultWalletCards,
  } = useDatabaseActions();

  const [bonusWalletOnly, setBonusWalletOnly] = React.useState(true);
  const [bonusTab, setBonusTab] = React.useState<"active" | "past">("active");
  const [bonusDisplayMode, setBonusDisplayMode] = React.useState<"cards" | "table">("cards");

  const [bonusModalOpen, setBonusModalOpen] = React.useState(false);
  const [editingBonus, setEditingBonus] = React.useState<TransferBonus | null>(null);
  const [bonusToDelete, setBonusToDelete] = React.useState<TransferBonus | null>(null);

  const transferableCards = React.useMemo(
    () =>
      (allCardsWithDetails ?? cardsWithDetails)
        .filter((c) => c.transfers.length > 0)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [allCardsWithDetails, cardsWithDetails]
  );

  const [bonusCardId, setBonusCardId] = React.useState("");
  const [bonusPartnerId, setBonusPartnerId] = React.useState("");
  const [bonusPercent, setBonusPercent] = React.useState("30");
  const [bonusStartDate, setBonusStartDate] = React.useState("");
  const [bonusEndDate, setBonusEndDate] = React.useState("");
  const [bonusNotes, setBonusNotes] = React.useState("");
  const [bonusIsActive, setBonusIsActive] = React.useState(true);
  const [bonusDateError, setBonusDateError] = React.useState<string | null>(null);
  const [isSavingBonus, setIsSavingBonus] = React.useState(false);

  const openNewBonusModal = (prefill?: TransferBonus) => {
    setBonusDateError(null);
    const defaultCard = transferableCards[0]?.id ?? cardsWithDetails[0]?.id ?? "";
    const chosenCardId = prefill?.cardId ?? defaultCard;
    const chosenCard = cardDetailsMap.get(chosenCardId);
    const defaultPartner =
      prefill?.partnerId ??
      chosenCard?.transfers[0]?.partnerId ??
      transferPartners[0]?.id ??
      "";

    setEditingBonus(prefill ?? null);
    setBonusCardId(chosenCardId);
    setBonusPartnerId(defaultPartner);
    setBonusPercent(prefill ? String(prefill.bonusPercent) : "30");
    setBonusStartDate(prefill?.startDate ?? toISODateString(new Date()));
    if (prefill) {
      setBonusEndDate(prefill.endDate);
      setBonusNotes(prefill.notes);
      setBonusIsActive(prefill.isActive);
    } else {
      const d = new Date();
      d.setDate(d.getDate() + 30);
      setBonusEndDate(toISODateString(d));
      setBonusNotes("");
      setBonusIsActive(true);
    }
    setBonusModalOpen(true);
  };

  const selectedBonusCard = cardDetailsMap.get(bonusCardId);
  const bonusPartnerOptions = React.useMemo(() => {
    let opts: { value: string; label: string; icon?: React.ReactNode }[];
    if (selectedBonusCard && selectedBonusCard.transfers.length > 0) {
      opts = selectedBonusCard.transfers.map((t) => ({
        value: t.partnerId,
        label: `${t.partner.name} (base ${formatRatio(t.ratio)})`,
        icon: <PartnerLogo partner={t.partner} size="sm" />,
      }));
    } else {
      opts = transferPartners
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => ({
          value: p.id,
          label: p.name,
          icon: <PartnerLogo partner={p} size="sm" />,
        }));
    }

    if (bonusPartnerId && !opts.some((o) => o.value === bonusPartnerId)) {
      const partner =
        transferPartners.find((p) => p.id === bonusPartnerId) ?? partnerMap.get(bonusPartnerId);
      if (partner) {
        opts.push({
          value: partner.id,
          label: partner.name,
          icon: <PartnerLogo partner={partner} size="sm" />,
        });
      }
    }

    return opts;
  }, [bonusPartnerId, partnerMap, selectedBonusCard, transferPartners]);

  const baseRatioForBonusSelection = React.useMemo(() => {
    const tr = selectedBonusCard?.transfers.find((t) => t.partnerId === bonusPartnerId);
    return tr?.ratio ?? 1;
  }, [bonusPartnerId, selectedBonusCard]);

  const handleSaveBonus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bonusCardId || !bonusPartnerId || isSavingBonus) return;

    const pctResult = parseBoundedNumber(bonusPercent, {
      min: 1,
      max: 500,
      label: "Bonus percentage",
    });
    if (!pctResult.ok) {
      setBonusDateError(pctResult.reason);
      return;
    }

    if (!isValidIsoDateString(bonusStartDate) || !isValidIsoDateString(bonusEndDate)) {
      setBonusDateError("Please enter valid start and end calendar dates.");
      return;
    }

    if (bonusEndDate < bonusStartDate) {
      setBonusDateError("End date cannot be earlier than start date.");
      return;
    }
    setBonusDateError(null);
    setIsSavingBonus(true);

    try {
      const payload = {
        cardId: bonusCardId,
        partnerId: bonusPartnerId,
        bonusPercent: pctResult.value,
        startDate: bonusStartDate,
        endDate: bonusEndDate,
        notes: bonusNotes.trim(),
        isActive: bonusIsActive,
      };

      if (editingBonus) {
        await updateTransferBonus(editingBonus.id, payload);
      } else {
        await addTransferBonus(payload);
      }
      setBonusModalOpen(false);
      setEditingBonus(null);
    } finally {
      setIsSavingBonus(false);
    }
  };

  const filterBonusList = React.useCallback(
    (list: TransferBonus[]) => {
      if (!bonusWalletOnly) return list;
      return list.filter((b) => walletByCardId.has(b.cardId));
    },
    [bonusWalletOnly, walletByCardId]
  );

  const visibleActiveBonuses = React.useMemo(
    () => filterBonusList(activeBonuses),
    [activeBonuses, filterBonusList]
  );
  const visibleUpcomingBonuses = React.useMemo(
    () => filterBonusList(upcomingBonuses),
    [filterBonusList, upcomingBonuses]
  );
  const visibleExpiredBonuses = React.useMemo(
    () => filterBonusList(expiredBonuses),
    [expiredBonuses, filterBonusList]
  );
  const visibleHiddenBonuses = React.useMemo(
    () =>
      filterBonusList(transferBonuses.filter((b) => b.isHidden === true))
        .slice()
        .sort((a, b) => b.endDate.localeCompare(a.endDate)),
    [filterBonusList, transferBonuses]
  );

  const handleToggleBonusHidden = (bonus: TransferBonus, hide: boolean) => {
    void updateTransferBonus(bonus.id, { isHidden: hide ? true : undefined });
  };

  const handleActivateNow = (bonus: TransferBonus) => {
    const today = toISODateString(new Date());
    const future = new Date();
    future.setDate(future.getDate() + 30);
    const nextEnd = bonus.endDate < today ? toISODateString(future) : bonus.endDate;
    void updateTransferBonus(bonus.id, {
      isActive: true,
      startDate: today,
      endDate: nextEnd,
    });
  };

  const renderBonusCard = (bonus: TransferBonus, mode: "active" | "upcoming" | "expired") => {
    const card = cardDetailsMap.get(bonus.cardId);
    const partner = partnerMap.get(bonus.partnerId);
    const inWallet = walletByCardId.has(bonus.cardId);
    const daysLeft = daysUntil(bonus.endDate);
    const daysToStart = daysUntil(bonus.startDate);
    const baseRatio =
      card?.transfers.find((t) => t.partnerId === bonus.partnerId)?.ratio ?? 1;

    return (
      <Card
        key={bonus.id}
        className={cn(
          "flex flex-col h-full",
          mode === "expired" && "opacity-80 hover:opacity-100 transition-opacity"
        )}
      >
        <CardHeader className="pb-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 min-h-6">
            <div className="flex items-center gap-1.5 min-w-0">
              <Badge
                variant={mode === "expired" ? "secondary" : "success"}
                className="text-xs font-bold shrink-0"
              >
                +{bonus.bonusPercent}% Bonus
              </Badge>
              {inWallet && !bonusWalletOnly && (
                <Badge variant="outline" className="text-[11px] shrink-0">
                  In Wallet
                </Badge>
              )}
            </div>

            <div className="shrink-0">
              {mode === "active" ? (
                <Badge
                  variant={
                    daysLeft === 0
                      ? "destructive"
                      : daysLeft <= 30
                        ? "warning"
                        : "success"
                  }
                  className="text-[11px]"
                >
                  {daysLeft === 0 ? "Ends today" : `${daysLeft}d left`}
                </Badge>
              ) : mode === "upcoming" ? (
                <Badge variant="secondary" className="text-[11px]">
                  Starts in {daysToStart}d
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[11px]">
                  Historical
                </Badge>
              )}
            </div>
          </div>

          <CardTitle className="flex items-center gap-2.5 text-base min-h-7">
            <PartnerLogo partner={partner} size="md" />
            <span className="truncate">{partner?.name ?? "Transfer Partner"}</span>
          </CardTitle>

          <div className="flex items-center gap-2 text-xs text-muted-foreground min-h-5">
            {card ? <CardArtwork card={card} size="2xs" /> : <span aria-hidden="true">💳</span>}
            <span className="truncate">
              {card ? `${card.name} (${card.pointsCurrencyName})` : "Card"}
            </span>
          </div>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col justify-between pt-0 space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-xs">
              <span className="text-muted-foreground">Effective Ratio</span>
              <span className="font-medium text-foreground">
                {formatRatio(baseRatio)} → {formatRatio(baseRatio, bonus.bonusPercent)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {formatDate(bonus.startDate)} – {formatDate(bonus.endDate)}
              </span>
            </div>

            {bonus.notes && (
              <p className="line-clamp-2 text-xs text-muted-foreground" title={bonus.notes}>
                {bonus.notes}
              </p>
            )}
          </div>

          <div className="mt-auto flex flex-wrap items-center justify-end gap-1.5 border-t border-border pt-3">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-10 min-h-10 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground sm:px-3 lg:h-9 lg:min-h-9"
              onClick={() => openNewBonusModal(bonus)}
              title="Edit bonus"
            >
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Edit
            </Button>

            {mode === "upcoming" && !bonus.isHidden && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-10 min-h-10 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground sm:px-3 lg:h-9 lg:min-h-9"
                onClick={() => handleActivateNow(bonus)}
                title="Start promotion today"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5 text-emerald-500" />
                Activate Now
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-10 min-h-10 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground sm:px-3 lg:h-9 lg:min-h-9"
              onClick={() => handleToggleBonusHidden(bonus, !bonus.isHidden)}
              title={bonus.isHidden ? "Show bonus" : "Hide bonus"}
            >
              {bonus.isHidden ? (
                <>
                  <Eye className="mr-1.5 h-3.5 w-3.5" />
                  Show
                </>
              ) : (
                <>
                  <EyeOff className="mr-1.5 h-3.5 w-3.5" />
                  Hide
                </>
              )}
            </Button>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-10 w-10 shrink-0 p-0 text-muted-foreground hover:bg-crimson/15 hover:text-red-500 dark:hover:text-red-400 lg:h-9 lg:w-9"
              onClick={() => setBonusToDelete(bonus)}
              title="Delete bonus"
              aria-label="Delete bonus"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar: Filter + Log Bonus + Status Tabs + Display Layout */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Bonus status filter"
              className="inline-flex items-center gap-4 border-b border-transparent text-sm"
            >
              <button
                type="button"
                role="tab"
                aria-selected={bonusTab === "active"}
                onClick={() => setBonusTab("active")}
                className={cn(
                  "relative inline-flex min-h-10 items-center gap-1.5 pb-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0",
                  bonusTab === "active"
                    ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span>Active</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {visibleActiveBonuses.length + visibleUpcomingBonuses.length}
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={bonusTab === "past"}
                onClick={() => setBonusTab("past")}
                className={cn(
                  "relative inline-flex min-h-10 items-center gap-1.5 pb-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0",
                  bonusTab === "past"
                    ? "text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-primary"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span>Past</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {visibleExpiredBonuses.length}
                </span>
              </button>
            </div>

            <div
              role="group"
              aria-label="Bonus display layout"
              className="inline-flex h-10 items-center rounded-lg border border-default bg-subtle p-0.5 sm:hidden"
            >
              <button
                type="button"
                aria-label="Cards view"
                title="Cards view"
                aria-pressed={bonusDisplayMode === "cards"}
                onClick={() => setBonusDisplayMode("cards")}
                className={cn(
                  "inline-flex h-full w-10 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  bonusDisplayMode === "cards"
                    ? "border-border-strong bg-elevated text-foreground shadow-xs"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Table view"
                title="Table view"
                aria-pressed={bonusDisplayMode === "table"}
                onClick={() => setBonusDisplayMode("table")}
                className={cn(
                  "inline-flex h-full w-10 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  bonusDisplayMode === "table"
                    ? "border-border-strong bg-elevated text-foreground shadow-xs"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <Table2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="default"
              aria-pressed={bonusWalletOnly}
              onClick={() => setBonusWalletOnly((v) => !v)}
              className={cn(
                "flex-1 gap-2 whitespace-nowrap sm:flex-initial",
                bonusWalletOnly
                  ? "border-border-strong bg-elevated font-medium text-foreground"
                  : "border-default bg-surface font-normal text-muted-foreground hover:text-foreground"
              )}
              title={
                bonusWalletOnly
                  ? "Showing bonuses for cards in your wallet. Click to show all bonuses."
                  : "Showing all bonuses. Click to show wallet cards only."
              }
            >
              <Wallet className="h-4 w-4 shrink-0" />
              <span>Wallet Only</span>
            </Button>

            <Button size="default" onClick={() => openNewBonusModal()} className="flex-1 whitespace-nowrap sm:flex-initial">
              <Plus className="h-4 w-4" />
              Custom Bonus
            </Button>

            <div
              role="group"
              aria-label="Bonus display layout"
              className="hidden h-9 items-center rounded-lg border border-default bg-subtle p-0.5 sm:inline-flex"
            >
              <button
                type="button"
                aria-label="Cards view"
                title="Cards view"
                aria-pressed={bonusDisplayMode === "cards"}
                onClick={() => setBonusDisplayMode("cards")}
                className={cn(
                  "inline-flex h-full w-8 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  bonusDisplayMode === "cards"
                    ? "border-border-strong bg-elevated text-foreground shadow-xs"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Table view"
                title="Table view"
                aria-pressed={bonusDisplayMode === "table"}
                onClick={() => setBonusDisplayMode("table")}
                className={cn(
                  "inline-flex h-full w-8 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  bonusDisplayMode === "table"
                    ? "border-border-strong bg-elevated text-foreground shadow-xs"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <Table2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bonus Content */}
      {bonusTab === "active" ? (
        bonusDisplayMode === "cards" ? (
          <section className="space-y-4">
            {visibleActiveBonuses.length === 0 && visibleUpcomingBonuses.length === 0 ? (
              bonusWalletOnly && walletByCardId.size === 0 ? (
                renderEmptyWalletState(
                  "transfers",
                  restoreDefaultWalletCards,
                  activeBonuses.length + upcomingBonuses.length > 0
                    ? {
                        extraActions: (
                          <Button
                            variant="outline"
                            className="min-h-10 sm:min-h-9"
                            onClick={() => setBonusWalletOnly(false)}
                          >
                            Show All ({activeBonuses.length + upcomingBonuses.length})
                          </Button>
                        ),
                      }
                    : undefined
                )
              ) : (
                <EmptyState
                  icon={Sparkles}
                  title={
                    bonusWalletOnly && activeBonuses.length > 0
                      ? "No active bonuses for wallet cards"
                      : "No active transfer bonuses"
                  }
                  description={
                    bonusWalletOnly && activeBonuses.length > 0
                      ? "There are active bonuses available for cards not currently in your wallet."
                      : "Log a current airline or hotel transfer promotion to track its countdown and boosted ratio."
                  }
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      {bonusWalletOnly && activeBonuses.length > 0 && (
                        <Button variant="default" onClick={() => setBonusWalletOnly(false)}>
                          Show All ({activeBonuses.length})
                        </Button>
                      )}
                      <Button
                        variant={bonusWalletOnly && activeBonuses.length > 0 ? "outline" : "default"}
                        onClick={() => void seedSampleBonusesOnly()}
                      >
                        <RotateCcw className="h-4 w-4" />
                        Reset Default
                      </Button>
                    </div>
                  }
                />
              )
            ) : (
              <>
                {visibleActiveBonuses.length > 0 && (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
                    {visibleActiveBonuses.map((b) => renderBonusCard(b, "active"))}
                  </div>
                )}

                {visibleUpcomingBonuses.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-muted-foreground">
                        Upcoming Bonuses
                      </h3>
                      <Badge variant="secondary">{visibleUpcomingBonuses.length}</Badge>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
                      {visibleUpcomingBonuses.map((b) => renderBonusCard(b, "upcoming"))}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        ) : (
          <TransferBonusesTable
            bonuses={[...visibleActiveBonuses, ...visibleUpcomingBonuses]}
            cardDetailsMap={cardDetailsMap}
            partnerMap={partnerMap}
            walletByCardId={walletByCardId}
            embedded
            hideInWalletBadge={bonusWalletOnly}
            emptyMessage={
              bonusWalletOnly && activeBonuses.length > 0
                ? "No active bonuses for wallet cards."
                : "No current transfer bonuses."
            }
            onEdit={(bonus) => openNewBonusModal(bonus)}
            onToggleHidden={handleToggleBonusHidden}
            onDelete={(id) => {
              const b = transferBonuses.find((item) => item.id === id);
              if (b) setBonusToDelete(b);
              else void deleteTransferBonus(id);
            }}
          />
        )
      ) : bonusDisplayMode === "cards" ? (
        visibleExpiredBonuses.length === 0 ? (
          bonusWalletOnly && walletByCardId.size === 0 ? (
            renderEmptyWalletState(
              "transfers",
              restoreDefaultWalletCards,
              expiredBonuses.length > 0
                ? {
                    extraActions: (
                      <Button
                        variant="outline"
                        className="min-h-10 sm:min-h-9"
                        onClick={() => setBonusWalletOnly(false)}
                      >
                        Show All ({expiredBonuses.length})
                      </Button>
                    ),
                  }
                : undefined
            )
          ) : (
            <EmptyState
              icon={Calendar}
              title={
                bonusWalletOnly && expiredBonuses.length > 0
                  ? "No past bonuses for wallet cards"
                  : "No past bonuses yet"
              }
              description={
                bonusWalletOnly && expiredBonuses.length > 0
                  ? "There are historical bonuses available for cards not currently in your wallet."
                  : "Ended or expired transfer bonuses appear here for reference."
              }
              action={
                bonusWalletOnly && expiredBonuses.length > 0 ? (
                  <Button variant="outline" onClick={() => setBonusWalletOnly(false)}>
                    Show All ({expiredBonuses.length})
                  </Button>
                ) : undefined
              }
            />
          )
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
            {visibleExpiredBonuses.map((b) => renderBonusCard(b, "expired"))}
          </div>
        )
      ) : (
        <TransferBonusesTable
          bonuses={visibleExpiredBonuses}
          cardDetailsMap={cardDetailsMap}
          partnerMap={partnerMap}
          walletByCardId={walletByCardId}
          embedded
          hideInWalletBadge={bonusWalletOnly}
          emptyMessage="No past bonuses yet — ended or expired transfer bonuses appear here."
          onEdit={(bonus) => openNewBonusModal(bonus)}
          onToggleHidden={handleToggleBonusHidden}
          onDelete={(id) => {
            const b = transferBonuses.find((item) => item.id === id);
            if (b) setBonusToDelete(b);
            else void deleteTransferBonus(id);
          }}
        />
      )}

      {/* Hidden Bonuses Section */}
      {visibleHiddenBonuses.length > 0 && (
        <div className="mt-10 space-y-4 rounded-2xl border border-dashed border-zinc-400/70 bg-zinc-200/70 p-5 sm:p-6 dark:border-border-strong dark:bg-muted/25">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
              <EyeOff className="h-4 w-4 text-muted-foreground" />
              Hidden Bonuses ({visibleHiddenBonuses.length})
            </h3>
            <p className="text-xs text-muted-foreground">
              Excluded from active, upcoming, past lists, and your dashboard.
            </p>
          </div>
          {bonusDisplayMode === "cards" ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
              {visibleHiddenBonuses.map((b) => {
                const today = toISODateString(new Date());
                const mode = !b.isActive || b.endDate < today
                  ? "expired"
                  : b.startDate > today
                    ? "upcoming"
                    : "active";
                return (
                  <div
                    key={b.id}
                    className="grayscale brightness-90 contrast-75 opacity-60 transition-all duration-200 hover:grayscale-0 hover:brightness-100 hover:contrast-100 hover:opacity-100 focus-within:grayscale-0 focus-within:brightness-100 focus-within:contrast-100 focus-within:opacity-100 dark:brightness-100 dark:contrast-100"
                  >
                    {renderBonusCard(b, mode)}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grayscale brightness-90 contrast-75 opacity-80 transition-all duration-200 hover:grayscale-0 hover:brightness-100 hover:contrast-100 hover:opacity-100 focus-within:grayscale-0 focus-within:brightness-100 focus-within:contrast-100 focus-within:opacity-100 dark:brightness-100 dark:contrast-100">
              <TransferBonusesTable
                bonuses={visibleHiddenBonuses}
                cardDetailsMap={cardDetailsMap}
                partnerMap={partnerMap}
                walletByCardId={walletByCardId}
                embedded
                hideInWalletBadge={bonusWalletOnly}
                onEdit={(bonus) => openNewBonusModal(bonus)}
                onToggleHidden={handleToggleBonusHidden}
                onDelete={(id) => {
                  const b = transferBonuses.find((item) => item.id === id);
                  if (b) setBonusToDelete(b);
                  else void deleteTransferBonus(id);
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Bonus Modal */}
      <Dialog
        open={bonusModalOpen}
        preventClose={isSavingBonus}
        onOpenChange={(open) => {
          if (!isSavingBonus) setBonusModalOpen(open);
        }}
      >
        <DialogContent className="relative">
          <DialogClose
            onClose={() => !isSavingBonus && setBonusModalOpen(false)}
            disabled={isSavingBonus}
          />
          <DialogHeader>
            <DialogTitle>
              {editingBonus ? "Edit Transfer Bonus" : "Log New Transfer Bonus"}
            </DialogTitle>
            <DialogDescription>
              Example: 30% bonus from Chase Ultimate Rewards to Virgin Atlantic.
            </DialogDescription>
          </DialogHeader>

          <form noValidate onSubmit={handleSaveBonus} className="space-y-4">
            <div>
              <label
                htmlFor={`${bonusFormId}-card`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Card / Points Program
              </label>
              <Select
                id={`${bonusFormId}-card`}
                wrapperClassName="w-full"
                options={(transferableCards.length > 0
                  ? transferableCards
                  : allCardsWithDetails ?? cardsWithDetails
                ).map((c) => ({
                  value: c.id,
                  label: `${c.name} (${c.pointsCurrencyName})`,
                  icon: <CardArtwork card={c} size="2xs" />,
                }))}
                value={bonusCardId}
                onChange={(e) => {
                  const newCardId = e.target.value;
                  setBonusCardId(newCardId);
                  const newCard = cardDetailsMap.get(newCardId);
                  if (newCard && newCard.transfers.length > 0) {
                    const hasCurr = newCard.transfers.some((t) => t.partnerId === bonusPartnerId);
                    if (!hasCurr) {
                      setBonusPartnerId(newCard.transfers[0].partnerId);
                    }
                  }
                }}
              />
            </div>

            <div>
              <label
                htmlFor={`${bonusFormId}-partner`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Transfer Partner
              </label>
              <Select
                id={`${bonusFormId}-partner`}
                wrapperClassName="w-full"
                options={bonusPartnerOptions}
                value={bonusPartnerId}
                onChange={(e) => setBonusPartnerId(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor={`${bonusFormId}-percent`}
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Bonus (%)
                </label>
                <Input
                  id={`${bonusFormId}-percent`}
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="500"
                  required
                  value={bonusPercent}
                  onChange={(e) => {
                    setBonusPercent(e.target.value);
                    if (bonusDateError) setBonusDateError(null);
                  }}
                  className="text-base sm:text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor={`${bonusFormId}-start-date`}
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Start Date
                </label>
                <Input
                  id={`${bonusFormId}-start-date`}
                  type="date"
                  required
                  value={bonusStartDate}
                  onChange={(e) => {
                    setBonusStartDate(e.target.value);
                    if (bonusDateError) setBonusDateError(null);
                  }}
                />
              </div>
              <div>
                <label
                  htmlFor={`${bonusFormId}-end-date`}
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  End Date
                </label>
                <Input
                  id={`${bonusFormId}-end-date`}
                  type="date"
                  required
                  value={bonusEndDate}
                  onChange={(e) => {
                    setBonusEndDate(e.target.value);
                    if (bonusDateError) setBonusDateError(null);
                  }}
                />
              </div>
            </div>

            {bonusDateError && (
              <p className="text-xs font-medium text-destructive" role="alert">
                {bonusDateError}
              </p>
            )}

            <div className="rounded-lg bg-muted/60 px-3 py-2 text-xs flex items-center justify-between">
              <span className="text-muted-foreground">Preview (1,000 points transferred):</span>
              <span className="font-semibold">
                {Math.round(
                  1000 * baseRatioForBonusSelection * (1 + (Number(bonusPercent) || 0) / 100)
                ).toLocaleString()}{" "}
                partner miles/pts ({formatRatio(baseRatioForBonusSelection, Number(bonusPercent) || 0)})
              </span>
            </div>

            <div>
              <label
                htmlFor={`${bonusFormId}-notes`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Notes (optional)
              </label>
              <Input
                id={`${bonusFormId}-notes`}
                placeholder="e.g., Targeted offer, minimum 1,000 points..."
                value={bonusNotes}
                onChange={(e) => setBonusNotes(e.target.value)}
              />
            </div>

            <label htmlFor={`${bonusFormId}-active`} className="flex items-center gap-2 text-sm">
              <input
                id={`${bonusFormId}-active`}
                type="checkbox"
                checked={bonusIsActive}
                onChange={(e) => setBonusIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              <span>Promotion enabled (auto-expires after End Date; uncheck to archive manually)</span>
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBonusModalOpen(false)} disabled={isSavingBonus}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSavingBonus}>
                {isSavingBonus ? "Saving..." : editingBonus ? "Save Changes" : "Add Bonus"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={bonusToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setBonusToDelete(null);
        }}
        icon={<AlertTriangle className="h-5 w-5 text-destructive" />}
        title={<span className="text-destructive">Delete Transfer Promotion</span>}
        description="Are you sure you want to delete this promotional transfer bonus? This action cannot be undone."
        confirmLabel="Delete Promotion"
        variant="destructive"
        onConfirm={async () => {
          if (!bonusToDelete) return;
          await deleteTransferBonus(bonusToDelete.id);
          setBonusToDelete(null);
        }}
      >
        {bonusToDelete && (() => {
          const card = cardDetailsMap.get(bonusToDelete.cardId);
          const partner = partnerMap.get(bonusToDelete.partnerId);
          return (
            <div className="space-y-3 py-1 text-sm">
              <div className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex items-center gap-2 font-medium">
                  <PartnerLogo partner={partner} size="sm" />
                  <span>{partner?.name ?? "Transfer Partner"}</span>
                  <Badge variant="success" className="ml-auto text-[11px] font-bold">
                    +{bonusToDelete.bonusPercent}% Bonus
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Card:</span>
                  <span className="font-medium text-foreground">{card?.name ?? "Card"}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  Window: {formatDate(bonusToDelete.startDate)} – {formatDate(bonusToDelete.endDate)}
                </div>
              </div>

              <CalloutBanner variant="warning" className="p-2.5 font-medium">
                Warning: This promotion will be permanently removed from your bonus tracker and partner matrix.
              </CalloutBanner>
            </div>
          );
        })()}
      </ConfirmDialog>
    </div>
  );
}
