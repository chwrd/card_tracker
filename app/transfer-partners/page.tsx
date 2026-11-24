"use client";

import * as React from "react";
import Link from "next/link";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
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
import { cn, daysUntil, formatDate, formatRatio, generateId, parseLocalDate } from "@/lib/utils";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import {
  CURRENCY_TO_DEFAULT_ECOSYSTEM_ID,
  ECOSYSTEM_META,
  MAJOR_ECOSYSTEM_IDS,
  getDefaultTransferEcosystems,
  getDefaultEcosystemTransfers,
  getEcosystemById,
} from "@/lib/transfer-catalog";
import type {
  CardTransfer,
  CardWithDetails,
  CreditCard,
  EcosystemTransfer,
  PartnerType,
  PointsCurrency,
  TransferBonus,
  TransferEcosystem,
  TransferPartner,
} from "@/lib/types";
import {
  Calendar,
  Check,
  Coins,
  CreditCard as CreditCardIcon,
  Globe,
  Info,
  Layers,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";

export type MatrixViewMode = "wallet_cards" | "all_ecosystems" | "wallet_currencies";

export interface MatrixColumn {
  id: string;
  title: string;
  shortTitle?: string;
  subtitle?: string;
  issuer?: string;
  pointsCurrency: PointsCurrency;
  ecosystemId?: string;
  ecosystem?: TransferEcosystem;
  tpgValuationCpp?: number | null;
  card?: CreditCard;
  cards?: CreditCard[];
  inWallet?: boolean;
}

interface ColumnTogglePillProps {
  column: MatrixColumn;
  selected: boolean;
  onToggle: (colId: string) => void;
  mode: MatrixViewMode;
}

function ColumnTogglePill({ column, selected, onToggle, mode }: ColumnTogglePillProps) {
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
      {mode === "wallet_cards" && column.card ? (
        <CardArtwork card={column.card} size="2xs" />
      ) : (
        <Coins className="h-3 w-3 text-muted-foreground" />
      )}
      <span>{column.shortTitle ?? column.title}</span>
      {column.tpgValuationCpp != null && (
        <span className="font-mono text-[10px] text-muted-foreground">
          {column.tpgValuationCpp}¢
        </span>
      )}
      {selected && <Check className="h-3 w-3 text-zinc-900 dark:text-zinc-100" />}
    </button>
  );
}

export default function TransferPartnersPage() {
  const isHydrated = useHydrated();
  const {
    loading,
    activeWalletCards,
    transferPartners,
    transferEcosystems,
    ecosystemTransfers,
    cardTransfers,
    activeBonuses,
    cardMap,
    valuationsMap,
    refresh,
    addTransferPartner,
    upsertCardTransfer,
    deleteCardTransfer,
    restoreDefaultWalletCards,
  } = useTrackerData();

  // View mode: wallet cards (default), all supported ecosystems, or wallet currencies
  const [viewMode, setViewMode] = React.useState<MatrixViewMode>("wallet_cards");
  const [typeFilter, setTypeFilter] = React.useState<"all" | PartnerType>("all");
  const [allianceFilter, setAllianceFilter] = React.useState("all");
  const [sharedOnly, setSharedOnly] = React.useState(false);
  const [search, setSearch] = React.useState("");

  // Deselected columns per view mode
  const [deselectedCurrencyIds, setDeselectedCurrencyIds] = React.useState<Set<string>>(() => new Set());
  const [deselectedEcosystemIds, setDeselectedEcosystemIds] = React.useState<Set<string>>(() => new Set());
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

  // Edit cell ratio modal (for card-level transfers)
  const [editCell, setEditCell] = React.useState<{
    partner: TransferPartner;
    cardId: string;
    cardName: string;
    pointsCurrency: PointsCurrency;
    existing?: CardTransfer;
  } | null>(null);
  const [editRatio, setEditRatio] = React.useState("1");
  const [editMinTransfer, setEditMinTransfer] = React.useState("");

  // Ecosystem detail dialog (for exploring ecosystem ratios, tiers & notes)
  const [detailCell, setDetailCell] = React.useState<{
    column: MatrixColumn;
    partner: TransferPartner;
    ratio: number;
    ratioDisplay: string;
    minTransfer?: number;
    cardTierNote?: string;
    notes?: string;
    bonus?: TransferBonus;
    cardTransfer?: CardTransfer;
    matchedCard?: CreditCard;
  } | null>(null);

  // ─── Fast Lookups ────────────────────────────────────────────────────────────

  // CardTransfer lookup: cardId + partnerId -> CardTransfer
  const transferByCardAndPartner = React.useMemo(() => {
    const map = new Map<string, CardTransfer>();
    for (const tr of cardTransfers) {
      if (tr.disabled) continue;
      map.set(`${tr.cardId}::${tr.partnerId}`, tr);
    }
    return map;
  }, [cardTransfers]);

  // EcosystemTransfer lookup: ecosystemId + partnerId -> EcosystemTransfer
  const transferByEcoAndPartner = React.useMemo(() => {
    const map = new Map<string, EcosystemTransfer>();
    const list = ecosystemTransfers && ecosystemTransfers.length > 0
      ? ecosystemTransfers
      : getDefaultEcosystemTransfers();
    for (const et of list) {
      map.set(`${et.ecosystemId}::${et.partnerId}`, et);
    }
    return map;
  }, [ecosystemTransfers]);

  // Active bonuses indexed by cardId + partnerId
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

  // Active bonuses indexed by ecosystemId + partnerId
  const bonusByEcoAndPartner = React.useMemo(() => {
    const map = new Map<string, TransferBonus>();
    for (const b of activeBonuses) {
      const card = cardMap?.get(b.cardId);
      const ecoId = card?.ecosystemId || (card ? CURRENCY_TO_DEFAULT_ECOSYSTEM_ID[card.pointsCurrency] : undefined);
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
  }, [activeBonuses, cardMap]);

  // ─── Column Generation ───────────────────────────────────────────────────────

  // Mode 1: Wallet Cards (Individual cards in wallet)
  const walletCardColumns = React.useMemo<MatrixColumn[]>(() => {
    const withTransfers = activeWalletCards.filter(({ card }) => card.transfers.length > 0);
    const eligible = withTransfers.length > 0 ? withTransfers : activeWalletCards;

    return eligible.map(({ card }): MatrixColumn => {
      const eco = card.ecosystemId
        ? (transferEcosystems.find((e) => e.id === card.ecosystemId) ?? getEcosystemById(card.ecosystemId))
        : undefined;

      return {
        id: `card:${card.id}`,
        title: card.name,
        shortTitle: card.name,
        subtitle: card.issuer,
        issuer: card.issuer,
        pointsCurrency: card.pointsCurrency,
        ecosystemId: card.ecosystemId,
        ecosystem: eco,
        tpgValuationCpp: eco?.tpgValuationCpp ?? valuationsMap?.get(card.pointsCurrency) ?? null,
        card,
        cards: [card],
        inWallet: true,
      };
    });
  }, [activeWalletCards, transferEcosystems, valuationsMap]);

  // Mode 2: All Supported Ecosystems (from catalog)
  const allEcosystemColumns = React.useMemo<MatrixColumn[]>(() => {
    const ecosystems = transferEcosystems && transferEcosystems.length > 0
      ? transferEcosystems
      : getDefaultTransferEcosystems();

    const ownedEcoIds = new Set<string>();
    const ownedCurrencies = new Set<string>();
    const cardsByEco = new Map<string, CreditCard[]>();

    for (const { card } of activeWalletCards) {
      if (card.ecosystemId) {
        ownedEcoIds.add(card.ecosystemId);
        if (!cardsByEco.has(card.ecosystemId)) cardsByEco.set(card.ecosystemId, []);
        cardsByEco.get(card.ecosystemId)!.push(card);
      }
      ownedCurrencies.add(card.pointsCurrency);
    }

    return ecosystems.map((eco): MatrixColumn => {
      const isOwned =
        ownedEcoIds.has(eco.id) ||
        (CURRENCY_TO_DEFAULT_ECOSYSTEM_ID[eco.pointsCurrency] === eco.id &&
          ownedCurrencies.has(eco.pointsCurrency));
      const meta = ECOSYSTEM_META[eco.id];
      return {
        id: `eco:${eco.id}`,
        title: eco.name,
        shortTitle: meta?.shortName ?? eco.name,
        subtitle: eco.issuer,
        issuer: eco.issuer,
        pointsCurrency: eco.pointsCurrency,
        ecosystemId: eco.id,
        ecosystem: eco,
        tpgValuationCpp: eco.tpgValuationCpp,
        cards: cardsByEco.get(eco.id) ?? [],
        inWallet: isOwned,
      };
    });
  }, [transferEcosystems, activeWalletCards]);

  // Mode 3: Wallet Currencies (Dynamic to all points currencies owned in wallet with transfer partners)
  const walletCurrencyColumns = React.useMemo<MatrixColumn[]>(() => {
    if (activeWalletCards.length === 0) return [];

    const availableEcos = transferEcosystems && transferEcosystems.length > 0
      ? transferEcosystems
      : getDefaultTransferEcosystems();
    const ecoMap = new Map<string, TransferEcosystem>();
    for (const eco of availableEcos) {
      ecoMap.set(eco.id, eco);
    }

    const availableEcoTransfers = ecosystemTransfers && ecosystemTransfers.length > 0
      ? ecosystemTransfers
      : getDefaultEcosystemTransfers();
    const ecoTransferCount = new Map<string, number>();
    for (const et of availableEcoTransfers) {
      ecoTransferCount.set(et.ecosystemId, (ecoTransferCount.get(et.ecosystemId) ?? 0) + 1);
    }

    // Filter out cards that don't have transfer partners (e.g. cards/currencies with 0 partner transfer links or cash-back only)
    const eligibleCards = activeWalletCards.filter(({ card }) => {
      if (card.pointsCurrency === "cash_back") return false;
      const cardTransferCount = card.transfers?.length ?? 0;
      if (cardTransferCount > 0) return true;
      if (card.ecosystemId && (ecoTransferCount.get(card.ecosystemId) ?? 0) > 0) return true;
      return false;
    });

    if (eligibleCards.length === 0) return [];

    // Group active wallet cards by currency/ecosystem
    const groups = new Map<
      string,
      {
        key: string;
        ecosystemId?: string;
        pointsCurrency: PointsCurrency;
        cards: CardWithDetails[];
      }
    >();

    for (const { card } of eligibleCards) {
      const ecoId =
        card.ecosystemId ||
        (card.pointsCurrency !== "hotel_points" &&
        card.pointsCurrency !== "airline_miles" &&
        card.pointsCurrency !== "cash_back"
          ? CURRENCY_TO_DEFAULT_ECOSYSTEM_ID[card.pointsCurrency]
          : undefined);
      const key = ecoId ? `eco:${ecoId}` : `curr:${card.pointsCurrency}`;

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          ecosystemId: ecoId,
          pointsCurrency: card.pointsCurrency,
          cards: [],
        });
      }
      groups.get(key)!.cards.push(card);
    }

    const cols: MatrixColumn[] = [];
    for (const group of groups.values()) {
      const eco = group.ecosystemId ? ecoMap.get(group.ecosystemId) : undefined;
      const valuation = eco?.tpgValuationCpp ?? valuationsMap?.get(group.pointsCurrency) ?? null;
      const title = eco?.name ?? group.cards[0]?.pointsCurrencyName ?? group.pointsCurrency;
      const shortTitle = eco ? (ECOSYSTEM_META[eco.id]?.shortName ?? eco.name) : title;

      // Filter out and remove any wallet currencies that don't have transfer partners (0 partner transfer links)
      const hasLinks =
        (group.ecosystemId && (ecoTransferCount.get(group.ecosystemId) ?? 0) > 0) ||
        group.cards.some((c) => ((c as CardWithDetails).transfers?.length ?? 0) > 0);

      if (!hasLinks) continue;

      cols.push({
        id: group.key,
        title,
        shortTitle,
        subtitle: eco?.issuer ?? group.cards[0]?.issuer,
        issuer: eco?.issuer ?? group.cards[0]?.issuer,
        pointsCurrency: group.pointsCurrency,
        ecosystemId: group.ecosystemId,
        ecosystem: eco,
        tpgValuationCpp: valuation,
        cards: group.cards,
        inWallet: true,
      });
    }

    return cols.sort((a, b) => a.title.localeCompare(b.title));
  }, [activeWalletCards, ecosystemTransfers, transferEcosystems, valuationsMap]);

  // Active columns based on selected view mode
  const currentColumns = React.useMemo<MatrixColumn[]>(() => {
    switch (viewMode) {
      case "all_ecosystems":
        return allEcosystemColumns;
      case "wallet_currencies":
        return walletCurrencyColumns;
      case "wallet_cards":
      default:
        return walletCardColumns;
    }
  }, [allEcosystemColumns, viewMode, walletCardColumns, walletCurrencyColumns]);

  // Deselected ID set for current viewMode
  const deselectedIds = React.useMemo(() => {
    switch (viewMode) {
      case "all_ecosystems":
        return deselectedEcosystemIds;
      case "wallet_currencies":
        return deselectedCurrencyIds;
      case "wallet_cards":
      default:
        return deselectedCardIds;
    }
  }, [deselectedCardIds, deselectedCurrencyIds, deselectedEcosystemIds, viewMode]);

  const selectedColumns = React.useMemo(
    () => currentColumns.filter((col) => !deselectedIds.has(col.id)),
    [currentColumns, deselectedIds]
  );

  const showAllPartners = selectedColumns.length === 0;

  const toggleColumnSelection = React.useCallback(
    (colId: string) => {
      const setter =
        viewMode === "all_ecosystems"
          ? setDeselectedEcosystemIds
          : viewMode === "wallet_currencies"
          ? setDeselectedCurrencyIds
          : setDeselectedCardIds;

      setter((prev) => {
        const next = new Set(prev);
        if (next.has(colId)) next.delete(colId);
        else next.add(colId);
        return next;
      });
    },
    [viewMode]
  );

  const selectAllColumns = React.useCallback(() => {
    if (viewMode === "all_ecosystems") setDeselectedEcosystemIds(new Set());
    else if (viewMode === "wallet_currencies") setDeselectedCurrencyIds(new Set());
    else setDeselectedCardIds(new Set());
  }, [viewMode]);

  // ─── Cell Resolver ──────────────────────────────────────────────────────────

  const getTransferCellInfo = React.useCallback(
    (col: MatrixColumn, partner: TransferPartner) => {
      // 1. Single card column (wallet_cards mode)
      if (col.card) {
        const tr = transferByCardAndPartner.get(`${col.card.id}::${partner.id}`);
        const bonus = bonusByCardAndPartner.get(`${col.card.id}::${partner.id}`);
        if (tr) {
          return {
            isLinked: true,
            ratio: tr.ratio,
            ratioDisplay: tr.ratioDisplay ?? formatRatio(tr.ratio),
            minTransfer: tr.minTransfer,
            bonus,
            cardTransfer: tr,
            matchedCard: col.card,
          };
        }
        return { isLinked: false, ratio: 0, ratioDisplay: "—" };
      }

      // 2. Owned card overrides in wallet_currencies mode
      if (col.cards && col.cards.length > 0) {
        for (const card of col.cards) {
          const tr = transferByCardAndPartner.get(`${card.id}::${partner.id}`);
          if (tr) {
            const bonus =
              bonusByCardAndPartner.get(`${card.id}::${partner.id}`) ??
              (col.ecosystemId ? bonusByEcoAndPartner.get(`${col.ecosystemId}::${partner.id}`) : undefined);
            return {
              isLinked: true,
              ratio: tr.ratio,
              ratioDisplay: tr.ratioDisplay ?? formatRatio(tr.ratio),
              minTransfer: tr.minTransfer,
              bonus,
              cardTransfer: tr,
              matchedCard: card,
            };
          }
        }
      }

      // 3. Ecosystem transfer rates
      if (col.ecosystemId) {
        const et = transferByEcoAndPartner.get(`${col.ecosystemId}::${partner.id}`);
        const bonus = bonusByEcoAndPartner.get(`${col.ecosystemId}::${partner.id}`);
        if (et) {
          return {
            isLinked: true,
            ratio: et.ratio,
            ratioDisplay: et.ratioDisplay,
            minTransfer: et.minTransfer,
            cardTierNote: et.cardTierNote,
            notes: et.notes,
            bonus,
            matchedCard: col.cards && col.cards.length > 0 ? col.cards[0] : undefined,
          };
        }
      }

      return { isLinked: false, ratio: 0, ratioDisplay: "—" };
    },
    [bonusByCardAndPartner, bonusByEcoAndPartner, transferByCardAndPartner, transferByEcoAndPartner]
  );

  // ─── Rows & Matching ────────────────────────────────────────────────────────

  const availablePartnerRows = React.useMemo(() => {
    return transferPartners
      .map((partner) => {
        let matchCount = 0;
        let maxBonusPercent = 0;
        let earliestBonusEndDate: string | null = null;

        if (showAllPartners) {
          // Check all active bonuses if no column is selected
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
          const dateA = parseLocalDate(a.earliestBonusEndDate).getTime();
          const dateB = parseLocalDate(b.earliestBonusEndDate).getTime();
          if (dateA !== dateB) return dateA - dateB;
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

  // ─── Modal Actions ──────────────────────────────────────────────────────────

  const openAddPartnerModal = () => {
    const defaultCardId = activeWalletCards[0]?.card.id;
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

  const handleCellClick = (col: MatrixColumn, partner: TransferPartner) => {
    const cell = getTransferCellInfo(col, partner);

    // If viewing by individual card, open card edit dialog
    if (col.card) {
      setEditCell({
        partner,
        cardId: col.card.id,
        cardName: col.card.name,
        pointsCurrency: col.card.pointsCurrency,
        existing: cell.cardTransfer,
      });
      setEditRatio(cell.ratio > 0 ? String(cell.ratio) : "1");
      setEditMinTransfer(cell.minTransfer ? String(cell.minTransfer) : "");
      return;
    }

    // Otherwise open informative ecosystem & currency detail modal
    setDetailCell({
      column: col,
      partner,
      ratio: cell.ratio,
      ratioDisplay: cell.ratioDisplay,
      minTransfer: cell.minTransfer,
      cardTierNote: cell.cardTierNote,
      notes: cell.notes,
      bonus: cell.bonus,
      cardTransfer: cell.cardTransfer,
      matchedCard: cell.matchedCard,
    });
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

  // Safe hydration fallback
  if (loading || !isHydrated) {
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
            Compare airline, hotel &amp; rail transfer partners, live ratios, active bonuses, and shared currency overlaps.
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
        <CardContent className="p-4 space-y-4">
          {/* View Mode Toggle Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mr-1">
                View Mode:
              </span>
              <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("wallet_cards")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    viewMode === "wallet_cards"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <CreditCardIcon className="h-3.5 w-3.5" />
                  <span>Wallet Cards</span>
                  <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 text-[10px]">
                    {walletCardColumns.length}
                  </Badge>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("all_ecosystems")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    viewMode === "all_ecosystems"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>All Ecosystems</span>
                  <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 text-[10px]">
                    {allEcosystemColumns.length}
                  </Badge>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("wallet_currencies")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    viewMode === "wallet_currencies"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Coins className="h-3.5 w-3.5" />
                  <span>Wallet Currencies</span>
                  <Badge variant="secondary" className="ml-0.5 px-1.5 py-0 text-[10px]">
                    {walletCurrencyColumns.length}
                  </Badge>
                </button>
              </div>
            </div>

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

          {/* Column Selection Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {currentColumns.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Selected {viewMode === "wallet_cards" ? "cards" : viewMode === "all_ecosystems" ? "ecosystems" : "currencies"} ({selectedColumns.length}/{currentColumns.length}):
                </span>
                {currentColumns.map((col) => (
                  <ColumnTogglePill
                    key={col.id}
                    column={col}
                    selected={!deselectedIds.has(col.id)}
                    onToggle={toggleColumnSelection}
                    mode={viewMode}
                  />
                ))}
                {selectedColumns.length < currentColumns.length && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs"
                    onClick={selectAllColumns}
                  >
                    Select All
                  </Button>
                )}
                {viewMode === "all_ecosystems" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-xs"
                    onClick={() => {
                      const majorSet = new Set(MAJOR_ECOSYSTEM_IDS as readonly string[]);
                      const toDeselect = new Set<string>();
                      for (const col of allEcosystemColumns) {
                        if (col.ecosystemId && !majorSet.has(col.ecosystemId)) {
                          toDeselect.add(col.id);
                        }
                      }
                      setDeselectedEcosystemIds(toDeselect);
                    }}
                  >
                    Major Banks Only
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                <span>
                  {transferPartners.length === 0
                    ? "Local data cleared — no cards or transfer partners loaded"
                    : "No cards in wallet — view all supported ecosystems above"}
                </span>
                <Link href="/cards">
                  <Button variant="outline" size="sm" className="h-7 px-2.5 text-xs">
                    My Cards
                  </Button>
                </Link>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => void restoreDefaultWalletCards()}
                >
                  Load Sample 5 Cards
                </Button>
              </div>
            )}
          </div>

          {/* Search and Filters */}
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
                  ? "No columns selected — showing all transfer partners. Select a column above to compare ratios."
                  : viewMode === "wallet_cards"
                  ? `Comparing ratios for ${selectedColumns.length} wallet card${selectedColumns.length === 1 ? "" : "s"}.`
                  : viewMode === "all_ecosystems"
                  ? `Comparing ratios across ${selectedColumns.length} major transfer ecosystems.`
                  : `Transfer partners for your active wallet points currencies (${selectedColumns.length} selected).`}{" "}
                Active transfer bonuses are listed first with live countdowns. Click any cell to inspect transfer ratios, rules, or card links.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-y border-border bg-muted/50">
                <th className="sticky left-0 z-10 min-w-[240px] bg-muted/95 px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur">
                  Partner
                </th>
                <th className="px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                  Bonus Expiry
                </th>

                {selectedColumns.map((col) => (
                  <th
                    key={col.id}
                    className="min-w-[136px] px-3 py-3 text-center text-xs font-semibold"
                  >
                    {col.card ? (
                      <Link
                        href={`/cards/${col.card.id}`}
                        className="flex flex-col items-center gap-1.5 hover:underline"
                      >
                        <CardArtwork card={col.card} size="md" />
                        <span className="line-clamp-2 max-w-[124px] leading-tight">
                          {col.card.name}
                        </span>
                      </Link>
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <div className="font-semibold text-foreground leading-tight text-center">
                          {col.shortTitle ?? col.title}
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          {col.tpgValuationCpp != null && (
                            <Badge
                              variant="secondary"
                              className="px-1.5 py-0 text-[10px] font-mono"
                            >
                              {col.tpgValuationCpp}¢ TPG
                            </Badge>
                          )}
                          {col.inWallet && viewMode === "all_ecosystems" && (
                            <Badge
                              variant="outline"
                              className="border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-1 py-0 text-[9px] font-medium"
                            >
                              In Wallet
                            </Badge>
                          )}
                        </div>
                        {col.cards && col.cards.length > 0 && (
                          <div className="text-[10px] text-muted-foreground truncate max-w-[120px]">
                            {col.cards.length === 1 ? col.cards[0].name : `${col.cards.length} cards`}
                          </div>
                        )}
                      </div>
                    )}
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
                        isShared && "bg-indigo-50/40 dark:bg-indigo-950/20"
                      )}
                    >
                      {/* Sticky Partner Column */}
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
                                <Badge
                                  variant="secondary"
                                  className="px-1.5 py-0 text-[10px] font-mono"
                                >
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

                      {/* Bonus Expiry */}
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

                      {/* Dynamic Columns */}
                      {selectedColumns.map((col) => {
                        const cell = getTransferCellInfo(col, partner);

                        return (
                          <td key={col.id} className="px-2 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleCellClick(col, partner)}
                              className={cn(
                                "inline-flex flex-col items-center justify-center rounded-md px-2.5 py-1 text-xs transition-colors",
                                cell.isLinked
                                  ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60"
                                  : "text-muted-foreground/40 hover:bg-muted hover:text-muted-foreground"
                              )}
                            >
                              {cell.isLinked ? (
                                cell.bonus ? (
                                  <>
                                    <span className="inline-flex items-center gap-1 font-mono font-semibold">
                                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                      {formatRatio(cell.ratio, cell.bonus.bonusPercent)}
                                    </span>
                                    <span className="mt-0.5 inline-flex items-center gap-1">
                                      <span
                                        title={`+${cell.bonus.bonusPercent}% bonus expires ${formatDate(cell.bonus.endDate)}`}
                                        className="rounded bg-emerald-600 px-1 text-[10px] font-bold text-white"
                                      >
                                        +{cell.bonus.bonusPercent}%
                                      </span>
                                      <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                                        <span className="font-mono">{cell.ratioDisplay}</span>
                                      </span>
                                    </span>
                                  </>
                                ) : (
                                  <span className="inline-flex items-center gap-1 font-mono font-semibold">
                                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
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

      {/* Ecosystem Detail Dialog (When clicking cells in currency or ecosystem mode) */}
      <Dialog open={detailCell !== null} onOpenChange={(open) => !open && setDetailCell(null)}>
        <DialogContent className="relative max-w-lg">
          <DialogClose onClose={() => setDetailCell(null)} />
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-primary" />
              <span>Transfer Partner Details</span>
            </DialogTitle>
            <DialogDescription className="flex items-center gap-2 pt-1 text-sm">
              <span className="font-medium text-foreground">{detailCell?.column.title}</span>
              <span>→</span>
              {detailCell?.partner && <PartnerLogo partner={detailCell.partner} size="sm" />}
              <span className="font-medium text-foreground">{detailCell?.partner.name}</span>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-sm">
            {/* Status / Ratio Banner */}
            <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Transfer Ratio</span>
                <span className="font-mono font-bold text-base">
                  {detailCell?.bonus
                    ? `${formatRatio(detailCell.ratio, detailCell.bonus.bonusPercent)} (Effective)`
                    : detailCell?.ratioDisplay || "—"}
                </span>
              </div>
              {detailCell?.bonus && (
                <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300">
                  <span>Active Promotional Bonus</span>
                  <Badge variant="warning" className="text-xs">
                    +{detailCell.bonus.bonusPercent}% Bonus (Ends {formatDate(detailCell.bonus.endDate)})
                  </Badge>
                </div>
              )}
              {detailCell?.minTransfer && (
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Minimum Transfer</span>
                  <span className="font-mono">{detailCell.minTransfer.toLocaleString()} points</span>
                </div>
              )}
            </div>

            {/* Tier & Transfer Notes */}
            {detailCell?.cardTierNote && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
                <div className="font-semibold mb-1 flex items-center gap-1">
                  <Info className="h-3.5 w-3.5" /> Card Tier Policy
                </div>
                {detailCell.cardTierNote}
              </div>
            )}

            {detailCell?.notes && (
              <div className="text-xs text-muted-foreground bg-muted/30 p-2.5 rounded-md">
                <span className="font-medium text-foreground">Program Notes: </span>
                {detailCell.notes}
              </div>
            )}

            {/* Partner Details */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded border border-border p-2">
                <div className="text-muted-foreground">Program</div>
                <div className="font-medium truncate">{detailCell?.partner.program}</div>
              </div>
              <div className="rounded border border-border p-2">
                <div className="text-muted-foreground">TPG Valuation</div>
                <div className="font-mono font-medium">
                  {detailCell?.partner.tpgValuationCpp != null
                    ? `${detailCell.partner.tpgValuationCpp}¢ / point`
                    : "Not valued"}
                </div>
              </div>
            </div>

            {/* Associated Wallet Cards */}
            {detailCell?.column.cards && detailCell.column.cards.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Your Cards in this Currency:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {detailCell.column.cards.map((card) => (
                    <Badge key={card.id} variant="outline" className="text-xs py-1 px-2 gap-1.5">
                      <CardArtwork card={card} size="2xs" />
                      <span>{card.name}</span>
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="flex-wrap justify-between gap-2">
            {detailCell?.matchedCard ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const card = detailCell.matchedCard!;
                  const p = detailCell.partner;
                  const existingTr = transferByCardAndPartner.get(`${card.id}::${p.id}`);
                  setDetailCell(null);
                  setEditCell({
                    partner: p,
                    cardId: card.id,
                    cardName: card.name,
                    pointsCurrency: card.pointsCurrency,
                    existing: existingTr,
                  });
                  setEditRatio(existingTr ? String(existingTr.ratio) : String(detailCell.ratio || 1));
                  setEditMinTransfer(
                    existingTr?.minTransfer ? String(existingTr.minTransfer) : detailCell.minTransfer ? String(detailCell.minTransfer) : ""
                  );
                }}
              >
                Customize Ratio for {detailCell.matchedCard.name}
              </Button>
            ) : (
              <span />
            )}
            <Button type="button" onClick={() => setDetailCell(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Transfer Cell Modal (For Card-level ratio overrides) */}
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
              Add a new airline, hotel, or rail loyalty program to the transfer matrix.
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
                      mode="wallet_cards"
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
