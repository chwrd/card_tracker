"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRightLeft,
  Calendar,
  CreditCard,
  Home,
  Plus,
  RotateCcw,
  Search,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Button, getButtonClasses } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { openCardSearchDialog } from "@/components/cards/card-search-dialog";

export type EmptyWalletPage = "dashboard" | "cards" | "calendar" | "optimizer" | "transfers";

const DEFAULT_DESCRIPTION =
  "Get started by adding cards from the catalog, quick adding custom cards, or loading sample starter cards.";

const PAGE_EMPTY_WALLET_META: Record<
  EmptyWalletPage,
  { icon: LucideIcon; description: string }
> = {
  dashboard: {
    icon: Home,
    description:
      "Get started by adding cards from the catalog below, quick adding custom cards, or loading sample starter cards.",
  },
  cards: {
    icon: CreditCard,
    description: DEFAULT_DESCRIPTION,
  },
  calendar: {
    icon: Calendar,
    description:
      "Add cards to your wallet or load sample starter cards to visualize expiring credits and annual fee renewal dates.",
  },
  optimizer: {
    icon: Zap,
    description:
      "Add cards to your wallet or load sample starter cards to run category recommendations.",
  },
  transfers: {
    icon: ArrowRightLeft,
    description:
      "Add cards to your wallet or load sample starter cards to filter transfer bonuses for your cards.",
  },
};

export interface EmptyWalletStateProps {
  page?: EmptyWalletPage;
  icon?: LucideIcon;
  onLoadStarterCards: () => void | Promise<void>;
  description?: string;
  extraActions?: React.ReactNode;
}

/**
 * Shared dashed empty-wallet onboarding card displaying the current page's icon.
 */
export function EmptyWalletState({
  page,
  icon,
  onLoadStarterCards,
  description,
  extraActions,
}: EmptyWalletStateProps) {
  const pageMeta = page ? PAGE_EMPTY_WALLET_META[page] : undefined;
  const Icon = icon ?? pageMeta?.icon ?? Wallet;
  const resolvedDescription = description ?? pageMeta?.description ?? DEFAULT_DESCRIPTION;

  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <div className="rounded-full bg-muted p-4">
          <Icon className="h-8 w-8 text-muted-foreground" />
        </div>
        <h2 className="mt-4 text-xl font-semibold">Your wallet is empty</h2>
        <p className="mt-2 max-w-md text-sm text-muted-foreground">{resolvedDescription}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {extraActions}
          <Link
            href="/cards/browse"
            className={getButtonClasses({ className: "min-h-10 sm:min-h-9" })}
          >
            <Search className="h-4 w-4" />
            Browse Catalog
          </Link>
          <Button
            variant="outline"
            className="min-h-10 sm:min-h-9"
            onClick={() => openCardSearchDialog()}
          >
            <Plus className="h-4 w-4" />
            Quick Add Card
          </Button>
          <Button
            variant="outline"
            className="min-h-10 sm:min-h-9"
            onClick={() => void onLoadStarterCards()}
          >
            <RotateCcw className="h-4 w-4" />
            Try 5 Sample Cards
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Shared helper to render the empty-wallet onboarding card for a specific app page.
 */
export function renderEmptyWalletState(
  page: EmptyWalletPage,
  onLoadStarterCards: () => void | Promise<void>,
  options?: {
    description?: string;
    extraActions?: React.ReactNode;
  }
) {
  return (
    <EmptyWalletState
      page={page}
      onLoadStarterCards={onLoadStarterCards}
      description={options?.description}
      extraActions={options?.extraActions}
    />
  );
}
