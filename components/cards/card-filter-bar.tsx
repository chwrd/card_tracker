"use client";

import * as React from "react";
import { Search, X, RotateCcw, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn, getIssuerLabel } from "@/lib/utils";
import type { CardWithDetails } from "@/lib/types";

export interface IssuerChip {
  id: string;
  label: string;
}

export interface FeeTierChip {
  id: string;
  label: string;
  description?: string;
}

export const ISSUER_FILTER_CHIPS: IssuerChip[] = [
  { id: "all", label: "All Issuers" },
  { id: "chase", label: "Chase" },
  { id: "amex", label: "Amex" },
  { id: "capital_one", label: "Capital One" },
  { id: "citi", label: "Citi" },
  { id: "bilt", label: "Bilt" },
  { id: "wells_fargo", label: "Wells Fargo" },
  { id: "us_bank", label: "U.S. Bank" },
  { id: "barclays", label: "Barclays" },
  { id: "bank_of_america", label: "Bank of America" },
  { id: "discover", label: "Discover" },
  { id: "custom", label: "Custom" },
];

export const FEE_TIER_FILTER_CHIPS: FeeTierChip[] = [
  { id: "all", label: "All Fees" },
  { id: "zero", label: "$0 (No Fee)" },
  { id: "mid", label: "$1 – $199" },
  { id: "premium", label: "$200+" },
];

export interface CardFilterOptions {
  search: string;
  issuer: string;
  feeTier: string;
  network?: string;
}

/**
 * Pure filter utility to filter catalog cards by text search (name, issuer, network, currency, perks),
 * issuer chip, and fee tier chip.
 */
export function filterCards(
  cards: CardWithDetails[],
  filters: CardFilterOptions
): CardWithDetails[] {
  return cards.filter((card) => {
    // Issuer Filter
    if (filters.issuer !== "all" && card.issuer !== filters.issuer) {
      return false;
    }

    // Fee Tier Filter
    if (filters.feeTier === "zero" && card.annualFee !== 0) {
      return false;
    }
    if (filters.feeTier === "mid" && (card.annualFee < 1 || card.annualFee > 199)) {
      return false;
    }
    if (filters.feeTier === "premium" && card.annualFee < 200) {
      return false;
    }

    // Network Filter (optional)
    if (filters.network && filters.network !== "all" && card.network !== filters.network) {
      return false;
    }

    // Text Search
    const q = filters.search.trim().toLowerCase();
    if (!q) return true;

    const nameMatches = card.name.toLowerCase().includes(q);
    const issuerRawMatches = card.issuer.toLowerCase().includes(q);
    const issuerLabelMatches = getIssuerLabel(card.issuer).toLowerCase().includes(q);
    const networkMatches = card.network.toLowerCase().includes(q);
    const currencyMatches =
      card.pointsCurrency.toLowerCase().includes(q) ||
      (card.pointsCurrencyName && card.pointsCurrencyName.toLowerCase().includes(q));

    const earnMatches = card.earnRates?.some(
      (r) =>
        r.category.toLowerCase().includes(q) ||
        r.categoryLabel.toLowerCase().includes(q)
    );

    const benefitMatches = card.benefits?.some(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q)
    );

    return (
      nameMatches ||
      issuerRawMatches ||
      issuerLabelMatches ||
      networkMatches ||
      currencyMatches ||
      earnMatches ||
      benefitMatches
    );
  });
}

export interface CardFilterBarProps {
  search: string;
  onSearchChange: (search: string) => void;
  issuer: string;
  onIssuerChange: (issuer: string) => void;
  feeTier: string;
  onFeeTierChange: (feeTier: string) => void;
  totalCards?: number;
  filteredCount?: number;
  onReset?: () => void;
  className?: string;
  compact?: boolean;
}

export function CardFilterBar({
  search,
  onSearchChange,
  issuer,
  onIssuerChange,
  feeTier,
  onFeeTierChange,
  totalCards,
  filteredCount,
  onReset,
  className,
  compact = false,
}: CardFilterBarProps) {
  const hasActiveFilters = search.trim() !== "" || issuer !== "all" || feeTier !== "all";

  const handleReset = () => {
    onSearchChange("");
    onIssuerChange("all");
    onFeeTierChange("all");
    if (onReset) onReset();
  };

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-card p-4 shadow-sm transition-all space-y-3.5",
        compact && "p-3 space-y-2.5",
        className
      )}
    >
      {/* Top Search Input & Controls */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search by card name, issuer, or network (e.g., Sapphire, Amex, Visa)..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 pr-9 text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search input"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          {totalCards !== undefined && (
            <span className="text-xs text-muted-foreground">
              {filteredCount !== undefined && filteredCount !== totalCards ? (
                <>
                  <span className="font-semibold text-foreground">{filteredCount}</span> of{" "}
                  <span>{totalCards}</span> cards
                </>
              ) : (
                <>
                  <span className="font-semibold text-foreground">{totalCards}</span> cards
                </>
              )}
            </span>
          )}

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="h-8 gap-1 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {/* Issuer Filter Chips */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Filter className="h-3 w-3" />
          <span>Issuer:</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {ISSUER_FILTER_CHIPS.map((chip) => {
            const isSelected = issuer === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onIssuerChange(chip.id)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  isSelected
                    ? "bg-zinc-200 text-zinc-900 font-semibold shadow-xs border border-zinc-300 dark:bg-zinc-100 dark:text-zinc-900 dark:border-transparent"
                    : "bg-zinc-100/80 text-muted-foreground hover:bg-zinc-100 hover:text-foreground border border-border/60 dark:bg-muted/70 dark:border-border/40"
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fee Tier Filter Chips */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <span>Annual Fee:</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {FEE_TIER_FILTER_CHIPS.map((chip) => {
            const isSelected = feeTier === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onFeeTierChange(chip.id)}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  isSelected
                    ? "bg-zinc-200 text-zinc-900 font-semibold shadow-xs border border-zinc-300 dark:bg-zinc-100 dark:text-zinc-900 dark:border-transparent"
                    : "bg-zinc-100/80 text-muted-foreground hover:bg-zinc-100 hover:text-foreground border border-border/60 dark:bg-muted/70 dark:border-border/40"
                )}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
