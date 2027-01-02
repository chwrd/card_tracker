import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  getServerDataJsonMtimeMs,
  getUpstreamFetchCacheInit,
  isServerlessRuntime,
  readServerDataJson,
  writeServerDataJson,
} from "../lib/server/storage";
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
  } finally {
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
    fs.rmSync(tempPath, { force: true });
  }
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
