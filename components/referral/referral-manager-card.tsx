"use client";

import * as React from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Coffee,
  Heart,
  ExternalLink,
  Plus,
  Trash2,
  Check,
  Sparkles,
  Link as LinkIcon,
} from "lucide-react";
import { useReferralLinks } from "@/lib/referral-links";
import { AffiliateDisclosure } from "@/components/referral/affiliate-disclosure";
import { CardArtwork } from "@/components/cards/card-artwork";
import type { CreditCard } from "@/lib/types";

interface ReferralManagerCardProps {
  cards: CreditCard[];
}

export function ReferralManagerCard({ cards }: ReferralManagerCardProps) {
  const {
    userReferrals,
    setCardReferralUrl,
    removeCardReferralUrl,
    supportConfig,
  } = useReferralLinks();

  const cardSelectId = React.useId();
  const urlInputId = React.useId();

  const [selectedCardId, setSelectedCardId] = React.useState<string>(
    cards[0]?.id || "card-chase-sapphire-preferred"
  );
  const [draftUrl, setDraftUrl] = React.useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = React.useState(false);

  // Compute effective input value: draft taking precedence over stored value
  const currentInputValue =
    draftUrl !== null ? draftUrl : (userReferrals[selectedCardId] || "");

  const handleCardChange = (newCardId: string) => {
    setSelectedCardId(newCardId);
    setDraftUrl(null);
    setSaveSuccess(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCardId) return;
    setCardReferralUrl(selectedCardId, currentInputValue);
    setDraftUrl(null);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2500);
  };

  const activeUserCount = Object.keys(userReferrals).length;
  const hasSupportLinks = Boolean(
    supportConfig.buyMeACoffeeUrl || supportConfig.githubSponsorsUrl
  );

  return (
    <Card className="border-default">
      <CardHeader>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber/12 text-amber">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-base sm:text-lg">
                Referral &amp; Support Links
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Add your personal credit card referral links for quick access across the app.
              </CardDescription>
            </div>
          </div>
          {activeUserCount > 0 && (
            <Badge variant="warning" className="w-fit text-xs gap-1">
              <LinkIcon className="h-3 w-3" />
              <span>{activeUserCount} Active Referral Link{activeUserCount === 1 ? "" : "s"}</span>
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Support the Project Section */}
        <div className="rounded-xl border border-amber/25 bg-amber/8 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Heart className="h-4 w-4 text-amber fill-amber/20" />
              <h4 className="text-sm font-semibold text-foreground">Creator Support</h4>
            </div>
            <span className="text-xs text-muted-foreground">Voluntary support</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            howcard is 100% free, offline-first, and private — with no ads, accounts, or data tracking.
          </p>

          {hasSupportLinks && (
            <div className="flex flex-wrap gap-2 pt-1">
              {supportConfig.buyMeACoffeeUrl && (
                <a
                  href={supportConfig.buyMeACoffeeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-amber px-3 py-1.5 text-xs font-semibold text-zinc-950 shadow-xs hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Coffee className="h-3.5 w-3.5" />
                  <span>Buy Me a Coffee</span>
                  <ExternalLink className="h-3 w-3 opacity-70" />
                </a>
              )}

              {supportConfig.githubSponsorsUrl && (
                <a
                  href={supportConfig.githubSponsorsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-default bg-surface px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs hover:bg-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Heart className="h-3.5 w-3.5 text-amber fill-amber/20" />
                  <span>GitHub Sponsors</span>
                  <ExternalLink className="h-3 w-3 opacity-70" />
                </a>
              )}
            </div>
          )}
        </div>

        {/* Card Referral Links Manager */}
        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-semibold text-foreground">Personal Card Referral Links</h4>
            <p className="text-xs text-muted-foreground">
              Configure your personal referral link for any catalog card. When configured, an &quot;Apply with Referral&quot; button appears on that card&apos;s detail page and catalog listing.
            </p>
          </div>

          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor={cardSelectId} className="text-xs font-medium text-muted-foreground">
                  Select Card
                </label>
                <Select
                  id={cardSelectId}
                  wrapperClassName="w-full"
                  value={selectedCardId}
                  onChange={(e) => handleCardChange(e.target.value)}
                  options={cards.map((c) => ({
                    value: c.id,
                    label: `${c.name} (${c.issuer.toUpperCase()})`,
                    icon: <CardArtwork card={c} size="2xs" />,
                  }))}
                  className="text-xs"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor={urlInputId} className="text-xs font-medium text-muted-foreground">
                  Referral URL
                </label>
                <Input
                  id={urlInputId}
                  type="url"
                  placeholder="https://americanexpress.com/refer/..."
                  value={currentInputValue}
                  onChange={(e) => setDraftUrl(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" size="sm" className="min-h-9 gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Save Referral Link</span>
                </Button>
                {saveSuccess && (
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    <Check className="h-3.5 w-3.5" />
                    <span>Saved!</span>
                  </span>
                )}
              </div>

              {userReferrals[selectedCardId] && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    removeCardReferralUrl(selectedCardId);
                    setDraftUrl("");
                  }}
                  className="min-h-9 text-crimson hover:bg-crimson/10 hover:text-crimson text-xs gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove Link</span>
                </Button>
              )}
            </div>
          </form>

          {/* Active Links Summary Table */}
          {activeUserCount > 0 && (
            <div className="rounded-lg border border-default divide-y divide-border-subtle overflow-hidden text-xs">
              <div className="bg-subtle px-3 py-2 font-semibold text-muted-foreground">
                Configured Referral Links ({activeUserCount})
              </div>
              {Object.entries(userReferrals).map(([cId, url]) => {
                const card = cards.find((c) => c.id === cId);
                return (
                  <div key={cId} className="flex items-center justify-between p-3 gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-foreground truncate">
                        {card ? card.name : cId}
                      </div>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block truncate rounded-sm text-[11px] text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {url}
                      </a>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeCardReferralUrl(cId)}
                      className="shrink-0 text-muted-foreground hover:bg-crimson/15 hover:text-crimson"
                      title="Delete link"
                      aria-label={`Delete referral link for ${card ? card.name : cId}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* FTC Affiliate Disclosure */}
        <AffiliateDisclosure />
      </CardContent>
    </Card>
  );
}
