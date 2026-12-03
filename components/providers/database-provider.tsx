"use client";

import * as React from "react";
import { db } from "@/lib/db";
import { ensureDefaultStateCache } from "@/lib/default-cache";
import {
  advanceResetDate,
  cn,
  DEFAULT_CATALOG_CARD_COUNT,
  formatCurrency,
  getBenefitMonthlyValue,
  getBenefitPerceivedValue,
  getBenefitQuarterlyValue,
  getNextAnnualRefreshDate,
  isAnnualCredit,
  isBenefitEnded,
  toISODateString,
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
import type { Benefit, LiveCardCandidate, TransferBonus } from "@/lib/types";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import {
  PARTNER_IDS,
  SEED_VERSION,
  TARGET_CARD_ID_SET,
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
} from "@/lib/seed-data";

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

let activeToasts: ToastItem[] = [];
const toastListeners = new Set<() => void>();

export function showToast(toast: Omit<ToastItem, "id"> & { id?: string }): string {
  const id = toast.id || Math.random().toString(36).slice(2, 9);
  const newToast: ToastItem = {
    id,
    title: toast.title,
    message: toast.message,
    type: toast.type || "info",
    duration: toast.duration ?? 6000,
    action: toast.action,
  };
  activeToasts = [...activeToasts, newToast];
  toastListeners.forEach((fn) => fn());

  if (newToast.duration && newToast.duration > 0) {
    setTimeout(() => {
      dismissToast(id);
    }, newToast.duration);
  }
  return id;
}

export function dismissToast(id: string): void {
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
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 right-4 z-50 flex flex-col gap-2 pointer-events-none sm:left-auto sm:right-5 sm:w-[380px] sm:max-w-[calc(100vw-2.5rem)] lg:bottom-5"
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
                  className="inline-flex min-h-8 items-center justify-center rounded-lg border border-default bg-elevated px-2.5 text-xs font-medium text-foreground transition-colors hover:border-emerald/40 hover:text-emerald focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-8 md:w-8"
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
export async function checkAndResetExpiredBenefits(): Promise<{
  resetCount: number;
  resetBenefitNames: string[];
}> {
  try {
    const today = new Date();
    const todayStr = toISODateString(today);
    const [allBenefits, allCards, userCards] = await Promise.all([
      db.benefits.toArray(),
      db.cards.toArray(),
      db.userCards.toArray(),
    ]);

    const cardMap = new Map(allCards.map((c) => [c.id, c]));
    const ownedCardIds = new Set(
      userCards.filter((u) => u.isActive !== false).map((u) => u.cardId)
    );

    // Strict statement credit isolation per knowledgeai.md: b.type === 'credit'
    const credits = allBenefits.filter((b) => b.type === "credit");

    const benefitsToUpdate: Benefit[] = [];
    const resetCreditsForNotification: {
      benefit: Benefit;
      cardName: string;
      amountStr: string;
      isOwned: boolean;
    }[] = [];

    for (const b of credits) {
      // Do not auto-reset non-recurring one-time credits or permanently ended credits
      if (b.resetPeriod === "one_time") continue;
      if (isBenefitEnded(b, today)) continue;
      if (!b.resetDate || b.resetDate >= todayStr) continue;

      // resetDate is strictly in the past: advance resetDate until it reaches today or future
      let nextResetDate = b.resetDate;
      let safety = 0;
      while (nextResetDate < todayStr && safety < 120) {
        nextResetDate = advanceResetDate(nextResetDate, b.resetPeriod);
        safety++;
      }

      const updatedBenefit: Benefit = {
        ...b,
        usedValue: 0,
        resetDate: nextResetDate,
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

const TARGET_REFRESH_CARD_IDS = TARGET_CARD_ID_SET;

export interface SeedDefaultsOptions {
  includeWallet?: boolean;
  includeBonuses?: boolean;
  includeValuations?: boolean;
}

let activeSeedPromise: Promise<void> | null = null;

export async function seedMissingDefaults(
  options: boolean | SeedDefaultsOptions = true
) {
  if (activeSeedPromise) {
    return activeSeedPromise;
  }
  activeSeedPromise = runSeedMissingDefaults(options).finally(() => {
    activeSeedPromise = null;
  });
  return activeSeedPromise;
}

async function runSeedMissingDefaults(
  options: boolean | SeedDefaultsOptions = true
) {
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
  ] = await Promise.all([
    db.cards.toArray(),
    db.earnRates.toArray(),
    db.benefits.toArray(),
    db.transferPartners.toArray(),
    db.cardTransfers.toArray(),
    db.pointValuations.toArray(),
    db.userCards.toArray(),
    db.transferBonuses.toArray(),
  ]);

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
    TARGET_REFRESH_CARD_IDS.has(c.id)
  );
  const cardsNeedingEcosystemSync = existingCards
    .filter((existing) => !TARGET_REFRESH_CARD_IDS.has(existing.id))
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
    (e) => !earnRateIds.has(e.id) || TARGET_REFRESH_CARD_IDS.has(e.cardId)
  );
  const defaultEarnRateMap = new Map(defaultEarnRates.map((e) => [e.id, e]));
  const earnRatesNeedingSync = existingEarnRates
    .map((existing) => {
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
        cardIds.has(b.cardId) ||
        missingCards.some((c) => c.id === b.cardId)
    )
    .map((b) => {
      const existing = benefitMap.get(b.id);
      const cardRenewalDate = userCardRenewalMap.get(b.cardId);
      if (existing) {
        const isPeriodUpdated = existing.resetPeriod !== b.resetPeriod;
        const isOneTimeDateUpdated =
          b.resetPeriod === "one_time" && existing.resetDate !== b.resetDate;
        const isAnnualRenewalMisaligned = Boolean(
          isAnnualCredit(b) && cardRenewalDate && existing.resetDate !== cardRenewalDate
        );
        const shouldUpdateResetDate =
          isPeriodUpdated || isOneTimeDateUpdated || isAnnualRenewalMisaligned;
        const resetDate =
          isAnnualRenewalMisaligned && cardRenewalDate
            ? getNextAnnualRefreshDate(cardRenewalDate)
            : shouldUpdateResetDate
              ? b.resetDate
              : existing.resetDate;
        const mergedEndDate = b.endDate ?? existing.endDate;
        const mergedEndNote = b.endNote ?? existing.endNote;
        return {
          ...b,
          usedValue: existing.usedValue,
          resetDate,
          ...(typeof existing.perceivedValue === "number" && Number.isFinite(existing.perceivedValue)
            ? { perceivedValue: existing.perceivedValue }
            : {}),
          ...(mergedEndDate ? { endDate: mergedEndDate } : {}),
          ...(mergedEndNote ? { endNote: mergedEndNote } : {}),
          monthlyCompletion: existing.monthlyCompletion ?? b.monthlyCompletion,
          quarterlyCompletion: existing.quarterlyCompletion ?? b.quarterlyCompletion,
          ...(existing.annualCompletion || b.annualCompletion
            ? { annualCompletion: existing.annualCompletion ?? b.annualCompletion }
            : {}),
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
      db.pointValuations,
      db.transferBonuses,
      db.userCards,
      db.appSettings,
    ],
    async () => {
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

      await db.earnRates.bulkDelete(["earn-uexp-hotels"]);
      await db.benefits.bulkDelete(["benefit-csp-travel-boost"]);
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
  );
}

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = React.useState(false);
  const [refreshKey, setRefreshKey] = React.useState(0);

  const refresh = React.useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  React.useEffect(() => {
    let cancelled = false;

    async function syncFromDailyServerCache(options?: {
      timeoutMs?: number;
      skipRefresh?: boolean;
    }) {
      try {
        const fetchInit: RequestInit | undefined =
          options?.timeoutMs && typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
            ? { signal: AbortSignal.timeout(options.timeoutMs) }
            : undefined;
        const res = await fetch("/api/catalog-snapshot", fetchInit);
        if (!res.ok) return;
        const snapshot = (await res.json()) as {
          fetchedAt: string | null;
          nextSyncAt: string | null;
          cards: LiveCardCandidate[];
          bonuses: TransferBonus[];
          transferDbUpdatedAt?: string;
        };
        const transferDbKey = snapshot.transferDbUpdatedAt ?? null;
        if (!snapshot.fetchedAt && !transferDbKey) return;

        if (snapshot.fetchedAt) {
          ensureDefaultStateCache(snapshot);
        }

        const clearedSetting = await db.appSettings.get("localDataCleared");
        if (clearedSetting?.value === "true") return;

        const [lastSync, legacyLastSync, lastTransferDb, currentCardCount] = await Promise.all([
          db.appSettings.get("lastDailySyncAt"),
          db.appSettings.get("lastWeeklySyncAt"),
          db.appSettings.get("lastTransferDbUpdatedAt"),
          db.cards.count(),
        ]);
        const lastSyncValue = lastSync?.value ?? legacyLastSync?.value;
        const missingSnapshotCards =
          snapshot.cards.length > 0 && currentCardCount < DEFAULT_CATALOG_CARD_COUNT;
        const sameSnapshot =
          !snapshot.fetchedAt ||
          (lastSyncValue === snapshot.fetchedAt && !missingSnapshotCards);
        const sameTransferDb = !transferDbKey || lastTransferDb?.value === transferDbKey;
        if (sameSnapshot && sameTransferDb) return;

        if (!sameSnapshot) {
          await mergeDailySnapshotIntoDb(snapshot);
        }
        if (!sameTransferDb) {
          const tdbFetchInit: RequestInit | undefined =
            options?.timeoutMs && typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
              ? { signal: AbortSignal.timeout(options.timeoutMs) }
              : undefined;
          const tdbRes = await fetch("/api/transfer-database", tdbFetchInit);
          if (tdbRes.ok) {
            const tdb = (await tdbRes.json()) as TransferDatabasePayload;
            await mergeTransferDatabaseIntoDb(tdb);
          }
        }
        if (!cancelled && !options?.skipRefresh) {
          refresh();
        }
      } catch {
        // Offline or server unavailable; local IndexedDB data remains ready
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
                (dbBenefit.endDate && existing.endDate !== dbBenefit.endDate) ||
                (dbBenefit.endNote && existing.endNote !== dbBenefit.endNote)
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
        ensureDefaultStateCache();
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
    const handleFocus = () => {
      void checkAndResetExpiredBenefits().then((res) => {
        if (res.resetCount > 0) {
          refresh();
        }
      });
    };
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [refresh]);

  return (
    <DatabaseContext.Provider
      value={{
        isReady,
        refreshKey,
        refresh,
        showToast,
        checkAndResetExpiredBenefits,
      }}
    >
      {children}
      <ToastContainer />
    </DatabaseContext.Provider>
  );
}
