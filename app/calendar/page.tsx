"use client";

import * as React from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { useTrackerData } from "@/lib/hooks/use-tracker-data";
import { useHydrated } from "@/lib/hooks/use-hydrated";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { CardArtwork } from "@/components/cards/card-artwork";
import {
  cn,
  daysUntil,
  formatCurrency,
  formatDate,
  getBenefitAnnualLabel,
  getResetPeriodLabel,
  parseLocalDate,
  toISODateString,
} from "@/lib/utils";
import type { Benefit } from "@/lib/types";
import {
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

interface CalendarEvent {
  id: string;
  kind: "benefit" | "renewal";
  dateStr: string;
  day: number;
  month: number; // 0-11
  year: number;
  cardId: string;
  cardName: string;
  cardEmoji: string;
  cardColor: string;
  cardImageUrl?: string;
  title: string;
  value: number;
  usedValue?: number;
  benefit?: Benefit;
  isProjected?: boolean;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CalendarPage() {
  const {
    loading,
    todayStr,
    activeWalletCards,
    updateBenefitUsage,
    advanceBenefitPeriod,
    restoreDefaultWalletCards,
  } = useTrackerData();

  const today = React.useMemo(
    () => (todayStr ? parseLocalDate(todayStr) : null),
    [todayStr]
  );
  const [viewMode, setViewMode] = React.useState<"monthly" | "yearly">("monthly");
  const [selectedYearOverride, setSelectedYearOverride] = React.useState<number | null>(null);
  const [selectedMonthOverride, setSelectedMonthOverride] = React.useState<number | null>(null);
  const selectedYear = selectedYearOverride ?? (today ? today.getFullYear() : 2026);
  const selectedMonth = selectedMonthOverride ?? (today ? today.getMonth() : 0);
  const [selectedDay, setSelectedDay] = React.useState<number | null>(null);
  const [cardFilter, setCardFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "remaining" | "completed">("all");
  const mounted = useHydrated();

  // Build calendar events for the whole selectedYear (including actual reset dates & recurring projections)
  const yearEvents = React.useMemo(() => {
    const events: CalendarEvent[] = [];

    for (const { userCard, card } of activeWalletCards) {
      if (cardFilter !== "all" && card.id !== cardFilter) continue;

      const cardMeta = {
        cardId: card.id,
        cardName: card.name,
        cardEmoji: card.iconEmoji,
        cardColor: card.color,
        cardImageUrl: card.imageUrl,
      };

      // Renewal event in selectedYear (using renewalDate's month/day if same year or recurring anniversary)
      const renewalParsed = parseLocalDate(userCard.renewalDate);
      const rMonth = renewalParsed.getMonth();
      const rDay = Math.min(
        renewalParsed.getDate(),
        new Date(selectedYear, rMonth + 1, 0).getDate()
      );
      const renewalDateForYear = toISODateString(new Date(selectedYear, rMonth, rDay));
      events.push({
        id: `renewal-${userCard.id}-${selectedYear}`,
        kind: "renewal",
        dateStr: renewalDateForYear,
        day: rDay,
        month: rMonth,
        year: selectedYear,
        ...cardMeta,
        title:
          card.annualFee > 0
            ? `Annual Fee Renewal (${formatCurrency(card.annualFee)})`
            : "Card Anniversary",
        value: card.annualFee,
        isProjected: renewalParsed.getFullYear() !== selectedYear,
      });

      // Benefit events
      for (const b of card.benefits) {
        if (b.annualValue <= 0) continue;

        if (statusFilter === "remaining" && b.usedValue >= b.annualValue) continue;
        if (statusFilter === "completed" && b.usedValue < b.annualValue) continue;

        const actualReset = parseLocalDate(b.resetDate);
        const actualYear = actualReset.getFullYear();
        const actualMonth = actualReset.getMonth();

        if (b.resetPeriod === "monthly") {
          for (let m = 0; m < 12; m++) {
            const lastDay = new Date(selectedYear, m + 1, 0).getDate();
            const isCurrentPeriod = selectedYear === actualYear && m === actualMonth;
            const d = isCurrentPeriod ? actualReset.getDate() : lastDay;
            events.push({
              id: `${b.id}-${selectedYear}-${m}`,
              kind: "benefit",
              dateStr: toISODateString(new Date(selectedYear, m, d)),
              day: d,
              month: m,
              year: selectedYear,
              ...cardMeta,
              title: b.name,
              value: Math.round(b.annualValue / 12),
              usedValue: isCurrentPeriod ? b.usedValue : undefined,
              benefit: b,
              isProjected: !isCurrentPeriod,
            });
          }
        } else if (b.resetPeriod === "quarterly") {
          const qMonths = [2, 5, 8, 11];
          for (const m of qMonths) {
            const lastDay = new Date(selectedYear, m + 1, 0).getDate();
            const isCurrentPeriod =
              selectedYear === actualYear && Math.floor(actualMonth / 3) === Math.floor(m / 3);
            events.push({
              id: `${b.id}-${selectedYear}-${m}`,
              kind: "benefit",
              dateStr: toISODateString(new Date(selectedYear, m, lastDay)),
              day: lastDay,
              month: m,
              year: selectedYear,
              ...cardMeta,
              title: b.name,
              value: Math.round(b.annualValue / 4),
              usedValue: isCurrentPeriod ? b.usedValue : undefined,
              benefit: b,
              isProjected: !isCurrentPeriod,
            });
          }
        } else if (b.resetPeriod === "semi_annual") {
          const sMonths = [5, 11];
          for (const m of sMonths) {
            const lastDay = new Date(selectedYear, m + 1, 0).getDate();
            const isCurrentPeriod =
              selectedYear === actualYear && (actualMonth < 6 ? m === 5 : m === 11);
            events.push({
              id: `${b.id}-${selectedYear}-${m}`,
              kind: "benefit",
              dateStr: toISODateString(new Date(selectedYear, m, lastDay)),
              day: lastDay,
              month: m,
              year: selectedYear,
              ...cardMeta,
              title: b.name,
              value: Math.round(b.annualValue / 2),
              usedValue: isCurrentPeriod ? b.usedValue : undefined,
              benefit: b,
              isProjected: !isCurrentPeriod,
            });
          }
        } else if (b.resetPeriod === "calendar_year") {
          events.push({
            id: `${b.id}-${selectedYear}-11`,
            kind: "benefit",
            dateStr: `${selectedYear}-12-31`,
            day: 31,
            month: 11,
            year: selectedYear,
            ...cardMeta,
            title: b.name,
            value: b.annualValue,
            usedValue: selectedYear === actualYear ? b.usedValue : undefined,
            benefit: b,
            isProjected: selectedYear !== actualYear,
          });
        } else {
          // annual / cardmember_year
          const d = Math.min(
            actualReset.getDate(),
            new Date(selectedYear, actualMonth + 1, 0).getDate()
          );
          events.push({
            id: `${b.id}-${selectedYear}`,
            kind: "benefit",
            dateStr: toISODateString(new Date(selectedYear, actualMonth, d)),
            day: d,
            month: actualMonth,
            year: selectedYear,
            ...cardMeta,
            title: b.name,
            value: b.annualValue,
            usedValue: selectedYear === actualYear ? b.usedValue : undefined,
            benefit: b,
            isProjected: selectedYear !== actualYear,
          });
        }
      }
    }

    return events.sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  }, [activeWalletCards, cardFilter, selectedYear, statusFilter]);

  const monthEvents = React.useMemo(
    () => yearEvents.filter((e) => e.month === selectedMonth),
    [selectedMonth, yearEvents]
  );

  const visibleMonthEvents = React.useMemo(
    () => (selectedDay ? monthEvents.filter((e) => e.day === selectedDay) : monthEvents),
    [monthEvents, selectedDay]
  );

  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const firstDayOffset = new Date(selectedYear, selectedMonth, 1).getDay();

  // Monthly chart data for Yearly view
  const yearlyChartData = React.useMemo(() => {
    return MONTH_NAMES.map((name, idx) => {
      const mEvents = yearEvents.filter((e) => e.month === idx);
      const creditsValue = mEvents
        .filter((e) => e.kind === "benefit")
        .reduce((s, e) => s + e.value, 0);
      const renewalFees = mEvents
        .filter((e) => e.kind === "renewal")
        .reduce((s, e) => s + e.value, 0);
      return {
        month: name.slice(0, 3),
        "Expiring Credits": creditsValue,
        "Annual Fees": renewalFees,
      };
    });
  }, [yearEvents]);

  // All credits utilization overview
  const allCredits = React.useMemo(() => {
    const items: { card: (typeof activeWalletCards)[number]["card"]; benefit: Benefit }[] = [];
    for (const { card } of activeWalletCards) {
      if (cardFilter !== "all" && card.id !== cardFilter) continue;
      for (const b of card.benefits) {
        if (b.annualValue <= 0) continue;
        if (statusFilter === "remaining" && b.usedValue >= b.annualValue) continue;
        if (statusFilter === "completed" && b.usedValue < b.annualValue) continue;
        items.push({ card, benefit: b });
      }
    }
    return items.sort((a, b) => a.benefit.resetDate.localeCompare(b.benefit.resetDate));
  }, [activeWalletCards, cardFilter, statusFilter]);

  const navigateMonth = (delta: number) => {
    const d = new Date(selectedYear, selectedMonth + delta, 1);
    setSelectedYearOverride(d.getFullYear());
    setSelectedMonthOverride(d.getMonth());
    setSelectedDay(null);
  };

  if (loading) {
    return <div className="h-96 animate-pulse rounded-xl bg-muted" />;
  }

  if (activeWalletCards.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Benefit Calendar</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track monthly &amp; annual credits, reset dates, and card renewals.
          </p>
        </div>
        <EmptyState
          icon={CalendarIcon}
          title="No cards in wallet yet"
          description="Restore your default 5 cards or visit My Cards to visualize expiring credits and annual fee renewal dates."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" onClick={() => void restoreDefaultWalletCards()}>
                Restore Default 5 Cards
              </Button>
              <Link href="/cards">
                <Button variant="outline">Go to My Cards</Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Benefit Calendar</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track expiring credits, recurring resets, and annual fee renewal dates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setViewMode("monthly")}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                viewMode === "monthly"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Monthly View
            </button>
            <button
              type="button"
              onClick={() => setViewMode("yearly")}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                viewMode === "yearly"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Yearly View
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Select
          options={[
            { value: "all", label: "All Wallet Cards" },
            ...activeWalletCards.map(({ card }) => ({
              value: card.id,
              label: `${card.iconEmoji} ${card.name}`,
            })),
          ]}
          value={cardFilter}
          onChange={(e) => setCardFilter(e.target.value)}
        />
        <Select
          options={[
            { value: "all", label: "All Credit Statuses" },
            { value: "remaining", label: "Unused / Available Only" },
            { value: "completed", label: "Fully Used Only" },
          ]}
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | "remaining" | "completed")
          }
        />
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedYearOverride(null);
              setSelectedMonthOverride(null);
              setSelectedDay(null);
            }}
          >
            Today
          </Button>
        </div>
      </div>

      {viewMode === "monthly" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Calendar Grid */}
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between pb-4">
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => navigateMonth(-1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <h2 className="min-w-[160px] text-center text-base font-semibold">
                  {MONTH_NAMES[selectedMonth]} {selectedYear}
                </h2>
                <Button variant="outline" size="sm" onClick={() => navigateMonth(1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              {selectedDay && (
                <Button variant="ghost" size="sm" onClick={() => setSelectedDay(null)}>
                  Show All Month ({monthEvents.length})
                </Button>
              )}
            </CardHeader>

            <CardContent>
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground mb-2">
                {WEEKDAYS.map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: firstDayOffset }).map((_, i) => (
                  <div key={`empty-${i}`} className="min-h-[76px] rounded-lg bg-muted/20" />
                ))}

                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const dayNum = idx + 1;
                  const dayEvents = monthEvents.filter((e) => e.day === dayNum);
                  const isToday =
                    today !== null &&
                    selectedYear === today.getFullYear() &&
                    selectedMonth === today.getMonth() &&
                    dayNum === today.getDate();
                  const isSelected = selectedDay === dayNum;

                  return (
                    <button
                      key={dayNum}
                      type="button"
                      onClick={() =>
                        setSelectedDay((prev) => (prev === dayNum ? null : dayNum))
                      }
                      className={cn(
                        "flex min-h-[76px] flex-col items-start rounded-lg border p-1.5 text-left transition-colors",
                        isSelected
                          ? "border-primary bg-accent/60"
                          : "border-border hover:bg-muted/40",
                        isToday && "ring-2 ring-primary/50"
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-medium",
                          isToday && "bg-primary text-primary-foreground"
                        )}
                      >
                        {dayNum}
                      </span>

                      <div className="mt-1 flex w-full flex-col gap-0.5 overflow-hidden">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <span
                            key={ev.id}
                            className={cn(
                              "flex items-center gap-1 rounded px-1 py-0.5 text-[10px] font-medium min-w-0",
                              ev.kind === "renewal"
                                ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                                : "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
                            )}
                          >
                            <CardArtwork
                              card={{
                                id: ev.cardId,
                                name: ev.cardName,
                                color: ev.cardColor,
                                iconEmoji: ev.cardEmoji,
                                imageUrl: ev.cardImageUrl,
                              }}
                              size="2xs"
                            />
                            <span className="truncate">{ev.title}</span>
                          </span>
                        ))}
                        {dayEvents.length > 2 && (
                          <span className="px-1 text-[10px] text-muted-foreground">
                            +{dayEvents.length - 2} more
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Selected Month / Day Agenda */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {selectedDay
                  ? `${MONTH_NAMES[selectedMonth]} ${selectedDay}, ${selectedYear}`
                  : `${MONTH_NAMES[selectedMonth]} Expirations & Renewals`}
              </CardTitle>
              <CardDescription>
                {visibleMonthEvents.length} event{visibleMonthEvents.length === 1 ? "" : "s"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 max-h-[540px] overflow-y-auto">
              {visibleMonthEvents.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No expiring credits or renewals on this date.
                </p>
              ) : (
                visibleMonthEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-lg border border-border p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <CardArtwork
                            card={{
                              id: ev.cardId,
                              name: ev.cardName,
                              color: ev.cardColor,
                              iconEmoji: ev.cardEmoji,
                              imageUrl: ev.cardImageUrl,
                            }}
                            size="xs"
                          />
                          <Link
                            href={`/cards/${ev.cardId}`}
                            className="truncate text-sm font-semibold hover:underline"
                          >
                            {ev.title}
                          </Link>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {ev.cardName} • {formatDate(ev.dateStr)}
                          {ev.kind === "benefit" &&
                            ev.benefit &&
                            ev.benefit.annualValue > 0 &&
                            ` • ${getBenefitAnnualLabel(ev.benefit)}`}
                        </p>
                      </div>
                      <Badge variant={ev.kind === "renewal" ? "warning" : "success"}>
                        {ev.value > 0 ? formatCurrency(ev.value) : "Perks"}
                      </Badge>
                    </div>

                    {ev.benefit && !ev.isProjected && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs text-muted-foreground">
                          Used {formatCurrency(ev.benefit.usedValue)} /{" "}
                          {formatCurrency(ev.benefit.annualValue)}
                        </span>
                        <div className="flex items-center gap-1">
                          {ev.benefit.usedValue < ev.benefit.annualValue && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                updateBenefitUsage(ev.benefit!.id, ev.benefit!.annualValue)
                              }
                            >
                              <Check className="h-3 w-3" />
                              Mark Used
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => advanceBenefitPeriod(ev.benefit!)}
                            title="Advance to next reset cycle"
                          >
                            <RotateCcw className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    )}
                    {ev.isProjected && (
                      <div className="text-[11px] text-muted-foreground italic">
                        Projected recurring {ev.kind === "renewal" ? "anniversary" : "reset"}
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        /* Yearly View */
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedYearOverride(selectedYear - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="min-w-[80px] text-center text-lg font-bold">
                {selectedYear}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedYearOverride(selectedYear + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <span className="text-xs text-muted-foreground">
              Click any month to open its daily calendar
            </span>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {selectedYear} Expiring Credits vs. Annual Fees by Month
              </CardTitle>
            </CardHeader>
            <CardContent>
              {mounted ? (
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart data={yearlyChartData}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v}`} />
                      <Tooltip formatter={(v) => formatCurrency(Number(v ?? 0))} />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                      <Bar dataKey="Expiring Credits" fill="#10b981" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Annual Fees" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[250px] w-full animate-pulse rounded-lg bg-muted" />
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MONTH_NAMES.map((monthName, mIdx) => {
              const mEvents = yearEvents.filter((e) => e.month === mIdx);
              const creditsTotal = mEvents
                .filter((e) => e.kind === "benefit")
                .reduce((s, e) => s + e.value, 0);
              const feesTotal = mEvents
                .filter((e) => e.kind === "renewal")
                .reduce((s, e) => s + e.value, 0);
              const isCurrentMonth =
                today !== null &&
                selectedYear === today.getFullYear() &&
                mIdx === today.getMonth();

              return (
                <Card
                  key={monthName}
                  className={cn(
                    "cursor-pointer transition-all hover:shadow-md",
                    isCurrentMonth && "ring-2 ring-primary"
                  )}
                  onClick={() => {
                    setSelectedMonthOverride(mIdx);
                    setSelectedDay(null);
                    setViewMode("monthly");
                  }}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{monthName}</CardTitle>
                      {isCurrentMonth && <Badge>Current</Badge>}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Credits Resetting</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(creditsTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Renewal Fees</span>
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {formatCurrency(feesTotal)}
                      </span>
                    </div>
                    <div className="pt-1 text-muted-foreground">
                      {mEvents.length} item{mEvents.length === 1 ? "" : "s"}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Full Credit Utilization Tracker */}
      <Card>
        <CardHeader>
          <CardTitle>All Wallet Credits &amp; Utilization</CardTitle>
          <CardDescription>
            Update used amounts directly or reset a benefit for its next period.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {allCredits.map(({ card, benefit }) => {
              const dLeft = daysUntil(benefit.resetDate);
              const pct = Math.min(
                100,
                Math.round((benefit.usedValue / Math.max(1, benefit.annualValue)) * 100)
              );
              const isFull = benefit.usedValue >= benefit.annualValue;

              return (
                <div
                  key={benefit.id}
                  className="flex flex-col gap-3 rounded-lg border border-border p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardArtwork card={card} size="sm" />
                      <Link
                        href={`/cards/${card.id}`}
                        className="text-sm font-semibold hover:underline"
                      >
                        {benefit.name}
                      </Link>
                      <Badge variant="outline">{getResetPeriodLabel(benefit.resetPeriod)}</Badge>
                      <Badge
                        variant={
                          isFull
                            ? "success"
                            : dLeft <= 14
                            ? "destructive"
                            : "secondary"
                        }
                      >
                        {isFull
                          ? "Used"
                          : dLeft < 0
                          ? `Expired ${Math.abs(dLeft)}d ago`
                          : `${dLeft}d left`}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {card.name} • Resets {formatDate(benefit.resetDate)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {benefit.description || getBenefitAnnualLabel(benefit)}
                    </div>
                    <div className="flex items-center gap-3 max-w-md">
                      <Progress value={benefit.usedValue} max={benefit.annualValue} />
                      <span className="shrink-0 text-xs font-medium">
                        {formatCurrency(benefit.usedValue)} / {formatCurrency(benefit.annualValue)} (
                        {pct}%)
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!isFull && (
                      <Button
                        size="sm"
                        onClick={() => updateBenefitUsage(benefit.id, benefit.annualValue)}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Mark Full
                      </Button>
                    )}
                    {benefit.usedValue > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateBenefitUsage(benefit.id, 0)}
                      >
                        Clear $0
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => advanceBenefitPeriod(benefit)}
                      title="Reset to $0 and move reset date to next period"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Next Period
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

