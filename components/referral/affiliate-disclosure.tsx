import * as React from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { FTC_DISCLOSURE_FULL, FTC_DISCLOSURE_SHORT } from "@/lib/referral-constants";

interface AffiliateDisclosureProps {
  className?: string;
  variant?: "full" | "short" | "card";
  customText?: string;
}

export function AffiliateDisclosure({
  className,
  variant = "full",
  customText,
}: AffiliateDisclosureProps) {
  const fallback = variant === "short" ? FTC_DISCLOSURE_SHORT : FTC_DISCLOSURE_FULL;
  const rawText = customText || fallback || "";
  const text = typeof rawText === "string" ? rawText : String(rawText);

  if (variant === "short") {
    return (
      <div
        className={cn(
          "flex items-center gap-1.5 text-[11px] text-muted-foreground",
          className
        )}
      >
        <Info className="h-3 w-3 shrink-0 text-muted-foreground/80" />
        <span>{text}</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-lg border border-border/70 bg-muted/40 p-3 text-xs text-muted-foreground leading-relaxed",
        className
      )}
      role="note"
      aria-label="Affiliate Disclosure"
    >
      <Info className="h-4 w-4 shrink-0 text-muted-foreground mt-0.5" />
      <div>
        <span className="font-semibold text-foreground">Affiliate Disclosure:</span>{" "}
        {text.replace(/^Advertiser Disclosure:\s*/i, "")}
      </div>
    </div>
  );
}
