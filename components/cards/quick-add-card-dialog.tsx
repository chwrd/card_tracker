"use client";

import * as React from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CardArtwork } from "@/components/cards/card-artwork";
import { CustomCardDialog } from "@/components/cards/custom-card-dialog";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import {
  formatCurrency,
  getIssuerLabel,
  toISODateString,
} from "@/lib/utils";
import type {
  CardIssuer,
  CardWithDetails,
  CreditCard,
  PointsCurrency,
  SpendCategory,
  BenefitResetPeriod,
  UserCard,
} from "@/lib/types";
import {
  Check,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";

export interface QuickAddCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cards?: CardWithDetails[];
  walletByCardId?: Map<string, UserCard>;
  onAddExistingCard?: (cardId: string, renewalDate?: string, notes?: string) => Promise<void>;
  onCreateCustomCard?: (input: {
    name: string;
    issuer: CardIssuer;
    network: CreditCard["network"];
    pointsCurrency: PointsCurrency;
    pointsCurrencyName: string;
    annualFee: number;
    color: string;
    iconEmoji: string;
    addToWallet: boolean;
    renewalDate?: string;
    earnRates?: {
      category: SpendCategory;
      categoryLabel: string;
      multiplier: number;
      capAmount?: number;
      capPeriod?: "monthly" | "quarterly" | "annual";
    }[];
    benefits?: {
      name: string;
      description: string;
      type: "credit" | "perk" | "insurance" | "access";
      annualValue: number;
      resetPeriod: BenefitResetPeriod;
      resetDate: string;
    }[];
  }) => Promise<string>;
}

interface IssuerChip {
  id: string;
  label: string;
}

const ISSUER_CHIPS: IssuerChip[] = [
  { id: "all", label: "All Issuers" },
  { id: "chase", label: "Chase" },
  { id: "amex", label: "Amex" },
  { id: "capital_one", label: "Capital One" },
  { id: "citi", label: "Citi" },
  { id: "bilt", label: "Bilt" },
  { id: "us_bank", label: "U.S. Bank" },
  { id: "wells_fargo", label: "Wells Fargo" },
  { id: "barclays", label: "Barclays" },
  { id: "bank_of_america", label: "Bank of America" },
  { id: "discover", label: "Discover" },
  { id: "custom", label: "Custom Cards" },
];

export function QuickAddCardDialog({
  open,
  onOpenChange,
  cards: propCards,
  walletByCardId: propWalletByCardId,
  onAddExistingCard: propOnAddExistingCard,
  onCreateCustomCard,
}: QuickAddCardDialogProps) {
  const isHydrated = useHydrated();
  const trackerData = useTrackerData();

  // Resolved sources (props fallback to tracker context)
  const catalogCards = propCards || trackerData.allCardsWithDetails;
  const walletMap = propWalletByCardId || trackerData.walletByCardId;
  const addExistingFn = propOnAddExistingCard || trackerData.addCardToWallet;

  // Filter & Search states
  const [search, setSearch] = React.useState("");
  const [selectedIssuer, setSelectedIssuer] = React.useState<string>("all");
  const [renewalDate, setRenewalDate] = React.useState(() => toISODateString(new Date()));
  const [customDialogOpen, setCustomDialogOpen] = React.useState(false);
  const [addingCardId, setAddingCardId] = React.useState<string | null>(null);

  // Filtered and sorted card list
  const filteredCards = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogCards
      .filter((card) => {
        // Issuer chip filter
        if (selectedIssuer === "custom") {
          if (!card.isCustom) return false;
        } else if (selectedIssuer !== "all" && card.issuer !== selectedIssuer) {
          return false;
        }

        // Search text filter
        if (!q) return true;
        return (
          card.name.toLowerCase().includes(q) ||
          getIssuerLabel(card.issuer).toLowerCase().includes(q) ||
          (card.pointsCurrencyName && card.pointsCurrencyName.toLowerCase().includes(q)) ||
          (card.network && card.network.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const aOwned = walletMap.has(a.id) ? 1 : 0;
        const bOwned = walletMap.has(b.id) ? 1 : 0;
        // Unowned cards first to make adding swift
        if (aOwned !== bOwned) return aOwned - bOwned;
        return a.name.localeCompare(b.name);
      });
  }, [catalogCards, search, selectedIssuer, walletMap]);

  // Handle adding card to wallet with feedback
  const handleAddCard = async (cardId: string) => {
    try {
      setAddingCardId(cardId);
      await addExistingFn(cardId, renewalDate);
    } finally {
      setAddingCardId(null);
    }
  };

  if (!isHydrated) {
    return null;
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange} className="max-w-3xl">
        <DialogContent className="relative max-h-[88vh] overflow-hidden p-0 flex flex-col">
          <DialogClose onClose={() => onOpenChange(false)} />

          {/* Dialog Header */}
          <div className="border-b border-border p-4 sm:p-6 pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <DialogHeader className="mb-0 space-y-1">
                  <DialogTitle className="text-xl font-bold">Add Card to Wallet</DialogTitle>
                  <DialogDescription>
                    Search across {catalogCards.length} curated credit cards or create your own custom card.
                  </DialogDescription>
                </DialogHeader>
              </div>

              {/* Action to launch CustomCardDialog */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCustomDialogOpen(true)}
                className="shrink-0 gap-1.5 border-dashed border-zinc-300 text-zinc-800 hover:bg-zinc-100 hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800 self-start sm:self-auto"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>+ Custom Card</span>
              </Button>
            </div>

            {/* Search Input Bar */}
            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by card name, issuer, or rewards currency..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-9 h-10 text-sm font-medium"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Issuer Filter Chips */}
            <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 pt-0.5 text-xs no-scrollbar">
              {ISSUER_CHIPS.map((chip) => {
                const isSelected = selectedIssuer === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setSelectedIssuer(chip.id)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      isSelected
                        ? "bg-zinc-200 text-zinc-900 font-semibold shadow-xs border border-zinc-300 dark:bg-zinc-100 dark:text-zinc-900 dark:border-transparent"
                        : "bg-zinc-100/80 text-muted-foreground hover:bg-zinc-100 hover:text-foreground border border-border/60 dark:bg-muted/70 dark:border-transparent"
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Renewal Date Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/30 px-4 py-2 sm:px-6 text-xs">
            <span className="text-muted-foreground">
              Last Annual Payment / Card Open Date (for added cards):
            </span>
            <Input
              type="date"
              value={renewalDate}
              onChange={(e) => setRenewalDate(e.target.value)}
              className="h-8 w-auto text-xs font-medium"
            />
          </div>

          {/* Card List Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-2.5">
            {filteredCards.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Search className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-sm font-semibold">No matching cards found</h3>
                <p className="mt-1 text-xs text-muted-foreground max-w-sm">
                  {search
                    ? `No cards found matching "${search}". You can add it as a new custom card.`
                    : "No cards match the selected issuer filter."}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCustomDialogOpen(true)}
                  className="mt-4 gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Create Custom Card
                </Button>
              </div>
            ) : (
              filteredCards.map((card) => {
                const inWallet = walletMap.has(card.id);
                const isAdding = addingCardId === card.id;

                // Extract key highlights
                const topEarnRates = (card.earnRates || [])
                  .filter((r) => r.category !== "other" && r.multiplier > 1)
                  .sort((a, b) => b.multiplier - a.multiplier)
                  .slice(0, 2);

                const creditCount = (card.benefits || []).filter(
                  (b) => b.type === "credit"
                ).length;

                return (
                  <div
                    key={card.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border p-3.5 transition-all hover:border-border/80 hover:bg-muted/30"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="shrink-0">
                        <CardArtwork card={card} size="sm" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm truncate">{card.name}</span>
                          {card.isCustom && (
                            <Badge variant="outline" className="text-[11px] px-1.5 py-0">
                              Custom
                            </Badge>
                          )}
                        </div>

                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                          <span>{getIssuerLabel(card.issuer)}</span>
                          <span>•</span>
                          <span>{card.pointsCurrencyName}</span>
                          <span>•</span>
                          <span className="font-medium text-foreground">
                            {card.annualFee === 0 ? "No AF" : `${formatCurrency(card.annualFee)}/yr`}
                          </span>
                        </div>

                        {/* Badges / Highlights */}
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {topEarnRates.map((rate) => (
                            <span
                              key={rate.id}
                              className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
                            >
                              {rate.multiplier}x {rate.categoryLabel}
                            </span>
                          ))}
                          {creditCount > 0 && (
                            <span className="inline-flex items-center rounded bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                              {creditCount} {creditCount === 1 ? "credit" : "credits"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Button */}
                    <div className="sm:self-center shrink-0 flex items-center justify-end">
                      {inWallet ? (
                        <Badge variant="success" className="gap-1 px-2.5 py-1 text-xs">
                          <Check className="h-3.5 w-3.5" />
                          In Wallet
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          variant="subtle"
                          onClick={() => handleAddCard(card.id)}
                          disabled={isAdding}
                          className="gap-1.5"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {isAdding ? "Adding..." : "Add to Wallet"}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Embedded CustomCardDialog for adding unlisted cards */}
      <CustomCardDialog
        open={customDialogOpen}
        onOpenChange={setCustomDialogOpen}
        onCreateCustomCard={onCreateCustomCard}
        defaultRenewalDate={renewalDate}
      />
    </>
  );
}
