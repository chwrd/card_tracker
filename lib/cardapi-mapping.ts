import type { CardIssuer, CreditCard } from "@/lib/types";

/**
 * Authoritative mapping from CardAPI slugs (and common alias variants)
 * to canonical howcard seed card IDs.
 *
 * Prevents duplicate card generation when CardAPI daily sync runs,
 * and enables deduplication of previously synced live cards.
 */
export const CARDAPI_SLUG_TO_CARD_ID: Record<string, string> = {
  // ─── Chase (17 cards) ────────────────────────────────────────────────────────
  "chase-sapphire-preferred-credit-card": "card-chase-sapphire-preferred",
  "chase-sapphire-preferred": "card-chase-sapphire-preferred",
  "chase-sapphire-reserve-credit-card": "card-chase-sapphire-reserve",
  "chase-sapphire-reserve": "card-chase-sapphire-reserve",
  "chase-freedom-flex-credit-card": "card-chase-freedom-flex",
  "chase-freedom-flex": "card-chase-freedom-flex",
  "chase-freedom-unlimited-credit-card": "card-chase-freedom-unlimited",
  "chase-freedom-unlimited": "card-chase-freedom-unlimited",
  "ink-business-preferred-credit-card": "card-chase-ink-business-preferred",
  "chase-ink-business-preferred": "card-chase-ink-business-preferred",
  "ink-business-cash-credit-card": "card-chase-ink-business-cash",
  "chase-ink-business-cash": "card-chase-ink-business-cash",
  "ink-business-unlimited-credit-card": "card-chase-ink-business-unlimited",
  "chase-ink-business-unlimited": "card-chase-ink-business-unlimited",
  "ink-business-premier-credit-card": "card-chase-ink-business-premier",
  "chase-ink-business-premier": "card-chase-ink-business-premier",
  "united-explorer-card": "card-chase-united-explorer",
  "united-quest-card": "card-chase-united-quest",
  "united-club-sm-card": "card-chase-united-club-infinite",
  "united-club-infinite-card": "card-chase-united-club-infinite",
  "world-of-hyatt-credit-card": "card-chase-world-of-hyatt",
  "world-of-hyatt-business-credit-card": "card-chase-world-of-hyatt-business",
  "ihg-one-rewards-premier-credit-card": "card-chase-ihg-premier",
  "southwest-rapid-rewards-priority-credit-card": "card-chase-southwest-priority",
  "aeroplan-card": "card-chase-aeroplan",
  "chase-aeroplan-card": "card-chase-aeroplan",
  "marriott-bonvoy-boundless-credit-card": "card-chase-marriott-boundless",

  // ─── American Express (16 cards) ───────────────────────────────────────────
  "american-express-gold-card": "card-amex-gold",
  "amex-gold-card": "card-amex-gold",
  "american-express-platinum-card": "card-amex-platinum",
  "amex-platinum-card": "card-amex-platinum",
  "american-express-green-card": "card-amex-green",
  "american-express-classic-green-card": "card-amex-green",
  "amex-green-card": "card-amex-green",
  "american-express-blue-business-plus-card": "card-amex-blue-business-plus",
  "amex-blue-business-plus": "card-amex-blue-business-plus",
  "american-express-business-gold-card": "card-amex-business-gold",
  "amex-business-gold-card": "card-amex-business-gold",
  "business-platinum-card": "card-amex-business-platinum",
  "american-express-business-platinum-card": "card-amex-business-platinum",
  "amex-business-platinum-card": "card-amex-business-platinum",
  "amex-business-platinum": "card-amex-business-platinum",
  "blue-cash-preferred-card": "card-amex-blue-cash-preferred",
  "amex-blue-cash-preferred": "card-amex-blue-cash-preferred",
  "blue-cash-everyday-card": "card-amex-blue-cash-everyday",
  "amex-blue-cash-everyday": "card-amex-blue-cash-everyday",
  "delta-skymiles-gold-card": "card-amex-delta-gold",
  "amex-delta-skymiles-gold": "card-amex-delta-gold",
  "delta-skymiles-platinum-card": "card-amex-delta-platinum",
  "amex-delta-skymiles-platinum": "card-amex-delta-platinum",
  "delta-skymiles-reserve-card": "card-amex-delta-reserve",
  "amex-delta-skymiles-reserve": "card-amex-delta-reserve",
  "hilton-honors-american-express-card": "card-amex-hilton-honors",
  "hilton-honors-card": "card-amex-hilton-honors",
  "amex-hilton-honors": "card-amex-hilton-honors",
  "hilton-honors-surpass-card": "card-amex-hilton-surpass",
  "amex-hilton-honors-surpass": "card-amex-hilton-surpass",
  "hilton-honors-aspire-card": "card-amex-hilton-aspire",
  "amex-hilton-honors-aspire": "card-amex-hilton-aspire",
  "hilton-honors-business-card": "card-amex-hilton-business",
  "hilton-honors-american-express-business-card": "card-amex-hilton-business",
  "amex-hilton-honors-business": "card-amex-hilton-business",
  "marriott-bonvoy-brilliant-card": "card-amex-marriott-brilliant",
  "amex-marriott-bonvoy-brilliant": "card-amex-marriott-brilliant",

  // ─── Citi (6 cards) ────────────────────────────────────────────────────────
  "citi-strata-premier-card": "card-citi-strata-premier",
  "citi-strata-premier": "card-citi-strata-premier",
  "citi-double-cash-credit-card": "card-citi-double-cash",
  "citi-double-cash": "card-citi-double-cash",
  "citi-custom-cash-card": "card-citi-custom-cash",
  "citi-custom-cash": "card-citi-custom-cash",
  "citi-rewards-plus-card": "card-citi-rewards-plus",
  "citi-rewards-plus": "card-citi-rewards-plus",
  "citi-strata-card": "card-citi-rewards-plus",
  "citi-strata": "card-citi-rewards-plus",
  "citi-aadvantage-platinum-select-world-elite-mastercard": "card-citi-aa-platinum-select",
  "costco-anywhere-visa-credit-card": "card-citi-costco-anywhere-visa",
  "costco-anywhere-visa-card-by-citi": "card-citi-costco-anywhere-visa",
  "citi-costco-anywhere-visa": "card-citi-costco-anywhere-visa",
  "costco-anywhere-visa-business-credit-card": "card-citi-costco-anywhere-visa-business",
  "costco-anywhere-visa-business-card": "card-citi-costco-anywhere-visa-business",
  "citi-costco-anywhere-visa-business": "card-citi-costco-anywhere-visa-business",
  "citi-aadvantage-platinum-select": "card-citi-aa-platinum-select",
  "citi-aadvantage-executive-world-elite-mastercard": "card-citi-aa-executive",
  "citi-aadvantage-executive": "card-citi-aa-executive",

  // ─── Capital One (6 cards) ─────────────────────────────────────────────────
  "capital-one-venture-x": "card-capital-one-venture-x",
  "venture-x": "card-capital-one-venture-x",
  "capital-one-venture-x-business-card": "card-capital-one-venture-x-business",
  "venture-x-business": "card-capital-one-venture-x-business",
  "venture-rewards-from-capital-one": "card-capital-one-venture",
  "capital-one-venture": "card-capital-one-venture",
  "capital-one-venture-one-credit-card": "card-capital-one-venture-one",
  "capital-one-venture-one": "card-capital-one-venture-one",
  "savor-rewards-from-capital-one": "card-capital-one-savor",
  "capital-one-savor": "card-capital-one-savor",
  "capital-one-savor-cash-rewards": "card-capital-one-savor",
  "quicksilver-cash-back-rewards-card": "card-capital-one-quicksilver",
  "capital-one-quicksilver": "card-capital-one-quicksilver",

  // ─── Bilt (1 card) ─────────────────────────────────────────────────────────
  "bilt-mastercard": "card-bilt-mastercard",
  "bilt-world-elite-mastercard": "card-bilt-mastercard",
  "bilt-blue": "card-bilt-mastercard",
  "bilt-blue-card": "card-bilt-mastercard",

  // ─── U.S. Bank (4 cards) ───────────────────────────────────────────────────
  "us-bank-altitude-reserve-visa-infinite-card": "card-usbank-altitude-reserve",
  "us-bank-altitude-reserve": "card-usbank-altitude-reserve",
  "us-bank-altitude-connect-visa-signature-card": "card-usbank-altitude-connect",
  "us-bank-altitude-connect": "card-usbank-altitude-connect",
  "us-bank-altitude-go-visa-signature-card": "card-usbank-altitude-go",
  "us-bank-altitude-go": "card-usbank-altitude-go",
  "us-bank-cash-visa-signature-card": "card-usbank-cash-plus",
  "us-bank-cash-plus": "card-usbank-cash-plus",

  // ─── Wells Fargo (4 cards) ─────────────────────────────────────────────────
  "wells-fargo-autograph-journey-visa-credit-card": "card-wf-autograph-journey",
  "wells-fargo-autograph-journey": "card-wf-autograph-journey",
  "wells-fargo-autograph-card": "card-wf-autograph",
  "wells-fargo-autograph": "card-wf-autograph",
  "wells-fargo-active-cash-credit-card": "card-wf-active-cash",
  "wells-fargo-active-cash": "card-wf-active-cash",
  "wells-fargo-attune-card": "card-wf-attune",
  "wells-fargo-attune": "card-wf-attune",

  // ─── Bank of America (5 cards) ─────────────────────────────────────────────
  "alaska-airlines-visa-signature-credit-card": "card-boa-alaska-airlines",
  "atmos-rewards-ascent-visa-signature": "card-boa-alaska-airlines",
  "bank-of-america-alaska-airlines": "card-boa-alaska-airlines",
  "atmos-rewards-summit-visa-infinite-credit-card": "card-boa-atmos-summit",
  "atmos-rewards-summit-visa-infinite": "card-boa-atmos-summit",
  "atmos-rewards-summit": "card-boa-atmos-summit",
  "atmos-rewards-visa-signature-business-card": "card-boa-atmos-business",
  "atmos-rewards-visa-business": "card-boa-atmos-business",
  "alaska-airlines-visa-business-credit-card": "card-boa-atmos-business",
  "bank-of-america-customized-cash-rewards-credit-card": "card-boa-customized-cash",
  "bank-of-america-customized-cash": "card-boa-customized-cash",
  "bank-of-america-premium-rewards-credit-card": "card-boa-premium-rewards",
  "bank-of-america-premium-rewards": "card-boa-premium-rewards",

  // ─── Barclays (3 cards) ────────────────────────────────────────────────────
  "aadvantage-aviator-red-world-elite-mastercard": "card-barclays-aviator-red",
  "barclays-aadvantage-aviator-red": "card-barclays-aviator-red",
  "hawaiian-airlines-world-elite-mastercard": "card-barclays-hawaiian-airlines",
  "barclays-hawaiian-airlines-world-elite-mastercard": "card-barclays-hawaiian-airlines",
  "hawaiian-airlines-business-mastercard": "card-barclays-hawaiian-business",
  "hawaiian-airlines-world-elite-business-mastercard": "card-barclays-hawaiian-business",

  // ─── Discover (3 cards) ────────────────────────────────────────────────────
  "discover-it-cash-back": "card-discover-it-cash-back",
  "discover-it-cash-back-card": "card-discover-it-cash-back",
  "discover-it-cash-back-credit-card": "card-discover-it-cash-back",
  "discover-it": "card-discover-it-cash-back",
  "nhl-discover-it-credit-card": "card-discover-it-cash-back",
  "discover-it-student-cash-back-card": "card-discover-it-cash-back",
  "discover-it-miles": "card-discover-it-miles",
  "discover-it-miles-card": "card-discover-it-miles",
  "discover-it-chrome": "card-discover-it-chrome",
  "discover-it-chrome-card": "card-discover-it-chrome",
  "discover-it-chrome-gas-restaurant-credit-card": "card-discover-it-chrome",
  "discover-it-student-chrome-credit-card": "card-discover-it-chrome",
  "discover-it-secured-credit-card": "card-discover-it-chrome",

  // ─── Apple / Other (1 card) ────────────────────────────────────────────────
  "apple-card": "card-apple-card",
};

/**
 * Primary canonical CardAPI slug for each curated seed card.
 */
export const CANONICAL_CARD_ID_TO_SLUG: Record<string, string> = {
  // Chase
  "card-chase-sapphire-preferred": "chase-sapphire-preferred-credit-card",
  "card-chase-sapphire-reserve": "chase-sapphire-reserve-credit-card",
  "card-chase-freedom-flex": "chase-freedom-flex-credit-card",
  "card-chase-freedom-unlimited": "chase-freedom-unlimited-credit-card",
  "card-chase-ink-business-preferred": "ink-business-preferred-credit-card",
  "card-chase-ink-business-cash": "ink-business-cash-credit-card",
  "card-chase-ink-business-unlimited": "ink-business-unlimited-credit-card",
  "card-chase-ink-business-premier": "ink-business-premier-credit-card",
  "card-chase-united-explorer": "united-explorer-card",
  "card-chase-united-quest": "united-quest-card",
  "card-chase-united-club-infinite": "united-club-sm-card",
  "card-chase-world-of-hyatt": "world-of-hyatt-credit-card",
  "card-chase-world-of-hyatt-business": "world-of-hyatt-business-credit-card",
  "card-chase-ihg-premier": "ihg-one-rewards-premier-credit-card",
  "card-chase-southwest-priority": "southwest-rapid-rewards-priority-credit-card",
  "card-chase-aeroplan": "aeroplan-card",
  "card-chase-marriott-boundless": "marriott-bonvoy-boundless-credit-card",

  // Amex
  "card-amex-gold": "american-express-gold-card",
  "card-amex-platinum": "american-express-platinum-card",
  "card-amex-green": "american-express-green-card",
  "card-amex-blue-business-plus": "american-express-blue-business-plus-card",
  "card-amex-business-gold": "american-express-business-gold-card",
  "card-amex-business-platinum": "business-platinum-card",
  "card-amex-blue-cash-preferred": "blue-cash-preferred-card",
  "card-amex-blue-cash-everyday": "blue-cash-everyday-card",
  "card-amex-delta-gold": "delta-skymiles-gold-card",
  "card-amex-delta-platinum": "delta-skymiles-platinum-card",
  "card-amex-delta-reserve": "delta-skymiles-reserve-card",
  "card-amex-hilton-honors": "hilton-honors-american-express-card",
  "card-amex-hilton-surpass": "hilton-honors-surpass-card",
  "card-amex-hilton-aspire": "hilton-honors-aspire-card",
  "card-amex-hilton-business": "hilton-honors-business-card",
  "card-amex-marriott-brilliant": "marriott-bonvoy-brilliant-card",

  // Citi
  "card-citi-strata-premier": "citi-strata-premier-card",
  "card-citi-double-cash": "citi-double-cash-credit-card",
  "card-citi-custom-cash": "citi-custom-cash-card",
  "card-citi-rewards-plus": "citi-rewards-plus-card",
  "card-citi-aa-platinum-select": "citi-aadvantage-platinum-select-world-elite-mastercard",
  "card-citi-aa-executive": "citi-aadvantage-executive-world-elite-mastercard",
  "card-citi-costco-anywhere-visa": "costco-anywhere-visa-credit-card",
  "card-citi-costco-anywhere-visa-business": "costco-anywhere-visa-business-credit-card",

  // Capital One
  "card-capital-one-venture-x": "capital-one-venture-x",
  "card-capital-one-venture-x-business": "capital-one-venture-x-business-card",
  "card-capital-one-venture": "venture-rewards-from-capital-one",
  "card-capital-one-venture-one": "capital-one-venture-one-credit-card",
  "card-capital-one-savor": "savor-rewards-from-capital-one",
  "card-capital-one-quicksilver": "quicksilver-cash-back-rewards-card",

  // Bilt
  "card-bilt-mastercard": "bilt-mastercard",

  // U.S. Bank
  "card-usbank-altitude-reserve": "us-bank-altitude-reserve-visa-infinite-card",
  "card-usbank-altitude-connect": "us-bank-altitude-connect-visa-signature-card",
  "card-usbank-altitude-go": "us-bank-altitude-go-visa-signature-card",
  "card-usbank-cash-plus": "us-bank-cash-visa-signature-card",

  // Wells Fargo
  "card-wf-autograph-journey": "wells-fargo-autograph-journey-visa-credit-card",
  "card-wf-autograph": "wells-fargo-autograph-card",
  "card-wf-active-cash": "wells-fargo-active-cash-credit-card",
  "card-wf-attune": "wells-fargo-attune-card",

  // Bank of America
  "card-boa-alaska-airlines": "alaska-airlines-visa-signature-credit-card",
  "card-boa-atmos-summit": "atmos-rewards-summit-visa-infinite-credit-card",
  "card-boa-atmos-business": "atmos-rewards-visa-signature-business-card",
  "card-boa-customized-cash": "bank-of-america-customized-cash-rewards-credit-card",
  "card-boa-premium-rewards": "bank-of-america-premium-rewards-credit-card",

  // Barclays
  "card-barclays-aviator-red": "aadvantage-aviator-red-world-elite-mastercard",
  "card-barclays-hawaiian-airlines": "hawaiian-airlines-world-elite-mastercard",
  "card-barclays-hawaiian-business": "hawaiian-airlines-business-mastercard",

  // Discover
  "card-discover-it-cash-back": "discover-it-cash-back",
  "card-discover-it-miles": "discover-it-miles",
  "card-discover-it-chrome": "discover-it-chrome",

  // Apple / Other
  "card-apple-card": "apple-card",
};

/**
 * All duplicate/superseded cardapi-* IDs generated by unmapped CardAPI syncs.
 * Used by DatabaseProvider to purge obsolete duplicate entries from IndexedDB.
 */
export const SUPERSEDED_CARDAPI_IDS: string[] = Array.from(
  new Set(Object.keys(CARDAPI_SLUG_TO_CARD_ID).map((slug) => `cardapi-${slug}`))
);

/**
 * Normalizes a credit card name for loose string comparison.
 * Standardizes common issuer names and strips marketing/network fluff.
 */
export function normalizeCardNameForMatch(name: string): string {
  return name
    .toLowerCase()
    .replace(/[®™℠]/g, "")
    .replace(/\bamerican express\b/g, "amex")
    .replace(/\bbank of america\b/g, "bofa")
    .replace(/\bu\.s\. bank\b/g, "usbank")
    .replace(/\bus bank\b/g, "usbank")
    .replace(/\bcapital one\b/g, "capitalone")
    .replace(/\bwells fargo\b/g, "wellsfargo")
    .replace(/\bworld elite mastercard\b/g, "")
    .replace(/\bvisa signature\b/g, "")
    .replace(/\bvisa infinite\b/g, "")
    .replace(/\bcredit card\b/g, "")
    .replace(/\bcard\b/g, "")
    .replace(/\bmastercard\b/g, "")
    .replace(/\bvisa\b/g, "")
    .replace(/\+/g, " plus ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Normalizes a card name by also removing issuer tokens to allow matching
 * cards that omit the issuer prefix (e.g. "Business Platinum" vs "Amex Business Platinum").
 */
export function normalizeCardNameWithoutIssuer(name: string): string {
  const norm = normalizeCardNameForMatch(name);
  return norm
    .replace(
      /\b(amex|chase|citi|capitalone|wellsfargo|usbank|bofa|barclays|bilt|discover)\b/g,
      ""
    )
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Resolves the canonical seed card ID for any given CardAPI candidate or database card.
 * Returns null if the card is not a known canonical card.
 */
export function resolveCanonicalCardId(
  slug?: string | null,
  name?: string | null,
  cardId?: string | null
): string | null {
  if (slug && CARDAPI_SLUG_TO_CARD_ID[slug]) {
    return CARDAPI_SLUG_TO_CARD_ID[slug];
  }
  if (cardId) {
    if (cardId.startsWith("cardapi-")) {
      const strippedSlug = cardId.replace(/^cardapi-/, "");
      if (CARDAPI_SLUG_TO_CARD_ID[strippedSlug]) {
        return CARDAPI_SLUG_TO_CARD_ID[strippedSlug];
      }
    } else if (cardId in CANONICAL_CARD_ID_TO_SLUG) {
      return cardId;
    }
  }
  if (name) {
    const norm = normalizeCardNameForMatch(name);
    const normNoIssuer = normalizeCardNameWithoutIssuer(name);
    for (const [s, cid] of Object.entries(CARDAPI_SLUG_TO_CARD_ID)) {
      if (s === norm.replace(/\s+/g, "-")) return cid;
      if (s.replace(/-/g, " ") === norm) return cid;
      if (s.replace(/-/g, " ") === normNoIssuer) return cid;
    }
  }
  return null;
}

/**
 * Finds a matching card in an existing card array using slug dictionary,
 * externalSlug, ID, and multi-tier name normalizers.
 */
export function matchCandidateToExistingCard(
  candidate: { slug?: string; name: string; id?: string; issuer?: CardIssuer },
  existingCards: CreditCard[]
): CreditCard | undefined {
  const bySlug = new Map(
    existingCards.filter((c) => c.externalSlug).map((c) => [c.externalSlug!, c])
  );
  const byId = new Map(existingCards.map((c) => [c.id, c]));
  const byNormName = new Map<string, CreditCard>();
  for (const c of existingCards) {
    const norm = normalizeCardNameForMatch(c.name);
    if (norm && !byNormName.has(norm)) byNormName.set(norm, c);
    if (c.fullName) {
      const fullNorm = normalizeCardNameForMatch(c.fullName);
      if (fullNorm && !byNormName.has(fullNorm)) byNormName.set(fullNorm, c);
    }
  }
  const byNormNoIssuer = new Map<string, CreditCard[]>();
  for (const c of existingCards) {
    const key = normalizeCardNameWithoutIssuer(c.name);
    if (!key) continue;
    const list = byNormNoIssuer.get(key);
    if (list) list.push(c);
    else byNormNoIssuer.set(key, [c]);
  }

  // 1. Direct explicit slug mapping
  if (candidate.slug) {
    const canonicalId = CARDAPI_SLUG_TO_CARD_ID[candidate.slug];
    if (canonicalId) {
      const matched = byId.get(canonicalId);
      if (matched) return matched;
    }
    const matchedBySlug = bySlug.get(candidate.slug);
    if (
      matchedBySlug &&
      (!candidate.issuer ||
        matchedBySlug.issuer === candidate.issuer ||
        matchedBySlug.id.startsWith("cardapi-"))
    ) {
      return matchedBySlug;
    }
  }

  // 2. Direct ID match
  if (candidate.id) {
    const matchedById = byId.get(candidate.id);
    if (matchedById) return matchedById;

    if (candidate.id.startsWith("cardapi-")) {
      const rawSlug = candidate.id.replace(/^cardapi-/, "");
      const canonicalId = CARDAPI_SLUG_TO_CARD_ID[rawSlug];
      if (canonicalId) {
        const matched = byId.get(canonicalId);
        if (matched) return matched;
      }
    }
  }

  // 3. Normalized full name match
  const normName = normalizeCardNameForMatch(candidate.name);
  const matchedByName = byNormName.get(normName);
  if (matchedByName) return matchedByName;

  // 4. Normalized name without issuer prefix match (scoped to same issuer when known)
  const normNoIssuer = normalizeCardNameWithoutIssuer(candidate.name);
  if (normNoIssuer && normNoIssuer.length > 3) {
    const candidatesByNoIssuer = byNormNoIssuer.get(normNoIssuer);
    if (candidatesByNoIssuer) {
      const matchedByNoIssuer = candidate.issuer
        ? candidatesByNoIssuer.find((c) => c.issuer === candidate.issuer)
        : candidatesByNoIssuer[0];
      if (matchedByNoIssuer) return matchedByNoIssuer;
    }
  }

  return undefined;
}
