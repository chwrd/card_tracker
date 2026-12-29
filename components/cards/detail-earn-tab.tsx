"use client";

import * as React from "react";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { formatCurrency, isCuratedCatalogCard } from "@/lib/utils";
import type { CardWithDetails } from "@/lib/types";

interface DetailEarnTabProps {
  card: CardWithDetails;
  onOpenAddEarnRate: () => void;
  onDeleteEarnRate: (rateId: string) => void;
  onOpenResetCard: () => void;
}

/**
 * Category Earn Multipliers tab panel for the card detail route.
 */
export function DetailEarnTab({
  card,
  onOpenAddEarnRate,
  onDeleteEarnRate,
  onOpenResetCard,
}: DetailEarnTabProps) {
  const [rateToDelete, setRateToDelete] = React.useState<{
    id: string;
    label: string;
  } | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold">Category Earn Multipliers</h2>
        <Button size="sm" onClick={onOpenAddEarnRate}>
          <Plus className="h-4 w-4" />
          Add Earn Rate
        </Button>
      </div>

      {card.earnRates.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-10 text-center text-sm text-muted-foreground">
            <p>
              No earn rates configured for this card yet. Add category multipliers or restore
              defaults.
            </p>
            <div className="flex items-center gap-2">
              {isCuratedCatalogCard(card) && (
                <Button variant="outline" size="sm" onClick={onOpenResetCard}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore Default Rates
                </Button>
              )}
              <Button size="sm" onClick={onOpenAddEarnRate}>
                <Plus className="h-4 w-4" />
                Add Earn Rate
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {card.earnRates.map((rate) => (
            <Card key={rate.id}>
              <CardContent className="flex items-center justify-between gap-3 p-4 sm:p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 px-2 text-base font-bold text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100">
                    {rate.multiplier}x
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{rate.categoryLabel}</div>
                    <div className="text-xs capitalize text-muted-foreground">
                      {rate.category.replace("_", " ")}
                      {rate.capAmount
                        ? ` • Cap ${formatCurrency(rate.capAmount)}/${rate.capPeriod}`
                        : ""}
                    </div>
                  </div>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() =>
                    setRateToDelete({ id: rate.id, label: rate.categoryLabel })
                  }
                  className="h-11 w-11 text-muted-foreground hover:bg-crimson/15 hover:text-crimson focus-visible:ring-crimson/60 md:h-9 md:w-9 dark:hover:bg-crimson/25 dark:hover:text-red-200"
                  title="Delete earn rate"
                  aria-label={`Delete earn rate for ${rate.categoryLabel}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(rateToDelete)}
        onOpenChange={(open) => {
          if (!open) setRateToDelete(null);
        }}
        title="Delete earn rate?"
        description={`Delete earn rate for ${rateToDelete?.label ?? "this category"}?`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={() => {
          if (rateToDelete) {
            onDeleteEarnRate(rateToDelete.id);
          }
        }}
      />
    </div>
  );
}
