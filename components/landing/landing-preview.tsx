"use client";

import * as React from "react";
import { Check, SlidersHorizontal, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CardArtwork } from "@/components/cards/card-artwork";
import { FeeBreakEvenBar } from "@/components/cards/fee-break-even-bar";
import { calculateCardBreakEven, type BreakEvenMode } from "@/lib/break-even";
import { loadSeedCatalog, loadTransferCatalog } from "@/lib/data-loaders";
import type { Benefit, CardWithDetails, SpendCategory } from "@/lib/types";
import {
  cn,
  formatCurrency,
  getBenefitMonthKey,
  getBenefitPerceivedValue,
  getBenefitQuarterKey,
  isBenefitEnded,
} from "@/lib/utils";
import type { ValuationResolverContext } from "@/lib/valuations";

const SIMULATOR_CARD_IDS = [
  "card-amex-gold",
  "card-chase-sapphire-reserve",
  "card-capital-one-venture-x",
  "card-chase-freedom-unlimited",
] as const;

const SIM_YEAR = 2026;
const SIM_REFERENCE_DATE = new Date(2026, 5, 15);

function getInitialEnabledCreditIds(simulatorCards: CardWithDetails[]): Record<string, boolean> {
  const initial: Record<string, boolean> = {};
  for (const card of simulatorCards) {
    const activeCredits = card.benefits.filter(
      (b) => b.type === "credit" && !isBenefitEnded(b, SIM_REFERENCE_DATE)
    );
    activeCredits.forEach((credit, index) => {
      initial[credit.id] = index < 2;
    });
  }
  return initial;
}

function applySimulatedCreditState(benefit: Benefit, isEnabled: boolean): Benefit {
  if (!isEnabled) {
    return {
      ...benefit,
      usedValue: 0,
      monthlyCompletion: {},
      quarterlyCompletion: {},
      annualCompletion: {},
    };
  }

  if (benefit.resetPeriod === "monthly") {
    const monthlyCompletion: Record<string, boolean> = {};
    for (let month = 0; month < 12; month += 1) {
      monthlyCompletion[getBenefitMonthKey(SIM_YEAR, month)] = true;
    }
    return {
      ...benefit,
      usedValue: benefit.annualValue,
      monthlyCompletion,
    };
  }

  if (benefit.resetPeriod === "quarterly") {
    return {
      ...benefit,
      usedValue: benefit.annualValue,
      quarterlyCompletion: {
        [getBenefitQuarterKey(SIM_YEAR, 0)]: true,
        [getBenefitQuarterKey(SIM_YEAR, 1)]: true,
        [getBenefitQuarterKey(SIM_YEAR, 2)]: true,
        [getBenefitQuarterKey(SIM_YEAR, 3)]: true,
      },
    };
  }

  return {
    ...benefit,
    usedValue: benefit.annualValue,
    annualCompletion: {
      [String(SIM_YEAR)]: benefit.annualValue,
    },
  };
}

function formatResetPeriodLabel(period: Benefit["resetPeriod"]): string {
  switch (period) {
    case "monthly":
      return "Monthly";
    case "quarterly":
      return "Quarterly";
    case "semi_annual":
      return "Semi-Annual";
    case "annual":
    case "calendar_year":
    case "cardmember_year":
      return "Annual";
    case "four_years":
      return "Every 4 Years";
    default:
      return "Credit";
  }
}

export function LandingPreview() {
  const [simData, setSimData] = React.useState<{
    cards: CardWithDetails[];
    valuationCtx: ValuationResolverContext;
  } | null>(null);
  const [selectedCardId, setSelectedCardId] = React.useState<string>(SIMULATOR_CARD_IDS[0]);
  const [enabledCredits, setEnabledCredits] = React.useState<Record<string, boolean>>({});
  const [monthlySpend, setMonthlySpend] = React.useState<number>(1500);
  const [mode, setMode] = React.useState<BreakEvenMode>("combined");

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([loadSeedCatalog(), loadTransferCatalog()])
      .then(([seed, transfer]) => {
        if (cancelled) return;
        const allCards = seed.getDefaultCards();
        const allBenefits = seed.getDefaultBenefits();
        const allEarnRates = seed.getDefaultEarnRates();
        const simulatorCards: CardWithDetails[] = SIMULATOR_CARD_IDS.flatMap((id) => {
          const card = allCards.find((c) => c.id === id);
          if (!card) return [];
          return [
            {
              ...card,
              earnRates: allEarnRates.filter((r) => r.cardId === card.id),
              benefits: allBenefits.filter((b) => b.cardId === card.id),
              transfers: [],
            },
          ];
        });
        const valuationCtx: ValuationResolverContext = {
          pointValuations: transfer.getDefaultPointValuations(),
          programValuations: {},
          transferPartners: transfer.getDefaultTransferPartners(),
          transferEcosystems: transfer.getDefaultTransferEcosystems(),
        };
        setSimData({ cards: simulatorCards, valuationCtx });
        setEnabledCredits(getInitialEnabledCreditIds(simulatorCards));
      })
      .catch((err) => {
        console.error("Failed to load landing simulator catalog:", err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const simulatorCards = React.useMemo(() => simData?.cards ?? [], [simData]);

  const activeCard = React.useMemo(
    () => simulatorCards.find((c) => c.id === selectedCardId) ?? simulatorCards[0],
    [simulatorCards, selectedCardId]
  );

  const activeCredits = React.useMemo(() => {
    if (!activeCard) return [];
    return activeCard.benefits.filter(
      (b) => b.type === "credit" && !isBenefitEnded(b, SIM_REFERENCE_DATE)
    );
  }, [activeCard]);

  const simulatedCard = React.useMemo(() => {
    if (!activeCard) return null;
    return {
      ...activeCard,
      benefits: activeCard.benefits.map((b) =>
        b.type === "credit"
          ? applySimulatedCreditState(b, Boolean(enabledCredits[b.id]))
          : b
      ),
    };
  }, [activeCard, enabledCredits]);

  const optimizerMonthlySpend = React.useMemo<Partial<Record<SpendCategory, number>>>(() => {
    if (monthlySpend <= 0) return {};
    return {
      dining: Math.round(monthlySpend * 0.35),
      groceries: Math.round(monthlySpend * 0.3),
      travel: Math.round(monthlySpend * 0.2),
      other: Math.max(
        0,
        monthlySpend -
          Math.round(monthlySpend * 0.35) -
          Math.round(monthlySpend * 0.3) -
          Math.round(monthlySpend * 0.2)
      ),
    };
  }, [monthlySpend]);

  const breakEvenResult = React.useMemo(() => {
    if (!simulatedCard || !simData) return null;
    return calculateCardBreakEven({
      card: simulatedCard,
      mode,
      referenceDate: SIM_REFERENCE_DATE,
      optimizerMonthlySpend,
      valuationCtx: simData.valuationCtx,
    });
  }, [simulatedCard, simData, mode, optimizerMonthlySpend]);

  const toggleCredit = (benefitId: string) => {
    setEnabledCredits((prev) => ({
      ...prev,
      [benefitId]: !prev[benefitId],
    }));
  };

  if (!activeCard || !breakEvenResult) {
    return (
      <section
        id="break-even"
        aria-hidden="true"
        className="relative scroll-mt-20 overflow-hidden border-b border-default bg-canvas py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl space-y-3 text-center">
            <div className="mx-auto h-6 w-52 animate-pulse rounded-full bg-muted" />
            <div className="mx-auto h-9 w-80 max-w-full animate-pulse rounded-lg bg-muted" />
            <div className="mx-auto h-5 w-96 max-w-full animate-pulse rounded bg-muted" />
          </div>
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
          <div className="mt-6 h-80 animate-pulse rounded-2xl bg-muted" />
        </div>
      </section>
    );
  }

  return (
    <section
      id="break-even"
      className="scroll-mt-20 border-b border-default bg-canvas py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge variant="success" className="gap-1.5 px-3 py-1 text-xs">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Interactive Break-Even Simulator</span>
          </Badge>
          <h2 className="mt-4 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            See if an annual fee actually pays for itself
          </h2>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Pick a card, toggle any statement credits you will realistically use, and
            adjust your monthly spend to watch your live recovery math.
          </p>
        </div>

        {/* Card Switcher */}
        <div
          role="tablist"
          aria-label="Sample cards for break-even simulator"
          className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {simulatorCards.map((card) => {
            const isSelected = card.id === activeCard.id;
            return (
              <button
                key={card.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedCardId(card.id)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-3 sm:p-3.5",
                  isSelected
                    ? "border-emerald/50 bg-surface shadow-sm"
                    : "border-default bg-surface/60 hover:border-border-strong hover:bg-hover"
                )}
              >
                <CardArtwork card={card} size="sm" className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-snug text-foreground">
                    {card.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {card.annualFee === 0
                      ? "No Annual Fee"
                      : `${formatCurrency(card.annualFee)}/yr annual fee`}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Simulator Workspace */}
        <Card className="mt-6 overflow-hidden border-default bg-surface">
          <CardContent className="p-5 sm:p-6 lg:p-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Left Column: Selected Card + Controls */}
              <div className="space-y-6 lg:col-span-5">
                <div className="flex flex-col items-start gap-4 rounded-xl border border-default bg-elevated/50 p-4 sm:flex-row sm:items-center">
                  <CardArtwork card={activeCard} size="md" className="shrink-0" />
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-base font-bold text-foreground">
                      {activeCard.name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {activeCard.pointsCurrencyName} ·{" "}
                      {activeCard.annualFee === 0
                        ? "No Annual Fee"
                        : `${formatCurrency(activeCard.annualFee)} annual fee`}
                    </p>
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      {activeCredits.length === 0
                        ? "No statement credits — 100% of rewards are net gain"
                        : `${activeCredits.length} active statement credits tracked`}
                    </p>
                  </div>
                </div>

                {/* Monthly Spend Slider */}
                <div className="space-y-3 rounded-xl border border-default bg-subtle p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="landing-spend-slider"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-emerald" />
                      <span>Estimated Monthly Spend</span>
                    </label>
                    <span className="text-sm font-bold text-foreground">
                      {formatCurrency(monthlySpend)}/mo
                    </span>
                  </div>
                  <input
                    id="landing-spend-slider"
                    type="range"
                    min={0}
                    max={5000}
                    step={100}
                    value={monthlySpend}
                    onChange={(e) => setMonthlySpend(Number(e.target.value))}
                    className="h-8 w-full cursor-pointer accent-emerald"
                  />
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>$0/mo</span>
                    <span>$2,500/mo</span>
                    <span>$5,000/mo</span>
                  </div>
                </div>

                {/* Statement Credit Toggles */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Toggle Statement Credits
                    </p>
                    <span className="text-xs text-muted-foreground">
                      Click to include/exclude
                    </span>
                  </div>
                  <div className="space-y-2">
                    {activeCredits.length === 0 ? (
                      <div className="rounded-lg border border-default bg-elevated/40 px-3.5 py-3 text-xs text-muted-foreground">
                        This card has no annual fee or statement credits — every dollar of points or cash back earned from your spend is pure profit.
                      </div>
                    ) : (
                      activeCredits.map((credit) => {
                      const isEnabled = Boolean(enabledCredits[credit.id]);
                      const value = getBenefitPerceivedValue(credit);
                      return (
                        <button
                          key={credit.id}
                          type="button"
                          aria-pressed={isEnabled}
                          onClick={() => toggleCredit(credit.id)}
                          className={cn(
                            "flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            isEnabled
                              ? "border-emerald/30 bg-emerald/10 text-foreground"
                              : "border-default bg-elevated/40 text-muted-foreground hover:bg-hover hover:text-foreground"
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={cn(
                                "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                                isEnabled
                                  ? "border-emerald bg-emerald text-zinc-950"
                                  : "border-default bg-surface"
                              )}
                            >
                              {isEnabled && <Check className="h-3 w-3 stroke-[2.5]" />}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold">
                                {credit.name}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {formatResetPeriodLabel(credit.resetPeriod)}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 text-xs font-semibold">
                            {formatCurrency(value)}/yr
                          </span>
                        </button>
                      );
                    })
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Real FeeBreakEvenBar */}
              <div className="flex flex-col justify-between space-y-4 lg:col-span-7">
                <FeeBreakEvenBar
                  result={breakEvenResult}
                  variant="detailed"
                  mode={mode}
                  onModeChange={setMode}
                  showModeToggle
                />

                <div className="rounded-lg border border-border-subtle bg-subtle p-4 text-xs leading-relaxed text-muted-foreground">
                  <span className="font-semibold text-foreground">How it works inside howcard: </span>
                  Only active statement credits count toward fee recovery — non-monetary perks like
                  lounge access or hotel status are tracked separately so your break-even math stays
                  honest.
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
