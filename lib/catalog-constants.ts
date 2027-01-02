/**
 * Lightweight catalog constants and curated counts that can be imported
 * by client components without bundling `lib/seed-data.ts` or `lib/card-changes-data.ts`.
 */

export const TARGET_CARD_IDS = [
  'card-chase-sapphire-preferred',
  'card-amex-gold',
  'card-capital-one-venture-x',
  'card-chase-united-explorer',
  'card-chase-world-of-hyatt',
] as const;

export const TARGET_CARD_ID_SET = new Set<string>(TARGET_CARD_IDS);

export const CURATED_CATALOG_CARD_COUNT = 112;
export const DEFAULT_CATALOG_CARD_COUNT = 447;
export const ECOSYSTEM_COUNT = 12;
export const TRANSFER_PARTNER_COUNT = 59;
export const CREDIT_CARD_CHANGES_COUNT = 154;
