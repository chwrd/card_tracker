"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Plus, Loader2, ExternalLink, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CardArtwork } from "@/components/cards/card-artwork";
import { CustomCardDialog } from "@/components/cards/custom-card-dialog";
import { CardFilterBar, filterCards } from "@/components/cards/card-filter-bar";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { getCardIssuerDisplayLabel } from "@/lib/input-validation";
import {
  cn,
  formatCurrency,
  getTotalCatalogCardCount,
  isCuratedCatalogCard,
} from "@/lib/utils";
import type { CardWithDetails } from "@/lib/types";

export const OPEN_CARD_SEARCH_EVENT = "howcard:open-card-search";

export function openCardSearchDialog() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_CARD_SEARCH_EVENT));
  }
}

function formatSearchEarnLabel(label: string): string {
  return label
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s+via\s+.+$/i, "")
    .trim();
}

export interface CardSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCardAdded?: (card: CardWithDetails) => void;
  onCardSelect?: (card: CardWithDetails) => void;
  title?: string;
  description?: string;
}

export function CardSearchDialog({
  open,
  onOpenChange,
  onCardAdded,
  onCardSelect,
  title = "Search Credit Cards Catalog",
}: CardSearchDialogProps) {
  const {
    allCardsWithDetails,
    walletByCardId,
    addCardToWallet,
    createCustomCard,
    loading,
  } = useTrackerData();

  const [search, setSearch] = React.useState("");
  const [issuer, setIssuer] = React.useState("all");
  const [feeTier, setFeeTier] = React.useState("all");
  const [addingCardId, setAddingCardId] = React.useState<string | null>(null);
  const [customDialogOpen, setCustomDialogOpen] = React.useState(false);

  // Reset local search filters whenever modal opens or closes
  const handleResetFilters = React.useCallback(() => {
    setSearch("");
    setIssuer("all");
    setFeeTier("all");
  }, []);

  const totalCatalogCards = getTotalCatalogCardCount(allCardsWithDetails);

  const filteredCards = React.useMemo(() => {
    if (!open) return [];
    return filterCards(allCardsWithDetails, { search, issuer, feeTier });
  }, [allCardsWithDetails, feeTier, issuer, open, search]);

  const handleAddCard = async (card: CardWithDetails, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (addingCardId || walletByCardId.has(card.id)) return;

    try {
      setAddingCardId(card.id);
      await addCardToWallet(card.id);
      if (onCardAdded) {
        onCardAdded(card);
      }
    } catch (err) {
      console.error("Failed to add card to wallet:", err);
    } finally {
      setAddingCardId(null);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange} className="max-w-3xl">
        <DialogContent className="relative flex max-h-[85vh] flex-col p-4 sm:p-6">
          <DialogClose onClose={() => onOpenChange(false)} />

          <DialogHeader className="pr-8 flex-col sm:flex-row sm:items-center sm:justify-between gap-3 space-y-0">
            <DialogTitle className="text-xl font-bold tracking-tight">{title}</DialogTitle>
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
          </DialogHeader>

        {/* Embedded Filter Bar */}
        <div className="mt-2">
          <CardFilterBar
            search={search}
            onSearchChange={setSearch}
            issuer={issuer}
            onIssuerChange={setIssuer}
            feeTier={feeTier}
            onFeeTierChange={setFeeTier}
            totalCards={totalCatalogCards}
            filteredCount={filteredCards.length}
            onReset={handleResetFilters}
            compact
          />
        </div>

        {/* Card Results Container */}
        <div className="mt-4 flex-1 overflow-y-auto space-y-2.5 pr-1 sm:max-h-[52dvh]">
          {loading ? (
            <div className="space-y-3 py-6 text-center">
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Loading catalog cards...</span>
              </div>
            </div>
          ) : filteredCards.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center">
              <p className="text-sm font-semibold text-foreground">No matching cards found</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try different keywords, reset your filters, or create your own custom card.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetFilters}
                >
                  Clear All Filters
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setCustomDialogOpen(true)}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>+ Custom Card</span>
                </Button>
              </div>
            </div>
          ) : (
            filteredCards.map((card) => {
              const isInWallet = walletByCardId.has(card.id);
              const isAdding = addingCardId === card.id;

              const topEarnRates = card.earnRates
                .filter((r) => r.multiplier > 1)
                .slice()
                .sort((a, b) => b.multiplier - a.multiplier)
                .slice(0, 3);

              return (
                <div
                  key={card.id}
                  onClick={() => onCardSelect?.(card)}
                  className={cn(
                    "group relative flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 rounded-xl border border-default bg-surface p-3.5 transition-all hover:border-border-strong hover:shadow-sm",
                    isInWallet && "border-emerald/30 bg-emerald/8"
                  )}
                >
                  {/* Left: Card Identification */}
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div className="shrink-0">
                      <CardArtwork card={card} size="sm" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {getCardIssuerDisplayLabel(card)}
                        </span>
                        <span className="rounded bg-elevated px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-foreground">
                          {card.network}
                        </span>
                        {!isCuratedCatalogCard(card) && (
                          <Badge variant="secondary" className="text-[10px]">
                            Rates Only
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/cards/${card.id}`}
                          prefetch={false}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenChange(false);
                          }}
                          className="truncate text-sm font-semibold text-foreground hover:underline"
                        >
                          {card.name}
                        </Link>
                        <Link
                          href={`/cards/${card.id}`}
                          prefetch={false}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenChange(false);
                          }}
                          className="hidden sm:inline-flex text-muted-foreground hover:text-foreground shrink-0 opacity-60 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm transition-opacity"
                          title="View Card Details"
                          aria-label={`View ${card.name} details`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                          <span aria-hidden="true">&bull;</span>
                          <span className="font-medium text-foreground">
                            {card.annualFee === 0 ? "No Annual Fee" : `${formatCurrency(card.annualFee)}/yr`}
                          </span>
                        </span>
                      </div>

                      {/* Top Earn Rates */}
                      {topEarnRates.length > 0 && (
                        <div className="mt-1 truncate text-xs text-muted-foreground">
                          {topEarnRates.map((r, i) => (
                            <span key={r.id}>
                              {i > 0 && ", "}
                              <span className="font-semibold text-foreground">{r.multiplier}x</span>{" "}
                              {formatSearchEarnLabel(r.categoryLabel)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/60">
                    {isInWallet ? (
                      <Badge
                        variant="success"
                        className="gap-1 px-2.5 py-1 text-xs font-semibold"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>In Wallet</span>
                      </Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="subtle"
                        onClick={(e) => handleAddCard(card, e)}
                        disabled={isAdding}
                        className="gap-1.5 font-medium"
                      >
                        {isAdding ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Adding...</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add to Wallet</span>
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Dialog Footer */}
        <DialogFooter className="mt-4 flex flex-col-reverse sm:flex-row items-center justify-between border-t border-border pt-4">
          <div className="text-xs text-muted-foreground">
            {totalCatalogCards} cards in catalog •{" "}
            <span className="font-semibold text-foreground">{walletByCardId.size}</span> in your wallet
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

      <CustomCardDialog
        open={customDialogOpen}
        onOpenChange={setCustomDialogOpen}
        onCreateCustomCard={createCustomCard}
      />
    </>
  );
}
