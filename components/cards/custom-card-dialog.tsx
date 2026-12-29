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
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import {
  getCardIssuerDisplayLabel,
  isValidIsoDateString,
  parseBoundedNumber,
} from "@/lib/input-validation";
import {
  formatCurrency,
  generateId,
  getCategoryLabel,
  getCurrencyLabel,
  getNextResetDate,
  getResetPeriodLabel,
  SPEND_CATEGORIES,
  toISODateString,
} from "@/lib/utils";
import type {
  BenefitResetPeriod,
  CardIssuer,
  CreditCard,
  PointsCurrency,
  SpendCategory,
} from "@/lib/types";
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";

export interface CustomCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (cardId: string) => void;
  defaultRenewalDate?: string;
  onCreateCustomCard?: (input: {
    name: string;
    issuer: CardIssuer;
    customIssuerName?: string;
    network: CreditCard["network"];
    pointsCurrency: PointsCurrency;
    pointsCurrencyName: string;
    annualFee: number;
    color: string;
    iconEmoji: string;
    addToWallet: boolean;
    renewalDate?: string;
    earnRates?: {
      category: SpendCategory;
      categoryLabel: string;
      multiplier: number;
      capAmount?: number;
      capPeriod?: "monthly" | "quarterly" | "annual";
    }[];
    benefits?: {
      name: string;
      description: string;
      type: "credit" | "perk" | "insurance" | "access";
      annualValue: number;
      perceivedValue?: number;
      resetPeriod: BenefitResetPeriod;
      resetDate: string;
      endDate?: string;
      endNote?: string;
    }[];
  }) => Promise<string>;
}

export interface DynamicEarnRateRow {
  id: string;
  category: SpendCategory;
  multiplier: string;
  capAmount?: string;
  capPeriod?: "monthly" | "quarterly" | "annual";
}

export interface DynamicCreditRow {
  id: string;
  name: string;
  annualValue: string;
  perceivedValue?: string;
  resetPeriod: BenefitResetPeriod;
  description?: string;
  endDate?: string;
  endNote?: string;
}

interface ToastNotification {
  type: "success" | "error";
  title: string;
  message: string;
}

const COMMON_ISSUER_OPTIONS: { value: CardIssuer; label: string }[] = [
  { value: "chase", label: "Chase" },
  { value: "amex", label: "Amex" },
  { value: "capital_one", label: "Capital One" },
  { value: "citi", label: "Citi" },
  { value: "bilt", label: "Bilt" },
  { value: "us_bank", label: "U.S. Bank" },
  { value: "wells_fargo", label: "Wells Fargo" },
  { value: "bank_of_america", label: "Bank of America" },
  { value: "barclays", label: "Barclays" },
  { value: "discover", label: "Discover" },
  { value: "custom", label: "Other / Custom Issuer" },
];

const NETWORK_OPTIONS: { value: CreditCard["network"]; label: string }[] = [
  { value: "visa", label: "Visa" },
  { value: "mastercard", label: "Mastercard" },
  { value: "amex", label: "Amex" },
  { value: "discover", label: "Discover" },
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

const RESET_PERIOD_OPTIONS: { value: BenefitResetPeriod; label: string }[] = [
  { value: "annual", label: "Annual" },
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "semi_annual", label: "Semi-Annual" },
  { value: "calendar_year", label: "Calendar Year" },
  { value: "cardmember_year", label: "Cardmember Year" },
  { value: "four_years", label: "Every 4 Years (e.g. Global Entry)" },
  { value: "one_time", label: "One-Time" },
  { value: "other", label: "Other" },
];

const COLOR_PRESETS = [
  { hex: "#18181B", name: "Zinc Obsidian" },
  { hex: "#003087", name: "Sapphire Blue" },
  { hex: "#006FCF", name: "Centurion Blue" },
  { hex: "#B8860B", name: "Venture Gold" },
  { hex: "#D03027", name: "Citi Red" },
  { hex: "#2E8B57", name: "Emerald Green" },
  { hex: "#6D28D9", name: "Royal Purple" },
  { hex: "#0F766E", name: "Deep Teal" },
  { hex: "#475569", name: "Titanium Slate" },
  { hex: "#831843", name: "Wine Rose" },
];

const EMOJI_PRESETS = ["💳", "💎", "✈️", "🏨", "🍽️", "🏆", "⚡", "🌟", "🛍️", "💼", "🚗", "🛡️"];

export function CustomCardDialog({
  open,
  onOpenChange,
  onSuccess,
  defaultRenewalDate,
  onCreateCustomCard,
}: CustomCardDialogProps) {
  const isHydrated = useHydrated();
  const trackerData = useTrackerData();
  const createCardFn = onCreateCustomCard || trackerData.createCustomCard;

  // Form states
  const [name, setName] = React.useState("");
  const [issuer, setIssuer] = React.useState<CardIssuer>("chase");
  const [customIssuerName, setCustomIssuerName] = React.useState("");
  const [network, setNetwork] = React.useState<CreditCard["network"]>("visa");
  const [pointsCurrency, setPointsCurrency] = React.useState<PointsCurrency>("ultimate_rewards");
  const [pointsCurrencyName, setPointsCurrencyName] = React.useState("Chase Ultimate Rewards");
  const [annualFee, setAnnualFee] = React.useState("0");
  const [renewalDate, setRenewalDate] = React.useState(() => {
    return defaultRenewalDate || toISODateString(new Date());
  });
  const [color, setColor] = React.useState("#18181B");
  const [iconEmoji, setIconEmoji] = React.useState("💳");
  const [addToWallet, setAddToWallet] = React.useState(true);

  // Dynamic Earn Rates
  const [baseMultiplier, setBaseMultiplier] = React.useState("1");
  const [earnRates, setEarnRates] = React.useState<DynamicEarnRateRow[]>([
    { id: "row-1", category: "dining", multiplier: "3" },
  ]);

  // Dynamic Statement Credits
  const [credits, setCredits] = React.useState<DynamicCreditRow[]>([]);

  // Toast / status notification
  const [toast, setToast] = React.useState<ToastNotification | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [hasSubmittedSuccess, setHasSubmittedSuccess] = React.useState(false);
  const closeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clear pending close timer on unmount
  React.useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // Auto-dismiss toast timer
  React.useEffect(() => {
    if (!toast) return;
    if (toast.type === "success") {
      const timer = setTimeout(() => {
        setToast(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      setToast(null);
    }, 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Handle Issuer Change with smart currency and network defaults
  const handleIssuerChange = (newIssuer: CardIssuer) => {
    setIssuer(newIssuer);
    if (newIssuer === "chase") {
      setPointsCurrency("ultimate_rewards");
      setPointsCurrencyName("Chase Ultimate Rewards");
      setNetwork("visa");
    } else if (newIssuer === "amex") {
      setPointsCurrency("membership_rewards");
      setPointsCurrencyName("Amex Membership Rewards");
      setNetwork("amex");
    } else if (newIssuer === "capital_one") {
      setPointsCurrency("capital_one_miles");
      setPointsCurrencyName("Capital One Miles");
      setNetwork("visa");
    } else if (newIssuer === "citi") {
      setPointsCurrency("thankyou_points");
      setPointsCurrencyName("Citi ThankYou Points");
      setNetwork("mastercard");
    } else if (newIssuer === "bilt") {
      setPointsCurrency("bilt_points");
      setPointsCurrencyName("Bilt Points");
      setNetwork("mastercard");
    } else if (newIssuer === "wells_fargo") {
      setPointsCurrency("wells_fargo_rewards");
      setPointsCurrencyName("Wells Fargo Rewards");
      setNetwork("visa");
    } else if (newIssuer === "us_bank") {
      setPointsCurrency("us_bank_points");
      setPointsCurrencyName("U.S. Bank Points");
      setNetwork("visa");
    } else if (newIssuer === "discover") {
      setPointsCurrency("cash_back");
      setPointsCurrencyName("Cash Back");
      setNetwork("discover");
    } else if (newIssuer === "custom") {
      setPointsCurrency("custom");
      setPointsCurrencyName("Points");
    }
  };

  const handleCurrencyChange = (newCurrency: PointsCurrency) => {
    setPointsCurrency(newCurrency);
    setPointsCurrencyName(getCurrencyLabel(newCurrency));
  };

  // Earn rate row helpers
  const handleAddEarnRate = () => {
    // Pick next unselected category if possible
    const usedCategories = new Set(earnRates.map((r) => r.category));
    const nextCategory =
      SPEND_CATEGORIES.find((c) => c.value !== "other" && !usedCategories.has(c.value))?.value ||
      "travel";

    setEarnRates((prev) => [
      ...prev,
      {
        id: generateId(),
        category: nextCategory,
        multiplier: "2",
      },
    ]);
  };

  const handleRemoveEarnRate = (id: string) => {
    setEarnRates((prev) => prev.filter((r) => r.id !== id));
  };

  const handleUpdateEarnRate = (id: string, patch: Partial<DynamicEarnRateRow>) => {
    setEarnRates((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  // Credit row helpers
  const handleAddCredit = () => {
    setCredits((prev) => [
      ...prev,
      {
        id: generateId(),
        name: "",
        annualValue: "",
        perceivedValue: "",
        resetPeriod: "annual",
        description: "",
        endDate: "",
        endNote: "",
      },
    ]);
  };

  const handleRemoveCredit = (id: string) => {
    setCredits((prev) => prev.filter((c) => c.id !== id));
  };

  const handleUpdateCredit = (id: string, patch: Partial<DynamicCreditRow>) => {
    setCredits((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  // Reset form to defaults
  const resetForm = () => {
    setName("");
    setIssuer("chase");
    setCustomIssuerName("");
    setNetwork("visa");
    setPointsCurrency("ultimate_rewards");
    setPointsCurrencyName("Chase Ultimate Rewards");
    setAnnualFee("0");
    setRenewalDate(defaultRenewalDate || toISODateString(new Date()));
    setColor("#18181B");
    setIconEmoji("💳");
    setAddToWallet(true);
    setBaseMultiplier("1");
    setEarnRates([{ id: "row-1", category: "dining", multiplier: "3" }]);
    setCredits([]);
    setToast(null);
    setHasSubmittedSuccess(false);
  };

  // Render-time reset when dialog transitions to open (React 19 compliant)
  const [prevOpen, setPrevOpen] = React.useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open) {
      resetForm();
    }
  }

  const handleClose = () => {
    if (isSubmitting) return;
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    onOpenChange(false);
  };

  // Form submission with comprehensive validation
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || hasSubmittedSuccess) return;

    // 1. Validate Card Name
    const trimmedName = name.trim();
    if (!trimmedName) {
      setToast({
        type: "error",
        title: "Card Name Required",
        message: "Please enter a name for your custom credit card.",
      });
      return;
    }

    // 2. Validate Annual Fee
    const feeResult = parseBoundedNumber(annualFee, {
      min: 0,
      max: 100000,
      label: "Annual fee",
    });
    if (!feeResult.ok) {
      setToast({
        type: "error",
        title: "Invalid Annual Fee",
        message: feeResult.reason,
      });
      return;
    }
    const parsedFee = feeResult.value;

    // 3. Validate Renewal Date
    if (addToWallet && !isValidIsoDateString(renewalDate)) {
      setToast({
        type: "error",
        title: "Renewal Date Required",
        message: "Please select a valid annual payment or card opening date.",
      });
      return;
    }

    // 4. Validate Earn Rates
    const compiledRates: {
      category: SpendCategory;
      categoryLabel: string;
      multiplier: number;
      capAmount?: number;
      capPeriod?: "monthly" | "quarterly" | "annual";
    }[] = [];

    for (const rate of earnRates) {
      const multResult = parseBoundedNumber(rate.multiplier, {
        min: 0,
        exclusiveMin: true,
        max: 100,
        label: `${getCategoryLabel(rate.category)} multiplier`,
      });
      if (!multResult.ok) {
        setToast({
          type: "error",
          title: "Invalid Earn Rate Multiplier",
          message: multResult.reason,
        });
        return;
      }

      let parsedCap: number | undefined;
      if (rate.capAmount?.trim()) {
        const capResult = parseBoundedNumber(rate.capAmount, {
          min: 1,
          max: 10000000,
          label: `${getCategoryLabel(rate.category)} spend cap`,
        });
        if (!capResult.ok) {
          setToast({
            type: "error",
            title: "Invalid Spend Cap",
            message: capResult.reason,
          });
          return;
        }
        parsedCap = capResult.value;
      }

      compiledRates.push({
        category: rate.category,
        categoryLabel: getCategoryLabel(rate.category),
        multiplier: multResult.value,
        ...(parsedCap !== undefined
          ? {
              capAmount: parsedCap,
              capPeriod: rate.capPeriod || "annual",
            }
          : {}),
      });
    }

    // Include base rate for "other" if not already present
    const hasOther = compiledRates.some((r) => r.category === "other");
    if (!hasOther) {
      const baseResult = parseBoundedNumber(baseMultiplier, {
        min: 0,
        exclusiveMin: true,
        max: 100,
        label: "Base multiplier",
      });
      if (!baseResult.ok) {
        setToast({
          type: "error",
          title: "Invalid Base Multiplier",
          message: baseResult.reason,
        });
        return;
      }
      compiledRates.push({
        category: "other",
        categoryLabel: "Everything Else",
        multiplier: baseResult.value,
      });
    }

    // 5. Validate Statement Credits
    const compiledCredits: {
      name: string;
      description: string;
      type: "credit";
      annualValue: number;
      perceivedValue?: number;
      resetPeriod: BenefitResetPeriod;
      resetDate: string;
      endDate?: string;
      endNote?: string;
    }[] = [];

    for (const cred of credits) {
      const credName = cred.name.trim();
      const annualRaw = cred.annualValue.trim();
      const perceivedRaw = cred.perceivedValue?.trim() ?? "";
      const descRaw = cred.description?.trim() ?? "";
      const trimmedEndDate = cred.endDate?.trim() || undefined;
      const trimmedEndNote = cred.endNote?.trim() || undefined;
      const hasAnyField = Boolean(
        credName || annualRaw || perceivedRaw || descRaw || trimmedEndDate || trimmedEndNote
      );

      if (!credName && hasAnyField) {
        setToast({
          type: "error",
          title: "Benefit Name Missing",
          message: "Please provide a name for each statement credit row with entered details.",
        });
        return;
      }

      if (credName) {
        const valResult = parseBoundedNumber(annualRaw, {
          min: 0,
          exclusiveMin: true,
          max: 100000,
          label: `Annual value for "${credName}"`,
        });
        if (!valResult.ok) {
          setToast({
            type: "error",
            title: "Invalid Statement Credit Amount",
            message: valResult.reason,
          });
          return;
        }
        const credVal = valResult.value;

        let parsedPerceived: number | undefined;
        if (perceivedRaw !== "") {
          const perceivedResult = parseBoundedNumber(perceivedRaw, {
            min: 0,
            max: 100000,
            label: `Perceived value for "${credName}"`,
          });
          if (!perceivedResult.ok) {
            setToast({
              type: "error",
              title: "Invalid Perceived Value",
              message: perceivedResult.reason,
            });
            return;
          }
          if (perceivedResult.value !== credVal) {
            parsedPerceived = perceivedResult.value;
          }
        }

        if (trimmedEndDate && !isValidIsoDateString(trimmedEndDate)) {
          setToast({
            type: "error",
            title: "Invalid Credit End Date",
            message: `End date for "${credName}" must be a valid calendar date.`,
          });
          return;
        }

        compiledCredits.push({
          name: credName,
          description:
            descRaw ||
            `Annual ${formatCurrency(credVal)} ${getResetPeriodLabel(cred.resetPeriod).toLowerCase()} credit`,
          type: "credit",
          annualValue: credVal,
          ...(typeof parsedPerceived === "number" ? { perceivedValue: parsedPerceived } : {}),
          resetPeriod: cred.resetPeriod,
          resetDate: getNextResetDate(cred.resetPeriod),
          ...(trimmedEndDate ? { endDate: trimmedEndDate } : {}),
          ...(trimmedEndNote ? { endNote: trimmedEndNote } : {}),
        });
      }
    }

    // Resolve final display name and issuer
    const effectiveIssuer: CardIssuer = issuer;
    const trimmedCustomIssuer = issuer === "custom" ? customIssuerName.trim() || undefined : undefined;
    const finalCurrencyName =
      pointsCurrencyName.trim() ||
      (trimmedCustomIssuer ? `${trimmedCustomIssuer} Points` : "Points");

    setIsSubmitting(true);
    try {
      const newCardId = await createCardFn({
        name: trimmedName,
        issuer: effectiveIssuer,
        customIssuerName: trimmedCustomIssuer,
        network,
        pointsCurrency,
        pointsCurrencyName: finalCurrencyName,
        annualFee: parsedFee,
        color,
        iconEmoji,
        addToWallet,
        renewalDate: addToWallet ? renewalDate : undefined,
        earnRates: compiledRates,
        benefits: compiledCredits.length > 0 ? compiledCredits : undefined,
      });

      setHasSubmittedSuccess(true);

      // Show success toast
      setToast({
        type: "success",
        title: "Card Created Successfully",
        message: `${trimmedName} has been added to your catalog${addToWallet ? " and active wallet" : ""}.`,
      });

      // Trigger callback
      onSuccess?.(newCardId);

      // Gracefully close dialog after toast display
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
      closeTimerRef.current = setTimeout(() => {
        closeTimerRef.current = null;
        resetForm();
        onOpenChange(false);
      }, 1200);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to create custom card in local database.";
      setToast({
        type: "error",
        title: "Creation Failed",
        message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isHydrated) {
    return null;
  }

  const todayStr = toISODateString(new Date());
  const duplicateCategories = (() => {
    const counts = new Map<string, number>();
    for (const r of earnRates) {
      counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
    }
    return earnRates
      .filter((r) => (counts.get(r.category) ?? 0) > 1)
      .map((r) => getCategoryLabel(r.category));
  })();
  const hasPastEndDate = credits.some(
    (c) => c.endDate?.trim() && isValidIsoDateString(c.endDate.trim()) && c.endDate.trim() < todayStr
  );

  return (
    <Dialog open={open} onOpenChange={handleClose} preventClose={isSubmitting} className="max-w-3xl">
      <DialogContent className="relative p-4 sm:p-6">
        <DialogClose onClose={handleClose} disabled={isSubmitting} />
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-elevated text-foreground">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle>Create Custom Card</DialogTitle>
              <DialogDescription>
                Add any unlisted or bespoke credit card with customized earn rates and statement credits.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Informative Toast Banner */}
        {toast && (
          <div
            role="alert"
            className={`flex items-start justify-between gap-3 rounded-lg border p-3.5 text-sm transition-all ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-200"
                : "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/80 dark:text-red-200"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {toast.type === "success" ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              )}
              <div>
                <p className="font-semibold">{toast.title}</p>
                <p className="mt-0.5 text-xs opacity-90">{toast.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded p-1 opacity-70 hover:opacity-100"
              aria-label="Dismiss message"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <form noValidate onSubmit={handleSubmit} className="space-y-6">
          {/* Section 1: Basic Card Information */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              1. Card Identity &amp; Terms
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Card Name <span className="text-red-500">*</span>
                </label>
                <Input
                  required
                  placeholder="e.g., Fidelity Rewards Visa Signature or Bilt Mastercard"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="font-medium"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Issuer
                </label>
                <Select
                  options={COMMON_ISSUER_OPTIONS}
                  value={issuer}
                  onChange={(e) => handleIssuerChange(e.target.value as CardIssuer)}
                />
              </div>

              {issuer === "custom" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-foreground">
                    Custom Issuer Name
                  </label>
                  <Input
                    placeholder="e.g., Navy Federal, Apple, Robinhood"
                    value={customIssuerName}
                    onChange={(e) => setCustomIssuerName(e.target.value)}
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Payment Network
                </label>
                <Select
                  options={NETWORK_OPTIONS}
                  value={network}
                  onChange={(e) => setNetwork(e.target.value as CreditCard["network"])}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Points / Rewards Currency
                </label>
                <Select
                  options={CURRENCY_OPTIONS}
                  value={pointsCurrency}
                  onChange={(e) => handleCurrencyChange(e.target.value as PointsCurrency)}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Currency Display Name
                </label>
                <Input
                  value={pointsCurrencyName}
                  onChange={(e) => setPointsCurrencyName(e.target.value)}
                  placeholder="Points / Cash Back / Miles"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Annual Fee ($)
                </label>
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="1"
                  placeholder="0"
                  value={annualFee}
                  onChange={(e) => setAnnualFee(e.target.value)}
                  className="text-base sm:text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-foreground">
                  Last Annual Payment / Card Open Date
                </label>
                <Input
                  type="date"
                  value={renewalDate}
                  onChange={(e) => setRenewalDate(e.target.value)}
                />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Used to schedule anniversary statement credit resets.
                </p>
              </div>
            </div>
          </div>

          {/* Section 2: Visual Styling & Live Preview */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              2. Card Artwork &amp; Appearance
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Card Background Color
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() => setColor(preset.hex)}
                        title={preset.name}
                        className={`h-10 w-10 sm:h-8 sm:w-8 rounded-full border-2 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          color === preset.hex
                            ? "scale-110 border-foreground shadow-sm ring-2 ring-primary/40 ring-offset-2"
                            : "border-transparent hover:scale-105"
                        }`}
                        style={{ backgroundColor: preset.hex }}
                        aria-label={`Select color ${preset.name}`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground">
                    Card Icon / Badge Emoji
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {EMOJI_PRESETS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setIconEmoji(em)}
                        className={`flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-md border text-base sm:text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          iconEmoji === em
                            ? "border-border-strong bg-elevated text-foreground font-bold shadow-xs"
                            : "border-default hover:bg-hover"
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Real-time mini preview card */}
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 p-4">
                <span className="mb-2 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Live Card Preview
                </span>
                <div
                  className="relative flex h-28 w-48 flex-col justify-between rounded-xl p-3 shadow-md transition-all text-white"
                  style={{ backgroundColor: color }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xl">{iconEmoji}</span>
                    <Badge variant="outline" className="border-white/30 bg-black/20 text-[11px] text-white">
                      {network.toUpperCase()}
                    </Badge>
                  </div>
                  <div>
                    <p className="truncate text-xs font-bold leading-tight">
                      {name.trim() || "Card Name"}
                    </p>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-white/80">
                      <span>{getCardIssuerDisplayLabel({ issuer, customIssuerName })}</span>
                      <span>{Number(annualFee) === 0 ? "No AF" : `${formatCurrency(Number(annualFee) || 0)}/yr`}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Dynamic Category Earn Rates */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  3. Earn Rates &amp; Multipliers
                </h3>
                <p className="text-xs text-muted-foreground">
                  Specify bonus reward multipliers across spending categories.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddEarnRate}
                className="min-h-10 shrink-0 gap-1 text-xs sm:min-h-8"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Category
              </Button>
            </div>

            {duplicateCategories.length > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Duplicate categories detected ({Array.from(new Set(duplicateCategories)).join(", ")}). Consider keeping one row per category.
                </span>
              </div>
            )}

            {/* Base Everything Else Rate */}
            <div className="grid grid-cols-12 items-center gap-2 rounded-lg border border-border/80 bg-muted/40 p-2.5 text-xs">
              <div className="col-span-6 sm:col-span-7 flex items-center gap-2 font-medium">
                <span className="text-base">💳</span>
                <span>Base Rate (Everything Else)</span>
              </div>
              <div className="col-span-6 sm:col-span-5 flex items-center gap-1.5 justify-end">
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0.5"
                  step="0.5"
                  value={baseMultiplier}
                  onChange={(e) => setBaseMultiplier(e.target.value)}
                  className="h-10 sm:h-8 w-20 text-right text-base sm:text-xs font-medium"
                />
                <span className="text-muted-foreground font-semibold">x</span>
              </div>
            </div>

            {/* Dynamic Category Rows */}
            <div className="space-y-2">
              {earnRates.map((rate) => (
                <div
                  key={rate.id}
                  className="grid grid-cols-12 items-center gap-2 rounded-lg border border-border p-2.5 transition-colors hover:bg-muted/20"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <Select
                      options={SPEND_CATEGORIES.filter((c) => c.value !== "other").map((c) => ({
                        value: c.value,
                        label: `${c.emoji} ${c.label}`,
                      }))}
                      value={rate.category}
                      onChange={(e) =>
                        handleUpdateEarnRate(rate.id, {
                          category: e.target.value as SpendCategory,
                        })
                      }
                      className="h-10 sm:h-8 text-base sm:text-xs"
                    />
                  </div>

                  <div className="col-span-5 sm:col-span-3 flex items-center gap-1">
                    <Input
                      type="number"
                      inputMode="decimal"
                      min="1"
                      step="0.5"
                      placeholder="e.g. 3"
                      value={rate.multiplier}
                      onChange={(e) =>
                        handleUpdateEarnRate(rate.id, { multiplier: e.target.value })
                      }
                      className="h-10 sm:h-8 text-right text-base sm:text-xs font-semibold"
                    />
                    <span className="text-xs font-semibold text-muted-foreground">x</span>
                  </div>

                  <div className="col-span-5 sm:col-span-3">
                    <Input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="100"
                      placeholder="Cap ($ opt.)"
                      value={rate.capAmount || ""}
                      onChange={(e) =>
                        handleUpdateEarnRate(rate.id, { capAmount: e.target.value })
                      }
                      className="h-10 sm:h-8 text-base sm:text-xs"
                    />
                  </div>

                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveEarnRate(rate.id)}
                      className="min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 text-muted-foreground hover:bg-crimson/15 hover:text-crimson"
                      aria-label="Remove earn rate"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 4: Dynamic Statement Credits & Benefits */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  4. Statement Credits (Optional)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Track recurring credits (dining, travel, streaming) to compute net break-even.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddCredit}
                className="min-h-10 shrink-0 gap-1 text-xs sm:min-h-8"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Credit
              </Button>
            </div>

            {hasPastEndDate && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  One or more statement credits have an end date in the past and will be treated as expired.
                </span>
              </div>
            )}

            {credits.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border py-4 text-center text-xs text-muted-foreground">
                No statement credits configured. Click &ldquo;Add Credit&rdquo; if this card provides recurring credits.
              </div>
            ) : (
              <div className="space-y-2">
                {credits.map((cred) => (
                  <div
                    key={cred.id}
                    className="space-y-2 rounded-lg border border-border p-2.5 transition-colors hover:bg-muted/20"
                  >
                    <div className="grid grid-cols-12 items-center gap-2">
                      <div className="col-span-10 sm:col-span-5">
                        <Input
                          placeholder="Credit Name (e.g. Dining Credit)"
                          value={cred.name}
                          onChange={(e) => handleUpdateCredit(cred.id, { name: e.target.value })}
                          className="h-10 sm:h-8 text-base sm:text-xs font-medium"
                        />
                      </div>

                      <div className="col-span-2 flex justify-end sm:order-last sm:col-span-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveCredit(cred.id)}
                          className="min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 text-muted-foreground hover:bg-crimson/15 hover:text-crimson"
                          aria-label="Remove credit"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="col-span-5 sm:col-span-3">
                        <Input
                          type="number"
                          inputMode="decimal"
                          min="1"
                          step="1"
                          placeholder="Face Value ($)"
                          value={cred.annualValue}
                          onChange={(e) =>
                            handleUpdateCredit(cred.id, { annualValue: e.target.value })
                          }
                          className="h-10 sm:h-8 text-base sm:text-xs font-semibold"
                        />
                      </div>

                      <div className="col-span-7 sm:col-span-3">
                        <Select
                          options={RESET_PERIOD_OPTIONS}
                          value={cred.resetPeriod}
                          onChange={(e) =>
                            handleUpdateCredit(cred.id, {
                              resetPeriod: e.target.value as BenefitResetPeriod,
                            })
                          }
                          className="h-10 sm:h-8 text-base sm:text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-12 items-end gap-2 border-t border-border/50 pt-2">
                      <div className="col-span-6 sm:col-span-3">
                        <label className="mb-0.5 block text-[11px] font-medium text-muted-foreground">
                          Perceived Value ($ opt.)
                        </label>
                        <Input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          placeholder="Same as face"
                          value={cred.perceivedValue ?? ""}
                          onChange={(e) =>
                            handleUpdateCredit(cred.id, { perceivedValue: e.target.value })
                          }
                          className="h-10 sm:h-8 text-base sm:text-xs"
                        />
                      </div>

                      <div className="col-span-6 sm:col-span-4">
                        <label className="mb-0.5 block text-[11px] font-medium text-muted-foreground">
                          End Date (optional)
                        </label>
                        <Input
                          type="date"
                          value={cred.endDate ?? ""}
                          onChange={(e) =>
                            handleUpdateCredit(cred.id, { endDate: e.target.value })
                          }
                          className="h-10 sm:h-8 text-base sm:text-xs"
                        />
                      </div>

                      <div className="col-span-12 sm:col-span-5">
                        <label className="mb-0.5 block text-[11px] font-medium text-muted-foreground">
                          End / Sunset Note (optional)
                        </label>
                        <Input
                          placeholder="e.g. Ends Dec 31, 2027"
                          value={cred.endNote ?? ""}
                          onChange={(e) =>
                            handleUpdateCredit(cred.id, { endNote: e.target.value })
                          }
                          className="h-10 sm:h-8 text-base sm:text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 5: Wallet Enrolment */}
          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <label className="flex items-center gap-2.5 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={addToWallet}
                onChange={(e) => setAddToWallet(e.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              <span>Add this custom card directly into my active wallet</span>
            </label>
          </div>

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
              className="min-h-10 w-full sm:min-h-8 sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || hasSubmittedSuccess || !name.trim()}
              className="min-h-10 w-full sm:min-h-8 sm:w-auto"
            >
              {isSubmitting ? "Creating..." : hasSubmittedSuccess ? "Saved!" : "Save Custom Card"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
