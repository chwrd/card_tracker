import assert from "node:assert/strict";
import test from "node:test";
import {
  CANONICAL_CARD_ID_TO_SLUG,
  CARDAPI_SLUG_TO_CARD_ID,
  SUPERSEDED_CARDAPI_IDS,
  matchCandidateToExistingCard,
  normalizeCardNameForMatch,
  normalizeCardNameWithoutIssuer,
  resolveCanonicalCardId,
} from "../lib/cardapi-mapping";
import {
  buildSyncedCardMetadataPatch,
  getReplacedSnapshotBonusIds,
} from "../lib/db-sync";
import {
  mapIssuer,
  mapNetwork,
  mapPointsCurrency,
  mapRawCategory,
  normalizeCardApiCard,
} from "../lib/server/cardapi";
import { getDefaultCards } from "../lib/seed-data";
import type { LiveCardCandidate, TransferBonus } from "../lib/types";
import { makeTestCard } from "./helpers";

test("cardapi mapping dictionaries round-trip cleanly and target existing curated cards", () => {
  const cardIds = new Set(getDefaultCards().map((c) => c.id));

  for (const [slug, targetId] of Object.entries(CARDAPI_SLUG_TO_CARD_ID)) {
    assert.equal(
      cardIds.has(targetId),
      true,
      `CARDAPI_SLUG_TO_CARD_ID[${slug}] targets missing card: ${targetId}`
    );
  }

  for (const [cardId, slug] of Object.entries(CANONICAL_CARD_ID_TO_SLUG)) {
    assert.equal(cardIds.has(cardId), true, `CANONICAL_CARD_ID_TO_SLUG has missing card: ${cardId}`);
    assert.equal(
      CARDAPI_SLUG_TO_CARD_ID[slug],
      cardId,
      `canonical slug ${slug} does not map back to ${cardId}`
    );
  }

  assert.equal(new Set(SUPERSEDED_CARDAPI_IDS).size, SUPERSEDED_CARDAPI_IDS.length);
  for (const id of SUPERSEDED_CARDAPI_IDS) {
    assert.equal(id.startsWith("cardapi-"), true, `superseded ID missing cardapi- prefix: ${id}`);
  }
});

test("normalizeCardName helpers standardize issuers, trademarks, and network suffixes", () => {
  assert.equal(
    normalizeCardNameForMatch("American Express® Platinum Card™"),
    "amex platinum"
  );
  assert.equal(
    normalizeCardNameForMatch("U.S. Bank Altitude® Connect Visa Signature® Card"),
    "usbank altitude connect"
  );
  assert.equal(
    normalizeCardNameForMatch("Citi® Rewards+℠ World Elite Mastercard"),
    "citi rewards plus"
  );
  assert.equal(
    normalizeCardNameWithoutIssuer("Amex Business Platinum Card"),
    "business platinum"
  );
});

test("resolveCanonicalCardId handles slugs, cardapi IDs, rebrands, and unknown names", () => {
  assert.equal(resolveCanonicalCardId("bilt-blue-card"), "card-bilt-mastercard");
  assert.equal(resolveCanonicalCardId("citi-strata-card"), "card-citi-rewards-plus");
  assert.equal(resolveCanonicalCardId("american-express-classic-green-card"), "card-amex-green");
  assert.equal(
    resolveCanonicalCardId("atmos-rewards-ascent-visa-signature"),
    "card-boa-alaska-airlines"
  );
  assert.equal(
    resolveCanonicalCardId(undefined, undefined, "cardapi-venture-x"),
    "card-capital-one-venture-x"
  );
  assert.equal(
    resolveCanonicalCardId(undefined, undefined, "card-chase-sapphire-preferred"),
    "card-chase-sapphire-preferred"
  );
  assert.equal(
    resolveCanonicalCardId(undefined, "Amex Business Platinum"),
    "card-amex-business-platinum"
  );
  assert.equal(resolveCanonicalCardId("unknown-obscure-card", "Acme Rewards"), null);
});

test("matchCandidateToExistingCard respects slug, issuer guards, and avoids false positives", () => {
  const existing = [
    makeTestCard({
      id: "card-amex-platinum",
      name: "Amex Platinum",
      issuer: "amex",
      network: "amex",
      externalSlug: "american-express-platinum-card",
    }),
    makeTestCard({
      id: "card-chase-sapphire-preferred",
      name: "Chase Sapphire Preferred",
      issuer: "chase",
      network: "visa",
    }),
    makeTestCard({
      id: "cardapi-custom-card",
      name: "Local Credit Union Rewards",
      issuer: "custom",
      externalSlug: "shared-slug",
    }),
  ];

  // Explicit slug dictionary match
  assert.equal(
    matchCandidateToExistingCard(
      { slug: "amex-platinum-card", name: "Something Else", issuer: "amex" },
      existing
    )?.id,
    "card-amex-platinum"
  );

  // cardapi-* prefixed ID match
  assert.equal(
    matchCandidateToExistingCard(
      { id: "cardapi-chase-sapphire-preferred", name: "Sapphire", issuer: "chase" },
      existing
    )?.id,
    "card-chase-sapphire-preferred"
  );

  // Issuerless match respects issuer scoping (different issuer does NOT match)
  assert.equal(
    matchCandidateToExistingCard({ name: "Sapphire Preferred", issuer: "citi" }, existing),
    undefined
  );
  assert.equal(
    matchCandidateToExistingCard({ name: "Sapphire Preferred", issuer: "chase" }, existing)?.id,
    "card-chase-sapphire-preferred"
  );

  // Unrelated card never matches
  assert.equal(
    matchCandidateToExistingCard({ name: "Mega Bank Rewards", issuer: "citi" }, existing),
    undefined
  );
});

test("cardapi mappers translate issuers, networks, currencies, and categories accurately", () => {
  assert.equal(mapIssuer("american-express", "American Express"), "amex");
  assert.equal(mapIssuer("u-s-bank", "U.S. Bank"), "us_bank");
  assert.equal(mapIssuer("capital-one", "Capital One"), "capital_one");
  assert.equal(mapIssuer("unknown", "Small Credit Union"), "custom");

  assert.equal(mapNetwork("Mastercard World Elite"), "mastercard");
  assert.equal(mapNetwork("American Express"), "amex");
  assert.equal(mapNetwork("Discover"), "discover");
  assert.equal(mapNetwork(null), "visa");

  assert.deepEqual(mapPointsCurrency("ur", "Ultimate Rewards", "chase"), {
    pointsCurrency: "ultimate_rewards",
    pointsCurrencyName: "Ultimate Rewards",
  });
  assert.deepEqual(mapPointsCurrency("cashback", undefined, "discover"), {
    pointsCurrency: "cash_back",
    pointsCurrencyName: "Cash Back",
  });
  assert.equal(mapPointsCurrency("hyatt", "World of Hyatt", "chase").pointsCurrency, "hotel_points");
  assert.equal(mapPointsCurrency("miles", "United MileagePlus", "chase").pointsCurrency, "airline_miles");

  assert.equal(mapRawCategory("restaurants"), "dining");
  assert.equal(mapRawCategory("us-supermarkets"), "groceries");
  assert.equal(mapRawCategory("ev-charging"), "gas");
  assert.equal(mapRawCategory("rideshare"), "transit");
  assert.equal(mapRawCategory("non-existent-category"), "other");
});

test("normalizeCardApiCard cleans names, deduplicates combo rates, labels portals, and provides 1x fallback", () => {
  const normalized = normalizeCardApiCard({
    slug: "chase-sapphire-preferred-credit-card",
    name: "Chase Sapphire Preferred® Credit Card™",
    network: "Visa",
    card_type: "personal",
    annual_fee: 95,
    issuers: { name: "Chase", slug: "chase", country: "US" },
    reward_currency: "ur",
    reward_currency_name: "Ultimate Rewards",
    reward_rates: [
      {
        category_slug: "hotels@portal",
        categories: ["hotels"],
        rate_multiplier: 5,
        booking_channel: "issuer_portal",
        cap_amount: 5000,
        cap_period: "annual",
      },
      {
        category_slug: "dining+restaurants",
        categories: ["dining", "restaurants"],
        rate_multiplier: 3,
      },
      {
        category_slug: "invalid-zero",
        rate_multiplier: 0,
      },
    ],
  });

  assert.equal(normalized.card.id, "card-chase-sapphire-preferred");
  assert.equal(normalized.card.name, "Chase Sapphire Preferred Credit Card");
  assert.equal(normalized.card.annualFee, 95);
  assert.equal(normalized.card.cardType, "personal");
  assert.equal(normalized.country, "US");
  assert.equal(normalized.earnRates.length, 2, "combo dining+restaurants should deduplicate");
  assert.equal(normalized.earnRates[0].categoryLabel, "Hotels (Portal)");
  assert.equal(normalized.earnRates[0].capAmount, 5000);
  assert.equal(normalized.earnRates[0].capPeriod, "annual");

  // Unknown card with negative fee and no valid rates gets fallback 1x other rate and undefined fee
  const fallback = normalizeCardApiCard({
    slug: "mystery-biz-card",
    name: "Mystery Business",
    card_type: "business",
    annual_fee: -50,
    reward_rates: [],
  });
  assert.equal(fallback.card.id, "cardapi-mystery-biz-card");
  assert.equal(fallback.card.annualFee, undefined);
  assert.equal(fallback.card.cardType, "business");
  assert.equal(fallback.earnRates.length, 1);
  assert.equal(fallback.earnRates[0].category, "other");
  assert.equal(fallback.earnRates[0].multiplier, 1);
});

test("buildSyncedCardMetadataPatch and getReplacedSnapshotBonusIds preserve user state safely", () => {
  const candidate: LiveCardCandidate = {
    slug: "amex-gold-card",
    card: makeTestCard({
      id: "card-amex-gold",
      annualFee: -10,
      signupBonus: "60,000 points",
      lastSyncedAt: "2026-12-28T00:00:00Z",
    }),
    earnRates: [],
  };

  const patch = buildSyncedCardMetadataPatch(candidate, "business", 325);
  assert.equal(patch.annualFee, 325);
  assert.equal(patch.cardType, "business");
  assert.equal(patch.externalSlug, "amex-gold-card");
  assert.equal(patch.signupBonus, "60,000 points");

  const patchWithoutFee = buildSyncedCardMetadataPatch(candidate, "personal");
  assert.equal("annualFee" in patchWithoutFee, false, "negative fee must not overwrite existing fee");

  const makeBonus = (id: string, endDate: string): TransferBonus => ({
    id,
    cardId: "card-amex-gold",
    partnerId: "partner-air-france-klm",
    bonusPercent: 25,
    startDate: "2026-12-01",
    endDate,
    isActive: true,
    notes: "",
  });

  const existing = [
    makeBonus("sample-bonus-1", "2026-12-31"),
    makeBonus("live-wsc-1", "2026-12-31"),
    makeBonus("bonus-collide", "2027-01-15"),
    makeBonus("bonus-unrelated", "2027-02-01"),
    makeBonus("custom-user-bonus", "2027-01-15"),
  ];
  const live = [makeBonus("live-wsc-new", "2027-01-15")];

  const replaced = getReplacedSnapshotBonusIds(existing, live);
  assert.equal(replaced.has("sample-bonus-1"), true);
  assert.equal(replaced.has("live-wsc-1"), true);
  assert.equal(replaced.has("bonus-collide"), true);
  assert.equal(replaced.has("bonus-unrelated"), false);
  assert.equal(replaced.has("custom-user-bonus"), false);
});
