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
import { cn } from "@/lib/utils";
import { CreditCard as CreditCardIcon, Globe, Sparkles } from "lucide-react";

export type TransferPageViewMode = "bonuses" | "wallet_cards" | "all_ecosystems";
export type MatrixViewMode = "wallet_cards" | "all_ecosystems";

type TransferCatalogModule = typeof import("@/lib/transfer-catalog");

function TabSkeleton() {
  return <div className="h-96 animate-pulse rounded-xl border border-default bg-surface" />;
}

const BonusesTab = dynamic(
  () => import("@/components/transfers/bonuses-tab").then((m) => m.BonusesTab),
  { loading: () => <TabSkeleton /> }
);

const MatrixTab = dynamic(
  () => import("@/components/transfers/matrix-tab").then((m) => m.MatrixTab),
  { loading: () => <TabSkeleton /> }
);

const EcosystemsTab = dynamic(
  () => import("@/components/transfers/ecosystems-tab").then((m) => m.EcosystemsTab),
  { loading: () => <TabSkeleton /> }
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
      window.history.replaceState(null, "", url.pathname + (url.search ? url.search : ""));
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
    return <TabSkeleton />;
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
      <div className="flex items-center">
        <div className="inline-flex w-full sm:w-auto items-center justify-between sm:justify-start rounded-lg border border-border bg-muted/40 p-1">
          <button
            type="button"
            onClick={() => handleViewChange("bonuses")}
            className={cn(
              "flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors",
              viewMode === "bonuses"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>Transfer Bonuses</span>
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[11px]">
              {activeBonuses.length}
            </Badge>
          </button>
          <button
            type="button"
            onClick={() => handleViewChange("wallet_cards")}
            className={cn(
              "flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors",
              viewMode === "wallet_cards"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <CreditCardIcon className="h-3.5 w-3.5" />
            <span>Transfer Partners</span>
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[11px]">
              {walletCardColumnsCount}
            </Badge>
          </button>
          <button
            type="button"
            onClick={() => handleViewChange("all_ecosystems")}
            className={cn(
              "flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors",
              viewMode === "all_ecosystems"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>All Ecosystems</span>
            <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-[11px]">
              {allEcosystemsCount}
            </Badge>
          </button>
        </div>
      </div>

      {/* Lazy-Loaded Tab Content */}
      {viewMode === "bonuses" && <BonusesTab />}
      {viewMode === "wallet_cards" && <MatrixTab transferCatalog={transferCatalog} />}
      {viewMode === "all_ecosystems" && <EcosystemsTab transferCatalog={transferCatalog} />}
    </div>
  );
}

export default function TransferPartnersPage() {
  return (
    <React.Suspense fallback={<TabSkeleton />}>
      <TransferPartnersContent />
    </React.Suspense>
  );
}
