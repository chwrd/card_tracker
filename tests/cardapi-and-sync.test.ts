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
import { db } from "../lib/db";
import { DELETED_CATALOG_IDS_SETTING_KEY } from "../lib/backup-delta";
import {
  buildSyncedCardMetadataPatch,
  getReplacedSnapshotBonusIds,
  mergeDailySnapshotIntoDb,
  mergeTransferDatabaseIntoDb,
} from "../lib/db-sync";
import {
  mapIssuer,
  mapNetwork,
  mapPointsCurrency,
  mapRawCategory,
  normalizeCardApiCard,
} from "../lib/server/cardapi";
import { getDefaultCards } from "../lib/seed-data";
import type {
  AppSetting,
  CreditCard,
  EarnRate,
  EcosystemTransfer,
  LiveCardCandidate,
  PointValuation,
  TransferBonus,
  TransferEcosystem,
  TransferPartner,
} from "../lib/types";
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

test("matchCandidateToExistingCard keeps distinct cardapi-* network/tier variants separate", () => {
  const existing = [
    makeTestCard({
      id: "cardapi-latam-airlines-mastercard",
      name: "LATAM Airlines Mastercard",
      issuer: "custom",
      annualFee: 0,
      externalSlug: "latam-airlines-mastercard",
    }),
    makeTestCard({
      id: "cardapi-nfl-extra-points-american-express-credit-card",
      name: "NFL Extra Points American Express Credit Card",
      issuer: "custom",
      annualFee: 0,
      externalSlug: "nfl-extra-points-american-express-credit-card",
    }),
    makeTestCard({
      id: "card-chase-sapphire-preferred",
      name: "Chase Sapphire Preferred",
      issuer: "chase",
      externalSlug: "chase-sapphire-preferred-credit-card",
    }),
  ];

  // Distinct cardapi-* variant must NOT collapse onto LATAM $0 card
  assert.equal(
    matchCandidateToExistingCard(
      {
        slug: "latam-airlines-world-elite-mastercard",
        id: "cardapi-latam-airlines-world-elite-mastercard",
        name: "LATAM Airlines World Elite Mastercard",
        issuer: "custom",
      },
      existing
    ),
    undefined
  );

  // Distinct NFL cardapi-* network variants must NOT collapse onto Amex NFL card
  assert.equal(
    matchCandidateToExistingCard(
      {
        slug: "nfl-extra-points-mastercard-credit-card",
        id: "cardapi-nfl-extra-points-mastercard-credit-card",
        name: "NFL Extra Points Mastercard Credit Card",
        issuer: "custom",
      },
      existing
    ),
    undefined
  );
  assert.equal(
    matchCandidateToExistingCard(
      {
        slug: "nfl-extra-points-visa-signature-credit-card",
        id: "cardapi-nfl-extra-points-visa-signature-credit-card",
        name: "NFL Extra Points Visa Signature Credit Card",
        issuer: "custom",
      },
      existing
    ),
    undefined
  );

  // Same cardapi-* card still matches itself
  assert.equal(
    matchCandidateToExistingCard(
      {
        slug: "latam-airlines-mastercard",
        id: "cardapi-latam-airlines-mastercard",
        name: "LATAM Airlines Mastercard",
        issuer: "custom",
      },
      existing
    )?.id,
    "cardapi-latam-airlines-mastercard"
  );

  // Curated card still matches even when matched via alias slug/name
  assert.equal(
    matchCandidateToExistingCard(
      {
        slug: "chase-sapphire-preferred",
        name: "Chase Sapphire Preferred Credit Card",
        issuer: "chase",
      },
      existing
    )?.id,
    "card-chase-sapphire-preferred"
  );
});

test("buildSyncedCardMetadataPatch preserves canonical externalSlug and omits null/undefined metadata", () => {
  const existingCurated = {
    id: "card-capital-one-savor",
    externalSlug: "savor-rewards-from-capital-one",
  };
  const candidate: LiveCardCandidate = {
    slug: "savor-rewards-for-good-credit",
    card: makeTestCard({
      id: "card-capital-one-savor",
      annualFee: 0,
      signupBonus: undefined,
      signupBonusPoints: null,
      signupMinSpend: null,
      signupMinSpendMonths: undefined,
      applicationRules: null,
      cardType: undefined,
      lastSyncedAt: "2026-12-29T00:00:00Z",
    }),
    earnRates: [],
  };

  const patch = buildSyncedCardMetadataPatch(candidate, "personal", 0, existingCurated);
  assert.equal(patch.externalSlug, "savor-rewards-from-capital-one");
  assert.equal("signupBonus" in patch, false);
  assert.equal("signupBonusPoints" in patch, false);
  assert.equal("signupMinSpend" in patch, false);
  assert.equal("signupMinSpendMonths" in patch, false);
  assert.equal("applicationRules" in patch, false);
  assert.equal(patch.cardType, "personal");
  assert.equal(patch.lastSyncedAt, "2026-12-29T00:00:00Z");

  // Non-canonical cardapi-* card still adopts updated slug
  const cardApiPatch = buildSyncedCardMetadataPatch(
    candidate,
    "personal",
    0,
    { id: "cardapi-some-card", externalSlug: "old-slug" }
  );
  assert.equal(cardApiPatch.externalSlug, "savor-rewards-for-good-credit");
});

function createInMemoryDbMock(seed: {
  cards: CreditCard[];
  earnRates: EarnRate[];
  transferBonuses: TransferBonus[];
  appSettings: AppSetting[];
}) {
  const cards = new Map(seed.cards.map((c) => [c.id, { ...c }]));
  const earnRates = new Map(seed.earnRates.map((r) => [r.id, { ...r }]));
  const transferBonuses = new Map(seed.transferBonuses.map((b) => [b.id, { ...b }]));
  const appSettings = new Map(seed.appSettings.map((s) => [s.key, { ...s }]));
  const lockedTables: unknown[][] = [];

  const originals = {
    transaction: db.transaction,
    cards: db.cards,
    earnRates: db.earnRates,
    transferBonuses: db.transferBonuses,
    appSettings: db.appSettings,
  };

  const makeTable = <T, K extends string>(
    store: Map<K, T>,
    keyOf: (item: T) => K,
    extra?: Record<string, unknown>
  ) => ({
    toArray: async () => Array.from(store.values()).map((v) => ({ ...v })),
    get: async (key: K) => {
      const val = store.get(key);
      return val ? { ...val } : undefined;
    },
    put: async (item: T) => {
      store.set(keyOf(item), { ...item });
    },
    bulkPut: async (items: T[]) => {
      for (const item of items) store.set(keyOf(item), { ...item });
    },
    update: async (key: K, patch: Partial<T>) => {
      const prev = store.get(key);
      if (!prev) return 0;
      store.set(key, { ...prev, ...patch });
      return 1;
    },
    bulkDelete: async (keys: K[]) => {
      for (const key of keys) store.delete(key);
    },
    ...extra,
  });

  const mockCards = makeTable(cards, (c) => c.id);
  const mockEarnRates = makeTable(earnRates, (r) => r.id, {
    where: (field: string) => ({
      equals: (val: string) => ({
        toArray: async () =>
          Array.from(earnRates.values())
            .filter((r) => (r as unknown as Record<string, unknown>)[field] === val)
            .map((r) => ({ ...r })),
        delete: async () => {
          for (const [id, r] of earnRates.entries()) {
            if ((r as unknown as Record<string, unknown>)[field] === val) {
              earnRates.delete(id);
            }
          }
        },
      }),
    }),
  });
  const mockBonuses = makeTable(transferBonuses, (b) => b.id);
  const mockSettings = makeTable(appSettings, (s) => s.key);

  Object.defineProperty(db, "cards", { value: mockCards, configurable: true });
  Object.defineProperty(db, "earnRates", { value: mockEarnRates, configurable: true });
  Object.defineProperty(db, "transferBonuses", { value: mockBonuses, configurable: true });
  Object.defineProperty(db, "appSettings", { value: mockSettings, configurable: true });
  Object.defineProperty(db, "transaction", {
    value: async (_mode: string, tables: unknown[], fn: () => Promise<unknown>) => {
      lockedTables.push(tables);
      return fn();
    },
    configurable: true,
  });

  return {
    cards,
    earnRates,
    transferBonuses,
    appSettings,
    lockedTables,
    restore: () => {
      Object.defineProperty(db, "cards", { value: originals.cards, configurable: true });
      Object.defineProperty(db, "earnRates", { value: originals.earnRates, configurable: true });
      Object.defineProperty(db, "transferBonuses", {
        value: originals.transferBonuses,
        configurable: true,
      });
      Object.defineProperty(db, "appSettings", { value: originals.appSettings, configurable: true });
      Object.defineProperty(db, "transaction", { value: originals.transaction, configurable: true });
    },
  };
}

test("mergeDailySnapshotIntoDb handles collisions, invalid rows, earn rates, and deleted bonuses safely", async () => {
  const mock = createInMemoryDbMock({
    cards: [
      makeTestCard({
        id: "card-capital-one-savor",
        name: "Capital One Savor",
        issuer: "capital_one",
        annualFee: 0,
        externalSlug: "savor-rewards-from-capital-one",
        signupBonus: "$200 cash bonus",
      }),
      makeTestCard({
        id: "cardapi-latam-airlines-mastercard",
        name: "LATAM Airlines Mastercard",
        issuer: "custom",
        annualFee: 0,
        externalSlug: "latam-airlines-mastercard",
      }),
      makeTestCard({
        id: "cardapi-bad-rates",
        name: "Bad Rates Card",
        issuer: "custom",
        annualFee: 0,
        externalSlug: "bad-rates-card",
      }),
    ],
    earnRates: [
      {
        id: "earn-savor-curated",
        cardId: "card-capital-one-savor",
        category: "dining",
        categoryLabel: "Dining",
        multiplier: 3,
      },
      {
        id: "earn-latam-old",
        cardId: "cardapi-latam-airlines-mastercard",
        category: "other",
        categoryLabel: "Everything Else",
        multiplier: 1,
      },
      {
        id: "user-custom-latam-rate",
        cardId: "cardapi-latam-airlines-mastercard",
        category: "dining",
        categoryLabel: "Custom Dining",
        multiplier: 4,
      },
      {
        id: "earn-bad-rates-keep",
        cardId: "cardapi-bad-rates",
        category: "other",
        categoryLabel: "Everything Else",
        multiplier: 1,
      },
    ],
    transferBonuses: [
      {
        id: "sample-bonus-old",
        cardId: "card-amex-gold",
        partnerId: "partner-hilton-honors",
        bonusPercent: 20,
        startDate: "2026-01-01",
        endDate: "2026-02-01",
        notes: "",
        isActive: false,
      },
      {
        id: "live-wsc-stale",
        cardId: "card-amex-gold",
        partnerId: "partner-marriott-bonvoy",
        bonusPercent: 25,
        startDate: "2026-10-01",
        endDate: "2026-11-01",
        notes: "",
        isActive: false,
      },
      {
        id: "bonus-ur-ba-2026-12",
        cardId: "card-chase-sapphire-preferred",
        partnerId: "partner-british-airways-avios",
        bonusPercent: 30,
        startDate: "2026-11-01",
        endDate: "2026-12-31",
        notes: "",
        isActive: true,
      },
    ],
    appSettings: [
      {
        key: DELETED_CATALOG_IDS_SETTING_KEY,
        value: JSON.stringify({ bonusIds: ["live-wsc-deleted-direct"] }),
      },
    ],
  });

  try {
    // Null fetchedAt returns early without locking
    const skipped = await mergeDailySnapshotIntoDb({
      fetchedAt: null,
      nextSyncAt: null,
      cards: [],
      bonuses: [],
    });
    assert.deepEqual(skipped, { updatedCount: 0, addedCount: 0 });
    assert.equal(mock.lockedTables.length, 0);

    const result = await mergeDailySnapshotIntoDb(
      {
        fetchedAt: "2026-12-29T12:00:00.000Z",
        nextSyncAt: "2026-12-30T12:00:00.000Z",
        cards: [
          // Malformed candidate skipped
          { slug: "broken", card: { id: "", name: "" } as CreditCard, earnRates: [] },
          // Curated card matched by alias: keeps curated annualFee, canonical slug, signupBonus, and earnRates
          {
            slug: "savor-rewards-for-good-credit",
            card: makeTestCard({
              id: "card-capital-one-savor",
              name: "Savor Rewards for Good Credit",
              issuer: "capital_one",
              annualFee: 99,
              signupBonus: undefined,
              cardType: "personal",
              lastSyncedAt: "2026-12-29T12:00:00.000Z",
            }),
            earnRates: [
              {
                id: "earn-savor-overwrite",
                cardId: "card-capital-one-savor",
                category: "dining",
                categoryLabel: "Dining",
                multiplier: 1,
              },
            ],
          },
          // Same cardapi-* card replaces synced earn-* rate but preserves user-added rate
          {
            slug: "latam-airlines-mastercard",
            card: makeTestCard({
              id: "cardapi-latam-airlines-mastercard",
              name: "LATAM Airlines Mastercard",
              issuer: "custom",
              annualFee: 0,
            }),
            earnRates: [
              {
                id: "earn-latam-new",
                cardId: "cardapi-latam-airlines-mastercard",
                category: "travel",
                categoryLabel: "Travel",
                multiplier: 2,
              },
            ],
          },
          // Distinct LATAM World Elite ($99) added separately without overwriting LATAM $0
          {
            slug: "latam-airlines-world-elite-mastercard",
            card: makeTestCard({
              id: "cardapi-latam-airlines-world-elite-mastercard",
              name: "LATAM Airlines World Elite Mastercard",
              issuer: "custom",
              annualFee: 99,
            }),
            earnRates: [
              {
                id: "earn-latam-we-1",
                cardId: "cardapi-latam-airlines-world-elite-mastercard",
                category: "travel",
                categoryLabel: "Travel",
                multiplier: 3,
              },
            ],
          },
          // All-invalid incoming earn rates must NOT wipe existing rates
          {
            slug: "bad-rates-card",
            card: makeTestCard({
              id: "cardapi-bad-rates",
              name: "Bad Rates Card",
              issuer: "custom",
              annualFee: 0,
            }),
            earnRates: [
              {
                id: "earn-bad-zero",
                cardId: "cardapi-bad-rates",
                category: "other",
                categoryLabel: "Bad",
                multiplier: 0,
              },
            ],
          },
        ],
        bonuses: [
          // Malformed bonus skipped
          { id: "bad-bonus", cardId: "", partnerId: "", bonusPercent: 10, startDate: "", endDate: "", notes: "", isActive: true },
          // Directly deleted bonus skipped
          {
            id: "live-wsc-deleted-direct",
            cardId: "card-amex-gold",
            partnerId: "partner-hilton-honors",
            bonusPercent: 30,
            startDate: "2026-12-01",
            endDate: "2026-12-31",
            notes: "",
            isActive: true,
          },
          // Curated deleted bonus key prevents resurrection via live-wsc-* ID
          {
            id: "live-wsc-amex-marriott-2026-12",
            cardId: "card-amex-gold",
            partnerId: "partner-marriott-bonvoy",
            bonusPercent: 35,
            startDate: "2026-10-20",
            endDate: "2026-12-10",
            notes: "",
            isActive: false,
          },
          // Valid live bonus replaces matching curated bonus-*
          {
            id: "live-wsc-ur-ba-2026-12",
            cardId: "card-chase-sapphire-preferred",
            partnerId: "partner-british-airways-avios",
            bonusPercent: 30,
            startDate: "2026-11-01",
            endDate: "2026-12-31",
            notes: "Verified",
            isActive: true,
          },
        ],
      },
      {
        deletedBonusKeys: new Set(["card-amex-gold::partner-marriott-bonvoy::2026-12-10"]),
      }
    );

    assert.equal(result.updatedCount, 3);
    assert.equal(result.addedCount, 1);

    // Only the 4 used tables are locked
    assert.equal(mock.lockedTables.length, 1);
    assert.equal(mock.lockedTables[0].length, 4);

    // Curated card preserved fee, canonical slug, signupBonus, and earnRates
    const savor = mock.cards.get("card-capital-one-savor");
    assert.equal(savor?.annualFee, 0);
    assert.equal(savor?.externalSlug, "savor-rewards-from-capital-one");
    assert.equal(savor?.signupBonus, "$200 cash bonus");
    assert.equal(mock.earnRates.has("earn-savor-curated"), true);
    assert.equal(mock.earnRates.has("earn-savor-overwrite"), false);

    // Distinct LATAM cards kept separate
    assert.equal(mock.cards.get("cardapi-latam-airlines-mastercard")?.annualFee, 0);
    assert.equal(mock.cards.get("cardapi-latam-airlines-world-elite-mastercard")?.annualFee, 99);

    // Synced earn-* replaced while user-added rate preserved
    assert.equal(mock.earnRates.has("earn-latam-old"), false);
    assert.equal(mock.earnRates.has("earn-latam-new"), true);
    assert.equal(mock.earnRates.has("user-custom-latam-rate"), true);

    // Invalid incoming rates did not wipe existing rates
    assert.equal(mock.earnRates.has("earn-bad-rates-keep"), true);
    assert.equal(mock.earnRates.has("earn-bad-zero"), false);

    // Bonuses deduplicated & deletions honored
    assert.equal(mock.transferBonuses.has("sample-bonus-old"), false);
    assert.equal(mock.transferBonuses.has("live-wsc-stale"), false);
    assert.equal(mock.transferBonuses.has("bonus-ur-ba-2026-12"), false);
    assert.equal(mock.transferBonuses.has("live-wsc-ur-ba-2026-12"), true);
    assert.equal(mock.transferBonuses.has("live-wsc-deleted-direct"), false);
    assert.equal(mock.transferBonuses.has("live-wsc-amex-marriott-2026-12"), false);

    // Sync metadata persisted
    assert.equal(mock.appSettings.get("lastDailySyncAt")?.value, "2026-12-29T12:00:00.000Z");
    assert.equal(mock.appSettings.get("nextDailySyncAt")?.value, "2026-12-30T12:00:00.000Z");
  } finally {
    mock.restore();
  }
});

test("matchCandidateToExistingCard prefers curated card over cardapi-* with same normalized name", () => {
  const existing = [
    makeTestCard({
      id: "cardapi-sapphire-preferred",
      name: "Chase Sapphire Preferred",
      issuer: "chase",
      annualFee: 0,
      externalSlug: "other-slug-1",
    }),
    makeTestCard({
      id: "card-chase-sapphire-preferred",
      name: "Chase Sapphire Preferred",
      issuer: "chase",
      annualFee: 95,
      externalSlug: "chase-sapphire-preferred-credit-card",
    }),
  ];

  // Exact normalized name match prefers curated card regardless of array order
  assert.equal(
    matchCandidateToExistingCard(
      {
        slug: "unmapped-sapphire-slug",
        id: "cardapi-unmapped-sapphire",
        name: "Chase Sapphire Preferred",
        issuer: "chase",
      },
      existing
    )?.id,
    "card-chase-sapphire-preferred"
  );

  // Without-issuer match also prefers curated card over cardapi-*
  assert.equal(
    matchCandidateToExistingCard(
      {
        slug: "unmapped-sapphire-slug-2",
        id: "cardapi-unmapped-sapphire-2",
        name: "Sapphire Preferred",
        issuer: "chase",
      },
      existing
    )?.id,
    "card-chase-sapphire-preferred"
  );
});

test("mergeDailySnapshotIntoDb sanitizes invalid annualFee for new and existing cardapi-* cards", async () => {
  const mock = createInMemoryDbMock({
    cards: [
      makeTestCard({
        id: "cardapi-existing-fee",
        name: "Existing Synced Card",
        issuer: "custom",
        annualFee: 95,
        externalSlug: "existing-synced-card",
      }),
    ],
    earnRates: [],
    transferBonuses: [],
    appSettings: [],
  });

  try {
    const result = await mergeDailySnapshotIntoDb({
      fetchedAt: "2026-12-30T12:00:00.000Z",
      nextSyncAt: null,
      cards: [
        {
          slug: "existing-synced-card",
          card: makeTestCard({
            id: "cardapi-existing-fee",
            name: "Existing Synced Card",
            issuer: "custom",
            annualFee: -50,
          }),
          earnRates: [],
        },
        {
          slug: "new-negative-fee-card",
          card: makeTestCard({
            id: "cardapi-new-negative-fee-card",
            name: "New Negative Fee Card",
            issuer: "custom",
            annualFee: -10,
          }),
          earnRates: [],
        },
        {
          slug: "new-nan-fee-card",
          card: makeTestCard({
            id: "cardapi-new-nan-fee-card",
            name: "New NaN Fee Card",
            issuer: "custom",
            annualFee: Number.NaN,
          }),
          earnRates: [],
        },
      ],
      bonuses: [],
    });

    assert.equal(result.updatedCount, 1);
    assert.equal(result.addedCount, 2);
    assert.equal(mock.cards.get("cardapi-existing-fee")?.annualFee, 95);
    assert.equal(mock.cards.get("cardapi-new-negative-fee-card")?.annualFee, 0);
    assert.equal(mock.cards.get("cardapi-new-nan-fee-card")?.annualFee, 0);
    assert.equal(mock.appSettings.has("nextDailySyncAt"), false);
  } finally {
    mock.restore();
  }
});

test("mergeTransferDatabaseIntoDb preserves user valuation overrides and updates TPG metadata", async () => {
  const ecosystems = new Map<string, TransferEcosystem>();
  const partners = new Map<string, TransferPartner>();
  const links = new Map<string, EcosystemTransfer>();
  const valuations = new Map<string, PointValuation>([
    [
      "ultimate_rewards",
      {
        currency: "ultimate_rewards",
        currencyName: "Chase Ultimate Rewards",
        centsPerPoint: 2.5,
        tpgValuationCpp: 2.0,
        tpgPreviousValuationCpp: 1.9,
      },
    ],
  ]);
  const settings = new Map<string, AppSetting>();
  let txCount = 0;

  const originals = {
    transaction: db.transaction,
    transferEcosystems: db.transferEcosystems,
    transferPartners: db.transferPartners,
    ecosystemTransfers: db.ecosystemTransfers,
    pointValuations: db.pointValuations,
    appSettings: db.appSettings,
  };

  const makeSimpleTable = <T, K extends string>(store: Map<K, T>, keyOf: (item: T) => K) => ({
    toArray: async () => Array.from(store.values()).map((v) => ({ ...v })),
    put: async (item: T) => {
      store.set(keyOf(item), { ...item });
    },
    bulkPut: async (items: T[]) => {
      for (const item of items) store.set(keyOf(item), { ...item });
    },
  });

  Object.defineProperty(db, "transferEcosystems", {
    value: makeSimpleTable(ecosystems, (e) => e.id),
    configurable: true,
  });
  Object.defineProperty(db, "transferPartners", {
    value: makeSimpleTable(partners, (p) => p.id),
    configurable: true,
  });
  Object.defineProperty(db, "ecosystemTransfers", {
    value: makeSimpleTable(links, (l) => l.id),
    configurable: true,
  });
  Object.defineProperty(db, "pointValuations", {
    value: makeSimpleTable(valuations, (v) => v.currency),
    configurable: true,
  });
  Object.defineProperty(db, "appSettings", {
    value: makeSimpleTable(settings, (s) => s.key),
    configurable: true,
  });
  Object.defineProperty(db, "transaction", {
    value: async (_mode: string, _tables: unknown[], fn: () => Promise<unknown>) => {
      txCount++;
      return fn();
    },
    configurable: true,
  });

  try {
    // Missing updatedAt returns early without touching db
    await mergeTransferDatabaseIntoDb({ schemaVersion: 4 });
    assert.equal(txCount, 0);

    await mergeTransferDatabaseIntoDb({
      updatedAt: "2026-12-01",
      ecosystems: [
        {
          id: "eco-ur",
          name: "Chase Ultimate Rewards",
          issuer: "chase",
          pointsCurrency: "ultimate_rewards",
          category: "major_bank",
          tpgValuationCpp: 2.05,
          eligibleCards: ["card-chase-sapphire-preferred"],
          airlinePartnerCount: 0,
          hotelPartnerCount: 1,
          railPartnerCount: 0,
          notes: "",
          inTpgGuide: true,
        },
      ],
      transferPartners: [
        {
          id: "p-hyatt",
          name: "World of Hyatt",
          type: "hotel",
          program: "World of Hyatt",
          logoEmoji: "🏨",
        },
      ],
      ecosystemTransfers: [
        {
          id: "et-ur-hyatt",
          ecosystemId: "eco-ur",
          partnerId: "p-hyatt",
          ratio: 1,
          ratioDisplay: "1:1",
        },
      ],
      pointValuations: [
        {
          currency: "ultimate_rewards",
          currencyName: "Chase Ultimate Rewards",
          centsPerPoint: 2.05,
          tpgValuationCpp: 2.05,
          tpgValuationUpdatedAt: "2026-12-01",
        },
        {
          currency: "membership_rewards",
          currencyName: "Amex Membership Rewards",
          centsPerPoint: 2.0,
          tpgValuationCpp: 2.0,
          tpgValuationUpdatedAt: "2026-12-01",
        },
      ],
    });

    assert.equal(txCount, 1);
    assert.equal(ecosystems.size, 1);
    assert.equal(partners.size, 1);
    assert.equal(links.size, 1);

    // Existing valuation preserves user centsPerPoint and previous TPG fallback
    const ur = valuations.get("ultimate_rewards");
    assert.equal(ur?.centsPerPoint, 2.5);
    assert.equal(ur?.tpgValuationCpp, 2.05);
    assert.equal(ur?.tpgPreviousValuationCpp, 1.9);
    assert.equal(ur?.tpgValuationUpdatedAt, "2026-12-01");

    // New valuation inserted directly
    const mr = valuations.get("membership_rewards");
    assert.equal(mr?.centsPerPoint, 2.0);
    assert.equal(mr?.tpgValuationCpp, 2.0);

    // Default schemaVersion falls back to 2
    assert.equal(settings.get("lastTransferDbUpdatedAt")?.value, "2:2026-12-01");
  } finally {
    Object.defineProperty(db, "transferEcosystems", {
      value: originals.transferEcosystems,
      configurable: true,
    });
    Object.defineProperty(db, "transferPartners", {
      value: originals.transferPartners,
      configurable: true,
    });
    Object.defineProperty(db, "ecosystemTransfers", {
      value: originals.ecosystemTransfers,
      configurable: true,
    });
    Object.defineProperty(db, "pointValuations", {
      value: originals.pointValuations,
      configurable: true,
    });
    Object.defineProperty(db, "appSettings", { value: originals.appSettings, configurable: true });
    Object.defineProperty(db, "transaction", { value: originals.transaction, configurable: true });
  }
});

test("mergeDailySnapshotIntoDb preserves local isHidden flag on matching transfer bonuses", async () => {
  const mock = createInMemoryDbMock({
    cards: [],
    earnRates: [],
    transferBonuses: [
      {
        id: "live-wsc-hidden-bonus",
        cardId: "card-chase-sapphire-preferred",
        partnerId: "partner-virgin-atlantic",
        bonusPercent: 30,
        startDate: "2026-12-01",
        endDate: "2026-12-31",
        notes: "Old note",
        isActive: true,
        isHidden: true,
      },
      {
        id: "live-wsc-visible-bonus",
        cardId: "card-amex-gold",
        partnerId: "partner-air-france-klm",
        bonusPercent: 25,
        startDate: "2026-12-01",
        endDate: "2026-12-31",
        notes: "Visible note",
        isActive: true,
      },
    ],
    appSettings: [],
  });

  try {
    await mergeDailySnapshotIntoDb({
      fetchedAt: "2026-12-31T12:00:00.000Z",
      nextSyncAt: "2027-01-01T12:00:00.000Z",
      cards: [],
      bonuses: [
        {
          id: "live-wsc-hidden-bonus",
          cardId: "card-chase-sapphire-preferred",
          partnerId: "partner-virgin-atlantic",
          bonusPercent: 30,
          startDate: "2026-12-01",
          endDate: "2026-12-31",
          notes: "Updated note from snapshot",
          isActive: true,
        },
        {
          id: "live-wsc-visible-bonus",
          cardId: "card-amex-gold",
          partnerId: "partner-air-france-klm",
          bonusPercent: 25,
          startDate: "2026-12-01",
          endDate: "2026-12-31",
          notes: "Updated visible note",
          isActive: true,
        },
      ],
    });

    const hidden = mock.transferBonuses.get("live-wsc-hidden-bonus");
    assert.equal(hidden?.isHidden, true, "existing local isHidden must survive snapshot merge");
    assert.equal(hidden?.notes, "Updated note from snapshot");

    const visible = mock.transferBonuses.get("live-wsc-visible-bonus");
    assert.equal(visible?.isHidden, undefined);
    assert.equal(visible?.notes, "Updated visible note");
  } finally {
    mock.restore();
  }
});
