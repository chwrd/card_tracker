"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { TransferBonusesTable } from "@/components/bonuses/transfer-bonuses-table";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { IssuerLogo } from "@/components/partners/issuer-logo";
import {
  CURRENCY_TO_DEFAULT_ECOSYSTEM_ID,
  ECOSYSTEM_META,
  MAJOR_ECOSYSTEM_IDS,
  getDefaultTransferEcosystems,
  getDefaultEcosystemTransfers,
  getEcosystemById,
} from "@/lib/transfer-catalog";
import { cn, daysUntil, formatDate, formatRatio, toISODateString } from "@/lib/utils";
import type {
  CardTransfer,
  CreditCard,
  EcosystemTransfer,
  PartnerType,
  PointsCurrency,
  TransferBonus,
  TransferEcosystem,
  TransferPartner,
} from "@/lib/types";
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  Coins,
  CreditCard as CreditCardIcon,
  Globe,
  Info,
  Layers,
  LayoutGrid,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  Sparkles,
  Table2,
  Trash2,
} from "lucide-react";

export type TransferPageViewMode = "bonuses" | "wallet_cards" | "all_ecosystems";
export type MatrixViewMode = "wallet_cards" | "all_ecosystems";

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
        <IssuerLogo ecosystemId={column.ecosystemId} issuer={column.issuer} size="sm" />
      )}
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

function EcosystemMultiSelect({
  columns,
  deselectedIds,
  onToggle,
  onSelectAll,
  onUnselectAll,
  onSelectMajor,
}: {
  columns: MatrixColumn[];
  deselectedIds: Set<string>;
  onToggle: (colId: string) => void;
  onSelectAll: () => void;
  onUnselectAll: () => void;
  onSelectMajor: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const selectedCols = columns.filter((c) => !deselectedIds.has(c.id));
  const allSelected = columns.length > 0 && selectedCols.length === columns.length;
  const majorSet = new Set(MAJOR_ECOSYSTEM_IDS as readonly string[]);
  const majorCols = columns.filter((c) => c.ecosystemId && majorSet.has(c.ecosystemId));
  const isMajorOnly =
    majorCols.length > 0 &&
    selectedCols.length === majorCols.length &&
    selectedCols.every((c) => c.ecosystemId && majorSet.has(c.ecosystemId));

  let buttonLabel = `${selectedCols.length} Ecosystems`;
  if (allSelected) {
    buttonLabel = `All Ecosystems (${columns.length})`;
  } else if (isMajorOnly) {
    buttonLabel = `Major US Banks (${majorCols.length})`;
  } else if (selectedCols.length === 1) {
    buttonLabel = selectedCols[0].shortTitle ?? selectedCols[0].title;
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Filter ecosystems"
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-default bg-surface px-3 py-2 text-sm text-foreground ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <span className="truncate">{buttonLabel}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 text-zinc-500 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-30 mt-1.5 w-full min-w-[260px] rounded-xl border border-border bg-card p-1.5 shadow-lg">
          <div className="space-y-0.5">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold hover:bg-muted/60">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => (allSelected ? onUnselectAll() : onSelectAll())}
                className="h-3.5 w-3.5 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-600 dark:accent-zinc-100"
              />
              <span>All Ecosystems</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold hover:bg-muted/60">
              <input
                type="checkbox"
                checked={isMajorOnly}
                onChange={() => (isMajorOnly ? onUnselectAll() : onSelectMajor())}
                className="h-3.5 w-3.5 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-600 dark:accent-zinc-100"
              />
              <span>Major US Banks</span>
            </label>
          </div>

          <div className="my-1 border-t border-border" />

          <div className="max-h-64 space-y-0.5 overflow-y-auto">
            {columns.map((col) => {
              const checked = !deselectedIds.has(col.id);
              return (
                <label
                  key={col.id}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-muted/60"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggle(col.id)}
                      className="h-3.5 w-3.5 shrink-0 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-600 dark:accent-zinc-100"
                    />
                    <IssuerLogo ecosystemId={col.ecosystemId} issuer={col.issuer} size="sm" />
                    <span className="truncate font-medium text-foreground">
                      {col.shortTitle ?? col.title}
                    </span>
                  </span>
                  {col.tpgValuationCpp != null && (
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {col.tpgValuationCpp}¢
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function TransferPartnersContent() {
  const isHydrated = useHydrated();
  const searchParams = useSearchParams();
  const urlParam = searchParams?.get("view") || searchParams?.get("tab");

  const {
    loading,
    activeWalletCards,
    transferPartners,
    transferEcosystems,
    ecosystemTransfers,
    cardTransfers,
    activeBonuses,
    upcomingBonuses,
    expiredBonuses,
    cardMap,
    cardDetailsMap,
    allCardsWithDetails,
    cardsWithDetails,
    partnerMap,
    walletByCardId,
    valuationsMap,
    addTransferPartner,
    upsertCardTransfer,
    deleteCardTransfer,
    restoreDefaultWalletCards,
    addTransferBonus,
    updateTransferBonus,
    deleteTransferBonus,
    seedSampleBonusesOnly,
  } = useTrackerData();

  // 3-way view toggle: transfer bonuses (default), wallet cards, all ecosystems
  const [viewMode, setViewMode] = React.useState<TransferPageViewMode>(() => {
    if (urlParam === "wallet_cards") return "wallet_cards";
    if (urlParam === "all_ecosystems") return "all_ecosystems";
    return "bonuses";
  });

  const handleViewChange = (mode: TransferPageViewMode) => {
    setViewMode(mode);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (mode === "bonuses") {
        url.searchParams.delete("view");
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("view", mode);
        url.searchParams.delete("tab");
      }
      window.history.replaceState(null, "", url.pathname + (url.search ? url.search : ""));
    }
  };

  // ─── Bonus Management State ─────────────────────────────────────────────────
  const [bonusWalletOnly, setBonusWalletOnly] = React.useState(true);
  const [bonusTab, setBonusTab] = React.useState<"active" | "past">("active");
  const [bonusDisplayMode, setBonusDisplayMode] = React.useState<"cards" | "table">("cards");
  const [bonusModalOpen, setBonusModalOpen] = React.useState(false);
  const [editingBonus, setEditingBonus] = React.useState<TransferBonus | null>(null);
  const [bonusToDelete, setBonusToDelete] = React.useState<TransferBonus | null>(null);
  const [linkToRemove, setLinkToRemove] = React.useState<{ id: string; cardName: string; partnerName: string } | null>(null);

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
    let opts: { value: string; label: string }[];
    if (selectedBonusCard && selectedBonusCard.transfers.length > 0) {
      opts = selectedBonusCard.transfers.map((t) => ({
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

    if (bonusPartnerId && !opts.some((o) => o.value === bonusPartnerId)) {
      const partner = transferPartners.find((p) => p.id === bonusPartnerId) ?? partnerMap.get(bonusPartnerId);
      if (partner) {
        opts.push({
          value: partner.id,
          label: `${partner.logoEmoji} ${partner.name}`,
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
    if (!bonusCardId || !bonusPartnerId) return;

    if (!bonusStartDate.trim() || !bonusEndDate.trim()) {
      setBonusDateError("Start date and end date are required.");
      return;
    }

    if (bonusEndDate < bonusStartDate) {
      setBonusDateError("End date cannot be earlier than start date.");
      return;
    }
    setBonusDateError(null);

    const payload = {
      cardId: bonusCardId,
      partnerId: bonusPartnerId,
      bonusPercent: Math.max(1, Number(bonusPercent) || 0),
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
  };

  const filterBonusList = React.useCallback(
    (list: TransferBonus[]) =>
      bonusWalletOnly ? list.filter((b) => walletByCardId.has(b.cardId)) : list,
    [walletByCardId, bonusWalletOnly]
  );

  const visibleActiveBonuses = filterBonusList(activeBonuses);
  const visibleUpcomingBonuses = filterBonusList(upcomingBonuses);
  const visibleExpiredBonuses = filterBonusList(expiredBonuses);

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
        className={cn("flex flex-col h-full", mode === "expired" && "opacity-80 hover:opacity-100 transition-opacity")}
      >
        <CardHeader className="pb-3 space-y-2">
          {/* Top Badges row with stable height */}
          <div className="flex items-center justify-between gap-2 h-6">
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

          {/* Partner Title with fixed height & truncation to avoid shifting layout */}
          <CardTitle className="flex items-center gap-2.5 text-base h-7">
            <PartnerLogo partner={partner} size="md" />
            <span className="truncate">{partner?.name ?? "Transfer Partner"}</span>
          </CardTitle>

          {/* Card info with fixed height & truncation */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground h-5">
            {card ? (
              <CardArtwork card={card} size="2xs" />
            ) : (
              <span>💳</span>
            )}
            <span className="truncate">
              {card ? `${card.name} (${card.pointsCurrencyName})` : "Card"}
            </span>
          </div>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col justify-between pt-0 space-y-3">
          <div className="space-y-2.5">
            {/* Effective Transfer Ratio */}
            <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-xs">
              <span className="text-muted-foreground">Effective Ratio</span>
              <span className="font-medium text-foreground">
                {formatRatio(baseRatio)} → {formatRatio(baseRatio, bonus.bonusPercent)}
              </span>
            </div>

            {/* Date Window */}
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {formatDate(bonus.startDate)} – {formatDate(bonus.endDate)}
              </span>
            </div>

            {/* Compact single-line metadata if notes exist */}
            {bonus.notes && (
              <p className="truncate text-xs text-muted-foreground" title={bonus.notes}>
                {bonus.notes}
              </p>
            )}
          </div>

          {/* Action Bar pinned to bottom with >=36px desktop / 44px touch targets */}
          <div className="mt-auto flex items-center justify-end gap-1.5 border-t border-border pt-3">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-11 md:h-9 min-h-9 px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
              onClick={() => openNewBonusModal(bonus)}
              title="Edit bonus"
            >
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Edit
            </Button>

            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-11 md:h-9 min-h-9 px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
              onClick={() => handleToggleBonusActive(bonus, mode !== "active")}
              title={mode === "active" ? "End promotion early" : "Reactivate promotion"}
            >
              {mode === "active" ? (
                <>
                  <Power className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
                  End
                </>
              ) : (
                <>
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5 text-emerald-500" />
                  Reactivate
                </>
              )}
            </Button>

            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-11 w-11 md:h-9 md:w-9 p-0 text-muted-foreground hover:bg-crimson/15 hover:text-red-500 dark:hover:text-red-400"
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

  // ─── Matrix State (Wallet Cards & All Ecosystems) ───────────────────────────
  const [typeFilter, setTypeFilter] = React.useState<"all" | PartnerType>("all");
  const [allianceFilter, setAllianceFilter] = React.useState("all");
  const [sharedOnly, setSharedOnly] = React.useState(false);
  const [search, setSearch] = React.useState("");

  const [deselectedEcosystemIds, setDeselectedEcosystemIds] = React.useState<Set<string>>(() => {
    const majorSet = new Set(MAJOR_ECOSYSTEM_IDS as readonly string[]);
    const initial = new Set<string>();
    for (const eco of getDefaultTransferEcosystems()) {
      if (!majorSet.has(eco.id)) {
        initial.add(`eco:${eco.id}`);
      }
    }
    return initial;
  });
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

  // Ecosystem detail dialog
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
  const transferByCardAndPartner = React.useMemo(() => {
    const map = new Map<string, CardTransfer>();
    for (const tr of cardTransfers) {
      if (tr.disabled) continue;
      map.set(`${tr.cardId}::${tr.partnerId}`, tr);
    }
    return map;
  }, [cardTransfers]);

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

  // Mode 1: Wallet Cards (Highest annual fee card for each ecosystem)
  const walletCardColumns = React.useMemo<MatrixColumn[]>(() => {
    const withTransfers = activeWalletCards.filter(({ card }) => card.transfers.length > 0);
    const eligible = withTransfers.length > 0 ? withTransfers : activeWalletCards;

    // Group cards by ecosystem and pick the card with the highest annual fee
    const groups = new Map<
      string,
      {
        highestCard: CreditCard;
        allCards: CreditCard[];
        ecoId?: string;
      }
    >();

    for (const { card } of eligible) {
      const ecoId =
        card.ecosystemId ||
        (card.pointsCurrency !== "hotel_points" &&
        card.pointsCurrency !== "airline_miles" &&
        card.pointsCurrency !== "cash_back"
          ? CURRENCY_TO_DEFAULT_ECOSYSTEM_ID[card.pointsCurrency]
          : undefined);

      const groupKey = ecoId ? `eco:${ecoId}` : `card:${card.id}`;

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
          ? (transferEcosystems.find((e) => e.id === ecoId) ?? getEcosystemById(ecoId))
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
          tpgValuationCpp: eco?.tpgValuationCpp ?? valuationsMap?.get(highestCard.pointsCurrency) ?? null,
          card: highestCard,
          cards: allCards,
          inWallet: true,
        };
      })
      .sort((a, b) => (b.card?.annualFee ?? 0) - (a.card?.annualFee ?? 0) || a.title.localeCompare(b.title));
  }, [activeWalletCards, transferEcosystems, valuationsMap]);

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

    const ecosystemIdsWithPartners = new Set<string>();
    for (const et of transferByEcoAndPartner.values()) {
      const partner = partnerMap.get(et.partnerId);
      if (!partner) continue;
      if (typeFilter !== "all" && partner.type !== typeFilter) continue;
      if (allianceFilter !== "all" && partner.alliance !== allianceFilter) continue;
      ecosystemIdsWithPartners.add(et.ecosystemId);
    }

    return ecosystems
      .filter((eco) => ecosystemIdsWithPartners.has(eco.id))
      .map((eco): MatrixColumn => {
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
  }, [transferEcosystems, activeWalletCards, transferByEcoAndPartner, partnerMap, typeFilter, allianceFilter]);

  const selectedColumns = React.useMemo(() => {
    if (viewMode === "all_ecosystems") {
      return allEcosystemColumns.filter((col) => !deselectedEcosystemIds.has(col.id));
    }
    return walletCardColumns.filter((col) => !deselectedCardIds.has(col.id));
  }, [allEcosystemColumns, deselectedCardIds, deselectedEcosystemIds, viewMode, walletCardColumns]);

  const showAllPartners = selectedColumns.length === 0;

  const toggleColumnSelection = (colId: string) => {
    const setter =
      viewMode === "all_ecosystems"
        ? setDeselectedEcosystemIds
        : setDeselectedCardIds;
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(colId)) next.delete(colId);
      else next.add(colId);
      return next;
    });
  };

  const selectMajorEcosystems = () => {
    const majorSet = new Set(MAJOR_ECOSYSTEM_IDS as readonly string[]);
    const toDeselect = new Set<string>();
    for (const col of allEcosystemColumns) {
      if (col.ecosystemId && !majorSet.has(col.ecosystemId)) {
        toDeselect.add(col.id);
      }
    }
    setDeselectedEcosystemIds(toDeselect);
  };

  const isAllSelected = walletCardColumns.length > 0 && selectedColumns.length === walletCardColumns.length;

  const selectAllColumns = () => {
    if (viewMode === "all_ecosystems") setDeselectedEcosystemIds(new Set());
    else setDeselectedCardIds(new Set());
  };

  const unselectAllColumns = () => {
    if (viewMode === "all_ecosystems") {
      setDeselectedEcosystemIds(new Set(allEcosystemColumns.map((c) => c.id)));
    } else {
      setDeselectedCardIds(new Set(walletCardColumns.map((c) => c.id)));
    }
  };

  const toggleSelectAll = () => {
    if (isAllSelected) {
      unselectAllColumns();
    } else {
      selectAllColumns();
    }
  };

  // ─── Cell Resolver ──────────────────────────────────────────────────────────
  const getTransferCellInfo = React.useCallback(
    (col: MatrixColumn, partner: TransferPartner) => {
      // 1. Single card column (wallet_cards mode)
      if (col.card) {
        let tr = transferByCardAndPartner.get(`${col.card.id}::${partner.id}`);
        if (!tr && col.cards && col.cards.length > 0) {
          for (const otherCard of col.cards) {
            tr = transferByCardAndPartner.get(`${otherCard.id}::${partner.id}`);
            if (tr) break;
          }
        }

        const bonus =
          bonusByCardAndPartner.get(`${col.card.id}::${partner.id}`) ??
          (col.ecosystemId ? bonusByEcoAndPartner.get(`${col.ecosystemId}::${partner.id}`) : undefined);

        if (!tr && col.ecosystemId) {
          const et = transferByEcoAndPartner.get(`${col.ecosystemId}::${partner.id}`);
          if (et) {
            return {
              isLinked: true,
              ratio: et.ratio,
              ratioDisplay: et.ratioDisplay,
              minTransfer: et.minTransfer,
              cardTierNote: et.cardTierNote,
              notes: et.notes,
              bonus,
              matchedCard: col.card,
            };
          }
        }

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

      // 2. Ecosystem transfer rates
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
        if (allianceFilter !== "all" && allianceFilter !== "none" && partner.alliance !== allianceFilter) return false;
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

  // ─── Matrix Modal Actions ───────────────────────────────────────────────────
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
      name: npName.trim(),
      program: npProgram.trim() || npName.trim(),
      type: npType,
      alliance: npAlliance.trim() || undefined,
      logoEmoji: npEmoji.trim() || "✈️",
    });

    if (npCardIds.size > 0) {
      const parsedRatio = parseFloat(npRatio);
      const ratio = Number.isFinite(parsedRatio) && parsedRatio > 0 ? parsedRatio : 1;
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
  };

  const handleCellClick = (col: MatrixColumn, partner: TransferPartner) => {
    const info = getTransferCellInfo(col, partner);

    if (col.card) {
      setEditCell({
        partner,
        cardId: col.card.id,
        cardName: col.card.name,
        pointsCurrency: col.card.pointsCurrency,
        existing: info.cardTransfer,
      });
      setEditRatio(info.cardTransfer ? String(info.cardTransfer.ratio) : "1");
      setEditMinTransfer(info.minTransfer ? String(info.minTransfer) : "");
      return;
    }

    setDetailCell({
      column: col,
      partner,
      ratio: info.ratio,
      ratioDisplay: info.ratioDisplay,
      minTransfer: info.minTransfer,
      cardTierNote: (info as { cardTierNote?: string }).cardTierNote,
      notes: (info as { notes?: string }).notes,
      bonus: info.bonus,
      cardTransfer: info.cardTransfer,
      matchedCard: info.matchedCard,
    });
  };

  const handleSaveCellRatio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCell) return;
    const r = parseFloat(editRatio);
    if (!Number.isFinite(r) || r <= 0) return;
    const mt = editMinTransfer.trim() ? parseInt(editMinTransfer, 10) : undefined;

    await upsertCardTransfer({
      cardId: editCell.cardId,
      partnerId: editCell.partner.id,
      pointsCurrency: editCell.pointsCurrency,
      ratio: r,
      minTransfer: Number.isFinite(mt) ? mt : undefined,
    });
    setEditCell(null);
  };

  const handleRemoveCellTransfer = () => {
    if (!editCell?.existing) return;
    setLinkToRemove({
      id: editCell.existing.id,
      cardName: editCell.cardName,
      partnerName: editCell.partner.name,
    });
  };

  const handleDeleteBonusConfirmed = async () => {
    if (!bonusToDelete) return;
    await deleteTransferBonus(bonusToDelete.id);
    setBonusToDelete(null);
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
            Transfer Partners
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {viewMode === "bonuses"
              ? "Track active transfer promotions, expiration countdowns, and historical bonus rates."
              : "Compare airline, hotel & rail transfer partners, live ratios, active bonuses, and shared currency overlaps."}
          </p>
        </div>

        {/* View-specific action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {viewMode === "bonuses" ? (
            <>
              <Button
                size="sm"
                variant={bonusWalletOnly ? "subtle" : "outline"}
                onClick={() => setBonusWalletOnly((v) => !v)}
                title={bonusWalletOnly ? "Click to show all bonuses" : "Click to show only cards in wallet"}
                className="w-48 justify-center whitespace-nowrap"
              >
                {bonusWalletOnly ? "Showing: My wallet only" : "Showing: All bonuses"}
              </Button>
              <Button size="sm" onClick={() => openNewBonusModal()}>
                <Plus className="h-4 w-4" />
                Log Transfer Bonus
              </Button>
            </>
          ) : (
            <>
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
            </>
          )}
        </div>
      </div>

      {/* 3-Way Top Toggle: Transfer Bonuses | Wallet Cards | All Ecosystems */}
      <div className="flex items-center">
        <div className="inline-flex w-full sm:w-auto items-center justify-between sm:justify-start rounded-lg border border-border bg-muted/40 p-1">
          <button
            type="button"
            onClick={() => handleViewChange("bonuses")}
            className={cn(
              "flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors",
              viewMode === "bonuses"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>Transfer Bonuses</span>
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[11px]">
              {activeBonuses.length}
            </Badge>
          </button>
          <button
            type="button"
            onClick={() => handleViewChange("wallet_cards")}
            className={cn(
              "flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors",
              viewMode === "wallet_cards"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <CreditCardIcon className="h-3.5 w-3.5" />
            <span>Transfer Partners</span>
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[11px]">
              {walletCardColumns.length}
            </Badge>
          </button>
          <button
            type="button"
            onClick={() => handleViewChange("all_ecosystems")}
            className={cn(
              "flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors",
              viewMode === "all_ecosystems"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>All Ecosystems</span>
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[11px]">
              {allEcosystemColumns.length}
            </Badge>
          </button>
        </div>
      </div>

      {/* ─── TAB 1: TRANSFER BONUSES ─────────────────────────────────────────── */}
      {viewMode === "bonuses" && (
        <div className="space-y-5">
          {/* Active | Past Segmented Switcher + Cards | Table View Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Bonus status filter"
              className="inline-flex items-center rounded-lg border border-default bg-subtle p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={bonusTab === "active"}
                onClick={() => setBonusTab("active")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  bonusTab === "active"
                    ? "border-border-strong bg-elevated font-semibold text-foreground shadow-xs"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <span>Active</span>
                <Badge variant="success" className="px-1.5 py-0 text-[11px]">
                  {visibleActiveBonuses.length + visibleUpcomingBonuses.length}
                </Badge>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={bonusTab === "past"}
                onClick={() => setBonusTab("past")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  bonusTab === "past"
                    ? "border-border-strong bg-elevated font-semibold text-foreground shadow-xs"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <span>Past</span>
                <Badge variant="secondary" className="px-1.5 py-0 text-[11px]">
                  {visibleExpiredBonuses.length}
                </Badge>
              </button>
            </div>

            <div
              role="group"
              aria-label="Bonus display layout"
              className="inline-flex items-center rounded-lg border border-default bg-subtle p-1"
            >
              <button
                type="button"
                aria-pressed={bonusDisplayMode === "cards"}
                onClick={() => setBonusDisplayMode("cards")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  bonusDisplayMode === "cards"
                    ? "border-border-strong bg-elevated font-semibold text-foreground shadow-xs"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>Cards</span>
              </button>
              <button
                type="button"
                aria-pressed={bonusDisplayMode === "table"}
                onClick={() => setBonusDisplayMode("table")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  bonusDisplayMode === "table"
                    ? "border-border-strong bg-elevated font-semibold text-foreground shadow-xs"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                <Table2 className="h-3.5 w-3.5" />
                <span>Table</span>
              </button>
            </div>
          </div>

          {bonusTab === "active" ? (
            bonusDisplayMode === "cards" ? (
              <section className="space-y-4">
                {visibleActiveBonuses.length === 0 && visibleUpcomingBonuses.length === 0 ? (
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
                            Show All {activeBonuses.length} Bonuses
                          </Button>
                        )}
                        <Button
                          variant={bonusWalletOnly && activeBonuses.length > 0 ? "outline" : "default"}
                          onClick={() => openNewBonusModal()}
                        >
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
                  <>
                    {visibleActiveBonuses.length > 0 && (
                      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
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
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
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
                onToggleActive={handleToggleBonusActive}
                onDelete={(id) => {
                  const b =
                    activeBonuses.find((item) => item.id === id) ??
                    upcomingBonuses.find((item) => item.id === id) ??
                    expiredBonuses.find((item) => item.id === id);
                  if (b) setBonusToDelete(b);
                  else void deleteTransferBonus(id);
                }}
              />
            )
          ) : bonusDisplayMode === "cards" ? (
            visibleExpiredBonuses.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title="No past bonuses yet"
                description="Ended or expired transfer bonuses appear here for reference."
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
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
              onToggleActive={handleToggleBonusActive}
              onDelete={(id) => {
                const b =
                  expiredBonuses.find((item) => item.id === id) ??
                  activeBonuses.find((item) => item.id === id);
                if (b) setBonusToDelete(b);
                else void deleteTransferBonus(id);
              }}
            />
          )}
        </div>
      )}

      {/* ─── TAB 2 & 3: WALLET CARDS & ALL ECOSYSTEMS (MATRIX) ───────────────── */}
      {viewMode !== "bonuses" && (
        <>
          {/* Controls */}
          <Card>
            <CardContent className="p-4 space-y-4">
              {/* Column Selection Filter Pills (Wallet Cards only) */}
              {viewMode === "wallet_cards" && (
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
                          mode={viewMode}
                        />
                      ))}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={toggleSelectAll}
                      >
                        {isAllSelected ? "Unselect All" : "Select All"}
                      </Button>
                      {!isAllSelected && selectedColumns.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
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
              )}

              {/* Search and Filters */}
              <div
                className={cn(
                  "grid gap-3",
                  viewMode === "all_ecosystems" ? "sm:grid-cols-2 lg:grid-cols-5" : "sm:grid-cols-4"
                )}
              >
                <div
                  className={cn(
                    "relative",
                    viewMode === "all_ecosystems" ? "sm:col-span-2 lg:col-span-2" : "sm:col-span-2"
                  )}
                >
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search partner, loyalty program, or alliance..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                {viewMode === "all_ecosystems" && (
                  <EcosystemMultiSelect
                    columns={allEcosystemColumns}
                    deselectedIds={deselectedEcosystemIds}
                    onToggle={toggleColumnSelection}
                    onSelectAll={selectAllColumns}
                    onUnselectAll={unselectAllColumns}
                    onSelectMajor={selectMajorEcosystems}
                  />
                )}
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
                      : `Comparing ratios across ${selectedColumns.length} major transfer ecosystems.`}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <div className="max-h-[72vh] overflow-auto">
              <table className="w-full border-collapse text-sm">
                <thead className="sticky top-0 z-20">
                  <tr className="border-y border-border bg-elevated text-left text-xs text-muted-foreground">
                    <th className="sticky left-0 top-0 z-30 bg-elevated px-4 py-3 min-w-[220px] font-medium text-xs text-muted-foreground">
                      Transfer Partner
                    </th>
                    {selectedColumns.map((col) => (
                      <th
                        key={col.id}
                        className="bg-elevated px-3 py-3 text-center min-w-[140px] font-normal normal-case"
                      >
                        <div className="flex flex-col items-center justify-center gap-1">
                          {viewMode === "wallet_cards" && col.card ? (
                            <CardArtwork card={col.card} size="xs" />
                          ) : (
                            <IssuerLogo ecosystemId={col.ecosystemId} issuer={col.issuer} size="md" />
                          )}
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
                              ? "bg-[#ecfdf5] hover:bg-[#d1fae5] dark:bg-[#10231c] dark:hover:bg-[#152e25]"
                              : "bg-surface hover:bg-hover"
                          )}
                        >
                          {/* Sticky Partner Column with matching opaque background */}
                          <td
                            className={cn(
                              "sticky left-0 z-10 px-4 py-2.5 transition-colors",
                              isShared
                                ? "bg-[#ecfdf5] group-hover:bg-[#d1fae5] dark:bg-[#10231c] dark:group-hover:bg-[#152e25]"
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
                                    <Badge
                                      variant="secondary"
                                      className="px-1.5 py-0 text-[11px]"
                                    >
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

                          {/* Dynamic Columns */}
                          {selectedColumns.map((col) => {
                            const cell = getTransferCellInfo(col, partner);
                            const bonusDaysLeft = cell.bonus
                              ? daysUntil(cell.bonus.endDate)
                              : null;

                            return (
                              <td key={col.id} className="px-2 py-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleCellClick(col, partner)}
                                  title={
                                    cell.bonus
                                      ? `+${cell.bonus.bonusPercent}% bonus expires ${formatDate(cell.bonus.endDate)} (${bonusDaysLeft === 0 ? "Ends today" : `${bonusDaysLeft}d left`})`
                                      : undefined
                                  }
                                  className={cn(
                                    "inline-flex flex-col items-center justify-center rounded-md px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    cell.isLinked
                                      ? "bg-emerald/12 text-emerald-800 hover:bg-emerald/20 dark:text-emerald-200 dark:hover:bg-emerald/25"
                                      : "text-muted-foreground/70 hover:bg-hover hover:text-foreground"
                                  )}
                                >
                                  {cell.isLinked ? (
                                    cell.bonus ? (
                                      <>
                                        <span className="inline-flex items-center gap-1 font-medium">
                                          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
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
        </>
      )}

      {/* ─── MODALS ───────────────────────────────────────────────────────────── */}

      {/* Add / Edit Bonus Modal */}
      <Dialog open={bonusModalOpen} onOpenChange={setBonusModalOpen}>
        <DialogContent className="relative">
          <DialogClose onClose={() => setBonusModalOpen(false)} />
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
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Transfer Partner
              </label>
              <Select
                options={bonusPartnerOptions}
                value={bonusPartnerId}
                onChange={(e) => setBonusPartnerId(e.target.value)}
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
                  value={bonusStartDate}
                  onChange={(e) => {
                    setBonusStartDate(e.target.value);
                    if (bonusDateError) setBonusDateError(null);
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
                  value={bonusEndDate}
                  onChange={(e) => {
                    setBonusEndDate(e.target.value);
                    if (bonusDateError) setBonusDateError(null);
                  }}
                />
              </div>
            </div>

            {bonusDateError && (
              <p className="text-xs font-medium text-destructive">{bonusDateError}</p>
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
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Notes (optional)
              </label>
              <Input
                placeholder="e.g., Targeted offer, minimum 1,000 points..."
                value={bonusNotes}
                onChange={(e) => setBonusNotes(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={bonusIsActive}
                onChange={(e) => setBonusIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              <span>Promotion is active</span>
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBonusModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">{editingBonus ? "Save Changes" : "Add Bonus"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Ecosystem Detail Dialog (When clicking cells in ecosystem mode) */}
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
                <span className="font-bold text-base">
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
                  <span>{detailCell.minTransfer.toLocaleString()} points</span>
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
                <div className="font-medium">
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

      {/* Delete Promotion Confirmation Warning Dialog */}
      <Dialog open={bonusToDelete !== null} onOpenChange={(open) => !open && setBonusToDelete(null)}>
        <DialogContent className="relative max-w-md">
          <DialogClose onClose={() => setBonusToDelete(null)} />
          <DialogHeader>
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              <DialogTitle className="text-base font-semibold text-destructive">
                Delete Transfer Promotion
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-muted-foreground pt-1">
              Are you sure you want to delete this promotional transfer bonus? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {bonusToDelete && (() => {
            const card = cardDetailsMap.get(bonusToDelete.cardId);
            const partner = partnerMap.get(bonusToDelete.partnerId);
            return (
              <div className="space-y-3 py-1 text-sm">
                <div className="rounded-lg border border-border bg-muted/40 p-3 space-y-1.5">
                  <div className="flex items-center gap-2 font-medium">
                    <PartnerLogo partner={partner} size="sm" />
                    <span>{partner?.name ?? "Transfer Partner"}</span>
                    <Badge variant="success" className="text-[11px] font-bold ml-auto">
                      +{bonusToDelete.bonusPercent}% Bonus
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-2">
                    <span>Card:</span>
                    <span className="font-medium text-foreground">{card?.name ?? "Card"}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Window: {formatDate(bonusToDelete.startDate)} – {formatDate(bonusToDelete.endDate)}
                  </div>
                </div>

                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <p className="font-medium">
                    Warning: This promotion will be permanently removed from your bonus tracker and partner matrix.
                  </p>
                </div>
              </div>
            );
          })()}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setBonusToDelete(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteBonusConfirmed}
            >
              Delete Promotion
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Transfer Link Confirmation Warning Dialog */}
      <Dialog open={linkToRemove !== null} onOpenChange={(open) => !open && setLinkToRemove(null)}>
        <DialogContent className="relative max-w-md">
          <DialogClose onClose={() => setLinkToRemove(null)} />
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
            <Button type="button" variant="outline" onClick={() => setLinkToRemove(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                if (linkToRemove) {
                  await deleteCardTransfer(linkToRemove.id);
                  setLinkToRemove(null);
                  setEditCell(null);
                }
              }}
            >
              Remove Link
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function TransferPartnersPage() {
  return (
    <React.Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-muted" />}>
      <TransferPartnersContent />
    </React.Suspense>
  );
}
