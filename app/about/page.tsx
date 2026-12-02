import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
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

export const metadata: Metadata = {
  title: "About & How to Use — howcard",
  description:
    "Learn what howcard helps you do and how to track card credits, annual fee break-even, transfer partners, transfer bonuses, and everyday spend.",
};

interface QuickStep {
  step: string;
  title: string;
  description: string;
  href: string;
  cta: string;
  icon: React.ElementType;
}

const QUICK_STEPS: QuickStep[] = [
  {
    step: "01",
    title: "Set up your cards",
    description:
      "Add cards from our 56+ card catalog, create custom cards, or load sample starter cards. Customize opening dates, annual fees, and personal notes to match your wallet.",
    href: "/cards",
    cta: "Manage Cards",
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
    description:
      "Find the highest-earning card for any purchase category, compare 50+ airline and hotel transfer ratios, and spot active transfer bonuses before moving points.",
    href: "/optimizer",
    cta: "Spend Optimizer",
    icon: Zap,
  },
];

interface FeatureItem {
  title: string;
  href: string;
  icon: React.ElementType;
  badge: string;
  description: string;
}

const FEATURE_ITEMS: FeatureItem[] = [
  {
    title: "Dashboard",
    href: "/",
    icon: Home,
    badge: "Overview",
    description: "Total annual fees, credit break-even chart, upcoming expirations, and active bonuses at a glance.",
  },
  {
    title: "My Cards",
    href: "/cards",
    icon: CreditCard,
    badge: "Wallet",
    description: "Manage your card collection, edit renewal dates and notes, or customize perks and multipliers.",
  },
  {
    title: "Benefit Calendar",
    href: "/calendar",
    icon: Calendar,
    badge: "Schedule",
    description: "Interactive monthly, quarterly, and annual credit deadlines with one-click usage tracking.",
  },
  {
    title: "Card Changes",
    href: "/cards/changes",
    icon: History,
    badge: "Updates",
    description: "Curated directory of 95+ verified fee adjustments, perk additions, and program devaluations.",
  },
  {
    title: "Spend Optimizer",
    href: "/optimizer",
    icon: Zap,
    badge: "Best Card",
    description: "Rank cards by category multiplier and cents-per-point valuation to pick the best card for every purchase.",
  },
  {
    title: "Transfer Partners",
    href: "/transfer-partners",
    icon: ArrowRightLeft,
    badge: "Compare & Bonuses",
    description: "Promotional transfer bonus tracker and side-by-side comparison of 59 airline, hotel, and rail partners across cards and ecosystems.",
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    badge: "Preferences",
    description: "Theme selection (Light/Dark/System), JSON backup & restore, valuation presets, and PWA setup.",
  },
];

const STARTER_WALLET_CARDS = [
  "Hilton Honors Surpass",
  "Delta SkyMiles Platinum",
  "Capital One Venture X",
  "Chase Sapphire Preferred",
  "United Explorer",
];

export default function AboutPage() {
  return (
    <div className="space-y-8">
      {/* Hero Card */}
      <Card className="overflow-hidden border-border/80 bg-gradient-to-br from-card via-card to-muted/20 shadow-xs">
        <CardContent className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex items-center gap-3">
                <Image
                  src="/icon-192.png"
                  alt="howcard"
                  width={40}
                  height={40}
                  className="h-10 w-10 shrink-0 rounded-xl object-cover border border-border shadow-xs"
                  priority
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl font-bold tracking-tight sm:text-2xl">About howcard</h1>
                    <Badge variant="secondary" className="text-xs">Card Tracker</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground sm:text-sm">
                    Track statement credits, break even on annual fees, and optimize points.
                  </p>
                </div>
              </div>

              {/* Guarantees / Privacy Micro-badges */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <Badge variant="outline" className="gap-1.5 py-0.5 text-xs font-normal">
                  <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  No Account Required
                </Badge>
                <Badge variant="outline" className="gap-1.5 py-0.5 text-xs font-normal">
                  <WifiOff className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                  100% Offline
                </Badge>
                <Badge variant="outline" className="gap-1.5 py-0.5 text-xs font-normal">
                  <Download className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                  Backup &amp; Restore
                </Badge>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                href="/"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Open Dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/cards"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-transparent px-3.5 text-xs font-medium transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                <CreditCard className="h-3.5 w-3.5" />
                View My Cards
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3-Step Quick Start */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100">
              <BookOpen className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-lg font-semibold tracking-tight sm:text-xl">Quick Start Guide</h2>
              <p className="text-xs text-muted-foreground sm:text-sm">
                Three simple steps to take full control of your credit card perks and rewards.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {QUICK_STEPS.map((item) => (
            <Card
              key={item.step}
              className="group flex flex-col justify-between transition-all hover:border-zinc-300 dark:hover:border-zinc-700"
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <span className="tabular-nums text-xs font-bold text-muted-foreground">
                    STEP {item.step}
                  </span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-muted text-foreground transition-colors group-hover:bg-zinc-900 group-hover:text-zinc-50 dark:group-hover:bg-zinc-100 dark:group-hover:text-zinc-900">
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
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground transition-colors hover:text-primary hover:underline"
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
      <div className="rounded-xl border border-border bg-muted/30 p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Sample Starter Cards (5 Cards)
            </span>
          </div>
          <Link
            href="/cards"
            className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1"
          >
            Load in My Cards or Settings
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

      {/* Feature Directory / Navigation Hub */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight sm:text-xl">Feature Directory</h2>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Quickly jump to any tool or reference section in howcard.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_ITEMS.map((page) => (
            <Link
              key={page.href}
              href={page.href}
              className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-all hover:border-zinc-300 hover:shadow-xs dark:hover:border-zinc-700"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-foreground transition-colors group-hover:bg-zinc-900 group-hover:text-zinc-50 dark:group-hover:bg-zinc-100 dark:group-hover:text-zinc-900">
                    <page.icon className="h-4 w-4" />
                  </div>
                  <Badge variant="outline" className="text-[10px] font-medium uppercase tracking-wider">
                    {page.badge}
                  </Badge>
                </div>
                <div>
                  <h3 className="font-semibold text-sm tracking-tight text-foreground group-hover:text-primary transition-colors">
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

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  <Lock className="h-3.5 w-3.5" />
                </div>
                <CardTitle className="text-sm font-semibold">100% Private on Your Device</CardTitle>
              </div>
              <CardDescription className="pt-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Your cards, credit completions, renewal dates, and notes stay entirely in your browser&apos;s IndexedDB. No passwords, credentials, or bank logins are ever requested or stored on any server.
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
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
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

          <Card className="flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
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

        <Card className="border-border">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                <Heart className="h-3.5 w-3.5 fill-amber-500/20 text-amber-600 dark:text-amber-400" />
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
                href="/settings"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
              >
                <Settings className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Configure Referral &amp; Support Links in Settings</span>
                <ArrowRight className="h-3 w-3 opacity-60" />
              </Link>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
