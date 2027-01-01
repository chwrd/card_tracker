"use client";

import * as React from "react";
import {
  BREAK_EVEN_MODE_STORAGE_KEY,
  PRERENDER_SAFE_FALLBACK_DATE,
  calculateCardBreakEven,
  calculateWalletBreakEven,
  type BreakEvenCard,
  type BreakEvenMode,
  type BreakEvenResult,
  type BreakEvenRewardCard,
} from "@/lib/break-even";
import {
  useCatalogData,
  useSyncMetadata,
  useValuationsSettings,
  useWalletCards,
} from "@/lib/hooks/use-tracker-data";
import { parseLocalDate, type CreditRecoveryPeriod } from "@/lib/utils";
import type { ValuationResolverContext } from "@/lib/valuations";
import type {
  PointValuation,
  SpendCategory,
  TransferEcosystem,
  TransferPartner,
  WalletCardWithDetails,
} from "@/lib/types";

const BREAK_EVEN_MODE_CHANGE_EVENT = "howcard-breakeven-mode-change";
const PREHYDRATION_REFERENCE_DATE = PRERENDER_SAFE_FALLBACK_DATE;

function subscribeBreakEvenMode(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(BREAK_EVEN_MODE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(BREAK_EVEN_MODE_CHANGE_EVENT, callback);
  };
}

function getBreakEvenModeSnapshot(): BreakEvenMode {
  try {
    const saved = localStorage.getItem(BREAK_EVEN_MODE_STORAGE_KEY);
    if (saved === "combined" || saved === "credits-only") {
      return saved;
    }
  } catch {
    // ignore storage access errors
  }
  return "combined";
}

function getBreakEvenModeServerSnapshot(): BreakEvenMode {
  return "combined";
}

/**
 * SSR-safe hook managing the persisted break-even calculation mode (`combined` | `credits-only`)
 * synced across tabs and components via `useSyncExternalStore`.
 */
export function useBreakEvenMode() {
  const mode = React.useSyncExternalStore(
    subscribeBreakEvenMode,
    getBreakEvenModeSnapshot,
    getBreakEvenModeServerSnapshot
  );

  const setMode = React.useCallback((nextMode: BreakEvenMode) => {
    try {
      localStorage.setItem(BREAK_EVEN_MODE_STORAGE_KEY, nextMode);
    } catch {
      // ignore storage write errors
    }
    window.dispatchEvent(new Event(BREAK_EVEN_MODE_CHANGE_EVENT));
  }, []);

  return { mode, setMode };
}

export interface UseBreakEvenOverrides {
  activeWalletCards?: WalletCardWithDetails[];
  optimizerMonthlySpend?: Partial<Record<SpendCategory, number>>;
  pointValuations?: PointValuation[];
  programValuations?: Record<string, number>;
  transferPartners?: TransferPartner[];
  transferEcosystems?: TransferEcosystem[];
  todayStr?: string;
  loading?: boolean;
  includePortalAndPromoRates?: boolean;
  creditRecoveryPeriod?: CreditRecoveryPeriod;
}

export interface BreakEvenHookResult {
  mode: BreakEvenMode;
  setMode: (mode: BreakEvenMode) => void;
  loading: boolean;
  hasBudgetData: boolean;
  summary: BreakEvenResult;
  byCardId: Map<string, BreakEvenResult>;
  getCardBreakEven: (
    card: BreakEvenCard,
    options?: {
      walletCardsForPooling?: BreakEvenRewardCard[];
      annualFeeWaived?: boolean;
      renewalDate?: string;
    }
  ) => BreakEvenResult;
  valuationCtx: ValuationResolverContext;
}

/**
 * Computes portfolio-wide and per-card annual fee break-even metrics from `useTrackerData()`
 * with optional state overrides (e.g. optimistic wallet cards on the Dashboard).
 */
export function useBreakEven(
  overrides?: UseBreakEvenOverrides
): BreakEvenHookResult {
  const { loading: syncLoading, todayStr: syncTodayStr } = useSyncMetadata();
  const { activeWalletCards: walletActiveCards } = useWalletCards();
  const {
    optimizerMonthlySpend: valMonthlySpend,
    pointValuations: valPointValuations,
    programValuations: valProgramValuations,
    creditRecoveryPeriod: valCreditRecoveryPeriod,
  } = useValuationsSettings();
  const {
    transferPartners: catTransferPartners,
    transferEcosystems: catTransferEcosystems,
  } = useCatalogData();
  const { mode, setMode } = useBreakEvenMode();

  const activeWalletCards =
    overrides?.activeWalletCards ?? walletActiveCards;
  const optimizerMonthlySpend =
    overrides?.optimizerMonthlySpend ?? valMonthlySpend;
  const pointValuations = overrides?.pointValuations ?? valPointValuations;
  const programValuations =
    overrides?.programValuations ?? valProgramValuations;
  const transferPartners =
    overrides?.transferPartners ?? catTransferPartners;
  const transferEcosystems =
    overrides?.transferEcosystems ?? catTransferEcosystems;
  const todayStr = overrides?.todayStr ?? syncTodayStr;
  const loading = overrides?.loading ?? syncLoading;
  const includePortalAndPromoRates = overrides?.includePortalAndPromoRates;
  const creditRecoveryPeriod =
    overrides?.creditRecoveryPeriod ?? valCreditRecoveryPeriod;

  const valuationCtx = React.useMemo<ValuationResolverContext>(
    () => ({
      pointValuations,
      programValuations,
      transferPartners,
      transferEcosystems,
    }),
    [pointValuations, programValuations, transferPartners, transferEcosystems]
  );

  const referenceDate = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : PREHYDRATION_REFERENCE_DATE),
    [todayStr]
  );

  const { walletCards, renewalDatesByCardId, annualFeeWaivedByCardId } = React.useMemo(() => {
    const cardsList: BreakEvenCard[] = [];
    const renewals = new Map<string, string>();
    const waived = new Map<string, boolean>();
    for (const w of activeWalletCards) {
      cardsList.push(w.card);
      if (w.userCard.renewalDate) renewals.set(w.card.id, w.userCard.renewalDate);
      if (w.userCard.annualFeeWaived) waived.set(w.card.id, true);
    }
    return {
      walletCards: cardsList,
      renewalDatesByCardId: renewals,
      annualFeeWaivedByCardId: waived,
    };
  }, [activeWalletCards]);

  const walletResult = React.useMemo(
    () =>
      calculateWalletBreakEven({
        cards: walletCards,
        optimizerMonthlySpend,
        valuationCtx,
        mode,
        referenceDate,
        renewalDatesByCardId,
        annualFeeWaivedByCardId,
        creditRecoveryPeriod,
        includePortalAndPromoRates,
      }),
    [
      walletCards,
      optimizerMonthlySpend,
      valuationCtx,
      mode,
      referenceDate,
      renewalDatesByCardId,
      annualFeeWaivedByCardId,
      creditRecoveryPeriod,
      includePortalAndPromoRates,
    ]
  );

  const getCardBreakEven = React.useCallback(
    (
      card: BreakEvenCard,
      options?: {
        walletCardsForPooling?: BreakEvenRewardCard[];
        annualFeeWaived?: boolean;
        renewalDate?: string;
      }
    ): BreakEvenResult => {
      const existing = walletResult.byCardId.get(card.id);
      if (
        existing &&
        !options?.walletCardsForPooling &&
        options?.annualFeeWaived === undefined &&
        options?.renewalDate === undefined
      ) {
        return existing;
      }
      const waived =
        options?.annualFeeWaived ?? annualFeeWaivedByCardId.get(card.id) ?? false;
      const renewalDate =
        options?.renewalDate ?? renewalDatesByCardId.get(card.id);
      return calculateCardBreakEven({
        card,
        mode,
        referenceDate,
        renewalDate,
        annualFeeWaived: waived,
        creditRecoveryPeriod,
        estimatedRewardsYield: existing?.estimatedRewardsYield,
        hasBudgetData: walletResult.summary.hasBudgetData,
        optimizerMonthlySpend,
        valuationCtx,
        walletCardsForPooling: options?.walletCardsForPooling ?? walletCards,
        includePortalAndPromoRates,
      });
    },
    [
      walletResult.byCardId,
      walletResult.summary.hasBudgetData,
      annualFeeWaivedByCardId,
      renewalDatesByCardId,
      mode,
      referenceDate,
      creditRecoveryPeriod,
      optimizerMonthlySpend,
      valuationCtx,
      walletCards,
      includePortalAndPromoRates,
    ]
  );

  return {
    mode,
    setMode,
    loading,
    hasBudgetData: walletResult.summary.hasBudgetData,
    summary: walletResult.summary,
    byCardId: walletResult.byCardId,
    getCardBreakEven,
    valuationCtx,
  };
}
