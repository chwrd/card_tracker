"use client";

import * as React from "react";
import { Calendar, Clock, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getCategoryLabel, getImpactBadgeInfo } from "@/lib/card-changes-utils";
import { isSafeHttpUrl } from "@/lib/input-validation";
import type { CreditCardChange } from "@/lib/types";
import { cn, formatDate, getIssuerLabel } from "@/lib/utils";

interface CardChangeCardProps {
  change: CreditCardChange;
  showInWalletBadge?: boolean;
  titleSize?: "sm" | "base";
  summaryClassName?: string;
  comparisonLayout?: "stacked" | "inline";
  extraContent?: React.ReactNode;
  footer?: React.ReactNode;
}

export function CardChangeCard({
  change,
  showInWalletBadge = false,
  titleSize = "base",
  summaryClassName,
  comparisonLayout = "stacked",
  extraContent,
  footer,
}: CardChangeCardProps) {
  const impact = getImpactBadgeInfo(change.impact);
  const safeSourceUrl = isSafeHttpUrl(change.sourceUrl) ? change.sourceUrl : undefined;
  const HeadingTag = titleSize === "base" ? "h2" : "h4";
  const headingClass = cn(
    "flex items-start justify-between gap-2 font-semibold tracking-tight text-foreground leading-snug",
    titleSize === "base" ? "text-base" : "text-sm",
    safeSourceUrl && "transition-colors hover:text-primary"
  );

  return (
    <div className="relative group flex flex-col justify-between rounded-xl border border-default bg-surface p-4 shadow-sm transition-all hover:border-border-strong hover:shadow-md focus-within:ring-2 focus-within:ring-ring">
      <div className={cn(titleSize === "base" ? "space-y-3" : "space-y-2.5")}>
        {/* Top Badges */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={impact.variant}>{impact.label}</Badge>
            <Badge variant="outline">{getCategoryLabel(change.category)}</Badge>
            {change.isUpcoming && (
              <Badge variant="warning" className="gap-1 font-semibold">
                <Clock className="h-3 w-3" />
                Upcoming
              </Badge>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1 pt-0.5 text-xs text-muted-foreground tabular-nums">
            <Calendar className="h-3 w-3" />
            <span>{formatDate(change.effectiveDate)}</span>
          </div>
        </div>

        {/* Issuer & Card Title */}
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <span>{getIssuerLabel(change.issuer)}</span>
            <span>•</span>
            <span className="text-foreground">{change.cardName}</span>
            {showInWalletBadge && (
              <span className="inline-flex items-center rounded-full border border-border-subtle bg-elevated px-2 py-0.5 text-[11px] font-medium text-foreground">
                In Wallet
              </span>
            )}
          </div>
          {safeSourceUrl ? (
            <a
              href={safeSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <HeadingTag className={headingClass}>
                <span className="hover:underline decoration-primary/40 underline-offset-2">
                  {change.title}
                </span>
                <ExternalLink
                  className={cn(
                    "shrink-0 text-muted-foreground opacity-70 transition-all group-hover:text-primary group-hover:opacity-100",
                    titleSize === "base" ? "mt-1 h-3.5 w-3.5" : "mt-0.5 h-3 w-3"
                  )}
                  aria-hidden="true"
                />
              </HeadingTag>
              <span className="sr-only"> (opens source article in new tab)</span>
            </a>
          ) : (
            <HeadingTag className={cn(headingClass, "mt-1")}>{change.title}</HeadingTag>
          )}
        </div>

        {/* Summary */}
        <p className={cn("text-xs text-muted-foreground leading-relaxed", summaryClassName)}>
          {change.summary}
        </p>

        {/* Before & After Value Comparison */}
        {(change.previousValue || change.newValue) &&
          (comparisonLayout === "stacked" ? (
            <div className="space-y-1 rounded-lg border border-border-subtle bg-subtle/60 px-3 py-2 text-xs">
              {change.previousValue && (
                <div className="text-muted-foreground">
                  <span className="font-medium">Previous: </span>
                  <span className="line-through">{change.previousValue}</span>
                </div>
              )}
              {change.newValue && (
                <div className="font-semibold text-foreground">
                  <span className="font-medium text-muted-foreground">New: </span>
                  <span
                    className={cn(
                      change.impact === "positive"
                        ? "text-emerald"
                        : change.impact === "negative"
                          ? "text-amber-800 dark:text-amber-300"
                          : "text-foreground"
                    )}
                  >
                    {change.newValue}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-border-subtle bg-subtle/60 px-3 py-2 text-xs text-foreground">
              <span className="font-medium text-muted-foreground">Change: </span>
              {change.previousValue && (
                <span className="mr-1.5 line-through text-muted-foreground">
                  {change.previousValue}
                </span>
              )}
              <span
                className={cn(
                  "font-semibold",
                  change.impact === "positive"
                    ? "text-emerald"
                    : change.impact === "negative"
                      ? "text-amber-800 dark:text-amber-300"
                      : "text-foreground"
                )}
              >
                {change.newValue}
              </span>
            </div>
          ))}

        {extraContent}
      </div>

      {footer}
    </div>
  );
}
