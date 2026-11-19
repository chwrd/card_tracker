import { db } from "@/lib/db";
import { normalizeCardNameForMatch } from "@/lib/db-sync";
import { getNextAnnualRefreshDate, isAnnualCredit } from "@/lib/utils";
import {
  SEED_VERSION,
  getDefaultBenefits,
  getDefaultCardTransfers,
  getDefaultCards,
  getDefaultEarnRates,
  getDefaultEcosystemTransfers,
  getDefaultPointValuations,
  getDefaultTransferBonuses,
  getDefaultTransferEcosystems,
  getDefaultTransferPartners,
  getDefaultUserCards,
} from "@/lib/seed-data";
import type {
  Benefit,
  CardTransfer,
  CreditCard,
  EarnRate,
  EcosystemTransfer,
  LiveCardCandidate,
  PointValuation,
  SpendCategory,
  TransferBonus,
  TransferEcosystem,
  TransferPartner,
  UserCard,
} from "@/lib/types";

export const DEFAULT_CACHE_STORAGE_KEY = "howcard-default-cache-v2";
const LEGACY_CACHE_STORAGE_KEYS = [
  "howcard-default-cache-v1",
  "cardtracker-default-cache-v1",
] as const;

export const DEFAULT_MONTHLY_SPEND: Record<SpendCategory, number> = {
  dining: 600,
  groceries: 700,
  travel: 300,
  airfare: 250,
  hotels: 200,
  transit: 100,
  gas: 180,
  streaming: 60,
  online_shopping: 300,
  drugstores: 50,
  home_improvement: 100,
  rent: 2000,
  other: 1000,
};

export const EMPTY_MONTHLY_SPEND: Record<SpendCategory, number> = {
  dining: 0,
  groceries: 0,
  travel: 0,
  airfare: 0,
  hotels: 0,
  transit: 0,
  gas: 0,
  streaming: 0,
  online_shopping: 0,
  drugstores: 0,
  home_improvement: 0,
  rent: 0,
  other: 0,
};

export interface WeeklySnapshotInput {
  fetchedAt: string | null;
  nextSyncAt: string | null;
  cards: LiveCardCandidate[];
  bonuses: TransferBonus[];
}

export interface DefaultDeltaCache {
  version: number;
  cachedAt: string;
  snapshotFetchedAt: string | null;
  nextWeeklySyncAt: string | null;
  snapshotCards: LiveCardCandidate[];
  snapshotBonuses: TransferBonus[];
  optimizerMonthlySpend: Record<SpendCategory, number>;
}

export interface DefaultStateCache {
  version: number;
  cachedAt: string;
  snapshotFetchedAt: string | null;
  nextWeeklySyncAt: string | null;
  cards: CreditCard[];
  earnRates: EarnRate[];
  benefits: Benefit[];
  transferPartners: TransferPartner[];
  transferEcosystems: TransferEcosystem[];
  ecosystemTransfers: EcosystemTransfer[];
  cardTransfers: CardTransfer[];
  transferBonuses: TransferBonus[];
  userCards: UserCard[];
  pointValuations: PointValuation[];
  optimizerMonthlySpend: Record<SpendCategory, number>;
}

function isDeltaCache(
  input: WeeklySnapshotInput | DefaultDeltaCache
): input is DefaultDeltaCache {
  return "snapshotCards" in input;
}

/**
 * Builds a clean default baseline snapshot from curated seed data, optionally
 * overlaying clean server weekly snapshot delta without duplicating seed arrays in storage.
 */
export function buildDefaultStateCache(
  input?: WeeklySnapshotInput | DefaultDeltaCache
): DefaultStateCache {
  const cards = getDefaultCards().map((c) => ({ ...c }));
  let transferBonuses = getDefaultTransferBonuses().map((b) => ({ ...b }));
  let snapshotFetchedAt: string | null = null;
  let nextWeeklySyncAt: string | null = null;
  let snapshotCards: LiveCardCandidate[] = [];
  let snapshotBonuses: TransferBonus[] = [];
  let cachedAt = new Date().toISOString();
  let optimizerMonthlySpend = { ...DEFAULT_MONTHLY_SPEND };

  if (input) {
    if (isDeltaCache(input)) {
      snapshotFetchedAt = input.snapshotFetchedAt;
      nextWeeklySyncAt = input.nextWeeklySyncAt;
      snapshotCards = input.snapshotCards ?? [];
      snapshotBonuses = input.snapshotBonuses ?? [];
      cachedAt = input.cachedAt || cachedAt;
      optimizerMonthlySpend = input.optimizerMonthlySpend ?? optimizerMonthlySpend;
    } else if (input.fetchedAt) {
      snapshotFetchedAt = input.fetchedAt;
      nextWeeklySyncAt = input.nextSyncAt;
      snapshotCards = input.cards ?? [];
      snapshotBonuses = input.bonuses ?? [];
    }
  }

  if (snapshotFetchedAt) {
    const bySlug = new Map(
      cards.filter((c) => c.externalSlug).map((c) => [c.externalSlug!, c])
    );
    const byId = new Map(cards.map((c) => [c.id, c]));
    const byNormName = new Map(
      cards.map((c) => [normalizeCardNameForMatch(c.name), c])
    );

    for (const candidate of snapshotCards) {
      if (!candidate?.card?.id || !candidate.card.name) continue;
      const matched =
        (candidate.slug ? bySlug.get(candidate.slug) : undefined) ??
        byId.get(candidate.card.id) ??
        byNormName.get(normalizeCardNameForMatch(candidate.card.name));

      if (matched) {
        matched.annualFee = candidate.card.annualFee;
        matched.externalSlug = candidate.slug;
        matched.signupBonus = candidate.card.signupBonus;
        matched.signupBonusPoints = candidate.card.signupBonusPoints;
        matched.signupMinSpend = candidate.card.signupMinSpend;
        matched.signupMinSpendMonths = candidate.card.signupMinSpendMonths;
        matched.applicationRules = candidate.card.applicationRules;
        matched.cardType = candidate.card.cardType;
        matched.lastSyncedAt = candidate.card.lastSyncedAt;
      }
    }

    const validBonuses = snapshotBonuses.filter(
      (b): b is TransferBonus =>
        Boolean(b && b.id && b.cardId && b.partnerId && b.endDate)
    );
    if (validBonuses.length > 0) {
      const liveKeys = new Set(
        validBonuses.map((b) => `${b.cardId}::${b.partnerId}::${b.endDate}`)
      );
      transferBonuses = transferBonuses.filter(
        (b) =>
          !b.id.startsWith("sample-bonus-") &&
          !b.id.startsWith("live-wsc-") &&
          !(
            b.id.startsWith("bonus-") &&
            liveKeys.has(`${b.cardId}::${b.partnerId}::${b.endDate}`)
          )
      );
      transferBonuses.push(...validBonuses.map((b) => ({ ...b })));
    }
  }

  const defaultUserCards = getDefaultUserCards();
  const userCardRenewalMap = new Map(defaultUserCards.map((u) => [u.cardId, u.renewalDate]));

  return {
    version: SEED_VERSION,
    cachedAt,
    snapshotFetchedAt,
    nextWeeklySyncAt,
    cards,
    earnRates: getDefaultEarnRates().map((r) => ({ ...r })),
    benefits: getDefaultBenefits().map((b) => {
      const renewalDate = userCardRenewalMap.get(b.cardId);
      if (renewalDate && isAnnualCredit(b)) {
        return { ...b, resetDate: getNextAnnualRefreshDate(renewalDate) };
      }
      return { ...b };
    }),
    transferPartners: getDefaultTransferPartners().map((p) => ({ ...p })),
    transferEcosystems: getDefaultTransferEcosystems().map((e) => ({ ...e })),
    ecosystemTransfers: getDefaultEcosystemTransfers().map((et) => ({ ...et })),
    cardTransfers: getDefaultCardTransfers().map((t) => ({ ...t })),
    transferBonuses,
    userCards: defaultUserCards.map((u) => ({ ...u })),
    pointValuations: getDefaultPointValuations().map((v) => ({ ...v })),
    optimizerMonthlySpend,
  };
}

export function readDefaultStateCache(): DefaultDeltaCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DEFAULT_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DefaultDeltaCache;
    if (
      !parsed ||
      parsed.version !== SEED_VERSION ||
      !Array.isArray(parsed.snapshotCards) ||
      !Array.isArray(parsed.snapshotBonuses)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearDefaultStateCache(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DEFAULT_CACHE_STORAGE_KEY);
    for (const key of LEGACY_CACHE_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function writeDefaultStateCache(cache: DefaultDeltaCache): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of LEGACY_CACHE_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
    window.localStorage.setItem(DEFAULT_CACHE_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

/**
 * Ensures only slim server delta metadata is cached in localStorage, composing
 * full seed defaults dynamically on demand.
 */
export function ensureDefaultStateCache(snapshot?: WeeklySnapshotInput): DefaultStateCache {
  const existing = readDefaultStateCache();
  if (existing) {
    if (!snapshot?.fetchedAt || existing.snapshotFetchedAt === snapshot.fetchedAt) {
      return buildDefaultStateCache(existing);
    }
  }
  const delta: DefaultDeltaCache = {
    version: SEED_VERSION,
    cachedAt: new Date().toISOString(),
    snapshotFetchedAt: snapshot?.fetchedAt ?? null,
    nextWeeklySyncAt: snapshot?.nextSyncAt ?? null,
    snapshotCards: snapshot?.fetchedAt ? snapshot.cards : [],
    snapshotBonuses: snapshot?.fetchedAt ? snapshot.bonuses : [],
    optimizerMonthlySpend: existing?.optimizerMonthlySpend ?? { ...DEFAULT_MONTHLY_SPEND },
  };
  writeDefaultStateCache(delta);
  return buildDefaultStateCache(delta);
}

function getAllDbTables() {
  return [
    db.cards,
    db.earnRates,
    db.benefits,
    db.transferPartners,
    db.transferEcosystems,
    db.ecosystemTransfers,
    db.cardTransfers,
    db.transferBonuses,
    db.userCards,
    db.pointValuations,
    db.appSettings,
  ] as const;
}

async function clearAllDbTables(): Promise<void> {
  await Promise.all(getAllDbTables().map((table) => table.clear()));
}

/**
 * Clears all local IndexedDB data and cached localStorage defaults, marking the
 * database as cleared so page reloads keep cards empty until the user restores them.
 */
export async function clearLocalDatabase(): Promise<void> {
  clearDefaultStateCache();
  try {
    localStorage.removeItem("howcard_dismiss_posting_tip");
    localStorage.removeItem("howcard_minimize_posting_tip");
  } catch {}

  if (!db.isOpen()) {
    await db.open();
  }

  await db.transaction("rw", [...getAllDbTables()], async () => {
    await clearAllDbTables();
    await db.appSettings.put({ key: "localDataCleared", value: "true" });
  });
}

/**
 * Restores the cached default state into IndexedDB (clearing any local edits
 * and any prior localDataCleared flag).
 */
export async function restoreCachedDefaultStateToDb(): Promise<DefaultStateCache> {
  const cached = ensureDefaultStateCache();

  if (!db.isOpen()) {
    await db.open();
  }

  await db.transaction("rw", [...getAllDbTables()], async () => {
    await clearAllDbTables();

    await Promise.all([
      db.cards.bulkPut(cached.cards),
      db.earnRates.bulkPut(cached.earnRates),
      db.benefits.bulkPut(cached.benefits),
      db.transferPartners.bulkPut(cached.transferPartners),
      db.transferEcosystems.bulkPut(cached.transferEcosystems ?? getDefaultTransferEcosystems()),
      db.ecosystemTransfers.bulkPut(cached.ecosystemTransfers ?? getDefaultEcosystemTransfers()),
      db.cardTransfers.bulkPut(cached.cardTransfers),
      db.transferBonuses.bulkPut(cached.transferBonuses),
      db.userCards.bulkPut(cached.userCards),
      db.pointValuations.bulkPut(cached.pointValuations),
      db.appSettings.bulkPut([
        { key: "seedVersion", value: String(SEED_VERSION) },
        {
          key: "optimizerMonthlySpend",
          value: JSON.stringify(cached.optimizerMonthlySpend ?? DEFAULT_MONTHLY_SPEND),
        },
        ...(cached.snapshotFetchedAt
          ? [{ key: "lastWeeklySyncAt", value: cached.snapshotFetchedAt }]
          : []),
        ...(cached.nextWeeklySyncAt
          ? [{ key: "nextWeeklySyncAt", value: cached.nextWeeklySyncAt }]
          : []),
      ]),
    ]);
  });

  return cached;
}

