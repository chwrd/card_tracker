"use client";

import * as React from "react";
import { CheckCircle2, CreditCard, Sparkles, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  useSyncMetadata,
  useTransferBonuses,
  useValuationsSettings,
  useWalletCards,
} from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import {
  calculateWalletCreditSummary,
  cn,
  formatCurrency,
  parseLocalDate,
} from "@/lib/utils";

/**
 * 4-up Dashboard KPI row strictly isolating `benefit.type === 'credit'` and `!isBenefitEnded(...)`.
 * Subscribes only to wallet, transfer bonus, and sync metadata slices.
 */
export const KpiRow = React.memo(function KpiRow() {
  const { activeWalletCards } = useWalletCards();
  const { activeBonuses } = useTransferBonuses();
  const { creditRecoveryPeriod } = useValuationsSettings();
  const { todayStr } = useSyncMetadata();
  const isHydrated = useHydrated();

  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : isHydrated ? new Date() : null),
    [isHydrated, todayStr]
  );

  const activeWalletCardIds = React.useMemo(
    () => new Set(activeWalletCards.map((c) => c.card.id)),
    [activeWalletCards]
  );

  const walletActiveBonusesCount = React.useMemo(
    () => activeBonuses.filter((b) => activeWalletCardIds.has(b.cardId)).length,
    [activeBonuses, activeWalletCardIds]
  );

  const stats = React.useMemo(
    () => calculateWalletCreditSummary(activeWalletCards, today, creditRecoveryPeriod),
    [activeWalletCards, today, creditRecoveryPeriod]
  );

  const utilizationLabel = stats.utilizationDisplay;

  return (
    <div className="grid grid-cols-2 items-stretch gap-2.5 sm:gap-4 xl:grid-cols-4">
      <Card className="flex min-w-0 flex-col justify-between p-3.5 sm:p-5">
        <div className="flex min-h-[20px] items-start justify-between gap-1.5 sm:items-center sm:gap-2">
          <span className="text-xs font-medium leading-tight text-muted-foreground sm:text-sm">
            Active Cards
          </span>
          <CreditCard className="h-3.5 w-3.5 shrink-0 text-muted-foreground sm:h-4 sm:w-4" />
        </div>
        <div className="mt-1 flex min-h-[28px] flex-wrap items-baseline gap-x-1.5 sm:min-h-[30px]">
          <span className="text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
            {activeWalletCards.length}
          </span>
        </div>
        <div className="mt-auto pt-1.5 text-[11px] leading-tight text-muted-foreground sm:text-xs">
          Annual Fees:{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {formatCurrency(stats.totalAnnualFees)}/yr
          </span>
        </div>
      </Card>

      <Card className="flex min-w-0 flex-col justify-between p-3.5 sm:p-5">
        <div className="flex min-h-[20px] items-start justify-between gap-1.5 sm:items-center sm:gap-2">
          <span className="text-xs font-medium leading-tight text-muted-foreground sm:text-sm">
            Credits Used
          </span>
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground sm:h-4 sm:w-4" />
        </div>
        <div className="mt-1 flex min-h-[28px] flex-wrap items-baseline gap-x-1 sm:min-h-[30px] sm:gap-x-1.5">
          <span className="text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
            {formatCurrency(stats.totalUsedValue)}
          </span>
          <span className="text-xs font-normal text-muted-foreground tabular-nums sm:text-sm">
            / {formatCurrency(stats.totalCreditValue)}
          </span>
        </div>
        <div className="mt-auto flex items-center gap-2 pt-1.5">
          <Progress
            aria-label="Credits used"
            value={stats.totalUsedValue}
            max={Math.max(1, stats.totalCreditValue)}
            indicatorClassName={stats.totalUsedValue > 0 ? "min-w-1.5" : undefined}
          />
          <span className="shrink-0 text-[11px] font-medium text-muted-foreground tabular-nums sm:text-xs">
            {utilizationLabel}
          </span>
        </div>
      </Card>

      <Card className="flex min-w-0 flex-col justify-between p-3.5 sm:p-5">
        <div className="flex min-h-[20px] items-start justify-between gap-1.5 sm:items-center sm:gap-2">
          <span className="text-xs font-medium leading-tight text-muted-foreground sm:text-sm">
            Transfer Bonuses
          </span>
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-muted-foreground sm:h-4 sm:w-4" />
        </div>
        <div className="mt-1 flex min-h-[28px] flex-wrap items-baseline gap-x-1.5 sm:min-h-[30px]">
          <span className="text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
            {walletActiveBonusesCount}
          </span>
        </div>
        <div className="mt-auto pt-1.5 text-[11px] leading-tight text-muted-foreground tabular-nums sm:text-xs">
          For wallet ({activeBonuses.length} total)
        </div>
      </Card>

      <Card className="flex min-w-0 flex-col justify-between p-3.5 sm:p-5">
        <div className="flex min-h-[20px] items-start justify-between gap-1.5 sm:items-center sm:gap-2">
          <span className="text-xs font-medium leading-tight text-muted-foreground sm:text-sm">
            Credits vs. Fees
          </span>
          <TrendingUp className="h-3.5 w-3.5 shrink-0 text-muted-foreground sm:h-4 sm:w-4" />
        </div>
        <div className="mt-1 flex min-h-[28px] flex-wrap items-baseline gap-x-1.5 sm:min-h-[30px]">
          <span
            className={cn(
              "text-xl font-bold tracking-tight tabular-nums sm:text-2xl",
              stats.netUsed >= 0
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-amber-700 dark:text-amber-400"
            )}
          >
            {stats.netUsed >= 0
              ? `+${formatCurrency(stats.netUsed)}`
              : formatCurrency(stats.netUsed)}
          </span>
        </div>
        <div className="mt-auto pt-1.5 text-[11px] leading-tight text-muted-foreground sm:text-xs">
          Max:{" "}
          <span className="font-medium text-foreground tabular-nums">
            {stats.netPotential >= 0
              ? `+${formatCurrency(stats.netPotential)}`
              : formatCurrency(stats.netPotential)}
          </span>
        </div>
      </Card>
    </div>
  );
});
