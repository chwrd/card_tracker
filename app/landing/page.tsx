"use client";

import * as React from "react";
import Link from "next/link";
import { LandingHero } from "@/components/landing/landing-hero";
import { LandingPreview } from "@/components/landing/landing-preview";
import { LandingFeatures } from "@/components/landing/landing-features";
import { markHowcardVisited } from "@/components/landing/first-visit-gate";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";

export default function LandingPage() {
  const isHydrated = useHydrated();
  const {
    allCardsWithDetails,
    walletCards,
    transferPartners,
    restoreDefaultWalletCards,
  } = useTrackerData();

  const walletCardCount = isHydrated ? walletCards.length : 0;

  return (
    <div className="min-h-[100dvh] bg-canvas text-foreground">
      <LandingHero
        allCardsWithDetails={allCardsWithDetails}
        walletCardCount={walletCardCount}
        partnerCount={transferPartners.length}
        restoreDefaultWalletCards={restoreDefaultWalletCards}
      />

      <LandingPreview />

      <LandingFeatures
        partnerCount={transferPartners.length}
        walletCardCount={walletCardCount}
        restoreDefaultWalletCards={restoreDefaultWalletCards}
      />

      <footer className="border-t border-default bg-sidebar/50 pt-8 pb-[calc(2rem+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-foreground">howcard</span>
            <span>·</span>
            <span>Private, offline-first credit card &amp; rewards tracker</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <Link
              href="/about"
              onClick={() => markHowcardVisited()}
              className="transition-colors hover:text-foreground"
            >
              About
            </Link>
            <Link
              href="/support"
              onClick={() => markHowcardVisited()}
              className="transition-colors hover:text-foreground"
            >
              Support
            </Link>
            <Link
              href="/cards/browse"
              onClick={() => markHowcardVisited()}
              className="transition-colors hover:text-foreground"
            >
              Card Catalog
            </Link>
            <Link
              href="/settings"
              onClick={() => markHowcardVisited()}
              className="transition-colors hover:text-foreground"
            >
              Settings &amp; Backup
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
