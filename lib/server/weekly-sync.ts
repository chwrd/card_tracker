import fs from "node:fs/promises";
import path from "node:path";
import {
  cardApiFetch,
  getCardApiKey,
  normalizeCardApiCard,
  type CardApiRawCard,
} from "@/lib/server/cardapi";
import type { LiveCardCandidate, TransferBonus } from "@/lib/types";
import { toISODateString } from "@/lib/utils";

export const WEEKLY_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000; // Check daily whether 7 days elapsed

const SNAPSHOT_DIR = path.join(process.cwd(), "data");
const SNAPSHOT_PATH = path.join(SNAPSHOT_DIR, "weekly-snapshot.json");

export interface WeeklyCatalogSnapshot {
  fetchedAt: string;
  nextSyncAt: string;
  cards: LiveCardCandidate[];
  bonuses: TransferBonus[];
  attribution?: string;
}

interface RawListResponse {
  data: CardApiRawCard[];
  total?: number;
}

interface WindowSeatsBonus {
  id: string;
  program: string;
  partner: string;
  partner_id: string;
  percent: number;
  starts?: string | null;
  ends?: string | null;
  status: string;
  confidence?: string;
  targeted?: boolean;
  terms?: string | null;
  notes?: string | null;
}

interface WindowSeatsResponse {
  attribution?: string;
  bonuses?: WindowSeatsBonus[];
}

const PROGRAM_TO_CARD_ID: Record<string, string> = {
  "chase-ur": "card-chase-sapphire-preferred",
  "amex-mr": "card-amex-gold",
  "citi-ty": "card-citi-strata-premier",
  "capital-one": "card-capital-one-venture-x",
  bilt: "card-bilt-mastercard",
  "wells-fargo": "card-wf-autograph-journey",
};

const PARTNER_SLUG_MAP: Record<string, string> = {
  "marriott-bonvoy": "partner-marriott-bonvoy",
  "virgin-red": "partner-virgin-atlantic-flying-club",
  "virgin-atlantic-flying-club": "partner-virgin-atlantic-flying-club",
  "asia-miles": "partner-cathay-pacific-asia-miles",
  "british-airways-club": "partner-british-airways-avios",
  avios: "partner-british-airways-avios",
  "flying-blue": "partner-air-france-klm-flying-blue",
  aeroplan: "partner-air-canada-aeroplan",
  "hilton-honors": "partner-hilton-honors",
  "ihg-one-rewards": "partner-ihg-one-rewards",
  "world-of-hyatt": "partner-world-of-hyatt",
  "wyndham-rewards": "partner-wyndham-rewards",
  "choice-privileges": "partner-choice-privileges",
  "accor-live-limitless": "partner-accor-live-limitless",
  lifemiles: "partner-avianca-lifemiles",
  "jetblue-trueblue": "partner-jetblue-trueblue",
  "qatar-privilege-club": "partner-qatar-airways-privilege-club",
  "iberia-club": "partner-iberia-plus",
  "aer-lingus-aerclub": "partner-aer-lingus-aerclub",
  krisflyer: "partner-singapore-krisflyer",
  "emirates-skywards": "partner-emirates-skywards",
  "united-mileageplus": "partner-united-mileageplus",
  "delta-skymiles": "partner-delta-skymiles",
  "ana-mileage-club": "partner-ana-mileage-club",
  "qantas-frequent-flyer": "partner-qantas-frequent-flyer",
  "turkish-miles-and-smiles": "partner-turkish-airlines-miles-smiles",
  "etihad-guest": "partner-etihad-guest",
  "southwest-rapid-rewards": "partner-southwest-rapid-rewards",
  "alaska-mileage-plan": "partner-alaska-airlines-mileage-plan",
  "american-aadvantage": "partner-american-airlines-aadvantage",
};

const globalStore = globalThis as unknown as {
  __cardTrackerSnapshotCache?: WeeklyCatalogSnapshot | null;
  __cardTrackerRefreshPromise?: Promise<WeeklyCatalogSnapshot | null> | null;
  __cardTrackerSchedulerStarted?: boolean;
};

async function readSnapshotFromDisk(): Promise<WeeklyCatalogSnapshot | null> {
  if (globalStore.__cardTrackerSnapshotCache) {
    return globalStore.__cardTrackerSnapshotCache;
  }
  try {
    const raw = await fs.readFile(SNAPSHOT_PATH, "utf8");
    const parsed = JSON.parse(raw) as WeeklyCatalogSnapshot;
    if (parsed && typeof parsed.fetchedAt === "string" && Array.isArray(parsed.cards)) {
      globalStore.__cardTrackerSnapshotCache = parsed;
      return parsed;
    }
  } catch {
    // file does not exist yet or unreadable
  }
  return null;
}

function isSnapshotFresh(snapshot: WeeklyCatalogSnapshot | null): boolean {
  if (!snapshot) return false;
  const fetchedMs = Date.parse(snapshot.fetchedAt);
  if (Number.isNaN(fetchedMs)) return false;
  return Date.now() - fetchedMs < WEEKLY_INTERVAL_MS;
}

async function fetchCardApiWeeklyCards(): Promise<LiveCardCandidate[]> {
  if (!getCardApiKey()) return [];

  const cards: LiveCardCandidate[] = [];
  let offset = 0;
  const limit = 100;
  let total = Infinity;

  while (offset < total && offset < 500) {
    const res = await cardApiFetch<RawListResponse>(
      `/v1/cards?country=US&limit=${limit}&offset=${offset}`
    );
    if (!res.ok) {
      console.warn(`[weekly-sync] CardAPI fetch stopped: ${res.error}`);
      break;
    }
    const batch = (res.data.data ?? [])
      .filter((c) => !c.is_discontinued)
      .map(normalizeCardApiCard);
    cards.push(...batch);
    total = res.data.total ?? batch.length;
    if (batch.length === 0) break;
    offset += limit;
  }

  return cards;
}

async function fetchWeeklyTransferBonuses(): Promise<{
  bonuses: TransferBonus[];
  attribution?: string;
}> {
  try {
    const res = await fetch("https://windowseatsclub.com/api/v1/bonuses.json", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return { bonuses: [] };

    const payload = (await res.json()) as WindowSeatsResponse;
    const today = toISODateString(new Date());
    const bonuses: TransferBonus[] = [];

    for (const b of payload.bonuses ?? []) {
      const cardId = PROGRAM_TO_CARD_ID[b.program];
      const partnerId = PARTNER_SLUG_MAP[b.partner_id];
      if (!cardId || !partnerId || !b.ends) continue;

      const noteParts = [
        b.terms || b.notes || `${b.percent}% transfer bonus to ${b.partner}`,
        b.targeted ? "(Targeted offer)" : null,
        `Source: Window Seats Club (${b.confidence ?? "verified"})`,
      ].filter(Boolean);

      bonuses.push({
        id: `live-wsc-${b.id}`,
        cardId,
        partnerId,
        bonusPercent: b.percent,
        startDate: b.starts ?? b.ends,
        endDate: b.ends,
        notes: noteParts.join(" • "),
        isActive: b.status === "active" && b.ends >= today,
      });
    }

    return { bonuses, attribution: payload.attribution };
  } catch {
    return { bonuses: [] };
  }
}

async function performWeeklyRefresh(
  existing: WeeklyCatalogSnapshot | null
): Promise<WeeklyCatalogSnapshot | null> {
  const [cards, bonusResult] = await Promise.all([
    fetchCardApiWeeklyCards(),
    fetchWeeklyTransferBonuses(),
  ]);

  if (cards.length === 0 && bonusResult.bonuses.length === 0) {
    return existing;
  }

  const now = new Date();
  const next = new Date(now.getTime() + WEEKLY_INTERVAL_MS);
  const snapshot: WeeklyCatalogSnapshot = {
    fetchedAt: now.toISOString(),
    nextSyncAt: next.toISOString(),
    cards: cards.length > 0 ? cards : (existing?.cards ?? []),
    bonuses: bonusResult.bonuses.length > 0 ? bonusResult.bonuses : (existing?.bonuses ?? []),
    attribution: bonusResult.attribution ?? existing?.attribution,
  };

  globalStore.__cardTrackerSnapshotCache = snapshot;

  try {
    await fs.mkdir(SNAPSHOT_DIR, { recursive: true });
    await fs.writeFile(SNAPSHOT_PATH, JSON.stringify(snapshot), "utf8");
  } catch (err) {
    console.warn("[weekly-sync] Unable to persist snapshot to disk:", err);
  }

  return snapshot;
}

/**
 * Returns the server-cached weekly snapshot. Only initiates an upstream fetch
 * when no snapshot exists yet or at least 7 days have passed since the last sync.
 */
export async function getWeeklyCatalogSnapshot(): Promise<WeeklyCatalogSnapshot | null> {
  const existing = await readSnapshotFromDisk();
  if (isSnapshotFresh(existing)) {
    return existing;
  }

  if (!globalStore.__cardTrackerRefreshPromise) {
    globalStore.__cardTrackerRefreshPromise = performWeeklyRefresh(existing).finally(() => {
      globalStore.__cardTrackerRefreshPromise = null;
    });
  }

  return globalStore.__cardTrackerRefreshPromise;
}

/**
 * Starts the server-side weekly scheduler once per Node.js process.
 */
export function startWeeklyServerSyncScheduler(): void {
  if (globalStore.__cardTrackerSchedulerStarted) return;
  globalStore.__cardTrackerSchedulerStarted = true;

  // Initial check shortly after server boot
  const bootTimer = setTimeout(() => {
    void getWeeklyCatalogSnapshot();
  }, 1500);
  bootTimer.unref?.();

  // Periodic check every 24h; actual upstream fetch is gated by WEEKLY_INTERVAL_MS (7 days)
  const interval = setInterval(() => {
    void getWeeklyCatalogSnapshot();
  }, CHECK_INTERVAL_MS);
  interval.unref?.();
}

