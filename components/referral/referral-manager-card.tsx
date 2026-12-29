"use client";

import * as React from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getButtonClasses } from "@/components/ui/button";
import {
  ArrowRight,
  Coffee,
  Heart,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { useReferralLinks } from "@/lib/referral-links";
import { AffiliateDisclosure } from "@/components/referral/affiliate-disclosure";

export function ReferralManagerCard() {
  const { supportConfig } = useReferralLinks();

  const hasSupportLinks = Boolean(
    supportConfig.buyMeACoffeeUrl || supportConfig.githubSponsorsUrl
  );

  return (
    <Card className="border-default">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber/12 text-amber">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <CardTitle className="text-base sm:text-lg">
              Creator Support
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              Support howcard development and view affiliate transparency details.
            </CardDescription>
          </div>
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

          <div className="flex flex-wrap gap-2 pt-1">
            {hasSupportLinks && supportConfig.buyMeACoffeeUrl && (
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

            {hasSupportLinks && supportConfig.githubSponsorsUrl && (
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

            <Link
              href="/support"
              className={getButtonClasses({
                variant: "outline",
                size: "sm",
                className: "text-xs font-semibold",
              })}
            >
              <Sparkles className="h-3.5 w-3.5 text-amber" />
              <span>View Support &amp; Referral Links</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* FTC Affiliate Disclosure */}
        <AffiliateDisclosure />
      </CardContent>
    </Card>
  );
}
