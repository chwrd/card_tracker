"use client";

import * as React from "react";
import { ExternalLink, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { useReferralLinks } from "@/lib/referral-links";

interface CardReferralButtonProps {
  cardId: string;
  size?: "sm" | "default" | "lg";
  className?: string;
  label?: string;
  isLightBanner?: boolean;
}

export function CardReferralButton({
  cardId,
  size = "default",
  className,
  label = "Apply with Referral",
  isLightBanner = false,
}: CardReferralButtonProps) {
  const { getCardReferralUrl } = useReferralLinks();
  const referralUrl = getCardReferralUrl(cardId);

  if (!referralUrl) {
    return null;
  }

  return (
    <a
      href={referralUrl}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isLightBanner
          ? "border border-zinc-300 bg-zinc-200 text-zinc-900 hover:bg-zinc-300"
          : "border border-default bg-elevated text-foreground hover:border-emerald/40 hover:text-emerald",
        size === "sm" && "px-2.5 py-1.5 text-xs",
        size === "default" && "px-3.5 py-2 text-xs sm:text-sm",
        size === "lg" && "px-4 py-2.5 text-sm",
        className
      )}
      title="Open card application with referral offer"
    >
      <Sparkles className="h-3.5 w-3.5 text-amber-400" />
      <span>{label}</span>
      <ExternalLink className="h-3.5 w-3.5 opacity-70" />
    </a>
  );
}
