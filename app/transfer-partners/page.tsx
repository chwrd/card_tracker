"use client";

import * as React from "react";
import Link from "next/link";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { db } from "@/lib/db";
import { cn, daysUntil, formatDate, formatRatio, generateId } from "@/lib/utils";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import type {
  CardTransfer,
  CreditCard,
  PartnerType,
  PointsCurrency,
  TransferBonus,
  TransferPartner,
} from "@/lib/types";
import { Calendar, Check, Plus, Search, Sparkles, Layers } from "lucide-react";

interface CardTogglePillProps {
  card: CreditCard;
  selected: boolean;
  onToggle: (cardId: string) => void;
}

function CardTogglePill({ card, selected, onToggle }: CardTogglePillProps) {
  return (
    <button
      type="button"
      onClick={() => onToggle(card.id)}
      aria-pressed={selected}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
        selected
          ? "border-primary/40 bg-primary/10 text-foreground hover:bg-primary/15"
          : "border-border bg-background text-muted-foreground opacity-65 hover:bg-muted hover:opacity-100"
      )}
    >
      <CardArtwork card={card} size="2xs" />
      <span>{card.name}</span>
      {selected && <Check className="h-3 w-3 text-primary" />}
    </button>
  );
}

// Hidden: non-target point currency columns (Citi, Bilt, Wells Fargo, etc.)
// const CURRENCY_COLUMNS: ... = [ ... ];

export default function TransferPartnersPage() {
  const {
    loading,
    // cardsWithDetails,
    activeWalletCards,
    transferPartners,
    cardTransfers,
    activeBonuses,
    refresh,
    addTransferPartner,
    upsertCardTransfer,
    deleteCardTransfer,
    restoreDefaultWalletCards,
  } = useTrackerData();

  // Locked to wallet view so only target/default wallet cards are shown
  // const [viewMode, setViewMode] = React.useState<"currencies" | "wallet">("currencies");
  const [typeFilter, setTypeFilter] = React.useState<"all" | PartnerType>("all");
  const [allianceFilter, setAllianceFilter] = React.useState("all");
  const [sharedOnly, setSharedOnly] = React.useState(false);
  const [search, setSearch] = React.useState("");

  // Add custom partner modal
  const [addPartnerOpen, setAddPartnerOpen] = React.useState(false);
  const [npName, setNpName] = React.useState("");
  const [npProgram, setNpProgram] = React.useState("");
  const [npType, setNpType] = React.useState<PartnerType>("airline");
  const [npAlliance, setNpAlliance] = React.useState("");
  const [npEmoji, setNpEmoji] = React.useState("✈️");
  const [npCardIds, setNpCardIds] = React.useState<Set<string>>(() => new Set());
  const [npRatio, setNpRatio] = React.useState("1");

  // Card selection within wallet transferable cards (all selected by default)
  const [deselectedCardIds, setDeselectedCardIds] = React.useState<Set<string>>(() => new Set());

  // Edit cell ratio modal
  const [editCell, setEditCell] = React.useState<{
    partner: TransferPartner;
    cardId: string;
    cardName: string;
    pointsCurrency: PointsCurrency;
    existing?: CardTransfer;
  } | null>(null);
  const [editRatio, setEditRatio] = React.useState("1");
  const [editMinTransfer, setEditMinTransfer] = React.useState("");

  // Wallet transferable cards (plus any card in wallet even if user wants to add partners to it)
  const walletColumns = React.useMemo(() => {
    const withTransfers = activeWalletCards.filter(({ card }) => card.transfers.length > 0);
    return withTransfers.length > 0 ? withTransfers : activeWalletCards;
  }, [activeWalletCards]);

  const selectedColumns = React.useMemo(
    () => walletColumns.filter(({ card }) => !deselectedCardIds.has(card.id)),
    [deselectedCardIds, walletColumns]
  );

  const showAllPartners = selectedColumns.length === 0;

  const toggleCardSelection = React.useCallback((cardId: string) => {
    setDeselectedCardIds((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) next.delete(cardId);
      else next.add(cardId);
      return next;
    });
  }, []);

  // Fast lookup: cardId + partnerId -> CardTransfer
  const transferByCardAndPartner = React.useMemo(() => {
    const map = new Map<string, CardTransfer>();
    for (const tr of cardTransfers) {
      if (tr.disabled) continue;
      map.set(`${tr.cardId}::${tr.partnerId}`, tr);
    }
    return map;
  }, [cardTransfers]);

  // Hidden: all-currency lookups for non-target issuers
  // const walletCurrencies = ...
  // const representativeCardByCurrency = ...
  // const transferByCurrencyAndPartner = ...
  // const bonusByCurrencyAndPartner = ...

  const bonusByCardAndPartner = React.useMemo(() => {
    const map = new Map<string, TransferBonus>();
    for (const b of activeBonuses) {
      const key = `${b.cardId}::${b.partnerId}`;
      const prev = map.get(key);
      if (
        !prev ||
        b.bonusPercent > prev.bonusPercent ||
        (b.bonusPercent === prev.bonusPercent && b.endDate.localeCompare(prev.endDate) < 0)
      ) {
        map.set(key, b);
      }
    }
    return map;
  }, [activeBonuses]);

  const availablePartnerRows = React.useMemo(() => {
    return transferPartners
      .map((partner) => {
        let matchCount = 0;
        let maxBonusPercent = 0;
        let earliestBonusEndDate: string | null = null;

        if (showAllPartners) {
          for (const bonus of activeBonuses) {
            if (bonus.partnerId !== partner.id) continue;
            if (bonus.bonusPercent > maxBonusPercent) {
              maxBonusPercent = bonus.bonusPercent;
            }
            if (
              earliestBonusEndDate === null ||
              bonus.endDate.localeCompare(earliestBonusEndDate) < 0
            ) {
              earliestBonusEndDate = bonus.endDate;
            }
          }
        } else {
          for (const { card } of selectedColumns) {
            if (transferByCardAndPartner.has(`${card.id}::${partner.id}`)) {
              matchCount++;
              const bonus = bonusByCardAndPartner.get(`${card.id}::${partner.id}`);
              if (bonus) {
                if (bonus.bonusPercent > maxBonusPercent) {
                  maxBonusPercent = bonus.bonusPercent;
                }
                if (
                  earliestBonusEndDate === null ||
                  bonus.endDate.localeCompare(earliestBonusEndDate) < 0
                ) {
                  earliestBonusEndDate = bonus.endDate;
                }
              }
            }
          }
        }

        return { partner, matchCount, maxBonusPercent, earliestBonusEndDate };
      })
      .filter(({ matchCount }) => showAllPartners || matchCount > 0);
  }, [
    activeBonuses,
    bonusByCardAndPartner,
    selectedColumns,
    showAllPartners,
    transferByCardAndPartner,
    transferPartners,
  ]);

  const typeOptions = React.useMemo(() => {
    const types = new Set(availablePartnerRows.map((r) => r.partner.type));
    const hasRail = types.has("rail") || typeFilter === "rail";
    const opts: { value: string; label: string }[] = [
      { value: "all", label: hasRail ? "Airlines, Hotels & Rail" : "Airlines & Hotels" },
    ];
    if (types.has("airline") || typeFilter === "airline") {
      opts.push({ value: "airline", label: "Airlines Only" });
    }
    if (types.has("hotel") || typeFilter === "hotel") {
      opts.push({ value: "hotel", label: "Hotels Only" });
    }
    if (hasRail) {
      opts.push({ value: "rail", label: "Rail Only" });
    }
    return opts;
  }, [availablePartnerRows, typeFilter]);

  const allianceOptions = React.useMemo(() => {
    const present = new Set(
      availablePartnerRows
        .map((r) => r.partner.alliance)
        .filter((a): a is string => Boolean(a))
    );
    if (allianceFilter !== "all" && allianceFilter !== "none") present.add(allianceFilter);
    const preferredOrder = ["Star Alliance", "Oneworld", "SkyTeam"];
    const ordered = [
      ...preferredOrder.filter((a) => present.has(a)),
      ...Array.from(present)
        .filter((a) => !preferredOrder.includes(a))
        .sort((a, b) => a.localeCompare(b)),
    ];
    return [
      { value: "all", label: "All Alliances" },
      ...ordered.map((a) => ({ value: a, label: a })),
      { value: "none", label: "Independent / No Alliance" },
    ];
  }, [allianceFilter, availablePartnerRows]);

  const rows = React.useMemo(() => {
    const q = search.trim().toLowerCase();

    return availablePartnerRows
      .filter(({ partner, matchCount }) => {
        if (typeFilter !== "all" && partner.type !== typeFilter) return false;
        if (allianceFilter === "none") {
          if (partner.alliance) return false;
        } else if (allianceFilter !== "all" && partner.alliance !== allianceFilter) {
          return false;
        }
        if (sharedOnly && selectedColumns.length >= 2 && matchCount < 2) return false;
        if (!q) return true;
        return (
          partner.name.toLowerCase().includes(q) ||
          partner.program.toLowerCase().includes(q) ||
          (partner.alliance?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.earliestBonusEndDate && b.earliestBonusEndDate) {
          const expCmp = a.earliestBonusEndDate.localeCompare(b.earliestBonusEndDate);
          if (expCmp !== 0) return expCmp;
          if (b.maxBonusPercent !== a.maxBonusPercent) {
            return b.maxBonusPercent - a.maxBonusPercent;
          }
        } else if (a.earliestBonusEndDate || b.earliestBonusEndDate) {
          return a.earliestBonusEndDate ? -1 : 1;
        }
        const order: Record<PartnerType, number> = { airline: 0, rail: 1, hotel: 2 };
        if (a.partner.type !== b.partner.type) {
          return order[a.partner.type] - order[b.partner.type];
        }
        if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
        return a.partner.name.localeCompare(b.partner.name);
      });
  }, [allianceFilter, availablePartnerRows, search, selectedColumns.length, sharedOnly, typeFilter]);

  const sharedPartnersCount = React.useMemo(
    () => rows.filter((r) => r.matchCount >= 2).length,
    [rows]
  );

  const openAddPartnerModal = () => {
    const defaultCardId = selectedColumns[0]?.card.id ?? walletColumns[0]?.card.id;
    setNpCardIds(defaultCardId ? new Set([defaultCardId]) : new Set());
    setNpRatio("1");
    setAddPartnerOpen(true);
  };

  const handleAddPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!npName.trim()) return;
    const newPartnerId = await addTransferPartner({
      name: npName,
      program: npProgram,
      type: npType,
      alliance: npAlliance || undefined,
      logoEmoji: npEmoji,
    });
    const ratioNum = Number(npRatio);
    if (ratioNum > 0 && npCardIds.size > 0) {
      const newTransfers: CardTransfer[] = [];
      for (const targetCardId of npCardIds) {
        const targetCard = activeWalletCards.find((w) => w.card.id === targetCardId)?.card;
        if (!targetCard) continue;
        newTransfers.push({
          id: generateId(),
          cardId: targetCard.id,
          partnerId: newPartnerId,
          pointsCurrency: targetCard.pointsCurrency,
          ratio: ratioNum,
          disabled: false,
        });
      }
      if (newTransfers.length > 0) {
        await db.cardTransfers.bulkPut(newTransfers);
        refresh();
      }
    }
    setNpName("");
    setNpProgram("");
    setNpAlliance("");
    setNpCardIds(new Set());
    setNpRatio("1");
    setAddPartnerOpen(false);
  };

  const handleSaveCellRatio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCell) return;
    const ratioNum = Number(editRatio);
    if (ratioNum <= 0) return;

    await upsertCardTransfer({
      cardId: editCell.cardId,
      partnerId: editCell.partner.id,
      pointsCurrency: editCell.pointsCurrency,
      ratio: ratioNum,
      minTransfer: editMinTransfer ? Number(editMinTransfer) : undefined,
    });
    setEditCell(null);
  };

  const handleRemoveCellTransfer = async () => {
    if (!editCell?.existing) return;
    await deleteCardTransfer(editCell.existing.id);
    setEditCell(null);
  };

  if (loading) {
    return <div className="h-96 animate-pulse rounded-xl bg-muted" />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Transfer Partner Matrix
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Compare airline &amp; hotel transfer partners, ratios, active bonuses, and shared overlaps.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/transfer-bonuses">
            <Button variant="outline" size="sm">
              <Sparkles className="h-4 w-4" />
              Transfer Bonuses ({activeBonuses.length})
            </Button>
          </Link>
          <Button size="sm" onClick={openAddPartnerModal}>
            <Plus className="h-4 w-4" />
            Add Partner
          </Button>
        </div>
      </div>

      {/* Controls */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Hidden: All Point Currencies toggle (non-target issuers) */}
            {walletColumns.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Selected cards ({selectedColumns.length}/{walletColumns.length}):
                </span>
                {walletColumns.map(({ card }) => (
                  <CardTogglePill
                    key={card.id}
                    card={card}
                    selected={!deselectedCardIds.has(card.id)}
                    onToggle={toggleCardSelection}
                  />
                ))}
                {selectedColumns.length < walletColumns.length && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={() => setDeselectedCardIds(new Set())}
                  >
                    Select All
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                <span>
                  {transferPartners.length === 0
                    ? "Local data cleared — no cards or transfer partners loaded"
                    : "No cards in wallet — showing all transfer partners"}
                </span>
                <Button
                  type="button"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => void restoreDefaultWalletCards()}
                >
                  Restore Default 5 Cards
                </Button>
                <Link href="/cards">
                  <Button variant="outline" size="sm" className="h-7 px-2.5 text-xs">
                    My Cards
                  </Button>
                </Link>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={sharedOnly ? "default" : "outline"}
                disabled={selectedColumns.length < 2}
                onClick={() => setSharedOnly((v) => !v)}
              >
                <Layers className="h-3.5 w-3.5" />
                Shared Only ({selectedColumns.length >= 2 ? sharedPartnersCount : 0})
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search partner, loyalty program, or alliance..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select
              options={typeOptions}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "all" | PartnerType)}
            />
            <Select
              options={allianceOptions}
              value={allianceFilter}
              onChange={(e) => setAllianceFilter(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Matrix Table */}
      <Card className="overflow-hidden">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Showing {rows.length} Transfer Partner{rows.length === 1 ? "" : "s"}
                </CardTitle>
                <CardDescription>
                  {showAllPartners
                    ? "No cards selected — showing all transfer partners. Select a card above to compare card ratios and filter to its partners."
                    : `Partners supported by your selected card${selectedColumns.length === 1 ? "" : "s"}.`}{" "}
                  Active transfer bonuses are listed first by expiry date (hotels at the bottom for the rest)
                  {selectedColumns.length >= 2
                    ? ", and shared partners (2+ matches) are highlighted"
                    : ""}
                  .{selectedColumns.length > 0 ? " Click any cell to edit ratio or link/unlink." : ""}
                </CardDescription>
              </div>
              {/* Hidden: All-currency legend */}
            </div>
          </CardHeader>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-y border-border bg-muted/50">
                  <th className="sticky left-0 z-10 min-w-[220px] bg-muted/95 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur">
                    Partner
                  </th>
                  <th className="px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                    Bonus Expiry
                  </th>

                  {selectedColumns.map(({ card }) => (
                        <th
                          key={card.id}
                          className="min-w-[124px] px-3 py-3 text-center text-xs font-semibold"
                        >
                          <Link
                            href={`/cards/${card.id}`}
                            className="flex flex-col items-center gap-1.5 hover:underline"
                          >
                            <CardArtwork card={card} size="md" />
                            <span className="line-clamp-2 max-w-[120px] leading-tight">
                              {card.name}
                            </span>
                          </Link>
                        </th>
                      ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={2 + selectedColumns.length}
                      className="px-4 py-12 text-center text-sm text-muted-foreground"
                    >
                      {availablePartnerRows.length === 0 ? (
                        transferPartners.length === 0 && walletColumns.length === 0 ? (
                          <div className="space-y-3">
                            <p>
                              Local data has been cleared. Restore the default 5 cards to load
                              transfer partners and ratios.
                            </p>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => void restoreDefaultWalletCards()}
                            >
                              Restore Default 5 Cards
                            </Button>
                          </div>
                        ) : (
                          <p>
                            Click &apos;Add Partner&apos; above to configure custom transfer partners.
                          </p>
                        )
                      ) : (
                        <div className="space-y-3">
                          <p>No transfer partners match your current filters.</p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSearch("");
                              setTypeFilter("all");
                              setAllianceFilter("all");
                              setSharedOnly(false);
                            }}
                          >
                            Clear Filters
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ) : (
                  rows.map(({ partner, matchCount, earliestBonusEndDate }) => {
                    const isShared = matchCount >= 2;
                    const bonusDaysLeft = earliestBonusEndDate
                      ? daysUntil(earliestBonusEndDate)
                      : null;
                    return (
                      <tr
                        key={partner.id}
                        className={cn(
                          "transition-colors hover:bg-muted/30",
                          isShared && "bg-indigo-50/40 dark:bg-indigo-950/15"
                        )}
                      >
                        <td className="sticky left-0 z-10 bg-card px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <PartnerLogo partner={partner} size="md" />
                            <div className="min-w-0">
                              <div className="font-medium leading-tight">{partner.name}</div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                <span className="capitalize">{partner.type}</span>
                                <span>•</span>
                                <span className="truncate">{partner.program}</span>
                                {partner.tpgValuationCpp != null && (
                                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-mono">
                                    {partner.tpgValuationCpp}¢ TPG
                                  </Badge>
                                )}
                                {partner.alliance && (
                                  <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                                    {partner.alliance}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-2.5 text-center whitespace-nowrap">
                          {earliestBonusEndDate ? (
                            <div className="inline-flex flex-col items-center gap-0.5">
                              <Badge
                                variant={
                                  bonusDaysLeft !== null && bonusDaysLeft <= 7
                                    ? "destructive"
                                    : "warning"
                                }
                                className="font-medium text-[11px]"
                              >
                                <Calendar className="mr-1 h-3 w-3" />
                                {formatDate(earliestBonusEndDate)}
                              </Badge>
                              {bonusDaysLeft !== null && (
                                <span className="text-[10px] text-muted-foreground">
                                  {bonusDaysLeft === 0 ? "Ends today" : `${bonusDaysLeft}d left`}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground/50">—</span>
                          )}
                        </td>

                        {selectedColumns.map(({ card }) => {
                              const tr = transferByCardAndPartner.get(`${card.id}::${partner.id}`);
                              const bonus = bonusByCardAndPartner.get(`${card.id}::${partner.id}`);

                              return (
                                <td key={card.id} className="px-2 py-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditCell({
                                        partner,
                                        cardId: card.id,
                                        cardName: card.name,
                                        pointsCurrency: card.pointsCurrency,
                                        existing: tr,
                                      });
                                      setEditRatio(tr ? String(tr.ratio) : "1");
                                      setEditMinTransfer(tr?.minTransfer ? String(tr.minTransfer) : "");
                                    }}
                                    className={cn(
                                      "inline-flex flex-col items-center justify-center rounded-md px-2.5 py-1 text-xs transition-colors",
                                      tr
                                        ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
                                        : "text-muted-foreground/40 hover:bg-muted hover:text-muted-foreground"
                                    )}
                                  >
                                    {tr ? (
                                      bonus ? (
                                        <>
                                          <span className="inline-flex items-center gap-1 font-mono font-semibold">
                                            <Check className="h-3 w-3" />
                                            {formatRatio(tr.ratio, bonus.bonusPercent)}
                                          </span>
                                          <span className="mt-0.5 inline-flex items-center gap-1">
                                            <span
                                              title={`+${bonus.bonusPercent}% bonus expires ${formatDate(bonus.endDate)}`}
                                              className="rounded bg-emerald-600 px-1 text-[10px] font-bold text-white"
                                            >
                                              +{bonus.bonusPercent}%
                                            </span>
                                            <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                                               <span className="font-mono">{formatRatio(tr.ratio)}</span>
                                            </span>
                                          </span>
                                        </>
                                      ) : (
                                        <span className="inline-flex items-center gap-1 font-mono font-semibold">
                                          <Check className="h-3 w-3" />
                                          {formatRatio(tr.ratio)}
                                        </span>
                                      )
                                    ) : (
                                      <span>—</span>
                                    )}
                                  </button>
                                </td>
                              );
                            })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>

      {/* Edit Transfer Cell Modal */}
      <Dialog open={editCell !== null} onOpenChange={(open) => !open && setEditCell(null)}>
        <DialogContent className="relative">
          <DialogClose onClose={() => setEditCell(null)} />
          <DialogHeader>
            <DialogTitle>
              {editCell?.existing ? "Edit Transfer Ratio" : "Link Transfer Partner"}
            </DialogTitle>
            <DialogDescription className="flex items-center gap-2">
              <span>{editCell?.cardName} →</span>
              {editCell?.partner && <PartnerLogo partner={editCell.partner} size="sm" />}
              <span>{editCell?.partner.name}</span>
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCellRatio} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Ratio (per 1 point, e.g. 1 = 1:1, 2 = 1:2)
                </label>
                <Input
                  type="number"
                  step="any"
                  min="0.0001"
                  value={editRatio}
                  onChange={(e) => setEditRatio(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Minimum Transfer (optional)
                </label>
                <Input
                  type="number"
                  min="0"
                  placeholder="e.g. 1000"
                  value={editMinTransfer}
                  onChange={(e) => setEditMinTransfer(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter className="flex-wrap justify-between">
              {editCell?.existing ? (
                <Button type="button" variant="destructive" onClick={handleRemoveCellTransfer}>
                  Remove Link
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setEditCell(null)}>
                  Cancel
                </Button>
                <Button type="submit">Save Ratio</Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Custom Partner Modal */}
      <Dialog open={addPartnerOpen} onOpenChange={setAddPartnerOpen}>
        <DialogContent className="relative">
          <DialogClose onClose={() => setAddPartnerOpen(false)} />
          <DialogHeader>
            <DialogTitle>Add Custom Transfer Partner</DialogTitle>
            <DialogDescription>
              Add a new airline or hotel loyalty program to the transfer matrix.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddPartner} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Partner Name *
              </label>
              <Input
                required
                placeholder="e.g., Virgin Red / Breeze"
                value={npName}
                onChange={(e) => setNpName(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Program Name
                </label>
                <Input
                  placeholder="e.g., Flying Club"
                  value={npProgram}
                  onChange={(e) => setNpProgram(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Type
                </label>
                <Select
                  options={[
                    { value: "airline", label: "Airline" },
                    { value: "hotel", label: "Hotel" },
                    { value: "rail", label: "Rail" },
                  ]}
                  value={npType}
                  onChange={(e) => {
                    const t = e.target.value as PartnerType;
                    setNpType(t);
                    setNpEmoji(t === "airline" ? "✈️" : t === "rail" ? "🚆" : "🏨");
                  }}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Alliance (optional)
                </label>
                <Select
                  options={[
                    { value: "", label: "None" },
                    { value: "Star Alliance", label: "Star Alliance" },
                    { value: "Oneworld", label: "Oneworld" },
                    { value: "SkyTeam", label: "SkyTeam" },
                  ]}
                  value={npAlliance}
                  onChange={(e) => setNpAlliance(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Emoji
                </label>
                <Input
                  value={npEmoji}
                  onChange={(e) => setNpEmoji(e.target.value)}
                />
              </div>
            </div>
            {activeWalletCards.length > 0 && (
              <div className="space-y-2 rounded-lg border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Link to Wallet Card(s)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">Ratio</span>
                    <Input
                      type="number"
                      step="any"
                      min="0.0001"
                      value={npRatio}
                      onChange={(e) => setNpRatio(e.target.value)}
                      className="h-7 w-20 text-xs"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeWalletCards.map(({ card }) => (
                    <CardTogglePill
                      key={card.id}
                      card={card}
                      selected={npCardIds.has(card.id)}
                      onToggle={(id) => {
                        setNpCardIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(id)) next.delete(id);
                          else next.add(id);
                          return next;
                        });
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddPartnerOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add Partner</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

