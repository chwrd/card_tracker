# howcard

Offline-first credit card benefits, transfer partner, transfer bonus, and category spend optimization app built with **Next.js 16**, **React 19**, **TypeScript**, and **Dexie.js (IndexedDB)**, supplemented by a once-weekly server-side catalog and transfer bonus snapshot sync.

**Website:** [https://howcard.vercel.app/](https://howcard.vercel.app/)

## Features

- **Dashboard (`/`)**: At-a-glance KPI summary, wallet card grid with a `Wallet Reference Table` toggle, empty-wallet onboarding (`Restore Default 5 Cards`), annual fee break-even chart, upcoming credit expirations (with one-click `Mark Used`) and card renewals, and current/past transfer bonuses (`Cards` / `Reference Table` toggle plus `Past Bonuses` table).
- **My Cards (`/cards` & `/cards/[id]`)**: Manage wallet cards, filter by issuer or annual fee, edit renewal dates, active status, and personal notes, view the `Wallet Reference Table`, restore the default 5 wallet cards, and inspect or customize benefits, earn rates, and transfer partners per card (including live offer and application rules banners on card detail pages).
- **Transfer Partners (`/transfer-partners`)**: Compare airline, hotel, and rail transfer ratios across your active wallet cards with card-selection toggle pills (deselecting all shows all 59 partners), a **Bonus Expiry** column sorting active transfer bonuses first, boosted + base ratio badges, TPG cents-per-point (`¢`) badges, light/dark partner logos, filters by partner type, alliance, or `Shared Only` overlaps, inline ratio/minimum-transfer editing, and custom partner creation with multi-card linking.
- **Transfer Bonuses (`/transfer-bonuses`)**: Track Active, Upcoming, and Historical transfer promotions with a `Filter: My Wallet Only` toggle, countdown badges, effective ratio previews, add/edit/end/reactivate/delete actions, and **Current Bonuses**, **Current Bonuses Table**, and **Past Bonuses** views.
- **Benefit Calendar (`/calendar`)**: Monthly calendar and 12-month yearly overview of statement credit reset dates and card renewals, plus credit utilization tracking, period advancement, and card/status filters.
- **Spend Optimizer (`/optimizer`)**: Category spend advisor ranking wallet cards by effective return percentage (`Earn Multiplier × Point Valuation`), monthly spend budget cheat sheet vs. a flat 2% baseline, and editable per-program/per-currency point valuations with `Conservative` / `TPG Defaults` / `High Transfer Value` presets and TPG reference rates.
- **About & How to Use (`/about`)**: Built-in user guide linked from the brand header and **How to Use** navigation button, featuring a 4-step quick-start walkthrough, starter wallet summary, page-by-page feature directory, and privacy/backup/transfer tips.
- **Settings (`/settings`)**: Light/Dark/System theme switching, PWA install status, automatic weekly sync timestamps, full JSON backup export (`howcard-backup-YYYY-MM-DD.json`) and import (`Merge` or `Replace All`), editable per-program/per-currency point valuations, `Restore Default 5 Cards`, and local data reset.

## Default Pre-Seeded Wallet & Data

On first load, howcard seeds local IndexedDB (`HowCardDB` v3, `SEED_VERSION = 15` in `lib/seed-data.ts`) with 5 default wallet cards:

- **Hilton Honors Amex Surpass**
- **Delta SkyMiles Platinum Amex**
- **Capital One Venture X**
- **Chase Sapphire Preferred**
- **United Explorer Card**

The local database also seeds curated catalog data from `lib/seed-data.ts` and `lib/transfer-catalog.ts`: **56 US credit cards** (**206** earn rates and **96** benefits, with the UI scoped to the 5 target wallet cards via `TARGET_CARD_ID_SET`), **59 airline/hotel/rail transfer partners** (49 airlines, 9 hotels, 1 rail), **12 transfer ecosystems** (**205** ecosystem transfer links + **3** card-level ratio exception overrides joined dynamically in the browser), **12 default point currency valuations** aligned with **36 November 2026 TPG valuation benchmarks** across currencies, airlines, and hotels (**34** TPG-valued transfer partners, **9** TPG-valued ecosystems, and **1** non-ecosystem hotel entry for Best Western Rewards in `otherTpgValuations`), and **14 pre-loaded transfer bonuses** (10 active, 4 historical).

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

Create a `.env` file if you want the server's weekly sync to fetch card metadata from CardAPI:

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

## Weekly Server Sync & Transfer Database Architecture

- At server startup (`instrumentation.ts`), `startWeeklyServerSyncScheduler()` (`lib/server/weekly-sync.ts`) checks once every 24 hours whether 7 days (`WEEKLY_INTERVAL_MS`) have passed since the last snapshot (skipped during builds and on ephemeral serverless runtimes detected via `isServerlessRuntime()` in `lib/server/storage.ts`).
- Upstream fetches from CardAPI (`https://api.cardapi.dev`) and Window Seats Club (`https://windowseatsclub.com/api/v1/bonuses.json`) are cached on disk at `data/weekly-snapshot.json` (gitignored via `/data/`). On serverless or read-only filesystems (e.g., Vercel), `lib/server/storage.ts` falls back to `os.tmpdir()/howcard-data` with Next.js 7-day fetch revalidation (`WEEKLY_INTERVAL_MS`) and falls back to bundled `data/` files on read.
- The curated transfer ecosystems, partner links, and TPG monthly valuations (`lib/transfer-catalog.ts`) are persisted by `getServerTransferDatabase()` (`lib/server/transfer-database.ts`) at `data/transfer-database.json` (`schemaVersion: 4`, skipping disk writes in serverless) and exposed via read-only `GET /api/transfer-database` (`app/api/transfer-database/route.ts` with `"use cache"` / `cacheLife("max")`).
- The read-only endpoint `GET /api/catalog-snapshot` (`app/api/catalog-snapshot/route.ts`) serves the cached weekly snapshot along with a `transferDbUpdatedAt` version key. Clients merge card and bonus updates non-destructively into IndexedDB via `mergeWeeklySnapshotIntoDb()` (`lib/db-sync.ts`) and fetch `/api/transfer-database` via `mergeTransferDatabaseIntoDb()` whenever `transferDbUpdatedAt` changes.

## Project Structure

```text
app/
  about/                  # About & How to Use guide page
  api/catalog-snapshot/   # Read-only cached weekly snapshot endpoint
  api/transfer-database/  # Read-only transfer ecosystems & TPG valuations endpoint
  calendar/               # Benefit Calendar page
  cards/                  # Wallet list and /cards/[id] detail pages
  optimizer/              # Category Spend Optimizer page
  settings/               # Theme, backup/restore, valuations, reset
  transfer-bonuses/       # Transfer Bonuses tracker
  transfer-partners/      # Transfer Partners comparison matrix
  globals.css             # Tailwind v4 theme variables & styles
  layout.tsx              # Root layout and providers
  manifest.ts             # PWA manifest
  page.tsx                # Dashboard
components/
  bonuses/                # Transfer bonuses table
  cards/                  # Card artwork, card tiles, wallet table, add dialog
  layout/                 # Responsive sidebar & mobile navigation
  partners/               # Theme-aware partner logos
  providers/              # Database, Theme, and PWA providers
  ui/                     # Reusable UI primitives
  valuations/             # Decimal-friendly ¢/pt numeric input component
lib/
  hooks/                  # useHydrated, useTrackerData
  server/                 # Server-only CardAPI client, storage helpers, transfer DB, weekly sync
  db.ts                   # Dexie IndexedDB v3 schema
  db-sync.ts              # Non-destructive snapshot & transfer DB merge logic
  default-cache.ts        # Default state caching & monthly spend defaults
  seed-data.ts            # Curated cards, benefits, bonuses, wallet defaults
  transfer-catalog.ts     # 12 ecosystems, 59 partners, 205 links, Nov 2026 TPG valuations
  types.ts                # Shared TypeScript interfaces
  utils.ts                # Date, formatting, contrast, and category helpers
  valuations.ts           # Per-program/per-currency valuation resolver & presets
public/
  airlines/               # Airline partner logos (48 light & 48 dark PNGs)
  cards/                  # Target card artwork PNGs (5 PNGs)
  hotels/                 # Hotel partner logos (9 light & 9 dark PNGs)
  rail/                   # Rail partner logos (1 light & 1 dark PNG)
  apple-touch-icon.png    # Apple touch icon (180x180)
  icon-192.png            # PWA / app icon (192x192)
  icon-512.png            # PWA / app icon (512x512)
  sw.js                   # Offline-capable service worker
instrumentation.ts          # Registers the weekly server sync scheduler on Node servers
```
