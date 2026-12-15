"use client";

import * as React from "react";
import Link from "next/link";
import {
  useCatalogData,
  useDatabaseActions,
  useTransferBonuses,
  useValuationsSettings,
  useWalletCards,
} from "@/lib/hooks/use-tracker-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, getButtonClasses } from "@/components/ui/button";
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
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { TpgValuationHelp } from "@/components/valuations/tpg-valuation-help";
import { parseBoundedNumber } from "@/lib/input-validation";
import { cn, daysUntil, formatDate, formatRatio } from "@/lib/utils";
import type {
  CardTransfer,
  CreditCard,
  PartnerType,
  PointsCurrency,
  TransferBonus,
  TransferEcosystem,
  TransferPartner,
} from "@/lib/types";
import { AlertTriangle, Check, Layers, Plus, Search } from "lucide-react";

type TransferCatalogModule = typeof import("@/lib/transfer-catalog");

interface MatrixColumn {
  id: string;
  title: string;
  shortTitle?: string;
  subtitle?: string;
  issuer?: string;
  pointsCurrency: PointsCurrency;
  ecosystemId?: string;
  ecosystem?: TransferEcosystem;
  tpgValuationCpp?: number | null;
  card?: CreditCard & { transfers: (CardTransfer & { partner: TransferPartner })[] };
  cards?: (CreditCard & { transfers: (CardTransfer & { partner: TransferPartner })[] })[];
  inWallet?: boolean;
}

interface ColumnTogglePillProps {
  column: MatrixColumn;
  selected: boolean;
  onToggle: (colId: string) => void;
}

function ColumnTogglePill({ column, selected, onToggle }: ColumnTogglePillProps) {
  return (
    <button
      type="button"
      onClick={() => onToggle(column.id)}
      aria-pressed={selected}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
        selected
          ? "border-zinc-300 bg-zinc-200/80 text-zinc-900 font-semibold shadow-xs hover:bg-zinc-200 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          : "border-border bg-background text-muted-foreground opacity-65 hover:bg-muted hover:opacity-100"
      )}
    >
      {column.card && <CardArtwork card={column.card} size="2xs" />}
      <span>{column.shortTitle ?? column.title}</span>
      {column.tpgValuationCpp != null && (
        <span className="text-[11px] text-muted-foreground">
          {column.tpgValuationCpp}¢
        </span>
      )}
      {selected && <Check className="h-3 w-3 text-zinc-900 dark:text-zinc-100" />}
    </button>
  );
}

export interface MatrixTabProps {
  transferCatalog: TransferCatalogModule | null;
}

export function MatrixTab({ transferCatalog }: MatrixTabProps) {
  const formId = React.useId();
  const {
    transferPartners,
    transferEcosystems,
    cardTransfers,
    cardMap,
  } = useCatalogData();
  const { activeWalletCards } = useWalletCards();
  const { activeBonuses } = useTransferBonuses();
  const { valuationsMap } = useValuationsSettings();
  const {
    addTransferPartner,
    upsertCardTransfer,
    deleteCardTransfer,
    restoreDefaultWalletCards,
  } = useDatabaseActions();

  const [typeFilter, setTypeFilter] = React.useState<"all" | PartnerType>("all");
  const [allianceFilter, setAllianceFilter] = React.useState("all");
  const [sharedOnly, setSharedOnly] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [deselectedCardIds, setDeselectedCardIds] = React.useState<Set<string>>(() => new Set());

  // Add custom partner modal
  const [addPartnerOpen, setAddPartnerOpen] = React.useState(false);
  const [npName, setNpName] = React.useState("");
  const [npProgram, setNpProgram] = React.useState("");
  const [npType, setNpType] = React.useState<PartnerType>("airline");
  const [npAlliance, setNpAlliance] = React.useState("");
  const [npEmoji, setNpEmoji] = React.useState("✈️");
  const [npCardIds, setNpCardIds] = React.useState<Set<string>>(() => new Set());
  const [npRatio, setNpRatio] = React.useState("1");
  const [addPartnerError, setAddPartnerError] = React.useState<string | null>(null);
  const [isAddingPartner, setIsAddingPartner] = React.useState(false);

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
  const [cellError, setCellError] = React.useState<string | null>(null);
  const [isSavingCell, setIsSavingCell] = React.useState(false);

  const [linkToRemove, setLinkToRemove] = React.useState<{
    id: string;
    cardName: string;
    partnerName: string;
  } | null>(null);
  const [isRemovingLink, setIsRemovingLink] = React.useState(false);

  const transferByCardAndPartner = React.useMemo(() => {
    const map = new Map<string, CardTransfer>();
    for (const tr of cardTransfers) {
      map.set(`${tr.cardId}::${tr.partnerId}`, tr);
    }
    return map;
  }, [cardTransfers]);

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

  const bonusByEcoAndPartner = React.useMemo(() => {
    const map = new Map<string, TransferBonus>();
    const currencyToEco = transferCatalog?.CURRENCY_TO_DEFAULT_ECOSYSTEM_ID;
    for (const b of activeBonuses) {
      const card = cardMap?.get(b.cardId);
      const ecoId =
        card?.ecosystemId ||
        (card && currencyToEco ? currencyToEco[card.pointsCurrency] : undefined);
      if (!ecoId) continue;
      const key = `${ecoId}::${b.partnerId}`;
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
  }, [activeBonuses, cardMap, transferCatalog]);

  const walletCardColumns = React.useMemo<MatrixColumn[]>(() => {
    const withTransfers = activeWalletCards.filter(({ card }) => card.transfers.length > 0);
    const eligible = withTransfers.length > 0 ? withTransfers : activeWalletCards;
    const currencyToEco = transferCatalog?.CURRENCY_TO_DEFAULT_ECOSYSTEM_ID;

    const groups = new Map<
      string,
      {
        highestCard: CreditCard & { transfers: (CardTransfer & { partner: TransferPartner })[] };
        allCards: (CreditCard & { transfers: (CardTransfer & { partner: TransferPartner })[] })[];
        ecoId?: string;
      }
    >();

    for (const { card } of eligible) {
      const ecoId =
        card.ecosystemId ||
        (card.pointsCurrency !== "hotel_points" &&
        card.pointsCurrency !== "airline_miles" &&
        card.pointsCurrency !== "cash_back"
          ? currencyToEco?.[card.pointsCurrency]
          : undefined);

      const groupKey = ecoId
        ? `eco:${ecoId}`
        : card.pointsCurrency !== "hotel_points" &&
            card.pointsCurrency !== "airline_miles" &&
            card.pointsCurrency !== "cash_back"
          ? `currency:${card.pointsCurrency}`
          : `card:${card.id}`;

      const existing = groups.get(groupKey);
      if (!existing) {
        groups.set(groupKey, {
          highestCard: card,
          allCards: [card],
          ecoId,
        });
      } else {
        existing.allCards.push(card);
        if (
          card.annualFee > existing.highestCard.annualFee ||
          (card.annualFee === existing.highestCard.annualFee &&
            card.name.localeCompare(existing.highestCard.name) < 0)
        ) {
          existing.highestCard = card;
        }
      }
    }

    return Array.from(groups.values())
      .map(({ highestCard, allCards, ecoId }): MatrixColumn => {
        const eco = ecoId
          ? (transferEcosystems.find((e) => e.id === ecoId) ??
            transferCatalog?.getEcosystemById(ecoId))
          : undefined;

        return {
          id: `card:${highestCard.id}`,
          title: highestCard.name,
          shortTitle: highestCard.name,
          subtitle: highestCard.issuer,
          issuer: highestCard.issuer,
          pointsCurrency: highestCard.pointsCurrency,
          ecosystemId: ecoId ?? highestCard.ecosystemId,
          ecosystem: eco,
          tpgValuationCpp:
            eco?.tpgValuationCpp ?? valuationsMap?.get(highestCard.pointsCurrency) ?? null,
          card: highestCard,
          cards: allCards,
          inWallet: true,
        };
      })
      .sort(
        (a, b) =>
          (b.card?.annualFee ?? 0) - (a.card?.annualFee ?? 0) || a.title.localeCompare(b.title)
      );
  }, [activeWalletCards, transferCatalog, transferEcosystems, valuationsMap]);

  const selectedColumns = React.useMemo(
    () => walletCardColumns.filter((col) => !deselectedCardIds.has(col.id)),
    [deselectedCardIds, walletCardColumns]
  );

  const showAllPartners = selectedColumns.length === 0;
  const isAllSelected =
    walletCardColumns.length > 0 && selectedColumns.length === walletCardColumns.length;

  const toggleColumnSelection = (colId: string) => {
    setDeselectedCardIds((prev) => {
      const next = new Set(prev);
      if (next.has(colId)) next.delete(colId);
      else next.add(colId);
      return next;
    });
  };

  const selectAllColumns = () => setDeselectedCardIds(new Set());
  const unselectAllColumns = () =>
    setDeselectedCardIds(new Set(walletCardColumns.map((c) => c.id)));
  const toggleSelectAll = () => {
    if (isAllSelected) unselectAllColumns();
    else selectAllColumns();
  };

  const getTransferCellInfo = React.useCallback(
    (col: MatrixColumn, partner: TransferPartner) => {
      if (col.card) {
        const bonus =
          bonusByCardAndPartner.get(`${col.card.id}::${partner.id}`) ??
          (col.ecosystemId
            ? bonusByEcoAndPartner.get(`${col.ecosystemId}::${partner.id}`)
            : undefined);

        // Respect explicit tombstones & transferRatioScale via col.card.transfers (already joined in DatabaseProvider)
        const explicitPrimary = transferByCardAndPartner.get(`${col.card.id}::${partner.id}`);
        let joinedTransfer =
          explicitPrimary?.disabled
            ? undefined
            : col.card.transfers.find((t) => t.partnerId === partner.id);
        let matchedCard = col.card;

        if (!joinedTransfer && col.cards && col.cards.length > 0) {
          for (const otherCard of col.cards) {
            if (otherCard.id === col.card.id) continue;
            const explicitOther = transferByCardAndPartner.get(`${otherCard.id}::${partner.id}`);
            if (explicitOther?.disabled) continue;
            const found = otherCard.transfers.find((t) => t.partnerId === partner.id);
            if (found) {
              joinedTransfer = found;
              matchedCard = otherCard;
              break;
            }
          }
        }

        if (joinedTransfer) {
          return {
            isLinked: true,
            ratio: joinedTransfer.ratio,
            ratioDisplay: joinedTransfer.ratioDisplay ?? formatRatio(joinedTransfer.ratio),
            minTransfer: joinedTransfer.minTransfer,
            bonus,
            cardTransfer: joinedTransfer,
            matchedCard,
          };
        }
      }

      return { isLinked: false, ratio: 0, ratioDisplay: "—" };
    },
    [bonusByCardAndPartner, bonusByEcoAndPartner, transferByCardAndPartner]
  );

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
          for (const col of selectedColumns) {
            const cell = getTransferCellInfo(col, partner);
            if (cell.isLinked) {
              matchCount++;
              if (cell.bonus) {
                if (cell.bonus.bonusPercent > maxBonusPercent) {
                  maxBonusPercent = cell.bonus.bonusPercent;
                }
                if (
                  earliestBonusEndDate === null ||
                  cell.bonus.endDate.localeCompare(earliestBonusEndDate) < 0
                ) {
                  earliestBonusEndDate = cell.bonus.endDate;
                }
              }
            }
          }
        }

        return { partner, matchCount, maxBonusPercent, earliestBonusEndDate };
      })
      .filter(({ matchCount }) => showAllPartners || matchCount > 0);
  }, [activeBonuses, getTransferCellInfo, selectedColumns, showAllPartners, transferPartners]);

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
        .sort(),
    ];
    return [
      { value: "all", label: "All Alliances" },
      ...ordered.map((a) => ({ value: a, label: a })),
      { value: "none", label: "No Alliance / Non-allied" },
    ];
  }, [allianceFilter, availablePartnerRows]);

  const rows = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return availablePartnerRows
      .filter(({ partner, matchCount }) => {
        if (sharedOnly && selectedColumns.length >= 2 && matchCount < 2) return false;
        if (typeFilter !== "all" && partner.type !== typeFilter) return false;
        if (allianceFilter === "none" && Boolean(partner.alliance)) return false;
        if (
          allianceFilter !== "all" &&
          allianceFilter !== "none" &&
          partner.alliance !== allianceFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          partner.name.toLowerCase().includes(q) ||
          partner.program.toLowerCase().includes(q) ||
          (partner.alliance && partner.alliance.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.partner.type !== b.partner.type) {
          const order: Record<PartnerType, number> = { airline: 0, hotel: 1, rail: 2 };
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
    const defaultCardId = activeWalletCards[0]?.card.id;
    setNpCardIds(defaultCardId ? new Set([defaultCardId]) : new Set());
    setNpRatio("1");
    setAddPartnerError(null);
    setAddPartnerOpen(true);
  };

  const handleAddPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAddingPartner) return;
    if (!npName.trim()) {
      setAddPartnerError("Partner name is required.");
      return;
    }

    let ratio = 1;
    if (npCardIds.size > 0) {
      const ratioResult = parseBoundedNumber(npRatio, {
        min: 0,
        exclusiveMin: true,
        max: 100,
        label: "Transfer ratio",
      });
      if (!ratioResult.ok) {
        setAddPartnerError(ratioResult.reason);
        return;
      }
      ratio = ratioResult.value;
    }

    setAddPartnerError(null);
    setIsAddingPartner(true);
    try {
      const newPartnerId = await addTransferPartner({
        name: npName.trim(),
        program: npProgram.trim() || npName.trim(),
        type: npType,
        alliance: npAlliance.trim() || undefined,
        logoEmoji: npEmoji.trim() || "✈️",
      });

      if (npCardIds.size > 0) {
        for (const cid of npCardIds) {
          const card = cardMap?.get(cid);
          if (!card) continue;
          await upsertCardTransfer({
            cardId: cid,
            partnerId: newPartnerId,
            pointsCurrency: card.pointsCurrency,
            ratio,
          });
        }
      }

      setAddPartnerOpen(false);
      setNpName("");
      setNpProgram("");
      setNpAlliance("");
      setNpCardIds(new Set());
      setNpRatio("1");
    } finally {
      setIsAddingPartner(false);
    }
  };

  const handleCellClick = (col: MatrixColumn, partner: TransferPartner) => {
    if (!col.card) return;
    const info = getTransferCellInfo(col, partner);
    const targetCard = info.matchedCard ?? col.card;
    setCellError(null);
    setEditCell({
      partner,
      cardId: targetCard.id,
      cardName: targetCard.name,
      pointsCurrency: targetCard.pointsCurrency,
      existing: info.cardTransfer,
    });
    setEditRatio(
      info.cardTransfer
        ? String(info.cardTransfer.ratio)
        : info.isLinked
          ? String(info.ratio)
          : "1"
    );
    setEditMinTransfer(info.minTransfer ? String(info.minTransfer) : "");
  };

  const handleSaveCellRatio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCell || isSavingCell) return;
    const ratioResult = parseBoundedNumber(editRatio, {
      min: 0,
      exclusiveMin: true,
      max: 100,
      label: "Transfer ratio",
    });
    if (!ratioResult.ok) {
      setCellError(ratioResult.reason);
      return;
    }

    let mt: number | undefined;
    if (editMinTransfer.trim()) {
      const mtResult = parseBoundedNumber(editMinTransfer, {
        min: 1,
        max: 10000000,
        integer: true,
        label: "Minimum transfer",
      });
      if (!mtResult.ok) {
        setCellError(mtResult.reason);
        return;
      }
      mt = mtResult.value;
    }

    setCellError(null);
    setIsSavingCell(true);
    try {
      await upsertCardTransfer({
        cardId: editCell.cardId,
        partnerId: editCell.partner.id,
        pointsCurrency: editCell.pointsCurrency,
        ratio: ratioResult.value,
        minTransfer: mt,
      });
      setEditCell(null);
    } finally {
      setIsSavingCell(false);
    }
  };

  const handleRemoveCellTransfer = () => {
    if (!editCell) return;
    const targetId =
      editCell.existing?.id ?? `joined::${editCell.cardId}::${editCell.partner.id}`;
    setLinkToRemove({
      id: targetId,
      cardName: editCell.cardName,
      partnerName: editCell.partner.name,
    });
  };

  const isCashBackWalletOnly =
    activeWalletCards.length > 0 &&
    activeWalletCards.every(({ card }) => card.transfers.length === 0);

  return (
    <div className="space-y-6">
      {isCashBackWalletOnly && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
          <span>
            Your current wallet cards earn cash back or non-transferable rewards without airline/hotel transfer partners.
          </span>
          <Link
            href="/transfer-partners?view=all_ecosystems"
            className={getButtonClasses({
              variant: "outline",
              size: "sm",
              className: "min-h-9 sm:min-h-7 text-xs",
            })}
          >
            Explore All Ecosystems
          </Link>
        </div>
      )}

      {/* Controls */}
      <Card>
        <CardContent className="p-4 pt-4 sm:p-6 sm:pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {walletCardColumns.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Selected cards ({selectedColumns.length}/{walletCardColumns.length}):
                </span>
                {walletCardColumns.map((col) => (
                  <ColumnTogglePill
                    key={col.id}
                    column={col}
                    selected={!deselectedCardIds.has(col.id)}
                    onToggle={toggleColumnSelection}
                  />
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-9 sm:h-7 px-2 text-xs"
                  onClick={toggleSelectAll}
                >
                  {isAllSelected ? "Unselect All" : "Select All"}
                </Button>
                {!isAllSelected && selectedColumns.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="min-h-9 sm:h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                    onClick={unselectAllColumns}
                  >
                    Unselect All
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                <span>
                  {transferPartners.length === 0
                    ? "Local data cleared — no cards or transfer partners loaded"
                    : "No cards in wallet — view all supported ecosystems in All Ecosystems"}
                </span>
                <Link
                  href="/cards"
                  className={getButtonClasses({
                    variant: "outline",
                    size: "sm",
                    className: "min-h-9 sm:h-7 px-2.5 text-xs",
                  })}
                >
                  My Cards
                </Link>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-9 sm:h-7 px-2.5 text-xs"
                  onClick={() => void restoreDefaultWalletCards()}
                >
                  Load Sample 5 Cards
                </Button>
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
              <Button size="sm" onClick={openAddPartnerModal}>
                <Plus className="h-4 w-4" />
                Add Partner
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                aria-label="Search transfer partners"
                placeholder="Search partner, loyalty program, or alliance..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 text-base sm:text-sm"
              />
            </div>
            <Select
              aria-label="Filter by partner type"
              wrapperClassName="w-full"
              options={typeOptions}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "all" | PartnerType)}
            />
            <Select
              aria-label="Filter by alliance"
              wrapperClassName="w-full"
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
              <CardTitle className="flex items-center gap-1.5 text-base">
                <span>
                  Showing {rows.length} Transfer Partner{rows.length === 1 ? "" : "s"}
                </span>
                <TpgValuationHelp align="left" />
              </CardTitle>
              <CardDescription>
                {showAllPartners
                  ? "No columns selected — showing all transfer partners. Select a column above to compare ratios."
                  : `Comparing ratios for ${selectedColumns.length} wallet card${selectedColumns.length === 1 ? "" : "s"}.`}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <div className="max-h-[72dvh] overflow-auto">
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0 z-20">
              <tr className="border-y border-border bg-muted text-left text-xs text-muted-foreground">
                <th className="sticky left-0 top-0 z-30 min-w-[148px] max-w-[168px] sm:min-w-[220px] sm:max-w-[280px] bg-muted px-3 py-3 text-xs font-medium text-muted-foreground shadow-[2px_0_6px_-2px_rgba(0,0,0,0.18)] sm:px-4">
                  Transfer Partner
                </th>
                {selectedColumns.map((col) => (
                  <th
                    key={col.id}
                    className="bg-elevated px-3 py-3 text-center min-w-[140px] font-normal normal-case"
                  >
                    <div className="flex flex-col items-center justify-center gap-1">
                      {col.card && <CardArtwork card={col.card} size="xs" />}
                      <span className="font-normal normal-case text-foreground text-xs leading-tight">
                        {col.shortTitle ?? col.title}
                      </span>
                      {col.tpgValuationCpp != null && (
                        <span className="text-[11px] text-muted-foreground font-normal">
                          {col.tpgValuationCpp}¢ TPG
                        </span>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-border">
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={1 + selectedColumns.length}
                    className="px-4 py-12 text-center text-sm text-muted-foreground"
                  >
                    {availablePartnerRows.length === 0 ? (
                      transferPartners.length === 0 && activeWalletCards.length === 0 ? (
                        <div className="space-y-3">
                          <p>
                            Local data has been cleared. Restore default catalog or load starter cards to view transfer
                            partners and ratios.
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void restoreDefaultWalletCards()}
                          >
                            Load Sample 5 Cards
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
                rows.map(({ partner, matchCount }) => {
                  const isShared = matchCount >= 2;

                  return (
                    <tr
                      key={partner.id}
                      className={cn(
                        "group transition-colors",
                        isShared
                          ? "bg-shared-row hover:bg-shared-row-hover"
                          : "bg-surface hover:bg-hover"
                      )}
                    >
                      <td
                        className={cn(
                          "sticky left-0 z-10 min-w-[148px] max-w-[168px] sm:min-w-[220px] sm:max-w-[280px] px-3 py-2.5 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.18)] transition-colors sm:px-4",
                          isShared
                            ? "bg-shared-row group-hover:bg-shared-row-hover"
                            : "bg-surface group-hover:bg-hover"
                        )}
                      >
                        <div className="flex items-center gap-2.5">
                          <PartnerLogo partner={partner} size="md" />
                          <div className="min-w-0">
                            <div className="font-medium leading-tight">{partner.name}</div>
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span className="capitalize">{partner.type}</span>
                              <span>•</span>
                              <span className="truncate">{partner.program}</span>
                              {partner.tpgValuationCpp != null && (
                                <Badge variant="secondary" className="px-1.5 py-0 text-[11px]">
                                  {partner.tpgValuationCpp}¢ TPG
                                </Badge>
                              )}
                              {partner.alliance && (
                                <Badge variant="outline" className="px-1.5 py-0 text-[11px]">
                                  {partner.alliance}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {selectedColumns.map((col) => {
                        const cell = getTransferCellInfo(col, partner);
                        const bonusDaysLeft = cell.bonus ? daysUntil(cell.bonus.endDate) : null;

                        return (
                          <td key={col.id} className="px-2 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleCellClick(col, partner)}
                              aria-label={`${col.title} to ${partner.name}: ${
                                cell.isLinked
                                  ? cell.bonus
                                    ? `${cell.ratioDisplay} (+${cell.bonus.bonusPercent}% bonus, effective ${formatRatio(cell.ratio, cell.bonus.bonusPercent)})`
                                    : cell.ratioDisplay
                                  : "Not linked"
                              }`}
                              title={
                                cell.bonus
                                  ? `+${cell.bonus.bonusPercent}% bonus expires ${formatDate(cell.bonus.endDate)} (${bonusDaysLeft === 0 ? "Ends today" : `${bonusDaysLeft}d left`})`
                                  : undefined
                              }
                              className={cn(
                                "inline-flex min-h-11 min-w-11 flex-col items-center justify-center rounded-md px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                cell.isLinked
                                  ? "bg-emerald/12 text-emerald-800 hover:bg-emerald/20 dark:text-emerald-200 dark:hover:bg-emerald/25"
                                  : "text-muted-foreground/70 hover:bg-hover hover:text-foreground"
                              )}
                            >
                              {cell.isLinked ? (
                                cell.bonus ? (
                                  <>
                                    <span className="inline-flex items-center gap-1 font-medium">
                                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                                      {formatRatio(cell.ratio, cell.bonus.bonusPercent)}
                                    </span>
                                    <span className="mt-0.5 inline-flex items-center gap-1">
                                      <span className="rounded border border-emerald/30 bg-emerald/15 px-1.5 py-0 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                        +{cell.bonus.bonusPercent}%
                                      </span>
                                      <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                                        {cell.ratioDisplay}
                                      </span>
                                    </span>
                                    <span
                                      className={cn(
                                        "mt-0.5 text-[11px] whitespace-nowrap",
                                        bonusDaysLeft === 0
                                          ? "font-medium text-red-600 dark:text-red-400"
                                          : bonusDaysLeft !== null && bonusDaysLeft <= 30
                                            ? "text-amber-700 dark:text-amber-300"
                                            : "text-emerald-700 dark:text-emerald-300"
                                      )}
                                    >
                                      {bonusDaysLeft === 0
                                        ? "Ends today"
                                        : bonusDaysLeft !== null && bonusDaysLeft <= 30
                                          ? `${bonusDaysLeft}d left`
                                          : `Ends ${formatDate(cell.bonus.endDate)}`}
                                    </span>
                                  </>
                                ) : (
                                  <span className="inline-flex items-center gap-1 font-medium">
                                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                                    {cell.ratioDisplay}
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
      <Dialog
        open={editCell !== null}
        preventClose={isSavingCell}
        onOpenChange={(open) => {
          if (!open && !isSavingCell) setEditCell(null);
        }}
      >
        <DialogContent className="relative">
          <DialogClose
            onClose={() => !isSavingCell && setEditCell(null)}
            disabled={isSavingCell}
          />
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
          <form noValidate onSubmit={handleSaveCellRatio} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`${formId}-edit-ratio`}
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Ratio (per 1 point, e.g. 1 = 1:1, 2 = 1:2)
                </label>
                <Input
                  id={`${formId}-edit-ratio`}
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0.0001"
                  max="100"
                  value={editRatio}
                  onChange={(e) => {
                    setEditRatio(e.target.value);
                    if (cellError) setCellError(null);
                  }}
                  className="text-base sm:text-sm"
                  required
                />
              </div>
              <div>
                <label
                  htmlFor={`${formId}-edit-min-transfer`}
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Minimum Transfer (optional)
                </label>
                <Input
                  id={`${formId}-edit-min-transfer`}
                  type="number"
                  inputMode="numeric"
                  min="1"
                  placeholder="e.g. 1000"
                  value={editMinTransfer}
                  onChange={(e) => {
                    setEditMinTransfer(e.target.value);
                    if (cellError) setCellError(null);
                  }}
                  className="text-base sm:text-sm"
                />
              </div>
            </div>
            {cellError && (
              <p className="text-xs font-medium text-destructive" role="alert">
                {cellError}
              </p>
            )}
            <DialogFooter className="flex-wrap justify-between">
              {editCell?.existing ? (
                <Button type="button" variant="destructive" onClick={handleRemoveCellTransfer} disabled={isSavingCell}>
                  Remove Link
                </Button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setEditCell(null)} disabled={isSavingCell}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSavingCell}>
                  {isSavingCell ? "Saving..." : "Save Ratio"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Custom Partner Modal */}
      <Dialog
        open={addPartnerOpen}
        preventClose={isAddingPartner}
        onOpenChange={(open) => {
          if (!isAddingPartner) setAddPartnerOpen(open);
        }}
      >
        <DialogContent className="relative">
          <DialogClose
            onClose={() => !isAddingPartner && setAddPartnerOpen(false)}
            disabled={isAddingPartner}
          />
          <DialogHeader>
            <DialogTitle>Add Custom Transfer Partner</DialogTitle>
            <DialogDescription>
              Add a new airline, hotel, or rail loyalty program to the transfer matrix.
            </DialogDescription>
          </DialogHeader>
          <form noValidate onSubmit={handleAddPartner} className="space-y-3">
            <div>
              <label
                htmlFor={`${formId}-np-name`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Partner Name *
              </label>
              <Input
                id={`${formId}-np-name`}
                required
                placeholder="e.g., Virgin Red / Breeze"
                value={npName}
                onChange={(e) => {
                  setNpName(e.target.value);
                  if (addPartnerError) setAddPartnerError(null);
                }}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`${formId}-np-program`}
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Program Name
                </label>
                <Input
                  id={`${formId}-np-program`}
                  placeholder="e.g., Flying Club"
                  value={npProgram}
                  onChange={(e) => setNpProgram(e.target.value)}
                />
              </div>
              <div>
                <label
                  htmlFor={`${formId}-np-type`}
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Type
                </label>
                <Select
                  id={`${formId}-np-type`}
                  wrapperClassName="w-full"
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
                <label
                  htmlFor={`${formId}-np-alliance`}
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Alliance (optional)
                </label>
                <Select
                  id={`${formId}-np-alliance`}
                  wrapperClassName="w-full"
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
                <label
                  htmlFor={`${formId}-np-emoji`}
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Emoji
                </label>
                <Input
                  id={`${formId}-np-emoji`}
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
                    <label
                      htmlFor={`${formId}-np-ratio`}
                      className="text-xs text-muted-foreground"
                    >
                      Ratio
                    </label>
                    <Input
                      id={`${formId}-np-ratio`}
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="0.0001"
                      max="100"
                      value={npRatio}
                      onChange={(e) => {
                        setNpRatio(e.target.value);
                        if (addPartnerError) setAddPartnerError(null);
                      }}
                      className="h-9 sm:h-7 w-20 text-base sm:text-xs"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeWalletCards.map(({ card }) => (
                    <ColumnTogglePill
                      key={card.id}
                      column={{
                        id: card.id,
                        title: card.name,
                        card,
                        pointsCurrency: card.pointsCurrency,
                      }}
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
            {addPartnerError && (
              <p className="text-xs font-medium text-destructive" role="alert">
                {addPartnerError}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddPartnerOpen(false)} disabled={isAddingPartner}>
                Cancel
              </Button>
              <Button type="submit" disabled={isAddingPartner}>
                {isAddingPartner ? "Adding..." : "Add Partner"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Remove Transfer Link Confirmation Warning Dialog */}
      <Dialog
        open={linkToRemove !== null}
        preventClose={isRemovingLink}
        onOpenChange={(open) => {
          if (!open && !isRemovingLink) setLinkToRemove(null);
        }}
      >
        <DialogContent className="relative max-w-md">
          <DialogClose
            onClose={() => !isRemovingLink && setLinkToRemove(null)}
            disabled={isRemovingLink}
          />
          <DialogHeader>
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              <DialogTitle className="text-base font-semibold text-destructive">
                Remove Transfer Link
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground pt-1">
              Are you sure you want to unlink this transfer partner from this card?
            </DialogDescription>
          </DialogHeader>

          {linkToRemove && (
            <div className="space-y-3 py-1 text-sm">
              <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-1">
                <div className="font-medium text-foreground">
                  {linkToRemove.cardName} → {linkToRemove.partnerName}
                </div>
                <p className="text-xs text-muted-foreground">
                  The custom transfer ratio for this card will be removed.
                </p>
              </div>

              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-900 dark:text-amber-200">
                <p className="font-medium">
                  Warning: The card will no longer show this transfer partner unless re-linked or provided by its ecosystem.
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLinkToRemove(null)}
              disabled={isRemovingLink}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isRemovingLink}
              onClick={async () => {
                if (linkToRemove && !isRemovingLink) {
                  setIsRemovingLink(true);
                  try {
                    await deleteCardTransfer(linkToRemove.id);
                    setLinkToRemove(null);
                    setEditCell(null);
                  } finally {
                    setIsRemovingLink(false);
                  }
                }
              }}
            >
              {isRemovingLink ? "Removing..." : "Remove Link"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
