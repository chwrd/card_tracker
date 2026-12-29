"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { BreakEvenMode, BreakEvenResult } from "@/lib/break-even";
import { cn, formatCurrency } from "@/lib/utils";

export interface BreakEvenModeToggleProps {
  mode: BreakEvenMode;
  onChange: (mode: BreakEvenMode) => void;
  size?: "sm" | "md";
  className?: string;
}

export function BreakEvenModeToggle({
  mode,
  onChange,
  size = "sm",
  className,
}: BreakEvenModeToggleProps) {
  const padding = size === "sm" ? "min-h-9 px-2.5 py-1.5 text-xs sm:min-h-0 sm:py-1" : "min-h-10 px-3 py-1.5 text-xs sm:min-h-0";

  return (
    <div
      role="group"
      aria-label="Break-even calculation mode"
      className={cn(
        "inline-flex items-center rounded-lg border border-default bg-elevated p-0.5",
        className
      )}
    >
      <button
        type="button"
        aria-pressed={mode === "combined"}
        onClick={() => onChange("combined")}
        className={cn(
          "rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          padding,
          mode === "combined"
            ? "bg-surface text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        Credits + Rewards
      </button>
      <button
        type="button"
        aria-pressed={mode === "credits-only"}
        onClick={() => onChange("credits-only")}
        className={cn(
          "rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          padding,
          mode === "credits-only"
            ? "bg-surface text-foreground shadow-xs"
            : "text-muted-foreground hover:text-foreground"
        )}
      >
        Credits Only
      </button>
    </div>
  );
}

export interface FeeBreakEvenBarProps {
  result: BreakEvenResult;
  variant?: "compact" | "summary" | "detailed";
  mode?: BreakEvenMode;
  onModeChange?: (mode: BreakEvenMode) => void;
  showModeToggle?: boolean;
  recoveryLabel?: string;
  showBreakdownLine?: boolean;
  className?: string;
}

function getStatusBadgeClasses(status: BreakEvenResult["status"]): string {
  if (status === "zero-fee" || status === "recovered") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400";
  }
  return "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400";
}

function getStatusPillText(result: BreakEvenResult): string {
  if (result.status === "zero-fee" || result.recoveryPercent === null) {
    return "$0 Annual Fee";
  }
  return `${result.recoveryPercent}% of fee recovered`;
}

function formatNetValue(netValue: number): string {
  return netValue >= 0 ? `+${formatCurrency(netValue)}` : formatCurrency(netValue);
}

function SegmentedTrack({
  result,
  heightClass,
}: {
  result: BreakEvenResult;
  heightClass: string;
}) {
  const isZeroFee = result.status === "zero-fee";

  return (
    <div
      className={cn(
        "flex w-full overflow-hidden rounded-full bg-subtle",
        heightClass
      )}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={isZeroFee ? 100 : result.barWidthPercent}
      aria-label={getStatusPillText(result)}
    >
      {isZeroFee ? (
        <div className="h-full w-full bg-emerald/45 dark:bg-emerald/40 transition-all duration-300" />
      ) : (
        <>
          {result.creditsBarPercent > 0 && (
            <div
              className="h-full bg-emerald transition-all duration-300"
              style={{ width: `${result.creditsBarPercent}%` }}
            />
          )}
          {result.rewardsBarPercent > 0 && (
            <div
              className="h-full bg-emerald/40 dark:bg-emerald/35 transition-all duration-300"
              style={{ width: `${result.rewardsBarPercent}%` }}
            />
          )}
        </>
      )}
    </div>
  );
}

export function FeeBreakEvenBar({
  result,
  variant = "compact",
  mode,
  onModeChange,
  showModeToggle = false,
  recoveryLabel,
  showBreakdownLine = true,
  className,
}: FeeBreakEvenBarProps) {
  const activeMode = mode ?? result.mode;

  if (variant === "compact") {
    const statusText = getStatusPillText(result);

    let breakdownText = "";
    if (result.status === "zero-fee") {
      if (activeMode === "combined" && result.hasBudgetData) {
        breakdownText =
          result.creditsUsed > 0
            ? `${formatCurrency(result.creditsUsed)} credits + ${formatCurrency(result.estimatedRewardsYield)} rewards`
            : `${formatCurrency(result.estimatedRewardsYield)} est. rewards`;
      } else {
        breakdownText = `${formatCurrency(result.creditsUsed)} credits used`;
      }
    } else if (activeMode === "combined" && result.hasBudgetData) {
      breakdownText = `${formatCurrency(result.creditsUsed)} credits + ${formatCurrency(result.estimatedRewardsYield)} rewards / ${formatCurrency(result.annualFee)}`;
    } else {
      breakdownText = `${formatCurrency(result.creditsUsed)} / ${formatCurrency(result.annualFee)} credits`;
    }

    return (
      <div className={cn("space-y-1.5", className)}>
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium leading-tight",
              getStatusBadgeClasses(result.status)
            )}
          >
            {statusText}
          </span>
          <span
            className={cn(
              "text-xs font-semibold",
              result.netValue >= 0
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-amber-700 dark:text-amber-400"
            )}
          >
            {formatNetValue(result.netValue)}
          </span>
        </div>

        <SegmentedTrack result={result} heightClass="h-1.5" />

        {showBreakdownLine && (
          <p className="truncate text-[11px] text-muted-foreground" title={breakdownText}>
            {breakdownText}
          </p>
        )}
      </div>
    );
  }

  if (variant === "summary") {
    const headline =
      recoveryLabel ??
      (result.status === "zero-fee" || result.recoveryPercent === null
        ? "$0 total annual fees"
        : `${result.recoveryPercent}% of total fees recovered`);

    return (
      <div
        className={cn(
          "rounded-xl border border-default bg-surface p-4 space-y-3",
          className
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span
              className={cn(
                "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold",
                getStatusBadgeClasses(result.status)
              )}
            >
              {headline}
            </span>
            <span
              className={cn(
                "text-xs font-semibold",
                result.netValue >= 0
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-amber-700 dark:text-amber-400"
              )}
            >
              Net {formatNetValue(result.netValue)}
            </span>
          </div>

          {showModeToggle && onModeChange && (
            <BreakEvenModeToggle mode={activeMode} onChange={onModeChange} />
          )}
        </div>

        <SegmentedTrack result={result} heightClass="h-2" />

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          {activeMode === "combined" ? (
            result.hasBudgetData ? (
              <span>
                {formatCurrency(result.creditsUsed)} credits +{" "}
                {formatCurrency(result.estimatedRewardsYield)} est. rewards vs.{" "}
                {formatCurrency(result.annualFee)} fees
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  {formatCurrency(result.creditsUsed)} credits vs.{" "}
                  {formatCurrency(result.annualFee)} fees
                </span>
                <Link
                  href="/optimizer"
                  className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  <span>Set spend in Optimizer</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            )
          ) : (
            <span>
              {formatCurrency(result.creditsUsed)} credits vs.{" "}
              {formatCurrency(result.annualFee)} fees
            </span>
          )}

          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald" aria-hidden="true" />
              Credits
            </span>
            {activeMode === "combined" && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full bg-emerald/40 dark:bg-emerald/35"
                  aria-hidden="true"
                />
                Est. Rewards
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // variant === "detailed"
  return (
    <div
      className={cn(
        "rounded-xl border border-default bg-surface p-3.5 sm:p-5 space-y-4",
        className
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              Annual Fee Break-Even
            </h3>
            <span
              className={cn(
                "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-medium",
                getStatusBadgeClasses(result.status)
              )}
            >
              {getStatusPillText(result)}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {activeMode === "combined"
              ? "Combines active statement credits used with estimated annual rewards yield."
              : "Tracks active statement credits used against the card's annual fee."}
          </p>
        </div>

        {showModeToggle && onModeChange && (
          <BreakEvenModeToggle mode={activeMode} onChange={onModeChange} />
        )}
      </div>

      <div className="space-y-2">
        <SegmentedTrack result={result} heightClass="h-2.5" />
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald" aria-hidden="true" />
              Statement Credits
            </span>
            {activeMode === "combined" && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-sm bg-emerald/40 dark:bg-emerald/35"
                  aria-hidden="true"
                />
                Est. Annual Rewards
              </span>
            )}
          </div>
          <span>
            {formatCurrency(result.totalRecovered)} / {formatCurrency(result.annualFee)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <div className="rounded-lg border border-default bg-elevated/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-medium text-muted-foreground">
            Credits Used
          </div>
          <div className="mt-1 text-base font-semibold text-foreground tabular-nums">
            {formatCurrency(result.creditsUsed)}
          </div>
          {result.creditsPotential > 0 && (
            <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
              of {formatCurrency(result.creditsPotential)} potential
            </div>
          )}
        </div>

        <div className="rounded-lg border border-default bg-elevated/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-medium text-muted-foreground">
            Est. Rewards Yield
          </div>
          {activeMode === "combined" ? (
            result.hasBudgetData ? (
              <>
                <div className="mt-1 text-base font-semibold text-foreground tabular-nums">
                  {formatCurrency(result.estimatedRewardsYield)}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  annualized estimate
                </div>
              </>
            ) : (
              <>
                <div className="mt-1 text-base font-semibold text-muted-foreground tabular-nums">
                  {formatCurrency(0)}
                </div>
                <Link
                  href="/optimizer"
                  className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                >
                  <span>Set spend</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </>
            )
          ) : (
            <>
              <div className="mt-1 text-base font-semibold text-muted-foreground">
                —
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                excluded in credits-only
              </div>
            </>
          )}
        </div>

        <div className="rounded-lg border border-default bg-elevated/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-medium text-muted-foreground">
            Total Recovered
          </div>
          <div className="mt-1 text-base font-semibold text-foreground tabular-nums">
            {formatCurrency(result.totalRecovered)}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            vs. {formatCurrency(result.annualFee)} fee
          </div>
        </div>

        <div className="rounded-lg border border-default bg-elevated/60 p-2.5 sm:p-3">
          <div className="text-[11px] font-medium text-muted-foreground">
            Net Value
          </div>
          <div
            className={cn(
              "mt-1 text-base font-semibold tabular-nums",
              result.netValue >= 0
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-amber-700 dark:text-amber-400"
            )}
          >
            {formatNetValue(result.netValue)}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {result.netValue >= 0 ? "net positive" : "remaining to break even"}
          </div>
        </div>
      </div>
    </div>
  );
}
