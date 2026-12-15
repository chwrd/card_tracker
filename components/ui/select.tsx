"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
}

interface SelectProps
  extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    "onChange" | "value" | "defaultValue"
  > {
  options: SelectOption[];
  placeholder?: string;
  value?: string;
  defaultValue?: string;
  name?: string;
  wrapperClassName?: string;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}

interface PopoverStyle {
  top?: number;
  bottom?: number;
  left: number;
  minWidth: number;
  maxWidth: number;
  maxHeight: number;
}

const Select = React.forwardRef<HTMLButtonElement, SelectProps>(
  (
    {
      className,
      wrapperClassName,
      options,
      placeholder,
      value,
      defaultValue,
      name,
      onChange,
      disabled,
      onKeyDown,
      ...props
    },
    forwardedRef
  ) => {
    const [open, setOpen] = React.useState(false);
    const [highlightedIndex, setHighlightedIndex] = React.useState(-1);
    const [popoverStyle, setPopoverStyle] = React.useState<PopoverStyle | null>(null);
    const [portalTarget, setPortalTarget] = React.useState<HTMLElement | null>(null);
    const listboxId = React.useId();

    const [internalValue, setInternalValue] = React.useState(
      defaultValue ?? (placeholder ? "" : options[0]?.value ?? "")
    );

    const triggerRef = React.useRef<HTMLButtonElement>(null);
    const listboxRef = React.useRef<HTMLDivElement>(null);
    const optionRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
    const typeaheadRef = React.useRef({ query: "", timer: 0 as ReturnType<typeof setTimeout> | 0 });

    React.useImperativeHandle(forwardedRef, () => triggerRef.current as HTMLButtonElement);

    const isControlled = value !== undefined;
    const currentValue = isControlled ? value : internalValue;
    const selectedIndex = options.findIndex((opt) => opt.value === currentValue);
    const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;
    const displayLabel =
      selectedOption?.label ??
      placeholder ??
      (!isControlled ? options[0]?.label : "") ??
      "";

    const isCompactText = typeof className === "string" && /\btext-xs\b/.test(className);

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
      const desiredMaxH = 256;

      const spaceBelow = offsetTop + vh - rect.bottom - margin - gap;
      const spaceAbove = rect.top - offsetTop - margin - gap;
      const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;

      const maxWidth = Math.max(140, vw - margin * 2);
      const minWidth = Math.min(Math.max(rect.width, 180), maxWidth);
      const left = Math.max(
        offsetLeft + margin,
        Math.min(rect.left, offsetLeft + vw - minWidth - margin)
      );

      setPopoverStyle({
        ...(openUpward
          ? {
              bottom: Math.max(0, window.innerHeight - rect.top + gap),
              maxHeight: Math.max(120, Math.min(desiredMaxH, spaceAbove)),
            }
          : {
              top: rect.bottom + gap,
              maxHeight: Math.max(120, Math.min(desiredMaxH, spaceBelow)),
            }),
        left,
        minWidth,
        maxWidth,
      });
    }, []);

    const closeMenu = React.useCallback((restoreFocus: boolean) => {
      setOpen(false);
      if (restoreFocus) {
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    }, []);

    const openMenu = React.useCallback(
      (initialIndex?: number) => {
        if (disabled || options.length === 0) return;
        const hostDialog = triggerRef.current?.closest("dialog");
        setPortalTarget((hostDialog as HTMLElement | null) ?? document.body);
        computePosition();
        setHighlightedIndex(
          initialIndex !== undefined
            ? initialIndex
            : selectedIndex >= 0
              ? selectedIndex
              : 0
        );
        setOpen(true);
      },
      [computePosition, disabled, options.length, selectedIndex]
    );

    const handleSelect = React.useCallback(
      (nextValue: string) => {
        if (!isControlled) {
          setInternalValue(nextValue);
        }
        closeMenu(true);
        if (onChange) {
          onChange({
            target: { value: nextValue, name: name ?? "" },
            currentTarget: { value: nextValue, name: name ?? "" },
          } as React.ChangeEvent<HTMLSelectElement>);
        }
      },
      [closeMenu, isControlled, name, onChange]
    );

    React.useEffect(() => {
      if (!open) return;

      const handlePointerDown = (e: PointerEvent) => {
        const target = e.target as Node;
        if (
          triggerRef.current?.contains(target) ||
          listboxRef.current?.contains(target)
        ) {
          return;
        }
        closeMenu(false);
      };

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          closeMenu(true);
        } else if (e.key === "Tab") {
          closeMenu(false);
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
          setHighlightedIndex((idx) => (idx + 1) % options.length);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setHighlightedIndex((idx) => (idx <= 0 ? options.length - 1 : idx - 1));
        } else if (e.key === "Home") {
          e.preventDefault();
          setHighlightedIndex(0);
        } else if (e.key === "End") {
          e.preventDefault();
          setHighlightedIndex(options.length - 1);
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (highlightedIndex >= 0 && options[highlightedIndex]) {
            handleSelect(options[highlightedIndex].value);
          }
        } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          if (typeaheadRef.current.timer) clearTimeout(typeaheadRef.current.timer);
          typeaheadRef.current.query += e.key.toLowerCase();
          const matchIdx = options.findIndex((o) =>
            o.label.toLowerCase().startsWith(typeaheadRef.current.query)
          );
          if (matchIdx >= 0) setHighlightedIndex(matchIdx);
          typeaheadRef.current.timer = setTimeout(() => {
            typeaheadRef.current.query = "";
          }, 500);
        }
      };

      const handleReposition = (e: Event) => {
        if (
          e.type === "scroll" &&
          e.target instanceof Node &&
          listboxRef.current?.contains(e.target)
        ) {
          return;
        }
        computePosition();
      };

      document.addEventListener("pointerdown", handlePointerDown, true);
      document.addEventListener("keydown", handleKeyDown, true);
      window.addEventListener("resize", handleReposition);
      window.addEventListener("scroll", handleReposition, true);
      window.visualViewport?.addEventListener("resize", handleReposition);
      window.visualViewport?.addEventListener("scroll", handleReposition);

      return () => {
        document.removeEventListener("pointerdown", handlePointerDown, true);
        document.removeEventListener("keydown", handleKeyDown, true);
        window.removeEventListener("resize", handleReposition);
        window.removeEventListener("scroll", handleReposition, true);
        window.visualViewport?.removeEventListener("resize", handleReposition);
        window.visualViewport?.removeEventListener("scroll", handleReposition);
      };
    }, [closeMenu, computePosition, handleSelect, highlightedIndex, open, options]);

    React.useEffect(() => {
      if (!open || highlightedIndex < 0) return;
      optionRefs.current[highlightedIndex]?.scrollIntoView({ block: "nearest" });
    }, [highlightedIndex, open]);

    const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
      onKeyDown?.(e);
      if (e.defaultPrevented || open) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu(
          e.key === "ArrowUp"
            ? Math.max(0, options.length - 1)
            : selectedIndex >= 0
              ? selectedIndex
              : 0
        );
      }
    };

    const activeOptionId =
      open && highlightedIndex >= 0 ? `${listboxId}-opt-${highlightedIndex}` : undefined;

    return (
      <div className={cn("relative", wrapperClassName)}>
        {name && <input type="hidden" name={name} value={currentValue} />}
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          aria-controls={listboxId}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-activedescendant={activeOptionId}
          disabled={disabled}
          onClick={() => (open ? closeMenu(false) : openMenu())}
          onKeyDown={handleTriggerKeyDown}
          className={cn(
            "flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-default bg-surface px-3 py-2 font-sans text-sm text-foreground ring-offset-background transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
            !selectedOption && placeholder && "text-muted-foreground",
            className
          )}
          {...props}
        >
          <span className="flex min-w-0 items-center gap-2 text-left">
            {selectedOption?.icon && <span className="shrink-0">{selectedOption.icon}</span>}
            <span className="truncate">{displayLabel}</span>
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
              ref={listboxRef}
              id={listboxId}
              role="listbox"
              style={{
                position: "fixed",
                top: popoverStyle.top,
                bottom: popoverStyle.bottom,
                left: popoverStyle.left,
                minWidth: popoverStyle.minWidth,
                maxWidth: popoverStyle.maxWidth,
                maxHeight: popoverStyle.maxHeight,
              }}
              className="z-[60] overflow-y-auto overscroll-contain rounded-xl border border-default bg-surface p-1 font-sans shadow-lg"
            >
              {options.map((opt, idx) => {
                const isSelected = opt.value === currentValue;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <button
                    key={opt.value}
                    ref={(el) => {
                      optionRefs.current[idx] = el;
                    }}
                    id={`${listboxId}-opt-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelect(opt.value)}
                    className={cn(
                      "flex min-h-11 sm:min-h-8 w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 sm:py-1.5 text-left font-sans transition-colors focus-visible:outline-none",
                      isCompactText ? "text-xs" : "text-sm",
                      isSelected
                        ? "bg-elevated font-medium text-foreground"
                        : isHighlighted
                          ? "bg-hover text-foreground"
                          : "text-foreground/90 hover:bg-hover"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-foreground" />}
                  </button>
                );
              })}
            </div>,
            portalTarget
          )}
      </div>
    );
  }
);
Select.displayName = "Select";

export { Select };
