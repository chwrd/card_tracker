"use client";

import * as React from "react";
import { useHydrated } from "@/lib/hooks/use-hydrated";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallHintMode =
  | "installed"
  | "native-prompt"
  | "ios-safari"
  | "ios-other-browser"
  | "browser-menu";

interface PwaContextValue {
  canInstall: boolean;
  isInstalled: boolean;
  isOnline: boolean;
  installHintMode: InstallHintMode;
  promptInstall: () => Promise<boolean>;
}

const PwaContext = React.createContext<PwaContextValue>({
  canInstall: false,
  isInstalled: false,
  isOnline: true,
  installHintMode: "browser-menu",
  promptInstall: async () => false,
});

export function usePwa() {
  return React.useContext(PwaContext);
}

function subscribeInstalled(callback: () => void) {
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", callback);
  window.addEventListener("appinstalled", callback);
  return () => {
    media.removeEventListener("change", callback);
    window.removeEventListener("appinstalled", callback);
  };
}

function getInstalledSnapshot(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function getInstalledServerSnapshot(): boolean {
  return false;
}

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return navigator.onLine;
}

function getOnlineServerSnapshot(): boolean {
  return true;
}

function detectIosBrowserKind(): "ios-safari" | "ios-other-browser" | null {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isIos) return null;
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/.test(ua);
  const isSafari = !isOtherIosBrowser && /Safari/.test(ua);
  return isSafari ? "ios-safari" : "ios-other-browser";
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const [deferredPrompt, setDeferredPrompt] = React.useState<BeforeInstallPromptEvent | null>(null);
  const [installedViaEvent, setInstalledViaEvent] = React.useState(false);

  const standaloneMode = React.useSyncExternalStore(
    subscribeInstalled,
    getInstalledSnapshot,
    getInstalledServerSnapshot
  );

  const isOnline = React.useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getOnlineServerSnapshot
  );

  React.useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstalledViaEvent(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((registration) => {
          const activateWaiting = (worker: ServiceWorker | null) => {
            if (worker && navigator.serviceWorker.controller) {
              worker.postMessage({ type: "SKIP_WAITING" });
            }
          };

          if (registration.waiting) {
            activateWaiting(registration.waiting);
          }

          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed") {
                activateWaiting(registration.waiting ?? installing);
              }
            });
          });
        })
        .catch((err) => {
          console.warn("Service worker registration failed:", err);
        });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const promptInstall = React.useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const result = await deferredPrompt.userChoice;
    if (result.outcome === "accepted") {
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const isInstalled = standaloneMode || installedViaEvent;
  const installHintMode: InstallHintMode = React.useMemo(() => {
    if (isInstalled) return "installed";
    if (deferredPrompt !== null) return "native-prompt";
    if (hydrated) {
      const iosKind = detectIosBrowserKind();
      if (iosKind) return iosKind;
    }
    return "browser-menu";
  }, [deferredPrompt, hydrated, isInstalled]);

  const contextValue = React.useMemo<PwaContextValue>(
    () => ({
      canInstall: deferredPrompt !== null,
      isInstalled,
      isOnline,
      installHintMode,
      promptInstall,
    }),
    [deferredPrompt, isInstalled, isOnline, installHintMode, promptInstall]
  );

  return (
    <PwaContext.Provider value={contextValue}>
      {children}
    </PwaContext.Provider>
  );
}
