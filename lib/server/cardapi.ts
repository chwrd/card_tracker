import type {
  CardIssuer,
  CreditCard,
  EarnRate,
  LiveCardCandidate,
  PointsCurrency,
  SpendCategory,
} from "@/lib/types";
import { CARDAPI_SLUG_TO_CARD_ID } from "@/lib/cardapi-mapping";
import { getUpstreamFetchCacheInit } from "@/lib/server/storage";
import { getIssuerColor } from "@/lib/utils";

const CARDAPI_BASE_URL = "https://api.cardapi.dev";

export interface CardApiRawRate {
  id?: string;
  category_slug?: string | null;
  categories?: string[] | null;
  rate_multiplier?: number | null;
  rate_type?: string | null;
  cap_amount?: number | null;
  cap_period?: string | null;
  is_base_rate?: boolean | null;
  booking_channel?: string | null;
  notes?: string | null;
}

export interface CardApiRawCard {
  slug: string;
  name: string;
  network?: string | null;
  card_type?: string | null;
  annual_fee?: number | null;
  signup_bonus?: string | null;
  signup_bonus_points?: number | null;
  signup_min_spend?: number | null;
  signup_min_spend_months?: number | null;
  reward_currency?: string | null;
  reward_currency_name?: string | null;
  application_rules?: string | null;
  is_discontinued?: boolean;
  issuers?: {
    name?: string | null;
    slug?: string | null;
    country?: string | null;
  } | null;
  reward_rates?: CardApiRawRate[];
  category_rate?: CardApiRawRate | null;
}

export interface CardApiRateLimit {
  limit?: number;
  remaining?: number;
  reset?: string;
}

export function getCardApiKey(): string | null {
  const key = process.env.CARD_API?.trim();
  return key && key.length > 0 ? key : null;
}

export async function cardApiFetch<T>(
  path: string,
  options?: { revalidateSeconds?: number }
): Promise<{ ok: true; data: T; rateLimit: CardApiRateLimit } | { ok: false; status: number; error: string }> {
  const key = getCardApiKey();
  if (!key) {
    return {
      ok: false,
      status: 503,
      error: "CARD_API key is not configured in environment variables.",
    };
  }

  try {
    const res = await fetch(`${CARDAPI_BASE_URL}${path}`, {
      headers: {
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
      },
      ...getUpstreamFetchCacheInit(options?.revalidateSeconds),
    });

    const rateLimit: CardApiRateLimit = {
      limit: res.headers.get("X-RateLimit-Limit")
        ? Number(res.headers.get("X-RateLimit-Limit"))
        : undefined,
      remaining: res.headers.get("X-RateLimit-Remaining")
        ? Number(res.headers.get("X-RateLimit-Remaining"))
        : undefined,
      reset: res.headers.get("X-RateLimit-Reset") ?? undefined,
    };

    if (!res.ok) {
      let message = `CardAPI returned HTTP ${res.status}`;
      try {
        const errJson = (await res.json()) as { error?: { message?: string } };
        if (errJson?.error?.message) {
          message = errJson.error.message;
        }
      } catch {
        // keep default message
      }
      return { ok: false, status: res.status, error: message };
    }

    const data = (await res.json()) as T;
    return { ok: true, data, rateLimit };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err instanceof Error ? err.message : "Failed to connect to CardAPI.",
    };
  }
}

export function mapIssuer(slug?: string | null, name?: string | null): CardIssuer {
  const s = `${slug ?? ""} ${name ?? ""}`.toLowerCase();
  if (s.includes("chase")) return "chase";
  if (s.includes("amex") || s.includes("american express")) return "amex";
  if (s.includes("citi")) return "citi";
  if (s.includes("capital-one") || s.includes("capital one")) return "capital_one";
  if (s.includes("bilt")) return "bilt";
  if (s.includes("us-bank") || s.includes("u.s. bank") || s.includes("us bank")) return "us_bank";
  if (s.includes("wells-fargo") || s.includes("wells fargo")) return "wells_fargo";
  if (s.includes("barclays")) return "barclays";
  if (s.includes("bank-of-america") || s.includes("bank of america")) return "bank_of_america";
  if (s.includes("discover")) return "discover";
  return "custom";
}

export function mapNetwork(network?: string | null): CreditCard["network"] {
  const n = (network ?? "").toLowerCase();
  if (n.includes("amex") || n.includes("american express")) return "amex";
  if (n.includes("master")) return "mastercard";
  if (n.includes("discover")) return "discover";
  return "visa";
}

export function mapPointsCurrency(
  currency?: string | null,
  currencyName?: string | null,
  issuer?: CardIssuer
): { pointsCurrency: PointsCurrency; pointsCurrencyName: string } {
  const nameLower = `${currency ?? ""} ${currencyName ?? ""}`.toLowerCase();
  const displayName = currencyName?.trim() || "Points";

  if (nameLower.includes("ultimate rewards")) {
    return { pointsCurrency: "ultimate_rewards", pointsCurrencyName: "Ultimate Rewards" };
  }
  if (nameLower.includes("membership rewards")) {
    return { pointsCurrency: "membership_rewards", pointsCurrencyName: "Membership Rewards" };
  }
  if (nameLower.includes("thankyou") || nameLower.includes("thank you")) {
    return { pointsCurrency: "thankyou_points", pointsCurrencyName: "ThankYou Points" };
  }
  if (nameLower.includes("capital one")) {
    return { pointsCurrency: "capital_one_miles", pointsCurrencyName: "Capital One Miles" };
  }
  if (nameLower.includes("bilt")) {
    return { pointsCurrency: "bilt_points", pointsCurrencyName: "Bilt Points" };
  }
  if (nameLower.includes("wells fargo") || (issuer === "wells_fargo" && !nameLower.includes("cash"))) {
    return { pointsCurrency: "wells_fargo_rewards", pointsCurrencyName: displayName };
  }
  if (nameLower.includes("u.s. bank") || nameLower.includes("altitude")) {
    return { pointsCurrency: "us_bank_points", pointsCurrencyName: displayName };
  }
  if (
    nameLower.includes("cash") ||
    currency?.toLowerCase() === "cashback" ||
    currency?.toLowerCase() === "cash_back"
  ) {
    return { pointsCurrency: "cash_back", pointsCurrencyName: displayName === "Points" ? "Cash Back" : displayName };
  }
  if (
    nameLower.includes("hyatt") ||
    nameLower.includes("marriott") ||
    nameLower.includes("hilton") ||
    nameLower.includes("ihg") ||
    nameLower.includes("wyndham") ||
    nameLower.includes("choice")
  ) {
    return { pointsCurrency: "hotel_points", pointsCurrencyName: displayName };
  }
  if (
    nameLower.includes("miles") ||
    nameLower.includes("avios") ||
    nameLower.includes("skymiles") ||
    nameLower.includes("mileage") ||
    nameLower.includes("aadvantage") ||
    nameLower.includes("rapid rewards") ||
    nameLower.includes("aeroplan") ||
    nameLower.includes("trueblue")
  ) {
    return { pointsCurrency: "airline_miles", pointsCurrencyName: displayName };
  }

  return { pointsCurrency: "custom", pointsCurrencyName: displayName };
}

export function mapRawCategory(rawCat?: string | null): SpendCategory {
  const c = (rawCat ?? "").toLowerCase();
  if (c.includes("dining") || c.includes("restaurant")) return "dining";
  if (c.includes("grocer") || c.includes("supermarket")) return "groceries";
  if (c.includes("gas") || c.includes("ev-charging") || c.includes("fuel")) return "gas";
  if (c.includes("airline") || c.includes("flight") || c.includes("airfare")) return "airfare";
  if (c.includes("hotel") || c.includes("lodging")) return "hotels";
  if (c.includes("transit") || c.includes("rideshare") || c.includes("commut")) return "transit";
  if (c.includes("travel")) return "travel";
  if (c.includes("stream")) return "streaming";
  if (c.includes("online") || c.includes("ecommerce")) return "online_shopping";
  if (c.includes("drugstore") || c.includes("pharmac")) return "drugstores";
  if (c.includes("home")) return "home_improvement";
  if (c.includes("rent")) return "rent";
  return "other";
}

function formatRateLabel(rate: CardApiRawRate): string {
  const slug = rate.category_slug ?? "";
  if (rate.is_base_rate || slug === "other" || slug === "all" || slug === "everything-else") {
    return "Everything Else";
  }
  const baseSlug = slug.split(":")[0].split("@")[0];
  const pretty = baseSlug
    .split(/[-+]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" / ");
  if (rate.booking_channel === "issuer_portal" || slug.includes("@portal")) {
    return `${pretty || "Travel"} (Portal)`;
  }
  return pretty || "Bonus Category";
}

function mapCapPeriod(period?: string | null): EarnRate["capPeriod"] {
  const p = (period ?? "").toLowerCase();
  if (p.includes("month")) return "monthly";
  if (p.includes("quarter")) return "quarterly";
  if (p.includes("year") || p.includes("annual")) return "annual";
  return undefined;
}

function chooseEmoji(card: CardApiRawCard, currency: PointsCurrency): string {
  const name = card.name.toLowerCase();
  if (name.includes("gold")) return "🥇";
  if (name.includes("platinum")) return "💠";
  if (name.includes("sapphire")) return "💎";
  if (name.includes("venture") || name.includes("airline") || currency === "airline_miles") return "✈️";
  if (name.includes("hyatt") || name.includes("hilton") || name.includes("marriott") || currency === "hotel_points") return "🏨";
  if (name.includes("savor") || name.includes("dining")) return "🍽️";
  if (name.includes("bilt")) return "🏠";
  if (name.includes("cash")) return "💵";
  return "💳";
}

export function normalizeCardApiCard(raw: CardApiRawCard): LiveCardCandidate {
  const issuer = mapIssuer(raw.issuers?.slug, raw.issuers?.name);
  const network = mapNetwork(raw.network);
  const { pointsCurrency, pointsCurrencyName } = mapPointsCurrency(
    raw.reward_currency,
    raw.reward_currency_name,
    issuer
  );

  const canonicalId = CARDAPI_SLUG_TO_CARD_ID[raw.slug];
  const cardId = canonicalId ?? `cardapi-${raw.slug}`;
  const nowIso = new Date().toISOString();

  const rawAnnualFee = Number(raw.annual_fee ?? 0);
  const card: CreditCard = {
    id: cardId,
    name: raw.name.replace(/[®™]/g, "").trim(),
    issuer,
    network,
    pointsCurrency,
    pointsCurrencyName,
    annualFee: Number.isFinite(rawAnnualFee) && rawAnnualFee >= 0 ? rawAnnualFee : 0,
    isCustom: false,
    color: getIssuerColor(issuer),
    iconEmoji: chooseEmoji(raw, pointsCurrency),
    externalSlug: raw.slug,
    signupBonus: raw.signup_bonus ?? undefined,
    signupBonusPoints: raw.signup_bonus_points ?? null,
    signupMinSpend: raw.signup_min_spend ?? null,
    signupMinSpendMonths: raw.signup_min_spend_months ?? null,
    applicationRules: raw.application_rules ?? null,
    cardType: raw.card_type === "business" ? "business" : "personal",
    lastSyncedAt: nowIso,
  };

  const earnRates: EarnRate[] = [];
  const rawRates = raw.reward_rates ?? [];
  rawRates.forEach((r, idx) => {
    const mult = Number(r.rate_multiplier ?? 0);
    if (!Number.isFinite(mult) || mult <= 0) return;
    const capAmount = Number(r.cap_amount);
    const hasValidCap = Number.isFinite(capAmount) && capAmount > 0;
    const cats = r.categories && r.categories.length > 0 ? r.categories : [r.category_slug ?? "other"];
    // Create earn rate for primary mapped category (and distinct secondary ones if combo category like gas+dining)
    const seenMapped = new Set<SpendCategory>();
    cats.forEach((c) => {
      const mapped = r.is_base_rate ? "other" : mapRawCategory(c);
      if (seenMapped.has(mapped)) return;
      seenMapped.add(mapped);
      earnRates.push({
        id: `earn-${raw.slug}-${mapped}-${idx}`,
        cardId,
        category: mapped,
        categoryLabel: formatRateLabel(r),
        multiplier: mult,
        ...(hasValidCap ? { capAmount } : {}),
        ...(hasValidCap && mapCapPeriod(r.cap_period)
          ? { capPeriod: mapCapPeriod(r.cap_period) }
          : {}),
      });
    });
  });

  if (earnRates.length === 0) {
    earnRates.push({
      id: `earn-${raw.slug}-other-0`,
      cardId,
      category: "other",
      categoryLabel: "Everything Else",
      multiplier: 1,
    });
  }

  return {
    slug: raw.slug,
    card,
    earnRates,
    country: raw.issuers?.country ?? undefined,
    matchedCategoryNote: raw.category_rate?.notes ?? null,
    matchedMultiplier: raw.category_rate?.rate_multiplier ?? null,
  };
}

export function mapSpendCategoryToCardApi(cat: SpendCategory): string {
  switch (cat) {
    case "airfare":
      return "airlines";
    case "online_shopping":
      return "online-shopping";
    case "home_improvement":
      return "home-improvement";
    case "other":
      return "everything-else";
    default:
      return cat;
  }
}

