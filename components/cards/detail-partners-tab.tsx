"use client";

import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { formatRatio } from "@/lib/utils";
import type { CardTransfer, CardWithDetails, TransferBonus, TransferPartner } from "@/lib/types";

interface DetailPartnersTabProps {
  card: CardWithDetails;
  cardBonuses: TransferBonus[];
  onAddPartner: () => void;
  onEditPartner: (transfer: CardTransfer & { partner: TransferPartner }) => void;
  onDeletePartner: (transferId: string) => void;
}

/**
 * Transfer Partners & Bonuses tab panel for the card detail route.
 */
export function DetailPartnersTab({
  card,
  cardBonuses,
  onAddPartner,
  onEditPartner,
  onDeletePartner,
}: DetailPartnersTabProps) {
  const [partnerToDelete, setPartnerToDelete] = React.useState<{
    id: string;
    name: string;
  } | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Transfer Partners</h2>
          <p className="text-xs text-muted-foreground">
            Edit ratios or add/remove partners for this card anytime.
          </p>
        </div>
        <Button size="sm" onClick={onAddPartner}>
          <Plus className="h-4 w-4" />
          Add / Edit Partner
        </Button>
      </div>

      {card.transfers.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            This card does not have direct transfer partners configured. (Cash back or co-branded
            cards typically redeem directly, or pool into a premium card like Sapphire Preferred.)
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {card.transfers.map((tr) => {
            const bonus = cardBonuses.find((b) => b.partnerId === tr.partnerId);
            return (
              <Card key={tr.id}>
                <CardContent className="flex items-center justify-between gap-2 p-4 sm:p-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <PartnerLogo partner={tr.partner} size="lg" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{tr.partner.name}</div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground">
                          {bonus
                            ? formatRatio(tr.ratio, bonus.bonusPercent)
                            : (tr.ratioDisplay ?? formatRatio(tr.ratio))}
                        </span>
                        {bonus && (
                          <>
                            <Badge variant="success" className="text-[11px]">
                              +{bonus.bonusPercent}% bonus
                            </Badge>
                            <span className="text-[11px] text-muted-foreground">
                              (base <span>{tr.ratioDisplay ?? formatRatio(tr.ratio)}</span>)
                            </span>
                          </>
                        )}
                        {tr.minTransfer && <span>• Min {tr.minTransfer}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => onEditPartner(tr)}
                      className="h-11 w-11 text-muted-foreground hover:bg-hover hover:text-foreground md:h-9 md:w-9"
                      title="Edit ratio"
                      aria-label={`Edit ${tr.partner.name} ratio`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        setPartnerToDelete({ id: tr.id, name: tr.partner.name })
                      }
                      className="h-11 w-11 text-muted-foreground hover:bg-crimson/15 hover:text-crimson focus-visible:ring-crimson/60 md:h-9 md:w-9 dark:hover:bg-crimson/25 dark:hover:text-red-200"
                      title="Remove partner"
                      aria-label={`Remove ${tr.partner.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(partnerToDelete)}
        onOpenChange={(open) => {
          if (!open) setPartnerToDelete(null);
        }}
        title="Remove transfer partner?"
        description={`Remove transfer partner ${partnerToDelete?.name ?? "this partner"}?`}
        confirmLabel="Remove"
        variant="destructive"
        onConfirm={() => {
          if (partnerToDelete) {
            onDeletePartner(partnerToDelete.id);
          }
        }}
      />
    </div>
  );
}
