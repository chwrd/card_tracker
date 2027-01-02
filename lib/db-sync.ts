import { db } from "./db";
import {
  DELETED_CATALOG_IDS_SETTING_KEY,
  parseDeletedCatalogIds,
} from "./backup-delta";
import {
  CANONICAL_CARD_ID_TO_SLUG,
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
 * Preserves canonical externalSlugs and existing optional metadata when omitted upstream.
 */
export function buildSyncedCardMetadataPatch(
  candidate: LiveCardCandidate,
  existingCardType?: CreditCard["cardType"],
  annualFee?: number,
  existing?: Pick<CreditCard, "id" | "externalSlug">
): Partial<CreditCard> {
  const resolvedFee = annualFee ?? candidate.card.annualFee;
  const canonicalSlug = existing ? CANONICAL_CARD_ID_TO_SLUG[existing.id] : undefined;
  const keepCanonicalSlug = Boolean(
    existing?.externalSlug && canonicalSlug && existing.externalSlug === canonicalSlug
  );
  const resolvedSlug = keepCanonicalSlug ? existing!.externalSlug : candidate.slug;
  const resolvedCardType = candidate.card.cardType ?? existingCardType;

  return {
    ...(resolvedFee !== undefined && Number.isFinite(resolvedFee) && resolvedFee >= 0
      ? { annualFee: resolvedFee }
      : {}),
    ...(resolvedSlug !== undefined ? { externalSlug: resolvedSlug } : {}),
    ...(candidate.card.signupBonus !== undefined && candidate.card.signupBonus !== null
      ? { signupBonus: candidate.card.signupBonus }
      : {}),
    ...(candidate.card.signupBonusPoints !== undefined && candidate.card.signupBonusPoints !== null
      ? { signupBonusPoints: candidate.card.signupBonusPoints }
      : {}),
    ...(candidate.card.signupMinSpend !== undefined && candidate.card.signupMinSpend !== null
      ? { signupMinSpend: candidate.card.signupMinSpend }
      : {}),
    ...(candidate.card.signupMinSpendMonths !== undefined &&
    candidate.card.signupMinSpendMonths !== null
      ? { signupMinSpendMonths: candidate.card.signupMinSpendMonths }
      : {}),
    ...(candidate.card.applicationRules !== undefined && candidate.card.applicationRules !== null
      ? { applicationRules: candidate.card.applicationRules }
      : {}),
    ...(resolvedCardType !== undefined ? { cardType: resolvedCardType } : {}),
    ...(candidate.card.lastSyncedAt !== undefined
      ? { lastSyncedAt: candidate.card.lastSyncedAt }
      : {}),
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
  sources?: {
    transferPartnersUpdatedAt?: string;
  };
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
      const transferPartnersUpdatedAt = tdb.sources?.transferPartnersUpdatedAt;
      await db.appSettings.put({
        key: "lastTransferDbUpdatedAt",
        value: transferPartnersUpdatedAt
          ? `${tdb.schemaVersion ?? 2}:${tdb.updatedAt}:${transferPartnersUpdatedAt}`
          : `${tdb.schemaVersion ?? 2}:${tdb.updatedAt}`,
      });
    }
  );
}

export async function mergeDailySnapshotIntoDb(
  payload: {
    fetchedAt: string | null;
    nextSyncAt: string | null;
    cards: LiveCardCandidate[];
    bonuses: TransferBonus[];
  },
  options?: {
    deletedBonusKeys?: Set<string>;
  }
) {
  const fetchedAt = payload.fetchedAt;
  if (!fetchedAt) {
    return { updatedCount: 0, addedCount: 0 };
  }

  let updatedCount = 0;
  let addedCount = 0;

  await db.transaction(
    "rw",
    [db.cards, db.earnRates, db.transferBonuses, db.appSettings],
    async () => {
      const allCards = await db.cards.toArray();
      const catalogCards = allCards.filter((c) => !c.isCustom);

      for (const candidate of payload.cards) {
        if (!candidate?.card?.id || !candidate.card.name) continue;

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
        const isCuratedMatch = Boolean(matched && !matched.id.startsWith("cardapi-"));
        const safeAnnualFee = isCuratedMatch
          ? matched!.annualFee
          : Number.isFinite(rawAnnualFee) && rawAnnualFee >= 0
            ? rawAnnualFee
            : matched
              ? matched.annualFee
              : 0;

        if (matched) {
          updatedCount++;
          const patch = buildSyncedCardMetadataPatch(
            candidate,
            matched.cardType,
            safeAnnualFee,
            matched
          );
          await db.cards.update(matched.id, patch);
          // Keep in-memory catalogCards in sync so subsequent matches in the same batch see updates.
          Object.assign(matched, patch);
        } else {
          addedCount++;
          const newCard: CreditCard = {
            ...candidate.card,
            id: finalCardId,
            annualFee: safeAnnualFee,
            externalSlug: candidate.slug,
          };
          await db.cards.put(newCard);
          allCards.push(newCard);
          catalogCards.push(newCard);
        }

        if (
          Array.isArray(candidate.earnRates) &&
          candidate.earnRates.length > 0 &&
          (!matched || matched.id.startsWith("cardapi-"))
        ) {
          const validEarnRates = candidate.earnRates
            .filter((r) => Boolean(r && r.id) && Number.isFinite(r.multiplier) && r.multiplier > 0)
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
          if (validEarnRates.length > 0) {
            // Only replace synced rates (`earn-*`) so user-added rates are preserved.
            const existingRates = await db.earnRates.where("cardId").equals(finalCardId).toArray();
            const staleSyncedIds = existingRates
              .filter((r) => r.id.startsWith("earn-"))
              .map((r) => r.id);
            if (staleSyncedIds.length > 0) {
              await db.earnRates.bulkDelete(staleSyncedIds);
            }
            await db.earnRates.bulkPut(validEarnRates);
          }
        }
      }

      const validBonuses = Array.isArray(payload.bonuses)
        ? payload.bonuses.filter(
            (b): b is TransferBonus =>
              Boolean(b && b.id && b.cardId && b.partnerId && b.endDate)
          )
        : [];
      if (validBonuses.length > 0) {
        const [existingBonuses, deletedCatalogSetting] = await Promise.all([
          db.transferBonuses.toArray(),
          db.appSettings.get(DELETED_CATALOG_IDS_SETTING_KEY),
        ]);
        const deletedBonusIds = new Set(
          parseDeletedCatalogIds(deletedCatalogSetting?.value).bonusIds
        );
        const deletedBonusKeys = options?.deletedBonusKeys;
        const existingBonusMap = new Map(existingBonuses.map((b) => [b.id, b]));
        const bonusesToPut = validBonuses
          .filter(
            (b) =>
              !deletedBonusIds.has(b.id) &&
              !deletedBonusKeys?.has(`${b.cardId}::${b.partnerId}::${b.endDate}`)
          )
          .map((b) => {
            const existing = existingBonusMap.get(b.id);
            return existing?.isHidden ? { ...b, isHidden: true } : b;
          });
        const replacedIds = getReplacedSnapshotBonusIds(existingBonuses, validBonuses);

        if (replacedIds.size > 0) {
          await db.transferBonuses.bulkDelete(Array.from(replacedIds));
        }
        if (bonusesToPut.length > 0) {
          await db.transferBonuses.bulkPut(bonusesToPut);
        }
      }

      await db.appSettings.bulkPut([
        { key: "lastDailySyncAt", value: fetchedAt },
        ...(payload.nextSyncAt
          ? [{ key: "nextDailySyncAt", value: payload.nextSyncAt }]
          : []),
      ]);
    }
  );

  return { updatedCount, addedCount };
}
