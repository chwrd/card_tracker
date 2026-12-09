"use client";

import * as React from "react";
import Image from "next/image";
import { cn, getCardSurfaceGradient, isLightHexColor } from "@/lib/utils";
import { resolveCanonicalCardId } from "@/lib/cardapi-mapping";
import type { CreditCard } from "@/lib/types";

export type CardArtworkSize = "2xs" | "xs" | "sm" | "md" | "lg" | "hero";

interface CardArtworkProps {
  card: Pick<CreditCard, "name" | "color" | "iconEmoji"> & {
    id?: string;
    imageUrl?: string;
    issuer?: string;
    network?: string;
  };
  size?: CardArtworkSize;
  className?: string;
}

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

export const SIZE_CLASSES: Record<CardArtworkSize, string> = {
  "2xs": "w-5",
  xs: "w-9",
  sm: "w-14",
  md: "w-20",
  lg: "w-64 max-w-full",
  hero: "w-60 sm:w-72 md:w-80 max-w-full",
};

export const SIZE_DIMENSIONS: Record<CardArtworkSize, { width: number; height: number }> = {
  "2xs": { width: 40, height: 25 },
  xs: { width: 72, height: 45 },
  sm: { width: 112, height: 71 },
  md: { width: 160, height: 101 },
  lg: { width: 576, height: 363 },
  hero: { width: 640, height: 404 },
};

function normalizeCardImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("/cards/") && url.toLowerCase().endsWith(".png")) {
    return `${url.slice(0, -4)}.webp`;
  }
  return url;
}

/**
 * Resolves artwork image URL for a card with prefix and fuzzy name matching.
 */
export function getCardArtworkUrl(card: { id?: string; name?: string; imageUrl?: string }): string | undefined {
  const normalizedImageUrl = normalizeCardImageUrl(card.imageUrl);
  if (
    normalizedImageUrl &&
    (normalizedImageUrl.endsWith(".webp") || normalizedImageUrl.endsWith(".png"))
  ) {
    return normalizedImageUrl;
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
    if (norm.includes("savor")) {
      return "/cards/capital-one-savor.webp";
    }
    if (norm.includes("discover")) {
      return "/cards/discover-it.webp";
    }
    for (const [key, url] of Object.entries(DEFAULT_CARD_IMAGE_URLS)) {
      const keyNorm = key.replace(/^card-/, "").replace(/[^a-z0-9]/g, "");
      if (norm.includes(keyNorm) || keyNorm.includes(norm)) {
        return url;
      }
    }
  }

  return undefined;
}

function inferIssuer(card: { id?: string; name?: string; issuer?: string }): string {
  if (card.issuer) return card.issuer.toLowerCase();
  const text = `${card.id || ""} ${card.name || ""}`.toLowerCase();
  if (text.includes("chase")) return "chase";
  if (text.includes("amex") || text.includes("american express")) return "amex";
  if (text.includes("citi")) return "citi";
  if (text.includes("capital one") || text.includes("capitalone") || text.includes("cap1")) return "capital_one";
  if (text.includes("bilt")) return "bilt";
  if (text.includes("wells fargo") || text.includes("wf")) return "wells_fargo";
  if (text.includes("u.s. bank") || text.includes("usbank") || text.includes("us_bank")) return "us_bank";
  if (text.includes("bank of america") || text.includes("boa")) return "bank_of_america";
  if (text.includes("barclays")) return "barclays";
  if (text.includes("discover")) return "discover";
  return "generic";
}

function inferNetwork(card: { id?: string; name?: string; network?: string; issuer?: string }): "visa" | "mastercard" | "amex" | "discover" {
  if (card.network) {
    const net = card.network.toLowerCase();
    if (net.includes("mastercard")) return "mastercard";
    if (net.includes("amex") || net.includes("american express")) return "amex";
    if (net.includes("discover")) return "discover";
    if (net.includes("visa")) return "visa";
  }
  const text = `${card.id || ""} ${card.name || ""}`.toLowerCase();
  if (text.includes("discover")) return "discover";
  if (text.includes("amex") || text.includes("american express")) return "amex";
  if (
    text.includes("mastercard") ||
    text.includes("flex") ||
    text.includes("double cash") ||
    text.includes("custom cash") ||
    text.includes("savor") ||
    text.includes("quicksilver") ||
    text.includes("bilt") ||
    text.includes("attune") ||
    text.includes("aviator") ||
    text.includes("ihg")
  ) {
    return "mastercard";
  }
  return "visa";
}

function getIssuerDisplayName(issuer: string): string {
  switch (issuer) {
    case "chase":
      return "CHASE";
    case "amex":
      return "AMEX";
    case "citi":
      return "citi";
    case "capital_one":
      return "Capital One";
    case "bilt":
      return "BILT";
    case "wells_fargo":
      return "WELLS FARGO";
    case "us_bank":
      return "usbank";
    case "bank_of_america":
      return "BofA";
    case "barclays":
      return "BARCLAYS";
    case "discover":
      return "DISCOVER";
    default:
      return "";
  }
}

/**
 * High-fidelity CSS canvas card artwork fallback.
 * Emulates physical card elements (chip, contactless waves, issuer typography,
 * holographic sheen, network logo, card name) matching official issuer palettes.
 * Never renders a plain raw emoji.
 */
function CssCardCanvas({
  card,
  size,
  className,
}: {
  card: CardArtworkProps["card"];
  size: CardArtworkSize;
  className?: string;
}) {
  const isLight = isLightHexColor(card.color);
  const issuerKey = inferIssuer(card);
  const issuerName = getIssuerDisplayName(issuerKey);
  const network = inferNetwork(card);

  const isMicro = size === "2xs" || size === "xs";
  const isCompact = size === "sm" || size === "md";
  const isLarge = size === "lg" || size === "hero";

  const surfaceBg = getCardSurfaceGradient(card.color);

  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-block aspect-[1.586/1] shrink-0 select-none overflow-hidden rounded-[4px] border border-white/20 shadow-sm transition-transform",
        SIZE_CLASSES[size],
        isLarge && "rounded-xl border-white/25 shadow-lg",
        className
      )}
      style={{ background: surfaceBg }}
    >
      {/* Subtle glossy holographic sheen overlay */}
      <span
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            "linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.18) 42%, rgba(255,255,255,0.05) 50%, transparent 62%)",
        }}
      />

      {/* Ambient radial highlight */}
      <span
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 85% 15%, rgba(255,255,255,0.22), transparent 55%)",
        }}
      />

      {/* Artistic watermark of card emoji (low-opacity, never a raw plain center emoji) */}
      <span
        className={cn(
          "pointer-events-none absolute select-none font-sans leading-none",
          isMicro && "right-0.5 top-1/2 -translate-y-1/2 text-[10px] opacity-25 filter blur-[0.2px]",
          isCompact && "right-1.5 top-1/2 -translate-y-1/2 text-base opacity-20 filter blur-[0.3px]",
          isLarge && "right-5 top-1/2 -translate-y-1/2 text-6xl opacity-15 filter blur-[0.5px]"
        )}
      >
        {card.iconEmoji}
      </span>

      {/* 2XS MICRO SIZE */}
      {size === "2xs" && (
        <>
          <span className="absolute left-0.5 top-0.5 h-1 w-1.5 rounded-[0.5px] bg-amber-400 shadow-[0_0_1px_rgba(0,0,0,0.5)]" />
          <span className="absolute right-0.5 bottom-0.5 h-1 w-1.5 rounded-full bg-white/70" />
        </>
      )}

      {/* XS SIZE */}
      {size === "xs" && (
        <>
          <span className="absolute left-1 top-1 h-1.5 w-2 rounded-[1px] bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 shadow-sm" />
          <span
            className={cn(
              "absolute left-1 bottom-0.5 max-w-[22px] truncate text-[5px] font-bold uppercase tracking-tight",
              isLight ? "text-zinc-900" : "text-white"
            )}
          >
            {issuerName || card.name.slice(0, 5)}
          </span>
          <span className="absolute right-1 bottom-0.5 flex items-center">
            {network === "mastercard" ? (
              <span className="flex -space-x-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 opacity-90" />
              </span>
            ) : network === "amex" ? (
              <span className="rounded-[1px] bg-sky-500 px-0.5 text-[4px] font-extrabold text-white">AX</span>
            ) : network === "discover" ? (
              <span className="rounded-[1px] bg-orange-500 px-0.5 text-[4px] font-extrabold text-white">DISC</span>
            ) : (
              <span className="text-[5px] font-extrabold italic text-white/90">VISA</span>
            )}
          </span>
        </>
      )}

      {/* SM & MD SIZES */}
      {isCompact && (
        <>
          {/* Header Issuer Branding */}
          <span
            className={cn(
              "absolute left-1.5 top-1 font-bold tracking-wider uppercase truncate",
              size === "sm" ? "max-w-[42px] text-[6.5px]" : "max-w-[55px] text-[8px]",
              isLight ? "text-zinc-900" : "text-white/90"
            )}
          >
            {issuerName || "CARD"}
          </span>

          {/* Contactless Waves */}
          <span
            className={cn(
              "absolute right-1.5 top-1 font-mono tracking-tighter opacity-70",
              size === "sm" ? "text-[6px]" : "text-[8px]",
              isLight ? "text-zinc-800" : "text-white"
            )}
          >
            )))
          </span>

          {/* Realistic EMV Chip */}
          <span
            className={cn(
              "absolute left-1.5 rounded-[2px] bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 border border-amber-700/40 shadow-inner",
              size === "sm" ? "top-3.5 h-2.5 w-3" : "top-4 h-3.5 w-4.5"
            )}
          />

          {/* Card Name */}
          <span
            className={cn(
              "absolute left-1.5 font-semibold truncate",
              size === "sm" ? "bottom-1 max-w-[34px] text-[6px]" : "bottom-1.5 max-w-[48px] text-[7.5px]",
              isLight ? "text-zinc-950" : "text-white"
            )}
          >
            {card.name}
          </span>

          {/* Network Badge */}
          <span className="absolute right-1.5 bottom-1 flex items-center">
            {network === "mastercard" ? (
              <span className="flex -space-x-1">
                <span className={cn("rounded-full bg-red-600", size === "sm" ? "h-2 w-2" : "h-2.5 w-2.5")} />
                <span className={cn("rounded-full bg-amber-400 opacity-90", size === "sm" ? "h-2 w-2" : "h-2.5 w-2.5")} />
              </span>
            ) : network === "amex" ? (
              <span className={cn("rounded-[2px] bg-sky-600 font-black text-white px-0.5", size === "sm" ? "text-[5px]" : "text-[6.5px]")}>
                AMEX
              </span>
            ) : network === "discover" ? (
              <span className={cn("rounded-[2px] bg-orange-600 font-black text-white px-0.5", size === "sm" ? "text-[5px]" : "text-[6.5px]")}>
                DISC
              </span>
            ) : (
              <span className={cn("font-black italic tracking-tight text-white drop-shadow-sm", size === "sm" ? "text-[6px]" : "text-[7.5px]")}>
                VISA
              </span>
            )}
          </span>
        </>
      )}

      {/* LG & HERO SIZES */}
      {isLarge && (
        <div className="absolute inset-0 flex flex-col justify-between p-4 sm:p-5">
          {/* Top Row: Issuer & Contactless */}
          <div className="flex items-center justify-between">
            <span
              className={cn(
                "text-xs sm:text-sm font-black tracking-widest uppercase",
                isLight ? "text-zinc-950" : "text-white"
              )}
            >
              {issuerName || "REWARDS CARD"}
            </span>
            <div className="flex items-center space-x-2">
              <span className={cn("font-mono text-sm opacity-70", isLight ? "text-zinc-900" : "text-white")}>
                )))
              </span>
            </div>
          </div>

          {/* Middle Row: EMV Chip & Accents */}
          <div className="flex items-center space-x-3 my-auto">
            <div className="relative h-8 w-11 sm:h-9 sm:w-12 rounded-[5px] bg-gradient-to-br from-amber-200 via-amber-300 to-amber-500 border border-amber-600/50 shadow-inner flex items-center justify-center">
              <div className="h-full w-full border-t border-b border-amber-800/20 my-auto opacity-70" />
              <div className="absolute inset-y-0 w-3 border-l border-r border-amber-800/20 opacity-70" />
            </div>
            <span className={cn("text-[10px] sm:text-xs tracking-widest font-mono opacity-65", isLight ? "text-zinc-800" : "text-white")}>
              ••••  ••••  ••••  8829
            </span>
          </div>

          {/* Bottom Row: Card Name & Network */}
          <div className="flex items-end justify-between">
            <div>
              <div className={cn("text-xs sm:text-sm font-bold tracking-wide drop-shadow-sm truncate max-w-[170px] sm:max-w-[220px]", isLight ? "text-zinc-950" : "text-white")}>
                {card.name}
              </div>
              <div className={cn("text-[9px] sm:text-[10px] font-mono tracking-wider opacity-60", isLight ? "text-zinc-800" : "text-white")}>
                MEMBER SINCE 24
              </div>
            </div>

            <div className="shrink-0">
              {network === "mastercard" ? (
                <div className="flex -space-x-2">
                  <div className="h-6 w-6 sm:h-7 sm:w-7 rounded-full bg-red-600 shadow-sm" />
                  <div className="h-6 w-6 sm:h-7 sm:w-7 rounded-full bg-amber-400 opacity-90 shadow-sm" />
                </div>
              ) : network === "amex" ? (
                <div className="rounded bg-sky-600 px-2 py-0.5 text-xs font-black tracking-wider text-white shadow-sm">
                  AMEX
                </div>
              ) : network === "discover" ? (
                <div className="rounded bg-orange-600 px-2 py-0.5 text-xs font-black tracking-wider text-white shadow-sm">
                  DISCOVER
                </div>
              ) : (
                <div className="text-base sm:text-lg font-black italic tracking-wider text-white drop-shadow">
                  VISA
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </span>
  );
}

export function CardArtwork({ card, size = "sm", className }: CardArtworkProps) {
  const [failedUrls, setFailedUrls] = React.useState<Set<string>>(() => new Set());

  // Multi-tier source resolution:
  // 1. Direct card.imageUrl (if valid and not failed)
  // 2. Default registered image from DEFAULT_CARD_IMAGE_URLS (by id or fuzzy name)
  const normalizedDirectUrl = normalizeCardImageUrl(card.imageUrl);
  const defaultUrl = getCardArtworkUrl({ id: card.id, name: card.name });

  let activeSrc: string | undefined = undefined;
  if (normalizedDirectUrl && !failedUrls.has(normalizedDirectUrl)) {
    activeSrc = normalizedDirectUrl;
  } else if (defaultUrl && !failedUrls.has(defaultUrl)) {
    activeSrc = defaultUrl;
  }

  const showImage = Boolean(activeSrc);
  const dims = SIZE_DIMENSIONS[size];

  if (showImage && activeSrc) {
    const isLarge = size === "lg" || size === "hero";
    return (
      <span
        className={cn(
          "relative inline-block aspect-[1.586/1] shrink-0 select-none",
          SIZE_CLASSES[size],
          className
        )}
      >
        <Image
          src={activeSrc}
          alt={card.name}
          width={dims.width}
          height={dims.height}
          // Enable unoptimized to natively handle webp, avif, jpg, png, svg without sharp latency or domain blocks
          unoptimized={true}
          onError={() => {
            if (activeSrc) {
              setFailedUrls((prev) => new Set(prev).add(activeSrc));
            }
          }}
          className={cn(
            "h-full w-full object-contain",
            isLarge
              ? "drop-shadow-[0_10px_20px_rgba(0,0,0,0.42)]"
              : "drop-shadow-[0_2px_4px_rgba(0,0,0,0.22)]"
          )}
        />
      </span>
    );
  }

  // Beautiful fallback CSS canvas card artwork matching official issuer palettes
  return <CssCardCanvas card={card} size={size} className={className} />;
}
