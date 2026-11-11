"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";

interface ValuationNumberInputProps {
  value: number;
  onValueChange: (nextValue: number) => void;
  className?: string;
  ariaLabel?: string;
}

/**
 * Numeric ¢/pt input that preserves intermediate typing states (e.g. "0." or "")
 * while committing valid positive valuations immediately and syncing external resets.
 */
export function ValuationNumberInput({
  value,
  onValueChange,
  className,
  ariaLabel,
}: ValuationNumberInputProps) {
  const [focused, setFocused] = React.useState(false);
  const [draft, setDraft] = React.useState(String(value));

  return (
    <Input
      type="number"
      step="0.05"
      min="0.1"
      max="10"
      aria-label={ariaLabel}
      className={className}
      value={focused ? draft : String(value)}
      onFocus={() => {
        setDraft(String(value));
        setFocused(true);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const parsed = Number(raw);
        if (raw.trim() !== "" && Number.isFinite(parsed) && parsed >= 0.1 && parsed <= 10) {
          onValueChange(parsed);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = Number(draft);
        if (draft.trim() !== "" && Number.isFinite(parsed)) {
          const clamped = Math.max(0.1, Math.min(10, parsed));
          if (Math.abs(clamped - value) > 1e-6) {
            onValueChange(clamped);
          }
        }
      }}
    />
  );
}
