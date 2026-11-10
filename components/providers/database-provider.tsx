"use client";

import * as React from "react";
import { db } from "@/lib/db";
import { ensureDefaultStateCache } from "@/lib/default-cache";
import { mergeWeeklySnapshotIntoDb } from "@/lib/db-sync";
import type { LiveCardCandidate, TransferBonus } from "@/lib/types";
import {
  SEED_VERSION,
  TARGET_CARD_ID_SET,
  getDefaultCards,
  getDefaultEarnRates,
  getDefaultBenefits,
  getDefaultTransferPartners,
  getDefaultCardTransfers,
  getDefaultPointValuations,
  getDefaultTransferBonuses,
  getDefaultUserCards,
} from "@/lib/seed-data";

interface DatabaseContextValue {
  isReady: boolean;
  refreshKey: number;
  refresh: () => void;
}

const DatabaseContext = React.createContext<DatabaseContextValue>({
  isReady: false,
  refreshKey: 0,
  refresh: () => {},
});

export function useDatabaseContext() {
  return React.useContext(DatabaseContext);
}

const TARGET_REFRESH_CARD_IDS = TARGET_CARD_ID_SET;

export interface SeedDefaultsOptions {
  includeWallet?: boolean;
  includeBonuses?: boolean;
  includeValuations?: boolean;
}

export async function seedMissingDefaults(
  options: boolean | SeedDefaultsOptions = true
) {
  const { includeWallet, includeBonuses, includeValuations } =
    typeof options === "boolean"
      ? { includeWallet: options, includeBonuses: options, includeValuations: options }
      : {
          includeWallet: options.includeWallet ?? false,
          includeBonuses: options.includeBonuses ?? false,
          includeValuations: options.includeValuations ?? false,
        };
  const [
    existingCards,
    existingEarnRates,
    existingBenefits,
    existingPartners,
    existingTransfers,
    existingValuations,
    existingUserCards,
    existingBonuses,
  ] = await Promise.all([
    db.cards.toArray(),
    db.earnRates.toArray(),
    db.benefits.toArray(),
    db.transferPartners.toArray(),
    db.cardTransfers.toArray(),
    db.pointValuations.toArray(),
    db.userCards.toArray(),
    db.transferBonuses.toArray(),
  ]);

  const cardIds = new Set(existingCards.map((c) => c.id));
  const earnRateIds = new Set(existingEarnRates.map((e) => e.id));
  const benefitMap = new Map(existingBenefits.map((b) => [b.id, b]));
  const partnerIds = new Set(existingPartners.map((p) => p.id));
  const transferIds = new Set(existingTransfers.map((t) => t.id));
  const valuationCurrencies = new Set(existingValuations.map((v) => v.currency));
  const ownedCardIds = new Set(existingUserCards.map((u) => u.cardId));
  const bonusIds = new Set(existingBonuses.map((b) => b.id));

  const defaultCards = getDefaultCards();
  const defaultEarnRates = getDefaultEarnRates();
  const defaultBenefits = getDefaultBenefits();

  const missingCards = defaultCards.filter((c) => !cardIds.has(c.id));
  const refreshedTargetCards = defaultCards.filter((c) =>
    TARGET_REFRESH_CARD_IDS.has(c.id)
  );
  const missingEarnRates = defaultEarnRates.filter(
    (e) => !earnRateIds.has(e.id) || TARGET_REFRESH_CARD_IDS.has(e.cardId)
  );
  const missingOrUpdatedBenefits = defaultBenefits
    .filter((b) => !benefitMap.has(b.id) || TARGET_REFRESH_CARD_IDS.has(b.cardId))
    .map((b) => {
      const existing = benefitMap.get(b.id);
      if (existing) {
        return {
          ...b,
          usedValue: existing.usedValue,
          resetDate: existing.resetDate,
        };
      }
      return b;
    });

  const missingPartners = getDefaultTransferPartners().filter((p) => !partnerIds.has(p.id));
  const missingTransfers = getDefaultCardTransfers().filter((t) => !transferIds.has(t.id));
  const missingValuations = includeValuations
    ? getDefaultPointValuations().filter((v) => !valuationCurrencies.has(v.currency))
    : [];

  await db.transaction(
    "rw",
    [
      db.cards,
      db.earnRates,
      db.benefits,
      db.transferPartners,
      db.cardTransfers,
      db.pointValuations,
      db.transferBonuses,
      db.userCards,
      db.appSettings,
    ],
    async () => {
      if (missingCards.length > 0) await db.cards.bulkAdd(missingCards);
      if (refreshedTargetCards.length > 0) {
        await db.cards.bulkPut(
          refreshedTargetCards.map((c) => {
            const existing = existingCards.find((ec) => ec.id === c.id);
            return existing
              ? {
                  ...c,
                  signupBonus: existing.signupBonus,
                  signupBonusPoints: existing.signupBonusPoints,
                  signupMinSpend: existing.signupMinSpend,
                  signupMinSpendMonths: existing.signupMinSpendMonths,
                  applicationRules: existing.applicationRules,
                  lastSyncedAt: existing.lastSyncedAt,
                }
              : c;
          })
        );
      }
      // Clean up superseded seed/duplicate IDs without touching user items
      await db.cards.bulkDelete(["cardapi-hilton-honors-surpass-card"]);
      await db.earnRates
        .where("cardId")
        .equals("cardapi-hilton-honors-surpass-card")
        .delete();
      await db.earnRates.bulkDelete(["earn-uexp-hotels"]);
      await db.benefits.bulkDelete(["benefit-csp-travel-boost"]);
      if (missingEarnRates.length > 0) await db.earnRates.bulkPut(missingEarnRates);
      if (missingOrUpdatedBenefits.length > 0) {
        await db.benefits.bulkPut(missingOrUpdatedBenefits);
      }
      if (missingPartners.length > 0) await db.transferPartners.bulkAdd(missingPartners);
      if (missingTransfers.length > 0) await db.cardTransfers.bulkAdd(missingTransfers);
      if (missingValuations.length > 0) await db.pointValuations.bulkAdd(missingValuations);

      if (includeWallet) {
        const missingWalletCards = getDefaultUserCards().filter(
          (uc) => !ownedCardIds.has(uc.cardId)
        );
        if (missingWalletCards.length > 0) {
          await db.userCards.bulkPut(missingWalletCards);
        }
      }

      if (includeBonuses) {
        const legacySamples = existingBonuses
          .filter((b) => b.id.startsWith("sample-bonus-"))
          .map((b) => b.id);
        if (legacySamples.length > 0) {
          await db.transferBonuses.bulkDelete(legacySamples);
        }

        const existingBonusKeys = new Set(
          existingBonuses.map((b) => `${b.cardId}::${b.partnerId}::${b.endDate}`)
        );
        const missingBonuses = getDefaultTransferBonuses().filter(
          (b) =>
            !bonusIds.has(b.id) &&
            !existingBonusKeys.has(`${b.cardId}::${b.partnerId}::${b.endDate}`)
        );
        if (missingBonuses.length > 0) {
          await db.transferBonuses.bulkPut(missingBonuses);
        }
      }

      await db.appSettings.put({ key: "seedVersion", value: String(SEED_VERSION) });
    }
  );
}

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = React.useState(false);
  const [refreshKey, setRefreshKey] = React.useState(0);

  const refresh = React.useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;

    async function syncFromWeeklyServerCache() {
      try {
        const res = await fetch("/api/catalog-snapshot");
        if (!res.ok) return;
        const snapshot = (await res.json()) as {
          fetchedAt: string | null;
          nextSyncAt: string | null;
          cards: LiveCardCandidate[];
          bonuses: TransferBonus[];
        };
        if (!snapshot.fetchedAt) return;

        ensureDefaultStateCache(snapshot);

        const clearedSetting = await db.appSettings.get("localDataCleared");
        if (clearedSetting?.value === "true") return;

        const lastSync = await db.appSettings.get("lastWeeklySyncAt");
        if (lastSync?.value === snapshot.fetchedAt) return;

        await mergeWeeklySnapshotIntoDb(snapshot);
        if (!cancelled) {
          refresh();
        }
      } catch {
        // Offline or server unavailable; local IndexedDB data remains ready
      }
    }

    async function initDb() {
      try {
        const [cardCount, clearedSetting] = await Promise.all([
          db.cards.count(),
          db.appSettings.get("localDataCleared"),
        ]);
        const isCleared = clearedSetting?.value === "true";

        if (cardCount === 0) {
          await seedMissingDefaults({
            includeWallet: true,
            includeBonuses: true,
            includeValuations: true,
          });
        } else if (!isCleared) {
          const seedSetting = await db.appSettings.get("seedVersion");
          const currentVersion = seedSetting ? Number(seedSetting.value) : 1;
          if (currentVersion < 4) {
            await seedMissingDefaults({
              includeWallet: true,
              includeBonuses: true,
              includeValuations: true,
            });
          } else if (currentVersion < SEED_VERSION) {
            await seedMissingDefaults({
              includeWallet: false,
              includeBonuses: true,
              includeValuations: true,
            });
          } else {
            const valCount = await db.pointValuations.count();
            if (valCount === 0) {
              await db.pointValuations.bulkAdd(getDefaultPointValuations());
            }
          }
        }
        ensureDefaultStateCache();
        if (!cancelled) {
          setIsReady(true);
          void syncFromWeeklyServerCache();
        }
      } catch (error) {
        console.error("Failed to initialize database:", error);
        if (!cancelled) {
          setIsReady(true);
        }
      }
    }

    initDb();

    return () => {
      cancelled = true;
    };
  }, [refresh]);

  return (
    <DatabaseContext.Provider value={{ isReady, refreshKey, refresh }}>
      {children}
    </DatabaseContext.Provider>
  );
}
