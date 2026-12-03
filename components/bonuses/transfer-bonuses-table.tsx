"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getBonusStatus } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { daysUntil, formatDate, formatRatio, toISODateString } from "@/lib/utils";
import type { CardWithDetails, TransferBonus, TransferPartner, UserCard } from "@/lib/types";
import { Pencil, Power, RotateCcw, Trash2 } from "lucide-react";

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
  onEdit?: (bonus: TransferBonus) => void;
  onToggleActive?: (bonus: TransferBonus, makeActive: boolean) => void;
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
  onEdit,
  onToggleActive,
  onDelete,
}: TransferBonusesTableProps) {
  const mounted = useHydrated();
  const todayStr = React.useMemo(
    () => (mounted ? toISODateString(new Date()) : ""),
    [mounted]
  );
  const hasActions = Boolean(onEdit || onToggleActive || onDelete);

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
        <thead>
          <tr className="border-y border-border bg-muted/50 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <th className="px-4 py-3">Program / Card</th>
            <th className="px-4 py-3">Transfer Partner</th>
            <th className="px-3 py-3 text-center">Bonus</th>
            <th className="px-3 py-3 text-center">Effective Ratio</th>
            <th className="px-4 py-3">Window</th>
            <th className="px-3 py-3 text-center">Status</th>
            {hasActions && <th className="px-4 py-3 text-right">Actions</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {sortedBonuses.map((bonus) => {
            const card = cardDetailsMap.get(bonus.cardId);
            const partner = partnerMap.get(bonus.partnerId);
            const inWallet = walletByCardId.has(bonus.cardId);
            const status = todayStr ? getBonusStatus(bonus, todayStr) : null;
            const daysLeft = todayStr ? daysUntil(bonus.endDate) : 0;
            const baseRatio =
              card?.transfers.find((t) => t.partnerId === bonus.partnerId)?.ratio ?? 1;

            return (
              <tr
                key={bonus.id}
                className={
                  status === "expired"
                    ? "bg-muted/20 opacity-75 hover:opacity-100 transition-opacity"
                    : "hover:bg-muted/30 transition-colors"
                }
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    {card ? <CardArtwork card={card} size="sm" /> : <span>💳</span>}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {card ? (
                          <Link
                            href={`/cards/${card.id}`}
                            className="font-semibold hover:underline"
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
                        <div className="text-xs text-muted-foreground">{card.name}</div>
                      )}
                    </div>
                  </div>
                </td>

                <td className="px-4 py-3">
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

                <td className="px-3 py-3 text-center">
                  <Badge
                    variant={status === "expired" ? "secondary" : "success"}
                    className="font-bold"
                  >
                    +{bonus.bonusPercent}%
                  </Badge>
                </td>

                <td className="px-3 py-3 text-center text-xs font-semibold">
                  {formatRatio(baseRatio)} → {formatRatio(baseRatio, bonus.bonusPercent)}
                </td>

                <td className="px-4 py-3 text-xs whitespace-nowrap">
                  <div>
                    {formatDate(bonus.startDate)} – {formatDate(bonus.endDate)}
                  </div>
                  {bonus.notes && (
                    <div className="mt-0.5 max-w-[260px] truncate text-[11px] text-muted-foreground">
                      {bonus.notes}
                    </div>
                  )}
                </td>

                <td className="px-3 py-3 text-center whitespace-nowrap">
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
                    >
                      {daysLeft === 0 ? "Ends today" : `${daysLeft}d left`}
                    </Badge>
                  )}
                  {status === "upcoming" && (
                    <Badge variant="secondary">Upcoming</Badge>
                  )}
                  {status === "expired" && <Badge variant="outline">Historical</Badge>}
                </td>

                {hasActions && (
                  <td className="px-4 py-3 text-right whitespace-nowrap">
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
                      {onToggleActive && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() =>
                            onToggleActive(bonus, status !== "active")
                          }
                          title={status === "active" ? "End early" : "Reactivate"}
                          aria-label={status === "active" ? "End bonus early" : "Reactivate bonus"}
                        >
                          {status === "active" ? (
                            <Power className="h-4 w-4 text-amber-500" />
                          ) : (
                            <RotateCcw className="h-4 w-4 text-emerald-500" />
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
