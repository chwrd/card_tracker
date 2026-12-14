"use client";

import * as React from "react";
import {
  OPTIMIZER_SPEND_CHANGE_EVENT,
  getBonusStatus,
  useBenefitUsage,
  useCatalogData,
  useDatabaseActions,
  useSyncMetadata,
  useTransferBonuses,
  useValuationsSettings,
  useWalletCards,
  useWalletMembership,
  type BenefitUsageSlice,
  type BonusStatus,
  type CatalogDataSlice,
  type CreateCustomCardInput,
  type DatabaseActionsValue,
  type SyncMetadataSlice,
  type TransferBonusesSlice,
  type ValuationsSettingsSlice,
  type WalletCardsSlice,
  type WalletMembershipSlice,
} from "@/components/providers/database-provider";
import { DEFAULT_MONTHLY_SPEND, EMPTY_MONTHLY_SPEND } from "@/lib/default-cache";
import type {
  Benefit,
  CardTransfer,
  CreditCard,
  EarnRate,
  EcosystemTransfer,
  PointValuation,
  SpendCategory,
  TransferBonus,
  TransferEcosystem,
  TransferPartner,
  UserCard,
} from "@/lib/types";

declare module "@/lib/types" {
  interface CardTransfer {
    ratioDisplay?: string;
  }
}

export {
  DEFAULT_MONTHLY_SPEND,
  EMPTY_MONTHLY_SPEND,
  OPTIMIZER_SPEND_CHANGE_EVENT,
  getBonusStatus,
  useDatabaseActions,
  useWalletMembership,
  useWalletCards,
  useBenefitUsage,
  useTransferBonuses,
  useValuationsSettings,
  useSyncMetadata,
  useCatalogData,
};

export type {
  BonusStatus,
  BenefitUsageSlice,
  CatalogDataSlice,
  CreateCustomCardInput,
  DatabaseActionsValue,
  SyncMetadataSlice,
  TransferBonusesSlice,
  ValuationsSettingsSlice,
  WalletCardsSlice,
  WalletMembershipSlice,
};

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

/**
 * Backward-compatible composite hook subscribing to all tracker slices and actions.
 * Prefer granular slice hooks (`useWalletMembership`, `useWalletCards`, `useBenefitUsage`,
 * `useTransferBonuses`, `useValuationsSettings`, `useSyncMetadata`, `useCatalogData`,
 * `useDatabaseActions`) in new or optimized components to avoid unnecessary re-renders.
 */
export function useTrackerData() {
  const actions = useDatabaseActions();
  const syncMeta = useSyncMetadata();
  const catalog = useCatalogData();
  const wallet = useWalletCards();
  const benefitSlice = useBenefitUsage();
  const bonusSlice = useTransferBonuses();
  const valuations = useValuationsSettings();

  return React.useMemo(
    () => ({
      // TrackerState fields
      loading: syncMeta.loading,
      cards: catalog.cards,
      earnRates: catalog.earnRates,
      benefits: benefitSlice.benefits,
      transferPartners: catalog.transferPartners,
      transferEcosystems: catalog.transferEcosystems,
      ecosystemTransfers: catalog.ecosystemTransfers,
      cardTransfers: catalog.cardTransfers,
      transferBonuses: bonusSlice.transferBonuses,
      userCards: wallet.userCards,
      pointValuations: valuations.pointValuations,
      programValuations: valuations.programValuations,
      optimizerMonthlySpend: valuations.optimizerMonthlySpend,
      todayStr: syncMeta.todayStr,
      lastDailySyncAt: syncMeta.lastDailySyncAt,
      nextDailySyncAt: syncMeta.nextDailySyncAt,

      // Derived fields
      cardMap: catalog.cardMap,
      partnerMap: catalog.partnerMap,
      cardsWithDetails: catalog.cardsWithDetails,
      allCardsWithDetails: catalog.allCardsWithDetails,
      cardDetailsMap: catalog.cardDetailsMap,
      walletByCardId: wallet.walletByCardId,
      walletCards: wallet.walletCards,
      activeWalletCards: wallet.activeWalletCards,
      valuationsMap: valuations.valuationsMap,
      cardValuationsMap: valuations.cardValuationsMap,
      visibleCardValuations: valuations.visibleCardValuations,
      activeBonuses: bonusSlice.activeBonuses,
      upcomingBonuses: bonusSlice.upcomingBonuses,
      expiredBonuses: bonusSlice.expiredBonuses,

      // Stable actions
      refresh: actions.refresh,
      addCardToWallet: actions.addCardToWallet,
      removeCardFromWallet: actions.removeCardFromWallet,
      updateUserCard: actions.updateUserCard,
      createCustomCard: actions.createCustomCard,
      updateCard: actions.updateCard,
      deleteCustomCard: actions.deleteCustomCard,
      updateBenefitUsage: actions.updateBenefitUsage,
      setBenefitAnnualUsage: actions.setBenefitAnnualUsage,
      setBenefitMonthCompletion: actions.setBenefitMonthCompletion,
      setAllBenefitMonthsCompletion: actions.setAllBenefitMonthsCompletion,
      setBenefitQuarterCompletion: actions.setBenefitQuarterCompletion,
      setAllBenefitQuartersCompletion: actions.setAllBenefitQuartersCompletion,
      advanceBenefitPeriod: actions.advanceBenefitPeriod,
      resetBenefitsUsage: actions.resetBenefitsUsage,
      resetCardToDefault: actions.resetCardToDefault,
      addBenefit: actions.addBenefit,
      updateBenefit: actions.updateBenefit,
      deleteBenefit: actions.deleteBenefit,
      addEarnRate: actions.addEarnRate,
      updateEarnRate: actions.updateEarnRate,
      deleteEarnRate: actions.deleteEarnRate,
      upsertCardTransfer: actions.upsertCardTransfer,
      deleteCardTransfer: actions.deleteCardTransfer,
      addTransferPartner: actions.addTransferPartner,
      addTransferBonus: actions.addTransferBonus,
      updateTransferBonus: actions.updateTransferBonus,
      deleteTransferBonus: actions.deleteTransferBonus,
      updatePointValuation: actions.updatePointValuation,
      updateCardValuation: actions.updateCardValuation,
      applyValuationPreset: actions.applyValuationPreset,
      resetPointValuations: actions.resetPointValuations,
      updateOptimizerMonthlySpend: actions.updateOptimizerMonthlySpend,
      resetOptimizerMonthlySpend: actions.resetOptimizerMonthlySpend,
      exportDatabaseBackup: actions.exportDatabaseBackup,
      importDatabaseBackup: actions.importDatabaseBackup,
      syncDefaultCatalog: actions.syncDefaultCatalog,
      resetAllData: actions.resetAllData,
      seedSampleBonusesOnly: actions.seedSampleBonusesOnly,
      loadStarterWalletCards: actions.loadStarterWalletCards,
      removeStarterWalletCards: actions.removeStarterWalletCards,
      restoreDefaultWalletCards: actions.restoreDefaultWalletCards,
    }),
    [actions, syncMeta, catalog, wallet, benefitSlice, bonusSlice, valuations]
  );
}
