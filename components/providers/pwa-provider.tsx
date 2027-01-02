"use client";

import * as React from "react";
import { RefreshCw, X } from "lucide-react";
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
  const [waitingWorker, setWaitingWorker] = React.useState<ServiceWorker | null>(null);
  const [isUpdating, setIsUpdating] = React.useState(false);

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

    let cancelled = false;
    let cleanupSwListeners: (() => void) | undefined;

    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloading = false;

      const handleControllerChange = () => {
        if (!hadController || reloading) return;
        reloading = true;
        window.location.reload();
      };

      navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

      let activeRegistration: ServiceWorkerRegistration | undefined;
      let handleUpdateFound: (() => void) | undefined;

      cleanupSwListeners = () => {
        navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
        if (activeRegistration && handleUpdateFound) {
          activeRegistration.removeEventListener("updatefound", handleUpdateFound);
        }
      };

      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((registration) => {
          if (cancelled) return;
          activeRegistration = registration;

          const promptUpdate = (worker: ServiceWorker | null) => {
            if (!cancelled && worker && navigator.serviceWorker.controller) {
              setWaitingWorker(worker);
              setIsUpdating(false);
            }
          };

          if (registration.waiting) {
            promptUpdate(registration.waiting);
          }

          handleUpdateFound = () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed") {
                promptUpdate(registration.waiting ?? installing);
              }
            });
          };

          registration.addEventListener("updatefound", handleUpdateFound);
        })
        .catch((err) => {
          console.warn("Service worker registration failed:", err);
        });
    }

    return () => {
      cancelled = true;
      cleanupSwListeners?.();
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

  const handleReloadForUpdate = React.useCallback(() => {
    if (!waitingWorker) return;
    setIsUpdating(true);
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  }, [waitingWorker]);

  const handleDismissUpdate = React.useCallback(() => {
    setWaitingWorker(null);
    setIsUpdating(false);
  }, []);

  return (
    <PwaContext.Provider value={contextValue}>
      {children}
      {waitingWorker && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-[max(1rem,env(safe-area-inset-left))] right-[max(1rem,env(safe-area-inset-right))] z-50 flex items-center gap-3 rounded-xl border border-emerald/35 bg-surface px-3.5 py-3 text-foreground shadow-xl transition-all sm:left-[max(1.25rem,env(safe-area-inset-left))] sm:right-auto sm:w-[380px] sm:max-w-[calc(100vw-2.5rem)] lg:bottom-[max(1.25rem,env(safe-area-inset-bottom))]"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald/12 text-emerald">
            <RefreshCw className={isUpdating ? "h-4 w-4 animate-spin" : "h-4 w-4"} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-xs font-semibold leading-snug text-foreground">
              Update available
            </p>
            <p className="text-xs leading-snug text-muted-foreground">
              Reload to get the latest version of howcard.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={isUpdating}
              onClick={handleReloadForUpdate}
              className="inline-flex min-h-10 lg:min-h-8 items-center justify-center rounded-lg border border-default bg-elevated px-2.5 text-xs font-medium text-foreground transition-colors hover:border-emerald/40 hover:text-emerald focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              {isUpdating ? "Reloading…" : "Reload"}
            </button>
            <button
              type="button"
              disabled={isUpdating}
              onClick={handleDismissUpdate}
              className="flex h-11 w-11 lg:h-8 lg:w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              aria-label="Dismiss update notification"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </PwaContext.Provider>
  );
}
