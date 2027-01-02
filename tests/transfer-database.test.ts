import assert from "node:assert/strict";
import test from "node:test";
import {
  TRANSFER_DB_SCHEMA_VERSION,
  buildServerTransferDatabase,
  getServerTransferDatabase,
  getTransferDatabaseKey,
  isCurrentTransferDatabase,
} from "../lib/server/transfer-database";
import {
  TPG_TRANSFER_GUIDE_UPDATED_AT,
  TPG_TRANSFER_GUIDE_URL,
  TPG_VALUATIONS_UPDATED_AT,
  TPG_VALUATIONS_URL,
} from "../lib/transfer-catalog";
import { isSafeHttpUrl } from "../lib/input-validation";

test("getTransferDatabaseKey and buildServerTransferDatabase match catalog constants", () => {
  assert.equal(
    getTransferDatabaseKey(),
    `${TRANSFER_DB_SCHEMA_VERSION}:${TPG_VALUATIONS_UPDATED_AT}:${TPG_TRANSFER_GUIDE_UPDATED_AT}`
  );

  const built = buildServerTransferDatabase();
  assert.equal(built.schemaVersion, TRANSFER_DB_SCHEMA_VERSION);
  assert.equal(built.updatedAt, TPG_VALUATIONS_UPDATED_AT);
  assert.equal(built.sources.transferPartnersGuideUrl, TPG_TRANSFER_GUIDE_URL);
  assert.equal(built.sources.transferPartnersUpdatedAt, TPG_TRANSFER_GUIDE_UPDATED_AT);
  assert.equal(built.sources.monthlyValuationsUrl, TPG_VALUATIONS_URL);
  assert.equal(built.sources.monthlyValuationsUpdatedAt, TPG_VALUATIONS_UPDATED_AT);
  assert.equal(isSafeHttpUrl(built.sources.transferPartnersGuideUrl), true);
  assert.equal(isSafeHttpUrl(built.sources.monthlyValuationsUrl), true);
  assert.equal(built.ecosystems.length > 0, true);
  assert.equal(built.transferPartners.length > 0, true);
  assert.equal(built.ecosystemTransfers.length > 0, true);
  assert.equal(built.pointValuations.length > 0, true);
});

test("getServerTransferDatabase returns current cached database safely in serverless mode", async () => {
  const prevVercel = process.env.VERCEL;
  const globalStore = globalThis as { __cardTrackerTransferDbCache?: unknown };
  const prevCache = globalStore.__cardTrackerTransferDbCache;

  try {
    process.env.VERCEL = "1";
    globalStore.__cardTrackerTransferDbCache = { schemaVersion: 1, updatedAt: "2020-01-01" };

    const loaded = await getServerTransferDatabase();
    assert.equal(loaded.schemaVersion, TRANSFER_DB_SCHEMA_VERSION);
    assert.equal(loaded.updatedAt, TPG_VALUATIONS_UPDATED_AT);
    assert.equal(loaded.ecosystems.length > 0, true);

    const repeated = await getServerTransferDatabase();
    assert.strictEqual(repeated, loaded);
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
    globalStore.__cardTrackerTransferDbCache = prevCache;
  }
});

test("isCurrentTransferDatabase rejects stale sources.transferPartnersUpdatedAt", () => {
  const current = buildServerTransferDatabase();
  assert.equal(isCurrentTransferDatabase(current), true);

  const staleGuide = {
    ...current,
    sources: {
      ...current.sources,
      transferPartnersUpdatedAt: "2020-01-01",
    },
  };
  assert.equal(isCurrentTransferDatabase(staleGuide), false);
});
