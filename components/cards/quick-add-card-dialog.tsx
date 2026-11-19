"use client";

import * as React from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CardArtwork } from "@/components/cards/card-artwork";
import {
  formatCurrency,
  getCurrencyLabel,
  getIssuerLabel,
  getNextResetDate,
  SPEND_CATEGORIES,
  toISODateString,
} from "@/lib/utils";
import type {
  BenefitResetPeriod,
  CardIssuer,
  CardWithDetails,
  CreditCard,
  PointsCurrency,
  SpendCategory,
  UserCard,
} from "@/lib/types";
import { Check, Plus, Search } from "lucide-react";

interface QuickAddCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cards: CardWithDetails[];
  walletByCardId: Map<string, UserCard>;
  onAddExistingCard: (cardId: string, renewalDate?: string, notes?: string) => Promise<void>;
  onCreateCustomCard: (input: {
    name: string;
    issuer: CardIssuer;
    network: CreditCard["network"];
    pointsCurrency: PointsCurrency;
    pointsCurrencyName: string;
    annualFee: number;
    color: string;
    iconEmoji: string;
    addToWallet: boolean;
    renewalDate?: string;
    earnRates?: { category: SpendCategory; categoryLabel: string; multiplier: number }[];
    benefits?: {
      name: string;
      description: string;
      type: "credit" | "perk" | "insurance" | "access";
      annualValue: number;
      resetPeriod: BenefitResetPeriod;
      resetDate: string;
    }[];
  }) => Promise<string>;
}

const ISSUER_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All Issuers" },
  { value: "chase", label: "Chase" },
  { value: "amex", label: "American Express" },
  { value: "citi", label: "Citi" },
  { value: "capital_one", label: "Capital One" },
  { value: "bilt", label: "Bilt" },
  { value: "us_bank", label: "U.S. Bank" },
  { value: "wells_fargo", label: "Wells Fargo" },
  { value: "bank_of_america", label: "Bank of America" },
  { value: "barclays", label: "Barclays" },
  { value: "custom", label: "Custom" },
];

const CURRENCY_OPTIONS: { value: PointsCurrency; label: string }[] = [
  { value: "ultimate_rewards", label: "Chase Ultimate Rewards" },
  { value: "membership_rewards", label: "Amex Membership Rewards" },
  { value: "thankyou_points", label: "Citi ThankYou Points" },
  { value: "capital_one_miles", label: "Capital One Miles" },
  { value: "bilt_points", label: "Bilt Points" },
  { value: "wells_fargo_rewards", label: "Wells Fargo Rewards" },
  { value: "us_bank_points", label: "U.S. Bank Points" },
  { value: "rove_miles", label: "Rove Miles" },
  { value: "airline_miles", label: "Airline Miles" },
  { value: "hotel_points", label: "Hotel Points" },
  { value: "cash_back", label: "Cash Back" },
  { value: "custom", label: "Custom Points" },
];

const COLOR_PRESETS = ["#18181B", "#003087", "#006FCF", "#B8860B", "#D03027", "#2E8B57", "#6D28D9", "#0F766E"];
const EMOJI_PRESETS = ["💳", "💎", "✈️", "🏨", "🍽️", "🏆", "⚡", "🌟"];

export function QuickAddCardDialog({
  open,
  onOpenChange,
  cards,
  walletByCardId,
  onAddExistingCard,
  onCreateCustomCard,
}: QuickAddCardDialogProps) {
  const [tab, setTab] = React.useState<"browse" | "custom">("browse");
  const [search, setSearch] = React.useState("");
  const [issuerFilter, setIssuerFilter] = React.useState("all");
  const defaultRenewal = React.useMemo(() => {
    const now = new Date();
    return toISODateString(new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()));
  }, []);
  const [renewalDate, setRenewalDate] = React.useState(defaultRenewal);

  // Custom card form state
  const [name, setName] = React.useState("");
  const [issuer, setIssuer] = React.useState<CardIssuer>("custom");
  const [network, setNetwork] = React.useState<CreditCard["network"]>("visa");
  const [pointsCurrency, setPointsCurrency] = React.useState<PointsCurrency>("custom");
  const [pointsCurrencyName, setPointsCurrencyName] = React.useState("Custom Points");
  const [annualFee, setAnnualFee] = React.useState("0");
  const [color, setColor] = React.useState("#18181B");
  const [iconEmoji, setIconEmoji] = React.useState("💳");
  const [topCategory, setTopCategory] = React.useState<SpendCategory>("dining");
  const [topMultiplier, setTopMultiplier] = React.useState("3");
  const [baseMultiplier, setBaseMultiplier] = React.useState("1");
  const [creditName, setCreditName] = React.useState("");
  const [creditValue, setCreditValue] = React.useState("");
  const [creditPeriod, setCreditPeriod] = React.useState<BenefitResetPeriod>("annual");
  const [submitting, setSubmitting] = React.useState(false);

  const filteredCards = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards
      .filter((c) => {
        if (issuerFilter !== "all" && c.issuer !== issuerFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          getIssuerLabel(c.issuer).toLowerCase().includes(q) ||
          c.pointsCurrencyName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aOwned = walletByCardId.has(a.id) ? 1 : 0;
        const bOwned = walletByCardId.has(b.id) ? 1 : 0;
        if (aOwned !== bOwned) return aOwned - bOwned;
        return a.name.localeCompare(b.name);
      });
  }, [cards, issuerFilter, search, walletByCardId]);

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const catInfo = SPEND_CATEGORIES.find((c) => c.value === topCategory);
      const earnRates: { category: SpendCategory; categoryLabel: string; multiplier: number }[] = [];
      const topMult = Number(topMultiplier);
      const baseMult = Number(baseMultiplier) || 1;
      if (topMult > 0 && topCategory !== "other") {
        earnRates.push({
          category: topCategory,
          categoryLabel: catInfo?.label ?? topCategory,
          multiplier: topMult,
        });
      }
      earnRates.push({
        category: "other",
        categoryLabel: "Everything Else",
        multiplier: baseMult,
      });

      const benefits =
        creditName.trim() && Number(creditValue) > 0
          ? [
              {
                name: creditName.trim(),
                description: `Annual ${creditName.trim()} benefit`,
                type: "credit" as const,
                annualValue: Number(creditValue),
                resetPeriod: creditPeriod,
                resetDate: getNextResetDate(creditPeriod),
              },
            ]
          : undefined;

      await onCreateCustomCard({
        name,
        issuer,
        network,
        pointsCurrency,
        pointsCurrencyName,
        annualFee: Number(annualFee) || 0,
        color,
        iconEmoji,
        addToWallet: true,
        renewalDate,
        earnRates,
        benefits,
      });

      setName("");
      setCreditName("");
      setCreditValue("");
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} className="max-w-2xl">
      <DialogContent className="relative">
        <DialogClose onClose={() => onOpenChange(false)} />
        <DialogHeader>
          <DialogTitle>Add Card to Wallet</DialogTitle>
          <DialogDescription>
            Pick from {cards.length} pre-loaded &amp; synced cards or create a custom card.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as "browse" | "custom")}
          defaultValue="browse"
        >
          <TabsList className="w-full">
            <TabsTrigger value="browse" className="flex-1">
              Card Database ({cards.length})
            </TabsTrigger>
            <TabsTrigger value="custom" className="flex-1">
              Create Custom Card
            </TabsTrigger>
          </TabsList>

          <TabsContent value="browse" className="mt-4 space-y-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="relative sm:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search cards (e.g., Sapphire, Gold, Venture X)..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select
                options={ISSUER_OPTIONS}
                value={issuerFilter}
                onChange={(e) => setIssuerFilter(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs">
              <span className="text-muted-foreground">Last Annual Payment / Card Open Date:</span>
              <Input
                type="date"
                value={renewalDate}
                onChange={(e) => setRenewalDate(e.target.value)}
                className="h-8 w-auto text-xs"
              />
            </div>

            <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
              {filteredCards.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No cards match your filter. Try switching to &ldquo;Create Custom Card&rdquo;.
                </p>
              ) : (
                filteredCards.map((card) => {
                  const inWallet = walletByCardId.has(card.id);
                  return (
                    <div
                      key={card.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-muted/40"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CardArtwork card={card} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold">{card.name}</span>
                            {card.isCustom && <Badge variant="outline">Custom</Badge>}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                            <span>{getIssuerLabel(card.issuer)}</span>
                            <span>•</span>
                            <span>{card.pointsCurrencyName}</span>
                            <span>•</span>
                            <span>{card.annualFee === 0 ? "No AF" : `${formatCurrency(card.annualFee)}/yr`}</span>
                          </div>
                        </div>
                      </div>

                      {inWallet ? (
                        <Badge variant="success" className="shrink-0 gap-1">
                          <Check className="h-3 w-3" />
                          In Wallet
                        </Badge>
                      ) : (
                        <Button
                          size="sm"
                          onClick={async () => {
                            await onAddExistingCard(card.id, renewalDate);
                          }}
                          className="shrink-0"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add
                        </Button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </TabsContent>

          <TabsContent value="custom" className="mt-4">
            <form onSubmit={handleCreateCustom} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Card Name *
                  </label>
                  <Input
                    required
                    placeholder="e.g., Fidelity Rewards Visa"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Issuer
                  </label>
                  <Select
                    options={ISSUER_OPTIONS.filter((o) => o.value !== "all")}
                    value={issuer}
                    onChange={(e) => setIssuer(e.target.value as CardIssuer)}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Network
                  </label>
                  <Select
                    options={[
                      { value: "visa", label: "Visa" },
                      { value: "mastercard", label: "Mastercard" },
                      { value: "amex", label: "American Express" },
                    ]}
                    value={network}
                    onChange={(e) => setNetwork(e.target.value as CreditCard["network"])}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Points Currency
                  </label>
                  <Select
                    options={CURRENCY_OPTIONS}
                    value={pointsCurrency}
                    onChange={(e) => {
                      const val = e.target.value as PointsCurrency;
                      setPointsCurrency(val);
                      setPointsCurrencyName(getCurrencyLabel(val));
                    }}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Currency Display Name
                  </label>
                  <Input
                    value={pointsCurrencyName}
                    onChange={(e) => setPointsCurrencyName(e.target.value)}
                    placeholder="Points / Cash Back"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Annual Fee ($)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={annualFee}
                    onChange={(e) => setAnnualFee(e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted-foreground">
                    Last Annual Payment / Card Open Date
                  </label>
                  <Input
                    type="date"
                    value={renewalDate}
                    onChange={(e) => setRenewalDate(e.target.value)}
                  />
                </div>
              </div>

              {/* Appearance */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Card Color
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {COLOR_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        className={`h-7 w-7 rounded-full border-2 transition-transform ${
                          color === c ? "scale-110 border-foreground" : "border-transparent"
                        }`}
                        style={{ backgroundColor: c }}
                        aria-label={`Select color ${c}`}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Icon
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {EMOJI_PRESETS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setIconEmoji(em)}
                        className={`flex h-7 w-7 items-center justify-center rounded-md border text-sm ${
                          iconEmoji === em
                            ? "border-primary bg-accent"
                            : "border-border hover:bg-muted"
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Starter Earn Rates & Credit */}
              <div className="rounded-lg border border-border p-3 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Initial Earn Rates &amp; Optional Credit
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <Select
                    options={SPEND_CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
                    value={topCategory}
                    onChange={(e) => setTopCategory(e.target.value as SpendCategory)}
                  />
                  <Input
                    type="number"
                    min="1"
                    step="0.5"
                    placeholder="Bonus Multiplier (e.g. 3)"
                    value={topMultiplier}
                    onChange={(e) => setTopMultiplier(e.target.value)}
                  />
                  <Input
                    type="number"
                    min="0.5"
                    step="0.5"
                    placeholder="Base Rate (e.g. 1)"
                    value={baseMultiplier}
                    onChange={(e) => setBaseMultiplier(e.target.value)}
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <Input
                    placeholder="Optional Credit Name"
                    value={creditName}
                    onChange={(e) => setCreditName(e.target.value)}
                  />
                  <Input
                    type="number"
                    min="0"
                    placeholder="Annual Value ($)"
                    value={creditValue}
                    onChange={(e) => setCreditValue(e.target.value)}
                  />
                  <Select
                    options={[
                      { value: "annual", label: "Annual" },
                      { value: "monthly", label: "Monthly" },
                      { value: "quarterly", label: "Quarterly" },
                      { value: "semi_annual", label: "Semi-Annual" },
                      { value: "calendar_year", label: "Calendar Year" },
                      { value: "cardmember_year", label: "Cardmember Year" },
                      { value: "four_years", label: "Every 4 Years (Global Entry)" },
                      { value: "one_time", label: "One-Time" },
                      { value: "other", label: "Other" },
                    ]}
                    value={creditPeriod}
                    onChange={(e) => setCreditPeriod(e.target.value as BenefitResetPeriod)}
                  />
                </div>
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting || !name.trim()}>
                  {submitting ? "Creating..." : "Create & Add to Wallet"}
                </Button>
              </DialogFooter>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

