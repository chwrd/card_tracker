"use client";

import * as React from "react";
import { CheckCircle2, CreditCard, Sparkles, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  useSyncMetadata,
  useTransferBonuses,
  useWalletCards,
} from "@/lib/hooks/use-tracker-data";
import {
  calculateBenefitUsedValue,
  cn,
  formatCurrency,
  getBenefitPerceivedValue,
  isBenefitEnded,
  parseLocalDate,
} from "@/lib/utils";

/**
 * 4-up Dashboard KPI row strictly isolating `benefit.type === 'credit'` and `!isBenefitEnded(...)`.
 * Subscribes only to wallet, transfer bonus, and sync metadata slices.
 */
export const KpiRow = React.memo(function KpiRow() {
  const { activeWalletCards } = useWalletCards();
  const { activeBonuses } = useTransferBonuses();
  const { todayStr } = useSyncMetadata();

  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : null),
    [todayStr]
  );
  const currentYear = today ? today.getFullYear() : 2026;

  const activeWalletCardIds = React.useMemo(
    () => new Set(activeWalletCards.map((c) => c.card.id)),
    [activeWalletCards]
  );

  const walletActiveBonusesCount = React.useMemo(
    () => activeBonuses.filter((b) => activeWalletCardIds.has(b.cardId)).length,
    [activeBonuses, activeWalletCardIds]
  );

  const stats = React.useMemo(() => {
    let totalAnnualFees = 0;
    let totalCreditValue = 0;
    let totalUsedValue = 0;

    for (const { card, userCard } of activeWalletCards) {
      totalAnnualFees += card.annualFee;
      for (const benefit of card.benefits) {
        if (benefit.type !== "credit") continue;
        if (today && isBenefitEnded(benefit, today)) continue;
        const perceivedValue = getBenefitPerceivedValue(benefit);
        totalCreditValue += perceivedValue;
        totalUsedValue += Math.min(
          calculateBenefitUsedValue(benefit, currentYear, today ?? undefined, userCard.renewalDate),
          perceivedValue
        );
      }
    }

    const utilizationPct =
      totalCreditValue > 0 ? Math.round((totalUsedValue / totalCreditValue) * 100) : 0;
    const netUsed = totalUsedValue - totalAnnualFees;
    const netPotential = totalCreditValue - totalAnnualFees;

    return {
      totalAnnualFees,
      totalCreditValue,
      totalUsedValue,
      utilizationPct,
      netUsed,
      netPotential,
    };
  }, [activeWalletCards, currentYear, today]);

  return (
    <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card className="flex flex-col justify-between p-5">
        <div className="flex min-h-[20px] items-center justify-between gap-2">
          <span className="text-sm font-medium text-muted-foreground">
            Active Wallet Cards
          </span>
          <CreditCard className="h-4 w-4 shrink-0 text-muted-foreground" />
        </div>
        <div className="mt-1 flex min-h-[30px] items-baseline gap-1.5">
          <span className="text-2xl font-bold tracking-tight text-foreground">
            {activeWalletCards.length}
          </span>
        </div>
        <div className="mt-auto pt-1.5 text-xs text-muted-foreground">
          Total Annual Fees:{" "}
          <span className="font-semibold text-foreground">
            {formatCurrency(stats.totalAnnualFees)}/yr
          </span>
        </div>
      </Card>

      <Card className="flex flex-col justify-between p-5">
        <div className="flex min-h-[20px] items-center justify-between gap-2">
          <span className="text-sm font-medium text-muted-foreground">Credits Used</span>
          <CheckCircle2 className="h-4 w-4 shrink-0 text-muted-foreground" />
        </div>
        <div className="mt-1 flex min-h-[30px] items-baseline gap-1.5">
          <span className="text-2xl font-bold tracking-tight text-foreground">
            {formatCurrency(stats.totalUsedValue)}
          </span>
          <span className="text-sm font-normal text-muted-foreground">
            / {formatCurrency(stats.totalCreditValue)}
          </span>
        </div>
        <div className="mt-auto flex items-center gap-2 pt-1.5">
          <Progress
            value={stats.totalUsedValue}
            max={Math.max(1, stats.totalCreditValue)}
          />
          <span className="shrink-0 text-xs font-medium text-muted-foreground">
            {stats.utilizationPct}%
          </span>
        </div>
      </Card>

      <Card className="flex flex-col justify-between p-5">
        <div className="flex min-h-[20px] items-center justify-between gap-2">
          <span className="text-sm font-medium text-muted-foreground">
            Active Transfer Bonuses
          </span>
          <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground" />
        </div>
        <div className="mt-1 flex min-h-[30px] items-baseline gap-1.5">
          <span className="text-2xl font-bold tracking-tight text-foreground">
            {walletActiveBonusesCount}
          </span>
        </div>
        <div className="mt-auto pt-1.5 text-xs text-muted-foreground">
          For wallet cards ({activeBonuses.length} total across issuers)
        </div>
      </Card>

      <Card className="flex flex-col justify-between p-5">
        <div className="flex min-h-[20px] items-center justify-between gap-2">
          <span className="text-sm font-medium text-muted-foreground">
            Credits vs. Annual Fees (Credits Only)
          </span>
          <TrendingUp className="h-4 w-4 shrink-0 text-muted-foreground" />
        </div>
        <div className="mt-1 flex min-h-[30px] items-baseline gap-1.5">
          <span
            className={cn(
              "text-2xl font-bold tracking-tight",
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
        <div className="mt-auto pt-1.5 text-xs text-muted-foreground">
          Max potential:{" "}
          <span className="font-medium text-foreground">
            {stats.netPotential >= 0
              ? `+${formatCurrency(stats.netPotential)}`
              : formatCurrency(stats.netPotential)}
          </span>
        </div>
      </Card>
    </div>
  );
});
