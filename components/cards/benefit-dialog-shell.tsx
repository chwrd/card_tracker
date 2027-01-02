"use client";

import * as React from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CalloutBanner } from "@/components/ui/callout-banner";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { CardArtwork } from "@/components/cards/card-artwork";
import type { Benefit } from "@/lib/types";
import { formatBenefitEndNote } from "@/lib/utils";

export interface BenefitDialogCardSummary {
  id: string;
  name: string;
  color: string;
  iconEmoji: string;
  imageUrl?: string;
}

export function useBenefitDialogYear(
  resolvedYear: number | null,
  resetKey?: string
): [number | null, React.Dispatch<React.SetStateAction<number | null>>] {
  const [selectedYear, setSelectedYear] = React.useState<number | null>(resolvedYear);
  const [prevYear, setPrevYear] = React.useState<number | null>(resolvedYear);
  const [prevResetKey, setPrevResetKey] = React.useState<string | undefined>(resetKey);
  if (resetKey !== undefined) {
    if (prevResetKey !== resetKey || (selectedYear === null && resolvedYear !== null)) {
      setPrevResetKey(resetKey);
      setPrevYear(resolvedYear);
      setSelectedYear(resolvedYear);
    }
  } else if (prevYear !== resolvedYear) {
    setPrevYear(resolvedYear);
    setSelectedYear(resolvedYear);
  }
  return [selectedYear, setSelectedYear];
}

interface BenefitDialogShellProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  benefit: Benefit;
  card?: BenefitDialogCardSummary;
  badgeLabel: string;
  description: React.ReactNode;
  progressSummary?: {
    left: React.ReactNode;
    right: React.ReactNode;
    value: number;
    max: number;
    footer?: React.ReactNode;
  };
  yearBar?: {
    selectedYear: number;
    onYearChange: (delta: -1 | 1) => void;
    minYear?: number;
    prevYearDisabled?: boolean;
    maxYear?: number;
    nextYearDisabled?: boolean;
    hideStepper?: boolean;
    actions?: React.ReactNode;
  };
  footer?: React.ReactNode;
  onDelete?: () => void;
  deleteLabel?: string;
  children: React.ReactNode;
}

export function BenefitDialogShell({
  open,
  onOpenChange,
  benefit,
  card,
  badgeLabel,
  description,
  progressSummary,
  yearBar,
  footer,
  onDelete,
  deleteLabel,
  children,
}: BenefitDialogShellProps) {
  const endBannerText = formatBenefitEndNote(benefit);

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-2xl">
      <DialogContent className="relative space-y-4">
        <DialogClose onClose={() => onOpenChange(false)} />

        <DialogHeader>
          <div className="flex items-start gap-3">
            {card && (
              <CardArtwork
                card={card}
                size="md"
                className="shrink-0 rounded-lg shadow-sm"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-lg font-semibold leading-snug">
                  {benefit.name}
                </DialogTitle>
                <Badge variant="outline" className="text-xs capitalize">
                  {badgeLabel}
                </Badge>
              </div>
              <DialogDescription className="mt-1 text-xs leading-relaxed sm:text-sm">
                {description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {endBannerText && (
          <CalloutBanner
            variant="warning"
            className="p-3 text-xs leading-relaxed"
            icon={<AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />}
          >
            <span className="font-semibold">Scheduled to end: </span>
            <span>{endBannerText.replace(/^Ends\s+/i, "")}</span>
          </CalloutBanner>
        )}

        {progressSummary && (
          <div className="space-y-2.5 rounded-lg border border-border bg-card p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-foreground">{progressSummary.left}</span>
              <span className="font-semibold text-foreground">{progressSummary.right}</span>
            </div>
            <Progress
              aria-label={`${benefit.name} utilization progress`}
              value={progressSummary.value}
              max={progressSummary.max}
              className="h-2"
            />
            {progressSummary.footer}
          </div>
        )}

        {yearBar && (() => {
          const isPrevYearDisabled = Boolean(
            yearBar.prevYearDisabled ||
              (yearBar.minYear !== undefined && yearBar.selectedYear <= yearBar.minYear)
          );
          const isNextYearDisabled = Boolean(
            yearBar.nextYearDisabled ||
              (yearBar.maxYear !== undefined && yearBar.selectedYear >= yearBar.maxYear)
          );
          return (
            <div
              className={
                yearBar.hideStepper
                  ? "flex flex-wrap items-center justify-end gap-2 border-b border-border pb-3 pt-1"
                  : "flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3 pt-1"
              }
            >
              {!yearBar.hideStepper && (
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Previous year"
                    disabled={isPrevYearDisabled}
                    onClick={() => yearBar.onYearChange(-1)}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="min-w-[56px] text-center text-sm font-semibold tabular-nums">
                    {yearBar.selectedYear}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Next year"
                    disabled={isNextYearDisabled}
                    onClick={() => yearBar.onYearChange(1)}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              )}
              {yearBar.actions && (
                <div className="flex flex-wrap items-center gap-2">{yearBar.actions}</div>
              )}
            </div>
          );
        })()}

        {children}
        {footer ?? (
          <DialogFooter className={onDelete ? "mt-4 flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between" : "mt-4"}>
            {onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-10 w-full justify-center text-crimson hover:bg-crimson/15 hover:text-crimson sm:h-9 sm:w-auto sm:justify-start dark:hover:bg-crimson/25 dark:hover:text-red-200"
                onClick={onDelete}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                {deleteLabel ?? `Delete Custom ${benefit.type === "credit" ? "Credit" : "Benefit"}`}
              </Button>
            )}
            <Button
              type="button"
              variant="default"
              size="sm"
              className="h-10 w-full px-5 sm:h-9 sm:w-auto"
              onClick={() => onOpenChange(false)}
            >
              Done
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
