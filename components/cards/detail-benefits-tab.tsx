"use client";

import * as React from "react";
import { Check, Eye, EyeOff, Pencil, Plus, RotateCcw } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CardArtwork } from "@/components/cards/card-artwork";
import { DiscontinuedBenefitsSection } from "@/components/cards/discontinued-benefits-section";
import {
  calculateBenefitUsedValue,
  cleanBenefitDescription,
  cn,
  countBenefitCompletedMonths,
  countBenefitCompletedQuarters,
  formatCurrency,
  formatDate,
  getBenefitAnnualLabel,
  getBenefitFrequencyBadgeLabel,
  getBenefitPerceivedValue,
  getBenefitTermResetInfo,
  getSemiAnnualCompletionTargetRaw,
  hasCustomPerceivedValue,
  isBenefitCompleteForPeriod,
  isCuratedCatalogCard,
  MONTH_NAMES,
  QUARTER_DEFINITIONS,
  resolveBenefitUsageYear,
} from "@/lib/utils";
import type { Benefit, CardWithDetails, UserCard } from "@/lib/types";

type BenefitTypeFilter = "all" | "perk" | "access" | "insurance";

interface DetailBenefitsTabProps {
  card: CardWithDetails;
  userCard: UserCard | undefined;
  benefits: Benefit[];
  hiddenBenefits: Benefit[];
  endedBenefits: Benefit[];
  currentYear: number;
  currentMonth: number;
  currentQuarter: number;
  today: Date;
  onAddBenefit: () => void;
  onEditBenefit: (benefit: Benefit) => void;
  onHideBenefit: (benefit: Benefit) => void;
  onUnhideBenefit: (benefit: Benefit) => void;
  onOpenResetCard: () => void;
  onSetBenefitMonthCompletion: (
    benefitId: string,
    year: number,
    month: number,
    completed: boolean
  ) => Promise<void>;
  onSetAllBenefitMonthsCompletion: (
    benefitId: string,
    year: number,
    completed: boolean
  ) => Promise<void>;
  onSetBenefitQuarterCompletion: (
    benefitId: string,
    year: number,
    quarter: number,
    completed: boolean
  ) => Promise<void>;
  onSetAllBenefitQuartersCompletion: (
    benefitId: string,
    year: number,
    completed: boolean
  ) => Promise<void>;
  onUpdateBenefitUsage: (
    benefitId: string,
    usedValue: number,
    resetDate?: string,
    year?: number,
    valueMode?: "face" | "perceived"
  ) => Promise<void>;
}

/**
 * Card Benefits & Perks tab panel (non-credit perks, lounge access, insurance).
 */
export function DetailBenefitsTab({
  card,
  userCard,
  benefits,
  hiddenBenefits,
  endedBenefits,
  currentYear,
  currentMonth,
  currentQuarter,
  today,
  onAddBenefit,
  onEditBenefit,
  onHideBenefit,
  onUnhideBenefit,
  onOpenResetCard,
  onSetBenefitMonthCompletion,
  onSetAllBenefitMonthsCompletion,
  onSetBenefitQuarterCompletion,
  onSetAllBenefitQuartersCompletion,
  onUpdateBenefitUsage,
}: DetailBenefitsTabProps) {
  const [benefitTypeFilter, setBenefitTypeFilter] = React.useState<BenefitTypeFilter>("all");

  const filteredBenefits = React.useMemo(() => {
    if (benefitTypeFilter === "all") return benefits;
    return benefits.filter((b) => b.type === benefitTypeFilter);
  }, [benefits, benefitTypeFilter]);

  const perksCount = benefits.filter((b) => b.type === "perk").length;
  const accessCount = benefits.filter((b) => b.type === "access").length;
  const insuranceCount = benefits.filter((b) => b.type === "insurance").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Card Benefits &amp; Perks ({benefits.length})</h2>
          <p className="text-xs text-muted-foreground">
            Lounge access, travel protections, elite status, and cardholder privileges.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={onAddBenefit}>
            <Plus className="h-4 w-4" />
            Add Benefit
          </Button>
        </div>
      </div>

      {/* Benefit Category Filter Pills */}
      {benefits.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/40 p-2 text-xs">
          {(
            [
              { key: "all", label: `All Benefits (${benefits.length})`, count: benefits.length },
              { key: "perk", label: `Perks & Status (${perksCount})`, count: perksCount },
              { key: "access", label: `Lounge & Access (${accessCount})`, count: accessCount },
              {
                key: "insurance",
                label: `Insurance & Protections (${insuranceCount})`,
                count: insuranceCount,
              },
            ] as const
          )
            .filter((pill) => pill.key === "all" || pill.count > 0)
            .map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setBenefitTypeFilter(pill.key)}
                className={cn(
                  "min-h-10 sm:min-h-8 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  benefitTypeFilter === pill.key
                    ? "bg-zinc-200 text-zinc-900 font-semibold border border-zinc-300/80 shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                {pill.label}
              </button>
            ))}
        </div>
      )}

      {filteredBenefits.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center text-sm text-muted-foreground">
            <p>
              {benefits.length === 0
                ? hiddenBenefits.length > 0
                  ? "All benefits on this card are currently hidden. Unhide one below to show it here."
                  : "No benefits or perks tracked for this card yet. Add a custom benefit or restore defaults."
                : "No benefits match the selected category."}
            </p>
            {benefits.length === 0 && hiddenBenefits.length === 0 && endedBenefits.length === 0 && isCuratedCatalogCard(card) && (
              <Button variant="outline" size="sm" onClick={onOpenResetCard}>
                <RotateCcw className="h-3.5 w-3.5" />
                Restore Default Benefits
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {filteredBenefits.map((b) => {
            const { dateStr: termResetDate, daysLeft: dLeft } = getBenefitTermResetInfo(
              b,
              currentYear,
              currentMonth,
              today,
              userCard?.renewalDate
            );
            const usageYear = resolveBenefitUsageYear(b, currentYear, userCard?.renewalDate, today);
            const perceivedMax = getBenefitPerceivedValue(b);
            const displayedUsed = calculateBenefitUsedValue(
              b,
              usageYear,
              today,
              userCard?.renewalDate
            );
            const customPerceived = hasCustomPerceivedValue(b);
            const pct =
              perceivedMax > 0
                ? Math.min(100, Math.round((displayedUsed / perceivedMax) * 100))
                : displayedUsed > 0 || b.usedValue > 0
                  ? 100
                  : 0;
            const isBenefitComplete = isBenefitCompleteForPeriod(
              b,
              usageYear,
              currentMonth,
              today,
              userCard?.renewalDate
            );
            const detailsText = cleanBenefitDescription(b.description) || getBenefitAnnualLabel(b);

            const getBadge = () => {
              if (b.type === "access") {
                return (
                  <Badge variant="secondary" className="text-[11px]">
                    Lounge / Access
                  </Badge>
                );
              }
              if (b.type === "insurance") {
                return (
                  <Badge
                    variant="outline"
                    className="border-sky-500/40 bg-sky-500/10 text-[11px] text-sky-700 dark:text-sky-300"
                  >
                    Insurance
                  </Badge>
                );
              }
              return (
                <Badge variant="warning" className="text-[11px]">
                  Perk / Status
                </Badge>
              );
            };

            return (
              <div
                key={b.id}
                className={cn(
                  "flex flex-col justify-between gap-3 rounded-lg border p-3.5 transition-colors",
                  isBenefitComplete ? "border-emerald/30 bg-emerald/5" : "border-default bg-surface"
                )}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <CardArtwork card={card} size="sm" />
                      <span className="text-sm font-semibold [overflow-wrap:anywhere]">{b.name}</span>
                      {getBadge()}
                      <Badge variant="outline">{getBenefitFrequencyBadgeLabel(b)}</Badge>
                      <Badge
                        variant={
                          isBenefitComplete
                            ? "success"
                            : dLeft <= 0
                              ? "destructive"
                              : dLeft <= 30
                                ? "warning"
                                : "secondary"
                        }
                      >
                        {isBenefitComplete
                          ? b.resetPeriod === "monthly"
                            ? `${MONTH_NAMES[currentMonth]} Used`
                            : b.resetPeriod === "quarterly"
                              ? `Q${currentQuarter + 1} Used`
                              : b.resetPeriod === "semi_annual"
                                ? `${currentMonth < 6 ? "Jan–Jun" : "Jul–Dec"} Used`
                                : "Used"
                          : dLeft < 0
                            ? `Expired ${Math.abs(dLeft)}d ago`
                            : dLeft === 0
                              ? "Expires today"
                              : `${dLeft}d left`}
                      </Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onHideBenefit(b)}
                      className="h-11 w-11 shrink-0 text-muted-foreground hover:bg-hover hover:text-foreground md:h-9 md:w-9"
                      title="Hide benefit"
                      aria-label={`Hide ${b.name}`}
                    >
                      <EyeOff className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="text-xs text-muted-foreground">
                    {card.name} • Resets {formatDate(termResetDate)}
                    {(perceivedMax > 0 || customPerceived) && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded bg-muted/60 px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                        ~{formatCurrency(perceivedMax)} est. value
                        {customPerceived && (
                          <span className="text-muted-foreground">
                            ({formatCurrency(b.annualValue)} face)
                          </span>
                        )}
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                    {b.resetPeriod === "monthly"
                      ? `${countBenefitCompletedMonths(b, currentYear)} of 12 months used in ${currentYear} • ${detailsText}`
                      : b.resetPeriod === "quarterly"
                        ? `${countBenefitCompletedQuarters(b, currentYear)} of 4 quarters used in ${currentYear} • ${detailsText}`
                        : detailsText}
                  </div>

                  {(perceivedMax > 0 || b.annualValue > 0) && (
                    <div className="flex items-center gap-3">
                      <Progress
                        value={displayedUsed}
                        max={Math.max(1, perceivedMax)}
                        className="flex-1"
                      />
                      <span className="shrink-0 text-xs font-medium">
                        {formatCurrency(displayedUsed)} / {formatCurrency(perceivedMax)} ({pct}%)
                      </span>
                    </div>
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

                  {!isBenefitComplete && (
                    <Button
                      size="sm"
                      variant="subtle"
                      className="min-h-10 sm:min-h-8"
                      onClick={() => {
                        if (b.resetPeriod === "monthly") {
                          void onSetBenefitMonthCompletion(b.id, currentYear, currentMonth, true);
                        } else if (b.resetPeriod === "quarterly") {
                          void onSetBenefitQuarterCompletion(
                            b.id,
                            currentYear,
                            currentQuarter,
                            true
                          );
                        } else if (b.resetPeriod === "semi_annual") {
                          void onUpdateBenefitUsage(
                            b.id,
                            getSemiAnnualCompletionTargetRaw(b, currentMonth),
                            undefined,
                            usageYear,
                            "face"
                          );
                        } else {
                          void onUpdateBenefitUsage(
                            b.id,
                            b.annualValue > 0 ? b.annualValue : 1,
                            undefined,
                            usageYear,
                            "face"
                          );
                        }
                      }}
                      title={
                        b.resetPeriod === "monthly"
                          ? `Mark ${MONTH_NAMES[currentMonth]} complete`
                          : b.resetPeriod === "quarterly"
                            ? `Mark Q${currentQuarter + 1} (${QUARTER_DEFINITIONS[currentQuarter].months}) complete`
                            : "Mark perk complete"
                      }
                    >
                      <Check className="h-3.5 w-3.5" />
                      Complete
                    </Button>
                  )}

                  {(displayedUsed > 0 || b.usedValue > 0) && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-10 sm:min-h-8"
                      onClick={() => {
                        if (b.resetPeriod === "monthly") {
                          void onSetAllBenefitMonthsCompletion(b.id, currentYear, false);
                        } else if (b.resetPeriod === "quarterly") {
                          void onSetAllBenefitQuartersCompletion(b.id, currentYear, false);
                        } else {
                          void onUpdateBenefitUsage(b.id, 0, undefined, usageYear, "face");
                        }
                      }}
                    >
                      Clear $0
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hiddenBenefits.length > 0 && (
        <div className="mt-10 space-y-4 rounded-2xl border border-dashed border-zinc-400/70 bg-zinc-200/70 p-5 sm:p-6 dark:border-border-strong dark:bg-muted/25">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
              <EyeOff className="h-4 w-4 text-muted-foreground" />
              Hidden Benefits ({hiddenBenefits.length})
            </h3>
            <p className="text-xs text-muted-foreground">
              Excluded from active benefit counts, dashboard, and calendar.
            </p>
          </div>
          <div className="grid gap-3.5 md:grid-cols-2">
            {hiddenBenefits.map((b) => {
              const detailsText =
                cleanBenefitDescription(b.description) || getBenefitAnnualLabel(b);
              return (
                <div
                  key={b.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-default bg-surface p-3.5 grayscale brightness-90 contrast-75 opacity-60 transition-all duration-200 hover:grayscale-0 hover:brightness-100 hover:contrast-100 hover:opacity-100 focus-within:grayscale-0 focus-within:brightness-100 focus-within:contrast-100 focus-within:opacity-100 dark:brightness-100 dark:contrast-100"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <CardArtwork card={card} size="sm" />
                        <span className="text-sm font-semibold [overflow-wrap:anywhere]">
                          {b.name}
                        </span>
                        <Badge variant="outline">{getBenefitFrequencyBadgeLabel(b)}</Badge>
                        <Badge variant="secondary">Hidden</Badge>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onUnhideBenefit(b)}
                        className="h-11 w-11 shrink-0 text-muted-foreground hover:bg-hover hover:text-foreground md:h-9 md:w-9"
                        title="Show benefit"
                        aria-label={`Show ${b.name}`}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                      {detailsText}
                    </div>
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
        </div>
      )}

      <DiscontinuedBenefitsSection
        card={card}
        benefits={endedBenefits}
        kind="benefit"
        onEditBenefit={onEditBenefit}
      />
    </div>
  );
}
