"use client";

import * as React from "react";
import { isSafeHttpUrl } from "./input-validation";
import {
  DEFAULT_CARD_REFERRALS,
  STORAGE_KEY_USER_REFERRALS,
  SUPPORT_CONFIG,
  getPrimarySupportLink,
  hasSupportLink,
} from "./referral-constants";

export { hasSupportLink, getPrimarySupportLink };

let listeners: Array<() => void> = [];

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

let cachedSnapshot: Record<string, string> | null = null;
let lastRawJson: string | null = null;

function sanitizeReferralMap(rawValue: unknown): Record<string, string> {
  if (!rawValue || typeof rawValue !== "object" || Array.isArray(rawValue)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawValue as Record<string, unknown>)) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (isSafeHttpUrl(trimmed)) {
      result[key] = trimmed;
    }
  }
  return result;
}

function getClientSnapshot(): Record<string, string> {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USER_REFERRALS);
    if (raw === lastRawJson && cachedSnapshot !== null) {
      return cachedSnapshot;
    }
    lastRawJson = raw;
    cachedSnapshot = raw ? sanitizeReferralMap(JSON.parse(raw)) : {};
    return cachedSnapshot;
  } catch {
    return SERVER_SNAPSHOT;
  }
}

const SERVER_SNAPSHOT: Record<string, string> = {};

function getServerSnapshot(): Record<string, string> {
  return SERVER_SNAPSHOT;
}

function subscribe(callback: () => void): () => void {
  listeners.push(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY_USER_REFERRALS) {
      cachedSnapshot = null;
      callback();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners = listeners.filter((l) => l !== callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

/**
 * React hook to access and manage referral links, with React 19 SSR hydration safety.
 */
export function useReferralLinks() {
  const userReferrals = React.useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const getCardReferralUrl = React.useCallback(
    (cardId: string): string | undefined => {
      // 1. User localStorage override takes priority
      const userUrl = userReferrals[cardId]?.trim();
      if (userUrl && isSafeHttpUrl(userUrl)) {
        return userUrl;
      }
      // 2. Default/env mapping
      const defaultUrl = DEFAULT_CARD_REFERRALS[cardId]?.trim();
      if (defaultUrl && isSafeHttpUrl(defaultUrl)) {
        return defaultUrl;
      }
      return undefined;
    },
    [userReferrals]
  );

  const setCardReferralUrl = React.useCallback(
    (cardId: string, url: string): { ok: boolean; error?: string } => {
      if (typeof window === "undefined") {
        return { ok: false, error: "Storage is unavailable on the server." };
      }
      try {
        const current = getClientSnapshot();
        const updated = { ...current };
        const trimmed = url.trim();
        if (trimmed) {
          if (!isSafeHttpUrl(trimmed)) {
            return { ok: false, error: "Please enter a valid http:// or https:// URL." };
          }
          updated[cardId] = trimmed;
        } else {
          delete updated[cardId];
        }
        const json = JSON.stringify(updated);
        localStorage.setItem(STORAGE_KEY_USER_REFERRALS, json);
        lastRawJson = json;
        cachedSnapshot = updated;
        emitChange();
        return { ok: true };
      } catch (e) {
        const isQuota = e instanceof DOMException && e.name === "QuotaExceededError";
        console.warn("Failed to save referral link:", e);
        return {
          ok: false,
          error: isQuota
            ? "Browser storage quota exceeded."
            : "Failed to save referral link.",
        };
      }
    },
    []
  );

  const removeCardReferralUrl = React.useCallback((cardId: string) => {
    if (typeof window === "undefined") return;
    try {
      const current = getClientSnapshot();
      const updated = { ...current };
      delete updated[cardId];
      const json = JSON.stringify(updated);
      localStorage.setItem(STORAGE_KEY_USER_REFERRALS, json);
      lastRawJson = json;
      cachedSnapshot = updated;
      emitChange();
    } catch (e) {
      console.error("Failed to remove referral link:", e);
    }
  }, []);

  const clearAllReferralLinks = React.useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.removeItem(STORAGE_KEY_USER_REFERRALS);
      lastRawJson = null;
      cachedSnapshot = {};
      emitChange();
    } catch (e) {
      console.error("Failed to clear referral links:", e);
    }
  }, []);

  return {
    userReferrals,
    getCardReferralUrl,
    setCardReferralUrl,
    removeCardReferralUrl,
    clearAllReferralLinks,
    supportConfig: SUPPORT_CONFIG,
    hasSupport: hasSupportLink(),
    primarySupport: getPrimarySupportLink(),
  };
}
