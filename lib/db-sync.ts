import { db } from "@/lib/db";
import {
  CARDAPI_SLUG_TO_CARD_ID,
  matchCandidateToExistingCard,
  normalizeCardNameForMatch,
  normalizeCardNameWithoutIssuer,
} from "@/lib/cardapi-mapping";
import type {
  EcosystemTransfer,
  LiveCardCandidate,
  PointValuation,
  TransferBonus,
  TransferEcosystem,
  TransferPartner,
} from "@/lib/types";

export { normalizeCardNameForMatch, normalizeCardNameWithoutIssuer };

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
        for (const candidate of payload.cards) {
          const matched = matchCandidateToExistingCard(
            {
              slug: candidate.slug,
              name: candidate.card.name,
              id: candidate.card.id,
              issuer: candidate.card.issuer,
            },
            allCards
          );

          const canonicalId = candidate.slug ? CARDAPI_SLUG_TO_CARD_ID[candidate.slug] : undefined;
          const finalCardId = matched ? matched.id : (canonicalId ?? candidate.card.id);

          if (matched) {
            updatedCount++;
            await db.cards.update(matched.id, {
              annualFee: candidate.card.annualFee,
              externalSlug: candidate.slug,
              signupBonus: candidate.card.signupBonus,
              signupBonusPoints: candidate.card.signupBonusPoints,
              signupMinSpend: candidate.card.signupMinSpend,
              signupMinSpendMonths: candidate.card.signupMinSpendMonths,
              applicationRules: candidate.card.applicationRules,
              cardType: candidate.card.cardType ?? matched.cardType,
              lastSyncedAt: candidate.card.lastSyncedAt,
            });
          } else {
            addedCount++;
            const newCard = {
              ...candidate.card,
              id: finalCardId,
              externalSlug: candidate.slug,
            };
            await db.cards.put(newCard);
            allCards.push(newCard);
          }

          if (candidate.earnRates.length > 0 && (!matched || matched.id.startsWith("cardapi-"))) {
            await db.earnRates.where("cardId").equals(finalCardId).delete();
            await db.earnRates.bulkPut(
              candidate.earnRates.map((r) => ({ ...r, cardId: finalCardId }))
            );
          }
        }

        if (payload.bonuses.length > 0) {
          const existingBonuses = await db.transferBonuses.toArray();
          const liveKeys = new Set(
            payload.bonuses.map((b) => `${b.cardId}::${b.partnerId}::${b.endDate}`)
          );
          const toDelete = existingBonuses
            .filter(
              (b) =>
                b.id.startsWith("sample-bonus-") ||
                b.id.startsWith("live-wsc-") ||
                (b.id.startsWith("bonus-") &&
                  liveKeys.has(`${b.cardId}::${b.partnerId}::${b.endDate}`))
            )
            .map((b) => b.id);

          if (toDelete.length > 0) {
            await db.transferBonuses.bulkDelete(toDelete);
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
