import {
  readServerDataJson,
  writeServerDataJson,
} from "@/lib/server/storage";
import {
  TPG_TRANSFER_GUIDE_UPDATED_AT,
  TPG_TRANSFER_GUIDE_URL,
  TPG_VALUATIONS_UPDATED_AT,
  TPG_VALUATIONS_URL,
  getDefaultEcosystemTransfers,
  getDefaultPointValuations,
  getDefaultTransferEcosystems,
  getDefaultTransferPartners,
  getOtherTpgValuations,
} from "@/lib/transfer-catalog";
import type {
  EcosystemTransfer,
  ExtraTpgValuation,
  PointValuation,
  TransferEcosystem,
  TransferPartner,
} from "@/lib/types";

export const TRANSFER_DB_SCHEMA_VERSION = 4;

const TRANSFER_DB_FILENAME = "transfer-database.json";

export interface ServerTransferDatabase {
  schemaVersion: number;
  updatedAt: string;
  sources: {
    transferPartnersGuideUrl: string;
    transferPartnersUpdatedAt: string;
    monthlyValuationsUrl: string;
    monthlyValuationsUpdatedAt: string;
  };
  ecosystems: TransferEcosystem[];
  transferPartners: TransferPartner[];
  ecosystemTransfers: EcosystemTransfer[];
  pointValuations: PointValuation[];
  otherTpgValuations: ExtraTpgValuation[];
}

const globalDbStore = globalThis as unknown as {
  __cardTrackerTransferDbCache?: ServerTransferDatabase | null;
};

export function getTransferDatabaseKey(): string {
  return `${TRANSFER_DB_SCHEMA_VERSION}:${TPG_VALUATIONS_UPDATED_AT}:${TPG_TRANSFER_GUIDE_UPDATED_AT}`;
}

export function buildServerTransferDatabase(): ServerTransferDatabase {
  return {
    schemaVersion: TRANSFER_DB_SCHEMA_VERSION,
    updatedAt: TPG_VALUATIONS_UPDATED_AT,
    sources: {
      transferPartnersGuideUrl: TPG_TRANSFER_GUIDE_URL,
      transferPartnersUpdatedAt: TPG_TRANSFER_GUIDE_UPDATED_AT,
      monthlyValuationsUrl: TPG_VALUATIONS_URL,
      monthlyValuationsUpdatedAt: TPG_VALUATIONS_UPDATED_AT,
    },
    ecosystems: getDefaultTransferEcosystems(),
    transferPartners: getDefaultTransferPartners(),
    ecosystemTransfers: getDefaultEcosystemTransfers(),
    pointValuations: getDefaultPointValuations(),
    otherTpgValuations: getOtherTpgValuations(),
  };
}

export function isCurrentTransferDatabase(db: unknown): db is ServerTransferDatabase {
  if (!db || typeof db !== "object") return false;
  const candidate = db as Partial<ServerTransferDatabase>;
  return (
    candidate.schemaVersion === TRANSFER_DB_SCHEMA_VERSION &&
    candidate.updatedAt === TPG_VALUATIONS_UPDATED_AT &&
    candidate.sources?.transferPartnersUpdatedAt === TPG_TRANSFER_GUIDE_UPDATED_AT &&
    Array.isArray(candidate.ecosystems) &&
    candidate.ecosystems.length > 0 &&
    Array.isArray(candidate.transferPartners) &&
    candidate.transferPartners.length > 0 &&
    Array.isArray(candidate.ecosystemTransfers) &&
    candidate.ecosystemTransfers.length > 0 &&
    Array.isArray(candidate.pointValuations) &&
    Array.isArray(candidate.otherTpgValuations)
  );
}

/**
 * Returns the normalized server-side transfer ecosystem, partner, ratio, and TPG valuation database,
 * creating or refreshing transfer-database.json automatically when missing or outdated on writable servers.
 */
export async function getServerTransferDatabase(): Promise<ServerTransferDatabase> {
  if (isCurrentTransferDatabase(globalDbStore.__cardTrackerTransferDbCache)) {
    return globalDbStore.__cardTrackerTransferDbCache;
  }

  const parsed = await readServerDataJson<unknown>(TRANSFER_DB_FILENAME);
  if (isCurrentTransferDatabase(parsed)) {
    globalDbStore.__cardTrackerTransferDbCache = parsed;
    return parsed;
  }

  const fresh = buildServerTransferDatabase();
  globalDbStore.__cardTrackerTransferDbCache = fresh;

  await writeServerDataJson(TRANSFER_DB_FILENAME, fresh, {
    pretty: true,
    skipInServerless: true,
  });

  return fresh;
}
