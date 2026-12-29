"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Coffee,
  Copy,
  CreditCard,
  ExternalLink,
  Heart,
  Info,
  MessageSquareHeart,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, getButtonClasses } from "@/components/ui/button";
import { CardArtwork } from "@/components/cards/card-artwork";
import { AffiliateDisclosure } from "@/components/referral/affiliate-disclosure";
import { useCatalogData, useWalletCards } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { useReferralLinks } from "@/lib/referral-links";
import {
  SUPPORT_REFERRAL_CARDS,
  getSupportPageOptions,
  type SupportLinkOption,
  type SupportReferralCard,
} from "@/lib/referral-constants";
import { getIssuerLabel } from "@/lib/input-validation";
import { cn, formatCurrency } from "@/lib/utils";
import type { CardWithDetails } from "@/lib/types";

type IssuerFilter = "all" | SupportReferralCard["issuer"];

const ISSUER_FILTERS: readonly { id: IssuerFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "chase", label: "Chase" },
  { id: "amex", label: "Amex" },
  { id: "capital_one", label: "Capital One" },
  { id: "bilt", label: "Bilt" },
];

function getSupportOptionIcon(id: SupportLinkOption["id"]): React.ElementType {
  if (id === "buy-me-a-coffee") return Coffee;
  if (id === "github-sponsors") return Heart;
  return Sparkles;
}

export default function SupportPage() {
  const isHydrated = useHydrated();
  const { allCardsWithDetails } = useCatalogData();
  const { walletByCardId } = useWalletCards();
  const { getCardReferralUrl } = useReferralLinks();

  const [issuerFilter, setIssuerFilter] = React.useState<IssuerFilter>("all");
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const catalogById = React.useMemo(() => {
    const map = new Map<string, CardWithDetails>();
    for (const card of allCardsWithDetails) {
      map.set(card.id, card);
    }
    return map;
  }, [allCardsWithDetails]);

  const referralEntries = React.useMemo(() => {
    return SUPPORT_REFERRAL_CARDS.map((entry) => {
      const catalogCard = catalogById.get(entry.cardId);
      const liveUrl = isHydrated ? getCardReferralUrl(entry.cardId) : undefined;
      const isPlaceholder = !liveUrl;
      const url = liveUrl || entry.placeholderUrl;
      const isInWallet = isHydrated && walletByCardId.has(entry.cardId);

      return {
        entry,
        catalogCard,
        name: catalogCard?.name || entry.name,
        issuer: catalogCard?.issuer || entry.issuer,
        network: catalogCard?.network || entry.network,
        annualFee: catalogCard?.annualFee ?? entry.annualFee,
        pointsCurrencyName: catalogCard?.pointsCurrencyName || entry.pointsCurrencyName,
        url,
        isPlaceholder,
        isInWallet,
      };
    });
  }, [catalogById, getCardReferralUrl, isHydrated, walletByCardId]);

  const filteredEntries = React.useMemo(() => {
    if (issuerFilter === "all") return referralEntries;
    return referralEntries.filter((item) => item.entry.issuer === issuerFilter);
  }, [issuerFilter, referralEntries]);

  const issuerCounts = React.useMemo(() => {
    const counts: Record<IssuerFilter, number> = {
      all: SUPPORT_REFERRAL_CARDS.length,
      chase: 0,
      amex: 0,
      capital_one: 0,
      bilt: 0,
    };
    for (const card of SUPPORT_REFERRAL_CARDS) {
      counts[card.issuer] += 1;
    }
    return counts;
  }, []);

  const liveCount = referralEntries.filter((e) => !e.isPlaceholder).length;
  const placeholderCount = referralEntries.length - liveCount;
  const supportOptions = React.useMemo(() => getSupportPageOptions(), []);
  const hasPlaceholderSupport = supportOptions.some((opt) => opt.isPlaceholder);

  const handleCopyLink = async (cardId: string, url: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setCopiedId(cardId);
        if (copyTimerRef.current) {
          clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = setTimeout(() => {
          setCopiedId((current) => (current === cardId ? null : current));
        }, 2000);
      }
    } catch {
      // Clipboard API can fail in restricted contexts; fail silently.
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between lg:flex-col lg:items-start xl:flex-row xl:items-end">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Support howcard</h1>
            <Badge variant="warning" className="gap-1 py-0.5 text-[11px] font-semibold">
              <Heart className="h-3 w-3 fill-amber-500/20" />
              Free &amp; Independent
            </Badge>
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">
            howcard stays free, private, and ad-free. If you&apos;re planning to apply for a card below, using a referral link helps support ongoing updates at no extra cost to you.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Badge variant="outline" className="gap-1.5 py-0.5 text-xs font-normal">
              <ShieldCheck className="h-3 w-3 text-emerald" />
              No Ads or Tracking
            </Badge>
            <Badge variant="outline" className="gap-1.5 py-0.5 text-xs font-normal">
              <WifiOff className="h-3 w-3 text-emerald" />
              100% Offline-First
            </Badge>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center shrink-0">
          <Link
            href="/cards/browse"
            className={getButtonClasses({
              variant: "default",
              size: "sm",
              className: "w-full sm:w-auto",
            })}
          >
            <CreditCard className="h-3.5 w-3.5" />
            Browse Catalog
          </Link>
          <Link
            href="/about"
            className={getButtonClasses({
              variant: "outline",
              size: "sm",
              className: "w-full sm:w-auto",
            })}
          >
            <BookOpen className="h-3.5 w-3.5" />
            How to Use
          </Link>
        </div>
      </div>

      {/* Ways to Support Summary */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="border-default">
          <CardHeader>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald/12 text-emerald">
              <Sparkles className="h-4 w-4" />
            </div>
            <CardTitle className="pt-2 text-sm font-semibold">Card Referral Links</CardTitle>
            <CardDescription className="text-xs leading-relaxed">
              Apply through a referral offer when a card fits your wallet. You get the offer terms, and howcard may earn a bonus at no extra cost.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="border-default">
          <CardHeader>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber/12 text-amber">
              <Coffee className="h-4 w-4" />
            </div>
            <CardTitle className="pt-2 text-sm font-semibold">Direct Creator Support</CardTitle>
            <CardDescription className="text-xs leading-relaxed">
              Optional tips and sponsorships help fund hosting, perk research, and regular transfer-partner data updates.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="border-default">
          <CardHeader>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-elevated text-foreground">
              <MessageSquareHeart className="h-4 w-4" />
            </div>
            <CardTitle className="pt-2 text-sm font-semibold">Share &amp; Feedback</CardTitle>
            <CardDescription className="text-xs leading-relaxed">
              Not applying for a card? Sharing howcard with friends or flagging outdated perks helps everyone for free.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      {/* Referral Links Directory */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
                Credit Card Referral Links
              </h2>
              {placeholderCount > 0 ? (
                <Badge variant="warning" className="text-[11px]">
                  {liveCount > 0
                    ? `${liveCount} live · ${placeholderCount} placeholder`
                    : `${placeholderCount} placeholder`}
                </Badge>
              ) : (
                <Badge variant="success" className="text-[11px]">
                  {liveCount} live
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Popular cards supported by howcard. Compare annual fees and perks before applying.
            </p>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Filter referral cards by issuer"
          >
            {ISSUER_FILTERS.map((filter) => {
              const active = issuerFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setIssuerFilter(filter.id)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex min-h-9 lg:min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-default bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground"
                  )}
                >
                  <span>{filter.label}</span>
                  <span
                    className={cn(
                      "text-[11px]",
                      active ? "text-primary-foreground/80" : "text-muted-foreground/80"
                    )}
                  >
                    {issuerCounts[filter.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {placeholderCount > 0 && (
          <div
            role="note"
            className="flex items-start gap-2.5 rounded-xl border border-amber/25 bg-amber/8 px-4 py-3 text-xs text-amber-900 dark:text-amber-200"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
            <p className="leading-relaxed">
              <span className="font-semibold">Placeholder links active:</span> Cards marked{" "}
              <span className="font-semibold">Placeholder</span> currently point to sample{" "}
              <span className="font-medium">example.com</span> URLs until live referral links are added.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredEntries.map((item) => {
            const { entry, catalogCard } = item;
            const artworkCard = catalogCard || {
              id: entry.cardId,
              name: entry.name,
              issuer: entry.issuer,
              network: entry.network,
              color: entry.color,
              iconEmoji: entry.iconEmoji,
            };
            const isCopied = copiedId === entry.cardId;

            return (
              <Card
                key={entry.cardId}
                className="flex flex-col justify-between border-default transition-colors hover:border-border-strong"
              >
                <CardHeader className="space-y-3 pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <CardArtwork card={artworkCard} size="md" className="shrink-0" />
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {item.isInWallet && (
                        <Badge variant="success" className="gap-1 text-[11px]">
                          <Check className="h-3 w-3" />
                          In Wallet
                        </Badge>
                      )}
                      {item.isPlaceholder ? (
                        <Badge variant="warning" className="text-[11px]">
                          Placeholder
                        </Badge>
                      ) : (
                        <Badge variant="success" className="text-[11px]">
                          Live Link
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      <span>{getIssuerLabel(item.issuer)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.network}</span>
                    </div>
                    <CardTitle className="text-base font-semibold leading-snug">
                      {item.name}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {item.annualFee === 0 ? "No Annual Fee" : `${formatCurrency(item.annualFee)}/yr`}
                      {" · "}
                      {item.pointsCurrencyName}
                    </p>
                  </div>

                  <CardDescription className="text-xs leading-relaxed">
                    {entry.highlight}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-3 pt-0">
                  <div className="flex items-center gap-2 border-t border-border pt-4">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      className={getButtonClasses({
                        variant: "subtle",
                        size: "sm",
                        className: "flex-1 text-xs font-semibold",
                      })}
                      title={
                        item.isPlaceholder
                          ? `Placeholder referral link for ${item.name}`
                          : `Open referral offer for ${item.name}`
                      }
                    >
                      <Sparkles className="h-3.5 w-3.5 text-amber" />
                      <span>{item.isPlaceholder ? "Referral Placeholder" : "Apply with Referral"}</span>
                      <ExternalLink className="h-3 w-3 opacity-70" />
                    </a>

                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => void handleCopyLink(entry.cardId, item.url)}
                      aria-label={
                        isCopied ? `Copied ${item.name} link` : `Copy ${item.name} referral link`
                      }
                      title={isCopied ? "Copied!" : "Copy referral link"}
                      className="shrink-0"
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5 text-emerald" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <Link
                      href={`/cards/${entry.cardId}`}
                      className="inline-flex items-center gap-1 font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <span>View card details</span>
                      <ArrowUpRight className="h-3 w-3" />
                    </Link>
                    {item.isPlaceholder && (
                      <span className="text-[11px] text-muted-foreground">example.com</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Direct Creator Support */}
      <section className="space-y-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
              Direct Creator Support
            </h2>
            {hasPlaceholderSupport && (
              <Badge variant="warning" className="text-[11px]">
                Placeholder
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Optional ways to chip in directly without applying for a new credit card.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {supportOptions.map((option) => {
            const Icon = getSupportOptionIcon(option.id);
            return (
              <Card key={option.id} className="border-default">
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber/12 text-amber">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-foreground">{option.label}</h3>
                        {option.isPlaceholder && (
                          <Badge variant="warning" className="text-[11px]">
                            Placeholder
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {option.description}
                      </p>
                    </div>
                  </div>

                  <a
                    href={option.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={getButtonClasses({
                      variant: option.id === "buy-me-a-coffee" ? "default" : "outline",
                      size: "sm",
                      className: "w-full shrink-0 sm:w-auto",
                    })}
                  >
                    <span>{option.isPlaceholder ? "Preview Link" : option.label}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* FTC Affiliate Disclosure */}
      <AffiliateDisclosure />
    </div>
  );
}
