import assert from "node:assert/strict";
import test from "node:test";
import {
  benefitNeedsActivationDate,
  calculateBenefitUsedValue,
  calculateBenefitUsedValueForRecovery,
  calculateCardCreditStats,
  calculateWalletCreditSummary,
  clampDateToMonth,
  cleanBenefitDescription,
  convertPerceivedUsedToRawUsed,
  CREDIT_RECOVERY_PERIOD_SETTING_KEY,
  daysUntil,
  formatCurrency,
  formatCurrencyExact,
  formatDate,
  formatDateTime,
  formatRatio,
  formatSignedCurrency,
  getAnnualBenefitCycleYear,
  getBenefitActivationDurationMonths,
  getBenefitAnnualLabel,
  getBenefitFrequencyBadgeLabel,
  getBenefitRawAnnualValueUsed,
  getBenefitSemiAnnualHalfValue,
  getBenefitTermResetInfo,
  getCardFullName,
  getCardmemberYearMonthKeys,
  getCardmemberYearQuarterKeys,
  getCategoryLabel,
  getCurrencyLabel,
  getEffectiveAnnualFee,
  getFourYearRedeemedYears,
  getIssuerColor,
  getNextResetDate,
  getQuarterIndexFromMonth,
  getResetPeriodLabel,
  getSemiAnnualCompletionTargetRaw,
  getTotalCatalogCardCount,
  hasCustomPerceivedValue,
  HIDDEN_NAV_ROUTES_SETTING_KEY,
  HIDE_GLOBAL_ENTRY_CREDITS_SETTING_KEY,
  isBenefitCompleteForPeriod,
  isBenefitHidden,
  isCalendarYearTrackedCredit,
  isLightHexColor,
  isOtherCredit,
  isSemiAnnualPeriodCompleted,
  isTrustedTravelerCredit,
  isYearTrackedCredit,
  MIN_BENEFIT_YEAR,
  parseHiddenNavRoutes,
  parseLocalDate,
  pruneFourYearCooldownEntries,
  reconcileFourYearBenefitState,
  resolveBenefitUsageYear,
  stepFourYearCreditYear,
  toISODateString,
  trackAnnualCreditRenewal,
} from "../lib/utils";
import { DEFAULT_CATALOG_CARD_COUNT } from "../lib/catalog-constants";
import { makeTestBenefit, makeTestWalletCard } from "./helpers";

test("formatting helpers handle currency, signed values, ratios, and dates safely", () => {
  assert.equal(formatCurrency(1234.6), "$1,235");
  assert.equal(formatCurrency(NaN), "$0");
  assert.equal(formatCurrencyExact(12.5), "$12.50");
  assert.equal(formatCurrencyExact(Infinity), "$0.00");

  assert.equal(formatSignedCurrency(150), "+$150");
  assert.equal(formatSignedCurrency(-75), "-$75");
  assert.equal(formatSignedCurrency(0), "+$0");
  assert.equal(formatSignedCurrency(-0), "+$0");
  assert.equal(formatSignedCurrency(-0.4), "+$0");
  assert.equal(formatSignedCurrency(-0.5), "+$0");
  assert.equal(formatSignedCurrency(-0.6), "-$1");

  assert.equal(formatRatio(1, 0), "1:1");
  assert.equal(formatRatio(1, 30), "1:1.3");
  assert.equal(formatRatio(1, 25), "1:1.25");
  assert.equal(formatRatio(0.8, 25), "1:1");

  assert.equal(formatDate(""), "—");
  assert.equal(formatDate("2026-12-29"), "Dec 29, 2026");
  assert.equal(formatDateTime(""), "—");
  assert.notEqual(formatDateTime("2026-12-29T12:00:00Z"), "—");
});

test("date helpers compute daysUntil, getNextResetDate, and clampDateToMonth accurately", () => {
  const ref = parseLocalDate("2026-02-10");
  assert.equal(daysUntil("2026-02-20", ref), 10);
  assert.equal(daysUntil("2026-02-05", ref), -5);

  assert.equal(getNextResetDate("monthly", ref), "2026-02-28");
  assert.equal(getNextResetDate("quarterly", ref), "2026-03-31");
  assert.equal(getNextResetDate("semi_annual", ref), "2026-06-30");
  assert.equal(getNextResetDate("semi_annual", parseLocalDate("2026-08-01")), "2026-12-31");
  assert.equal(getNextResetDate("calendar_year", ref), "2026-12-31");

  assert.equal(toISODateString(clampDateToMonth(2026, 1, 31)), "2026-02-28");
  assert.equal(toISODateString(clampDateToMonth(2024, 1, 31)), "2024-02-29");
  assert.equal(toISODateString(clampDateToMonth(2026, 5, 15)), "2026-06-15");
});

test("getBenefitTermResetInfo covers all reset periods cleanly", () => {
  const ref = parseLocalDate("2026-05-10");

  assert.equal(
    getBenefitTermResetInfo(makeTestBenefit({ resetPeriod: "monthly", resetDate: "2026-05-31" }), 2026, 4, ref)
      .dateStr,
    "2026-05-31"
  );
  assert.equal(
    getBenefitTermResetInfo(makeTestBenefit({ resetPeriod: "quarterly", resetDate: "2026-06-30" }), 2026, 4, ref)
      .dateStr,
    "2026-06-30"
  );
  assert.equal(
    getBenefitTermResetInfo(makeTestBenefit({ resetPeriod: "semi_annual", resetDate: "2026-06-30" }), 2026, 4, ref)
      .dateStr,
    "2026-06-30"
  );
  assert.equal(
    getBenefitTermResetInfo(makeTestBenefit({ resetPeriod: "semi_annual", resetDate: "2026-12-31" }), 2026, 7, ref)
      .dateStr,
    "2026-12-31"
  );
  assert.equal(
    getBenefitTermResetInfo(makeTestBenefit({ resetPeriod: "calendar_year", resetDate: "2026-12-31" }), 2026, 4, ref)
      .dateStr,
    "2026-12-31"
  );
  assert.equal(
    getBenefitTermResetInfo(makeTestBenefit({ resetPeriod: "four_years", resetDate: "2029-04-01" }), 2026, 4, ref)
      .dateStr,
    "2029-04-01"
  );
  assert.equal(
    getBenefitTermResetInfo(makeTestBenefit({ resetPeriod: "one_time", resetDate: "2027-01-15" }), 2026, 4, ref)
      .dateStr,
    "2027-01-15"
  );
});

test("perceived-value, semi-annual, and annual renewal helpers compute exact targets", () => {
  const customBenefit = makeTestBenefit({
    annualValue: 300,
    perceivedValue: 150,
    usedValue: 0,
    resetPeriod: "annual",
  });
  assert.equal(hasCustomPerceivedValue(customBenefit), true);
  assert.equal(convertPerceivedUsedToRawUsed(customBenefit, 75), 150);
  assert.equal(convertPerceivedUsedToRawUsed(customBenefit, 200), 300);
  assert.equal(
    convertPerceivedUsedToRawUsed(makeTestBenefit({ annualValue: 0, perceivedValue: 0 }), 50),
    50
  );

  const semi = makeTestBenefit({ annualValue: 200, perceivedValue: 100, resetPeriod: "semi_annual" });
  const ref2026 = parseLocalDate("2026-06-15");
  assert.equal(getBenefitSemiAnnualHalfValue(semi), 50);
  assert.equal(getSemiAnnualCompletionTargetRaw(semi, 2), 100);
  assert.equal(getSemiAnnualCompletionTargetRaw(semi, 8), 200);
  assert.equal(isSemiAnnualPeriodCompleted({ ...semi, usedValue: 100 }, 2, 2026, ref2026), true);
  assert.equal(isSemiAnnualPeriodCompleted({ ...semi, usedValue: 100 }, 8, 2026, ref2026), false);
  assert.equal(isSemiAnnualPeriodCompleted({ ...semi, usedValue: 200 }, 8, 2026, ref2026), true);

  const renewalTrack = trackAnnualCreditRenewal(
    makeTestBenefit({
      annualValue: 300,
      resetPeriod: "cardmember_year",
      resetDate: "2026-06-15",
      annualCompletion: { "2026": 300 },
    }),
    "2026-06-15",
    parseLocalDate("2026-07-01")
  );
  assert.equal(renewalTrack.isCompleted, true);
  assert.equal(renewalTrack.status, "completed");
  assert.equal(renewalTrack.remainingValue, 0);
  assert.equal(
    getAnnualBenefitCycleYear(
      { type: "credit", resetPeriod: "cardmember_year", resetDate: "2026-06-15" },
      "2026-06-15",
      parseLocalDate("2026-07-01")
    ),
    2026
  );
});

test("period completion, wallet summary, color, label, and catalog count helpers work consistently", () => {
  const monthly = makeTestBenefit({
    id: "m1",
    annualValue: 120,
    resetPeriod: "monthly",
    monthlyCompletion: { "2026-05": true },
  });
  assert.equal(isBenefitCompleteForPeriod(monthly, 2026, 4), true);
  assert.equal(isBenefitCompleteForPeriod(monthly, 2026, 5), false);

  const wallet = [
    makeTestWalletCard(
      { annualFee: 300 },
      [
        monthly,
        makeTestBenefit({ id: "perk", type: "perk", annualValue: 500, usedValue: 500 }),
        makeTestBenefit({ id: "hidden", type: "credit", annualValue: 200, usedValue: 100, isHidden: true }),
      ]
    ),
  ];
  const summary = calculateWalletCreditSummary(wallet, parseLocalDate("2026-05-15"));
  assert.equal(isBenefitHidden({ isHidden: true }), true);
  assert.equal(isBenefitHidden({ isHidden: false }), false);
  assert.equal(isBenefitHidden({}), false);
  assert.equal(summary.totalAnnualFees, 300);
  assert.equal(summary.totalCreditValue, 120, "non-monetary perks and hidden credits must be excluded");
  assert.equal(summary.totalUsedValue, 10);
  assert.equal(summary.netUsed, -290);
  assert.equal(summary.netPotential, -180);

  assert.equal(getEffectiveAnnualFee({ annualFee: 695 }), 695);
  assert.equal(getEffectiveAnnualFee({ annualFee: 695 }, { annualFeeWaived: true }), 0);
  assert.equal(getEffectiveAnnualFee({ annualFee: 695 }, { annualFeeWaived: false }), 695);
  assert.equal(getEffectiveAnnualFee({ annualFee: 0 }, { annualFeeWaived: true }), 0);
  assert.equal(getEffectiveAnnualFee({ annualFee: -25 }), 0);
  assert.equal(getEffectiveAnnualFee({ annualFee: Number.NaN }), 0);

  const waivedWallet = [
    makeTestWalletCard(
      { annualFee: 300 },
      [monthly],
      { annualFeeWaived: true }
    ),
    makeTestWalletCard(
      { id: "card-normal", annualFee: 95 },
      []
    ),
  ];
  const waivedSummary = calculateWalletCreditSummary(waivedWallet, parseLocalDate("2026-05-15"));
  assert.equal(
    waivedSummary.totalAnnualFees,
    95,
    "waived fee must apply only to the waived card, leaving other cards unchanged"
  );
  assert.equal(waivedSummary.netUsed, 10 - 95);
  assert.equal(waivedSummary.netPotential, 120 - 95);

  assert.equal(isLightHexColor("#FFFFFF"), true);
  assert.equal(isLightHexColor("#111827"), false);
  assert.equal(getIssuerColor("chase"), "#003087");
  assert.equal(getIssuerColor("unknown_bank"), "#6B7280");
  assert.equal(getQuarterIndexFromMonth(0), 0);
  assert.equal(getQuarterIndexFromMonth(11), 3);
  assert.equal(getCategoryLabel("dining"), "Dining");
  assert.equal(getCurrencyLabel("ultimate_rewards"), "Chase Ultimate Rewards");
  assert.equal(getResetPeriodLabel("semi_annual"), "Semi-Annual");
  assert.equal(getBenefitActivationDurationMonths({ name: "6-Month DashPass Trial" }), 6);
  assert.equal(getBenefitActivationDurationMonths({ description: "12-month promo" }), 12);
  assert.equal(getBenefitActivationDurationMonths({ name: "Annual Credit" }), null);
  assert.equal(isOtherCredit({ name: "Uber Cash", description: "", resetPeriod: "monthly" }), false);
  assert.equal(isOtherCredit({ name: "One-Time Bonus", description: "", resetPeriod: "one_time" }), true);
  assert.equal(HIDE_GLOBAL_ENTRY_CREDITS_SETTING_KEY, "hideGlobalEntryCredits");
  assert.equal(
    isTrustedTravelerCredit({
      type: "credit",
      name: "Global Entry / TSA PreCheck / NEXUS Credit",
      description: "Up to $120 statement credit every 4 years",
    }),
    true
  );
  assert.equal(
    isTrustedTravelerCredit({
      type: "credit",
      name: "TSA PreCheck Fee Reimbursement",
      description: "",
    }),
    true
  );
  assert.equal(
    isTrustedTravelerCredit({
      type: "credit",
      name: "Application Fee Credit",
      description: "Reimburses NEXUS or SENTRI enrollment fee every 4 years",
    }),
    true
  );
  assert.equal(
    isTrustedTravelerCredit({
      type: "perk",
      name: "Global Entry / TSA PreCheck Benefit",
      description: "",
    }),
    false,
    "non-credit benefits must not match isTrustedTravelerCredit"
  );
  assert.equal(
    isTrustedTravelerCredit({
      type: "credit",
      name: "$219 CLEAR Plus Credit",
      description: "Annual statement credit for CLEAR Plus membership",
    }),
    false
  );
  assert.equal(getBenefitFrequencyBadgeLabel(monthly), "Monthly");
  assert.equal(getBenefitAnnualLabel(monthly), "$120 total annual credit");
  assert.equal(cleanBenefitDescription("Per month ($120/yr annualized credit)"), "Per month");
  assert.equal(getCardFullName({ name: "Amex Gold" }), "American Express Gold Card");
  assert.equal(getCardFullName({ id: "card-csp", name: "Sapphire Preferred" }), "Sapphire Preferred");
  assert.equal(getTotalCatalogCardCount([]), 0);
  assert.equal(getTotalCatalogCardCount([], DEFAULT_CATALOG_CARD_COUNT), DEFAULT_CATALOG_CARD_COUNT);
  assert.equal(getTotalCatalogCardCount([{ id: "c1" }, { id: "c2" }], DEFAULT_CATALOG_CARD_COUNT), 2);
});

test("getBenefitRawAnnualValueUsed handles four_years credits across cycle dates and resets", () => {
  const refDate = parseLocalDate("2027-01-01");
  const redeemedLaterMonth = makeTestBenefit({
    id: "b-ge-later",
    type: "credit",
    resetPeriod: "four_years",
    annualValue: 120,
    usedValue: 120,
    resetDate: "2030-08-15",
  });
  assert.equal(
    getBenefitRawAnnualValueUsed(redeemedLaterMonth, 2027, undefined, refDate),
    120,
    "four_years credit with future resetDate must report usedValue regardless of month/day"
  );

  const elapsed = makeTestBenefit({
    id: "b-ge-elapsed",
    type: "credit",
    resetPeriod: "four_years",
    annualValue: 120,
    usedValue: 120,
    resetDate: "2026-12-31",
  });
  assert.equal(
    getBenefitRawAnnualValueUsed(elapsed, 2027, undefined, refDate),
    0,
    "four_years credit whose resetDate has passed must reset to 0"
  );

  const cycled = makeTestBenefit({
    id: "b-ge-cycled",
    type: "credit",
    resetPeriod: "four_years",
    annualValue: 120,
    usedValue: 120,
    resetDate: "2030-05-15",
    annualCompletion: { "2026": 120 },
  });
  assert.equal(getBenefitRawAnnualValueUsed(cycled, 2026, undefined, refDate), 120);
  assert.equal(getBenefitRawAnnualValueUsed(cycled, 2027, undefined, refDate), 120);
  assert.equal(
    getBenefitRawAnnualValueUsed(cycled, 2030, undefined, refDate),
    0,
    "next 4-year cycle must show 0 used when unredeemed"
  );
  assert.equal(
    getBenefitRawAnnualValueUsed(cycled, 2022, undefined, refDate),
    0,
    "previous 4-year cycle must show 0 used when unredeemed"
  );
});

test("year-tracked credit resets isolate renewal cycles, calendar years, and semi-annual halves", () => {
  const jan1_2027 = parseLocalDate("2027-01-01");

  // 1. Cardmember-year credit in June 2026–June 2027 cycle does NOT leak into year 2027
  const juneRenewalLegacy = makeTestBenefit({
    id: "ann-june-legacy",
    type: "credit",
    annualValue: 300,
    usedValue: 250,
    resetPeriod: "cardmember_year",
    resetDate: "2027-06-15",
  });
  assert.equal(
    calculateBenefitUsedValue(juneRenewalLegacy, 2026, jan1_2027, "2026-06-15"),
    250
  );
  assert.equal(
    calculateBenefitUsedValue(juneRenewalLegacy, 2027, jan1_2027, "2026-06-15"),
    0,
    "must not leak 2026 cycle usedValue into 2027 via referenceDate.getFullYear()"
  );
  assert.equal(
    resolveBenefitUsageYear(juneRenewalLegacy, 2027, "2026-06-15", jan1_2027),
    2026
  );

  // 2. Cardmember-year credit right after renewal date passes resets to 0 even if usedValue is stale
  const renewedWithHistory = makeTestBenefit({
    id: "ann-jan-renewed",
    type: "credit",
    annualValue: 300,
    usedValue: 300,
    resetPeriod: "cardmember_year",
    resetDate: "2028-01-01",
    annualCompletion: { "2026": 300 },
  });
  assert.equal(
    calculateBenefitUsedValue(renewedWithHistory, 2027, jan1_2027, "2026-01-01"),
    0,
    "new renewal cycle without an entry must start at $0 even when prior year exists"
  );
  assert.equal(
    calculateBenefitUsedValue(renewedWithHistory, 2026, jan1_2027, "2026-01-01"),
    300,
    "prior cycle history must remain readable"
  );

  // Legacy cardmember-year credit with past resetDate and no annualCompletion resets to 0
  const overdueLegacyAnnual = makeTestBenefit({
    id: "ann-overdue-legacy",
    type: "credit",
    annualValue: 300,
    usedValue: 300,
    resetPeriod: "annual",
    resetDate: "2026-12-20",
  });
  assert.equal(
    calculateBenefitUsedValue(overdueLegacyAnnual, 2026, jan1_2027, "2025-12-20"),
    0
  );

  // 3. Calendar-year credit isolates 2026 vs 2027 in annualCompletion and resets legacy overdue records
  const calendarWithHistory = makeTestBenefit({
    id: "cal-2026",
    type: "credit",
    annualValue: 500,
    usedValue: 500,
    resetPeriod: "calendar_year",
    resetDate: "2027-12-31",
    annualCompletion: { "2026": 500 },
  });
  assert.equal(calculateBenefitUsedValue(calendarWithHistory, 2027, jan1_2027), 0);
  assert.equal(calculateBenefitUsedValue(calendarWithHistory, 2026, jan1_2027), 500);
  assert.equal(
    resolveBenefitUsageYear(calendarWithHistory, 2027, "2026-06-15", jan1_2027),
    2027,
    "calendar_year credits must ignore card renewalDate cycle"
  );

  const calendarLegacyOverdue = makeTestBenefit({
    id: "cal-legacy-overdue",
    type: "credit",
    annualValue: 200,
    usedValue: 200,
    resetPeriod: "calendar_year",
    resetDate: "2026-12-31",
  });
  assert.equal(calculateBenefitUsedValue(calendarLegacyOverdue, 2027, jan1_2027), 0);

  // 4. Semi-annual credit preserves H1 usage in H2 of same year and resets on Jan 1 of next year
  const semiAnnual = makeTestBenefit({
    id: "semi-2026",
    type: "credit",
    annualValue: 300,
    usedValue: 150,
    resetPeriod: "semi_annual",
    resetDate: "2026-12-31",
    annualCompletion: { "2026": 150 },
  });
  const jul1_2026 = parseLocalDate("2026-07-01");
  assert.equal(calculateBenefitUsedValue(semiAnnual, 2026, jul1_2026), 150);
  assert.equal(isSemiAnnualPeriodCompleted(semiAnnual, 5, 2026, jul1_2026), true); // H1 done
  assert.equal(isSemiAnnualPeriodCompleted(semiAnnual, 6, 2026, jul1_2026), false); // H2 open
  assert.equal(calculateBenefitUsedValue(semiAnnual, 2027, jan1_2027), 0);
  assert.equal(isSemiAnnualPeriodCompleted(semiAnnual, 0, 2027, jan1_2027), false);

  // 5. Wallet summary on Jan 1, 2027 reflects resets cleanly
  const wallet = [
    makeTestWalletCard(
      { annualFee: 550 },
      [renewedWithHistory, calendarWithHistory, semiAnnual],
      { renewalDate: "2026-01-01" }
    ),
  ];
  const summary = calculateWalletCreditSummary(wallet, jan1_2027);
  assert.equal(summary.totalCreditValue, 1100);
  assert.equal(summary.totalUsedValue, 0);
});

test("creditRecoveryPeriod switches fee recovery between cardmember renewal cycle and calendar year", () => {
  assert.equal(CREDIT_RECOVERY_PERIOD_SETTING_KEY, "creditRecoveryPeriod");

  const renewalDate = "2026-05-15";
  const jan1_2027 = parseLocalDate("2027-01-01");
  const may15_2027 = parseLocalDate("2027-05-15");

  assert.deepEqual(getCardmemberYearMonthKeys(renewalDate, jan1_2027), [
    "2026-05",
    "2026-06",
    "2026-07",
    "2026-08",
    "2026-09",
    "2026-10",
    "2026-11",
    "2026-12",
    "2027-01",
    "2027-02",
    "2027-03",
    "2027-04",
  ]);
  assert.deepEqual(getCardmemberYearQuarterKeys(renewalDate, jan1_2027), [
    "2026-Q2",
    "2026-Q3",
    "2026-Q4",
    "2027-Q1",
  ]);

  const monthly = makeTestBenefit({
    id: "m-rec",
    type: "credit",
    annualValue: 120,
    resetPeriod: "monthly",
    monthlyCompletion: {
      "2026-04": true, // before May 2026 renewal -> excluded in cardmember cycle
      "2026-05": true,
      "2026-06": true,
      "2026-12": true,
      "2027-01": true,
    },
  });
  const quarterly = makeTestBenefit({
    id: "q-rec",
    type: "credit",
    annualValue: 100,
    resetPeriod: "quarterly",
    quarterlyCompletion: {
      "2026-Q1": true, // before May 2026 renewal -> excluded in cardmember cycle
      "2026-Q2": true,
      "2026-Q3": true,
      "2026-Q4": true,
    },
  });
  const semi = makeTestBenefit({
    id: "s-rec",
    type: "credit",
    annualValue: 100,
    resetPeriod: "semi_annual",
    annualCompletion: { "2026": 50 },
  });
  const cal = makeTestBenefit({
    id: "c-rec",
    type: "credit",
    annualValue: 200,
    resetPeriod: "calendar_year",
    annualCompletion: { "2026": 200 },
  });

  // On Jan 1, 2027 (inside May 2026 – May 2027 cardmember year):
  assert.equal(calculateBenefitUsedValueForRecovery(monthly, jan1_2027, renewalDate, "cardmember"), 40);
  assert.equal(calculateBenefitUsedValueForRecovery(monthly, jan1_2027, renewalDate, "calendar"), 10);
  assert.equal(calculateBenefitUsedValueForRecovery(quarterly, jan1_2027, renewalDate, "cardmember"), 75);
  assert.equal(calculateBenefitUsedValueForRecovery(quarterly, jan1_2027, renewalDate, "calendar"), 0);
  assert.equal(calculateBenefitUsedValueForRecovery(semi, jan1_2027, renewalDate, "cardmember"), 50);
  assert.equal(calculateBenefitUsedValueForRecovery(semi, jan1_2027, renewalDate, "calendar"), 0);
  assert.equal(calculateBenefitUsedValueForRecovery(cal, jan1_2027, renewalDate, "cardmember"), 200);
  assert.equal(calculateBenefitUsedValueForRecovery(cal, jan1_2027, renewalDate, "calendar"), 0);

  // Card stats default to cardmember mode (365) and switch cleanly to calendar mode (10)
  const card = { annualFee: 325, benefits: [monthly, quarterly, semi, cal] };
  assert.equal(calculateCardCreditStats(card, jan1_2027, renewalDate).totalUsedValue, 365);
  assert.equal(
    calculateCardCreditStats(card, jan1_2027, renewalDate, false, "calendar").totalUsedValue,
    10
  );

  // On May 15, 2027 (renewal date), cardmember cycle resets to May 2027 – May 2028
  assert.equal(calculateBenefitUsedValueForRecovery(monthly, may15_2027, renewalDate, "cardmember"), 0);
  assert.equal(calculateBenefitUsedValueForRecovery(quarterly, may15_2027, renewalDate, "cardmember"), 0);
  assert.equal(calculateBenefitUsedValueForRecovery(semi, may15_2027, renewalDate, "cardmember"), 0);
  assert.equal(calculateBenefitUsedValueForRecovery(cal, may15_2027, renewalDate, "cardmember"), 0);
  assert.equal(calculateCardCreditStats(card, may15_2027, renewalDate).totalUsedValue, 0);
});

test("parseHiddenNavRoutes validates, deduplicates, and ignores unknown or malformed values", () => {
  assert.equal(HIDDEN_NAV_ROUTES_SETTING_KEY, "hiddenNavRoutes");
  assert.deepEqual(parseHiddenNavRoutes(undefined), []);
  assert.deepEqual(parseHiddenNavRoutes("not-json"), []);
  assert.deepEqual(parseHiddenNavRoutes("{}"), []);
  assert.deepEqual(
    parseHiddenNavRoutes(JSON.stringify(["/cards", "/settings", "/", "/optimizer", "/cards", 123, "/bogus"])),
    ["/cards", "/optimizer"]
  );
  assert.deepEqual(parseHiddenNavRoutes(JSON.stringify(["/support", "/cards/changes"])), [
    "/support",
    "/cards/changes",
  ]);
});

test("isCalendarYearTrackedCredit and isYearTrackedCredit classify credit types accurately", () => {
  assert.equal(isCalendarYearTrackedCredit({ type: "credit", resetPeriod: "calendar_year" }), true);
  assert.equal(isCalendarYearTrackedCredit({ type: "credit", resetPeriod: "semi_annual" }), true);
  assert.equal(isCalendarYearTrackedCredit({ type: "credit", resetPeriod: "cardmember_year" }), false);
  assert.equal(isCalendarYearTrackedCredit({ type: "credit", resetPeriod: "annual" }), false);
  assert.equal(isCalendarYearTrackedCredit({ type: "credit", resetPeriod: "monthly" }), false);
  assert.equal(isCalendarYearTrackedCredit({ type: "credit", resetPeriod: "quarterly" }), false);
  assert.equal(isCalendarYearTrackedCredit({ type: "perk", resetPeriod: "calendar_year" }), false);
  assert.equal(isCalendarYearTrackedCredit({ type: "access", resetPeriod: "semi_annual" }), false);

  assert.equal(isYearTrackedCredit({ type: "credit", resetPeriod: "annual" }), true);
  assert.equal(isYearTrackedCredit({ type: "credit", resetPeriod: "cardmember_year" }), true);
  assert.equal(isYearTrackedCredit({ type: "credit", resetPeriod: "calendar_year" }), true);
  assert.equal(isYearTrackedCredit({ type: "credit", resetPeriod: "semi_annual" }), true);
  assert.equal(isYearTrackedCredit({ type: "credit", resetPeriod: "monthly" }), false);
  assert.equal(isYearTrackedCredit({ type: "credit", resetPeriod: "quarterly" }), false);
  assert.equal(isYearTrackedCredit({ type: "credit", resetPeriod: "four_years" }), false);
  assert.equal(isYearTrackedCredit({ type: "credit", resetPeriod: "one_time" }), false);
  assert.equal(isYearTrackedCredit({ type: "perk", resetPeriod: "annual" }), false);
});

test("benefitNeedsActivationDate detects existing dates, one-time credits, and activation wording", () => {
  assert.equal(
    benefitNeedsActivationDate({
      name: "Plain Airline Credit",
      description: "Up to $200 annual credit",
      resetPeriod: "calendar_year",
    }),
    false
  );
  assert.equal(
    benefitNeedsActivationDate({
      name: "Plain Airline Credit",
      description: "Up to $200 annual credit",
      activatedDate: "2026-08-01",
      resetPeriod: "calendar_year",
    }),
    true
  );
  assert.equal(
    benefitNeedsActivationDate({
      name: "One-Time Bonus Credit",
      description: "Single statement credit",
      resetPeriod: "one_time",
    }),
    true
  );
  assert.equal(
    benefitNeedsActivationDate({
      name: "DoorDash DashPass",
      description: "Complimentary membership",
      resetPeriod: "annual",
    }),
    true
  );
  assert.equal(
    benefitNeedsActivationDate({
      name: "Streaming Offer",
      description: "Complimentary Apple TV+ subscription",
      resetPeriod: "annual",
    }),
    true
  );
  assert.equal(
    benefitNeedsActivationDate({
      name: "Partner Trial",
      description: "Valid for 12 months from activation",
      resetPeriod: "annual",
    }),
    true
  );
  assert.equal(
    benefitNeedsActivationDate({
      name: "Promo Perk",
      description: "Limited offer",
      endNote: "Activate by Dec 31, 2027",
      resetPeriod: "annual",
    }),
    true
  );
});

test("getBenefitRawAnnualValueUsed handles one_time, exact reset boundaries, and stale history", () => {
  const refDate = parseLocalDate("2027-01-01");

  const oneTimePastReset = makeTestBenefit({
    id: "ot-past",
    type: "credit",
    resetPeriod: "one_time",
    annualValue: 250,
    usedValue: 250,
    resetDate: "2026-12-31",
  });
  assert.equal(getBenefitRawAnnualValueUsed(oneTimePastReset, 2027, undefined, refDate), 250);

  const fourYearExactToday = makeTestBenefit({
    id: "fy-today",
    type: "credit",
    resetPeriod: "four_years",
    annualValue: 120,
    usedValue: 120,
    resetDate: "2027-01-01",
  });
  assert.equal(getBenefitRawAnnualValueUsed(fourYearExactToday, 2027, undefined, refDate), 0);

  const fourYearNoResetDate = makeTestBenefit({
    id: "fy-missing",
    type: "credit",
    resetPeriod: "four_years",
    annualValue: 120,
    usedValue: 120,
    resetDate: "",
  });
  assert.equal(getBenefitRawAnnualValueUsed(fourYearNoResetDate, 2027, undefined, refDate), 120);

  const calendarWithFutureKey = makeTestBenefit({
    id: "cal-other-year",
    type: "credit",
    resetPeriod: "calendar_year",
    annualValue: 200,
    usedValue: 200,
    resetDate: "2027-12-31",
    annualCompletion: { "2028": 50 },
  });
  assert.equal(getBenefitRawAnnualValueUsed(calendarWithFutureKey, 2027, undefined, refDate), 0);

  const calendarCurrentYearReset = makeTestBenefit({
    id: "cal-curr-reset",
    type: "credit",
    resetPeriod: "calendar_year",
    annualValue: 200,
    usedValue: 125,
    resetDate: "2027-12-31",
  });
  assert.equal(getBenefitRawAnnualValueUsed(calendarCurrentYearReset, 2027, undefined, refDate), 125);
  assert.equal(getBenefitRawAnnualValueUsed(calendarCurrentYearReset, 2026, undefined, refDate), 0);

  const annPriorHistoryFutureReset = makeTestBenefit({
    id: "ann-prior-hist",
    type: "credit",
    resetPeriod: "cardmember_year",
    annualValue: 300,
    usedValue: 300,
    resetDate: "2028-01-01",
    annualCompletion: { "2025": 300 },
  });
  assert.equal(
    getBenefitRawAnnualValueUsed(annPriorHistoryFutureReset, 2027, "2026-01-01", refDate),
    0
  );

  const annExactResetToday = makeTestBenefit({
    id: "ann-exact-today",
    type: "credit",
    resetPeriod: "cardmember_year",
    annualValue: 300,
    usedValue: 300,
    resetDate: "2027-01-01",
  });
  assert.equal(getBenefitRawAnnualValueUsed(annExactResetToday, 2027, "2026-01-01", refDate), 0);

  const explicitZeroOverridesStale = makeTestBenefit({
    id: "ann-explicit-zero",
    type: "credit",
    resetPeriod: "calendar_year",
    annualValue: 200,
    usedValue: 200,
    resetDate: "2027-12-31",
    annualCompletion: { "2027": 0 },
  });
  assert.equal(getBenefitRawAnnualValueUsed(explicitZeroOverridesStale, 2027, undefined, refDate), 0);
});

test("resolveBenefitUsageYear preserves explicit non-current historical views", () => {
  const jan1_2027 = parseLocalDate("2027-01-01");
  const ann = makeTestBenefit({
    type: "credit",
    resetPeriod: "cardmember_year",
    resetDate: "2027-06-15",
  });
  assert.equal(resolveBenefitUsageYear(ann, 2027, "2026-06-15", jan1_2027), 2026);
  assert.equal(resolveBenefitUsageYear(ann, 2025, "2026-06-15", jan1_2027), 2025);
});

test("cardmember year key helpers handle invalid fallback, Jan 1, and Dec renewals", () => {
  const jan1_2027 = parseLocalDate("2027-01-01");
  // Invalid renewalDate falls back via getAnnualAnniversaryCycle to a 12-month cycle starting at referenceDate
  assert.deepEqual(getCardmemberYearMonthKeys("invalid-date", jan1_2027), [
    "2027-01",
    "2027-02",
    "2027-03",
    "2027-04",
    "2027-05",
    "2027-06",
    "2027-07",
    "2027-08",
    "2027-09",
    "2027-10",
    "2027-11",
    "2027-12",
  ]);
  assert.deepEqual(getCardmemberYearQuarterKeys("invalid-date", jan1_2027), [
    "2027-Q1",
    "2027-Q2",
    "2027-Q3",
    "2027-Q4",
  ]);

  assert.deepEqual(getCardmemberYearMonthKeys("2026-01-01", jan1_2027), [
    "2027-01",
    "2027-02",
    "2027-03",
    "2027-04",
    "2027-05",
    "2027-06",
    "2027-07",
    "2027-08",
    "2027-09",
    "2027-10",
    "2027-11",
    "2027-12",
  ]);
  assert.deepEqual(getCardmemberYearQuarterKeys("2026-01-01", jan1_2027), [
    "2027-Q1",
    "2027-Q2",
    "2027-Q3",
    "2027-Q4",
  ]);

  assert.deepEqual(getCardmemberYearMonthKeys("2026-12-15", jan1_2027), [
    "2026-12",
    "2027-01",
    "2027-02",
    "2027-03",
    "2027-04",
    "2027-05",
    "2027-06",
    "2027-07",
    "2027-08",
    "2027-09",
    "2027-10",
    "2027-11",
  ]);
  assert.deepEqual(getCardmemberYearQuarterKeys("2026-12-15", jan1_2027), [
    "2026-Q4",
    "2027-Q1",
    "2027-Q2",
    "2027-Q3",
  ]);
});

test("calculateBenefitUsedValueForRecovery covers fallbacks, tiny perceived values, and wallet summary", () => {
  const jan1_2027 = parseLocalDate("2027-01-01");
  const renewalDate = "2026-05-15";

  const tinyMonthly = makeTestBenefit({
    id: "tiny-m",
    type: "credit",
    annualValue: 120,
    perceivedValue: 5,
    resetPeriod: "monthly",
    monthlyCompletion: { "2026-06": true },
  });
  assert.equal(
    calculateBenefitUsedValueForRecovery(tinyMonthly, jan1_2027, renewalDate, "cardmember"),
    1
  );

  const tinyQuarterly = makeTestBenefit({
    id: "tiny-q",
    type: "credit",
    annualValue: 100,
    perceivedValue: 1,
    resetPeriod: "quarterly",
    quarterlyCompletion: { "2026-Q3": true },
  });
  assert.equal(
    calculateBenefitUsedValueForRecovery(tinyQuarterly, jan1_2027, renewalDate, "cardmember"),
    1
  );

  const fourYear = makeTestBenefit({
    id: "fy-rec",
    type: "credit",
    annualValue: 120,
    perceivedValue: 60,
    usedValue: 120,
    resetPeriod: "four_years",
    resetDate: "2030-06-01",
  });
  assert.equal(
    calculateBenefitUsedValueForRecovery(fourYear, jan1_2027, renewalDate, "cardmember"),
    60
  );

  const monthlyNoRenewal = makeTestBenefit({
    id: "m-norenew",
    type: "credit",
    annualValue: 120,
    resetPeriod: "monthly",
    monthlyCompletion: { "2026-12": true, "2027-01": true },
  });
  assert.equal(
    calculateBenefitUsedValueForRecovery(monthlyNoRenewal, jan1_2027, undefined, "cardmember"),
    10
  );
  assert.equal(
    calculateBenefitUsedValueForRecovery(monthlyNoRenewal, jan1_2027, "bad-date", "cardmember"),
    10
  );

  const wallet = [
    makeTestWalletCard({ annualFee: 250 }, [monthlyNoRenewal], { renewalDate }),
  ];
  assert.equal(calculateWalletCreditSummary(wallet, jan1_2027, "cardmember").totalUsedValue, 20);
  assert.equal(calculateWalletCreditSummary(wallet, jan1_2027, "calendar").totalUsedValue, 10);

  const unvaluedSemi = makeTestBenefit({
    id: "semi-unvalued",
    type: "credit",
    annualValue: 100,
    perceivedValue: 0,
    usedValue: 100,
    resetPeriod: "semi_annual",
    resetDate: "2026-12-31",
    annualCompletion: { "2026": 100 },
  });
  assert.equal(isSemiAnnualPeriodCompleted(unvaluedSemi, 0, 2027, jan1_2027), false);
  assert.equal(isBenefitCompleteForPeriod(unvaluedSemi, 2027, 0, jan1_2027), false);
  assert.equal(isSemiAnnualPeriodCompleted(unvaluedSemi, 8, 2026, parseLocalDate("2026-09-01")), true);
  assert.equal(
    isBenefitCompleteForPeriod(unvaluedSemi, 2026, 8, parseLocalDate("2026-09-01")),
    true
  );

  const unvaluedCal = makeTestBenefit({
    id: "cal-unvalued",
    type: "credit",
    annualValue: 200,
    perceivedValue: 0,
    usedValue: 200,
    resetPeriod: "calendar_year",
    resetDate: "2026-12-31",
  });
  assert.equal(isBenefitCompleteForPeriod(unvaluedCal, 2027, 0, jan1_2027), false);
});

test("getFourYearRedeemedYears returns sorted positive years and legacy active fallback", () => {
  const refDate = parseLocalDate("2027-01-01");

  assert.deepEqual(
    getFourYearRedeemedYears(
      { usedValue: 0, resetDate: "2027-01-01", annualCompletion: {} },
      refDate
    ),
    []
  );

  assert.deepEqual(
    getFourYearRedeemedYears(
      {
        usedValue: 0,
        resetDate: "2026-05-15",
        annualCompletion: { "2026": 0, "2022": 120 },
      },
      refDate
    ),
    [2022]
  );

  assert.deepEqual(
    getFourYearRedeemedYears(
      {
        usedValue: 120,
        resetDate: "2030-05-15",
        annualCompletion: { "2026": 120, "2022": 120 },
      },
      refDate
    ),
    [2022, 2026]
  );

  // Legacy active record without annualCompletion falls back to resetYear - 4
  assert.deepEqual(
    getFourYearRedeemedYears({ usedValue: 120, resetDate: "2030-05-15" }, refDate),
    [2026]
  );

  // Legacy expired record without annualCompletion is unredeemed
  assert.deepEqual(
    getFourYearRedeemedYears({ usedValue: 120, resetDate: "2027-01-01" }, refDate),
    []
  );
});

test("stepFourYearCreditYear increments by 1 until redeemed and skips 4 years after redemption", () => {
  // Unredeemed: strictly ±1
  assert.equal(stepFourYearCreditYear(2027, 1, []), 2028);
  assert.equal(stepFourYearCreditYear(2027, -1, []), 2026);

  // Marked 2022 -> skips 2023/2024/2025 to 2026; unredeemed 2026 continues to 2027, 2028
  assert.equal(stepFourYearCreditYear(2021, 1, [2022]), 2022);
  assert.equal(stepFourYearCreditYear(2022, 1, [2022]), 2026);
  assert.equal(stepFourYearCreditYear(2026, 1, [2022]), 2027);
  assert.equal(stepFourYearCreditYear(2027, 1, [2022]), 2028);
  assert.equal(stepFourYearCreditYear(2028, -1, [2022]), 2027);
  assert.equal(stepFourYearCreditYear(2027, -1, [2022]), 2026);
  assert.equal(stepFourYearCreditYear(2026, -1, [2022]), 2022);
  assert.equal(stepFourYearCreditYear(2022, -1, [2022]), 2021);

  // Multiple redemptions: 2022 -> 2026 -> 2030 -> 2031 and exact reverse
  assert.equal(stepFourYearCreditYear(2022, 1, [2022, 2026]), 2026);
  assert.equal(stepFourYearCreditYear(2026, 1, [2022, 2026]), 2030);
  assert.equal(stepFourYearCreditYear(2030, 1, [2022, 2026]), 2031);
  assert.equal(stepFourYearCreditYear(2031, -1, [2022, 2026]), 2030);
  assert.equal(stepFourYearCreditYear(2030, -1, [2022, 2026]), 2026);
  assert.equal(stepFourYearCreditYear(2026, -1, [2022, 2026]), 2022);
  assert.equal(stepFourYearCreditYear(2022, -1, [2022, 2026]), 2021);

  // Starting inside an intervening window exits cleanly to the cycle boundary
  assert.equal(stepFourYearCreditYear(2024, 1, [2022]), 2026);
  assert.equal(stepFourYearCreditYear(2024, -1, [2022]), 2022);

  // maxYear cap blocks forward steps beyond the current year (including +4 jumps)
  assert.equal(stepFourYearCreditYear(2022, 1, [2022], 2027), 2026);
  assert.equal(stepFourYearCreditYear(2026, 1, [2022], 2027), 2027);
  assert.equal(stepFourYearCreditYear(2027, 1, [2022], 2027), 2027);
  assert.equal(stepFourYearCreditYear(2026, 1, [2026], 2027), 2026);
  assert.equal(stepFourYearCreditYear(2026, -1, [2022], 2027), 2022);

  // minYear cap blocks backward steps before MIN_BENEFIT_YEAR (2010), including -4 jumps
  assert.equal(MIN_BENEFIT_YEAR, 2010);
  assert.equal(stepFourYearCreditYear(2011, -1, [], 2027, MIN_BENEFIT_YEAR), 2010);
  assert.equal(stepFourYearCreditYear(2010, -1, [], 2027, MIN_BENEFIT_YEAR), 2010);
  assert.equal(stepFourYearCreditYear(2013, -1, [2009], 2027, MIN_BENEFIT_YEAR), 2013);
  assert.equal(stepFourYearCreditYear(2014, -1, [2010], 2027, MIN_BENEFIT_YEAR), 2010);
});

test("reconcileFourYearBenefitState handles moves, clears, stored redemptionDates, boundaries, and leap days", () => {
  const todayStr = "2027-01-01";

  // Moving redemption from 2026 to 2022 marks current cycle available again
  assert.deepEqual(
    reconcileFourYearBenefitState({
      annualCompletion: { "2022": 120 },
      todayStr,
      changedRedemptionDate: "2022-05-15",
      currentResetDate: "2030-05-15",
    }),
    { usedValue: 0, resetDate: "2026-05-15" }
  );

  // Moving redemption from 2022 to 2024 activates current 4-year cycle
  assert.deepEqual(
    reconcileFourYearBenefitState({
      annualCompletion: { "2024": 120 },
      todayStr,
      changedRedemptionDate: "2024-06-15",
      currentResetDate: "2026-05-15",
    }),
    { usedValue: 120, resetDate: "2028-06-15" }
  );

  // Editing an older year (2022 -> 2021) preserves the newer active 2026 redemption
  assert.deepEqual(
    reconcileFourYearBenefitState({
      annualCompletion: { "2021": 120, "2026": 120 },
      todayStr,
      changedRedemptionDate: "2021-08-05",
      currentResetDate: "2030-05-15",
    }),
    { usedValue: 120, resetDate: "2030-05-15" }
  );

  // Clearing the older year preserves the newer active 2026 redemption
  assert.deepEqual(
    reconcileFourYearBenefitState({
      annualCompletion: { "2026": 120 },
      todayStr,
      currentResetDate: "2030-05-15",
    }),
    { usedValue: 120, resetDate: "2030-05-15" }
  );

  // Clearing all redemptions resets to today with 0 used
  assert.deepEqual(
    reconcileFourYearBenefitState({
      annualCompletion: {},
      todayStr,
      currentResetDate: "2030-05-15",
    }),
    { usedValue: 0, resetDate: todayStr }
  );

  // Stored redemptionDates is used when latest year is untouched
  assert.deepEqual(
    reconcileFourYearBenefitState({
      annualCompletion: { "2023": 120 },
      todayStr,
      currentResetDate: "2031-01-01",
      redemptionDates: { "2023": "2023-06-15" },
    }),
    { usedValue: 120, resetDate: "2027-06-15" }
  );

  // Exact resetDate === todayStr means the 4-year cycle has expired and is available again
  assert.deepEqual(
    reconcileFourYearBenefitState({
      annualCompletion: { "2023": 120 },
      todayStr: "2027-06-15",
      redemptionDates: { "2023": "2023-06-15" },
    }),
    { usedValue: 0, resetDate: "2027-06-15" }
  );

  // changedRedemptionDate takes precedence over stored redemptionDates for the same maxYear
  assert.deepEqual(
    reconcileFourYearBenefitState({
      annualCompletion: { "2026": 120 },
      todayStr,
      changedRedemptionDate: "2026-09-10",
      redemptionDates: { "2026": "2026-03-01" },
    }),
    { usedValue: 120, resetDate: "2030-09-10" }
  );

  // Leap-day redemption advances cleanly by 4 years
  assert.deepEqual(
    reconcileFourYearBenefitState({
      annualCompletion: { "2024": 120 },
      todayStr,
      changedRedemptionDate: "2024-02-29",
    }),
    { usedValue: 120, resetDate: "2028-02-29" }
  );
});

test("pruneFourYearCooldownEntries removes redemptions in the 3 years after a newly marked year", () => {
  // Marking 2026 removes 2027 (and 2028/2029) while preserving 2022 and 2030+
  assert.deepEqual(
    pruneFourYearCooldownEntries(
      { "2022": 120, "2026": 120, "2027": 120, "2029": 120, "2030": 120 },
      2026
    ),
    { "2022": 120, "2026": 120, "2030": 120 }
  );

  // Marking 2024 removes 2026 (within 2025-2027) and keeps 2022
  assert.deepEqual(
    pruneFourYearCooldownEntries({ "2022": 120, "2024": 120, "2026": 120 }, 2024),
    { "2022": 120, "2024": 120 }
  );

  // Also prunes redemptionDates maps identically
  assert.deepEqual(
    pruneFourYearCooldownEntries(
      { "2022": "2022-05-10", "2026": "2026-03-01", "2027": "2027-01-01" },
      2026
    ),
    { "2022": "2022-05-10", "2026": "2026-03-01" }
  );
});

test("getBenefitRawAnnualValueUsed scopes four_years credits with annualCompletion to their active cycle", () => {
  const refDate = parseLocalDate("2027-01-01");
  const benefit = makeTestBenefit({
    id: "b-ge-history",
    resetPeriod: "four_years",
    annualValue: 120,
    usedValue: 120,
    resetDate: "2030-05-15",
    annualCompletion: { "2026": 120 },
  });

  // Inside active 4-year cycle [2026, 2030)
  assert.equal(getBenefitRawAnnualValueUsed(benefit, 2026, undefined, refDate), 120);
  assert.equal(getBenefitRawAnnualValueUsed(benefit, 2027, undefined, refDate), 120);
  assert.equal(getBenefitRawAnnualValueUsed(benefit, 2029, undefined, refDate), 120);

  // Outside active 4-year cycle
  assert.equal(getBenefitRawAnnualValueUsed(benefit, 2025, undefined, refDate), 0);
  assert.equal(getBenefitRawAnnualValueUsed(benefit, 2030, undefined, refDate), 0);

  // Invalid resetDate with annualCompletion returns 0 rather than leaking active usedValue
  const invalidResetBenefit = { ...benefit, resetDate: "not-a-date" };
  assert.equal(getBenefitRawAnnualValueUsed(invalidResetBenefit, 2027, undefined, refDate), 0);
});
