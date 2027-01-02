import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  CREDIT_CARD_CHANGES_COUNT,
  CURATED_CATALOG_CARD_COUNT,
  ECOSYSTEM_COUNT,
  TARGET_CARD_IDS,
  TRANSFER_PARTNER_COUNT,
} from "../lib/catalog-constants";
import {
  getDefaultBenefits,
  getDefaultCardTransfers,
  getDefaultCards,
  getDefaultEarnRates,
  getDefaultEcosystemTransfers,
  getDefaultPointValuations,
  getDefaultTransferBonuses,
  getDefaultTransferEcosystems,
  getDefaultTransferPartners,
  getDefaultUserCards,
  getStarterUserCards,
  RETIRED_BENEFIT_IDS,
  RETIRED_EARN_RATE_IDS,
  SEED_VERSION,
} from "../lib/seed-data";
import { CREDIT_CARD_CHANGES } from "../lib/card-changes-data";
import { DEFAULT_CARD_IMAGE_URLS } from "../lib/card-artwork";
import { isSafeHttpUrl, isValidIsoDateString } from "../lib/input-validation";
import { toISODateString } from "../lib/utils";

const VALID_ISSUERS = new Set([
  "chase",
  "amex",
  "citi",
  "capital_one",
  "bilt",
  "us_bank",
  "wells_fargo",
  "barclays",
  "bank_of_america",
  "discover",
  "custom",
]);

const VALID_NETWORKS = new Set(["visa", "mastercard", "amex", "discover"]);

const VALID_CURRENCIES = new Set([
  "ultimate_rewards",
  "membership_rewards",
  "bilt_points",
  "capital_one_miles",
  "thankyou_points",
  "wells_fargo_rewards",
  "us_bank_points",
  "rove_miles",
  "airline_miles",
  "hotel_points",
  "cash_back",
  "custom",
]);

const VALID_CHANGE_CATEGORIES = new Set([
  "annual_fee",
  "new_benefit",
  "removed_benefit",
  "transfer_partner",
  "transfer_ratio",
  "points_devaluation",
  "earn_rate",
  "policy",
  "refresh",
]);

const VALID_CHANGE_IMPACTS = new Set(["positive", "negative", "mixed", "neutral"]);

test("seed catalog cards match curated count, have unique valid fields, and include all starter cards", () => {
  const cards = getDefaultCards();
  assert.equal(cards.length, CURATED_CATALOG_CARD_COUNT);
  assert.equal(Number.isInteger(SEED_VERSION) && SEED_VERSION >= 260101, true);

  const cardIds = new Set<string>();
  for (const card of cards) {
    assert.equal(cardIds.has(card.id), false, `duplicate card id: ${card.id}`);
    cardIds.add(card.id);
    assert.equal(card.name.trim().length > 0, true, `empty card name for ${card.id}`);
    assert.equal(VALID_ISSUERS.has(card.issuer), true, `invalid issuer for ${card.id}: ${card.issuer}`);
    assert.equal(VALID_NETWORKS.has(card.network), true, `invalid network for ${card.id}: ${card.network}`);
    assert.equal(
      VALID_CURRENCIES.has(card.pointsCurrency),
      true,
      `invalid pointsCurrency for ${card.id}: ${card.pointsCurrency}`
    );
    assert.equal(
      Number.isFinite(card.annualFee) && card.annualFee >= 0,
      true,
      `invalid annualFee for ${card.id}: ${card.annualFee}`
    );
    assert.match(card.color, /^#[0-9a-fA-F]{6}$/, `invalid hex color for ${card.id}: ${card.color}`);
    assert.equal(card.isCustom, false, `curated card should not be isCustom: ${card.id}`);
  }

  for (const starterId of TARGET_CARD_IDS) {
    assert.equal(cardIds.has(starterId), true, `starter card missing from catalog: ${starterId}`);
  }

  assert.deepEqual(getDefaultUserCards(), [], "default wallet must start empty");
  const starterWallet = getStarterUserCards();
  assert.equal(starterWallet.length, TARGET_CARD_IDS.length);
  assert.deepEqual(
    starterWallet.map((u) => u.cardId),
    [...TARGET_CARD_IDS]
  );
});

test("earn rates and benefits have unique IDs, valid card foreign keys, and valid dates/values", () => {
  const cardIds = new Set(getDefaultCards().map((c) => c.id));
  const earnRates = getDefaultEarnRates();
  const benefits = getDefaultBenefits();

  assert.equal(earnRates.length > 0, true);
  assert.equal(benefits.length > 0, true);

  const earnIds = new Set<string>();
  for (const rate of earnRates) {
    assert.equal(earnIds.has(rate.id), false, `duplicate earnRate id: ${rate.id}`);
    earnIds.add(rate.id);
    assert.equal(cardIds.has(rate.cardId), true, `orphan earnRate cardId: ${rate.cardId}`);
    assert.equal(
      Number.isFinite(rate.multiplier) && rate.multiplier > 0,
      true,
      `invalid multiplier for ${rate.id}: ${rate.multiplier}`
    );
    if (rate.capAmount !== undefined) {
      assert.equal(rate.capAmount > 0, true, `invalid capAmount for ${rate.id}`);
    }
  }

  const benefitIds = new Set<string>();
  for (const benefit of benefits) {
    assert.equal(benefitIds.has(benefit.id), false, `duplicate benefit id: ${benefit.id}`);
    benefitIds.add(benefit.id);
    assert.equal(cardIds.has(benefit.cardId), true, `orphan benefit cardId: ${benefit.cardId}`);
    assert.equal(
      Number.isFinite(benefit.annualValue) && benefit.annualValue >= 0,
      true,
      `invalid annualValue for ${benefit.id}`
    );
    assert.equal(benefit.usedValue, 0, `default benefit should start at $0 used: ${benefit.id}`);
    assert.equal(
      isValidIsoDateString(benefit.resetDate),
      true,
      `invalid resetDate for ${benefit.id}: ${benefit.resetDate}`
    );
    if (benefit.endDate !== undefined) {
      assert.equal(
        isValidIsoDateString(benefit.endDate),
        true,
        `invalid endDate for ${benefit.id}: ${benefit.endDate}`
      );
    }
  }

  const retiredBenefitIds = new Set<string>();
  for (const id of RETIRED_BENEFIT_IDS) {
    assert.equal(retiredBenefitIds.has(id), false, `duplicate retired benefit id: ${id}`);
    retiredBenefitIds.add(id);
    assert.equal(benefitIds.has(id), false, `retired benefit id still in default seed: ${id}`);
  }

  const retiredEarnIds = new Set<string>();
  for (const id of RETIRED_EARN_RATE_IDS) {
    assert.equal(retiredEarnIds.has(id), false, `duplicate retired earnRate id: ${id}`);
    retiredEarnIds.add(id);
    assert.equal(earnIds.has(id), false, `retired earnRate id still in default seed: ${id}`);
  }
});

test("transfer ecosystems, partners, links, bonuses, and valuations satisfy referential integrity", () => {
  const cardIds = new Set(getDefaultCards().map((c) => c.id));
  const ecosystems = getDefaultTransferEcosystems();
  const partners = getDefaultTransferPartners();
  const ecoLinks = getDefaultEcosystemTransfers();
  const cardTransfers = getDefaultCardTransfers();
  const bonuses = getDefaultTransferBonuses();
  const valuations = getDefaultPointValuations();

  assert.equal(ecosystems.length, ECOSYSTEM_COUNT);
  assert.equal(partners.length, TRANSFER_PARTNER_COUNT);

  const ecosystemIds = new Set<string>();
  for (const eco of ecosystems) {
    assert.equal(ecosystemIds.has(eco.id), false, `duplicate ecosystem id: ${eco.id}`);
    ecosystemIds.add(eco.id);
  }

  const partnerIds = new Set<string>();
  for (const partner of partners) {
    assert.equal(partnerIds.has(partner.id), false, `duplicate partner id: ${partner.id}`);
    partnerIds.add(partner.id);
    assert.equal(partner.name.trim().length > 0, true, `empty partner name: ${partner.id}`);
  }

  const ecoLinkIds = new Set<string>();
  for (const link of ecoLinks) {
    assert.equal(ecoLinkIds.has(link.id), false, `duplicate ecosystemTransfer id: ${link.id}`);
    ecoLinkIds.add(link.id);
    assert.equal(ecosystemIds.has(link.ecosystemId), true, `orphan ecosystemId: ${link.ecosystemId}`);
    assert.equal(partnerIds.has(link.partnerId), true, `orphan partnerId: ${link.partnerId}`);
    assert.equal(
      Number.isFinite(link.ratio) && link.ratio > 0,
      true,
      `invalid ratio for ${link.id}: ${link.ratio}`
    );
  }

  const cardTransferIds = new Set<string>();
  for (const ct of cardTransfers) {
    assert.equal(cardTransferIds.has(ct.id), false, `duplicate cardTransfer id: ${ct.id}`);
    cardTransferIds.add(ct.id);
    assert.equal(cardIds.has(ct.cardId), true, `orphan cardTransfer cardId: ${ct.cardId}`);
    assert.equal(partnerIds.has(ct.partnerId), true, `orphan cardTransfer partnerId: ${ct.partnerId}`);
    if (!ct.disabled) {
      assert.equal(Number.isFinite(ct.ratio) && ct.ratio > 0, true, `invalid ratio for ${ct.id}`);
    }
  }

  const bonusIds = new Set<string>();
  for (const bonus of bonuses) {
    assert.equal(bonusIds.has(bonus.id), false, `duplicate bonus id: ${bonus.id}`);
    bonusIds.add(bonus.id);
    assert.equal(cardIds.has(bonus.cardId), true, `orphan bonus cardId: ${bonus.cardId}`);
    assert.equal(partnerIds.has(bonus.partnerId), true, `orphan bonus partnerId: ${bonus.partnerId}`);
    assert.equal(isValidIsoDateString(bonus.startDate), true, `invalid startDate for ${bonus.id}`);
    assert.equal(isValidIsoDateString(bonus.endDate), true, `invalid endDate for ${bonus.id}`);
    assert.equal(
      bonus.startDate <= bonus.endDate,
      true,
      `bonus startDate after endDate for ${bonus.id}`
    );
    assert.equal(bonus.bonusPercent > 0, true, `invalid bonusPercent for ${bonus.id}`);
  }

  const seenCurrencies = new Set<string>();
  for (const pv of valuations) {
    assert.equal(seenCurrencies.has(pv.currency), false, `duplicate valuation currency: ${pv.currency}`);
    seenCurrencies.add(pv.currency);
    assert.equal(
      Number.isFinite(pv.centsPerPoint) && pv.centsPerPoint > 0,
      true,
      `invalid centsPerPoint for ${pv.currency}`
    );
    if (pv.tpgValuationCpp !== undefined && pv.tpgValuationCpp !== null) {
      assert.equal(
        Number.isFinite(pv.tpgValuationCpp) && pv.tpgValuationCpp > 0,
        true,
        `invalid tpgValuationCpp for ${pv.currency}`
      );
    }
  }
});

test("every curated card has valid WebP artwork on disk", () => {
  const publicDir = path.join(process.cwd(), "public");
  const cards = getDefaultCards();

  for (const card of cards) {
    const artworkUrl = DEFAULT_CARD_IMAGE_URLS[card.id];
    assert.equal(
      typeof artworkUrl === "string" && artworkUrl.startsWith("/cards/") && artworkUrl.endsWith(".webp"),
      true,
      `card missing WebP artwork mapping: ${card.id} -> ${artworkUrl}`
    );
  }

  const uniqueUrls = new Set(Object.values(DEFAULT_CARD_IMAGE_URLS));
  for (const url of uniqueUrls) {
    assert.equal(url.startsWith("/cards/") && url.endsWith(".webp"), true, `unexpected artwork path: ${url}`);
    const filePath = path.join(publicDir, url.replace(/^\//, ""));
    assert.equal(fs.existsSync(filePath), true, `artwork file missing on disk: ${url}`);
  }
});

test("credit card changes have unique IDs, valid dates/enums, and safe verified sourceUrls", () => {
  assert.equal(CREDIT_CARD_CHANGES.length, CREDIT_CARD_CHANGES_COUNT);
  const seenIds = new Set<string>();

  for (const change of CREDIT_CARD_CHANGES) {
    assert.equal(seenIds.has(change.id), false, `duplicate change id: ${change.id}`);
    seenIds.add(change.id);
    assert.equal(
      isValidIsoDateString(change.effectiveDate),
      true,
      `invalid effectiveDate for ${change.id}: ${change.effectiveDate}`
    );
    assert.equal(
      VALID_CHANGE_CATEGORIES.has(change.category),
      true,
      `invalid category for ${change.id}: ${change.category}`
    );
    assert.equal(
      VALID_CHANGE_IMPACTS.has(change.impact),
      true,
      `invalid impact for ${change.id}: ${change.impact}`
    );
    assert.equal(
      typeof change.source === "string" && change.source.trim().length > 0,
      true,
      `missing source for ${change.id}`
    );
    assert.equal(
      typeof change.sourceUrl === "string" && isSafeHttpUrl(change.sourceUrl),
      true,
      `missing or unsafe sourceUrl for ${change.id}: ${change.sourceUrl}`
    );
    assert.equal(
      change.sourceUrl!.startsWith("https://"),
      true,
      `sourceUrl should use https:// for ${change.id}: ${change.sourceUrl}`
    );
  }
});

test("January 2027 rollover state is consistent across transfers, bonuses, benefits, and changes", () => {
  assert.equal(SEED_VERSION >= 270104, true);

  const biltHyatt = getDefaultEcosystemTransfers().find(
    (link) => link.ecosystemId === "bilt" && link.partnerId === "partner-world-of-hyatt"
  );
  assert.ok(biltHyatt, "expected Bilt -> Hyatt ecosystem transfer link");
  assert.equal(biltHyatt.ratio, 0.75);
  assert.equal(biltHyatt.ratioDisplay, "4:3");

  const bonuses = getDefaultTransferBonuses();
  const bonusesById = new Map(bonuses.map((b) => [b.id, b]));
  for (const expiredId of [
    "bonus-ur-virgin-2026-11",
    "bonus-cap1-copa-2026-12",
    "bonus-amex-hilton-2026-12",
  ]) {
    const bonus = bonusesById.get(expiredId);
    assert.ok(bonus, `expected bonus ${expiredId}`);
    assert.equal(bonus.isActive, false, `expected expired bonus ${expiredId} to be inactive`);
  }
  for (const bonus of bonuses) {
    if (bonus.endDate <= "2026-12-31") {
      assert.equal(bonus.isActive, false, `expected ended bonus ${bonus.id} to be inactive`);
    }
  }

  for (const change of CREDIT_CARD_CHANGES) {
    if (change.effectiveDate <= "2027-01-01") {
      assert.equal(
        Boolean(change.isUpcoming),
        false,
        `expected change effective ${change.effectiveDate} (${change.id}) not to be marked upcoming`
      );
    }
  }

  const benefitsById = new Map(getDefaultBenefits().map((b) => [b.id, b]));
  for (const discontinuedId of ["benefit-amex-plat-saks", "benefit-plat-schwab-saks"]) {
    const b = benefitsById.get(discontinuedId);
    assert.ok(b, `expected discontinued credit ${discontinuedId}`);
    assert.equal(b.endDate, "2026-06-30");
    assert.equal(Boolean(b.endNote && b.endNote.trim().length > 0), true);
  }
});

test("unredeemed four_years credits are seeded with today's date (never today + 4 years)", () => {
  const todayStr = toISODateString(new Date());
  const fourYearCredits = getDefaultBenefits().filter((b) => b.resetPeriod === "four_years");
  assert.equal(fourYearCredits.length > 0, true, "expected curated four_years credits");

  for (const credit of fourYearCredits) {
    assert.equal(credit.usedValue, 0, `default four_years credit should start at $0: ${credit.id}`);
    assert.equal(
      credit.resetDate,
      todayStr,
      `unredeemed four_years credit should seed with today (${todayStr}), not ${credit.resetDate}: ${credit.id}`
    );
  }
});
