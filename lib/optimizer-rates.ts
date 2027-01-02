import type { CardWithDetails, EarnRate, SpendCategory } from "./types";

const NON_BASELINE_OTHER_KEYWORDS = [
  "entertainment",
  "portal",
  "rotating",
  "quarterly",
  "activation",
  "capital one travel",
  "chase travel",
  "amex travel",
  "citi travel",
  "select",
  "top spend",
  "top eligible",
  "top 3",
  "choice",
  "fitness",
  "gym",
  "shipping",
  "internet",
  "ads",
  "office supply",
  "mobile wallet",
  "apple/google",
  "apple pay",
  "costco",
  "self-care",
  "self-select",
  "$5,000+",
  "$5k+",
  "key business",
];

const PORTAL_OR_PROMO_TRAVEL_KEYWORDS = [
  "via ",
  "portal",
  "travel center",
  "amextravel",
  "foreign / international",
  "international purchases",
  "booking.com",
];

const CONDITIONAL_TOP_N_KEYWORDS = [
  "if top 2",
];

const CONDITIONAL_TRANSIT_KEYWORDS = [
  "lyft",
  "uber",
];

const CONDITIONAL_GAS_KEYWORDS = [
  "exxon",
  "mobil",
  "chargepoint",
];

/**
 * Returns true only for genuine baseline unbonused ("Everything Else" / "All Purchases")
 * earn rates, excluding portal, rotating, activation-required, or niche bonus categories.
 */
export function isBaselineOtherRate(rate: Pick<EarnRate, "category" | "categoryLabel">): boolean {
  if (rate.category !== "other") return false;
  const label = (rate.categoryLabel || "").toLowerCase();
  return !NON_BASELINE_OTHER_KEYWORDS.some((kw) => label.includes(kw));
}

/**
 * Returns true if a category rate is restricted to an issuer portal, single merchant promo,
 * or foreign-only / conditional Top-2 spend rather than general everyday category spend.
 */
export function isPortalOrPromoCategoryRate(
  rate: Pick<EarnRate, "category" | "categoryLabel">
): boolean {
  const label = (rate.categoryLabel || "").toLowerCase();
  if (rate.category === "travel" || rate.category === "airfare" || rate.category === "hotels") {
    return PORTAL_OR_PROMO_TRAVEL_KEYWORDS.some((kw) => label.includes(kw));
  }
  if (
    (rate.category === "dining" || rate.category === "gas" || rate.category === "transit") &&
    CONDITIONAL_TOP_N_KEYWORDS.some((kw) => label.includes(kw))
  ) {
    return true;
  }
  if (rate.category === "transit") {
    return CONDITIONAL_TRANSIT_KEYWORDS.some((kw) => label.includes(kw));
  }
  if (rate.category === "gas") {
    return CONDITIONAL_GAS_KEYWORDS.some((kw) => label.includes(kw));
  }
  return false;
}

const EVERYDAY_COVERED_CATEGORIES = new Set<SpendCategory>([
  "dining",
  "streaming",
]);

/**
 * Returns true for bonus earn rates outside the 7 standard everyday categories
 * (such as portal travel, online grocery, rotating categories, entertainment,
 * airfare/hotels, drugstores, online shopping, and rent).
 */
export function isOtherUniqueSpendRate(
  rate: Pick<EarnRate, "category" | "categoryLabel" | "multiplier">
): boolean {
  if (rate.multiplier <= 1) return false;

  if (EVERYDAY_COVERED_CATEGORIES.has(rate.category)) {
    return false;
  }

  if (rate.category === "groceries") {
    return (rate.categoryLabel || "").toLowerCase().includes("online");
  }

  if (rate.category === "travel" || rate.category === "transit" || rate.category === "gas") {
    return isPortalOrPromoCategoryRate(rate);
  }

  if (rate.category === "other") {
    return !isBaselineOtherRate(rate);
  }

  return true;
}

/**
 * Selects the highest eligible earn rate for a card in a given spend category,
 * excluding online-only grocery rates, non-baseline `other` niche/portal rates,
 * and (unless requested) portal-only travel or single-merchant/conditional transit promos.
 */
export function selectBestCategoryRate(
  card: Pick<CardWithDetails, "earnRates">,
  category: SpendCategory,
  options?: { includePortalAndPromoRates?: boolean }
): EarnRate | undefined {
  let exactRates = card.earnRates.filter((r) => r.category === category);

  // Invariant: Physical in-person groceries must only rank cards with genuine supermarket earn rates,
  // NOT online-only grocery rates (such as CSP's 3x online-only grocery).
  if (category === "groceries") {
    exactRates = exactRates.filter((r) => {
      const label = (r.categoryLabel || "").toLowerCase();
      return !label.includes("online");
    });
  }

  if (category === "other") {
    exactRates = exactRates.filter((r) => isBaselineOtherRate(r));
  }

  if (!options?.includePortalAndPromoRates) {
    exactRates = exactRates.filter((r) => !isPortalOrPromoCategoryRate(r));
  }

  const bestExact = [...exactRates].sort((a, b) => b.multiplier - a.multiplier)[0];
  const bestFallback = getBaselineOtherRate(card);

  return bestExact && (!bestFallback || bestExact.multiplier >= bestFallback.multiplier)
    ? bestExact
    : bestFallback;
}

/**
 * Returns the highest genuine baseline unbonused (`other`) earn rate for a card, if any.
 */
export function getBaselineOtherRate(
  card: Pick<CardWithDetails, "earnRates">
): EarnRate | undefined {
  const fallbackRates = card.earnRates.filter((r) => isBaselineOtherRate(r));
  return [...fallbackRates].sort((a, b) => b.multiplier - a.multiplier)[0];
}

/**
 * Converts an earn rate's spending cap to an annual dollar cap based on `capPeriod`.
 * Returns `null` when the rate has no valid positive finite cap.
 */
export function getAnnualizedCapAmount(
  rate: Pick<EarnRate, "capAmount" | "capPeriod"> | undefined
): number | null {
  if (
    !rate ||
    typeof rate.capAmount !== "number" ||
    !Number.isFinite(rate.capAmount) ||
    rate.capAmount <= 0
  ) {
    return null;
  }
  const factor =
    rate.capPeriod === "monthly" ? 12 : rate.capPeriod === "quarterly" ? 4 : 1;
  return rate.capAmount * factor;
}

/**
 * Computes annual dollar rewards yield for a single card and category rate,
 * pricing spend up to the annualized cap at the winning bonus rate and any
 * overflow spend at the card's `isBaselineOtherRate` fallback multiplier.
 */
export function calculateCappedAnnualYield(params: {
  card: Pick<CardWithDetails, "earnRates">;
  rate: EarnRate | undefined;
  annualSpend: number;
  cpp: number;
}): number {
  const { card, rate, annualSpend, cpp } = params;
  if (
    typeof annualSpend !== "number" ||
    !Number.isFinite(annualSpend) ||
    annualSpend <= 0
  ) {
    return 0;
  }
  if (typeof cpp !== "number" || !Number.isFinite(cpp) || cpp <= 0) {
    return 0;
  }

  const primaryMultiplier =
    rate === undefined
      ? 1
      : typeof rate.multiplier === "number" &&
          Number.isFinite(rate.multiplier) &&
          rate.multiplier >= 0
        ? rate.multiplier
        : 0;

  const annualCap = getAnnualizedCapAmount(rate);
  if (annualCap === null || annualSpend <= annualCap) {
    return annualSpend * ((primaryMultiplier * cpp) / 100);
  }

  const fallbackRate = getBaselineOtherRate(card);
  const fallbackMultiplier =
    fallbackRate &&
    typeof fallbackRate.multiplier === "number" &&
    Number.isFinite(fallbackRate.multiplier) &&
    fallbackRate.multiplier >= 0
      ? fallbackRate.multiplier
      : 0;

  const cappedSpend = Math.min(annualSpend, annualCap);
  const overflowSpend = Math.max(0, annualSpend - cappedSpend);
  const effectivePoints =
    cappedSpend * primaryMultiplier + overflowSpend * fallbackMultiplier;
  return effectivePoints * (cpp / 100);
}

/**
 * Computes the effective return percentage (e.g. `3.5` for 3.5%) for a rate.
 * When a positive finite `annualSpend` is provided, returns the cap-weighted
 * average return across capped bonus spend and baseline overflow spend.
 */
export function calculateCappedEffectiveReturnPct(params: {
  card: Pick<CardWithDetails, "earnRates">;
  rate: EarnRate | undefined;
  annualSpend?: number;
  cpp: number;
}): number {
  const { card, rate, annualSpend, cpp } = params;
  const safeCpp =
    typeof cpp === "number" && Number.isFinite(cpp) && cpp > 0 ? cpp : 0;
  const primaryMultiplier =
    rate === undefined
      ? 1
      : typeof rate.multiplier === "number" &&
          Number.isFinite(rate.multiplier) &&
          rate.multiplier >= 0
        ? rate.multiplier
        : 0;

  if (
    typeof annualSpend !== "number" ||
    !Number.isFinite(annualSpend) ||
    annualSpend <= 0
  ) {
    return primaryMultiplier * safeCpp;
  }

  const annualYield = calculateCappedAnnualYield({
    card,
    rate,
    annualSpend,
    cpp: safeCpp,
  });
  return (annualYield * 100) / annualSpend;
}
