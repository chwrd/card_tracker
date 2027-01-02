"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { CalloutBanner } from "@/components/ui/callout-banner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";

interface RemoveWalletCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cardName: string;
  isCustom?: boolean;
  idPrefix: string;
  onConfirm: (clearCardData: boolean) => Promise<void> | void;
}

export function RemoveWalletCardDialog({
  open,
  onOpenChange,
  cardName,
  isCustom = false,
  idPrefix,
  onConfirm,
}: RemoveWalletCardDialogProps) {
  const [clearCardData, setClearCardData] = React.useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setClearCardData(false);
    }
    onOpenChange(nextOpen);
  };

  const checkboxId = `${idPrefix}-clear-card-data`;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={handleOpenChange}
      icon={<AlertTriangle className="h-5 w-5 shrink-0 text-crimson" />}
      title={`Remove ${cardName}?`}
      description={
        isCustom
          ? `Removes ${cardName} from your wallet. Saved locally unless erased below.`
          : `Removes ${cardName} from your wallet. History is kept if you re-add it.`
      }
      confirmLabel={
        clearCardData
          ? isCustom
            ? "Remove & Delete"
            : "Remove & Erase"
          : "Remove"
      }
      variant="destructive"
      onConfirm={() => onConfirm(clearCardData)}
    >
      <div className="space-y-3 py-1">
        <label
          htmlFor={checkboxId}
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors focus-within:ring-2 focus-within:ring-crimson/40",
            clearCardData
              ? "border-crimson/60 bg-crimson/15 ring-1 ring-crimson/30"
              : "border-crimson/30 bg-crimson/5 hover:border-crimson/50 hover:bg-crimson/10"
          )}
        >
          <input
            id={checkboxId}
            type="checkbox"
            checked={clearCardData}
            onChange={(e) => setClearCardData(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-crimson/50 accent-crimson"
          />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold leading-snug text-red-700 dark:text-red-300">
              Permanently erase this card&apos;s data
            </span>
            <span className="mt-1 block text-xs leading-relaxed text-red-700/85 dark:text-red-300/85">
              {isCustom
                ? "Deletes card, earn rates, benefits, and usage history."
                : "Wipes usage, redemption dates, overrides, and hidden flags."}
            </span>
          </span>
        </label>

        {clearCardData && (
          <CalloutBanner
            variant="error"
            className="border-crimson/50 bg-crimson/15 text-red-700 dark:text-red-200"
            icon={<AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-crimson" />}
          >
            <span className="font-semibold">Cannot be undone. </span>
            {isCustom
              ? `${cardName} will be deleted from this browser.`
              : `${cardName} will be reset to catalog defaults.`}
          </CalloutBanner>
        )}
      </div>
    </ConfirmDialog>
  );
}
