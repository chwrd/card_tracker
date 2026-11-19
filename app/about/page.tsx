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
  CheckCircle2,
  CreditCard,
  Download,
  Home,
  Info,
  History,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  WifiOff,
  Zap,
} from "lucide-react";

export const metadata: Metadata = {
  title: "About & How to Use — howcard",
  description:
    "Learn what howcard helps you do and how to track card credits, annual fee break-even, transfer partners, transfer bonuses, and everyday spend.",
};

interface GuideStep {
  step: string;
  title: string;
  summary: string;
  href: string;
  cta: string;
  tips: string[];
}

const QUICK_START_STEPS: GuideStep[] = [
  {
    step: "01",
    title: "Set up your cards & track your perks",
    summary:
      "Start with the 5 included cards or adjust card open / last annual payment dates, notes, benefits, and earn rates to match your wallet.",
    href: "/cards",
    cta: "Open My Cards",
    tips: [
      "Filter your cards by issuer or annual fee, and click the edit button on any card to update its last annual payment or open date, personal notes, or active status.",
      "Click into any card to mark statement credits as used, advance reset periods, add or remove benefits and earn rates, or customize its transfer ratios.",
      "Removed a card by mistake? Click Restore Default 5 Cards on My Cards, Dashboard, or Settings to bring back the starter wallet.",
    ],
  },
  {
    step: "02",
    title: "Stay on top of credits & renewals",
    summary:
      "See whether your card credits cover your annual fees and never miss a monthly, quarterly, or annual deadline.",
    href: "/calendar",
    cta: "Open Benefit Calendar",
    tips: [
      "Check the Dashboard summary and Annual Fee & Break-Even chart to compare your annual fees against credits used and total benefit value.",
      "In Upcoming Expirations & Renewals, click Mark Used on credits resetting within 60 days and keep track of renewals due within 90 days.",
      "Use Benefit Calendar to track monthly, quarterly, and annual credit deadlines, log usage with interactive dialogs, and filter by card or remaining credits.",
    ],
  },
  {
    step: "03",
    title: "Compare transfer partners & bonuses",
    summary:
      "Find which airline, hotel, and rail programs your cards transfer to and spot active transfer bonuses before moving points.",
    href: "/transfer-partners",
    cta: "Explore Transfer Partners",
    tips: [
      "Toggle your cards at the top of Transfer Partners to compare ratios side by side; selecting 2 or more cards highlights shared partners.",
      "Active transfer bonuses appear first sorted by Bonus Expiry, alongside point valuations and filters for Airlines, Hotels, Rail, or alliances.",
      "Unselect all cards to browse every transfer partner, click any ratio cell to customize it, or view and log promotions in Transfer Bonuses.",
    ],
  },
  {
    step: "04",
    title: "Pick the best card for every purchase",
    summary:
      "Rank your cards by effective return for each spending category and adjust point values to match how you redeem.",
    href: "/optimizer",
    cta: "Launch Spend Optimizer",
    tips: [
      "Pick a spend category and purchase amount in Spend Optimizer to see which card gives you the highest Effective Return %.",
      "Open Monthly Wallet Cheat Sheet to see your top card for each category and compare estimated annual rewards against a flat 2% card.",
      "Adjust point values under Point Valuations (¢/pt) using Conservative, TPG Defaults, or High Transfer Value presets—or enter your own rates.",
    ],
  },
];

interface FeatureGuideItem {
  title: string;
  href: string;
  icon: React.ElementType;
  badge: string;
  description: string;
  highlights: string[];
}

const FEATURE_PAGES: FeatureGuideItem[] = [
  {
    title: "Dashboard",
    href: "/",
    icon: Home,
    badge: "Overview",
    description:
      "Your home screen for total annual fees, credits used, break-even charts, upcoming deadlines, and active transfer bonuses.",
    highlights: [
      "Switch between visual Cards and the Wallet Reference Table",
      "Mark expiring credits used with one click",
      "View active transfer bonuses in cards or table view",
    ],
  },
  {
    title: "My Cards",
    href: "/cards",
    icon: CreditCard,
    badge: "Wallet",
    description:
      "Manage the cards you hold, filter by issuer or annual fee, edit card open / payment dates and notes, and open individual card details.",
    highlights: [
      "Click any card to manage its benefits, earn rates, and transfer ratios",
      "Mark a card inactive to pause it from dashboard and optimizer picks",
      "Restore the default 5 starter cards anytime",
    ],
  },
  {
    title: "Transfer Partners",
    href: "/transfer-partners",
    icon: ArrowRightLeft,
    badge: "Compare",
    description:
      "Side-by-side table of airline, hotel, and rail partners showing transfer ratios, point values, and active bonus expiration dates.",
    highlights: [
      "Toggle cards to filter columns and highlight shared partners",
      "Click any ratio cell to adjust a ratio or minimum transfer",
      "Add custom partners and link them to your cards",
    ],
  },
  {
    title: "Transfer Bonuses",
    href: "/transfer-bonuses",
    icon: Sparkles,
    badge: "Promotions",
    description:
      "Track active, upcoming, and past transfer promotions with countdown badges and effective boosted ratio previews.",
    highlights: [
      "Filter to your wallet cards or view all tracked promotions",
      "Log your own targeted or new transfer bonuses with dates and notes",
      "Compare Current Bonuses and Past Bonuses tables",
    ],
  },
  {
    title: "Benefit Calendar",
    href: "/calendar",
    icon: Calendar,
    badge: "Schedule",
    description:
      "Interactive schedule and tracking dashboard showing when statement credits reset and renewal deadlines arrive.",
    highlights: [
      "Track monthly, quarterly, and annual credits with term countdowns and reset dates",
      "Log or clear credit usage with interactive 12-month, quarterly, and annual dialogs",
      "Filter by card, benefit type, and completion status, or export schedules to iCal (.ics)",
    ],
  },
  {
    title: "Spend Optimizer",
    href: "/optimizer",
    icon: Zap,
    badge: "Best Card",
    description:
      "Category advisor that ranks your cards by effective return using earn multipliers and your chosen point values.",
    highlights: [
      "Find the best card for dining, travel, groceries, gas, and more",
      "Monthly cheat sheet estimates total annual value vs. a 2% card",
      "Switch between valuation presets or customize rates per program",
    ],
  },
  {
    title: "Card Changes",
    href: "/cards/changes",
    icon: History,
    badge: "Updates",
    description:
      "Comprehensive tracking of annual fee adjustments, newly added statement credits, benefit devaluations, and transfer partner ratio changes across major cards.",
    highlights: [
      "Review selected card changes at the bottom of My Cards",
      "Filter by wallet cards, fee increases, new credits, or partner shifts",
      "Stay ahead of upcoming policy updates such as 2027 transfer ratio adjustments",
    ],
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    badge: "Preferences",
    description:
      "Switch Light, Dark, or System themes, install howcard on your device, edit point values, and back up or reset your data.",
    highlights: [
      "Choose Light, Dark, or System appearance",
      "Export a backup file before clearing browser data or switching devices",
      "Import a backup by merging or replacing, or reset everything cleanly",
    ],
  },
];

const DEFAULT_WALLET_CARDS = [
  "Hilton Honors Amex Surpass",
  "Delta SkyMiles Platinum Amex",
  "Capital One Venture X",
  "Chase Sapphire Preferred",
  "United Explorer Card",
];

export default function AboutPage() {
  return (
    <div className="space-y-8">
      {/* Hero / Site Description */}
      <Card className="overflow-hidden">
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-4 max-w-3xl">
              <div className="flex items-center gap-3">
                <Image
                  src="/icon-192.png"
                  alt="howcard"
                  width={48}
                  height={48}
                  className="h-12 w-12 shrink-0 rounded-xl object-cover border border-border"
                  priority
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                      About howcard
                    </h1>
                    <Badge variant="secondary">Credit Card Tracker</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Track card credits, annual fee value, transfer partners, bonuses, and best card to use
                  </p>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                <strong className="font-semibold text-foreground">howcard</strong> helps you get
                the most out of every credit card in your wallet. See if your statement credits cover
                your annual fees, keep up with monthly and annual reset dates, compare airline,
                hotel, and rail transfer partners, catch limited-time transfer bonuses, and know
                which card earns the highest return on every purchase.
              </p>

              <div className="flex flex-wrap gap-2">
                <Badge variant="outline" className="gap-1.5 py-1">
                  <ShieldCheck className="h-3 w-3" />
                  No Account Required
                </Badge>
                <Badge variant="outline" className="gap-1.5 py-1">
                  <WifiOff className="h-3 w-3" />
                  Works Offline
                </Badge>
                <Badge variant="outline" className="gap-1.5 py-1">
                  <Smartphone className="h-3 w-3" />
                  Installable on Desktop &amp; Mobile
                </Badge>
                <Badge variant="outline" className="gap-1.5 py-1">
                  <Download className="h-3 w-3" />
                  Backup &amp; Restore Anytime
                </Badge>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 dark:focus-visible:ring-zinc-400"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/cards"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-transparent px-4 py-2 text-sm font-medium transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 dark:border-zinc-700 dark:hover:bg-zinc-800 dark:focus-visible:ring-zinc-400"
              >
                <CreditCard className="h-4 w-4" />
                View My Cards
              </Link>
            </div>
          </div>

          {/* Starter wallet callout */}
          <div className="mt-6 rounded-xl border border-border bg-muted/40 p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Included Starter Wallet (5 Cards)
              </div>
              <span className="text-xs text-muted-foreground">
                Customize or restore anytime in My Cards or Settings
              </span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {DEFAULT_WALLET_CARDS.map((name) => (
                <Badge key={name} variant="secondary" className="font-medium">
                  {name}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* How to Use: 4-Step Guide */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-muted-foreground" />
          <div>
            <h2 className="text-xl font-semibold tracking-tight">How to Use howcard</h2>
            <p className="text-sm text-muted-foreground">
              Follow these four steps to manage your cards, claim every credit, and maximize points.
            </p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {QUICK_START_STEPS.map((item) => (
            <Card key={item.step} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="default" className="font-mono">
                    Step {item.step}
                  </Badge>
                  <Link
                    href={item.href}
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {item.cta}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <CardTitle className="pt-1 text-lg">{item.title}</CardTitle>
                <CardDescription>{item.summary}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {item.tips.map((tip) => (
                    <li key={tip} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span className="leading-relaxed">{tip}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Page-by-Page Reference */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">What Each Page Does</h2>
          <p className="text-sm text-muted-foreground">
            Jump straight to any section of the site or see what you can do there.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURE_PAGES.map((page) => (
            <Card key={page.href} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-foreground">
                      <page.icon className="h-4 w-4" />
                    </div>
                    <CardTitle className="text-base">{page.title}</CardTitle>
                  </div>
                  <Badge variant="outline">{page.badge}</Badge>
                </div>
                <CardDescription className="pt-1 leading-relaxed">
                  {page.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between space-y-4">
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {page.highlights.map((highlight) => (
                    <li key={highlight} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-foreground/50" />
                      <span>{highlight}</span>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-border pt-3">
                  <Link
                    href={page.href}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground hover:underline"
                  >
                    Go to {page.title}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Helpful Tips */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Info className="h-4 w-4 text-muted-foreground" />
            Good to Know
          </CardTitle>
          <CardDescription>
            Quick reminders about saving your data, automatic updates, and point transfers.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-border p-4 space-y-1.5">
            <div className="text-sm font-semibold">Saved on Your Device</div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Your wallet cards, logged credit usage, renewal dates, notes, and custom point values
              stay private in your browser with no sign-in required. Visit{" "}
              <Link href="/settings" className="font-medium text-foreground underline">
                Settings
              </Link>{" "}
              to export a backup file before clearing browser data or switching devices.
            </p>
          </div>

          <div className="rounded-lg border border-border p-4 space-y-1.5">
            <div className="text-sm font-semibold">Your Edits Stay Safe</div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Card offers, point valuations, and transfer bonus feeds refresh periodically in the
              background without overwriting any credits you&apos;ve marked used, personal notes, or
              custom point values.
            </p>
          </div>

          <div className="rounded-lg border border-border p-4 space-y-1.5">
            <div className="text-sm font-semibold">Before Transferring Points</div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Almost all point transfers from a card to an airline or hotel are one-way and final
              (aside from 1:1 swaps between Avios programs). Always confirm award availability first
              before moving points.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
