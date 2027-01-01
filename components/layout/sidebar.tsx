"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/providers/theme-provider";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { useValuationsSettings } from "@/lib/hooks/use-tracker-data";
import { CardSearchDialog, OPEN_CARD_SEARCH_EVENT } from "@/components/cards/card-search-dialog";
import {
  CreditCard,
  Home,
  ArrowRightLeft,
  Calendar,
  Zap,
  Settings,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  History,
  Heart,
  Search,
  Bug,
} from "lucide-react";

interface NavItem {
  label: string;
  shortLabel: string;
  href: string;
  icon: React.ElementType;
}

const navItems: NavItem[] = [
  { label: "Dashboard", shortLabel: "Home", href: "/", icon: Home },
  { label: "My Cards", shortLabel: "Cards", href: "/cards", icon: CreditCard },
  { label: "Benefit Calendar", shortLabel: "Calendar", href: "/calendar", icon: Calendar },
  {
    label: "Transfer Partners",
    shortLabel: "Partners",
    href: "/transfer-partners",
    icon: ArrowRightLeft,
  },
  { label: "Spend Optimizer", shortLabel: "Optimize", href: "/optimizer", icon: Zap },
  { label: "Card Changes", shortLabel: "Changes", href: "/cards/changes", icon: History },
];

const mobileNavItems = navItems.filter((item) =>
  ["/", "/cards", "/transfer-partners", "/calendar", "/optimizer"].includes(item.href)
);

function isActiveRoute(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (pathname === href) return true;
  if (href === "/cards" && pathname.startsWith("/cards/changes")) return false;
  return pathname === href || pathname.startsWith(href + "/");
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const isHydrated = useHydrated();
  const [collapsed, setCollapsed] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const { hiddenNavRoutes, hideThemeToggle, hideReportIssue } = useValuationsSettings();
  const hiddenNavSet = React.useMemo(
    () => new Set<string>(hiddenNavRoutes),
    [hiddenNavRoutes]
  );
  const visibleNavItems = React.useMemo(
    () => navItems.filter((item) => !hiddenNavSet.has(item.href)),
    [hiddenNavSet]
  );
  const visibleMobileNavItems = React.useMemo(
    () => mobileNavItems.filter((item) => !hiddenNavSet.has(item.href)),
    [hiddenNavSet]
  );
  const showSupportLink = !hiddenNavSet.has("/support");
  const isWindows =
    isHydrated &&
    typeof navigator !== "undefined" &&
    /win/i.test(navigator.platform || navigator.userAgent);
  const searchShortcutLabel = isWindows ? "Ctrl K" : "⌘K";

  const isLanding = pathname === "/landing";
  const supportActive = isActiveRoute(pathname, "/support");
  const settingsActive = isActiveRoute(pathname, "/settings");

  React.useEffect(() => {
    if (isLanding) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    const handleOpenEvent = () => setSearchOpen(true);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener(OPEN_CARD_SEARCH_EVENT, handleOpenEvent);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener(OPEN_CARD_SEARCH_EVENT, handleOpenEvent);
    };
  }, [isLanding]);

  if (isLanding) {
    return null;
  }

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  const ThemeIcon = resolvedTheme === "dark" ? Moon : Sun;
  const themeLabel = resolvedTheme === "dark" ? "Dark mode" : "Light mode";

  return (
    <>
      {/* Desktop sticky sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-[100dvh] shrink-0 lg:flex flex-col border-r border-default bg-sidebar",
          "transition-all duration-300 ease-in-out",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        {/* Logo / brand */}
        <Link
          href="/"
          className={cn(
            "flex h-16 items-center border-b border-default px-4 transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            collapsed ? "justify-center" : "gap-3"
          )}
          title="howcard Dashboard"
          aria-label="howcard Dashboard"
        >
          <Image
            src="/icon-192.png"
            alt="howcard"
            width={36}
            height={36}
            className="h-9 w-9 shrink-0 rounded-lg object-cover"
            priority
            unoptimized
          />
          <div className={cn("min-w-0", collapsed && "sr-only")}>
            <div className="flex items-center gap-1.5 text-base font-semibold tracking-tight text-foreground leading-tight">
              <span>howcard</span>
              <span className="rounded-md border border-default bg-elevated px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                beta
              </span>
            </div>
            <div className="text-[11px] text-muted-foreground leading-tight">
              card tracker
            </div>
          </div>
        </Link>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className={cn(
              "group mb-3 flex min-h-9 w-full items-center justify-between gap-2 rounded-lg border border-default bg-elevated px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              collapsed && "justify-center px-2"
            )}
            title={`Search cards (${searchShortcutLabel})`}
            aria-label={`Search cards (${searchShortcutLabel})`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Search className="h-4 w-4 shrink-0" />
              <span className={cn("truncate", collapsed && "sr-only")}>Quick Search</span>
            </span>
            {!collapsed && (
              <kbd className="shrink-0 rounded border border-default bg-surface px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                {searchShortcutLabel}
              </kbd>
            )}
          </button>

          <ul className="flex flex-col gap-1">
            {visibleNavItems.map((item) => {
              const active = isActiveRoute(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex min-h-9 items-center gap-3 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "border-default bg-elevated text-foreground font-semibold shadow-xs"
                        : "border-transparent text-muted-foreground hover:bg-hover hover:text-foreground",
                      collapsed && "justify-center px-2"
                    )}
                    title={collapsed ? item.label : undefined}
                  >
                    <item.icon
                      className={cn(
                        "h-5 w-5 shrink-0",
                        active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
                      )}
                    />
                    <span
                      className={cn(
                        "truncate transition-opacity duration-200",
                        collapsed ? "sr-only" : "opacity-100"
                      )}
                    >
                      {item.label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer controls */}
        <div className="border-t border-default p-3 space-y-1">
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className={cn(
              "flex min-h-9 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
              "text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              collapsed && "justify-center px-2"
            )}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4 shrink-0" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4 shrink-0" />
                <span>Collapse</span>
              </>
            )}
          </button>

          {!hideThemeToggle && (
            <button
              type="button"
              onClick={toggleTheme}
              className={cn(
                "flex min-h-9 w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
                "text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                collapsed && "justify-center px-2"
              )}
              title={themeLabel}
            >
              <ThemeIcon className="h-4 w-4 shrink-0" />
              <span className={cn("truncate", collapsed && "sr-only")}>{themeLabel}</span>
            </button>
          )}

          <Link
            href="/settings"
            aria-current={settingsActive ? "page" : undefined}
            className={cn(
              "flex min-h-9 w-full items-center gap-3 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              settingsActive
                ? "border-default bg-elevated text-foreground font-semibold shadow-xs"
                : "border-transparent text-muted-foreground hover:bg-hover hover:text-foreground",
              collapsed && "justify-center px-2"
            )}
            title={collapsed ? "Settings" : undefined}
            aria-label="Settings"
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span className={cn("truncate", collapsed && "sr-only")}>Settings</span>
          </Link>

          {(showSupportLink || !hideReportIssue) && (
            <div className="space-y-1.5 border-t border-default/60 pt-2">
              {!hideReportIssue && (
                <a
                  href="https://github.com/chwrd/card_tracker/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    "group flex min-h-9 w-full items-center justify-center gap-2 rounded-full border border-default px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:border-border-strong hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    collapsed && "px-2"
                  )}
                  title={collapsed ? "Report Issue" : undefined}
                  aria-label="Report Issue on GitHub"
                >
                  <Bug className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                  <span
                    className={cn(
                      "truncate transition-opacity duration-200",
                      collapsed ? "sr-only" : "opacity-100"
                    )}
                  >
                    Report Issue
                  </span>
                </a>
              )}

              {showSupportLink && (
                <Link
                  href="/support"
                  aria-current={supportActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    supportActive
                      ? "border-amber/30 bg-amber/12 text-amber-800 font-semibold shadow-xs dark:text-amber-300"
                      : "border-transparent text-amber-700 hover:bg-amber-500/10 dark:text-amber-400 dark:hover:bg-amber-500/15",
                    collapsed && "px-2"
                  )}
                  title={collapsed ? "Support howcard" : undefined}
                  aria-label="Support howcard"
                >
                  <Heart className="h-4 w-4 shrink-0 fill-amber-500/20 text-amber-600 dark:text-amber-400" />
                  <span className={cn("truncate", collapsed && "sr-only")}>Support howcard</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between gap-2 border-b border-default bg-sidebar/95 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[env(safe-area-inset-top)] backdrop-blur-md sm:px-4 lg:hidden">
        <Link
          href="/"
          className="flex min-h-10 min-w-0 items-center gap-2 rounded-lg px-1 py-1 transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:gap-2.5"
          title="howcard Dashboard"
          aria-label="howcard Dashboard"
        >
          <Image
            src="/icon-192.png"
            alt="howcard"
            width={32}
            height={32}
            className="h-8 w-8 shrink-0 rounded-lg object-cover"
            priority
            unoptimized
          />
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-foreground">
              <span>howcard</span>
              <span className="hidden min-[425px]:inline-flex rounded-md border border-default bg-elevated px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                beta
              </span>
            </div>
            <div className="hidden text-[11px] text-muted-foreground min-[425px]:block">
              card tracker
            </div>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-11 sm:w-11"
            title="Search cards"
            aria-label="Search cards"
          >
            <Search className="h-4 w-4" />
          </button>
          {!hideThemeToggle && (
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-11 sm:w-11"
              title={themeLabel}
              aria-label={themeLabel}
            >
              <ThemeIcon className="h-4 w-4" />
            </button>
          )}
          {showSupportLink && (
            <Link
              href="/support"
              aria-current={supportActive ? "page" : undefined}
              className={cn(
                "flex h-10 w-10 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-11 sm:w-11",
                supportActive
                  ? "border-amber/30 bg-amber/12 text-amber-800 font-semibold dark:text-amber-300"
                  : "border-transparent text-amber-700 hover:bg-amber-500/10 dark:text-amber-400 dark:hover:bg-amber-500/15"
              )}
              title="Support howcard"
              aria-label="Support howcard"
            >
              <Heart className="h-4 w-4 fill-amber-500/20 text-amber-600 dark:text-amber-400" />
            </Link>
          )}
          <Link
            href="/settings"
            aria-current={settingsActive ? "page" : undefined}
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-11 sm:w-11",
              settingsActive
                ? "border-default bg-elevated text-foreground font-semibold"
                : "border-transparent text-muted-foreground hover:bg-hover hover:text-foreground"
            )}
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Mobile bottom navigation bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex lg:hidden border-t border-default bg-sidebar/95 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] backdrop-blur-md supports-[backdrop-filter]:bg-sidebar/80"
        role="navigation"
        aria-label="Mobile navigation"
      >
        <ul className="flex w-full">
          {visibleMobileNavItems.map((item) => {
            const active = isActiveRoute(pathname, item.href);
            return (
              <li key={item.href} className="relative min-w-0 flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-2 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "text-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <item.icon
                    className={cn("h-5 w-5", active && "drop-shadow-sm")}
                    strokeWidth={active ? 2.5 : 2}
                  />
                  <span className="max-w-full truncate">{item.shortLabel}</span>
                  {active && (
                    <span className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-b-full bg-emerald" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <CardSearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onCardSelect={(card) => {
          setSearchOpen(false);
          router.push(`/cards/${card.id}`);
        }}
      />
    </>
  );
}

export function AppMainShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pathname === "/landing") {
    return <main className="min-w-0 flex-1">{children}</main>;
  }

  return (
    <main className="min-w-0 flex-1 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[calc(3.5rem+env(safe-area-inset-top))] pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pl-0 lg:pr-0 lg:pt-0 lg:pb-0">
      <div className="mx-auto max-w-7xl px-5 py-5 sm:px-6 sm:py-6 lg:px-8">
        {children}
      </div>
    </main>
  );
}
