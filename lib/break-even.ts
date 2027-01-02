import {
  calculateCappedEffectiveReturnPct,
  selectBestCategoryRate,
} from "./optimizer-rates";
import {
  calculateCardCreditStats,
  parseLocalDate,
  type CreditRecoveryPeriod,
} from "./utils";
import {
  createValuationResolver,
  resolveEffectiveWalletCardValuation,
  type CardValuationEntry,
  type ValuationResolverContext,
} from "./valuations";
import type { CardWithDetails, SpendCategory } from "./types";

export type BreakEvenMode = "combined" | "credits-only";
export type BreakEvenStatus = "zero-fee" | "recovered" | "partial";

export const BREAK_EVEN_MODE_STORAGE_KEY = "howcard_breakeven_mode";

export const EVERYDAY_BREAK_EVEN_CATEGORIES: readonly SpendCategory[] = [
  "dining",
  "groceries",
  "gas",
  "travel",
  "transit",
  "streaming",
  "other",
] as const;

const NICHE_OTHER_CATEGORIES: readonly SpendCategory[] = [
  "airfare",
  "hotels",
  "online_shopping",
  "drugstores",
  "home_improvement",
  "rent",
] as const;

export interface BreakEvenResult {
  annualFee: number;
  creditsUsed: number;
  creditsPotential: number;
  estimatedRewardsYield: number;
  totalRecovered: number;
  recoveryPercent: number | null;
  barWidthPercent: number;
  creditsBarPercent: number;
  rewardsBarPercent: number;
  netValue: number;
  status: BreakEvenStatus;
  hasBudgetData: boolean;
  mode: BreakEvenMode;
}

export type BreakEvenRewardCard = Pick<
  CardWithDetails,
  | "id"
  | "name"
  | "issuer"
  | "pointsCurrency"
  | "pointsCurrencyName"
  | "ecosystemId"
  | "transferRatioScale"
  | "annualFee"
  | "earnRates"
>;

export type BreakEvenCard = BreakEvenRewardCard & Pick<CardWithDetails, "benefits">;

export interface WalletRewardsYieldResult {
  yieldByCardId: Map<string, number>;
  totalRewardsYield: number;
  hasBudgetData: boolean;
  totalMonthlySpend: number;
}

export interface CalculateCardBreakEvenInput {
  card: BreakEvenCard;
  mode?: BreakEvenMode;
  referenceDate?: Date;
  renewalDate?: string;
  annualFeeWaived?: boolean;
  creditRecoveryPeriod?: CreditRecoveryPeriod;
  estimatedRewardsYield?: number;
  hasBudgetData?: boolean;
  optimizerMonthlySpend?: Partial<Record<SpendCategory, number>>;
  valuationCtx?: ValuationResolverContext;
  walletCardsForPooling?: BreakEvenRewardCard[];
  includePortalAndPromoRates?: boolean;
}

export interface CalculateWalletBreakEvenInput {
  cards: BreakEvenCard[];
  optimizerMonthlySpend: Partial<Record<SpendCategory, number>>;
  valuationCtx: ValuationResolverContext;
  mode?: BreakEvenMode;
  referenceDate?: Date;
  renewalDatesByCardId?: Map<string, string> | Record<string, string>;
  annualFeeWaivedByCardId?: Map<string, boolean> | Record<string, boolean>;
  creditRecoveryPeriod?: CreditRecoveryPeriod;
  includePortalAndPromoRates?: boolean;
}

export interface WalletBreakEvenResult {
  summary: BreakEvenResult;
  byCardId: Map<string, BreakEvenResult>;
}

function getPositiveSpend(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function getCategoryMonthlySpend(
  spend: Partial<Record<SpendCategory, number>>,
  category: SpendCategory
): number {
  let total = getPositiveSpend(spend[category]);
  if (category === "other") {
    for (const niche of NICHE_OTHER_CATEGORIES) {
      total += getPositiveSpend(spend[niche]);
    }
  }
  return total;
}

/** Returns true iff the sum of positive monthly spend categories is strictly greater than zero. */
export function hasMonthlySpendBudget(
  spend: Partial<Record<SpendCategory, number>>
): boolean {
  let total = 0;
  for (const val of Object.values(spend)) {
    total += getPositiveSpend(val);
  }
  return total > 0;
}

function resolveCardEffectiveReturnPct(
  card: BreakEvenRewardCard,
  category: SpendCategory,
  poolingCards: BreakEvenRewardCard[],
  cardValuationsMap: Map<string, CardValuationEntry>,
  valuationCtx: ValuationResolverContext,
  includePortalAndPromoRates?: boolean,
  annualSpend?: number
): number {
  const chosen = selectBestCategoryRate(card, category, {
    includePortalAndPromoRates,
  });
  const valuation = resolveEffectiveWalletCardValuation(
    card,
    poolingCards,
    cardValuationsMap,
    valuationCtx
  );
  const cpp =
    valuation?.centsPerPoint ?? (valuationCtx.pointValuations.length === 0 ? 0 : 1.0);
  return calculateCappedEffectiveReturnPct({
    card,
    rate: chosen,
    annualSpend,
    cpp,
  });
}

/**
 * Allocates each everyday spend category to the highest-earning active card in the wallet
 * (with niche categories consolidated into `other`) and returns rounded annual dollar yields per card.
 */
export function calculateWalletRewardsYieldByCard(
  cards: BreakEvenRewardCard[],
  optimizerMonthlySpend: Partial<Record<SpendCategory, number>>,
  valuationCtx: ValuationResolverContext,
  options?: { includePortalAndPromoRates?: boolean }
): WalletRewardsYieldResult {
  const yieldByCardId = new Map<string, number>();
  for (const card of cards) {
    yieldByCardId.set(card.id, 0);
  }

  let totalMonthlySpend = 0;
  for (const category of EVERYDAY_BREAK_EVEN_CATEGORIES) {
    totalMonthlySpend += getCategoryMonthlySpend(optimizerMonthlySpend, category);
  }

  const hasBudgetData = hasMonthlySpendBudget(optimizerMonthlySpend);
  if (!hasBudgetData || cards.length === 0) {
    return {
      yieldByCardId,
      totalRewardsYield: 0,
      hasBudgetData,
      totalMonthlySpend,
    };
  }

  const resolveCard = createValuationResolver(valuationCtx);
  const cardValuationsMap = new Map<string, CardValuationEntry>();
  for (const card of cards) {
    cardValuationsMap.set(card.id, resolveCard(card));
  }

  const rawYieldByCardId = new Map<string, number>();
  for (const card of cards) {
    rawYieldByCardId.set(card.id, 0);
  }

  for (const category of EVERYDAY_BREAK_EVEN_CATEGORIES) {
    const spend = getCategoryMonthlySpend(optimizerMonthlySpend, category);
    if (spend <= 0) continue;
    const annualSpend = spend * 12;

    const ranked = cards
      .map((card, index) => ({
        card,
        index,
        effectiveReturnPct: resolveCardEffectiveReturnPct(
          card,
          category,
          cards,
          cardValuationsMap,
          valuationCtx,
          options?.includePortalAndPromoRates,
          annualSpend
        ),
      }))
      .sort((a, b) => {
        const diff = b.effectiveReturnPct - a.effectiveReturnPct;
        if (Math.abs(diff) > 1e-6) return diff;
        if (b.card.annualFee !== a.card.annualFee) {
          return b.card.annualFee - a.card.annualFee;
        }
        return a.index - b.index;
      });

    const winner = ranked[0];
    if (winner) {
      const annualYield = annualSpend * (winner.effectiveReturnPct / 100);
      rawYieldByCardId.set(
        winner.card.id,
        (rawYieldByCardId.get(winner.card.id) ?? 0) + annualYield
      );
    }
  }

  let totalRewardsYield = 0;
  for (const card of cards) {
    const rounded = Math.round(rawYieldByCardId.get(card.id) ?? 0);
    yieldByCardId.set(card.id, rounded);
    totalRewardsYield += rounded;
  }

  return {
    yieldByCardId,
    totalRewardsYield,
    hasBudgetData,
    totalMonthlySpend,
  };
}

function buildBreakEvenResult(params: {
  annualFee: number;
  creditsUsed: number;
  creditsPotential: number;
  estimatedRewardsYield: number;
  hasBudgetData: boolean;
  mode: BreakEvenMode;
}): BreakEvenResult {
  const annualFee = Math.max(0, params.annualFee);
  const creditsUsed = Math.max(0, params.creditsUsed);
  const creditsPotential = Math.max(0, params.creditsPotential);
  const estimatedRewardsYield = Math.max(0, params.estimatedRewardsYield);
  const { hasBudgetData, mode } = params;

  const totalRecovered =
    mode === "combined" ? creditsUsed + estimatedRewardsYield : creditsUsed;
  const recoveryPercent =
    annualFee > 0 ? Math.round((totalRecovered / annualFee) * 100) : null;
  const barWidthPercent = Math.min(100, Math.max(0, recoveryPercent ?? 0));

  let creditsBarPercent = 0;
  let rewardsBarPercent = 0;
  if (annualFee > 0) {
    creditsBarPercent = Math.min(100, Math.max(0, (creditsUsed / annualFee) * 100));
    if (mode === "combined") {
      const rawTotalBar = Math.min(
        100,
        Math.max(0, (totalRecovered / annualFee) * 100)
      );
      rewardsBarPercent = Math.max(0, rawTotalBar - creditsBarPercent);
    }
  }

  const netValue = totalRecovered - annualFee;
  const status: BreakEvenStatus =
    annualFee === 0
      ? "zero-fee"
      : totalRecovered >= annualFee
        ? "recovered"
        : "partial";

  return {
    annualFee,
    creditsUsed,
    creditsPotential,
    estimatedRewardsYield,
    totalRecovered,
    recoveryPercent,
    barWidthPercent,
    creditsBarPercent,
    rewardsBarPercent,
    netValue,
    status,
    hasBudgetData,
    mode,
  };
}

function calculateStandaloneCardYield(
  card: BreakEvenRewardCard,
  optimizerMonthlySpend: Partial<Record<SpendCategory, number>>,
  valuationCtx: ValuationResolverContext,
  walletCardsForPooling?: BreakEvenRewardCard[],
  includePortalAndPromoRates?: boolean
): { estimatedRewardsYield: number; hasBudgetData: boolean } {
  const hasBudgetData = hasMonthlySpendBudget(optimizerMonthlySpend);
  if (!hasBudgetData) {
    return { estimatedRewardsYield: 0, hasBudgetData: false };
  }

  const poolingCards =
    walletCardsForPooling && walletCardsForPooling.length > 0
      ? walletCardsForPooling
      : [card];
  const resolveCard = createValuationResolver(valuationCtx);
  const cardValuationsMap = new Map<string, CardValuationEntry>();
  cardValuationsMap.set(card.id, resolveCard(card));
  for (const other of poolingCards) {
    if (!cardValuationsMap.has(other.id)) {
      cardValuationsMap.set(other.id, resolveCard(other));
    }
  }

  let rawAnnualYield = 0;
  for (const category of EVERYDAY_BREAK_EVEN_CATEGORIES) {
    const spend = getCategoryMonthlySpend(optimizerMonthlySpend, category);
    if (spend <= 0) continue;
    const annualSpend = spend * 12;
    const effectiveReturnPct = resolveCardEffectiveReturnPct(
      card,
      category,
      poolingCards,
      cardValuationsMap,
      valuationCtx,
      includePortalAndPromoRates,
      annualSpend
    );
    rawAnnualYield += annualSpend * (effectiveReturnPct / 100);
  }

  return {
    estimatedRewardsYield: Math.round(rawAnnualYield),
    hasBudgetData: true,
  };
}

export const PRERENDER_SAFE_FALLBACK_DATE = parseLocalDate("2026-01-01");

function resolveReferenceDate(referenceDate?: Date): Date {
  if (referenceDate) return referenceDate;
  return typeof window !== "undefined" ? new Date() : PRERENDER_SAFE_FALLBACK_DATE;
}

/**
 * Computes annual fee break-even metrics for a single card, strictly isolating
 * active statement credits (`type === "credit"` and not ended).
 */
export function calculateCardBreakEven(
  input: CalculateCardBreakEvenInput
): BreakEvenResult {
  const mode: BreakEvenMode = input.mode ?? "combined";
  const referenceDate = resolveReferenceDate(input.referenceDate);

  const creditStats = calculateCardCreditStats(
    input.card,
    referenceDate,
    input.renewalDate,
    input.annualFeeWaived,
    input.creditRecoveryPeriod
  );
  const creditsPotential = creditStats.totalCreditValue;
  const creditsUsed = creditStats.totalUsedValue;

  let estimatedRewardsYield = 0;
  let hasBudgetData = input.hasBudgetData ?? false;

  if (typeof input.estimatedRewardsYield === "number") {
    estimatedRewardsYield = Math.max(0, input.estimatedRewardsYield);
    hasBudgetData = input.hasBudgetData ?? estimatedRewardsYield > 0;
  } else if (input.optimizerMonthlySpend && input.valuationCtx) {
    const standalone = calculateStandaloneCardYield(
      input.card,
      input.optimizerMonthlySpend,
      input.valuationCtx,
      input.walletCardsForPooling,
      input.includePortalAndPromoRates
    );
    estimatedRewardsYield = standalone.estimatedRewardsYield;
    hasBudgetData = standalone.hasBudgetData;
  }

  return buildBreakEvenResult({
    annualFee: input.annualFeeWaived ? 0 : input.card.annualFee,
    creditsUsed,
    creditsPotential,
    estimatedRewardsYield,
    hasBudgetData,
    mode,
  });
}

/**
 * Computes portfolio-wide and per-card break-even metrics across all active wallet cards.
 */
export function calculateWalletBreakEven(
  input: CalculateWalletBreakEvenInput
): WalletBreakEvenResult {
  const mode: BreakEvenMode = input.mode ?? "combined";
  const referenceDate = resolveReferenceDate(input.referenceDate);

  const { yieldByCardId, totalRewardsYield, hasBudgetData } =
    calculateWalletRewardsYieldByCard(
      input.cards,
      input.optimizerMonthlySpend,
      input.valuationCtx,
      { includePortalAndPromoRates: input.includePortalAndPromoRates }
    );

  const byCardId = new Map<string, BreakEvenResult>();
  let totalAnnualFee = 0;
  let totalCreditsUsed = 0;
  let totalCreditsPotential = 0;

  for (const card of input.cards) {
    const renewalDate =
      input.renewalDatesByCardId instanceof Map
        ? input.renewalDatesByCardId.get(card.id)
        : input.renewalDatesByCardId?.[card.id];
    const annualFeeWaived =
      input.annualFeeWaivedByCardId instanceof Map
        ? input.annualFeeWaivedByCardId.get(card.id)
        : input.annualFeeWaivedByCardId?.[card.id];
    const cardResult = calculateCardBreakEven({
      card,
      mode,
      referenceDate,
      renewalDate,
      annualFeeWaived,
      creditRecoveryPeriod: input.creditRecoveryPeriod,
      estimatedRewardsYield: yieldByCardId.get(card.id) ?? 0,
      hasBudgetData,
    });
    byCardId.set(card.id, cardResult);
    totalAnnualFee += cardResult.annualFee;
    totalCreditsUsed += cardResult.creditsUsed;
    totalCreditsPotential += cardResult.creditsPotential;
  }

  const summary = buildBreakEvenResult({
    annualFee: totalAnnualFee,
    creditsUsed: totalCreditsUsed,
    creditsPotential: totalCreditsPotential,
    estimatedRewardsYield: totalRewardsYield,
    hasBudgetData,
    mode,
  });

  return { summary, byCardId };
}
