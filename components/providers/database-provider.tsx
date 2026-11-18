"use client";

import * as React from "react";
import { db } from "@/lib/db";
import { ensureDefaultStateCache } from "@/lib/default-cache";
import {
  mergeTransferDatabaseIntoDb,
  mergeWeeklySnapshotIntoDb,
  type TransferDatabasePayload,
} from "@/lib/db-sync";
import type { LiveCardCandidate, TransferBonus } from "@/lib/types";
import {
  PARTNER_IDS,
  SEED_VERSION,
  TARGET_CARD_ID_SET,
  getDefaultCards,
  getDefaultEarnRates,
  getDefaultBenefits,
  getDefaultTransferEcosystems,
  getDefaultTransferPartners,
  getDefaultEcosystemTransfers,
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

  const defaultCards = getDefaultCards();
  const defaultEarnRates = getDefaultEarnRates();
  const defaultBenefits = getDefaultBenefits();

  const defaultCardMap = new Map(defaultCards.map((c) => [c.id, c]));
  const missingCards = defaultCards.filter((c) => !cardIds.has(c.id));
  const refreshedTargetCards = defaultCards.filter((c) =>
    TARGET_REFRESH_CARD_IDS.has(c.id)
  );
  const cardsNeedingEcosystemSync = existingCards
    .filter((existing) => !TARGET_REFRESH_CARD_IDS.has(existing.id))
    .map((existing) => {
      const def = defaultCardMap.get(existing.id);
      if (!def) return null;
      if (
        existing.ecosystemId === def.ecosystemId &&
        existing.transferRatioScale === def.transferRatioScale
      ) {
        return null;
      }
      return {
        ...existing,
        ecosystemId: def.ecosystemId,
        transferRatioScale: def.transferRatioScale,
      };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);
  const missingEarnRates = defaultEarnRates.filter(
    (e) => !earnRateIds.has(e.id) || TARGET_REFRESH_CARD_IDS.has(e.cardId)
  );
  const missingOrUpdatedBenefits = defaultBenefits
    .filter(
      (b) =>
        cardIds.has(b.cardId) ||
        missingCards.some((c) => c.id === b.cardId)
    )
    .map((b) => {
      const existing = benefitMap.get(b.id);
      if (existing) {
        const isPeriodUpdated = existing.resetPeriod !== b.resetPeriod;
        const isOneTimeDateUpdated =
          b.resetPeriod === "one_time" && existing.resetDate !== b.resetDate;
        const shouldUpdateResetDate = isPeriodUpdated || isOneTimeDateUpdated;
        return {
          ...b,
          usedValue: existing.usedValue,
          resetDate: shouldUpdateResetDate ? b.resetDate : existing.resetDate,
          monthlyCompletion: existing.monthlyCompletion ?? b.monthlyCompletion,
        };
      }
      return b;
    });

  const benefitsNeedingDescriptionCleanup = existingBenefits
    .filter(
      (b) =>
        /\(?\s*\$?\d*\/?(?:yr|year)?\s+annualized(?:\s+credit)?\s*\)?/i.test(b.description) ||
        /annualized\s+credit/i.test(b.description)
    )
    .map((b) => {
      const def = defaultBenefits.find((db) => db.id === b.id);
      return {
        ...b,
        description: def
          ? def.description
          : b.description
              .replace(/\s*\(\s*\$?\d*\/?(?:yr|year)?\s+annualized(?:\s+credit)?\s*\)/gi, "")
              .replace(/\s*annualized\s+credit/gi, "")
              .trim(),
      };
    });

  const defaultPartners = getDefaultTransferPartners();
  const missingPartners = defaultPartners.filter((p) => !partnerIds.has(p.id));
  const refreshedPartners = defaultPartners.filter((p) => partnerIds.has(p.id));
  const defaultEcosystems = getDefaultTransferEcosystems();
  const defaultEcosystemMap = new Map(defaultEcosystems.map((e) => [e.id, e]));
  const defaultEcosystemTransfers = getDefaultEcosystemTransfers();
  const defaultEcoTransferMap = new Map(
    defaultEcosystemTransfers.map((et) => [`${et.ecosystemId}:${et.partnerId}`, et])
  );
  const defaultTransfers = getDefaultCardTransfers();
  const defaultTransferIds = new Set(defaultTransfers.map((t) => t.id));
  const obsoleteSeedTransferIds = existingTransfers
    .filter((t) => {
      if (!t.id.startsWith("transfer-") || defaultTransferIds.has(t.id)) return false;
      const defCard = defaultCardMap.get(t.cardId);
      const ecoId = defCard?.ecosystemId;
      if (ecoId) {
        const et = defaultEcoTransferMap.get(`${ecoId}:${t.partnerId}`);
        if (et) {
          const eco = defaultEcosystemMap.get(ecoId);
          const inheritedRatio = Number(
            (et.ratio * (defCard.transferRatioScale ?? 1)).toFixed(4)
          );
          const inheritedMin = et.minTransfer ?? eco?.defaultMinTransfer;
          if (t.ratio !== inheritedRatio || t.minTransfer !== inheritedMin) {
            return false; // Preserve user-customized ratio or minimum
          }
        }
      }
      return true;
    })
    .map((t) => t.id);
  const missingTransfers = defaultTransfers.filter((t) => !transferIds.has(t.id));
  const updatedDefaultTransfers = defaultTransfers.filter((t) => {
    const existing = existingTransfers.find((et) => et.id === t.id);
    return (
      existing &&
      !existing.disabled &&
      (existing.ratio !== t.ratio || existing.minTransfer !== t.minTransfer)
    );
  });
  const defaultValuations = getDefaultPointValuations();
  const missingValuations = includeValuations
    ? defaultValuations.filter((v) => !valuationCurrencies.has(v.currency))
    : [];
  const valuationsNeedingTpg = existingValuations
    .map((existing) => {
      const def = defaultValuations.find((v) => v.currency === existing.currency);
      if (!def) return null;
      if (
        existing.tpgValuationCpp === def.tpgValuationCpp &&
        existing.tpgPreviousValuationCpp === def.tpgPreviousValuationCpp &&
        existing.tpgValuationUpdatedAt === def.tpgValuationUpdatedAt
      ) {
        return null;
      }
      return {
        ...existing,
        tpgValuationCpp: def.tpgValuationCpp,
        tpgPreviousValuationCpp: def.tpgPreviousValuationCpp,
        tpgValuationUpdatedAt: def.tpgValuationUpdatedAt,
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  await db.transaction(
    "rw",
    [
      db.cards,
      db.earnRates,
      db.benefits,
      db.transferPartners,
      db.transferEcosystems,
      db.ecosystemTransfers,
      db.cardTransfers,
      db.pointValuations,
      db.transferBonuses,
      db.userCards,
      db.appSettings,
    ],
    async () => {
      if (missingCards.length > 0) await db.cards.bulkAdd(missingCards);
      if (cardsNeedingEcosystemSync.length > 0) {
        await db.cards.bulkPut(cardsNeedingEcosystemSync);
      }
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
                  cardType: existing.cardType ?? c.cardType,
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
      if (benefitsNeedingDescriptionCleanup.length > 0) {
        await db.benefits.bulkPut(benefitsNeedingDescriptionCleanup);
      }
      if (missingPartners.length > 0) await db.transferPartners.bulkAdd(missingPartners);
      if (refreshedPartners.length > 0) await db.transferPartners.bulkPut(refreshedPartners);
      await db.transferEcosystems.bulkPut(defaultEcosystems);
      await db.ecosystemTransfers.bulkPut(defaultEcosystemTransfers);
      if (obsoleteSeedTransferIds.length > 0) {
        await db.cardTransfers.bulkDelete(obsoleteSeedTransferIds);
      }
      if (missingTransfers.length > 0) await db.cardTransfers.bulkAdd(missingTransfers);
      if (updatedDefaultTransfers.length > 0) {
        await db.cardTransfers.bulkPut(updatedDefaultTransfers);
      }
      if (missingValuations.length > 0) await db.pointValuations.bulkAdd(missingValuations);
      if (valuationsNeedingTpg.length > 0) {
        await db.pointValuations.bulkPut(valuationsNeedingTpg);
      }

      if (includeWallet) {
        const missingWalletCards = getDefaultUserCards().filter(
          (uc) => !ownedCardIds.has(uc.cardId)
        );
        if (missingWalletCards.length > 0) {
          await db.userCards.bulkPut(missingWalletCards);
        }
      }

      if (includeBonuses) {
        const staleBonusIds = existingBonuses
          .filter(
            (b) =>
              b.id.startsWith("sample-bonus-") ||
              (b.id === "live-wsc-capital-one-virgin-red-2026-11" &&
                b.partnerId !== PARTNER_IDS.VIRGIN_RED)
          )
          .map((b) => b.id);
        if (staleBonusIds.length > 0) {
          await db.transferBonuses.bulkDelete(staleBonusIds);
        }

        const staleIdSet = new Set(staleBonusIds);
        const remainingBonuses = existingBonuses.filter((b) => !staleIdSet.has(b.id));
        const existingBonusById = new Map(remainingBonuses.map((b) => [b.id, b]));
        const existingBonusKeys = new Set(
          remainingBonuses.map((b) => `${b.cardId}::${b.partnerId}::${b.endDate}`)
        );
        const bonusesToPut: TransferBonus[] = [];
        for (const def of getDefaultTransferBonuses()) {
          const existing = existingBonusById.get(def.id);
          if (existing) {
            if (
              existing.startDate !== def.startDate ||
              existing.endDate !== def.endDate ||
              existing.bonusPercent !== def.bonusPercent ||
              existing.partnerId !== def.partnerId ||
              existing.notes !== def.notes
            ) {
              bonusesToPut.push({ ...def, isActive: existing.isActive });
            }
          } else if (
            !existingBonusKeys.has(`${def.cardId}::${def.partnerId}::${def.endDate}`)
          ) {
            bonusesToPut.push(def);
          }
        }
        if (bonusesToPut.length > 0) {
          await db.transferBonuses.bulkPut(bonusesToPut);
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
          transferDbUpdatedAt?: string;
        };
        const transferDbKey = snapshot.transferDbUpdatedAt ?? null;
        if (!snapshot.fetchedAt && !transferDbKey) return;

        if (snapshot.fetchedAt) {
          ensureDefaultStateCache(snapshot);
        }

        const clearedSetting = await db.appSettings.get("localDataCleared");
        if (clearedSetting?.value === "true") return;

        const [lastSync, lastTransferDb] = await Promise.all([
          db.appSettings.get("lastWeeklySyncAt"),
          db.appSettings.get("lastTransferDbUpdatedAt"),
        ]);
        const sameSnapshot = !snapshot.fetchedAt || lastSync?.value === snapshot.fetchedAt;
        const sameTransferDb = !transferDbKey || lastTransferDb?.value === transferDbKey;
        if (sameSnapshot && sameTransferDb) return;

        if (!sameSnapshot) {
          await mergeWeeklySnapshotIntoDb(snapshot);
        }
        if (!sameTransferDb) {
          const tdbRes = await fetch("/api/transfer-database");
          if (tdbRes.ok) {
            const tdb = (await tdbRes.json()) as TransferDatabasePayload;
            await mergeTransferDatabaseIntoDb(tdb);
          }
        }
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

        if (isCleared) {
          // Keep cleared state empty across reloads until user explicitly restores defaults
        } else if (cardCount === 0) {
          await seedMissingDefaults({
            includeWallet: true,
            includeBonuses: true,
            includeValuations: true,
          });
        } else {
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
            const [
              valCount,
              ecoCount,
              ecoTransferCount,
              existingCards,
              existingPartners,
              existingBonuses,
            ] = await Promise.all([
              db.pointValuations.count(),
              db.transferEcosystems.count(),
              db.ecosystemTransfers.count(),
              db.cards.toArray(),
              db.transferPartners.toArray(),
              db.transferBonuses.toArray(),
            ]);
            if (valCount === 0) {
              await db.pointValuations.bulkAdd(getDefaultPointValuations());
            }
            const defaultCardMap = new Map(getDefaultCards().map((c) => [c.id, c]));
            const defaultPartnersWithLogos = getDefaultTransferPartners().filter((p) =>
              Boolean(p.logoUrl || p.darkLogoUrl)
            );
            const partnerById = new Map(existingPartners.map((p) => [p.id, p]));
            const needsCardVisualSync = existingCards.some(
              (c) => TARGET_CARD_ID_SET.has(c.id) && !c.imageUrl
            );
            const needsEcosystemSync =
              ecoCount === 0 ||
              ecoTransferCount === 0 ||
              existingCards.some((c) => {
                const def = defaultCardMap.get(c.id);
                return Boolean(
                  def &&
                    (c.ecosystemId !== def.ecosystemId ||
                      c.transferRatioScale !== def.transferRatioScale)
                );
              });
            const needsPartnerLogoSync = defaultPartnersWithLogos.some((dp) => {
              const existing = partnerById.get(dp.id);
              return Boolean(
                existing &&
                  ((dp.logoUrl && !existing.logoUrl) ||
                    (dp.darkLogoUrl && !existing.darkLogoUrl))
              );
            });
            const needsBonusRepair =
              existingBonuses.length === 0 ||
              existingBonuses.some(
                (b) =>
                  b.id.startsWith("sample-bonus-") ||
                  (b.id === "live-wsc-capital-one-virgin-red-2026-11" &&
                    b.partnerId !== PARTNER_IDS.VIRGIN_RED)
              );
            const needsBenefitDescriptionSync = (await db.benefits.toArray()).some(
              (b) =>
                /\(?\s*\$?\d*\/?(?:yr|year)?\s+annualized(?:\s+credit)?\s*\)?/i.test(
                  b.description
                ) || /annualized\s+credit/i.test(b.description)
            );
            if (
              needsCardVisualSync ||
              needsEcosystemSync ||
              needsPartnerLogoSync ||
              needsBonusRepair ||
              needsBenefitDescriptionSync
            ) {
              await seedMissingDefaults({
                includeWallet: false,
                includeBonuses: needsBonusRepair,
                includeValuations: false,
              });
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
