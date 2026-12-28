import { db } from "./db";
import {
  CARDAPI_SLUG_TO_CARD_ID,
  matchCandidateToExistingCard,
} from "./cardapi-mapping";
import type {
  CreditCard,
  EcosystemTransfer,
  LiveCardCandidate,
  PointValuation,
  TransferBonus,
  TransferEcosystem,
  TransferPartner,
} from "./types";

/**
 * Builds the synced metadata patch copied from a live catalog candidate onto an existing card.
 */
export function buildSyncedCardMetadataPatch(
  candidate: LiveCardCandidate,
  existingCardType?: CreditCard["cardType"],
  annualFee?: number
): Partial<CreditCard> {
  const resolvedFee = annualFee ?? candidate.card.annualFee;
  return {
    ...(resolvedFee !== undefined && Number.isFinite(resolvedFee) && resolvedFee >= 0
      ? { annualFee: resolvedFee }
      : {}),
    externalSlug: candidate.slug,
    signupBonus: candidate.card.signupBonus,
    signupBonusPoints: candidate.card.signupBonusPoints,
    signupMinSpend: candidate.card.signupMinSpend,
    signupMinSpendMonths: candidate.card.signupMinSpendMonths,
    applicationRules: candidate.card.applicationRules,
    cardType: candidate.card.cardType ?? existingCardType,
    lastSyncedAt: candidate.card.lastSyncedAt,
  };
}

/**
 * Filters out existing bonus rows that are superseded by incoming live snapshot bonuses.
 */
export function getReplacedSnapshotBonusIds(
  existingBonuses: TransferBonus[],
  liveBonuses: TransferBonus[]
): Set<string> {
  const liveKeys = new Set(
    liveBonuses.map((b) => `${b.cardId}::${b.partnerId}::${b.endDate}`)
  );
  const replaced = new Set<string>();
  for (const b of existingBonuses) {
    if (
      b.id.startsWith("sample-bonus-") ||
      b.id.startsWith("live-wsc-") ||
      (b.id.startsWith("bonus-") &&
        liveKeys.has(`${b.cardId}::${b.partnerId}::${b.endDate}`))
    ) {
      replaced.add(b.id);
    }
  }
  return replaced;
}

export interface TransferDatabasePayload {
  schemaVersion?: number;
  updatedAt?: string;
  ecosystems?: TransferEcosystem[];
  transferPartners?: TransferPartner[];
  ecosystemTransfers?: EcosystemTransfer[];
  pointValuations?: PointValuation[];
}

export async function mergeTransferDatabaseIntoDb(
  tdb: TransferDatabasePayload
): Promise<void> {
  if (!tdb.updatedAt) return;

  await db.transaction(
    "rw",
    [
      db.transferEcosystems,
      db.transferPartners,
      db.ecosystemTransfers,
      db.pointValuations,
      db.appSettings,
    ],
    async () => {
      if (tdb.ecosystems?.length) {
        await db.transferEcosystems.bulkPut(tdb.ecosystems);
      }
      if (tdb.transferPartners?.length) {
        await db.transferPartners.bulkPut(tdb.transferPartners);
      }
      if (tdb.ecosystemTransfers?.length) {
        await db.ecosystemTransfers.bulkPut(tdb.ecosystemTransfers);
      }
      if (tdb.pointValuations?.length) {
        const existingVals = await db.pointValuations.toArray();
        const existingByCurrency = new Map(existingVals.map((v) => [v.currency, v]));
        const mergedVals = tdb.pointValuations.map((sv) => {
          const existing = existingByCurrency.get(sv.currency);
          return existing
            ? {
                ...existing,
                tpgValuationCpp: sv.tpgValuationCpp ?? sv.centsPerPoint,
                tpgPreviousValuationCpp:
                  sv.tpgPreviousValuationCpp ?? existing.tpgPreviousValuationCpp,
                tpgValuationUpdatedAt: sv.tpgValuationUpdatedAt,
              }
            : sv;
        });
        await db.pointValuations.bulkPut(mergedVals);
      }
      await db.appSettings.put({
        key: "lastTransferDbUpdatedAt",
        value: `${tdb.schemaVersion ?? 2}:${tdb.updatedAt}`,
      });
    }
  );
}

export async function mergeDailySnapshotIntoDb(payload: {
  fetchedAt: string | null;
  nextSyncAt: string | null;
  cards: LiveCardCandidate[];
  bonuses: TransferBonus[];
}) {
  if (!payload.fetchedAt) {
    return { updatedCount: 0, addedCount: 0 };
  }

  const allCards = await db.cards.toArray();

  let updatedCount = 0;
  let addedCount = 0;

  await db.transaction(
    "rw",
    [
      db.cards,
      db.earnRates,
      db.transferPartners,
      db.transferEcosystems,
      db.ecosystemTransfers,
      db.pointValuations,
      db.transferBonuses,
      db.appSettings,
    ],
    async () => {
      if (payload.fetchedAt) {
        const catalogCards = allCards.filter((c) => !c.isCustom);
        for (const candidate of payload.cards) {
          const matched = matchCandidateToExistingCard(
            {
              slug: candidate.slug,
              name: candidate.card.name,
              id: candidate.card.id,
              issuer: candidate.card.issuer,
            },
            catalogCards
          );

          const canonicalId = candidate.slug ? CARDAPI_SLUG_TO_CARD_ID[candidate.slug] : undefined;
          const finalCardId = matched ? matched.id : (canonicalId ?? candidate.card.id);
          const rawAnnualFee =
            candidate.card.annualFee == null ? NaN : Number(candidate.card.annualFee);
          const safeAnnualFee =
            Number.isFinite(rawAnnualFee) && rawAnnualFee >= 0
              ? rawAnnualFee
              : matched
                ? matched.annualFee
                : 0;

          if (matched) {
            updatedCount++;
            await db.cards.update(
              matched.id,
              buildSyncedCardMetadataPatch(candidate, matched.cardType, safeAnnualFee)
            );
          } else {
            addedCount++;
            const newCard = {
              ...candidate.card,
              id: finalCardId,
              annualFee: safeAnnualFee,
              externalSlug: candidate.slug,
            };
            await db.cards.put(newCard);
            allCards.push(newCard);
            catalogCards.push(newCard);
          }

          if (candidate.earnRates.length > 0 && (!matched || matched.id.startsWith("cardapi-"))) {
            const validEarnRates = candidate.earnRates
              .filter((r) => Number.isFinite(r.multiplier) && r.multiplier > 0)
              .map((r) => {
                const hasValidCap =
                  typeof r.capAmount === "number" &&
                  Number.isFinite(r.capAmount) &&
                  r.capAmount > 0;
                return {
                  id: r.id,
                  cardId: finalCardId,
                  category: r.category,
                  categoryLabel: r.categoryLabel,
                  multiplier: r.multiplier,
                  ...(hasValidCap ? { capAmount: r.capAmount, capPeriod: r.capPeriod } : {}),
                };
              });
            await db.earnRates.where("cardId").equals(finalCardId).delete();
            if (validEarnRates.length > 0) {
              await db.earnRates.bulkPut(validEarnRates);
            }
          }
        }

        if (payload.bonuses.length > 0) {
          const existingBonuses = await db.transferBonuses.toArray();
          const replacedIds = getReplacedSnapshotBonusIds(existingBonuses, payload.bonuses);

          if (replacedIds.size > 0) {
            await db.transferBonuses.bulkDelete(Array.from(replacedIds));
          }
          await db.transferBonuses.bulkPut(payload.bonuses);
        }
      }

      if (payload.fetchedAt) {
        await db.appSettings.bulkPut([
          { key: "lastDailySyncAt", value: payload.fetchedAt },
          ...(payload.nextSyncAt
            ? [{ key: "nextDailySyncAt", value: payload.nextSyncAt }]
            : []),
        ]);
      }
    }
  );

  return { updatedCount, addedCount };
}
