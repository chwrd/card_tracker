"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  calculateBenefitUsedValue,
  cleanBenefitDescription,
  cn,
  countBenefitCompletedMonths,
  countBenefitCompletedQuarters,
  daysUntil,
  formatCurrency,
  formatDate,
  formatRatio,
  getBenefitAnnualLabel,
  getBenefitFrequencyBadgeLabel,
  getBenefitPerceivedValue,
  getBenefitTermResetInfo,
  getCardFullName,
  getIssuerLabel,
  getNextAnnualRefreshDate,
  getNextResetDate,
  getResetPeriodLabel,
  getSemiAnnualCompletionTargetRaw,
  hasCustomPerceivedValue,
  isBenefitEnded,
  isBenefitMonthCompleted,
  isBenefitQuarterCompleted,
  isOtherCredit,
  isSemiAnnualPeriodCompleted,
  MONTH_NAMES,
  parseLocalDate,
  QUARTER_DEFINITIONS,
  SPEND_CATEGORIES,
} from "@/lib/utils";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { BenefitTrackerCard } from "@/components/cards/benefit-tracker-card";
import { BenefitActionDialog } from "@/components/cards/benefit-action-dialog";
import {
  collectBenefitSunsetNotices,
  SunsetNoticesCard,
} from "@/components/cards/sunset-notices-card";
import { CardReferralButton } from "@/components/referral/card-referral-button";
import { AffiliateDisclosure } from "@/components/referral/affiliate-disclosure";
import { useReferralLinks } from "@/lib/referral-links";
import type { Benefit, BenefitResetPeriod, SpendCategory } from "@/lib/types";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";

function CardDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const cardId = params?.id;

  const {
    loading,
    todayStr,
    cardDetailsMap,
    walletByCardId,
    transferPartners,
    activeBonuses,
    addCardToWallet,
    removeCardFromWallet,
    updateUserCard,
    deleteCustomCard,
    updateBenefitUsage,
    setBenefitMonthCompletion,
    setAllBenefitMonthsCompletion,
    setBenefitQuarterCompletion,
    setAllBenefitQuartersCompletion,
    resetCardToDefault,
    addBenefit,
    deleteBenefit,
    addEarnRate,
    deleteEarnRate,
    upsertCardTransfer,
    deleteCardTransfer,
  } = useTrackerData();

  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : new Date()),
    [todayStr]
  );
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();
  const currentQuarter = Math.floor(currentMonth / 3);

  const card = cardId ? cardDetailsMap.get(cardId) : undefined;
  const userCard = cardId ? walletByCardId.get(cardId) : undefined;

  // Deletion confirmation warning dialog state
  const [benefitToDelete, setBenefitToDelete] = React.useState<Benefit | null>(null);
  const [isDeletingBenefit, setIsDeletingBenefit] = React.useState(false);

  // Reset card to default confirmation dialog state
  const [resetCardConfirmOpen, setResetCardConfirmOpen] = React.useState(false);
  const [isResettingCard, setIsResettingCard] = React.useState(false);

  // Add Benefit / Credit dialog
  const [benefitDialogOpen, setBenefitDialogOpen] = React.useState(false);
  const [dialogKind, setDialogKind] = React.useState<"credit" | "benefit">("credit");
  const [bName, setBName] = React.useState("");
  const [bDesc, setBDesc] = React.useState("");
  const [bType, setBType] = React.useState<Benefit["type"]>("credit");
  const [bValue, setBValue] = React.useState("100");
  const [bPerceivedValue, setBPerceivedValue] = React.useState("");
  const [bPeriod, setBPeriod] = React.useState<BenefitResetPeriod>("annual");
  const [bResetDate, setBResetDate] = React.useState("");
  const [bEndDate, setBEndDate] = React.useState("");
  const [bEndNote, setBEndNote] = React.useState("");

  // Sub-filter selections for Credits and Benefits
  const [creditFrequencyFilter, setCreditFrequencyFilter] = React.useState<
    "all" | "monthly" | "quarterly" | "semi_annual" | "annual" | "other"
  >("all");
  const [benefitTypeFilter, setBenefitTypeFilter] = React.useState<
    "all" | "perk" | "access" | "insurance"
  >("all");

  // Add Earn Rate dialog
  const [earnDialogOpen, setEarnDialogOpen] = React.useState(false);
  const [eCategory, setECategory] = React.useState<SpendCategory>("dining");
  const [eLabel, setELabel] = React.useState("Dining");
  const [eMultiplier, setEMultiplier] = React.useState("3");
  const [eCapAmount, setECapAmount] = React.useState("");
  const [eCapPeriod, setECapPeriod] = React.useState<"monthly" | "quarterly" | "annual">("annual");

  // Add/Edit Transfer Partner dialog
  const [partnerDialogOpen, setPartnerDialogOpen] = React.useState(false);
  const [pId, setPId] = React.useState("");
  const [pRatio, setPRatio] = React.useState("1");
  const [pMin, setPMin] = React.useState("");

  // Edit wallet renewal
  const [walletEditOpen, setWalletEditOpen] = React.useState(false);
  const [wRenewal, setWRenewal] = React.useState("");
  const [wNotes, setWNotes] = React.useState("");

  // Benefit breakdown dialog
  const [modalBenefit, setModalBenefit] = React.useState<Benefit | null>(null);

  const liveModalBenefit = React.useMemo(() => {
    if (!modalBenefit || !card) return null;
    return card.benefits.find((b) => b.id === modalBenefit.id) ?? modalBenefit;
  }, [card, modalBenefit]);

  const { getCardReferralUrl } = useReferralLinks();
  const cardReferralUrl = card ? getCardReferralUrl(card.id) : undefined;

  const credits = React.useMemo(
    () =>
      card
        ? card.benefits.filter((b) => b.type === "credit" && !isBenefitEnded(b, today))
        : [],
    [card, today]
  );
  const benefits = React.useMemo(
    () =>
      card
        ? card.benefits.filter((b) => b.type !== "credit" && !isBenefitEnded(b, today))
        : [],
    [card, today]
  );

  const filteredCredits = React.useMemo(() => {
    if (creditFrequencyFilter === "all") return credits;
    if (creditFrequencyFilter === "monthly") return credits.filter((b) => b.resetPeriod === "monthly");
    if (creditFrequencyFilter === "quarterly") return credits.filter((b) => b.resetPeriod === "quarterly");
    if (creditFrequencyFilter === "semi_annual") return credits.filter((b) => b.resetPeriod === "semi_annual");
    if (creditFrequencyFilter === "other") return credits.filter((b) => isOtherCredit(b));
    return credits.filter(
      (b) => !["monthly", "quarterly", "semi_annual"].includes(b.resetPeriod) && !isOtherCredit(b)
    );
  }, [credits, creditFrequencyFilter]);

  const filteredBenefits = React.useMemo(() => {
    if (benefitTypeFilter === "all") return benefits;
    return benefits.filter((b) => b.type === benefitTypeFilter);
  }, [benefits, benefitTypeFilter]);

  const cardEndingItems = React.useMemo(() => {
    if (!card) return [];
    return collectBenefitSunsetNotices(
      [...credits, ...benefits].map((benefit) => ({ card, benefit }))
    );
  }, [benefits, card, credits]);

  const endedBenefitsCount = React.useMemo(
    () => (card ? card.benefits.filter((b) => isBenefitEnded(b, today)).length : 0),
    [card, today]
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (!card) {
    return (
      <div className="space-y-4 py-12 text-center">
        <h1 className="text-xl font-semibold">Card not found</h1>
        <p className="text-sm text-muted-foreground">
          This card may have been deleted or does not exist in your local database.
        </p>
        <Link href="/cards">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4" />
            Back to My Cards
          </Button>
        </Link>
      </div>
    );
  }

  const totalFaceCreditValue = credits.reduce((sum, b) => sum + b.annualValue, 0);
  const totalCreditValue = credits.reduce(
    (sum, b) => sum + getBenefitPerceivedValue(b),
    0
  );
  const totalCreditUsed = credits.reduce(
    (sum, b) =>
      sum + Math.min(calculateBenefitUsedValue(b, currentYear), getBenefitPerceivedValue(b)),
    0
  );
  const netCreditUsed = totalCreditUsed - card.annualFee;
  const netCreditMax = totalCreditValue - card.annualFee;

  const monthlyCreditsCount = credits.filter((b) => b.resetPeriod === "monthly").length;
  const quarterlyCreditsCount = credits.filter((b) => b.resetPeriod === "quarterly").length;
  const semiAnnualCreditsCount = credits.filter((b) => b.resetPeriod === "semi_annual").length;
  const otherCreditsCount = credits.filter((b) => isOtherCredit(b)).length;
  const annualCreditsCount = credits.filter(
    (b) => !["monthly", "quarterly", "semi_annual"].includes(b.resetPeriod) && !isOtherCredit(b)
  ).length;

  const perksCount = benefits.filter((b) => b.type === "perk").length;
  const accessCount = benefits.filter((b) => b.type === "access").length;
  const insuranceCount = benefits.filter((b) => b.type === "insurance").length;

  const openAddCredit = () => {
    setDialogKind("credit");
    setBName("");
    setBDesc("");
    setBType("credit");
    setBValue("100");
    setBPerceivedValue("");
    setBPeriod("annual");
    setBResetDate(
      userCard?.renewalDate
        ? getNextAnnualRefreshDate(userCard.renewalDate, today)
        : getNextResetDate("annual", today)
    );
    setBEndDate("");
    setBEndNote("");
    setBenefitDialogOpen(true);
  };

  const openAddBenefit = () => {
    setDialogKind("benefit");
    setBName("");
    setBDesc("");
    setBType("perk");
    setBValue("0");
    setBPerceivedValue("");
    setBPeriod("annual");
    setBResetDate(
      userCard?.renewalDate
        ? getNextAnnualRefreshDate(userCard.renewalDate, today)
        : getNextResetDate("annual", today)
    );
    setBEndDate("");
    setBEndNote("");
    setBenefitDialogOpen(true);
  };

  const cardBonuses = activeBonuses.filter((b) => b.cardId === card.id);
  const issuerLabel = getIssuerLabel(card.issuer);
  const showNetworkBadge =
    issuerLabel.toLowerCase() !== card.network.toLowerCase() &&
    card.issuer.toLowerCase() !== card.network.toLowerCase();
  const formatNetCurrency = (val: number) =>
    val > 0 ? `+${formatCurrency(val)}` : val === 0 ? "$0" : formatCurrency(val);

  const handleAddBenefit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bName.trim()) return;
    const isMonthly = bPeriod === "monthly";
    const val = Math.max(0, Number(bValue) || 0);
    const trimmedPerceived = bPerceivedValue.trim();
    const parsedPerceived =
      trimmedPerceived === "" ? undefined : Math.max(0, Number(trimmedPerceived));
    const effectivePerceived =
      typeof parsedPerceived === "number" &&
      Number.isFinite(parsedPerceived) &&
      parsedPerceived !== val
        ? parsedPerceived
        : undefined;

    await addBenefit({
      cardId: card.id,
      name: bName.trim(),
      description: bDesc.trim(),
      type: bType,
      annualValue: val,
      ...(effectivePerceived !== undefined ? { perceivedValue: effectivePerceived } : {}),
      usedValue: 0,
      resetPeriod: bPeriod,
      resetDate: bResetDate,
      ...(bEndDate.trim() ? { endDate: bEndDate.trim() } : {}),
      ...(bEndNote.trim() ? { endNote: bEndNote.trim() } : {}),
      ...(isMonthly ? { monthlyCompletion: {} } : {}),
      ...(bPeriod === "quarterly" ? { quarterlyCompletion: {} } : {}),
    });
    setBName("");
    setBDesc("");
    setBPerceivedValue("");
    setBEndDate("");
    setBEndNote("");
    setBenefitDialogOpen(false);
  };

  const handleAddEarnRate = async (e: React.FormEvent) => {
    e.preventDefault();
    await addEarnRate({
      cardId: card.id,
      category: eCategory,
      categoryLabel: eLabel.trim() || eCategory,
      multiplier: Number(eMultiplier) || 1,
      ...(eCapAmount && Number(eCapAmount) > 0
        ? { capAmount: Number(eCapAmount), capPeriod: eCapPeriod }
        : {}),
    });
    setEarnDialogOpen(false);
  };

  const handleUpsertTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pId) return;
    await upsertCardTransfer({
      cardId: card.id,
      partnerId: pId,
      pointsCurrency: card.pointsCurrency,
      ratio: Number(pRatio) || 1,
      minTransfer: pMin ? Number(pMin) : undefined,
    });
    setPartnerDialogOpen(false);
  };

  const handleDeleteCustom = async () => {
    if (window.confirm(`Delete custom card "${card.name}"? This action cannot be undone.`)) {
      await deleteCustomCard(card.id);
      router.push("/cards");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/cards"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Cards
        </Link>

        <div className="flex items-center gap-2">
          {!card.isCustom && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setResetCardConfirmOpen(true)}
              className="text-muted-foreground hover:text-foreground"
              title="Restore default statement credits, benefits, and earn rates"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Card to Default
            </Button>
          )}
          {card.isCustom && (
            <Button variant="destructive" size="sm" onClick={handleDeleteCustom}>
              <Trash2 className="h-3.5 w-3.5" />
              Delete Custom Card
            </Button>
          )}
        </div>
      </div>

      {/* Hero Card Banner */}
      <div className="rounded-2xl border border-default bg-gradient-to-br from-white via-zinc-50 to-zinc-100 p-6 text-zinc-900 shadow-md dark:from-zinc-900 dark:via-zinc-950 dark:to-black dark:text-zinc-50">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
            <CardArtwork card={card} size="hero" className="shrink-0" />
            <div className="space-y-2">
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
              <h1 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-3xl">
                {getCardFullName(card)}
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-300">
                Earns <span className="font-semibold text-zinc-900 dark:text-zinc-100">{card.pointsCurrencyName}</span> • Annual Fee:{" "}
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {card.annualFee === 0 ? "$0" : formatCurrency(card.annualFee)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CardReferralButton
              cardId={card.id}
              isLightBanner={false}
              size="sm"
            />
            {userCard ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setWRenewal(userCard.renewalDate || "");
                    setWNotes(userCard.notes || "");
                    setWalletEditOpen(true);
                  }}
                  title={`Last Annual Payment / Card Open Date: ${formatDate(userCard.renewalDate)}`}
                  className="border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/20 dark:hover:text-white"
                >
                  <Calendar className="h-4 w-4" />
                  Renews {formatDate(getNextAnnualRefreshDate(userCard.renewalDate, today))}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (window.confirm(`Remove ${card.name} from your wallet?`)) {
                      removeCardFromWallet(userCard.id);
                    }
                  }}
                >
                  Remove from Wallet
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                onClick={() => addCardToWallet(card.id)}
                className="border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 hover:text-zinc-950 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/20 dark:hover:text-white"
              >
                <Plus className="h-4 w-4" />
                Add to My Wallet
              </Button>
            )}
          </div>
        </div>

        {/* Break-even Quick Bar */}
        <div className="mt-6 grid gap-3 border-t border-zinc-200 pt-4 dark:border-white/15 sm:grid-cols-3">
          <div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Annual Statement Credits
            </div>
            <div className="text-xl font-bold text-zinc-950 dark:text-zinc-50">
              {formatCurrency(totalCreditValue)}
              {totalFaceCreditValue !== totalCreditValue && (
                <span className="ml-1.5 text-xs font-normal text-zinc-500 dark:text-zinc-300">
                  ({formatCurrency(totalFaceCreditValue)} face)
                </span>
              )}
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Credits Used So Far
            </div>
            <div className="text-xl font-bold text-zinc-950 dark:text-zinc-50">{formatCurrency(totalCreditUsed)}</div>
          </div>
          <div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Break-Even (Used Credits - Annual Fee)
            </div>
            <div
              className={cn(
                "text-xl font-bold",
                netCreditUsed > 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : netCreditUsed < 0
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-zinc-950 dark:text-zinc-50"
              )}
            >
              {formatNetCurrency(netCreditUsed)}
              {!(netCreditUsed === 0 && netCreditMax === 0) && (
                <span className="ml-1.5 text-xs font-normal text-zinc-500 dark:text-zinc-300">
                  (max {formatNetCurrency(netCreditMax)})
                </span>
              )}
            </div>
          </div>
        </div>

        {benefits.length > 0 && (
          <div className="mt-3 flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
            <span>
              Plus {benefits.length} card {benefits.length === 1 ? "benefit & perk" : "benefits & perks"} (lounge access, elite status, protections)
            </span>
          </div>
        )}
      </div>

      {cardReferralUrl && (
        <AffiliateDisclosure variant="card" />
      )}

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
              <div className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Application Rules: </span>
                {card.applicationRules}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Detail Tabs */}
      <Tabs key={card.id} defaultValue={credits.length > 0 ? "credits" : "benefits"}>
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="credits">Credits ({credits.length})</TabsTrigger>
          <TabsTrigger value="benefits">Benefits ({benefits.length})</TabsTrigger>
          <TabsTrigger value="earn">Earn Rates ({card.earnRates.length})</TabsTrigger>
          <TabsTrigger value="partners">
            Transfer Partners ({card.transfers.length})
          </TabsTrigger>
        </TabsList>

        {/* Credits Tab */}
        <TabsContent value="credits" className="mt-4 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Statement Credits ({credits.length})</h2>
              <p className="text-xs text-muted-foreground">
                Statement credits and merchant reimbursements you can redeem toward your annual fee.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={openAddCredit}>
                <Plus className="h-4 w-4" />
                Add Credit
              </Button>
            </div>
          </div>

          {/* Credits Summary Bar */}
          {credits.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <span className="text-muted-foreground">Total Annual Credits: </span>
                  <span className="font-semibold text-foreground">
                    {formatCurrency(totalCreditValue)}
                  </span>
                  {totalFaceCreditValue !== totalCreditValue && (
                    <span className="ml-1 text-muted-foreground">
                      ({formatCurrency(totalFaceCreditValue)} face)
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-muted-foreground">Used: </span>
                  <span className="font-semibold text-foreground">{formatCurrency(totalCreditUsed)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Remaining: </span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(Math.max(0, totalCreditValue - totalCreditUsed))}
                  </span>
                </div>
              </div>

              {/* Frequency filter pills */}
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCreditFrequencyFilter("all")}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    creditFrequencyFilter === "all"
                      ? "bg-zinc-200 text-zinc-900 font-semibold border border-zinc-300/80 shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  All ({credits.length})
                </button>
                {monthlyCreditsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setCreditFrequencyFilter("monthly")}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      creditFrequencyFilter === "monthly"
                        ? "bg-zinc-200 text-zinc-900 font-semibold border border-zinc-300/80 shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700"
                        : "bg-muted text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Monthly ({monthlyCreditsCount})
                  </button>
                )}
                {quarterlyCreditsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setCreditFrequencyFilter("quarterly")}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      creditFrequencyFilter === "quarterly"
                        ? "bg-zinc-200 text-zinc-900 font-semibold border border-zinc-300/80 shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700"
                        : "bg-muted text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Quarterly ({quarterlyCreditsCount})
                  </button>
                )}
                {semiAnnualCreditsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setCreditFrequencyFilter("semi_annual")}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      creditFrequencyFilter === "semi_annual"
                        ? "bg-zinc-200 text-zinc-900 font-semibold border border-zinc-300/80 shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700"
                        : "bg-muted text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Semi-Annual ({semiAnnualCreditsCount})
                  </button>
                )}
                {annualCreditsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setCreditFrequencyFilter("annual")}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      creditFrequencyFilter === "annual"
                        ? "bg-zinc-200 text-zinc-900 font-semibold border border-zinc-300/80 shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700"
                        : "bg-muted text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Annual ({annualCreditsCount})
                  </button>
                )}
                {otherCreditsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setCreditFrequencyFilter("other")}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      creditFrequencyFilter === "other"
                        ? "bg-zinc-200 text-zinc-900 font-semibold border border-zinc-300/80 shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700"
                        : "bg-muted text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Other ({otherCreditsCount})
                  </button>
                )}
              </div>
            </div>
          )}

          {filteredCredits.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-10 text-center text-sm text-muted-foreground gap-3">
                <p>
                  {credits.length === 0
                    ? "No statement credits tracked for this card yet. Add a custom credit or restore defaults."
                    : "No credits match the selected filter."}
                </p>
                {credits.length === 0 && !card.isCustom && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setResetCardConfirmOpen(true)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore Default Credits
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2">
              {filteredCredits.map((b) => (
                <BenefitTrackerCard
                  key={b.id}
                  benefit={b}
                  card={card}
                  userCard={userCard}
                  year={currentYear}
                  month={currentMonth}
                  referenceDate={today}
                  onEdit={setModalBenefit}
                  onDelete={setBenefitToDelete}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Benefits Tab */}
        <TabsContent value="benefits" className="mt-4 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Card Benefits &amp; Perks ({benefits.length})</h2>
              <p className="text-xs text-muted-foreground">
                Lounge access, travel protections, elite status, and cardholder privileges.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={openAddBenefit}>
                <Plus className="h-4 w-4" />
                Add Benefit
              </Button>
            </div>
          </div>

          {/* Benefit Category Filter Pills */}
          {benefits.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/40 p-2 text-xs">
              <button
                type="button"
                onClick={() => setBenefitTypeFilter("all")}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  benefitTypeFilter === "all"
                    ? "bg-zinc-200 text-zinc-900 font-semibold border border-zinc-300/80 shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                All Benefits ({benefits.length})
              </button>
              {perksCount > 0 && (
                <button
                  type="button"
                  onClick={() => setBenefitTypeFilter("perk")}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    benefitTypeFilter === "perk"
                      ? "bg-zinc-200 text-zinc-900 font-semibold border border-zinc-300/80 shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  Perks &amp; Status ({perksCount})
                </button>
              )}
              {accessCount > 0 && (
                <button
                  type="button"
                  onClick={() => setBenefitTypeFilter("access")}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    benefitTypeFilter === "access"
                      ? "bg-zinc-200 text-zinc-900 font-semibold border border-zinc-300/80 shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  Lounge &amp; Access ({accessCount})
                </button>
              )}
              {insuranceCount > 0 && (
                <button
                  type="button"
                  onClick={() => setBenefitTypeFilter("insurance")}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                    benefitTypeFilter === "insurance"
                      ? "bg-zinc-200 text-zinc-900 font-semibold border border-zinc-300/80 shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  Insurance &amp; Protections ({insuranceCount})
                </button>
              )}
            </div>
          )}

          {filteredBenefits.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-10 text-center text-sm text-muted-foreground gap-3">
                <p>
                  {benefits.length === 0
                    ? "No benefits or perks tracked for this card yet. Add a custom benefit or restore defaults."
                    : "No benefits match the selected category."}
                </p>
                {benefits.length === 0 && !card.isCustom && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setResetCardConfirmOpen(true)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore Default Benefits
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2">
              {filteredBenefits.map((b) => {
                const { dateStr: termResetDate, daysLeft: dLeft } = getBenefitTermResetInfo(
                  b,
                  currentYear,
                  currentMonth,
                  today,
                  userCard?.renewalDate
                );
                const perceivedMax = getBenefitPerceivedValue(b);
                const displayedUsed = calculateBenefitUsedValue(b, currentYear);
                const customPerceived = hasCustomPerceivedValue(b);
                const pct =
                  perceivedMax > 0
                    ? Math.min(100, Math.round((displayedUsed / perceivedMax) * 100))
                    : displayedUsed > 0 || b.usedValue > 0
                      ? 100
                      : 0;
                const isBenefitComplete =
                  b.resetPeriod === "monthly"
                    ? isBenefitMonthCompleted(b, currentYear, currentMonth)
                    : b.resetPeriod === "quarterly"
                      ? isBenefitQuarterCompleted(b, currentYear, currentQuarter)
                      : b.resetPeriod === "semi_annual"
                        ? isSemiAnnualPeriodCompleted(b, currentMonth, currentYear)
                        : perceivedMax > 0
                          ? displayedUsed >= perceivedMax
                          : b.annualValue > 0
                            ? b.usedValue >= b.annualValue
                            : b.usedValue > 0;
                const detailsText = cleanBenefitDescription(b.description) || getBenefitAnnualLabel(b);

                const getBadge = () => {
                  if (b.type === "access") {
                    return (
                      <Badge
                        variant="secondary"
                        className="text-[11px]"
                      >
                        Lounge / Access
                      </Badge>
                    );
                  }
                  if (b.type === "insurance") {
                    return (
                      <Badge
                        variant="outline"
                        className="border-sky-500/40 text-sky-700 dark:text-sky-300 bg-sky-500/10 text-[11px]"
                      >
                        Insurance
                      </Badge>
                    );
                  }
                  return (
                    <Badge
                      variant="warning"
                      className="text-[11px]"
                    >
                      Perk / Status
                    </Badge>
                  );
                };

                return (
                  <div
                    key={b.id}
                    className={cn(
                      "flex flex-col justify-between gap-3 rounded-lg border p-3.5 transition-colors",
                      isBenefitComplete
                        ? "border-emerald/30 bg-emerald/5"
                        : "border-default bg-surface"
                    )}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <CardArtwork card={card} size="sm" />
                          <span className="text-sm font-semibold">{b.name}</span>
                          {getBadge()}
                          <Badge variant="outline">{getBenefitFrequencyBadgeLabel(b)}</Badge>
                          <Badge
                            variant={
                              isBenefitComplete
                                ? "success"
                                : dLeft <= 0
                                  ? "destructive"
                                  : dLeft <= 30
                                    ? "warning"
                                    : "secondary"
                            }
                          >
                            {isBenefitComplete
                              ? b.resetPeriod === "monthly"
                                ? `${MONTH_NAMES[currentMonth]} Used`
                                : b.resetPeriod === "quarterly"
                                  ? `Q${currentQuarter + 1} Used`
                                  : b.resetPeriod === "semi_annual"
                                    ? `${currentMonth < 6 ? "H1" : "H2"} Used`
                                    : "Used"
                              : dLeft < 0
                                ? `Expired ${Math.abs(dLeft)}d ago`
                                : dLeft === 0
                                  ? "Expires today"
                                  : `${dLeft}d left`}
                          </Badge>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setBenefitToDelete(b)}
                          className="h-11 w-11 md:h-9 md:w-9 text-muted-foreground hover:bg-crimson/15 hover:text-crimson dark:hover:bg-crimson/25 dark:hover:text-red-200 focus-visible:ring-crimson/60"
                          title="Delete benefit"
                          aria-label={`Delete ${b.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="text-xs text-muted-foreground">
                        {card.name} • Resets {formatDate(termResetDate)}
                        {(perceivedMax > 0 || customPerceived) && (
                          <span className="ml-2 inline-flex items-center gap-1 rounded bg-muted/60 px-1.5 py-0.5 text-[11px] font-medium text-foreground">
                            ~{formatCurrency(perceivedMax)} est. value
                            {customPerceived && (
                              <span className="text-muted-foreground">
                                ({formatCurrency(b.annualValue)} face)
                              </span>
                            )}
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-muted-foreground">
                        {b.resetPeriod === "monthly"
                          ? `${countBenefitCompletedMonths(b, currentYear)} of 12 months used in ${currentYear} • ${detailsText}`
                          : b.resetPeriod === "quarterly"
                            ? `${countBenefitCompletedQuarters(b, currentYear)} of 4 quarters used in ${currentYear} • ${detailsText}`
                            : detailsText}
                      </div>

                      {(perceivedMax > 0 || b.annualValue > 0) && (
                        <div className="flex items-center gap-3">
                          <Progress
                            value={displayedUsed}
                            max={Math.max(1, perceivedMax)}
                            className="flex-1"
                          />
                          <span className="shrink-0 text-xs font-medium">
                            {formatCurrency(displayedUsed)} / {formatCurrency(perceivedMax)} ({pct}%)
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setModalBenefit(b)}
                      >
                        <Pencil className="mr-1 h-3.5 w-3.5" />
                        Edit
                      </Button>

                      {!isBenefitComplete && (
                        <Button
                          size="sm"
                          variant="subtle"
                          onClick={() => {
                            if (b.resetPeriod === "monthly") {
                              void setBenefitMonthCompletion(b.id, currentYear, currentMonth, true);
                            } else if (b.resetPeriod === "quarterly") {
                              void setBenefitQuarterCompletion(b.id, currentYear, currentQuarter, true);
                            } else if (b.resetPeriod === "semi_annual") {
                              void updateBenefitUsage(
                                b.id,
                                getSemiAnnualCompletionTargetRaw(b, currentMonth),
                                undefined,
                                currentYear,
                                "face"
                              );
                            } else {
                              void updateBenefitUsage(
                                b.id,
                                b.annualValue > 0 ? b.annualValue : 1,
                                undefined,
                                currentYear,
                                "face"
                              );
                            }
                          }}
                          title={
                            b.resetPeriod === "monthly"
                              ? `Mark ${MONTH_NAMES[currentMonth]} complete`
                              : b.resetPeriod === "quarterly"
                                ? `Mark Q${currentQuarter + 1} (${QUARTER_DEFINITIONS[currentQuarter].months}) complete`
                                : "Mark perk complete"
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          Complete
                        </Button>
                      )}

                      {(displayedUsed > 0 || b.usedValue > 0) && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (b.resetPeriod === "monthly") {
                              void setAllBenefitMonthsCompletion(b.id, currentYear, false);
                            } else if (b.resetPeriod === "quarterly") {
                              void setAllBenefitQuartersCompletion(b.id, currentYear, false);
                            } else {
                              void updateBenefitUsage(b.id, 0, undefined, currentYear, "face");
                            }
                          }}
                        >
                          Clear $0
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Earn Rates Tab */}
        <TabsContent value="earn" className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Category Earn Multipliers</h2>
            <Button size="sm" onClick={() => setEarnDialogOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Earn Rate
            </Button>
          </div>

          {card.earnRates.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-10 text-center text-sm text-muted-foreground gap-3">
                <p>No earn rates configured for this card yet. Add category multipliers or restore defaults.</p>
                <div className="flex items-center gap-2">
                  {!card.isCustom && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setResetCardConfirmOpen(true)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restore Default Rates
                    </Button>
                  )}
                  <Button size="sm" onClick={() => setEarnDialogOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Add Earn Rate
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {card.earnRates.map((rate) => (
                <Card key={rate.id}>
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-900 border border-zinc-200 text-base font-bold dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700">
                        {rate.multiplier}x
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{rate.categoryLabel}</div>
                        <div className="text-xs text-muted-foreground capitalize">
                          {rate.category.replace("_", " ")}
                          {rate.capAmount
                            ? ` • Cap ${formatCurrency(rate.capAmount)}/${rate.capPeriod}`
                            : ""}
                        </div>
                      </div>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        if (window.confirm(`Delete earn rate for ${rate.categoryLabel}?`)) {
                          deleteEarnRate(rate.id);
                        }
                      }}
                      className="h-11 w-11 md:h-9 md:w-9 text-muted-foreground hover:bg-crimson/15 hover:text-crimson dark:hover:bg-crimson/25 dark:hover:text-red-200 focus-visible:ring-crimson/60"
                      title="Delete earn rate"
                      aria-label={`Delete earn rate for ${rate.categoryLabel}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Transfer Partners Tab */}
        <TabsContent value="partners" className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Transfer Partners</h2>
              <p className="text-xs text-muted-foreground">
                Edit ratios or add/remove partners for this card anytime.
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setPId(transferPartners[0]?.id ?? "");
                setPRatio("1");
                setPMin("");
                setPartnerDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add / Edit Partner
            </Button>
          </div>

          {card.transfers.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                This card does not have direct transfer partners configured. (Cash back or co-branded
                cards typically redeem directly, or pool into a premium card like Sapphire Preferred.)
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {card.transfers.map((tr) => {
                const bonus = cardBonuses.find((b) => b.partnerId === tr.partnerId);
                return (
                  <Card key={tr.id}>
                    <CardContent className="flex items-center justify-between gap-2 p-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <PartnerLogo partner={tr.partner} size="lg" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{tr.partner.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <span className="font-semibold text-foreground">
                              {formatRatio(tr.ratio, bonus?.bonusPercent ?? 0)}
                            </span>
                            {bonus && (
                              <>
                                <Badge variant="success" className="text-[11px]">
                                  +{bonus.bonusPercent}% bonus
                                </Badge>
                                <span className="text-[11px] text-muted-foreground">
                                  (base <span>{formatRatio(tr.ratio)}</span>)
                                </span>
                              </>
                            )}
                            {tr.minTransfer && <span>• Min {tr.minTransfer}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            setPId(tr.partnerId);
                            setPRatio(String(tr.ratio));
                            setPMin(tr.minTransfer ? String(tr.minTransfer) : "");
                            setPartnerDialogOpen(true);
                          }}
                          className="h-11 w-11 md:h-9 md:w-9 text-muted-foreground hover:bg-hover hover:text-foreground"
                          title="Edit ratio"
                          aria-label={`Edit ${tr.partner.name} ratio`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            if (window.confirm(`Remove transfer partner ${tr.partner.name}?`)) {
                              deleteCardTransfer(tr.id);
                            }
                          }}
                          className="h-11 w-11 md:h-9 md:w-9 text-muted-foreground hover:bg-crimson/15 hover:text-crimson dark:hover:bg-crimson/25 dark:hover:text-red-200 focus-visible:ring-crimson/60"
                          title="Remove partner"
                          aria-label={`Remove ${tr.partner.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <SunsetNoticesCard
        items={cardEndingItems}
        endedSummary={
          endedBenefitsCount > 0
            ? `${endedBenefitsCount} ended ${endedBenefitsCount === 1 ? "credit/benefit is" : "credits/benefits are"} hidden (past scheduled end date).`
            : null
        }
        showCardName={false}
      />

      {/* Add Benefit / Credit Dialog */}
      <Dialog open={benefitDialogOpen} onOpenChange={setBenefitDialogOpen}>
        <DialogContent className="relative">
          <DialogClose onClose={() => setBenefitDialogOpen(false)} />
          <DialogHeader>
            <DialogTitle>
              {dialogKind === "credit" ? "Add Statement Credit" : "Add Card Benefit or Perk"}
            </DialogTitle>
            <DialogDescription>
              {dialogKind === "credit"
                ? `Track an additional statement credit for ${card.name}.`
                : `Track an additional perk, lounge access, or insurance coverage for ${card.name}.`}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddBenefit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {dialogKind === "credit" ? "Credit Name *" : "Benefit Name *"}
              </label>
              <Input
                required
                placeholder={
                  dialogKind === "credit"
                    ? "e.g., $10 Monthly Dining Credit"
                    : "e.g., Priority Pass Select Lounge Access"
                }
                value={bName}
                onChange={(e) => setBName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Description</label>
              <Input
                placeholder={
                  dialogKind === "credit"
                    ? "e.g., Up to $10/month statement credit on dining purchases"
                    : "e.g., Unlimited visits for cardholder and guests"
                }
                value={bDesc}
                onChange={(e) => setBDesc(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Type</label>
                <Select
                  wrapperClassName="w-full"
                  options={
                    dialogKind === "credit"
                      ? [
                          { value: "credit", label: "Statement Credit" },
                          { value: "perk", label: "Perk / Status" },
                        ]
                      : [
                          { value: "perk", label: "Perk / Status" },
                          { value: "access", label: "Lounge / Access" },
                          { value: "insurance", label: "Insurance / Protection" },
                          { value: "credit", label: "Statement Credit" },
                        ]
                  }
                  value={bType}
                  onChange={(e) => setBType(e.target.value as Benefit["type"])}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  {dialogKind === "credit" ? "Annual Value ($)" : "Est. Annual Value ($ optional)"}
                </label>
                <Input
                  type="number"
                  min="0"
                  value={bValue}
                  onChange={(e) => setBValue(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Perceived Value ($ optional)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  placeholder={bValue ? `${bValue} (face value)` : "Same as face value"}
                  value={bPerceivedValue}
                  onChange={(e) => setBPerceivedValue(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Reset Period
                </label>
                <Select
                  wrapperClassName="w-full"
                  options={[
                    { value: "monthly", label: "Monthly" },
                    { value: "quarterly", label: "Quarterly" },
                    { value: "semi_annual", label: "Semi-Annual" },
                    { value: "annual", label: "Annual" },
                    { value: "calendar_year", label: "Calendar Year" },
                    { value: "cardmember_year", label: "Cardmember Year" },
                    { value: "four_years", label: "Every 4 Years (Global Entry)" },
                    { value: "one_time", label: "One-Time" },
                    { value: "other", label: "Other" },
                  ]}
                  value={bPeriod}
                  onChange={(e) => {
                    const p = e.target.value as BenefitResetPeriod;
                    setBPeriod(p);
                    if ((p === "annual" || p === "cardmember_year") && userCard?.renewalDate) {
                      setBResetDate(getNextAnnualRefreshDate(userCard.renewalDate, today));
                    } else {
                      setBResetDate(getNextResetDate(p, today));
                    }
                  }}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Reset Date
                </label>
                <Input
                  type="date"
                  value={bResetDate}
                  onChange={(e) => setBResetDate(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  End Date (optional)
                </label>
                <Input
                  type="date"
                  value={bEndDate}
                  onChange={(e) => setBEndDate(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  End / Sunset Note (optional)
                </label>
                <Input
                  placeholder="e.g., Ends Dec 31, 2027 (partner promo)"
                  value={bEndNote}
                  onChange={(e) => setBEndNote(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBenefitDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                {dialogKind === "credit" ? "Add Credit" : "Add Benefit"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Earn Rate Dialog */}
      <Dialog open={earnDialogOpen} onOpenChange={setEarnDialogOpen}>
        <DialogContent className="relative">
          <DialogClose onClose={() => setEarnDialogOpen(false)} />
          <DialogHeader>
            <DialogTitle>Add Earn Rate</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddEarnRate} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Category
                </label>
                <Select
                  wrapperClassName="w-full"
                  options={SPEND_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
                  value={eCategory}
                  onChange={(e) => {
                    const v = e.target.value as SpendCategory;
                    setECategory(v);
                    setELabel(SPEND_CATEGORIES.find((c) => c.value === v)?.label ?? v);
                  }}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Multiplier (x)
                </label>
                <Input
                  type="number"
                  step="0.25"
                  min="0.5"
                  value={eMultiplier}
                  onChange={(e) => setEMultiplier(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Display Label
                </label>
                <Input
                  value={eLabel}
                  onChange={(e) => setELabel(e.target.value)}
                  placeholder="e.g., U.S. Supermarkets"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Spend Cap ($ optional)
                </label>
                <Input
                  type="number"
                  min="0"
                  placeholder="No cap"
                  value={eCapAmount}
                  onChange={(e) => setECapAmount(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Cap Period
                </label>
                <Select
                  wrapperClassName="w-full"
                  options={[
                    { value: "monthly", label: "Monthly" },
                    { value: "quarterly", label: "Quarterly" },
                    { value: "annual", label: "Annual" },
                  ]}
                  value={eCapPeriod}
                  onChange={(e) =>
                    setECapPeriod(e.target.value as "monthly" | "quarterly" | "annual")
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEarnDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Earn Rate</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Upsert Transfer Partner Link Dialog */}
      <Dialog open={partnerDialogOpen} onOpenChange={setPartnerDialogOpen}>
        <DialogContent className="relative">
          <DialogClose onClose={() => setPartnerDialogOpen(false)} />
          <DialogHeader>
            <DialogTitle>Link Transfer Partner</DialogTitle>
            <DialogDescription>Set or update the transfer ratio for {card.name}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpsertTransfer} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Transfer Partner
              </label>
              <Select
                wrapperClassName="w-full"
                options={transferPartners
                  .slice()
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((p) => ({
                    value: p.id,
                    label: `${p.name} (${p.program})`,
                    icon: <PartnerLogo partner={p} size="sm" />,
                  }))}
                value={pId}
                onChange={(e) => setPId(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Partner Ratio per 1 Point (e.g. 1 = 1:1, 2 = 1:2)
                </label>
                <Input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={pRatio}
                  onChange={(e) => setPRatio(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Min Transfer (optional)
                </label>
                <Input
                  type="number"
                  min="0"
                  placeholder="e.g. 1000"
                  value={pMin}
                  onChange={(e) => setPMin(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPartnerDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Partner</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Wallet Renewal Dialog */}
      <Dialog open={walletEditOpen} onOpenChange={setWalletEditOpen}>
        <DialogContent className="relative">
          <DialogClose onClose={() => setWalletEditOpen(false)} />
          <DialogHeader>
            <DialogTitle>Wallet Settings</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!userCard) return;
              await updateUserCard(userCard.id, {
                renewalDate: wRenewal,
                notes: wNotes,
              });
              setWalletEditOpen(false);
            }}
            className="space-y-3"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Last Annual Payment / Card Open Date
              </label>
              <Input
                type="date"
                value={wRenewal}
                onChange={(e) => setWRenewal(e.target.value)}
              />
              {wRenewal && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Refreshes every year automatically. Next refresh:{" "}
                  <span className="font-semibold text-foreground">
                    {formatDate(getNextAnnualRefreshDate(wRenewal, today))}
                  </span>{" "}
                  ({daysUntil(getNextAnnualRefreshDate(wRenewal, today), today)}d left)
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Notes
              </label>
              <Input
                value={wNotes}
                onChange={(e) => setWNotes(e.target.value)}
                placeholder="Retention offers, downgrade plans, etc."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setWalletEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Unified Benefit Action Dialog */}
      <BenefitActionDialog
        benefit={liveModalBenefit}
        card={card}
        userCard={userCard}
        year={currentYear}
        open={modalBenefit !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setModalBenefit(null);
        }}
      />

      {/* Delete Benefit / Credit Warning Dialog */}
      <Dialog
        open={benefitToDelete !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen && !isDeletingBenefit) setBenefitToDelete(null);
        }}
      >
        <DialogContent className="relative max-w-md">
          <DialogClose onClose={() => !isDeletingBenefit && setBenefitToDelete(null)} />
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle>
                  Delete {benefitToDelete?.type === "credit" ? "Statement Credit" : "Benefit"}?
                </DialogTitle>
                <DialogDescription>
                  This action will remove this {benefitToDelete?.type === "credit" ? "credit" : "benefit"} from {card.name}.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {benefitToDelete && (
            <div className="space-y-3 py-1">
              <div className="rounded-lg border border-border bg-muted/50 p-3 text-sm space-y-1">
                <div className="font-semibold text-foreground">{benefitToDelete.name}</div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>{getResetPeriodLabel(benefitToDelete.resetPeriod)}</span>
                  {getBenefitPerceivedValue(benefitToDelete) > 0 && (
                    <span>
                      • {formatCurrency(getBenefitPerceivedValue(benefitToDelete))} annual value
                      {hasCustomPerceivedValue(benefitToDelete) &&
                        ` (${formatCurrency(benefitToDelete.annualValue)} face)`}
                    </span>
                  )}
                  {calculateBenefitUsedValue(benefitToDelete, currentYear) > 0 && (
                    <span className="font-medium text-amber-600 dark:text-amber-400">
                      • {formatCurrency(calculateBenefitUsedValue(benefitToDelete, currentYear))} used
                    </span>
                  )}
                </div>
                {benefitToDelete.description && (
                  <p className="pt-1 text-xs text-muted-foreground">
                    {cleanBenefitDescription(benefitToDelete.description)}
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200 space-y-1">
                <p className="font-semibold">
                  Warning: Removing this will delete it from your card and affect annual value calculations.
                </p>
                {!card.isCustom && (
                  <p className="text-muted-foreground">
                    Original default credits can be restored at any time by clicking the &ldquo;Reset Card to Default&rdquo; button.
                  </p>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isDeletingBenefit}
              onClick={() => setBenefitToDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeletingBenefit}
              onClick={async () => {
                if (!benefitToDelete) return;
                setIsDeletingBenefit(true);
                try {
                  await deleteBenefit(benefitToDelete.id);
                  setBenefitToDelete(null);
                } finally {
                  setIsDeletingBenefit(false);
                }
              }}
            >
              {isDeletingBenefit
                ? "Deleting..."
                : `Delete ${benefitToDelete?.type === "credit" ? "Credit" : "Benefit"}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Card to Default Confirmation Dialog */}
      <Dialog
        open={resetCardConfirmOpen}
        onOpenChange={(isOpen) => {
          if (!isOpen && !isResettingCard) setResetCardConfirmOpen(false);
        }}
      >
        <DialogContent className="relative max-w-md">
          <DialogClose onClose={() => !isResettingCard && setResetCardConfirmOpen(false)} />
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                <RotateCcw className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle>Reset {card.name} to Default?</DialogTitle>
                <DialogDescription>
                  Restore default credits, benefits, and earn rates from catalog.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-3 py-1">
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200 space-y-1.5">
              <p className="font-semibold">This will reset this card back to its default state:</p>
              <ul className="list-disc pl-4 space-y-1 text-muted-foreground">
                <li>Restore all original statement credits and perks from the catalog.</li>
                <li>Restore any deleted default credits.</li>
                <li>Restore original earn rates and categories.</li>
                <li>Reset all credit usage to $0 and clear monthly checkmarks.</li>
                <li>Remove any custom credits or perks added to this card.</li>
              </ul>
              <p className="pt-1 text-muted-foreground">
                Your wallet status and renewal dates will be preserved.
              </p>
            </div>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isResettingCard}
              onClick={() => setResetCardConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isResettingCard}
              onClick={async () => {
                setIsResettingCard(true);
                try {
                  await resetCardToDefault(card.id);
                  setResetCardConfirmOpen(false);
                } finally {
                  setIsResettingCard(false);
                }
              }}
            >
              {isResettingCard ? "Resetting..." : "Reset to Default"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function CardDetailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-40 animate-pulse rounded-xl bg-muted" />
          <div className="h-64 animate-pulse rounded-xl bg-muted" />
        </div>
      }
    >
      <CardDetailContent />
    </React.Suspense>
  );
}

