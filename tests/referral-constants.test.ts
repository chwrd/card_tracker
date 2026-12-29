import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_CARD_REFERRALS,
  SUPPORT_PLACEHOLDER_OPTIONS,
  SUPPORT_REFERRAL_CARDS,
  getSupportPageOptions,
} from "../lib/referral-constants";
import { DEFAULT_CARD_IMAGE_URLS } from "../lib/card-artwork";
import { isSafeHttpUrl } from "../lib/input-validation";

test("SUPPORT_REFERRAL_CARDS entries are unique, mapped to catalog artwork, and use safe placeholder URLs", () => {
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
});

test("SUPPORT_PLACEHOLDER_OPTIONS and getSupportPageOptions always return safe HTTP URLs", () => {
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
