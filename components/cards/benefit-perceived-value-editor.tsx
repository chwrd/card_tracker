"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { parseBoundedNumber } from "@/lib/input-validation";
import {
  cn,
  formatCurrency,
  getBenefitPerceivedValue,
  hasCustomPerceivedValue,
} from "@/lib/utils";
import type { Benefit } from "@/lib/types";

interface BenefitPerceivedValueEditorProps {
  benefit: Pick<Benefit, "id" | "type" | "annualValue" | "perceivedValue">;
  open: boolean;
  onSave: (perceivedValue: number | undefined) => Promise<void> | void;
  helperText?: string;
  className?: string;
}

/**
 * Shared Perceived Value ($) editor rendered inside monthly, quarterly, and annual benefit dialogs.
 */
export function BenefitPerceivedValueEditor({
  benefit,
  open,
  onSave,
  helperText,
  className,
}: BenefitPerceivedValueEditorProps) {
  const errorId = React.useId();
  const showEditor = benefit.type === "credit" || benefit.annualValue > 0;
  const syncKey = `${open}-${benefit.id}-${benefit.perceivedValue ?? ""}-${benefit.annualValue ?? ""}`;
  const [prevSyncKey, setPrevSyncKey] = React.useState<string>("");
  const [perceivedInput, setPerceivedInput] = React.useState<string>("");
  const [perceivedError, setPerceivedError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  if (prevSyncKey !== syncKey) {
    setPrevSyncKey(syncKey);
    setPerceivedInput(String(getBenefitPerceivedValue(benefit)));
    setPerceivedError(null);
  }

  if (!showEditor) return null;

  const isCustomPerceived = hasCustomPerceivedValue(benefit);
  const currentPerceived = getBenefitPerceivedValue(benefit);

  const commitValue = async (rawValue: string) => {
    const trimmed = rawValue.trim();
    setPerceivedError(null);
    if (trimmed === "") {
      setPerceivedInput(String(benefit.annualValue));
      if (isCustomPerceived) {
        setIsSaving(true);
        try {
          await onSave(undefined);
        } finally {
          setIsSaving(false);
        }
      }
      return;
    }
    const parsedResult = parseBoundedNumber(trimmed, {
      min: 0,
      max: 100000,
      label: "Perceived value",
    });
    if (!parsedResult.ok) {
      setPerceivedError(parsedResult.reason);
      return;
    }
    const normalized = parsedResult.value;
    if (normalized === currentPerceived) return;
    setIsSaving(true);
    try {
      await onSave(normalized === benefit.annualValue ? undefined : normalized);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await commitValue(perceivedInput);
  };

  const handleReset = async () => {
    setPerceivedError(null);
    setIsSaving(true);
    try {
      await onSave(undefined);
      setPerceivedInput(String(benefit.annualValue));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-subtle/50 p-3.5 space-y-2.5",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-foreground">
            Perceived Value ($)
          </span>
          {isCustomPerceived && (
            <Badge variant="secondary" className="text-xs px-2 py-0.5 font-medium">
              Customized (face {formatCurrency(benefit.annualValue)})
            </Badge>
          )}
        </div>
        {isCustomPerceived && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isSaving}
            onClick={handleReset}
            className="h-9 min-h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground sm:h-7 sm:min-h-0"
          >
            <RotateCcw className="mr-1 h-3.5 w-3.5" />
            Reset ({formatCurrency(benefit.annualValue)})
          </Button>
        )}
      </div>

      <form noValidate onSubmit={handleSubmit}>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">
            $
          </span>
          <Input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            aria-label="Perceived annual value in dollars"
            aria-invalid={Boolean(perceivedError)}
            aria-describedby={perceivedError ? errorId : undefined}
            value={perceivedInput}
            disabled={isSaving}
            onChange={(e) => {
              setPerceivedInput(e.target.value);
              if (perceivedError) setPerceivedError(null);
            }}
            onBlur={() => {
              void commitValue(perceivedInput);
            }}
            placeholder={String(benefit.annualValue)}
            className="h-10 sm:h-9 pl-7 text-base sm:text-sm"
          />
        </div>
      </form>

      {perceivedError && (
        <p id={errorId} className="text-xs text-crimson" role="alert">
          {perceivedError}
        </p>
      )}

      <p className="text-xs leading-relaxed text-muted-foreground">
        {helperText ??
          `Defaults to ${formatCurrency(benefit.annualValue)} face value. Adjusting this updates break-even and utilization totals.`}
      </p>
    </div>
  );
}
