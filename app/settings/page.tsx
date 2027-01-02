"use client";

import * as React from "react";
import Link from "next/link";
import {
  useBenefitUsage,
  useCatalogData,
  useDatabaseActions,
  useSyncMetadata,
  useTransferBonuses,
  useValuationsSettings,
  useWalletCards,
} from "@/lib/hooks/use-tracker-data";
import {
  MAX_BACKUP_BYTES,
  summarizeBackupPreview,
  validateBackupPayload,
  type BackupPreviewSummary,
  type ValidatedBackupPayload,
} from "@/lib/backup-validation";
import { useTheme } from "@/components/providers/theme-provider";
import { usePwa } from "@/components/providers/pwa-provider";
import { showToast } from "@/components/providers/database-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, getButtonClasses } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ValuationNumberInput } from "@/components/valuations/valuation-number-input";
import { ValuationScopeToggle } from "@/components/valuations/valuation-scope-toggle";
import { TpgValuationHelp } from "@/components/valuations/tpg-valuation-help";
import { ReferralManagerCard } from "@/components/referral/referral-manager-card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  cn,
  exportFileBlob,
  formatDateTime,
  getTotalCatalogCardCount,
  HIDEABLE_NAV_ROUTES,
  toISODateString,
} from "@/lib/utils";
import { TARGET_CARD_IDS } from "@/lib/catalog-constants";
import { getVisibleCardValuations } from "@/lib/valuations";
import type { ThemeMode } from "@/lib/types";
import {
  Download,
  Upload,
  Sun,
  Moon,
  Monitor,
  Trash2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Bug,
  Clock,
} from "lucide-react";

type StatusAlert = {
  type: "success" | "error";
  text: string;
};

type PendingBackupImport = {
  payload: ValidatedBackupPayload;
  summary: BackupPreviewSummary;
};

function StatusBanner({
  message,
  onDismiss,
  compact = false,
}: {
  message: StatusAlert;
  onDismiss: () => void;
  compact?: boolean;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-center justify-between gap-2 rounded-lg border",
        compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm",
        message.type === "success"
          ? "border-emerald/30 bg-emerald/10 text-emerald-800 dark:text-emerald-200"
          : "border-crimson/30 bg-crimson/10 text-red-700 dark:text-red-300"
      )}
    >
      <span>{message.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="min-h-10 sm:min-h-8 shrink-0 px-2 text-xs underline"
      >
        Dismiss
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const { loading, lastDailySyncAt, nextDailySyncAt } = useSyncMetadata();
  const {
    allCardsWithDetails,
    transferPartners,
    transferEcosystems,
  } = useCatalogData();
  const { walletCards, activeWalletCards, walletByCardId } = useWalletCards();
  const { benefits } = useBenefitUsage();
  const { activeBonuses, expiredBonuses } = useTransferBonuses();
  const {
    pointValuations,
    programValuations,
    visibleCardValuations,
    hideGlobalEntryCredits,
    creditRecoveryPeriod,
    hiddenNavRoutes,
    hideThemeToggle,
    hideReportIssue,
  } = useValuationsSettings();
  const {
    updateCardValuation,
    resetPointValuations,
    setHideGlobalEntryCredits,
    setCreditRecoveryPeriod,
    setHiddenNavRoutes,
    setHideThemeToggle,
    setHideReportIssue,
    exportDatabaseBackup,
    importDatabaseBackup,
    resetAllData,
    restoreDefaultWalletCards,
    removeStarterWalletCards,
  } = useDatabaseActions();

  const { theme, setTheme } = useTheme();
  const { canInstall, isInstalled, installHintMode, promptInstall } = usePwa();

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = React.useState<StatusAlert | null>(null);

  const [pendingImport, setPendingImport] = React.useState<PendingBackupImport | null>(null);
  const [importError, setImportError] = React.useState<string | null>(null);
  const [isImporting, setIsImporting] = React.useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = React.useState(false);
  const [isResetting, setIsResetting] = React.useState(false);
  const [isRestoringDefaults, setIsRestoringDefaults] = React.useState(false);
  const [isRemovingSamples, setIsRemovingSamples] = React.useState(false);
  const [sampleMessage, setSampleMessage] = React.useState<StatusAlert | null>(null);
  const [valuationScope, setValuationScope] = React.useState<"wallet" | "all">("wallet");
  const [resetError, setResetError] = React.useState<string | null>(null);
  const [dangerMessage, setDangerMessage] = React.useState<StatusAlert | null>(null);

  const hasAllDefaultFive = React.useMemo(
    () => TARGET_CARD_IDS.every((id) => walletByCardId.has(id)),
    [walletByCardId]
  );

  const hasAnyStarterCard = React.useMemo(
    () => TARGET_CARD_IDS.some((id) => walletByCardId.has(id)),
    [walletByCardId]
  );

  const visibleBenefitsCount = benefits.length;

  const visibleEarnRatesCount = React.useMemo(
    () => allCardsWithDetails.reduce((sum, c) => sum + c.earnRates.length, 0),
    [allCardsWithDetails]
  );

  const visibleBonusesCount = activeBonuses.length + expiredBonuses.length;

  const walletCardValuations = React.useMemo(() => {
    if (activeWalletCards.length === 0) return [];
    return getVisibleCardValuations(
      activeWalletCards.map((entry) => entry.card),
      {
        pointValuations,
        programValuations,
        transferPartners,
        transferEcosystems,
      }
    );
  }, [
    activeWalletCards,
    pointValuations,
    programValuations,
    transferPartners,
    transferEcosystems,
  ]);

  const settingsCardValuations =
    valuationScope === "wallet" ? walletCardValuations : visibleCardValuations;

  // Hidden: custom cards management
  // const customCards = React.useMemo(() => cards.filter((c) => c.isCustom), [cards]);

  const handleExport = async () => {
    try {
      const backup = await exportDatabaseBackup({ format: "delta" });
      const json = JSON.stringify(backup, null, 2);
      const outcome = await exportFileBlob(
        json,
        `howcard-backup-${toISODateString(new Date())}.json`,
        "application/json"
      );
      if (outcome === "cancelled") return;
      const sizeKb = Math.max(1, Math.round(new Blob([json]).size / 1024));
      setImportError(null);
      setStatusMessage(null);
      showToast({
        type: "success",
        message: `Exported compact backup JSON (${sizeKb} KB).`,
      });
    } catch {
      setStatusMessage({ type: "error", text: "Failed to export backup." });
    }
  };

  const handleExportFull = async () => {
    try {
      const backup = await exportDatabaseBackup({ format: "full" });
      const json = JSON.stringify(backup, null, 2);
      const outcome = await exportFileBlob(
        json,
        `howcard-full-backup-${toISODateString(new Date())}.json`,
        "application/json"
      );
      if (outcome === "cancelled") return;
      const sizeKb = Math.max(1, Math.round(new Blob([json]).size / 1024));
      setImportError(null);
      setStatusMessage(null);
      showToast({
        type: "success",
        message: `Exported full snapshot JSON (${sizeKb} KB).`,
      });
    } catch {
      setStatusMessage({ type: "error", text: "Failed to export full snapshot." });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      const msg = "Backup file is too large (maximum 10 MB).";
      setPendingImport(null);
      setImportError(msg);
      setStatusMessage({ type: "error", text: msg });
      e.target.value = "";
      return;
    }
    try {
      const text = await file.text();
      const validation = validateBackupPayload(text);
      if (!validation.valid) {
        setPendingImport(null);
        setImportError(validation.error);
        setStatusMessage({
          type: "error",
          text: validation.error,
        });
        return;
      }
      const knownCatalogCardIds = new Set(allCardsWithDetails.map((c) => c.id));
      const summary = summarizeBackupPreview(
        validation.payload,
        validation.warnings,
        knownCatalogCardIds
      );
      setImportError(null);
      setStatusMessage(null);
      setPendingImport({ payload: validation.payload, summary });
    } catch {
      const msg = "Could not read backup file.";
      setPendingImport(null);
      setImportError(msg);
      setStatusMessage({ type: "error", text: msg });
    } finally {
      e.target.value = "";
    }
  };

  const confirmImport = async (mode: "merge" | "replace") => {
    if (!pendingImport || isImporting) return;
    setIsImporting(true);
    try {
      await importDatabaseBackup(pendingImport.payload, mode);
      setPendingImport(null);
      setImportError(null);
      setStatusMessage(null);
      showToast({
        type: "success",
        message: `Backup ${mode === "replace" ? "restored" : "merged"} successfully.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Failed to import backup into IndexedDB.";
      setImportError(msg);
      setStatusMessage({ type: "error", text: msg });
    } finally {
      setIsImporting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6" aria-hidden="true">
        <div className="space-y-2">
          <div className="h-8 w-36 animate-pulse rounded-lg bg-muted" />
          <div className="h-4 w-96 max-w-full animate-pulse rounded bg-muted" />
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="h-44 animate-pulse rounded-xl bg-muted" />
          <div className="h-44 animate-pulse rounded-xl bg-muted" />
        </div>
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
        <div className="h-56 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3 sm:items-center">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Settings</h1>
          <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
            Manage theme preferences, card database, JSON backup &amp; restore, and offline PWA mode.
          </p>
        </div>
        <a
          href="https://github.com/chwrd/card_tracker/issues"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Report Issue on GitHub"
          className={getButtonClasses({
            variant: "default",
            size: "sm",
            className: "min-h-10 shrink-0 whitespace-nowrap sm:min-h-9",
          })}
        >
          <Bug className="h-4 w-4" />
          <span>Report Issue</span>
        </a>
      </div>

      {statusMessage && (
        <StatusBanner message={statusMessage} onDismiss={() => setStatusMessage(null)} />
      )}

      {/* Help & Guide */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-elevated text-foreground">
              <BookOpen className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">How to Use &amp; About</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Quick start guide, feature directory, privacy details, and credit tracking tips.
              </p>
            </div>
          </div>
          <Link
            href="/about"
            className={getButtonClasses({
              variant: "outline",
              size: "sm",
              className: "min-h-10 w-full shrink-0 sm:min-h-9 sm:w-auto",
            })}
          >
            <span>Open Guide</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardContent>
      </Card>

      {/* Appearance & PWA */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Appearance</CardTitle>
            <CardDescription>
              Switch between light, dark, or automatic system theme.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { mode: "light", label: "Light", icon: Sun },
                  { mode: "dark", label: "Dark", icon: Moon },
                  { mode: "system", label: "System", icon: Monitor },
                ] as { mode: ThemeMode; label: string; icon: React.ElementType }[]
              ).map(({ mode, label, icon: Icon }) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={theme === mode}
                  onClick={() => setTheme(mode)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 rounded-lg border p-3 text-xs font-medium transition-colors",
                    theme === mode
                      ? "border-border-strong bg-elevated text-foreground font-semibold shadow-xs ring-1 ring-border-strong"
                      : "border-border hover:bg-muted"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Offline &amp; Installable App (PWA)</CardTitle>
            <CardDescription>
              All data lives locally in your browser&apos;s IndexedDB — no servers or accounts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2.5 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span>Local IndexedDB Storage</span>
              </div>
              <Badge variant="success">Active</Badge>
            </div>

            {isInstalled ? (
              <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400">
                <Smartphone className="h-4 w-4" />
                <span>Installed as standalone app</span>
              </div>
            ) : canInstall ? (
              <Button onClick={promptInstall} className="w-full" size="sm">
                <Smartphone className="h-4 w-4" />
                Install howcard App
              </Button>
            ) : installHintMode === "ios-safari" ? (
              <p className="text-xs text-muted-foreground">
                On iPhone or iPad Safari, tap the <strong>Share</strong> button, then choose{" "}
                <strong>Add to Home Screen</strong> to install howcard offline.
              </p>
            ) : installHintMode === "ios-other-browser" ? (
              <p className="text-xs text-muted-foreground">
                To install on iOS, open howcard in <strong>Safari</strong>, tap{" "}
                <strong>Share</strong>, and choose <strong>Add to Home Screen</strong>.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Tip: In Chrome/Edge/Safari, use your browser&apos;s &ldquo;Install App&rdquo; or
                &ldquo;Add to Home Screen&rdquo; menu to install howcard offline.
              </p>
            )}

            <p className="rounded-md border border-border/70 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              <strong>Saved on this browser only — no cross-device sync.</strong> Use JSON Backup
              below to move your wallet to another device.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Options */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Options</CardTitle>
          <CardDescription>
            Customize credit tracking and display preferences. No saved data is changed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <label
            htmlFor="credit-recovery-calendar-year"
            className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted/40"
          >
            <input
              id="credit-recovery-calendar-year"
              type="checkbox"
              checked={creditRecoveryPeriod === "calendar"}
              onChange={async (e) => {
                const next = e.target.checked ? "calendar" : "cardmember";
                try {
                  await setCreditRecoveryPeriod(next);
                  setStatusMessage(null);
                  showToast({
                    type: "success",
                    message:
                      next === "calendar"
                        ? "Fee recovery bars now reset on Jan 1 (calendar year)."
                        : "Fee recovery bars now reset on each card's renewal date.",
                  });
                } catch {
                  setStatusMessage({
                    type: "error",
                    text: "Failed to save fee recovery reset preference.",
                  });
                }
              }}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-emerald"
            />
            <div className="min-w-0">
              <div className="text-sm font-medium text-foreground">
                Reset fee recovery bars on Jan 1 (not recommended)
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Defaults to each card&apos;s renewal date. Issuer credit reset schedules stay unchanged.
              </p>
            </div>
          </label>

          <label
            htmlFor="hide-global-entry-credits"
            className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted/40"
          >
            <input
              id="hide-global-entry-credits"
              type="checkbox"
              checked={hideGlobalEntryCredits}
              onChange={async (e) => {
                const next = e.target.checked;
                try {
                  await setHideGlobalEntryCredits(next);
                  setStatusMessage(null);
                  showToast({
                    type: "success",
                    message: next
                      ? "Global Entry / TSA PreCheck credits are now hidden."
                      : "Global Entry / TSA PreCheck credits are now visible.",
                  });
                } catch {
                  setStatusMessage({
                    type: "error",
                    text: "Failed to save option preference.",
                  });
                }
              }}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-emerald"
            />
            <div className="min-w-0">
              <div className="text-sm font-medium text-foreground">
                Hide Global Entry / TSA PreCheck credits
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Moves Global Entry, TSA PreCheck, NEXUS, and SENTRI credits to each card&apos;s Hidden Credits section and excludes them from totals and exports.
              </p>
            </div>
          </label>
        </CardContent>
      </Card>

      {/* Display */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Display</CardTitle>
          <CardDescription>
            Choose which pages appear in navigation. Hidden pages stay accessible by URL.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {HIDEABLE_NAV_ROUTES.filter((r) => r.href !== "/support").map((route) => {
              const isVisible = !hiddenNavRoutes.includes(route.href);
              const inputId = `show-nav-${route.href.replace(/\W+/g, "-")}`;
              return (
                <label
                  key={route.href}
                  htmlFor={inputId}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border px-3 py-2.5 text-sm transition-colors hover:bg-muted/40"
                >
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={isVisible}
                    aria-label={`Show ${route.label} in navigation`}
                    onChange={async (e) => {
                      const next = e.target.checked
                        ? hiddenNavRoutes.filter((href) => href !== route.href)
                        : [...hiddenNavRoutes, route.href];
                      try {
                        await setHiddenNavRoutes(next);
                        setStatusMessage(null);
                      } catch {
                        setStatusMessage({
                          type: "error",
                          text: "Failed to save navigation display preference.",
                        });
                      }
                    }}
                    className="h-4 w-4 shrink-0 rounded border-border accent-emerald"
                  />
                  <span className="min-w-0 truncate font-medium text-foreground">
                    {route.label}
                  </span>
                </label>
              );
            })}
            <label
              htmlFor="show-nav-theme-toggle"
              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border px-3 py-2.5 text-sm transition-colors hover:bg-muted/40"
            >
              <input
                id="show-nav-theme-toggle"
                type="checkbox"
                checked={!hideThemeToggle}
                aria-label="Show Theme Selector in navigation"
                onChange={async (e) => {
                  const nextHide = !e.target.checked;
                  try {
                    await setHideThemeToggle(nextHide);
                    setStatusMessage(null);
                  } catch {
                    setStatusMessage({
                      type: "error",
                      text: "Failed to save navigation display preference.",
                    });
                  }
                }}
                className="h-4 w-4 shrink-0 rounded border-border accent-emerald"
              />
              <span className="min-w-0 truncate font-medium text-foreground">
                Theme Selector
              </span>
            </label>
            <label
              htmlFor="show-nav-report-issue"
              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border px-3 py-2.5 text-sm transition-colors hover:bg-muted/40"
            >
              <input
                id="show-nav-report-issue"
                type="checkbox"
                checked={!hideReportIssue}
                aria-label="Show Report Issue in navigation"
                onChange={async (e) => {
                  const nextHide = !e.target.checked;
                  try {
                    await setHideReportIssue(nextHide);
                    setStatusMessage(null);
                  } catch {
                    setStatusMessage({
                      type: "error",
                      text: "Failed to save navigation display preference.",
                    });
                  }
                }}
                className="h-4 w-4 shrink-0 rounded border-border accent-emerald"
              />
              <span className="min-w-0 truncate font-medium text-foreground">
                Report Issue
              </span>
            </label>
            <label
              htmlFor="show-nav--support"
              className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border px-3 py-2.5 text-sm transition-colors hover:bg-muted/40"
            >
              <input
                id="show-nav--support"
                type="checkbox"
                checked={!hiddenNavRoutes.includes("/support")}
                aria-label="Show Support howcard in navigation"
                onChange={async (e) => {
                  const next = e.target.checked
                    ? hiddenNavRoutes.filter((href) => href !== "/support")
                    : [...hiddenNavRoutes, "/support" as const];
                  try {
                    await setHiddenNavRoutes(next);
                    setStatusMessage(null);
                  } catch {
                    setStatusMessage({
                      type: "error",
                      text: "Failed to save navigation display preference.",
                    });
                  }
                }}
                className="h-4 w-4 shrink-0 rounded border-border accent-emerald"
              />
              <span className="min-w-0 truncate font-medium text-foreground">
                Support howcard
              </span>
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Default Point Valuations */}
      <Card>
        <CardHeader className="flex flex-col items-start gap-3 md:flex-row md:items-center md:justify-between lg:flex-col lg:items-start xl:flex-row xl:items-center">
          <div>
            <CardTitle className="text-base">Point Valuations</CardTitle>
            <CardDescription>
              TPG valuation{" "}
              <TpgValuationHelp className="mx-0.5" /> defaults (with custom overrides) used in the Spend Optimizer to compute effective return %.
            </CardDescription>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
            <ValuationScopeToggle
              scope={valuationScope}
              onScopeChange={setValuationScope}
              walletCount={walletCardValuations.length}
              allCount={visibleCardValuations.length}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full shrink-0 sm:w-auto"
              onClick={async () => {
                try {
                  await resetPointValuations();
                  setStatusMessage(null);
                  showToast({
                    type: "success",
                    message: "Point valuations reset to TPG defaults.",
                  });
                } catch {
                  setStatusMessage({ type: "error", text: "Failed to reset point valuations." });
                }
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset Defaults
            </Button>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
          {settingsCardValuations.length === 0 ? (
            <p className="col-span-full text-xs text-muted-foreground">
              {valuationScope === "wallet" && visibleCardValuations.length > 0
                ? "Add cards to your wallet to customize their point valuations here, or switch to All."
                : allCardsWithDetails.length === 0
                  ? "No cards in local database yet. Try 5 Sample Cards below or browse the catalog."
                  : "Point valuations are currently cleared locally. Click Reset Defaults to restore."}
            </p>
          ) : (
            settingsCardValuations.map((v) => (
              <div
                key={v.key}
                className="flex items-center justify-between gap-2 rounded-lg border border-default px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 truncate text-sm font-medium">
                    <span className="truncate">{v.label}</span>
                    {v.isCustomized && (
                      <span className="shrink-0 rounded bg-elevated px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                        Custom
                      </span>
                    )}
                  </div>
                  {v.tpgValuationCpp != null && (
                    <div className="text-[11px] text-muted-foreground tabular-nums">
                      TPG Dec 2026: {v.tpgValuationCpp}¢/pt
                    </div>
                  )}
                </div>
                <div className="shrink-0">
                  <ValuationNumberInput
                    value={v.centsPerPoint}
                    ariaLabel={`${v.label} valuation in cents per point`}
                    className="h-10 sm:h-8 w-24 text-right text-base sm:text-sm"
                    onValueChange={(nextValue) => void updateCardValuation(v, nextValue)}
                  />
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Import / Export JSON */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Backup &amp; Restore (JSON)</CardTitle>
          <CardDescription>
            Export a compact delta backup of your wallet, valuations, settings, and customized
            cards/benefits/bonuses (~5–20 KB), or save a full catalog snapshot. Restoring supports
            both v4 delta and legacy v3 full backups.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <div className="rounded-lg border border-border p-3">
              <div className="text-xs text-muted-foreground">Catalog Cards</div>
              <div className="text-xl font-bold tabular-nums">{getTotalCatalogCardCount(allCardsWithDetails)}</div>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-xs text-muted-foreground">In Your Wallet</div>
              <div className="text-xl font-bold tabular-nums">{walletCards.length}</div>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-xs text-muted-foreground">Benefits / Earn Rates</div>
              <div className="text-xl font-bold tabular-nums">
                {visibleBenefitsCount} / {visibleEarnRatesCount}
              </div>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-xs text-muted-foreground">Partners / Bonuses</div>
              <div className="text-xl font-bold tabular-nums">
                {transferPartners.length} / {visibleBonusesCount}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={handleExport} className="w-full sm:w-auto">
              <Download className="h-4 w-4" />
              Export Backup JSON
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleExportFull}
              className="w-full sm:w-auto"
            >
              <Download className="h-4 w-4" />
              Export Full Snapshot
            </Button>

            <input
              ref={fileInputRef}
              type="file"
              aria-label="Import backup JSON file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setImportError(null);
                fileInputRef.current?.click();
              }}
              className="w-full sm:w-auto"
            >
              <Upload className="h-4 w-4" />
              Import Backup JSON
            </Button>
          </div>
          {importError && (
            <StatusBanner
              message={{ type: "error", text: importError }}
              onDismiss={() => setImportError(null)}
              compact
            />
          )}
        </CardContent>
      </Card>

      {/* Automatic Daily Server Sync */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-4 w-4 text-emerald-500" />
            Automatic Daily Server Sync
          </CardTitle>
          <CardDescription>
            The server automatically pulls catalog &amp; transfer bonus updates once every 24 hours and
            caches them locally. No direct API requests are triggered from the website.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 text-sm">
            <div className="rounded-lg border border-border p-3">
              <div className="text-xs text-muted-foreground">Last Server Sync</div>
              <div className="mt-0.5 font-semibold">
                {lastDailySyncAt ? formatDateTime(lastDailySyncAt) : "Pending initial server sync"}
              </div>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-xs text-muted-foreground">Next Scheduled Update</div>
              <div className="mt-0.5 font-semibold">
                {nextDailySyncAt ? formatDateTime(nextDailySyncAt) : "Every 24 hours"}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Hidden: Card Database Maintenance & Custom Cards (non-target cards hidden) */}

      {/* Sample Cards (Demo Mode) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-emerald-500" />
            Sample Cards (Demo Mode)
          </CardTitle>
          <CardDescription>
            Load 5 popular sample cards to explore credits, break-even charts, and optimizer tools, or remove those sample cards anytime without affecting your own cards.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {(walletCards.length === 0 || !hasAllDefaultFive) && (
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                disabled={isRestoringDefaults || isRemovingSamples || isResetting}
                onClick={async () => {
                  setIsRestoringDefaults(true);
                  try {
                    await restoreDefaultWalletCards();
                    setStatusMessage(null);
                    setSampleMessage(null);
                    showToast({
                      type: "success",
                      message: "5 sample cards have been added to your wallet.",
                    });
                  } catch (err) {
                    console.error("Failed to load sample cards:", err);
                    const errorMsg =
                      err instanceof Error && err.message
                        ? `Failed to load sample cards: ${err.message}`
                        : "Failed to load sample cards.";
                    setStatusMessage({ type: "error", text: errorMsg });
                    setSampleMessage({ type: "error", text: errorMsg });
                  } finally {
                    setIsRestoringDefaults(false);
                  }
                }}
              >
                <RotateCcw className="h-4 w-4" />
                {isRestoringDefaults ? "Loading..." : "Try 5 Sample Cards"}
              </Button>
            )}

            {hasAnyStarterCard && (
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                disabled={isRemovingSamples || isRestoringDefaults || isResetting}
                onClick={async () => {
                  setIsRemovingSamples(true);
                  try {
                    await removeStarterWalletCards();
                    setStatusMessage(null);
                    setSampleMessage(null);
                    showToast({
                      type: "success",
                      message: "Sample cards removed from your wallet.",
                    });
                  } catch (err) {
                    console.error("Failed to remove sample cards:", err);
                    const errorMsg =
                      err instanceof Error && err.message
                        ? `Failed to remove sample cards: ${err.message}`
                        : "Failed to remove sample cards.";
                    setStatusMessage({ type: "error", text: errorMsg });
                    setSampleMessage({ type: "error", text: errorMsg });
                  } finally {
                    setIsRemovingSamples(false);
                  }
                }}
              >
                <Trash2 className="h-4 w-4" />
                {isRemovingSamples ? "Removing..." : "Remove Sample Cards"}
              </Button>
            )}
          </div>
          {sampleMessage && (
            <StatusBanner
              message={sampleMessage}
              onDismiss={() => setSampleMessage(null)}
              compact
            />
          )}
        </CardContent>
      </Card>

      {/* Creator Support */}
      <ReferralManagerCard />

      {/* Danger Zone */}
      <Card className="border-crimson/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-crimson">
            <AlertTriangle className="h-4 w-4" />
            Danger Zone
          </CardTitle>
          <CardDescription>
            Remove all local cards, wallet cards, benefit usage logs, and custom settings from
            IndexedDB. Default catalog will be restored with no cards added to your wallet.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="destructive"
              className="w-full sm:w-auto bg-crimson/12 border-crimson/30 text-red-700 dark:text-red-300 hover:bg-crimson hover:text-white dark:hover:bg-red-700"
              disabled={isResetting || isRestoringDefaults || isRemovingSamples}
              onClick={() => {
                setResetError(null);
                setResetConfirmOpen(true);
              }}
            >
              <Trash2 className="h-4 w-4" />
              Reset All Local Data
            </Button>
          </div>
          {dangerMessage && (
            <StatusBanner
              message={dangerMessage}
              onDismiss={() => setDangerMessage(null)}
              compact
            />
          )}
        </CardContent>
      </Card>

      {/* Import Preview Modal */}
      <Dialog
        open={pendingImport !== null}
        preventClose={isImporting}
        onOpenChange={(open) => {
          if (!open && !isImporting) {
            setPendingImport(null);
          }
        }}
      >
        <DialogContent className="relative">
          <DialogClose
            disabled={isImporting}
            onClose={() => {
              if (!isImporting) {
                setPendingImport(null);
              }
            }}
          />
          <DialogHeader>
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle>Import Backup JSON</DialogTitle>
              {pendingImport && (
                <>
                  <Badge variant="outline" className="tabular-nums">
                    Schema v{pendingImport.summary.schemaVersion}
                  </Badge>
                  <Badge variant="secondary">
                    {pendingImport.summary.format === "delta" ? "Delta Backup" : "Full Snapshot"}
                  </Badge>
                </>
              )}
            </div>
            <DialogDescription>
              Backup exported on{" "}
              {pendingImport?.summary.exportedAt
                ? formatDateTime(pendingImport.summary.exportedAt)
                : "unknown date"}
            </DialogDescription>
          </DialogHeader>
          {pendingImport && (
            <div className="space-y-3">
              <p className="text-sm text-foreground tabular-nums">
                Will import{" "}
                <strong>{pendingImport.summary.cardsCount}</strong> cards,{" "}
                <strong>{pendingImport.summary.walletCardsCount}</strong> wallet cards,{" "}
                <strong>{pendingImport.summary.benefitLogsCount}</strong> credit logs,{" "}
                <strong>{pendingImport.summary.customValuationsCount}</strong> custom valuations, and{" "}
                <strong>{pendingImport.summary.bonusesCount}</strong> transfer bonuses.
              </p>
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/60 p-3 text-sm tabular-nums">
                <div>Cards: {pendingImport.summary.cardsCount}</div>
                <div>
                  Wallet Cards: {pendingImport.summary.walletCardsCount}
                  {pendingImport.summary.hiddenCardsCount > 0 && (
                    <span className="ml-1 text-muted-foreground">
                      ({pendingImport.summary.hiddenCardsCount} hidden)
                    </span>
                  )}
                </div>
                <div>Credit Logs: {pendingImport.summary.benefitLogsCount}</div>
                <div>Custom Valuations: {pendingImport.summary.customValuationsCount}</div>
                <div>
                  Benefits: {pendingImport.summary.benefitsCount}
                  {pendingImport.summary.hiddenBenefitsCount > 0 && (
                    <span className="ml-1 text-muted-foreground">
                      ({pendingImport.summary.hiddenBenefitsCount} hidden)
                    </span>
                  )}
                </div>
                <div>Transfer Bonuses: {pendingImport.summary.bonusesCount}</div>
                <div>Transfer Partners: {pendingImport.summary.partnersCount}</div>
                {pendingImport.summary.deletedCount > 0 && (
                  <div>Deleted Defaults: {pendingImport.summary.deletedCount}</div>
                )}
              </div>
              {pendingImport.summary.warnings.length > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                  <div className="mb-1 flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>Validation Notices</span>
                  </div>
                  <ul className="list-disc space-y-1 pl-4">
                    {pendingImport.summary.warnings.map((warning, idx) => (
                      <li key={idx}>{warning}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Choose <strong>Merge</strong> to add/update records from the backup alongside current data,
            or <strong>Replace All</strong> to wipe current data and restore strictly from the backup.
          </p>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={isImporting}
              onClick={() => setPendingImport(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={isImporting}
              onClick={() => confirmImport("merge")}
            >
              {isImporting ? "Importing..." : "Merge"}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="w-full sm:w-auto"
              disabled={isImporting}
              onClick={() => confirmImport("replace")}
            >
              {isImporting ? "Importing..." : "Replace All"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Confirmation Modal */}
      <Dialog
        open={resetConfirmOpen}
        preventClose={isResetting}
        onOpenChange={(open) => {
          if (!isResetting) {
            setResetConfirmOpen(open);
            if (!open) setResetError(null);
          }
        }}
      >
        <DialogContent className="relative">
          <DialogClose
            disabled={isResetting}
            onClose={() => {
              if (!isResetting) {
                setResetConfirmOpen(false);
                setResetError(null);
              }
            }}
          />
          <DialogHeader>
            <DialogTitle>Reset All Data?</DialogTitle>
            <DialogDescription>
              This removes all custom cards, wallet cards, benefit usage logs, custom valuations, and
              transfer bonuses from your browser&apos;s IndexedDB. Default catalog will be restored with
              no cards added to your wallet.
            </DialogDescription>
          </DialogHeader>
          {resetError && (
            <div className="mt-2 rounded-lg border border-crimson/30 bg-crimson/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {resetError}
            </div>
          )}
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={isResetting}
              onClick={() => {
                setResetConfirmOpen(false);
                setResetError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="w-full sm:w-auto"
              disabled={isResetting}
              onClick={async () => {
                setIsResetting(true);
                setResetError(null);
                try {
                  await resetAllData();
                  setResetConfirmOpen(false);
                  setStatusMessage(null);
                  setDangerMessage(null);
                  showToast({
                    type: "success",
                    message:
                      "All local data has been reset to defaults (empty wallet). You can browse the catalog or load starter cards anytime.",
                  });
                } catch (err) {
                  console.error("Failed to reset local data:", err);
                  const errorMsg =
                    err instanceof Error && err.message
                      ? `Failed to reset local data: ${err.message}`
                      : "Failed to reset local data. Please close any other open tabs and try again.";
                  setResetError(errorMsg);
                  setDangerMessage({ type: "error", text: errorMsg });
                } finally {
                  setIsResetting(false);
                }
              }}
            >
              {isResetting ? "Resetting..." : "Yes, Reset Everything"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

