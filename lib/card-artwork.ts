import {
  CARDAPI_SLUG_TO_CARD_ID,
  normalizeCardNameForMatch,
  normalizeCardNameWithoutIssuer,
  resolveCanonicalCardId,
} from "./cardapi-mapping";

export const DEFAULT_CARD_IMAGE_URLS: Record<string, string> = {
  // Chase
  "card-chase-sapphire-preferred": "/cards/sapphire-preferred.webp",
  "card-chase-sapphire-reserve": "/cards/chase-sapphire-reserve.webp",
  "card-chase-freedom-flex": "/cards/chase-freedom-flex.webp",
  "card-chase-freedom-unlimited": "/cards/chase-freedom-unlimited.webp",
  "card-chase-ink-business-preferred": "/cards/chase-ink-business-preferred.webp",
  "card-chase-ink-business-cash": "/cards/chase-ink-business-cash.webp",
  "card-chase-ink-business-unlimited": "/cards/chase-ink-business-unlimited.webp",
  "card-chase-ink-business-premier": "/cards/chase-ink-business-premier.webp",
  "card-chase-united-explorer": "/cards/united-explorer.webp",
  "card-chase-united-quest": "/cards/chase-united-quest.webp",
  "card-chase-united-club-infinite": "/cards/chase-united-club-infinite.webp",
  "card-chase-world-of-hyatt": "/cards/chase-world-of-hyatt.webp",
  "card-chase-world-of-hyatt-business": "/cards/chase-world-of-hyatt-business.webp",
  "card-chase-ihg-premier": "/cards/chase-ihg-premier.webp",
  "card-chase-ihg-premier-select": "/cards/chase-ihg-premier-select.webp",
  "card-chase-southwest-priority": "/cards/chase-southwest-priority.webp",
  "card-chase-marriott-boundless": "/cards/chase-marriott-boundless.webp",
  "card-chase-aeroplan": "/cards/chase-aeroplan.webp",

  // American Express
  "card-amex-platinum": "/cards/amex-platinum.webp",
  "card-amex-gold": "/cards/amex-gold.webp",
  "card-amex-green": "/cards/amex-green.webp",
  "card-amex-blue-business-plus": "/cards/amex-blue-business-plus.webp",
  "card-amex-business-gold": "/cards/amex-business-gold.webp",
  "card-amex-business-platinum": "/cards/amex-business-platinum.webp",
  "card-amex-blue-cash-preferred": "/cards/amex-blue-cash-preferred.webp",
  "card-amex-blue-cash-everyday": "/cards/amex-blue-cash-everyday.webp",
  "card-amex-delta-gold": "/cards/amex-delta-gold.webp",
  "card-amex-delta-platinum": "/cards/delta-platinum.webp",
  "card-amex-delta-reserve": "/cards/amex-delta-reserve.webp",
  "card-amex-hilton-honors": "/cards/amex-hilton-honors.webp",
  "card-amex-hilton-surpass": "/cards/hilton-surpass.webp",
  "card-amex-hilton-aspire": "/cards/amex-hilton-aspire.webp",
  "card-amex-hilton-business": "/cards/amex-hilton-business.webp",
  "card-amex-marriott-brilliant": "/cards/amex-marriott-brilliant.webp",

  // Capital One
  "card-capital-one-venture-x": "/cards/venture-x.webp",
  "card-capital-one-venture-x-business": "/cards/capital-one-venture-x-business.webp",
  "card-capital-one-venture": "/cards/capital-one-venture.webp",
  "card-capital-one-venture-one": "/cards/capital-one-venture-one.webp",
  "card-capital-one-savor": "/cards/capital-one-savor.webp",
  "card-capital-one-savorone": "/cards/capital-one-savor.webp",
  "card-capital-one-savor-one": "/cards/capital-one-savor.webp",
  "card-capital-one-savor-cash-rewards": "/cards/capital-one-savor.webp",
  "card-capital-one-quicksilver": "/cards/capital-one-quicksilver.webp",

  // Citi
  "card-citi-strata-premier": "/cards/citi-strata-premier.webp",
  "card-citi-double-cash": "/cards/citi-double-cash.webp",
  "card-citi-custom-cash": "/cards/citi-custom-cash.webp",
  "card-citi-rewards-plus": "/cards/citi-rewards-plus.webp",
  "card-citi-aa-platinum-select": "/cards/citi-aa-platinum-select.webp",
  "card-citi-aa-executive": "/cards/citi-aa-executive.webp",
  "card-citi-costco-anywhere-visa": "/cards/citi-costco-anywhere-visa.webp",
  "card-citi-costco-anywhere-visa-business": "/cards/citi-costco-anywhere-visa-business.webp",

  // Discover
  "card-discover-it": "/cards/discover-it.webp",
  "card-discover-it-cash-back": "/cards/discover-it.webp",
  "card-discover-it-miles": "/cards/discover-it-miles.webp",
  "card-discover-it-chrome": "/cards/discover-it-chrome.webp",

  // Other Issuers
  "card-bilt-mastercard": "/cards/bilt-mastercard.webp",
  "card-usbank-altitude-reserve": "/cards/usbank-altitude-reserve.webp",
  "card-usbank-altitude-connect": "/cards/usbank-altitude-connect.webp",
  "card-usbank-altitude-go": "/cards/usbank-altitude-go.webp",
  "card-usbank-cash-plus": "/cards/usbank-cash-plus.webp",
  "card-wf-autograph-journey": "/cards/wf-autograph-journey.webp",
  "card-wf-autograph": "/cards/wf-autograph.webp",
  "card-wf-active-cash": "/cards/wf-active-cash.webp",
  "card-wf-attune": "/cards/wf-attune.webp",
  "card-boa-alaska-airlines": "/cards/boa-alaska-airlines.webp",
  "card-apple-card": "/cards/apple-card.webp",
  "card-boa-atmos-summit": "/cards/boa-atmos-summit.webp",
  "card-boa-atmos-business": "/cards/boa-atmos-business.webp",
  "card-boa-customized-cash": "/cards/boa-customized-cash.webp",
  "card-boa-premium-rewards": "/cards/boa-premium-rewards.webp",
  "card-barclays-aviator-red": "/cards/barclays-aviator-red.webp",
  "card-barclays-hawaiian-airlines": "/cards/barclays-hawaiian-airlines.webp",
  "card-barclays-hawaiian-business": "/cards/barclays-hawaiian-business.webp",

  // Added Catalog Expansion (31 Cards)
  "card-chase-prime-visa": "/cards/prime-visa.webp",
  "card-usbank-amazon-business-world-elite": "/cards/amazon-business-world-elite.webp",
  "card-fnbo-amtrak-guest-rewards": "/cards/amtrak-guest-rewards.webp",
  "card-fnbo-amtrak-guest-rewards-preferred": "/cards/amtrak-guest-rewards-preferred.webp",
  "card-bilt-obsidian": "/cards/bilt-obsidian.webp",
  "card-bilt-palladium": "/cards/bilt-palladium.webp",
  "card-capital-one-spark-cash-plus": "/cards/capital-one-spark-cash-plus.webp",
  "card-capital-one-spark-2-cash": "/cards/capital-one-spark-cash-plus.webp",
  "card-capital-one-spark-cash-select": "/cards/capital-one-spark-cash-plus.webp",
  "card-capital-one-ventureone-business": "/cards/capital-one-ventureone-business.webp",
  "card-capital-one-quicksilver-one": "/cards/capital-one-quicksilver-one.webp",
  "card-chase-freedom-rise": "/cards/chase-freedom-rise.webp",
  "card-citi-aa-mileup": "/cards/citi-aa-mileup.webp",
  "card-citi-aa-globe": "/cards/citi-aa-globe.webp",
  "card-citi-aa-business": "/cards/citi-aa-business.webp",
  "card-citi-strata-elite": "/cards/citi-strata-elite.webp",
  "card-amex-delta-blue": "/cards/amex-delta-blue.webp",
  "card-amex-delta-gold-business": "/cards/amex-delta-gold-business.webp",
  "card-amex-delta-platinum-business": "/cards/amex-delta-platinum-business.webp",
  "card-amex-delta-reserve-business": "/cards/amex-delta-reserve-business.webp",
  "card-chase-ihg-traveler": "/cards/chase-ihg-traveler.webp",
  "card-chase-ihg-business": "/cards/chase-ihg-business.webp",
  "card-chase-marriott-bold": "/cards/chase-marriott-bold.webp",
  "card-chase-marriott-bountiful": "/cards/chase-marriott-bountiful.webp",
  "card-amex-marriott-bevy": "/cards/amex-marriott-bevy.webp",
  "card-amex-marriott-business": "/cards/amex-marriott-business.webp",
  "card-robinhood-gold": "/cards/robinhood-gold.webp",
  "card-chase-united-gateway": "/cards/united-gateway.webp",
  "card-chase-united-business": "/cards/united-business.webp",
  "card-chase-united-club-business": "/cards/united-club-business.webp",

  // Popular Additions (13 Cards)
  "card-chase-sapphire-reserve-business": "/cards/chase-sapphire-reserve-business.webp",
  "card-chase-ritz-carlton": "/cards/chase-ritz-carlton.webp",
  "card-chase-southwest-plus": "/cards/chase-southwest-plus.webp",
  "card-chase-southwest-performance-business": "/cards/chase-southwest-performance-business.webp",
  "card-amex-platinum-schwab": "/cards/amex-platinum-schwab.webp",
  "card-capital-one-venture-business": "/cards/capital-one-venture-business.webp",
  "card-boa-premium-rewards-elite": "/cards/boa-premium-rewards-elite.webp",
  "card-boa-unlimited-cash": "/cards/boa-unlimited-cash.webp",
  "card-barclays-jetblue-plus": "/cards/barclays-jetblue-plus.webp",
  "card-barclays-jetblue-business": "/cards/barclays-jetblue-business.webp",
  "card-usbank-smartly": "/cards/usbank-smartly.webp",
  "card-fidelity-rewards": "/cards/fidelity-rewards.webp",
  "card-paypal-cashback": "/cards/paypal-cashback.webp",
};

/**
 * Normalizes legacy `/cards/*.png` artwork paths to `.webp`.
 */
export function normalizeCardImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("/cards/") && url.toLowerCase().endsWith(".png")) {
    return `${url.slice(0, -4)}.webp`;
  }
  return url;
}

function normalizeArtworkLookupKey(raw: string): string {
  return normalizeCardNameForMatch(raw)
    .replace(/\bbofa\b/g, "boa")
    .replace(/\bwellsfargo\b/g, "wf")
    .replace(/\bsm\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[^a-z0-9]/g, "");
}

function normalizeArtworkLookupKeyWithoutIssuer(raw: string): string {
  const tokens = normalizeCardNameWithoutIssuer(raw)
    .replace(/\bsm\b/g, " ")
    .replace(/\b(?:by|from)\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  // Require at least two words for issuerless matching so generic single-word names
  // like "Gold" or "Platinum" (e.g. Mastercard Gold / Visa Platinum) never collide with Amex cards.
  if (!tokens.includes(" ")) {
    return "";
  }
  return tokens.replace(/[^a-z0-9]/g, "");
}

function registerUniqueLookupEntry(
  map: Map<string, string | null>,
  key: string,
  url: string
): void {
  if (!key || key.length < 4) return;
  const existing = map.get(key);
  if (existing === undefined) {
    map.set(key, url);
  } else if (existing !== url) {
    // Ambiguous key across distinct cards — block fallback to prevent mismatches
    map.set(key, null);
  }
}

const EXACT_NAME_ARTWORK_URLS = new Map<string, string | null>();
const ISSUERLESS_NAME_ARTWORK_URLS = new Map<string, string | null>();

for (const [cardId, url] of Object.entries(DEFAULT_CARD_IMAGE_URLS)) {
  const rawSlug = cardId.replace(/^card-/, "").replace(/-/g, " ");
  registerUniqueLookupEntry(EXACT_NAME_ARTWORK_URLS, normalizeArtworkLookupKey(rawSlug), url);
  registerUniqueLookupEntry(
    ISSUERLESS_NAME_ARTWORK_URLS,
    normalizeArtworkLookupKeyWithoutIssuer(rawSlug),
    url
  );
}

for (const [slug, cardId] of Object.entries(CARDAPI_SLUG_TO_CARD_ID)) {
  const url = DEFAULT_CARD_IMAGE_URLS[cardId];
  if (!url) continue;
  const rawSlug = slug.replace(/-/g, " ");
  registerUniqueLookupEntry(EXACT_NAME_ARTWORK_URLS, normalizeArtworkLookupKey(rawSlug), url);
  registerUniqueLookupEntry(
    ISSUERLESS_NAME_ARTWORK_URLS,
    normalizeArtworkLookupKeyWithoutIssuer(rawSlug),
    url
  );
}

/**
 * Resolves artwork image URL for a card.
 * Custom cards without an explicit `imageUrl` never fall back to catalog fuzzy matching.
 */
export function resolveCardArtworkUrl(card: {
  id?: string;
  name?: string;
  imageUrl?: string;
  isCustom?: boolean;
}): string | undefined {
  const normalizedImageUrl = normalizeCardImageUrl(card.imageUrl);
  if (
    normalizedImageUrl &&
    (normalizedImageUrl.endsWith(".webp") || normalizedImageUrl.endsWith(".png"))
  ) {
    return normalizedImageUrl;
  }

  if (card.isCustom || card.id?.startsWith("custom-")) {
    return normalizedImageUrl || undefined;
  }

  const canonicalId = resolveCanonicalCardId(undefined, card.name, card.id);
  if (canonicalId && DEFAULT_CARD_IMAGE_URLS[canonicalId]) {
    return DEFAULT_CARD_IMAGE_URLS[canonicalId];
  }

  if (card.id) {
    if (DEFAULT_CARD_IMAGE_URLS[card.id]) {
      return DEFAULT_CARD_IMAGE_URLS[card.id];
    }
    const withPrefix = card.id.startsWith("card-") ? card.id : `card-${card.id}`;
    if (DEFAULT_CARD_IMAGE_URLS[withPrefix]) {
      return DEFAULT_CARD_IMAGE_URLS[withPrefix];
    }
    if (!card.id.startsWith("cardapi-")) {
      const withoutPrefix = card.id.replace(/^card-/, "");
      if (withoutPrefix.includes("-")) {
        const suffix = `-${withoutPrefix}`;
        const matches = Object.entries(DEFAULT_CARD_IMAGE_URLS).filter(([key]) =>
          key.endsWith(suffix)
        );
        const uniqueUrls = new Set(matches.map(([, url]) => url));
        if (uniqueUrls.size === 1) {
          return matches[0][1];
        }
      }
    }
  }

  if (normalizedImageUrl) return normalizedImageUrl;

  if (card.name) {
    const exactKey = normalizeArtworkLookupKey(card.name);
    const exactMatch = exactKey ? EXACT_NAME_ARTWORK_URLS.get(exactKey) : undefined;
    if (exactMatch) {
      return exactMatch;
    }

    const issuerlessKey = normalizeArtworkLookupKeyWithoutIssuer(card.name);
    const issuerlessMatch = issuerlessKey
      ? ISSUERLESS_NAME_ARTWORK_URLS.get(issuerlessKey)
      : undefined;
    if (issuerlessMatch) {
      return issuerlessMatch;
    }
  }

  return undefined;
}
