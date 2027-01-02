import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  FAILURE_BACKOFF_BASE_MS,
  FAILURE_BACKOFF_MAX_MS,
  getFailureBackoffMs,
  isInFailureBackoff,
  recordRefreshFailure,
  resetRefreshBackoff,
  resolveRefreshedSnapshot,
  type DailyCatalogSnapshot,
} from "../lib/server/daily-sync";
import {
  getServerDataJsonMtimeMs,
  getUpstreamFetchCacheInit,
  isServerlessRuntime,
  readServerDataJson,
  writeServerDataJson,
} from "../lib/server/storage";
import { makeTestCard } from "./helpers";
import {
  CREDIT_CARD_CHANGES,
  filterCardChanges,
  getCategoryLabel as getChangeCategoryLabel,
  getImpactBadgeInfo,
  isChangeRelevantToWallet,
} from "../lib/card-changes-data";
import {
  DEFAULT_CARD_REFERRALS,
  FTC_DISCLOSURE_FULL,
  FTC_DISCLOSURE_SHORT,
  SUPPORT_PLACEHOLDER_OPTIONS,
  SUPPORT_REFERRAL_CARDS,
  getPrimarySupportLink,
  getSupportPageOptions,
  hasSupportLink,
} from "../lib/referral-constants";
import { DEFAULT_CARD_IMAGE_URLS, normalizeCardImageUrl } from "../lib/card-artwork";
import { isSafeHttpUrl } from "../lib/input-validation";

test("storage helpers detect serverless runtime and honor fetch cache options", () => {
  const prevVercel = process.env.VERCEL;
  const prevLambda = process.env.AWS_LAMBDA_FUNCTION_NAME;
  const prevRoot = process.env.LAMBDA_TASK_ROOT;

  try {
    delete process.env.VERCEL;
    delete process.env.AWS_LAMBDA_FUNCTION_NAME;
    delete process.env.LAMBDA_TASK_ROOT;
    assert.equal(isServerlessRuntime(), false);

    process.env.VERCEL = "1";
    assert.equal(isServerlessRuntime(), true);

    delete process.env.VERCEL;
    process.env.AWS_LAMBDA_FUNCTION_NAME = "howcard-fn";
    assert.equal(isServerlessRuntime(), true);
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
    if (prevLambda === undefined) delete process.env.AWS_LAMBDA_FUNCTION_NAME;
    else process.env.AWS_LAMBDA_FUNCTION_NAME = prevLambda;
    if (prevRoot === undefined) delete process.env.LAMBDA_TASK_ROOT;
    else process.env.LAMBDA_TASK_ROOT = prevRoot;
  }

  assert.deepEqual(getUpstreamFetchCacheInit(), { cache: "no-store" });
  assert.deepEqual(getUpstreamFetchCacheInit(3600), { next: { revalidate: 3600 } });
});

test("storage read/write uses temp directory in serverless mode and honors skipInServerless", async () => {
  const prevVercel = process.env.VERCEL;
  const testFile = `__howcard-test-${Date.now()}-${Math.random().toString(36).slice(2)}.json`;
  const tempPath = path.join(os.tmpdir(), "howcard-data", testFile);

  try {
    process.env.VERCEL = "1";

    const skipped = await writeServerDataJson(testFile, { ok: false }, { skipInServerless: true });
    assert.equal(skipped, false);
    assert.equal(fs.existsSync(tempPath), false);

    const written = await writeServerDataJson(testFile, { hello: "world", count: 3 });
    assert.equal(written, true);
    assert.equal(fs.existsSync(tempPath), true);

    const mtime = await getServerDataJsonMtimeMs(testFile);
    assert.equal(typeof mtime === "number" && mtime > 0, true);

    const parsed = await readServerDataJson<{ hello: string; count: number }>(testFile);
    assert.deepEqual(parsed, { hello: "world", count: 3 });

    const rewritten = await writeServerDataJson(testFile, { hello: "updated", count: 4 });
    assert.equal(rewritten, true);
    const updated = await readServerDataJson<{ hello: string; count: number }>(testFile);
    assert.deepEqual(updated, { hello: "updated", count: 4 });

    const leftoverTmpFiles = fs
      .readdirSync(path.dirname(tempPath))
      .filter((name) => name.startsWith(testFile) && name.endsWith(".tmp"));
    assert.deepEqual(leftoverTmpFiles, []);
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
    fs.rmSync(tempPath, { force: true });
  }
});

test("daily-sync failure backoff grows exponentially, caps at 1 hour, and resets on success", () => {
  try {
    resetRefreshBackoff();
    const baseNow = 1_800_000_000_000;
    assert.equal(isInFailureBackoff(baseNow), false);

    assert.equal(getFailureBackoffMs(1), FAILURE_BACKOFF_BASE_MS);
    assert.equal(getFailureBackoffMs(2), FAILURE_BACKOFF_BASE_MS * 2);
    assert.equal(getFailureBackoffMs(3), FAILURE_BACKOFF_BASE_MS * 4);
    assert.equal(getFailureBackoffMs(5), FAILURE_BACKOFF_MAX_MS);
    assert.equal(getFailureBackoffMs(10), FAILURE_BACKOFF_MAX_MS);

    const firstDelay = recordRefreshFailure(baseNow);
    assert.equal(firstDelay, FAILURE_BACKOFF_BASE_MS);
    assert.equal(isInFailureBackoff(baseNow + firstDelay - 1), true);
    assert.equal(isInFailureBackoff(baseNow + firstDelay), false);

    const secondDelay = recordRefreshFailure(baseNow + firstDelay);
    assert.equal(secondDelay, FAILURE_BACKOFF_BASE_MS * 2);
    assert.equal(isInFailureBackoff(baseNow + firstDelay + secondDelay - 1), true);

    resetRefreshBackoff();
    assert.equal(isInFailureBackoff(baseNow), false);
    assert.equal(recordRefreshFailure(baseNow), FAILURE_BACKOFF_BASE_MS);
  } finally {
    resetRefreshBackoff();
  }
});

test("resolveRefreshedSnapshot preserves existing cards on partial pagination failure", () => {
  const existingCard = {
    slug: "existing-card",
    card: makeTestCard({ id: "card-existing", name: "Existing Card" }),
    earnRates: [],
  };
  const partialCard = {
    slug: "partial-card",
    card: makeTestCard({ id: "card-partial", name: "Partial Card" }),
    earnRates: [],
  };
  const existingSnapshot: DailyCatalogSnapshot = {
    fetchedAt: "2026-12-28T00:00:00.000Z",
    nextSyncAt: "2026-12-29T00:00:00.000Z",
    cards: [existingCard],
    bonuses: [],
    transferDbUpdatedAt: "2026-12-28",
  };
  const freshBonus = {
    id: "live-wsc-1",
    cardId: "card-chase-sapphire-preferred",
    partnerId: "partner-world-of-hyatt",
    bonusPercent: 25,
    startDate: "2027-01-01",
    endDate: "2027-01-31",
    notes: "Test bonus",
    isActive: true,
  };
  const now = new Date("2027-01-02T12:00:00.000Z");

  // Partial cards + no bonuses => do not overwrite snapshot at all
  const skipped = resolveRefreshedSnapshot({
    existing: existingSnapshot,
    cardsResult: { cards: [partialCard], complete: false },
    bonusResult: { bonuses: [] },
    transferDbUpdatedAt: "2026-12-28",
    now,
  });
  assert.equal(skipped.snapshot, null);
  assert.equal(skipped.hadFailure, true);

  // Partial cards + fresh bonuses => preserve existing cards & timestamps, update bonuses
  const preservedWithBonuses = resolveRefreshedSnapshot({
    existing: existingSnapshot,
    cardsResult: { cards: [partialCard], complete: false },
    bonusResult: { bonuses: [freshBonus], attribution: "Window Seats Club" },
    transferDbUpdatedAt: "2026-12-28",
    now,
  });
  assert.equal(preservedWithBonuses.hadFailure, true);
  assert.ok(preservedWithBonuses.snapshot);
  assert.deepEqual(preservedWithBonuses.snapshot.cards, [existingCard]);
  assert.deepEqual(preservedWithBonuses.snapshot.bonuses, [freshBonus]);
  assert.equal(preservedWithBonuses.snapshot.fetchedAt, existingSnapshot.fetchedAt);
  assert.equal(preservedWithBonuses.snapshot.nextSyncAt, existingSnapshot.nextSyncAt);

  // Complete cards => replace cards & advance timestamps cleanly
  const complete = resolveRefreshedSnapshot({
    existing: existingSnapshot,
    cardsResult: { cards: [partialCard], complete: true },
    bonusResult: { bonuses: [freshBonus] },
    transferDbUpdatedAt: "2026-12-28",
    now,
  });
  assert.equal(complete.hadFailure, false);
  assert.ok(complete.snapshot);
  assert.deepEqual(complete.snapshot.cards, [partialCard]);
  assert.equal(complete.snapshot.fetchedAt, now.toISOString());
});

test("card-changes helpers filter accurately and format category/impact metadata", () => {
  assert.equal(getChangeCategoryLabel("annual_fee"), "Annual Fee");
  assert.equal(getChangeCategoryLabel("points_devaluation"), "Points Devaluation");
  assert.equal(getImpactBadgeInfo("positive").label, "Added Perk");
  assert.equal(getImpactBadgeInfo("negative").label, "Devaluation");
  assert.equal(getImpactBadgeInfo("mixed").label, "Fee & Perk Overhaul");
  assert.equal(getImpactBadgeInfo("neutral").label, "Policy Update");

  const feeChanges = filterCardChanges(CREDIT_CARD_CHANGES, { category: "annual_fee" });
  assert.equal(feeChanges.length > 0, true);
  assert.equal(feeChanges.every((c) => c.category === "annual_fee"), true);

  const negativeChanges = filterCardChanges(CREDIT_CARD_CHANGES, { impact: "negative" });
  assert.equal(negativeChanges.length > 0, true);
  assert.equal(negativeChanges.every((c) => c.impact === "negative"), true);

  const sample = CREDIT_CARD_CHANGES.find((c) => Boolean(c.cardId));
  assert.ok(sample && sample.cardId, "expected at least one change targeting a specific card");
  const targetCardId = sample.cardId;
  assert.equal(
    isChangeRelevantToWallet(sample, { walletCardIds: new Set([targetCardId]) }),
    true
  );
  assert.equal(
    filterCardChanges(CREDIT_CARD_CHANGES, { cardId: targetCardId }).some((c) => c.id === sample.id),
    true
  );
});

test("normalizeCardImageUrl upgrades /cards/*.png to .webp without altering other paths", () => {
  assert.equal(normalizeCardImageUrl(undefined), undefined);
  assert.equal(normalizeCardImageUrl("/cards/amex-gold.png"), "/cards/amex-gold.webp");
  assert.equal(normalizeCardImageUrl("/cards/amex-gold.webp"), "/cards/amex-gold.webp");
  assert.equal(normalizeCardImageUrl("/airlines/delta.png"), "/airlines/delta.png");
});

test("referral constants expose FTC disclosures, safe support links, and mapped referral cards", () => {
  assert.equal(FTC_DISCLOSURE_FULL.length > 50, true);
  assert.equal(FTC_DISCLOSURE_SHORT.length > 20, true);

  const primary = getPrimarySupportLink();
  assert.equal(hasSupportLink(), primary !== null);
  if (primary) {
    assert.equal(isSafeHttpUrl(primary.url), true);
  }

  const seenIds = new Set<string>();
  for (const card of SUPPORT_REFERRAL_CARDS) {
    assert.equal(seenIds.has(card.cardId), false, `duplicate cardId: ${card.cardId}`);
    seenIds.add(card.cardId);
    assert.equal(
      Object.prototype.hasOwnProperty.call(DEFAULT_CARD_REFERRALS, card.cardId),
      true,
      `cardId missing from DEFAULT_CARD_REFERRALS: ${card.cardId}`
    );
    assert.equal(
      typeof DEFAULT_CARD_IMAGE_URLS[card.cardId],
      "string",
      `cardId missing artwork entry: ${card.cardId}`
    );
    assert.equal(
      isSafeHttpUrl(card.placeholderUrl),
      true,
      `unsafe placeholder URL for ${card.cardId}: ${card.placeholderUrl}`
    );
    assert.equal(card.annualFee >= 0, true);
  }

  assert.equal(SUPPORT_PLACEHOLDER_OPTIONS.length > 0, true);
  for (const opt of SUPPORT_PLACEHOLDER_OPTIONS) {
    assert.equal(opt.isPlaceholder, true);
    assert.equal(isSafeHttpUrl(opt.url), true);
  }

  const pageOptions = getSupportPageOptions();
  assert.equal(pageOptions.length > 0, true);
  for (const opt of pageOptions) {
    assert.equal(isSafeHttpUrl(opt.url), true);
  }
});
