"use client";

import * as React from "react";
import Image from "next/image";
import { useTheme } from "@/components/providers/theme-provider";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { cn } from "@/lib/utils";
import type { TransferPartner } from "@/lib/types";

export type PartnerLogoSize = "sm" | "md" | "lg";

interface PartnerLogoProps {
  partner?:
    | (Pick<TransferPartner, "name" | "logoEmoji" | "logoUrl" | "darkLogoUrl"> & {
        id?: string;
      })
    | null;
  size?: PartnerLogoSize;
  fallbackEmoji?: string;
  className?: string;
  /**
   * When true (default), renders `alt=""` and `aria-hidden="true"` so screen readers
   * do not double-announce partner names next to visible text.
   */
  decorative?: boolean;
}

const DEFAULT_PARTNER_LOGO_URLS: Record<string, string> = {
  "partner-united-mileageplus": "/airlines/united.png",
  "partner-southwest-rapid-rewards": "/airlines/southwest.png",
  "partner-british-airways-avios": "/airlines/british-airways.png",
  "partner-air-france-klm-flying-blue": "/airlines/air-france-klm.png",
  "partner-singapore-krisflyer": "/airlines/singapore.png",
  "partner-virgin-atlantic-flying-club": "/airlines/virgin-atlantic.png",
  "partner-virgin-red": "/airlines/virgin-atlantic.png",
  "partner-iberia-plus": "/airlines/iberia.png",
  "partner-aer-lingus-aerclub": "/airlines/aer-lingus.png",
  "partner-jetblue-trueblue": "/airlines/jetblue.png",
  "partner-emirates-skywards": "/airlines/emirates.png",
  "partner-air-canada-aeroplan": "/airlines/air-canada.png",
  "partner-delta-skymiles": "/airlines/delta.png",
  "partner-ana-mileage-club": "/airlines/ana.png",
  "partner-cathay-pacific-asia-miles": "/airlines/cathay-pacific.png",
  "partner-etihad-guest": "/airlines/etihad.png",
  "partner-avianca-lifemiles": "/airlines/avianca.png",
  "partner-qantas-frequent-flyer": "/airlines/qantas.png",
  "partner-hawaiian-airlines-hawaiianmiles": "/airlines/hawaiian.png",
  "partner-el-al-matmid-club": "/airlines/el-al.png",
  "partner-turkish-airlines-miles-smiles": "/airlines/turkish.png",
  "partner-thai-airways-royal-orchid-plus": "/airlines/thai.png",
  "partner-eva-air-infinity-mileagelands": "/airlines/eva-air.png",
  "partner-qatar-airways-privilege-club": "/airlines/qatar.png",
  "partner-finnair-plus": "/airlines/finnair.png",
  "partner-tap-miles-go": "/airlines/tap.png",
  "partner-alaska-airlines-mileage-plan": "/airlines/alaska.png",
  "partner-american-airlines-aadvantage": "/airlines/american.png",
  "partner-aeromexico-rewards": "/airlines/aeromexico.png",
  "partner-jal-mileage-bank": "/airlines/jal.png",
  "partner-copa-connectmiles": "/airlines/copa.png",
  "partner-air-india-maharaja-club": "/airlines/air-india.png",
  "partner-ethiopian-shebamiles": "/airlines/ethiopian.png",
  "partner-frontier-miles": "/airlines/frontier.png",
  "partner-hainan-fortune-wings": "/airlines/hainan.png",
  "partner-lufthansa-miles-and-more": "/airlines/lufthansa.png",
  "partner-sas-eurobonus": "/airlines/sas.png",
  "partner-spirit-free-spirit": "/airlines/spirit.png",
  "partner-vietnam-airlines-lotusmiles": "/airlines/vietnam.png",
  "partner-aegean-miles-plus-bonus": "/airlines/aegean.png",
  "partner-air-china-phoenixmiles": "/airlines/air-china.png",
  "partner-air-new-zealand-airpoints": "/airlines/air-new-zealand.png",
  "partner-asiana-club": "/airlines/asiana.png",
  "partner-china-southern-sky-pearl": "/airlines/china-southern.png",
  "partner-latam-pass": "/airlines/latam.png",
  "partner-oman-air-sindbad": "/airlines/oman-air.png",
  "partner-saudia-alfursan": "/airlines/saudia.png",
  "partner-virgin-australia-velocity": "/airlines/virgin-australia.png",
  "partner-vueling-club": "/airlines/vueling.png",
  "partner-world-of-hyatt": "/hotels/hyatt.png",
  "partner-marriott-bonvoy": "/hotels/marriott.png",
  "partner-ihg-one-rewards": "/hotels/ihg.png",
  "partner-hilton-honors": "/hotels/hilton.png",
  "partner-wyndham-rewards": "/hotels/wyndham.png",
  "partner-choice-privileges": "/hotels/choice.png",
  "partner-accor-live-limitless": "/hotels/accor.png",
  "partner-i-prefer-hotel-rewards": "/hotels/i-prefer.png",
  "partner-leaders-club": "/hotels/leaders-club.png",
  "partner-amtrak-guest-rewards": "/rail/amtrak.png",
};

const DEFAULT_PARTNER_DARK_LOGO_URLS: Record<string, string> = {
  "partner-united-mileageplus": "/airlines/dark/united.png",
  "partner-southwest-rapid-rewards": "/airlines/dark/southwest.png",
  "partner-british-airways-avios": "/airlines/dark/british-airways.png",
  "partner-air-france-klm-flying-blue": "/airlines/dark/air-france-klm.png",
  "partner-singapore-krisflyer": "/airlines/dark/singapore.png",
  "partner-virgin-atlantic-flying-club": "/airlines/dark/virgin-atlantic.png",
  "partner-virgin-red": "/airlines/dark/virgin-atlantic.png",
  "partner-iberia-plus": "/airlines/dark/iberia.png",
  "partner-aer-lingus-aerclub": "/airlines/dark/aer-lingus.png",
  "partner-jetblue-trueblue": "/airlines/dark/jetblue.png",
  "partner-emirates-skywards": "/airlines/dark/emirates.png",
  "partner-air-canada-aeroplan": "/airlines/dark/air-canada.png",
  "partner-delta-skymiles": "/airlines/dark/delta.png",
  "partner-ana-mileage-club": "/airlines/dark/ana.png",
  "partner-cathay-pacific-asia-miles": "/airlines/dark/cathay-pacific.png",
  "partner-etihad-guest": "/airlines/dark/etihad.png",
  "partner-avianca-lifemiles": "/airlines/dark/avianca.png",
  "partner-qantas-frequent-flyer": "/airlines/dark/qantas.png",
  "partner-hawaiian-airlines-hawaiianmiles": "/airlines/dark/hawaiian.png",
  "partner-el-al-matmid-club": "/airlines/dark/el-al.png",
  "partner-turkish-airlines-miles-smiles": "/airlines/dark/turkish.png",
  "partner-thai-airways-royal-orchid-plus": "/airlines/dark/thai.png",
  "partner-eva-air-infinity-mileagelands": "/airlines/dark/eva-air.png",
  "partner-qatar-airways-privilege-club": "/airlines/dark/qatar.png",
  "partner-finnair-plus": "/airlines/dark/finnair.png",
  "partner-tap-miles-go": "/airlines/dark/tap.png",
  "partner-alaska-airlines-mileage-plan": "/airlines/dark/alaska.png",
  "partner-american-airlines-aadvantage": "/airlines/dark/american.png",
  "partner-aeromexico-rewards": "/airlines/dark/aeromexico.png",
  "partner-jal-mileage-bank": "/airlines/dark/jal.png",
  "partner-copa-connectmiles": "/airlines/dark/copa.png",
  "partner-air-india-maharaja-club": "/airlines/dark/air-india.png",
  "partner-ethiopian-shebamiles": "/airlines/dark/ethiopian.png",
  "partner-frontier-miles": "/airlines/dark/frontier.png",
  "partner-hainan-fortune-wings": "/airlines/dark/hainan.png",
  "partner-lufthansa-miles-and-more": "/airlines/dark/lufthansa.png",
  "partner-sas-eurobonus": "/airlines/dark/sas.png",
  "partner-spirit-free-spirit": "/airlines/dark/spirit.png",
  "partner-vietnam-airlines-lotusmiles": "/airlines/dark/vietnam.png",
  "partner-aegean-miles-plus-bonus": "/airlines/dark/aegean.png",
  "partner-air-china-phoenixmiles": "/airlines/dark/air-china.png",
  "partner-air-new-zealand-airpoints": "/airlines/dark/air-new-zealand.png",
  "partner-asiana-club": "/airlines/dark/asiana.png",
  "partner-china-southern-sky-pearl": "/airlines/dark/china-southern.png",
  "partner-latam-pass": "/airlines/dark/latam.png",
  "partner-oman-air-sindbad": "/airlines/dark/oman-air.png",
  "partner-saudia-alfursan": "/airlines/dark/saudia.png",
  "partner-virgin-australia-velocity": "/airlines/dark/virgin-australia.png",
  "partner-vueling-club": "/airlines/dark/vueling.png",
  "partner-world-of-hyatt": "/hotels/dark/hyatt.png",
  "partner-marriott-bonvoy": "/hotels/dark/marriott.png",
  "partner-ihg-one-rewards": "/hotels/dark/ihg.png",
  "partner-hilton-honors": "/hotels/dark/hilton.png",
  "partner-wyndham-rewards": "/hotels/dark/wyndham.png",
  "partner-choice-privileges": "/hotels/dark/choice.png",
  "partner-accor-live-limitless": "/hotels/dark/accor.png",
  "partner-i-prefer-hotel-rewards": "/hotels/dark/i-prefer.png",
  "partner-leaders-club": "/hotels/dark/leaders-club.png",
  "partner-amtrak-guest-rewards": "/rail/dark/amtrak.png",
};

const CONTAINER_CLASSES: Record<PartnerLogoSize, string> = {
  sm: "h-6 w-6 rounded-md p-0.5 text-sm",
  md: "h-8 w-8 rounded-lg p-1 text-lg",
  lg: "h-9 w-9 rounded-lg p-1 text-2xl",
};

const IMAGE_DIMENSIONS: Record<PartnerLogoSize, number> = {
  sm: 40,
  md: 56,
  lg: 64,
};

export function PartnerLogo({
  partner,
  size = "md",
  fallbackEmoji = "✈️",
  className,
  decorative = true,
}: PartnerLogoProps) {
  const { resolvedTheme } = useTheme();
  const isHydrated = useHydrated();
  const isDarkTheme = isHydrated && resolvedTheme === "dark";
  const [failedUrls, setFailedUrls] = React.useState<Record<string, boolean>>({});
  const markFailed = React.useCallback((url: string) => {
    setFailedUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  }, []);

  const lightSrc =
    partner?.logoUrl || (partner?.id ? DEFAULT_PARTNER_LOGO_URLS[partner.id] : undefined);
  const rawDarkSrc =
    partner?.darkLogoUrl ||
    (partner?.id ? DEFAULT_PARTNER_DARK_LOGO_URLS[partner.id] : undefined);
  const darkSrc = rawDarkSrc && rawDarkSrc !== lightSrc ? rawDarkSrc : undefined;

  const showLight = Boolean(lightSrc) && !failedUrls[lightSrc!];
  const showDark = Boolean(darkSrc) && !failedUrls[darkSrc!];

  // In dark mode, prefer darkSrc inside a dark-friendly backing plate;
  // fall back to lightSrc (with its light backing plate) if darkSrc is missing or errored.
  const usingDarkLogo = isDarkTheme && showDark;
  const activeSrc = usingDarkLogo ? darkSrc : showLight ? lightSrc : showDark ? darkSrc : undefined;
  const usingDarkOnlyFallback = !isDarkTheme && !showLight && showDark;
  const dim = IMAGE_DIMENSIONS[size];
  const alt = decorative ? "" : (partner?.name ?? "Transfer partner logo");

  if (activeSrc) {
    return (
      <span
        aria-hidden={decorative ? "true" : undefined}
        className={cn(
          "inline-flex shrink-0 items-center justify-center overflow-hidden shadow-xs select-none",
          usingDarkLogo
            ? "border border-white/10 bg-white/5"
            : usingDarkOnlyFallback
              ? "border border-black/10 bg-zinc-900 dark:border-white/15 dark:bg-zinc-900"
              : "border border-black/10 bg-white/95 dark:border-white/10 dark:bg-zinc-100/95",
          CONTAINER_CLASSES[size],
          className
        )}
      >
        <Image
          src={activeSrc}
          alt={alt}
          width={dim}
          height={dim}
          unoptimized
          onError={() => markFailed(activeSrc)}
          className="h-full w-full object-contain"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center leading-none select-none",
        CONTAINER_CLASSES[size],
        className
      )}
    >
      {partner?.logoEmoji || fallbackEmoji}
    </span>
  );
}
