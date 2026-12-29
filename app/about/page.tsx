"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getButtonClasses } from "@/components/ui/button";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { CREDIT_CARD_CHANGES_COUNT } from "@/lib/catalog-constants";
import { DEFAULT_CATALOG_CARD_COUNT, getTotalCatalogCardCount } from "@/lib/utils";
import {
  ArrowRight,
  ArrowRightLeft,
  Calendar,
  CreditCard,
  History,
  Home,
  Lock,
  Plane,
  RefreshCw,
  Settings,
  ShieldCheck,
  Download,
  WifiOff,
  Zap,
  Heart,
} from "lucide-react";
import { AffiliateDisclosure } from "@/components/referral/affiliate-disclosure";

interface QuickStep {
  step: string;
  title: string;
  description: string;
  href: string;
  cta: string;
  icon: React.ElementType;
}

interface FeatureItem {
  title: string;
  href: string;
  icon: React.ElementType;
  description: string;
}

const STARTER_WALLET_CARDS = [
  "Hilton Honors Surpass",
  "Delta SkyMiles Platinum",
  "Capital One Venture X",
  "Chase Sapphire Preferred",
  "United Explorer",
];

export default function AboutPage() {
  const { allCardsWithDetails, transferPartners } = useTrackerData();
  const catalogCount = getTotalCatalogCardCount(allCardsWithDetails, DEFAULT_CATALOG_CARD_COUNT);
  const partnerCount = transferPartners.length || 59;
  const changesCount = CREDIT_CARD_CHANGES_COUNT;

  const quickSteps: QuickStep[] = [
    {
      step: "01",
      title: "Set up your cards",
      description: `Add cards from our ${catalogCount}+ card catalog, create custom cards, or load the 5 sample starter cards. Customize opening dates, annual fees, and personal notes to match your wallet.`,
      href: "/cards/browse",
      cta: "Browse Catalog",
      icon: CreditCard,
    },
    {
      step: "02",
      title: "Track credits & renewals",
      description:
        "Never miss a monthly, quarterly, or annual statement credit deadline. Mark credits used in one click and watch your fee break-even in real time.",
      href: "/calendar",
      cta: "Open Calendar",
      icon: Calendar,
    },
    {
      step: "03",
      title: "Optimize spend & transfers",
      description: `Find the highest-earning card for any purchase category, compare ${partnerCount}+ airline, hotel, and rail transfer ratios, and spot active transfer bonuses before moving points.`,
      href: "/optimizer",
      cta: "Spend Optimizer",
      icon: Zap,
    },
  ];

  const featureItems: FeatureItem[] = [
    {
      title: "Dashboard",
      href: "/",
      icon: Home,
      description:
        "Total annual fees, credit break-even chart, upcoming expirations, and active bonuses at a glance.",
    },
    {
      title: "My Cards",
      href: "/cards",
      icon: CreditCard,
      description:
        "Manage your card collection, edit renewal dates and notes, or customize perks and multipliers.",
    },
    {
      title: "Benefit Calendar",
      href: "/calendar",
      icon: Calendar,
      description:
        "Interactive monthly, quarterly, and annual credit deadlines with one-click usage tracking.",
    },
    {
      title: "Card Changes",
      href: "/cards/changes",
      icon: History,
      description: `Curated directory of ${changesCount} verified fee adjustments, perk additions, and program devaluations.`,
    },
    {
      title: "Spend Optimizer",
      href: "/optimizer",
      icon: Zap,
      description:
        "Rank cards by category multiplier and cents-per-point valuation to pick the best card for every purchase.",
    },
    {
      title: "Transfer Partners",
      href: "/transfer-partners",
      icon: ArrowRightLeft,
      description: `Promotional transfer bonus tracker and side-by-side comparison of ${partnerCount} airline, hotel, and rail partners across cards and ecosystems.`,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Clean Borderless Page Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between lg:flex-col lg:items-start xl:flex-row xl:items-end">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">About howcard</h1>
            <Badge variant="default" className="px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              beta
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Track statement credits, break even on annual fees, and optimize points — 100% locally in your browser.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Badge variant="outline" className="gap-1.5 py-0.5 text-xs font-normal">
              <ShieldCheck className="h-3 w-3 text-emerald" />
              No Account Required
            </Badge>
            <Badge variant="outline" className="gap-1.5 py-0.5 text-xs font-normal">
              <WifiOff className="h-3 w-3 text-emerald" />
              100% Offline
            </Badge>
            <Badge variant="outline" className="gap-1.5 py-0.5 text-xs font-normal">
              <Download className="h-3 w-3 text-amber" />
              Backup &amp; Restore
            </Badge>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center shrink-0">
          <Link
            href="/"
            className={getButtonClasses({
              variant: "default",
              size: "sm",
              className: "w-full sm:w-auto",
            })}
          >
            Open Dashboard
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link
            href="/cards"
            className={getButtonClasses({
              variant: "outline",
              size: "sm",
              className: "w-full sm:w-auto",
            })}
          >
            <CreditCard className="h-3.5 w-3.5" />
            View My Cards
          </Link>
        </div>
      </div>

      {/* 3-Step Quick Start */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight sm:text-xl">Quick Start Guide</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Three simple steps to take full control of your credit card perks and rewards.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {quickSteps.map((item) => (
            <Card
              key={item.step}
              className="group flex flex-col justify-between transition-colors hover:border-border-strong md:last:col-span-2 xl:last:col-span-1"
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-muted-foreground">
                    Step {item.step}
                  </span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-elevated text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <item.icon className="h-3.5 w-3.5" />
                  </div>
                </div>
                <CardTitle className="pt-2 text-base font-semibold">{item.title}</CardTitle>
                <CardDescription className="text-xs leading-relaxed sm:text-sm">
                  {item.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground transition-colors hover:text-emerald hover:underline"
                >
                  {item.cta}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Starter Wallet Banner */}
      <div className="rounded-xl border border-default bg-surface p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald" />
            <span className="text-xs font-semibold text-foreground">
              Sample Starter Cards (5 Cards)
            </span>
          </div>
          <Link
            href="/cards"
            className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1"
          >
            Try 5 Sample Cards in My Cards
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {STARTER_WALLET_CARDS.map((name) => (
            <Badge key={name} variant="secondary" className="font-medium text-xs">
              {name}
            </Badge>
          ))}
        </div>
      </div>

      {/* Feature Directory / Navigation Hub (Balanced 3x2 Grid) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight sm:text-xl">Feature Directory</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Quickly jump to any tool or reference section in howcard.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
          {featureItems.map((page) => (
            <Link
              key={page.href}
              href={page.href}
              className="group flex flex-col justify-between rounded-xl border border-default bg-surface p-4 transition-colors hover:border-border-strong"
            >
              <div className="space-y-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-elevated text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <page.icon className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm tracking-tight text-foreground group-hover:text-emerald transition-colors">
                    {page.title}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                    {page.description}
                  </p>
                </div>
              </div>

              <div className="mt-3.5 flex items-center gap-1 text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                <span>Open {page.title}</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Good to Know / Privacy & FAQ */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight sm:text-xl">Good to Know</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Key details about your privacy, background updates, and point redemptions.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Card className="flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald/12 text-emerald">
                  <Lock className="h-3.5 w-3.5" />
                </div>
                <CardTitle className="text-sm font-semibold">100% Private on Your Device</CardTitle>
              </div>
              <CardDescription className="pt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Your cards, credit completions, renewal dates, and notes stay entirely in your browser&apos;s IndexedDB — saved on this browser only with no cross-device sync. No passwords, credentials, or bank logins are ever requested or stored on any server.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <Link
                href="/settings"
                className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:underline"
              >
                Manage data &amp; export in Settings
                <ArrowRight className="h-3 w-3" />
              </Link>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-elevated text-foreground">
                  <RefreshCw className="h-3.5 w-3.5" />
                </div>
                <CardTitle className="text-sm font-semibold">Safe Background Updates</CardTitle>
              </div>
              <CardDescription className="pt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Perk lists, card change logs, and transfer bonus feeds refresh quietly in the background without overwriting any credits you&apos;ve marked used, custom notes, or personal point valuations.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <Link
                href="/cards/changes"
                className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:underline"
              >
                Browse Card Changes
                <ArrowRight className="h-3 w-3" />
              </Link>
            </CardContent>
          </Card>

          <Card className="flex flex-col justify-between md:last:col-span-2 xl:last:col-span-1">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber/12 text-amber">
                  <Plane className="h-3.5 w-3.5" />
                </div>
                <CardTitle className="text-sm font-semibold">Confirm Award Space First</CardTitle>
              </div>
              <CardDescription className="pt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Point transfers from credit cards to airline or hotel loyalty programs are almost always irreversible. Always verify that flight or hotel award availability exists before moving points.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <Link
                href="/transfer-partners"
                className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:underline"
              >
                Compare Transfer Partners
                <ArrowRight className="h-3 w-3" />
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Support & Affiliate Transparency */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
            Support howcard &amp; Affiliate Transparency
          </h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            How we maintain a free, offline-first, and honest tool without advertising or data tracking.
          </p>
        </div>

        <Card className="border-default">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber/12 text-amber">
                <Heart className="h-3.5 w-3.5 fill-amber/20 text-amber" />
              </div>
              <CardTitle className="text-sm font-semibold">Honest Analytics &amp; Voluntary Support</CardTitle>
            </div>
            <CardDescription className="pt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              howcard does not serve third-party ads, track your personal finances, or sell user data. When you use our credit card referral links to apply for cards you find valuable, we may earn referral bonus points or compensation at no additional cost to you. This directly funds maintenance, catalog research, and hosting.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-0">
            <AffiliateDisclosure />
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href="/support"
                className={getButtonClasses({
                  variant: "default",
                  size: "sm",
                })}
              >
                <Heart className="h-3.5 w-3.5 fill-current/20" />
                <span>Support howcard</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/settings"
                className={getButtonClasses({
                  variant: "outline",
                  size: "sm",
                })}
              >
                <Settings className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Manage Preferences in Settings</span>
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
