"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  cn,
  formatCurrency,
  formatDate,
  formatRatio,
  getBenefitAnnualLabel,
  getCardSurfaceGradient,
  getIssuerLabel,
  getNextResetDate,
  getResetPeriodLabel,
  isLightHexColor,
  SPEND_CATEGORIES,
} from "@/lib/utils";
import { CardArtwork } from "@/components/cards/card-artwork";
import { PartnerLogo } from "@/components/partners/partner-logo";
import type { Benefit, BenefitResetPeriod, SpendCategory } from "@/lib/types";
import {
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
    cardDetailsMap,
    walletByCardId,
    transferPartners,
    activeBonuses,
    addCardToWallet,
    removeCardFromWallet,
    updateUserCard,
    deleteCustomCard,
    updateBenefitUsage,
    advanceBenefitPeriod,
    addBenefit,
    deleteBenefit,
    addEarnRate,
    deleteEarnRate,
    upsertCardTransfer,
    deleteCardTransfer,
  } = useTrackerData();

  const card = cardId ? cardDetailsMap.get(cardId) : undefined;
  const userCard = cardId ? walletByCardId.get(cardId) : undefined;

  // Add Benefit dialog
  const [benefitDialogOpen, setBenefitDialogOpen] = React.useState(false);
  const [bName, setBName] = React.useState("");
  const [bDesc, setBDesc] = React.useState("");
  const [bType, setBType] = React.useState<Benefit["type"]>("credit");
  const [bValue, setBValue] = React.useState("100");
  const [bPeriod, setBPeriod] = React.useState<BenefitResetPeriod>("annual");
  const [bResetDate, setBResetDate] = React.useState("");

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

  // Custom benefit usage modal
  const [usageEditing, setUsageEditing] = React.useState<Benefit | null>(null);
  const [usageValue, setUsageValue] = React.useState("0");
  const [usageDate, setUsageDate] = React.useState("");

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

  const creditBenefits = card.benefits.filter((b) => b.annualValue > 0);
  const totalBenefitValue = creditBenefits.reduce((sum, b) => sum + b.annualValue, 0);
  const totalUsedValue = creditBenefits.reduce(
    (sum, b) => sum + Math.min(b.usedValue, b.annualValue),
    0
  );
  const netUsed = totalUsedValue - card.annualFee;
  const netMax = totalBenefitValue - card.annualFee;

  const cardBonuses = activeBonuses.filter((b) => b.cardId === card.id);
  const isLightBanner = isLightHexColor(card.color);

  const handleAddBenefit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bName.trim()) return;
    await addBenefit({
      cardId: card.id,
      name: bName.trim(),
      description: bDesc.trim(),
      type: bType,
      annualValue: Number(bValue) || 0,
      usedValue: 0,
      resetPeriod: bPeriod,
      resetDate: bResetDate,
    });
    setBName("");
    setBDesc("");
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

  const handleSaveUsage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usageEditing) return;
    await updateBenefitUsage(usageEditing.id, Number(usageValue) || 0, usageDate);
    setUsageEditing(null);
  };

  const handleDeleteCustom = async () => {
    await deleteCustomCard(card.id);
    router.push("/cards");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/cards"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Cards
        </Link>

        {card.isCustom && (
          <Button variant="destructive" size="sm" onClick={handleDeleteCustom}>
            <Trash2 className="h-3.5 w-3.5" />
            Delete Custom Card
          </Button>
        )}
      </div>

      {/* Hero Card Banner */}
      <div
        className={cn("rounded-2xl p-6 shadow-md", isLightBanner ? "text-zinc-950" : "text-white")}
        style={{
          background: getCardSurfaceGradient(card.color),
        }}
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
            {card.imageUrl && (
              <CardArtwork card={card} size="hero" className="shrink-0" />
            )}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {!card.imageUrl && <span className="text-3xl">{card.iconEmoji}</span>}
                <span
                  className={cn(
                    "rounded px-2 py-0.5 text-xs font-semibold uppercase tracking-wider",
                    isLightBanner ? "bg-black/10 text-zinc-900" : "bg-white/15 text-white"
                  )}
                >
                  {getIssuerLabel(card.issuer)}
                </span>
                <span
                  className={cn(
                    "rounded px-2 py-0.5 text-xs font-semibold uppercase tracking-wider",
                    isLightBanner ? "bg-black/10 text-zinc-900" : "bg-white/15 text-white"
                  )}
                >
                  {card.network}
                </span>
                {card.isCustom && (
                  <span
                    className={cn(
                      "rounded px-2 py-0.5 text-xs font-semibold",
                      isLightBanner ? "bg-black/15 text-zinc-950" : "bg-white/20 text-white"
                    )}
                  >
                    Custom Card
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{card.name}</h1>
              <p className={cn("text-sm", isLightBanner ? "text-zinc-800" : "text-white/85")}>
                Earns <span className="font-semibold">{card.pointsCurrencyName}</span> • Annual Fee:{" "}
                <span className="font-semibold">
                  {card.annualFee === 0 ? "$0" : formatCurrency(card.annualFee)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {userCard ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setWRenewal(userCard.renewalDate);
                    setWNotes(userCard.notes || "");
                    setWalletEditOpen(true);
                  }}
                >
                  <Calendar className="h-4 w-4" />
                  Renews {formatDate(userCard.renewalDate)}
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => removeCardFromWallet(userCard.id)}
                >
                  Remove from Wallet
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={() => addCardToWallet(card.id)}>
                <Plus className="h-4 w-4" />
                Add to My Wallet
              </Button>
            )}
          </div>
        </div>

        {/* Break-even Quick Bar */}
        <div
          className={cn(
            "mt-6 grid gap-3 border-t pt-4 sm:grid-cols-3",
            isLightBanner ? "border-black/15" : "border-white/15"
          )}
        >
          <div>
            <div className={cn("text-xs", isLightBanner ? "text-zinc-700" : "text-white/75")}>
              Annual Benefit Value
            </div>
            <div className="text-xl font-bold">{formatCurrency(totalBenefitValue)}</div>
          </div>
          <div>
            <div className={cn("text-xs", isLightBanner ? "text-zinc-700" : "text-white/75")}>
              Used So Far
            </div>
            <div className="text-xl font-bold">{formatCurrency(totalUsedValue)}</div>
          </div>
          <div>
            <div className={cn("text-xs", isLightBanner ? "text-zinc-700" : "text-white/75")}>
              Break-Even (Used - Annual Fee)
            </div>
            <div className="text-xl font-bold">
              {netUsed >= 0 ? `+${formatCurrency(netUsed)}` : formatCurrency(netUsed)}
              <span
                className={cn(
                  "ml-1.5 text-xs font-normal",
                  isLightBanner ? "text-zinc-700" : "text-white/75"
                )}
              >
                (max {netMax >= 0 ? `+${formatCurrency(netMax)}` : formatCurrency(netMax)})
              </span>
            </div>
          </div>
        </div>
      </div>

      {userCard?.notes && (
        <div className="rounded-lg border border-border bg-muted/40 px-4 py-2.5 text-sm">
          <span className="font-medium text-muted-foreground">Wallet Note: </span>
          {userCard.notes}
        </div>
      )}

      {(card.signupBonus || card.applicationRules) && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-emerald-500" />
                Live CardAPI Offer &amp; Eligibility Details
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
      <Tabs defaultValue="benefits">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="benefits">Benefits &amp; Credits ({card.benefits.length})</TabsTrigger>
          <TabsTrigger value="earn">Earn Rates ({card.earnRates.length})</TabsTrigger>
          <TabsTrigger value="partners">
            Transfer Partners ({card.transfers.length})
          </TabsTrigger>
        </TabsList>

        {/* Benefits Tab */}
        <TabsContent value="benefits" className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Credits, Perks &amp; Protections</h2>
            <Button
              size="sm"
              onClick={() => {
                setBPeriod("annual");
                setBResetDate(getNextResetDate("annual"));
                setBenefitDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Benefit
            </Button>
          </div>

          {card.benefits.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                No benefits tracked for this card yet. Add a custom credit or perk above.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {card.benefits.map((b) => {
                const isCreditOrValued = b.annualValue > 0;
                const remaining = Math.max(0, b.annualValue - b.usedValue);
                const isFull = isCreditOrValued && b.usedValue >= b.annualValue;
                const detailsText =
                  b.description || (isCreditOrValued ? getBenefitAnnualLabel(b) : "");

                return (
                  <Card key={b.id}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <CardTitle className="text-base">{b.name}</CardTitle>
                            <Badge variant="outline" className="capitalize">
                              {b.type}
                            </Badge>
                          </div>
                          {detailsText && (
                            <CardDescription className="mt-1">{detailsText}</CardDescription>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteBenefit(b.id)}
                          className="text-muted-foreground hover:text-red-600"
                          title="Delete benefit"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-3">
                      {isCreditOrValued && (
                        <>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">
                              Used: {formatCurrency(b.usedValue)} / {formatCurrency(b.annualValue)} annual
                            </span>
                            <span
                              className={cn(
                                "font-semibold",
                                isFull
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-foreground"
                              )}
                            >
                              {isFull ? "Fully Used" : `${formatCurrency(remaining)} remaining`}
                            </span>
                          </div>
                          <Progress value={b.usedValue} max={b.annualValue} />
                        </>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
                        <span>
                          {getResetPeriodLabel(b.resetPeriod)} • Resets {formatDate(b.resetDate)}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isCreditOrValued && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setUsageEditing(b);
                                  setUsageValue(String(b.usedValue));
                                  setUsageDate(b.resetDate);
                                }}
                              >
                                <Pencil className="h-3 w-3" />
                                Edit Usage
                              </Button>
                              {!isFull && (
                                <Button
                                  size="sm"
                                  onClick={() => updateBenefitUsage(b.id, b.annualValue)}
                                >
                                  <Check className="h-3 w-3" />
                                  Mark Used
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => advanceBenefitPeriod(b)}
                                title="Reset used amount to $0 and advance to next reset period"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Next Period
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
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

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {card.earnRates.map((rate) => (
              <Card key={rate.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground text-base font-bold">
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
                    size="sm"
                    variant="ghost"
                    onClick={() => deleteEarnRate(rate.id)}
                    className="text-muted-foreground hover:text-red-600"
                    title="Delete earn rate"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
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
                            <span className="font-mono font-semibold text-foreground">
                              {formatRatio(tr.ratio, bonus?.bonusPercent ?? 0)}
                            </span>
                            {bonus && (
                              <>
                                <Badge variant="success" className="text-[10px]">
                                  +{bonus.bonusPercent}% bonus
                                </Badge>
                                <span className="text-[11px] text-muted-foreground">
                                  (base <span className="font-mono">{formatRatio(tr.ratio)}</span>)
                                </span>
                              </>
                            )}
                            {tr.minTransfer && <span>• Min {tr.minTransfer}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setPId(tr.partnerId);
                            setPRatio(String(tr.ratio));
                            setPMin(tr.minTransfer ? String(tr.minTransfer) : "");
                            setPartnerDialogOpen(true);
                          }}
                          title="Edit ratio"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteCardTransfer(tr.id)}
                          className="text-muted-foreground hover:text-red-600"
                          title="Remove partner"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      {/* Edit Benefit Usage Dialog */}
      <Dialog
        open={usageEditing !== null}
        onOpenChange={(open) => !open && setUsageEditing(null)}
      >
        <DialogContent className="relative">
          <DialogClose onClose={() => setUsageEditing(null)} />
          <DialogHeader>
            <DialogTitle>Update Benefit Usage</DialogTitle>
            <DialogDescription>
              {usageEditing?.name} ({usageEditing ? getBenefitAnnualLabel(usageEditing) : ""})
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveUsage} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Used Value ($)
              </label>
              <Input
                type="number"
                min="0"
                step="1"
                value={usageValue}
                onChange={(e) => setUsageValue(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                Next Reset / Expiration Date
              </label>
              <Input
                type="date"
                value={usageDate}
                onChange={(e) => setUsageDate(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setUsageEditing(null)}>
                Cancel
              </Button>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Benefit Dialog */}
      <Dialog open={benefitDialogOpen} onOpenChange={setBenefitDialogOpen}>
        <DialogContent className="relative">
          <DialogClose onClose={() => setBenefitDialogOpen(false)} />
          <DialogHeader>
            <DialogTitle>Add Benefit or Credit</DialogTitle>
            <DialogDescription>Track an additional perk or statement credit for {card.name}.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddBenefit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Name *</label>
              <Input
                required
                placeholder="e.g., $10 Monthly Dining Credit"
                value={bName}
                onChange={(e) => setBName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">Description</label>
              <Input
                placeholder="Optional details..."
                value={bDesc}
                onChange={(e) => setBDesc(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">Type</label>
                <Select
                  options={[
                    { value: "credit", label: "Credit" },
                    { value: "perk", label: "Perk" },
                    { value: "access", label: "Lounge / Access" },
                    { value: "insurance", label: "Insurance" },
                  ]}
                  value={bType}
                  onChange={(e) => setBType(e.target.value as Benefit["type"])}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Annual Value ($)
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
                  Reset Period
                </label>
                <Select
                  options={[
                    { value: "monthly", label: "Monthly" },
                    { value: "quarterly", label: "Quarterly" },
                    { value: "semi_annual", label: "Semi-Annual" },
                    { value: "annual", label: "Annual" },
                    { value: "calendar_year", label: "Calendar Year" },
                    { value: "cardmember_year", label: "Cardmember Year" },
                  ]}
                  value={bPeriod}
                  onChange={(e) => {
                    const p = e.target.value as BenefitResetPeriod;
                    setBPeriod(p);
                    setBResetDate(getNextResetDate(p));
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
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBenefitDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add Benefit</Button>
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
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted-foreground">
                  Category
                </label>
                <Select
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
                options={transferPartners
                  .slice()
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((p) => ({
                    value: p.id,
                    label: `${p.logoEmoji} ${p.name} (${p.program})`,
                  }))}
                value={pId}
                onChange={(e) => setPId(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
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
                Renewal Date
              </label>
              <Input
                type="date"
                value={wRenewal}
                onChange={(e) => setWRenewal(e.target.value)}
              />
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

