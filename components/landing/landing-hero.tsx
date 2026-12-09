"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  Database,
  Loader2,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  ArrowRightLeft,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardArtwork } from "@/components/cards/card-artwork";
import { useTheme } from "@/components/providers/theme-provider";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { getDefaultCards } from "@/lib/seed-data";
import { getDefaultTransferPartners } from "@/lib/transfer-catalog";
import { DEFAULT_CATALOG_CARD_COUNT, getTotalCatalogCardCount } from "@/lib/utils";
import { markHowcardVisited, useLaunchDashboard } from "@/components/landing/first-visit-gate";
import type { CardWithDetails } from "@/lib/types";

interface LandingHeroProps {
  allCardsWithDetails: CardWithDetails[];
  walletCardCount: number;
  partnerCount?: number;
  restoreDefaultWalletCards: () => Promise<void>;
}

const DEFAULT_PARTNER_COUNT = getDefaultTransferPartners().length;
const DEFAULT_HERO_CARDS = getDefaultCards().filter((c) =>
  [
    "card-amex-gold",
    "card-chase-sapphire-reserve",
    "card-capital-one-venture-x",
  ].includes(c.id)
);

export function LandingHero({
  allCardsWithDetails,
  walletCardCount,
  partnerCount,
  restoreDefaultWalletCards,
}: LandingHeroProps) {
  const isHydrated = useHydrated();
  const { resolvedTheme, setTheme } = useTheme();
  const { isLaunchingStarter, launchWithStarterWallet, launchDashboard } =
    useLaunchDashboard(restoreDefaultWalletCards);

  const isDark = isHydrated ? resolvedTheme === "dark" : true;
  const hasExistingWallet = isHydrated && walletCardCount > 0;

  const catalogCount = React.useMemo(
    () =>
      getTotalCatalogCardCount(
        allCardsWithDetails.length > 0 ? allCardsWithDetails : getDefaultCards(),
        DEFAULT_CATALOG_CARD_COUNT
      ),
    [allCardsWithDetails]
  );

  const resolvedPartnerCount =
    partnerCount && partnerCount > 0 ? partnerCount : DEFAULT_PARTNER_COUNT;

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-default bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link
              href="/landing"
              className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icon-192.png"
                alt="howcard logo"
                width={28}
                height={28}
                className="h-7 w-7 rounded-lg border border-default object-cover"
              />
              <span className="text-base font-bold tracking-tight text-foreground">
                howcard
              </span>
              <Badge
                variant="default"
                className="px-1.5 py-0 text-[10px] font-medium uppercase tracking-wider text-muted-foreground"
              >
                beta
              </Badge>
            </Link>

            <nav
              aria-label="Landing sections"
              className="hidden items-center gap-5 text-sm font-medium text-muted-foreground md:flex"
            >
              <a
                href="#features"
                className="transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                Features
              </a>
              <a
                href="#break-even"
                className="transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                Break-Even
              </a>
              <a
                href="#privacy"
                className="transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              >
                Privacy
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label={isHydrated ? (isDark ? "Switch to light theme" : "Switch to dark theme") : "Toggle theme"}
              title={isHydrated ? (isDark ? "Switch to light mode" : "Switch to dark mode") : "Toggle theme"}
              className="h-9 w-9 border-default bg-surface text-foreground hover:bg-hover"
            >
              {isHydrated ? (
                isDark ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )
              ) : (
                <Sun className="h-4 w-4 opacity-0" aria-hidden="true" />
              )}
            </Button>

            <Link
              href="/"
              onClick={() => markHowcardVisited()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-200 px-3.5 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-300 dark:border-transparent dark:bg-primary dark:text-primary-foreground dark:hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-default bg-canvas">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Private, offline-first credit card command center</span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl sm:leading-[1.1]">
                Track every statement credit.{" "}
                <span className="text-emerald-700 dark:text-emerald-400">
                  Break even on every annual fee.
                </span>
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Manage monthly, quarterly, and annual card credits, compare transfer partners
                and live bonuses, and optimize every purchase category — stored 100% locally in
                your browser with zero sign-up.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <Button
                  type="button"
                  size="lg"
                  disabled={isLaunchingStarter}
                  onClick={() => void launchWithStarterWallet()}
                  className="w-full sm:w-auto font-semibold shadow-sm"
                >
                  {isLaunchingStarter ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Loading Starter Wallet...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Load Starter Wallet &amp; Explore</span>
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={isLaunchingStarter}
                  onClick={() => launchDashboard("/")}
                  className="w-full sm:w-auto border-default bg-surface hover:bg-hover"
                >
                  {hasExistingWallet ? (
                    <>
                      <span>Open My Dashboard</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <span>Start With Empty Wallet</span>
                  )}
                </Button>
              </div>

              {/* Dynamic Trust Strip */}
              <div className="grid grid-cols-2 gap-3 pt-4 sm:grid-cols-4">
                <div className="rounded-xl border border-default bg-surface px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CreditCard className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>Catalog</span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-foreground">
                    {catalogCount}+ Cards Tracked
                  </div>
                </div>

                <div className="rounded-xl border border-default bg-surface px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ArrowRightLeft className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>Transfers</span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-foreground">
                    {resolvedPartnerCount}+ Transfer Partners
                  </div>
                </div>

                <div className="rounded-xl border border-default bg-surface px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Database className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                    <span>Storage</span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-foreground">
                    100% Local IndexedDB
                  </div>
                </div>

                <div className="rounded-xl border border-default bg-surface px-3.5 py-3">
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>Access</span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-foreground">
                    No Account Required
                  </div>
                </div>
              </div>
            </div>

            {/* Crisp Right-Side Wallet Stack Showcase */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-default bg-surface p-5 shadow-sm sm:p-6">
                <div className="flex items-center justify-between border-b border-default pb-3.5">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      Command Center Preview
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      Real Issuer Artwork &amp; Live Fee Math
                    </p>
                  </div>
                  <Badge variant="success" className="text-[11px]">
                    Offline-First
                  </Badge>
                </div>

                <div className="mt-4 space-y-3">
                  {DEFAULT_HERO_CARDS.map((card, idx) => {
                    const sampleStatus =
                      idx === 0
                        ? "112% recovered"
                        : idx === 1
                          ? "94% recovered"
                          : "100% recovered";
                    const isPositive = idx !== 1;
                    return (
                      <div
                        key={card.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-default bg-elevated/60 p-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <CardArtwork card={card} size="sm" className="shrink-0" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {card.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              ${card.annualFee}/yr annual fee
                            </p>
                          </div>
                        </div>

                        <span
                          className={
                            isPositive
                              ? "shrink-0 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400"
                              : "shrink-0 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400"
                          }
                        >
                          {sampleStatus}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl border border-default bg-subtle px-3.5 py-2.5 text-xs text-muted-foreground">
                  <span>Zero trackers. Zero bank logins.</span>
                  <a
                    href="#break-even"
                    className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    Try simulator ↓
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
