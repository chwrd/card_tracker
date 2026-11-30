"use client";

import * as React from "react";
import { Check, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cleanBenefitDescription, cn } from "@/lib/utils";

interface BenefitDescriptionEditorProps {
  benefitId: string;
  description: string;
  open: boolean;
  onSave: (nextDescription: string) => Promise<void> | void;
  className?: string;
}

/**
 * Click-to-edit description block rendered inside benefit edit dialogs.
 * Supports inline editing, Enter/Ctrl+Enter save, Escape cancel, and empty descriptions.
 */
export function BenefitDescriptionEditor({
  benefitId,
  description,
  open,
  onSave,
  className,
}: BenefitDescriptionEditorProps) {
  const displayText = cleanBenefitDescription(description);
  const syncKey = `${open}-${benefitId}-${description}`;
  const [prevSyncKey, setPrevSyncKey] = React.useState(syncKey);
  const [isEditing, setIsEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(displayText);
  const [isSaving, setIsSaving] = React.useState(false);

  if (prevSyncKey !== syncKey) {
    setPrevSyncKey(syncKey);
    setIsEditing(false);
    setDraft(displayText);
  }

  const handleCancel = () => {
    setDraft(displayText);
    setIsEditing(false);
  };

  const saveDescription = async () => {
    const trimmed = draft.trim();
    if (trimmed === displayText) {
      setIsEditing(false);
      return;
    }
    setIsSaving(true);
    try {
      await onSave(trimmed);
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveDescription();
  };

  if (isEditing) {
    return (
      <form
        onSubmit={handleSubmit}
        className={cn("rounded-lg border border-border bg-muted/20 p-2.5 space-y-2", className)}
      >
        <textarea
          rows={2}
          autoFocus
          aria-label="Benefit description"
          placeholder="Enter benefit description..."
          value={draft}
          disabled={isSaving}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              handleCancel();
            } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void saveDescription();
            }
          }}
          className="w-full resize-y rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-foreground placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:placeholder:text-zinc-500 dark:focus-visible:ring-zinc-300"
        />
        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isSaving}
            onClick={handleCancel}
            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="mr-1 h-3 w-3" />
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={isSaving}
            className="h-7 px-2.5 text-xs"
          >
            <Check className="mr-1 h-3 w-3" />
            {isSaving ? "Saving..." : "Save"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setDraft(displayText);
        setIsEditing(true);
      }}
      title="Click to edit description"
      className={cn(
        "group flex w-full items-start justify-between gap-2 rounded-lg border border-border bg-muted/30 p-2.5 text-left text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400",
        className
      )}
    >
      <span
        className={cn(
          "min-w-0 flex-1 whitespace-pre-wrap",
          !displayText && "italic text-muted-foreground/70"
        )}
      >
        {displayText || "Click to add a description..."}
      </span>
      <Pencil className="mt-0.5 h-3 w-3 shrink-0 opacity-45 transition-opacity group-hover:opacity-100" />
    </button>
  );
}
