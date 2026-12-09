"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useBreakEven } from "@/lib/hooks/use-break-even";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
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
  daysUntil,
  formatCurrency,
  formatDate,
  getBenefitPerceivedValue,
  getNextAnnualRefreshDate,
  getNextResetDate,
  getResetPeriodLabel,
  hasCustomPerceivedValue,
  isBenefitEnded,
  parseLocalDate,
  SPEND_CATEGORIES,
} from "@/lib/utils";
import { DetailHero } from "@/components/cards/detail-hero";
import { PartnerLogo } from "@/components/partners/partner-logo";
import { BenefitActionDialog } from "@/components/cards/benefit-action-dialog";
import {
  collectBenefitSunsetNotices,
  SunsetNoticesCard,
} from "@/components/cards/sunset-notices-card";
import { useReferralLinks } from "@/lib/referral-links";
import type { Benefit, BenefitResetPeriod, SpendCategory } from "@/lib/types";
import { AlertTriangle, ArrowLeft, RotateCcw } from "lucide-react";

function TabPanelSkeleton() {
  return (
    <div className="space-y-4">
      <div
        className="h-12 animate-pulse rounded-lg border border-default"
        style={{ backgroundColor: "var(--bg-surface)" }}
      />
      <div className="grid gap-3.5 md:grid-cols-2">
        <div
          className="h-36 animate-pulse rounded-lg border border-default"
          style={{ backgroundColor: "var(--bg-surface)" }}
        />
        <div
          className="h-36 animate-pulse rounded-lg border border-default"
          style={{ backgroundColor: "var(--bg-surface)" }}
        />
      </div>
    </div>
  );
}

const DetailCreditsTab = dynamic(
  () => import("@/components/cards/detail-credits-tab").then((m) => m.DetailCreditsTab),
  { loading: () => <TabPanelSkeleton /> }
);

const DetailBenefitsTab = dynamic(
  () => import("@/components/cards/detail-benefits-tab").then((m) => m.DetailBenefitsTab),
  { loading: () => <TabPanelSkeleton /> }
);

const DetailEarnTab = dynamic(
  () => import("@/components/cards/detail-earn-tab").then((m) => m.DetailEarnTab),
  { loading: () => <TabPanelSkeleton /> }
);

const DetailPartnersTab = dynamic(
  () => import("@/components/cards/detail-partners-tab").then((m) => m.DetailPartnersTab),
  { loading: () => <TabPanelSkeleton /> }
);

function CardDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const cardId = params?.id;

  const {
    loading,
    todayStr,
    cardDetailsMap,
    walletByCardId,
    activeWalletCards,
    optimizerMonthlySpend,
    pointValuations,
    programValuations,
    transferPartners,
    transferEcosystems,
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

  const {
    mode: breakEvenMode,
    setMode: setBreakEvenMode,
    getCardBreakEven,
  } = useBreakEven({
    activeWalletCards,
    optimizerMonthlySpend,
    pointValuations,
    programValuations,
    transferPartners,
    transferEcosystems,
    todayStr,
    loading,
  });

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
      card ? card.benefits.filter((b) => b.type === "credit" && !isBenefitEnded(b, today)) : [],
    [card, today]
  );
  const benefits = React.useMemo(
    () =>
      card ? card.benefits.filter((b) => b.type !== "credit" && !isBenefitEnded(b, today)) : [],
    [card, today]
  );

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

  const cardBreakEven = getCardBreakEven(card);
  const cardBonuses = activeBonuses.filter((b) => b.cardId === card.id);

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
      <DetailHero
        card={card}
        userCard={userCard}
        today={today}
        benefitsCount={benefits.length}
        cardReferralUrl={cardReferralUrl}
        cardBreakEven={cardBreakEven}
        breakEvenMode={breakEvenMode}
        onBreakEvenModeChange={setBreakEvenMode}
        onOpenResetCard={() => setResetCardConfirmOpen(true)}
        onDeleteCustomCard={handleDeleteCustom}
        onOpenWalletEdit={() => {
          if (!userCard) return;
          setWRenewal(userCard.renewalDate || "");
          setWNotes(userCard.notes || "");
          setWalletEditOpen(true);
        }}
        onAddCardToWallet={() => addCardToWallet(card.id)}
        onRemoveCardFromWallet={(userCardId) => removeCardFromWallet(userCardId)}
      />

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

        <TabsContent value="credits" className="mt-4">
          <DetailCreditsTab
            card={card}
            userCard={userCard}
            credits={credits}
            currentYear={currentYear}
            currentMonth={currentMonth}
            today={today}
            onAddCredit={openAddCredit}
            onEditBenefit={setModalBenefit}
            onDeleteBenefit={setBenefitToDelete}
            onOpenResetCard={() => setResetCardConfirmOpen(true)}
          />
        </TabsContent>

        <TabsContent value="benefits" className="mt-4">
          <DetailBenefitsTab
            card={card}
            userCard={userCard}
            benefits={benefits}
            currentYear={currentYear}
            currentMonth={currentMonth}
            currentQuarter={currentQuarter}
            today={today}
            onAddBenefit={openAddBenefit}
            onEditBenefit={setModalBenefit}
            onDeleteBenefit={setBenefitToDelete}
            onOpenResetCard={() => setResetCardConfirmOpen(true)}
            onSetBenefitMonthCompletion={setBenefitMonthCompletion}
            onSetAllBenefitMonthsCompletion={setAllBenefitMonthsCompletion}
            onSetBenefitQuarterCompletion={setBenefitQuarterCompletion}
            onSetAllBenefitQuartersCompletion={setAllBenefitQuartersCompletion}
            onUpdateBenefitUsage={updateBenefitUsage}
          />
        </TabsContent>

        <TabsContent value="earn" className="mt-4">
          <DetailEarnTab
            card={card}
            onOpenAddEarnRate={() => setEarnDialogOpen(true)}
            onDeleteEarnRate={deleteEarnRate}
            onOpenResetCard={() => setResetCardConfirmOpen(true)}
          />
        </TabsContent>

        <TabsContent value="partners" className="mt-4">
          <DetailPartnersTab
            card={card}
            cardBonuses={cardBonuses}
            onAddPartner={() => {
              setPId(transferPartners[0]?.id ?? "");
              setPRatio("1");
              setPMin("");
              setPartnerDialogOpen(true);
            }}
            onEditPartner={(tr) => {
              setPId(tr.partnerId);
              setPRatio(String(tr.ratio));
              setPMin(tr.minTransfer ? String(tr.minTransfer) : "");
              setPartnerDialogOpen(true);
            }}
            onDeletePartner={deleteCardTransfer}
          />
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
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Description
              </label>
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
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Notes</label>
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
                  This action will remove this{" "}
                  {benefitToDelete?.type === "credit" ? "credit" : "benefit"} from {card.name}.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {benefitToDelete && (
            <div className="space-y-3 py-1">
              <div className="space-y-1 rounded-lg border border-border bg-muted/50 p-3 text-sm">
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
                      • {formatCurrency(calculateBenefitUsedValue(benefitToDelete, currentYear))}{" "}
                      used
                    </span>
                  )}
                </div>
                {benefitToDelete.description && (
                  <p className="pt-1 text-xs text-muted-foreground">
                    {cleanBenefitDescription(benefitToDelete.description)}
                  </p>
                )}
              </div>

              <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                <p className="font-semibold">
                  Warning: Removing this will delete it from your card and affect annual value
                  calculations.
                </p>
                {!card.isCustom && (
                  <p className="text-muted-foreground">
                    Original default credits can be restored at any time by clicking the &ldquo;Reset
                    Card to Default&rdquo; button.
                  </p>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="flex-col gap-2 sm:flex-row">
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
            <div className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <p className="font-semibold">This will reset this card back to its default state:</p>
              <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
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

          <DialogFooter className="flex-col gap-2 sm:flex-row">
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
