"use client";

import * as React from "react";
import { CalendarCheck, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { useSyncMetadata } from "@/lib/hooks/use-tracker-data";
import { isValidIsoDateString } from "@/lib/input-validation";
import { cn, formatDate, getBenefitEffectiveEndDate, toISODateString } from "@/lib/utils";
import type { Benefit } from "@/lib/types";

const ACTIVATION_DATE_RELEVANT_PATTERN =
  /\b(activate by|when (?:first )?activated|from activation|upon activation|during 12-mo|6-month\b.*\bdashpass|12-month\b.*\bdashpass|1-year\b.*\bapple tv)\b/i;

/**
 * Returns true for benefits whose duration/terms depend on when the user activated them
 * (e.g. 6-month or 12-month DashPass trials, 1-year Apple TV+ offer), or that already have an activatedDate.
 */
export function benefitNeedsActivationDate(
  benefit: Pick<Benefit, "name" | "description" | "endNote" | "activatedDate">
): boolean {
  if (benefit.activatedDate) return true;
  const text = `${benefit.name} ${benefit.description} ${benefit.endNote ?? ""}`;
  return ACTIVATION_DATE_RELEVANT_PATTERN.test(text);
}

interface BenefitActivationEditorProps {
  benefit: Pick<Benefit, "id" | "name" | "description" | "endDate" | "endNote" | "activatedDate">;
  open: boolean;
  onSave: (activatedDate: string | undefined) => Promise<void> | void;
  className?: string;
}

/**
 * Compact activation-date editor shown inside benefit dialogs only for
 * time-limited trials/offers whose term depends on activation date.
 */
export function BenefitActivationEditor({
  benefit,
  open,
  onSave,
  className,
}: BenefitActivationEditorProps) {
  const isHydrated = useHydrated();
  const { todayStr } = useSyncMetadata();
  const isRelevant = benefitNeedsActivationDate(benefit);
  const current = benefit.activatedDate ?? "";
  const syncKey = `${open}-${benefit.id}-${current}`;
  const [prevSyncKey, setPrevSyncKey] = React.useState(syncKey);
  const [draft, setDraft] = React.useState(current);
  const [error, setError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);

  if (prevSyncKey !== syncKey) {
    setPrevSyncKey(syncKey);
    setDraft(current);
    setError(null);
  }

  if (!isRelevant) return null;

  const effectiveTodayStr = todayStr || (isHydrated ? toISODateString(new Date()) : "");
  const effectiveEndDate = current ? getBenefitEffectiveEndDate(benefit) : undefined;
  const isExpired = Boolean(
    effectiveEndDate && effectiveTodayStr && effectiveTodayStr > effectiveEndDate
  );

  const commitDate = async (nextValue: string | undefined) => {
    if (nextValue !== undefined && !isValidIsoDateString(nextValue)) {
      setError("Enter a valid date.");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await onSave(nextValue);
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
          <CalendarCheck className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="text-xs font-semibold text-foreground">
            Activated Date
          </span>
          {current ? (
            <>
              <Badge variant="success" className="text-xs px-2 py-0.5 font-medium">
                Activated {formatDate(current)}
              </Badge>
              {effectiveEndDate && (
                <Badge
                  variant={isExpired ? "destructive" : "warning"}
                  className="text-xs px-2 py-0.5 font-medium"
                >
                  {isExpired ? "Expired" : "Expires"} {formatDate(effectiveEndDate)}
                </Badge>
              )}
            </>
          ) : (
            <Badge variant="outline" className="bg-surface text-xs px-2 py-0.5 font-medium text-muted-foreground">
              Not activated
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {!current && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => {
                const today = todayStr || toISODateString(new Date());
                setDraft(today);
                void commitDate(today);
              }}
              className="h-9 min-h-9 sm:min-h-0 sm:h-7 lg:h-7 px-2.5 text-xs font-medium"
            >
              Set Today
            </Button>
          )}
          {current && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={() => {
                setDraft("");
                void commitDate(undefined);
              }}
              className="h-9 min-h-9 sm:min-h-0 sm:h-7 lg:h-7 px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <X className="mr-1 h-3.5 w-3.5" />
              Clear
            </Button>
          )}
        </div>
      </div>

      <Input
        type="date"
        aria-label="Benefit activated date"
        value={draft}
        disabled={isSaving}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          if (error) setError(null);
          const trimmed = next.trim();
          if (!trimmed) {
            if (current) void commitDate(undefined);
            return;
          }
          if (isValidIsoDateString(trimmed) && trimmed !== current) {
            void commitDate(trimmed);
          }
        }}
        onBlur={() => {
          const trimmed = draft.trim();
          if (trimmed && !isValidIsoDateString(trimmed)) {
            setError("Enter a valid date.");
          }
        }}
        className="h-10 sm:h-9 w-full text-base sm:text-sm"
      />
      {error && (
        <p className="text-xs text-crimson" role="alert">
          {error}
        </p>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Track when you activated this offer to calculate promo windows and expiration dates.
      </p>
    </div>
  );
}
