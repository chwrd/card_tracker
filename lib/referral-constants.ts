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

/**
 * Checks whether any support or donation link is configured.
 */
export function hasSupportLink(): boolean {
  return Boolean(
    SUPPORT_CONFIG.buyMeACoffeeUrl ||
      SUPPORT_CONFIG.githubSponsorsUrl ||
      SUPPORT_CONFIG.kofiUrl ||
      SUPPORT_CONFIG.customSupportUrl
  );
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
