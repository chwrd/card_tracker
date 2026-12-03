"use client";

import * as React from "react";
import { db } from "@/lib/db";
import { useDatabaseContext, seedMissingDefaults } from "@/components/providers/database-provider";
import {
  DEFAULT_MONTHLY_SPEND,
  EMPTY_MONTHLY_SPEND,
  clearLocalDatabase,
  ensureDefaultStateCache,
  restoreCachedDefaultStateToDb,
} from "@/lib/default-cache";
import {
  TARGET_CARD_ID_SET,
  getDefaultPointValuations,
  getStarterUserCards,
} from "@/lib/seed-data";
import {
  advanceResetDate,
  calculateBenefitUsedValue,
  convertPerceivedUsedToRawUsed,
  generateId,
  getAnnualAnniversaryCycle,
  getBenefitMonthKey,
  getBenefitPerceivedValue,
  getBenefitQuarterKey,
  getBenefitRawAnnualValueUsed,
  getNextAnnualRefreshDate,
  getNextResetDate,
  isAnnualCredit,
  isBenefitEnded,
  parseLocalDate,
  toISODateString,
} from "@/lib/utils";
import {
  ASPIRATIONAL_CURRENCY_VALUATIONS,
  CONSERVATIVE_CURRENCY_VALUATIONS,
  PROGRAM_VALUATIONS_SETTING_KEY,
  createValuationResolver,
  getPresetProgramCpp,
  getVisibleCardValuations,
  type CardValuationEntry,
  type ValuationPreset,
} from "@/lib/valuations";
import type {
  Benefit,
  BenefitResetPeriod,
  CardIssuer,
  CardTransfer,
  CardWithDetails,
  CreditCard,
  DatabaseBackup,
  EarnRate,
  EcosystemTransfer,
  PartnerType,
  PointsCurrency,
  PointValuation,
  SpendCategory,
  TransferBonus,
  TransferEcosystem,
  TransferPartner,
  UserCard,
  WalletCardWithDetails,
} from "@/lib/types";

declare module "@/lib/types" {
  interface CardTransfer {
    ratioDisplay?: string;
  }
}

export { DEFAULT_MONTHLY_SPEND, EMPTY_MONTHLY_SPEND };

export interface TrackerState {
  loading: boolean;
  cards: CreditCard[];
  earnRates: EarnRate[];
  benefits: Benefit[];
  transferPartners: TransferPartner[];
  transferEcosystems: TransferEcosystem[];
  ecosystemTransfers: EcosystemTransfer[];
  cardTransfers: CardTransfer[];
  transferBonuses: TransferBonus[];
  userCards: UserCard[];
  pointValuations: PointValuation[];
  programValuations: Record<string, number>;
  optimizerMonthlySpend: Record<SpendCategory, number>;
  todayStr: string;
  lastDailySyncAt: string | null;
  nextDailySyncAt: string | null;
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
    transferEcosystems: [],
    ecosystemTransfers: [],
    cardTransfers: [],
    transferBonuses: [],
    userCards: [],
    pointValuations: [],
    programValuations: {},
    optimizerMonthlySpend: { ...EMPTY_MONTHLY_SPEND },
    todayStr: "",
    lastDailySyncAt: null,
    nextDailySyncAt: null,
  });

  React.useEffect(() => {
    if (!isReady) return;
    let cancelled = false;

    async function loadAll() {
      try {
        const [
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
          programValuationsSetting,
          spendSetting,
          localClearedSetting,
          lastSyncSetting,
          nextSyncSetting,
          legacyLastSyncSetting,
          legacyNextSyncSetting,
        ] = await Promise.all([
          db.cards.toArray(),
          db.earnRates.toArray(),
          db.benefits.toArray(),
          db.transferPartners.toArray(),
          db.transferEcosystems.toArray(),
          db.ecosystemTransfers.toArray(),
          db.cardTransfers.toArray(),
          db.transferBonuses.toArray(),
          db.userCards.toArray(),
          db.pointValuations.toArray(),
          db.appSettings.get(PROGRAM_VALUATIONS_SETTING_KEY),
          db.appSettings.get("optimizerMonthlySpend"),
          db.appSettings.get("localDataCleared"),
          db.appSettings.get("lastDailySyncAt"),
          db.appSettings.get("nextDailySyncAt"),
          db.appSettings.get("lastWeeklySyncAt"),
          db.appSettings.get("nextWeeklySyncAt"),
        ]);

        const programValuations: Record<string, number> = {};
        if (programValuationsSetting?.value) {
          try {
            const parsed = JSON.parse(programValuationsSetting.value) as Record<string, unknown>;
            for (const [key, val] of Object.entries(parsed)) {
              if (typeof val === "number" && Number.isFinite(val) && val > 0) {
                programValuations[key] = val;
              }
            }
          } catch {
            // ignore malformed saved program valuations
          }
        }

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

        // Ensure monthly and quarterly credits have default progress of 0 and completions initialized
        const monthlyZeroSetting = await db.appSettings.get("monthlyDefaultZeroReset_v1");
        const needsZeroMigration = !monthlyZeroSetting;
        const quarterlyZeroSetting = await db.appSettings.get("quarterlyDefaultZeroReset_v1");
        const needsQuarterlyZeroMigration = !quarterlyZeroSetting;

        const benefitsToPersist: Benefit[] = [];
        const currentYear = new Date().getFullYear();
        for (const b of benefits) {
          if (b.resetPeriod === "monthly") {
            if (needsZeroMigration || !b.monthlyCompletion) {
              b.monthlyCompletion = {};
              b.usedValue = 0;
              benefitsToPersist.push(b);
            } else {
              // Keep usedValue aligned with completed months
              const computedUsed = calculateBenefitUsedValue(b, currentYear);
              if (computedUsed !== b.usedValue) {
                b.usedValue = computedUsed;
                benefitsToPersist.push(b);
              }
            }
          } else if (b.resetPeriod === "quarterly") {
            if (needsQuarterlyZeroMigration || !b.quarterlyCompletion) {
              b.quarterlyCompletion = {};
              b.usedValue = 0;
              benefitsToPersist.push(b);
            } else {
              // Keep usedValue aligned with completed quarters
              const computedUsed = calculateBenefitUsedValue(b, currentYear);
              if (computedUsed !== b.usedValue) {
                b.usedValue = computedUsed;
                benefitsToPersist.push(b);
              }
            }
          }
        }
        if (needsZeroMigration) {
          void db.appSettings.put({ key: "monthlyDefaultZeroReset_v1", value: "true" });
        }
        if (needsQuarterlyZeroMigration) {
          void db.appSettings.put({ key: "quarterlyDefaultZeroReset_v1", value: "true" });
        }
        if (benefitsToPersist.length > 0) {
          void db.benefits.bulkPut(benefitsToPersist);
        }

        if (!cancelled) {
          setState({
            loading: false,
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
            programValuations,
            optimizerMonthlySpend,
            todayStr: toISODateString(new Date()),
            lastDailySyncAt: lastSyncSetting?.value ?? legacyLastSyncSetting?.value ?? null,
            nextDailySyncAt: nextSyncSetting?.value ?? legacyNextSyncSetting?.value ?? null,
          });
        }
      } catch (error) {
        console.error("Failed to load tracker data from storage:", error);
        if (!cancelled) {
          const fallback = ensureDefaultStateCache();
          setState({
            loading: false,
            cards: fallback.cards,
            earnRates: fallback.earnRates,
            benefits: fallback.benefits,
            transferPartners: fallback.transferPartners,
            transferEcosystems: fallback.transferEcosystems,
            ecosystemTransfers: fallback.ecosystemTransfers,
            cardTransfers: fallback.cardTransfers,
            transferBonuses: fallback.transferBonuses,
            userCards: fallback.userCards,
            pointValuations: fallback.pointValuations,
            programValuations: {},
            optimizerMonthlySpend: fallback.optimizerMonthlySpend,
            todayStr: toISODateString(new Date()),
            lastDailySyncAt: fallback.snapshotFetchedAt,
            nextDailySyncAt: fallback.nextDailySyncAt,
          });
        }
      } finally {
        if (!cancelled) {
          setState((prev) => (prev.loading ? { ...prev, loading: false } : prev));
        }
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

    const userCardRenewalMap = new Map(state.userCards.map((u) => [u.cardId, u.renewalDate]));
    const benefitsByCard = new Map<string, Benefit[]>();
    for (const benefit of state.benefits) {
      let b = benefit;
      const cardRenewal = userCardRenewalMap.get(benefit.cardId);
      if (cardRenewal && isAnnualCredit(benefit)) {
        const cycle = getAnnualAnniversaryCycle(cardRenewal);
        const currentCycleUsed = getBenefitRawAnnualValueUsed(benefit, cycle.cycleStartYear, cardRenewal);
        b = { ...benefit, resetDate: cycle.nextAnniversaryDate, usedValue: currentCycleUsed };
      }
      const list = benefitsByCard.get(benefit.cardId) ?? [];
      list.push(b);
      benefitsByCard.set(benefit.cardId, list);
    }

    const ecoMap = new Map<string, TransferEcosystem>();
    for (const eco of state.transferEcosystems) ecoMap.set(eco.id, eco);

    const ecoTransfersByEco = new Map<string, EcosystemTransfer[]>();
    for (const et of state.ecosystemTransfers) {
      const list = ecoTransfersByEco.get(et.ecosystemId) ?? [];
      list.push(et);
      ecoTransfersByEco.set(et.ecosystemId, list);
    }

    const overridesByCard = new Map<string, CardTransfer[]>();
    const overrideByCardPartner = new Map<string, CardTransfer>();
    for (const tr of state.cardTransfers) {
      const list = overridesByCard.get(tr.cardId) ?? [];
      list.push(tr);
      overridesByCard.set(tr.cardId, list);
      overrideByCardPartner.set(`${tr.cardId}::${tr.partnerId}`, tr);
    }

    const joinedCardTransfers: CardTransfer[] = [];
    const transfersByCard = new Map<string, (CardTransfer & { partner: TransferPartner })[]>();
    for (const card of state.cards) {
      const seenPartnerIds = new Set<string>();
      const cardJoined: CardTransfer[] = [];

      if (card.ecosystemId) {
        const eco = ecoMap.get(card.ecosystemId);
        const ecoLinks = ecoTransfersByEco.get(card.ecosystemId) ?? [];
        const scale = card.transferRatioScale ?? 1;

        for (const et of ecoLinks) {
          seenPartnerIds.add(et.partnerId);
          const override = overrideByCardPartner.get(`${card.id}::${et.partnerId}`);
          if (override?.disabled) continue;

          if (override) {
            cardJoined.push({
              ...override,
              ratioDisplay: override.ratioDisplay ?? et.ratioDisplay,
              minTransfer: override.minTransfer ?? et.minTransfer ?? eco?.defaultMinTransfer,
            });
          } else {
            cardJoined.push({
              id: `joined::${card.id}::${et.partnerId}`,
              cardId: card.id,
              partnerId: et.partnerId,
              pointsCurrency: (eco?.pointsCurrency ?? card.pointsCurrency) as PointsCurrency,
              ratio: Number((et.ratio * scale).toFixed(4)),
              ratioDisplay: et.ratioDisplay,
              minTransfer: et.minTransfer ?? eco?.defaultMinTransfer,
            });
          }
        }
      }

      for (const tr of overridesByCard.get(card.id) ?? []) {
        if (seenPartnerIds.has(tr.partnerId) || tr.disabled) continue;
        seenPartnerIds.add(tr.partnerId);
        cardJoined.push(tr);
      }

      const cardTransfersWithPartners: (CardTransfer & { partner: TransferPartner })[] = [];
      for (const tr of cardJoined) {
        joinedCardTransfers.push(tr);
        const partner = partnerMap.get(tr.partnerId);
        if (!partner) continue;
        cardTransfersWithPartners.push({ ...tr, partner });
      }
      if (cardTransfersWithPartners.length > 0) {
        transfersByCard.set(card.id, cardTransfersWithPartners);
      }
    }

    // Map all cards so bonuses and details from all issuers can resolve card info & transfer ratios
    const allCardsWithDetails: CardWithDetails[] = state.cards.map((card) => ({
      ...card,
      earnRates: (earnRatesByCard.get(card.id) ?? []).sort((a, b) => b.multiplier - a.multiplier),
      benefits: benefitsByCard.get(card.id) ?? [],
      transfers: (transfersByCard.get(card.id) ?? []).sort((a, b) =>
        a.partner.name.localeCompare(b.partner.name)
      ),
    }));

    const cardDetailsMap = new Map<string, CardWithDetails>();
    for (const c of allCardsWithDetails) cardDetailsMap.set(c.id, c);

    const cardsWithDetails: CardWithDetails[] = allCardsWithDetails.filter((card) =>
      TARGET_CARD_ID_SET.has(card.id)
    );

    const walletByCardId = new Map<string, UserCard>();
    const todayRef = state.todayStr ? parseLocalDate(state.todayStr) : null;
    const creditValueCache = new Map<string, number>();
    const getTotalCreditValue = (card: CardWithDetails): number => {
      const cached = creditValueCache.get(card.id);
      if (cached !== undefined) return cached;
      let total = 0;
      for (const benefit of card.benefits) {
        if (benefit.type !== "credit") continue;
        if (todayRef && isBenefitEnded(benefit, todayRef)) continue;
        const val = getBenefitPerceivedValue(benefit);
        if (val > 0) total += val;
      }
      creditValueCache.set(card.id, total);
      return total;
    };

    const walletCards: WalletCardWithDetails[] = [];
    for (const uc of state.userCards) {
      walletByCardId.set(uc.cardId, uc);
      const card = cardDetailsMap.get(uc.cardId);
      if (card) {
        walletCards.push({ userCard: uc, card });
      }
    }

    walletCards.sort(
      (a, b) =>
        b.card.annualFee - a.card.annualFee ||
        getTotalCreditValue(b.card) - getTotalCreditValue(a.card) ||
        a.card.name.localeCompare(b.card.name)
    );

    const activeWalletCards = walletCards.filter((w) => w.userCard.isActive);

    const valuationsMap = new Map<PointsCurrency, number>();
    for (const v of state.pointValuations) {
      valuationsMap.set(v.currency, v.centsPerPoint);
    }

    const valuationCtx = {
      pointValuations: state.pointValuations,
      programValuations: state.programValuations,
      transferPartners: state.transferPartners,
      transferEcosystems: state.transferEcosystems,
    };
    const resolveCardVal = createValuationResolver(valuationCtx);
    const cardValuationsMap = new Map<string, CardValuationEntry>();
    for (const card of allCardsWithDetails) {
      cardValuationsMap.set(card.id, resolveCardVal(card));
    }
    const visibleCardValuations = getVisibleCardValuations(cardsWithDetails, valuationCtx);

    const todayStr = state.todayStr;
    const activeBonuses: TransferBonus[] = [];
    const upcomingBonuses: TransferBonus[] = [];
    const expiredBonuses: TransferBonus[] = [];

    if (todayStr) {
      for (const b of state.transferBonuses) {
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
      cardTransfers: joinedCardTransfers,
      cardsWithDetails,
      allCardsWithDetails,
      cardDetailsMap,
      walletByCardId,
      walletCards,
      activeWalletCards,
      valuationsMap,
      cardValuationsMap,
      visibleCardValuations,
      activeBonuses,
      upcomingBonuses,
      expiredBonuses,
    };
  }, [state]);

  // ─── Mutations ─────────────────────────────────────────────────────────────

  const addCardToWallet = React.useCallback(
    async (cardId: string, renewalDate?: string, notes = "") => {
      const [cardCount, clearedSetting] = await Promise.all([
        db.cards.count(),
        db.appSettings.get("localDataCleared"),
      ]);
      if (clearedSetting?.value === "true" || cardCount === 0) {
        await restoreCachedDefaultStateToDb();
      }
      const existing = await db.userCards.where("cardId").equals(cardId).first();
      const now = new Date();
      const baseDate = renewalDate || toISODateString(now);
      if (existing) {
        await db.userCards.update(existing.id, {
          isActive: true,
          ...(renewalDate ? { renewalDate } : {}),
          ...(notes ? { notes } : {}),
        });
      } else {
        await db.userCards.add({
          id: generateId(),
          cardId,
          addedDate: toISODateString(now),
          renewalDate: baseDate,
          isActive: true,
          notes,
        });
      }
      const nextRefresh = getNextAnnualRefreshDate(baseDate);
      const cardBenefits = await db.benefits.where("cardId").equals(cardId).toArray();
      const annualCredits = cardBenefits.filter(isAnnualCredit);
      if (annualCredits.length > 0) {
        await db.benefits.bulkPut(
          annualCredits.map((b) => ({
            ...b,
            resetDate: nextRefresh,
          }))
        );
      }
      await db.appSettings.delete("localDataCleared");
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
      if (patch.renewalDate) {
        const userCard = await db.userCards.get(userCardId);
        if (userCard) {
          const nextRefresh = getNextAnnualRefreshDate(patch.renewalDate);
          const annualBenefits = await db.benefits.where("cardId").equals(userCard.cardId).toArray();
          const toUpdate = annualBenefits.filter(isAnnualCredit);
          if (toUpdate.length > 0) {
            await db.benefits.bulkPut(
              toUpdate.map((b) => ({
                ...b,
                resetDate: nextRefresh,
              }))
            );
          }
        }
      }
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
      benefits?: {
        name: string;
        description: string;
        type: Benefit["type"];
        annualValue: number;
        perceivedValue?: number;
        resetPeriod: BenefitResetPeriod;
        resetDate: string;
        endDate?: string;
        endNote?: string;
      }[];
    }) => {
      const cardId = `custom-${generateId()}`;
      await db.transaction(
        "rw",
        [db.cards, db.earnRates, db.benefits, db.userCards, db.appSettings],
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
                ...(typeof b.perceivedValue === "number" && Number.isFinite(b.perceivedValue)
                  ? { perceivedValue: Math.max(0, b.perceivedValue) }
                  : {}),
                usedValue: 0,
                resetPeriod: b.resetPeriod,
                resetDate: b.resetDate,
                ...(b.endDate?.trim() ? { endDate: b.endDate.trim() } : {}),
                ...(b.endNote?.trim() ? { endNote: b.endNote.trim() } : {}),
                ...(b.resetPeriod === "monthly" ? { monthlyCompletion: {} } : {}),
                ...(b.resetPeriod === "quarterly" ? { quarterlyCompletion: {} } : {}),
              }))
            );
          }

          if (input.addToWallet) {
            const now = new Date();
            const effectiveDate = input.renewalDate || toISODateString(now);
            await db.userCards.add({
              id: generateId(),
              cardId,
              addedDate: toISODateString(now),
              renewalDate: effectiveDate,
              isActive: true,
              notes: "",
            });
            const nextRefresh = getNextAnnualRefreshDate(effectiveDate);
            const annualBenefits = await db.benefits.where("cardId").equals(cardId).toArray();
            const toUpdate = annualBenefits.filter(isAnnualCredit);
            if (toUpdate.length > 0) {
              await db.benefits.bulkPut(toUpdate.map((b) => ({ ...b, resetDate: nextRefresh })));
            }
          }

          await db.appSettings.delete("localDataCleared");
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
    async (
      benefitId: string,
      usedValue: number,
      resetDate?: string,
      year?: number,
      valueSpace: "face" | "perceived" = "face"
    ) => {
      const benefit = await db.benefits.get(benefitId);
      const clampedInput = Math.max(0, Number(usedValue) || 0);
      const rawUsed =
        benefit && valueSpace === "perceived"
          ? convertPerceivedUsedToRawUsed(benefit, clampedInput)
          : clampedInput;
      const updates: Partial<Benefit> = {
        usedValue: rawUsed,
        ...(resetDate ? { resetDate } : {}),
      };
      if (benefit && benefit.resetPeriod === "monthly") {
        const threshold =
          valueSpace === "perceived"
            ? getBenefitPerceivedValue(benefit)
            : benefit.annualValue;
        const isComplete = threshold > 0 ? clampedInput >= threshold : clampedInput > 0;
        const currentYear = year ?? new Date().getFullYear();
        const monthlyCompletion = { ...(benefit.monthlyCompletion || {}) };
        for (let m = 0; m < 12; m++) {
          monthlyCompletion[getBenefitMonthKey(currentYear, m)] = isComplete;
        }
        updates.monthlyCompletion = monthlyCompletion;
        updates.usedValue = calculateBenefitUsedValue(
          { ...benefit, monthlyCompletion },
          currentYear
        );
      } else if (benefit && benefit.resetPeriod === "quarterly") {
        const threshold =
          valueSpace === "perceived"
            ? getBenefitPerceivedValue(benefit)
            : benefit.annualValue;
        const isComplete = threshold > 0 ? clampedInput >= threshold : clampedInput > 0;
        const currentYear = year ?? new Date().getFullYear();
        const quarterlyCompletion = { ...(benefit.quarterlyCompletion || {}) };
        for (let q = 0; q < 4; q++) {
          quarterlyCompletion[getBenefitQuarterKey(currentYear, q)] = isComplete;
        }
        updates.quarterlyCompletion = quarterlyCompletion;
        updates.usedValue = calculateBenefitUsedValue(
          { ...benefit, quarterlyCompletion },
          currentYear
        );
      } else if (benefit && isAnnualCredit(benefit)) {
        const targetYear = year ?? new Date().getFullYear();
        const annualCompletion = {
          ...(benefit.annualCompletion || {}),
          [String(targetYear)]: rawUsed,
        };
        updates.annualCompletion = annualCompletion;
      }
      await db.benefits.update(benefitId, updates);
      refresh();
    },
    [refresh]
  );

  const setBenefitAnnualUsage = React.useCallback(
    async (
      benefitId: string,
      year: number,
      usedValue: number,
      resetDate?: string,
      valueSpace: "face" | "perceived" = "face"
    ) => {
      await updateBenefitUsage(benefitId, usedValue, resetDate, year, valueSpace);
    },
    [updateBenefitUsage]
  );

  const setBenefitMonthCompletion = React.useCallback(
    async (
      benefitId: string,
      year: number,
      monthZeroIndexed: number,
      completed: boolean
    ) => {
      const benefit = await db.benefits.get(benefitId);
      if (!benefit) return;
      const key = getBenefitMonthKey(year, monthZeroIndexed);
      const monthlyCompletion = {
        ...(benefit.monthlyCompletion || {}),
        [key]: completed,
      };
      const updatedBenefit: Benefit = { ...benefit, monthlyCompletion };
      const currentYear = new Date().getFullYear();
      const newUsedValue = calculateBenefitUsedValue(updatedBenefit, currentYear);

      await db.benefits.update(benefitId, {
        monthlyCompletion,
        usedValue: newUsedValue,
      });
      refresh();
    },
    [refresh]
  );

  const setAllBenefitMonthsCompletion = React.useCallback(
    async (benefitId: string, year: number, completed: boolean) => {
      const benefit = await db.benefits.get(benefitId);
      if (!benefit) return;
      const monthlyCompletion = { ...(benefit.monthlyCompletion || {}) };
      for (let m = 0; m < 12; m++) {
        monthlyCompletion[getBenefitMonthKey(year, m)] = completed;
      }
      const updatedBenefit: Benefit = { ...benefit, monthlyCompletion };
      const currentYear = new Date().getFullYear();
      const newUsedValue = calculateBenefitUsedValue(updatedBenefit, currentYear);

      await db.benefits.update(benefitId, {
        monthlyCompletion,
        usedValue: newUsedValue,
      });
      refresh();
    },
    [refresh]
  );

  const setBenefitQuarterCompletion = React.useCallback(
    async (
      benefitId: string,
      year: number,
      quarterZeroIndexed: number,
      completed: boolean
    ) => {
      const benefit = await db.benefits.get(benefitId);
      if (!benefit) return;
      const key = getBenefitQuarterKey(year, quarterZeroIndexed);
      const quarterlyCompletion = {
        ...(benefit.quarterlyCompletion || {}),
        [key]: completed,
      };
      const updatedBenefit: Benefit = { ...benefit, quarterlyCompletion };
      const currentYear = new Date().getFullYear();
      const newUsedValue = calculateBenefitUsedValue(updatedBenefit, currentYear);

      await db.benefits.update(benefitId, {
        quarterlyCompletion,
        usedValue: newUsedValue,
      });
      refresh();
    },
    [refresh]
  );

  const setAllBenefitQuartersCompletion = React.useCallback(
    async (benefitId: string, year: number, completed: boolean) => {
      const benefit = await db.benefits.get(benefitId);
      if (!benefit) return;
      const quarterlyCompletion = { ...(benefit.quarterlyCompletion || {}) };
      for (let q = 0; q < 4; q++) {
        quarterlyCompletion[getBenefitQuarterKey(year, q)] = completed;
      }
      const updatedBenefit: Benefit = { ...benefit, quarterlyCompletion };
      const currentYear = new Date().getFullYear();
      const newUsedValue = calculateBenefitUsedValue(updatedBenefit, currentYear);

      await db.benefits.update(benefitId, {
        quarterlyCompletion,
        usedValue: newUsedValue,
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

  const resetBenefitsUsage = React.useCallback(
    async (cardId?: string) => {
      const allBenefits = await db.benefits.toArray();
      const targetBenefits = cardId
        ? allBenefits.filter((b) => b.cardId === cardId)
        : allBenefits;

      const updated = targetBenefits.map((b) => ({
        ...b,
        usedValue: 0,
        monthlyCompletion: {},
        quarterlyCompletion: {},
        annualCompletion: {},
      }));

      await db.benefits.bulkPut(updated);
      refresh();
    },
    [refresh]
  );

  const resetCardToDefault = React.useCallback(
    async (cardId: string) => {
      const cached = ensureDefaultStateCache();
      const defaultCard = cached.cards.find((c) => c.id === cardId);

      if (defaultCard) {
        const defaultBenefits = cached.benefits
          .filter((b) => b.cardId === cardId)
          .map((b) => ({
            ...b,
            usedValue: 0,
            resetDate: getNextResetDate(b.resetPeriod),
            monthlyCompletion: {},
            quarterlyCompletion: {},
          }));
        const defaultEarnRates = cached.earnRates.filter((r) => r.cardId === cardId);
        const defaultTransfers = cached.cardTransfers.filter((t) => t.cardId === cardId);

        await db.transaction(
          "rw",
          [db.cards, db.benefits, db.earnRates, db.cardTransfers],
          async () => {
            await db.cards.put(defaultCard);

            const [curBenefits, curEarnRates, curTransfers] = await Promise.all([
              db.benefits.where("cardId").equals(cardId).toArray(),
              db.earnRates.where("cardId").equals(cardId).toArray(),
              db.cardTransfers.where("cardId").equals(cardId).toArray(),
            ]);

            if (curBenefits.length > 0) {
              await db.benefits.bulkDelete(curBenefits.map((b) => b.id));
            }
            if (defaultBenefits.length > 0) {
              await db.benefits.bulkPut(defaultBenefits);
            }

            if (curEarnRates.length > 0) {
              await db.earnRates.bulkDelete(curEarnRates.map((r) => r.id));
            }
            if (defaultEarnRates.length > 0) {
              await db.earnRates.bulkPut(defaultEarnRates);
            }

            if (curTransfers.length > 0) {
              await db.cardTransfers.bulkDelete(curTransfers.map((t) => t.id));
            }
            if (defaultTransfers.length > 0) {
              await db.cardTransfers.bulkPut(defaultTransfers);
            }
          }
        );
      } else {
        const curBenefits = await db.benefits.where("cardId").equals(cardId).toArray();
        const resetBenefits = curBenefits.map((b) => ({
          ...b,
          usedValue: 0,
          monthlyCompletion: {},
          quarterlyCompletion: {},
        }));
        if (resetBenefits.length > 0) {
          await db.benefits.bulkPut(resetBenefits);
        }
      }
      refresh();
    },
    [refresh]
  );

  const addBenefit = React.useCallback(
    async (benefit: Omit<Benefit, "id">) => {
      const cleanBenefit: Benefit = {
        ...benefit,
        id: generateId(),
        ...(benefit.resetPeriod === "monthly" && !benefit.monthlyCompletion
          ? { monthlyCompletion: {} }
          : {}),
        ...(benefit.resetPeriod === "quarterly" && !benefit.quarterlyCompletion
          ? { quarterlyCompletion: {} }
          : {}),
      };
      if (
        typeof cleanBenefit.perceivedValue !== "number" ||
        !Number.isFinite(cleanBenefit.perceivedValue)
      ) {
        delete cleanBenefit.perceivedValue;
      } else {
        cleanBenefit.perceivedValue = Math.max(0, cleanBenefit.perceivedValue);
      }
      if (!cleanBenefit.endDate?.trim()) {
        delete cleanBenefit.endDate;
      } else {
        cleanBenefit.endDate = cleanBenefit.endDate.trim();
      }
      if (!cleanBenefit.endNote?.trim()) {
        delete cleanBenefit.endNote;
      } else {
        cleanBenefit.endNote = cleanBenefit.endNote.trim();
      }
      await db.benefits.add(cleanBenefit);
      refresh();
    },
    [refresh]
  );

  const updateBenefit = React.useCallback(
    async (benefitId: string, patch: Partial<Omit<Benefit, "id" | "cardId">>) => {
      const existing = await db.benefits.get(benefitId);
      if (!existing) return;
      const next: Benefit = { ...existing, ...patch };
      for (const key of Object.keys(patch) as (keyof typeof patch)[]) {
        if (patch[key] === undefined) {
          delete next[key];
        }
      }
      if (
        "perceivedValue" in patch &&
        (typeof next.perceivedValue !== "number" || !Number.isFinite(next.perceivedValue))
      ) {
        delete next.perceivedValue;
      } else if (typeof next.perceivedValue === "number") {
        next.perceivedValue = Math.max(0, next.perceivedValue);
      }
      if ("endDate" in patch && !next.endDate?.trim()) {
        delete next.endDate;
      } else if (next.endDate) {
        next.endDate = next.endDate.trim();
      }
      if ("endNote" in patch && !next.endNote?.trim()) {
        delete next.endNote;
      } else if (next.endNote) {
        next.endNote = next.endNote.trim();
      }
      if (next.resetPeriod === "monthly" || next.resetPeriod === "quarterly") {
        next.usedValue = calculateBenefitUsedValue(next, new Date().getFullYear());
      }
      await db.benefits.put(next);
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
          pointsCurrency: input.pointsCurrency,
          ratio: input.ratio,
          minTransfer: input.minTransfer,
          disabled: false,
        });
      } else {
        await db.cardTransfers.add({
          id: generateId(),
          cardId: input.cardId,
          partnerId: input.partnerId,
          pointsCurrency: input.pointsCurrency,
          ratio: input.ratio,
          minTransfer: input.minTransfer,
          disabled: false,
        });
      }
      refresh();
    },
    [refresh]
  );

  const deleteCardTransfer = React.useCallback(
    async (transferId: string) => {
      if (transferId.startsWith("joined::")) {
        const rest = transferId.slice("joined::".length);
        const sepIdx = rest.indexOf("::");
        if (sepIdx > 0) {
          const cardId = rest.slice(0, sepIdx);
          const partnerId = rest.slice(sepIdx + 2);
          const [card, existing] = await Promise.all([
            db.cards.get(cardId),
            db.cardTransfers
              .where("cardId")
              .equals(cardId)
              .filter((t) => t.partnerId === partnerId)
              .first(),
          ]);
          if (existing) {
            await db.cardTransfers.update(existing.id, { disabled: true, ratio: 0 });
          } else {
            await db.cardTransfers.put({
              id: `override-${cardId}-${partnerId}`,
              cardId,
              partnerId,
              pointsCurrency: card?.pointsCurrency ?? "ultimate_rewards",
              ratio: 0,
              disabled: true,
            });
          }
        }
        refresh();
        return;
      }

      const existing = await db.cardTransfers.get(transferId);
      if (existing) {
        const card = await db.cards.get(existing.cardId);
        if (card?.ecosystemId) {
          const ecoLink = await db.ecosystemTransfers
            .filter(
              (et) =>
                et.ecosystemId === card.ecosystemId && et.partnerId === existing.partnerId
            )
            .first();
          if (ecoLink) {
            await db.cardTransfers.update(existing.id, { disabled: true, ratio: 0 });
            refresh();
            return;
          }
        }
        await db.cardTransfers.delete(transferId);
      }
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
        logoEmoji:
          input.logoEmoji ||
          (input.type === "airline" ? "✈️" : input.type === "rail" ? "🚆" : "🏨"),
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
      const parsed = Number(centsPerPoint);
      if (!Number.isFinite(parsed) || parsed <= 0) return;
      const existing = await db.pointValuations.get(currency);
      const def = getDefaultPointValuations().find((v) => v.currency === currency);
      await db.pointValuations.put({
        currency,
        currencyName,
        centsPerPoint: Math.max(0.1, Math.min(10, parsed)),
        tpgValuationCpp: existing?.tpgValuationCpp ?? def?.tpgValuationCpp,
        tpgPreviousValuationCpp:
          existing?.tpgPreviousValuationCpp ?? def?.tpgPreviousValuationCpp,
        tpgValuationUpdatedAt: existing?.tpgValuationUpdatedAt ?? def?.tpgValuationUpdatedAt,
      });
      refresh();
    },
    [refresh]
  );

  const resetPointValuations = React.useCallback(async () => {
    await db.transaction("rw", [db.pointValuations, db.appSettings], async () => {
      await db.pointValuations.clear();
      await db.pointValuations.bulkPut(getDefaultPointValuations());
      await db.appSettings.delete(PROGRAM_VALUATIONS_SETTING_KEY);
    });
    refresh();
  }, [refresh]);

  const updateCardValuation = React.useCallback(
    async (
      entry: Pick<CardValuationEntry, "key" | "kind" | "currency" | "label" | "tpgValuationCpp">,
      centsPerPoint: number
    ) => {
      const parsed = Number(centsPerPoint);
      if (!Number.isFinite(parsed) || parsed <= 0) return;
      const clamped = Math.max(0.1, Math.min(10, parsed));

      if (entry.kind === "currency") {
        await updatePointValuation(entry.currency, entry.label, clamped);
        return;
      }

      const existingSetting = await db.appSettings.get(PROGRAM_VALUATIONS_SETTING_KEY);
      let next: Record<string, number> = {};
      if (existingSetting?.value) {
        try {
          next = JSON.parse(existingSetting.value) as Record<string, number>;
        } catch {
          next = {};
        }
      }
      if (
        entry.tpgValuationCpp != null &&
        Math.abs(clamped - entry.tpgValuationCpp) < 1e-6
      ) {
        delete next[entry.key];
      } else {
        next[entry.key] = clamped;
      }

      if (Object.keys(next).length === 0) {
        await db.appSettings.delete(PROGRAM_VALUATIONS_SETTING_KEY);
      } else {
        await db.appSettings.put({
          key: PROGRAM_VALUATIONS_SETTING_KEY,
          value: JSON.stringify(next),
        });
      }
      refresh();
    },
    [refresh, updatePointValuation]
  );

  const applyValuationPreset = React.useCallback(
    async (preset: ValuationPreset) => {
      if (preset === "balanced") {
        await resetPointValuations();
        return;
      }

      const currencyMap =
        preset === "conservative"
          ? CONSERVATIVE_CURRENCY_VALUATIONS
          : ASPIRATIONAL_CURRENCY_VALUATIONS;

      const existingVals = await db.pointValuations.toArray();
      const sourceVals =
        existingVals.length > 0 ? existingVals : getDefaultPointValuations();
      const defaultByCurrency = new Map(
        getDefaultPointValuations().map((v) => [v.currency, v])
      );

      const updatedCurrencies = sourceVals.map((v) => {
        const def = defaultByCurrency.get(v.currency);
        return {
          currency: v.currency,
          currencyName: v.currencyName,
          centsPerPoint: Math.max(0.1, currencyMap[v.currency] ?? v.centsPerPoint),
          tpgValuationCpp: v.tpgValuationCpp ?? def?.tpgValuationCpp,
          tpgPreviousValuationCpp:
            v.tpgPreviousValuationCpp ?? def?.tpgPreviousValuationCpp,
          tpgValuationUpdatedAt: v.tpgValuationUpdatedAt ?? def?.tpgValuationUpdatedAt,
        };
      });

      const entries = getVisibleCardValuations(derived.cardsWithDetails, {
        pointValuations: sourceVals,
        programValuations: {},
        transferPartners: state.transferPartners,
        transferEcosystems: state.transferEcosystems,
      });
      const nextProgramOverrides: Record<string, number> = {};
      for (const entry of entries) {
        if (entry.kind === "program") {
          nextProgramOverrides[entry.key] = getPresetProgramCpp(preset, entry);
        }
      }

      await db.transaction("rw", [db.pointValuations, db.appSettings], async () => {
        await db.pointValuations.bulkPut(updatedCurrencies);
        if (Object.keys(nextProgramOverrides).length === 0) {
          await db.appSettings.delete(PROGRAM_VALUATIONS_SETTING_KEY);
        } else {
          await db.appSettings.put({
            key: PROGRAM_VALUATIONS_SETTING_KEY,
            value: JSON.stringify(nextProgramOverrides),
          });
        }
      });
      refresh();
    },
    [
      derived.cardsWithDetails,
      refresh,
      resetPointValuations,
      state.transferEcosystems,
      state.transferPartners,
    ]
  );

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
      transferEcosystems,
      ecosystemTransfers,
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
      db.transferEcosystems.toArray(),
      db.ecosystemTransfers.toArray(),
      db.cardTransfers.toArray(),
      db.transferBonuses.toArray(),
      db.userCards.toArray(),
      db.pointValuations.toArray(),
      db.appSettings.toArray(),
    ]);

    return {
      version: 3,
      exportedAt: new Date().toISOString(),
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
          db.transferEcosystems,
          db.ecosystemTransfers,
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
              db.transferEcosystems.clear(),
              db.ecosystemTransfers.clear(),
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
          if (d.transferEcosystems?.length) await db.transferEcosystems.bulkPut(d.transferEcosystems);
          if (d.ecosystemTransfers?.length) await db.ecosystemTransfers.bulkPut(d.ecosystemTransfers);
          if (d.cardTransfers?.length) await db.cardTransfers.bulkPut(d.cardTransfers);
          if (d.transferBonuses?.length) await db.transferBonuses.bulkPut(d.transferBonuses);
          if (d.userCards?.length) await db.userCards.bulkPut(d.userCards);
          if (d.pointValuations?.length) await db.pointValuations.bulkPut(d.pointValuations);
          if (d.appSettings?.length) await db.appSettings.bulkPut(d.appSettings);
          if (d.cards?.length || d.userCards?.length) {
            await db.appSettings.delete("localDataCleared");
          }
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
    await clearLocalDatabase();
    refresh();
  }, [refresh]);

  const seedSampleBonusesOnly = React.useCallback(async () => {
    const cached = ensureDefaultStateCache();
    await db.transferBonuses.bulkPut(cached.transferBonuses);
    refresh();
  }, [refresh]);

  const loadStarterWalletCards = React.useCallback(async () => {
    const [cardCount, clearedSetting] = await Promise.all([
      db.cards.count(),
      db.appSettings.get("localDataCleared"),
    ]);

    if (clearedSetting?.value === "true" || cardCount === 0) {
      await restoreCachedDefaultStateToDb();
    }

    const starterCards = getStarterUserCards();
    const existing = await db.userCards.toArray();
    const ownedCardIds = new Set(existing.map((u) => u.cardId));
    const missing = starterCards.filter((sc) => !ownedCardIds.has(sc.cardId));
    if (missing.length > 0) {
      await db.userCards.bulkPut(missing);
    }
    refresh();
  }, [refresh]);

  const restoreDefaultWalletCards = loadStarterWalletCards;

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
    setBenefitAnnualUsage,
    setBenefitMonthCompletion,
    setAllBenefitMonthsCompletion,
    setBenefitQuarterCompletion,
    setAllBenefitQuartersCompletion,
    advanceBenefitPeriod,
    resetBenefitsUsage,
    resetCardToDefault,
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
    updateCardValuation,
    applyValuationPreset,
    resetPointValuations,
    updateOptimizerMonthlySpend,
    resetOptimizerMonthlySpend,
    exportDatabaseBackup,
    importDatabaseBackup,
    syncDefaultCatalog,
    resetAllData,
    seedSampleBonusesOnly,
    loadStarterWalletCards,
    restoreDefaultWalletCards,
  };
}

