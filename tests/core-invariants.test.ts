import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceResetDate,
  calculateBenefitUsedValue,
  formatBenefitEndNote,
  formatCurrencyExact,
  getAnnualBenefitCycleYear,
  getBenefitEffectiveEndDate,
  getBenefitMonthlyValue,
  getBenefitPerceivedValue,
  getBenefitQuarterlyValue,
  getBenefitSemiAnnualHalfValue,
  getSemiAnnualCompletionTargetRaw,
  isBenefitEnded,
  isBenefitEndedForMonth,
  isCuratedCatalogCard,
  isSemiAnnualPeriodCompleted,
  parseLocalDate,
  toISODateString,
} from "../lib/utils";
import {
  isBaselineOtherRate,
  isOtherUniqueSpendRate,
  isPortalOrPromoCategoryRate,
  selectBestCategoryRate,
} from "../lib/optimizer-rates";
import {
  createValuationResolver,
  getVisibleCardValuations,
  normalizeProgramLabel,
  resolveEffectiveWalletCardValuation,
} from "../lib/valuations";
import {
  getDefaultBenefits,
  getDefaultCards,
  getDefaultEarnRates,
  getDefaultPointValuations,
  getDefaultTransferEcosystems,
  getDefaultTransferPartners,
} from "../lib/seed-data";
import {
  CREDIT_CARD_CHANGES,
  filterCardChanges,
} from "../lib/card-changes-data";
import {
  calculateCardBreakEven,
  calculateWalletBreakEven,
  calculateWalletRewardsYieldByCard,
  hasMonthlySpendBudget,
  type BreakEvenCard,
} from "../lib/break-even";
import type { Benefit } from "../lib/types";

function makeTestBenefit(overrides: Partial<Benefit> = {}): Benefit {
  return {
    id: "b-test",
    cardId: "card-test",
    name: "Test Credit",
    description: "",
    type: "credit",
    annualValue: 120,
    usedValue: 0,
    resetPeriod: "monthly",
    resetDate: "2026-12-31",
    ...overrides,
  };
}

test("parseLocalDate and toISODateString preserve local calendar dates without UTC rollback", () => {
  const parsed = parseLocalDate("2026-12-02");
  assert.equal(parsed.getFullYear(), 2026);
  assert.equal(parsed.getMonth(), 11);
  assert.equal(parsed.getDate(), 2);
  assert.equal(toISODateString(parsed), "2026-12-02");
});

test("isBenefitEnded and isBenefitEndedForMonth enforce inclusive endDate boundaries", () => {
  const benefit = makeTestBenefit({ endDate: "2026-06-30" });
  assert.equal(isBenefitEnded(benefit, parseLocalDate("2026-06-30")), false);
  assert.equal(isBenefitEnded(benefit, parseLocalDate("2026-07-01")), true);
  assert.equal(isBenefitEndedForMonth(benefit, 2026, 5, parseLocalDate("2026-06-15")), false);
  assert.equal(isBenefitEndedForMonth(benefit, 2026, 6, parseLocalDate("2026-06-15")), true);
});

test("monthly, quarterly, and semi-annual credit math respects perceived values and H1/H2 splits", () => {
  const monthly = makeTestBenefit({
    annualValue: 240,
    perceivedValue: 120,
    resetPeriod: "monthly",
    monthlyCompletion: { "2026-01": true, "2026-02": true },
  });
  assert.equal(getBenefitPerceivedValue(monthly), 120);
  assert.equal(getBenefitMonthlyValue(monthly), 10);
  assert.equal(calculateBenefitUsedValue(monthly, 2026), 20);

  const quarterly = makeTestBenefit({
    annualValue: 400,
    resetPeriod: "quarterly",
    quarterlyCompletion: { "2026-Q1": true, "2026-Q2": true },
  });
  assert.equal(getBenefitQuarterlyValue(quarterly), 100);
  assert.equal(calculateBenefitUsedValue(quarterly, 2026), 200);

  const semiAnnual = makeTestBenefit({
    annualValue: 600,
    resetPeriod: "semi_annual",
    usedValue: 0,
  });
  assert.equal(getBenefitSemiAnnualHalfValue(semiAnnual), 300);
  assert.equal(isSemiAnnualPeriodCompleted(semiAnnual, 2, 2026), false); // March (H1)
  const h1Target = getSemiAnnualCompletionTargetRaw(semiAnnual, 2);
  assert.equal(h1Target, 300);

  const afterH1: Benefit = { ...semiAnnual, usedValue: h1Target };
  assert.equal(isSemiAnnualPeriodCompleted(afterH1, 2, 2026), true); // H1 done
  assert.equal(isSemiAnnualPeriodCompleted(afterH1, 10, 2026), false); // Nov (H2) still open
  assert.equal(getSemiAnnualCompletionTargetRaw(afterH1, 10), 600);
});

test("getVisibleCardValuations deduplicates trademark/generic labels and supports Amex MR", () => {
  const ctx = {
    pointValuations: getDefaultPointValuations(),
    programValuations: {},
    transferPartners: getDefaultTransferPartners(),
    transferEcosystems: getDefaultTransferEcosystems(),
  };

  const entries = getVisibleCardValuations(
    [
      { pointsCurrency: "membership_rewards", pointsCurrencyName: "Membership Rewards", ecosystemId: "eco-amex-mr" },
      { pointsCurrency: "airline_miles", pointsCurrencyName: "AAdvantage Miles" },
      { pointsCurrency: "airline_miles", pointsCurrencyName: "AAdvantage® miles" },
      { pointsCurrency: "custom", pointsCurrencyName: "Points" },
      { pointsCurrency: "airline_miles", pointsCurrencyName: "Points" },
    ],
    ctx
  );

  assert.equal(normalizeProgramLabel("AAdvantage® miles"), "AAdvantage miles");
  assert.equal(entries.some((e) => e.currency === "membership_rewards"), true);
  assert.equal(
    entries.filter((e) => normalizeProgramLabel(e.label).toLowerCase() === "aadvantage miles").length,
    1
  );
  assert.equal(
    entries.filter((e) => normalizeProgramLabel(e.label).toLowerCase() === "points").length,
    1
  );
});

test("selectBestCategoryRate excludes portal, rotating, entertainment, and online-only rates", () => {
  const cards = getDefaultCards();
  const rates = getDefaultEarnRates();
  const ratesByCard = new Map<string, typeof rates>();
  for (const r of rates) {
    const list = ratesByCard.get(r.cardId) ?? [];
    list.push(r);
    ratesByCard.set(r.cardId, list);
  }

  const getEarnRates = (cardId: string) => ({ earnRates: ratesByCard.get(cardId) ?? [] });

  // Capital One Savor 8x Capital One Entertainment & 3x Entertainment must not win Everything Else or Gas
  const savor = getEarnRates("card-capital-one-savor");
  assert.equal(selectBestCategoryRate(savor, "other")?.multiplier, 1, "savor other");
  assert.equal(selectBestCategoryRate(savor, "gas")?.multiplier, 1, "savor gas");
  assert.equal(selectBestCategoryRate(savor, "dining")?.multiplier, 3, "savor dining");
  assert.equal(selectBestCategoryRate(savor, "streaming")?.multiplier, 3, "savor streaming");

  // Venture X baseline Everything Else = 2x
  const vx = getEarnRates("card-capital-one-venture-x");
  assert.equal(selectBestCategoryRate(vx, "other")?.multiplier, 2, "vx other");
  assert.equal(selectBestCategoryRate(vx, "gas")?.multiplier, 2, "vx gas");
  assert.equal(selectBestCategoryRate(vx, "streaming")?.multiplier, 2, "vx streaming");

  // Chase Freedom Flex & Discover it 5x rotating categories must not win Everything Else or Gas
  const cff = getEarnRates("card-chase-freedom-flex");
  assert.equal(selectBestCategoryRate(cff, "other")?.multiplier, 1, "cff other");
  assert.equal(selectBestCategoryRate(cff, "gas")?.multiplier, 1, "cff gas");

  const disc = getEarnRates("card-discover-it-cash-back");
  assert.equal(selectBestCategoryRate(disc, "other")?.multiplier, 1, "disc other");
  assert.equal(selectBestCategoryRate(disc, "gas")?.multiplier, 1, "disc gas");
  assert.equal(selectBestCategoryRate(disc, "streaming")?.multiplier, 1, "disc streaming");

  // Every `category === 'other'` baseline winner across catalog must satisfy isBaselineOtherRate
  for (const card of cards) {
    const bestOther = selectBestCategoryRate(getEarnRates(card.id), "other");
    if (bestOther) {
      assert.equal(
        isBaselineOtherRate(bestOther),
        true,
        `Unexpected non-baseline other rate on ${card.id}: ${bestOther.categoryLabel}`
      );
    }
  }

  // CSP 3x Online Grocery must not win physical groceries; 5x Lyft excluded by default on Transit
  const csp = getEarnRates("card-chase-sapphire-preferred");
  assert.equal(selectBestCategoryRate(csp, "groceries")?.multiplier, 1, "csp groceries");
  assert.equal(selectBestCategoryRate(csp, "transit")?.multiplier, 1, "csp transit");
  assert.equal(
    selectBestCategoryRate(csp, "transit", { includePortalAndPromoRates: true })?.multiplier,
    5,
    "csp transit w/ promo"
  );

  // CSR 8x Travel via Chase Travel excluded by default for general Travel, included when toggled
  const csr = getEarnRates("card-chase-sapphire-reserve");
  assert.equal(isPortalOrPromoCategoryRate({ category: "travel", categoryLabel: "Travel via Chase Travel" }), true);
  assert.equal(selectBestCategoryRate(csr, "travel")?.multiplier, 1, "csr travel");
  assert.equal(
    selectBestCategoryRate(csr, "travel", { includePortalAndPromoRates: true })?.multiplier,
    8,
    "csr travel w/ portal"
  );
});

test("resolveEffectiveWalletCardValuation upgrades pooled cash-back cards when paired with transferable wallet cards", () => {
  const cards = getDefaultCards();
  const byId = new Map(cards.map((c) => [c.id, c]));
  const savor = byId.get("card-capital-one-savor");
  const ventureX = byId.get("card-capital-one-venture-x");
  const activeCash = byId.get("card-wf-active-cash");
  const autograph = byId.get("card-wf-autograph");
  const inkPremier = byId.get("card-chase-ink-business-premier");
  const csp = byId.get("card-chase-sapphire-preferred");

  assert.ok(savor && ventureX && activeCash && autograph && inkPremier && csp);

  const ctx = {
    pointValuations: getDefaultPointValuations(),
    programValuations: {},
    transferPartners: getDefaultTransferPartners(),
    transferEcosystems: getDefaultTransferEcosystems(),
  };
  const resolveCard = createValuationResolver(ctx);
  const valMap = new Map(cards.map((c) => [c.id, resolveCard(c)]));

  const savorAlone = resolveEffectiveWalletCardValuation(savor, [savor], valMap, ctx);
  assert.equal(savorAlone?.currency, "cash_back");
  assert.equal(savorAlone?.centsPerPoint, 1);

  const savorWithVx = resolveEffectiveWalletCardValuation(savor, [savor, ventureX], valMap, ctx);
  assert.equal(savorWithVx?.currency, "capital_one_miles");
  assert.equal(savorWithVx?.centsPerPoint, 1.85);
  assert.equal(savorWithVx?.pooledViaCardName, ventureX.name);

  const wfPaired = resolveEffectiveWalletCardValuation(activeCash, [activeCash, autograph], valMap, ctx);
  assert.equal(wfPaired?.currency, "wells_fargo_rewards");
  assert.equal(wfPaired?.centsPerPoint, 1.8);

  const inkPremierPaired = resolveEffectiveWalletCardValuation(inkPremier, [inkPremier, csp], valMap, ctx);
  assert.equal(inkPremierPaired?.currency, "cash_back");
  assert.equal(inkPremierPaired?.centsPerPoint, 1);
});

test("isOtherUniqueSpendRate isolates portal, online grocery, entertainment, and niche rates", () => {
  assert.equal(isOtherUniqueSpendRate({ category: "dining", categoryLabel: "Dining", multiplier: 3 }), false);
  assert.equal(isOtherUniqueSpendRate({ category: "groceries", categoryLabel: "Supermarkets", multiplier: 4 }), false);
  assert.equal(isOtherUniqueSpendRate({ category: "other", categoryLabel: "Everything Else", multiplier: 2 }), false);

  assert.equal(isOtherUniqueSpendRate({ category: "groceries", categoryLabel: "Online Grocery", multiplier: 3 }), true);
  assert.equal(isOtherUniqueSpendRate({ category: "travel", categoryLabel: "Travel via Chase Travel", multiplier: 8 }), true);
  assert.equal(isOtherUniqueSpendRate({ category: "other", categoryLabel: "Capital One Entertainment", multiplier: 8 }), true);
  assert.equal(isOtherUniqueSpendRate({ category: "hotels", categoryLabel: "Hotels & Rental Cars via Portal", multiplier: 5 }), true);
  assert.equal(isOtherUniqueSpendRate({ category: "drugstores", categoryLabel: "Drugstores", multiplier: 3 }), true);
});

test("filterCardChanges walletOnly includes transfer partner and ecosystem news for wallet cards", () => {
  const vxOnly = filterCardChanges(CREDIT_CARD_CHANGES, {
    walletOnly: true,
    walletCardIds: new Set(["card-capital-one-venture-x"]),
    walletEcosystemIds: new Set(["capital-one"]),
    walletPartnerIds: new Set([
      "partner-cathay-pacific-asia-miles",
      "partner-air-france-klm-flying-blue",
    ]),
  }).map((c) => c.id);

  assert.ok(vxOnly.includes("change-industry-cathay-partner-deval-2027"));
  assert.ok(vxOnly.includes("change-industry-flying-blue-award-bundles-2026"));
  assert.ok(!vxOnly.includes("change-bilt-jal-added-2025"));

  const amexGoldOnly = filterCardChanges(CREDIT_CARD_CHANGES, {
    walletOnly: true,
    walletCardIds: new Set(["card-amex-gold"]),
    walletEcosystemIds: new Set(["amex-mr"]),
    walletPartnerIds: new Set(["partner-cathay-pacific-asia-miles"]),
  }).map((c) => c.id);

  assert.ok(amexGoldOnly.includes("change-amex-mr-etihad-hawaiian-dropped"));
  assert.ok(amexGoldOnly.includes("change-amex-cathay-ratio-cut-2026"));
});

function makeBreakEvenCard(overrides: Partial<BreakEvenCard> = {}): BreakEvenCard {
  return {
    id: "card-be-test",
    name: "Test Card",
    issuer: "chase",
    pointsCurrency: "ultimate_rewards",
    pointsCurrencyName: "Ultimate Rewards",
    ecosystemId: "eco-chase-ur",
    annualFee: 250,
    earnRates: [
      { id: "er-1", cardId: "card-be-test", category: "dining", categoryLabel: "Dining", multiplier: 3 },
      { id: "er-2", cardId: "card-be-test", category: "other", categoryLabel: "Everything Else", multiplier: 1 },
    ],
    benefits: [],
    ...overrides,
  };
}

test("break-even: $0 annual fee yields recoveryPercent === null and status === 'zero-fee' without NaN/Infinity", () => {
  const zeroFeeCard = makeBreakEvenCard({
    id: "card-zero-af",
    annualFee: 0,
    benefits: [
      makeTestBenefit({
        id: "b-zero",
        cardId: "card-zero-af",
        type: "credit",
        annualValue: 60,
        resetPeriod: "annual",
        usedValue: 60,
        annualCompletion: { "2026": 60 },
      }),
    ],
  });

  const result = calculateCardBreakEven({
    card: zeroFeeCard,
    mode: "combined",
    referenceDate: parseLocalDate("2026-06-15"),
    estimatedRewardsYield: 180,
    hasBudgetData: true,
  });

  assert.equal(result.recoveryPercent, null);
  assert.equal(result.status, "zero-fee");
  assert.equal(result.barWidthPercent, 0);
  assert.equal(result.creditsBarPercent, 0);
  assert.equal(result.rewardsBarPercent, 0);
  assert.equal(Number.isFinite(result.netValue), true);
  assert.equal(result.netValue, 240);
});

test("break-even: >100% recovery clamps barWidthPercent and segment sum to <=100 while preserving exact recoveryPercent", () => {
  const card = makeBreakEvenCard({
    annualFee: 250,
    benefits: [
      makeTestBenefit({
        id: "b-credit",
        type: "credit",
        annualValue: 200,
        resetPeriod: "annual",
        usedValue: 200,
        annualCompletion: { "2026": 200 },
      }),
    ],
  });

  const result = calculateCardBreakEven({
    card,
    mode: "combined",
    referenceDate: parseLocalDate("2026-06-15"),
    estimatedRewardsYield: 210, // (200 + 210) / 250 = 164%
    hasBudgetData: true,
  });

  assert.equal(result.recoveryPercent, 164);
  assert.equal(result.barWidthPercent, 100);
  assert.ok(result.creditsBarPercent + result.rewardsBarPercent <= 100);
  assert.equal(result.creditsBarPercent, 80);
  assert.equal(result.rewardsBarPercent, 20);
  assert.equal(result.status, "recovered");
  assert.equal(result.netValue, 160);
});

test("break-even: 'credits-only' mode excludes estimatedRewardsYield from totals, recoveryPercent, and bar", () => {
  const card = makeBreakEvenCard({
    annualFee: 500,
    benefits: [
      makeTestBenefit({
        id: "b-credit",
        type: "credit",
        annualValue: 300,
        resetPeriod: "annual",
        usedValue: 200,
        annualCompletion: { "2026": 200 },
      }),
    ],
  });

  const result = calculateCardBreakEven({
    card,
    mode: "credits-only",
    referenceDate: parseLocalDate("2026-06-15"),
    estimatedRewardsYield: 450,
    hasBudgetData: true,
  });

  assert.equal(result.creditsUsed, 200);
  assert.equal(result.estimatedRewardsYield, 450);
  assert.equal(result.totalRecovered, 200);
  assert.equal(result.netValue, -300);
  assert.equal(result.recoveryPercent, 40);
  assert.equal(result.rewardsBarPercent, 0);
  assert.equal(result.creditsBarPercent, 40);
  assert.equal(result.status, "partial");
});

test("break-even: zero-budget state sets hasBudgetData === false and estimatedRewardsYield === 0", () => {
  const emptySpend = {
    dining: 0,
    groceries: 0,
    gas: 0,
    travel: 0,
    transit: 0,
    streaming: 0,
    other: 0,
  };
  assert.equal(hasMonthlySpendBudget(emptySpend), false);

  const card = makeBreakEvenCard({ annualFee: 95 });
  const ctx = {
    pointValuations: getDefaultPointValuations(),
    programValuations: {},
    transferPartners: getDefaultTransferPartners(),
    transferEcosystems: getDefaultTransferEcosystems(),
  };

  const yieldResult = calculateWalletRewardsYieldByCard([card], emptySpend, ctx);
  assert.equal(yieldResult.hasBudgetData, false);
  assert.equal(yieldResult.totalRewardsYield, 0);
  assert.equal(yieldResult.yieldByCardId.get(card.id), 0);

  const walletResult = calculateWalletBreakEven({
    cards: [card],
    optimizerMonthlySpend: emptySpend,
    valuationCtx: ctx,
    mode: "combined",
    referenceDate: parseLocalDate("2026-06-15"),
  });
  assert.equal(walletResult.summary.hasBudgetData, false);
  assert.equal(walletResult.summary.estimatedRewardsYield, 0);
  assert.equal(walletResult.summary.totalRecovered, 0);
});

test("break-even: non-monetary perks and ended credits are excluded from creditsUsed and creditsPotential", () => {
  const card = makeBreakEvenCard({
    annualFee: 300,
    benefits: [
      makeTestBenefit({
        id: "b-active-credit",
        type: "credit",
        annualValue: 150,
        resetPeriod: "annual",
        usedValue: 100,
        annualCompletion: { "2026": 100 },
      }),
      makeTestBenefit({
        id: "b-perk",
        type: "perk",
        annualValue: 500,
        resetPeriod: "annual",
        usedValue: 500,
        annualCompletion: { "2026": 500 },
      }),
      makeTestBenefit({
        id: "b-ended-credit",
        type: "credit",
        annualValue: 200,
        resetPeriod: "annual",
        usedValue: 200,
        annualCompletion: { "2026": 200 },
        endDate: "2026-06-14",
      }),
    ],
  });

  const result = calculateCardBreakEven({
    card,
    mode: "credits-only",
    referenceDate: parseLocalDate("2026-06-15"),
  });

  assert.equal(result.creditsUsed, 100);
  assert.equal(result.creditsPotential, 150);
  assert.equal(result.totalRecovered, 100);
  assert.equal(result.netValue, -200);
});

test("break-even: monthly spend updates yield dynamically when budget changes from $0", () => {
  const emptySpend = {
    dining: 0,
    groceries: 0,
    travel: 0,
    airfare: 0,
    hotels: 0,
    transit: 0,
    gas: 0,
    streaming: 0,
    online_shopping: 0,
    drugstores: 0,
    home_improvement: 0,
    rent: 0,
    other: 0,
  };
  assert.equal(hasMonthlySpendBudget(emptySpend), false);

  const card = makeBreakEvenCard({ annualFee: 500 });
  const ctx = {
    pointValuations: getDefaultPointValuations(),
    programValuations: {},
    transferPartners: getDefaultTransferPartners(),
    transferEcosystems: getDefaultTransferEcosystems(),
  };

  const zeroResult = calculateWalletBreakEven({
    cards: [card],
    optimizerMonthlySpend: emptySpend,
    valuationCtx: ctx,
    mode: "combined",
    referenceDate: parseLocalDate("2026-06-15"),
  });
  assert.equal(zeroResult.summary.hasBudgetData, false);
  assert.equal(zeroResult.summary.estimatedRewardsYield, 0);
  assert.equal(zeroResult.summary.netValue, -500);

  const updated500 = calculateWalletBreakEven({
    cards: [card],
    optimizerMonthlySpend: { ...emptySpend, dining: 500 },
    valuationCtx: ctx,
    mode: "combined",
    referenceDate: parseLocalDate("2026-06-15"),
  });
  assert.equal(updated500.summary.hasBudgetData, true);
  assert.ok(updated500.summary.estimatedRewardsYield > 0);
  assert.equal(
    updated500.summary.netValue,
    updated500.summary.estimatedRewardsYield - 500
  );

  const updated1000 = calculateWalletBreakEven({
    cards: [card],
    optimizerMonthlySpend: { ...emptySpend, dining: 1000 },
    valuationCtx: ctx,
    mode: "combined",
    referenceDate: parseLocalDate("2026-06-15"),
  });
  assert.equal(
    updated1000.summary.estimatedRewardsYield,
    updated500.summary.estimatedRewardsYield * 2
  );
});

test("advanceResetDate guards invalid dates without returning NaN-NaN-NaN", () => {
  const fromEmpty = advanceResetDate("", "monthly");
  assert.match(fromEmpty, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(fromEmpty.includes("NaN"), false);

  const fromGarbage = advanceResetDate("not-a-date", "annual");
  assert.match(fromGarbage, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(fromGarbage.includes("NaN"), false);

  assert.equal(advanceResetDate("2026-05-01", "one_time"), "2026-05-01");
});

test("calculateBenefitUsedValue handles <$6 monthly and <$2 quarterly rounding fallbacks", () => {
  const lowMonthly = makeTestBenefit({
    annualValue: 4,
    perceivedValue: 4,
    resetPeriod: "monthly",
    monthlyCompletion: { "2026-01": true, "2026-02": true, "2026-03": true },
  });
  assert.equal(getBenefitMonthlyValue(lowMonthly), 0);
  assert.equal(calculateBenefitUsedValue(lowMonthly, 2026), 1);

  const lowQuarterly = makeTestBenefit({
    annualValue: 1,
    perceivedValue: 1,
    resetPeriod: "quarterly",
    quarterlyCompletion: { "2026-Q1": true },
  });
  assert.equal(getBenefitQuarterlyValue(lowQuarterly), 0);
  assert.equal(calculateBenefitUsedValue(lowQuarterly, 2026), 1);
});

test("annual benefit cycle resolves cycleStartYear !== currentYear and reads matching annualCompletion", () => {
  const refDate = parseLocalDate("2026-06-15");
  const renewalDate = "2025-11-15";
  const annualBenefit = makeTestBenefit({
    annualValue: 300,
    resetPeriod: "cardmember_year",
    resetDate: "2026-11-15",
    annualCompletion: { "2025": 150, "2026": 0 },
  });

  const cycleYear = getAnnualBenefitCycleYear(annualBenefit, renewalDate, refDate);
  assert.equal(cycleYear, 2025);
  assert.equal(
    calculateBenefitUsedValue(annualBenefit, cycleYear, refDate, renewalDate),
    150
  );
});

test("isCuratedCatalogCard and formatCurrencyExact enforce catalog and currency invariants", () => {
  assert.equal(isCuratedCatalogCard({ id: "card-chase-sapphire-preferred", isCustom: false }), true);
  assert.equal(isCuratedCatalogCard({ id: "custom-123", isCustom: true }), false);
  assert.equal(isCuratedCatalogCard({ id: "cardapi-amex-gold", isCustom: false }), false);

  assert.equal(formatCurrencyExact(12.345), "$12.35");
  assert.equal(formatCurrencyExact(NaN), "$0.00");
});

test("formatBenefitEndNote hides 'Activate by' notices when activatedDate is set and restores when cleared", () => {
  const withActivation = {
    endDate: "2027-12-31",
    endNote: "Activate by Dec 31, 2027 (12-mo promo: $10/mo if ≥ Sep 1, 2026; $10/qtr if earlier)",
    activatedDate: "2026-10-01",
  };
  assert.equal(formatBenefitEndNote(withActivation), null);

  const withoutActivation = {
    ...withActivation,
    activatedDate: undefined,
  };
  assert.equal(
    formatBenefitEndNote(withoutActivation),
    "Activate by Dec 31, 2027 (12-mo promo: $10/mo if ≥ Sep 1, 2026; $10/qtr if earlier)"
  );

  // Non-activation "Ends ..." notices remain visible even if activatedDate is present
  assert.equal(
    formatBenefitEndNote({
      endDate: "2027-12-31",
      endNote: "Ends Dec 31, 2027 (Chase Instacart partnership)",
      activatedDate: "2026-10-01",
    }),
    "Ends Dec 31, 2027 (Chase Instacart partnership)"
  );
});

test("catalog benefits only attach sunset warnings for near-term end dates (no 2029+ warnings)", () => {
  const maxAllowedEndDate = "2028-06-30";
  for (const benefit of getDefaultBenefits()) {
    if (benefit.endDate) {
      assert.ok(
        benefit.endDate <= maxAllowedEndDate,
        `Expected ${benefit.id} endDate (${benefit.endDate}) to be <= ${maxAllowedEndDate}; extended benefits should omit endDate/endNote`
      );
    }
    if (benefit.endNote) {
      assert.ok(
        !benefit.endNote.includes("2029"),
        `Expected ${benefit.id} endNote not to warn about 2029+: ${benefit.endNote}`
      );
    }
  }
});

test("getBenefitEffectiveEndDate, isBenefitEnded, and isBenefitEndedForMonth respect activatedDate", () => {
  // 1-year Apple TV+ offer activated on Dec 15, 2026 expires Dec 15, 2027 (past the Dec 31, 2026 activate-by deadline)
  const appleTvActive = {
    name: "Complimentary Apple TV+ (1 Year)",
    description: "Complimentary 1-year Apple TV+ subscription (activate by Dec 31, 2026)",
    endDate: "2026-12-31",
    endNote: "Activate by Dec 31, 2026 (1-yr Apple TV+ offer expires)",
    activatedDate: "2026-12-15",
  };
  assert.equal(getBenefitEffectiveEndDate(appleTvActive), "2027-12-15");
  assert.equal(isBenefitEnded(appleTvActive, parseLocalDate("2027-01-15")), false);
  assert.equal(isBenefitEnded(appleTvActive, parseLocalDate("2027-12-16")), true);

  // 6-month DashPass trial clamps month-end dates safely (Aug 31 + 6 months -> Feb 28)
  const dashPass6Mo = {
    name: "DoorDash DashPass (6 Months)",
    description: "Complimentary 6-month DashPass trial when activated by 2027-12-31",
    endDate: "2027-12-31",
    endNote: "Activate by Dec 31, 2027 (6-month complimentary DashPass trial)",
    activatedDate: "2026-08-31",
  };
  assert.equal(getBenefitEffectiveEndDate(dashPass6Mo), "2027-02-28");
  assert.equal(isBenefitEnded(dashPass6Mo, parseLocalDate("2027-02-28")), false);
  assert.equal(isBenefitEnded(dashPass6Mo, parseLocalDate("2027-03-01")), true);

  // 12-mo promo with a hard "through 2027-12-31" cap expires at min(activatedDate + 12mo, 2027-12-31)
  const doorDashCreditEarly = {
    name: "$10 DoorDash Grocery/Retail Credit",
    description:
      "$120 total annual, Up to $10/month promo credit on eligible non-restaurant DoorDash orders during 12-mo DashPass when activated ≥ 2026-09-01 ($10/qtr if activated earlier) through 2027-12-31",
    endDate: "2027-12-31",
    endNote: "Activate by Dec 31, 2027 (12-mo promo: $10/mo if ≥ Sep 1, 2026; $10/qtr if earlier)",
    activatedDate: "2026-10-01",
  };
  assert.equal(getBenefitEffectiveEndDate(doorDashCreditEarly), "2027-10-01");
  assert.equal(isBenefitEndedForMonth(doorDashCreditEarly, 2027, 9, parseLocalDate("2027-01-01")), false); // Oct 2027 active
  assert.equal(isBenefitEndedForMonth(doorDashCreditEarly, 2027, 10, parseLocalDate("2027-01-01")), true); // Nov 2027 ended

  const doorDashCreditLate = {
    ...doorDashCreditEarly,
    activatedDate: "2027-06-01",
  };
  assert.equal(getBenefitEffectiveEndDate(doorDashCreditLate), "2027-12-31");
});
