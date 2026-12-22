import type { CreditCard } from "./types";

/**
 * Returns the canonical display label for a known issuer key.
 */
export function getIssuerLabel(issuer: string): string {
  const labels: Record<string, string> = {
    chase: "Chase",
    amex: "Amex",
    citi: "Citi",
    capital_one: "Capital One",
    bilt: "Bilt",
    us_bank: "U.S. Bank",
    wells_fargo: "Wells Fargo",
    barclays: "Barclays",
    bank_of_america: "Bank of America",
    discover: "Discover",
    custom: "Custom",
  };
  return labels[issuer] || issuer;
}

/**
 * Parses a finite number from a numeric value or non-empty trimmed numeric string.
 * Rejects "", whitespace, null, booleans, arrays, objects, NaN, and ±Infinity.
 */
export function parseFiniteNumber(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.length === 0) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export interface BoundedNumberOptions {
  min?: number;
  max?: number;
  integer?: boolean;
  exclusiveMin?: boolean;
  label?: string;
}

export type BoundedNumberResult =
  | { ok: true; value: number }
  | { ok: false; reason: string };

/**
 * Parses and validates a finite number against optional min/max/integer bounds.
 */
export function parseBoundedNumber(
  raw: unknown,
  opts: BoundedNumberOptions = {}
): BoundedNumberResult {
  const label = opts.label || "Value";
  const num = parseFiniteNumber(raw);
  if (num === null) {
    return { ok: false, reason: `${label} must be a valid number.` };
  }
  if (opts.integer && !Number.isInteger(num)) {
    return { ok: false, reason: `${label} must be a whole number.` };
  }
  if (opts.min !== undefined) {
    if (opts.exclusiveMin ? num <= opts.min : num < opts.min) {
      return {
        ok: false,
        reason: opts.exclusiveMin
          ? `${label} must be greater than ${opts.min}.`
          : `${label} must be at least ${opts.min}.`,
      };
    }
  }
  if (opts.max !== undefined && num > opts.max) {
    return { ok: false, reason: `${label} must be at most ${opts.max}.` };
  }
  return { ok: true, value: num };
}

/**
 * Validates that `str` is a strict YYYY-MM-DD calendar date via local round-trip.
 * Rejects non-existent dates such as "2026-02-31" or "2026-13-01".
 */
export function isValidIsoDateString(str: unknown): str is string {
  if (typeof str !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split("-").map(Number);
  const parsed = new Date(y, m - 1, d);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.getFullYear() === y &&
    parsed.getMonth() === m - 1 &&
    parsed.getDate() === d
  );
}

/**
 * Normalizes a hex color string (#RGB or #RRGGBB) to 6-digit #RRGGBB,
 * returning `fallback` for invalid inputs.
 */
export function sanitizeHexColor(hex: unknown, fallback = "#18181B"): string {
  if (typeof hex !== "string") return fallback;
  const trimmed = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

/**
 * Returns the display label for a card's issuer, preferring trimmed `customIssuerName`
 * when `issuer === "custom"` and non-empty.
 */
export function getCardIssuerDisplayLabel(
  card: Pick<CreditCard, "issuer" | "customIssuerName">,
  getIssuerLabelFn: (issuer: string) => string = getIssuerLabel
): string {
  if (card.issuer === "custom") {
    const custom = card.customIssuerName?.trim();
    if (custom) return custom;
  }
  return getIssuerLabelFn(card.issuer);
}

/**
 * Validates that `url` is an absolute http: or https: URL.
 * Rejects javascript:, data:, vbscript:, file:, protocol-relative, and malformed URLs.
 */
export function isSafeHttpUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
