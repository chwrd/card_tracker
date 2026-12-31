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
import { daysUntil, formatDate, getNextAnnualRefreshDate } from "@/lib/utils";

interface EditWalletCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  renewalDate: string;
  notes: string;
  isActive?: boolean;
  showActiveToggle?: boolean;
  today?: Date | null;
  saveLabel?: string;
  notesPlaceholder?: string;
  onSave: (patch: { renewalDate: string; notes: string; isActive?: boolean }) => Promise<void>;
}

export function EditWalletCardDialog({
  open,
  onOpenChange,
  title = "Edit Wallet Settings",
  description,
  renewalDate,
  notes,
  isActive = true,
  showActiveToggle = false,
  today,
  saveLabel = "Save Changes",
  notesPlaceholder = "Optional notes...",
  onSave,
}: EditWalletCardDialogProps) {
  const [draftRenewal, setDraftRenewal] = React.useState(renewalDate);
  const [draftNotes, setDraftNotes] = React.useState(notes);
  const [draftActive, setDraftActive] = React.useState(isActive);
  const [error, setError] = React.useState<string | null>(null);
  const [prevKey, setPrevKey] = React.useState("");

  const syncKey = open ? `${renewalDate}|${notes}|${isActive}` : "";
  if (open && syncKey !== prevKey) {
    setPrevKey(syncKey);
    setDraftRenewal(renewalDate);
    setDraftNotes(notes);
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
          <div>
            <label
              htmlFor="edit-wallet-renewal-date"
              className="mb-1 block text-xs font-medium text-muted-foreground"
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
              <p className="mt-1 text-[11px] text-muted-foreground">
                Refreshes every year automatically. Next refresh:{" "}
                <span className="font-semibold text-foreground">
                  {formatDate(nextRefreshDate)}
                </span>{" "}
                ({daysUntil(nextRefreshDate, today ?? undefined)}d left)
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="edit-wallet-notes"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              {showActiveToggle
                ? "Personal Notes (e.g., retention offer, downgrade plan, last 4 digits)"
                : "Notes"}
            </label>
            <Input
              id="edit-wallet-notes"
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              placeholder={notesPlaceholder}
            />
          </div>

          {showActiveToggle && (
            <label htmlFor="edit-wallet-active" className="flex items-center gap-2 text-sm">
              <input
                id="edit-wallet-active"
                type="checkbox"
                checked={draftActive}
                onChange={(e) => setDraftActive(e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              <span>Visible in wallet (uncheck to hide from dashboard &amp; calculations)</span>
            </label>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">{saveLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
