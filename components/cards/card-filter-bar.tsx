"use client";

import * as React from "react";
import { Search, X, RotateCcw, CreditCard } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { FilterModal } from "@/components/ui/filter-modal";
import { IssuerLogo } from "@/components/partners/issuer-logo";
import { getCardIssuerDisplayLabel } from "@/lib/input-validation";
import { cn, isCuratedCatalogCard } from "@/lib/utils";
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

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesWordStart(text: string | undefined, query: string): boolean {
  if (!text) return false;
  return new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(query)}`, "i").test(text);
}

/**
 * Pure filter utility to filter catalog cards by text search (name, issuer, network, currency, perks),
 * issuer chip, and fee tier chip.
 */
export function filterCards(
  cards: CardWithDetails[],
  filters: CardFilterOptions
): CardWithDetails[] {
  const q = filters.search.trim().toLowerCase();
  const qWordRegex = q ? new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(q)}`, "i") : null;

  const filtered = cards.filter((card) => {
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
    if (!q || !qWordRegex) return true;

    const nameMatches = card.name.toLowerCase().includes(q);
    const issuerRawMatches = matchesWordStart(card.issuer, q);
    const issuerLabelMatches = matchesWordStart(getCardIssuerDisplayLabel(card), q);
    const networkMatches = card.network.toLowerCase().includes(q);
    const currencyMatches =
      card.pointsCurrency.toLowerCase().includes(q) ||
      Boolean(card.pointsCurrencyName && card.pointsCurrencyName.toLowerCase().includes(q));

    const earnMatches = card.earnRates?.some(
      (r) => qWordRegex.test(r.category) || qWordRegex.test(r.categoryLabel)
    );

    const benefitMatches = card.benefits?.some(
      (b) => qWordRegex.test(b.name) || qWordRegex.test(b.description)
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

  return filtered.sort(
    (a, b) => Number(isCuratedCatalogCard(b)) - Number(isCuratedCatalogCard(a))
  );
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
  const modalFilterCount =
    (issuer !== "all" ? 1 : 0) + (feeTier !== "all" ? 1 : 0);
  const hasActiveFilters = search.trim() !== "" || modalFilterCount > 0;

  const handleResetModalFilters = () => {
    onIssuerChange("all");
    onFeeTierChange("all");
  };

  const handleReset = () => {
    onSearchChange("");
    handleResetModalFilters();
    if (onReset) onReset();
  };

  return (
    <div
      className={cn(
        "rounded-xl border border-default bg-surface p-4 shadow-sm transition-all",
        compact && "p-3",
        className
      )}
    >
      {/* Inline Search + Filters Modal Trigger */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search by card name, issuer, or network (e.g., Sapphire, Amex, Visa)..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 pr-10 text-base sm:text-sm"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Clear search input"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 sm:justify-end">
          {totalCards !== undefined && (
            <span className="text-xs text-muted-foreground whitespace-nowrap">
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

          <FilterModal
            title="Filter Cards"
            description="Narrow cards by issuer and annual fee tier. Changes apply immediately."
            activeCount={modalFilterCount}
            onReset={handleResetModalFilters}
          >
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted-foreground">
                Issuer
              </label>
              <Select
                aria-label="Filter by issuer"
                wrapperClassName="w-full"
                options={ISSUER_FILTER_CHIPS.map((chip) => ({
                  value: chip.id,
                  label: chip.label,
                  icon:
                    chip.id === "all" || chip.id === "custom" ? (
                      <CreditCard className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <IssuerLogo issuer={chip.label} size="sm" />
                    ),
                }))}
                value={issuer}
                onChange={(e) => onIssuerChange(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted-foreground">
                Annual Fee
              </label>
              <Select
                aria-label="Filter by annual fee"
                wrapperClassName="w-full"
                options={FEE_TIER_FILTER_CHIPS.map((chip) => ({
                  value: chip.id,
                  label: chip.label,
                }))}
                value={feeTier}
                onChange={(e) => onFeeTierChange(e.target.value)}
              />
            </div>
          </FilterModal>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="h-9 gap-1 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
