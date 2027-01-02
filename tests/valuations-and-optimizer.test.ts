import assert from "node:assert/strict";
import test from "node:test";
import {
  createValuationResolver,
  getPresetProgramCpp,
  getProgramValuationKey,
  getVisibleCardValuations,
  isProgramScopedCurrency,
  normalizeProgramLabel,
  resolveEffectiveWalletCardValuation,
  type CardValuationEntry,
  type ValuationResolverContext,
} from "../lib/valuations";
import {
  calculateCappedAnnualYield,
  calculateCappedEffectiveReturnPct,
  getAnnualizedCapAmount,
  isBaselineOtherRate,
  isPortalOrPromoCategoryRate,
  selectBestCategoryRate,
} from "../lib/optimizer-rates";
import {
  calculateCardBreakEven,
  calculateWalletRewardsYieldByCard,
} from "../lib/break-even";
import {
  getDefaultPointValuations,
  getDefaultTransferEcosystems,
  getDefaultTransferPartners,
} from "../lib/transfer-catalog";
import type { EarnRate } from "../lib/types";
import { makeTestCard } from "./helpers";

function makeCtx(overrides: Partial<ValuationResolverContext> = {}): ValuationResolverContext {
  return {
    pointValuations: getDefaultPointValuations(),
    programValuations: {},
    transferPartners: getDefaultTransferPartners(),
    transferEcosystems: getDefaultTransferEcosystems(),
    ...overrides,
  };
}

test("valuation helpers classify program-scoped currencies and normalize labels/keys", () => {
  assert.equal(isProgramScopedCurrency("airline_miles"), true);
  assert.equal(isProgramScopedCurrency("hotel_points"), true);
  assert.equal(isProgramScopedCurrency("custom"), true);
  assert.equal(isProgramScopedCurrency("ultimate_rewards"), false);
  assert.equal(isProgramScopedCurrency("cash_back"), false);

  assert.equal(normalizeProgramLabel("  World of Hyatt®  Points™ "), "World of Hyatt Points");
  assert.equal(
    getProgramValuationKey("hotel_points", "World of Hyatt®"),
    "program:hotel_points:world of hyatt"
  );
});

test("createValuationResolver applies overrides, legacy keys, and empty-database guard", () => {
  const legacyKey = "program:hotel_points:world of hyatt®";
  const resolve = createValuationResolver(
    makeCtx({
      programValuations: { [legacyKey]: 2.35 },
    })
  );

  const hyatt = resolve({
    pointsCurrency: "hotel_points",
    pointsCurrencyName: "World of Hyatt®",
  });
  assert.equal(hyatt.kind, "program");
  assert.equal(hyatt.centsPerPoint, 2.35);
  assert.equal(hyatt.isCustomized, true);

  const emptyResolve = createValuationResolver(makeCtx({ pointValuations: [] }));
  const zeroCard = emptyResolve({
    pointsCurrency: "ultimate_rewards",
    pointsCurrencyName: "Ultimate Rewards",
  });
  assert.equal(zeroCard.centsPerPoint, 0);
});

test("getPresetProgramCpp scales, rounds to 0.05, and clamps within [0.1, 10]", () => {
  assert.equal(
    getPresetProgramCpp("conservative", {
      currency: "hotel_points",
      centsPerPoint: 1.8,
      tpgValuationCpp: 1.8,
    }),
    1.45
  );
  assert.equal(
    getPresetProgramCpp("aspirational", {
      currency: "airline_miles",
      centsPerPoint: 1.4,
      tpgValuationCpp: 1.4,
    }),
    1.75
  );
  assert.equal(
    getPresetProgramCpp("aspirational", {
      currency: "custom",
      centsPerPoint: 9.5,
      tpgValuationCpp: 9.5,
    }),
    10
  );
  assert.equal(
    getPresetProgramCpp("conservative", {
      currency: "custom",
      centsPerPoint: 0.05,
      tpgValuationCpp: 0.05,
    }),
    0.1
  );
});

test("resolveEffectiveWalletCardValuation handles unpaired Chase/Citi caps and paired upgrades", () => {
  const ctx = makeCtx();
  const resolve = createValuationResolver(ctx);

  const freedom = makeTestCard({
    id: "card-cff",
    name: "Chase Freedom Flex",
    issuer: "chase",
    pointsCurrency: "ultimate_rewards",
    pointsCurrencyName: "Ultimate Rewards",
    ecosystemId: undefined,
  });
  const csp = makeTestCard({
    id: "card-csp",
    name: "Chase Sapphire Preferred",
    issuer: "chase",
    pointsCurrency: "ultimate_rewards",
    pointsCurrencyName: "Ultimate Rewards",
    ecosystemId: "eco-chase",
    transferRatioScale: 1,
  });
  const doubleCash = makeTestCard({
    id: "card-cdc",
    name: "Citi Double Cash",
    issuer: "citi",
    pointsCurrency: "thankyou_points",
    pointsCurrencyName: "ThankYou Points",
    ecosystemId: "eco-citi",
    transferRatioScale: 0.7,
  });
  const strataPremier = makeTestCard({
    id: "card-citi-sp",
    name: "Citi Strata Premier",
    issuer: "citi",
    pointsCurrency: "thankyou_points",
    pointsCurrencyName: "ThankYou Points",
    ecosystemId: "eco-citi",
    transferRatioScale: 1,
  });

  const valMap = new Map<string, CardValuationEntry>([
    [freedom.id, resolve(freedom)],
    [csp.id, resolve(csp)],
    [doubleCash.id, resolve(doubleCash)],
    [strataPremier.id, resolve(strataPremier)],
  ]);

  // Unpaired Freedom Flex caps to 1.00 cpp
  assert.equal(resolveEffectiveWalletCardValuation(freedom, [freedom], valMap, ctx)?.centsPerPoint, 1.0);
  // Paired with Sapphire Preferred unlocks full UR valuation
  assert.equal(
    resolveEffectiveWalletCardValuation(freedom, [freedom, csp], valMap, ctx)?.centsPerPoint,
    valMap.get(csp.id)!.centsPerPoint
  );
  // Reduced-ratio Citi card caps to 1.00 cpp when unpaired, unlocks when paired
  assert.equal(
    resolveEffectiveWalletCardValuation(doubleCash, [doubleCash], valMap, ctx)?.centsPerPoint,
    1.0
  );
  assert.equal(
    resolveEffectiveWalletCardValuation(doubleCash, [doubleCash, strataPremier], valMap, ctx)
      ?.centsPerPoint,
    valMap.get(strataPremier.id)!.centsPerPoint
  );
});

test("getVisibleCardValuations returns empty when cleared and sorts descending by TPG value", () => {
  assert.deepEqual(
    getVisibleCardValuations(
      [{ pointsCurrency: "ultimate_rewards", pointsCurrencyName: "Ultimate Rewards" }],
      makeCtx({ pointValuations: [], programValuations: {} })
    ),
    []
  );

  const visible = getVisibleCardValuations(
    [
      { pointsCurrency: "cash_back", pointsCurrencyName: "Cash Back" },
      { pointsCurrency: "ultimate_rewards", pointsCurrencyName: "Ultimate Rewards", ecosystemId: "eco-chase" },
      { pointsCurrency: "ultimate_rewards", pointsCurrencyName: "Ultimate Rewards", ecosystemId: "eco-chase" },
    ],
    makeCtx()
  );
  assert.equal(visible.length, 2);
  assert.equal(visible[0].currency, "ultimate_rewards");
  assert.equal(visible[1].currency, "cash_back");
});

test("optimizer rate helpers distinguish baseline, portal/promo, and category selection modes", () => {
  const makeRate = (overrides: Partial<EarnRate>): EarnRate => ({
    id: "r1",
    cardId: "c1",
    category: "travel",
    categoryLabel: "Travel",
    multiplier: 1,
    ...overrides,
  });

  assert.equal(isBaselineOtherRate(makeRate({ category: "other", categoryLabel: "Everything Else" })), true);
  assert.equal(isBaselineOtherRate(makeRate({ category: "other", categoryLabel: "Rotating Quarterly Bonus" })), false);
  assert.equal(
    isPortalOrPromoCategoryRate(makeRate({ category: "airfare", categoryLabel: "Flights via Chase Travel" })),
    true
  );
  assert.equal(
    isPortalOrPromoCategoryRate(makeRate({ category: "hotels", categoryLabel: "Hotels via Chase Travel" })),
    true
  );
  assert.equal(
    isPortalOrPromoCategoryRate(makeRate({ category: "hotels", categoryLabel: "Direct Hotels" })),
    false
  );

  const rates: EarnRate[] = [
    makeRate({ id: "base", category: "other", categoryLabel: "Everything Else", multiplier: 1.5 }),
    makeRate({ id: "air-portal", category: "airfare", categoryLabel: "Flights via Travel Portal", multiplier: 5 }),
    makeRate({ id: "direct", category: "hotels", categoryLabel: "Direct Hotels", multiplier: 4 }),
    makeRate({ id: "portal", category: "hotels", categoryLabel: "Hotels via Travel Portal", multiplier: 10 }),
  ];

  assert.equal(
    selectBestCategoryRate({ earnRates: rates }, "airfare", { includePortalAndPromoRates: false })?.id,
    "base"
  );
  assert.equal(
    selectBestCategoryRate({ earnRates: rates }, "airfare", { includePortalAndPromoRates: true })?.id,
    "air-portal"
  );
  assert.equal(
    selectBestCategoryRate({ earnRates: rates }, "hotels", { includePortalAndPromoRates: false })?.id,
    "direct"
  );
  assert.equal(
    selectBestCategoryRate({ earnRates: rates }, "hotels", { includePortalAndPromoRates: true })?.id,
    "portal"
  );
});

test("conditional 'if top 2' rates are filtered across dining, gas, and transit unless portal/promo rates are included", () => {
  const makeRate = (overrides: Partial<EarnRate>): EarnRate => ({
    id: "r1",
    cardId: "c1",
    category: "other",
    categoryLabel: "Everything Else",
    multiplier: 1,
    ...overrides,
  });

  const base = makeRate({ id: "base", category: "other", categoryLabel: "Everything Else", multiplier: 1 });
  const conditionalDining = makeRate({ id: "dyn-dining", category: "dining", categoryLabel: "Dining (if top 2)", multiplier: 3 });
  const conditionalGas = makeRate({ id: "dyn-gas", category: "gas", categoryLabel: "Gas Stations (if top 2)", multiplier: 3 });
  const conditionalTransit = makeRate({ id: "dyn-transit", category: "transit", categoryLabel: "Transit (if top 2)", multiplier: 3 });
  const lyftTransit = makeRate({ id: "lyft", category: "transit", categoryLabel: "Lyft Rides", multiplier: 5 });

  assert.equal(isPortalOrPromoCategoryRate(conditionalDining), true);
  assert.equal(isPortalOrPromoCategoryRate(conditionalGas), true);
  assert.equal(isPortalOrPromoCategoryRate(conditionalTransit), true);
  assert.equal(isPortalOrPromoCategoryRate(lyftTransit), true);

  const rates = [base, conditionalDining, conditionalGas, conditionalTransit, lyftTransit];
  assert.equal(selectBestCategoryRate({ earnRates: rates }, "dining")?.id, "base");
  assert.equal(selectBestCategoryRate({ earnRates: rates }, "gas")?.id, "base");
  assert.equal(selectBestCategoryRate({ earnRates: rates }, "transit")?.id, "base");

  assert.equal(
    selectBestCategoryRate({ earnRates: rates }, "dining", { includePortalAndPromoRates: true })?.id,
    "dyn-dining"
  );
  assert.equal(
    selectBestCategoryRate({ earnRates: rates }, "gas", { includePortalAndPromoRates: true })?.id,
    "dyn-gas"
  );
  assert.equal(
    selectBestCategoryRate({ earnRates: rates }, "transit", { includePortalAndPromoRates: true })?.id,
    "lyft"
  );
});

test("capped annual yield prices Amex BCP grocery overflow at baseline rate", () => {
  const bcp = {
    ...makeTestCard({
      id: "card-amex-bcp",
      name: "Blue Cash Preferred",
      issuer: "amex",
      pointsCurrency: "cash_back",
      pointsCurrencyName: "Cash Back",
      annualFee: 95,
    }),
    benefits: [],
    transfers: [],
    earnRates: [
      {
        id: "bcp-groc",
        cardId: "card-amex-bcp",
        category: "groceries" as const,
        categoryLabel: "U.S. Supermarkets (up to $6k/yr)",
        multiplier: 6,
        capAmount: 6000,
        capPeriod: "annual" as const,
      },
      {
        id: "bcp-other",
        cardId: "card-amex-bcp",
        category: "other" as const,
        categoryLabel: "Everything Else",
        multiplier: 1,
      },
    ],
  };

  const groceryRate = bcp.earnRates[0];
  assert.equal(getAnnualizedCapAmount(groceryRate), 6000);
  // $1,000/mo = $12,000/yr => $6,000 * 6% ($360) + $6,000 * 1% ($60) = $420/yr
  assert.equal(
    calculateCappedAnnualYield({
      card: bcp,
      rate: groceryRate,
      annualSpend: 12000,
      cpp: 1,
    }),
    420
  );
  assert.equal(
    calculateCappedEffectiveReturnPct({
      card: bcp,
      rate: groceryRate,
      annualSpend: 12000,
      cpp: 1,
    }),
    3.5
  );

  // Under the cap: $400/mo = $4,800/yr => $4,800 * 6% = $288/yr
  assert.equal(
    calculateCappedAnnualYield({
      card: bcp,
      rate: groceryRate,
      annualSpend: 4800,
      cpp: 1,
    }),
    288
  );

  const walletYield = calculateWalletRewardsYieldByCard(
    [bcp],
    { groceries: 1000 },
    makeCtx()
  );
  assert.equal(walletYield.yieldByCardId.get(bcp.id), 420);
  assert.equal(walletYield.totalRewardsYield, 420);

  const breakEven = calculateCardBreakEven({
    card: bcp,
    optimizerMonthlySpend: { groceries: 1000 },
    valuationCtx: makeCtx(),
  });
  assert.equal(breakEven.estimatedRewardsYield, 420);
  assert.equal(breakEven.netValue, 325);
});

test("capped annual yield annualizes monthly and quarterly caps and handles uncapped rates", () => {
  const monthlyCard = {
    ...makeTestCard({
      id: "card-monthly-cap",
      pointsCurrency: "cash_back",
      pointsCurrencyName: "Cash Back",
    }),
    benefits: [],
    transfers: [],
    earnRates: [
      {
        id: "m-dining",
        cardId: "card-monthly-cap",
        category: "dining" as const,
        categoryLabel: "Dining",
        multiplier: 5,
        capAmount: 500,
        capPeriod: "monthly" as const,
      },
      {
        id: "m-other",
        cardId: "card-monthly-cap",
        category: "other" as const,
        categoryLabel: "All Other Purchases",
        multiplier: 1,
      },
    ],
  };
  // Monthly cap $500 => $6,000/yr; spend $10,000/yr => $6,000*5% ($300) + $4,000*1% ($40) = $340
  assert.equal(getAnnualizedCapAmount(monthlyCard.earnRates[0]), 6000);
  assert.equal(
    calculateCappedAnnualYield({
      card: monthlyCard,
      rate: monthlyCard.earnRates[0],
      annualSpend: 10000,
      cpp: 1,
    }),
    340
  );

  const quarterlyCard = {
    ...makeTestCard({
      id: "card-quarterly-cap",
      pointsCurrency: "cash_back",
      pointsCurrencyName: "Cash Back",
    }),
    benefits: [],
    transfers: [],
    earnRates: [
      {
        id: "q-gas",
        cardId: "card-quarterly-cap",
        category: "gas" as const,
        categoryLabel: "Gas Stations",
        multiplier: 5,
        capAmount: 1500,
        capPeriod: "quarterly" as const,
      },
      {
        id: "q-other",
        cardId: "card-quarterly-cap",
        category: "other" as const,
        categoryLabel: "Everything Else",
        multiplier: 1.5,
      },
    ],
  };
  // Quarterly cap $1,500 => $6,000/yr; spend $8,000/yr => $6,000*5% ($300) + $2,000*1.5% ($30) = $330
  assert.equal(getAnnualizedCapAmount(quarterlyCard.earnRates[0]), 6000);
  assert.equal(
    calculateCappedAnnualYield({
      card: quarterlyCard,
      rate: quarterlyCard.earnRates[0],
      annualSpend: 8000,
      cpp: 1,
    }),
    330
  );

  // Uncapped rate: full spend at bonus multiplier
  const uncappedRate: EarnRate = {
    id: "u-dining",
    cardId: "card-uncapped",
    category: "dining",
    categoryLabel: "Dining",
    multiplier: 4,
  };
  assert.equal(getAnnualizedCapAmount(uncappedRate), null);
  assert.equal(
    calculateCappedAnnualYield({
      card: { earnRates: [uncappedRate] },
      rate: uncappedRate,
      annualSpend: 12000,
      cpp: 1,
    }),
    480
  );
});

test("capped annual yield guards invalid caps, spend, cpp, and missing baseline rates", () => {
  const baseCard = {
    earnRates: [
      {
        id: "base",
        cardId: "c1",
        category: "other" as const,
        categoryLabel: "Everything Else",
        multiplier: 1,
      },
    ],
  };

  for (const badCap of [0, -500, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    const rate: EarnRate = {
      id: "r-bad",
      cardId: "c1",
      category: "groceries",
      categoryLabel: "Groceries",
      multiplier: 6,
      capAmount: badCap,
      capPeriod: "annual",
    };
    assert.equal(getAnnualizedCapAmount(rate), null);
    // Treated as uncapped rather than producing NaN/negative/zero cap
    assert.equal(
      calculateCappedAnnualYield({ card: baseCard, rate, annualSpend: 1000, cpp: 1 }),
      60
    );
  }

  const validCappedRate: EarnRate = {
    id: "r-ok",
    cardId: "c1",
    category: "groceries",
    categoryLabel: "Groceries",
    multiplier: 6,
    capAmount: 6000,
    capPeriod: "annual",
  };

  for (const badSpend of [0, -100, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(
      calculateCappedAnnualYield({
        card: baseCard,
        rate: validCappedRate,
        annualSpend: badSpend,
        cpp: 1,
      }),
      0
    );
  }

  for (const badCpp of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(
      calculateCappedAnnualYield({
        card: baseCard,
        rate: validCappedRate,
        annualSpend: 10000,
        cpp: badCpp,
      }),
      0
    );
  }

  // Missing baseline `other` rate defaults overflow multiplier safely to 0
  assert.equal(
    calculateCappedAnnualYield({
      card: { earnRates: [validCappedRate] },
      rate: validCappedRate,
      annualSpend: 10000,
      cpp: 1,
    }),
    360
  );
});
