import * as React from "react";
import { Coffee, Heart, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { SUPPORT_CONFIG } from "@/lib/referral-links";

interface SupportButtonProps {
  className?: string;
  variant?: "badge" | "button" | "minimal";
  size?: "sm" | "default";
}

export function SupportButton({
  className,
  variant = "badge",
  size = "default",
}: SupportButtonProps) {
  const primaryUrl =
    SUPPORT_CONFIG.buyMeACoffeeUrl ||
    SUPPORT_CONFIG.githubSponsorsUrl ||
    SUPPORT_CONFIG.kofiUrl ||
    SUPPORT_CONFIG.customSupportUrl;

  if (!primaryUrl) {
    return null;
  }

  const label = SUPPORT_CONFIG.buyMeACoffeeUrl
    ? "Buy Me a Coffee"
    : SUPPORT_CONFIG.githubSponsorsUrl
    ? "Sponsor on GitHub"
    : SUPPORT_CONFIG.kofiUrl
    ? "Support on Ko-fi"
    : "Support howcard";

  if (variant === "minimal") {
    return (
      <a
        href={primaryUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300 transition-colors",
          className
        )}
        title={label}
      >
        <Coffee className="h-3.5 w-3.5" />
        <span>{label}</span>
      </a>
    );
  }

  if (variant === "button") {
    return (
      <a
        href={primaryUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-lg border border-amber/35 bg-amber/12 px-3.5 py-2 text-xs font-semibold text-amber-800 shadow-xs transition-colors hover:bg-amber/20 dark:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          size === "sm" && "px-2.5 py-1 text-xs",
          className
        )}
      >
        <Coffee className="h-3.5 w-3.5 shrink-0" />
        <span>{label}</span>
        <ExternalLink className="h-3 w-3 opacity-70" />
      </a>
    );
  }

  return (
    <a
      href={primaryUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-800 hover:bg-amber-500/20 dark:text-amber-300 dark:hover:bg-amber-500/15 transition-colors",
        className
      )}
    >
      <Heart className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 fill-amber-500/20" />
      <span>Support howcard</span>
    </a>
  );
}
