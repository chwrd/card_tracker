/**
 * Static constants and configuration for credit card referral links,
 * creator support links, and FTC affiliate disclosures.
 * Safe to import in both Server and Client Components.
 */

import { isSafeHttpUrl } from "./input-validation";

function safeEnvUrl(raw: string | undefined): string {
  const trimmed = raw?.trim() || "";
  return isSafeHttpUrl(trimmed) ? trimmed : "";
}

export const SUPPORT_CONFIG = {
  buyMeACoffeeUrl: safeEnvUrl(process.env.NEXT_PUBLIC_BUY_ME_A_COFFEE_URL),
  githubSponsorsUrl: safeEnvUrl(process.env.NEXT_PUBLIC_GITHUB_SPONSORS_URL),
  kofiUrl: safeEnvUrl(process.env.NEXT_PUBLIC_KOFI_URL),
  customSupportUrl: safeEnvUrl(process.env.NEXT_PUBLIC_SUPPORT_URL),
};

export const FTC_DISCLOSURE_FULL =
  "Advertiser Disclosure: When you apply and get approved through our referral links, we may receive compensation or rewards at no additional cost to you. We strive to provide honest, unbiased credit card data and break-even analytics. Thank you for supporting howcard!";

export const FTC_DISCLOSURE_SHORT =
  "Affiliate Link: We may receive compensation if you apply through this link at no additional cost to you.";

export const STORAGE_KEY_USER_REFERRALS = "howcard-user-referral-links";

// Default/built-in environment variable map
export const DEFAULT_CARD_REFERRALS: Record<string, string> = {
  "card-chase-sapphire-preferred": safeEnvUrl(process.env.NEXT_PUBLIC_REF_CSP),
  "card-chase-sapphire-reserve": safeEnvUrl(process.env.NEXT_PUBLIC_REF_CSR),
  "card-capital-one-venture-x": safeEnvUrl(process.env.NEXT_PUBLIC_REF_VX),
  "card-amex-platinum": safeEnvUrl(process.env.NEXT_PUBLIC_REF_AMEX_PLAT),
  "card-amex-gold": safeEnvUrl(process.env.NEXT_PUBLIC_REF_AMEX_GOLD),
  "card-amex-hilton-surpass": safeEnvUrl(process.env.NEXT_PUBLIC_REF_HILTON_SURPASS),
  "card-amex-delta-platinum": safeEnvUrl(process.env.NEXT_PUBLIC_REF_DELTA_PLAT),
  "card-chase-united-explorer": safeEnvUrl(process.env.NEXT_PUBLIC_REF_UNITED_EXPLORER),
  "card-bilt-mastercard": safeEnvUrl(process.env.NEXT_PUBLIC_REF_BILT),
};

export interface SupportReferralCard {
  cardId: string;
  name: string;
  issuer: "chase" | "amex" | "capital_one" | "bilt";
  network: "visa" | "mastercard" | "amex";
  annualFee: number;
  pointsCurrencyName: string;
  color: string;
  iconEmoji: string;
  highlight: string;
  placeholderUrl: string;
}

/**
 * Curated cards displayed on /support with placeholder referral URLs.
 * Live NEXT_PUBLIC_REF_* env vars or user overrides automatically take precedence.
 * Keeping placeholders separate from DEFAULT_CARD_REFERRALS prevents fake links
 * from appearing on /cards/browse or /cards/[id].
 */
export const SUPPORT_REFERRAL_CARDS: readonly SupportReferralCard[] = [
  {
    cardId: "card-chase-sapphire-preferred",
    name: "Chase Sapphire Preferred",
    issuer: "chase",
    network: "visa",
    annualFee: 95,
    pointsCurrencyName: "Ultimate Rewards",
    color: "#0A4776",
    iconEmoji: "💎",
    highlight: "Flexible starter travel card with strong transfer partners and low annual fee.",
    placeholderUrl: "https://example.com/refer/chase-sapphire-preferred",
  },
  {
    cardId: "card-chase-sapphire-reserve",
    name: "Chase Sapphire Reserve",
    issuer: "chase",
    network: "visa",
    annualFee: 795,
    pointsCurrencyName: "Ultimate Rewards",
    color: "#040A1C",
    iconEmoji: "🏆",
    highlight: "Flagship Chase travel card with lounge access and broad statement credits.",
    placeholderUrl: "https://example.com/refer/chase-sapphire-reserve",
  },
  {
    cardId: "card-chase-united-explorer",
    name: "United Explorer",
    issuer: "chase",
    network: "visa",
    annualFee: 150,
    pointsCurrencyName: "United MileagePlus",
    color: "#0E325D",
    iconEmoji: "🛫",
    highlight: "Free first checked bag, priority boarding, and two annual United Club passes.",
    placeholderUrl: "https://example.com/refer/chase-united-explorer",
  },
  {
    cardId: "card-amex-gold",
    name: "Amex Gold",
    issuer: "amex",
    network: "amex",
    annualFee: 325,
    pointsCurrencyName: "Membership Rewards",
    color: "#C8B772",
    iconEmoji: "🥇",
    highlight: "Everyday powerhouse for dining and U.S. supermarkets with monthly dining credits.",
    placeholderUrl: "https://example.com/refer/amex-gold",
  },
  {
    cardId: "card-amex-platinum",
    name: "Amex Platinum",
    issuer: "amex",
    network: "amex",
    annualFee: 895,
    pointsCurrencyName: "Membership Rewards",
    color: "#DCDEDF",
    iconEmoji: "💠",
    highlight: "Comprehensive airport lounge network, hotel perks, and annual lifestyle credits.",
    placeholderUrl: "https://example.com/refer/amex-platinum",
  },
  {
    cardId: "card-amex-hilton-surpass",
    name: "Hilton Honors Surpass",
    issuer: "amex",
    network: "amex",
    annualFee: 150,
    pointsCurrencyName: "Hilton Honors",
    color: "#19375B",
    iconEmoji: "🌟",
    highlight: "Quarterly Hilton credits, automatic Gold status, and Free Night Reward path.",
    placeholderUrl: "https://example.com/refer/amex-hilton-surpass",
  },
  {
    cardId: "card-amex-delta-platinum",
    name: "Delta SkyMiles Platinum",
    issuer: "amex",
    network: "amex",
    annualFee: 350,
    pointsCurrencyName: "Delta SkyMiles",
    color: "#A1A8AD",
    iconEmoji: "🛫",
    highlight: "Annual Companion Certificate, free first checked bag, and Delta Stays credit.",
    placeholderUrl: "https://example.com/refer/amex-delta-platinum",
  },
  {
    cardId: "card-capital-one-venture-x",
    name: "Capital One Venture X",
    issuer: "capital_one",
    network: "visa",
    annualFee: 395,
    pointsCurrencyName: "Capital One Miles",
    color: "#0F314D",
    iconEmoji: "✈️",
    highlight: "Simple 2x miles everywhere, $300 travel credit, and 10,000 anniversary miles.",
    placeholderUrl: "https://example.com/refer/capital-one-venture-x",
  },
  {
    cardId: "card-bilt-mastercard",
    name: "Bilt Blue",
    issuer: "bilt",
    network: "mastercard",
    annualFee: 0,
    pointsCurrencyName: "Bilt Points",
    color: "#111827",
    iconEmoji: "🏠",
    highlight: "No-annual-fee card earning Bilt Points on rent and everyday spending (formerly Bilt Mastercard).",
    placeholderUrl: "https://example.com/refer/bilt-blue",
  },
];

export interface SupportLinkOption {
  id: "buy-me-a-coffee" | "github-sponsors" | "kofi" | "custom";
  label: string;
  description: string;
  url: string;
  isPlaceholder: boolean;
}

export const SUPPORT_PLACEHOLDER_OPTIONS: readonly SupportLinkOption[] = [
  {
    id: "buy-me-a-coffee",
    label: "Buy Me a Coffee",
    description: "One-time or monthly tip to help cover hosting and catalog upkeep.",
    url: "https://example.com/support/buy-me-a-coffee",
    isPlaceholder: true,
  },
  {
    id: "github-sponsors",
    label: "GitHub Sponsors",
    description: "Sponsor ongoing open development, bug fixes, and data updates.",
    url: "https://example.com/support/github-sponsors",
    isPlaceholder: true,
  },
];

/**
 * Returns configured creator support options, falling back to clearly marked placeholders
 * on /support when no environment URLs are configured yet.
 */
export function getSupportPageOptions(): SupportLinkOption[] {
  const configured: SupportLinkOption[] = [];
  if (SUPPORT_CONFIG.buyMeACoffeeUrl) {
    configured.push({
      id: "buy-me-a-coffee",
      label: "Buy Me a Coffee",
      description: "One-time or monthly tip to help cover hosting and catalog upkeep.",
      url: SUPPORT_CONFIG.buyMeACoffeeUrl,
      isPlaceholder: false,
    });
  }
  if (SUPPORT_CONFIG.githubSponsorsUrl) {
    configured.push({
      id: "github-sponsors",
      label: "GitHub Sponsors",
      description: "Sponsor ongoing open development, bug fixes, and data updates.",
      url: SUPPORT_CONFIG.githubSponsorsUrl,
      isPlaceholder: false,
    });
  }
  if (SUPPORT_CONFIG.kofiUrl) {
    configured.push({
      id: "kofi",
      label: "Ko-fi",
      description: "Quick tip to support new features and reward-program tracking.",
      url: SUPPORT_CONFIG.kofiUrl,
      isPlaceholder: false,
    });
  }
  if (SUPPORT_CONFIG.customSupportUrl) {
    configured.push({
      id: "custom",
      label: "Support Project",
      description: "Direct link to support howcard development.",
      url: SUPPORT_CONFIG.customSupportUrl,
      isPlaceholder: false,
    });
  }

  return configured.length > 0 ? configured : [...SUPPORT_PLACEHOLDER_OPTIONS];
}

/**
 * Checks whether any support or donation link is configured.
 */
export function hasSupportLink(): boolean {
  return getPrimarySupportLink() !== null;
}

/**
 * Returns primary support link and label if available.
 */
export function getPrimarySupportLink(): { url: string; label: string } | null {
  if (SUPPORT_CONFIG.buyMeACoffeeUrl) {
    return { url: SUPPORT_CONFIG.buyMeACoffeeUrl, label: "Buy Me a Coffee" };
  }
  if (SUPPORT_CONFIG.githubSponsorsUrl) {
    return { url: SUPPORT_CONFIG.githubSponsorsUrl, label: "GitHub Sponsors" };
  }
  if (SUPPORT_CONFIG.kofiUrl) {
    return { url: SUPPORT_CONFIG.kofiUrl, label: "Ko-fi" };
  }
  if (SUPPORT_CONFIG.customSupportUrl) {
    return { url: SUPPORT_CONFIG.customSupportUrl, label: "Support Project" };
  }
  return null;
}
