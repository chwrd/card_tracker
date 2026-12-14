"use client";

import * as React from "react";
import Image from "next/image";
import { cn, getCardSurfaceGradient, isLightHexColor } from "@/lib/utils";
import { sanitizeHexColor } from "@/lib/input-validation";
import {
  DEFAULT_CARD_IMAGE_URLS,
  normalizeCardImageUrl,
  resolveCardArtworkUrl,
} from "@/lib/card-artwork";
import type { CreditCard } from "@/lib/types";

export { DEFAULT_CARD_IMAGE_URLS, normalizeCardImageUrl, resolveCardArtworkUrl };
export const getCardArtworkUrl = resolveCardArtworkUrl;

export type CardArtworkSize = "2xs" | "xs" | "sm" | "md" | "lg" | "hero";

interface CardArtworkProps {
  card: Pick<CreditCard, "name" | "color" | "iconEmoji"> & {
    id?: string;
    imageUrl?: string;
    issuer?: string;
    network?: string;
    isCustom?: boolean;
  };
  size?: CardArtworkSize;
  className?: string;
}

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
  const safeColor = sanitizeHexColor(card.color);
  const isLight = isLightHexColor(safeColor);
  const issuerKey = inferIssuer(card);
  const issuerName = getIssuerDisplayName(issuerKey);
  const network = inferNetwork(card);

  const isMicro = size === "2xs" || size === "xs";
  const isCompact = size === "sm" || size === "md";
  const isLarge = size === "lg" || size === "hero";

  const surfaceBg = getCardSurfaceGradient(safeColor);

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
  const defaultUrl = resolveCardArtworkUrl({
    id: card.id,
    name: card.name,
    isCustom: card.isCustom,
  });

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
