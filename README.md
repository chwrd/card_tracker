# howcard

Offline-first credit card benefits, transfer partner, transfer bonus, policy changes, and category spend optimization app built with **Next.js 16**, **React 19**, **TypeScript**, and **Dexie.js (IndexedDB)**, supplemented by an automatic daily server-side catalog and transfer bonus snapshot sync.

**Website:** [https://howcard.vercel.app/](https://howcard.vercel.app/)

## Features

- **Dashboard (`/`)**: At-a-glance KPI summary strictly isolating statement credits (`benefit.type === "credit"`) for financial metrics, wallet card grid with a `Wallet Reference Table` toggle, empty-wallet onboarding (browse catalog, quick add, or load sample starter cards), annual fee break-even chart, upcoming credit expirations (with one-click `Mark Used`) and card renewals, and wallet-scoped current/past transfer bonus counters and promotions (`Cards` / `Reference Table` toggle plus `Past Bonuses` table).
- **My Cards (`/cards` & `/cards/[id]`)**: Manage wallet cards, filter by issuer or annual fee, edit card open / last annual payment dates, active status, and personal notes, view the `Wallet Reference Table` (with `All` / `Credits Only` / `Benefits Only` toggle), preview `Selected Card Changes`, restore default cards, and inspect card details. Card detail pages feature distinct **Statement Credits** and **Card Benefits & Perks** sections with frequency and type sub-filters, interactive monthly, quarterly, and annual credit breakdown dialogs (`MonthlyBenefitDialog` with month-by-month checkboxes, `QuarterlyBenefitDialog` with Q1–Q4 Jan–Dec checkboxes, and `AnnualBenefitDialog` with anniversary cycle tracking and quick redemptions), delete confirmation dialogs with restore warnings, live offer and application rule banners, and a one-click `Reset Card to Default` action.
- **Card Changes (`/cards/changes` & `/card-changes`)**: Dedicated directory tracking 95+ curated credit card updates and policy changes across major issuers (Chase, Amex, Capital One, Citi, Bilt, U.S. Bank, Wells Fargo, Bank of America, Barclays). Filter by wallet cards, search, issuer, category (annual fee, new benefit, removed benefit, transfer partner, transfer ratio, earn rate, policy, refresh), impact (positive, negative, mixed, neutral), and sorting.
- **Transfer Partners (`/transfer-partners`)**: Compare airline, hotel, and rail transfer ratios across your active wallet cards with card-selection toggle pills (deselecting all shows all 59 partners), a **Bonus Expiry** column sorting active transfer bonuses first, boosted + base ratio badges, TPG cents-per-point (`¢`) badges, light/dark partner logos, filters by partner type, alliance, or `Shared Only` overlaps, inline ratio/minimum-transfer editing, and custom partner creation with multi-card linking.
- **Transfer Bonuses (`/transfer-bonuses`)**: Track Active, Upcoming, and Historical transfer promotions with a high-contrast filter button toggling `Filter: My wallet only` and `Filter: All bonuses`, countdown badges, effective ratio previews, add/edit/end/reactivate/delete actions, all-card catalog resolution (`allCardsWithDetails`) across all issuers, and **Current Bonuses**, **Current Bonuses Table**, and **Past Bonuses** views.
- **Benefit Calendar (`/calendar`)**: Month-by-month calendar and 12-month yearly overview of statement credit reset dates and card renewals with term countdowns (`getBenefitTermResetInfo`), frequency badges ("Every 4 Years", "One-Time", "Monthly", "Quarterly", etc.), granular month-by-month, quarter-by-quarter, and annual credit completion via `MonthlyBenefitDialog`, `QuarterlyBenefitDialog`, and `AnnualBenefitDialog`, Kind filters ("Credits", "Benefits", "All"), Status filters ("All", "Remaining", "Completed"), statement closing/posting date reminders (with dismiss/minimize persistence), and reset confirmation dialogs (`Reset Benefits to 0 Used` or `Reset Card to Default`).
- **Spend Optimizer (`/optimizer`)**: Category spend advisor ranking wallet cards by effective return percentage (`Earn Multiplier × Point Valuation`), monthly spend budget cheat sheet vs. a flat 2% baseline, and editable per-program/per-currency point valuations with `Conservative` / `TPG Defaults` / `High Transfer Value` presets and TPG reference rates.
- **About & How to Use (`/about`)**: Built-in user guide linked from the brand header and **How to Use** navigation button, featuring a 3-step quick-start walkthrough, sample starter wallet breakdown, page-by-page feature directory, and privacy/backup/transfer best practices.
- **Settings (`/settings`)**: Light/Dark/System theme switching, PWA install status, automatic daily server sync timestamps (every 24 hours), full JSON backup export (`howcard-backup-YYYY-MM-DD.json`) and import (`Merge` or `Replace All`), editable per-program/per-currency point valuations, `Load 5 Starter Cards`, and local data reset.

## Default Pre-Seeded Catalog & Wallet Data

By default, howcard starts with a clean slate (no cards added to your wallet). On first load, it seeds the local IndexedDB (`HowCardDB` v3, `SEED_VERSION = 24` in `lib/seed-data.ts`) with a comprehensive catalog of 56 cards, earn rates, benefits, transfer partners, and valuations. Users can optionally load 5 sample starter cards anytime:

- **Hilton Honors Amex Surpass** ($150 AF)
- **Delta SkyMiles Platinum Amex** ($350 AF)
- **Capital One Venture X** ($395 AF)
- **Chase Sapphire Preferred** ($95 AF)
- **United Explorer Card** ($150 AF)

The local database also seeds curated catalog data from `lib/seed-data.ts`, `lib/transfer-catalog.ts`, and `lib/card-changes-data.ts`:
- **56 US credit cards** (**206** earn rates and **112** benefits/credits, with the UI scoped to the 5 target wallet cards via `TARGET_CARD_ID_SET` while `allCardsWithDetails` resolves all 56+ cards for transfer bonuses and card changes).
- **59 airline/hotel/rail transfer partners** (49 airlines, 9 hotels, 1 rail).
- **12 transfer ecosystems** (**205** ecosystem transfer links + **3** card-level ratio exception overrides joined dynamically in the browser).
- **12 default point currency valuations** aligned with **36 November 17, 2026 TPG valuation benchmarks** across currencies, airlines, and hotels (**34** TPG-valued transfer partners, **9** TPG-valued ecosystems, and **1** non-ecosystem hotel entry for Best Western Rewards in `otherTpgValuations`).
- **19 pre-loaded transfer bonuses** (14 active, 5 historical) including November 2026 promotions across Chase, Capital One, Amex, and Citi.
- **95 curated credit card changes & policy updates** spanning 2024 through 2027 (including Bilt World of Hyatt 4:3 devaluation Jan 2027, Southwest assigned seating transition, Chase Lyft 5x sunset March 2027, Chase DoorDash sunset Dec 2027, and major issuer refreshes).
- **Clean statement credit tracking**: Statement credits default to $0 progress (incomplete) on initial load, Global Entry / TSA PreCheck credits are tracked accurately over a 4-year cycle (`four_years`, $120 every 4 years), one-time perks (like 1-year Apple TV+) are tracked under `one_time`, monthly/quarterly credits feature granular individual cycle checkmark logging via `MonthlyBenefitDialog` and `QuarterlyBenefitDialog`, and annual credits refresh every year after the card's anniversary based on Last Annual Payment / Card Open Date via `AnnualBenefitDialog`.

## Tech Stack

- **Framework**: Next.js `16.4.5` (App Router, Turbopack, `cacheComponents`, `partialPrefetching`)
- **UI**: React `19.3.0`, TypeScript, Tailwind CSS v4, Lucide icons, Recharts `3.10.1`
- **Client Storage**: IndexedDB v3 via Dexie `4.4.7` (`lib/db.ts`)
- **PWA**: Web App Manifest (`app/manifest.ts`) and service worker (`public/sw.js`)

## Getting Started

### Prerequisites

- Node.js 20+
- `pnpm` (configured via `packageManager` in `package.json`)

### Installation

```bash
pnpm install
```

### Environment Variables (Optional)

Create a `.env` file if you want the server's daily sync to fetch card metadata from CardAPI:

```env
CARD_API=your_cardapi_key
```

> `CARD_API` is read exclusively on the server in `lib/server/cardapi.ts` and is never exposed to the browser. Without it, the app still runs offline-first using the pre-seeded catalog and Window Seats Club transfer bonus feed.

### Development & Build Commands

```bash
# Start the development server at http://localhost:3000
pnpm dev

# Run ESLint
pnpm lint

# Create an optimized production build (runs TypeScript check + static prerendering)
pnpm build

# Start the production server
pnpm start
```

## Daily Server Sync & Transfer Database Architecture

- At server startup (`instrumentation.ts`), `startDailyServerSyncScheduler()` (`lib/server/weekly-sync.ts`) checks once every hour (`CHECK_INTERVAL_MS = 60 * 60 * 1000`) whether 24 hours (`DAILY_INTERVAL_MS = 24 * 60 * 60 * 1000`) have passed since the last snapshot (skipped during builds and on ephemeral serverless runtimes detected via `isServerlessRuntime()` in `lib/server/storage.ts`).
- Upstream fetches from CardAPI (`https://api.cardapi.dev`) and Window Seats Club (`https://windowseatsclub.com/api/v1/bonuses.json`) are cached on disk at `data/weekly-snapshot.json` (gitignored via `/data/`). On serverless or read-only filesystems (e.g., Vercel), `lib/server/storage.ts` falls back to `os.tmpdir()/howcard-data` with Next.js 24-hour fetch revalidation (`DAILY_INTERVAL_SECONDS = 86400`) and falls back to bundled `data/` files on read.
- The curated transfer ecosystems, partner links, and TPG monthly valuations (`lib/transfer-catalog.ts`) are persisted by `getServerTransferDatabase()` (`lib/server/transfer-database.ts`) at `data/transfer-database.json` (`schemaVersion: 4`, skipping disk writes in serverless) and exposed via read-only `GET /api/transfer-database` (`app/api/transfer-database/route.ts` with `"use cache"` / `cacheLife("max")`).
- The read-only endpoint `GET /api/catalog-snapshot` (`app/api/catalog-snapshot/route.ts`) serves the cached snapshot along with a `transferDbUpdatedAt` version key (`${TRANSFER_DB_SCHEMA_VERSION}:${TPG_VALUATIONS_UPDATED_AT}`, currently `"4:2026-11-17"`). Clients merge card and bonus updates non-destructively into IndexedDB via `mergeWeeklySnapshotIntoDb()` (`lib/db-sync.ts`) and fetch `/api/transfer-database` via `mergeTransferDatabaseIntoDb()` whenever `transferDbUpdatedAt` changes.

## Project Structure

```text
app/
  about/                  # About & How to Use guide page
  api/catalog-snapshot/   # Read-only cached daily snapshot endpoint
  api/transfer-database/  # Read-only transfer ecosystems & TPG valuations endpoint
  calendar/               # Benefit Calendar page with monthly & quarterly completion tracking
  card-changes/           # Redirect route to /cards/changes
  cards/                  # Wallet list, Selected Card Changes, and /cards/[id] detail pages
    browse/               # Catalog discovery directory with search, filter bar & quick-add
    changes/              # Credit Card Changes & Policy Updates directory
  optimizer/              # Category Spend Optimizer page
  settings/               # Theme, backup/restore, valuations, reset
  transfer-bonuses/       # Transfer Bonuses tracker (wallet & all-cards)
  transfer-partners/      # Transfer Partners comparison matrix
  globals.css             # Tailwind v4 theme variables & styles
  layout.tsx              # Root layout and providers
  manifest.ts             # PWA manifest
  page.tsx                # Dashboard
components/
  bonuses/                # Transfer bonuses table
  cards/                  # Card artwork, tiles, benefit tracker cards, unified action dialog, monthly/quarterly/annual dialogs, card changes
  layout/                 # Responsive sidebar & mobile navigation
  partners/               # Theme-aware partner logos
  providers/              # Database, Theme, and PWA providers
  ui/                     # Reusable UI primitives
  valuations/             # Decimal-friendly ¢/pt numeric input component
lib/
  hooks/                  # useHydrated, useTrackerData
  server/                 # Server-only CardAPI client, storage helpers, transfer DB, daily sync
  card-changes-data.ts    # 95 curated credit card policy, fee, benefit, and ratio changes
  db.ts                   # Dexie IndexedDB v3 schema
  db-sync.ts              # Non-destructive snapshot & transfer DB merge logic
  default-cache.ts        # Default state caching & monthly spend defaults
  ics-export.ts           # Calendar .ics export for credits, renewals, and bonus expirations
  seed-data.ts            # Curated cards, benefits, bonuses, catalog defaults (SEED_VERSION = 24)
  transfer-catalog.ts     # 12 ecosystems, 59 partners, 205 links, Nov 2026 TPG valuations
  types.ts                # Shared TypeScript interfaces (BenefitResetPeriod, CreditCardChange, etc.)
  utils.ts                # Date, formatting, term reset info, monthly & quarterly completion, contrast helpers
  valuations.ts           # Per-program/per-currency valuation resolver & presets
public/
  airlines/               # Airline partner logos (48 light & 48 dark PNGs)
  cards/                  # Standardized retina card artwork (57 transparent 1000x630 PNGs)
  hotels/                 # Hotel partner logos (9 light & 9 dark PNGs)
  rail/                   # Rail partner logos (1 light & 1 dark PNG)
  apple-touch-icon.png    # Apple touch icon (180x180)
  icon-192.png            # PWA / app icon (192x192)
  icon-512.png            # PWA / app icon (512x512)
  sw.js                   # Offline-capable service worker
instrumentation.ts        # Registers the daily server sync scheduler on Node servers
```
