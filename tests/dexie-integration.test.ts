import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { db } from "../lib/db";
import {
  mergeDailySnapshotIntoDb,
  mergeTransferDatabaseIntoDb,
  type TransferDatabasePayload,
} from "../lib/db-sync";
import { restoreCachedDefaultStateToDb } from "../lib/default-cache";
import type {
  CreditCard,
  EarnRate,
  EcosystemTransfer,
  LiveCardCandidate,
  PointValuation,
  TransferBonus,
  TransferEcosystem,
  TransferPartner,
} from "../lib/types";
import { makeTestBenefit, makeTestCard, makeTestUserCard } from "./helpers";

const ALL_DB_TABLES = [
  db.cards,
  db.earnRates,
  db.benefits,
  db.transferPartners,
  db.transferEcosystems,
  db.ecosystemTransfers,
  db.cardTransfers,
  db.transferBonuses,
  db.userCards,
  db.pointValuations,
  db.appSettings,
] as const;

const EXPECTED_SCHEMA: Record<string, { primaryKey: string; indexes: string[] }> = {
  cards: { primaryKey: "id", indexes: ["issuer", "pointsCurrency"] },
  earnRates: { primaryKey: "id", indexes: ["cardId", "category"] },
  benefits: { primaryKey: "id", indexes: ["cardId", "type"] },
  transferPartners: { primaryKey: "id", indexes: ["type", "alliance"] },
  transferEcosystems: { primaryKey: "id", indexes: ["pointsCurrency", "category"] },
  ecosystemTransfers: { primaryKey: "id", indexes: ["ecosystemId", "partnerId"] },
  cardTransfers: { primaryKey: "id", indexes: ["cardId", "partnerId", "pointsCurrency"] },
  transferBonuses: { primaryKey: "id", indexes: ["cardId", "partnerId", "isActive"] },
  userCards: { primaryKey: "id", indexes: ["cardId", "isActive"] },
  pointValuations: { primaryKey: "currency", indexes: [] },
  appSettings: { primaryKey: "key", indexes: [] },
};

async function clearAllTables(): Promise<void> {
  if (!db.isOpen()) {
    await db.open();
  }
  await db.transaction("rw", [...ALL_DB_TABLES], async () => {
    await Promise.all(ALL_DB_TABLES.map((table) => table.clear()));
  });
}

function makeTestPartner(overrides: Partial<TransferPartner> = {}): TransferPartner {
  return {
    id: "partner-hyatt",
    name: "World of Hyatt",
    type: "hotel",
    program: "World of Hyatt",
    logoEmoji: "🏨",
    ...overrides,
  };
}

function makeTestEcosystem(overrides: Partial<TransferEcosystem> = {}): TransferEcosystem {
  return {
    id: "eco-chase-ur",
    name: "Chase Ultimate Rewards",
    issuer: "Chase",
    pointsCurrency: "ultimate_rewards",
    category: "major_bank",
    tpgValuationCpp: 2.05,
    eligibleCards: ["card-chase-sapphire-preferred"],
    airlinePartnerCount: 11,
    hotelPartnerCount: 3,
    railPartnerCount: 0,
    notes: "Test ecosystem",
    inTpgGuide: true,
    ...overrides,
  };
}

function makeTestEcosystemTransfer(
  overrides: Partial<EcosystemTransfer> = {}
): EcosystemTransfer {
  return {
    id: "ecotr-chase-hyatt",
    ecosystemId: "eco-chase-ur",
    partnerId: "partner-hyatt",
    ratio: 1,
    ratioDisplay: "1:1",
    ...overrides,
  };
}

function makeTestBonus(overrides: Partial<TransferBonus> = {}): TransferBonus {
  return {
    id: "bonus-test-1",
    cardId: "card-chase-sapphire-preferred",
    partnerId: "partner-hyatt",
    bonusPercent: 25,
    startDate: "2027-01-01",
    endDate: "2027-01-31",
    notes: "",
    isActive: true,
    ...overrides,
  };
}

function makeTestValuation(overrides: Partial<PointValuation> = {}): PointValuation {
  return {
    currency: "ultimate_rewards",
    currencyName: "Chase Ultimate Rewards",
    centsPerPoint: 2.0,
    ...overrides,
  };
}

function makeTestEarnRate(overrides: Partial<EarnRate> = {}): EarnRate {
  return {
    id: "earn-test-1",
    cardId: "card-test-1",
    category: "dining",
    categoryLabel: "Dining",
    multiplier: 3,
    ...overrides,
  };
}

function makeCandidate(
  cardOverrides: Partial<CreditCard> = {},
  slug = "test-live-card"
): LiveCardCandidate {
  const card = makeTestCard({
    id: "cardapi-test-live",
    name: "Test Live Card",
    issuer: "chase",
    annualFee: 95,
    lastSyncedAt: "2027-01-02T00:00:00.000Z",
    ...cardOverrides,
  });
  return {
    slug,
    card,
    earnRates: [
      makeTestEarnRate({
        id: `earn-${slug}-dining`,
        cardId: card.id,
        category: "dining",
        categoryLabel: "Dining",
        multiplier: 4,
      }),
    ],
  };
}

before(async () => {
  if (!db.isOpen()) {
    await db.open();
  }
});

beforeEach(async () => {
  await clearAllTables();
});

after(async () => {
  await clearAllTables();
  db.close();
});

test("Dexie schema opens cleanly at v3 with all 11 expected tables and indexes", async () => {
  assert.equal(db.isOpen(), true);
  assert.equal(db.name, "HowCardDB");
  assert.equal(db.verno, 3);

  const actualTableNames = db.tables.map((t) => t.name).sort();
  const expectedTableNames = Object.keys(EXPECTED_SCHEMA).sort();
  assert.deepEqual(actualTableNames, expectedTableNames);
  assert.equal(actualTableNames.length, 11);

  for (const [tableName, expected] of Object.entries(EXPECTED_SCHEMA)) {
    const table = db.table(tableName);
    assert.equal(
      table.schema.primKey.name,
      expected.primaryKey,
      `Table ${tableName} primaryKey mismatch`
    );
    const actualIndexes = table.schema.indexes.map((idx) => idx.name).sort();
    const expectedIndexes = [...expected.indexes].sort();
    assert.deepEqual(actualIndexes, expectedIndexes, `Table ${tableName} indexes mismatch`);
  }
});

test("F-01 pattern: 11-table rw transaction rolls back completely on error after clear + partial writes", async () => {
  const seedCard = makeTestCard({ id: "card-original", name: "Original Card" });
  const seedEarnRate = makeTestEarnRate({ id: "earn-original", cardId: "card-original" });
  const seedBenefit = makeTestBenefit({ id: "ben-original", cardId: "card-original" });
  const seedPartner = makeTestPartner({ id: "partner-original" });
  const seedUserCard = makeTestUserCard({ id: "uc-original", cardId: "card-original" });
  const seedValuation = makeTestValuation({ currency: "ultimate_rewards", centsPerPoint: 2.1 });
  const seedSetting = { key: "theme", value: "dark" };

  await db.transaction("rw", [...ALL_DB_TABLES], async () => {
    await db.cards.put(seedCard);
    await db.earnRates.put(seedEarnRate);
    await db.benefits.put(seedBenefit);
    await db.transferPartners.put(seedPartner);
    await db.userCards.put(seedUserCard);
    await db.pointValuations.put(seedValuation);
    await db.appSettings.put(seedSetting);
  });

  await assert.rejects(
    async () => {
      await db.transaction("rw", [...ALL_DB_TABLES], async () => {
        await Promise.all(ALL_DB_TABLES.map((table) => table.clear()));
        await db.cards.put(makeTestCard({ id: "card-partial", name: "Partial Card" }));
        await db.appSettings.put({ key: "partialKey", value: "should-rollback" });
        throw new Error("Simulated mid-import failure");
      });
    },
    (err: unknown) =>
      err instanceof Error && err.message === "Simulated mid-import failure"
  );

  assert.deepEqual(await db.cards.toArray(), [seedCard]);
  assert.deepEqual(await db.earnRates.toArray(), [seedEarnRate]);
  assert.deepEqual(await db.benefits.toArray(), [seedBenefit]);
  assert.deepEqual(await db.transferPartners.toArray(), [seedPartner]);
  assert.deepEqual(await db.userCards.toArray(), [seedUserCard]);
  assert.deepEqual(await db.pointValuations.toArray(), [seedValuation]);
  assert.deepEqual(await db.appSettings.toArray(), [seedSetting]);
  assert.equal(await db.cards.get("card-partial"), undefined);
  assert.equal(await db.appSettings.get("partialKey"), undefined);
});

test("F-04 pattern: mergeDailySnapshotIntoDb commits inside exact outer tx lock list and rolls back on throw", async () => {
  const existingBonus = makeTestBonus({
    id: "sample-bonus-old",
    cardId: "card-chase-sapphire-preferred",
    partnerId: "partner-hyatt",
    endDate: "2026-12-31",
  });
  await db.transferBonuses.put(existingBonus);

  const snapshot = {
    fetchedAt: "2027-01-02T12:00:00.000Z",
    nextSyncAt: "2027-01-03T12:00:00.000Z",
    cards: [makeCandidate({}, "test-daily-sync-card")],
    bonuses: [
      makeTestBonus({
        id: "bonus-live-1",
        cardId: "card-chase-sapphire-preferred",
        partnerId: "partner-hyatt",
        bonusPercent: 30,
        endDate: "2027-02-28",
      }),
    ],
  };

  // Mirrors components/providers/database-provider.tsx lines 1455-1465
  await db.transaction(
    "rw",
    [db.cards, db.earnRates, db.transferBonuses, db.appSettings],
    async () => {
      const currentCleared = await db.appSettings.get("localDataCleared");
      if (currentCleared?.value === "true") return;
      await mergeDailySnapshotIntoDb(snapshot, { deletedBonusKeys: new Set() });
    }
  );

  assert.equal((await db.cards.get("cardapi-test-live"))?.externalSlug, "test-daily-sync-card");
  assert.equal((await db.earnRates.toArray()).length, 1);
  assert.equal(await db.transferBonuses.get("sample-bonus-old"), undefined);
  assert.equal((await db.transferBonuses.get("bonus-live-1"))?.bonusPercent, 30);
  assert.equal(
    (await db.appSettings.get("lastDailySyncAt"))?.value,
    "2027-01-02T12:00:00.000Z"
  );

  // Now verify an intentional throw inside the outer tx rolls back nested mergeDailySnapshotIntoDb writes.
  const rollbackSnapshot = {
    fetchedAt: "2027-01-04T12:00:00.000Z",
    nextSyncAt: "2027-01-05T12:00:00.000Z",
    cards: [
      makeCandidate(
        { id: "cardapi-should-rollback", name: "Should Rollback Card" },
        "should-rollback-card"
      ),
    ],
    bonuses: [],
  };

  await assert.rejects(
    async () => {
      await db.transaction(
        "rw",
        [db.cards, db.earnRates, db.transferBonuses, db.appSettings],
        async () => {
          await mergeDailySnapshotIntoDb(rollbackSnapshot, { deletedBonusKeys: new Set() });
          throw new Error("Simulated outer daily-sync failure");
        }
      );
    },
    (err: unknown) =>
      err instanceof Error && err.message === "Simulated outer daily-sync failure"
  );

  assert.equal(await db.cards.get("cardapi-should-rollback"), undefined);
  assert.equal(
    (await db.appSettings.get("lastDailySyncAt"))?.value,
    "2027-01-02T12:00:00.000Z"
  );
});

test("F-04 pattern: mergeTransferDatabaseIntoDb commits inside exact outer tx lock list and rolls back on throw", async () => {
  await db.pointValuations.put(
    makeTestValuation({
      currency: "ultimate_rewards",
      centsPerPoint: 2.35,
      tpgValuationCpp: 2.0,
    })
  );

  const tdb: TransferDatabasePayload = {
    schemaVersion: 2,
    updatedAt: "2027-01-02T00:00:00.000Z",
    sources: {
      transferPartnersUpdatedAt: "2026-12-28",
    },
    ecosystems: [makeTestEcosystem()],
    transferPartners: [makeTestPartner()],
    ecosystemTransfers: [makeTestEcosystemTransfer()],
    pointValuations: [
      makeTestValuation({
        currency: "ultimate_rewards",
        centsPerPoint: 2.05,
        tpgValuationCpp: 2.05,
        tpgValuationUpdatedAt: "2026-12-01",
      }),
    ],
  };

  // Mirrors components/providers/database-provider.tsx lines 1478-1494
  await db.transaction(
    "rw",
    [
      db.transferEcosystems,
      db.transferPartners,
      db.ecosystemTransfers,
      db.pointValuations,
      db.appSettings,
    ],
    async () => {
      const currentCleared = await db.appSettings.get("localDataCleared");
      if (currentCleared?.value === "true") return;
      await mergeTransferDatabaseIntoDb(tdb);
    }
  );

  assert.equal((await db.transferEcosystems.get("eco-chase-ur"))?.name, "Chase Ultimate Rewards");
  assert.equal((await db.transferPartners.get("partner-hyatt"))?.name, "World of Hyatt");
  assert.equal((await db.ecosystemTransfers.get("ecotr-chase-hyatt"))?.ratio, 1);

  // User custom centsPerPoint is preserved while TPG baseline updates.
  const mergedVal = await db.pointValuations.get("ultimate_rewards");
  assert.equal(mergedVal?.centsPerPoint, 2.35);
  assert.equal(mergedVal?.tpgValuationCpp, 2.05);
  assert.equal(
    (await db.appSettings.get("lastTransferDbUpdatedAt"))?.value,
    "2:2027-01-02T00:00:00.000Z:2026-12-28"
  );

  // Intentional throw inside outer tx rolls back nested mergeTransferDatabaseIntoDb writes.
  const rollbackTdb: TransferDatabasePayload = {
    schemaVersion: 2,
    updatedAt: "2027-01-05T00:00:00.000Z",
    ecosystems: [makeTestEcosystem({ id: "eco-rollback", name: "Rollback Eco" })],
    transferPartners: [makeTestPartner({ id: "partner-rollback", name: "Rollback Partner" })],
  };

  await assert.rejects(
    async () => {
      await db.transaction(
        "rw",
        [
          db.transferEcosystems,
          db.transferPartners,
          db.ecosystemTransfers,
          db.pointValuations,
          db.appSettings,
        ],
        async () => {
          await mergeTransferDatabaseIntoDb(rollbackTdb);
          throw new Error("Simulated outer transfer-db failure");
        }
      );
    },
    (err: unknown) =>
      err instanceof Error && err.message === "Simulated outer transfer-db failure"
  );

  assert.equal(await db.transferEcosystems.get("eco-rollback"), undefined);
  assert.equal(await db.transferPartners.get("partner-rollback"), undefined);
  assert.equal(
    (await db.appSettings.get("lastTransferDbUpdatedAt"))?.value,
    "2:2027-01-02T00:00:00.000Z:2026-12-28"
  );
});

test("primary-key constraint: duplicate add() rejects with ConstraintError without corrupting existing row", async () => {
  const original = makeTestCard({ id: "card-dup-pk", name: "Original Card Name" });
  await db.cards.add(original);

  await assert.rejects(
    async () => {
      await db.cards.add(makeTestCard({ id: "card-dup-pk", name: "Duplicate Card Name" }));
    },
    (err: unknown) => err instanceof Error && err.name === "ConstraintError"
  );

  const stored = await db.cards.get("card-dup-pk");
  assert.deepEqual(stored, original);

  await db.appSettings.add({ key: "dupKey", value: "original" });
  await assert.rejects(
    async () => {
      await db.appSettings.add({ key: "dupKey", value: "duplicate" });
    },
    (err: unknown) => err instanceof Error && err.name === "ConstraintError"
  );
  assert.equal((await db.appSettings.get("dupKey"))?.value, "original");
});

test("standalone mergeDailySnapshotIntoDb and mergeTransferDatabaseIntoDb complete without transaction lifecycle errors", async () => {
  const dailyResult = await mergeDailySnapshotIntoDb({
    fetchedAt: "2027-01-02T06:00:00.000Z",
    nextSyncAt: "2027-01-03T06:00:00.000Z",
    cards: [makeCandidate({ id: "cardapi-standalone" }, "standalone-card")],
    bonuses: [makeTestBonus({ id: "bonus-standalone" })],
  });
  assert.equal(dailyResult.addedCount, 1);
  assert.equal(dailyResult.updatedCount, 0);

  await mergeTransferDatabaseIntoDb({
    schemaVersion: 2,
    updatedAt: "2027-01-02T06:00:00.000Z",
    ecosystems: [makeTestEcosystem({ id: "eco-standalone" })],
    transferPartners: [makeTestPartner({ id: "partner-standalone" })],
    ecosystemTransfers: [
      makeTestEcosystemTransfer({
        id: "ecotr-standalone",
        ecosystemId: "eco-standalone",
        partnerId: "partner-standalone",
      }),
    ],
    pointValuations: [makeTestValuation({ currency: "ultimate_rewards", centsPerPoint: 2.0 })],
  });

  assert.equal((await db.cards.get("cardapi-standalone"))?.id, "cardapi-standalone");
  assert.equal((await db.transferEcosystems.get("eco-standalone"))?.id, "eco-standalone");
  assert.equal(
    (await db.appSettings.get("lastTransferDbUpdatedAt"))?.value,
    "2:2027-01-02T06:00:00.000Z"
  );
});

test("restoreCachedDefaultStateToDb seeds real HowCardDB cleanly without window or localStorage", async () => {
  const cached = await restoreCachedDefaultStateToDb();

  assert.ok(cached.cards.length > 0);
  assert.equal(await db.cards.count(), cached.cards.length);
  assert.equal(await db.earnRates.count(), cached.earnRates.length);
  assert.equal(await db.benefits.count(), cached.benefits.length);
  assert.equal(await db.transferPartners.count(), cached.transferPartners.length);
  assert.equal(await db.transferEcosystems.count(), cached.transferEcosystems.length);
  assert.equal(await db.ecosystemTransfers.count(), cached.ecosystemTransfers.length);
  assert.equal(await db.cardTransfers.count(), cached.cardTransfers.length);
  assert.equal(await db.pointValuations.count(), cached.pointValuations.length);
  assert.equal((await db.appSettings.get("seedVersion"))?.value, String(cached.version));
});
