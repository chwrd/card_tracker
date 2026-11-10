"use client";

import * as React from "react";

const emptySubscribe = () => () => {};

/**
 * Returns true on the client after hydration and false during SSR.
 */
export function useHydrated(): boolean {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

