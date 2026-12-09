"use client";

import * as React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { ArrowRight, ExternalLink, HelpCircle } from "lucide-react";
import { TPG_VALUATIONS_URL } from "@/lib/transfer-catalog";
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
  const [coords, setCoords] = React.useState<{ top: number; left: number } | null>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const popoverRef = React.useRef<HTMLDivElement>(null);

  const updatePosition = React.useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const popoverWidth = 288; // w-72
    const margin = 12;

    let left = align === "right" ? rect.right - popoverWidth : rect.left;
    left = Math.max(margin, Math.min(left, window.innerWidth - popoverWidth - margin));

    const estimatedHeight = 148;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= estimatedHeight + 12 || rect.top < estimatedHeight + 12
        ? rect.bottom + 8
        : rect.top - estimatedHeight - 8;

    setCoords({ top, left });
  }, [align]);

  React.useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        buttonRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    const handleReposition = () => updatePosition();

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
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
            updatePosition();
          }
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-label="What is TPG valuation?"
        title="What is TPG valuation?"
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="TPG Valuation Explanation"
            style={{ top: coords.top, left: coords.left }}
            onClick={(e) => e.stopPropagation()}
            className="fixed z-[9999] w-72 rounded-xl border border-default bg-surface p-3.5 text-left text-xs text-foreground shadow-xl"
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
                className="inline-flex items-center gap-1 font-medium text-emerald hover:underline"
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
                className="inline-flex items-center gap-1 font-medium text-foreground hover:text-emerald hover:underline"
              >
                <span>Change valuation</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </div>,
          document.body
        )}
    </span>
  );
}
