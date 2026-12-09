"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { db } from "@/lib/db";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { useDatabaseContext } from "@/components/providers/database-provider";

export const HAS_VISITED_STORAGE_KEY = "howcard_has_visited";

/**
 * Marks the browser as having visited/entered howcard so first-visit
 * onboarding does not redirect away from `/` on subsequent loads.
 */
export function markHowcardVisited(): void {
  try {
    localStorage.setItem(HAS_VISITED_STORAGE_KEY, "1");
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

/**
 * Checks whether the first-visit marker is already stored.
 */
export function hasVisitedHowcard(): boolean {
  try {
    return localStorage.getItem(HAS_VISITED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Shared launch helpers for `/landing` CTAs so visitors can load the starter
 * wallet or enter the dashboard while persisting the visited flag.
 */
export function useLaunchDashboard(restoreDefaultWalletCards?: () => Promise<void>) {
  const router = useRouter();
  const [isLaunchingStarter, setIsLaunchingStarter] = React.useState(false);

  const launchWithStarterWallet = React.useCallback(async () => {
    if (isLaunchingStarter) return;
    setIsLaunchingStarter(true);
    try {
      if (restoreDefaultWalletCards) {
        await restoreDefaultWalletCards();
      }
      markHowcardVisited();
      router.push("/");
    } finally {
      setIsLaunchingStarter(false);
    }
  }, [isLaunchingStarter, restoreDefaultWalletCards, router]);

  const launchDashboard = React.useCallback(
    (href = "/") => {
      markHowcardVisited();
      router.push(href);
    },
    [router]
  );

  return {
    isLaunchingStarter,
    launchWithStarterWallet,
    launchDashboard,
  };
}

/**
 * Redirects first-time visitors with an empty wallet from `/` to `/landing`.
 * Never interrupts existing users who already have cards in IndexedDB.
 */
export function FirstVisitGate(): null {
  const pathname = usePathname();
  const router = useRouter();
  const isHydrated = useHydrated();
  const { isReady } = useDatabaseContext();

  React.useEffect(() => {
    if (!isHydrated || !isReady || pathname !== "/") return;
    if (hasVisitedHowcard()) return;

    let cancelled = false;
    void (async () => {
      try {
        const count = await db.userCards.count();
        if (cancelled) return;
        if (count === 0) {
          router.replace("/landing");
        } else {
          markHowcardVisited();
        }
      } catch {
        // Ignore transient IndexedDB read errors
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isHydrated, isReady, pathname, router]);

  return null;
}
