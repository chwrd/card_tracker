"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { CalloutBanner } from "@/components/ui/callout-banner";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { isValidIsoDateString } from "@/lib/input-validation";
import { daysUntil, formatCurrency, formatDate, getNextAnnualRefreshDate } from "@/lib/utils";
import { Trash2 } from "lucide-react";

interface EditWalletCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  renewalDate: string;
  notes: string;
  annualFee?: number;
  annualFeeWaived?: boolean;
  isActive?: boolean;
  showActiveToggle?: boolean;
  today?: Date | null;
  saveLabel?: string;
  notesPlaceholder?: string;
  onSave: (patch: {
    renewalDate: string;
    notes: string;
    annualFeeWaived?: boolean;
    isActive?: boolean;
  }) => Promise<void>;
  onRemove?: () => void;
}

export function EditWalletCardDialog({
  open,
  onOpenChange,
  title = "Edit Wallet Settings",
  description,
  renewalDate,
  notes,
  annualFee,
  annualFeeWaived = false,
  isActive = true,
  showActiveToggle = false,
  today,
  saveLabel = "Save Changes",
  notesPlaceholder = "Optional notes...",
  onSave,
  onRemove,
}: EditWalletCardDialogProps) {
  const [draftRenewal, setDraftRenewal] = React.useState(renewalDate);
  const [draftNotes, setDraftNotes] = React.useState(notes);
  const [draftFeeWaived, setDraftFeeWaived] = React.useState(annualFeeWaived);
  const [draftActive, setDraftActive] = React.useState(isActive);
  const [error, setError] = React.useState<string | null>(null);
  const [prevKey, setPrevKey] = React.useState("");

  const syncKey = open ? `${renewalDate}|${notes}|${annualFeeWaived}|${isActive}` : "";
  if (open && syncKey !== prevKey) {
    setPrevKey(syncKey);
    setDraftRenewal(renewalDate);
    setDraftNotes(notes);
    setDraftFeeWaived(annualFeeWaived);
    setDraftActive(isActive);
    setError(null);
  } else if (!open && prevKey !== "") {
    setPrevKey("");
  }

  const nextRefreshDate = React.useMemo(
    () =>
      draftRenewal && isValidIsoDateString(draftRenewal.trim())
        ? getNextAnnualRefreshDate(draftRenewal.trim(), today ?? undefined)
        : null,
    [draftRenewal, today]
  );

  const showFeeWaivedToggle = typeof annualFee === "number" && annualFee > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftRenewal.trim();
    if (!trimmed || !isValidIsoDateString(trimmed)) {
      setError("Please enter a valid renewal date.");
      return;
    }
    setError(null);
    await onSave({
      renewalDate: trimmed,
      notes: draftNotes,
      ...(showFeeWaivedToggle ? { annualFeeWaived: draftFeeWaived } : {}),
      ...(showActiveToggle ? { isActive: draftActive } : {}),
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="relative">
        <DialogClose onClose={() => onOpenChange(false)} />
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div id="edit-wallet-renewal-error">
              <CalloutBanner variant="error">{error}</CalloutBanner>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="edit-wallet-renewal-date"
              className="block text-xs font-medium text-foreground/85"
            >
              Last Annual Payment / Card Open Date
            </label>
            <Input
              id="edit-wallet-renewal-date"
              type="date"
              value={draftRenewal}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "edit-wallet-renewal-error" : undefined}
              onChange={(e) => {
                setDraftRenewal(e.target.value);
                if (error) setError(null);
              }}
              required
            />
            {nextRefreshDate && (
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Refreshes every year automatically. Next refresh:{" "}
                <span className="font-semibold text-foreground tabular-nums">
                  {formatDate(nextRefreshDate)}
                </span>{" "}
                <span className="tabular-nums">
                  ({daysUntil(nextRefreshDate, today ?? undefined)}d left)
                </span>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edit-wallet-notes"
              className="block text-xs font-medium text-foreground/85"
            >
              Personal Notes
            </label>
            <Input
              id="edit-wallet-notes"
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              placeholder={notesPlaceholder}
            />
            {showActiveToggle && (
              <p className="text-[11px] text-muted-foreground">
                Optional — e.g., retention offer, downgrade plan, or last 4 digits.
              </p>
            )}
          </div>

          {(showFeeWaivedToggle || showActiveToggle) && (
            <div className="space-y-2.5 pt-1">
              {showFeeWaivedToggle && (
                <label
                  htmlFor="edit-wallet-fee-waived"
                  className="flex cursor-pointer items-start gap-3 rounded-lg p-2 -mx-2 transition-colors hover:bg-muted/40"
                >
                  <input
                    id="edit-wallet-fee-waived"
                    type="checkbox"
                    checked={draftFeeWaived}
                    onChange={(e) => setDraftFeeWaived(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-emerald"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium leading-snug text-foreground">
                      Annual fee waived
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                      Counts this card&apos;s {formatCurrency(annualFee)} fee as $0 in break-even
                      and wallet totals.
                    </span>
                  </span>
                </label>
              )}

              {showActiveToggle && (
                <label
                  htmlFor="edit-wallet-active"
                  className="flex cursor-pointer items-start gap-3 rounded-lg p-2 -mx-2 transition-colors hover:bg-muted/40"
                >
                  <input
                    id="edit-wallet-active"
                    type="checkbox"
                    checked={draftActive}
                    onChange={(e) => setDraftActive(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-emerald"
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium leading-snug text-foreground">
                      Visible in wallet
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                      Uncheck to hide this card from your dashboard, calendar, and calculations.
                    </span>
                  </span>
                </label>
              )}
            </div>
          )}

          <DialogFooter
            className={
              onRemove
                ? "flex-col-reverse gap-2.5 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between"
                : "flex-col-reverse gap-2 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-end"
            }
          >
            {onRemove && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={onRemove}
                className="w-full min-h-10 sm:w-auto sm:min-h-9"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove from Wallet
              </Button>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full min-h-10 sm:w-auto sm:min-h-9"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                className="w-full min-h-10 sm:w-auto sm:min-h-9"
              >
                {saveLabel}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
