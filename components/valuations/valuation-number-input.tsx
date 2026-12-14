"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface ValuationNumberInputProps {
  value: number;
  onValueChange: (nextValue: number) => void;
  className?: string;
  ariaLabel?: string;
  prefix?: string;
  suffix?: string;
  adornment?: "cents" | "dollar" | "none";
  decimals?: number;
  min?: number;
  max?: number;
  step?: string | number;
}

/**
 * Decimal-safe numeric input with embedded ¢ / $ adornments, hidden native spinners,
 * and consistent fixed-decimal formatting on blur.
 */
export function ValuationNumberInput({
  value,
  onValueChange,
  className,
  ariaLabel,
  prefix,
  suffix,
  adornment,
  decimals = 2,
  min = 0.1,
  max = 10,
  step = "0.05",
}: ValuationNumberInputProps) {
  const formatFixed = React.useCallback(
    (num: number) => (Number.isFinite(num) ? num.toFixed(decimals) : ""),
    [decimals]
  );

  const [focused, setFocused] = React.useState(false);
  const [draft, setDraft] = React.useState(() => formatFixed(value));

  const latestRef = React.useRef({
    focused,
    draft,
    value,
    onValueChange,
    min,
    max,
  });
  React.useEffect(() => {
    latestRef.current = { focused, draft, value, onValueChange, min, max };
  }, [focused, draft, value, onValueChange, min, max]);

  React.useEffect(() => {
    return () => {
      const cur = latestRef.current;
      if (!cur.focused) return;
      if (cur.draft.trim() === "") {
        if (cur.min === 0 && Math.abs(0 - cur.value) > 1e-6) {
          cur.onValueChange(0);
        }
        return;
      }
      const parsed = Number(cur.draft);
      if (Number.isFinite(parsed)) {
        const clamped = Math.max(cur.min, Math.min(cur.max, parsed));
        if (Math.abs(clamped - cur.value) > 1e-6) {
          cur.onValueChange(clamped);
        }
      }
    };
  }, []);

  const resolvedPrefix =
    prefix !== undefined
      ? prefix
      : adornment === "dollar"
        ? "$"
        : undefined;
  const resolvedSuffix =
    suffix !== undefined
      ? suffix
      : adornment === "cents" || (adornment === undefined && prefix === undefined)
        ? "¢"
        : undefined;

  return (
    <div className="relative flex items-center">
      {resolvedPrefix && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 select-none font-sans text-xs font-medium text-muted-foreground"
        >
          {resolvedPrefix}
        </span>
      )}
      <Input
        type="number"
        inputMode="decimal"
        step={step}
        min={min}
        max={max}
        aria-label={ariaLabel}
        className={cn(
          "font-sans text-base sm:text-sm appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [appearance:textfield]",
          resolvedPrefix && "pl-7",
          resolvedSuffix && "pr-7",
          className
        )}
        value={focused ? draft : formatFixed(value)}
        onFocus={() => {
          setDraft(formatFixed(value));
          setFocused(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.currentTarget.blur();
          }
        }}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft(raw);
          const parsed = Number(raw);
          if (raw.trim() !== "" && Number.isFinite(parsed) && parsed >= min && parsed <= max) {
            onValueChange(parsed);
          }
        }}
        onBlur={() => {
          setFocused(false);
          if (draft.trim() === "") {
            if (min === 0 && Math.abs(0 - value) > 1e-6) {
              onValueChange(0);
            }
            return;
          }
          const parsed = Number(draft);
          if (Number.isFinite(parsed)) {
            const clamped = Math.max(min, Math.min(max, parsed));
            if (Math.abs(clamped - value) > 1e-6) {
              onValueChange(clamped);
            }
          }
        }}
      />
      {resolvedSuffix && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 select-none font-sans text-xs font-medium text-muted-foreground"
        >
          {resolvedSuffix}
        </span>
      )}
    </div>
  );
}
