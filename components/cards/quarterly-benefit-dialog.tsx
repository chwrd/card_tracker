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
import { CardArtwork } from "@/components/cards/card-artwork";
import {
  cleanBenefitDescription,
  formatCurrency,
  getBenefitQuarterlyValue,
  isBenefitQuarterCompleted,
  countBenefitCompletedQuarters,
  QUARTER_DEFINITIONS,
  cn,
} from "@/lib/utils";
import type { Benefit } from "@/lib/types";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

interface QuarterlyBenefitDialogProps {
  benefit: Benefit | null;
  card?: {
    id: string;
    name: string;
    color: string;
    iconEmoji: string;
    imageUrl?: string;
  };
  year?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleQuarter: (
    benefitId: string,
    year: number,
    quarterIdx: number,
    completed: boolean
  ) => void;
  onSetAllQuarters: (benefitId: string, year: number, completed: boolean) => void;
}

export function QuarterlyBenefitDialog({
  benefit,
  card,
  year = 2026,
  open,
  onOpenChange,
  onToggleQuarter,
  onSetAllQuarters,
}: QuarterlyBenefitDialogProps) {
  const [selectedYear, setSelectedYear] = React.useState<number>(year);
  const [prevYear, setPrevYear] = React.useState<number>(year);
  if (prevYear !== year) {
    setPrevYear(year);
    setSelectedYear(year);
  }

  if (!benefit) return null;

  const quarterlyValue = getBenefitQuarterlyValue(benefit);
  const completedCount = countBenefitCompletedQuarters(benefit, selectedYear);
  const percent = Math.min(100, Math.round((completedCount / 4) * 100));
  const usedDollars = Math.min(benefit.annualValue, completedCount * quarterlyValue);

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-2xl">
      <DialogContent className="relative space-y-4">
        <DialogClose onClose={() => onOpenChange(false)} />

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
                  Quarterly Credit
                </Badge>
              </div>
              <DialogDescription className="mt-1 text-xs">
                {card?.name} • {formatCurrency(quarterlyValue)}/quarter (
                {formatCurrency(benefit.annualValue)} total annual credit)
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {benefit.description && (
          <div className="rounded-lg border border-border bg-muted/30 p-2.5 text-xs text-muted-foreground">
            {cleanBenefitDescription(benefit.description)}
          </div>
        )}

        {/* Progress & Utilization Summary */}
        <div className="rounded-lg border border-border bg-card p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-foreground">
              {selectedYear} Utilization Progress:{" "}
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                {completedCount} of 4 quarters used
              </span>{" "}
              ({percent}%)
            </span>
            <span className="font-semibold text-foreground">
              {formatCurrency(usedDollars)} / {formatCurrency(benefit.annualValue)}
            </span>
          </div>
          <Progress value={usedDollars} max={benefit.annualValue} className="h-2" />
        </div>

        {/* Year Selector & Bulk Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 pt-1">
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
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => onSetAllQuarters(benefit.id, selectedYear, true)}
            >
              <Check className="h-3 w-3 mr-1 text-emerald-600 dark:text-emerald-400" />
              Mark All 4 Used
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => onSetAllQuarters(benefit.id, selectedYear, false)}
            >
              <RotateCcw className="h-3 w-3 mr-1" />
              Mark All Unused
            </Button>
          </div>
        </div>

        {/* 4-Quarter Interactive Grid */}
        <div className="grid gap-2.5 sm:grid-cols-2 pr-1">
          {QUARTER_DEFINITIONS.map((q) => {
            const isCompleted = isBenefitQuarterCompleted(
              benefit,
              selectedYear,
              q.index
            );

            return (
              <div
                key={q.name}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-lg border p-3 transition-colors",
                  isCompleted
                    ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/40 dark:bg-emerald-950/20"
                    : "border-border bg-muted/10 hover:bg-muted/30"
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold leading-none text-foreground">
                      {q.label}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      ({formatCurrency(quarterlyValue)})
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {q.longMonths}
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant={isCompleted ? "default" : "outline"}
                  className={cn(
                    "h-7 shrink-0 px-2.5 text-xs font-medium transition-colors",
                    isCompleted
                      ? "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:text-white dark:hover:bg-emerald-700"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  onClick={() =>
                    onToggleQuarter(benefit.id, selectedYear, q.index, !isCompleted)
                  }
                  title={isCompleted ? "Mark unused" : "Mark used"}
                >
                  {isCompleted ? (
                    <>
                      <Check className="h-3 w-3 mr-1" />
                      Used
                    </>
                  ) : (
                    "Unused"
                  )}
                </Button>
              </div>
            );
          })}
        </div>

        <DialogFooter className="mt-4">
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
