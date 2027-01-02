import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { GET as getCatalogSnapshotRoute } from "@/app/api/catalog-snapshot/route";
import { GET as getTransferDatabaseRoute } from "@/app/api/transfer-database/route";
import {
  getDailyCatalogSnapshot,
  getDailyCatalogSnapshotWithMeta,
  isInFailureBackoff,
  recordRefreshFailure,
  resetRefreshBackoff,
  resolveRefreshedSnapshot,
  type DailyCatalogSnapshot,
} from "@/lib/server/daily-sync";
import {
  getServerDataJsonMtimeMs,
  isServerlessRuntime,
  readServerDataJson,
} from "@/lib/server/storage";
import {
  TRANSFER_DB_SCHEMA_VERSION,
  getTransferDatabaseKey,
} from "@/lib/server/transfer-database";
import {
  TPG_TRANSFER_GUIDE_UPDATED_AT,
  TPG_VALUATIONS_UPDATED_AT,
} from "@/lib/transfer-catalog";
import { makeTestCard } from "./helpers";

const TEMP_DATA_DIR = path.join(os.tmpdir(), "howcard-data");
const TEMP_SNAPSHOT_PATH = path.join(TEMP_DATA_DIR, "daily-snapshot.json");

type TestGlobalState = typeof globalThis & {
  __howCardSnapshotCache?: DailyCatalogSnapshot | null;
  __howCardSnapshotMtimeMs?: number | null;
  __howCardRefreshPromise?: Promise<DailyCatalogSnapshot | null> | null;
  __howCardNextRetryAt?: number;
  __howCardFailureCount?: number;
  __howCardPreferTempDir?: boolean;
  __howCardMemoryFallback?: Map<string, string>;
  __cardTrackerTransferDbCache?: unknown;
};

const testGlobal = globalThis as TestGlobalState;

interface SavedState {
  vercel?: string;
  lambda?: string;
  lambdaRoot?: string;
  cardApi?: string;
  fetch: typeof globalThis.fetch;
  consoleError: typeof console.error;
  consoleWarn: typeof console.warn;
  snapshotCache: DailyCatalogSnapshot | null | undefined;
  snapshotMtimeMs: number | null | undefined;
  refreshPromise: Promise<DailyCatalogSnapshot | null> | null | undefined;
  nextRetryAt: number | undefined;
  failureCount: number | undefined;
  preferTempDir: boolean | undefined;
  memoryFallback: Map<string, string> | undefined;
  transferDbCache: unknown;
}

let saved: SavedState;
const createdTempFiles: string[] = [];

function writeTempSnapshot(snapshot: DailyCatalogSnapshot): void {
  fs.mkdirSync(TEMP_DATA_DIR, { recursive: true });
  fs.writeFileSync(TEMP_SNAPSHOT_PATH, JSON.stringify(snapshot), "utf8");
  if (!createdTempFiles.includes(TEMP_SNAPSHOT_PATH)) {
    createdTempFiles.push(TEMP_SNAPSHOT_PATH);
  }
}

function makeFreshSnapshot(overrides?: Partial<DailyCatalogSnapshot>): DailyCatalogSnapshot {
  const now = new Date();
  const next = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  return {
    fetchedAt: now.toISOString(),
    nextSyncAt: next.toISOString(),
    cards: [
      {
        slug: "test-chase-sapphire",
        card: makeTestCard({ id: "card-chase-sapphire-preferred", name: "Chase Sapphire Preferred" }),
        earnRates: [],
      },
    ],
    bonuses: [],
    transferDbUpdatedAt: getTransferDatabaseKey(),
    ...overrides,
  };
}

function makeStaleSnapshot(overrides?: Partial<DailyCatalogSnapshot>): DailyCatalogSnapshot {
  const old = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const oldNext = new Date(old.getTime() + 24 * 60 * 60 * 1000);
  return {
    fetchedAt: old.toISOString(),
    nextSyncAt: oldNext.toISOString(),
    cards: [
      {
        slug: "stale-card",
        card: makeTestCard({ id: "card-stale-1", name: "Stale Card" }),
        earnRates: [],
      },
    ],
    bonuses: [],
    transferDbUpdatedAt: getTransferDatabaseKey(),
    ...overrides,
  };
}

beforeEach(() => {
  saved = {
    vercel: process.env.VERCEL,
    lambda: process.env.AWS_LAMBDA_FUNCTION_NAME,
    lambdaRoot: process.env.LAMBDA_TASK_ROOT,
    cardApi: process.env.CARD_API,
    fetch: globalThis.fetch,
    consoleError: console.error,
    consoleWarn: console.warn,
    snapshotCache: testGlobal.__howCardSnapshotCache,
    snapshotMtimeMs: testGlobal.__howCardSnapshotMtimeMs,
    refreshPromise: testGlobal.__howCardRefreshPromise,
    nextRetryAt: testGlobal.__howCardNextRetryAt,
    failureCount: testGlobal.__howCardFailureCount,
    preferTempDir: testGlobal.__howCardPreferTempDir,
    memoryFallback: testGlobal.__howCardMemoryFallback
      ? new Map(testGlobal.__howCardMemoryFallback)
      : undefined,
    transferDbCache: testGlobal.__cardTrackerTransferDbCache,
  };

  process.env.VERCEL = "1";
  delete process.env.CARD_API;
  testGlobal.__howCardSnapshotCache = null;
  testGlobal.__howCardSnapshotMtimeMs = null;
  testGlobal.__howCardRefreshPromise = null;
  resetRefreshBackoff();
});

afterEach(() => {
  if (saved.vercel === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = saved.vercel;
  if (saved.lambda === undefined) delete process.env.AWS_LAMBDA_FUNCTION_NAME;
  else process.env.AWS_LAMBDA_FUNCTION_NAME = saved.lambda;
  if (saved.lambdaRoot === undefined) delete process.env.LAMBDA_TASK_ROOT;
  else process.env.LAMBDA_TASK_ROOT = saved.lambdaRoot;
  if (saved.cardApi === undefined) delete process.env.CARD_API;
  else process.env.CARD_API = saved.cardApi;

  globalThis.fetch = saved.fetch;
  console.error = saved.consoleError;
  console.warn = saved.consoleWarn;
  testGlobal.__howCardSnapshotCache = saved.snapshotCache;
  testGlobal.__howCardSnapshotMtimeMs = saved.snapshotMtimeMs;
  testGlobal.__howCardRefreshPromise = saved.refreshPromise;
  testGlobal.__howCardNextRetryAt = saved.nextRetryAt;
  testGlobal.__howCardFailureCount = saved.failureCount;
  testGlobal.__howCardPreferTempDir = saved.preferTempDir;
  testGlobal.__howCardMemoryFallback = saved.memoryFallback;
  testGlobal.__cardTrackerTransferDbCache = saved.transferDbCache;

  for (const filePath of createdTempFiles.splice(0, createdTempFiles.length)) {
    fs.rmSync(filePath, { force: true });
  }
});

test("GET /api/transfer-database falls back cleanly outside Next.js cache context with no-store", async () => {
  // Outside a Next.js runtime, `cacheLife("days")` in the "use cache" helper throws;
  // verify the route handler catches that error and returns the built database with no-store.
  console.error = () => {};

  const response = await getTransferDatabaseRoute();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");

  const body = (await response.json()) as {
    schemaVersion: number;
    updatedAt: string;
    sources: { transferPartnersUpdatedAt: string; monthlyValuationsUpdatedAt: string };
    ecosystems: unknown[];
    transferPartners: unknown[];
    ecosystemTransfers: unknown[];
    pointValuations: unknown[];
    otherTpgValuations: unknown[];
  };

  assert.equal(body.schemaVersion, TRANSFER_DB_SCHEMA_VERSION);
  assert.equal(body.updatedAt, TPG_VALUATIONS_UPDATED_AT);
  assert.equal(body.sources.transferPartnersUpdatedAt, TPG_TRANSFER_GUIDE_UPDATED_AT);
  assert.equal(body.sources.monthlyValuationsUpdatedAt, TPG_VALUATIONS_UPDATED_AT);
  assert.equal(Array.isArray(body.ecosystems) && body.ecosystems.length > 0, true);
  assert.equal(Array.isArray(body.transferPartners) && body.transferPartners.length > 0, true);
  assert.equal(Array.isArray(body.ecosystemTransfers) && body.ecosystemTransfers.length > 0, true);
  assert.equal(Array.isArray(body.pointValuations) && body.pointValuations.length > 0, true);
  assert.equal(Array.isArray(body.otherTpgValuations), true);
});

test("GET /api/catalog-snapshot returns fresh populated snapshot with public Cache-Control", async () => {
  let fetchCalled = false;
  globalThis.fetch = (async () => {
    fetchCalled = true;
    throw new Error("unexpected fetch");
  }) as typeof fetch;

  const snapshot = makeFreshSnapshot();
  writeTempSnapshot(snapshot);

  const response = await getCatalogSnapshotRoute();
  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get("cache-control"),
    "public, s-maxage=86400, stale-while-revalidate=3600"
  );
  assert.equal(fetchCalled, false);

  const body = (await response.json()) as DailyCatalogSnapshot;
  assert.equal(body.fetchedAt, snapshot.fetchedAt);
  assert.equal(body.nextSyncAt, snapshot.nextSyncAt);
  assert.equal(body.transferDbUpdatedAt, getTransferDatabaseKey());
  assert.equal(body.cards.length, 1);
  assert.equal(body.cards[0].card.id, "card-chase-sapphire-preferred");
});

test("GET /api/catalog-snapshot returns no-store for fresh empty snapshot", async () => {
  const emptySnapshot = makeFreshSnapshot({ cards: [], bonuses: [] });
  writeTempSnapshot(emptySnapshot);

  const response = await getCatalogSnapshotRoute();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");

  const body = (await response.json()) as DailyCatalogSnapshot;
  assert.deepEqual(body.cards, []);
  assert.deepEqual(body.bonuses, []);
  assert.equal(body.transferDbUpdatedAt, getTransferDatabaseKey());
});

test("GET /api/catalog-snapshot returns no-store for stale snapshot while in failure backoff", async () => {
  let fetchCalled = false;
  globalThis.fetch = (async () => {
    fetchCalled = true;
    throw new Error("unexpected fetch");
  }) as typeof fetch;

  const stale = makeStaleSnapshot();
  writeTempSnapshot(stale);
  recordRefreshFailure(Date.now());

  const response = await getCatalogSnapshotRoute();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(fetchCalled, false);

  const body = (await response.json()) as DailyCatalogSnapshot;
  assert.equal(body.fetchedAt, stale.fetchedAt);
  assert.equal(body.cards.length, 1);
});

test("GET /api/catalog-snapshot catches next/server after() error outside request scope and returns 500", async () => {
  // When a snapshot is stale and not in backoff, route.ts invokes `after(() => refreshPromise)`.
  // Outside a Next.js request scope, `after()` throws and the route's catch returns HTTP 500 no-store.
  console.error = () => {};
  console.warn = () => {};
  globalThis.fetch = (async () => new Response("{}", { status: 503 })) as typeof fetch;

  writeTempSnapshot(makeStaleSnapshot());

  const response = await getCatalogSnapshotRoute();
  if (testGlobal.__howCardRefreshPromise) {
    await testGlobal.__howCardRefreshPromise.catch(() => {});
  }

  assert.equal(response.status, 500);
  assert.equal(response.headers.get("cache-control"), "no-store");

  const body = (await response.json()) as {
    error: string;
    fetchedAt: null;
    nextSyncAt: null;
    cards: unknown[];
    bonuses: unknown[];
    transferDbUpdatedAt: string | null;
  };
  assert.equal(body.error, "Failed to load catalog snapshot");
  assert.equal(body.fetchedAt, null);
  assert.equal(body.nextSyncAt, null);
  assert.deepEqual(body.cards, []);
  assert.deepEqual(body.bonuses, []);
  assert.equal(body.transferDbUpdatedAt, getTransferDatabaseKey());
});

test("getDailyCatalogSnapshotWithMeta strips legacy embedded transferDatabase and updates key", async () => {
  const legacySnapshot = {
    ...makeFreshSnapshot({ transferDbUpdatedAt: "1:2020-01-01:2020-01-01" }),
    transferDatabase: { obsolete: true },
  } as DailyCatalogSnapshot;

  writeTempSnapshot(legacySnapshot);

  const result = await getDailyCatalogSnapshotWithMeta();
  assert.equal(result.isStale, false);
  assert.equal(result.refreshPromise, null);
  assert.ok(result.snapshot);
  assert.equal(result.snapshot.transferDbUpdatedAt, getTransferDatabaseKey());
  assert.equal("transferDatabase" in result.snapshot, false);

  const persisted = JSON.parse(fs.readFileSync(TEMP_SNAPSHOT_PATH, "utf8")) as Record<string, unknown>;
  assert.equal("transferDatabase" in persisted, false);
  assert.equal(persisted.transferDbUpdatedAt, getTransferDatabaseKey());
});

test("getDailyCatalogSnapshotWithMeta deduplicates stale refreshes, maps upstream data, and resets backoff on success", async () => {
  process.env.CARD_API = "test-card-api-key";
  writeTempSnapshot(makeStaleSnapshot());

  // Seed a previous failure count so we can verify reset on successful refresh
  recordRefreshFailure(Date.now() - 60 * 60 * 1000);
  assert.equal(testGlobal.__howCardFailureCount, 1);
  assert.equal(isInFailureBackoff(), false);

  let cardApiCalls = 0;
  let bonusCalls = 0;
  const futureEnd = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const pastEnd = "2020-01-15";

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

    if (url.includes("api.cardapi.dev")) {
      cardApiCalls += 1;
      return new Response(
        JSON.stringify({
          total: 3,
          data: [
            {
              slug: "chase-sapphire-preferred",
              name: "Chase Sapphire Preferred",
              annual_fee: 95,
              is_discontinued: false,
              issuers: { slug: "chase", name: "Chase" },
            },
            {
              slug: "chase-sapphire-preferred",
              name: "Chase Sapphire Preferred Duplicate",
              annual_fee: 95,
              is_discontinued: false,
              issuers: { slug: "chase", name: "Chase" },
            },
            {
              slug: "old-discontinued-card",
              name: "Old Card",
              annual_fee: 0,
              is_discontinued: true,
              issuers: { slug: "chase", name: "Chase" },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    if (url.includes("windowseatsclub.com")) {
      bonusCalls += 1;
      return new Response(
        JSON.stringify({
          attribution: "Window Seats Club",
          bonuses: [
            {
              id: "b-active",
              program: "chase-ur",
              partner: "World of Hyatt",
              partner_id: "world-of-hyatt",
              percent: 25,
              ends: futureEnd,
              status: "active",
              targeted: true,
              confidence: "high",
            },
            {
              id: "b-ended",
              program: "amex-mr",
              partner: "Flying Blue",
              partner_id: "flying-blue",
              percent: 20,
              ends: pastEnd,
              status: "ended",
            },
            {
              id: "b-unknown-program",
              program: "not-a-real-program",
              partner: "Hyatt",
              partner_id: "world-of-hyatt",
              percent: 15,
              ends: futureEnd,
              status: "active",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    throw new Error(`Unexpected fetch URL: ${url}`);
  }) as typeof fetch;

  const [first, second] = await Promise.all([
    getDailyCatalogSnapshotWithMeta(),
    getDailyCatalogSnapshotWithMeta(),
  ]);

  assert.equal(first.isStale, true);
  assert.equal(second.isStale, true);
  assert.ok(first.refreshPromise);
  assert.strictEqual(first.refreshPromise, second.refreshPromise);

  const refreshed = await first.refreshPromise;
  assert.ok(refreshed);
  assert.equal(cardApiCalls, 1);
  assert.equal(bonusCalls, 1);

  // Deduplicated by card.id and discontinued cards skipped
  assert.equal(refreshed.cards.length, 1);
  assert.equal(refreshed.attribution, "Window Seats Club");

  // Unknown program skipped, active future bonus enabled, ended bonus kill-switched
  assert.equal(refreshed.bonuses.length, 2);
  const activeBonus = refreshed.bonuses.find((b) => b.id === "live-wsc-b-active");
  const endedBonus = refreshed.bonuses.find((b) => b.id === "live-wsc-b-ended");
  assert.ok(activeBonus);
  assert.equal(activeBonus.isActive, true);
  assert.equal(activeBonus.notes.includes("(Targeted offer)"), true);
  assert.ok(endedBonus);
  assert.equal(endedBonus.isActive, false);

  // Failure backoff reset on success
  assert.equal(testGlobal.__howCardFailureCount, 0);
  assert.equal(testGlobal.__howCardNextRetryAt, 0);
  assert.equal(isInFailureBackoff(), false);
});

test("getDailyCatalogSnapshot records failure backoff when upstream refresh fails", async () => {
  console.warn = () => {};
  writeTempSnapshot(makeStaleSnapshot());

  globalThis.fetch = (async () => new Response("Service Unavailable", { status: 503 })) as typeof fetch;

  const snapshot = await getDailyCatalogSnapshot();
  assert.ok(snapshot);

  // Wait for the background refresh to settle
  if (testGlobal.__howCardRefreshPromise) {
    await testGlobal.__howCardRefreshPromise;
  }

  assert.equal(isInFailureBackoff(), true);
  assert.equal(testGlobal.__howCardFailureCount, 1);
});

test("resolveRefreshedSnapshot creates a new snapshot when existing is null and only bonuses are fresh", () => {
  const now = new Date("2027-01-02T12:00:00.000Z");
  const freshBonus = {
    id: "live-wsc-only",
    cardId: "card-amex-gold",
    partnerId: "partner-air-france-klm",
    bonusPercent: 20,
    startDate: "2027-01-01",
    endDate: "2027-01-31",
    notes: "Bonus only",
    isActive: true,
  };

  const result = resolveRefreshedSnapshot({
    existing: null,
    cardsResult: { cards: [], complete: true },
    bonusResult: { bonuses: [freshBonus], attribution: "Window Seats Club" },
    transferDbUpdatedAt: getTransferDatabaseKey(),
    now,
  });

  assert.equal(result.hadFailure, false);
  assert.ok(result.snapshot);
  assert.equal(result.snapshot.fetchedAt, now.toISOString());
  assert.deepEqual(result.snapshot.cards, []);
  assert.deepEqual(result.snapshot.bonuses, [freshBonus]);
  assert.equal(result.snapshot.attribution, "Window Seats Club");
});

test("storage handles missing files, corrupt JSON, in-memory fallback, and LAMBDA_TASK_ROOT", async () => {
  const missingFile = `__howcard-missing-${Date.now()}-${Math.random().toString(36).slice(2)}.json`;
  const corruptFile = `__howcard-corrupt-${Date.now()}-${Math.random().toString(36).slice(2)}.json`;
  const corruptPath = path.join(TEMP_DATA_DIR, corruptFile);
  createdTempFiles.push(corruptPath);

  fs.mkdirSync(TEMP_DATA_DIR, { recursive: true });
  fs.writeFileSync(corruptPath, "{not valid json", "utf8");

  assert.equal(await getServerDataJsonMtimeMs(missingFile), null);
  assert.equal(await readServerDataJson(missingFile), null);
  assert.equal(await readServerDataJson(corruptFile), null);

  // Valid in-memory fallback is returned when file does not exist on disk
  const memFile = `__howcard-mem-${Date.now()}-${Math.random().toString(36).slice(2)}.json`;
  if (!testGlobal.__howCardMemoryFallback) {
    testGlobal.__howCardMemoryFallback = new Map();
  }
  testGlobal.__howCardMemoryFallback.set(memFile, JSON.stringify({ fromMemory: true }));
  assert.deepEqual(await readServerDataJson<{ fromMemory: boolean }>(memFile), { fromMemory: true });

  // Malformed in-memory fallback is ignored safely
  testGlobal.__howCardMemoryFallback.set(memFile, "{bad json");
  assert.equal(await readServerDataJson(memFile), null);

  // LAMBDA_TASK_ROOT alone enables serverless detection
  delete process.env.VERCEL;
  delete process.env.AWS_LAMBDA_FUNCTION_NAME;
  process.env.LAMBDA_TASK_ROOT = "/var/task";
  assert.equal(isServerlessRuntime(), true);
});
