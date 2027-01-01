import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  addCalendarMonthsClamped,
  advanceResetDate,
  calculateBenefitUsedValue,
  calculateCardCreditStats,
  calculateWalletCreditSummary,
  formatBenefitEndNote,
  formatCurrencyExact,
  formatDate,
  formatDaysCountdown,
  getAnnualAnniversaryCycle,
  getAnnualBenefitCycleYear,
  getBenefitEffectiveEndDate,
  getBenefitMonthlyValue,
  getBenefitPerceivedValue,
  getBenefitQuarterlyValue,
  getBenefitSemiAnnualHalfValue,
  getBenefitTermResetInfo,
  getBonusStatus,
  getSemiAnnualCompletionTargetRaw,
  isBenefitEnded,
  isBenefitEndedForMonth,
  isCuratedCatalogCard,
  isSemiAnnualPeriodCompleted,
  parseLocalDate,
  toISODateString,
} from "../lib/utils";
import {
  DEFAULT_CARD_IMAGE_URLS,
  normalizeCardImageUrl,
  resolveCardArtworkUrl,
} from "../lib/card-artwork";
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
import {
  buildSyncedCardMetadataPatch,
  getReplacedSnapshotBonusIds,
} from "../lib/db-sync";
import {
  matchCandidateToExistingCard,
  resolveCanonicalCardId,
} from "../lib/cardapi-mapping";
import { normalizeCardApiCard } from "../lib/server/cardapi";
import type { Benefit } from "../lib/types";
import { makeTestBenefit, makeTestCard } from "./helpers";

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
  const ref2026 = parseLocalDate("2026-06-15");
  assert.equal(getBenefitSemiAnnualHalfValue(semiAnnual), 300);
  assert.equal(isSemiAnnualPeriodCompleted(semiAnnual, 2, 2026, ref2026), false); // March (H1)
  const h1Target = getSemiAnnualCompletionTargetRaw(semiAnnual, 2);
  assert.equal(h1Target, 300);

  const afterH1: Benefit = { ...semiAnnual, usedValue: h1Target };
  assert.equal(isSemiAnnualPeriodCompleted(afterH1, 2, 2026, ref2026), true); // H1 done
  assert.equal(isSemiAnnualPeriodCompleted(afterH1, 10, 2026, ref2026), false); // Nov (H2) still open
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

test("resolveCardArtworkUrl resolves catalog cards accurately, respects custom cards, and prevents false fuzzy matches", () => {
  // All mapped artwork files must exist in public/cards/
  for (const [cardId, url] of Object.entries(DEFAULT_CARD_IMAGE_URLS)) {
    assert.ok(url.startsWith("/cards/") && url.endsWith(".webp"), `${cardId} invalid URL: ${url}`);
    const filePath = path.join(process.cwd(), "public", url.slice(1));
    assert.equal(fs.existsSync(filePath), true, `Missing card artwork file for ${cardId}: ${filePath}`);
  }

  // Every curated seed card resolves to its configured imageUrl by id or by name
  for (const card of getDefaultCards()) {
    assert.equal(
      resolveCardArtworkUrl({ id: card.id, name: card.name }),
      card.imageUrl,
      `Seed artwork mismatch by id for ${card.id}`
    );
    assert.equal(
      resolveCardArtworkUrl({ name: card.name }),
      card.imageUrl,
      `Seed artwork mismatch by name for ${card.id}`
    );
  }

  // Specific regression checks: Blue Cash Preferred vs Hilton Honors Surpass
  assert.equal(
    resolveCardArtworkUrl({ id: "card-amex-blue-cash-preferred", name: "Amex Blue Cash Preferred" }),
    "/cards/amex-blue-cash-preferred.webp"
  );
  assert.equal(
    resolveCardArtworkUrl({ name: "American Express Blue Cash Preferred Card" }),
    "/cards/amex-blue-cash-preferred.webp"
  );
  assert.equal(
    resolveCardArtworkUrl({ id: "cardapi-blue-cash-preferred-card" }),
    "/cards/amex-blue-cash-preferred.webp"
  );
  assert.equal(
    resolveCardArtworkUrl({ id: "card-amex-hilton-surpass", name: "Hilton Honors Surpass" }),
    "/cards/hilton-surpass.webp"
  );
  assert.equal(
    resolveCardArtworkUrl({ name: "Amex Hilton Honors Surpass" }),
    "/cards/hilton-surpass.webp"
  );

  // Custom cards without explicit imageUrl never fall back to catalog matching
  assert.equal(
    resolveCardArtworkUrl({ id: "custom-1", name: "Amex Gold", isCustom: true }),
    undefined
  );
  assert.equal(
    resolveCardArtworkUrl({ id: "custom-2", name: "Chase Sapphire Preferred" }),
    undefined
  );
  assert.equal(
    resolveCardArtworkUrl({
      id: "custom-3",
      name: "My Custom Card",
      imageUrl: "/cards/amex-blue-cash-preferred.png",
      isCustom: true,
    }),
    "/cards/amex-blue-cash-preferred.webp"
  );

  // Guard against false fuzzy matches on generic words, variants, and ambiguous IDs
  assert.equal(
    resolveCardArtworkUrl({ id: "cardapi-mastercard-gold-card", name: "Mastercard Gold Card" }),
    undefined
  );
  assert.equal(
    resolveCardArtworkUrl({ id: "cardapi-visa-platinum-credit-card", name: "Visa Platinum Credit Card" }),
    undefined
  );
  assert.equal(
    resolveCardArtworkUrl({
      id: "cardapi-discover-it-balance-transfer-credit-card",
      name: "Discover it Balance Transfer Credit Card",
    }),
    undefined
  );
  assert.equal(
    resolveCardArtworkUrl({
      id: "cardapi-capital-one-spark-miles",
      name: "Capital One Venture Business",
    }),
    "/cards/capital-one-venture-business.webp"
  );
  assert.equal(
    resolveCardArtworkUrl({
      id: "cardapi-capital-one-savor-rewards-for-students",
      name: "Capital One Savor Student Rewards",
    }),
    undefined
  );
  assert.equal(resolveCardArtworkUrl({ name: "Amex Blue Cash Preferred Clone" }), undefined);
  assert.equal(resolveCardArtworkUrl({ id: "card-gold" }), undefined);
  assert.equal(resolveCardArtworkUrl({ id: "card-preferred" }), undefined);
  assert.equal(resolveCardArtworkUrl({ id: "card-it" }), undefined);
  assert.equal(normalizeCardImageUrl("/cards/amex-gold.png"), "/cards/amex-gold.webp");
});

test("getBenefitTermResetInfo and advanceResetDate preserve end-of-month reset dates across variable-length months", () => {
  // Dec 2026 regression: prior Nov 30, Feb 28, or ratcheted Dec 30 resetDates must still resolve to Dec 31 (17d left as of Dec 14)
  const dec14 = parseLocalDate("2026-12-14");
  for (const seedResetDate of ["2026-12-31", "2026-11-30", "2026-12-30", "2026-02-28", "2024-02-29"]) {
    const monthly = makeTestBenefit({ resetPeriod: "monthly", resetDate: seedResetDate });
    const decInfo = getBenefitTermResetInfo(monthly, 2026, 11, dec14);
    assert.equal(decInfo.dateStr, "2026-12-31", `Expected Dec 31 for seed resetDate ${seedResetDate}`);
    assert.equal(formatDate(decInfo.dateStr), "Dec 31, 2026");
    assert.equal(decInfo.daysLeft, 17);
  }

  // Non-leap February (28 days), leap February (29 days), April (30 days), January (31 days)
  const endOfMonthBenefit = makeTestBenefit({ resetPeriod: "monthly", resetDate: "2026-11-30" });
  const febNonLeap = getBenefitTermResetInfo(endOfMonthBenefit, 2026, 1, parseLocalDate("2026-02-14"));
  assert.equal(febNonLeap.dateStr, "2026-02-28");
  assert.equal(formatDate(febNonLeap.dateStr), "Feb 28, 2026");
  assert.equal(febNonLeap.daysLeft, 14);

  const febLeap = getBenefitTermResetInfo(endOfMonthBenefit, 2024, 1, parseLocalDate("2024-02-14"));
  assert.equal(febLeap.dateStr, "2024-02-29");
  assert.equal(formatDate(febLeap.dateStr), "Feb 29, 2024");
  assert.equal(febLeap.daysLeft, 15);

  const apr = getBenefitTermResetInfo(endOfMonthBenefit, 2026, 3, parseLocalDate("2026-04-14"));
  assert.equal(apr.dateStr, "2026-04-30");
  assert.equal(formatDate(apr.dateStr), "Apr 30, 2026");
  assert.equal(apr.daysLeft, 16);

  const jan = getBenefitTermResetInfo(endOfMonthBenefit, 2026, 0, parseLocalDate("2026-01-14"));
  assert.equal(jan.dateStr, "2026-01-31");
  assert.equal(formatDate(jan.dateStr), "Jan 31, 2026");
  assert.equal(jan.daysLeft, 17);

  // Explicit custom statement closing days (1-28) remain preserved across months
  const customClosing = makeTestBenefit({ resetPeriod: "monthly", resetDate: "2026-11-15" });
  assert.deepEqual(getBenefitTermResetInfo(customClosing, 2026, 11, dec14), {
    dateStr: "2026-12-15",
    daysLeft: 1,
  });
  assert.deepEqual(getBenefitTermResetInfo(customClosing, 2026, 1, parseLocalDate("2026-02-10")), {
    dateStr: "2026-02-15",
    daysLeft: 5,
  });

  // advanceResetDate monthly rollovers preserve end-of-month instead of ratcheting to 30 or 28
  assert.equal(advanceResetDate("2026-11-30", "monthly"), "2026-12-31");
  assert.equal(advanceResetDate("2026-12-30", "monthly"), "2027-01-31");
  assert.equal(advanceResetDate("2026-01-31", "monthly"), "2026-02-28");
  assert.equal(advanceResetDate("2026-02-28", "monthly"), "2026-03-31");
  assert.equal(advanceResetDate("2024-01-31", "monthly"), "2024-02-29");
  assert.equal(advanceResetDate("2024-02-29", "monthly"), "2024-03-31");
  assert.equal(advanceResetDate("2026-11-15", "monthly"), "2026-12-15");

  // Non-monthly resetPeriod branches remain intact
  assert.deepEqual(
    getBenefitTermResetInfo(makeTestBenefit({ resetPeriod: "quarterly" }), 2026, 11, dec14),
    { dateStr: "2026-12-31", daysLeft: 17 }
  );
  assert.deepEqual(
    getBenefitTermResetInfo(makeTestBenefit({ resetPeriod: "semi_annual" }), 2026, 3, parseLocalDate("2026-04-14")),
    { dateStr: "2026-06-30", daysLeft: 77 }
  );
  assert.deepEqual(
    getBenefitTermResetInfo(makeTestBenefit({ resetPeriod: "calendar_year" }), 2026, 11, dec14),
    { dateStr: "2026-12-31", daysLeft: 17 }
  );
  assert.deepEqual(
    getBenefitTermResetInfo(
      makeTestBenefit({ resetPeriod: "four_years", resetDate: "2030-12-01" }),
      2026,
      11,
      dec14
    ),
    { dateStr: "2030-12-01", daysLeft: 1448 }
  );
});

test("formatDaysCountdown formats <=365d as days and >365d as rounded approximate years", () => {
  assert.equal(formatDaysCountdown(0), "0d");
  assert.equal(formatDaysCountdown(-5), "0d");
  assert.equal(formatDaysCountdown(Number.NaN), "0d");
  assert.equal(formatDaysCountdown(17), "17d");
  assert.equal(formatDaysCountdown(365), "365d");
  assert.equal(formatDaysCountdown(366), "~1 yr");
  assert.equal(formatDaysCountdown(547), "~1 yr");
  assert.equal(formatDaysCountdown(548), "~2 yrs");
  assert.equal(formatDaysCountdown(730), "~2 yrs");
  assert.equal(formatDaysCountdown(1448), "~4 yrs");
});

test("getBonusStatus derives active/upcoming/expired from dates while preserving isActive kill-switch", () => {
  const today = "2026-12-21";

  // Active within window and on exact startDate / endDate boundaries
  assert.equal(
    getBonusStatus({ startDate: "2026-12-01", endDate: "2026-12-31", isActive: true }, today),
    "active"
  );
  assert.equal(
    getBonusStatus({ startDate: "2026-12-21", endDate: "2026-12-31", isActive: true }, today),
    "active"
  );
  assert.equal(
    getBonusStatus({ startDate: "2026-12-01", endDate: "2026-12-21", isActive: true }, today),
    "active"
  );

  // Auto-expires when endDate < today even if isActive is still true
  assert.equal(
    getBonusStatus({ startDate: "2026-11-16", endDate: "2026-12-20", isActive: true }, today),
    "expired"
  );

  // Upcoming when startDate > today
  assert.equal(
    getBonusStatus({ startDate: "2026-12-22", endDate: "2027-01-15", isActive: true }, today),
    "upcoming"
  );

  // Manual kill-switch (isActive: false) forces expired inside active or upcoming window
  assert.equal(
    getBonusStatus({ startDate: "2026-12-01", endDate: "2026-12-31", isActive: false }, today),
    "expired"
  );
  assert.equal(
    getBonusStatus({ startDate: "2026-12-22", endDate: "2027-01-15", isActive: false }, today),
    "expired"
  );

  // Invalid or missing endDate safely resolves to expired
  assert.equal(
    getBonusStatus({ startDate: "2026-12-01", endDate: "", isActive: true }, today),
    "expired"
  );
  assert.equal(
    getBonusStatus({ startDate: "2026-12-01", endDate: "2026-02-30", isActive: true }, today),
    "expired"
  );
});

test("calculateCardBreakEven and calculateWalletBreakEven honor renewalDate !== resetDate and match calculateCardCreditStats", () => {
  const refDate = parseLocalDate("2026-06-15");
  const renewalDate = "2025-11-15";
  const annualBenefit = makeTestBenefit({
    id: "b-annual-cycle",
    cardId: "card-be-cycle",
    type: "credit",
    annualValue: 300,
    resetPeriod: "cardmember_year",
    resetDate: "2026-03-15",
    usedValue: 0,
    annualCompletion: { "2025": 300, "2026": 0 },
  });
  const card = makeBreakEvenCard({
    id: "card-be-cycle",
    annualFee: 450,
    benefits: [annualBenefit],
  });

  const creditStats = calculateCardCreditStats(card, refDate, renewalDate);
  assert.equal(creditStats.totalUsedValue, 300);
  assert.equal(creditStats.totalCreditValue, 300);

  const cardBe = calculateCardBreakEven({
    card,
    mode: "credits-only",
    referenceDate: refDate,
    renewalDate,
  });
  assert.equal(cardBe.creditsUsed, 300);
  assert.equal(cardBe.netValue, -150);

  const ctx = {
    pointValuations: getDefaultPointValuations(),
    programValuations: {},
    transferPartners: getDefaultTransferPartners(),
    transferEcosystems: getDefaultTransferEcosystems(),
  };
  const walletBe = calculateWalletBreakEven({
    cards: [card],
    optimizerMonthlySpend: {},
    valuationCtx: ctx,
    mode: "credits-only",
    referenceDate: refDate,
    renewalDatesByCardId: new Map([[card.id, renewalDate]]),
  });
  assert.equal(walletBe.summary.creditsUsed, 300);

  const walletSummary = calculateWalletCreditSummary(
    [{ card, userCard: { renewalDate } }],
    refDate
  );
  assert.equal(walletSummary.totalUsedValue, walletBe.summary.creditsUsed);
  assert.equal(walletSummary.totalAnnualFees, 450);
});

test("getAnnualAnniversaryCycle leap-day fallback and addCalendarMonthsClamped preserve month-end bounds", () => {
  const leapCycle = getAnnualAnniversaryCycle(undefined, parseLocalDate("2024-02-29"));
  assert.equal(leapCycle.lastAnniversaryDate, "2024-02-29");
  assert.equal(leapCycle.nextAnniversaryDate, "2025-02-28");

  assert.equal(addCalendarMonthsClamped("2026-01-31", 1), "2026-02-28");
  assert.equal(addCalendarMonthsClamped("2024-01-31", 1), "2024-02-29");
  assert.equal(addCalendarMonthsClamped("2026-07-31", 7), "2027-02-28");
});

test("isPortalOrPromoCategoryRate and selectBestCategoryRate filter portal airfare and hotels rates", () => {
  const card = {
    earnRates: [
      { id: "er-air-portal", cardId: "c1", category: "airfare" as const, categoryLabel: "Flights via Chase Travel", multiplier: 5 },
      { id: "er-hotel-portal", cardId: "c1", category: "hotels" as const, categoryLabel: "Hotels via Portal", multiplier: 10 },
      { id: "er-other", cardId: "c1", category: "other" as const, categoryLabel: "Everything Else", multiplier: 1 },
    ],
  };

  assert.equal(isPortalOrPromoCategoryRate(card.earnRates[0]), true);
  assert.equal(isPortalOrPromoCategoryRate(card.earnRates[1]), true);
  assert.equal(selectBestCategoryRate(card, "airfare")?.multiplier, 1);
  assert.equal(selectBestCategoryRate(card, "hotels")?.multiplier, 1);
  assert.equal(selectBestCategoryRate(card, "airfare", { includePortalAndPromoRates: true })?.multiplier, 5);
  assert.equal(selectBestCategoryRate(card, "hotels", { includePortalAndPromoRates: true })?.multiplier, 10);
});

test("normalizeCardApiCard, cardapi-mapping, and db-sync preserve curated annualFee when upstream fee is null", () => {
  const normalizedNullFee = normalizeCardApiCard({
    slug: "chase-sapphire-preferred-credit-card",
    name: "Chase Sapphire Preferred® Credit Card",
    annual_fee: null,
    issuers: { slug: "chase", name: "Chase" },
    reward_currency: "Ultimate Rewards",
    reward_currency_name: "Ultimate Rewards",
  });
  assert.equal(normalizedNullFee.card.id, "card-chase-sapphire-preferred");
  assert.equal(normalizedNullFee.card.annualFee, undefined);

  const patch = buildSyncedCardMetadataPatch(normalizedNullFee, "personal");
  assert.equal("annualFee" in patch, false);

  const curatedCsp = makeTestCard({
    id: "card-chase-sapphire-preferred",
    name: "Chase Sapphire Preferred",
    issuer: "chase",
    annualFee: 95,
  });
  assert.equal(
    matchCandidateToExistingCard(
      { slug: "chase-sapphire-preferred-credit-card", name: "Sapphire Preferred", issuer: "chase" },
      [curatedCsp]
    )?.id,
    "card-chase-sapphire-preferred"
  );
  assert.equal(
    resolveCanonicalCardId("chase-sapphire-preferred-credit-card"),
    "card-chase-sapphire-preferred"
  );

  const replaced = getReplacedSnapshotBonusIds(
    [
      { id: "sample-bonus-1", cardId: "c1", partnerId: "p1", bonusPercent: 20, startDate: "2026-01-01", endDate: "2026-02-01", notes: "", isActive: true },
      { id: "live-wsc-old", cardId: "c1", partnerId: "p1", bonusPercent: 25, startDate: "2026-02-01", endDate: "2026-03-01", notes: "", isActive: true },
      { id: "custom-user-1", cardId: "c1", partnerId: "p1", bonusPercent: 30, startDate: "2026-03-01", endDate: "2026-04-01", notes: "", isActive: true },
    ],
    [
      { id: "live-wsc-new", cardId: "c1", partnerId: "p1", bonusPercent: 30, startDate: "2026-12-01", endDate: "2026-12-31", notes: "", isActive: true },
    ]
  );
  assert.equal(replaced.has("sample-bonus-1"), true);
  assert.equal(replaced.has("live-wsc-old"), true);
  assert.equal(replaced.has("custom-user-1"), false);

  // Fallback for active bonus missing `starts` uses today's date so status is 'active', not 'upcoming'
  const today = "2026-12-21";
  assert.equal(
    getBonusStatus({ startDate: today, endDate: "2027-01-15", isActive: true }, today),
    "active"
  );
});

test("hidden credits are excluded from calculateCardCreditStats and break-even calculations", () => {
  const refDate = parseLocalDate("2026-06-15");
  const mixedCard = makeBreakEvenCard({
    id: "card-hidden-mixed",
    annualFee: 300,
    benefits: [
      makeTestBenefit({
        id: "b-visible",
        type: "credit",
        annualValue: 150,
        resetPeriod: "annual",
        usedValue: 100,
        annualCompletion: { "2026": 100 },
      }),
      makeTestBenefit({
        id: "b-hidden",
        type: "credit",
        annualValue: 200,
        resetPeriod: "annual",
        usedValue: 200,
        annualCompletion: { "2026": 200 },
        isHidden: true,
      }),
    ],
  });

  const stats = calculateCardCreditStats(mixedCard, refDate);
  assert.equal(stats.activeCredits.length, 1);
  assert.equal(stats.activeCredits[0].id, "b-visible");
  assert.equal(stats.totalCreditValue, 150);
  assert.equal(stats.totalUsedValue, 100);
  assert.equal(stats.utilizationPct, 67);
  assert.equal(stats.netUsed, -200);

  const cardBe = calculateCardBreakEven({
    card: mixedCard,
    mode: "credits-only",
    referenceDate: refDate,
  });
  assert.equal(cardBe.creditsUsed, 100);
  assert.equal(cardBe.creditsPotential, 150);
  assert.equal(cardBe.totalRecovered, 100);
  assert.equal(cardBe.netValue, -200);

  const allHiddenCard = makeBreakEvenCard({
    id: "card-all-hidden",
    annualFee: 250,
    benefits: [
      makeTestBenefit({
        id: "b-only-hidden",
        type: "credit",
        annualValue: 300,
        resetPeriod: "annual",
        usedValue: 300,
        annualCompletion: { "2026": 300 },
        isHidden: true,
      }),
    ],
  });

  const allHiddenStats = calculateCardCreditStats(allHiddenCard, refDate);
  assert.equal(allHiddenStats.activeCredits.length, 0);
  assert.equal(allHiddenStats.totalCreditValue, 0);
  assert.equal(allHiddenStats.totalUsedValue, 0);
  assert.equal(allHiddenStats.utilizationPct, 0);
  assert.equal(allHiddenStats.netUsed, -250);

  const ctx = {
    pointValuations: getDefaultPointValuations(),
    programValuations: {},
    transferPartners: getDefaultTransferPartners(),
    transferEcosystems: getDefaultTransferEcosystems(),
  };
  const walletBe = calculateWalletBreakEven({
    cards: [mixedCard, allHiddenCard],
    optimizerMonthlySpend: {},
    valuationCtx: ctx,
    mode: "credits-only",
    referenceDate: refDate,
  });
  assert.equal(walletBe.summary.creditsUsed, 100);
  assert.equal(walletBe.summary.creditsPotential, 150);
  assert.equal(walletBe.summary.netValue, -450);
});

test("annualFeeWaived zeroes only the waived card fee in card and wallet break-even calculations", () => {
  const refDate = new Date(2026, 4, 15);
  const waivedCard = makeBreakEvenCard({
    id: "card-waived",
    annualFee: 350,
    benefits: [
      makeTestBenefit({
        id: "b-waived-credit",
        cardId: "card-waived",
        type: "credit",
        annualValue: 120,
        resetPeriod: "annual",
        usedValue: 100,
        annualCompletion: { "2026": 100 },
      }),
    ],
  });
  const regularCard = makeBreakEvenCard({
    id: "card-regular",
    annualFee: 95,
    benefits: [
      makeTestBenefit({
        id: "b-regular-credit",
        cardId: "card-regular",
        type: "credit",
        annualValue: 50,
        resetPeriod: "annual",
        usedValue: 20,
        annualCompletion: { "2026": 20 },
      }),
    ],
  });

  const ctx = {
    pointValuations: getDefaultPointValuations(),
    programValuations: {},
    transferPartners: getDefaultTransferPartners(),
    transferEcosystems: getDefaultTransferEcosystems(),
  };

  const singleWaived = calculateCardBreakEven({
    card: waivedCard,
    annualFeeWaived: true,
    mode: "credits-only",
    referenceDate: refDate,
  });
  assert.equal(singleWaived.annualFee, 0);
  assert.equal(singleWaived.status, "zero-fee");
  assert.equal(singleWaived.recoveryPercent, null);
  assert.equal(singleWaived.netValue, 100);

  const singleUnwaived = calculateCardBreakEven({
    card: waivedCard,
    annualFeeWaived: false,
    mode: "credits-only",
    referenceDate: refDate,
  });
  assert.equal(singleUnwaived.annualFee, 350);
  assert.equal(singleUnwaived.netValue, -250);

  const walletWaived = calculateWalletBreakEven({
    cards: [waivedCard, regularCard],
    optimizerMonthlySpend: {},
    valuationCtx: ctx,
    mode: "credits-only",
    referenceDate: refDate,
    annualFeeWaivedByCardId: new Map([["card-waived", true]]),
  });
  assert.equal(walletWaived.summary.annualFee, 95);
  assert.equal(walletWaived.summary.creditsUsed, 120);
  assert.equal(walletWaived.summary.netValue, 25);
  assert.equal(walletWaived.byCardId.get("card-waived")?.annualFee, 0);
  assert.equal(walletWaived.byCardId.get("card-regular")?.annualFee, 95);

  const walletWaivedRecord = calculateWalletBreakEven({
    cards: [waivedCard, regularCard],
    optimizerMonthlySpend: {},
    valuationCtx: ctx,
    mode: "credits-only",
    referenceDate: refDate,
    annualFeeWaivedByCardId: { "card-waived": true, "card-regular": false },
  });
  assert.equal(walletWaivedRecord.summary.annualFee, 95);
  assert.equal(walletWaivedRecord.byCardId.get("card-waived")?.annualFee, 0);
  assert.equal(walletWaivedRecord.byCardId.get("card-regular")?.annualFee, 95);
});

test("discontinued catalog credits are excluded from active stats while keeping history", () => {
  const defaults = getDefaultBenefits();
  const platSaks = defaults.find((b) => b.id === "benefit-amex-plat-saks");
  const schwabSaks = defaults.find((b) => b.id === "benefit-plat-schwab-saks");
  assert.ok(platSaks, "expected benefit-amex-plat-saks in catalog with endDate");
  assert.ok(schwabSaks, "expected benefit-plat-schwab-saks in catalog with endDate");
  assert.equal(platSaks.endDate, "2026-06-30");
  assert.equal(schwabSaks.endDate, "2026-06-30");

  const refDate = parseLocalDate("2027-01-01");
  assert.equal(isBenefitEnded(platSaks, refDate), true);
  assert.equal(isBenefitEnded(schwabSaks, refDate), true);

  const card = makeBreakEvenCard({
    annualFee: 895,
    benefits: [
      makeTestBenefit({
        id: "active-credit",
        type: "credit",
        annualValue: 200,
        usedValue: 100,
        resetPeriod: "calendar_year",
        resetDate: "2027-12-31",
      }),
      {
        ...schwabSaks,
        usedValue: 50,
        annualCompletion: { "2026": 50 },
      },
    ],
  });

  const stats = calculateCardCreditStats(card, refDate);
  assert.equal(stats.totalCreditValue, 200);
  assert.equal(stats.totalUsedValue, 100);
  assert.equal(stats.activeCredits.length, 1);
  assert.equal(card.benefits[1].annualCompletion?.["2026"], 50);

  const breakEven = calculateCardBreakEven({
    card,
    mode: "credits-only",
    referenceDate: refDate,
  });
  assert.equal(breakEven.creditsPotential, 200);
  assert.equal(breakEven.creditsUsed, 100);
});

test("creditRecoveryPeriod propagates through calculateCardBreakEven and calculateWalletBreakEven", () => {
  const renewalDate = "2026-05-15";
  const jan1_2027 = parseLocalDate("2027-01-01");
  const card = makeBreakEvenCard({
    id: "card-recovery",
    annualFee: 325,
    benefits: [
      makeTestBenefit({
        id: "rec-monthly",
        type: "credit",
        annualValue: 120,
        resetPeriod: "monthly",
        monthlyCompletion: {
          "2026-04": true,
          "2026-05": true,
          "2026-12": true,
          "2027-01": true,
        },
      }),
      makeTestBenefit({
        id: "rec-cal",
        type: "credit",
        annualValue: 200,
        resetPeriod: "calendar_year",
        annualCompletion: { "2026": 200 },
      }),
    ],
  });

  const cardmemberRes = calculateCardBreakEven({
    card,
    mode: "credits-only",
    referenceDate: jan1_2027,
    renewalDate,
    creditRecoveryPeriod: "cardmember",
  });
  assert.equal(cardmemberRes.creditsPotential, 320);
  assert.equal(cardmemberRes.creditsUsed, 230); // 3 months ($30) + 2026 cal ($200)
  assert.equal(cardmemberRes.netValue, -95);

  const calendarRes = calculateCardBreakEven({
    card,
    mode: "credits-only",
    referenceDate: jan1_2027,
    renewalDate,
    creditRecoveryPeriod: "calendar",
  });
  assert.equal(calendarRes.creditsPotential, 320);
  assert.equal(calendarRes.creditsUsed, 10); // only 2027-01 ($10)
  assert.equal(calendarRes.netValue, -315);

  const ctx = {
    pointValuations: getDefaultPointValuations(),
    programValuations: {},
    transferPartners: getDefaultTransferPartners(),
    transferEcosystems: getDefaultTransferEcosystems(),
  };
  const walletCardmember = calculateWalletBreakEven({
    cards: [card],
    optimizerMonthlySpend: {},
    valuationCtx: ctx,
    mode: "credits-only",
    referenceDate: jan1_2027,
    renewalDatesByCardId: { "card-recovery": renewalDate },
    creditRecoveryPeriod: "cardmember",
  });
  assert.equal(walletCardmember.summary.creditsUsed, 230);
  assert.equal(walletCardmember.byCardId.get("card-recovery")?.creditsUsed, 230);

  const walletCalendar = calculateWalletBreakEven({
    cards: [card],
    optimizerMonthlySpend: {},
    valuationCtx: ctx,
    mode: "credits-only",
    referenceDate: jan1_2027,
    renewalDatesByCardId: { "card-recovery": renewalDate },
    creditRecoveryPeriod: "calendar",
  });
  assert.equal(walletCalendar.summary.creditsUsed, 10);
  assert.equal(walletCalendar.byCardId.get("card-recovery")?.creditsUsed, 10);
});
