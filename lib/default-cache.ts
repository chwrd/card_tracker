import { db } from "@/lib/db";
import { normalizeCardNameForMatch } from "@/lib/db-sync";
import {
  SEED_VERSION,
  getDefaultBenefits,
  getDefaultCardTransfers,
  getDefaultCards,
  getDefaultEarnRates,
  getDefaultPointValuations,
  getDefaultTransferBonuses,
  getDefaultTransferPartners,
  getDefaultUserCards,
} from "@/lib/seed-data";
import type {
  Benefit,
  CardTransfer,
  CreditCard,
  EarnRate,
  LiveCardCandidate,
  PointValuation,
  SpendCategory,
  TransferBonus,
  TransferPartner,
  UserCard,
} from "@/lib/types";

export const DEFAULT_CACHE_STORAGE_KEY = "cardtracker-default-cache-v1";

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

export interface DefaultStateCache {
  version: number;
  cachedAt: string;
  snapshotFetchedAt: string | null;
  nextWeeklySyncAt: string | null;
  cards: CreditCard[];
  earnRates: EarnRate[];
  benefits: Benefit[];
  transferPartners: TransferPartner[];
  cardTransfers: CardTransfer[];
  transferBonuses: TransferBonus[];
  userCards: UserCard[];
  pointValuations: PointValuation[];
  optimizerMonthlySpend: Record<SpendCategory, number>;
}

/**
 * Builds a clean default baseline snapshot from curated seed data, optionally
 * overlaying clean server weekly snapshot metadata without any user edits.
 */
export function buildDefaultStateCache(snapshot?: WeeklySnapshotInput): DefaultStateCache {
  const cards = getDefaultCards().map((c) => ({ ...c }));
  let transferBonuses = getDefaultTransferBonuses().map((b) => ({ ...b }));
  let snapshotFetchedAt: string | null = null;
  let nextWeeklySyncAt: string | null = null;

  if (snapshot?.fetchedAt) {
    snapshotFetchedAt = snapshot.fetchedAt;
    nextWeeklySyncAt = snapshot.nextSyncAt;

    const bySlug = new Map(
      cards.filter((c) => c.externalSlug).map((c) => [c.externalSlug!, c])
    );
    const byId = new Map(cards.map((c) => [c.id, c]));
    const byNormName = new Map(
      cards.map((c) => [normalizeCardNameForMatch(c.name), c])
    );

    for (const candidate of snapshot.cards) {
      const matched =
        bySlug.get(candidate.slug) ??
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

    if (snapshot.bonuses.length > 0) {
      const liveKeys = new Set(
        snapshot.bonuses.map((b) => `${b.cardId}::${b.partnerId}::${b.endDate}`)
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
      transferBonuses.push(...snapshot.bonuses.map((b) => ({ ...b })));
    }
  }

  return {
    version: SEED_VERSION,
    cachedAt: new Date().toISOString(),
    snapshotFetchedAt,
    nextWeeklySyncAt,
    cards,
    earnRates: getDefaultEarnRates().map((r) => ({ ...r })),
    benefits: getDefaultBenefits().map((b) => ({ ...b })),
    transferPartners: getDefaultTransferPartners().map((p) => ({ ...p })),
    cardTransfers: getDefaultCardTransfers().map((t) => ({ ...t })),
    transferBonuses,
    userCards: getDefaultUserCards().map((u) => ({ ...u })),
    pointValuations: getDefaultPointValuations().map((v) => ({ ...v })),
    optimizerMonthlySpend: { ...DEFAULT_MONTHLY_SPEND },
  };
}

export function readDefaultStateCache(): DefaultStateCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DEFAULT_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DefaultStateCache;
    if (
      !parsed ||
      parsed.version !== SEED_VERSION ||
      !Array.isArray(parsed.cards) ||
      parsed.cards.length === 0 ||
      !Array.isArray(parsed.userCards) ||
      parsed.userCards.length === 0
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeDefaultStateCache(cache: DefaultStateCache): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEFAULT_CACHE_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

/**
 * Ensures the clean default state is cached in localStorage and updates it
 * whenever a newer weekly server snapshot is provided.
 */
export function ensureDefaultStateCache(snapshot?: WeeklySnapshotInput): DefaultStateCache {
  const existing = readDefaultStateCache();
  if (existing) {
    if (!snapshot?.fetchedAt || existing.snapshotFetchedAt === snapshot.fetchedAt) {
      return existing;
    }
  }
  const fresh = buildDefaultStateCache(snapshot);
  writeDefaultStateCache(fresh);
  return fresh;
}

/**
 * Restores the complete cached default state into IndexedDB (clearing any local edits).
 */
export async function restoreCachedDefaultStateToDb(): Promise<DefaultStateCache> {
  const cached = ensureDefaultStateCache();

  await db.transaction(
    "rw",
    [
      db.cards,
      db.earnRates,
      db.benefits,
      db.transferPartners,
      db.cardTransfers,
      db.transferBonuses,
      db.userCards,
      db.pointValuations,
      db.appSettings,
    ],
    async () => {
      await Promise.all([
        db.cards.clear(),
        db.earnRates.clear(),
        db.benefits.clear(),
        db.transferPartners.clear(),
        db.cardTransfers.clear(),
        db.transferBonuses.clear(),
        db.userCards.clear(),
        db.pointValuations.clear(),
        db.appSettings.clear(),
      ]);

      await Promise.all([
        db.cards.bulkPut(cached.cards),
        db.earnRates.bulkPut(cached.earnRates),
        db.benefits.bulkPut(cached.benefits),
        db.transferPartners.bulkPut(cached.transferPartners),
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
    }
  );

  return cached;
}

