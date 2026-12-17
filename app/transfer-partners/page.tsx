"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  useCatalogData,
  useSyncMetadata,
  useTransferBonuses,
  useWalletCards,
} from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { loadTransferCatalog } from "@/lib/data-loaders";
import { Badge } from "@/components/ui/badge";
import { DynamicTabErrorBoundary } from "@/components/ui/dynamic-tab-error-boundary";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CreditCard as CreditCardIcon, Globe, Sparkles } from "lucide-react";

export type TransferPageViewMode = "bonuses" | "wallet_cards" | "all_ecosystems";
export type MatrixViewMode = "wallet_cards" | "all_ecosystems";

type TransferCatalogModule = typeof import("@/lib/transfer-catalog");

function TabPanelSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-4">
      <div className="h-14 animate-pulse rounded-xl border border-default bg-surface" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3">
        <div className="h-52 animate-pulse rounded-xl border border-default bg-surface" />
        <div className="h-52 animate-pulse rounded-xl border border-default bg-surface" />
        <div className="hidden h-52 animate-pulse rounded-xl border border-default bg-surface xl:block" />
      </div>
    </div>
  );
}

function TransferPartnersPageSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-6">
      {/* Header skeleton */}
      <div className="space-y-2">
        <div className="h-8 w-56 animate-pulse rounded-lg bg-muted sm:h-9" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded-md bg-muted/70" />
      </div>

      {/* Tabs bar skeleton */}
      <div className="inline-flex h-11 w-full max-w-md items-center gap-1.5 rounded-lg border border-default bg-subtle p-1">
        <div className="h-8 flex-1 animate-pulse rounded-md bg-elevated" />
        <div className="h-8 flex-1 animate-pulse rounded-md bg-muted/60" />
        <div className="h-8 flex-1 animate-pulse rounded-md bg-muted/60" />
      </div>

      {/* Content skeleton */}
      <TabPanelSkeleton />
    </div>
  );
}

const BonusesTab = dynamic(
  () => import("@/components/transfers/bonuses-tab").then((m) => m.BonusesTab),
  { loading: () => <TabPanelSkeleton /> }
);

const MatrixTab = dynamic(
  () => import("@/components/transfers/matrix-tab").then((m) => m.MatrixTab),
  { loading: () => <TabPanelSkeleton /> }
);

const EcosystemsTab = dynamic(
  () => import("@/components/transfers/ecosystems-tab").then((m) => m.EcosystemsTab),
  { loading: () => <TabPanelSkeleton /> }
);

function resolveViewModeFromParam(param: string | null | undefined): TransferPageViewMode {
  if (param === "wallet_cards") return "wallet_cards";
  if (param === "all_ecosystems") return "all_ecosystems";
  return "bonuses";
}

function TransferPartnersContent() {
  const isHydrated = useHydrated();
  const searchParams = useSearchParams();
  const urlParam = searchParams?.get("view") || searchParams?.get("tab");

  const { loading } = useSyncMetadata();
  const { activeBonuses } = useTransferBonuses();
  const { transferEcosystems, ecosystemTransfers, partnerMap } = useCatalogData();
  const { activeWalletCards } = useWalletCards();

  const [transferCatalog, setTransferCatalog] = React.useState<TransferCatalogModule | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    loadTransferCatalog()
      .then((mod) => {
        if (!cancelled) {
          setTransferCatalog(mod);
        }
      })
      .catch((err) => {
        console.error("Failed to load transfer catalog:", err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const conn = (
      navigator as Navigator & {
        connection?: { saveData?: boolean; effectiveType?: string };
      }
    ).connection;
    if (
      conn?.saveData ||
      conn?.effectiveType === "2g" ||
      conn?.effectiveType === "slow-2g"
    ) {
      return;
    }

    const prewarm = () => {
      void import("@/components/transfers/bonuses-tab");
      void import("@/components/transfers/matrix-tab");
      void import("@/components/transfers/ecosystems-tab");
    };

    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(prewarm, { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(prewarm, 1200);
    return () => clearTimeout(timer);
  }, []);

  const [prevUrlParam, setPrevUrlParam] = React.useState(urlParam);
  const [viewMode, setViewMode] = React.useState<TransferPageViewMode>(() =>
    resolveViewModeFromParam(urlParam)
  );
  if (urlParam !== prevUrlParam) {
    setPrevUrlParam(urlParam);
    setViewMode(resolveViewModeFromParam(urlParam));
  }

  const handleViewChange = (mode: TransferPageViewMode) => {
    setViewMode(mode);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (mode === "bonuses") {
        url.searchParams.delete("view");
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("view", mode);
        url.searchParams.delete("tab");
      }
      window.history.replaceState(
        null,
        "",
        url.pathname + (url.search ? url.search : "") + (url.hash ? url.hash : "")
      );
    }
  };

  const walletCardColumnsCount = React.useMemo(() => {
    const withTransfers = activeWalletCards.filter(({ card }) => card.transfers.length > 0);
    const eligible = withTransfers.length > 0 ? withTransfers : activeWalletCards;
    const currencyToEco = transferCatalog?.CURRENCY_TO_DEFAULT_ECOSYSTEM_ID;
    const keys = new Set<string>();

    for (const { card } of eligible) {
      const ecoId =
        card.ecosystemId ||
        (card.pointsCurrency !== "hotel_points" &&
        card.pointsCurrency !== "airline_miles" &&
        card.pointsCurrency !== "cash_back"
          ? currencyToEco?.[card.pointsCurrency]
          : undefined);

      const groupKey = ecoId
        ? `eco:${ecoId}`
        : card.pointsCurrency !== "hotel_points" &&
            card.pointsCurrency !== "airline_miles" &&
            card.pointsCurrency !== "cash_back"
          ? `currency:${card.pointsCurrency}`
          : `card:${card.id}`;
      keys.add(groupKey);
    }

    return keys.size;
  }, [activeWalletCards, transferCatalog]);

  const allEcosystemsCount = React.useMemo(() => {
    const ecosystems =
      transferEcosystems && transferEcosystems.length > 0
        ? transferEcosystems
        : (transferCatalog?.getDefaultTransferEcosystems() ?? []);
    const etList =
      ecosystemTransfers && ecosystemTransfers.length > 0
        ? ecosystemTransfers
        : (transferCatalog?.getDefaultEcosystemTransfers() ?? []);

    if (etList.length === 0) return ecosystems.length;

    const ecoIdsWithPartners = new Set<string>();
    for (const et of etList) {
      if (partnerMap.size === 0 || partnerMap.has(et.partnerId)) {
        ecoIdsWithPartners.add(et.ecosystemId);
      }
    }
    return ecosystems.filter((e) => ecoIdsWithPartners.has(e.id)).length;
  }, [ecosystemTransfers, partnerMap, transferCatalog, transferEcosystems]);

  if (loading || !isHydrated) {
    return <TransferPartnersPageSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Transfer Partners</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {viewMode === "bonuses"
              ? "Track active transfer promotions, expiration countdowns, and historical bonus rates."
              : "Compare airline, hotel & rail transfer partners, live ratios, active bonuses, and shared currency overlaps."}
          </p>
        </div>
      </div>

      {/* 3-Way Top Toggle: Transfer Bonuses | Transfer Partners | All Ecosystems */}
      <Tabs
        defaultValue="bonuses"
        value={viewMode}
        onValueChange={(nextValue) => {
          if (
            nextValue === "bonuses" ||
            nextValue === "wallet_cards" ||
            nextValue === "all_ecosystems"
          ) {
            handleViewChange(nextValue);
          }
        }}
        className="space-y-6"
      >
        <div className="flex items-center overflow-x-auto pb-1">
          <TabsList aria-label="Transfer partner views" className="h-auto min-w-max">
            <TabsTrigger
              value="bonuses"
              className="min-h-10 sm:min-h-9 shrink-0 gap-1.5 px-3.5 text-xs sm:text-sm"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              <span>Transfer Bonuses</span>
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[11px]">
                {activeBonuses.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger
              value="wallet_cards"
              className="min-h-10 sm:min-h-9 shrink-0 gap-1.5 px-3.5 text-xs sm:text-sm"
            >
              <CreditCardIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Transfer Partners</span>
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[11px]">
                {walletCardColumnsCount}
              </Badge>
            </TabsTrigger>
            <TabsTrigger
              value="all_ecosystems"
              className="min-h-10 sm:min-h-9 shrink-0 gap-1.5 px-3.5 text-xs sm:text-sm"
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All Ecosystems</span>
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[11px]">
                {allEcosystemsCount}
              </Badge>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Lazy-Loaded Tab Content */}
        <TabsContent value="bonuses" className="mt-0">
          <DynamicTabErrorBoundary tabName="Transfer Bonuses">
            <BonusesTab />
          </DynamicTabErrorBoundary>
        </TabsContent>
        <TabsContent value="wallet_cards" className="mt-0">
          <DynamicTabErrorBoundary tabName="Transfer Partners">
            <MatrixTab transferCatalog={transferCatalog} />
          </DynamicTabErrorBoundary>
        </TabsContent>
        <TabsContent value="all_ecosystems" className="mt-0">
          <DynamicTabErrorBoundary tabName="All Ecosystems">
            <EcosystemsTab transferCatalog={transferCatalog} />
          </DynamicTabErrorBoundary>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function TransferPartnersPage() {
  return (
    <React.Suspense fallback={<TransferPartnersPageSkeleton />}>
      <TransferPartnersContent />
    </React.Suspense>
  );
}
