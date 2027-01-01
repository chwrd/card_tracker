import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateWalletCreditSummary,
  clampDateToMonth,
  cleanBenefitDescription,
  convertPerceivedUsedToRawUsed,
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
  getBenefitSemiAnnualHalfValue,
  getBenefitTermResetInfo,
  getCardFullName,
  getCategoryLabel,
  getCurrencyLabel,
  getEffectiveAnnualFee,
  getIssuerColor,
  getNextResetDate,
  getQuarterIndexFromMonth,
  getResetPeriodLabel,
  getSemiAnnualCompletionTargetRaw,
  getTotalCatalogCardCount,
  hasCustomPerceivedValue,
  HIDE_GLOBAL_ENTRY_CREDITS_SETTING_KEY,
  isBenefitCompleteForPeriod,
  isBenefitHidden,
  isLightHexColor,
  isOtherCredit,
  isSemiAnnualPeriodCompleted,
  isTrustedTravelerCredit,
  parseLocalDate,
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
  assert.equal(getBenefitSemiAnnualHalfValue(semi), 50);
  assert.equal(getSemiAnnualCompletionTargetRaw(semi, 2), 100);
  assert.equal(getSemiAnnualCompletionTargetRaw(semi, 8), 200);
  assert.equal(isSemiAnnualPeriodCompleted({ ...semi, usedValue: 100 }, 2, 2026), true);
  assert.equal(isSemiAnnualPeriodCompleted({ ...semi, usedValue: 100 }, 8, 2026), false);
  assert.equal(isSemiAnnualPeriodCompleted({ ...semi, usedValue: 200 }, 8, 2026), true);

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
