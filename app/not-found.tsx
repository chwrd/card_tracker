import Link from "next/link";
import { Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center px-4 py-12">
      <div className="w-full rounded-2xl border border-default bg-surface p-6 text-center shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          404 — Page Not Found
        </p>
        <h1 className="mt-2 text-xl font-semibold text-foreground">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The page or card route you requested doesn&apos;t exist or may have
          moved.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Dashboard
          </Link>
          <Link
            href="/cards/browse"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-default bg-elevated px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            Browse Cards
          </Link>
        </div>
      </div>
    </div>
  );
}
