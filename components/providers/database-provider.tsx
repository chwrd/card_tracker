"use client";

import * as React from "react";
import { db } from "@/lib/db";
import { TARGET_CARD_ID_SET } from "@/lib/catalog-constants";
import {
  BACKUP_SCHEMA_VERSION,
  LEGACY_FULL_BACKUP_SCHEMA_VERSION,
  validateBackupPayload,
  type ValidatedBackupPayload,
} from "@/lib/backup-validation";
import {
  buildDeltaBackupData,
  DELETED_CATALOG_IDS_SETTING_KEY,
  hasAnyDeletedCatalogIds,
  mergeDeletedCatalogIds,
  parseDeletedCatalogIds,
  toCompactDeletedIds,
} from "@/lib/backup-delta";
import { loadSeedCatalog } from "@/lib/data-loaders";
import {
  DEFAULT_MONTHLY_SPEND,
  EMPTY_MONTHLY_SPEND,
} from "@/lib/spend-defaults";
import { isValidIsoDateString } from "@/lib/input-validation";
import {
  advanceResetDate,
  benefitNeedsActivationDate,
  calculateBenefitUsedValue,
  cn,
  convertPerceivedUsedToRawUsed,
  CREDIT_RECOVERY_PERIOD_SETTING_KEY,
  CURATED_CATALOG_CARD_COUNT,
  type CreditRecoveryPeriod,
  formatCurrency,
  formatRatio,
  generateId,
  getAnnualAnniversaryCycle,
  getBonusStatus,
  type BonusStatus,
  getAnnualBenefitCycleYear,
  getBenefitMonthKey,
  getBenefitMonthlyValue,
  getBenefitPerceivedValue,
  getBenefitQuarterKey,
  getBenefitQuarterlyValue,
  getBenefitRawAnnualValueUsed,
  getFourYearRedeemedYears,
  getNextAnnualRefreshDate,
  getNextResetDate,
  HIDE_GLOBAL_ENTRY_CREDITS_SETTING_KEY,
  HIDE_REPORT_ISSUE_SETTING_KEY,
  HIDE_THEME_TOGGLE_SETTING_KEY,
  HIDDEN_NAV_ROUTES_SETTING_KEY,
  isAnnualCredit,
  isBenefitEnded,
  isTrustedTravelerCredit,
  isYearTrackedCredit,
  parseHiddenNavRoutes,
  parseLocalDate,
  pruneFourYearCooldownEntries,
  reconcileFourYearBenefitState,
  toISODateString,
  type HideableNavRoute,
} from "@/lib/utils";
import {
  mergeTransferDatabaseIntoDb,
  mergeDailySnapshotIntoDb,
  type TransferDatabasePayload,
} from "@/lib/db-sync";
import {
  CARDAPI_SLUG_TO_CARD_ID,
  SUPERSEDED_CARDAPI_IDS,
} from "@/lib/cardapi-mapping";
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
  LiveCardCandidate,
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
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

export const OPTIMIZER_SPEND_CHANGE_EVENT = "howcard-optimizer-spend-change";

export { getBonusStatus, type BonusStatus };

export interface ToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  type?: "info" | "success" | "warning";
  duration?: number;
  action?: ToastAction;
}

const MAX_ACTIVE_TOASTS = 4;
let activeToasts: ToastItem[] = [];
const toastListeners = new Set<() => void>();
const toastTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function showToast(toast: Omit<ToastItem, "id"> & { id?: string }): string {
  const id = toast.id || Math.random().toString(36).slice(2, 9);
  const existingTimer = toastTimers.get(id);
  if (existingTimer) {
    clearTimeout(existingTimer);
    toastTimers.delete(id);
  }
  const newToast: ToastItem = {
    id,
    title: toast.title,
    message: toast.message,
    type: toast.type || "info",
    duration: toast.duration ?? 6000,
    action: toast.action,
  };
  const filtered = activeToasts.filter((t) => t.id !== id);
  const next = [...filtered, newToast];
  if (next.length > MAX_ACTIVE_TOASTS) {
    const evicted = next.slice(0, next.length - MAX_ACTIVE_TOASTS);
    for (const item of evicted) {
      const timer = toastTimers.get(item.id);
      if (timer) {
        clearTimeout(timer);
        toastTimers.delete(item.id);
      }
    }
    activeToasts = next.slice(next.length - MAX_ACTIVE_TOASTS);
  } else {
    activeToasts = next;
  }
  toastListeners.forEach((fn) => fn());

  if (newToast.duration && newToast.duration > 0) {
    const timer = setTimeout(() => {
      toastTimers.delete(id);
      dismissToast(id);
    }, newToast.duration);
    toastTimers.set(id, timer);
  }
  return id;
}

export function dismissToast(id: string): void {
  const timer = toastTimers.get(id);
  if (timer) {
    clearTimeout(timer);
    toastTimers.delete(id);
  }
  activeToasts = activeToasts.filter((t) => t.id !== id);
  toastListeners.forEach((fn) => fn());
}

function subscribeToasts(callback: () => void) {
  toastListeners.add(callback);
  return () => {
    toastListeners.delete(callback);
  };
}

const emptyToastsSnapshot: ToastItem[] = [];
function getToastsSnapshot(): ToastItem[] {
  return activeToasts;
}
function getToastsServerSnapshot(): ToastItem[] {
  return emptyToastsSnapshot;
}

export function useToasts(): ToastItem[] {
  return React.useSyncExternalStore(
    subscribeToasts,
    getToastsSnapshot,
    getToastsServerSnapshot
  );
}

function ToastContainer() {
  const toasts = useToasts();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] right-[max(1rem,env(safe-area-inset-right))] z-50 flex flex-col gap-2 pointer-events-none sm:left-auto sm:right-[max(1.25rem,env(safe-area-inset-right))] sm:w-[380px] sm:max-w-[calc(100vw-2.5rem)] lg:bottom-[max(1.25rem,env(safe-area-inset-bottom))]"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === "success";
        const isWarning = toast.type === "warning";
        return (
          <div
            key={toast.id}
            role="status"
            className={cn(
              "pointer-events-auto flex items-center gap-3 rounded-xl border bg-surface px-3.5 py-3 text-foreground shadow-xl transition-all",
              isSuccess
                ? "border-emerald/35"
                : isWarning
                  ? "border-amber/35"
                  : "border-default"
            )}
          >
            <div
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                isSuccess
                  ? "bg-emerald/12 text-emerald"
                  : isWarning
                    ? "bg-amber/12 text-amber"
                    : "bg-elevated text-muted-foreground"
              )}
            >
              {isSuccess ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : isWarning ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <Info className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              {toast.title && (
                <p className="text-xs font-semibold leading-snug text-foreground">
                  {toast.title}
                </p>
              )}
              <p className="text-xs leading-snug text-muted-foreground break-words">
                {toast.message}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    const action = toast.action;
                    dismissToast(toast.id);
                    if (action) {
                      void action.onClick();
                    }
                  }}
                  className="inline-flex min-h-10 lg:min-h-8 items-center justify-center rounded-lg border border-default bg-elevated px-2.5 text-xs font-medium text-foreground transition-colors hover:border-emerald/40 hover:text-emerald focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="flex h-11 w-11 lg:h-8 lg:w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Dismiss toast"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Benefit Auto-Reset Engine:
 * When a credit's resetDate has passed (or month/quarter rolls over),
 * automatically reset usedValue to 0 and advance resetDate in IndexedDB (`benefits` table).
 * Trigger a toast notification summarizing what reset (e.g. 'Your $10/mo Uber credit is available again').
 * Strict statement credit isolation: b.type === 'credit'.
 */
let activeResetPromise: Promise<{
  resetCount: number;
  resetBenefitNames: string[];
}> | null = null;

export function checkAndResetExpiredBenefits(): Promise<{
  resetCount: number;
  resetBenefitNames: string[];
}> {
  if (activeResetPromise) {
    return activeResetPromise;
  }
  activeResetPromise = runCheckAndResetExpiredBenefits().finally(() => {
    activeResetPromise = null;
  });
  return activeResetPromise;
}

async function runCheckAndResetExpiredBenefits(): Promise<{
  resetCount: number;
  resetBenefitNames: string[];
}> {
  try {
    const today = new Date();
    const todayStr = toISODateString(today);
    const benefitsToUpdate: Benefit[] = [];
    const resetCreditsForNotification: {
      benefit: Benefit;
      cardName: string;
      amountStr: string;
      isOwned: boolean;
    }[] = [];

    await db.transaction(
      "rw",
      [db.benefits, db.cards, db.userCards],
      async () => {
        const [allBenefits, allCards, userCards] = await Promise.all([
          db.benefits.toArray(),
          db.cards.toArray(),
          db.userCards.toArray(),
        ]);

        const cardMap = new Map(allCards.map((c) => [c.id, c]));
        const userCardRenewalMap = new Map<string, string>();
        const ownedCardIds = new Set<string>();
        for (const u of userCards) {
          if (u.isActive !== false) {
            ownedCardIds.add(u.cardId);
          }
          if (u.renewalDate) {
            userCardRenewalMap.set(u.cardId, u.renewalDate);
          }
        }

        // Strict statement credit isolation per knowledgeai.md: b.type === 'credit'
        const credits = allBenefits.filter((b) => b.type === "credit");

        for (const b of credits) {
          // Do not auto-reset non-recurring one-time credits or permanently ended credits
          if (b.resetPeriod === "one_time") continue;
          if (isBenefitEnded(b, today)) continue;
          if (b.resetPeriod === "four_years" || isTrustedTravelerCredit(b)) {
            // 4-year (Global Entry/TSA PreCheck/NEXUS) credits reset 4 years after redemption.
            // Never auto-advance resetDate on reload so the stored redemption date is preserved.
            if (b.usedValue > 0 && b.resetDate && b.resetDate <= todayStr) {
              benefitsToUpdate.push({ ...b, usedValue: 0 });
            }
            continue;
          }
          const isAnn = isAnnualCredit(b);
          if (!b.resetDate || (isAnn ? b.resetDate > todayStr : b.resetDate >= todayStr)) continue;

          const renewalDate = isAnn ? userCardRenewalMap.get(b.cardId) : undefined;
          let nextResetDate = b.resetDate;
          if (isAnn && renewalDate) {
            nextResetDate = getNextAnnualRefreshDate(renewalDate, today);
          } else {
            // resetDate is strictly in the past (or anniversary day for annual): advance resetDate
            let safety = 0;
            while ((isAnn ? nextResetDate <= todayStr : nextResetDate < todayStr) && safety < 120) {
              nextResetDate = advanceResetDate(nextResetDate, b.resetPeriod);
              safety++;
            }
          }

          let updatedUsedValue = 0;
          let updatedAnnualCompletion = b.annualCompletion;
          if (b.resetPeriod === "monthly" || b.resetPeriod === "quarterly") {
            updatedUsedValue = calculateBenefitUsedValue(b, today.getFullYear());
          } else if (b.resetPeriod === "semi_annual") {
            const parsedOldReset = parseLocalDate(b.resetDate);
            const oldResetYear = Number.isNaN(parsedOldReset.getTime())
              ? today.getFullYear() - 1
              : parsedOldReset.getFullYear();
            const currentYearKey = String(today.getFullYear());
            if (oldResetYear === today.getFullYear()) {
              // H1 -> H2 inside the same calendar year: keep H1 usage in annual total
              updatedUsedValue =
                b.annualCompletion && currentYearKey in b.annualCompletion
                  ? Math.max(0, Number(b.annualCompletion[currentYearKey]) || 0)
                  : Math.max(0, b.usedValue);
            } else if (
              b.annualCompletion &&
              Object.prototype.hasOwnProperty.call(b.annualCompletion, currentYearKey)
            ) {
              updatedAnnualCompletion = { ...b.annualCompletion };
              delete updatedAnnualCompletion[currentYearKey];
            }
          } else if (b.resetPeriod === "calendar_year") {
            const currentYearKey = String(today.getFullYear());
            if (
              b.annualCompletion &&
              Object.prototype.hasOwnProperty.call(b.annualCompletion, currentYearKey)
            ) {
              updatedAnnualCompletion = { ...b.annualCompletion };
              delete updatedAnnualCompletion[currentYearKey];
            }
          } else if (isAnn) {
            const parsedOldReset = parseLocalDate(b.resetDate);
            const oldRefDate = Number.isNaN(parsedOldReset.getTime())
              ? today
              : new Date(
                  parsedOldReset.getFullYear(),
                  parsedOldReset.getMonth(),
                  parsedOldReset.getDate() - 1
                );
            const oldCycleStartYear = getAnnualBenefitCycleYear(b, renewalDate, oldRefDate);
            const newCycleStartYear = getAnnualBenefitCycleYear(b, renewalDate, today);
            if (
              oldCycleStartYear !== newCycleStartYear &&
              b.annualCompletion &&
              Object.prototype.hasOwnProperty.call(b.annualCompletion, String(newCycleStartYear))
            ) {
              updatedAnnualCompletion = { ...b.annualCompletion };
              delete updatedAnnualCompletion[String(newCycleStartYear)];
            }
          }

          const updatedBenefit: Benefit = {
            ...b,
            usedValue: updatedUsedValue,
            resetDate: nextResetDate,
            ...(updatedAnnualCompletion !== undefined
              ? { annualCompletion: updatedAnnualCompletion }
              : {}),
          };
          benefitsToUpdate.push(updatedBenefit);

          const perceivedAnnual = getBenefitPerceivedValue(b);
          if (perceivedAnnual <= 0) continue;

          const card = cardMap.get(b.cardId);
          const cardName = card ? card.name : "Card";

          let amountStr = formatCurrency(perceivedAnnual);
          if (b.resetPeriod === "monthly") {
            amountStr = `${formatCurrency(getBenefitMonthlyValue(b))}/mo`;
          } else if (b.resetPeriod === "quarterly") {
            amountStr = `${formatCurrency(getBenefitQuarterlyValue(b))}/quarter`;
          } else if (b.resetPeriod === "semi_annual") {
            amountStr = `${formatCurrency(Math.round(perceivedAnnual / 2))} semi-annual`;
          } else if (b.resetPeriod === "annual" || b.resetPeriod === "cardmember_year") {
            amountStr = `${formatCurrency(perceivedAnnual)} annual`;
          }

          resetCreditsForNotification.push({
            benefit: b,
            cardName,
            amountStr,
            isOwned: ownedCardIds.has(b.cardId),
          });
        }

        if (benefitsToUpdate.length > 0) {
          await db.benefits.bulkPut(benefitsToUpdate);
        }
      }
    );

    // Trigger toast notification summarizing what reset
    if (resetCreditsForNotification.length > 0) {
      const walletReset = resetCreditsForNotification.filter((r) => r.isOwned);
      const listToNotify = walletReset.length > 0 ? walletReset : resetCreditsForNotification;

      const formatItemLabel = (item: (typeof resetCreditsForNotification)[number]) => {
        const hasCreditWord = item.benefit.name.toLowerCase().includes("credit");
        return `${item.amountStr} ${item.benefit.name}${hasCreditWord ? "" : " credit"}`;
      };

      let message = "";
      if (listToNotify.length === 1) {
        message = `Your ${formatItemLabel(listToNotify[0])} is available again.`;
      } else if (listToNotify.length === 2) {
        message = `Your ${formatItemLabel(listToNotify[0])} and ${formatItemLabel(listToNotify[1])} are available again.`;
      } else if (listToNotify.length === 3) {
        message = `Your ${formatItemLabel(listToNotify[0])}, ${formatItemLabel(listToNotify[1])}, and ${formatItemLabel(listToNotify[2])} are available again.`;
      } else {
        const preview = listToNotify.slice(0, 2).map(formatItemLabel).join(", ");
        const remaining = listToNotify.length - 2;
        message = `Your credits have reset: ${preview}, and ${remaining} more are available again.`;
      }

      showToast({
        type: "success",
        title: "Credit Reset",
        message,
        duration: 7000,
      });
    }

    return {
      resetCount: benefitsToUpdate.length,
      resetBenefitNames: resetCreditsForNotification.map((r) => r.benefit.name),
    };
  } catch (err) {
    console.error("Auto-reset benefits error:", err);
    return { resetCount: 0, resetBenefitNames: [] };
  }
}

interface DatabaseContextValue {
  isReady: boolean;
  refreshKey: number;
  refresh: () => void;
  showToast: typeof showToast;
  checkAndResetExpiredBenefits: typeof checkAndResetExpiredBenefits;
}

const DatabaseContext = React.createContext<DatabaseContextValue>({
  isReady: false,
  refreshKey: 0,
  refresh: () => {},
  showToast,
  checkAndResetExpiredBenefits,
});

export function useDatabaseContext() {
  return React.useContext(DatabaseContext);
}

export interface SeedDefaultsOptions {
  includeWallet?: boolean;
  includeBonuses?: boolean;
  includeValuations?: boolean;
}

type SeedCatalogModule = Awaited<ReturnType<typeof loadSeedCatalog>>;

const ALL_DB_TABLES = [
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
] as const;

let seedQueueTail: Promise<void> = Promise.resolve();

export function seedMissingDefaults(
  options: boolean | SeedDefaultsOptions = true
): Promise<void> {
  const run = seedQueueTail.then(() => runSeedMissingDefaults(options));
  seedQueueTail = run.catch(() => {});
  return run;
}

async function runSeedMissingDefaults(
  options: boolean | SeedDefaultsOptions = true
): Promise<void> {
  const seed = await loadSeedCatalog();
  await db.transaction("rw", [...ALL_DB_TABLES], async () => {
    await applySeedMissingDefaultsInTx(seed, options);
  });
}

/**
 * Pure Dexie transaction body for merging catalog defaults.
 * Caller MUST hold a read-write transaction covering all 11 tables in ALL_DB_TABLES
 * and MUST pre-load `seed` via `loadSeedCatalog()` before opening the transaction.
 */
async function applySeedMissingDefaultsInTx(
  seed: SeedCatalogModule,
  options: boolean | SeedDefaultsOptions = true
): Promise<void> {
  const {
    PARTNER_IDS,
    RETIRED_BENEFIT_IDS,
    RETIRED_EARN_RATE_IDS,
    SEED_VERSION,
    TARGET_CARD_ID_SET: SEED_TARGET_CARD_ID_SET,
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
  } = seed;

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
    deletedCatalogIdsSetting,
  ] = await Promise.all([
    db.cards.toArray(),
    db.earnRates.toArray(),
    db.benefits.toArray(),
    db.transferPartners.toArray(),
    db.cardTransfers.toArray(),
    db.pointValuations.toArray(),
    db.userCards.toArray(),
    db.transferBonuses.toArray(),
    db.appSettings.get(DELETED_CATALOG_IDS_SETTING_KEY),
  ]);

  const deletedCatalogIds = parseDeletedCatalogIds(deletedCatalogIdsSetting?.value);
  const deletedBenefitIdSet = new Set(deletedCatalogIds.benefitIds);
  const deletedEarnRateIdSet = new Set(deletedCatalogIds.earnRateIds);
  const deletedBonusIdSet = new Set(deletedCatalogIds.bonusIds);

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
    SEED_TARGET_CARD_ID_SET.has(c.id)
  );
  const cardsNeedingEcosystemSync = existingCards
    .filter((existing) => !SEED_TARGET_CARD_ID_SET.has(existing.id))
    .map((existing) => {
      const def = defaultCardMap.get(existing.id);
      if (!def) return null;
      let needsUpdate = false;
      const updated = { ...existing };
      if (
        existing.ecosystemId !== def.ecosystemId ||
        existing.transferRatioScale !== def.transferRatioScale
      ) {
        updated.ecosystemId = def.ecosystemId;
        updated.transferRatioScale = def.transferRatioScale;
        needsUpdate = true;
      }
      if (def.imageUrl && existing.imageUrl !== def.imageUrl) {
        updated.imageUrl = def.imageUrl;
        needsUpdate = true;
      }
      if (!existing.isCustom && def.color && existing.color !== def.color) {
        updated.color = def.color;
        needsUpdate = true;
      }
      if (def.annualFee !== undefined && existing.annualFee !== def.annualFee) {
        updated.annualFee = def.annualFee;
        needsUpdate = true;
      }
      if (def.externalSlug && existing.externalSlug !== def.externalSlug) {
        updated.externalSlug = def.externalSlug;
        needsUpdate = true;
      }
      if (def.pointsCurrency && existing.pointsCurrency !== def.pointsCurrency) {
        updated.pointsCurrency = def.pointsCurrency;
        updated.pointsCurrencyName = def.pointsCurrencyName;
        needsUpdate = true;
      }
      if (def.name && existing.name !== def.name) {
        updated.name = def.name;
        needsUpdate = true;
      }
      if (def.fullName !== undefined && existing.fullName !== def.fullName) {
        updated.fullName = def.fullName;
        needsUpdate = true;
      }
      return needsUpdate ? updated : null;
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);
  const missingEarnRates = defaultEarnRates.filter(
    (e) =>
      !deletedEarnRateIdSet.has(e.id) &&
      (!earnRateIds.has(e.id) || SEED_TARGET_CARD_ID_SET.has(e.cardId))
  );
  const defaultEarnRateMap = new Map(defaultEarnRates.map((e) => [e.id, e]));
  const earnRatesNeedingSync = existingEarnRates
    .map((existing) => {
      if (deletedEarnRateIdSet.has(existing.id)) return null;
      const def = defaultEarnRateMap.get(existing.id);
      if (!def) return null;
      if (
        existing.multiplier !== def.multiplier ||
        existing.categoryLabel !== def.categoryLabel ||
        existing.category !== def.category
      ) {
        return {
          ...existing,
          multiplier: def.multiplier,
          categoryLabel: def.categoryLabel,
          category: def.category,
        };
      }
      return null;
    })
    .filter((e): e is NonNullable<typeof e> => e !== null);
  const defaultUserCards = getDefaultUserCards();
  const userCardRenewalMap = new Map<string, string>();
  for (const u of defaultUserCards) {
    if (u.renewalDate) userCardRenewalMap.set(u.cardId, u.renewalDate);
  }
  for (const u of existingUserCards) {
    if (u.renewalDate) userCardRenewalMap.set(u.cardId, u.renewalDate);
  }

  const missingOrUpdatedBenefits = defaultBenefits
    .filter(
      (b) =>
        !deletedBenefitIdSet.has(b.id) &&
        (cardIds.has(b.cardId) ||
          missingCards.some((c) => c.id === b.cardId))
    )
    .map((b) => {
      const existing = benefitMap.get(b.id);
      const cardRenewalDate = userCardRenewalMap.get(b.cardId);
      if (existing) {
        const isPeriodUpdated = existing.resetPeriod !== b.resetPeriod;
        const isOneTimeDateUpdated =
          b.resetPeriod === "one_time" && existing.resetDate !== b.resetDate;
        const today = new Date();
        const todayStr = toISODateString(today);
        const isAnnualDue = Boolean(
          isAnnualCredit(b) &&
            cardRenewalDate &&
            existing.resetDate &&
            existing.resetDate <= todayStr
        );
        const isAnnualRenewalMisaligned = Boolean(
          isAnnualCredit(b) &&
            cardRenewalDate &&
            existing.resetDate !== getNextAnnualRefreshDate(cardRenewalDate, today)
        );
        const shouldUpdateResetDate =
          isPeriodUpdated || isOneTimeDateUpdated || isAnnualRenewalMisaligned;
        const resetDate =
          isAnnualRenewalMisaligned && cardRenewalDate
            ? getNextAnnualRefreshDate(cardRenewalDate, today)
            : shouldUpdateResetDate
              ? b.resetDate
              : existing.resetDate;
        let nextUsedValue = existing.usedValue;
        let nextAnnualCompletion = existing.annualCompletion ?? b.annualCompletion;
        if (isAnnualDue && cardRenewalDate) {
          const parsedOldReset = parseLocalDate(existing.resetDate);
          const oldRefDate = Number.isNaN(parsedOldReset.getTime())
            ? today
            : new Date(
                parsedOldReset.getFullYear(),
                parsedOldReset.getMonth(),
                parsedOldReset.getDate() - 1
              );
          const oldCycleStartYear = getAnnualBenefitCycleYear(b, cardRenewalDate, oldRefDate);
          const newCycleStartYear = getAnnualBenefitCycleYear(b, cardRenewalDate, today);
          if (oldCycleStartYear !== newCycleStartYear) {
            nextUsedValue = 0;
            if (
              nextAnnualCompletion &&
              Object.prototype.hasOwnProperty.call(nextAnnualCompletion, String(newCycleStartYear))
            ) {
              nextAnnualCompletion = { ...nextAnnualCompletion };
              delete nextAnnualCompletion[String(newCycleStartYear)];
            }
          }
        }
        return {
          ...b,
          usedValue: nextUsedValue,
          resetDate,
          ...(typeof existing.perceivedValue === "number" && Number.isFinite(existing.perceivedValue)
            ? { perceivedValue: existing.perceivedValue }
            : {}),
          ...(b.endDate ? { endDate: b.endDate } : {}),
          ...(b.endNote ? { endNote: b.endNote } : {}),
          ...(existing.activatedDate ? { activatedDate: existing.activatedDate } : {}),
          ...(existing.isHidden ? { isHidden: true } : {}),
          monthlyCompletion: existing.monthlyCompletion ?? b.monthlyCompletion,
          quarterlyCompletion: existing.quarterlyCompletion ?? b.quarterlyCompletion,
          ...(nextAnnualCompletion ? { annualCompletion: nextAnnualCompletion } : {}),
          ...(existing.redemptionDates ? { redemptionDates: existing.redemptionDates } : {}),
        };
      }
      if (isAnnualCredit(b) && cardRenewalDate) {
        return { ...b, resetDate: getNextAnnualRefreshDate(cardRenewalDate) };
      }
      return b;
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

  if (missingCards.length > 0) await db.cards.bulkPut(missingCards);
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
  // Clean up superseded duplicate cardapi-* cards across catalog entries
  const allExistingCards = await db.cards.toArray();
  const duplicateCardApiCards = allExistingCards.filter((c) => {
    if (!c.id.startsWith("cardapi-")) return false;
    const slug = c.externalSlug || c.id.replace(/^cardapi-/, "");
    return Boolean(CARDAPI_SLUG_TO_CARD_ID[slug]);
  });

  const supersededIdsToDelete = Array.from(
    new Set([...SUPERSEDED_CARDAPI_IDS, ...duplicateCardApiCards.map((c) => c.id)])
  );

  if (supersededIdsToDelete.length > 0) {
    // Migrate any userCards pointing to duplicate cardapi IDs to their canonical card ID
    const allUserCards = await db.userCards.toArray();
    const activeOwnedCardIds = new Set(allUserCards.map((u) => u.cardId));

    for (const uc of allUserCards) {
      if (supersededIdsToDelete.includes(uc.cardId)) {
        const slug = uc.cardId.replace(/^cardapi-/, "");
        const canonicalId = CARDAPI_SLUG_TO_CARD_ID[slug];
        if (canonicalId) {
          if (!activeOwnedCardIds.has(canonicalId)) {
            await db.userCards.update(uc.id, { cardId: canonicalId });
            activeOwnedCardIds.add(canonicalId);
          } else {
            await db.userCards.delete(uc.id);
          }
        }
      }
    }

    await db.cards.bulkDelete(supersededIdsToDelete);
    for (const dupId of supersededIdsToDelete) {
      await db.earnRates.where("cardId").equals(dupId).delete();
    }
  }

  if (RETIRED_EARN_RATE_IDS.length > 0) {
    await db.earnRates.bulkDelete([...RETIRED_EARN_RATE_IDS]);
  }
  if (RETIRED_BENEFIT_IDS.length > 0) {
    await db.benefits.bulkDelete([...RETIRED_BENEFIT_IDS]);
  }
  if (missingEarnRates.length > 0) await db.earnRates.bulkPut(missingEarnRates);
  if (earnRatesNeedingSync.length > 0) await db.earnRates.bulkPut(earnRatesNeedingSync);
  if (missingOrUpdatedBenefits.length > 0) {
    await db.benefits.bulkPut(missingOrUpdatedBenefits);
  }
  if (missingPartners.length > 0) await db.transferPartners.bulkPut(missingPartners);
  if (refreshedPartners.length > 0) await db.transferPartners.bulkPut(refreshedPartners);
  await db.transferEcosystems.bulkPut(defaultEcosystems);
  await db.ecosystemTransfers.bulkPut(defaultEcosystemTransfers);
  if (obsoleteSeedTransferIds.length > 0) {
    await db.cardTransfers.bulkDelete(obsoleteSeedTransferIds);
  }
  if (missingTransfers.length > 0) await db.cardTransfers.bulkPut(missingTransfers);
  if (updatedDefaultTransfers.length > 0) {
    await db.cardTransfers.bulkPut(updatedDefaultTransfers);
  }
  if (missingValuations.length > 0) await db.pointValuations.bulkPut(missingValuations);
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
      if (deletedBonusIdSet.has(def.id)) continue;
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

// ─── Domain Slice Context Types ──────────────────────────────────────────────

export interface WalletMembershipSlice {
  loading: boolean;
  userCards: UserCard[];
  walletByCardId: Map<string, UserCard>;
  activeCardIds: Set<string>;
}

export interface WalletCardsSlice {
  loading: boolean;
  todayStr: string;
  userCards: UserCard[];
  walletByCardId: Map<string, UserCard>;
  walletCards: WalletCardWithDetails[];
  activeWalletCards: WalletCardWithDetails[];
  cardsWithDetails: CardWithDetails[];
  allCardsWithDetails: CardWithDetails[];
  cardDetailsMap: Map<string, CardWithDetails>;
}

export interface BenefitUsageSlice {
  loading: boolean;
  todayStr: string;
  benefits: Benefit[];
  benefitsByCard: Map<string, Benefit[]>;
}

export interface TransferBonusesSlice {
  loading: boolean;
  todayStr: string;
  transferBonuses: TransferBonus[];
  activeBonuses: TransferBonus[];
  upcomingBonuses: TransferBonus[];
  expiredBonuses: TransferBonus[];
}

export interface ValuationsSettingsSlice {
  loading: boolean;
  pointValuations: PointValuation[];
  programValuations: Record<string, number>;
  valuationsMap: Map<PointsCurrency, number>;
  cardValuationsMap: Map<string, CardValuationEntry>;
  visibleCardValuations: CardValuationEntry[];
  optimizerMonthlySpend: Record<SpendCategory, number>;
  hideGlobalEntryCredits: boolean;
  creditRecoveryPeriod: CreditRecoveryPeriod;
  hiddenNavRoutes: HideableNavRoute[];
  hideThemeToggle: boolean;
  hideReportIssue: boolean;
}

export interface SyncMetadataSlice {
  isReady: boolean;
  loading: boolean;
  refreshKey: number;
  todayStr: string;
  lastDailySyncAt: string | null;
  nextDailySyncAt: string | null;
}

export interface CatalogDataSlice {
  loading: boolean;
  todayStr: string;
  cards: CreditCard[];
  earnRates: EarnRate[];
  transferPartners: TransferPartner[];
  transferEcosystems: TransferEcosystem[];
  ecosystemTransfers: EcosystemTransfer[];
  cardTransfers: CardTransfer[];
  cardMap: Map<string, CreditCard>;
  partnerMap: Map<string, TransferPartner>;
  cardsWithDetails: CardWithDetails[];
  allCardsWithDetails: CardWithDetails[];
  cardDetailsMap: Map<string, CardWithDetails>;
}

export interface CreateCustomCardInput {
  name: string;
  issuer: CardIssuer;
  customIssuerName?: string;
  network: CreditCard["network"];
  pointsCurrency: PointsCurrency;
  pointsCurrencyName: string;
  annualFee: number;
  color: string;
  iconEmoji: string;
  addToWallet: boolean;
  renewalDate?: string;
  earnRates?: {
    category: SpendCategory;
    categoryLabel: string;
    multiplier: number;
    capAmount?: number;
    capPeriod?: "monthly" | "quarterly" | "annual";
  }[];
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
}

export interface DatabaseActionsValue {
  refresh: () => void;
  showToast: typeof showToast;
  checkAndResetExpiredBenefits: typeof checkAndResetExpiredBenefits;
  addCardToWallet: (cardId: string, renewalDate?: string, notes?: string) => Promise<void>;
  removeCardFromWallet: (userCardId: string) => Promise<void>;
  updateUserCard: (
    userCardId: string,
    patch: Partial<
      Pick<UserCard, "renewalDate" | "isActive" | "notes" | "addedDate" | "annualFeeWaived">
    >
  ) => Promise<void>;
  createCustomCard: (input: CreateCustomCardInput) => Promise<string>;
  updateCard: (cardId: string, patch: Partial<Omit<CreditCard, "id">>) => Promise<void>;
  deleteCustomCard: (cardId: string) => Promise<void>;
  updateBenefitUsage: (
    benefitId: string,
    usedValue: number,
    resetDate?: string,
    year?: number,
    valueSpace?: "face" | "perceived"
  ) => Promise<void>;
  setBenefitAnnualUsage: (
    benefitId: string,
    year: number,
    usedValue: number,
    resetDate?: string,
    valueSpace?: "face" | "perceived"
  ) => Promise<void>;
  setBenefitMonthCompletion: (
    benefitId: string,
    year: number,
    monthZeroIndexed: number,
    completed: boolean
  ) => Promise<void>;
  setBenefitMonthsCompletion: (
    benefitId: string,
    year: number,
    monthsZeroIndexed: number[],
    completed: boolean
  ) => Promise<void>;
  setAllBenefitMonthsCompletion: (
    benefitId: string,
    year: number,
    completed: boolean
  ) => Promise<void>;
  setBenefitQuarterCompletion: (
    benefitId: string,
    year: number,
    quarterZeroIndexed: number,
    completed: boolean
  ) => Promise<void>;
  setBenefitQuartersCompletion: (
    benefitId: string,
    year: number,
    quartersZeroIndexed: number[],
    completed: boolean
  ) => Promise<void>;
  setAllBenefitQuartersCompletion: (
    benefitId: string,
    year: number,
    completed: boolean
  ) => Promise<void>;
  advanceBenefitPeriod: (benefit: Benefit) => Promise<void>;
  resetBenefitsUsage: (cardId?: string) => Promise<void>;
  resetCardToDefault: (cardId: string) => Promise<void>;
  addBenefit: (benefit: Omit<Benefit, "id">) => Promise<void>;
  updateBenefit: (
    benefitId: string,
    patch: Partial<Omit<Benefit, "id" | "cardId">>
  ) => Promise<void>;
  deleteBenefit: (benefitId: string) => Promise<void>;
  addEarnRate: (rate: Omit<EarnRate, "id">) => Promise<void>;
  updateEarnRate: (
    rateId: string,
    patch: Partial<Omit<EarnRate, "id" | "cardId">>
  ) => Promise<void>;
  deleteEarnRate: (rateId: string) => Promise<void>;
  upsertCardTransfer: (input: {
    cardId: string;
    partnerId: string;
    pointsCurrency: PointsCurrency;
    ratio: number;
    minTransfer?: number;
  }) => Promise<void>;
  deleteCardTransfer: (transferId: string) => Promise<void>;
  addTransferPartner: (input: {
    name: string;
    type: PartnerType;
    program: string;
    alliance?: string;
    logoEmoji: string;
  }) => Promise<string>;
  addTransferBonus: (bonus: Omit<TransferBonus, "id">) => Promise<void>;
  updateTransferBonus: (
    bonusId: string,
    patch: Partial<Omit<TransferBonus, "id">>
  ) => Promise<void>;
  deleteTransferBonus: (bonusId: string) => Promise<void>;
  updatePointValuation: (
    currency: PointsCurrency,
    currencyName: string,
    centsPerPoint: number
  ) => Promise<void>;
  updateCardValuation: (
    entry: Pick<CardValuationEntry, "key" | "kind" | "currency" | "label" | "tpgValuationCpp">,
    centsPerPoint: number
  ) => Promise<void>;
  applyValuationPreset: (preset: ValuationPreset) => Promise<void>;
  resetPointValuations: () => Promise<void>;
  updateOptimizerMonthlySpend: (next: Record<SpendCategory, number>) => Promise<void>;
  updateOptimizerCategorySpend: (category: string, amount: number) => Promise<void>;
  resetOptimizerMonthlySpend: (mode?: "default" | "empty") => Promise<void>;
  setHideGlobalEntryCredits: (hide: boolean) => Promise<void>;
  setCreditRecoveryPeriod: (period: CreditRecoveryPeriod) => Promise<void>;
  setHiddenNavRoutes: (routes: HideableNavRoute[]) => Promise<void>;
  toggleHiddenNavRoute: (href: string) => Promise<void>;
  setHideThemeToggle: (hide: boolean) => Promise<void>;
  setHideReportIssue: (hide: boolean) => Promise<void>;
  exportDatabaseBackup: (options?: { format?: "delta" | "full" }) => Promise<ValidatedBackupPayload>;
  importDatabaseBackup: (backup: DatabaseBackup | unknown, mode: "replace" | "merge") => Promise<void>;
  syncDefaultCatalog: () => Promise<void>;
  resetAllData: () => Promise<void>;
  seedSampleBonusesOnly: () => Promise<void>;
  loadStarterWalletCards: () => Promise<void>;
  removeStarterWalletCards: () => Promise<void>;
  restoreDefaultWalletCards: () => Promise<void>;
}

const DatabaseActionsContext = React.createContext<DatabaseActionsValue | null>(null);
const WalletMembershipContext = React.createContext<WalletMembershipSlice | null>(null);
const WalletCardsContext = React.createContext<WalletCardsSlice | null>(null);
const BenefitUsageContext = React.createContext<BenefitUsageSlice | null>(null);
const TransferBonusesContext = React.createContext<TransferBonusesSlice | null>(null);
const ValuationsSettingsContext = React.createContext<ValuationsSettingsSlice | null>(null);
const SyncMetadataContext = React.createContext<SyncMetadataSlice | null>(null);
const CatalogDataContext = React.createContext<CatalogDataSlice | null>(null);

export function useDatabaseActions(): DatabaseActionsValue {
  const ctx = React.useContext(DatabaseActionsContext);
  if (!ctx) {
    throw new Error("useDatabaseActions must be used inside DatabaseProvider");
  }
  return ctx;
}

export function useWalletMembership(): WalletMembershipSlice {
  const ctx = React.useContext(WalletMembershipContext);
  if (!ctx) {
    throw new Error("useWalletMembership must be used inside DatabaseProvider");
  }
  return ctx;
}

export function useWalletCards(): WalletCardsSlice {
  const ctx = React.useContext(WalletCardsContext);
  if (!ctx) {
    throw new Error("useWalletCards must be used inside DatabaseProvider");
  }
  return ctx;
}

export function useBenefitUsage(): BenefitUsageSlice {
  const ctx = React.useContext(BenefitUsageContext);
  if (!ctx) {
    throw new Error("useBenefitUsage must be used inside DatabaseProvider");
  }
  return ctx;
}

export function useTransferBonuses(): TransferBonusesSlice {
  const ctx = React.useContext(TransferBonusesContext);
  if (!ctx) {
    throw new Error("useTransferBonuses must be used inside DatabaseProvider");
  }
  return ctx;
}

export function useValuationsSettings(): ValuationsSettingsSlice {
  const ctx = React.useContext(ValuationsSettingsContext);
  if (!ctx) {
    throw new Error("useValuationsSettings must be used inside DatabaseProvider");
  }
  return ctx;
}

export function useSyncMetadata(): SyncMetadataSlice {
  const ctx = React.useContext(SyncMetadataContext);
  if (!ctx) {
    throw new Error("useSyncMetadata must be used inside DatabaseProvider");
  }
  return ctx;
}

export function useCatalogData(): CatalogDataSlice {
  const ctx = React.useContext(CatalogDataContext);
  if (!ctx) {
    throw new Error("useCatalogData must be used inside DatabaseProvider");
  }
  return ctx;
}

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = React.useState(false);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [todayStr, setTodayStr] = React.useState("");
  const [lastDailySyncAt, setLastDailySyncAt] = React.useState<string | null>(null);
  const [nextDailySyncAt, setNextDailySyncAt] = React.useState<string | null>(null);

  const [cards, setCards] = React.useState<CreditCard[]>([]);
  const [earnRates, setEarnRates] = React.useState<EarnRate[]>([]);
  const [benefits, setBenefits] = React.useState<Benefit[]>([]);
  const [transferPartners, setTransferPartners] = React.useState<TransferPartner[]>([]);
  const [transferEcosystems, setTransferEcosystems] = React.useState<TransferEcosystem[]>([]);
  const [ecosystemTransfers, setEcosystemTransfers] = React.useState<EcosystemTransfer[]>([]);
  const [rawCardTransfers, setRawCardTransfers] = React.useState<CardTransfer[]>([]);
  const [transferBonuses, setTransferBonuses] = React.useState<TransferBonus[]>([]);
  const [userCards, setUserCards] = React.useState<UserCard[]>([]);
  const [pointValuations, setPointValuations] = React.useState<PointValuation[]>([]);
  const [programValuations, setProgramValuations] = React.useState<Record<string, number>>({});
  const [optimizerMonthlySpend, setOptimizerMonthlySpend] = React.useState<
    Record<SpendCategory, number>
  >(() => ({ ...EMPTY_MONTHLY_SPEND }));
  const [hideGlobalEntryCredits, setHideGlobalEntryCreditsState] = React.useState(false);
  const [creditRecoveryPeriod, setCreditRecoveryPeriodState] =
    React.useState<CreditRecoveryPeriod>("cardmember");
  const [hiddenNavRoutes, setHiddenNavRoutesState] = React.useState<HideableNavRoute[]>([]);
  const [hideThemeToggle, setHideThemeToggleState] = React.useState(false);
  const [hideReportIssue, setHideReportIssueState] = React.useState(false);

  const mutationEpochRef = React.useRef(0);

  const refresh = React.useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  // ─── Initial DB Seed & Background Daily Sync ───────────────────────────────
  React.useEffect(() => {
    let cancelled = false;

    async function syncFromDailyServerCache(options?: {
      timeoutMs?: number;
      skipRefresh?: boolean;
    }) {
      const syncEpoch = mutationEpochRef.current;
      try {
        const fetchInit: RequestInit | undefined =
          options?.timeoutMs && typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
            ? { signal: AbortSignal.timeout(options.timeoutMs) }
            : undefined;
        const res = await fetch("/api/catalog-snapshot", fetchInit);
        if (cancelled || mutationEpochRef.current !== syncEpoch) return;
        if (!res.ok) return;
        const snapshot = (await res.json()) as {
          fetchedAt: string | null;
          nextSyncAt: string | null;
          cards: LiveCardCandidate[];
          bonuses: TransferBonus[];
          transferDbUpdatedAt?: string;
        };
        if (cancelled || mutationEpochRef.current !== syncEpoch) return;
        const transferDbKey = snapshot.transferDbUpdatedAt ?? null;
        if (!snapshot.fetchedAt && !transferDbKey) return;

        if (snapshot.fetchedAt) {
          const { ensureDefaultStateCache } = await import("@/lib/default-cache");
          if (cancelled || mutationEpochRef.current !== syncEpoch) return;
          await ensureDefaultStateCache(snapshot);
          if (cancelled || mutationEpochRef.current !== syncEpoch) return;
        }

        const clearedSetting = await db.appSettings.get("localDataCleared");
        if (cancelled || mutationEpochRef.current !== syncEpoch) return;
        if (clearedSetting?.value === "true") return;

        const [lastSync, legacyLastSync, lastTransferDb, currentCardCount, hasCardApiCount] =
          await Promise.all([
            db.appSettings.get("lastDailySyncAt"),
            db.appSettings.get("lastWeeklySyncAt"),
            db.appSettings.get("lastTransferDbUpdatedAt"),
            db.cards.count(),
            db.cards.filter((c) => c.id.startsWith("cardapi-")).count(),
          ]);
        if (cancelled || mutationEpochRef.current !== syncEpoch) return;
        const lastSyncValue = lastSync?.value ?? legacyLastSync?.value;
        const hasCardApiCards = hasCardApiCount > 0;
        const snapshotHasCardApi = snapshot.cards.some((c) => c.card?.id?.startsWith("cardapi-"));
        const missingSnapshotCards =
          snapshot.cards.length > 0 &&
          (currentCardCount < CURATED_CATALOG_CARD_COUNT ||
            (snapshotHasCardApi && !hasCardApiCards));
        const sameSnapshot =
          !snapshot.fetchedAt ||
          (lastSyncValue === snapshot.fetchedAt && !missingSnapshotCards);
        const sameTransferDb = !transferDbKey || lastTransferDb?.value === transferDbKey;
        if (sameSnapshot && sameTransferDb) return;

        let appliedAny = false;

        if (!sameSnapshot) {
          const deletedSetting = await db.appSettings.get(DELETED_CATALOG_IDS_SETTING_KEY);
          const deletedBonusIdSet = new Set(parseDeletedCatalogIds(deletedSetting?.value).bonusIds);
          let deletedBonusKeys: Set<string> | undefined;
          if (deletedBonusIdSet.size > 0) {
            const { getDefaultTransferBonuses } = await loadSeedCatalog();
            if (cancelled || mutationEpochRef.current !== syncEpoch) return;
            deletedBonusKeys = new Set(
              getDefaultTransferBonuses()
                .filter((b) => deletedBonusIdSet.has(b.id))
                .map((b) => `${b.cardId}::${b.partnerId}::${b.endDate}`)
            );
          }
          await db.transaction(
            "rw",
            [db.cards, db.earnRates, db.transferBonuses, db.appSettings],
            async () => {
              if (mutationEpochRef.current !== syncEpoch) return;
              const currentCleared = await db.appSettings.get("localDataCleared");
              if (currentCleared?.value === "true") return;
              await mergeDailySnapshotIntoDb(snapshot, { deletedBonusKeys });
              appliedAny = true;
            }
          );
        }
        if (cancelled || mutationEpochRef.current !== syncEpoch) return;
        if (!sameTransferDb) {
          const tdbFetchInit: RequestInit | undefined =
            options?.timeoutMs && typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
              ? { signal: AbortSignal.timeout(options.timeoutMs) }
              : undefined;
          const tdbRes = await fetch("/api/transfer-database", tdbFetchInit);
          if (cancelled || mutationEpochRef.current !== syncEpoch) return;
          if (tdbRes.ok) {
            const tdb = (await tdbRes.json()) as TransferDatabasePayload;
            if (cancelled || mutationEpochRef.current !== syncEpoch) return;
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
                if (mutationEpochRef.current !== syncEpoch) return;
                const currentCleared = await db.appSettings.get("localDataCleared");
                if (currentCleared?.value === "true") return;
                await mergeTransferDatabaseIntoDb(tdb);
                appliedAny = true;
              }
            );
          }
        }
        if (appliedAny && !cancelled && mutationEpochRef.current === syncEpoch && !options?.skipRefresh) {
          refresh();
        }
      } catch (error) {
        // Offline or server unavailable; local IndexedDB data remains ready
        if (typeof navigator === "undefined" || navigator.onLine) {
          console.warn("[database-provider] Background daily sync failed:", error);
        }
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
          const {
            PARTNER_IDS,
            SEED_VERSION,
            getDefaultBenefits,
            getDefaultCards,
            getDefaultPointValuations,
            getDefaultTransferPartners,
          } = await loadSeedCatalog();
          const seedSetting = await db.appSettings.get("seedVersion");
          const currentVersion = seedSetting ? Number(seedSetting.value) : 1;
          const needsSeed = isNaN(currentVersion) || currentVersion < SEED_VERSION;

          if (currentVersion < 4) {
            await seedMissingDefaults({
              includeWallet: true,
              includeBonuses: true,
              includeValuations: true,
            });
          } else if (needsSeed) {
            // Reset overdue credits BEFORE seedMissingDefaults refreshes catalog metadata / resetDates
            await checkAndResetExpiredBenefits();
            if (currentVersion < 24) {
              const legacyDefaultIds = new Set([
                "wallet-hilton-surpass",
                "wallet-delta-platinum",
                "wallet-venture-x",
                "wallet-chase-sapphire-preferred",
                "wallet-united-explorer",
              ]);
              const existingUserCards = await db.userCards.toArray();
              const hasOnlyLegacyDefaults =
                existingUserCards.length > 0 &&
                existingUserCards.every((uc) => legacyDefaultIds.has(uc.id));
              if (hasOnlyLegacyDefaults) {
                await db.userCards.bulkDelete(existingUserCards.map((uc) => uc.id));
              }
            }
            await seedMissingDefaults({
              includeWallet: false,
              includeBonuses: true,
              includeValuations: true,
            });
          } else {
            // Reset overdue credits BEFORE any metadata sync can advance resetDate
            await checkAndResetExpiredBenefits();
            const [
              valCount,
              ecoCount,
              ecoTransferCount,
              existingCards,
              existingBenefits,
              existingPartners,
              existingBonuses,
            ] = await Promise.all([
              db.pointValuations.count(),
              db.transferEcosystems.count(),
              db.ecosystemTransfers.count(),
              db.cards.toArray(),
              db.benefits.toArray(),
              db.transferPartners.toArray(),
              db.transferBonuses.toArray(),
            ]);
            if (valCount === 0) {
              await db.pointValuations.bulkPut(getDefaultPointValuations());
            }
            const defaultCardMap = new Map(getDefaultCards().map((c) => [c.id, c]));
            const benefitById = new Map(existingBenefits.map((b) => [b.id, b]));
            const existingCardIdSet = new Set(existingCards.map((c) => c.id));
            const needsBenefitEndSync = getDefaultBenefits().some((dbBenefit) => {
              const existing = benefitById.get(dbBenefit.id);
              if (!existing) return existingCardIdSet.has(dbBenefit.cardId);
              return (
                (dbBenefit.endDate ?? undefined) !== (existing.endDate ?? undefined) ||
                (dbBenefit.endNote ?? undefined) !== (existing.endNote ?? undefined)
              );
            });
            const defaultPartnersWithLogos = getDefaultTransferPartners().filter((p) =>
              Boolean(p.logoUrl || p.darkLogoUrl)
            );
            const partnerById = new Map(existingPartners.map((p) => [p.id, p]));
            const needsCardVisualSync = existingCards.some((c) => {
              const def = defaultCardMap.get(c.id);
              return Boolean(
                (def?.imageUrl && c.imageUrl !== def.imageUrl) ||
                  (!c.isCustom && def?.color && c.color !== def.color)
              );
            });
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
            const needsFeeSync = existingCards.some((c) => {
              const def = defaultCardMap.get(c.id);
              return Boolean(def && def.annualFee !== undefined && c.annualFee !== def.annualFee);
            });
            const needsNameSync = existingCards.some((c) => {
              const def = defaultCardMap.get(c.id);
              return Boolean(
                def &&
                  ((def.name && c.name !== def.name) ||
                    (def.fullName !== undefined && c.fullName !== def.fullName))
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
            const hasDuplicateCardApiCards = existingCards.some(
              (c) =>
                c.id.startsWith("cardapi-") &&
                Boolean(
                  CARDAPI_SLUG_TO_CARD_ID[c.externalSlug || c.id.replace(/^cardapi-/, "")]
                )
            );
            if (
              needsCardVisualSync ||
              needsEcosystemSync ||
              needsFeeSync ||
              needsNameSync ||
              needsBenefitEndSync ||
              needsPartnerLogoSync ||
              needsBonusRepair ||
              hasDuplicateCardApiCards
            ) {
              await seedMissingDefaults({
                includeWallet: false,
                includeBonuses: needsBonusRepair,
                includeValuations: false,
              });
            }
          }
        }
        const { ensureDefaultStateCache } = await import("@/lib/default-cache");
        await ensureDefaultStateCache();
        // Benefit Auto-Reset Engine: check and reset expired credits on load
        await checkAndResetExpiredBenefits();

        if (!cancelled) {
          setIsReady(true);
          void syncFromDailyServerCache();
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

  // Catch roll-overs if app is left open across midnight or month rollover
  React.useEffect(() => {
    if (!isReady) return;
    const handleFocus = () => {
      void checkAndResetExpiredBenefits().then((res) => {
        if (res.resetCount > 0) {
          refresh();
        }
      });
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [isReady, refresh]);

  // ─── Centralized IndexedDB Hydration ───────────────────────────────────────
  React.useEffect(() => {
    if (!isReady) return;
    let cancelled = false;

    async function loadAll() {
      try {
        const [
          nextCards,
          nextEarnRates,
          nextBenefits,
          nextTransferPartners,
          nextTransferEcosystems,
          nextEcosystemTransfers,
          nextCardTransfers,
          nextTransferBonuses,
          nextUserCards,
          nextPointValuations,
          programValuationsSetting,
          spendSetting,
          hideGlobalEntrySetting,
          creditRecoveryPeriodSetting,
          hiddenNavRoutesSetting,
          hideThemeToggleSetting,
          hideReportIssueSetting,
          optimizerZeroSetting,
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
          db.appSettings.get(HIDE_GLOBAL_ENTRY_CREDITS_SETTING_KEY),
          db.appSettings.get(CREDIT_RECOVERY_PERIOD_SETTING_KEY),
          db.appSettings.get(HIDDEN_NAV_ROUTES_SETTING_KEY),
          db.appSettings.get(HIDE_THEME_TOGGLE_SETTING_KEY),
          db.appSettings.get(HIDE_REPORT_ISSUE_SETTING_KEY),
          db.appSettings.get("optimizerDefaultZeroReset_v1"),
          db.appSettings.get("lastDailySyncAt"),
          db.appSettings.get("nextDailySyncAt"),
          db.appSettings.get("lastWeeklySyncAt"),
          db.appSettings.get("nextWeeklySyncAt"),
        ]);

        const nextProgramValuations: Record<string, number> = {};
        if (programValuationsSetting?.value) {
          try {
            const parsed = JSON.parse(programValuationsSetting.value) as Record<string, unknown>;
            for (const [key, val] of Object.entries(parsed)) {
              if (typeof val === "number" && Number.isFinite(val) && val > 0) {
                nextProgramValuations[key] = val;
              }
            }
          } catch {
            // ignore malformed saved program valuations
          }
        }

        let nextSpend = { ...EMPTY_MONTHLY_SPEND };
        if (spendSetting?.value) {
          try {
            const parsed = JSON.parse(spendSetting.value) as Partial<Record<SpendCategory, number>>;
            nextSpend = {
              ...EMPTY_MONTHLY_SPEND,
              ...parsed,
            };
          } catch {
            // ignore malformed saved spend settings
          }
        }

        if (!optimizerZeroSetting) {
          const matchesLegacySampleDefault = (
            Object.keys(DEFAULT_MONTHLY_SPEND) as SpendCategory[]
          ).every((k) => nextSpend[k] === DEFAULT_MONTHLY_SPEND[k]);
          if (spendSetting?.value && matchesLegacySampleDefault) {
            nextSpend = { ...EMPTY_MONTHLY_SPEND };
            await db.appSettings.put({
              key: "optimizerMonthlySpend",
              value: JSON.stringify(EMPTY_MONTHLY_SPEND),
            });
          }
          await db.appSettings.put({ key: "optimizerDefaultZeroReset_v1", value: "true" });
        }

        // Ensure monthly and quarterly credits have default progress of 0 and completions initialized
        const monthlyZeroSetting = await db.appSettings.get("monthlyDefaultZeroReset_v1");
        const needsZeroMigration = !monthlyZeroSetting;
        const quarterlyZeroSetting = await db.appSettings.get("quarterlyDefaultZeroReset_v1");
        const needsQuarterlyZeroMigration = !quarterlyZeroSetting;

        const benefitsToPersist: Benefit[] = [];
        const currentYear = new Date().getFullYear();
        for (const b of nextBenefits) {
          if (b.resetPeriod === "monthly") {
            if (needsZeroMigration || !b.monthlyCompletion) {
              b.monthlyCompletion = {};
              b.usedValue = 0;
              benefitsToPersist.push(b);
            } else {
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
              const computedUsed = calculateBenefitUsedValue(b, currentYear);
              if (computedUsed !== b.usedValue) {
                b.usedValue = computedUsed;
                benefitsToPersist.push(b);
              }
            }
          }
        }
        if (needsZeroMigration) {
          await db.appSettings.put({ key: "monthlyDefaultZeroReset_v1", value: "true" });
        }
        if (needsQuarterlyZeroMigration) {
          await db.appSettings.put({ key: "quarterlyDefaultZeroReset_v1", value: "true" });
        }
        if (benefitsToPersist.length > 0) {
          await db.benefits.bulkPut(benefitsToPersist);
        }

        if (!cancelled) {
          setCards(nextCards);
          setEarnRates(nextEarnRates);
          setBenefits(nextBenefits);
          setTransferPartners(nextTransferPartners);
          setTransferEcosystems(nextTransferEcosystems);
          setEcosystemTransfers(nextEcosystemTransfers);
          setRawCardTransfers(nextCardTransfers);
          setTransferBonuses(nextTransferBonuses);
          setUserCards(nextUserCards);
          setPointValuations(nextPointValuations);
          setProgramValuations(nextProgramValuations);
          setOptimizerMonthlySpend(nextSpend);
          setHideGlobalEntryCreditsState(hideGlobalEntrySetting?.value === "true");
          setCreditRecoveryPeriodState(
            creditRecoveryPeriodSetting?.value === "calendar" ? "calendar" : "cardmember"
          );
          setHiddenNavRoutesState(parseHiddenNavRoutes(hiddenNavRoutesSetting?.value));
          setHideThemeToggleState(hideThemeToggleSetting?.value === "true");
          setHideReportIssueState(hideReportIssueSetting?.value === "true");
          setTodayStr(toISODateString(new Date()));
          setLastDailySyncAt(lastSyncSetting?.value ?? legacyLastSyncSetting?.value ?? null);
          setNextDailySyncAt(nextSyncSetting?.value ?? legacyNextSyncSetting?.value ?? null);
          setLoading(false);
        }
      } catch (error) {
        console.error("Failed to load tracker data from storage:", error);
        if (!cancelled) {
          const { ensureDefaultStateCache } = await import("@/lib/default-cache");
          const fallback = await ensureDefaultStateCache();
          setCards(fallback.cards);
          setEarnRates(fallback.earnRates);
          setBenefits(fallback.benefits);
          setTransferPartners(fallback.transferPartners);
          setTransferEcosystems(fallback.transferEcosystems);
          setEcosystemTransfers(fallback.ecosystemTransfers);
          setRawCardTransfers(fallback.cardTransfers);
          setTransferBonuses(fallback.transferBonuses);
          setUserCards(fallback.userCards);
          setPointValuations(fallback.pointValuations);
          setProgramValuations({});
          setOptimizerMonthlySpend(fallback.optimizerMonthlySpend);
          setHideGlobalEntryCreditsState(false);
          setCreditRecoveryPeriodState("cardmember");
          setHiddenNavRoutesState([]);
          setHideThemeToggleState(false);
          setHideReportIssueState(false);
          setTodayStr(toISODateString(new Date()));
          setLastDailySyncAt(fallback.snapshotFetchedAt);
          setNextDailySyncAt(fallback.nextDailySyncAt);
          setLoading(false);
        }
      }
    }

    loadAll();

    return () => {
      cancelled = true;
    };
  }, [isReady, refreshKey]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const handleSpendChange = (event: Event) => {
      const custom = event as CustomEvent<Record<SpendCategory, number>>;
      if (custom.detail) {
        setOptimizerMonthlySpend(custom.detail);
      }
    };
    window.addEventListener(OPTIMIZER_SPEND_CHANGE_EVENT, handleSpendChange);
    return () => {
      window.removeEventListener(OPTIMIZER_SPEND_CHANGE_EVENT, handleSpendChange);
    };
  }, []);

  // ─── Derived Domain Slices ─────────────────────────────────────────────────

  const cardMap = React.useMemo(() => {
    const map = new Map<string, CreditCard>();
    for (const c of cards) map.set(c.id, c);
    return map;
  }, [cards]);

  const partnerMap = React.useMemo(() => {
    const map = new Map<string, TransferPartner>();
    for (const p of transferPartners) map.set(p.id, p);
    return map;
  }, [transferPartners]);

  const earnRatesByCard = React.useMemo(() => {
    const map = new Map<string, EarnRate[]>();
    for (const rate of earnRates) {
      const list = map.get(rate.cardId) ?? [];
      list.push(rate);
      map.set(rate.cardId, list);
    }
    return map;
  }, [earnRates]);

  const rawBenefitsByCard = React.useMemo(() => {
    const map = new Map<string, Benefit[]>();
    for (const benefit of benefits) {
      const list = map.get(benefit.cardId) ?? [];
      list.push(benefit);
      map.set(benefit.cardId, list);
    }
    return map;
  }, [benefits]);

  const visibleBenefitsByCard = React.useMemo(() => {
    if (!hideGlobalEntryCredits) return rawBenefitsByCard;
    const map = new Map<string, Benefit[]>();
    for (const [cardId, list] of rawBenefitsByCard) {
      map.set(
        cardId,
        list.map((b) =>
          isTrustedTravelerCredit(b) && b.isHidden === undefined ? { ...b, isHidden: true } : b
        )
      );
    }
    return map;
  }, [rawBenefitsByCard, hideGlobalEntryCredits]);

  const benefitsByCard = React.useMemo(() => {
    const userCardRenewalMap = new Map(userCards.map((u) => [u.cardId, u.renewalDate]));
    const refDate = todayStr ? parseLocalDate(todayStr) : null;
    if (userCardRenewalMap.size === 0 || !refDate) {
      return visibleBenefitsByCard;
    }
    const map = new Map<string, Benefit[]>();
    for (const [cardId, list] of visibleBenefitsByCard) {
      const cardRenewal = userCardRenewalMap.get(cardId);
      if (!cardRenewal) {
        map.set(cardId, list);
        continue;
      }
      map.set(
        cardId,
        list.map((benefit) => {
          if (!isAnnualCredit(benefit)) return benefit;
          const cycle = getAnnualAnniversaryCycle(cardRenewal, refDate);
          const currentCycleUsed = getBenefitRawAnnualValueUsed(
            benefit,
            cycle.cycleStartYear,
            cardRenewal,
            refDate
          );
          return { ...benefit, resetDate: cycle.nextAnniversaryDate, usedValue: currentCycleUsed };
        })
      );
    }
    return map;
  }, [visibleBenefitsByCard, userCards, todayStr]);

  const { joinedCardTransfers, transfersByCard } = React.useMemo(() => {
    const ecoMap = new Map<string, TransferEcosystem>();
    for (const eco of transferEcosystems) ecoMap.set(eco.id, eco);

    const ecoTransfersByEco = new Map<string, EcosystemTransfer[]>();
    for (const et of ecosystemTransfers) {
      const list = ecoTransfersByEco.get(et.ecosystemId) ?? [];
      list.push(et);
      ecoTransfersByEco.set(et.ecosystemId, list);
    }

    const overridesByCard = new Map<string, CardTransfer[]>();
    const overrideByCardPartner = new Map<string, CardTransfer>();
    for (const tr of rawCardTransfers) {
      const list = overridesByCard.get(tr.cardId) ?? [];
      list.push(tr);
      overridesByCard.set(tr.cardId, list);
      overrideByCardPartner.set(`${tr.cardId}::${tr.partnerId}`, tr);
    }

    const joined: CardTransfer[] = [];
    const byCard = new Map<string, (CardTransfer & { partner: TransferPartner })[]>();
    for (const card of cards) {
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
              ratioDisplay:
                override.ratioDisplay ??
                (override.ratio === et.ratio && !et.ratioDisplay.includes(" or ")
                  ? et.ratioDisplay
                  : override.ratio === 0.75
                    ? "4:3"
                    : formatRatio(override.ratio)),
              minTransfer: override.minTransfer ?? et.minTransfer ?? eco?.defaultMinTransfer,
            });
          } else {
            const effectiveRatio = Number((et.ratio * scale).toFixed(4));
            cardJoined.push({
              id: `joined::${card.id}::${et.partnerId}`,
              cardId: card.id,
              partnerId: et.partnerId,
              pointsCurrency: (eco?.pointsCurrency ?? card.pointsCurrency) as PointsCurrency,
              ratio: effectiveRatio,
              ratioDisplay:
                scale === 1 && !et.ratioDisplay.includes(" or ")
                  ? et.ratioDisplay
                  : formatRatio(effectiveRatio),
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
        joined.push(tr);
        const partner = partnerMap.get(tr.partnerId);
        if (!partner) continue;
        cardTransfersWithPartners.push({ ...tr, partner });
      }
      if (cardTransfersWithPartners.length > 0) {
        byCard.set(card.id, cardTransfersWithPartners);
      }
    }

    return { joinedCardTransfers: joined, transfersByCard: byCard };
  }, [cards, transferEcosystems, ecosystemTransfers, rawCardTransfers, partnerMap]);

  const {
    catalogAllCardsWithDetails,
    catalogCardDetailsMap,
    catalogCardsWithDetails,
  } = React.useMemo(() => {
    const all: CardWithDetails[] = cards.map((card) => ({
      ...card,
      earnRates: [...(earnRatesByCard.get(card.id) ?? [])].sort((a, b) => b.multiplier - a.multiplier),
      benefits: visibleBenefitsByCard.get(card.id) ?? [],
      transfers: [...(transfersByCard.get(card.id) ?? [])].sort((a, b) =>
        a.partner.name.localeCompare(b.partner.name)
      ),
    }));

    const detailsMap = new Map<string, CardWithDetails>();
    for (const c of all) detailsMap.set(c.id, c);

    const targetCards = all.filter((card) => TARGET_CARD_ID_SET.has(card.id));
    return {
      catalogAllCardsWithDetails: all,
      catalogCardDetailsMap: detailsMap,
      catalogCardsWithDetails: targetCards,
    };
  }, [cards, earnRatesByCard, visibleBenefitsByCard, transfersByCard]);

  const { allCardsWithDetails, cardDetailsMap, cardsWithDetails } = React.useMemo(() => {
    if (benefitsByCard === visibleBenefitsByCard) {
      return {
        allCardsWithDetails: catalogAllCardsWithDetails,
        cardDetailsMap: catalogCardDetailsMap,
        cardsWithDetails: catalogCardsWithDetails,
      };
    }
    const all: CardWithDetails[] = catalogAllCardsWithDetails.map((card) => ({
      ...card,
      benefits: benefitsByCard.get(card.id) ?? card.benefits,
    }));

    const detailsMap = new Map<string, CardWithDetails>();
    for (const c of all) detailsMap.set(c.id, c);

    const targetCards = all.filter((card) => TARGET_CARD_ID_SET.has(card.id));
    return {
      allCardsWithDetails: all,
      cardDetailsMap: detailsMap,
      cardsWithDetails: targetCards,
    };
  }, [
    benefitsByCard,
    visibleBenefitsByCard,
    catalogAllCardsWithDetails,
    catalogCardDetailsMap,
    catalogCardsWithDetails,
  ]);

  const { walletByCardId, activeCardIds } = React.useMemo(() => {
    const map = new Map<string, UserCard>();
    const active = new Set<string>();
    for (const uc of userCards) {
      map.set(uc.cardId, uc);
      if (uc.isActive) active.add(uc.cardId);
    }
    return { walletByCardId: map, activeCardIds: active };
  }, [userCards]);

  const { walletCards, activeWalletCards } = React.useMemo(() => {
    const todayRef = todayStr ? parseLocalDate(todayStr) : null;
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

    const list: WalletCardWithDetails[] = [];
    for (const uc of userCards) {
      const card = cardDetailsMap.get(uc.cardId);
      if (card) {
        list.push({ userCard: uc, card });
      }
    }

    list.sort(
      (a, b) =>
        b.card.annualFee - a.card.annualFee ||
        getTotalCreditValue(b.card) - getTotalCreditValue(a.card) ||
        a.card.name.localeCompare(b.card.name)
    );

    return {
      walletCards: list,
      activeWalletCards: list.filter((w) => w.userCard.isActive),
    };
  }, [userCards, cardDetailsMap, todayStr]);

  const { valuationsMap, cardValuationsMap, visibleCardValuations } = React.useMemo(() => {
    const vMap = new Map<PointsCurrency, number>();
    for (const v of pointValuations) {
      vMap.set(v.currency, v.centsPerPoint);
    }

    const valuationCtx = {
      pointValuations,
      programValuations,
      transferPartners,
      transferEcosystems,
    };
    const resolveCardVal = createValuationResolver(valuationCtx);
    const cvMap = new Map<string, CardValuationEntry>();
    for (const card of cards) {
      cvMap.set(card.id, resolveCardVal(card));
    }
    const visible = getVisibleCardValuations(cards, valuationCtx);
    return {
      valuationsMap: vMap,
      cardValuationsMap: cvMap,
      visibleCardValuations: visible,
    };
  }, [
    pointValuations,
    programValuations,
    transferPartners,
    transferEcosystems,
    cards,
  ]);

  const { activeBonuses, upcomingBonuses, expiredBonuses } = React.useMemo(() => {
    const active: TransferBonus[] = [];
    const upcoming: TransferBonus[] = [];
    const expired: TransferBonus[] = [];

    if (todayStr) {
      for (const b of transferBonuses) {
        if (b.isHidden) continue;
        const status = getBonusStatus(b, todayStr);
        if (status === "active") active.push(b);
        else if (status === "upcoming") upcoming.push(b);
        else expired.push(b);
      }
    }

    active.sort((a, b) => a.endDate.localeCompare(b.endDate));
    upcoming.sort((a, b) => a.startDate.localeCompare(b.startDate));
    expired.sort((a, b) => b.endDate.localeCompare(a.endDate));

    return {
      activeBonuses: active,
      upcomingBonuses: upcoming,
      expiredBonuses: expired,
    };
  }, [transferBonuses, todayStr]);

  // ─── Stable Refs for Zero-Dependency Action Callbacks ──────────────────────

  const cardsWithDetailsRef = React.useRef(cardsWithDetails);
  const allCardsWithDetailsRef = React.useRef(allCardsWithDetails);
  const transferPartnersRef = React.useRef(transferPartners);
  const transferEcosystemsRef = React.useRef(transferEcosystems);
  const creditRecoveryPeriodRef = React.useRef(creditRecoveryPeriod);
  const hiddenNavRoutesRef = React.useRef(hiddenNavRoutes);

  React.useEffect(() => {
    cardsWithDetailsRef.current = cardsWithDetails;
    allCardsWithDetailsRef.current = allCardsWithDetails;
    transferPartnersRef.current = transferPartners;
    transferEcosystemsRef.current = transferEcosystems;
    creditRecoveryPeriodRef.current = creditRecoveryPeriod;
    hiddenNavRoutesRef.current = hiddenNavRoutes;
  }, [
    cardsWithDetails,
    allCardsWithDetails,
    transferPartners,
    transferEcosystems,
    creditRecoveryPeriod,
    hiddenNavRoutes,
  ]);

  const addCardInFlightRef = React.useRef<Map<string, Promise<void>>>(new Map());

  // ─── Mutations (Targeted Slice Updates + Bulk Refreshes) ──────────────────

  const addCardToWallet = React.useCallback(
    async (cardId: string, renewalDate?: string, notes = "") => {
      const inFlight = addCardInFlightRef.current.get(cardId);
      if (inFlight) {
        return inFlight;
      }

      const promise = (async () => {
        const [existingCards, clearedSetting] = await Promise.all([
          db.cards.toArray(),
          db.appSettings.get("localDataCleared"),
        ]);
        const catalogMissing =
          clearedSetting?.value === "true" || !existingCards.some((c) => !c.isCustom);
        if (catalogMissing) {
          await seedMissingDefaults({
            includeWallet: false,
            includeBonuses: true,
            includeValuations: true,
          });
          await db.appSettings.delete("localDataCleared");
        }

        const now = new Date();
        const baseDate = renewalDate || toISODateString(now);
        const nextRefresh = getNextAnnualRefreshDate(baseDate);
        let savedUserCard!: UserCard;
        let wasNewlyAdded = false;
        let annualCredits: Benefit[] = [];

        await db.transaction(
          "rw",
          [db.userCards, db.benefits, db.appSettings],
          async () => {
            const existing = await db.userCards.where("cardId").equals(cardId).first();
            if (existing) {
              const patch = {
                isActive: true,
                ...(renewalDate ? { renewalDate } : {}),
                ...(notes ? { notes } : {}),
              };
              await db.userCards.update(existing.id, patch);
              savedUserCard = { ...existing, ...patch };
            } else {
              wasNewlyAdded = true;
              savedUserCard = {
                id: generateId(),
                cardId,
                addedDate: toISODateString(now),
                renewalDate: baseDate,
                isActive: true,
                notes,
              };
              await db.userCards.add(savedUserCard);
            }

            const cardBenefits = await db.benefits.where("cardId").equals(cardId).toArray();
            annualCredits = cardBenefits.filter(isAnnualCredit);
            if (annualCredits.length > 0) {
              await db.benefits.bulkPut(
                annualCredits.map((b) => ({
                  ...b,
                  resetDate: nextRefresh,
                }))
              );
            }
            await db.appSettings.delete("localDataCleared");
          }
        );

        if (wasNewlyAdded && !renewalDate) {
          const card = await db.cards.get(cardId);
          if (card && card.annualFee > 0) {
            showToast({
              type: "info",
              message: `Added ${card.name} — renewal date set to today. Edit in My Cards if opened earlier.`,
            });
          }
        }

        if (catalogMissing) {
          refresh();
          return;
        }

        setUserCards((prev) => {
          const idx = prev.findIndex(
            (u) => u.id === savedUserCard.id || u.cardId === savedUserCard.cardId
          );
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = savedUserCard;
            return next;
          }
          return [...prev, savedUserCard];
        });
        if (annualCredits.length > 0) {
          const updatedIds = new Set(annualCredits.map((b) => b.id));
          setBenefits((prev) =>
            prev.map((b) => (updatedIds.has(b.id) ? { ...b, resetDate: nextRefresh } : b))
          );
        }
      })();

      addCardInFlightRef.current.set(cardId, promise);
      try {
        await promise;
      } finally {
        addCardInFlightRef.current.delete(cardId);
      }
    },
    [refresh]
  );

  const removeCardFromWallet = React.useCallback(async (userCardId: string) => {
    await db.userCards.delete(userCardId);
    setUserCards((prev) => prev.filter((u) => u.id !== userCardId));
  }, []);

  const updateUserCard = React.useCallback(
    async (
      userCardId: string,
      patch: Partial<
        Pick<UserCard, "renewalDate" | "isActive" | "notes" | "addedDate" | "annualFeeWaived">
      >
    ) => {
      let updatedBenefitsMap: Map<string, Benefit> | null = null;
      await db.transaction("rw", [db.userCards, db.benefits], async () => {
        await db.userCards.update(userCardId, patch);
        if (patch.renewalDate) {
          const userCard = await db.userCards.get(userCardId);
          if (userCard) {
            const today = new Date();
            const nextRefresh = getNextAnnualRefreshDate(patch.renewalDate, today);
            const newCycle = getAnnualAnniversaryCycle(patch.renewalDate, today);
            const annualBenefits = await db.benefits.where("cardId").equals(userCard.cardId).toArray();
            const toUpdate = annualBenefits.filter(isAnnualCredit);
            if (toUpdate.length > 0) {
              const updatedRows = toUpdate.map((b) => ({
                ...b,
                resetDate: nextRefresh,
                usedValue: getBenefitRawAnnualValueUsed(
                  b,
                  newCycle.cycleStartYear,
                  patch.renewalDate,
                  today
                ),
              }));
              await db.benefits.bulkPut(updatedRows);
              updatedBenefitsMap = new Map(updatedRows.map((b) => [b.id, b]));
            }
          }
        }
      });
      setUserCards((prev) => prev.map((u) => (u.id === userCardId ? { ...u, ...patch } : u)));
      if (updatedBenefitsMap) {
        const nextMap: Map<string, Benefit> = updatedBenefitsMap;
        if (nextMap.size > 0) {
          setBenefits((prev) => prev.map((b) => nextMap.get(b.id) ?? b));
        }
      }
    },
    []
  );

  const createCustomCard = React.useCallback(
    async (input: CreateCustomCardInput) => {
      const cardId = `custom-${generateId()}`;
      await db.transaction(
        "rw",
        [db.cards, db.earnRates, db.benefits, db.userCards, db.appSettings],
        async () => {
          await db.cards.add({
            id: cardId,
            name: input.name.trim(),
            issuer: input.issuer,
            ...(input.issuer === "custom" && input.customIssuerName?.trim()
              ? { customIssuerName: input.customIssuerName.trim() }
              : {}),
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
      setCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, ...patch } : c)));
    },
    []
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
      let appliedUpdates: Partial<Benefit> | null = null;
      await db.transaction("rw", [db.benefits, db.userCards], async () => {
        const benefit = await db.benefits.get(benefitId);
        const clampedInput = Math.max(0, Number(usedValue) || 0);
        const rawUsed =
          benefit && valueSpace === "perceived"
            ? convertPerceivedUsedToRawUsed(benefit, clampedInput)
            : clampedInput;
        const isFourYear = Boolean(
          benefit && (benefit.resetPeriod === "four_years" || isTrustedTravelerCredit(benefit))
        );
        const effectiveResetDate =
          resetDate ??
          (isFourYear
            ? rawUsed > 0
              ? getNextResetDate("four_years", new Date())
              : toISODateString(new Date())
            : undefined);
        const updates: Partial<Benefit> = {
          usedValue: rawUsed,
          ...(effectiveResetDate ? { resetDate: effectiveResetDate } : {}),
        };
        if (
          benefit &&
          benefitNeedsActivationDate(benefit) &&
          !["monthly", "quarterly", "semi_annual"].includes(benefit.resetPeriod)
        ) {
          if (rawUsed > 0 && !benefit.activatedDate) {
            updates.activatedDate = toISODateString(new Date());
          } else if (rawUsed === 0 && benefit.activatedDate) {
            updates.activatedDate = undefined;
          }
        }
        if (benefit && isFourYear) {
          const today = new Date();
          const todayStr = toISODateString(today);
          const nextAnnualCompletion: Record<string, number> = {
            ...(benefit.annualCompletion || {}),
          };
          const nextRedemptionDates: Record<string, string> = {
            ...(benefit.redemptionDates || {}),
          };
          if (rawUsed > 0) {
            let redemptionDate: string;
            if (resetDate && isValidIsoDateString(resetDate)) {
              const parsedReset = parseLocalDate(resetDate);
              const rYear = parsedReset.getFullYear() - 4;
              const rMonth = parsedReset.getMonth();
              const rDay = Math.min(
                parsedReset.getDate(),
                new Date(rYear, rMonth + 1, 0).getDate()
              );
              redemptionDate = toISODateString(new Date(rYear, rMonth, rDay));
            } else {
              const targetYear = year ?? today.getFullYear();
              const rMonth = today.getMonth();
              const rDay = Math.min(
                today.getDate(),
                new Date(targetYear, rMonth + 1, 0).getDate()
              );
              redemptionDate = toISODateString(new Date(targetYear, rMonth, rDay));
            }
            const redemptionYear = parseLocalDate(redemptionDate).getFullYear();
            nextAnnualCompletion[String(redemptionYear)] = rawUsed;
            nextRedemptionDates[String(redemptionYear)] = redemptionDate;
            const prunedAnnualCompletion = pruneFourYearCooldownEntries(
              nextAnnualCompletion,
              redemptionYear
            );
            const prunedRedemptionDates = pruneFourYearCooldownEntries(
              nextRedemptionDates,
              redemptionYear
            );
            const reconciled = reconcileFourYearBenefitState({
              annualCompletion: prunedAnnualCompletion,
              todayStr,
              changedRedemptionDate: redemptionDate,
              currentResetDate: benefit.resetDate,
              redemptionDates: prunedRedemptionDates,
            });
            updates.annualCompletion = prunedAnnualCompletion;
            updates.redemptionDates = prunedRedemptionDates;
            updates.resetDate = reconciled.resetDate;
            updates.usedValue = reconciled.usedValue;
          } else {
            if (year !== undefined && String(year) in nextAnnualCompletion) {
              delete nextAnnualCompletion[String(year)];
              delete nextRedemptionDates[String(year)];
            } else {
              const latestRedeemed = getFourYearRedeemedYears(benefit, today).at(-1);
              if (latestRedeemed !== undefined) {
                delete nextAnnualCompletion[String(latestRedeemed)];
                delete nextRedemptionDates[String(latestRedeemed)];
              }
            }
            const reconciled = reconcileFourYearBenefitState({
              annualCompletion: nextAnnualCompletion,
              todayStr,
              currentResetDate: benefit.resetDate,
              redemptionDates: nextRedemptionDates,
            });
            updates.annualCompletion = nextAnnualCompletion;
            updates.redemptionDates = nextRedemptionDates;
            updates.resetDate = reconciled.resetDate;
            updates.usedValue = reconciled.usedValue;
          }
        } else if (benefit && benefit.resetPeriod === "monthly") {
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
        } else if (benefit && isYearTrackedCredit(benefit)) {
          const isAnn = isAnnualCredit(benefit);
          const userCard = isAnn
            ? await db.userCards.where("cardId").equals(benefit.cardId).first()
            : undefined;
          const today = new Date();
          const activeCycleYear = isAnn
            ? getAnnualBenefitCycleYear(benefit, userCard?.renewalDate, today)
            : today.getFullYear();
          const targetYear = year ?? activeCycleYear;
          const annualCompletion = {
            ...(benefit.annualCompletion || {}),
            [String(targetYear)]: rawUsed,
          };
          updates.annualCompletion = annualCompletion;
          updates.usedValue =
            targetYear === activeCycleYear
              ? rawUsed
              : getBenefitRawAnnualValueUsed(
                  { ...benefit, annualCompletion },
                  activeCycleYear,
                  isAnn ? userCard?.renewalDate : undefined,
                  today
                );
        }
        await db.benefits.update(benefitId, updates);
        appliedUpdates = updates;
      });
      if (appliedUpdates) {
        const nextUpdates: Partial<Benefit> = appliedUpdates;
        setBenefits((prev) => prev.map((b) => (b.id === benefitId ? { ...b, ...nextUpdates } : b)));
      }
    },
    []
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
      let nextState: { monthlyCompletion: Record<string, boolean>; usedValue: number } | null = null;
      await db.transaction("rw", [db.benefits], async () => {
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
        nextState = { monthlyCompletion, usedValue: newUsedValue };
      });
      if (nextState) {
        const patch: { monthlyCompletion: Record<string, boolean>; usedValue: number } = nextState;
        setBenefits((prev) =>
          prev.map((b) => (b.id === benefitId ? { ...b, ...patch } : b))
        );
      }
    },
    []
  );

  const setBenefitMonthsCompletion = React.useCallback(
    async (
      benefitId: string,
      year: number,
      monthsZeroIndexed: number[],
      completed: boolean
    ) => {
      const uniqueMonths = Array.from(
        new Set(monthsZeroIndexed.filter((m) => Number.isInteger(m) && m >= 0 && m < 12))
      );
      if (uniqueMonths.length === 0) return;

      let nextState: { monthlyCompletion: Record<string, boolean>; usedValue: number } | null = null;
      await db.transaction("rw", [db.benefits], async () => {
        const benefit = await db.benefits.get(benefitId);
        if (!benefit) return;
        const monthlyCompletion = { ...(benefit.monthlyCompletion || {}) };
        for (const m of uniqueMonths) {
          monthlyCompletion[getBenefitMonthKey(year, m)] = completed;
        }
        const updatedBenefit: Benefit = { ...benefit, monthlyCompletion };
        const currentYear = new Date().getFullYear();
        const newUsedValue = calculateBenefitUsedValue(updatedBenefit, currentYear);

        await db.benefits.update(benefitId, {
          monthlyCompletion,
          usedValue: newUsedValue,
        });
        nextState = { monthlyCompletion, usedValue: newUsedValue };
      });
      if (nextState) {
        const patch: { monthlyCompletion: Record<string, boolean>; usedValue: number } = nextState;
        setBenefits((prev) =>
          prev.map((b) => (b.id === benefitId ? { ...b, ...patch } : b))
        );
      }
    },
    []
  );

  const setAllBenefitMonthsCompletion = React.useCallback(
    async (benefitId: string, year: number, completed: boolean) => {
      let nextState: { monthlyCompletion: Record<string, boolean>; usedValue: number } | null = null;
      await db.transaction("rw", [db.benefits], async () => {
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
        nextState = { monthlyCompletion, usedValue: newUsedValue };
      });
      if (nextState) {
        const patch: { monthlyCompletion: Record<string, boolean>; usedValue: number } = nextState;
        setBenefits((prev) =>
          prev.map((b) => (b.id === benefitId ? { ...b, ...patch } : b))
        );
      }
    },
    []
  );

  const setBenefitQuarterCompletion = React.useCallback(
    async (
      benefitId: string,
      year: number,
      quarterZeroIndexed: number,
      completed: boolean
    ) => {
      let nextState: { quarterlyCompletion: Record<string, boolean>; usedValue: number } | null = null;
      await db.transaction("rw", [db.benefits], async () => {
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
        nextState = { quarterlyCompletion, usedValue: newUsedValue };
      });
      if (nextState) {
        const patch: { quarterlyCompletion: Record<string, boolean>; usedValue: number } = nextState;
        setBenefits((prev) =>
          prev.map((b) => (b.id === benefitId ? { ...b, ...patch } : b))
        );
      }
    },
    []
  );

  const setBenefitQuartersCompletion = React.useCallback(
    async (
      benefitId: string,
      year: number,
      quartersZeroIndexed: number[],
      completed: boolean
    ) => {
      const uniqueQuarters = Array.from(
        new Set(quartersZeroIndexed.filter((q) => Number.isInteger(q) && q >= 0 && q < 4))
      );
      if (uniqueQuarters.length === 0) return;

      let nextState: { quarterlyCompletion: Record<string, boolean>; usedValue: number } | null = null;
      await db.transaction("rw", [db.benefits], async () => {
        const benefit = await db.benefits.get(benefitId);
        if (!benefit) return;
        const quarterlyCompletion = { ...(benefit.quarterlyCompletion || {}) };
        for (const q of uniqueQuarters) {
          quarterlyCompletion[getBenefitQuarterKey(year, q)] = completed;
        }
        const updatedBenefit: Benefit = { ...benefit, quarterlyCompletion };
        const currentYear = new Date().getFullYear();
        const newUsedValue = calculateBenefitUsedValue(updatedBenefit, currentYear);

        await db.benefits.update(benefitId, {
          quarterlyCompletion,
          usedValue: newUsedValue,
        });
        nextState = { quarterlyCompletion, usedValue: newUsedValue };
      });
      if (nextState) {
        const patch: { quarterlyCompletion: Record<string, boolean>; usedValue: number } = nextState;
        setBenefits((prev) =>
          prev.map((b) => (b.id === benefitId ? { ...b, ...patch } : b))
        );
      }
    },
    []
  );

  const setAllBenefitQuartersCompletion = React.useCallback(
    async (benefitId: string, year: number, completed: boolean) => {
      let nextState: { quarterlyCompletion: Record<string, boolean>; usedValue: number } | null = null;
      await db.transaction("rw", [db.benefits], async () => {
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
        nextState = { quarterlyCompletion, usedValue: newUsedValue };
      });
      if (nextState) {
        const patch: { quarterlyCompletion: Record<string, boolean>; usedValue: number } = nextState;
        setBenefits((prev) =>
          prev.map((b) => (b.id === benefitId ? { ...b, ...patch } : b))
        );
      }
    },
    []
  );

  const advanceBenefitPeriod = React.useCallback(async (benefit: Benefit) => {
    const nextDate = advanceResetDate(benefit.resetDate, benefit.resetPeriod);
    await db.benefits.update(benefit.id, {
      usedValue: 0,
      resetDate: nextDate,
    });
    setBenefits((prev) =>
      prev.map((b) =>
        b.id === benefit.id ? { ...b, usedValue: 0, resetDate: nextDate } : b
      )
    );
  }, []);

  const resetBenefitsUsage = React.useCallback(async (cardId?: string) => {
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
      redemptionDates: {},
    }));

    await db.benefits.bulkPut(updated);
    setBenefits((prev) =>
      prev.map((b) =>
        !cardId || b.cardId === cardId
          ? {
              ...b,
              usedValue: 0,
              monthlyCompletion: {},
              quarterlyCompletion: {},
              annualCompletion: {},
              redemptionDates: {},
            }
          : b
      )
    );
  }, []);

  const resetCardToDefault = React.useCallback(
    async (cardId: string) => {
      const { ensureDefaultStateCache } = await import("@/lib/default-cache");
      const cached = await ensureDefaultStateCache();
      const defaultCard = cached.cards.find((c) => c.id === cardId);

      if (defaultCard) {
        const userCard = await db.userCards.where("cardId").equals(cardId).first();
        const defaultBenefits = cached.benefits
          .filter((b) => b.cardId === cardId)
          .map((b) => ({
            ...b,
            usedValue: 0,
            resetDate:
              isAnnualCredit(b) && userCard?.renewalDate
                ? getNextAnnualRefreshDate(userCard.renewalDate)
                : getNextResetDate(b.resetPeriod),
            monthlyCompletion: {},
            quarterlyCompletion: {},
            annualCompletion: {},
            redemptionDates: {},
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
        const resetBenefits = curBenefits.map((b) => {
          const rest = { ...b };
          delete rest.isHidden;
          return {
            ...rest,
            usedValue: 0,
            monthlyCompletion: {},
            quarterlyCompletion: {},
            annualCompletion: {},
            redemptionDates: {},
          };
        });
        if (resetBenefits.length > 0) {
          await db.benefits.bulkPut(resetBenefits);
        }
      }
      refresh();
    },
    [refresh]
  );

  const addBenefit = React.useCallback(async (benefit: Omit<Benefit, "id">) => {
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
    setBenefits((prev) => [...prev, cleanBenefit]);
  }, []);

  const updateBenefit = React.useCallback(
    async (benefitId: string, patch: Partial<Omit<Benefit, "id" | "cardId">>) => {
      let updatedBenefit: Benefit | null = null;
      await db.transaction("rw", [db.benefits], async () => {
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
        if ("isHidden" in patch && typeof next.isHidden !== "boolean") {
          delete next.isHidden;
        }
        if (next.resetPeriod === "monthly" || next.resetPeriod === "quarterly") {
          next.usedValue = calculateBenefitUsedValue(next, new Date().getFullYear());
        }
        await db.benefits.put(next);
        updatedBenefit = next;
      });
      if (updatedBenefit) {
        const next: Benefit = updatedBenefit;
        setBenefits((prev) => prev.map((b) => (b.id === benefitId ? next : b)));
      }
    },
    []
  );

  const recordDeletedDefaultId = React.useCallback(
    async (kind: "benefitIds" | "earnRateIds" | "bonusIds", id: string) => {
      const seed = await loadSeedCatalog();
      const isDefault =
        kind === "benefitIds"
          ? seed.getDefaultBenefits().some((b) => b.id === id)
          : kind === "earnRateIds"
            ? seed.getDefaultEarnRates().some((r) => r.id === id)
            : seed.getDefaultTransferBonuses().some((b) => b.id === id);
      if (!isDefault) return;

      const existingSetting = await db.appSettings.get(DELETED_CATALOG_IDS_SETTING_KEY);
      const next = mergeDeletedCatalogIds(parseDeletedCatalogIds(existingSetting?.value), {
        [kind]: [id],
      });
      await db.appSettings.put({
        key: DELETED_CATALOG_IDS_SETTING_KEY,
        value: JSON.stringify(next),
      });
    },
    []
  );

  const deleteBenefit = React.useCallback(
    async (benefitId: string) => {
      await db.benefits.delete(benefitId);
      setBenefits((prev) => prev.filter((b) => b.id !== benefitId));
      await recordDeletedDefaultId("benefitIds", benefitId);
    },
    [recordDeletedDefaultId]
  );

  const addEarnRate = React.useCallback(async (rate: Omit<EarnRate, "id">) => {
    const created: EarnRate = { ...rate, id: generateId() };
    await db.earnRates.add(created);
    setEarnRates((prev) => [...prev, created]);
  }, []);

  const updateEarnRate = React.useCallback(
    async (rateId: string, patch: Partial<Omit<EarnRate, "id" | "cardId">>) => {
      await db.earnRates.update(rateId, patch);
      setEarnRates((prev) => prev.map((r) => (r.id === rateId ? { ...r, ...patch } : r)));
    },
    []
  );

  const deleteEarnRate = React.useCallback(
    async (rateId: string) => {
      await db.earnRates.delete(rateId);
      setEarnRates((prev) => prev.filter((r) => r.id !== rateId));
      await recordDeletedDefaultId("earnRateIds", rateId);
    },
    [recordDeletedDefaultId]
  );

  const upsertCardTransfer = React.useCallback(
    async (input: {
      cardId: string;
      partnerId: string;
      pointsCurrency: PointsCurrency;
      ratio: number;
      minTransfer?: number;
    }) => {
      let updatedId: string | null = null;
      let updatedPatch: {
        pointsCurrency: PointsCurrency;
        ratio: number;
        minTransfer: number | undefined;
        disabled: boolean;
      } | null = null;
      let createdTransfer: CardTransfer | null = null;

      await db.transaction("rw", [db.cardTransfers], async () => {
        const existing = await db.cardTransfers
          .where("cardId")
          .equals(input.cardId)
          .filter((t) => t.partnerId === input.partnerId)
          .first();

        if (existing) {
          const patch = {
            pointsCurrency: input.pointsCurrency,
            ratio: input.ratio,
            minTransfer: input.minTransfer,
            disabled: false,
          };
          await db.cardTransfers.update(existing.id, patch);
          updatedId = existing.id;
          updatedPatch = patch;
        } else {
          const created: CardTransfer = {
            id: generateId(),
            cardId: input.cardId,
            partnerId: input.partnerId,
            pointsCurrency: input.pointsCurrency,
            ratio: input.ratio,
            minTransfer: input.minTransfer,
            disabled: false,
          };
          await db.cardTransfers.add(created);
          createdTransfer = created;
        }
      });

      if (updatedId && updatedPatch) {
        const id: string = updatedId;
        const patch: {
          pointsCurrency: PointsCurrency;
          ratio: number;
          minTransfer: number | undefined;
          disabled: boolean;
        } = updatedPatch;
        setRawCardTransfers((prev) =>
          prev.map((t) => (t.id === id ? { ...t, ...patch } : t))
        );
      } else if (createdTransfer) {
        const created: CardTransfer = createdTransfer;
        setRawCardTransfers((prev) => [...prev, created]);
      }
    },
    []
  );

  const deleteCardTransfer = React.useCallback(async (transferId: string) => {
    let disabledId: string | null = null;
    let putTombstone: CardTransfer | null = null;
    let deletedId: string | null = null;

    await db.transaction(
      "rw",
      [db.cardTransfers, db.cards, db.ecosystemTransfers],
      async () => {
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
              disabledId = existing.id;
            } else {
              const tombstone: CardTransfer = {
                id: `override-${cardId}-${partnerId}`,
                cardId,
                partnerId,
                pointsCurrency: card?.pointsCurrency ?? "ultimate_rewards",
                ratio: 0,
                disabled: true,
              };
              await db.cardTransfers.put(tombstone);
              putTombstone = tombstone;
            }
          }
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
              disabledId = existing.id;
              return;
            }
          }
          await db.cardTransfers.delete(transferId);
          deletedId = transferId;
        }
      }
    );

    if (disabledId) {
      const id = disabledId;
      setRawCardTransfers((prev) =>
        prev.map((t) => (t.id === id ? { ...t, disabled: true, ratio: 0 } : t))
      );
    } else if (putTombstone) {
      const tombstone: CardTransfer = putTombstone;
      setRawCardTransfers((prev) => {
        const idx = prev.findIndex((t) => t.id === tombstone.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = tombstone;
          return next;
        }
        return [...prev, tombstone];
      });
    } else if (deletedId) {
      const id = deletedId;
      setRawCardTransfers((prev) => prev.filter((t) => t.id !== id));
    }
  }, []);

  const addTransferPartner = React.useCallback(
    async (input: {
      name: string;
      type: PartnerType;
      program: string;
      alliance?: string;
      logoEmoji: string;
    }) => {
      const id = `partner-custom-${generateId()}`;
      const partner: TransferPartner = {
        id,
        name: input.name.trim(),
        type: input.type,
        program: input.program.trim() || input.name.trim(),
        alliance: input.alliance?.trim() || undefined,
        logoEmoji:
          input.logoEmoji ||
          (input.type === "airline" ? "✈️" : input.type === "rail" ? "🚆" : "🏨"),
      };
      await db.transferPartners.add(partner);
      setTransferPartners((prev) => [...prev, partner]);
      return id;
    },
    []
  );

  const addTransferBonus = React.useCallback(async (bonus: Omit<TransferBonus, "id">) => {
    const created: TransferBonus = { ...bonus, id: generateId() };
    await db.transferBonuses.add(created);
    setTransferBonuses((prev) => [...prev, created]);
  }, []);

  const updateTransferBonus = React.useCallback(
    async (bonusId: string, patch: Partial<Omit<TransferBonus, "id">>) => {
      await db.transferBonuses.update(bonusId, patch);
      setTransferBonuses((prev) =>
        prev.map((b) => (b.id === bonusId ? { ...b, ...patch } : b))
      );
    },
    []
  );

  const deleteTransferBonus = React.useCallback(
    async (bonusId: string) => {
      await db.transferBonuses.delete(bonusId);
      setTransferBonuses((prev) => prev.filter((b) => b.id !== bonusId));
      await recordDeletedDefaultId("bonusIds", bonusId);
    },
    [recordDeletedDefaultId]
  );

  const updatePointValuation = React.useCallback(
    async (currency: PointsCurrency, currencyName: string, centsPerPoint: number) => {
      const parsed = Number(centsPerPoint);
      if (!Number.isFinite(parsed) || parsed <= 0) return;
      const [{ getDefaultPointValuations }, existing] = await Promise.all([
        loadSeedCatalog(),
        db.pointValuations.get(currency),
      ]);
      const def = getDefaultPointValuations().find((v) => v.currency === currency);
      const updated: PointValuation = {
        currency,
        currencyName,
        centsPerPoint: Math.max(0.1, Math.min(10, parsed)),
        tpgValuationCpp: existing?.tpgValuationCpp ?? def?.tpgValuationCpp,
        tpgPreviousValuationCpp:
          existing?.tpgPreviousValuationCpp ?? def?.tpgPreviousValuationCpp,
        tpgValuationUpdatedAt: existing?.tpgValuationUpdatedAt ?? def?.tpgValuationUpdatedAt,
      };
      await db.pointValuations.put(updated);
      setPointValuations((prev) => {
        const idx = prev.findIndex((v) => v.currency === currency);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = updated;
          return next;
        }
        return [...prev, updated];
      });
    },
    []
  );

  const resetPointValuations = React.useCallback(async () => {
    const { getDefaultPointValuations } = await loadSeedCatalog();
    const defaults = getDefaultPointValuations();
    await db.transaction("rw", [db.pointValuations, db.appSettings], async () => {
      await db.pointValuations.clear();
      await db.pointValuations.bulkPut(defaults);
      await db.appSettings.delete(PROGRAM_VALUATIONS_SETTING_KEY);
    });
    setPointValuations(defaults);
    setProgramValuations({});
  }, []);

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

      let next: Record<string, number> = {};
      await db.transaction("rw", [db.appSettings], async () => {
        const existingSetting = await db.appSettings.get(PROGRAM_VALUATIONS_SETTING_KEY);
        next = {};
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
      });
      setProgramValuations(next);
    },
    [updatePointValuation]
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

      const [{ getDefaultPointValuations }, existingVals] = await Promise.all([
        loadSeedCatalog(),
        db.pointValuations.toArray(),
      ]);
      const defaultVals = getDefaultPointValuations();
      const sourceVals = existingVals.length > 0 ? existingVals : defaultVals;
      const defaultByCurrency = new Map(defaultVals.map((v) => [v.currency, v]));

      const updatedCurrencies: PointValuation[] = sourceVals.map((v) => {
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

      const entries = getVisibleCardValuations(allCardsWithDetailsRef.current, {
        pointValuations: sourceVals,
        programValuations: {},
        transferPartners: transferPartnersRef.current,
        transferEcosystems: transferEcosystemsRef.current,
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
      setPointValuations(updatedCurrencies);
      setProgramValuations(nextProgramOverrides);
    },
    [resetPointValuations]
  );

  const updateOptimizerMonthlySpend = React.useCallback(
    async (next: Record<SpendCategory, number>) => {
      setOptimizerMonthlySpend(next);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent<Record<SpendCategory, number>>(OPTIMIZER_SPEND_CHANGE_EVENT, {
            detail: next,
          })
        );
      }
      await db.appSettings.put({
        key: "optimizerMonthlySpend",
        value: JSON.stringify(next),
      });
    },
    []
  );

  const updateOptimizerCategorySpend = React.useCallback(
    async (category: string, amount: number) => {
      const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
      let next: Record<SpendCategory, number> = { ...EMPTY_MONTHLY_SPEND };
      await db.transaction("rw", [db.appSettings], async () => {
        const spendSetting = await db.appSettings.get("optimizerMonthlySpend");
        let current: Record<SpendCategory, number> = { ...EMPTY_MONTHLY_SPEND };
        if (spendSetting?.value) {
          try {
            const parsed = JSON.parse(spendSetting.value) as Partial<
              Record<SpendCategory, number>
            >;
            current = {
              ...EMPTY_MONTHLY_SPEND,
              ...parsed,
            };
          } catch {
            current = { ...EMPTY_MONTHLY_SPEND };
          }
        }
        next = {
          ...current,
          [category]: safeAmount,
        } as Record<SpendCategory, number>;
        await db.appSettings.put({
          key: "optimizerMonthlySpend",
          value: JSON.stringify(next),
        });
      });
      setOptimizerMonthlySpend(next);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent<Record<SpendCategory, number>>(OPTIMIZER_SPEND_CHANGE_EVENT, {
            detail: next,
          })
        );
      }
    },
    []
  );

  const resetOptimizerMonthlySpend = React.useCallback(
    async (mode: "default" | "empty" = "default") => {
      const next =
        mode === "empty" ? { ...EMPTY_MONTHLY_SPEND } : { ...DEFAULT_MONTHLY_SPEND };
      setOptimizerMonthlySpend(next);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent<Record<SpendCategory, number>>(OPTIMIZER_SPEND_CHANGE_EVENT, {
            detail: next,
          })
        );
      }
      await db.appSettings.put({
        key: "optimizerMonthlySpend",
        value: JSON.stringify(next),
      });
    },
    []
  );

  const setHideGlobalEntryCredits = React.useCallback(async (hide: boolean) => {
    setHideGlobalEntryCreditsState(hide);
    try {
      await db.appSettings.put({
        key: HIDE_GLOBAL_ENTRY_CREDITS_SETTING_KEY,
        value: hide ? "true" : "false",
      });
    } catch (err) {
      setHideGlobalEntryCreditsState(!hide);
      throw err;
    }
  }, []);

  const setCreditRecoveryPeriod = React.useCallback(
    async (period: CreditRecoveryPeriod) => {
      const prev = creditRecoveryPeriodRef.current;
      creditRecoveryPeriodRef.current = period;
      setCreditRecoveryPeriodState(period);
      try {
        await db.appSettings.put({
          key: CREDIT_RECOVERY_PERIOD_SETTING_KEY,
          value: period,
        });
      } catch (err) {
        creditRecoveryPeriodRef.current = prev;
        setCreditRecoveryPeriodState(prev);
        throw err;
      }
    },
    []
  );

  const setHiddenNavRoutes = React.useCallback(
    async (routes: HideableNavRoute[]) => {
      const sanitized = parseHiddenNavRoutes(JSON.stringify(routes));
      const prev = hiddenNavRoutesRef.current;
      hiddenNavRoutesRef.current = sanitized;
      setHiddenNavRoutesState(sanitized);
      try {
        await db.appSettings.put({
          key: HIDDEN_NAV_ROUTES_SETTING_KEY,
          value: JSON.stringify(sanitized),
        });
      } catch (err) {
        hiddenNavRoutesRef.current = prev;
        setHiddenNavRoutesState(prev);
        throw err;
      }
    },
    []
  );

  const toggleHiddenNavRoute = React.useCallback(async (href: string) => {
    let next: HideableNavRoute[] = hiddenNavRoutesRef.current;
    await db.transaction("rw", [db.appSettings], async () => {
      const setting = await db.appSettings.get(HIDDEN_NAV_ROUTES_SETTING_KEY);
      const current = parseHiddenNavRoutes(setting?.value);
      const candidate = current.includes(href as HideableNavRoute)
        ? current.filter((r) => r !== href)
        : [...current, href];
      next = parseHiddenNavRoutes(JSON.stringify(candidate));
      await db.appSettings.put({
        key: HIDDEN_NAV_ROUTES_SETTING_KEY,
        value: JSON.stringify(next),
      });
    });
    hiddenNavRoutesRef.current = next;
    setHiddenNavRoutesState(next);
  }, []);

  const setHideThemeToggle = React.useCallback(async (hide: boolean) => {
    setHideThemeToggleState(hide);
    try {
      await db.appSettings.put({
        key: HIDE_THEME_TOGGLE_SETTING_KEY,
        value: hide ? "true" : "false",
      });
    } catch (err) {
      setHideThemeToggleState(!hide);
      throw err;
    }
  }, []);

  const setHideReportIssue = React.useCallback(async (hide: boolean) => {
    setHideReportIssueState(hide);
    try {
      await db.appSettings.put({
        key: HIDE_REPORT_ISSUE_SETTING_KEY,
        value: hide ? "true" : "false",
      });
    } catch (err) {
      setHideReportIssueState(!hide);
      throw err;
    }
  }, []);

  const exportDatabaseBackup = React.useCallback(
    async (options?: { format?: "delta" | "full" }): Promise<ValidatedBackupPayload> => {
      const requestedFormat = options?.format ?? "delta";
      const [
        dbCards,
        dbEarnRates,
        dbBenefits,
        dbTransferPartners,
        dbTransferEcosystems,
        dbEcosystemTransfers,
        dbCardTransfers,
        dbTransferBonuses,
        dbUserCards,
        dbPointValuations,
        dbAppSettings,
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

      const exportedAt = new Date().toISOString();

      if (requestedFormat === "full") {
        const storedDeleted = dbAppSettings.find(
          (s) => s.key === DELETED_CATALOG_IDS_SETTING_KEY
        );
        const deletedIds = toCompactDeletedIds(
          parseDeletedCatalogIds(storedDeleted?.value)
        );
        return {
          version: LEGACY_FULL_BACKUP_SCHEMA_VERSION,
          schemaVersion: LEGACY_FULL_BACKUP_SCHEMA_VERSION,
          format: "full",
          exportedAt,
          ...(deletedIds ? { deletedIds } : {}),
          data: {
            cards: dbCards,
            earnRates: dbEarnRates,
            benefits: dbBenefits,
            transferPartners: dbTransferPartners,
            transferEcosystems: dbTransferEcosystems,
            ecosystemTransfers: dbEcosystemTransfers,
            cardTransfers: dbCardTransfers,
            transferBonuses: dbTransferBonuses,
            userCards: dbUserCards,
            pointValuations: dbPointValuations,
            appSettings: dbAppSettings,
          },
        };
      }

      const seed = await loadSeedCatalog();
      const delta = buildDeltaBackupData(
        {
          cards: dbCards,
          earnRates: dbEarnRates,
          benefits: dbBenefits,
          transferPartners: dbTransferPartners,
          cardTransfers: dbCardTransfers,
          transferBonuses: dbTransferBonuses,
          userCards: dbUserCards,
          pointValuations: dbPointValuations,
          appSettings: dbAppSettings,
        },
        {
          cards: seed.getDefaultCards(),
          earnRates: seed.getDefaultEarnRates(),
          benefits: seed.getDefaultBenefits(),
          transferPartners: seed.getDefaultTransferPartners(),
          cardTransfers: seed.getDefaultCardTransfers(),
          transferBonuses: seed.getDefaultTransferBonuses(),
        }
      );

      return {
        version: BACKUP_SCHEMA_VERSION,
        schemaVersion: BACKUP_SCHEMA_VERSION,
        format: "delta",
        exportedAt,
        ...(delta.deletedIds ? { deletedIds: delta.deletedIds } : {}),
        data: delta.data,
      };
    },
    []
  );

  const importDatabaseBackup = React.useCallback(
    async (backup: DatabaseBackup | unknown, mode: "replace" | "merge") => {
      const validation = validateBackupPayload(backup);
      if (!validation.valid) {
        throw new Error(validation.error);
      }
      const { format, deletedIds } = validation.payload;
      const d = validation.payload.data;

      mutationEpochRef.current += 1;

      const preloadedSeed = format === "delta" ? await loadSeedCatalog() : null;

      await db.transaction("rw", [...ALL_DB_TABLES], async () => {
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

        if (preloadedSeed) {
          await applySeedMissingDefaultsInTx(
            preloadedSeed,
            mode === "replace"
              ? { includeWallet: false, includeBonuses: true, includeValuations: true }
              : { includeWallet: false, includeBonuses: false, includeValuations: false }
          );
        }

        if (d.cards?.length) await db.cards.bulkPut(d.cards);
        if (d.earnRates?.length) await db.earnRates.bulkPut(d.earnRates);
        if (d.benefits?.length) await db.benefits.bulkPut(d.benefits);
        if (d.transferPartners?.length) await db.transferPartners.bulkPut(d.transferPartners);
        if (d.transferEcosystems?.length) await db.transferEcosystems.bulkPut(d.transferEcosystems);
        if (d.ecosystemTransfers?.length) await db.ecosystemTransfers.bulkPut(d.ecosystemTransfers);
        if (d.cardTransfers?.length) await db.cardTransfers.bulkPut(d.cardTransfers);
        if (d.transferBonuses?.length) await db.transferBonuses.bulkPut(d.transferBonuses);
        if (d.userCards?.length) {
          if (mode === "merge") {
            const existingUserCards = await db.userCards.toArray();
            const existingByCardId = new Map(existingUserCards.map((u) => [u.cardId, u]));
            const dedupedByCardId = new Map<string, UserCard>();
            for (const uc of d.userCards) {
              const existing = existingByCardId.get(uc.cardId);
              dedupedByCardId.set(uc.cardId, existing ? { ...uc, id: existing.id } : uc);
            }
            await db.userCards.bulkPut(Array.from(dedupedByCardId.values()));
          } else {
            await db.userCards.bulkPut(d.userCards);
          }
        }
        if (d.pointValuations?.length) await db.pointValuations.bulkPut(d.pointValuations);
        if (d.appSettings?.length) {
          const settingsToPut =
            deletedIds && format === "delta"
              ? d.appSettings.filter((s) => s.key !== DELETED_CATALOG_IDS_SETTING_KEY)
              : d.appSettings;
          if (settingsToPut.length) await db.appSettings.bulkPut(settingsToPut);
        }

        if (hasAnyDeletedCatalogIds(deletedIds)) {
          const existingDeletedSetting =
            mode === "merge"
              ? await db.appSettings.get(DELETED_CATALOG_IDS_SETTING_KEY)
              : undefined;
          const mergedDeleted = mergeDeletedCatalogIds(
            parseDeletedCatalogIds(existingDeletedSetting?.value),
            deletedIds
          );
          if (mergedDeleted.benefitIds.length > 0) {
            await db.benefits.bulkDelete(mergedDeleted.benefitIds);
          }
          if (mergedDeleted.earnRateIds.length > 0) {
            await db.earnRates.bulkDelete(mergedDeleted.earnRateIds);
          }
          if (mergedDeleted.bonusIds.length > 0) {
            await db.transferBonuses.bulkDelete(mergedDeleted.bonusIds);
          }
          await db.appSettings.put({
            key: DELETED_CATALOG_IDS_SETTING_KEY,
            value: JSON.stringify(mergedDeleted),
          });
        }

        if (d.cards?.length || d.userCards?.length) {
          await db.appSettings.delete("localDataCleared");
        }
      });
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
    mutationEpochRef.current += 1;
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem("howcard_dismiss_posting_tip");
        localStorage.removeItem("howcard_minimize_posting_tip");
      } catch {}
      window.dispatchEvent(
        new CustomEvent<Record<SpendCategory, number>>(OPTIMIZER_SPEND_CHANGE_EVENT, {
          detail: { ...EMPTY_MONTHLY_SPEND },
        })
      );
    }
    const { restoreCachedDefaultStateToDb } = await import("@/lib/default-cache");
    await restoreCachedDefaultStateToDb();
    creditRecoveryPeriodRef.current = "cardmember";
    hiddenNavRoutesRef.current = [];
    setHideGlobalEntryCreditsState(false);
    setCreditRecoveryPeriodState("cardmember");
    setHiddenNavRoutesState([]);
    setHideThemeToggleState(false);
    setHideReportIssueState(false);
    refresh();
  }, [refresh]);

  const seedSampleBonusesOnly = React.useCallback(async () => {
    const { ensureDefaultStateCache } = await import("@/lib/default-cache");
    const cached = await ensureDefaultStateCache();
    await db.transferBonuses.bulkPut(cached.transferBonuses);
    refresh();
  }, [refresh]);

  const loadStarterWalletCards = React.useCallback(async () => {
    const [{ getStarterUserCards }, existingCards, clearedSetting] = await Promise.all([
      loadSeedCatalog(),
      db.cards.toArray(),
      db.appSettings.get("localDataCleared"),
    ]);

    const catalogMissing =
      clearedSetting?.value === "true" || !existingCards.some((c) => !c.isCustom);
    if (catalogMissing) {
      await seedMissingDefaults({
        includeWallet: false,
        includeBonuses: true,
        includeValuations: true,
      });
      await db.appSettings.delete("localDataCleared");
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

  const removeStarterWalletCards = React.useCallback(async () => {
    const starterIds = Array.from(TARGET_CARD_ID_SET);
    const matching = await db.userCards.where("cardId").anyOf(starterIds).toArray();
    if (matching.length > 0) {
      await db.userCards.bulkDelete(matching.map((u) => u.id));
      const deletedIds = new Set(matching.map((u) => u.id));
      setUserCards((prev) => prev.filter((u) => !deletedIds.has(u.id)));
    }
  }, []);

  // ─── Memoized Context Values ───────────────────────────────────────────────

  const legacyContextValue = React.useMemo<DatabaseContextValue>(
    () => ({
      isReady,
      refreshKey,
      refresh,
      showToast,
      checkAndResetExpiredBenefits,
    }),
    [isReady, refreshKey, refresh]
  );

  const actionsValue = React.useMemo<DatabaseActionsValue>(
    () => ({
      refresh,
      showToast,
      checkAndResetExpiredBenefits,
      addCardToWallet,
      removeCardFromWallet,
      updateUserCard,
      createCustomCard,
      updateCard,
      deleteCustomCard,
      updateBenefitUsage,
      setBenefitAnnualUsage,
      setBenefitMonthCompletion,
      setBenefitMonthsCompletion,
      setAllBenefitMonthsCompletion,
      setBenefitQuarterCompletion,
      setBenefitQuartersCompletion,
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
      updateOptimizerCategorySpend,
      resetOptimizerMonthlySpend,
      setHideGlobalEntryCredits,
      setCreditRecoveryPeriod,
      setHiddenNavRoutes,
      toggleHiddenNavRoute,
      setHideThemeToggle,
      setHideReportIssue,
      exportDatabaseBackup,
      importDatabaseBackup,
      syncDefaultCatalog,
      resetAllData,
      seedSampleBonusesOnly,
      loadStarterWalletCards,
      removeStarterWalletCards,
      restoreDefaultWalletCards: loadStarterWalletCards,
    }),
    [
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
      setBenefitMonthsCompletion,
      setAllBenefitMonthsCompletion,
      setBenefitQuarterCompletion,
      setBenefitQuartersCompletion,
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
      updateOptimizerCategorySpend,
      resetOptimizerMonthlySpend,
      setHideGlobalEntryCredits,
      setCreditRecoveryPeriod,
      setHiddenNavRoutes,
      toggleHiddenNavRoute,
      setHideThemeToggle,
      setHideReportIssue,
      exportDatabaseBackup,
      importDatabaseBackup,
      syncDefaultCatalog,
      resetAllData,
      seedSampleBonusesOnly,
      loadStarterWalletCards,
      removeStarterWalletCards,
    ]
  );

  const walletMembershipValue = React.useMemo<WalletMembershipSlice>(
    () => ({
      loading,
      userCards,
      walletByCardId,
      activeCardIds,
    }),
    [loading, userCards, walletByCardId, activeCardIds]
  );

  const walletCardsValue = React.useMemo<WalletCardsSlice>(
    () => ({
      loading,
      todayStr,
      userCards,
      walletByCardId,
      walletCards,
      activeWalletCards,
      cardsWithDetails,
      allCardsWithDetails,
      cardDetailsMap,
    }),
    [
      loading,
      todayStr,
      userCards,
      walletByCardId,
      walletCards,
      activeWalletCards,
      cardsWithDetails,
      allCardsWithDetails,
      cardDetailsMap,
    ]
  );

  const benefitUsageValue = React.useMemo<BenefitUsageSlice>(
    () => ({
      loading,
      todayStr,
      benefits,
      benefitsByCard,
    }),
    [loading, todayStr, benefits, benefitsByCard]
  );

  const transferBonusesValue = React.useMemo<TransferBonusesSlice>(
    () => ({
      loading,
      todayStr,
      transferBonuses,
      activeBonuses,
      upcomingBonuses,
      expiredBonuses,
    }),
    [loading, todayStr, transferBonuses, activeBonuses, upcomingBonuses, expiredBonuses]
  );

  const valuationsSettingsValue = React.useMemo<ValuationsSettingsSlice>(
    () => ({
      loading,
      pointValuations,
      programValuations,
      valuationsMap,
      cardValuationsMap,
      visibleCardValuations,
      optimizerMonthlySpend,
      hideGlobalEntryCredits,
      creditRecoveryPeriod,
      hiddenNavRoutes,
      hideThemeToggle,
      hideReportIssue,
    }),
    [
      loading,
      pointValuations,
      programValuations,
      valuationsMap,
      cardValuationsMap,
      visibleCardValuations,
      optimizerMonthlySpend,
      hideGlobalEntryCredits,
      creditRecoveryPeriod,
      hiddenNavRoutes,
      hideThemeToggle,
      hideReportIssue,
    ]
  );

  const syncMetadataValue = React.useMemo<SyncMetadataSlice>(
    () => ({
      isReady,
      loading,
      refreshKey,
      todayStr,
      lastDailySyncAt,
      nextDailySyncAt,
    }),
    [isReady, loading, refreshKey, todayStr, lastDailySyncAt, nextDailySyncAt]
  );

  const catalogDataValue = React.useMemo<CatalogDataSlice>(
    () => ({
      loading,
      todayStr,
      cards,
      earnRates,
      transferPartners,
      transferEcosystems,
      ecosystemTransfers,
      cardTransfers: joinedCardTransfers,
      cardMap,
      partnerMap,
      cardsWithDetails: catalogCardsWithDetails,
      allCardsWithDetails: catalogAllCardsWithDetails,
      cardDetailsMap: catalogCardDetailsMap,
    }),
    [
      loading,
      todayStr,
      cards,
      earnRates,
      transferPartners,
      transferEcosystems,
      ecosystemTransfers,
      joinedCardTransfers,
      cardMap,
      partnerMap,
      catalogCardsWithDetails,
      catalogAllCardsWithDetails,
      catalogCardDetailsMap,
    ]
  );

  return (
    <DatabaseContext.Provider value={legacyContextValue}>
      <DatabaseActionsContext.Provider value={actionsValue}>
        <SyncMetadataContext.Provider value={syncMetadataValue}>
          <WalletMembershipContext.Provider value={walletMembershipValue}>
            <BenefitUsageContext.Provider value={benefitUsageValue}>
              <TransferBonusesContext.Provider value={transferBonusesValue}>
                <CatalogDataContext.Provider value={catalogDataValue}>
                  <WalletCardsContext.Provider value={walletCardsValue}>
                    <ValuationsSettingsContext.Provider value={valuationsSettingsValue}>
                      {children}
                      <ToastContainer />
                    </ValuationsSettingsContext.Provider>
                  </WalletCardsContext.Provider>
                </CatalogDataContext.Provider>
              </TransferBonusesContext.Provider>
            </BenefitUsageContext.Provider>
          </WalletMembershipContext.Provider>
        </SyncMetadataContext.Provider>
      </DatabaseActionsContext.Provider>
    </DatabaseContext.Provider>
  );
}
