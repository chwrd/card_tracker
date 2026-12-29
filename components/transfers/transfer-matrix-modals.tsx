"use client";

import * as React from "react";
import { AlertTriangle, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CalloutBanner } from "@/components/ui/callout-banner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import { Select } from "@/components/ui/select";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import type {
  CardTransfer,
  CreditCard,
  PartnerType,
  PointsCurrency,
  TransferPartner,
  WalletCardWithDetails,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export interface MatrixToggleColumn {
  id: string;
  title: string;
  shortTitle?: string;
  tpgValuationCpp?: number | null;
  card?: CreditCard;
}

export interface ColumnTogglePillProps {
  column: MatrixToggleColumn;
  selected: boolean;
  onToggle: (colId: string) => void;
}

export function ColumnTogglePill({ column, selected, onToggle }: ColumnTogglePillProps) {
  return (
    <button
      type="button"
      onClick={() => onToggle(column.id)}
      aria-pressed={selected}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
        selected
          ? "border-zinc-300 bg-zinc-200/80 text-zinc-900 font-semibold shadow-xs hover:bg-zinc-200 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          : "border-border bg-background text-muted-foreground opacity-65 hover:bg-muted hover:opacity-100"
      )}
    >
      {column.card && <CardArtwork card={column.card} size="2xs" />}
      <span>{column.shortTitle ?? column.title}</span>
      {column.tpgValuationCpp != null && (
        <span className="text-[11px] text-muted-foreground">{column.tpgValuationCpp}¢</span>
      )}
      {selected && <Check className="h-3 w-3 text-zinc-900 dark:text-zinc-100" />}
    </button>
  );
}

export interface EditTransferCellState {
  cardId: string;
  cardName: string;
  pointsCurrency: PointsCurrency;
  partner: TransferPartner;
  existing?: CardTransfer;
}

interface EditTransferCellDialogProps {
  formId: string;
  editCell: EditTransferCellState | null;
  editRatio: string;
  editMinTransfer: string;
  cellError: string | null;
  isSavingCell: boolean;
  onRatioChange: (value: string) => void;
  onMinTransferChange: (value: string) => void;
  onClearError: () => void;
  onClose: () => void;
  onSave: (e: React.FormEvent) => void;
  onRemove: () => void;
}

export function EditTransferCellDialog({
  formId,
  editCell,
  editRatio,
  editMinTransfer,
  cellError,
  isSavingCell,
  onRatioChange,
  onMinTransferChange,
  onClearError,
  onClose,
  onSave,
  onRemove,
}: EditTransferCellDialogProps) {
  return (
    <Dialog
      open={editCell !== null}
      preventClose={isSavingCell}
      onOpenChange={(open) => {
        if (!open && !isSavingCell) onClose();
      }}
    >
      <DialogContent className="relative">
        <DialogClose onClose={() => !isSavingCell && onClose()} disabled={isSavingCell} />
        <DialogHeader>
          <DialogTitle>
            {editCell?.existing ? "Edit Transfer Ratio" : "Link Transfer Partner"}
          </DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            <span>{editCell?.cardName} →</span>
            {editCell?.partner && <PartnerLogo partner={editCell.partner} size="sm" />}
            <span>{editCell?.partner.name}</span>
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={onSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`${formId}-edit-ratio`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Ratio (per 1 point, e.g. 1 = 1:1, 2 = 1:2)
              </label>
              <Input
                id={`${formId}-edit-ratio`}
                type="number"
                inputMode="decimal"
                step="any"
                min="0.0001"
                max="100"
                value={editRatio}
                onChange={(e) => {
                  onRatioChange(e.target.value);
                  if (cellError) onClearError();
                }}
                className="text-base sm:text-sm"
                required
              />
            </div>
            <div>
              <label
                htmlFor={`${formId}-edit-min-transfer`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Minimum Transfer (optional)
              </label>
              <Input
                id={`${formId}-edit-min-transfer`}
                type="number"
                inputMode="numeric"
                min="1"
                placeholder="e.g. 1000"
                value={editMinTransfer}
                onChange={(e) => {
                  onMinTransferChange(e.target.value);
                  if (cellError) onClearError();
                }}
                className="text-base sm:text-sm"
              />
            </div>
          </div>
          {cellError && <CalloutBanner variant="error">{cellError}</CalloutBanner>}
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-between">
            {editCell?.existing ? (
              <Button
                type="button"
                variant="destructive"
                className="w-full sm:w-auto"
                onClick={onRemove}
                disabled={isSavingCell}
              >
                Remove Link
              </Button>
            ) : (
              <span className="hidden sm:inline" />
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                onClick={onClose}
                disabled={isSavingCell}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="w-full sm:w-auto"
                disabled={isSavingCell}
              >
                {isSavingCell ? "Saving..." : "Save Ratio"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface AddCustomPartnerDialogProps {
  formId: string;
  open: boolean;
  isAddingPartner: boolean;
  npName: string;
  npProgram: string;
  npType: PartnerType;
  npAlliance: string;
  npEmoji: string;
  npRatio: string;
  npCardIds: Set<string>;
  addPartnerError: string | null;
  activeWalletCards: WalletCardWithDetails[];
  onOpenChange: (open: boolean) => void;
  onNameChange: (value: string) => void;
  onProgramChange: (value: string) => void;
  onTypeChange: (type: PartnerType) => void;
  onAllianceChange: (value: string) => void;
  onEmojiChange: (value: string) => void;
  onRatioChange: (value: string) => void;
  onToggleCardId: (cardId: string) => void;
  onClearError: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function AddCustomPartnerDialog({
  formId,
  open,
  isAddingPartner,
  npName,
  npProgram,
  npType,
  npAlliance,
  npEmoji,
  npRatio,
  npCardIds,
  addPartnerError,
  activeWalletCards,
  onOpenChange,
  onNameChange,
  onProgramChange,
  onTypeChange,
  onAllianceChange,
  onEmojiChange,
  onRatioChange,
  onToggleCardId,
  onClearError,
  onSubmit,
}: AddCustomPartnerDialogProps) {
  return (
    <Dialog
      open={open}
      preventClose={isAddingPartner}
      onOpenChange={(nextOpen) => {
        if (!isAddingPartner) onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="relative">
        <DialogClose
          onClose={() => !isAddingPartner && onOpenChange(false)}
          disabled={isAddingPartner}
        />
        <DialogHeader>
          <DialogTitle>Add Custom Transfer Partner</DialogTitle>
          <DialogDescription>
            Add a new airline, hotel, or rail loyalty program to the transfer matrix.
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={onSubmit} className="space-y-3">
          <div>
            <label
              htmlFor={`${formId}-np-name`}
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Partner Name *
            </label>
            <Input
              id={`${formId}-np-name`}
              required
              placeholder="e.g., Virgin Red / Breeze"
              value={npName}
              onChange={(e) => {
                onNameChange(e.target.value);
                if (addPartnerError) onClearError();
              }}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`${formId}-np-program`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Program Name
              </label>
              <Input
                id={`${formId}-np-program`}
                placeholder="e.g., Flying Club"
                value={npProgram}
                onChange={(e) => onProgramChange(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor={`${formId}-np-type`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Type
              </label>
              <Select
                id={`${formId}-np-type`}
                wrapperClassName="w-full"
                options={[
                  { value: "airline", label: "Airline" },
                  { value: "hotel", label: "Hotel" },
                  { value: "rail", label: "Rail" },
                ]}
                value={npType}
                onChange={(e) => onTypeChange(e.target.value as PartnerType)}
              />
            </div>
            <div>
              <label
                htmlFor={`${formId}-np-alliance`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Alliance (optional)
              </label>
              <Select
                id={`${formId}-np-alliance`}
                wrapperClassName="w-full"
                options={[
                  { value: "", label: "None" },
                  { value: "Star Alliance", label: "Star Alliance" },
                  { value: "Oneworld", label: "Oneworld" },
                  { value: "SkyTeam", label: "SkyTeam" },
                ]}
                value={npAlliance}
                onChange={(e) => onAllianceChange(e.target.value)}
              />
            </div>
            <div>
              <label
                htmlFor={`${formId}-np-emoji`}
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Emoji
              </label>
              <Input
                id={`${formId}-np-emoji`}
                value={npEmoji}
                onChange={(e) => onEmojiChange(e.target.value)}
              />
            </div>
          </div>
          {activeWalletCards.length > 0 && (
            <div className="space-y-2 rounded-lg border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Link to Wallet Card(s)
                </span>
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor={`${formId}-np-ratio`}
                    className="text-xs text-muted-foreground"
                  >
                    Ratio
                  </label>
                  <Input
                    id={`${formId}-np-ratio`}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0.0001"
                    max="100"
                    value={npRatio}
                    onChange={(e) => {
                      onRatioChange(e.target.value);
                      if (addPartnerError) onClearError();
                    }}
                    className="h-9 w-20 text-base sm:h-7 sm:text-xs"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeWalletCards.map(({ card }) => (
                  <ColumnTogglePill
                    key={card.id}
                    column={{ id: card.id, title: card.name, card }}
                    selected={npCardIds.has(card.id)}
                    onToggle={onToggleCardId}
                  />
                ))}
              </div>
            </div>
          )}
          {addPartnerError && <CalloutBanner variant="error">{addPartnerError}</CalloutBanner>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isAddingPartner}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isAddingPartner}>
              {isAddingPartner ? "Adding..." : "Add Partner"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export interface RemoveTransferLinkTarget {
  id: string;
  cardName: string;
  partnerName: string;
}

interface RemoveTransferLinkConfirmProps {
  linkToRemove: RemoveTransferLinkTarget | null;
  onClose: () => void;
  onConfirm: (id: string) => Promise<void>;
}

export function RemoveTransferLinkConfirm({
  linkToRemove,
  onClose,
  onConfirm,
}: RemoveTransferLinkConfirmProps) {
  return (
    <ConfirmDialog
      open={linkToRemove !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      icon={<AlertTriangle className="h-5 w-5 text-destructive" />}
      title={<span className="text-destructive">Remove Transfer Link</span>}
      description="Are you sure you want to unlink this transfer partner from this card?"
      confirmLabel="Remove Link"
      variant="destructive"
      onConfirm={async () => {
        if (!linkToRemove) return;
        await onConfirm(linkToRemove.id);
      }}
    >
      {linkToRemove && (
        <div className="space-y-3 py-1 text-sm">
          <div className="space-y-1 rounded-lg border border-border bg-muted/40 p-3">
            <div className="font-medium text-foreground">
              {linkToRemove.cardName} → {linkToRemove.partnerName}
            </div>
            <p className="text-xs text-muted-foreground">
              The custom transfer ratio for this card will be removed.
            </p>
          </div>
          <CalloutBanner variant="warning" className="p-2.5 font-medium">
            Warning: The card will no longer show this transfer partner unless re-linked or provided by its ecosystem.
          </CalloutBanner>
        </div>
      )}
    </ConfirmDialog>
  );
}
