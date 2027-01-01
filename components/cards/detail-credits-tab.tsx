"use client";

import * as React from "react";
import { EyeOff, Plus, RotateCcw } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BenefitTrackerCard } from "@/components/cards/benefit-tracker-card";
import { DiscontinuedBenefitsSection } from "@/components/cards/discontinued-benefits-section";
import {
  calculateBenefitUsedValue,
  cn,
  formatCurrency,
  getBenefitPerceivedValue,
  isCuratedCatalogCard,
  isOtherCredit,
  resolveBenefitUsageYear,
} from "@/lib/utils";
import type { Benefit, CardWithDetails, UserCard } from "@/lib/types";

type CreditFrequencyFilter = "all" | "monthly" | "quarterly" | "semi_annual" | "annual" | "other";

interface DetailCreditsTabProps {
  card: CardWithDetails;
  userCard: UserCard | undefined;
  credits: Benefit[];
  hiddenCredits: Benefit[];
  endedCredits: Benefit[];
  currentYear: number;
  currentMonth: number;
  today: Date;
  onAddCredit: () => void;
  onEditBenefit: (benefit: Benefit) => void;
  onHideBenefit: (benefit: Benefit) => void;
  onUnhideBenefit: (benefit: Benefit) => void;
  onOpenResetCard: () => void;
}

/**
 * Statement Credits tab panel for the card detail route, including perceived-value
 * totals, frequency filter pills, BenefitTrackerCard list, and hidden credits section.
 */
export function DetailCreditsTab({
  card,
  userCard,
  credits,
  hiddenCredits,
  endedCredits,
  currentYear,
  currentMonth,
  today,
  onAddCredit,
  onEditBenefit,
  onHideBenefit,
  onUnhideBenefit,
  onOpenResetCard,
}: DetailCreditsTabProps) {
  const [creditFrequencyFilter, setCreditFrequencyFilter] =
    React.useState<CreditFrequencyFilter>("all");

  const filteredCredits = React.useMemo(() => {
    if (creditFrequencyFilter === "all") return credits;
    if (creditFrequencyFilter === "monthly")
      return credits.filter((b) => b.resetPeriod === "monthly");
    if (creditFrequencyFilter === "quarterly")
      return credits.filter((b) => b.resetPeriod === "quarterly");
    if (creditFrequencyFilter === "semi_annual")
      return credits.filter((b) => b.resetPeriod === "semi_annual");
    if (creditFrequencyFilter === "other") return credits.filter((b) => isOtherCredit(b));
    return credits.filter(
      (b) => !["monthly", "quarterly", "semi_annual"].includes(b.resetPeriod) && !isOtherCredit(b)
    );
  }, [credits, creditFrequencyFilter]);

  const totalFaceCreditValue = credits.reduce((sum, b) => sum + b.annualValue, 0);
  const totalCreditValue = credits.reduce((sum, b) => sum + getBenefitPerceivedValue(b), 0);
  const totalCreditUsed = credits.reduce(
    (sum, b) =>
      sum +
      Math.min(
        calculateBenefitUsedValue(
          b,
          resolveBenefitUsageYear(b, currentYear, userCard?.renewalDate, today),
          today,
          userCard?.renewalDate
        ),
        getBenefitPerceivedValue(b)
      ),
    0
  );

  const monthlyCreditsCount = credits.filter((b) => b.resetPeriod === "monthly").length;
  const quarterlyCreditsCount = credits.filter((b) => b.resetPeriod === "quarterly").length;
  const semiAnnualCreditsCount = credits.filter((b) => b.resetPeriod === "semi_annual").length;
  const otherCreditsCount = credits.filter((b) => isOtherCredit(b)).length;
  const annualCreditsCount = credits.filter(
    (b) => !["monthly", "quarterly", "semi_annual"].includes(b.resetPeriod) && !isOtherCredit(b)
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Statement Credits ({credits.length})</h2>
          <p className="text-xs text-muted-foreground">
            Statement credits and merchant reimbursements you can redeem toward your annual fee.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={onAddCredit}>
            <Plus className="h-4 w-4" />
            Add Credit
          </Button>
        </div>
      </div>

      {/* Credits Summary Bar */}
      {credits.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <div>
              <span className="text-muted-foreground">Total Annual Credits: </span>
              <span className="font-semibold text-foreground">
                {formatCurrency(totalCreditValue)}
              </span>
              {totalFaceCreditValue !== totalCreditValue && (
                <span className="ml-1 text-muted-foreground">
                  ({formatCurrency(totalFaceCreditValue)} face)
                </span>
              )}
            </div>
            <div>
              <span className="text-muted-foreground">Used: </span>
              <span className="font-semibold text-foreground">
                {formatCurrency(totalCreditUsed)}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">Remaining: </span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {formatCurrency(Math.max(0, totalCreditValue - totalCreditUsed))}
              </span>
            </div>
          </div>

          {/* Frequency filter pills */}
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { key: "all", label: `All (${credits.length})`, count: credits.length },
                { key: "monthly", label: `Monthly (${monthlyCreditsCount})`, count: monthlyCreditsCount },
                { key: "quarterly", label: `Quarterly (${quarterlyCreditsCount})`, count: quarterlyCreditsCount },
                { key: "semi_annual", label: `Semi-Annual (${semiAnnualCreditsCount})`, count: semiAnnualCreditsCount },
                { key: "annual", label: `Annual (${annualCreditsCount})`, count: annualCreditsCount },
                { key: "other", label: `Other (${otherCreditsCount})`, count: otherCreditsCount },
              ] as const
            )
              .filter((pill) => pill.key === "all" || pill.count > 0)
              .map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setCreditFrequencyFilter(pill.key)}
                  className={cn(
                    "min-h-10 sm:min-h-8 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    creditFrequencyFilter === pill.key
                      ? "bg-zinc-200 text-zinc-900 font-semibold border border-zinc-300/80 shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  {pill.label}
                </button>
              ))}
          </div>
        </div>
      )}

      {filteredCredits.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center text-sm text-muted-foreground">
            <p>
              {credits.length === 0
                ? hiddenCredits.length > 0
                  ? "All statement credits on this card are currently hidden. Unhide one below to include it in totals."
                  : "No statement credits tracked for this card yet. Add a custom credit or restore defaults."
                : "No credits match the selected filter."}
            </p>
            {credits.length === 0 && hiddenCredits.length === 0 && endedCredits.length === 0 && isCuratedCatalogCard(card) && (
              <Button variant="outline" size="sm" onClick={onOpenResetCard}>
                <RotateCcw className="h-3.5 w-3.5" />
                Restore Default Credits
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {filteredCredits.map((b) => (
            <BenefitTrackerCard
              key={b.id}
              benefit={b}
              card={card}
              userCard={userCard}
              year={currentYear}
              month={currentMonth}
              referenceDate={today}
              onEdit={onEditBenefit}
              onHide={onHideBenefit}
            />
          ))}
        </div>
      )}

      {hiddenCredits.length > 0 && (
        <div className="mt-10 space-y-4 rounded-2xl border border-dashed border-zinc-400/70 bg-zinc-200/70 p-5 sm:p-6 dark:border-border-strong dark:bg-muted/25">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
              <EyeOff className="h-4 w-4 text-muted-foreground" />
              Hidden Credits ({hiddenCredits.length})
            </h3>
            <p className="text-xs text-muted-foreground">
              Excluded from card totals, break-even, dashboard, and calendar.
            </p>
          </div>
          <div className="grid gap-3.5 md:grid-cols-2">
            {hiddenCredits.map((b) => (
              <div
                key={b.id}
                className="grayscale brightness-90 contrast-75 opacity-60 transition-all duration-200 hover:grayscale-0 hover:brightness-100 hover:contrast-100 hover:opacity-100 focus-within:grayscale-0 focus-within:brightness-100 focus-within:contrast-100 focus-within:opacity-100 dark:brightness-100 dark:contrast-100"
              >
                <BenefitTrackerCard
                  benefit={b}
                  card={card}
                  userCard={userCard}
                  year={currentYear}
                  month={currentMonth}
                  referenceDate={today}
                  onEdit={onEditBenefit}
                  onUnhide={onUnhideBenefit}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <DiscontinuedBenefitsSection
        card={card}
        benefits={endedCredits}
        kind="credit"
        onEditBenefit={onEditBenefit}
      />
    </div>
  );
}
