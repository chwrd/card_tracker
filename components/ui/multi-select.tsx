"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MultiSelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
  meta?: string;
}

export interface MultiSelectPreset {
  id: string;
  label: string;
  active: boolean;
  onSelect: () => void;
}

export interface MultiSelectProps {
  options: MultiSelectOption[];
  deselectedIds: Set<string>;
  onToggle: (value: string) => void;
  buttonLabel: string;
  ariaLabel: string;
  leadingIcon?: React.ReactNode;
  presets?: MultiSelectPreset[];
  minWidth?: number;
  className?: string;
}

interface PopoverStyle {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
}

export function MultiSelect({
  options,
  deselectedIds,
  onToggle,
  buttonLabel,
  ariaLabel,
  leadingIcon,
  presets,
  minWidth = 240,
  className,
}: MultiSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [popoverStyle, setPopoverStyle] = React.useState<PopoverStyle | null>(null);
  const [portalTarget, setPortalTarget] = React.useState<HTMLElement | null>(null);
  const listboxId = React.useId();

  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  const computePosition = React.useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const vv = window.visualViewport;
    const vw = vv?.width ?? window.innerWidth;
    const vh = vv?.height ?? window.innerHeight;
    const offsetTop = vv?.offsetTop ?? 0;
    const offsetLeft = vv?.offsetLeft ?? 0;
    const margin = 8;
    const gap = 6;
    const desiredMaxH = 320;

    const spaceBelow = offsetTop + vh - rect.bottom - margin - gap;
    const spaceAbove = rect.top - offsetTop - margin - gap;
    const openUpward = spaceBelow < 240 && spaceAbove > spaceBelow;

    const maxWidth = Math.max(180, vw - margin * 2);
    const width = Math.min(Math.max(rect.width, minWidth), maxWidth);
    const left = Math.max(
      offsetLeft + margin,
      Math.min(rect.left, offsetLeft + vw - width - margin)
    );

    setPopoverStyle({
      ...(openUpward
        ? {
            bottom: Math.max(0, window.innerHeight - rect.top + gap),
            maxHeight: Math.max(150, Math.min(desiredMaxH, spaceAbove)),
          }
        : {
            top: rect.bottom + gap,
            maxHeight: Math.max(150, Math.min(desiredMaxH, spaceBelow)),
          }),
      left,
      width,
    });
  }, [minWidth]);

  const closeMenu = React.useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  const toggleOpen = () => {
    if (open) {
      closeMenu(false);
      return;
    }
    const hostDialog = triggerRef.current?.closest("dialog");
    setPortalTarget((hostDialog as HTMLElement | null) ?? document.body);
    computePosition();
    setOpen(true);
  };

  React.useEffect(() => {
    if (!open) return;

    const focusFrame = requestAnimationFrame(() => {
      const menu = menuRef.current;
      if (!menu) return;
      const firstInteractive = menu.querySelector<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])'
      );
      (firstInteractive ?? menu).focus({ preventScroll: true });
    });

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
      }
    };

    const handleReposition = (e: Event) => {
      if (
        e.type === "scroll" &&
        e.target instanceof Node &&
        menuRef.current?.contains(e.target)
      ) {
        return;
      }
      computePosition();
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("focusin", handleFocusIn, true);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    window.visualViewport?.addEventListener("resize", handleReposition);
    window.visualViewport?.addEventListener("scroll", handleReposition);

    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("focusin", handleFocusIn, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
      window.visualViewport?.removeEventListener("resize", handleReposition);
      window.visualViewport?.removeEventListener("scroll", handleReposition);
    };
  }, [closeMenu, computePosition, open]);

  return (
    <div className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-controls={listboxId}
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={toggleOpen}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-default bg-surface px-3 py-2 font-sans text-sm text-foreground transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <span className="flex min-w-0 items-center gap-2 text-left">
          {leadingIcon && <span className="shrink-0">{leadingIcon}</span>}
          <span className="truncate">{buttonLabel}</span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
        />
      </button>

      {open &&
        popoverStyle &&
        portalTarget &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="dialog"
            aria-modal="false"
            aria-label={ariaLabel}
            tabIndex={-1}
            style={{
              position: "fixed",
              top: popoverStyle.top,
              bottom: popoverStyle.bottom,
              left: popoverStyle.left,
              width: popoverStyle.width,
              maxHeight: popoverStyle.maxHeight,
            }}
            className="z-[60] flex flex-col overflow-hidden rounded-xl border border-default bg-surface p-1.5 font-sans shadow-lg focus-visible:outline-none"
          >
            {presets && presets.length > 0 && (
              <>
                <div className="flex flex-wrap items-center gap-1 p-1">
                  {presets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={preset.onSelect}
                      aria-pressed={preset.active}
                      className={cn(
                        "flex-1 rounded-md border px-2 py-1.5 sm:py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        preset.active
                          ? "border-border-strong bg-elevated font-semibold text-foreground shadow-xs"
                          : "border-transparent text-muted-foreground hover:bg-hover hover:text-foreground"
                      )}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <div className="my-1 border-t border-border" />
              </>
            )}

            <div
              role="group"
              aria-label={ariaLabel}
              className="min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain"
            >
              {options.map((opt) => {
                const checked = !deselectedIds.has(opt.value);
                return (
                  <label
                    key={opt.value}
                    className="flex min-h-11 sm:min-h-8 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-2 sm:py-1.5 text-xs hover:bg-hover"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggle(opt.value)}
                        className="h-4 w-4 sm:h-3.5 sm:w-3.5 shrink-0 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-600 dark:accent-zinc-100"
                      />
                      {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                      <span className="truncate font-medium text-foreground">
                        {opt.label}
                      </span>
                    </span>
                    {opt.meta && (
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {opt.meta}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>,
          portalTarget
        )}
    </div>
  );
}
