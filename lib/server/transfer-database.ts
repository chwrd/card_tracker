import fs from "node:fs/promises";
import path from "node:path";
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

const DATA_DIR = path.join(process.cwd(), "data");
const TRANSFER_DB_PATH = path.join(DATA_DIR, "transfer-database.json");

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
  return `${TRANSFER_DB_SCHEMA_VERSION}:${TPG_VALUATIONS_UPDATED_AT}`;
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

function isCurrentTransferDatabase(db: unknown): db is ServerTransferDatabase {
  if (!db || typeof db !== "object") return false;
  const candidate = db as Partial<ServerTransferDatabase>;
  return (
    candidate.schemaVersion === TRANSFER_DB_SCHEMA_VERSION &&
    candidate.updatedAt === TPG_VALUATIONS_UPDATED_AT &&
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
 * creating or refreshing data/transfer-database.json automatically when missing or outdated.
 */
export async function getServerTransferDatabase(): Promise<ServerTransferDatabase> {
  if (isCurrentTransferDatabase(globalDbStore.__cardTrackerTransferDbCache)) {
    return globalDbStore.__cardTrackerTransferDbCache;
  }

  try {
    const raw = await fs.readFile(TRANSFER_DB_PATH, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (isCurrentTransferDatabase(parsed)) {
      globalDbStore.__cardTrackerTransferDbCache = parsed;
      return parsed;
    }
  } catch {
    // Not written yet or unreadable; regenerate below
  }

  const fresh = buildServerTransferDatabase();
  globalDbStore.__cardTrackerTransferDbCache = fresh;

  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(TRANSFER_DB_PATH, JSON.stringify(fresh, null, 2), "utf8");
  } catch (err) {
    console.warn("[transfer-database] Unable to persist transfer-database.json:", err);
  }

  return fresh;
}
