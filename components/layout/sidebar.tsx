"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/providers/theme-provider";
import {
  CreditCard,
  Home,
  ArrowRightLeft,
  Sparkles,
  Calendar,
  Zap,
  BookOpen,
  Settings,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  Monitor,
  History,
  Heart,
} from "lucide-react";
import { hasSupportLink, getPrimarySupportLink } from "@/lib/referral-links";

interface NavItem {
  label: string;
  shortLabel: string;
  href: string;
  icon: React.ElementType;
}

const navItems: NavItem[] = [
  { label: "Dashboard", shortLabel: "Home", href: "/", icon: Home },
  { label: "My Cards", shortLabel: "Cards", href: "/cards", icon: CreditCard },
  {
    label: "Transfer Partners",
    shortLabel: "Partners",
    href: "/transfer-partners",
    icon: ArrowRightLeft,
  },
  { label: "Benefit Calendar", shortLabel: "Calendar", href: "/calendar", icon: Calendar },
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
  const [collapsed, setCollapsed] = React.useState(false);
  const { theme, setTheme } = useTheme();

  const cycleTheme = () => {
    const next = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
    setTheme(next);
  };

  const ThemeIcon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  const themeLabel =
    theme === "dark" ? "Dark mode" : theme === "light" ? "Light mode" : "System theme";

  return (
    <>
      {/* Desktop sticky sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 lg:flex flex-col border-r border-border bg-card",
          "transition-all duration-300 ease-in-out",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        {/* Logo / brand */}
        <Link
          href="/"
          className={cn(
            "flex h-16 items-center border-b border-border px-4 transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
          />
          <div className={cn("min-w-0", collapsed && "sr-only")}>
            <div className="text-base font-semibold tracking-tight text-foreground leading-tight">
              howcard
            </div>
            <div className="text-[11px] text-muted-foreground leading-tight">
              card tracker
            </div>
          </div>
        </Link>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          <ul className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = isActiveRoute(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={cn(
                      "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      active
                        ? "bg-zinc-200/90 text-zinc-900 font-semibold shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:shadow-none"
                        : "text-muted-foreground hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100",
                      collapsed && "justify-center px-2"
                    )}
                    title={collapsed ? item.label : undefined}
                  >
                    <item.icon
                      className={cn(
                        "h-5 w-5 shrink-0",
                        active ? "text-zinc-900 dark:text-zinc-100" : "text-muted-foreground"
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
        <div className="border-t border-border p-3 space-y-1">
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
              "text-muted-foreground transition-colors hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100",
              collapsed && "justify-center px-2"
            )}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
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

          <button
            type="button"
            onClick={cycleTheme}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
              "text-muted-foreground transition-colors hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100",
              collapsed && "justify-center px-2"
            )}
            title={themeLabel}
          >
            <ThemeIcon className="h-4 w-4 shrink-0" />
            <span className={cn("truncate", collapsed && "sr-only")}>{themeLabel}</span>
          </button>

          <Link
            href="/about"
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActiveRoute(pathname, "/about")
                ? "bg-zinc-200/90 text-zinc-900 font-semibold shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:shadow-none"
                : "text-muted-foreground hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100",
              collapsed && "justify-center px-2"
            )}
            title={collapsed ? "How to Use" : undefined}
            aria-label="How to Use"
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span className={cn("truncate", collapsed && "sr-only")}>How to Use</span>
          </Link>

          <Link
            href="/settings"
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActiveRoute(pathname, "/settings")
                ? "bg-zinc-200/90 text-zinc-900 font-semibold shadow-xs dark:bg-zinc-800 dark:text-zinc-100 dark:shadow-none"
                : "text-muted-foreground hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100",
              collapsed && "justify-center px-2"
            )}
            title={collapsed ? "Settings" : undefined}
            aria-label="Settings"
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span className={cn("truncate", collapsed && "sr-only")}>Settings</span>
          </Link>

          {hasSupportLink() && (
            <a
              href={getPrimarySupportLink()?.url || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors text-amber-700 hover:bg-amber-500/10 dark:text-amber-400 dark:hover:bg-amber-500/15",
                collapsed && "justify-center px-2"
              )}
              title={getPrimarySupportLink()?.label || "Support howcard"}
            >
              <Heart className="h-4 w-4 shrink-0 fill-amber-500/20 text-amber-600 dark:text-amber-400" />
              <span className={cn("truncate", collapsed && "sr-only")}>
                {getPrimarySupportLink()?.label || "Support"}
              </span>
            </a>
          )}
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur-md lg:hidden">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg px-1 py-1 transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/60"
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
          />
          <div className="min-w-0 leading-tight">
            <div className="text-sm font-semibold tracking-tight text-foreground">
              howcard
            </div>
            <div className="text-[10px] text-muted-foreground">card tracker</div>
          </div>
        </Link>

        <div className="flex items-center gap-1.5">
          <Link
            href="/transfer-partners"
            className={cn(
              "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
              isActiveRoute(pathname, "/transfer-partners")
                ? "bg-zinc-200 text-zinc-900 font-semibold dark:bg-zinc-800 dark:text-zinc-100"
                : "text-muted-foreground hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100"
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Bonuses</span>
          </Link>
          <button
            type="button"
            onClick={cycleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100"
            title={themeLabel}
            aria-label={themeLabel}
          >
            <ThemeIcon className="h-4 w-4" />
          </button>
          <Link
            href="/about"
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
              isActiveRoute(pathname, "/about")
                ? "bg-zinc-200 text-zinc-900 font-semibold dark:bg-zinc-800 dark:text-zinc-100"
                : "text-muted-foreground hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100"
            )}
            title="How to Use"
            aria-label="How to Use"
          >
            <BookOpen className="h-4 w-4" />
          </Link>
          <Link
            href="/settings"
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-lg transition-colors",
              isActiveRoute(pathname, "/settings")
                ? "bg-zinc-200 text-zinc-900 font-semibold dark:bg-zinc-800 dark:text-zinc-100"
                : "text-muted-foreground hover:bg-zinc-100 hover:text-foreground dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100"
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
        className="fixed inset-x-0 bottom-0 z-40 flex lg:hidden border-t border-border bg-card/95 backdrop-blur-md supports-[backdrop-filter]:bg-card/80"
        role="navigation"
        aria-label="Mobile navigation"
      >
        <ul className="flex w-full">
          {mobileNavItems.map((item) => {
            const active = isActiveRoute(pathname, item.href);
            return (
              <li key={item.href} className="relative flex-1">
                <Link
                  href={item.href}
                  className={cn(
                    "flex flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium transition-colors",
                    active
                      ? "text-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <item.icon
                    className={cn("h-5 w-5", active && "drop-shadow-sm")}
                    strokeWidth={active ? 2.5 : 2}
                  />
                  <span className="truncate">{item.shortLabel}</span>
                  {active && (
                    <span className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-b-full bg-zinc-500 dark:bg-zinc-400" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
