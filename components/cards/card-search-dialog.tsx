"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Plus, Loader2, ExternalLink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CardArtwork } from "@/components/cards/card-artwork";
import { CardFilterBar, filterCards } from "@/components/cards/card-filter-bar";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import {
  cn,
  formatCurrency,
  getIssuerLabel,
  getCardSurfaceGradient,
} from "@/lib/utils";
import type { CardWithDetails } from "@/lib/types";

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
  description,
}: CardSearchDialogProps) {
  const { allCardsWithDetails, walletByCardId, addCardToWallet, loading } = useTrackerData();

  const resolvedDescription =
    description ??
    `Search all ${allCardsWithDetails.length || 65} curated credit cards by name, issuer, or network and add them directly to your wallet.`;

  const [search, setSearch] = React.useState("");
  const [issuer, setIssuer] = React.useState("all");
  const [feeTier, setFeeTier] = React.useState("all");
  const [addingCardId, setAddingCardId] = React.useState<string | null>(null);

  // Reset local search filters whenever modal opens or closes
  const handleResetFilters = React.useCallback(() => {
    setSearch("");
    setIssuer("all");
    setFeeTier("all");
  }, []);

  const filteredCards = React.useMemo(() => {
    return filterCards(allCardsWithDetails, { search, issuer, feeTier });
  }, [allCardsWithDetails, search, issuer, feeTier]);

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
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-3xl">
      <DialogContent className="relative flex max-h-[85vh] flex-col p-4 sm:p-6">
        <DialogClose onClose={() => onOpenChange(false)} />

        <DialogHeader className="pr-6">
          <DialogTitle className="text-xl font-bold tracking-tight">{title}</DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">{resolvedDescription}</DialogDescription>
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
            totalCards={allCardsWithDetails.length}
            filteredCount={filteredCards.length}
            onReset={handleResetFilters}
            compact
          />
        </div>

        {/* Card Results Container */}
        <div className="mt-4 flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[46vh]">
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
                Try searching with different keywords, or reset your issuer and annual fee filters.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
                className="mt-4"
              >
                Clear All Filters
              </Button>
            </div>
          ) : (
            filteredCards.map((card) => {
              const isInWallet = walletByCardId.has(card.id);
              const isAdding = addingCardId === card.id;
              const credits = card.benefits.filter((b) => b.type === "credit");
              const totalCreditValue = credits.reduce((sum, b) => sum + b.annualValue, 0);

              const topEarnRates = card.earnRates
                .filter((r) => r.multiplier > 1)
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
                    <div
                      className="relative flex h-12 w-16 shrink-0 items-center justify-center rounded-lg shadow-inner overflow-hidden"
                      style={{ background: getCardSurfaceGradient(card.color) }}
                    >
                      <CardArtwork card={card} size="sm" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {getIssuerLabel(card.issuer)}
                        </span>
                        <span className="rounded bg-elevated px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-foreground">
                          {card.network}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Link
                          href={`/cards/${card.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="truncate text-sm font-semibold text-foreground hover:underline"
                        >
                          {card.name}
                        </Link>
                        <Link
                          href={`/cards/${card.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-muted-foreground hover:text-foreground shrink-0 opacity-60 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm transition-opacity"
                          title="View Card Details"
                          aria-label={`View ${card.name} details`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </div>

                      {/* Earn Rates & Credits summary */}
                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {card.annualFee === 0 ? "No AF ($0)" : `${formatCurrency(card.annualFee)}/yr`}
                        </span>

                        {topEarnRates.length > 0 && (
                          <span className="truncate">
                            •{" "}
                            {topEarnRates.map((r, i) => (
                              <span key={r.id}>
                                {i > 0 && ", "}
                                <span className="font-semibold text-foreground">{r.multiplier}x</span>{" "}
                                {r.categoryLabel}
                              </span>
                            ))}
                          </span>
                        )}

                        {credits.length > 0 && (
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                            • {credits.length} credit{credits.length === 1 ? "" : "s"} ({formatCurrency(totalCreditValue)}/yr)
                          </span>
                        )}
                      </div>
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
            {allCardsWithDetails.length} cards in catalog •{" "}
            <span className="font-semibold text-foreground">{walletByCardId.size}</span> in your wallet
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
