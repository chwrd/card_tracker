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

  const fallbackRates = card.earnRates.filter((r) => isBaselineOtherRate(r));
  const bestExact = [...exactRates].sort((a, b) => b.multiplier - a.multiplier)[0];
  const bestFallback = [...fallbackRates].sort((a, b) => b.multiplier - a.multiplier)[0];

  return bestExact && (!bestFallback || bestExact.multiplier >= bestFallback.multiplier)
    ? bestExact
    : bestFallback;
}
