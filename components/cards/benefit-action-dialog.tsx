"use client";

import * as React from "react";
import { MonthlyBenefitDialog } from "@/components/cards/monthly-benefit-dialog";
import { QuarterlyBenefitDialog } from "@/components/cards/quarterly-benefit-dialog";
import { AnnualBenefitDialog } from "@/components/cards/annual-benefit-dialog";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import type { Benefit, CreditCard, UserCard } from "@/lib/types";

export interface BenefitActionDialogProps {
  benefit: Benefit | null;
  card?: CreditCard;
  userCard?: UserCard | null;
  year?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleMonth?: (benefitId: string, year: number, monthIndex: number, completed: boolean) => Promise<void> | void;
  onSetAllMonths?: (benefitId: string, year: number, completed: boolean) => Promise<void> | void;
  onToggleQuarter?: (benefitId: string, year: number, quarterIndex: number, completed: boolean) => Promise<void> | void;
  onSetAllQuarters?: (benefitId: string, year: number, completed: boolean) => Promise<void> | void;
  onUpdateUsage?: (benefitId: string, usedValue: number, resetDate?: string, year?: number) => Promise<void> | void;
  onUpdateBenefit?: (benefitId: string, patch: Partial<Omit<Benefit, "id" | "cardId">>) => Promise<void> | void;
  onDelete?: (benefit: Benefit) => void;
}

/**
 * Unified modal dispatcher that selects and renders the appropriate
 * benefit dialog (Monthly, Quarterly, or Annual) based on the benefit's resetPeriod.
 * Falls back to useTrackerData() methods if explicit handlers are omitted.
 */
export function BenefitActionDialog({
  benefit,
  card,
  userCard,
  year,
  open,
  onOpenChange,
  onToggleMonth,
  onSetAllMonths,
  onToggleQuarter,
  onSetAllQuarters,
  onUpdateUsage,
  onUpdateBenefit,
  onDelete,
}: BenefitActionDialogProps) {
  const trackerData = useTrackerData();

  if (!benefit && !open) return null;

  const resetPeriod = benefit?.resetPeriod;
  const handleUpdateBenefit = onUpdateBenefit ?? trackerData.updateBenefit;
  const handleDelete = onDelete && benefit ? () => onDelete(benefit) : undefined;

  if (resetPeriod === "monthly") {
    return (
      <MonthlyBenefitDialog
        benefit={benefit}
        card={card}
        year={year}
        open={open}
        onOpenChange={onOpenChange}
        onToggleMonth={onToggleMonth ?? trackerData.setBenefitMonthCompletion}
        onSetAllMonths={onSetAllMonths ?? trackerData.setAllBenefitMonthsCompletion}
        onUpdateBenefit={handleUpdateBenefit}
        onDelete={handleDelete}
      />
    );
  }

  if (resetPeriod === "quarterly") {
    return (
      <QuarterlyBenefitDialog
        benefit={benefit}
        card={card}
        year={year}
        open={open}
        onOpenChange={onOpenChange}
        onToggleQuarter={onToggleQuarter ?? trackerData.setBenefitQuarterCompletion}
        onSetAllQuarters={onSetAllQuarters ?? trackerData.setAllBenefitQuartersCompletion}
        onUpdateBenefit={handleUpdateBenefit}
        onDelete={handleDelete}
      />
    );
  }

  return (
    <AnnualBenefitDialog
      benefit={benefit}
      card={card}
      userCard={userCard ?? undefined}
      year={year}
      open={open}
      onOpenChange={onOpenChange}
      onUpdateUsage={onUpdateUsage ?? trackerData.updateBenefitUsage}
      onUpdateBenefit={handleUpdateBenefit}
      onDelete={handleDelete}
    />
  );
}
