"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { CardArtwork } from "@/components/cards/card-artwork";
import {
  cleanBenefitDescription,
  formatCurrency,
  formatDate,
  getAnnualAnniversaryCycle,
  getBenefitAnnualValueUsed,
  cn,
} from "@/lib/utils";
import type { Benefit } from "@/lib/types";
import {
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

interface AnnualBenefitDialogProps {
  benefit: Benefit | null;
  card?: {
    id: string;
    name: string;
    color: string;
    iconEmoji: string;
    imageUrl?: string;
  };
  userCard?: {
    renewalDate?: string;
    addedDate?: string;
  };
  year?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdateUsage: (
    benefitId: string,
    usedValue: number,
    resetDate?: string,
    year?: number
  ) => Promise<void> | void;
}

export function AnnualBenefitDialog({
  benefit,
  card,
  userCard,
  year = 2026,
  open,
  onOpenChange,
  onUpdateUsage,
}: AnnualBenefitDialogProps) {
  const [selectedYear, setSelectedYear] = React.useState<number>(year);
  const [prevYear, setPrevYear] = React.useState<number>(year);
  if (prevYear !== year) {
    setPrevYear(year);
    setSelectedYear(year);
  }

  const effectiveBaseDate = userCard?.renewalDate || benefit?.resetDate;
  const cycle = React.useMemo(
    () => getAnnualAnniversaryCycle(effectiveBaseDate),
    [effectiveBaseDate]
  );

  const [prevTrackKey, setPrevTrackKey] = React.useState<string>("");
  const [customAmount, setCustomAmount] = React.useState<string>("");

  const currentTrackKey = `${benefit?.id ?? ""}-${selectedYear}`;
  if (prevTrackKey !== currentTrackKey) {
    setPrevTrackKey(currentTrackKey);
    const initialUsed = benefit
      ? getBenefitAnnualValueUsed(benefit, selectedYear, effectiveBaseDate)
      : 0;
    setCustomAmount(benefit ? String(initialUsed) : "");
  }

  if (!benefit) return null;

  const currentUsed = getBenefitAnnualValueUsed(benefit, selectedYear, effectiveBaseDate);
  const totalValue = benefit.annualValue;
  const remaining = Math.max(0, totalValue - currentUsed);
  const isCompleted = totalValue > 0 ? currentUsed >= totalValue : currentUsed > 0;
  const percent =
    totalValue > 0
      ? Math.min(100, Math.round((currentUsed / totalValue) * 100))
      : isCompleted
        ? 100
        : 0;
  const daysLeft = cycle.daysUntilNextRefresh;

  const getResetPeriodBadge = () => {
    if (benefit.resetPeriod === "cardmember_year") return "Cardmember Year Credit";
    if (benefit.resetPeriod === "calendar_year") return "Calendar Year Credit";
    if (benefit.resetPeriod === "annual") return "Annual Credit";
    if (benefit.type === "perk") return "Annual Perk";
    if (benefit.type === "access") return "Lounge Access";
    if (benefit.type === "insurance") return "Protection / Insurance";
    return "Annual Benefit";
  };

  const handleSetUsage = async (newVal: number) => {
    const clamped =
      totalValue > 0 ? Math.min(totalValue, Math.max(0, newVal)) : Math.max(0, newVal);
    setCustomAmount(String(clamped));
    await onUpdateUsage(benefit.id, clamped, cycle.nextAnniversaryDate, selectedYear);
  };

  const handleAddIncrement = async (increment: number) => {
    const target =
      totalValue > 0
        ? Math.min(totalValue, currentUsed + increment)
        : currentUsed + increment;
    setCustomAmount(String(target));
    await onUpdateUsage(benefit.id, target, cycle.nextAnniversaryDate, selectedYear);
  };

  const handleSaveCustomAmount = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.max(0, Number(customAmount) || 0);
    await onUpdateUsage(benefit.id, parsed, cycle.nextAnniversaryDate, selectedYear);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-xl">
      <DialogContent className="relative space-y-3">
        <DialogClose onClose={() => onOpenChange(false)} />

        {/* Dialog Header */}
        <DialogHeader>
          <div className="flex items-start gap-3 pr-8">
            {card && (
              <CardArtwork
                card={card}
                size="md"
                className="shrink-0 rounded-lg shadow-sm"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-lg font-bold leading-tight">
                  {benefit.name}
                </DialogTitle>
                <Badge variant="outline" className="text-xs capitalize">
                  {getResetPeriodBadge()}
                </Badge>
              </div>
              <DialogDescription className="mt-1 text-xs">
                {card?.name} •{" "}
                {totalValue > 0
                  ? `${formatCurrency(totalValue)} annual ${benefit.type === "credit" ? "credit" : "value"}`
                  : "Annual Card Perk"}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {benefit.description && (
          <div className="rounded-lg border border-border bg-muted/30 p-2 text-xs text-muted-foreground">
            {cleanBenefitDescription(benefit.description)}
          </div>
        )}

        {/* Progress & Renewal Summary Card (Compact bottom padding) */}
        <div className="rounded-lg border border-border bg-card p-2.5 pb-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-foreground">
              {selectedYear} Utilization:{" "}
              {isCompleted ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  100% Used
                </span>
              ) : (
                <span className="font-semibold text-foreground">
                  {percent}% ({formatCurrency(currentUsed)} used)
                </span>
              )}
            </span>
            <span className="font-semibold text-foreground">
              {formatCurrency(currentUsed)} / {formatCurrency(totalValue)}
            </span>
          </div>

          <Progress value={currentUsed} max={Math.max(1, totalValue)} className="h-2" />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground pt-1 border-t border-border/50">
            <span>
              {totalValue > 0 ? (
                remaining > 0 ? (
                  <>
                    <span className="font-medium text-foreground">{formatCurrency(remaining)}</span> remaining to use
                  </>
                ) : (
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">✓ Fully redeemed</span>
                )
              ) : isCompleted ? (
                "Perk utilized"
              ) : (
                "Perk available"
              )}
            </span>

            <div className="flex items-center gap-1.5">
              <CalendarClock className="h-3 w-3" />
              <span>Resets {formatDate(cycle.nextAnniversaryDate)}</span>
              <Badge
                variant={
                  isCompleted
                    ? "outline"
                    : daysLeft <= 30
                      ? "destructive"
                      : "secondary"
                }
                className="text-[10px] px-1.5 py-0 h-4"
              >
                {isCompleted
                  ? "Cycle Complete"
                  : daysLeft > 0
                    ? `${daysLeft}d left`
                    : "Resets Today"}
              </Badge>
            </div>
          </div>

          <div className="text-[10px] text-muted-foreground flex flex-wrap items-center justify-between gap-1 pt-0.5 border-t border-border/40">
            <span>
              Anniversary cycle: <span className="font-medium text-foreground">{cycle.cycleLabel}</span>
            </span>
            <span>Refreshes every year after anniversary</span>
          </div>
        </div>

        {/* Year Navigator & Primary One-Touch Toggle (Matching Monthly/Quarterly UX) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 pt-0.5">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setSelectedYear((y) => y - 1)}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <span className="min-w-[50px] text-center text-xs font-semibold">
              {selectedYear}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => setSelectedYear((y) => y + 1)}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={isCompleted ? "default" : "outline"}
              className={cn(
                "h-7 px-3 text-xs font-medium transition-colors",
                isCompleted
                  ? "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:text-white dark:hover:bg-emerald-700"
                  : "text-muted-foreground hover:text-foreground"
              )}
              onClick={() => handleSetUsage(isCompleted ? 0 : (totalValue > 0 ? totalValue : 1))}
            >
              {isCompleted ? (
                <>
                  <Check className="h-3 w-3 mr-1" />
                  Marked Used
                </>
              ) : (
                "Mark Used"
              )}
            </Button>
            {isCompleted && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 text-xs px-2 text-muted-foreground hover:text-foreground"
                onClick={() => handleSetUsage(0)}
              >
                <RotateCcw className="h-3 w-3 mr-1" />
                Reset
              </Button>
            )}
          </div>
        </div>

        {/* Quick Amount Logging & Presets (Compact bottom padding) */}
        {totalValue > 0 && (
          <div className="rounded-lg border border-border bg-muted/10 p-2.5 pb-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-xs font-medium text-foreground">
                Quick Redemptions
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-6 text-[11px] px-2"
                  onClick={() => handleSetUsage(Math.round(totalValue / 2))}
                >
                  Half ({formatCurrency(Math.round(totalValue / 2))})
                </Button>
                {totalValue >= 100 && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-6 text-[11px] px-2"
                      onClick={() => handleAddIncrement(50)}
                    >
                      + $50
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-6 text-[11px] px-2"
                      onClick={() => handleAddIncrement(100)}
                    >
                      + $100
                    </Button>
                  </>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-6 text-[11px] px-2"
                  onClick={() => handleSetUsage(totalValue)}
                >
                  Full ({formatCurrency(totalValue)})
                </Button>
              </div>
            </div>

            {/* Custom Amount Form */}
            <form
              onSubmit={handleSaveCustomAmount}
              className="flex items-center gap-2 pt-1.5 border-t border-border/60"
            >
              <div className="relative flex-1">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  $
                </span>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  placeholder="Custom used amount"
                  className="h-7 pl-6 text-xs"
                />
              </div>
              <Button type="submit" size="sm" variant="secondary" className="h-7 text-xs px-3">
                Update
              </Button>
            </form>
          </div>
        )}

        <DialogFooter className="mt-2">
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
