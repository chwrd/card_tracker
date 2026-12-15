"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  cn,
  formatBenefitEndNote,
  formatDate,
  getBenefitEffectiveEndDate,
  parseLocalDate,
} from "@/lib/utils";
import type { Benefit } from "@/lib/types";

export interface SunsetNoticeItem {
  card: {
    id: string;
    name: string;
  };
  benefit: Benefit;
  endNote: string;
}

interface SunsetNoticesCardProps {
  items: SunsetNoticeItem[];
  endedSummary?: string | null;
  showCardName?: boolean;
}

const DEFAULT_SUNSET_WINDOW_MONTHS = 18;

/** Collects and chronologically sorts scheduled end/sunset notices within the active window. */
export function collectBenefitSunsetNotices(
  entries: ReadonlyArray<{
    card: { id: string; name: string };
    benefit: Benefit;
  }>,
  options?: {
    referenceDate?: Date;
    maxMonthsAhead?: number;
  }
): SunsetNoticeItem[] {
  const ref = options?.referenceDate ?? new Date();
  const maxMonthsAhead = options?.maxMonthsAhead ?? DEFAULT_SUNSET_WINDOW_MONTHS;
  const cutoff = new Date(ref.getFullYear(), ref.getMonth() + maxMonthsAhead, ref.getDate());
  cutoff.setHours(23, 59, 59, 999);

  const notices: SunsetNoticeItem[] = [];
  for (const { card, benefit } of entries) {
    const effectiveEnd = getBenefitEffectiveEndDate(benefit);
    if (effectiveEnd) {
      const parsedEnd = parseLocalDate(effectiveEnd);
      if (parsedEnd.getTime() > cutoff.getTime()) continue;
    }
    const endNote = formatBenefitEndNote(benefit);
    if (endNote) {
      notices.push({ card, benefit, endNote });
    }
  }
  notices.sort((a, b) =>
    (getBenefitEffectiveEndDate(a.benefit) ?? "9999-12-31").localeCompare(
      getBenefitEffectiveEndDate(b.benefit) ?? "9999-12-31"
    )
  );
  return notices;
}

/** Bottom-of-page collapsible summary card listing scheduled benefit end and sunset notices. */
export function SunsetNoticesCard({
  items,
  endedSummary,
  showCardName = true,
}: SunsetNoticesCardProps) {
  const [expanded, setExpanded] = React.useState(false);
  const contentId = React.useId();

  if (items.length === 0 && !endedSummary) return null;

  const summaryLabel =
    items.length > 0
      ? `${items.length} scheduled ${items.length === 1 ? "notice" : "notices"}`
      : "Discontinued perk summary";

  return (
    <div className="rounded-xl border border-amber/25 bg-amber/10 text-xs text-amber-950 dark:text-amber-100">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-colors hover:bg-amber/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background md:min-h-[36px]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="truncate font-semibold">
            Ending / Discontinued Perks
            {items.length > 0 ? ` (${items.length})` : ""}
          </span>
          {!expanded && (
            <span className="hidden truncate text-[11px] font-normal text-amber-900/80 dark:text-amber-200/80 sm:inline">
              &bull; {endedSummary ?? summaryLabel}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge variant="warning" className="text-[11px]">
            {expanded ? "Hide" : "View"}
          </Badge>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-amber-700 transition-transform duration-200 dark:text-amber-300",
              expanded && "rotate-180"
            )}
          />
        </div>
      </button>

      <div
        id={contentId}
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-200 ease-out",
          expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
        aria-hidden={!expanded}
      >
        <div className="overflow-hidden">
          <div className="space-y-2.5 border-t border-amber/20 px-4 pb-4 pt-3">
            {endedSummary && (
              <p className="text-xs text-amber-900/90 dark:text-amber-100/80">
                {endedSummary}
              </p>
            )}
            {items.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {items.map(({ card, benefit, endNote }) => {
                  const effectiveEnd = getBenefitEffectiveEndDate(benefit);
                  return (
                    <div
                      key={benefit.id}
                      className="inline-flex flex-wrap items-center gap-1.5 rounded-md border border-amber/25 bg-surface/85 px-2.5 py-1.5"
                    >
                      {effectiveEnd && (
                        <Badge variant="warning" className="text-[11px]">
                          Ends {formatDate(effectiveEnd)}
                        </Badge>
                      )}
                      {showCardName ? (
                        <Link
                          href={`/cards/${card.id}`}
                          tabIndex={expanded ? 0 : -1}
                          className="rounded-sm font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {card.name} — {benefit.name}
                        </Link>
                      ) : (
                        <span className="font-medium text-foreground">
                          {benefit.name}
                        </span>
                      )}
                      {(!effectiveEnd ||
                        endNote !== `Ends ${formatDate(effectiveEnd)}`) && (
                        <span className="text-muted-foreground">: {endNote}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
