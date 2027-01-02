import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_CACHE_STORAGE_KEY,
  EMPTY_MONTHLY_SPEND,
  buildDefaultStateCache,
  clearDefaultStateCache,
  ensureDefaultStateCache,
  readDefaultStateCache,
  writeDefaultStateCache,
  type DefaultDeltaCache,
} from "../lib/default-cache";
import { SEED_VERSION, getDefaultCards } from "../lib/seed-data";
import { makeTestCard } from "./helpers";

function installMockWindowStorage(options?: { throwQuotaOnSet?: boolean }) {
  const store = new Map<string, string>();
  const hadWindow = "window" in globalThis;
  const prevWindow = (globalThis as { window?: unknown }).window;

  const mockLocalStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (options?.throwQuotaOnSet) {
        const err = new DOMException("Storage full", "QuotaExceededError");
        throw err;
      }
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };

  Object.defineProperty(globalThis, "window", {
    value: { localStorage: mockLocalStorage },
    configurable: true,
    writable: true,
  });

  return {
    store,
    restore: () => {
      if (hadWindow) {
        Object.defineProperty(globalThis, "window", {
          value: prevWindow,
          configurable: true,
          writable: true,
        });
      } else {
        delete (globalThis as { window?: unknown }).window;
      }
    },
  };
}

test("buildDefaultStateCache builds clean seed baseline and resets spend to zero", async () => {
  const cache = await buildDefaultStateCache();
  assert.equal(cache.version, SEED_VERSION);
  assert.equal(cache.snapshotFetchedAt, null);
  assert.equal(cache.nextDailySyncAt, null);
  assert.equal(cache.cards.length, getDefaultCards().length);
  assert.deepEqual(cache.optimizerMonthlySpend, EMPTY_MONTHLY_SPEND);
  assert.equal(cache.transferEcosystems.length > 0, true);
  assert.equal(cache.ecosystemTransfers.length > 0, true);
});

test("buildDefaultStateCache overlays daily snapshot while preserving curated fee and canonical slug", async () => {
  const curatedSavor = getDefaultCards().find((c) => c.id === "card-capital-one-savor");
  assert.ok(curatedSavor, "expected curated Savor card in seed catalog");

  const cache = await buildDefaultStateCache({
    fetchedAt: "2026-12-29T12:00:00.000Z",
    nextSyncAt: "2026-12-30T12:00:00.000Z",
    cards: [
      {
        slug: "savor-rewards-for-good-credit",
        card: makeTestCard({
          id: "card-capital-one-savor",
          name: "Savor Rewards for Good Credit",
          issuer: "capital_one",
          annualFee: 99,
          signupBonus: "Updated promo",
          lastSyncedAt: "2026-12-29T12:00:00.000Z",
        }),
        earnRates: [],
      },
      // Malformed candidate should be skipped cleanly
      {
        slug: "broken",
        card: makeTestCard({ id: "", name: "" }),
        earnRates: [],
      },
    ],
    bonuses: [
      {
        id: "live-wsc-new-bonus",
        cardId: "card-chase-sapphire-preferred",
        partnerId: "partner-british-airways-avios",
        bonusPercent: 30,
        startDate: "2026-12-01",
        endDate: "2026-12-31",
        notes: "Live",
        isActive: true,
      },
      // Malformed bonus missing required fields must be ignored
      {
        id: "live-wsc-invalid",
        cardId: "",
        partnerId: "",
        bonusPercent: 10,
        startDate: "",
        endDate: "",
        notes: "",
        isActive: true,
      },
    ],
  });

  const mergedSavor = cache.cards.find((c) => c.id === "card-capital-one-savor");
  assert.equal(mergedSavor?.annualFee, curatedSavor.annualFee);
  assert.equal(mergedSavor?.externalSlug, curatedSavor.externalSlug);
  assert.equal(mergedSavor?.signupBonus, "Updated promo");
  assert.equal(mergedSavor?.lastSyncedAt, "2026-12-29T12:00:00.000Z");

  assert.equal(cache.snapshotFetchedAt, "2026-12-29T12:00:00.000Z");
  assert.equal(cache.nextDailySyncAt, "2026-12-30T12:00:00.000Z");
  assert.equal(
    cache.transferBonuses.some((b) => b.id === "live-wsc-new-bonus"),
    true
  );
  assert.equal(
    cache.transferBonuses.some((b) => b.id === "live-wsc-invalid"),
    false
  );
  assert.equal(
    cache.transferBonuses.some((b) => b.id.startsWith("sample-bonus-")),
    false
  );
});

test("buildDefaultStateCache accepts DefaultDeltaCache and preserves metadata", async () => {
  const delta: DefaultDeltaCache = {
    version: SEED_VERSION,
    cachedAt: "2026-12-20T00:00:00.000Z",
    snapshotFetchedAt: null,
    nextDailySyncAt: null,
    snapshotCards: [
      {
        slug: "should-be-ignored-without-fetchedAt",
        card: makeTestCard({
          id: "card-chase-sapphire-preferred",
          name: "Chase Sapphire Preferred",
          signupBonus: "Should Not Apply",
        }),
        earnRates: [],
      },
    ],
    snapshotBonuses: [],
    optimizerMonthlySpend: { ...EMPTY_MONTHLY_SPEND, dining: 250 },
  };

  const cache = await buildDefaultStateCache(delta);
  assert.equal(cache.cachedAt, "2026-12-20T00:00:00.000Z");
  assert.equal(cache.optimizerMonthlySpend.dining, 250);
  const csp = cache.cards.find((c) => c.id === "card-chase-sapphire-preferred");
  assert.notEqual(csp?.signupBonus, "Should Not Apply");
});

test("localStorage cache helpers validate version, clean legacy keys, reuse fresh delta, and handle quota errors", async () => {
  // Without window, read returns null and write/clear are safe no-ops
  assert.equal(await readDefaultStateCache(), null);

  const mock = installMockWindowStorage();
  try {
    mock.store.set("howcard-default-cache-v1", "{}");
    mock.store.set("cardtracker-default-cache-v1", "{}");
    mock.store.set(DEFAULT_CACHE_STORAGE_KEY, "{broken-json");
    assert.equal(await readDefaultStateCache(), null);

    // Wrong seed version rejected
    mock.store.set(
      DEFAULT_CACHE_STORAGE_KEY,
      JSON.stringify({
        version: SEED_VERSION - 1,
        cachedAt: "2026-01-01T00:00:00.000Z",
        snapshotFetchedAt: null,
        nextDailySyncAt: null,
        snapshotCards: [],
        snapshotBonuses: [],
        optimizerMonthlySpend: EMPTY_MONTHLY_SPEND,
      })
    );
    assert.equal(await readDefaultStateCache(), null);

    // ensureDefaultStateCache writes slim delta and clears legacy keys
    const first = await ensureDefaultStateCache({
      fetchedAt: "2026-12-29T10:00:00.000Z",
      nextSyncAt: "2026-12-30T10:00:00.000Z",
      cards: [],
      bonuses: [],
    });
    assert.equal(first.snapshotFetchedAt, "2026-12-29T10:00:00.000Z");
    assert.equal(mock.store.has("howcard-default-cache-v1"), false);
    assert.equal(mock.store.has("cardtracker-default-cache-v1"), false);

    // Reuses cached delta when snapshot fetchedAt matches
    const cachedRaw = await readDefaultStateCache();
    assert.ok(cachedRaw);
    const reused = await ensureDefaultStateCache({
      fetchedAt: "2026-12-29T10:00:00.000Z",
      nextSyncAt: "2026-12-31T10:00:00.000Z",
      cards: [],
      bonuses: [],
    });
    assert.equal(reused.cachedAt, cachedRaw.cachedAt);
    assert.equal(reused.nextDailySyncAt, "2026-12-30T10:00:00.000Z");

    // Refreshes when snapshot fetchedAt changes
    const refreshed = await ensureDefaultStateCache({
      fetchedAt: "2026-12-30T10:00:00.000Z",
      nextSyncAt: "2026-12-31T10:00:00.000Z",
      cards: [],
      bonuses: [],
    });
    assert.equal(refreshed.snapshotFetchedAt, "2026-12-30T10:00:00.000Z");

    // clearDefaultStateCache removes current and legacy keys
    mock.store.set("howcard-default-cache-v1", "{}");
    clearDefaultStateCache();
    assert.equal(mock.store.has(DEFAULT_CACHE_STORAGE_KEY), false);
    assert.equal(mock.store.has("howcard-default-cache-v1"), false);
  } finally {
    mock.restore();
  }

  // QuotaExceededError is swallowed cleanly
  const quotaMock = installMockWindowStorage({ throwQuotaOnSet: true });
  try {
    const prevWarn = console.warn;
    let warned = false;
    console.warn = () => {
      warned = true;
    };
    try {
      assert.doesNotThrow(() => {
        writeDefaultStateCache({
          version: SEED_VERSION,
          cachedAt: "2026-12-30T00:00:00.000Z",
          snapshotFetchedAt: null,
          nextDailySyncAt: null,
          snapshotCards: [],
          snapshotBonuses: [],
          optimizerMonthlySpend: EMPTY_MONTHLY_SPEND,
        });
      });
      assert.equal(warned, true);
    } finally {
      console.warn = prevWarn;
    }
  } finally {
    quotaMock.restore();
  }
});
