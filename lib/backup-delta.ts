import type {
  AppSetting,
  BackupDeletedIds,
  Benefit,
  CardTransfer,
  CreditCard,
  EarnRate,
  PointValuation,
  TransferBonus,
  TransferPartner,
  UserCard,
} from "./types";

export const DELETED_CATALOG_IDS_SETTING_KEY = "deletedCatalogIds";

export interface NormalizedDeletedCatalogIds {
  benefitIds: string[];
  earnRateIds: string[];
  bonusIds: string[];
}

export interface DeltaBackupSource {
  cards: CreditCard[];
  earnRates: EarnRate[];
  benefits: Benefit[];
  transferPartners: TransferPartner[];
  cardTransfers: CardTransfer[];
  transferBonuses: TransferBonus[];
  userCards: UserCard[];
  pointValuations: PointValuation[];
  appSettings: AppSetting[];
}

export interface DeltaBackupDefaults {
  cards: CreditCard[];
  earnRates: EarnRate[];
  benefits: Benefit[];
  transferPartners: TransferPartner[];
  cardTransfers: CardTransfer[];
  transferBonuses: TransferBonus[];
}

function normalizeStringIdList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed) seen.add(trimmed);
    }
  }
  return Array.from(seen).sort();
}

export function parseDeletedCatalogIds(raw: string | undefined): NormalizedDeletedCatalogIds {
  if (!raw) {
    return { benefitIds: [], earnRateIds: [], bonusIds: [] };
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { benefitIds: [], earnRateIds: [], bonusIds: [] };
    }
    const obj = parsed as Record<string, unknown>;
    return {
      benefitIds: normalizeStringIdList(obj.benefitIds),
      earnRateIds: normalizeStringIdList(obj.earnRateIds),
      bonusIds: normalizeStringIdList(obj.bonusIds),
    };
  } catch {
    return { benefitIds: [], earnRateIds: [], bonusIds: [] };
  }
}

export function mergeDeletedCatalogIds(
  base: BackupDeletedIds | undefined,
  added: BackupDeletedIds | undefined
): NormalizedDeletedCatalogIds {
  return {
    benefitIds: normalizeStringIdList([
      ...(base?.benefitIds ?? []),
      ...(added?.benefitIds ?? []),
    ]),
    earnRateIds: normalizeStringIdList([
      ...(base?.earnRateIds ?? []),
      ...(added?.earnRateIds ?? []),
    ]),
    bonusIds: normalizeStringIdList([
      ...(base?.bonusIds ?? []),
      ...(added?.bonusIds ?? []),
    ]),
  };
}

export function hasAnyDeletedCatalogIds(ids: BackupDeletedIds | undefined): boolean {
  if (!ids) return false;
  return Boolean(
    ids.benefitIds?.length || ids.earnRateIds?.length || ids.bonusIds?.length
  );
}

export function toCompactDeletedIds(
  ids: BackupDeletedIds | undefined
): BackupDeletedIds | undefined {
  const normalized = mergeDeletedCatalogIds(ids, undefined);
  const out: BackupDeletedIds = {};
  if (normalized.benefitIds.length > 0) out.benefitIds = normalized.benefitIds;
  if (normalized.earnRateIds.length > 0) out.earnRateIds = normalized.earnRateIds;
  if (normalized.bonusIds.length > 0) out.bonusIds = normalized.bonusIds;
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Canonical value equality for plain catalog objects, treating omitted keys and
 * `undefined` values identically and sorting object keys for stability.
 */
export function areCatalogRowsEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!areCatalogRowsEqual(a[i], b[i])) return false;
    }
    return true;
  }

  const objA = a as Record<string, unknown>;
  const objB = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(objA), ...Object.keys(objB)]);
  for (const key of keys) {
    const valA = objA[key];
    const valB = objB[key];
    if (valA === undefined && valB === undefined) continue;
    if (valA === undefined || valB === undefined) return false;
    if (!areCatalogRowsEqual(valA, valB)) return false;
  }
  return true;
}

const SERVER_SYNCED_CARD_FIELDS = [
  "signupBonus",
  "signupBonusPoints",
  "signupMinSpend",
  "signupMinSpendMonths",
  "applicationRules",
  "cardType",
  "lastSyncedAt",
] as const;

function stripServerSyncedCardFields(card: CreditCard): Record<string, unknown> {
  const out: Record<string, unknown> = { ...card };
  for (const field of SERVER_SYNCED_CARD_FIELDS) {
    delete out[field];
  }
  return out;
}

export function hasBenefitUserState(benefit: Benefit): boolean {
  if (benefit.isHidden) return true;
  if (benefit.usedValue > 0) return true;
  if (benefit.activatedDate) return true;
  if (
    typeof benefit.perceivedValue === "number" &&
    Number.isFinite(benefit.perceivedValue) &&
    benefit.perceivedValue !== benefit.annualValue
  ) {
    return true;
  }
  if (
    benefit.monthlyCompletion &&
    Object.values(benefit.monthlyCompletion).some(Boolean)
  ) {
    return true;
  }
  if (
    benefit.quarterlyCompletion &&
    Object.values(benefit.quarterlyCompletion).some(Boolean)
  ) {
    return true;
  }
  if (
    benefit.annualCompletion &&
    Object.values(benefit.annualCompletion).some((v) => typeof v === "number" && v > 0)
  ) {
    return true;
  }
  if (
    benefit.redemptionDates &&
    Object.keys(benefit.redemptionDates).length > 0
  ) {
    return true;
  }
  return false;
}

function stripBenefitResetDate(benefit: Benefit): Record<string, unknown> {
  const out: Record<string, unknown> = { ...benefit };
  delete out.resetDate;
  return out;
}

/**
 * Computes a compact delta dataset by keeping user-owned state in full and
 * retaining only custom, wallet-referenced synced, or user-modified catalog rows
 * relative to defaults.
 */
export function buildDeltaBackupData(
  current: DeltaBackupSource,
  defaults: DeltaBackupDefaults,
  deletedIds?: BackupDeletedIds
): {
  data: {
    cards: CreditCard[];
    earnRates: EarnRate[];
    benefits: Benefit[];
    transferPartners: TransferPartner[];
    transferEcosystems: [];
    ecosystemTransfers: [];
    cardTransfers: CardTransfer[];
    transferBonuses: TransferBonus[];
    userCards: UserCard[];
    pointValuations: PointValuation[];
    appSettings: AppSetting[];
  };
  deletedIds?: BackupDeletedIds;
} {
  const defaultCardMap = new Map(defaults.cards.map((c) => [c.id, c]));
  const defaultEarnRateMap = new Map(defaults.earnRates.map((e) => [e.id, e]));
  const defaultBenefitMap = new Map(defaults.benefits.map((b) => [b.id, b]));
  const defaultPartnerMap = new Map(defaults.transferPartners.map((p) => [p.id, p]));
  const defaultTransferMap = new Map(defaults.cardTransfers.map((t) => [t.id, t]));
  const defaultBonusMap = new Map(defaults.transferBonuses.map((b) => [b.id, b]));
  const walletCardIdSet = new Set(current.userCards.map((u) => u.cardId));

  const deltaCards = current.cards.filter((card) => {
    if (card.isCustom) return true;
    const def = defaultCardMap.get(card.id);
    if (!def) {
      // Keep non-default (e.g. CardAPI-synced) cards only if referenced by the user's wallet
      return walletCardIdSet.has(card.id);
    }
    return !areCatalogRowsEqual(
      stripServerSyncedCardFields(card),
      stripServerSyncedCardFields(def)
    );
  });

  const includedCardIdSet = new Set(deltaCards.map((c) => c.id));

  const deltaEarnRates = current.earnRates.filter((rate) => {
    const def = defaultEarnRateMap.get(rate.id);
    if (!def) {
      // Skip earn rates belonging only to unowned server-synced CardAPI cards
      if (rate.cardId.startsWith("cardapi-")) {
        return walletCardIdSet.has(rate.cardId) || includedCardIdSet.has(rate.cardId);
      }
      return true;
    }
    return !areCatalogRowsEqual(rate, def);
  });

  const deltaBenefits = current.benefits.filter((benefit) => {
    const def = defaultBenefitMap.get(benefit.id);
    if (!def) return true;
    if (hasBenefitUserState(benefit)) return true;
    // Ignore auto-advanced/renewal-aligned resetDate when a default benefit has no user state
    return !areCatalogRowsEqual(
      stripBenefitResetDate(benefit),
      stripBenefitResetDate(def)
    );
  });

  const deltaPartners = current.transferPartners.filter((partner) => {
    const def = defaultPartnerMap.get(partner.id);
    if (!def) return true;
    return !areCatalogRowsEqual(partner, def);
  });

  const deltaTransfers = current.cardTransfers.filter((transfer) => {
    const def = defaultTransferMap.get(transfer.id);
    if (!def) return true;
    return !areCatalogRowsEqual(transfer, def);
  });

  const deltaBonuses = current.transferBonuses.filter((bonus) => {
    const def = defaultBonusMap.get(bonus.id);
    if (!def) return true;
    return !areCatalogRowsEqual(bonus, def);
  });

  const appSettings = current.appSettings.filter(
    (s) => s.key !== DELETED_CATALOG_IDS_SETTING_KEY
  );
  const storedDeleted = current.appSettings.find(
    (s) => s.key === DELETED_CATALOG_IDS_SETTING_KEY
  );
  const combinedDeleted = toCompactDeletedIds(
    mergeDeletedCatalogIds(
      parseDeletedCatalogIds(storedDeleted?.value),
      deletedIds
    )
  );

  return {
    data: {
      cards: deltaCards,
      earnRates: deltaEarnRates,
      benefits: deltaBenefits,
      transferPartners: deltaPartners,
      transferEcosystems: [],
      ecosystemTransfers: [],
      cardTransfers: deltaTransfers,
      transferBonuses: deltaBonuses,
      userCards: current.userCards,
      pointValuations: current.pointValuations,
      appSettings,
    },
    ...(combinedDeleted ? { deletedIds: combinedDeleted } : {}),
  };
}
