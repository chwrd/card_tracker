# howcard

[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-black?style=flat&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.0-blue?style=flat&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=flat&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4.0-38bdf8?style=flat&logo=tailwindcss)](https://tailwindcss.com/)
[![Dexie.js](https://img.shields.io/badge/Dexie.js-v4.4.7-22c55e?style=flat)](https://dexie.org/)
[![PWA](https://img.shields.io/badge/PWA-Offline_Ready-purple?style=flat)](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat)](LICENSE)

An offline-first personal credit card portfolio manager, statement credit tracker, transfer partner comparison matrix, and spend optimizer. Built with **Next.js 16 (Turbopack)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Dexie.js (IndexedDB)**.

**Live Application:** [https://howcard.vercel.app/](https://howcard.vercel.app/)

**Card database last updated:** January 1, 2027 (`SEED_VERSION = 270105` · TPG transfer guide: December 28, 2026 · TPG valuations: December 1, 2026)

---

## Project Highlights & Performance

Designed as a **zero-backend-login, offline-first** financial web app with fast initial load, low CDN bandwidth, and deterministic client-side persistence:

| Area | Metric / Implementation |
|---|---|
| **Asset Optimization** | Converted all card images from PNG (**43.24 MB** initial 68-card suite) to 640px-wide transparent WebP (**1.52 MB** initial — **-96.5% / 41.73 MB saved**, now **109 unique WebPs** covering 112 cards) and compressed app icons, served statically (`unoptimized={true}`) with backwards-compatible `.png → .webp` URL normalization. |
| **Load Time & Sync** | **0ms non-blocking first paint** from local IndexedDB (`HowCardDB` v3 via Dexie.js), split read/write context selectors preventing unrelated re-renders, lazy `next/dynamic` route tabs, dynamic static-catalog loaders, and edge-cached `/api/catalog-snapshot` & `/api/transfer-database` (`s-maxage=86400, stale-while-revalidate=3600`). |
| **Bundle & Storage** | Keeps ~300 KB of live snapshot JSON and heavy static catalogs out of cold route JS chunks via dynamic `import()` loaders (`lib/data-loaders.ts`); uses slim `localStorage` delta caching, segmented offline SW (`howcard-shell-v4` / `howcard-static-v4` / `howcard-media-v4` / `howcard-api-v4`), and compact v4 delta JSON backups (`schemaVersion: 4`, `format: "delta"`, ~5–20 KB, plus v3 full snapshots) with dry-run preview. |
| **Catalog & Domain Scale** | **112** curated cards (**436** earn rates & **432** benefits) + live CardAPI catalog sync (611+ US cards upstream), **59** transfer partners across **12** ecosystems (**210** links), **20** transfer bonuses, and **154** sourced policy/fee/devaluation updates (2024–2027). |
| **Engineering Invariants** | React 19 SSR-safe hydration (`useSyncExternalStore`), timezone-safe local date arithmetic, strict isolation of monetary statement credits from soft perks in break-even math, and universal `.ics` calendar export. |

---

### Performance & Data Reduction Benchmarks

| Optimization | Previous | Current | Improvement |
|---|---|---|---|
| **Card Artwork Suite (initial 68 cards)** | `43.24 MB` (1000×630 PNGs)<br>`████████████████████` | `1.52 MB` (640px WebPs)<br>`█░░░░░░░░░░░░░░░░░░░` | **`-96.5%`** (`41.73 MB` saved · `28.4×` smaller) |
| **Est. Full-Catalog Transfer @ 10 Mbps** | `~34,592 ms` (`34.6s`)<br>`████████████████████` | `~1,216 ms` (`1.2s`)<br>`█░░░░░░░░░░░░░░░░░░░` | **`-96.5%`** (`~33,376 ms` saved · `28.4×` faster) |
| **Initial Render Network Blocking** | `1,500 ms+` (sync/upstream wait)<br>`████████████████████` | `0 ms` (local IndexedDB first)<br>`░░░░░░░░░░░░░░░░░░░░` | **`-100%`** (`0 ms` blocking; background SWR sync) |
| **Live Catalog JSON in JS Bundle** | `288.5 KB` (if bundled)<br>`████████████████████` | `0 KB` (async API + delta cache)<br>`░░░░░░░░░░░░░░░░░░░░` | **`-100%`** (`288.5 KB` excluded from JS bundle) |

```mermaid
xychart-beta
  title "Full Card Artwork Payload (MB) — Lower is Better"
  x-axis ["Previous (65 PNGs)", "Current (65 WebPs)"]
  y-axis "Size (MB)" 0 --> 45
  bar [43.24, 1.52]
```

<sub>*Estimated transfer times (`34,592 ms → 1,216 ms`) are calculated from measured asset sizes (`43.24 MB → 1.52 MB`) at 10 Mbps; actual load times vary with browser cache and connection speed.*</sub>

---

## Why howcard?

Most credit card portfolio apps either require linking sensitive bank credentials through third-party aggregators or rely on misleading "coupon book" calculations that artificially inflate card returns by counting non-monetary soft perks as cash savings.

**howcard** solves this with a private, honest, and offline-first design:

- 🛡️ **100% Privacy & Offline-First:** Your card data, logged credits, and notes stay entirely in your browser's local IndexedDB. No accounts, no logins, no cloud databases, and no bank credentials required.
- 💰 **Honest Break-Even Accounting:** Financial KPIs, net wallet value, and break-even calculations strictly isolate **monetary statement credits** from soft perks (lounge passes, travel protections, status). An annual fee is only offset by actual dollars saved.
- 📅 **Granular Month & Quarter Tracking:** Monthly (Uber, Resy, DoorDash) and quarterly (Hilton) credits feature interactive checklists with individual checkmarks, customizable **Perceived Value ($)** overrides, and scheduled end-date tracking for limited-term partner benefits. Credits start at $0 used so you only track what you actually redeem.
- ✈️ **Unified Transfer Hub:** Master matrix comparing 59 airline, hotel, and rail partners across 12 transfer ecosystems, with active promotional bonus tracking, countdowns, and December 1, 2026 TPG valuation benchmarks.
- ⚡ **Category Spend Optimizer:** Ranks your wallet cards by effective return percentage (`Multiplier × Point Valuation`) for every spend category and compares your monthly return against a flat 2% cash-back baseline.
- 📰 **154 Curated Policy Shifts & Devaluations (2024–2027):** Dedicated intelligence tracking fee hikes, benefit adjustments, points devaluations, transfer partner & ratio shifts (e.g. Bilt Hyatt 4:3, Hyatt 5-tier chart, Citi Choice/iPrefer cuts), and upcoming benefit sunsets — every entry linked directly to its verified source article.
- 🗓️ **Universal iCalendar (.ics) Export:** Export credit expiration deadlines, card annual fee renewals, and transfer bonus end dates to Apple Calendar, Google Calendar, and Microsoft Outlook with one click.

---

## Features

### 📊 Dashboard (`/`)
The centralized command center for your credit card wallet:
- **Financial KPIs:** Uniform 4-up KPI grid covering Active Wallet Cards & Total Annual Fees, Credits Used (with emerald progress bar, utilization percentage, remaining balance, and custom perceived value totals), Break-Even Net Value (with max potential), and Active Transfer Bonuses.
- **Upcoming Expirations & Renewals:** Responsive grid (`Soonest`, `Value`) highlighting up to 15 upcoming statement credit expirations (with optimistic one-click `Mark Used` / `Undo` actions + Undo toast feedback, including H1/H2 `semi_annual` installment tracking) and annual fee renewals (`Soonest` includes renewals and multi-year credits; `Value` focuses on highest-value recurring/annual statement credits), automatically omitting credits past their scheduled `endDate`.
- **Wallet Cards Grid & Reference Table:** Toggle between unified dark-graphite `DashboardCardTile` cards (with miniature artwork, perceived credit utilization, and uniform progress tracks) and a decluttered, sticky-column `WalletReferenceTable` (`All`, `Credits Only`, `Benefits Only`, showing scheduled sunset badges).
- **Scheduled End / Sunset Notices:** Collapsible accordion summary (`SunsetNoticesCard`, collapsed by default) surfacing upcoming partner credit end dates and sunset notes across your active wallet.
- **Active & Past Transfer Bonuses:** Shown when you have active wallet cards, with segmented `Active | Past` tabs displaying filtered transfer bonuses, live bonus ratio badges, expiration countdowns, and quick empty-state shortcuts to Past or All Active bonuses.
- **Empty-Wallet Onboarding:** Clean-slate welcome state offering quick catalog search, custom card creation, or instant loading of the 5-card starter wallet.

### 💳 My Cards & Card Details (`/cards` & `/cards/[id]`)
Manage your personal card portfolio with complete visibility:
- **Portfolio Overview:** Filter wallet cards by issuer or annual fee, view an active-wallet statement credit summary bar (`Credits Available`, `Credits Used`, `Remaining`, `Net Value`), inspect renewal dates, and review personal notes across dense full-artwork `CreditCardTile` cards with gradient scrims.
- **Card Detail View (`/cards/[id]`):** High-contrast dark-graphite hero banner displaying official card artwork, deduplicated issuer/network badges, inline renewal date and `$0 (Waived)` fee status, and a single `Edit` wallet settings modal (with **Annual fee waived**, visibility toggle, and `Remove from Wallet` confirmation).
- **Segregated Benefits:** Dedicated sections for **Statement Credits** (monetary value) and **Card Benefits & Perks** (lounge passes, travel protections, status) with frequency and type filters, per-item **Hide / Unhide** controls (`isHidden`) excluding hidden items from KPIs, break-even math, calendar, dashboard expirations, and `.ics` exports, and automatic exclusion past scheduled `endDate` (with a collapsed-by-default `DiscontinuedBenefitsSection` preserving historical logs and a collapsible `SunsetNoticesCard` showing active end notices).
- **Interactive Tracking Dialogs:**
  - `MonthlyBenefitDialog`: 12-month interactive grid to mark monthly credits used month by month, edit benefit descriptions inline (`BenefitDescriptionEditor`), auto-save **Perceived Value ($)** overrides (`BenefitPerceivedValueEditor`), track trial/promo **Activation Date** (`BenefitActivationEditor`), and inspect scheduled end-date notices.
  - `QuarterlyBenefitDialog`: 4-quarter interactive grid (Q1 Jan–Mar, Q2 Apr–Jun, Q3 Jul–Sep, Q4 Oct–Dec) with inline description editing, auto-saving **Perceived Value ($)** customization, activation-date tracking, and sunset advisories.
  - `AnnualBenefitDialog`: Cardmember-year anniversary tracking based on Last Annual Payment or Card Open Date, with one-click full use, custom spend logging, quick presets, inline description editing, activation-date expiration, sunset banners, and **Perceived Value ($)** overrides.
- **Custom Benefit Fields:** Add custom credits and benefits with optional **Perceived Value ($)**, **End Date**, and **End / Sunset Note** metadata on `/cards/[id]`.
- **Selected Card Changes Widget:** Embedded feed showing recent policy, fee, and ratio updates affecting your active cards with direct article links.
- **Referral Offer Integration:** Elevated "Apply with Referral" CTA button on the hero banner when a referral link is configured, with built-in FTC affiliate disclosure cards.
- **Reset to Default:** Single top-bar action to reset an edited card back to original catalog credits, benefits, and earn rates.

### 🔍 Card Catalog Discovery & Custom Cards (`/cards/browse`)
Explore our pre-loaded library or configure custom cards:
- **Curated US Card Catalog:** Full-text search and filtering by issuer (Chase, Amex, Capital One, Citi, Bilt, U.S. Bank, Wells Fargo, Bank of America, Barclays, Discover), network, annual fee range, and top spend categories across 112 curated cards (plus live synced CardAPI entries, with `Curated | All` filtering and `Rates Only` badges), with a `Grid | Compact List` toggle.
- **One-Click Quick Add:** Add any catalog card directly to your wallet with pre-populated earn rates, statement credits, and transfer ecosystems.
- **Direct Application Links:** Displays "Apply" links on cards with configured referral links, paired with an FTC affiliate disclosure footer.
- **Custom Card Creator (`CustomCardDialog`):** Build custom cards with custom fees, earn multipliers, statement credits (including optional **Perceived Value ($)**, **End Date**, and **End / Sunset Note**), and card styling.
- **Global Quick Search Modal (`CardSearchDialog`):** Press `Cmd/Ctrl + K` (or click Quick Search in the sidebar / mobile top bar) from anywhere in the app to search cards and jump straight to any card detail page.

### ✈️ Unified Transfer Partners & Bonuses Hub (`/transfer-partners`)
A unified command center for airline, hotel, and rail loyalty transfers:
- **3-Way View Switcher:**
  - **Transfer Bonuses (Default):** Real-time tracker with a unified card view, a header `Add Bonus` button, a collapsible `Past Bonuses` section, countdown badges, effective ratio previews, **Hide / Show** toggles (moving hidden promos into a hidden section excluded from dashboard counts and preserved across snapshot syncs), `Activate Now` for upcoming promos, and `Reset Default` actions.
  - **Transfer Partners:** Sticky-header, sticky-first-column matrix comparing transfer options across the ecosystems in your wallet (dynamically scoped to the highest annual fee card per ecosystem to prevent table clutter), with bonus expiry details folded into ratio badges/tooltips.
  - **All Ecosystems:** Comprehensive sticky-scroll matrix across all 12 ecosystems and 59 partners with a multi-select checkbox dropdown (defaulting to Major US Banks) and neutral-backed official issuer logos.
- **Dynamic Partner Matrix:**
  - **Bonus Expiry Sorting:** Partners with active transfer bonuses automatically float to the top of the matrix.
  - **Ratio Badges:** Displays base ratios alongside boosted promotional ratios (e.g., `1:1.3`) and expiration countdowns.
  - **TPG Valuation Badges:** Live cents-per-point (`¢`) valuations based on December 1, 2026 benchmarks.
  - **Card Toggle Pills:** Select or deselect individual cards to highlight overlapping transfer options continuously across all columns (deselecting all shows all 59 partners).
  - **High-Fidelity Partner Logos:** Neutral-backed PNG logos for 48 airlines, 9 hotels, and Amtrak legible in both dark and light modes.
  - **Inline Editing:** Edit transfer ratios, adjust minimum transfer thresholds, or add custom partner connections.
- *Note: `/transfer-bonuses` automatically redirects to `/transfer-partners`.*

### 📅 Benefit Calendar & Calendar Sync (`/calendar`)
Never miss an expiring statement credit or annual fee renewal:
- **Monthly & Yearly Timeline:** View credit expirations and card renewal dates in a 2-column tablet/desktop grid (`1`-column on mobile) or a 12-month bird's-eye view, with an `All Wallet Credits & Utilization` summary bar (`Active Credits`, `Used`, `Remaining`) scoped to perceived values, dimmed completed credits, and one-click `Complete` / `Undo` toast feedback (including H1/H2 `semi_annual` progress).
- **Post-End Automatic Hiding & Sunset Notices:** Benefits past their scheduled `endDate` (including future calendar months after `endDate`) are automatically excluded from totals and grids, with a collapsible `SunsetNoticesCard` listing active sunset notices and excluded ended counts.
- **Granular Progress:** Open `MonthlyBenefitDialog`, `QuarterlyBenefitDialog`, and `AnnualBenefitDialog` directly from calendar rows to log used credits, edit descriptions, or adjust perceived values.
- **Term Countdowns:** Clear countdown badges for all reset frequencies (`Monthly`, `Quarterly`, `Semi-Annual`, `Calendar Year`, `Cardmember Year`, `Every 4 Years`, `One-Time`).
- **Universal iCalendar (.ics) Export:** Click **Export to Calendar (.ics)** to generate a standard iCalendar file containing active statement credit deadlines (automatically omitting benefits past their scheduled end date, clamping deadlines to `endDate`, scaling amounts by perceived value, and including end notices), fee renewals, and transfer bonus expirations. Fully compatible with Google Calendar, Apple Calendar, and Outlook.
- **Statement Closing Advisory:** Built-in guidance on statement closing dates versus calendar month credit posting windows.

### ⚡ Spend Optimizer (`/optimizer`)
Maximize your return on everyday spending:
- **Best Card per Category:** Ranks wallet cards by effective return percentage for Dining, Groceries, Travel, Gas & EV, Transit, Streaming, and Everything Else—filtering out rotating quarterly, entertainment, online-only grocery, and (by default, via toggle) portal-only or single-merchant promo multipliers so general category winners stay accurate.
- **Effective Return Formula:**
  $$\text{Effective Return } (\%) = \text{Earn Multiplier} \times \text{Point Valuation } (\text{cpp})$$
- **Cross-Card Point Pooling:** Automatically upgrades eligible cash-back cards (e.g., Capital One Savor or Quicksilver paired with Venture/Venture X, or Wells Fargo Active Cash paired with Autograph/Journey) to their paired transferable ecosystem valuation when both cards are in your wallet.
- **Visual Breakdown & Monthly Budget Cheat Sheet:** High-contrast dark-graphite `#1 Best Card` hero, emerald vs. slate comparison chart, and monthly spend planner comparing projected annual returns directly against a standard 2% cash-back baseline card.
- **Wallet-Scoped & Deduplicated Point Valuations:** Filter between `My Wallet Currencies` and `All Currencies` with search, toggle between presets (`Default (1¢/pt)`, `TPG Value`, `High Value`), inspect inline `TpgValuationHelp` popovers with direct links to TPG Monthly Valuations and `/optimizer#valuations`, or enter custom 2-decimal cents-per-point valuations via `ValuationNumberInput` with embedded `¢` adornments.

### 📰 Credit Card Changes & Policy Directory (`/cards/changes`)
Industry-leading tracking directory for credit card policy, fee, and benefit updates:
- **154 Curated Updates (2024–2027):** Tracks major industry shifts, including points devaluations (World of Hyatt 5-tier chart, Chase Sapphire Reserve Points Boost, Hilton 250K cap, Flying Blue award bundles, Aeroplan chart hikes), transfer partner/ratio changes (Bilt Hyatt 4:3, Citi Choice/iPrefer cuts, Amex Cathay 5:4, Chase Cathay/Qantas 1:1), and upcoming benefit sunsets.
- **Smart Filtering & Pagination:** Filter by your wallet cards, issuer, category (annual fee, new benefit, removed benefit, transfer partner, transfer ratio, points devaluation, earn rate, policy, refresh), impact (positive, negative, mixed, neutral), and full-text search across flat paginated cards (`12` at a time + `Load More`) with collapsible bulleted details.
- **Direct Article Linking & History:** Before-and-after values, effective dates, key breakdowns, and **154/154 verified direct source article URLs** — clicking any change card opens its source article in a new tab while keeping `View Card` / `Card Details` links as separate clickable controls on both `/cards/changes` and `SelectedCardChanges`.
- *Note: `/card-changes` automatically redirects to `/cards/changes`.*

### ⚙️ Settings & Privacy (`/settings`)
- **Dark-First Theme Controls:** Instant dark-first, light (`[data-theme="light"]`), and system appearance switching.
- **Point Valuations:** Includes Amex Membership Rewards alongside wallet currencies in a balanced 6-card grid with `ValuationNumberInput`.
- **PWA Capabilities:** Installable web app with full offline support via service worker.
- **Creator Support & Transparency:** Voluntary creator support URLs (when configured via environment variables) with built-in FTC affiliate disclosures.
- **Options & Display Preferences:** Customize **credit recovery period** (`Cardmember year` renewal cycle vs. `Calendar year`), **Hide Global Entry / TSA PreCheck credits** (preserving saved progress), hidden sidebar/mobile navigation routes, and optional toggles to hide the theme switcher or report-issue link.
- **JSON Backup & Restore:** Export compact delta backups (`howcard-backup-YYYY-MM-DD.json`, `schemaVersion: 4`, `format: "delta"`, ~5–20 KB) or full catalog snapshots (`howcard-full-backup-YYYY-MM-DD.json`, `schemaVersion: 3`, `format: "full"`), validate imports with inline error reporting and a dry-run count preview modal (including hidden card/benefit counts), and restore via non-destructive `Merge` or full `Replace`.
- **Pre-Loaded Starter Pack:** One-click button to load the 5-card starter wallet.
- **Local Data Reset:** Wipe local data back to clean defaults anytime via confirmation dialog.

---

## Default Catalog & Starter Wallet

### Clean Slate Onboarding
On initial launch, **howcard starts with an empty wallet** (`0 cards`). This ensures you aren't burdened with deleting sample cards that don't match your wallet. You can immediately search the catalog, create custom cards, or load the sample starter pack with one click.

### Optional 5-Card Starter Pack
For users looking to explore the app with a realistic multi-issuer wallet:

| Card | Annual Fee | Standout Statement Credits | Key Multipliers | Strategic Role |
|---|---|---|---|---|
| **Chase Sapphire Preferred** | $95 | $100 Hotel Credit, $120 DoorDash ($10/mo, ends Dec 2029), $120 Global Entry, 1-yr Apple TV+ | 5x Travel & Lyft, 3x Dining, Online Grocery, Gas & Streaming | Ultimate Rewards transfer hub; primary auto CDW |
| **Amex Gold** | $325 | $120 Dining ($10/mo), $120 Uber Cash ($10/mo), $100 Resy ($50 semi-annual), $84 Dunkin' ($7/mo) | 5x Prepaid Hotels, 4x Dining & U.S. Supermarkets, 3x Airfare | Everyday dining and grocery powerhouse |
| **Capital One Venture X** | $395 | $300 Travel Credit, 10,000 Anniversary Miles ($185 value), $120 Global Entry | 10x Hotels/Cars, 5x Flights, 2x Catch-All | Premium 2x catch-all; airport lounge access |
| **United Explorer** | $150 | $100 United Hotels, $120 Instacart+ ($10/mo), $120 DoorDash ($10/mo), $100 JSX, $60 Rideshare, $50 Avis/Budget, $120 Global Entry | 5x United Hotels, 2x United & Dining, 1x Other | Free checked bags, priority boarding, United Club passes |
| **World of Hyatt** | $95 | $120 Instacart ($10/mo, ends Dec 2027), $120 DoorDash ($10/mo, ends Dec 2027) | 4x Hyatt, 2x Dining/Airfare/Transit/Fitness | High-value hotel points & annual Cat 1–4 free night cert |

### Pre-Seeded Catalog Data
The local database seeds curated, high-accuracy data (`SEED_VERSION = 270105`):
- **112 US Credit Cards** across major issuers (**436** earn rates, **432** credits & benefits — 198 statement credits, 234 perks/access/insurance; **51** with scheduled `endDate`/`endNote` tracking).
- **59 Transfer Partners** (49 airlines, 9 hotels, 1 rail).
- **12 Transfer Ecosystems** (**210** ecosystem links + **3** card-level overrides).
- **12 Point Valuations** with December 1, 2026 TPG valuation benchmarks (covering 54 valued currencies and loyalty programs, plus Best Western).
- **20 Pre-Loaded Transfer Bonuses** (0 active, 20 historical) with countdown badges and ratio previews.
- **154 Credit Card Policy, Devaluation & Fee Updates** spanning 2024 through 2027 (**154/154** with verified direct source article URLs).
- **112 Standardized Retina Card WebPs** (640px-wide transparent WebPs, $1.586$ CR80 aspect ratio) with procedural CSS canvas fallback.
- **Theme-Aware Partner Logos** (48 airlines, 9 hotels, 1 rail with light/dark variants).

---

## Technical Architecture

```mermaid
flowchart TB
  subgraph Client["Client Browser (0ms Local-First)"]
    direction TB
    Shell["Next.js 16 Static Shell & SW (howcard-shell-v4)<br/>Prerendered App Router · next/dynamic · Asset SWR"]
    Hooks["Split Context Selectors (use-tracker-data.ts)<br/>Read/Write Isolation · Optimistic UI"]
    Dexie[("Dexie.js IndexedDB (HowCardDB v3)<br/>11 Stores: cards, benefits, userCards, transfers")]
    Merge["Non-Destructive Merge (lib/db-sync.ts)<br/>Updates catalog metadata, preserves user data"]
    Validator["Runtime JSON Schema Validator (backup-validation.ts)<br/>v4 Delta + v3 Full + Legacy Migration · Dry-Run Preview"]
    Backup["JSON Backup File<br/>(Import / Export)"]

    Shell <-->|"0ms local render"| Hooks
    Hooks <--> Dexie
    Backup -->|"Untrusted JSON"| Validator
    Validator -->|"Validated Merge / Replace"| Dexie
    Merge -->|"Catalog-only upsert"| Dexie
  end

  subgraph Edge["Serverless / Edge Runtime"]
    direction TB
    ApiSnapshot["GET /api/catalog-snapshot<br/>Cache-Control: s-maxage=86400, swr=3600"]
    ApiTransfer["GET /api/transfer-database<br/>use cache (max) + 24h Edge SWR"]
    Scheduler["Rate-Limited Daily Sync (instrumentation.ts)<br/>24h freshness lock · os.tmpdir fallback"]

    Scheduler --> ApiSnapshot
    Scheduler --> ApiTransfer
  end

  subgraph Upstream["Upstream Sources (Max 11 req/day)"]
    direction LR
    CardAPI["CardAPI<br/>(Max 10 req/day)"]
    WSC["Window Seats Club<br/>(1 req/day)"]
  end

  ApiSnapshot -->|"Background SWR"| Merge
  ApiTransfer -->|"Background SWR"| Merge
  CardAPI -->|"≤10 req/day"| Scheduler
  WSC -->|"1 req/day"| Scheduler
```

### Tech Stack
| Layer | Technologies |
|---|---|
| **Framework** | Next.js 16.4.6 (App Router, Turbopack, Partial Prefetching, Cache Components) |
| **Frontend** | React 19.3.0, TypeScript 5, Tailwind CSS v4, Lucide React, Recharts 3.10.1 |
| **Client Storage** | IndexedDB (`HowCardDB` v3) via Dexie.js 4.4.7 |
| **PWA & Offline** | Web App Manifest (`app/manifest.ts`), Service Worker (`public/sw.js`) |
| **Calendar Sync** | Universal iCalendar `.ics` generator (`lib/ics-export.ts`) |
| **Testing & CI** | Node `node --test` unit & `fake-indexeddb` integration suite (`tests/*.test.ts`, 162 tests) & GitHub Actions CI (`.github/workflows/ci.yml`) |
| **Server Sync** | Node.js `instrumentation.ts`, CardAPI client, Window Seats Club bonus feed |

### Request Budget & Privacy Invariants
- **Zero Client API Requests:** The browser never makes requests to third-party card APIs or financial data aggregators. All communication is with the local read-only endpoints `/api/catalog-snapshot` and `/api/transfer-database`.
- **Strict Server Budget:** The daily server sync makes at most 11 requests per day (up to 10 paginated CardAPI requests with `offset < 1000`, 1 to Window Seats Club), completely insulating the application from rate limits.
- **Serverless Resilience:** Filesystem operations gracefully detect serverless environments (e.g. Vercel) and fall back to `os.tmpdir()/howcard-data` with Next.js revalidation.
- **Non-Destructive Merge:** Client updates from snapshots only update catalog metadata; your custom cards, logged statement credits, active statuses, and personal notes are never overwritten.

---

## Getting Started

### Prerequisites
- Node.js 20+
- `pnpm` (version 12+, configured via `packageManager` in `package.json`)

### Installation
```bash
# Clone the repository
git clone git@github.com:chwrd/card_tracker.git
cd card_tracker

# Install dependencies
pnpm install
```

### Environment Variables (Optional)
To enable daily server-side sync with CardAPI, create a `.env` file:

```env
# Server-only CardAPI Key (optional daily sync)
CARD_API=your_cardapi_key
```

> **Note on Privacy & Security:** `CARD_API` is read exclusively on the server in `lib/server/cardapi.ts` and is never sent to the browser.

### Development & Build Commands
```bash
# Start local development server (Turbopack)
pnpm dev

# Fast synchronous type check
pnpm typecheck

# Run ESLint (React 19 rules with cache)
pnpm lint

# Run unit tests for dates, credits, valuations, and optimizer rates
pnpm test

# Full lint and type check verification
pnpm check

# Create production build (TypeScript check + static prerendering)
pnpm build

# Start production server
pnpm start
```

---

## Project Structure

```text
app/
  about/                  # About & How to Use guide page
  api/catalog-snapshot/   # Read-only daily catalog & bonus snapshot endpoint
  api/transfer-database/  # Read-only transfer ecosystems & TPG valuations endpoint
  calendar/               # Benefit Calendar page with monthly/quarterly tracking & .ics export
  card-changes/           # Redirect route to /cards/changes
  cards/                  # Wallet management, Selected Card Changes, and /cards/[id] detail pages
    browse/               # Card Catalog discovery directory with search, filter bar & quick-add
    changes/              # Credit Card Changes & Policy Updates directory (154 curated shifts)
  landing/                # Public landing & product showcase page
  optimizer/              # Category Spend Optimizer page
  settings/               # Theme, PWA status, validated JSON backup/restore preview, valuations, reset
  support/                # Creator support & card referral links directory (with FTC disclosures)
  transfer-bonuses/       # Redirect route to /transfer-partners
  transfer-partners/      # Unified Transfer Partners & Bonuses Hub (3-way view toggle)
  error.tsx               # Route-level error boundary recovery UI
  global-error.tsx        # Root layout fallback error boundary
  globals.css             # Tailwind CSS v4 design system variables & styles
  layout.tsx              # Root layout mounting ThemeProvider, DatabaseProvider & Sidebar
  manifest.ts             # PWA Web App Manifest
  not-found.tsx           # Custom 404 recovery page
  page.tsx                # Dashboard with KPIs, expiration/renewal alerts & sunset notices
components/
  bonuses/                # Transfer bonuses table & bonus dialogs
  cards/                  # Retina card artwork, detail tab panels, break-even bars, tiles, sunset notices & dialogs
  dashboard/              # Memoized Dashboard KPI row & upcoming expirations/renewals widgets
  landing/                # First-visit gate, hero, preview, and feature showcase components
  layout/                 # Responsive sidebar, mobile navigation & global Cmd/Ctrl+K search
  optimizer/              # Lazy-loaded Spend Optimizer tabs (overview, breakdown, cheatsheet, valuations)
  partners/               # Contrast-plated airline, hotel, rail & issuer logos
  providers/              # Split read/write DatabaseProvider (with Undo toast support), Theme & PWA providers
  referral/               # Affiliate disclosure banners, referral buttons & creator support card
  transfers/              # Lazy-loaded Transfer Hub tabs (bonuses, wallet matrix, all ecosystems)
  ui/                     # Accessible UI primitives (buttons, keyboard-navigable tabs, confirm dialogs, error boundaries, selects, multi-selects, badges, inputs)
  valuations/             # Decimal-safe cents-per-point inputs with embedded ¢/$ adornments
lib/
  hooks/                  # useHydrated, useBreakEven, useTrackerData & granular context slice hooks
  server/                 # Server-only CardAPI client, storage helpers, transfer DB, daily sync
  backup-delta.ts         # Pure compact delta backup diffing & deleted default-ID tombstone helpers
  backup-validation.ts    # Runtime JSON backup schema validator (v4 delta & v3 full), legacy migration & dry-run preview
  break-even.ts           # Annual fee break-even recovery & rewards yield math
  card-artwork.ts         # Pure Node-safe card artwork URL normalization & custom-card isolation
  card-changes-data.ts    # 154 curated policy, fee, devaluation, and ratio changes (154/154 verified sourceUrl)
  card-changes-utils.ts   # Pure card-change category & impact badge label helpers
  cardapi-mapping.ts      # Authoritative CardAPI slug/alias mappings, name normalizers, deduplication
  catalog-constants.ts    # Lightweight client-safe starter card IDs, partner IDs, TPG dates & catalog counts
  data-loaders.ts         # Cached async dynamic-import loaders for heavy static catalogs
  db.ts                   # Dexie IndexedDB v3 schema definitions & backup schema version constants
  db-sync.ts              # Non-destructive snapshot & transfer DB merge logic
  default-cache.ts        # Async default state cache overlay loading seed defaults dynamically
  ics-export.ts           # Universal .ics iCalendar generator for credits, renewals & bonuses
  input-validation.ts     # Pure Node-safe numeric, ISO date, hex color, issuer & URL validators
  optimizer-rates.ts      # Category rate matching & capped annual yield math
  referral-constants.ts   # FTC affiliate disclosure copy and shared referral constants
  referral-links.ts       # Referral links & creator support configuration (SSR-safe sync)
  seed-data.ts            # Curated cards, benefits, bonuses, catalog defaults (SEED_VERSION = 270105)
  spend-defaults.ts       # Default and empty monthly spend category presets
  transfer-catalog.ts     # 12 ecosystems, 59 partners, 210 links, Dec 2026 TPG valuations
  types.ts                # TypeScript interfaces and type definitions
  utils.ts                # Date parsing, reset intervals, semi-annual/credit math, contrast calculations, formatters
  valuations.ts           # Per-program/per-currency valuation resolver, deduplication & presets
public/
  airlines/               # Theme-aware airline partner logos (48 light & 48 dark PNGs)
  cards/                  # Standardized retina card artwork (109 optimized 640px-wide transparent WebPs covering 112 cards)
  hotels/                 # Theme-aware hotel partner logos (9 light & 9 dark PNGs)
  issuers/                # Official bank/issuer logos for transfer ecosystems (14 PNGs)
  rail/                   # Theme-aware rail partner logos (1 light & 1 dark PNG)
  apple-touch-icon.png    # Apple touch icon (180x180)
  icon-192.png            # PWA / app icon (192x192)
  icon-512.png            # Compressed PWA / app icon (512x512, 38.7 KB)
  icon-maskable-512.png   # Full-bleed maskable PWA icon (512x512)
  sw.js                   # Versioned offline service worker (howcard-shell-v4 / static-v4 / media-v4 / api-v4)
scripts/
  convert-cards-to-webp.mjs # Sharp-based PNG-to-WebP card asset optimizer & path rewriter
  optimize-assets.mjs       # Sharp-based PNG PWA icon optimizer
  run-tests.mjs             # Temp-compiled Node test runner with @/ alias loader auto-discovering tests/*.test.ts
tests/
  api-routes.test.ts      # API route handler & daily sync backoff/dedupe tests
  backup-delta.test.ts      # Delta backup diffing, row equality, user-state detection & tombstone tests
  backup-validation.test.ts # Backup schema validation (v4 delta & v3 full), tombstones, migration & preview tests
  cardapi-and-sync.test.ts  # CardAPI mapping, normalization, deduplication & snapshot/transfer DB merge tests
  catalog-integrity.test.ts # Full catalog FK integrity, WebP artwork presence, 4-year seed dates & 154 card-change sourceUrl checks
  core-invariants.test.ts   # Unit tests for dates, credits, hidden-credit exclusion, valuations, break-even & optimizer matching
  default-cache.test.ts     # Default state cache overlay, localStorage validation, legacy cleanup & quota error tests
  design-conventions.test.ts # Design tokens, no native confirm/alert, nav guards, year bounds, RemoveWalletCardDialog & BonusesTab checks
  dexie-integration.test.ts # fake-indexeddb integration tests for Dexie transactions, delta import & sync merges
  ics-export.test.ts        # RFC 5545 iCalendar formatting, escaping, hidden-credit omission & endDate clamping tests
  input-validation.test.ts  # Unit tests for numeric bounds, ISO dates, hex colors, URLs & artwork isolation
  referral-links.test.ts    # Referral link persistence, env fallbacks & validation tests
  server-and-misc.test.ts   # Serverless storage fallback, card-change filters, artwork normalization & referral link/disclosure checks
  transfer-database.test.ts # Server transfer database schema, key formatting & serverless caching tests
  utils-and-dates.test.ts   # Formatting, reset period, renewal tracking & wallet credit summary tests
  valuations-and-optimizer.test.ts # Valuation resolver, presets, paired pooling & optimizer rate selector tests
.github/workflows/ci.yml    # GitHub Actions CI (typecheck, lint, unit tests, production build)
instrumentation.ts          # Node server hook registering the daily server sync scheduler
```

---

## License

This project is licensed under the [MIT License](LICENSE).
