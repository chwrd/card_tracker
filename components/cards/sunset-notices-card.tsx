"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatBenefitEndNote, formatDate } from "@/lib/utils";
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

/** Collects and chronologically sorts non-empty end/sunset notices across card benefits. */
export function collectBenefitSunsetNotices(
  entries: ReadonlyArray<{
    card: { id: string; name: string };
    benefit: Benefit;
  }>
): SunsetNoticeItem[] {
  const notices: SunsetNoticeItem[] = [];
  for (const { card, benefit } of entries) {
    const endNote = formatBenefitEndNote(benefit);
    if (endNote) {
      notices.push({ card, benefit, endNote });
    }
  }
  notices.sort((a, b) =>
    (a.benefit.endDate ?? "9999-12-31").localeCompare(b.benefit.endDate ?? "9999-12-31")
  );
  return notices;
}

/** Bottom-of-page summary card listing scheduled benefit end and sunset notices. */
export function SunsetNoticesCard({
  items,
  endedSummary,
  showCardName = true,
}: SunsetNoticesCardProps) {
  if (items.length === 0 && !endedSummary) return null;

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/25 dark:text-amber-100 space-y-2.5">
      <div className="flex items-center gap-2 font-semibold">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span>
          Scheduled End / Sunset Notices{items.length > 0 ? ` (${items.length})` : ""}
        </span>
      </div>
      {endedSummary && (
        <p className="text-muted-foreground">{endedSummary}</p>
      )}
      {items.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {items.map(({ card, benefit, endNote }) => (
            <div
              key={benefit.id}
              className="inline-flex flex-wrap items-center gap-1.5 rounded-md border border-amber-300/70 bg-background/70 px-2.5 py-1.5 dark:border-amber-800/60"
            >
              {benefit.endDate && (
                <Badge variant="warning" className="text-[10px]">
                  Ends {formatDate(benefit.endDate)}
                </Badge>
              )}
              {showCardName ? (
                <Link
                  href={`/cards/${card.id}`}
                  className="font-medium text-foreground hover:underline"
                >
                  {card.name} — {benefit.name}
                </Link>
              ) : (
                <span className="font-medium text-foreground">{benefit.name}</span>
              )}
              {(!benefit.endDate || endNote !== `Ends ${formatDate(benefit.endDate)}`) && (
                <span className="text-muted-foreground">: {endNote}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
