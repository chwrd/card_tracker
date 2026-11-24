"use client";

import * as React from "react";
import {
  SUPPORT_CONFIG,
  FTC_DISCLOSURE_FULL,
  FTC_DISCLOSURE_SHORT,
  STORAGE_KEY_USER_REFERRALS,
  DEFAULT_CARD_REFERRALS,
  hasSupportLink,
  getPrimarySupportLink,
} from "./referral-constants";

export {
  SUPPORT_CONFIG,
  FTC_DISCLOSURE_FULL,
  FTC_DISCLOSURE_SHORT,
  STORAGE_KEY_USER_REFERRALS,
  DEFAULT_CARD_REFERRALS,
  hasSupportLink,
  getPrimarySupportLink,
};

let listeners: Array<() => void> = [];

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

let cachedSnapshot: Record<string, string> | null = null;
let lastRawJson: string | null = null;

function getClientSnapshot(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USER_REFERRALS);
    if (raw === lastRawJson && cachedSnapshot !== null) {
      return cachedSnapshot;
    }
    lastRawJson = raw;
    cachedSnapshot = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    return cachedSnapshot;
  } catch {
    return {};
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
      if (userReferrals[cardId]?.trim()) {
        return userReferrals[cardId].trim();
      }
      // 2. Default/env mapping
      if (DEFAULT_CARD_REFERRALS[cardId]?.trim()) {
        return DEFAULT_CARD_REFERRALS[cardId].trim();
      }
      return undefined;
    },
    [userReferrals]
  );

  const setCardReferralUrl = React.useCallback((cardId: string, url: string) => {
    if (typeof window === "undefined") return;
    try {
      const current = getClientSnapshot();
      const updated = { ...current };
      const trimmed = url.trim();
      if (trimmed) {
        updated[cardId] = trimmed;
      } else {
        delete updated[cardId];
      }
      localStorage.setItem(STORAGE_KEY_USER_REFERRALS, JSON.stringify(updated));
      cachedSnapshot = updated;
      emitChange();
    } catch (e) {
      console.error("Failed to save referral link:", e);
    }
  }, []);

  const removeCardReferralUrl = React.useCallback((cardId: string) => {
    if (typeof window === "undefined") return;
    try {
      const current = getClientSnapshot();
      const updated = { ...current };
      delete updated[cardId];
      localStorage.setItem(STORAGE_KEY_USER_REFERRALS, JSON.stringify(updated));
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
