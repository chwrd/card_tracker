import type {
  CreditCard,
  PointValuation,
  PointsCurrency,
  TransferEcosystem,
  TransferPartner,
} from "./types";
import { PARTNER_IDS, getDefaultPointValuations } from "./catalog-constants";

export const PROGRAM_VALUATIONS_SETTING_KEY = "programValuations";

export type ValuationPreset = "conservative" | "balanced" | "aspirational";

export interface CardValuationEntry {
  key: string;
  kind: "currency" | "program";
  currency: PointsCurrency;
  label: string;
  centsPerPoint: number;
  tpgValuationCpp: number | null;
  isCustomized: boolean;
}

export interface EffectiveCardValuation extends CardValuationEntry {
  pooledFromCurrencyName?: string;
  pooledViaCardName?: string;
}

export interface ValuationResolverContext {
  pointValuations: PointValuation[];
  programValuations: Record<string, number>;
  transferPartners: TransferPartner[];
  transferEcosystems: TransferEcosystem[];
}

const PROGRAM_SCOPED_CURRENCIES = new Set<PointsCurrency>([
  "airline_miles",
  "hotel_points",
  "custom",
]);

const PROGRAM_TO_PARTNER_ID: Record<string, string> = {
  "aeroplan points": PARTNER_IDS.AIR_CANADA,
  "aadvantage miles": PARTNER_IDS.AMERICAN,
  "alaska mileage plan": PARTNER_IDS.ALASKA,
  "atmos rewards": PARTNER_IDS.ALASKA,
  "united mileageplus": PARTNER_IDS.UNITED,
  "delta skymiles": PARTNER_IDS.DELTA,
  "rapid rewards": PARTNER_IDS.SOUTHWEST,
  "hilton honors": PARTNER_IDS.HILTON,
  "world of hyatt": PARTNER_IDS.HYATT,
  "ihg one rewards": PARTNER_IDS.IHG,
  "marriott bonvoy": PARTNER_IDS.MARRIOTT,
  trueblue: PARTNER_IDS.JETBLUE,
  "flying blue": PARTNER_IDS.AIR_FRANCE_KLM,
  "choice privileges": PARTNER_IDS.CHOICE,
  "wyndham rewards": PARTNER_IDS.WYNDHAM,
};

export const CONSERVATIVE_CURRENCY_VALUATIONS: Record<PointsCurrency, number> = {
  ultimate_rewards: 1.0,
  membership_rewards: 1.0,
  bilt_points: 1.0,
  capital_one_miles: 1.0,
  thankyou_points: 1.0,
  wells_fargo_rewards: 1.0,
  us_bank_points: 1.0,
  rove_miles: 1.0,
  airline_miles: 1.1,
  hotel_points: 0.5,
  cash_back: 1.0,
  custom: 1.0,
};

export const ASPIRATIONAL_CURRENCY_VALUATIONS: Record<PointsCurrency, number> = {
  ultimate_rewards: 2.3,
  membership_rewards: 2.4,
  bilt_points: 2.5,
  capital_one_miles: 2.1,
  thankyou_points: 2.0,
  wells_fargo_rewards: 1.9,
  us_bank_points: 1.8,
  rove_miles: 2.4,
  airline_miles: 1.7,
  hotel_points: 0.9,
  cash_back: 1.0,
  custom: 1.8,
};

/** Returns true when a currency bucket hosts distinct loyalty programs (e.g. Delta vs. United). */
export function isProgramScopedCurrency(currency: PointsCurrency): boolean {
  return PROGRAM_SCOPED_CURRENCIES.has(currency);
}

/** Normalizes a loyalty program name by stripping trademark symbols and collapsing whitespace. */
export function normalizeProgramLabel(programName: string): string {
  return programName
    .replace(/[®™℠]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Builds a stable setting key for per-program valuation overrides. */
export function getProgramValuationKey(
  currency: PointsCurrency,
  programName: string
): string {
  return `program:${currency}:${normalizeProgramLabel(programName).toLowerCase()}`;
}

function roundToNearestFiveHundredths(value: number): number {
  return Math.max(0.1, Math.min(10, Math.round(value * 20) / 20));
}

function findPartnerForProgram(
  programName: string,
  partnerById: Map<string, TransferPartner>,
  partnerByLabel: Map<string, TransferPartner>
): TransferPartner | undefined {
  const normalized = normalizeProgramLabel(programName).toLowerCase();
  if (!normalized) return undefined;

  const aliasId = PROGRAM_TO_PARTNER_ID[normalized];
  if (aliasId) {
    const matched = partnerById.get(aliasId);
    if (matched) return matched;
  }

  return partnerByLabel.get(normalized);
}

/**
 * Creates a reusable valuation resolver that maps any card to its program-level
 * TPG valuation default and applies any user-customized overrides.
 */
export function createValuationResolver(ctx: ValuationResolverContext) {
  const pvByCurrency = new Map<PointsCurrency, PointValuation>();
  for (const pv of ctx.pointValuations) {
    pvByCurrency.set(pv.currency, pv);
  }

  const defaultPvByCurrency = new Map<PointsCurrency, PointValuation>();
  for (const def of getDefaultPointValuations()) {
    defaultPvByCurrency.set(def.currency, def);
  }

  const ecoById = new Map<string, TransferEcosystem>();
  for (const eco of ctx.transferEcosystems) {
    ecoById.set(eco.id, eco);
  }

  const partnerById = new Map<string, TransferPartner>();
  const partnerByLabel = new Map<string, TransferPartner>();
  for (const partner of ctx.transferPartners) {
    partnerById.set(partner.id, partner);
    const progKey = normalizeProgramLabel(partner.program).toLowerCase();
    const nameKey = normalizeProgramLabel(partner.name).toLowerCase();
    if (progKey && !partnerByLabel.has(progKey)) {
      partnerByLabel.set(progKey, partner);
    }
    if (nameKey && !partnerByLabel.has(nameKey)) {
      partnerByLabel.set(nameKey, partner);
    }
  }

  const hasBaseValuations = ctx.pointValuations.length > 0;

  return function resolveCardValuation(
    card: Pick<CreditCard, "pointsCurrency" | "pointsCurrencyName" | "ecosystemId">
  ): CardValuationEntry {
    const pv = pvByCurrency.get(card.pointsCurrency);
    const defPv = defaultPvByCurrency.get(card.pointsCurrency);

    if (!isProgramScopedCurrency(card.pointsCurrency)) {
      const eco = card.ecosystemId ? ecoById.get(card.ecosystemId) : undefined;
      const tpgValuationCpp =
        pv?.tpgValuationCpp ?? eco?.tpgValuationCpp ?? defPv?.tpgValuationCpp ?? null;
      const centsPerPoint = pv
        ? pv.centsPerPoint
        : hasBaseValuations
        ? tpgValuationCpp ?? 1.0
        : 0;
      const label = pv?.currencyName ?? defPv?.currencyName ?? card.pointsCurrencyName;
      const isCustomized =
        tpgValuationCpp != null
          ? Math.abs(centsPerPoint - tpgValuationCpp) > 1e-6
          : pv != null &&
            defPv != null &&
            Math.abs(pv.centsPerPoint - defPv.centsPerPoint) > 1e-6;

      return {
        key: card.pointsCurrency,
        kind: "currency",
        currency: card.pointsCurrency,
        label,
        centsPerPoint,
        tpgValuationCpp,
        isCustomized,
      };
    }

    const rawProgramName = card.pointsCurrencyName.trim();
    const programName = normalizeProgramLabel(rawProgramName) || "Custom Points";
    const key = getProgramValuationKey(card.pointsCurrency, programName);
    const legacyKey = `program:${card.pointsCurrency}:${rawProgramName.toLowerCase()}`;
    const partner = findPartnerForProgram(programName, partnerById, partnerByLabel);
    const tpgValuationCpp =
      partner?.tpgValuationCpp ?? pv?.tpgValuationCpp ?? defPv?.tpgValuationCpp ?? null;
    const hasOverride = Object.prototype.hasOwnProperty.call(ctx.programValuations, key);
    const hasLegacyOverride =
      key !== legacyKey &&
      Object.prototype.hasOwnProperty.call(ctx.programValuations, legacyKey);
    const override = hasOverride
      ? ctx.programValuations[key]
      : hasLegacyOverride
        ? ctx.programValuations[legacyKey]
        : undefined;

    const centsPerPoint =
      override !== undefined
        ? override
        : !hasBaseValuations
        ? 0
        : tpgValuationCpp ?? pv?.centsPerPoint ?? defPv?.centsPerPoint ?? 1.0;

    const isCustomized =
      override !== undefined &&
      (tpgValuationCpp == null || Math.abs(override - tpgValuationCpp) > 1e-6);

    return {
      key,
      kind: "program",
      currency: card.pointsCurrency,
      label: programName,
      centsPerPoint,
      tpgValuationCpp,
      isCustomized,
    };
  };
}

/**
 * Returns deduplicated valuation entries for the given cards (ordered by TPG value descending).
 * Returns an empty list if local valuations were intentionally cleared.
 */
export function getVisibleCardValuations(
  cards: Pick<CreditCard, "pointsCurrency" | "pointsCurrencyName" | "ecosystemId">[],
  ctx: ValuationResolverContext
): CardValuationEntry[] {
  if (
    ctx.pointValuations.length === 0 &&
    Object.keys(ctx.programValuations).length === 0
  ) {
    return [];
  }

  const resolve = createValuationResolver(ctx);
  const byKey = new Map<string, CardValuationEntry>();
  const seenLabels = new Set<string>();
  for (const card of cards) {
    const entry = resolve(card);
    const normalizedLabelKey = normalizeProgramLabel(entry.label).toLowerCase();
    if (!byKey.has(entry.key) && !seenLabels.has(normalizedLabelKey)) {
      byKey.set(entry.key, entry);
      seenLabels.add(normalizedLabelKey);
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const valDiff =
      (b.tpgValuationCpp ?? b.centsPerPoint) - (a.tpgValuationCpp ?? a.centsPerPoint);
    if (Math.abs(valDiff) > 1e-6) return valDiff;
    return a.label.localeCompare(b.label);
  });
}

/** Computes a preset cpp value for a program-scoped card valuation. */
export function getPresetProgramCpp(
  preset: Exclude<ValuationPreset, "balanced">,
  entry: Pick<CardValuationEntry, "currency" | "centsPerPoint" | "tpgValuationCpp">
): number {
  const base =
    entry.tpgValuationCpp ??
    (entry.currency === "hotel_points" ? 0.75 : entry.currency === "airline_miles" ? 1.4 : 1.5);
  const factor = preset === "conservative" ? 0.8 : 1.25;
  return roundToNearestFiveHundredths(base * factor);
}

/**
 * Resolves a card's effective valuation in the user's wallet, upgrading eligible
 * cash-back cards (e.g. Capital One Savor/Quicksilver paired with Venture/Venture X,
 * or Wells Fargo Active Cash paired with Autograph/Journey) to the transferable
 * ecosystem currency they can convert 1:1 into.
 */
export function resolveEffectiveWalletCardValuation(
  card: Pick<
    CreditCard,
    "id" | "name" | "issuer" | "pointsCurrency" | "pointsCurrencyName" | "ecosystemId" | "transferRatioScale"
  >,
  walletCards: Pick<
    CreditCard,
    "id" | "name" | "issuer" | "pointsCurrency" | "pointsCurrencyName" | "ecosystemId" | "transferRatioScale"
  >[],
  cardValuationsMap: Map<string, CardValuationEntry>,
  ctx?: ValuationResolverContext
): EffectiveCardValuation | undefined {
  const resolveFallback = ctx ? createValuationResolver(ctx) : undefined;
  const base = cardValuationsMap.get(card.id) ?? resolveFallback?.(card);

  if (card.pointsCurrency !== "cash_back") {
    const isUnpairedChaseUr =
      card.pointsCurrency === "ultimate_rewards" && !card.ecosystemId;
    const isReducedCitiTy =
      card.pointsCurrency === "thankyou_points" && (card.transferRatioScale ?? 1) < 1;

    if (isUnpairedChaseUr || isReducedCitiTy) {
      const hasTransferableHub = walletCards.some(
        (other) =>
          other.id !== card.id &&
          other.pointsCurrency === card.pointsCurrency &&
          Boolean(other.ecosystemId) &&
          (other.transferRatioScale ?? 1) >= 1
      );
      if (!hasTransferableHub) {
        if (base && base.centsPerPoint === 0) {
          return base;
        }
        return base
          ? { ...base, centsPerPoint: 1.0 }
          : {
              key: `currency::${card.pointsCurrency}`,
              kind: "currency",
              currency: card.pointsCurrency,
              label: card.pointsCurrencyName || card.pointsCurrency,
              centsPerPoint: 1.0,
              tpgValuationCpp: null,
              isCustomized: false,
            };
      }
    }
    return base;
  }

  let viaCard:
    | Pick<
        CreditCard,
        "id" | "name" | "issuer" | "pointsCurrency" | "pointsCurrencyName" | "ecosystemId" | "transferRatioScale"
      >
    | undefined;

  if (card.ecosystemId) {
    viaCard = walletCards.find(
      (other) =>
        other.id !== card.id &&
        other.ecosystemId === card.ecosystemId &&
        other.pointsCurrency !== "cash_back" &&
        (other.transferRatioScale ?? 1) >= 1
    );
  }

  if (!viaCard && card.issuer === "wells_fargo") {
    viaCard = walletCards.find(
      (other) =>
        other.id !== card.id &&
        other.issuer === "wells_fargo" &&
        other.pointsCurrency === "wells_fargo_rewards" &&
        (other.transferRatioScale ?? 1) >= 1
    );
  }

  if (!viaCard) {
    return base;
  }

  const targetValuation = cardValuationsMap.get(viaCard.id) ?? resolveFallback?.(viaCard);
  if (!targetValuation) {
    return base;
  }

  return {
    ...targetValuation,
    pooledFromCurrencyName: card.pointsCurrencyName,
    pooledViaCardName: viaCard.name,
  };
}
