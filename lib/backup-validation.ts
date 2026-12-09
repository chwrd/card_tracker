import type {
  AppSetting,
  Benefit,
  CardTransfer,
  CreditCard,
  DatabaseBackup,
  EarnRate,
  EcosystemTransfer,
  PointValuation,
  TransferBonus,
  TransferEcosystem,
  TransferPartner,
  UserCard,
} from "./types";

export const BACKUP_SCHEMA_VERSION = 3;

export type ValidatedBackupPayload = DatabaseBackup & {
  schemaVersion: number;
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
  exportedAt: string;
  cardsCount: number;
  walletCardsCount: number;
  benefitLogsCount: number;
  benefitsCount: number;
  customValuationsCount: number;
  bonusesCount: number;
  partnersCount: number;
  warnings: string[];
}

const VALID_BENEFIT_TYPES = new Set(["credit", "perk", "insurance", "access"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function validateArrayTable<T>(
  dataObj: Record<string, unknown>,
  key: string,
  required: boolean,
  validateEntry: (entry: Record<string, unknown>, index: number) => string | null,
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
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    if (!isPlainObject(item)) {
      tableErrorCount++;
      if (tableErrorCount <= maxErrorsPerTable) {
        errors.push(`Entry ${i} in "${key}" must be an object.`);
      }
      continue;
    }
    const err = validateEntry(item, i);
    if (err) {
      tableErrorCount++;
      if (tableErrorCount <= maxErrorsPerTable) {
        errors.push(err);
      }
    }
  }
  if (tableErrorCount > maxErrorsPerTable) {
    errors.push(`"${key}" has ${tableErrorCount - maxErrorsPerTable} additional invalid entries.`);
  }

  return raw as T[];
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

  const cards = validateArrayTable<CreditCard>(
    dataObj,
    "cards",
    true,
    (c, idx) => {
      if (!isNonEmptyString(c.id)) return `cards[${idx}] is missing a valid string "id".`;
      if (!isNonEmptyString(c.name)) return `cards[${idx}] (${c.id}) is missing a valid "name".`;
      if (!isNonEmptyString(c.issuer)) return `cards[${idx}] (${c.id}) is missing a valid "issuer".`;
      if (!isNonEmptyString(c.network)) return `cards[${idx}] (${c.id}) is missing a valid "network".`;
      if (!isNonEmptyString(c.pointsCurrency)) {
        return `cards[${idx}] (${c.id}) is missing a valid "pointsCurrency".`;
      }
      if (!isFiniteNumber(c.annualFee)) {
        return `cards[${idx}] (${c.id}) must have a finite numeric "annualFee".`;
      }
      return null;
    },
    errors
  );

  const earnRates = validateArrayTable<EarnRate>(
    dataObj,
    "earnRates",
    false,
    (r, idx) => {
      if (!isNonEmptyString(r.id)) return `earnRates[${idx}] is missing a valid "id".`;
      if (!isNonEmptyString(r.cardId)) return `earnRates[${idx}] is missing a valid "cardId".`;
      if (!isNonEmptyString(r.category)) return `earnRates[${idx}] is missing a valid "category".`;
      if (!isFiniteNumber(r.multiplier)) {
        return `earnRates[${idx}] must have a finite numeric "multiplier".`;
      }
      return null;
    },
    errors
  );

  const benefits = validateArrayTable<Benefit>(
    dataObj,
    "benefits",
    false,
    (b, idx) => {
      if (!isNonEmptyString(b.id)) return `benefits[${idx}] is missing a valid "id".`;
      if (!isNonEmptyString(b.cardId)) return `benefits[${idx}] is missing a valid "cardId".`;
      if (!isNonEmptyString(b.name)) return `benefits[${idx}] is missing a valid "name".`;
      if (typeof b.type !== "string" || !VALID_BENEFIT_TYPES.has(b.type)) {
        return `benefits[${idx}] (${b.id}) has invalid "type": ${String(b.type)}.`;
      }
      if (!isFiniteNumber(b.annualValue)) {
        return `benefits[${idx}] (${b.id}) must have a finite numeric "annualValue".`;
      }
      if (!isFiniteNumber(b.usedValue)) {
        return `benefits[${idx}] (${b.id}) must have a finite numeric "usedValue".`;
      }
      if (!isNonEmptyString(b.resetPeriod)) {
        return `benefits[${idx}] (${b.id}) is missing a valid "resetPeriod".`;
      }
      if (typeof b.resetDate !== "string") {
        return `benefits[${idx}] (${b.id}) is missing a string "resetDate".`;
      }
      return null;
    },
    errors
  );

  const userCards = validateArrayTable<UserCard>(
    dataObj,
    "userCards",
    false,
    (u, idx) => {
      if (!isNonEmptyString(u.id)) return `userCards[${idx}] is missing a valid "id".`;
      if (!isNonEmptyString(u.cardId)) return `userCards[${idx}] is missing a valid "cardId".`;
      if (typeof u.addedDate !== "string") {
        return `userCards[${idx}] (${u.id}) is missing a string "addedDate".`;
      }
      if (typeof u.renewalDate !== "string") {
        return `userCards[${idx}] (${u.id}) is missing a string "renewalDate".`;
      }
      if (typeof u.isActive !== "boolean") {
        return `userCards[${idx}] (${u.id}) must have a boolean "isActive".`;
      }
      return null;
    },
    errors
  );

  const pointValuations = validateArrayTable<PointValuation>(
    dataObj,
    "pointValuations",
    false,
    (v, idx) => {
      if (!isNonEmptyString(v.currency)) {
        return `pointValuations[${idx}] is missing a valid "currency".`;
      }
      if (typeof v.currencyName !== "string") {
        return `pointValuations[${idx}] (${v.currency}) is missing a string "currencyName".`;
      }
      if (!isFiniteNumber(v.centsPerPoint)) {
        return `pointValuations[${idx}] (${v.currency}) must have a finite numeric "centsPerPoint".`;
      }
      return null;
    },
    errors
  );

  const transferPartners = validateArrayTable<TransferPartner>(
    dataObj,
    "transferPartners",
    false,
    (p, idx) => {
      if (!isNonEmptyString(p.id)) return `transferPartners[${idx}] is missing a valid "id".`;
      if (!isNonEmptyString(p.name)) return `transferPartners[${idx}] is missing a valid "name".`;
      if (!isNonEmptyString(p.type)) return `transferPartners[${idx}] is missing a valid "type".`;
      if (typeof p.program !== "string") {
        return `transferPartners[${idx}] (${p.id}) is missing a string "program".`;
      }
      return null;
    },
    errors
  );

  const cardTransfers = validateArrayTable<CardTransfer>(
    dataObj,
    "cardTransfers",
    false,
    (t, idx) => {
      if (!isNonEmptyString(t.id)) return `cardTransfers[${idx}] is missing a valid "id".`;
      if (!isNonEmptyString(t.cardId)) return `cardTransfers[${idx}] is missing a valid "cardId".`;
      if (!isNonEmptyString(t.partnerId)) {
        return `cardTransfers[${idx}] is missing a valid "partnerId".`;
      }
      if (!isFiniteNumber(t.ratio)) {
        return `cardTransfers[${idx}] (${t.id}) must have a finite numeric "ratio".`;
      }
      return null;
    },
    errors
  );

  const transferBonuses = validateArrayTable<TransferBonus>(
    dataObj,
    "transferBonuses",
    false,
    (b, idx) => {
      if (!isNonEmptyString(b.id)) return `transferBonuses[${idx}] is missing a valid "id".`;
      if (!isNonEmptyString(b.cardId)) return `transferBonuses[${idx}] is missing a valid "cardId".`;
      if (!isNonEmptyString(b.partnerId)) {
        return `transferBonuses[${idx}] is missing a valid "partnerId".`;
      }
      if (!isFiniteNumber(b.bonusPercent)) {
        return `transferBonuses[${idx}] (${b.id}) must have a finite numeric "bonusPercent".`;
      }
      if (typeof b.startDate !== "string" || typeof b.endDate !== "string") {
        return `transferBonuses[${idx}] (${b.id}) must have string "startDate" and "endDate".`;
      }
      return null;
    },
    errors
  );

  const transferEcosystems = validateArrayTable<TransferEcosystem>(
    dataObj,
    "transferEcosystems",
    false,
    (e, idx) => {
      if (!isNonEmptyString(e.id)) return `transferEcosystems[${idx}] is missing a valid "id".`;
      if (!isNonEmptyString(e.name)) return `transferEcosystems[${idx}] is missing a valid "name".`;
      if (!isNonEmptyString(e.pointsCurrency)) {
        return `transferEcosystems[${idx}] is missing a valid "pointsCurrency".`;
      }
      return null;
    },
    errors
  );

  const ecosystemTransfers = validateArrayTable<EcosystemTransfer>(
    dataObj,
    "ecosystemTransfers",
    false,
    (et, idx) => {
      if (!isNonEmptyString(et.id)) return `ecosystemTransfers[${idx}] is missing a valid "id".`;
      if (!isNonEmptyString(et.ecosystemId)) {
        return `ecosystemTransfers[${idx}] is missing a valid "ecosystemId".`;
      }
      if (!isNonEmptyString(et.partnerId)) {
        return `ecosystemTransfers[${idx}] is missing a valid "partnerId".`;
      }
      if (!isFiniteNumber(et.ratio)) {
        return `ecosystemTransfers[${idx}] (${et.id}) must have a finite numeric "ratio".`;
      }
      return null;
    },
    errors
  );

  const appSettings = validateArrayTable<AppSetting>(
    dataObj,
    "appSettings",
    false,
    (s, idx) => {
      if (!isNonEmptyString(s.key)) return `appSettings[${idx}] is missing a valid "key".`;
      if (typeof s.value !== "string") {
        return `appSettings[${idx}] (${s.key}) must have a string "value".`;
      }
      return null;
    },
    errors
  );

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
    version: typeof parsed.version === "number" ? parsed.version : BACKUP_SCHEMA_VERSION,
    schemaVersion: effectiveSchemaVersion,
    exportedAt,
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
    const hasUsed = typeof b.usedValue === "number" && b.usedValue > 0;
    const hasMonthly =
      b.monthlyCompletion != null &&
      Object.values(b.monthlyCompletion).some(Boolean);
    const hasQuarterly =
      b.quarterlyCompletion != null &&
      Object.values(b.quarterlyCompletion).some(Boolean);
    const hasAnnual =
      b.annualCompletion != null &&
      Object.values(b.annualCompletion).some((v) => typeof v === "number" && v > 0);
    const hasCustomPerceived =
      typeof b.perceivedValue === "number" &&
      Number.isFinite(b.perceivedValue) &&
      b.perceivedValue !== b.annualValue;

    if (hasUsed || hasMonthly || hasQuarterly || hasAnnual || hasCustomPerceived) {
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

  const progSetting = appSettings?.find((s) => s.key === "programValuations");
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
  validationWarnings: string[] = []
): BackupPreviewSummary {
  const d = payload.data;
  const schemaVersion =
    "schemaVersion" in payload && typeof payload.schemaVersion === "number"
      ? payload.schemaVersion
      : payload.version ?? BACKUP_SCHEMA_VERSION;

  const cards = d.cards ?? [];
  const userCards = d.userCards ?? [];
  const benefits = d.benefits ?? [];
  const pointValuations = d.pointValuations ?? [];
  const transferBonuses = d.transferBonuses ?? [];
  const transferPartners = d.transferPartners ?? [];

  const warnings = [...validationWarnings];
  const cardIdSet = new Set(cards.map((c) => c.id));
  const orphanedUserCards = userCards.filter((uc) => !cardIdSet.has(uc.cardId));
  if (orphanedUserCards.length > 0) {
    warnings.push(
      `${orphanedUserCards.length} wallet card(s) reference missing catalog card IDs.`
    );
  }

  if (userCards.length === 0) {
    warnings.push("This backup contains 0 wallet cards (catalog and settings only).");
  }

  return {
    schemaVersion,
    exportedAt: payload.exportedAt,
    cardsCount: cards.length,
    walletCardsCount: userCards.length,
    benefitLogsCount: countLoggedBenefits(benefits),
    benefitsCount: benefits.length,
    customValuationsCount: countCustomValuations(pointValuations, d.appSettings),
    bonusesCount: transferBonuses.length,
    partnersCount: transferPartners.length,
    warnings,
  };
}
