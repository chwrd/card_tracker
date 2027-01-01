import assert from "node:assert/strict";
import test from "node:test";
import {
  BACKUP_SCHEMA_VERSION,
  LEGACY_FULL_BACKUP_SCHEMA_VERSION,
  summarizeBackupPreview,
  validateBackupPayload,
} from "../lib/backup-validation";
import {
  buildDeltaBackupData,
  DELETED_CATALOG_IDS_SETTING_KEY,
  mergeDeletedCatalogIds,
  parseDeletedCatalogIds,
} from "../lib/backup-delta";
import type {
  AppSetting,
  Benefit,
  CreditCard,
  PointValuation,
  TransferBonus,
  TransferPartner,
  UserCard,
} from "../lib/types";
import { makeTestBenefit, makeTestCard, makeTestUserCard } from "./helpers";

const makeCard = (overrides: Partial<CreditCard> = {}) => makeTestCard(overrides);

const makeBenefit = (overrides: Partial<Benefit> = {}) =>
  makeTestBenefit({
    id: "benefit-test-1",
    cardId: "card-test-1",
    name: "Travel Credit",
    description: "Annual travel credit",
    annualValue: 300,
    resetPeriod: "annual",
    ...overrides,
  });

const makeUserCard = (overrides: Partial<UserCard> = {}) => makeTestUserCard(overrides);

function makeValuation(overrides: Partial<PointValuation> = {}): PointValuation {
  return {
    currency: "ultimate_rewards",
    currencyName: "Ultimate Rewards",
    centsPerPoint: 2.05,
    tpgValuationCpp: 2.05,
    ...overrides,
  };
}

function makePartner(overrides: Partial<TransferPartner> = {}): TransferPartner {
  return {
    id: "partner-hyatt",
    name: "World of Hyatt",
    type: "hotel",
    program: "World of Hyatt",
    logoEmoji: "🏨",
    ...overrides,
  };
}

function makeBonus(overrides: Partial<TransferBonus> = {}): TransferBonus {
  return {
    id: "bonus-1",
    cardId: "card-test-1",
    partnerId: "partner-hyatt",
    bonusPercent: 25,
    startDate: "2026-12-01",
    endDate: "2026-12-31",
    notes: "Limited time bonus",
    isActive: true,
    ...overrides,
  };
}

test("valid versioned full backup (schemaVersion: 3) migrates with format=full and preserves payload", () => {
  const input = {
    version: 3,
    schemaVersion: 3,
    exportedAt: "2026-12-08T12:00:00.000Z",
    data: {
      cards: [makeCard()],
      earnRates: [],
      benefits: [makeBenefit()],
      transferPartners: [makePartner()],
      transferEcosystems: [],
      ecosystemTransfers: [],
      cardTransfers: [],
      transferBonuses: [makeBonus()],
      userCards: [makeUserCard()],
      pointValuations: [makeValuation()],
      appSettings: [{ key: "seedVersion", value: "261207" }],
    },
  };

  const result = validateBackupPayload(JSON.stringify(input));
  assert.equal(result.valid, true);
  if (!result.valid) return;

  assert.equal(result.errors.length, 0);
  assert.equal(result.payload.schemaVersion, 3);
  assert.equal(result.payload.format, "full");
  assert.ok(result.warnings.some((w) => w.includes("schemaVersion 3")));
  assert.equal(result.payload.exportedAt, "2026-12-08T12:00:00.000Z");
  assert.equal(result.payload.data.cards.length, 1);
  assert.equal(result.payload.data.cards[0].id, "card-test-1");
  assert.equal(result.payload.data.userCards.length, 1);
  assert.equal(result.payload.data.benefits.length, 1);
});

test("valid v4 delta backup allows omitted cards, validates deletedIds, and summarizes cleanly", () => {
  const input = {
    version: 4,
    schemaVersion: 4,
    format: "delta",
    exportedAt: "2026-12-19T01:00:00.000Z",
    deletedIds: {
      benefitIds: ["benefit-b", "benefit-a", "benefit-a"],
      earnRateIds: ["er-1"],
      bonusIds: ["bonus-old"],
    },
    data: {
      userCards: [makeUserCard({ cardId: "card-chase-sapphire-preferred" })],
      pointValuations: [makeValuation()],
      benefits: [makeBenefit({ id: "benefit-custom-1", usedValue: 75 })],
      appSettings: [{ key: "seedVersion", value: "261213" }],
    },
  };

  const result = validateBackupPayload(JSON.stringify(input));
  assert.equal(result.valid, true);
  if (!result.valid) return;

  assert.equal(result.warnings.length, 0);
  assert.equal(result.payload.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(result.payload.format, "delta");
  assert.deepEqual(result.payload.deletedIds, {
    benefitIds: ["benefit-a", "benefit-b"],
    earnRateIds: ["er-1"],
    bonusIds: ["bonus-old"],
  });

  // Without knownCatalogCardIds, delta backup skips orphan card warning
  const summaryNoCatalog = summarizeBackupPreview(result.payload, result.warnings);
  assert.equal(summaryNoCatalog.format, "delta");
  assert.equal(summaryNoCatalog.deletedCount, 4);
  assert.equal(
    summaryNoCatalog.warnings.some((w) => w.includes("missing catalog card IDs")),
    false
  );

  // With knownCatalogCardIds, missing card IDs are flagged accurately
  const summaryWithCatalog = summarizeBackupPreview(
    result.payload,
    result.warnings,
    new Set(["card-other"])
  );
  assert.ok(
    summaryWithCatalog.warnings.some((w) => w.includes("1 wallet card(s) reference missing"))
  );
});

test("rejects invalid format and malformed deletedIds in backups", () => {
  const badFormat = validateBackupPayload({
    schemaVersion: 4,
    format: "partial",
    data: {},
  });
  assert.equal(badFormat.valid, false);
  assert.match(badFormat.error ?? "", /Invalid backup format/i);

  const badDeleted = validateBackupPayload({
    schemaVersion: 4,
    format: "delta",
    deletedIds: {
      benefitIds: [""],
      earnRateIds: "not-an-array",
    },
    data: {},
  });
  assert.equal(badDeleted.valid, false);
  assert.ok(badDeleted.errors.some((e) => e.includes("deletedIds.benefitIds[0]")));
  assert.ok(badDeleted.errors.some((e) => e.includes("deletedIds.earnRateIds")));
});

test("buildDeltaBackupData keeps only user state, custom/owned-synced/modified rows, and extracts deletedIds", () => {
  const defaultCard = makeCard({ id: "card-default-1" });
  const serverSyncedDefaultCard = makeCard({
    id: "card-default-synced",
    signupBonus: "50,000 points",
    lastSyncedAt: "2026-12-19T09:00:00.000Z",
  });
  const modifiedDefaultCard = makeCard({ id: "card-default-2", annualFee: 95 });
  const unownedCardApi = makeCard({ id: "cardapi-unowned", isCustom: false });
  const ownedCardApi = makeCard({ id: "cardapi-owned", isCustom: false });
  const customCard = makeCard({ id: "custom-1", isCustom: true });

  const defaultBenefit = makeBenefit({ id: "b-default-1", cardId: "card-default-1" });
  const resetOnlyBenefit = makeBenefit({
    id: "b-default-reset-only",
    cardId: "card-default-1",
    resetDate: "2026-12-31",
  });
  const modifiedBenefit = makeBenefit({
    id: "b-default-2",
    cardId: "card-default-1",
    description: "Original description",
  });
  const customBenefit = makeBenefit({ id: "b-custom-1", cardId: "custom-1" });

  const delta = buildDeltaBackupData(
    {
      cards: [
        defaultCard,
        serverSyncedDefaultCard,
        { ...modifiedDefaultCard, annualFee: 150 },
        unownedCardApi,
        ownedCardApi,
        customCard,
      ],
      earnRates: [
        {
          id: "er-default",
          cardId: "card-default-1",
          category: "dining",
          categoryLabel: "Dining",
          multiplier: 3,
        },
        {
          id: "er-modified",
          cardId: "card-default-1",
          category: "travel",
          categoryLabel: "Travel",
          multiplier: 5,
        },
        {
          id: "er-cardapi-unowned",
          cardId: "cardapi-unowned",
          category: "dining",
          categoryLabel: "Dining",
          multiplier: 2,
        },
        {
          id: "er-cardapi-owned",
          cardId: "cardapi-owned",
          category: "travel",
          categoryLabel: "Travel",
          multiplier: 4,
        },
      ],
      benefits: [
        defaultBenefit,
        { ...resetOnlyBenefit, resetDate: "2027-12-15" },
        { ...modifiedBenefit, usedValue: 50, perceivedValue: 200 },
        customBenefit,
      ],
      transferPartners: [makePartner({ id: "partner-default" })],
      cardTransfers: [
        {
          id: "ct-disabled",
          cardId: "card-default-1",
          partnerId: "partner-default",
          pointsCurrency: "ultimate_rewards",
          ratio: 0,
          disabled: true,
        },
      ],
      transferBonuses: [makeBonus({ id: "bonus-default" })],
      userCards: [
        makeUserCard({ cardId: "card-default-1" }),
        makeUserCard({ id: "uc-api", cardId: "cardapi-owned" }),
      ],
      pointValuations: [makeValuation()],
      appSettings: [
        { key: "seedVersion", value: "261213" },
        {
          key: DELETED_CATALOG_IDS_SETTING_KEY,
          value: JSON.stringify({ benefitIds: ["b-deleted-1"], bonusIds: ["bonus-deleted-1"] }),
        },
      ],
    },
    {
      cards: [
        defaultCard,
        makeCard({ id: "card-default-synced" }),
        modifiedDefaultCard,
      ],
      earnRates: [
        {
          id: "er-default",
          cardId: "card-default-1",
          category: "dining",
          categoryLabel: "Dining",
          multiplier: 3,
        },
        {
          id: "er-modified",
          cardId: "card-default-1",
          category: "travel",
          categoryLabel: "Travel",
          multiplier: 2,
        },
      ],
      benefits: [defaultBenefit, resetOnlyBenefit, modifiedBenefit],
      transferPartners: [makePartner({ id: "partner-default" })],
      cardTransfers: [],
      transferBonuses: [makeBonus({ id: "bonus-default" })],
    },
    { earnRateIds: ["er-deleted-1"] }
  );

  assert.deepEqual(
    delta.data.cards.map((c) => c.id),
    ["card-default-2", "cardapi-owned", "custom-1"]
  );
  assert.deepEqual(
    delta.data.earnRates.map((r) => r.id),
    ["er-modified", "er-cardapi-owned"]
  );
  assert.deepEqual(delta.data.benefits.map((b) => b.id), ["b-default-2", "b-custom-1"]);
  assert.equal(delta.data.transferPartners.length, 0);
  assert.equal(delta.data.cardTransfers.length, 1);
  assert.equal(delta.data.transferBonuses.length, 0);
  assert.equal(delta.data.userCards.length, 2);
  assert.equal(delta.data.pointValuations.length, 1);
  assert.equal(
    delta.data.appSettings.some((s) => s.key === DELETED_CATALOG_IDS_SETTING_KEY),
    false
  );
  assert.deepEqual(delta.deletedIds, {
    benefitIds: ["b-deleted-1"],
    earnRateIds: ["er-deleted-1"],
    bonusIds: ["bonus-deleted-1"],
  });

  // Verify tombstone merge/parse helpers
  assert.deepEqual(parseDeletedCatalogIds("invalid-json"), {
    benefitIds: [],
    earnRateIds: [],
    bonusIds: [],
  });
  assert.deepEqual(
    mergeDeletedCatalogIds(
      { benefitIds: ["b-2", "b-1"] },
      { benefitIds: ["b-2", "b-3"], bonusIds: ["bon-1"] }
    ),
    {
      benefitIds: ["b-1", "b-2", "b-3"],
      earnRateIds: [],
      bonusIds: ["bon-1"],
    }
  );
});

test("legacy unversioned backups (v1/v2/v3 without schemaVersion and flat format) migrate gracefully", () => {
  const legacyV1 = {
    version: 1,
    exportedAt: "2025-05-01T00:00:00.000Z",
    data: {
      cards: [makeCard()],
    },
  };
  const resV1 = validateBackupPayload(legacyV1);
  assert.equal(resV1.valid, true);
  if (resV1.valid) {
    assert.equal(resV1.payload.schemaVersion, BACKUP_SCHEMA_VERSION);
    assert.ok(resV1.warnings.some((w) => w.includes("legacy v1 backup")));
  }

  const legacyV2 = {
    version: 2,
    data: {
      cards: [makeCard()],
    },
  };
  const resV2 = validateBackupPayload(legacyV2);
  assert.equal(resV2.valid, true);
  if (resV2.valid) {
    assert.equal(resV2.payload.schemaVersion, BACKUP_SCHEMA_VERSION);
    assert.ok(resV2.warnings.some((w) => w.includes("legacy v2 backup")));
  }

  const legacyV3NoSchema = {
    version: 3,
    data: {
      cards: [makeCard()],
    },
  };
  const resV3 = validateBackupPayload(legacyV3NoSchema);
  assert.equal(resV3.valid, true);
  if (resV3.valid) {
    assert.equal(resV3.payload.schemaVersion, BACKUP_SCHEMA_VERSION);
    assert.ok(resV3.warnings.some((w) => w.includes("legacy v3 backup")));
  }

  const flatUnversioned = {
    cards: [makeCard()],
    userCards: [makeUserCard()],
  };
  const resFlat = validateBackupPayload(flatUnversioned);
  assert.equal(resFlat.valid, true);
  if (resFlat.valid) {
    assert.equal(resFlat.payload.schemaVersion, BACKUP_SCHEMA_VERSION);
    assert.equal(resFlat.payload.data.cards.length, 1);
    assert.equal(resFlat.payload.data.userCards.length, 1);
    assert.ok(resFlat.warnings.some((w) => w.includes("unversioned backup")));
    assert.ok(resFlat.warnings.some((w) => w.includes('without "data" wrapper')));
  }
});

test("malformed JSON, empty string, non-objects, and unsupported future schemaVersion are rejected", () => {
  const emptyRes = validateBackupPayload("   ");
  assert.equal(emptyRes.valid, false);
  assert.match(emptyRes.error ?? "", /empty/i);

  const malformedRes = validateBackupPayload("{not valid json");
  assert.equal(malformedRes.valid, false);
  assert.match(malformedRes.error ?? "", /Invalid JSON/i);

  for (const nonObj of [null, 42, ["cards"], "[]", "true"]) {
    const res = validateBackupPayload(nonObj);
    assert.equal(res.valid, false);
    assert.match(res.error ?? "", /JSON object/i);
  }

  const futureSchema = validateBackupPayload({
    schemaVersion: BACKUP_SCHEMA_VERSION + 1,
    data: { cards: [makeCard()] },
  });
  assert.equal(futureSchema.valid, false);
  assert.match(futureSchema.error ?? "", /Unsupported backup schemaVersion/i);

  const badSchema = validateBackupPayload({
    schemaVersion: 0,
    data: { cards: [makeCard()] },
  });
  assert.equal(badSchema.valid, false);
  assert.match(badSchema.error ?? "", /Invalid backup schemaVersion/i);
});

test("missing cards and invalid card, benefit, userCard, and valuation fields are rejected", () => {
  const missingCards = validateBackupPayload({
    schemaVersion: 3,
    data: {},
  });
  assert.equal(missingCards.valid, false);
  assert.ok(missingCards.errors.some((e) => e.includes('Missing required "cards"')));

  const invalidEntries = validateBackupPayload({
    schemaVersion: 3,
    data: {
      cards: [
        {
          id: "",
          name: "Broken Card",
          issuer: "chase",
          network: "visa",
          pointsCurrency: "ultimate_rewards",
          annualFee: Number.NaN,
        },
        {
          id: "card-bad-fee",
          name: "Bad Fee",
          issuer: "chase",
          network: "visa",
          pointsCurrency: "ultimate_rewards",
          annualFee: "95",
        },
      ],
      benefits: [
        {
          id: "b-bad",
          cardId: "card-1",
          name: "Bad Benefit",
          type: "invalid_type",
          annualValue: 100,
          usedValue: 0,
          resetPeriod: "annual",
          resetDate: "2026-12-31",
        },
      ],
      userCards: [
        {
          id: "uc-bad",
          cardId: "card-1",
          addedDate: "2026-01-01",
          renewalDate: "2027-01-01",
          isActive: "yes",
        },
      ],
      pointValuations: [
        {
          currency: "ultimate_rewards",
          currencyName: "Ultimate Rewards",
          centsPerPoint: "2.0",
        },
      ],
    },
  });

  assert.equal(invalidEntries.valid, false);
  assert.ok(invalidEntries.errors.some((e) => e.includes("cards[0]")));
  assert.ok(invalidEntries.errors.some((e) => e.includes("cards[1]")));
  assert.ok(invalidEntries.errors.some((e) => e.includes("benefits[0]")));
  assert.ok(invalidEntries.errors.some((e) => e.includes("userCards[0]")));
  assert.ok(invalidEntries.errors.some((e) => e.includes("pointValuations[0]")));
});

test("summarizeBackupPreview computes exact dry-run counts and integrity warnings", () => {
  const cards = [makeCard({ id: "card-1" }), makeCard({ id: "card-2" })];
  const userCards = [
    makeUserCard({ id: "uc-1", cardId: "card-1" }),
    makeUserCard({ id: "uc-orphan", cardId: "card-missing" }),
  ];
  const benefits: Benefit[] = [
    makeBenefit({ id: "b-used", usedValue: 50 }),
    makeBenefit({
      id: "b-monthly",
      resetPeriod: "monthly",
      monthlyCompletion: { "2026-01": true, "2026-02": false },
    }),
    makeBenefit({
      id: "b-quarterly",
      resetPeriod: "quarterly",
      quarterlyCompletion: { "2026-Q1": true },
    }),
    makeBenefit({
      id: "b-annual",
      annualCompletion: { "2026": 125 },
    }),
    makeBenefit({
      id: "b-perceived",
      annualValue: 200,
      perceivedValue: 120,
      usedValue: 0,
    }),
    makeBenefit({
      id: "b-unlogged",
      annualValue: 100,
      perceivedValue: 100,
      usedValue: 0,
      monthlyCompletion: { "2026-01": false },
      quarterlyCompletion: {},
      annualCompletion: { "2026": 0 },
    }),
  ];
  const pointValuations: PointValuation[] = [
    makeValuation({ currency: "ultimate_rewards", centsPerPoint: 2.2, tpgValuationCpp: 2.05 }),
    makeValuation({ currency: "membership_rewards", centsPerPoint: 2.0, tpgValuationCpp: 2.0 }),
  ];
  const appSettings: AppSetting[] = [
    {
      key: "programValuations",
      value: JSON.stringify({
        "World of Hyatt": 1.8,
        "United MileagePlus": 1.4,
        "Invalid Zero": 0,
      }),
    },
  ];
  const transferBonuses = [makeBonus()];
  const transferPartners = [makePartner(), makePartner({ id: "partner-2", name: "Flying Blue" })];

  const validation = validateBackupPayload({
    version: 2,
    exportedAt: "2026-12-08T10:00:00.000Z",
    data: {
      cards,
      userCards,
      benefits,
      pointValuations,
      appSettings,
      transferBonuses,
      transferPartners,
    },
  });
  assert.equal(validation.valid, true);
  if (!validation.valid) return;

  const summary = summarizeBackupPreview(validation.payload, validation.warnings);
  assert.equal(summary.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(summary.exportedAt, "2026-12-08T10:00:00.000Z");
  assert.equal(summary.cardsCount, 2);
  assert.equal(summary.walletCardsCount, 2);
  assert.equal(summary.benefitsCount, 6);
  assert.equal(summary.benefitLogsCount, 5);
  assert.equal(summary.customValuationsCount, 3); // 1 modified currency + 2 positive programValuations
  assert.equal(summary.bonusesCount, 1);
  assert.equal(summary.partnersCount, 2);
  assert.ok(summary.warnings.some((w) => w.includes("legacy v2 backup")));
  assert.ok(
    summary.warnings.some((w) => w.includes("1 wallet card(s) reference missing catalog card IDs"))
  );
});

test("summarizeBackupPreview warns when backup contains 0 wallet cards", () => {
  const validation = validateBackupPayload({
    schemaVersion: 3,
    data: {
      cards: [makeCard()],
      userCards: [],
    },
  });
  assert.equal(validation.valid, true);
  if (!validation.valid) return;

  const summary = summarizeBackupPreview(validation.payload, validation.warnings);
  assert.equal(summary.walletCardsCount, 0);
  assert.ok(summary.warnings.some((w) => w.includes("0 wallet cards")));
});

test("rejects >10MB payloads, negative bounds, malformed completion maps, and duplicate IDs", () => {
  const oversized = " ".repeat(10 * 1024 * 1024 + 1);
  const sizeRes = validateBackupPayload(oversized);
  assert.equal(sizeRes.valid, false);
  assert.match(sizeRes.error ?? "", /10 MB/i);

  const badBoundsRes = validateBackupPayload({
    schemaVersion: 3,
    data: {
      cards: [makeCard({ annualFee: -1 })],
      earnRates: [
        {
          id: "er-1",
          cardId: "card-test-1",
          category: "dining",
          categoryLabel: "Dining",
          multiplier: 0,
        },
      ],
      benefits: [
        makeBenefit({
          id: "b-neg",
          annualValue: -10,
          monthlyCompletion: { "2026-13": true },
          quarterlyCompletion: { "2026-Q5": true },
          annualCompletion: { "2026": -5 },
        }),
      ],
      pointValuations: [makeValuation({ centsPerPoint: 0 })],
      transferBonuses: [makeBonus({ bonusPercent: 0 })],
    },
  });
  assert.equal(badBoundsRes.valid, false);
  assert.ok(badBoundsRes.errors.some((e) => e.includes("cards[0]")));
  assert.ok(badBoundsRes.errors.some((e) => e.includes("earnRates[0]")));
  assert.ok(badBoundsRes.errors.some((e) => e.includes("benefits[0]")));
  assert.ok(badBoundsRes.errors.some((e) => e.includes("pointValuations[0]")));
  assert.ok(badBoundsRes.errors.some((e) => e.includes("transferBonuses[0]")));

  const dupIdsRes = validateBackupPayload({
    schemaVersion: 3,
    data: {
      cards: [makeCard({ id: "dup-1" }), makeCard({ id: "dup-1" })],
    },
  });
  assert.equal(dupIdsRes.valid, false);
  assert.ok(dupIdsRes.errors.some((e) => e.includes("Duplicate identifier")));
});

test("preserves allowlisted fields, cardTransfers disabled tombstones, safe colors/URLs, and scrubs localDataCleared", () => {
  const rawJson = JSON.stringify({
    schemaVersion: 3,
    data: {
      cards: [
        {
          ...makeCard({
            id: "custom-1",
            issuer: "custom",
            customIssuerName: "My Credit Union",
            color: "#abc",
            imageUrl: "javascript:alert(1)",
          }),
          extraEvilKey: "should-be-dropped",
        },
      ],
      userCards: [
        makeUserCard({
          id: "uc-1",
          cardId: "custom-1",
          lastPaymentDate: "2026-02-01",
          openDate: "2024-02-01",
        }),
      ],
      cardTransfers: [
        {
          id: "ct-tombstone",
          cardId: "custom-1",
          partnerId: "partner-hyatt",
          pointsCurrency: "ultimate_rewards",
          ratio: 0,
          disabled: true,
          ratioDisplay: "Disabled",
        },
      ],
      transferPartners: [makePartner({ tpgValuationCpp: 1.7 })],
      appSettings: [
        { key: "localDataCleared", value: "true" },
        { key: "seedVersion", value: "261207" },
      ],
    },
  });

  const res = validateBackupPayload(rawJson);
  assert.equal(res.valid, true);
  if (!res.valid) return;

  const card = res.payload.data.cards[0];
  assert.equal(card.customIssuerName, "My Credit Union");
  assert.equal(card.color, "#aabbcc");
  assert.equal(card.imageUrl, undefined);
  assert.equal("extraEvilKey" in card, false);

  const uc = res.payload.data.userCards[0];
  assert.equal(uc.lastPaymentDate, "2026-02-01");
  assert.equal(uc.openDate, "2024-02-01");

  const ct = res.payload.data.cardTransfers[0] as {
    disabled?: boolean;
    ratio: number;
    ratioDisplay?: string;
  };
  assert.equal(ct.disabled, true);
  assert.equal(ct.ratio, 0);
  assert.equal(ct.ratioDisplay, "Disabled");

  assert.equal(res.payload.data.transferPartners[0].tpgValuationCpp, 1.7);
  const appSettings = res.payload.data.appSettings ?? [];
  assert.equal(
    appSettings.some((s) => s.key === "localDataCleared"),
    false
  );
  assert.equal(
    appSettings.some((s) => s.key === "seedVersion"),
    true
  );

  const badZeroTransfer = validateBackupPayload({
    schemaVersion: 3,
    data: {
      cards: [makeCard()],
      cardTransfers: [
        {
          id: "ct-invalid-zero",
          cardId: "card-test-1",
          partnerId: "partner-hyatt",
          pointsCurrency: "ultimate_rewards",
          ratio: 0,
          disabled: false,
        },
      ],
    },
  });
  assert.equal(badZeroTransfer.valid, false);
});

test("validateBackupPayload preserves benefit.isHidden, rejects invalid types, and summarizes hidden counts", () => {
  const valid = validateBackupPayload({
    schemaVersion: BACKUP_SCHEMA_VERSION,
    format: "delta",
    exportedAt: "2026-12-31T00:00:00.000Z",
    data: {
      cards: [makeCard()],
      benefits: [
        makeBenefit({ id: "b-visible" }),
        makeBenefit({ id: "b-hidden", isHidden: true }),
      ],
      userCards: [
        makeUserCard({ id: "uc-active", cardId: "card-test-1", isActive: true }),
        makeUserCard({ id: "uc-hidden", cardId: "card-test-2", isActive: false }),
      ],
    },
  });
  assert.equal(valid.valid, true);
  if (!valid.valid) return;

  assert.equal(valid.payload.data.benefits[1].isHidden, true);
  assert.equal(valid.payload.data.userCards[1].isActive, false);

  const summary = summarizeBackupPreview(valid.payload);
  assert.equal(summary.hiddenCardsCount, 1);
  assert.equal(summary.hiddenBenefitsCount, 1);

  const invalid = validateBackupPayload({
    schemaVersion: BACKUP_SCHEMA_VERSION,
    format: "delta",
    data: {
      benefits: [{ ...makeBenefit(), isHidden: "yes" }],
    },
  });
  assert.equal(invalid.valid, false);
});

test("validateBackupPayload v3 full backup preserves isHidden boolean values and zero hidden summaries", () => {
  const valid = validateBackupPayload({
    schemaVersion: LEGACY_FULL_BACKUP_SCHEMA_VERSION,
    exportedAt: "2026-12-31T00:00:00.000Z",
    data: {
      cards: [makeCard()],
      benefits: [
        makeBenefit({ id: "b-false", isHidden: false }),
        makeBenefit({ id: "b-omitted" }),
      ],
      userCards: [makeUserCard({ id: "uc-1", cardId: "card-test-1", isActive: true })],
    },
  });
  assert.equal(valid.valid, true);
  if (!valid.valid) return;

  assert.equal(valid.payload.data.benefits[0].isHidden, false);
  assert.equal(valid.payload.data.benefits[1].isHidden, undefined);

  const summary = summarizeBackupPreview(valid.payload);
  assert.equal(summary.hiddenCardsCount, 0);
  assert.equal(summary.hiddenBenefitsCount, 0);
});

test("validateBackupPayload validates userCards.annualFeeWaived and transferBonuses.isHidden", () => {
  const valid = validateBackupPayload({
    schemaVersion: BACKUP_SCHEMA_VERSION,
    format: "delta",
    exportedAt: "2026-12-31T00:00:00.000Z",
    data: {
      cards: [makeCard({ id: "card-1" }), makeCard({ id: "card-2" }), makeCard({ id: "card-3" })],
      userCards: [
        makeUserCard({ id: "uc-waived", cardId: "card-1", annualFeeWaived: true }),
        makeUserCard({ id: "uc-not-waived", cardId: "card-2", annualFeeWaived: false }),
        makeUserCard({ id: "uc-omitted", cardId: "card-3" }),
      ],
      transferBonuses: [
        makeBonus({ id: "tb-hidden", isHidden: true }),
        makeBonus({ id: "tb-visible", isHidden: false }),
        makeBonus({ id: "tb-omitted" }),
      ],
    },
  });
  assert.equal(valid.valid, true);
  if (!valid.valid) return;

  assert.equal(valid.payload.data.userCards[0].annualFeeWaived, true);
  assert.equal(valid.payload.data.userCards[1].annualFeeWaived, undefined);
  assert.equal(valid.payload.data.userCards[2].annualFeeWaived, undefined);

  assert.equal(valid.payload.data.transferBonuses[0].isHidden, true);
  assert.equal(valid.payload.data.transferBonuses[1].isHidden, undefined);
  assert.equal(valid.payload.data.transferBonuses[2].isHidden, undefined);

  const invalidWaived = validateBackupPayload({
    schemaVersion: BACKUP_SCHEMA_VERSION,
    format: "delta",
    data: {
      userCards: [{ ...makeUserCard(), annualFeeWaived: "yes" }],
    },
  });
  assert.equal(invalidWaived.valid, false);
  assert.ok(invalidWaived.errors.some((e) => e.includes("annualFeeWaived")));

  const invalidHiddenBonus = validateBackupPayload({
    schemaVersion: BACKUP_SCHEMA_VERSION,
    format: "delta",
    data: {
      transferBonuses: [{ ...makeBonus(), isHidden: 1 }],
    },
  });
  assert.equal(invalidHiddenBonus.valid, false);
  assert.ok(invalidHiddenBonus.errors.some((e) => e.includes("isHidden")));
});
