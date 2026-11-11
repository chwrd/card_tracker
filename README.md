# howcard

Offline-first credit card benefits, transfer partner, transfer bonus, and category spend optimization app built with **Next.js 16**, **React 19**, **TypeScript**, and **Dexie.js (IndexedDB)**, supplemented by a once-weekly server-side catalog and transfer bonus snapshot sync.

**Website:** [https://howcard.vercel.app/](https://howcard.vercel.app/)

## Features

- **Dashboard (`/`)**: At-a-glance KPI summary, wallet card grid with a Wallet Reference Table toggle, annual fee break-even chart, upcoming credit expirations and card renewals, and active/historical transfer bonuses with a Transfer Bonuses Reference Table toggle.
- **My Cards (`/cards` & `/cards/[id]`)**: Manage wallet cards, filter by issuer or annual fee, edit renewal dates and personal notes, restore the default 5 wallet cards, and inspect or customize benefits, earn rates, and transfer partners per card (including live offer and application rules banners on card detail pages).
- **Transfer Partners (`/transfer-partners`)**: Compare airline, hotel, and rail transfer ratios across your active wallet cards with card-selection toggle pills, an **Expiry Date** column sorting active transfer bonuses first, TPG cents-per-point (`¢`) badges, light/dark partner logos, filters by partner type, alliance, or shared overlaps, inline ratio editing, and custom partner creation.
- **Transfer Bonuses (`/transfer-bonuses`)**: Track Active, Upcoming, and Historical transfer promotions with countdown badges, add/edit/toggle bonuses, and view the Transfer Bonuses Reference Table.
- **Benefit Calendar (`/calendar`)**: Monthly calendar and 12-month yearly overview of statement credit reset dates and card renewals, plus credit utilization tracking.
- **Spend Optimizer (`/optimizer`)**: Category spend advisor ranking wallet cards by effective return percentage (`Earn Multiplier × Point Valuation`), monthly spend budget cheat sheet vs. a flat 2% baseline, and editable per-program/per-currency point valuations with `Conservative` / `TPG Defaults` / `High Transfer Value` presets and TPG reference rates.
- **Settings (`/settings`)**: Light/Dark/System theme switching, PWA install status, weekly sync status, full JSON backup export (`howcard-backup-YYYY-MM-DD.json`) and import (`Merge` or `Replace All`), editable per-program/per-currency point valuations, and local data reset.

## Default Pre-Seeded Wallet & Data

On first load, howcard seeds local IndexedDB (`HowCardDB` v3, `SEED_VERSION = 14` in `lib/seed-data.ts`) with 5 default wallet cards:

- **Hilton Honors Amex Surpass**
- **Delta SkyMiles Platinum Amex**
- **Capital One Venture X**
- **Chase Sapphire Preferred**
- **United Explorer Card**

The local database also seeds curated catalog data from `lib/seed-data.ts` and `lib/transfer-catalog.ts`: **56 US credit cards** (**206** earn rates and **96** benefits, with the UI scoped to the 5 target wallet cards via `TARGET_CARD_ID_SET`), **59 airline/hotel/rail transfer partners** (49 airlines, 9 hotels, 1 rail), **12 transfer ecosystems** (**205** ecosystem transfer links + **3** card-level ratio exception overrides joined dynamically in the browser), **12 default point currency valuations** backed by **36 November 2026 TPG valuation entries** (plus **1** non-ecosystem hotel entry for Best Western Rewards), and **10 pre-loaded transfer bonuses** (8 active, 2 historical).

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

- At server startup (`instrumentation.ts`), `startWeeklyServerSyncScheduler()` (`lib/server/weekly-sync.ts`) checks once every 24 hours whether 7 days (`WEEKLY_INTERVAL_MS`) have passed since the last snapshot.
- Upstream fetches from CardAPI (`https://api.cardapi.dev`) and Window Seats Club (`https://windowseatsclub.com/api/v1/bonuses.json`) are cached on disk at `data/weekly-snapshot.json` (gitignored via `/data/`).
- The curated transfer ecosystems, partner links, and TPG monthly valuations (`lib/transfer-catalog.ts`) are persisted on disk by `getServerTransferDatabase()` (`lib/server/transfer-database.ts`) at `data/transfer-database.json` (`schemaVersion: 4`) and exposed via read-only `GET /api/transfer-database` (`app/api/transfer-database/route.ts`).
- The read-only endpoint `GET /api/catalog-snapshot` (`app/api/catalog-snapshot/route.ts`) serves the cached weekly snapshot along with a `transferDbUpdatedAt` version key. Clients merge card and bonus updates non-destructively into IndexedDB via `mergeWeeklySnapshotIntoDb()` (`lib/db-sync.ts`) and fetch `/api/transfer-database` via `mergeTransferDatabaseIntoDb()` whenever `transferDbUpdatedAt` changes.

## Project Structure

```text
app/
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
  server/                 # Server-only CardAPI client, transfer DB, weekly sync
  db.ts                   # Dexie IndexedDB v3 schema
  db-sync.ts              # Non-destructive snapshot & transfer DB merge logic
  default-cache.ts        # Default state caching & monthly spend defaults
  seed-data.ts            # Curated cards, benefits, bonuses, wallet defaults
  transfer-catalog.ts     # 12 ecosystems, 59 partners, 205 links, Nov 2026 TPG valuations
  types.ts                # Shared TypeScript interfaces
  utils.ts                # Date, formatting, contrast, and category helpers
  valuations.ts           # Per-program/per-currency valuation resolver & presets
public/
  airlines/               # Airline partner logos (light & dark variants)
  cards/                  # Target card artwork PNGs
  hotels/                 # Hotel partner logos (light & dark variants)
  rail/                   # Rail partner logos (light & dark variants)
  apple-touch-icon.png    # Apple touch icon (180x180)
  icon-192.png            # PWA / app icon (192x192)
  icon-512.png            # PWA / app icon (512x512)
  sw.js                   # Offline-capable service worker
instrumentation.ts          # Registers the weekly server sync scheduler
```
