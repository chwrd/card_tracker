"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, Eye, EyeOff, Pencil, Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CalloutBanner } from "@/components/ui/callout-banner";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CardArtwork } from "@/components/cards/card-artwork";
import { FeeBreakEvenBar } from "@/components/cards/fee-break-even-bar";
import { CardReferralButton } from "@/components/referral/card-referral-button";
import { AffiliateDisclosure } from "@/components/referral/affiliate-disclosure";
import { getCardIssuerDisplayLabel } from "@/lib/input-validation";
import {
  formatCurrency,
  formatDate,
  getCardFullName,
  getNextAnnualRefreshDate,
  isCuratedCatalogCard,
} from "@/lib/utils";
import type { BreakEvenMode, BreakEvenResult } from "@/lib/break-even";
import type { CardWithDetails, UserCard } from "@/lib/types";

interface DetailHeroProps {
  card: CardWithDetails;
  userCard: UserCard | undefined;
  today: Date;
  benefitsCount: number;
  cardReferralUrl: string | undefined;
  cardBreakEven: BreakEvenResult;
  breakEvenMode: BreakEvenMode;
  onBreakEvenModeChange: (mode: BreakEvenMode) => void;
  onOpenResetCard: () => void;
  onDeleteCustomCard: () => void;
  onOpenWalletEdit: () => void;
  onAddCardToWallet: () => Promise<void> | void;
  onRemoveCardFromWallet: (userCardId: string) => Promise<void> | void;
  onToggleHidden?: () => Promise<void> | void;
}

/**
 * Hero section for the card detail route: top navigation/reset bar, dark-graphite
 * card banner with artwork, badges, referral CTA, wallet controls, break-even bar,
 * and live welcome offer / eligibility card.
 */
export function DetailHero({
  card,
  userCard,
  today,
  benefitsCount,
  cardReferralUrl,
  cardBreakEven,
  breakEvenMode,
  onBreakEvenModeChange,
  onOpenResetCard,
  onDeleteCustomCard,
  onOpenWalletEdit,
  onAddCardToWallet,
  onRemoveCardFromWallet,
  onToggleHidden,
}: DetailHeroProps) {
  const [confirmRemoveOpen, setConfirmRemoveOpen] = React.useState(false);
  const [isAdding, setIsAdding] = React.useState(false);

  const issuerLabel = getCardIssuerDisplayLabel(card);
  const showNetworkBadge =
    issuerLabel.toLowerCase() !== card.network.toLowerCase() &&
    card.issuer.toLowerCase() !== card.network.toLowerCase();

  const handleAddToWallet = async () => {
    if (isAdding) return;
    setIsAdding(true);
    try {
      await onAddCardToWallet();
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/cards"
          className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground sm:min-h-0"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Cards
        </Link>

        <div className="flex items-center gap-2">
          {isCuratedCatalogCard(card) && (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpenResetCard}
              className="text-muted-foreground hover:text-foreground"
              title="Restore default statement credits, benefits, and earn rates"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Card to Default
            </Button>
          )}
          {card.isCustom && (
            <Button variant="destructive" size="sm" onClick={onDeleteCustomCard}>
              <Trash2 className="h-3.5 w-3.5" />
              Delete Custom Card
            </Button>
          )}
        </div>
      </div>

      {/* Hero Card Banner */}
      <div className="rounded-2xl border border-default bg-gradient-to-br from-white via-zinc-50 to-zinc-100 p-4 sm:p-6 text-zinc-900 shadow-md dark:from-zinc-900 dark:via-zinc-950 dark:to-black dark:text-zinc-50">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
            <CardArtwork
              card={card}
              size="hero"
              className={
                userCard && !userCard.isActive
                  ? "shrink-0 grayscale brightness-90 contrast-75 opacity-55 transition-all duration-200 hover:grayscale-0 hover:brightness-100 hover:contrast-100 hover:opacity-100 dark:brightness-100 dark:contrast-100 dark:opacity-60"
                  : "shrink-0"
              }
            />
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100">
                  {issuerLabel}
                </span>
                {showNetworkBadge && (
                  <span className="rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100">
                    {card.network}
                  </span>
                )}
                {card.isCustom && (
                  <span className="rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-900 dark:border-white/15 dark:bg-white/15 dark:text-zinc-50">
                    Custom Card
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-bold tracking-tight [overflow-wrap:anywhere] text-zinc-950 dark:text-zinc-50 sm:text-3xl">
                {getCardFullName(card)}
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-300">
                Earns{" "}
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {card.pointsCurrencyName}
                </span>{" "}
                • Annual Fee:{" "}
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {card.annualFee === 0 ? "No Annual Fee ($0)" : formatCurrency(card.annualFee)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CardReferralButton cardId={card.id} isLightBanner={false} size="sm" />
            {userCard ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onOpenWalletEdit}
                  title={`Last Annual Payment / Card Open Date: ${formatDate(userCard.renewalDate)}`}
                  className="border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/20 dark:hover:text-white"
                >
                  <Calendar className="h-4 w-4" />
                  <span>
                    Renews {formatDate(getNextAnnualRefreshDate(userCard.renewalDate, today))} · Edit
                  </span>
                  <Pencil className="h-3 w-3 opacity-70" />
                </Button>
                {onToggleHidden && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void onToggleHidden()}
                    title={
                      userCard.isActive
                        ? "Hide this card from dashboard, calendar, optimizer, and calculations"
                        : "Unhide this card and include it in dashboard, calendar, optimizer, and calculations"
                    }
                    className="border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/20 dark:hover:text-white"
                  >
                    {userCard.isActive ? (
                      <>
                        <EyeOff className="h-4 w-4" />
                        Hide from Wallet
                      </>
                    ) : (
                      <>
                        <Eye className="h-4 w-4" />
                        Unhide
                      </>
                    )}
                  </Button>
                )}
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setConfirmRemoveOpen(true)}
                >
                  Remove from Wallet
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                disabled={isAdding}
                onClick={() => void handleAddToWallet()}
                className="border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/20 dark:hover:text-white"
              >
                <Plus className="h-4 w-4" />
                {isAdding ? "Adding..." : "Add to My Wallet"}
              </Button>
            )}
          </div>
        </div>

        {/* Annual Fee Break-Even */}
        <div className="mt-6 border-t border-zinc-200 pt-5 dark:border-white/15">
          <FeeBreakEvenBar
            variant="detailed"
            result={cardBreakEven}
            mode={breakEvenMode}
            onModeChange={onBreakEvenModeChange}
            showModeToggle
          />
        </div>

        {benefitsCount > 0 && (
          <div className="mt-3 flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
            <span>
              Plus {benefitsCount} card{" "}
              {benefitsCount === 1 ? "benefit & perk" : "benefits & perks"} (lounge access, elite
              status, protections)
            </span>
          </div>
        )}
      </div>

      {userCard && !userCard.isActive && (
        <CalloutBanner
          variant="warning"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
          icon={<EyeOff className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />}
        >
          <span>
            This card is <strong>hidden</strong> from your dashboard, calendar, optimizer, and
            calculations.
          </span>
          {onToggleHidden && (
            <Button size="sm" variant="outline" onClick={() => void onToggleHidden()}>
              <Eye className="h-3.5 w-3.5" />
              Unhide Card
            </Button>
          )}
        </CalloutBanner>
      )}

      {cardReferralUrl && <AffiliateDisclosure variant="card" />}

      {userCard?.notes && (
        <div className="rounded-lg border border-border bg-muted/40 px-4 py-2.5 text-sm">
          <span className="font-medium text-muted-foreground">Wallet Note: </span>
          {userCard.notes}
        </div>
      )}

      {(card.signupBonus || card.applicationRules) && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-emerald-500" />
                Live Welcome Offer &amp; Eligibility Details
              </CardTitle>
              {card.lastSyncedAt && (
                <span className="text-xs text-muted-foreground">
                  Synced {formatDate(card.lastSyncedAt)}
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {card.signupBonus && (
              <div>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Current Sign-Up Offer:{" "}
                </span>
                <span>{card.signupBonus}</span>
              </div>
            )}
            {card.applicationRules && (
              <div className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
                <span
                  className="font-semibold text-foreground underline decoration-dotted underline-offset-2 cursor-help"
                  title="Issuer-specific approval guidelines (such as Chase 5/24 or Amex once-per-lifetime limits) that may affect eligibility."
                >
                  Application Rules:
                </span>{" "}
                {card.applicationRules}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {userCard && (
        <ConfirmDialog
          open={confirmRemoveOpen}
          onOpenChange={setConfirmRemoveOpen}
          title={`Remove ${card.name}?`}
          description="This removes the card from your wallet. You can add it back from the catalog anytime."
          confirmLabel="Remove"
          variant="destructive"
          onConfirm={() => onRemoveCardFromWallet(userCard.id)}
        />
      )}
    </>
  );
}
