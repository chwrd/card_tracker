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

  return (
    <Card className="border-border">
      <CardHeader>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-base sm:text-lg">
                Referral &amp; Support Links
              </CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Add your personal credit card referral links and support URLs.
              </CardDescription>
            </div>
          </div>
          {activeUserCount > 0 && (
            <Badge variant="outline" className="w-fit text-xs gap-1 border-amber-500/40 text-amber-700 dark:text-amber-300">
              <LinkIcon className="h-3 w-3" />
              <span>{activeUserCount} Active Referral Link{activeUserCount === 1 ? "" : "s"}</span>
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Support the Project Section */}
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Heart className="h-4 w-4 text-amber-600 dark:text-amber-400 fill-amber-500/20" />
              <h4 className="text-sm font-semibold text-foreground">Creator Support Links</h4>
            </div>
            <span className="text-xs text-muted-foreground">Voluntary donations</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            howcard is 100% free, offline-first, and private. To support development, you can connect your Buy Me a Coffee or GitHub Sponsors page using environment variables (`NEXT_PUBLIC_BUY_ME_A_COFFEE_URL` or `NEXT_PUBLIC_GITHUB_SPONSORS_URL`).
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {supportConfig.buyMeACoffeeUrl ? (
              <a
                href={supportConfig.buyMeACoffeeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 shadow-xs hover:bg-amber-400 transition-colors"
              >
                <Coffee className="h-3.5 w-3.5" />
                <span>Buy Me a Coffee</span>
                <ExternalLink className="h-3 w-3 opacity-70" />
              </a>
            ) : (
              <a
                href="https://buymeacoffee.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
              >
                <Coffee className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Set up Buy Me a Coffee</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>
            )}

            {supportConfig.githubSponsorsUrl ? (
              <a
                href={supportConfig.githubSponsorsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-xs hover:bg-muted transition-colors"
              >
                <Heart className="h-3.5 w-3.5 text-pink-500 fill-pink-500/20" />
                <span>GitHub Sponsors</span>
                <ExternalLink className="h-3 w-3 opacity-70" />
              </a>
            ) : null}
          </div>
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
                <label className="text-xs font-medium text-muted-foreground">Select Card</label>
                <select
                  value={selectedCardId}
                  onChange={(e) => handleCardChange(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs text-foreground shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
                >
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.issuer.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Referral URL</label>
                <Input
                  type="url"
                  placeholder="https://americanexpress.com/refer/..."
                  value={currentInputValue}
                  onChange={(e) => setDraftUrl(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <Button type="submit" size="sm" className="gap-1.5">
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
                  className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove Link</span>
                </Button>
              )}
            </div>
          </form>

          {/* Active Links Summary Table */}
          {activeUserCount > 0 && (
            <div className="rounded-lg border border-border/80 divide-y divide-border/60 overflow-hidden text-xs">
              <div className="bg-muted/50 px-3 py-2 font-semibold text-muted-foreground">
                Configured Referral Links ({activeUserCount})
              </div>
              {Object.entries(userReferrals).map(([cId, url]) => {
                const card = cards.find((c) => c.id === cId);
                return (
                  <div key={cId} className="flex items-center justify-between p-3 gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground truncate">
                        {card ? card.name : cId}
                      </div>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-muted-foreground hover:text-foreground truncate block max-w-xs sm:max-w-md"
                      >
                        {url}
                      </a>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeCardReferralUrl(cId)}
                      className="text-muted-foreground hover:text-red-600 h-7 w-7 p-0 shrink-0"
                      title="Delete link"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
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
