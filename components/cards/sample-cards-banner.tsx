"use client";

import * as React from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocalStorageFlag } from "@/lib/hooks/use-local-storage-flag";

const SAMPLE_BANNER_DISMISS_KEY = "howcard_dismiss_sample_banner";

interface SampleCardsBannerProps {
  onRemoveSamples: () => Promise<void>;
}

/**
 * Dismissible notice shown when the 5 sample starter cards are active,
 * offering a one-click removal button and a separate X button to hide the banner.
 */
export function SampleCardsBanner({ onRemoveSamples }: SampleCardsBannerProps) {
  const [isDismissed, setIsDismissed] = useLocalStorageFlag(SAMPLE_BANNER_DISMISS_KEY, false);
  const [isRemoving, setIsRemoving] = React.useState(false);

  if (isDismissed) return null;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-default bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">Sample Cards Loaded:</span>{" "}
        Exploring with the 5 sample cards? Remove them anytime without affecting your own cards.
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isRemoving}
          className="min-h-10 shrink-0 sm:min-h-8"
          onClick={async () => {
            setIsRemoving(true);
            try {
              await onRemoveSamples();
            } finally {
              setIsRemoving(false);
            }
          }}
        >
          {isRemoving ? "Removing..." : "Remove Sample Cards"}
        </Button>
        <button
          type="button"
          onClick={() => setIsDismissed(true)}
          aria-label="Dismiss sample cards notice"
          title="Dismiss"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-8 sm:w-8"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
