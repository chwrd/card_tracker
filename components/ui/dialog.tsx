"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DialogContextValue {
  defaultTitleId: string;
  registerTitleId: (id: string, mounted: boolean) => void;
}

const DialogContext = React.createContext<DialogContextValue | null>(null);

interface DialogProps
  extends Omit<React.DialogHTMLAttributes<HTMLDialogElement>, "open"> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  preventClose?: boolean;
  children: React.ReactNode;
}

function Dialog({
  open,
  onOpenChange,
  preventClose = false,
  children,
  className,
  onCancel,
  onClose,
  onClick,
  "aria-labelledby": ariaLabelledBy,
  ...props
}: DialogProps) {
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const defaultTitleId = React.useId();
  const [activeTitleId, setActiveTitleId] = React.useState<string | undefined>(undefined);

  const registerTitleId = React.useCallback((id: string, mounted: boolean) => {
    setActiveTitleId((prev) => {
      if (mounted) return prev === id ? prev : id;
      return prev === id ? undefined : prev;
    });
  }, []);

  const contextValue = React.useMemo(
    () => ({ defaultTitleId, registerTitleId }),
    [defaultTitleId, registerTitleId]
  );

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !dialog.isConnected) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
    } else {
      if (dialog.open) dialog.close();
    }
  }, [open]);

  return (
    <DialogContext.Provider value={contextValue}>
      <dialog
        ref={dialogRef}
        aria-labelledby={ariaLabelledBy ?? activeTitleId}
        className={cn(
          "fixed inset-0 z-50 m-auto max-h-[88dvh] w-[calc(100%-1rem)] sm:w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-xl border border-default bg-surface p-0 text-foreground shadow-xl backdrop:bg-black/55",
          className
        )}
        onCancel={(e) => {
          if (preventClose) e.preventDefault();
          onCancel?.(e);
        }}
        onClose={(e) => {
          if (!preventClose) {
            onOpenChange(false);
          }
          onClose?.(e);
        }}
        onClick={(e) => {
          if (!preventClose && e.target === dialogRef.current) {
            onOpenChange(false);
          }
          onClick?.(e);
        }}
        {...props}
      >
        {open && children}
      </dialog>
    </DialogContext.Provider>
  );
}

function DialogContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6", className)} {...props}>
      {children}
    </div>
  );
}

function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mb-4 flex flex-col space-y-2 pr-10", className)} {...props} />;
}

function DialogTitle({ id, className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  const ctx = React.useContext(DialogContext);
  const fallbackId = React.useId();
  const titleId = id ?? ctx?.defaultTitleId ?? fallbackId;

  const titleRef = React.useCallback(
    (node: HTMLHeadingElement | null) => {
      ctx?.registerTitleId(titleId, Boolean(node));
    },
    [ctx, titleId]
  );

  return <h2 ref={titleRef} id={titleId} className={cn("text-lg font-semibold", className)} {...props} />;
}

function DialogDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-muted-foreground", className)} {...props} />;
}

function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mt-6 flex justify-end gap-2", className)} {...props} />;
}

function DialogClose({
  onClose,
  className,
  disabled,
}: {
  onClose: () => void;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label="Close dialog"
      disabled={disabled}
      onClick={onClose}
      className={cn(
        "absolute right-2.5 top-2.5 flex h-10 w-10 lg:h-8 lg:w-8 items-center justify-center rounded-lg text-muted-foreground opacity-80 ring-offset-background transition-colors hover:bg-hover hover:text-foreground hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-40",
        className
      )}
    >
      <X className="h-4 w-4" />
    </button>
  );
}

export { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose };
