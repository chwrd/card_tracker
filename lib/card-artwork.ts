import { resolveCanonicalCardId } from "./cardapi-mapping";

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
    const withPrefix = `card-${card.id}`;
    if (DEFAULT_CARD_IMAGE_URLS[withPrefix]) {
      return DEFAULT_CARD_IMAGE_URLS[withPrefix];
    }
    const withoutPrefix = card.id.replace(/^card-/, "");
    for (const [key, url] of Object.entries(DEFAULT_CARD_IMAGE_URLS)) {
      if (key.endsWith(withoutPrefix)) {
        return url;
      }
    }
  }

  if (normalizedImageUrl) return normalizedImageUrl;

  if (card.name) {
    const norm = card.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (norm.length >= 5) {
      if (norm.includes("savor")) {
        return "/cards/capital-one-savor.webp";
      }
      if (norm.includes("discover")) {
        return "/cards/discover-it.webp";
      }
      for (const [key, url] of Object.entries(DEFAULT_CARD_IMAGE_URLS)) {
        const keyNorm = key.replace(/^card-/, "").replace(/[^a-z0-9]/g, "");
        if (norm.includes(keyNorm)) {
          return url;
        }
      }
    }
  }

  return undefined;
}
