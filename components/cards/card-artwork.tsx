"use client";

import * as React from "react";
import Image from "next/image";
import { cn, getCardSurfaceGradient, isLightHexColor } from "@/lib/utils";
import type { CreditCard } from "@/lib/types";

export type CardArtworkSize = "2xs" | "xs" | "sm" | "md" | "lg" | "hero";

interface CardArtworkProps {
  card: Pick<CreditCard, "name" | "color" | "iconEmoji" | "imageUrl"> & { id?: string };
  size?: CardArtworkSize;
  className?: string;
}

const DEFAULT_CARD_IMAGE_URLS: Record<string, string> = {
  "card-amex-hilton-surpass": "/cards/hilton-surpass.png",
  "card-amex-delta-platinum": "/cards/delta-platinum.png",
  "card-capital-one-venture-x": "/cards/venture-x.png",
  "card-chase-sapphire-preferred": "/cards/sapphire-preferred.png",
  "card-chase-united-explorer": "/cards/united-explorer.png",
};

const SIZE_CLASSES: Record<CardArtworkSize, string> = {
  "2xs": "w-5",
  xs: "w-9",
  sm: "w-14",
  md: "w-20",
  lg: "w-64 max-w-full",
  hero: "w-60 sm:w-72 md:w-80 max-w-full",
};

const SIZE_DIMENSIONS: Record<CardArtworkSize, { width: number; height: number }> = {
  "2xs": { width: 40, height: 25 },
  xs: { width: 72, height: 45 },
  sm: { width: 112, height: 71 },
  md: { width: 160, height: 101 },
  lg: { width: 576, height: 363 },
  hero: { width: 640, height: 404 },
};

const FALLBACK_CLASSES: Record<CardArtworkSize, string> = {
  "2xs": "text-[9px] rounded-[2px]",
  xs: "text-xs rounded-[3px]",
  sm: "text-sm rounded",
  md: "text-base rounded-md",
  lg: "text-3xl rounded-xl",
  hero: "text-4xl rounded-xl",
};

export function CardArtwork({ card, size = "sm", className }: CardArtworkProps) {
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null);
  const src = card.imageUrl || (card.id ? DEFAULT_CARD_IMAGE_URLS[card.id] : undefined);
  const showImage = Boolean(src) && failedUrl !== src;
  const dims = SIZE_DIMENSIONS[size];
  const isLight = isLightHexColor(card.color);

  if (showImage && src) {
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
          src={src}
          alt={card.name}
          width={dims.width}
          height={dims.height}
          unoptimized={src.startsWith("http")}
          onError={() => setFailedUrl(src)}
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

  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex aspect-[1.586/1] shrink-0 items-center justify-center shadow-sm select-none",
        SIZE_CLASSES[size],
        FALLBACK_CLASSES[size],
        isLight ? "text-zinc-950 ring-1 ring-black/10" : "text-white ring-1 ring-white/15",
        className
      )}
      style={{ background: getCardSurfaceGradient(card.color) }}
    >
      <span>{card.iconEmoji}</span>
    </span>
  );
}
