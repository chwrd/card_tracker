"use client";

import * as React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ArrowRight, ExternalLink, HelpCircle } from "lucide-react";
import { TPG_VALUATIONS_URL } from "@/lib/catalog-constants";
import { cn } from "@/lib/utils";

interface TpgValuationHelpProps {
  className?: string;
  align?: "left" | "right";
}

export function TpgValuationHelp({
  className,
  align = "left",
}: TpgValuationHelpProps) {
  const [open, setOpen] = React.useState(false);
  const [coords, setCoords] = React.useState<{ top: number; left: number; width: number } | null>(null);
  const [portalTarget, setPortalTarget] = React.useState<HTMLElement | null>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const popoverRef = React.useRef<HTMLDivElement>(null);

  const updatePosition = React.useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const vv = window.visualViewport;
    const vw = vv?.width ?? window.innerWidth;
    const vh = vv?.height ?? window.innerHeight;
    const offsetTop = vv?.offsetTop ?? 0;
    const offsetLeft = vv?.offsetLeft ?? 0;
    const margin = 12;
    const popoverWidth = Math.min(288, Math.max(200, vw - margin * 2));

    let left = align === "right" ? rect.right - popoverWidth : rect.left;
    left = Math.max(offsetLeft + margin, Math.min(left, offsetLeft + vw - popoverWidth - margin));

    const estimatedHeight = 148;
    const spaceBelow = offsetTop + vh - rect.bottom;
    const top =
      spaceBelow >= estimatedHeight + 12 || rect.top - offsetTop < estimatedHeight + 12
        ? Math.min(rect.bottom + 8, offsetTop + vh - estimatedHeight - margin)
        : Math.max(offsetTop + margin, rect.top - estimatedHeight - 8);

    setCoords({ top, left, width: popoverWidth });
  }, [align]);

  React.useEffect(() => {
    if (!open) return;

    const focusFrame = requestAnimationFrame(() => {
      popoverRef.current?.focus({ preventScroll: true });
    });

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        buttonRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        requestAnimationFrame(() => buttonRef.current?.focus());
      }
    };

    const handleReposition = () => updatePosition();

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("focusin", handleFocusIn, true);
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    window.visualViewport?.addEventListener("resize", handleReposition);
    window.visualViewport?.addEventListener("scroll", handleReposition);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("focusin", handleFocusIn, true);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
      window.visualViewport?.removeEventListener("resize", handleReposition);
      window.visualViewport?.removeEventListener("scroll", handleReposition);
    };
  }, [open, updatePosition]);

  return (
    <span className={cn("relative inline-flex items-center align-middle", className)}>
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!open) {
            const hostDialog = buttonRef.current?.closest("dialog");
            setPortalTarget((hostDialog as HTMLElement | null) ?? document.body);
            updatePosition();
          }
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-label="What is TPG valuation?"
        title="What is TPG valuation?"
        className="relative inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground transition-colors before:absolute before:-inset-3.5 before:content-[''] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>

      {open &&
        coords &&
        portalTarget &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-modal="false"
            aria-label="TPG Valuation Explanation"
            tabIndex={-1}
            style={{ top: coords.top, left: coords.left, width: coords.width }}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[9999] rounded-xl border border-default bg-surface p-3.5 text-left text-xs text-foreground shadow-xl focus-visible:outline-none"
          >
            <div className="font-semibold text-foreground">
              What is TPG Valuation?
            </div>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              The Points Guy (TPG) publishes monthly cents-per-point (¢/pt) benchmarks estimating what each bank currency or airline/hotel program is worth when redeemed for travel.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2">
              <a
                href={TPG_VALUATIONS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 sm:min-h-0 items-center gap-1 font-medium text-emerald hover:underline"
              >
                <span>View TPG Valuations</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              <Link
                href="/optimizer#valuations"
                onClick={() => {
                  setOpen(false);
                  window.dispatchEvent(new CustomEvent("howcard:open-valuations-tab"));
                }}
                className="inline-flex min-h-9 sm:min-h-0 items-center gap-1 font-medium text-foreground hover:text-emerald hover:underline"
              >
                <span>Change valuation</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>,
          portalTarget
        )}
    </span>
  );
}
