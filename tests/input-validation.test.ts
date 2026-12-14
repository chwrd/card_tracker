import assert from "node:assert/strict";
import test from "node:test";
import {
  getCardIssuerDisplayLabel,
  isSafeHttpUrl,
  isValidIsoDateString,
  parseBoundedNumber,
  parseFiniteNumber,
  sanitizeHexColor,
} from "../lib/input-validation";
import { normalizeCardImageUrl, resolveCardArtworkUrl } from "../lib/card-artwork";

test("parseFiniteNumber accepts finite numbers and trimmed numeric strings, rejects invalid inputs", () => {
  assert.equal(parseFiniteNumber(0), 0);
  assert.equal(parseFiniteNumber(42.5), 42.5);
  assert.equal(parseFiniteNumber("  123.45 "), 123.45);
  assert.equal(parseFiniteNumber("-7"), -7);

  assert.equal(parseFiniteNumber(""), null);
  assert.equal(parseFiniteNumber("   "), null);
  assert.equal(parseFiniteNumber(null), null);
  assert.equal(parseFiniteNumber(undefined), null);
  assert.equal(parseFiniteNumber(true), null);
  assert.equal(parseFiniteNumber([]), null);
  assert.equal(parseFiniteNumber(NaN), null);
  assert.equal(parseFiniteNumber(Infinity), null);
  assert.equal(parseFiniteNumber(-Infinity), null);
  assert.equal(parseFiniteNumber("Infinity"), null);
  assert.equal(parseFiniteNumber("12abc"), null);
});

test("parseBoundedNumber enforces min, exclusiveMin, max, and integer bounds", () => {
  assert.deepEqual(
    parseBoundedNumber("95", { min: 0, max: 100000, label: "Annual fee" }),
    { ok: true, value: 95 }
  );

  const zeroExclusive = parseBoundedNumber("0", {
    min: 0,
    exclusiveMin: true,
    max: 100,
    label: "Multiplier",
  });
  assert.equal(zeroExclusive.ok, false);

  const overMax = parseBoundedNumber("101", {
    min: 0,
    max: 100,
    label: "Multiplier",
  });
  assert.equal(overMax.ok, false);

  const nonInt = parseBoundedNumber("10.5", {
    min: 1,
    integer: true,
    label: "Minimum transfer",
  });
  assert.equal(nonInt.ok, false);

  const validInt = parseBoundedNumber("1000", {
    min: 1,
    max: 10000000,
    integer: true,
    label: "Minimum transfer",
  });
  assert.deepEqual(validInt, { ok: true, value: 1000 });
});

test("isValidIsoDateString validates strict YYYY-MM-DD calendar round-trips", () => {
  assert.equal(isValidIsoDateString("2026-02-28"), true);
  assert.equal(isValidIsoDateString("2024-02-29"), true);
  assert.equal(isValidIsoDateString("2026-12-31"), true);

  assert.equal(isValidIsoDateString("2026-02-31"), false);
  assert.equal(isValidIsoDateString("2025-02-29"), false);
  assert.equal(isValidIsoDateString("2026-13-01"), false);
  assert.equal(isValidIsoDateString("2026-00-10"), false);
  assert.equal(isValidIsoDateString("26-01-01"), false);
  assert.equal(isValidIsoDateString("2026-1-1"), false);
  assert.equal(isValidIsoDateString(null), false);
});

test("sanitizeHexColor normalizes #RGB to #RRGGBB and rejects unsafe strings", () => {
  assert.equal(sanitizeHexColor("#abc"), "#aabbcc");
  assert.equal(sanitizeHexColor(" #18181B "), "#18181B");
  assert.equal(sanitizeHexColor("#xyz"), "#18181B");
  assert.equal(sanitizeHexColor("red; background: url(x)"), "#18181B");
  assert.equal(sanitizeHexColor(undefined, "#003087"), "#003087");
});

test("getCardIssuerDisplayLabel prefers customIssuerName for custom cards", () => {
  assert.equal(
    getCardIssuerDisplayLabel({ issuer: "custom", customIssuerName: "  Navy Federal  " }),
    "Navy Federal"
  );
  assert.equal(
    getCardIssuerDisplayLabel({ issuer: "custom", customIssuerName: "   " }),
    "Custom"
  );
  assert.equal(
    getCardIssuerDisplayLabel({ issuer: "chase", customIssuerName: "Ignored" }),
    "Chase"
  );
});

test("isSafeHttpUrl allows only http/https URLs", () => {
  assert.equal(isSafeHttpUrl("https://example.com/offer"), true);
  assert.equal(isSafeHttpUrl("http://localhost:3000"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl("data:text/html,<script>alert(1)</script>"), false);
  assert.equal(isSafeHttpUrl("vbscript:msgbox(1)"), false);
  assert.equal(isSafeHttpUrl("file:///etc/passwd"), false);
  assert.equal(isSafeHttpUrl("//evil.example.com"), false);
  assert.equal(isSafeHttpUrl(""), false);
});

test("resolveCardArtworkUrl isolates custom cards without explicit imageUrl and normalizes .png", () => {
  assert.equal(normalizeCardImageUrl("/cards/amex-gold.png"), "/cards/amex-gold.webp");
  assert.equal(
    resolveCardArtworkUrl({
      id: "custom-123",
      name: "Chase Sapphire Preferred",
      isCustom: true,
    }),
    undefined
  );
  assert.equal(
    resolveCardArtworkUrl({
      id: "custom-456",
      name: "My Custom Card",
      isCustom: true,
      imageUrl: "/cards/amex-gold.png",
    }),
    "/cards/amex-gold.webp"
  );
  assert.equal(
    resolveCardArtworkUrl({
      id: "card-chase-sapphire-preferred",
      name: "Chase Sapphire Preferred",
      isCustom: false,
    }),
    "/cards/sapphire-preferred.webp"
  );
});
