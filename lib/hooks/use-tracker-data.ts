"use client";

import * as React from "react";
import { db } from "@/lib/db";
import { useDatabaseContext, seedMissingDefaults } from "@/components/providers/database-provider";
import {
  DEFAULT_MONTHLY_SPEND,
  EMPTY_MONTHLY_SPEND,
  ensureDefaultStateCache,
  restoreCachedDefaultStateToDb,
} from "@/lib/default-cache";
import {
  TARGET_CARD_ID_SET,
  getDefaultPointValuations,
} from "@/lib/seed-data";
import {
  advanceResetDate,
  generateId,
  toISODateString,
} from "@/lib/utils";
import type {
  Benefit,
  BenefitResetPeriod,
  CardIssuer,
  CardTransfer,
  CardWithDetails,
  CreditCard,
  DatabaseBackup,
  EarnRate,
  PartnerType,
  PointsCurrency,
  PointValuation,
  SpendCategory,
  TransferBonus,
  TransferPartner,
  UserCard,
  WalletCardWithDetails,
} from "@/lib/types";

export { DEFAULT_MONTHLY_SPEND, EMPTY_MONTHLY_SPEND };

export interface TrackerState {
  loading: boolean;
  cards: CreditCard[];
  earnRates: EarnRate[];
  benefits: Benefit[];
  transferPartners: TransferPartner[];
  cardTransfers: CardTransfer[];
  transferBonuses: TransferBonus[];
  userCards: UserCard[];
  pointValuations: PointValuation[];
  optimizerMonthlySpend: Record<SpendCategory, number>;
  todayStr: string;
  lastWeeklySyncAt: string | null;
  nextWeeklySyncAt: string | null;
}

export type BonusStatus = "active" | "upcoming" | "expired";

export function getBonusStatus(bonus: TransferBonus, todayStr?: string): BonusStatus {
  const today = todayStr ?? toISODateString(new Date());
  if (!bonus.isActive || bonus.endDate < today) {
    return "expired";
  }
  if (bonus.startDate > today) {
    return "upcoming";
  }
  return "active";
}

export function useTrackerData() {
  const { isReady, refreshKey, refresh } = useDatabaseContext();
  const [state, setState] = React.useState<TrackerState>({
    loading: true,
    cards: [],
    earnRates: [],
    benefits: [],
    transferPartners: [],
    cardTransfers: [],
    transferBonuses: [],
    userCards: [],
    pointValuations: [],
    optimizerMonthlySpend: { ...EMPTY_MONTHLY_SPEND },
    todayStr: "",
    lastWeeklySyncAt: null,
    nextWeeklySyncAt: null,
  });

  React.useEffect(() => {
    if (!isReady) return;
    let cancelled = false;

    async function loadAll() {
      const [
        cards,
        earnRates,
        benefits,
        transferPartners,
        cardTransfers,
        transferBonuses,
        userCards,
        pointValuations,
        spendSetting,
        localClearedSetting,
        lastSyncSetting,
        nextSyncSetting,
      ] = await Promise.all([
        db.cards.toArray(),
        db.earnRates.toArray(),
        db.benefits.toArray(),
        db.transferPartners.toArray(),
        db.cardTransfers.toArray(),
        db.transferBonuses.toArray(),
        db.userCards.toArray(),
        db.pointValuations.toArray(),
        db.appSettings.get("optimizerMonthlySpend"),
        db.appSettings.get("localDataCleared"),
        db.appSettings.get("lastWeeklySyncAt"),
        db.appSettings.get("nextWeeklySyncAt"),
      ]);

      let optimizerMonthlySpend =
        localClearedSetting?.value === "true"
          ? { ...EMPTY_MONTHLY_SPEND }
          : { ...DEFAULT_MONTHLY_SPEND };

      if (spendSetting?.value) {
        try {
          const parsed = JSON.parse(spendSetting.value) as Partial<Record<SpendCategory, number>>;
          optimizerMonthlySpend = {
            ...EMPTY_MONTHLY_SPEND,
            ...parsed,
          };
        } catch {
          // ignore malformed saved spend settings
        }
      }

      if (!cancelled) {
        setState({
          loading: false,
          cards,
          earnRates,
          benefits,
          transferPartners,
          cardTransfers,
          transferBonuses,
          userCards,
          pointValuations,
          optimizerMonthlySpend,
          todayStr: toISODateString(new Date()),
          lastWeeklySyncAt: lastSyncSetting?.value ?? null,
          nextWeeklySyncAt: nextSyncSetting?.value ?? null,
        });
      }
    }

    loadAll();

    return () => {
      cancelled = true;
    };
  }, [isReady, refreshKey]);

  const derived = React.useMemo(() => {
    const cardMap = new Map<string, CreditCard>();
    for (const c of state.cards) cardMap.set(c.id, c);

    const partnerMap = new Map<string, TransferPartner>();
    for (const p of state.transferPartners) partnerMap.set(p.id, p);

    const earnRatesByCard = new Map<string, EarnRate[]>();
    for (const rate of state.earnRates) {
      const list = earnRatesByCard.get(rate.cardId) ?? [];
      list.push(rate);
      earnRatesByCard.set(rate.cardId, list);
    }

    const benefitsByCard = new Map<string, Benefit[]>();
    for (const benefit of state.benefits) {
      const list = benefitsByCard.get(benefit.cardId) ?? [];
      list.push(benefit);
      benefitsByCard.set(benefit.cardId, list);
    }

    const transfersByCard = new Map<string, (CardTransfer & { partner: TransferPartner })[]>();
    for (const tr of state.cardTransfers) {
      const partner = partnerMap.get(tr.partnerId);
      if (!partner) continue;
      const list = transfersByCard.get(tr.cardId) ?? [];
      list.push({ ...tr, partner });
      transfersByCard.set(tr.cardId, list);
    }

    // Hidden non-target cards: keep full records in IndexedDB, expose only target/default cards in UI
    // const cardsWithDetails: CardWithDetails[] = state.cards.map((card) => ({
    const cardsWithDetails: CardWithDetails[] = state.cards
      .filter((card) => TARGET_CARD_ID_SET.has(card.id))
      .map((card) => ({
        ...card,
        earnRates: (earnRatesByCard.get(card.id) ?? []).sort((a, b) => b.multiplier - a.multiplier),
        benefits: benefitsByCard.get(card.id) ?? [],
        transfers: (transfersByCard.get(card.id) ?? []).sort((a, b) =>
          a.partner.name.localeCompare(b.partner.name)
        ),
      }));

    const cardDetailsMap = new Map<string, CardWithDetails>();
    for (const c of cardsWithDetails) cardDetailsMap.set(c.id, c);

    const walletByCardId = new Map<string, UserCard>();
    const walletCards: WalletCardWithDetails[] = [];
    for (const uc of state.userCards) {
      walletByCardId.set(uc.cardId, uc);
      const card = cardDetailsMap.get(uc.cardId);
      if (card) {
        walletCards.push({ userCard: uc, card });
      }
    }

    const activeWalletCards = walletCards.filter((w) => w.userCard.isActive);

    const valuationsMap = new Map<PointsCurrency, number>();
    for (const v of state.pointValuations) {
      valuationsMap.set(v.currency, v.centsPerPoint);
    }

    const todayStr = state.todayStr;
    const activeBonuses: TransferBonus[] = [];
    const upcomingBonuses: TransferBonus[] = [];
    const expiredBonuses: TransferBonus[] = [];

    if (todayStr) {
      for (const b of state.transferBonuses) {
        // Hide bonuses belonging to non-target cards while preserving records in IndexedDB
        if (!TARGET_CARD_ID_SET.has(b.cardId)) continue;
        const status = getBonusStatus(b, todayStr);
        if (status === "active") activeBonuses.push(b);
        else if (status === "upcoming") upcomingBonuses.push(b);
        else expiredBonuses.push(b);
      }
    }

    activeBonuses.sort((a, b) => a.endDate.localeCompare(b.endDate));
    upcomingBonuses.sort((a, b) => a.startDate.localeCompare(b.startDate));
    expiredBonuses.sort((a, b) => b.endDate.localeCompare(a.endDate));

    return {
      cardMap,
      partnerMap,
      cardsWithDetails,
      cardDetailsMap,
      walletByCardId,
      walletCards,
      activeWalletCards,
      valuationsMap,
      activeBonuses,
      upcomingBonuses,
      expiredBonuses,
    };
  }, [state]);

  // ─── Mutations ─────────────────────────────────────────────────────────────

  const addCardToWallet = React.useCallback(
    async (cardId: string, renewalDate?: string, notes = "") => {
      const existing = await db.userCards.where("cardId").equals(cardId).first();
      if (existing) {
        await db.userCards.update(existing.id, {
          isActive: true,
          ...(renewalDate ? { renewalDate } : {}),
          ...(notes ? { notes } : {}),
        });
      } else {
        const now = new Date();
        const defaultRenewal = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
        await db.userCards.add({
          id: generateId(),
          cardId,
          addedDate: toISODateString(now),
          renewalDate: renewalDate || toISODateString(defaultRenewal),
          isActive: true,
          notes,
        });
      }
      refresh();
    },
    [refresh]
  );

  const removeCardFromWallet = React.useCallback(
    async (userCardId: string) => {
      await db.userCards.delete(userCardId);
      refresh();
    },
    [refresh]
  );

  const updateUserCard = React.useCallback(
    async (userCardId: string, patch: Partial<Pick<UserCard, "renewalDate" | "isActive" | "notes" | "addedDate">>) => {
      await db.userCards.update(userCardId, patch);
      refresh();
    },
    [refresh]
  );

  const createCustomCard = React.useCallback(
    async (input: {
      name: string;
      issuer: CardIssuer;
      network: CreditCard["network"];
      pointsCurrency: PointsCurrency;
      pointsCurrencyName: string;
      annualFee: number;
      color: string;
      iconEmoji: string;
      addToWallet: boolean;
      renewalDate?: string;
      earnRates?: { category: SpendCategory; categoryLabel: string; multiplier: number; capAmount?: number; capPeriod?: "monthly" | "quarterly" | "annual" }[];
      benefits?: { name: string; description: string; type: Benefit["type"]; annualValue: number; resetPeriod: BenefitResetPeriod; resetDate: string }[];
    }) => {
      const cardId = `custom-${generateId()}`;
      await db.transaction(
        "rw",
        [db.cards, db.earnRates, db.benefits, db.userCards],
        async () => {
          await db.cards.add({
            id: cardId,
            name: input.name.trim(),
            issuer: input.issuer,
            network: input.network,
            pointsCurrency: input.pointsCurrency,
            pointsCurrencyName: input.pointsCurrencyName.trim() || "Points",
            annualFee: Number(input.annualFee) || 0,
            isCustom: true,
            color: input.color,
            iconEmoji: input.iconEmoji || "💳",
          });

          if (input.earnRates && input.earnRates.length > 0) {
            await db.earnRates.bulkAdd(
              input.earnRates.map((rate) => ({
                id: generateId(),
                cardId,
                category: rate.category,
                categoryLabel: rate.categoryLabel,
                multiplier: rate.multiplier,
                capAmount: rate.capAmount,
                capPeriod: rate.capPeriod,
              }))
            );
          } else {
            await db.earnRates.add({
              id: generateId(),
              cardId,
              category: "other",
              categoryLabel: "Everything Else",
              multiplier: 1,
            });
          }

          if (input.benefits && input.benefits.length > 0) {
            await db.benefits.bulkAdd(
              input.benefits.map((b) => ({
                id: generateId(),
                cardId,
                name: b.name,
                description: b.description,
                type: b.type,
                annualValue: b.annualValue,
                usedValue: 0,
                resetPeriod: b.resetPeriod,
                resetDate: b.resetDate,
              }))
            );
          }

          if (input.addToWallet) {
            const now = new Date();
            const defaultRenewal = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
            await db.userCards.add({
              id: generateId(),
              cardId,
              addedDate: toISODateString(now),
              renewalDate: input.renewalDate || toISODateString(defaultRenewal),
              isActive: true,
              notes: "",
            });
          }
        }
      );
      refresh();
      return cardId;
    },
    [refresh]
  );

  const updateCard = React.useCallback(
    async (cardId: string, patch: Partial<Omit<CreditCard, "id">>) => {
      await db.cards.update(cardId, patch);
      refresh();
    },
    [refresh]
  );

  const deleteCustomCard = React.useCallback(
    async (cardId: string) => {
      await db.transaction(
        "rw",
        [db.cards, db.earnRates, db.benefits, db.cardTransfers, db.transferBonuses, db.userCards],
        async () => {
          await db.cards.delete(cardId);
          await db.earnRates.where("cardId").equals(cardId).delete();
          await db.benefits.where("cardId").equals(cardId).delete();
          await db.cardTransfers.where("cardId").equals(cardId).delete();
          await db.transferBonuses.where("cardId").equals(cardId).delete();
          await db.userCards.where("cardId").equals(cardId).delete();
        }
      );
      refresh();
    },
    [refresh]
  );

  const updateBenefitUsage = React.useCallback(
    async (benefitId: string, usedValue: number, resetDate?: string) => {
      await db.benefits.update(benefitId, {
        usedValue: Math.max(0, usedValue),
        ...(resetDate ? { resetDate } : {}),
      });
      refresh();
    },
    [refresh]
  );

  const advanceBenefitPeriod = React.useCallback(
    async (benefit: Benefit) => {
      const nextDate = advanceResetDate(benefit.resetDate, benefit.resetPeriod);
      await db.benefits.update(benefit.id, {
        usedValue: 0,
        resetDate: nextDate,
      });
      refresh();
    },
    [refresh]
  );

  const addBenefit = React.useCallback(
    async (benefit: Omit<Benefit, "id">) => {
      await db.benefits.add({ ...benefit, id: generateId() });
      refresh();
    },
    [refresh]
  );

  const updateBenefit = React.useCallback(
    async (benefitId: string, patch: Partial<Omit<Benefit, "id" | "cardId">>) => {
      await db.benefits.update(benefitId, patch);
      refresh();
    },
    [refresh]
  );

  const deleteBenefit = React.useCallback(
    async (benefitId: string) => {
      await db.benefits.delete(benefitId);
      refresh();
    },
    [refresh]
  );

  const addEarnRate = React.useCallback(
    async (rate: Omit<EarnRate, "id">) => {
      await db.earnRates.add({ ...rate, id: generateId() });
      refresh();
    },
    [refresh]
  );

  const updateEarnRate = React.useCallback(
    async (rateId: string, patch: Partial<Omit<EarnRate, "id" | "cardId">>) => {
      await db.earnRates.update(rateId, patch);
      refresh();
    },
    [refresh]
  );

  const deleteEarnRate = React.useCallback(
    async (rateId: string) => {
      await db.earnRates.delete(rateId);
      refresh();
    },
    [refresh]
  );

  const upsertCardTransfer = React.useCallback(
    async (input: {
      cardId: string;
      partnerId: string;
      pointsCurrency: PointsCurrency;
      ratio: number;
      minTransfer?: number;
    }) => {
      const existing = await db.cardTransfers
        .where("cardId")
        .equals(input.cardId)
        .filter((t) => t.partnerId === input.partnerId)
        .first();

      if (existing) {
        await db.cardTransfers.update(existing.id, {
          ratio: input.ratio,
          minTransfer: input.minTransfer,
        });
      } else {
        await db.cardTransfers.add({
          id: generateId(),
          cardId: input.cardId,
          partnerId: input.partnerId,
          pointsCurrency: input.pointsCurrency,
          ratio: input.ratio,
          minTransfer: input.minTransfer,
        });
      }
      refresh();
    },
    [refresh]
  );

  const deleteCardTransfer = React.useCallback(
    async (transferId: string) => {
      await db.cardTransfers.delete(transferId);
      refresh();
    },
    [refresh]
  );

  const addTransferPartner = React.useCallback(
    async (input: {
      name: string;
      type: PartnerType;
      program: string;
      alliance?: string;
      logoEmoji: string;
    }) => {
      const id = `partner-custom-${generateId()}`;
      await db.transferPartners.add({
        id,
        name: input.name.trim(),
        type: input.type,
        program: input.program.trim() || input.name.trim(),
        alliance: input.alliance?.trim() || undefined,
        logoEmoji: input.logoEmoji || (input.type === "airline" ? "✈️" : "🏨"),
      });
      refresh();
      return id;
    },
    [refresh]
  );

  const addTransferBonus = React.useCallback(
    async (bonus: Omit<TransferBonus, "id">) => {
      await db.transferBonuses.add({ ...bonus, id: generateId() });
      refresh();
    },
    [refresh]
  );

  const updateTransferBonus = React.useCallback(
    async (bonusId: string, patch: Partial<Omit<TransferBonus, "id">>) => {
      await db.transferBonuses.update(bonusId, patch);
      refresh();
    },
    [refresh]
  );

  const deleteTransferBonus = React.useCallback(
    async (bonusId: string) => {
      await db.transferBonuses.delete(bonusId);
      refresh();
    },
    [refresh]
  );

  const updatePointValuation = React.useCallback(
    async (currency: PointsCurrency, currencyName: string, centsPerPoint: number) => {
      await db.pointValuations.put({
        currency,
        currencyName,
        centsPerPoint: Math.max(0.1, Number(centsPerPoint) || 1),
      });
      refresh();
    },
    [refresh]
  );

  const resetPointValuations = React.useCallback(async () => {
    await db.pointValuations.clear();
    await db.pointValuations.bulkAdd(getDefaultPointValuations());
    refresh();
  }, [refresh]);

  const updateOptimizerMonthlySpend = React.useCallback(
    async (next: Record<SpendCategory, number>) => {
      setState((prev) => ({ ...prev, optimizerMonthlySpend: next }));
      await db.appSettings.put({
        key: "optimizerMonthlySpend",
        value: JSON.stringify(next),
      });
    },
    []
  );

  const resetOptimizerMonthlySpend = React.useCallback(
    async (mode: "default" | "empty" = "default") => {
      const next =
        mode === "empty" ? { ...EMPTY_MONTHLY_SPEND } : { ...DEFAULT_MONTHLY_SPEND };
      setState((prev) => ({ ...prev, optimizerMonthlySpend: next }));
      if (mode === "empty") {
        await db.appSettings.delete("optimizerMonthlySpend");
      } else {
        await db.appSettings.put({
          key: "optimizerMonthlySpend",
          value: JSON.stringify(next),
        });
      }
    },
    []
  );

  const exportDatabaseBackup = React.useCallback(async (): Promise<DatabaseBackup> => {
    const [
      cards,
      earnRates,
      benefits,
      transferPartners,
      cardTransfers,
      transferBonuses,
      userCards,
      pointValuations,
      appSettings,
    ] = await Promise.all([
      db.cards.toArray(),
      db.earnRates.toArray(),
      db.benefits.toArray(),
      db.transferPartners.toArray(),
      db.cardTransfers.toArray(),
      db.transferBonuses.toArray(),
      db.userCards.toArray(),
      db.pointValuations.toArray(),
      db.appSettings.toArray(),
    ]);

    return {
      version: 2,
      exportedAt: new Date().toISOString(),
      data: {
        cards,
        earnRates,
        benefits,
        transferPartners,
        cardTransfers,
        transferBonuses,
        userCards,
        pointValuations,
        appSettings,
      },
    };
  }, []);

  const importDatabaseBackup = React.useCallback(
    async (backup: DatabaseBackup, mode: "replace" | "merge") => {
      const d = backup.data;
      await db.transaction(
        "rw",
        [
          db.cards,
          db.earnRates,
          db.benefits,
          db.transferPartners,
          db.cardTransfers,
          db.transferBonuses,
          db.userCards,
          db.pointValuations,
          db.appSettings,
        ],
        async () => {
          if (mode === "replace") {
            await Promise.all([
              db.cards.clear(),
              db.earnRates.clear(),
              db.benefits.clear(),
              db.transferPartners.clear(),
              db.cardTransfers.clear(),
              db.transferBonuses.clear(),
              db.userCards.clear(),
              db.pointValuations.clear(),
              db.appSettings.clear(),
            ]);
          }

          if (d.cards?.length) await db.cards.bulkPut(d.cards);
          if (d.earnRates?.length) await db.earnRates.bulkPut(d.earnRates);
          if (d.benefits?.length) await db.benefits.bulkPut(d.benefits);
          if (d.transferPartners?.length) await db.transferPartners.bulkPut(d.transferPartners);
          if (d.cardTransfers?.length) await db.cardTransfers.bulkPut(d.cardTransfers);
          if (d.transferBonuses?.length) await db.transferBonuses.bulkPut(d.transferBonuses);
          if (d.userCards?.length) await db.userCards.bulkPut(d.userCards);
          if (d.pointValuations?.length) await db.pointValuations.bulkPut(d.pointValuations);
          if (d.appSettings?.length) await db.appSettings.bulkPut(d.appSettings);
        }
      );
      refresh();
    },
    [refresh]
  );

  const syncDefaultCatalog = React.useCallback(async () => {
    await seedMissingDefaults({
      includeWallet: false,
      includeBonuses: false,
      includeValuations: false,
    });
    refresh();
  }, [refresh]);

  const resetAllData = React.useCallback(async () => {
    await restoreCachedDefaultStateToDb();
    refresh();
  }, [refresh]);

  const seedSampleBonusesOnly = React.useCallback(async () => {
    const cached = ensureDefaultStateCache();
    await db.transferBonuses.bulkPut(cached.transferBonuses);
    refresh();
  }, [refresh]);

  const restoreDefaultWalletCards = React.useCallback(async () => {
    const [existing, clearedSetting] = await Promise.all([
      db.userCards.toArray(),
      db.appSettings.get("localDataCleared"),
    ]);

    if (clearedSetting?.value === "true" || existing.length === 0) {
      await restoreCachedDefaultStateToDb();
      refresh();
      return;
    }

    const cached = ensureDefaultStateCache();
    const ownedCardIds = new Set(existing.map((u) => u.cardId));
    const missing = cached.userCards.filter((uc) => !ownedCardIds.has(uc.cardId));
    if (missing.length > 0) {
      await db.userCards.bulkPut(missing);
      refresh();
    }
  }, [refresh]);

  return {
    ...state,
    ...derived,
    refresh,
    addCardToWallet,
    removeCardFromWallet,
    updateUserCard,
    createCustomCard,
    updateCard,
    deleteCustomCard,
    updateBenefitUsage,
    advanceBenefitPeriod,
    addBenefit,
    updateBenefit,
    deleteBenefit,
    addEarnRate,
    updateEarnRate,
    deleteEarnRate,
    upsertCardTransfer,
    deleteCardTransfer,
    addTransferPartner,
    addTransferBonus,
    updateTransferBonus,
    deleteTransferBonus,
    updatePointValuation,
    resetPointValuations,
    updateOptimizerMonthlySpend,
    resetOptimizerMonthlySpend,
    exportDatabaseBackup,
    importDatabaseBackup,
    syncDefaultCatalog,
    resetAllData,
    seedSampleBonusesOnly,
    restoreDefaultWalletCards,
  };
}

