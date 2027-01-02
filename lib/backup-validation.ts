import { hasBenefitUserState } from "./backup-delta";
import {
  isSafeHttpUrl,
  isValidIsoDateString,
  sanitizeHexColor,
} from "./input-validation";
import { PROGRAM_VALUATIONS_SETTING_KEY } from "./valuations";
import type {
  AppSetting,
  BackupDeletedIds,
  Benefit,
  BenefitResetPeriod,
  CardIssuer,
  CardTransfer,
  CreditCard,
  DatabaseBackup,
  EarnRate,
  EcosystemTransfer,
  PartnerType,
  PointValuation,
  PointsCurrency,
  SpendCategory,
  TransferBonus,
  TransferEcosystem,
  TransferPartner,
  UserCard,
} from "./types";

export const BACKUP_SCHEMA_VERSION = 4;
export const LEGACY_FULL_BACKUP_SCHEMA_VERSION = 3;
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;

export type ValidatedBackupPayload = DatabaseBackup & {
  schemaVersion: number;
  format: "delta" | "full";
};

export type BackupValidationResult =
  | {
      valid: true;
      payload: ValidatedBackupPayload;
      errors: string[];
      warnings: string[];
      error?: undefined;
    }
  | {
      valid: false;
      payload?: undefined;
      error: string;
      errors: string[];
      warnings: string[];
    };

export interface BackupPreviewSummary {
  schemaVersion: number;
  format: "delta" | "full";
  exportedAt: string;
  cardsCount: number;
  walletCardsCount: number;
  hiddenCardsCount: number;
  benefitLogsCount: number;
  benefitsCount: number;
  hiddenBenefitsCount: number;
  customValuationsCount: number;
  bonusesCount: number;
  partnersCount: number;
  deletedCount: number;
  warnings: string[];
}

const VALID_BENEFIT_TYPES = new Set<Benefit["type"]>([
  "credit",
  "perk",
  "insurance",
  "access",
]);

const VALID_RESET_PERIODS = new Set<BenefitResetPeriod>([
  "monthly",
  "quarterly",
  "semi_annual",
  "annual",
  "calendar_year",
  "cardmember_year",
  "four_years",
  "one_time",
  "other",
]);

const VALID_NETWORKS = new Set<CreditCard["network"]>([
  "visa",
  "mastercard",
  "amex",
  "discover",
]);

const VALID_PARTNER_TYPES = new Set<PartnerType>(["airline", "hotel", "rail"]);

const VALID_CAP_PERIODS = new Set<"monthly" | "quarterly" | "annual">([
  "monthly",
  "quarterly",
  "annual",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isSafeImageOrHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return !/[\r\n]/.test(trimmed);
  }
  return isSafeHttpUrl(trimmed);
}

function validateBooleanMap(
  raw: unknown,
  keyPattern: RegExp,
  fieldLabel: string
): { ok: true; value?: Record<string, boolean> } | { ok: false; error: string } {
  if (raw === undefined) return { ok: true };
  if (!isPlainObject(raw)) {
    return { ok: false, error: `has invalid "${fieldLabel}" object.` };
  }
  const safeOut: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if (!keyPattern.test(k) || typeof v !== "boolean") {
      return { ok: false, error: `has malformed "${fieldLabel}" entry "${k}".` };
    }
    safeOut[k] = v;
  }
  return { ok: true, value: safeOut };
}

function validateAnnualCompletionMap(
  raw: unknown
): { ok: true; value?: Record<string, number> } | { ok: false; error: string } {
  if (raw === undefined) return { ok: true };
  if (!isPlainObject(raw)) {
    return { ok: false, error: `has invalid "annualCompletion" object.` };
  }
  const safeOut: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if (!/^\d{4}$/.test(k) || !isFiniteNumber(v) || v < 0) {
      return { ok: false, error: `has malformed "annualCompletion" entry "${k}".` };
    }
    safeOut[k] = v;
  }
  return { ok: true, value: safeOut };
}

function validateRedemptionDatesMap(
  raw: unknown
): { ok: true; value?: Record<string, string> } | { ok: false; error: string } {
  if (raw === undefined) return { ok: true };
  if (!isPlainObject(raw)) {
    return { ok: false, error: `has invalid "redemptionDates" object.` };
  }
  const safeOut: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
    if (!/^\d{4}$/.test(k) || !isValidIsoDateString(v)) {
      return { ok: false, error: `has malformed "redemptionDates" entry "${k}".` };
    }
    safeOut[k] = v;
  }
  return { ok: true, value: safeOut };
}

function validateArrayTable<T>(
  dataObj: Record<string, unknown>,
  key: string,
  required: boolean,
  validateAndPick: (
    entry: Record<string, unknown>,
    index: number
  ) => { value: T; uniqueKey?: string } | { error: string },
  errors: string[]
): T[] {
  const raw = dataObj[key];
  if (raw === undefined) {
    if (required) {
      errors.push(`Missing required "${key}" array in backup data.`);
    }
    return [];
  }
  if (!Array.isArray(raw)) {
    errors.push(`Backup "data.${key}" must be an array.`);
    return [];
  }

  let tableErrorCount = 0;
  const maxErrorsPerTable = 5;
  const sanitized: T[] = [];
  const seenKeys = new Set<string>();

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!isPlainObject(item)) {
      tableErrorCount++;
      if (tableErrorCount <= maxErrorsPerTable) {
        errors.push(`Entry ${i} in "${key}" must be a plain object.`);
      }
      continue;
    }
    const res = validateAndPick(item, i);
    if ("error" in res) {
      tableErrorCount++;
      if (tableErrorCount <= maxErrorsPerTable) {
        errors.push(res.error);
      }
      continue;
    }
    if (res.uniqueKey !== undefined) {
      if (seenKeys.has(res.uniqueKey)) {
        tableErrorCount++;
        if (tableErrorCount <= maxErrorsPerTable) {
          errors.push(`Duplicate identifier "${res.uniqueKey}" in "${key}" at index ${i}.`);
        }
        continue;
      }
      seenKeys.add(res.uniqueKey);
    }
    sanitized.push(res.value);
  }
  if (tableErrorCount > maxErrorsPerTable) {
    errors.push(`"${key}" has ${tableErrorCount - maxErrorsPerTable} additional invalid entries.`);
  }

  return sanitized;
}

function validateDeletedIds(
  raw: unknown,
  errors: string[]
): BackupDeletedIds | undefined {
  if (raw === undefined) return undefined;
  if (!isPlainObject(raw)) {
    errors.push(`Backup "deletedIds" must be an object.`);
    return undefined;
  }

  const pickStringIds = (key: keyof BackupDeletedIds): string[] | undefined => {
    const list = raw[key];
    if (list === undefined) return undefined;
    if (!Array.isArray(list)) {
      errors.push(`Backup "deletedIds.${key}" must be an array of strings.`);
      return undefined;
    }
    const seen = new Set<string>();
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (!isNonEmptyString(item)) {
        errors.push(`Backup "deletedIds.${key}[${i}]" must be a non-empty string.`);
        continue;
      }
      seen.add(item.trim());
    }
    const sorted = Array.from(seen).sort();
    return sorted.length > 0 ? sorted : undefined;
  };

  const out: BackupDeletedIds = {};
  const benefitIds = pickStringIds("benefitIds");
  const earnRateIds = pickStringIds("earnRateIds");
  const bonusIds = pickStringIds("bonusIds");
  if (benefitIds) out.benefitIds = benefitIds;
  if (earnRateIds) out.earnRateIds = earnRateIds;
  if (bonusIds) out.bonusIds = bonusIds;

  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Validates and migrates a raw JSON string or parsed backup object into a
 * normalized `ValidatedBackupPayload`. Pure TypeScript with zero browser/Dexie imports.
 */
export function validateBackupPayload(raw: unknown): BackupValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  let parsed: unknown = raw;
  if (typeof raw === "string") {
    if (
      raw.length > MAX_BACKUP_BYTES ||
      new TextEncoder().encode(raw).length > MAX_BACKUP_BYTES
    ) {
      const msg = "Backup file exceeds the 10 MB size limit.";
      return { valid: false, error: msg, errors: [msg], warnings };
    }
    if (!raw.trim()) {
      const msg = "Backup file is empty.";
      return { valid: false, error: msg, errors: [msg], warnings };
    }
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Malformed JSON";
      const msg = `Invalid JSON backup file: ${detail}`;
      return { valid: false, error: msg, errors: [msg], warnings };
    }
  }

  if (!isPlainObject(parsed)) {
    const msg = "Backup payload must be a JSON object.";
    return { valid: false, error: msg, errors: [msg], warnings };
  }

  // Validate schemaVersion / legacy version
  let effectiveSchemaVersion = BACKUP_SCHEMA_VERSION;
  if ("schemaVersion" in parsed && parsed.schemaVersion !== undefined) {
    const sv = parsed.schemaVersion;
    if (typeof sv !== "number" || !Number.isInteger(sv) || sv < 1) {
      const msg = `Invalid backup schemaVersion: ${String(sv)}. Expected a positive integer.`;
      return { valid: false, error: msg, errors: [msg], warnings };
    }
    if (sv > BACKUP_SCHEMA_VERSION) {
      const msg = `Unsupported backup schemaVersion ${sv} (max supported is ${BACKUP_SCHEMA_VERSION}). Please update the app before importing.`;
      return { valid: false, error: msg, errors: [msg], warnings };
    }
    effectiveSchemaVersion = sv;
    if (sv < BACKUP_SCHEMA_VERSION) {
      warnings.push(
        `Migrated backup from schemaVersion ${sv} to schemaVersion ${BACKUP_SCHEMA_VERSION}.`
      );
    }
  } else if ("version" in parsed && parsed.version !== undefined) {
    const v = parsed.version;
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1) {
      const msg = `Invalid backup version: ${String(v)}. Expected a positive integer.`;
      return { valid: false, error: msg, errors: [msg], warnings };
    }
    if (v > BACKUP_SCHEMA_VERSION) {
      const msg = `Unsupported backup version ${v} (max supported is ${BACKUP_SCHEMA_VERSION}).`;
      return { valid: false, error: msg, errors: [msg], warnings };
    }
    warnings.push(
      `Migrated legacy v${v} backup (missing schemaVersion) to schemaVersion ${BACKUP_SCHEMA_VERSION}.`
    );
  } else {
    warnings.push(
      `Migrated unversioned backup to schemaVersion ${BACKUP_SCHEMA_VERSION}.`
    );
  }

  // Resolve data wrapper vs flat legacy backup
  let dataObj: Record<string, unknown> | null = null;
  if ("data" in parsed && parsed.data !== undefined) {
    if (!isPlainObject(parsed.data)) {
      const msg = `Backup "data" field must be an object.`;
      return { valid: false, error: msg, errors: [msg], warnings };
    }
    dataObj = parsed.data;
  } else if ("cards" in parsed) {
    dataObj = parsed;
    warnings.push(
      `Migrated legacy flat backup format (without "data" wrapper) to schemaVersion ${BACKUP_SCHEMA_VERSION}.`
    );
  } else {
    const msg = `Backup is missing a "data" object containing card records.`;
    return { valid: false, error: msg, errors: [msg], warnings };
  }

  // Resolve format (delta vs full)
  let format: "delta" | "full";
  if ("format" in parsed && parsed.format !== undefined) {
    if (parsed.format !== "delta" && parsed.format !== "full") {
      const msg = `Invalid backup format "${String(parsed.format)}". Expected "delta" or "full".`;
      return { valid: false, error: msg, errors: [msg], warnings };
    }
    format = parsed.format;
  } else if (
    "schemaVersion" in parsed &&
    typeof parsed.schemaVersion === "number" &&
    parsed.schemaVersion >= 4
  ) {
    format = "delta";
  } else {
    format = "full";
  }

  const isDelta = format === "delta";

  const cards = validateArrayTable<CreditCard>(
    dataObj,
    "cards",
    !isDelta,
    (c, idx) => {
      if (!isNonEmptyString(c.id)) return { error: `cards[${idx}] is missing a valid string "id".` };
      if (!isNonEmptyString(c.name)) return { error: `cards[${idx}] (${c.id}) is missing a valid "name".` };
      if (!isNonEmptyString(c.issuer)) return { error: `cards[${idx}] (${c.id}) is missing a valid "issuer".` };
      if (typeof c.network !== "string" || !VALID_NETWORKS.has(c.network as CreditCard["network"])) {
        return { error: `cards[${idx}] (${c.id}) is missing a valid "network".` };
      }
      if (!isNonEmptyString(c.pointsCurrency)) {
        return { error: `cards[${idx}] (${c.id}) is missing a valid "pointsCurrency".` };
      }
      if (!isFiniteNumber(c.annualFee) || c.annualFee < 0) {
        return { error: `cards[${idx}] (${c.id}) must have a non-negative finite numeric "annualFee".` };
      }
      if (
        c.transferRatioScale !== undefined &&
        (!isFiniteNumber(c.transferRatioScale) || c.transferRatioScale <= 0)
      ) {
        return { error: `cards[${idx}] (${c.id}) has invalid "transferRatioScale".` };
      }

      const card: CreditCard = {
        id: c.id.trim(),
        name: c.name.trim(),
        issuer: c.issuer.trim() as CardIssuer,
        network: c.network as CreditCard["network"],
        pointsCurrency: c.pointsCurrency.trim() as PointsCurrency,
        pointsCurrencyName:
          typeof c.pointsCurrencyName === "string" ? c.pointsCurrencyName : "",
        annualFee: c.annualFee,
        isCustom: typeof c.isCustom === "boolean" ? c.isCustom : false,
        color: sanitizeHexColor(c.color, "#18181B"),
        iconEmoji: typeof c.iconEmoji === "string" && c.iconEmoji ? c.iconEmoji : "💳",
      };

      if (typeof c.fullName === "string" && c.fullName.trim()) {
        card.fullName = c.fullName.trim();
      }
      if (typeof c.customIssuerName === "string" && c.customIssuerName.trim()) {
        card.customIssuerName = c.customIssuerName.trim();
      }
      if (isSafeImageOrHttpUrl(c.imageUrl)) {
        card.imageUrl = c.imageUrl.trim();
      }
      if (typeof c.externalSlug === "string" && c.externalSlug.trim()) {
        card.externalSlug = c.externalSlug.trim();
      }
      if (typeof c.signupBonus === "string") {
        card.signupBonus = c.signupBonus;
      }
      if (c.signupBonusPoints === null || (isFiniteNumber(c.signupBonusPoints) && c.signupBonusPoints >= 0)) {
        card.signupBonusPoints = c.signupBonusPoints;
      }
      if (c.signupMinSpend === null || (isFiniteNumber(c.signupMinSpend) && c.signupMinSpend >= 0)) {
        card.signupMinSpend = c.signupMinSpend;
      }
      if (
        c.signupMinSpendMonths === null ||
        (isFiniteNumber(c.signupMinSpendMonths) && c.signupMinSpendMonths >= 0)
      ) {
        card.signupMinSpendMonths = c.signupMinSpendMonths;
      }
      if (c.applicationRules === null || typeof c.applicationRules === "string") {
        card.applicationRules = c.applicationRules;
      }
      if (c.cardType === "personal" || c.cardType === "business") {
        card.cardType = c.cardType;
      }
      if (typeof c.ecosystemId === "string" && c.ecosystemId.trim()) {
        card.ecosystemId = c.ecosystemId.trim();
      }
      if (isFiniteNumber(c.transferRatioScale)) {
        card.transferRatioScale = c.transferRatioScale;
      }
      if (typeof c.lastSyncedAt === "string") {
        card.lastSyncedAt = c.lastSyncedAt;
      }

      return { value: card, uniqueKey: card.id };
    },
    errors
  );

  const earnRates = validateArrayTable<EarnRate>(
    dataObj,
    "earnRates",
    false,
    (r, idx) => {
      if (!isNonEmptyString(r.id)) return { error: `earnRates[${idx}] is missing a valid "id".` };
      if (!isNonEmptyString(r.cardId)) return { error: `earnRates[${idx}] is missing a valid "cardId".` };
      if (!isNonEmptyString(r.category)) return { error: `earnRates[${idx}] is missing a valid "category".` };
      if (!isFiniteNumber(r.multiplier) || r.multiplier <= 0) {
        return { error: `earnRates[${idx}] must have a positive finite numeric "multiplier".` };
      }
      if (r.capAmount !== undefined && (!isFiniteNumber(r.capAmount) || r.capAmount <= 0)) {
        return { error: `earnRates[${idx}] (${r.id}) has invalid "capAmount".` };
      }

      const rate: EarnRate = {
        id: r.id.trim(),
        cardId: r.cardId.trim(),
        category: r.category.trim() as SpendCategory,
        categoryLabel: typeof r.categoryLabel === "string" ? r.categoryLabel : r.category.trim(),
        multiplier: r.multiplier,
      };
      if (isFiniteNumber(r.capAmount)) {
        rate.capAmount = r.capAmount;
      }
      if (
        typeof r.capPeriod === "string" &&
        VALID_CAP_PERIODS.has(r.capPeriod as "monthly" | "quarterly" | "annual")
      ) {
        rate.capPeriod = r.capPeriod as EarnRate["capPeriod"];
      }
      return { value: rate, uniqueKey: rate.id };
    },
    errors
  );

  const benefits = validateArrayTable<Benefit>(
    dataObj,
    "benefits",
    false,
    (b, idx) => {
      if (!isNonEmptyString(b.id)) return { error: `benefits[${idx}] is missing a valid "id".` };
      if (!isNonEmptyString(b.cardId)) return { error: `benefits[${idx}] is missing a valid "cardId".` };
      if (!isNonEmptyString(b.name)) return { error: `benefits[${idx}] is missing a valid "name".` };
      if (typeof b.type !== "string" || !VALID_BENEFIT_TYPES.has(b.type as Benefit["type"])) {
        return { error: `benefits[${idx}] (${b.id}) has invalid "type": ${String(b.type)}.` };
      }
      if (!isFiniteNumber(b.annualValue) || b.annualValue < 0) {
        return { error: `benefits[${idx}] (${b.id}) must have a non-negative finite numeric "annualValue".` };
      }
      if (!isFiniteNumber(b.usedValue) || b.usedValue < 0) {
        return { error: `benefits[${idx}] (${b.id}) must have a non-negative finite numeric "usedValue".` };
      }
      if (
        b.perceivedValue !== undefined &&
        (!isFiniteNumber(b.perceivedValue) || b.perceivedValue < 0)
      ) {
        return { error: `benefits[${idx}] (${b.id}) has invalid "perceivedValue".` };
      }
      if (
        typeof b.resetPeriod !== "string" ||
        !VALID_RESET_PERIODS.has(b.resetPeriod as BenefitResetPeriod)
      ) {
        return { error: `benefits[${idx}] (${b.id}) is missing a valid "resetPeriod".` };
      }
      if (!isValidIsoDateString(b.resetDate)) {
        return { error: `benefits[${idx}] (${b.id}) must have a valid YYYY-MM-DD "resetDate".` };
      }
      if (b.endDate !== undefined && !isValidIsoDateString(b.endDate)) {
        return { error: `benefits[${idx}] (${b.id}) has invalid "endDate".` };
      }
      if (b.activatedDate !== undefined && !isValidIsoDateString(b.activatedDate)) {
        return { error: `benefits[${idx}] (${b.id}) has invalid "activatedDate".` };
      }
      if (b.isHidden !== undefined && typeof b.isHidden !== "boolean") {
        return { error: `benefits[${idx}] (${b.id}) has invalid "isHidden" boolean.` };
      }

      const monthlyRes = validateBooleanMap(
        b.monthlyCompletion,
        /^\d{4}-(0[1-9]|1[0-2])$/,
        "monthlyCompletion"
      );
      if (!monthlyRes.ok) {
        return { error: `benefits[${idx}] (${b.id}) ${monthlyRes.error}` };
      }

      const quarterlyRes = validateBooleanMap(
        b.quarterlyCompletion,
        /^\d{4}-Q[1-4]$/,
        "quarterlyCompletion"
      );
      if (!quarterlyRes.ok) {
        return { error: `benefits[${idx}] (${b.id}) ${quarterlyRes.error}` };
      }

      const annualRes = validateAnnualCompletionMap(b.annualCompletion);
      if (!annualRes.ok) {
        return { error: `benefits[${idx}] (${b.id}) ${annualRes.error}` };
      }

      const redemptionDatesRes = validateRedemptionDatesMap(b.redemptionDates);
      if (!redemptionDatesRes.ok) {
        return { error: `benefits[${idx}] (${b.id}) ${redemptionDatesRes.error}` };
      }

      const benefit: Benefit = {
        id: b.id.trim(),
        cardId: b.cardId.trim(),
        name: b.name.trim(),
        description: typeof b.description === "string" ? b.description : "",
        type: b.type as Benefit["type"],
        annualValue: b.annualValue,
        usedValue: b.usedValue,
        resetPeriod: b.resetPeriod as BenefitResetPeriod,
        resetDate: b.resetDate,
      };
      if (isFiniteNumber(b.perceivedValue)) {
        benefit.perceivedValue = b.perceivedValue;
      }
      if (isValidIsoDateString(b.endDate)) {
        benefit.endDate = b.endDate;
      }
      if (typeof b.endNote === "string" && b.endNote.trim()) {
        benefit.endNote = b.endNote.trim();
      }
      if (isValidIsoDateString(b.activatedDate)) {
        benefit.activatedDate = b.activatedDate;
      }
      if (typeof b.isHidden === "boolean") {
        benefit.isHidden = b.isHidden;
      }
      if (monthlyRes.value) {
        benefit.monthlyCompletion = monthlyRes.value;
      }
      if (quarterlyRes.value) {
        benefit.quarterlyCompletion = quarterlyRes.value;
      }
      if (annualRes.value) {
        benefit.annualCompletion = annualRes.value;
      }
      if (redemptionDatesRes.value) {
        benefit.redemptionDates = redemptionDatesRes.value;
      }

      return { value: benefit, uniqueKey: benefit.id };
    },
    errors
  );

  const userCards = validateArrayTable<UserCard>(
    dataObj,
    "userCards",
    false,
    (u, idx) => {
      if (!isNonEmptyString(u.id)) return { error: `userCards[${idx}] is missing a valid "id".` };
      if (!isNonEmptyString(u.cardId)) return { error: `userCards[${idx}] is missing a valid "cardId".` };
      if (!isValidIsoDateString(u.addedDate)) {
        return { error: `userCards[${idx}] (${u.id}) must have a valid YYYY-MM-DD "addedDate".` };
      }
      if (!isValidIsoDateString(u.renewalDate)) {
        return { error: `userCards[${idx}] (${u.id}) must have a valid YYYY-MM-DD "renewalDate".` };
      }
      if (u.lastPaymentDate !== undefined && !isValidIsoDateString(u.lastPaymentDate)) {
        return { error: `userCards[${idx}] (${u.id}) has invalid "lastPaymentDate".` };
      }
      if (u.openDate !== undefined && !isValidIsoDateString(u.openDate)) {
        return { error: `userCards[${idx}] (${u.id}) has invalid "openDate".` };
      }
      if (typeof u.isActive !== "boolean") {
        return { error: `userCards[${idx}] (${u.id}) must have a boolean "isActive".` };
      }
      if (u.annualFeeWaived !== undefined && typeof u.annualFeeWaived !== "boolean") {
        return { error: `userCards[${idx}] (${u.id}) has invalid "annualFeeWaived".` };
      }

      const uc: UserCard = {
        id: u.id.trim(),
        cardId: u.cardId.trim(),
        addedDate: u.addedDate,
        renewalDate: u.renewalDate,
        isActive: u.isActive,
        notes: typeof u.notes === "string" ? u.notes : "",
      };
      if (u.annualFeeWaived === true) {
        uc.annualFeeWaived = true;
      }
      if (isValidIsoDateString(u.lastPaymentDate)) {
        uc.lastPaymentDate = u.lastPaymentDate;
      }
      if (isValidIsoDateString(u.openDate)) {
        uc.openDate = u.openDate;
      }
      return { value: uc, uniqueKey: uc.id };
    },
    errors
  );

  const pointValuations = validateArrayTable<PointValuation>(
    dataObj,
    "pointValuations",
    false,
    (v, idx) => {
      if (!isNonEmptyString(v.currency)) {
        return { error: `pointValuations[${idx}] is missing a valid "currency".` };
      }
      if (typeof v.currencyName !== "string") {
        return { error: `pointValuations[${idx}] (${v.currency}) is missing a string "currencyName".` };
      }
      if (!isFiniteNumber(v.centsPerPoint) || v.centsPerPoint <= 0) {
        return { error: `pointValuations[${idx}] (${v.currency}) must have a positive finite numeric "centsPerPoint".` };
      }

      const pv: PointValuation = {
        currency: v.currency.trim() as PointsCurrency,
        currencyName: v.currencyName,
        centsPerPoint: v.centsPerPoint,
      };
      if (isFiniteNumber(v.tpgValuationCpp) && v.tpgValuationCpp > 0) {
        pv.tpgValuationCpp = v.tpgValuationCpp;
      }
      if (isFiniteNumber(v.tpgPreviousValuationCpp) && v.tpgPreviousValuationCpp > 0) {
        pv.tpgPreviousValuationCpp = v.tpgPreviousValuationCpp;
      }
      if (typeof v.tpgValuationUpdatedAt === "string") {
        pv.tpgValuationUpdatedAt = v.tpgValuationUpdatedAt;
      }
      return { value: pv, uniqueKey: pv.currency };
    },
    errors
  );

  const transferPartners = validateArrayTable<TransferPartner>(
    dataObj,
    "transferPartners",
    false,
    (p, idx) => {
      if (!isNonEmptyString(p.id)) return { error: `transferPartners[${idx}] is missing a valid "id".` };
      if (!isNonEmptyString(p.name)) return { error: `transferPartners[${idx}] is missing a valid "name".` };
      if (
        typeof p.type !== "string" ||
        !VALID_PARTNER_TYPES.has(p.type as PartnerType)
      ) {
        return { error: `transferPartners[${idx}] (${p.id}) has invalid "type".` };
      }
      if (typeof p.program !== "string") {
        return { error: `transferPartners[${idx}] (${p.id}) is missing a string "program".` };
      }

      const tp: TransferPartner = {
        id: p.id.trim(),
        name: p.name.trim(),
        type: p.type as PartnerType,
        program: p.program,
        logoEmoji: typeof p.logoEmoji === "string" && p.logoEmoji ? p.logoEmoji : "✈️",
      };
      if (typeof p.alliance === "string" && p.alliance.trim()) {
        tp.alliance = p.alliance.trim();
      }
      if (isSafeImageOrHttpUrl(p.logoUrl)) {
        tp.logoUrl = p.logoUrl.trim();
      }
      if (isSafeImageOrHttpUrl(p.darkLogoUrl)) {
        tp.darkLogoUrl = p.darkLogoUrl.trim();
      }
      if (p.tpgValuationCpp === null || (isFiniteNumber(p.tpgValuationCpp) && p.tpgValuationCpp > 0)) {
        tp.tpgValuationCpp = p.tpgValuationCpp;
      }
      if (
        p.tpgPreviousValuationCpp === null ||
        (isFiniteNumber(p.tpgPreviousValuationCpp) && p.tpgPreviousValuationCpp > 0)
      ) {
        tp.tpgPreviousValuationCpp = p.tpgPreviousValuationCpp;
      }
      if (typeof p.tpgValuationUpdatedAt === "string") {
        tp.tpgValuationUpdatedAt = p.tpgValuationUpdatedAt;
      }
      if (typeof p.notes === "string") {
        tp.notes = p.notes;
      }
      return { value: tp, uniqueKey: tp.id };
    },
    errors
  );

  const cardTransfers = validateArrayTable<CardTransfer>(
    dataObj,
    "cardTransfers",
    false,
    (t, idx) => {
      if (!isNonEmptyString(t.id)) return { error: `cardTransfers[${idx}] is missing a valid "id".` };
      if (!isNonEmptyString(t.cardId)) return { error: `cardTransfers[${idx}] is missing a valid "cardId".` };
      if (!isNonEmptyString(t.partnerId)) {
        return { error: `cardTransfers[${idx}] is missing a valid "partnerId".` };
      }
      const isDisabled = t.disabled === true;
      if (!isFiniteNumber(t.ratio) || (isDisabled ? t.ratio < 0 : t.ratio <= 0)) {
        return {
          error: `cardTransfers[${idx}] (${t.id}) must have a ${isDisabled ? "non-negative" : "positive"} finite numeric "ratio".`,
        };
      }
      if (t.minTransfer !== undefined && (!isFiniteNumber(t.minTransfer) || t.minTransfer < 0)) {
        return { error: `cardTransfers[${idx}] (${t.id}) has invalid "minTransfer".` };
      }

      const ct: CardTransfer = {
        id: t.id.trim(),
        cardId: t.cardId.trim(),
        partnerId: t.partnerId.trim(),
        pointsCurrency: (isNonEmptyString(t.pointsCurrency)
          ? t.pointsCurrency.trim()
          : "custom") as PointsCurrency,
        ratio: t.ratio,
      };
      if (isFiniteNumber(t.minTransfer)) {
        ct.minTransfer = t.minTransfer;
      }
      if (typeof t.disabled === "boolean") {
        ct.disabled = t.disabled;
      }
      if (typeof t.ratioDisplay === "string" && t.ratioDisplay.trim()) {
        ct.ratioDisplay = t.ratioDisplay.trim();
      }
      return { value: ct, uniqueKey: ct.id };
    },
    errors
  );

  const transferBonuses = validateArrayTable<TransferBonus>(
    dataObj,
    "transferBonuses",
    false,
    (b, idx) => {
      if (!isNonEmptyString(b.id)) return { error: `transferBonuses[${idx}] is missing a valid "id".` };
      if (!isNonEmptyString(b.cardId)) return { error: `transferBonuses[${idx}] is missing a valid "cardId".` };
      if (!isNonEmptyString(b.partnerId)) {
        return { error: `transferBonuses[${idx}] is missing a valid "partnerId".` };
      }
      if (!isFiniteNumber(b.bonusPercent) || b.bonusPercent <= 0) {
        return { error: `transferBonuses[${idx}] (${b.id}) must have a positive finite numeric "bonusPercent".` };
      }
      if (!isValidIsoDateString(b.startDate) || !isValidIsoDateString(b.endDate)) {
        return { error: `transferBonuses[${idx}] (${b.id}) must have valid YYYY-MM-DD "startDate" and "endDate".` };
      }

      if (b.isHidden !== undefined && typeof b.isHidden !== "boolean") {
        return { error: `transferBonuses[${idx}] (${b.id}) has invalid "isHidden".` };
      }

      const tb: TransferBonus = {
        id: b.id.trim(),
        cardId: b.cardId.trim(),
        partnerId: b.partnerId.trim(),
        bonusPercent: b.bonusPercent,
        startDate: b.startDate,
        endDate: b.endDate,
        notes: typeof b.notes === "string" ? b.notes : "",
        isActive: typeof b.isActive === "boolean" ? b.isActive : true,
        ...(b.isHidden === true ? { isHidden: true } : {}),
      };
      return { value: tb, uniqueKey: tb.id };
    },
    errors
  );

  const VALID_ECOSYSTEM_CATEGORIES = new Set<TransferEcosystem["category"]>([
    "major_bank",
    "travel_platform",
    "hotel_hub",
    "corporate_niche",
  ]);

  const transferEcosystems = validateArrayTable<TransferEcosystem>(
    dataObj,
    "transferEcosystems",
    false,
    (e, idx) => {
      if (!isNonEmptyString(e.id)) return { error: `transferEcosystems[${idx}] is missing a valid "id".` };
      if (!isNonEmptyString(e.name)) return { error: `transferEcosystems[${idx}] is missing a valid "name".` };
      if (!isNonEmptyString(e.pointsCurrency)) {
        return { error: `transferEcosystems[${idx}] is missing a valid "pointsCurrency".` };
      }

      const category: TransferEcosystem["category"] =
        typeof e.category === "string" &&
        VALID_ECOSYSTEM_CATEGORIES.has(e.category as TransferEcosystem["category"])
          ? (e.category as TransferEcosystem["category"])
          : "major_bank";

      const eco: TransferEcosystem = {
        id: e.id.trim(),
        name: e.name.trim(),
        issuer: typeof e.issuer === "string" ? e.issuer : "",
        pointsCurrency: e.pointsCurrency.trim() as PointsCurrency,
        category,
        tpgValuationCpp:
          e.tpgValuationCpp === null || (isFiniteNumber(e.tpgValuationCpp) && e.tpgValuationCpp > 0)
            ? (e.tpgValuationCpp ?? null)
            : null,
        eligibleCards: Array.isArray(e.eligibleCards)
          ? e.eligibleCards.filter((id): id is string => typeof id === "string")
          : [],
        airlinePartnerCount: isFiniteNumber(e.airlinePartnerCount) && e.airlinePartnerCount >= 0
          ? e.airlinePartnerCount
          : 0,
        hotelPartnerCount: isFiniteNumber(e.hotelPartnerCount) && e.hotelPartnerCount >= 0
          ? e.hotelPartnerCount
          : 0,
        railPartnerCount: isFiniteNumber(e.railPartnerCount) && e.railPartnerCount >= 0
          ? e.railPartnerCount
          : 0,
        notes: typeof e.notes === "string" ? e.notes : "",
        inTpgGuide: typeof e.inTpgGuide === "boolean" ? e.inTpgGuide : true,
      };
      if (
        e.tpgPreviousValuationCpp === null ||
        (isFiniteNumber(e.tpgPreviousValuationCpp) && e.tpgPreviousValuationCpp > 0)
      ) {
        eco.tpgPreviousValuationCpp = e.tpgPreviousValuationCpp;
      }
      if (typeof e.tpgValuationUpdatedAt === "string") {
        eco.tpgValuationUpdatedAt = e.tpgValuationUpdatedAt;
      }
      if (isFiniteNumber(e.defaultMinTransfer) && e.defaultMinTransfer >= 0) {
        eco.defaultMinTransfer = e.defaultMinTransfer;
      }
      if (typeof e.poolingNote === "string") {
        eco.poolingNote = e.poolingNote;
      }
      return { value: eco, uniqueKey: eco.id };
    },
    errors
  );

  const ecosystemTransfers = validateArrayTable<EcosystemTransfer>(
    dataObj,
    "ecosystemTransfers",
    false,
    (et, idx) => {
      if (!isNonEmptyString(et.id)) return { error: `ecosystemTransfers[${idx}] is missing a valid "id".` };
      if (!isNonEmptyString(et.ecosystemId)) {
        return { error: `ecosystemTransfers[${idx}] is missing a valid "ecosystemId".` };
      }
      if (!isNonEmptyString(et.partnerId)) {
        return { error: `ecosystemTransfers[${idx}] is missing a valid "partnerId".` };
      }
      if (!isFiniteNumber(et.ratio) || et.ratio <= 0) {
        return { error: `ecosystemTransfers[${idx}] (${et.id}) must have a positive finite numeric "ratio".` };
      }
      if (et.minTransfer !== undefined && (!isFiniteNumber(et.minTransfer) || et.minTransfer < 0)) {
        return { error: `ecosystemTransfers[${idx}] (${et.id}) has invalid "minTransfer".` };
      }

      const item: EcosystemTransfer = {
        id: et.id.trim(),
        ecosystemId: et.ecosystemId.trim(),
        partnerId: et.partnerId.trim(),
        ratio: et.ratio,
        ratioDisplay:
          typeof et.ratioDisplay === "string" && et.ratioDisplay.trim()
            ? et.ratioDisplay.trim()
            : `1:${et.ratio}`,
      };
      if (isFiniteNumber(et.minTransfer)) {
        item.minTransfer = et.minTransfer;
      }
      if (typeof et.cardTierNote === "string") {
        item.cardTierNote = et.cardTierNote;
      }
      if (typeof et.notes === "string") {
        item.notes = et.notes;
      }
      return { value: item, uniqueKey: item.id };
    },
    errors
  );

  const rawAppSettings = validateArrayTable<AppSetting>(
    dataObj,
    "appSettings",
    false,
    (s, idx) => {
      if (!isNonEmptyString(s.key)) return { error: `appSettings[${idx}] is missing a valid "key".` };
      if (typeof s.value !== "string") {
        return { error: `appSettings[${idx}] (${s.key}) must have a string "value".` };
      }
      const setting: AppSetting = {
        key: s.key.trim(),
        value: s.value,
      };
      return { value: setting, uniqueKey: setting.key };
    },
    errors
  );

  const appSettings =
    cards.length > 0 || userCards.length > 0
      ? rawAppSettings.filter((s) => s.key !== "localDataCleared")
      : rawAppSettings;

  const deletedIds = validateDeletedIds(parsed.deletedIds, errors);

  if (errors.length > 0) {
    return {
      valid: false,
      error: errors[0],
      errors,
      warnings,
    };
  }

  const exportedAt = isNonEmptyString(parsed.exportedAt)
    ? parsed.exportedAt
    : new Date().toISOString();

  const payload: ValidatedBackupPayload = {
    version: typeof parsed.version === "number" ? parsed.version : effectiveSchemaVersion,
    schemaVersion: effectiveSchemaVersion,
    format,
    exportedAt,
    ...(deletedIds ? { deletedIds } : {}),
    data: {
      cards,
      earnRates,
      benefits,
      transferPartners,
      transferEcosystems,
      ecosystemTransfers,
      cardTransfers,
      transferBonuses,
      userCards,
      pointValuations,
      appSettings,
    },
  };

  return {
    valid: true,
    payload,
    errors: [],
    warnings,
  };
}

function countLoggedBenefits(benefits: Benefit[]): number {
  let count = 0;
  for (const b of benefits) {
    if (hasBenefitUserState(b)) {
      count++;
    }
  }
  return count;
}

function countCustomValuations(
  pointValuations: PointValuation[],
  appSettings: AppSetting[] | undefined
): number {
  let count = 0;
  for (const pv of pointValuations) {
    if (
      pv.tpgValuationCpp != null &&
      Math.abs(pv.centsPerPoint - pv.tpgValuationCpp) > 1e-6
    ) {
      count++;
    }
  }

  const progSetting = appSettings?.find((s) => s.key === PROGRAM_VALUATIONS_SETTING_KEY);
  if (progSetting?.value) {
    try {
      const parsed = JSON.parse(progSetting.value) as unknown;
      if (isPlainObject(parsed)) {
        for (const val of Object.values(parsed)) {
          if (typeof val === "number" && Number.isFinite(val) && val > 0) {
            count++;
          }
        }
      }
    } catch {
      // Ignore malformed programValuations setting in preview summary
    }
  }

  return count;
}

/**
 * Computes a user-facing preview summary and integrity warnings for a validated backup.
 */
export function summarizeBackupPreview(
  payload: ValidatedBackupPayload | DatabaseBackup,
  validationWarnings: string[] = [],
  knownCatalogCardIds?: Set<string>
): BackupPreviewSummary {
  const d = payload.data;
  const schemaVersion =
    "schemaVersion" in payload && typeof payload.schemaVersion === "number"
      ? payload.schemaVersion
      : payload.version ?? BACKUP_SCHEMA_VERSION;
  const format: "delta" | "full" =
    payload.format === "delta" || payload.format === "full"
      ? payload.format
      : schemaVersion >= 4
        ? "delta"
        : "full";

  const cards = d.cards ?? [];
  const userCards = d.userCards ?? [];
  const benefits = d.benefits ?? [];
  const pointValuations = d.pointValuations ?? [];
  const transferBonuses = d.transferBonuses ?? [];
  const transferPartners = d.transferPartners ?? [];
  const deletedIds = payload.deletedIds;
  const deletedCount =
    (deletedIds?.benefitIds?.length ?? 0) +
    (deletedIds?.earnRateIds?.length ?? 0) +
    (deletedIds?.bonusIds?.length ?? 0);

  const warnings = [...validationWarnings];
  if (format === "full" || knownCatalogCardIds) {
    const cardIdSet = new Set(cards.map((c) => c.id));
    if (knownCatalogCardIds) {
      for (const id of knownCatalogCardIds) cardIdSet.add(id);
    }
    const orphanedUserCards = userCards.filter((uc) => !cardIdSet.has(uc.cardId));
    if (orphanedUserCards.length > 0) {
      warnings.push(
        `${orphanedUserCards.length} wallet card(s) reference missing catalog card IDs.`
      );
    }
  }

  if (userCards.length === 0) {
    warnings.push("This backup contains 0 wallet cards (catalog and settings only).");
  }

  return {
    schemaVersion,
    format,
    exportedAt: payload.exportedAt,
    cardsCount: cards.length,
    walletCardsCount: userCards.length,
    hiddenCardsCount: userCards.filter((uc) => !uc.isActive).length,
    benefitLogsCount: countLoggedBenefits(benefits),
    benefitsCount: benefits.length,
    hiddenBenefitsCount: benefits.filter((b) => b.isHidden === true).length,
    customValuationsCount: countCustomValuations(pointValuations, d.appSettings),
    bonusesCount: transferBonuses.length,
    partnersCount: transferPartners.length,
    deletedCount,
    warnings,
  };
}
