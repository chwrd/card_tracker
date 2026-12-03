"use client";

import * as React from "react";
import Image from "next/image";
import { Coins, CreditCard } from "lucide-react";
import { cn } from "@/lib/utils";

interface IssuerLogoProps {
  ecosystemId?: string;
  issuer?: string;
  size?: "sm" | "md";
  className?: string;
}

const ISSUER_LOGO_MAP: Record<string, string> = {
  "chase-ur": "/issuers/chase.png",
  "amex-mr": "/issuers/amex.png",
  "citi-ty": "/issuers/citi.png",
  "capital-one": "/issuers/capital-one.png",
  bilt: "/issuers/bilt.png",
  "wells-fargo": "/issuers/wells-fargo.png",
  "us-bank": "/issuers/us-bank.png",
  "bank-of-america": "/issuers/bank-of-america.png",
  barclays: "/issuers/barclays.png",
  discover: "/issuers/discover.png",
  "marriott-bonvoy": "/hotels/marriott.png",
  rove: "/issuers/rove.png",
  brex: "/issuers/brex.png",
  ramp: "/issuers/ramp.png",
  "hsbc-us": "/issuers/hsbc.png",
};

function resolveKey(ecosystemId?: string, issuer?: string): string {
  if (ecosystemId) {
    const lower = ecosystemId.toLowerCase();
    if (ISSUER_LOGO_MAP[lower]) return lower;
  }
  const norm = (issuer ?? "").toLowerCase();
  if (norm.includes("chase")) return "chase-ur";
  if (norm.includes("amex") || norm.includes("american express")) return "amex-mr";
  if (norm.includes("citi")) return "citi-ty";
  if (norm.includes("capital one")) return "capital-one";
  if (norm.includes("bilt")) return "bilt";
  if (norm.includes("wells fargo")) return "wells-fargo";
  if (norm.includes("u.s. bank") || norm.includes("us bank")) return "us-bank";
  if (norm.includes("bank of america") || norm === "bofa") return "bank-of-america";
  if (norm.includes("barclays")) return "barclays";
  if (norm.includes("discover")) return "discover";
  if (norm.includes("marriott")) return "marriott-bonvoy";
  if (norm.includes("rove")) return "rove";
  if (norm.includes("brex")) return "brex";
  if (norm.includes("ramp")) return "ramp";
  if (norm.includes("hsbc")) return "hsbc-us";
  return "";
}

export function IssuerLogo({ ecosystemId, issuer, size = "sm", className }: IssuerLogoProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);

  const key = resolveKey(ecosystemId, issuer);
  const src = key ? ISSUER_LOGO_MAP[key] : undefined;

  const px = size === "md" ? 28 : 16;
  const containerClass =
    size === "md" ? "h-8 w-8 rounded-lg p-1" : "h-5 w-5 rounded-md p-0.5";

  if (src && failedSrc !== src) {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center overflow-hidden border border-black/10 bg-white/95 shadow-xs dark:border-white/10 dark:bg-zinc-100/95 select-none",
          containerClass,
          className
        )}
        aria-hidden="true"
      >
        <Image
          src={src}
          alt={issuer ?? key}
          width={px}
          height={px}
          unoptimized
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  const FallbackIcon = (issuer ?? "").toLowerCase() === "custom" ? CreditCard : Coins;

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center bg-muted text-muted-foreground",
        containerClass,
        className
      )}
      aria-hidden="true"
    >
      <FallbackIcon className={size === "md" ? "h-4 w-4" : "h-3 w-3"} />
    </span>
  );
}
