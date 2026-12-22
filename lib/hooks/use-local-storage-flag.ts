"use client";

import * as React from "react";

const memoryFallbackMap = new Map<string, boolean>();
const changeEventName = (key: string) => `howcard-flag:${key}`;

function readStoredFlag(key: string, defaultValue: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === "1" || raw === "true") return true;
    if (raw === "0" || raw === "false") return false;
  } catch {
    const mem = memoryFallbackMap.get(key);
    if (mem !== undefined) return mem;
  }
  return memoryFallbackMap.get(key) ?? defaultValue;
}

function writeStoredFlag(key: string, nextValue: boolean): void {
  memoryFallbackMap.set(key, nextValue);
  try {
    window.localStorage.setItem(key, nextValue ? "1" : "0");
  } catch {
    // Storage unavailable; memory fallback already updated
  }
  try {
    window.dispatchEvent(new Event(changeEventName(key)));
  } catch {
    // Ignore in non-DOM contexts
  }
}

/**
 * SSR-safe boolean flag backed by `localStorage` via `useSyncExternalStore`.
 * Synchronizes across tabs (`storage` event) and within the same tab (custom event).
 */
export function useLocalStorageFlag(
  key: string,
  defaultValue = false,
  serverSnapshot = defaultValue
): [boolean, (value: boolean | ((prev: boolean) => boolean)) => void] {
  const subscribe = React.useCallback(
    (callback: () => void) => {
      const eventName = changeEventName(key);
      const onStorage = (e: StorageEvent) => {
        if (e.key === null || e.key === key) callback();
      };
      window.addEventListener("storage", onStorage);
      window.addEventListener(eventName, callback);
      return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(eventName, callback);
      };
    },
    [key]
  );

  const value = React.useSyncExternalStore(
    subscribe,
    () => readStoredFlag(key, defaultValue),
    () => serverSnapshot
  );

  const setValue = React.useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved =
        typeof next === "function" ? next(readStoredFlag(key, defaultValue)) : next;
      writeStoredFlag(key, resolved);
    },
    [key, defaultValue]
  );

  return [value, setValue];
}
