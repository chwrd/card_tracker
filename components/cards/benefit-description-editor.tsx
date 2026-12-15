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
        className={cn("rounded-lg border border-border bg-subtle/50 p-3.5 space-y-2.5", className)}
      >
        <textarea
          rows={3}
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
          className="w-full resize-y rounded-lg border border-default bg-surface px-3 py-2 text-base sm:text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        />
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isSaving}
            onClick={handleCancel}
            className="h-9 sm:h-8 px-3 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="mr-1 h-3.5 w-3.5" />
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={isSaving}
            className="h-9 sm:h-8 px-3.5 text-xs font-medium"
          >
            <Check className="mr-1 h-3.5 w-3.5" />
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
      title="Edit description"
      className={cn(
        "group flex w-full flex-col gap-1.5 rounded-lg border border-border bg-subtle/50 p-3.5 text-left text-xs text-muted-foreground transition-colors hover:border-border-strong hover:bg-hover/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          Description
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground">
          <Pencil className="h-3 w-3 shrink-0" />
          Edit
        </span>
      </span>
      <span
        className={cn(
          "min-w-0 w-full whitespace-pre-wrap text-xs leading-relaxed [overflow-wrap:anywhere]",
          displayText ? "text-muted-foreground" : "italic text-muted-foreground/70"
        )}
      >
        {displayText || "Click to add a description..."}
      </span>
    </button>
  );
}
