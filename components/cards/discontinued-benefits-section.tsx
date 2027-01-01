"use client";

import * as React from "react";
import { Archive, ChevronDown, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardArtwork } from "@/components/cards/card-artwork";
import {
  cleanBenefitDescription,
  cn,
  formatCurrency,
  formatDate,
  getBenefitAnnualLabel,
  getBenefitEffectiveEndDate,
  getBenefitFrequencyBadgeLabel,
} from "@/lib/utils";
import type { Benefit, CardWithDetails } from "@/lib/types";

interface DiscontinuedBenefitsSectionProps {
  card: CardWithDetails;
  benefits: Benefit[];
  kind: "credit" | "benefit";
  onEditBenefit: (benefit: Benefit) => void;
}

function getHistoricalUsageSummary(benefit: Benefit): string | null {
  const parts: string[] = [];

  if (benefit.annualCompletion) {
    const loggedYears = Object.entries(benefit.annualCompletion)
      .filter(([, amt]) => Number.isFinite(amt) && amt > 0)
      .sort(([a], [b]) => b.localeCompare(a));
    if (loggedYears.length > 0) {
      parts.push(
        loggedYears
          .slice(0, 3)
          .map(([yr, amt]) => `${formatCurrency(amt)} logged in ${yr}`)
          .join(" · ")
      );
    }
  }

  if (benefit.monthlyCompletion) {
    const completedMonths = Object.values(benefit.monthlyCompletion).filter(Boolean).length;
    if (completedMonths > 0) {
      parts.push(`${completedMonths} month${completedMonths === 1 ? "" : "s"} logged`);
    }
  }

  if (benefit.quarterlyCompletion) {
    const completedQuarters = Object.values(benefit.quarterlyCompletion).filter(Boolean).length;
    if (completedQuarters > 0) {
      parts.push(`${completedQuarters} quarter${completedQuarters === 1 ? "" : "s"} logged`);
    }
  }

  if (parts.length === 0 && benefit.usedValue > 0) {
    parts.push(`${formatCurrency(benefit.usedValue)} logged`);
  }

  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * Collapsed-by-default disclosure listing discontinued/ended credits or benefits
 * while keeping historical completion data visible and editable.
 */
export function DiscontinuedBenefitsSection({
  card,
  benefits,
  kind,
  onEditBenefit,
}: DiscontinuedBenefitsSectionProps) {
  const [isOpen, setIsOpen] = React.useState(false);

  if (benefits.length === 0) return null;

  const headingLabel = kind === "credit" ? "Discontinued Credits" : "Discontinued Benefits";

  return (
    <div className="mt-8 rounded-2xl border border-dashed border-zinc-400/70 bg-zinc-200/60 dark:border-border-strong dark:bg-muted/20">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 rounded-2xl px-5 py-4 text-left transition-colors hover:bg-zinc-200/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-6 dark:hover:bg-muted/35"
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
            <Archive className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span>
              {headingLabel} ({benefits.length})
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Excluded from active totals, break-even, dashboard, and calendar. Expand to view or edit history.
          </p>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
            isOpen && "rotate-180"
          )}
        />
      </button>

      {isOpen && (
        <div className="grid gap-3.5 px-5 pb-5 sm:px-6 sm:pb-6 md:grid-cols-2">
          {benefits.map((b) => {
            const effectiveEnd = getBenefitEffectiveEndDate(b);
            const detailsText =
              cleanBenefitDescription(b.description) || getBenefitAnnualLabel(b);
            const usageSummary = getHistoricalUsageSummary(b);

            return (
              <div
                key={b.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-default bg-surface p-3.5 opacity-80 transition-opacity hover:opacity-100 focus-within:opacity-100"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardArtwork card={card} size="sm" />
                    <span className="text-sm font-semibold [overflow-wrap:anywhere]">
                      {b.name}
                    </span>
                    <Badge variant="outline">{getBenefitFrequencyBadgeLabel(b)}</Badge>
                    <Badge variant="secondary">Discontinued</Badge>
                  </div>
                  {(b.endNote || effectiveEnd) && (
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      {b.endNote || (effectiveEnd ? `Ended ${formatDate(effectiveEnd)}` : "")}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                    {detailsText}
                  </p>
                  {usageSummary && (
                    <p className="text-xs font-medium text-foreground/80">
                      History: {usageSummary}
                    </p>
                  )}
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="min-h-10 sm:min-h-8"
                    onClick={() => onEditBenefit(b)}
                  >
                    <Pencil className="mr-1 h-3.5 w-3.5" />
                    Log / Edit
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
