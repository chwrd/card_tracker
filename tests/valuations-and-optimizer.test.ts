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
  isBaselineOtherRate,
  isPortalOrPromoCategoryRate,
  selectBestCategoryRate,
} from "../lib/optimizer-rates";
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
