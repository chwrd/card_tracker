"use client";

import * as React from "react";
import {
  useBenefitUsage,
  useCatalogData,
  useDatabaseActions,
  useSyncMetadata,
  useTransferBonuses,
  useValuationsSettings,
  useWalletCards,
  useWalletMembership,
  type BenefitUsageSlice,
  type CatalogDataSlice,
  type CreateCustomCardInput,
  type DatabaseActionsValue,
  type SyncMetadataSlice,
  type TransferBonusesSlice,
  type ValuationsSettingsSlice,
  type WalletCardsSlice,
  type WalletMembershipSlice,
} from "@/components/providers/database-provider";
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
import type { CreditRecoveryPeriod, HideableNavRoute } from "@/lib/utils";

export {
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
  hideGlobalEntryCredits: boolean;
  creditRecoveryPeriod: CreditRecoveryPeriod;
  hiddenNavRoutes: HideableNavRoute[];
  hideThemeToggle: boolean;
  hideReportIssue: boolean;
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
      hideGlobalEntryCredits: valuations.hideGlobalEntryCredits,
      creditRecoveryPeriod: valuations.creditRecoveryPeriod,
      hiddenNavRoutes: valuations.hiddenNavRoutes,
      hideThemeToggle: valuations.hideThemeToggle,
      hideReportIssue: valuations.hideReportIssue,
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
      setBenefitMonthsCompletion: actions.setBenefitMonthsCompletion,
      setAllBenefitMonthsCompletion: actions.setAllBenefitMonthsCompletion,
      setBenefitQuarterCompletion: actions.setBenefitQuarterCompletion,
      setBenefitQuartersCompletion: actions.setBenefitQuartersCompletion,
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
      updateOptimizerCategorySpend: actions.updateOptimizerCategorySpend,
      resetOptimizerMonthlySpend: actions.resetOptimizerMonthlySpend,
      setHideGlobalEntryCredits: actions.setHideGlobalEntryCredits,
      setCreditRecoveryPeriod: actions.setCreditRecoveryPeriod,
      setHiddenNavRoutes: actions.setHiddenNavRoutes,
      toggleHiddenNavRoute: actions.toggleHiddenNavRoute,
      setHideThemeToggle: actions.setHideThemeToggle,
      setHideReportIssue: actions.setHideReportIssue,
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
