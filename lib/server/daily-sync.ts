import {
  cardApiFetch,
  getCardApiKey,
  normalizeCardApiCard,
  type CardApiRawCard,
} from "@/lib/server/cardapi";
import {
  getServerDataJsonMtimeMs,
  getUpstreamFetchCacheInit,
  isServerlessRuntime,
  readServerDataJson,
  writeServerDataJson,
} from "@/lib/server/storage";
import {
  getServerTransferDatabase,
  getTransferDatabaseKey,
} from "@/lib/server/transfer-database";
import { PARTNER_IDS } from "@/lib/transfer-catalog";
import type { LiveCardCandidate, TransferBonus } from "@/lib/types";
import { toISODateString } from "@/lib/utils";

export const DAILY_INTERVAL_MS = 24 * 60 * 60 * 1000; // 1 day (daily checks)
const DAILY_INTERVAL_SECONDS = Math.floor(DAILY_INTERVAL_MS / 1000); // 86400 seconds
const CHECK_INTERVAL_MS = 60 * 60 * 1000; // Check hourly whether 24 hours elapsed

const SNAPSHOT_FILENAME = "daily-snapshot.json";

export interface DailyCatalogSnapshot {
  fetchedAt: string;
  nextSyncAt: string;
  cards: LiveCardCandidate[];
  bonuses: TransferBonus[];
  attribution?: string;
  transferDbUpdatedAt?: string;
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
  "us-bank": "card-usbank-altitude-reserve",
};

const PARTNER_SLUG_MAP: Record<string, string> = {
  "marriott-bonvoy": PARTNER_IDS.MARRIOTT,
  "virgin-red": PARTNER_IDS.VIRGIN_RED,
  "virgin-atlantic-flying-club": PARTNER_IDS.VIRGIN_ATLANTIC,
  "asia-miles": PARTNER_IDS.CATHAY,
  "british-airways-club": PARTNER_IDS.BRITISH_AIRWAYS,
  avios: PARTNER_IDS.BRITISH_AIRWAYS,
  "flying-blue": PARTNER_IDS.AIR_FRANCE_KLM,
  aeroplan: PARTNER_IDS.AIR_CANADA,
  "hilton-honors": PARTNER_IDS.HILTON,
  "ihg-one-rewards": PARTNER_IDS.IHG,
  "world-of-hyatt": PARTNER_IDS.HYATT,
  "wyndham-rewards": PARTNER_IDS.WYNDHAM,
  "choice-privileges": PARTNER_IDS.CHOICE,
  "accor-live-limitless": PARTNER_IDS.ACCOR,
  "i-prefer": PARTNER_IDS.I_PREFER,
  "leaders-club": PARTNER_IDS.LEADERS_CLUB,
  lifemiles: PARTNER_IDS.AVIANCA,
  "jetblue-trueblue": PARTNER_IDS.JETBLUE,
  "qatar-privilege-club": PARTNER_IDS.QATAR,
  "iberia-club": PARTNER_IDS.IBERIA,
  "aer-lingus-aerclub": PARTNER_IDS.AER_LINGUS,
  "finnair-plus": PARTNER_IDS.FINNAIR,
  krisflyer: PARTNER_IDS.SINGAPORE,
  "emirates-skywards": PARTNER_IDS.EMIRATES,
  "united-mileageplus": PARTNER_IDS.UNITED,
  "delta-skymiles": PARTNER_IDS.DELTA,
  "ana-mileage-club": PARTNER_IDS.ANA,
  "qantas-frequent-flyer": PARTNER_IDS.QANTAS,
  "turkish-miles-and-smiles": PARTNER_IDS.TURKISH,
  "etihad-guest": PARTNER_IDS.ETIHAD,
  "southwest-rapid-rewards": PARTNER_IDS.SOUTHWEST,
  "alaska-mileage-plan": PARTNER_IDS.ALASKA,
  "atmos-rewards": PARTNER_IDS.ALASKA,
  "american-aadvantage": PARTNER_IDS.AMERICAN,
  "aeromexico-rewards": PARTNER_IDS.AEROMEXICO,
  "copa-connectmiles": PARTNER_IDS.COPA,
  "jal-mileage-bank": PARTNER_IDS.JAL,
  "tap-miles-and-go": PARTNER_IDS.TAP,
  "thai-royal-orchid-plus": PARTNER_IDS.THAI,
  "eva-air-infinity-mileagelands": PARTNER_IDS.EVA_AIR,
  "spirit-free-spirit": PARTNER_IDS.SPIRIT,
  "frontier-miles": PARTNER_IDS.FRONTIER,
  "lufthansa-miles-and-more": PARTNER_IDS.LUFTHANSA,
  "sas-eurobonus": PARTNER_IDS.SAS,
  "ethiopian-shebamiles": PARTNER_IDS.ETHIOPIAN,
  "air-india-maharaja-club": PARTNER_IDS.AIR_INDIA,
  "vietnam-lotusmiles": PARTNER_IDS.VIETNAM,
  "hainan-fortune-wings": PARTNER_IDS.HAINAN,
  "amtrak-guest-rewards": PARTNER_IDS.AMTRAK,
};

const globalStore = globalThis as unknown as {
  __howCardSnapshotCache?: DailyCatalogSnapshot | null;
  __howCardSnapshotMtimeMs?: number | null;
  __howCardRefreshPromise?: Promise<DailyCatalogSnapshot | null> | null;
  __howCardSchedulerStarted?: boolean;
};

async function readSnapshotFromDisk(): Promise<DailyCatalogSnapshot | null> {
  const diskMtimeMs = await getServerDataJsonMtimeMs(SNAPSHOT_FILENAME);
  if (
    globalStore.__howCardSnapshotCache &&
    (diskMtimeMs === null || globalStore.__howCardSnapshotMtimeMs === diskMtimeMs)
  ) {
    return globalStore.__howCardSnapshotCache;
  }
  const parsed = await readServerDataJson<DailyCatalogSnapshot>(SNAPSHOT_FILENAME);
  if (parsed && typeof parsed.fetchedAt === "string" && Array.isArray(parsed.cards)) {
    globalStore.__howCardSnapshotCache = parsed;
    globalStore.__howCardSnapshotMtimeMs = diskMtimeMs;
    return parsed;
  }
  return null;
}

function isSnapshotFresh(snapshot: DailyCatalogSnapshot | null): boolean {
  if (!snapshot) return false;
  const fetchedMs = Date.parse(snapshot.fetchedAt);
  if (Number.isNaN(fetchedMs)) return false;
  return Date.now() - fetchedMs < DAILY_INTERVAL_MS;
}

function getUpstreamFetchRevalidateSeconds(): number | undefined {
  return isServerlessRuntime() ? DAILY_INTERVAL_SECONDS : undefined;
}

async function fetchCardApiDailyCards(): Promise<LiveCardCandidate[]> {
  if (!getCardApiKey()) return [];

  const cards: LiveCardCandidate[] = [];
  let offset = 0;
  const limit = 100;
  let total = Infinity;
  const revalidateSeconds = getUpstreamFetchRevalidateSeconds();

  while (offset < total && offset < 1000) {
    const res = await cardApiFetch<RawListResponse>(
      `/v1/cards?country=US&limit=${limit}&offset=${offset}`,
      { revalidateSeconds }
    );
    if (!res.ok) {
      console.warn(`[daily-sync] CardAPI fetch stopped: ${res.error}`);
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

  // Deduplicate live candidates by card.id to prevent multiple candidates for the same canonical card
  const seenIds = new Set<string>();
  const uniqueCards: LiveCardCandidate[] = [];
  for (const c of cards) {
    if (!seenIds.has(c.card.id)) {
      seenIds.add(c.card.id);
      uniqueCards.push(c);
    }
  }

  return uniqueCards;
}

async function fetchDailyTransferBonuses(): Promise<{
  bonuses: TransferBonus[];
  attribution?: string;
}> {
  try {
    const res = await fetch("https://windowseatsclub.com/api/v1/bonuses.json", {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
      ...getUpstreamFetchCacheInit(getUpstreamFetchRevalidateSeconds()),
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
        startDate: b.starts ?? (b.ends < today ? b.ends : today),
        endDate: b.ends,
        notes: noteParts.join(" • "),
        // Kill-switch for upstream ended/canceled bonuses; live window is also enforced by getBonusStatus
        isActive: b.status === "active" && b.ends >= today,
      });
    }

    return { bonuses, attribution: payload.attribution };
  } catch (err) {
    const isAbortOrOffline =
      err instanceof Error &&
      (err.name === "AbortError" ||
        err.name === "TimeoutError" ||
        /ENOTFOUND|EAI_AGAIN|fetch failed/i.test(err.message));
    if (!isAbortOrOffline) {
      console.warn("[daily-sync] Failed to fetch transfer bonuses:", err);
    }
    return { bonuses: [] };
  }
}

async function persistSnapshot(snapshot: DailyCatalogSnapshot): Promise<void> {
  globalStore.__howCardSnapshotCache = snapshot;
  const wrote = await writeServerDataJson(SNAPSHOT_FILENAME, snapshot);
  if (wrote) {
    globalStore.__howCardSnapshotMtimeMs = await getServerDataJsonMtimeMs(SNAPSHOT_FILENAME);
  }
}

async function ensureSnapshotTransferDbRef(
  snapshot: DailyCatalogSnapshot
): Promise<DailyCatalogSnapshot> {
  const transferDbUpdatedAt = getTransferDatabaseKey();
  const legacyRecord = snapshot as DailyCatalogSnapshot & { transferDatabase?: unknown };
  const hasLegacyEmbeddedDb = "transferDatabase" in legacyRecord;

  if (snapshot.transferDbUpdatedAt === transferDbUpdatedAt && !hasLegacyEmbeddedDb) {
    return snapshot;
  }

  await getServerTransferDatabase();

  const { transferDatabase: _removed, ...rest } = legacyRecord;
  void _removed;
  const updated: DailyCatalogSnapshot = {
    ...rest,
    transferDbUpdatedAt,
  };
  await persistSnapshot(updated);

  return updated;
}

async function performDailyRefresh(
  existing: DailyCatalogSnapshot | null
): Promise<DailyCatalogSnapshot | null> {
  const [cards, bonusResult] = await Promise.all([
    fetchCardApiDailyCards(),
    fetchDailyTransferBonuses(),
    getServerTransferDatabase(),
  ]);

  if (cards.length === 0 && bonusResult.bonuses.length === 0) {
    return existing ? ensureSnapshotTransferDbRef(existing) : null;
  }

  const now = new Date();
  const next = new Date(now.getTime() + DAILY_INTERVAL_MS);
  const snapshot: DailyCatalogSnapshot = {
    fetchedAt: now.toISOString(),
    nextSyncAt: next.toISOString(),
    cards: cards.length > 0 ? cards : (existing?.cards ?? []),
    bonuses: bonusResult.bonuses.length > 0 ? bonusResult.bonuses : (existing?.bonuses ?? []),
    attribution: bonusResult.attribution ?? existing?.attribution,
    transferDbUpdatedAt: getTransferDatabaseKey(),
  };

  await persistSnapshot(snapshot);

  return snapshot;
}

export interface DailyCatalogSnapshotResult {
  snapshot: DailyCatalogSnapshot | null;
  isStale: boolean;
  refreshPromise: Promise<DailyCatalogSnapshot | null> | null;
}

/**
 * Returns the server-cached daily snapshot along with freshness metadata and any
 * in-flight refresh promise so API routes can schedule serverless continuation.
 */
export async function getDailyCatalogSnapshotWithMeta(): Promise<DailyCatalogSnapshotResult> {
  const existing = await readSnapshotFromDisk();
  if (isSnapshotFresh(existing) && existing) {
    const updated = await ensureSnapshotTransferDbRef(existing);
    return { snapshot: updated, isStale: false, refreshPromise: null };
  }

  if (!globalStore.__howCardRefreshPromise) {
    globalStore.__howCardRefreshPromise = performDailyRefresh(existing).finally(() => {
      globalStore.__howCardRefreshPromise = null;
    });
  }

  // Serve stale disk snapshot immediately while upstream refresh writes the updated file
  if (existing) {
    return {
      snapshot: existing,
      isStale: true,
      refreshPromise: globalStore.__howCardRefreshPromise,
    };
  }

  const fresh = await globalStore.__howCardRefreshPromise;
  return { snapshot: fresh, isStale: false, refreshPromise: null };
}

/**
 * Returns the server-cached daily snapshot. Only initiates an upstream fetch
 * when no snapshot exists yet or at least 24 hours have passed since the last sync.
 */
export async function getDailyCatalogSnapshot(): Promise<DailyCatalogSnapshot | null> {
  const { snapshot } = await getDailyCatalogSnapshotWithMeta();
  return snapshot;
}

/**
 * Starts the server-side daily scheduler once per Node.js process.
 */
export function startDailyServerSyncScheduler(): void {
  if (globalStore.__howCardSchedulerStarted) return;
  globalStore.__howCardSchedulerStarted = true;

  // Initial check shortly after server boot
  const bootTimer = setTimeout(() => {
    void getDailyCatalogSnapshot();
  }, 1500);
  bootTimer.unref?.();

  // Periodic check hourly; actual upstream fetch is gated by DAILY_INTERVAL_MS (24 hours)
  const interval = setInterval(() => {
    void getDailyCatalogSnapshot();
  }, CHECK_INTERVAL_MS);
  interval.unref?.();
}

