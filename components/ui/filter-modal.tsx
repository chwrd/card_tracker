"use client";

import * as React from "react";
import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface FilterModalProps {
  title?: string;
  description?: string;
  buttonLabel?: string;
  activeCount?: number;
  onReset?: () => void;
  resetLabel?: string;
  doneLabel?: string;
  triggerClassName?: string;
  dialogClassName?: string;
  children: React.ReactNode;
}

export function FilterModal({
  title = "Filter",
  description = "Changes apply immediately.",
  buttonLabel = "Filter",
  activeCount = 0,
  onReset,
  resetLabel = "Reset Filters",
  doneLabel = "Done",
  triggerClassName,
  dialogClassName,
  children,
}: FilterModalProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="default"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          "h-10 shrink-0 gap-2 rounded-lg border border-default bg-surface px-3 py-2 font-sans text-base sm:text-sm font-normal text-foreground ring-offset-background transition-colors hover:bg-hover whitespace-nowrap",
          activeCount > 0 && "border-border-strong bg-elevated font-medium text-foreground",
          triggerClassName
        )}
      >
        <SlidersHorizontal className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span>{buttonLabel}</span>
        {activeCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-none text-primary-foreground tabular-nums">
            {activeCount}
          </span>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen} className={dialogClassName}>
        <DialogContent className="relative p-4 sm:p-5">
          <DialogClose onClose={() => setOpen(false)} />
          <DialogHeader className="mb-3">
            <DialogTitle className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
              <span>{title}</span>
              {activeCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-none text-primary-foreground tabular-nums">
                  {activeCount}
                </span>
              )}
            </DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>

          <div className="space-y-3">{children}</div>

          <DialogFooter className="mt-4 items-center justify-between gap-2">
            <div>
              {onReset && activeCount > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onReset}
                  className="min-h-10 sm:min-h-9 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{resetLabel}</span>
                </Button>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => setOpen(false)}
              className="min-h-10 sm:min-h-9 px-4 text-xs"
            >
              {doneLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
