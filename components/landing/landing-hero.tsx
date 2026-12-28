"use client";

import * as React from "react";
import Image from "next/image";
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
import { Card } from "@/components/ui/card";
import { CardArtwork } from "@/components/cards/card-artwork";
import { useTheme } from "@/components/providers/theme-provider";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import {
  DEFAULT_CATALOG_CARD_COUNT,
  TRANSFER_PARTNER_COUNT,
} from "@/lib/catalog-constants";
import { getTotalCatalogCardCount } from "@/lib/utils";
import { markHowcardVisited, useLaunchDashboard } from "@/components/landing/first-visit-gate";
import type { CardWithDetails, CreditCard as CreditCardType } from "@/lib/types";

interface LandingHeroProps {
  allCardsWithDetails: CardWithDetails[];
  walletCardCount: number;
  partnerCount?: number;
  restoreDefaultWalletCards: () => Promise<void>;
}

const DEFAULT_PARTNER_COUNT = TRANSFER_PARTNER_COUNT;
const DEFAULT_HERO_CARDS: CreditCardType[] = [
  {
    id: "card-amex-gold",
    name: "American Express Gold Card",
    issuer: "amex",
    network: "amex",
    pointsCurrency: "membership_rewards",
    pointsCurrencyName: "Membership Rewards",
    annualFee: 325,
    isCustom: false,
    color: "#B48B3E",
    iconEmoji: "🥇",
    imageUrl: "/cards/amex-gold.webp",
  },
  {
    id: "card-chase-sapphire-reserve",
    name: "Chase Sapphire Reserve",
    issuer: "chase",
    network: "visa",
    pointsCurrency: "ultimate_rewards",
    pointsCurrencyName: "Ultimate Rewards",
    annualFee: 795,
    isCustom: false,
    color: "#1B365D",
    iconEmoji: "💎",
    imageUrl: "/cards/chase-sapphire-reserve.webp",
  },
  {
    id: "card-capital-one-venture-x",
    name: "Capital One Venture X",
    issuer: "capital_one",
    network: "visa",
    pointsCurrency: "capital_one_miles",
    pointsCurrencyName: "Capital One Miles",
    annualFee: 395,
    isCustom: false,
    color: "#1A2937",
    iconEmoji: "✈️",
    imageUrl: "/cards/capital-one-venture-x.webp",
  },
];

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
        allCardsWithDetails,
        DEFAULT_CATALOG_CARD_COUNT
      ),
    [allCardsWithDetails]
  );

  const heroCards = React.useMemo(() => {
    if (allCardsWithDetails.length === 0) return DEFAULT_HERO_CARDS;
    const byId = new Map(allCardsWithDetails.map((c) => [c.id, c]));
    return DEFAULT_HERO_CARDS.map((fallback) => byId.get(fallback.id) ?? fallback);
  }, [allCardsWithDetails]);

  const resolvedPartnerCount =
    partnerCount && partnerCount > 0 ? partnerCount : DEFAULT_PARTNER_COUNT;

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-default bg-sidebar/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-6">
            <Link
              href="/landing"
              className="flex min-w-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-2.5"
            >
              <Image
                src="/icon-192.png"
                alt="howcard"
                width={32}
                height={32}
                className="h-8 w-8 shrink-0 rounded-lg object-cover"
                priority
                unoptimized
              />
              <span className="truncate text-base font-semibold tracking-tight text-foreground">
                howcard
              </span>
              <span className="hidden min-[425px]:inline-flex rounded-md border border-default bg-elevated px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                beta
              </span>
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

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label={isHydrated ? (isDark ? "Switch to light theme" : "Switch to dark theme") : "Toggle theme"}
              title={isHydrated ? (isDark ? "Switch to light mode" : "Switch to dark mode") : "Toggle theme"}
              className="h-11 w-11 lg:h-9 lg:w-9"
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
              className="inline-flex h-11 lg:h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-zinc-300 bg-zinc-200 px-2.5 sm:px-3 text-xs font-medium text-zinc-900 transition-colors hover:bg-zinc-300 dark:border-transparent dark:bg-primary dark:text-primary-foreground dark:hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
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
              <Badge variant="success" className="gap-1.5 px-3 py-1 text-xs font-medium">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Private, offline-first credit card command center</span>
              </Badge>

              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl sm:leading-[1.1]">
                Maximize every card.{" "}
                <span className="text-emerald-700 dark:text-emerald-300">
                  Track cash back, credits &amp; points.
                </span>
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Compare cash-back &amp; travel multipliers, track monthly and annual statement
                credits, explore transfer partners, and see if annual-fee cards pay for
                themselves — stored 100% locally in your browser with zero sign-up.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap sm:items-center">
                <Button
                  type="button"
                  size="lg"
                  disabled={isLaunchingStarter}
                  onClick={() => launchDashboard("/")}
                  className="w-full sm:w-auto"
                >
                  {hasExistingWallet ? (
                    <>
                      <span>Open Dashboard</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      <span>Start With My Cards</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={isLaunchingStarter}
                  onClick={() => void launchWithStarterWallet()}
                  className="w-full sm:w-auto"
                >
                  {isLaunchingStarter ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Loading Sample Cards...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Try 5 Sample Cards</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Crisp Right-Side Wallet Stack Showcase */}
            <div className="lg:col-span-5">
              <Card className="p-5 sm:p-6">
                <div className="flex items-center justify-between border-b border-border-subtle pb-3.5">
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
                  {heroCards.map((card, idx) => {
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
                        className="flex items-center justify-between gap-3 rounded-lg border border-default bg-elevated/50 p-3"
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

                        <Badge
                          variant={isPositive ? "success" : "warning"}
                          className="shrink-0 text-[11px]"
                        >
                          {sampleStatus}
                        </Badge>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex items-center justify-between rounded-lg border border-border-subtle bg-subtle px-3.5 py-2.5 text-xs text-muted-foreground">
                  <span>Zero trackers. Zero bank logins.</span>
                  <a
                    href="#break-even"
                    className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
                  >
                    Try simulator ↓
                  </a>
                </div>
              </Card>
            </div>
          </div>

          {/* Dynamic Trust Strip */}
          <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4 lg:mt-12 lg:gap-4">
            <Card className="px-4 py-3.5">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CreditCard className="h-3.5 w-3.5 text-emerald" />
                <span>Catalog</span>
              </div>
              <div className="mt-1 text-sm font-semibold text-foreground">
                {catalogCount}+ Cards Tracked
              </div>
            </Card>

            <Card className="px-4 py-3.5">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ArrowRightLeft className="h-3.5 w-3.5 text-emerald" />
                <span>Transfers</span>
              </div>
              <div className="mt-1 text-sm font-semibold text-foreground">
                {resolvedPartnerCount}+ Transfer Partners
              </div>
            </Card>

            <Card className="px-4 py-3.5">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Database className="h-3.5 w-3.5 text-amber" />
                <span>Storage</span>
              </div>
              <div className="mt-1 text-sm font-semibold text-foreground">
                100% Local IndexedDB
              </div>
            </Card>

            <Card className="px-4 py-3.5">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald" />
                <span>Access</span>
              </div>
              <div className="mt-1 text-sm font-semibold text-foreground">
                No Account Required
              </div>
            </Card>
          </div>
        </div>
      </section>
    </>
  );
}
