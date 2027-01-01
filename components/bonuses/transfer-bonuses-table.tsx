"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { cn, daysUntil, formatDate, formatRatio, getBonusStatus, toISODateString } from "@/lib/utils";
import type { CardWithDetails, TransferBonus, TransferPartner, UserCard } from "@/lib/types";
import { Eye, EyeOff, Pencil, Trash2 } from "lucide-react";

interface TransferBonusesTableProps {
  bonuses: TransferBonus[];
  cardDetailsMap: Map<string, CardWithDetails>;
  partnerMap: Map<string, TransferPartner>;
  walletByCardId: Map<string, UserCard>;
  title?: string;
  description?: string;
  headerAction?: React.ReactNode;
  embedded?: boolean;
  emptyMessage?: string;
  hideInWalletBadge?: boolean;
  hideStatusColumn?: boolean;
  onEdit?: (bonus: TransferBonus) => void;
  onToggleHidden?: (bonus: TransferBonus, hide: boolean) => void;
  onDelete?: (bonusId: string) => void;
}

export function TransferBonusesTable({
  bonuses,
  cardDetailsMap,
  partnerMap,
  walletByCardId,
  title = "Transfer Bonuses Reference Table",
  description = "Active, upcoming, and historical point transfer promotions with effective ratios and windows.",
  headerAction,
  embedded = false,
  emptyMessage,
  hideInWalletBadge = false,
  hideStatusColumn = false,
  onEdit,
  onToggleHidden,
  onDelete,
}: TransferBonusesTableProps) {
  const mounted = useHydrated();
  const todayStr = React.useMemo(
    () => (mounted ? toISODateString(new Date()) : ""),
    [mounted]
  );
  const hasActions = Boolean(onEdit || onToggleHidden || onDelete);

  const sortedBonuses = React.useMemo(() => {
    if (!todayStr) return bonuses;
    const rank = { active: 0, upcoming: 1, expired: 2 };
    return bonuses.slice().sort((a, b) => {
      const sa = getBonusStatus(a, todayStr);
      const sb = getBonusStatus(b, todayStr);
      if (sa !== sb) return rank[sa] - rank[sb];
      if (sa === "active") return a.endDate.localeCompare(b.endDate);
      if (sa === "upcoming") return a.startDate.localeCompare(b.startDate);
      return b.endDate.localeCompare(a.endDate);
    });
  }, [bonuses, todayStr]);

  if (sortedBonuses.length === 0 && !emptyMessage) return null;

  const emptyEl = (
    <p className="px-4 py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>
  );

  const tableEl = (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead className="sticky top-0 z-20">
          <tr className="border-y border-border bg-muted text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <th className="sticky left-0 top-0 z-30 min-w-[138px] max-w-[168px] sm:min-w-[210px] sm:max-w-[260px] bg-muted px-2.5 sm:px-4 py-3 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.18)] xl:shadow-none">
              Program / Card
            </th>
            <th className="bg-muted px-4 py-3">Transfer Partner</th>
            <th className="bg-muted px-3 py-3 text-center">Bonus</th>
            <th className="bg-muted px-3 py-3 text-center">Effective Ratio</th>
            <th className="bg-muted px-4 py-3">Window</th>
            {!hideStatusColumn && (
              <th className="bg-muted px-3 py-3 text-center">Status</th>
            )}
            {hasActions && <th className="bg-muted px-4 py-3 text-right">Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {sortedBonuses.map((bonus) => {
            const card = cardDetailsMap.get(bonus.cardId);
            const partner = partnerMap.get(bonus.partnerId);
            const inWallet = walletByCardId.has(bonus.cardId);
            const status = todayStr ? getBonusStatus(bonus, todayStr) : null;
            const isExpired = status === "expired";
            const daysLeft = todayStr ? daysUntil(bonus.endDate) : 0;
            const baseRatio =
              card?.transfers.find((t) => t.partnerId === bonus.partnerId)?.ratio ?? 1;

            return (
              <tr
                key={bonus.id}
                className={cn(
                  "group transition-colors",
                  isExpired ? "bg-subtle hover:bg-hover" : "bg-surface hover:bg-hover"
                )}
              >
                <td
                  className={cn(
                    "sticky left-0 z-10 min-w-[138px] max-w-[168px] sm:min-w-[210px] sm:max-w-[260px] px-2.5 sm:px-4 py-3 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.18)] xl:shadow-none transition-colors",
                    isExpired
                      ? "bg-subtle group-hover:bg-hover"
                      : "bg-surface group-hover:bg-hover"
                  )}
                >
                  <div
                    className={cn(
                      "flex items-center gap-2",
                      isExpired && "opacity-75 group-hover:opacity-100 transition-opacity"
                    )}
                  >
                    {card ? (
                      <>
                        <CardArtwork card={card} size="xs" className="sm:hidden" />
                        <CardArtwork card={card} size="sm" className="hidden sm:inline-block" />
                      </>
                    ) : (
                      <span aria-hidden="true">💳</span>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {card ? (
                          <Link
                            href={`/cards/${card.id}`}
                            className="font-semibold hover:underline truncate max-w-full"
                          >
                            {card.pointsCurrencyName}
                          </Link>
                        ) : (
                          <span className="font-semibold">Points Program</span>
                        )}
                        {inWallet && !hideInWalletBadge && (
                          <Badge variant="secondary" className="text-[11px]">
                            In Wallet
                          </Badge>
                        )}
                      </div>
                      {card && (
                        <div className="text-xs text-muted-foreground truncate">{card.name}</div>
                      )}
                    </div>
                  </div>
                </td>

                <td
                  className={cn(
                    "px-4 py-3",
                    isExpired && "opacity-75 group-hover:opacity-100 transition-opacity"
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <PartnerLogo partner={partner} size="md" />
                    <div>
                      <div className="font-medium">
                        {partner?.name ?? bonus.partnerId}
                      </div>
                      {partner?.alliance && (
                        <div className="text-xs text-muted-foreground">
                          {partner.alliance}
                        </div>
                      )}
                    </div>
                  </div>
                </td>

                <td
                  className={cn(
                    "px-3 py-3 text-center tabular-nums",
                    isExpired && "opacity-75 group-hover:opacity-100 transition-opacity"
                  )}
                >
                  <Badge
                    variant={isExpired ? "secondary" : "success"}
                    className="font-bold tabular-nums"
                  >
                    +{bonus.bonusPercent}%
                  </Badge>
                </td>

                <td
                  className={cn(
                    "px-3 py-3 text-center text-xs font-semibold tabular-nums whitespace-nowrap",
                    isExpired && "opacity-75 group-hover:opacity-100 transition-opacity"
                  )}
                >
                  {formatRatio(baseRatio)} → {formatRatio(baseRatio, bonus.bonusPercent)}
                </td>

                <td
                  className={cn(
                    "px-4 py-3 text-xs whitespace-nowrap tabular-nums",
                    isExpired && "opacity-75 group-hover:opacity-100 transition-opacity"
                  )}
                >
                  <div>
                    {formatDate(bonus.startDate)} – {formatDate(bonus.endDate)}
                  </div>
                  {bonus.notes && (
                    <div className="mt-0.5 max-w-[260px] truncate text-[11px] text-muted-foreground">
                      {bonus.notes}
                    </div>
                  )}
                </td>

                {!hideStatusColumn && (
                  <td
                    className={cn(
                      "px-3 py-3 text-center whitespace-nowrap tabular-nums",
                      isExpired && "opacity-75 group-hover:opacity-100 transition-opacity"
                    )}
                  >
                    {!status && (
                      <Badge variant="outline" className="opacity-50">
                        —
                      </Badge>
                    )}
                    {status === "active" && (
                      <Badge
                        variant={
                          daysLeft === 0
                            ? "destructive"
                            : daysLeft <= 30
                              ? "warning"
                              : "success"
                        }
                        className="tabular-nums"
                      >
                        {daysLeft === 0 ? "Ends today" : `${daysLeft}d left`}
                      </Badge>
                    )}
                    {status === "upcoming" && (
                      <Badge variant="secondary">Upcoming</Badge>
                    )}
                    {isExpired && <Badge variant="outline">Historical</Badge>}
                  </td>
                )}

                {hasActions && (
                  <td
                    className={cn(
                      "px-4 py-3 text-right whitespace-nowrap",
                      isExpired && "opacity-75 group-hover:opacity-100 transition-opacity"
                    )}
                  >
                    <div className="inline-flex items-center gap-1">
                      {onEdit && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => onEdit(bonus)}
                          title="Edit bonus"
                          aria-label="Edit bonus"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                      {onToggleHidden && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => onToggleHidden(bonus, !bonus.isHidden)}
                          className="text-muted-foreground hover:bg-hover hover:text-foreground"
                          title={bonus.isHidden ? "Show bonus" : "Hide bonus"}
                          aria-label={bonus.isHidden ? "Show bonus" : "Hide bonus"}
                        >
                          {bonus.isHidden ? (
                            <Eye className="h-4 w-4" />
                          ) : (
                            <EyeOff className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                      {onDelete && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => onDelete(bonus.id)}
                          className="text-muted-foreground hover:bg-crimson/15 hover:text-red-600 dark:hover:text-red-400"
                          title="Delete bonus"
                          aria-label="Delete bonus"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const contentEl = sortedBonuses.length === 0 ? emptyEl : tableEl;

  if (embedded) {
    return <div className="overflow-hidden rounded-lg border border-border">{contentEl}</div>;
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-3">
        <div>
          <CardTitle className="text-base">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        {headerAction}
      </CardHeader>

      <CardContent className="p-0">{contentEl}</CardContent>
    </Card>
  );
}
