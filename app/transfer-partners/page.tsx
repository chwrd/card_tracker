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
import { cn, formatRatio } from "@/lib/utils";
import type { CardTransfer, PartnerType, PointsCurrency, TransferPartner } from "@/lib/types";
import { ArrowRightLeft, Check, Plus, Search, Sparkles, Layers } from "lucide-react";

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
    addTransferPartner,
    upsertCardTransfer,
    deleteCardTransfer,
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

  // Fast lookup: cardId + partnerId -> CardTransfer
  const transferByCardAndPartner = React.useMemo(() => {
    const map = new Map<string, CardTransfer>();
    for (const tr of cardTransfers) {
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
    const map = new Map<string, number>();
    for (const b of activeBonuses) {
      const key = `${b.cardId}::${b.partnerId}`;
      const prev = map.get(key) ?? 0;
      if (b.bonusPercent > prev) map.set(key, b.bonusPercent);
    }
    return map;
  }, [activeBonuses]);

  const rows = React.useMemo(() => {
    const q = search.trim().toLowerCase();

    return transferPartners
      .map((partner) => {
        let matchCount = 0;
        let walletMatchCount = 0;

        for (const { card } of walletColumns) {
          if (transferByCardAndPartner.has(`${card.id}::${partner.id}`)) {
            matchCount++;
            walletMatchCount++;
          }
        }

        return { partner, matchCount, walletMatchCount };
      })
      .filter(({ partner, matchCount }) => {
        if (typeFilter !== "all" && partner.type !== typeFilter) return false;
        if (allianceFilter !== "all" && partner.alliance !== allianceFilter) return false;
        if (sharedOnly && matchCount < 2) return false;
        if (!q) return true;
        return (
          partner.name.toLowerCase().includes(q) ||
          partner.program.toLowerCase().includes(q) ||
          (partner.alliance?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.partner.type !== b.partner.type) {
          return a.partner.type === "airline" ? -1 : 1;
        }
        if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
        return a.partner.name.localeCompare(b.partner.name);
      });
  }, [
    allianceFilter,
    search,
    sharedOnly,
    transferByCardAndPartner,
    transferPartners,
    typeFilter,
    walletColumns,
  ]);

  const sharedPartnersCount = React.useMemo(
    () => rows.filter((r) => r.matchCount >= 2).length,
    [rows]
  );

  const handleAddPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!npName.trim()) return;
    await addTransferPartner({
      name: npName,
      program: npProgram,
      type: npType,
      alliance: npAlliance || undefined,
      logoEmoji: npEmoji,
    });
    setNpName("");
    setNpProgram("");
    setNpAlliance("");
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
          <Button size="sm" onClick={() => setAddPartnerOpen(true)}>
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
            <div className="text-xs font-medium text-muted-foreground">
              Showing transferable wallet cards ({walletColumns.length})
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={sharedOnly ? "default" : "outline"}
                onClick={() => setSharedOnly((v) => !v)}
              >
                <Layers className="h-3.5 w-3.5" />
                Shared Only ({sharedPartnersCount})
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
              options={[
                { value: "all", label: "Airlines & Hotels" },
                { value: "airline", label: "Airlines Only" },
                { value: "hotel", label: "Hotels Only" },
              ]}
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "all" | PartnerType)}
            />
            <Select
              options={[
                { value: "all", label: "All Alliances" },
                { value: "Star Alliance", label: "Star Alliance" },
                { value: "Oneworld", label: "Oneworld" },
                { value: "SkyTeam", label: "SkyTeam" },
              ]}
              value={allianceFilter}
              onChange={(e) => setAllianceFilter(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Matrix Table */}
      {walletColumns.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <ArrowRightLeft className="mx-auto h-8 w-8 text-muted-foreground" />
            <h3 className="mt-3 text-base font-semibold">No cards in wallet yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Add cards to your wallet to compare their shared transfer partners side-by-side.
            </p>
            <Link href="/cards" className="mt-4 inline-block">
              <Button size="sm">Add Cards</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  Showing {rows.length} Transfer Partners
                </CardTitle>
                <CardDescription>
                  Shared partners (2+ matches) are highlighted. Click any cell to edit ratio or link/unlink.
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
                  <th className="px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Overlap
                  </th>

                  {walletColumns.map(({ card }) => (
                        <th
                          key={card.id}
                          className="min-w-[124px] px-3 py-3 text-center text-xs font-semibold"
                        >
                          <Link
                            href={`/cards/${card.id}`}
                            className="flex flex-col items-center gap-1 hover:underline"
                          >
                            <span>{card.iconEmoji}</span>
                            <span className="line-clamp-2 max-w-[120px] leading-tight">
                              {card.name}
                            </span>
                          </Link>
                        </th>
                      ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {rows.map(({ partner, matchCount }) => {
                  const isShared = matchCount >= 2;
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
                          <span className="text-lg leading-none">{partner.logoEmoji}</span>
                          <div className="min-w-0">
                            <div className="font-medium leading-tight">{partner.name}</div>
                            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span className="capitalize">{partner.type}</span>
                              <span>•</span>
                              <span className="truncate">{partner.program}</span>
                              {partner.alliance && (
                                <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                                  {partner.alliance}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-2.5 text-center">
                        {isShared ? (
                          <Badge variant="default" className="font-mono text-[11px]">
                            {matchCount}x shared
                          </Badge>
                        ) : matchCount === 1 ? (
                          <span className="text-xs text-muted-foreground">1</span>
                        ) : (
                          <span className="text-xs text-muted-foreground/50">0</span>
                        )}
                      </td>

                      {walletColumns.map(({ card }) => {
                            const tr = transferByCardAndPartner.get(`${card.id}::${partner.id}`);
                            const bonusPct =
                              bonusByCardAndPartner.get(`${card.id}::${partner.id}`) ?? 0;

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
                                    <>
                                      <span className="inline-flex items-center gap-1 font-mono font-semibold">
                                        <Check className="h-3 w-3" />
                                        {formatRatio(tr.ratio)}
                                      </span>
                                      {bonusPct > 0 && (
                                        <span className="mt-0.5 rounded bg-emerald-600 px-1 text-[10px] font-bold text-white">
                                          +{bonusPct}%
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    <span>—</span>
                                  )}
                                </button>
                              </td>
                            );
                          })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Edit Transfer Cell Modal */}
      <Dialog open={editCell !== null} onOpenChange={(open) => !open && setEditCell(null)}>
        <DialogContent className="relative">
          <DialogClose onClose={() => setEditCell(null)} />
          <DialogHeader>
            <DialogTitle>
              {editCell?.existing ? "Edit Transfer Ratio" : "Link Transfer Partner"}
            </DialogTitle>
            <DialogDescription>
              {editCell?.cardName} → {editCell?.partner.logoEmoji} {editCell?.partner.name}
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
                  step="0.05"
                  min="0.1"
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
                  ]}
                  value={npType}
                  onChange={(e) => {
                    const t = e.target.value as PartnerType;
                    setNpType(t);
                    setNpEmoji(t === "airline" ? "✈️" : "🏨");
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

