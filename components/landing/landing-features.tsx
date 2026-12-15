"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowRightLeft,
  Calendar,
  CreditCard,
  Download,
  History,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  WifiOff,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CREDIT_CARD_CHANGES } from "@/lib/card-changes-data";
import { getDefaultTransferPartners } from "@/lib/transfer-catalog";
import { markHowcardVisited, useLaunchDashboard } from "@/components/landing/first-visit-gate";

interface LandingFeaturesProps {
  partnerCount?: number;
  walletCardCount: number;
  restoreDefaultWalletCards: () => Promise<void>;
}

const DEFAULT_PARTNER_COUNT = getDefaultTransferPartners().length;

export function LandingFeatures({
  partnerCount,
  walletCardCount,
  restoreDefaultWalletCards,
}: LandingFeaturesProps) {
  const { isLaunchingStarter, launchWithStarterWallet, launchDashboard } =
    useLaunchDashboard(restoreDefaultWalletCards);

  const resolvedPartnerCount =
    partnerCount && partnerCount > 0 ? partnerCount : DEFAULT_PARTNER_COUNT;
  const changesCount = CREDIT_CARD_CHANGES.length;

  const pillars = [
    {
      title: "Annual Fee Break-Even & Credit Tracking",
      description:
        "Measure every annual fee against the statement credits you actually redeem, with custom perceived values and one-click completion.",
      href: "/",
      cta: "Open Dashboard",
      icon: CreditCard,
      metric: "Live Fee Recovery",
    },
    {
      title: "Calendar & .ics Reminders",
      description:
        "Stay on top of monthly, quarterly, semi-annual, and cardmember-year deadlines and export .ics reminders to Apple, Google, or Outlook Calendar.",
      href: "/calendar",
      cta: "Open Benefit Calendar",
      icon: Calendar,
      metric: "Monthly, Quarterly & .ics",
    },
    {
      title: "Transfer Partner Matrix & Active Bonuses",
      description: `Compare ${resolvedPartnerCount}+ airline, hotel, and rail transfer partners across card ecosystems, spot active transfer bonuses, and verify exact 1:1 or scaled ratios.`,
      href: "/transfer-partners",
      cta: "Explore Transfer Partners",
      icon: ArrowRightLeft,
      metric: `${resolvedPartnerCount}+ Transfer Partners`,
    },
    {
      title: "Category Spend Optimizer",
      description:
        "Rank every card in your wallet by effective return rate using your own cents-per-point or TPG valuations, including pooled currency support.",
      href: "/optimizer",
      cta: "Launch Spend Optimizer",
      icon: Zap,
      metric: "Custom & TPG Valuations",
    },
    {
      title: "Card Changes Intelligence",
      description: `Stay ahead of ${changesCount} verified annual fee increases, credit restructurings, and program devaluations filtered directly to the cards you hold.`,
      href: "/cards/changes",
      cta: "Browse Card Changes",
      icon: History,
      metric: `${changesCount} Verified Updates`,
    },
    {
      id: "privacy-card",
      title: "On-Device Vault & Custom Cards",
      description:
        "Keep wallet notes, custom perks, and renewal dates private on your device with zero account sign-up and instant full-state portability.",
      href: "/settings",
      cta: "Backup & Settings",
      icon: Lock,
      metric: "Zero Cloud Accounts",
    },
  ];

  return (
    <>
      <section
        id="features"
        className="scroll-mt-20 border-b border-default bg-canvas py-16 sm:py-20"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Everything you need to run your wallet
            </h2>
            <p className="mt-2 text-sm text-muted-foreground sm:text-base">
              Built for clarity without spreadsheets, browser extensions, or bank-linking
              credentials.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {pillars.map((pillar) => (
              <Card
                key={pillar.title}
                id={pillar.id}
                className="group flex flex-col justify-between border-default bg-surface transition-colors hover:border-border-strong"
              >
                <CardHeader className="space-y-3 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-default bg-elevated text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <pillar.icon className="h-4 w-4" />
                    </div>
                    <Badge variant="secondary" className="text-[11px] font-medium text-muted-foreground">
                      {pillar.metric}
                    </Badge>
                  </div>
                  <CardTitle className="text-base font-semibold text-foreground">
                    {pillar.title}
                  </CardTitle>
                  <CardDescription className="text-sm leading-relaxed text-muted-foreground">
                    {pillar.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="pt-2">
                  <Link
                    href={pillar.href}
                    onClick={() => markHowcardVisited()}
                    className="inline-flex items-center gap-1.5 rounded text-xs font-semibold text-foreground transition-colors hover:text-emerald hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span>{pillar.cta}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy & Closing CTA Section */}
      <section id="privacy" className="scroll-mt-20 bg-canvas py-16 sm:py-20">
        <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card className="p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <ShieldCheck className="h-4 w-4 text-emerald" />
                <span>No Bank Logins</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Never connect Plaid tokens, card numbers, or issuer credentials. Only track the
                cards and benefits you choose.
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <WifiOff className="h-4 w-4 text-emerald" />
                <span>Offline-First PWA</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Runs directly in local IndexedDB storage—always available at checkout, in transit,
                or in airplane mode.
              </p>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Download className="h-4 w-4 text-amber" />
                <span>Portable JSON Backups</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Download or restore a complete wallet, credit history, and valuation snapshot
                anytime in{" "}
                <Link
                  href="/settings"
                  onClick={() => markHowcardVisited()}
                  className="font-medium text-foreground underline underline-offset-4 hover:text-emerald"
                >
                  Settings
                </Link>
                .
              </p>
            </Card>
          </div>

          <Card className="p-6 sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 max-w-xl space-y-1.5">
                <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  Ready to take control of your annual fees?
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Start with 5 curated sample cards to explore every chart immediately, or jump
                  straight into your own wallet.
                </p>
              </div>

              <div className="flex w-full shrink-0 flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
                <Button
                  type="button"
                  size="lg"
                  disabled={isLaunchingStarter}
                  onClick={() => launchDashboard("/")}
                  className="w-full whitespace-nowrap sm:w-auto"
                >
                  <span>
                    {walletCardCount > 0 ? "Open Dashboard" : "Start With My Cards"}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  disabled={isLaunchingStarter}
                  onClick={() => void launchWithStarterWallet()}
                  className="w-full whitespace-nowrap sm:w-auto"
                >
                  {isLaunchingStarter ? (
                    <>
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                      <span>Loading Sample Cards...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 shrink-0" />
                      <span>Try 5 Sample Cards</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </section>
    </>
  );
}
