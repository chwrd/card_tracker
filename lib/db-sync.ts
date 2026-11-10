import { db } from "@/lib/db";
import type { LiveCardCandidate, TransferBonus } from "@/lib/types";

export function normalizeCardNameForMatch(name: string): string {
  return name
    .toLowerCase()
    .replace(/[®™]/g, "")
    .replace(/\bcredit card\b/g, "")
    .replace(/\bcard\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export async function mergeWeeklySnapshotIntoDb(payload: {
  fetchedAt: string | null;
  nextSyncAt: string | null;
  cards: LiveCardCandidate[];
  bonuses: TransferBonus[];
}) {
  if (!payload.fetchedAt) return { updatedCount: 0, addedCount: 0 };

  const allCards = await db.cards.toArray();
  const bySlug = new Map(
    allCards.filter((c) => c.externalSlug).map((c) => [c.externalSlug!, c])
  );
  const byNormName = new Map(
    allCards.map((c) => [normalizeCardNameForMatch(c.name), c])
  );
  const byId = new Map(allCards.map((c) => [c.id, c]));

  let updatedCount = 0;
  let addedCount = 0;

  await db.transaction(
    "rw",
    [db.cards, db.earnRates, db.transferBonuses, db.appSettings],
    async () => {
      for (const candidate of payload.cards) {
        const matched =
          bySlug.get(candidate.slug) ??
          byId.get(candidate.card.id) ??
          byNormName.get(normalizeCardNameForMatch(candidate.card.name));

        const finalCardId = matched ? matched.id : candidate.card.id;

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
            cardType: candidate.card.cardType,
            lastSyncedAt: candidate.card.lastSyncedAt,
          });
        } else {
          addedCount++;
          await db.cards.put(candidate.card);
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

      await db.appSettings.bulkPut([
        { key: "lastWeeklySyncAt", value: payload.fetchedAt! },
        ...(payload.nextSyncAt
          ? [{ key: "nextWeeklySyncAt", value: payload.nextSyncAt }]
          : []),
      ]);
    }
  );

  return { updatedCount, addedCount };
}
