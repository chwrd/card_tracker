import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Benefit, BenefitResetPeriod, CreditCard, SpendCategory, TransferBonus } from "./types";
import { getIssuerLabel, isValidIsoDateString, sanitizeHexColor } from "./input-validation";
export { getIssuerLabel };

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const MONTH_NAMES = [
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
] as const;

export function formatCurrency(amount: number): string {
  if (!Number.isFinite(amount)) return "$0";
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCurrencyExact(amount: number): string {
  if (!Number.isFinite(amount)) return "$0.00";
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Parse a YYYY-MM-DD or ISO date string into a local calendar Date at midnight.
 * Prevents UTC midnight strings from shifting backward by one day in negative UTC offsets.
 */
export function parseLocalDate(dateStr: string): Date {
  if (!dateStr || typeof dateStr !== "string") return new Date(NaN);
  const datePart = dateStr.split('T')[0];
  const parts = datePart.split('-').map(Number);
  if (parts.length === 3 && !parts.some(Number.isNaN)) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date(dateStr);
}

export function toISODateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return '—';
  const date = parseLocalDate(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(isoStr: string): string {
  if (!isoStr || typeof isoStr !== "string") return '—';
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return isoStr;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function daysUntil(dateStr: string, referenceDate: Date = new Date()): number {
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const target = parseLocalDate(dateStr);
  const diffTime = target.getTime() - today.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
}

export function getNextResetDate(period: BenefitResetPeriod, fromDate: Date = new Date()): string {
  const year = fromDate.getFullYear();
  const month = fromDate.getMonth();

  switch (period) {
    case 'monthly': {
      // End of current month
      const endOfMonth = new Date(year, month + 1, 0);
      return toISODateString(endOfMonth);
    }
    case 'quarterly': {
      const quarterEndMonth = Math.floor(month / 3) * 3 + 3;
      const endOfQuarter = new Date(year, quarterEndMonth, 0);
      return toISODateString(endOfQuarter);
    }
    case 'semi_annual': {
      // Jun 30 or Dec 31
      const endDate = month < 6 ? new Date(year, 5, 30) : new Date(year, 11, 31);
      return toISODateString(endDate);
    }
    case 'calendar_year': {
      return `${year}-12-31`;
    }
    case 'four_years': {
      const daysInTargetMonth = new Date(year + 4, month + 1, 0).getDate();
      const nextFourYears = new Date(year + 4, month, Math.min(fromDate.getDate(), daysInTargetMonth));
      return toISODateString(nextFourYears);
    }
    case 'one_time':
    case 'cardmember_year':
    case 'annual':
    default: {
      const daysInTargetMonth = new Date(year + 1, month + 1, 0).getDate();
      const nextYear = new Date(year + 1, month, Math.min(fromDate.getDate(), daysInTargetMonth));
      return toISODateString(nextYear);
    }
  }
}

export interface AnnualCreditRenewalTrack {
  benefitId: string;
  cardId: string;
  name: string;
  description: string;
  annualValue: number;
  perceivedValue: number;
  usedValue: number;
  remainingValue: number;
  resetPeriod: BenefitResetPeriod;
  /**
   * The effective renewal date tracked for this annual credit.
   * If a card renewal date is provided, it aligns with that date;
   * otherwise falls back to the benefit's resetDate.
   */
  renewalDate: string;
  /**
   * Days until this credit renews / expires (relative to referenceDate).
   * Positive means days remaining; negative means already past renewal.
   */
  daysUntilRenewal: number;
  /**
   * True if renewalDate has passed (daysUntilRenewal < 0).
   */
  isExpired: boolean;
  /**
   * True if renewing within 30 days (0 <= daysUntilRenewal <= 30).
   */
  isExpiringSoon: boolean;
  /**
   * True if benefit has been fully used for this cardmember year.
   */
  isCompleted: boolean;
  /**
   * Human-readable formatted renewal date string (e.g. "Aug 15, 2026").
   */
  formattedRenewalDate: string;
  /**
   * Status of this credit for UI badges and indicators:
   * 'completed' (fully used), 'expired' (renewal passed with unused credit),
   * 'expiring_soon' (within 30 days), 'active' (healthy unused credit).
   */
  status: "completed" | "expired" | "expiring_soon" | "active";
}

/**
 * Returns the effective perceived annual dollar value for a benefit,
 * falling back to face `annualValue` when `perceivedValue` is unset.
 */
export function getBenefitPerceivedValue(
  benefit: Pick<Benefit, 'annualValue' | 'perceivedValue'>
): number {
  const raw =
    typeof benefit.perceivedValue === 'number' && Number.isFinite(benefit.perceivedValue)
      ? benefit.perceivedValue
      : benefit.annualValue;
  return Math.max(0, Number.isFinite(raw) ? raw : 0);
}

/**
 * Returns true if the user has customized a benefit's perceived value
 * away from its catalog/face `annualValue`.
 */
export function hasCustomPerceivedValue(
  benefit: Pick<Benefit, 'annualValue' | 'perceivedValue'>
): boolean {
  return (
    typeof benefit.perceivedValue === 'number' &&
    Number.isFinite(benefit.perceivedValue) &&
    benefit.perceivedValue !== benefit.annualValue
  );
}

/**
 * Scales a raw (face-value-relative) used amount into perceived-value dollars.
 */
function scaleRawUsedToPerceived(
  benefit: Pick<Benefit, 'annualValue' | 'perceivedValue'>,
  rawUsed: number
): number {
  const clampedRaw = Math.max(0, Number(rawUsed) || 0);
  if (!hasCustomPerceivedValue(benefit)) {
    return clampedRaw;
  }
  const perceivedMax = getBenefitPerceivedValue(benefit);
  if (perceivedMax === 0) return 0;
  if (benefit.annualValue <= 0) {
    return Math.min(perceivedMax, clampedRaw);
  }
  return Math.min(
    perceivedMax,
    Math.round((clampedRaw / benefit.annualValue) * perceivedMax)
  );
}

/**
 * Converts a user-entered perceived dollar usage into the underlying raw
 * face-value-relative `usedValue` stored on the Benefit record.
 */
export function convertPerceivedUsedToRawUsed(
  benefit: Pick<Benefit, 'annualValue' | 'perceivedValue'>,
  perceivedUsed: number
): number {
  const clampedPerceived = Math.max(0, Number(perceivedUsed) || 0);
  if (!hasCustomPerceivedValue(benefit)) {
    return clampedPerceived;
  }
  if (benefit.annualValue <= 0) {
    return clampedPerceived;
  }
  const perceivedMax = getBenefitPerceivedValue(benefit);
  if (perceivedMax === 0) {
    return clampedPerceived > 0 ? benefit.annualValue : 0;
  }
  return Math.min(
    benefit.annualValue,
    Math.round((clampedPerceived / perceivedMax) * benefit.annualValue)
  );
}

type BenefitEndCheckInput = Pick<Benefit, 'endDate'> &
  Partial<Pick<Benefit, 'name' | 'description' | 'endNote' | 'activatedDate'>>;

function normalizeIsoDateOnly(value?: string): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  const dateOnly = trimmed.split('T')[0];
  return isValidIsoDateString(dateOnly) ? dateOnly : undefined;
}

export function addCalendarMonthsClamped(isoDate: string, months: number): string | undefined {
  const normalized = normalizeIsoDateOnly(isoDate);
  if (!normalized) return undefined;
  const parsed = parseLocalDate(normalized);
  if (Number.isNaN(parsed.getTime())) return undefined;
  const totalMonths = parsed.getMonth() + months;
  const targetYear = parsed.getFullYear() + Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  const targetDay = Math.min(parsed.getDate(), lastDay);
  return toISODateString(new Date(targetYear, targetMonth, targetDay));
}

/**
 * Infers the promo/trial duration in months for activation-based benefits
 * (e.g., 6-month DashPass trial or 12-month / 1-year offer).
 */
export function getBenefitActivationDurationMonths(
  benefit: Partial<Pick<Benefit, 'name' | 'description' | 'endNote'>>
): number | null {
  const text = `${benefit.name ?? ''} ${benefit.description ?? ''} ${benefit.endNote ?? ''}`;
  if (/\b6-month\b/i.test(text)) return 6;
  if (/\b(?:12-month|12-mo|1-year|1-yr)\b/i.test(text)) return 12;
  return null;
}

/**
 * Resolves the effective YYYY-MM-DD expiration date for a benefit, accounting for
 * `activatedDate` on time-limited trials/promos (6-month or 12-month offers).
 */
export function getBenefitEffectiveEndDate(
  benefit: BenefitEndCheckInput
): string | undefined {
  const baseEndDate = normalizeIsoDateOnly(benefit.endDate);
  const activated = normalizeIsoDateOnly(benefit.activatedDate);
  if (!activated) return baseEndDate;

  const durationMonths = getBenefitActivationDurationMonths(benefit);
  if (!durationMonths) return baseEndDate;

  const activationExpiry = addCalendarMonthsClamped(activated, durationMonths);
  if (!activationExpiry) return baseEndDate;

  const note = benefit.endNote?.trim() ?? '';
  const desc = benefit.description?.trim() ?? '';
  const isActivateByOnly =
    /^activate\s+by\b/i.test(note) && !/\bthrough\s+\d{4}-\d{2}-\d{2}\b/i.test(desc);

  if (isActivateByOnly || !baseEndDate) {
    return activationExpiry;
  }
  return activationExpiry < baseEndDate ? activationExpiry : baseEndDate;
}

/**
 * Returns true when the user has explicitly hidden this credit or benefit.
 */
export function isBenefitHidden(
  benefit: Pick<Benefit, 'isHidden'>
): boolean {
  return benefit.isHidden === true;
}

/**
 * Timezone-safe check returning true iff the benefit's effective end date is set and
 * the local calendar date of `referenceDate` is strictly after that date.
 */
export function isBenefitEnded(
  benefit: BenefitEndCheckInput,
  referenceDate: Date = new Date()
): boolean {
  const effectiveEnd = getBenefitEffectiveEndDate(benefit);
  if (!effectiveEnd) return false;
  return toISODateString(referenceDate) > effectiveEnd;
}

/**
 * Timezone-safe check returning true if a benefit has already ended as of
 * `referenceDate`, OR if the specified calendar month starts strictly after its effective end date.
 */
export function isBenefitEndedForMonth(
  benefit: BenefitEndCheckInput,
  year: number,
  monthZeroIndexed: number,
  referenceDate: Date = new Date()
): boolean {
  const effectiveEnd = getBenefitEffectiveEndDate(benefit);
  if (!effectiveEnd) return false;
  if (isBenefitEnded(benefit, referenceDate)) return true;
  const monthStartIso = `${year}-${String(monthZeroIndexed + 1).padStart(2, '0')}-01`;
  return monthStartIso > effectiveEnd;
}

/**
 * Formats a concise human-readable end/sunset note for a benefit with `endDate` and/or `endNote`.
 */
export function formatBenefitEndNote(
  benefit: Pick<Benefit, 'endDate' | 'endNote' | 'activatedDate'>
): string | null {
  const note = benefit.endNote?.trim();
  const endDate = benefit.endDate?.trim();
  if (benefit.activatedDate && note && /^activate\s+by\b/i.test(note)) {
    return null;
  }
  if (note && endDate) {
    const formatted = formatDate(endDate);
    if (
      note.toLowerCase().includes(formatted.toLowerCase()) ||
      note.toLowerCase().includes(endDate.toLowerCase()) ||
      /^ends\b/i.test(note)
    ) {
      return note;
    }
    return `Ends ${formatted} — ${note}`;
  }
  if (note) return note;
  if (endDate) return `Ends ${formatDate(endDate)}`;
  return null;
}

/**
 * Returns true if a benefit is an annual statement credit tied to the cardmember year / annual cycle.
 */
export function isAnnualCredit(
  benefit: Pick<Benefit, "type" | "resetPeriod">
): boolean {
  return (
    benefit.type === "credit" &&
    (benefit.resetPeriod === "cardmember_year" || benefit.resetPeriod === "annual")
  );
}

/**
 * Returns true if a credit resets on a calendar-year basis (full year or semi-annual)
 * and tracks per-year usage in `annualCompletion` without aligning to card renewal date.
 */
export function isCalendarYearTrackedCredit(
  benefit: Pick<Benefit, "type" | "resetPeriod">
): boolean {
  return (
    benefit.type === "credit" &&
    (benefit.resetPeriod === "calendar_year" || benefit.resetPeriod === "semi_annual")
  );
}

/**
 * Returns true if a credit stores per-year usage history in `annualCompletion`
 * (anniversary/annual, calendar-year, or semi-annual).
 */
export function isYearTrackedCredit(
  benefit: Pick<Benefit, "type" | "resetPeriod">
): boolean {
  return isAnnualCredit(benefit) || isCalendarYearTrackedCredit(benefit);
}

export interface AnnualAnniversaryCycle {
  /** The last anniversary date that occurred (start of current cycle, YYYY-MM-DD) */
  lastAnniversaryDate: string;
  /** The next upcoming anniversary date when the credit refreshes again (end of current cycle, YYYY-MM-DD) */
  nextAnniversaryDate: string;
  /** Number of days remaining until next anniversary refresh */
  daysUntilNextRefresh: number;
  /** The starting year of this anniversary cycle (e.g. 2026 for April 2026 - April 2027) */
  cycleStartYear: number;
  /** The ending year of this anniversary cycle (e.g. 2027 for April 2026 - April 2027) */
  cycleEndYear: number;
  /** Human-readable cycle range (e.g. "Apr 18, 2026 – Apr 18, 2027") */
  cycleLabel: string;
}

/**
 * Calculates the current anniversary cycle for an annual card benefit, based on the
 * card's Last Annual Payment / Card Open Date.
 *
 * Credit card annual statement credits refresh every year after the card's anniversary.
 * This helper calculates the start of the current cycle (last anniversary) and the end
 * of the cycle (next anniversary when it refreshes again), guaranteeing positive countdowns.
 *
 * @param baseDateStr The last annual payment date or card open date (YYYY-MM-DD)
 * @param referenceDate Reference date for the calculation (defaults to today)
 */
export function getAnnualAnniversaryCycle(
  baseDateStr?: string,
  referenceDate: Date = new Date()
): AnnualAnniversaryCycle {
  const ref = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  const parsed = baseDateStr ? parseLocalDate(baseDateStr) : null;
  if (!parsed || Number.isNaN(parsed.getTime())) {
    const startYear = ref.getFullYear();
    const last = new Date(startYear, ref.getMonth(), ref.getDate());
    const nextYear = startYear + 1;
    const daysInNextYearMonth = new Date(nextYear, ref.getMonth() + 1, 0).getDate();
    const next = new Date(nextYear, ref.getMonth(), Math.min(ref.getDate(), daysInNextYearMonth));
    const nextStr = toISODateString(next);
    return {
      lastAnniversaryDate: toISODateString(last),
      nextAnniversaryDate: nextStr,
      daysUntilNextRefresh: Math.max(0, daysUntil(nextStr, ref)),
      cycleStartYear: startYear,
      cycleEndYear: startYear + 1,
      cycleLabel: `${formatDate(toISODateString(last))} – ${formatDate(nextStr)}`,
    };
  }

  const month = parsed.getMonth();
  const day = parsed.getDate();
  const refYear = ref.getFullYear();

  // Candidate anniversary in the reference year
  const daysInRefYearMonth = new Date(refYear, month + 1, 0).getDate();
  const candidateThisYear = new Date(refYear, month, Math.min(day, daysInRefYearMonth));

  let lastAnniversary: Date;
  let nextAnniversary: Date;
  let cycleStartYear: number;

  if (candidateThisYear.getTime() <= ref.getTime()) {
    // Anniversary for this calendar year has already arrived or passed (after anniversary):
    // Current cycle runs from this year's anniversary to next year's anniversary.
    lastAnniversary = candidateThisYear;
    cycleStartYear = refYear;

    const nextYear = refYear + 1;
    const daysInNextYearMonth = new Date(nextYear, month + 1, 0).getDate();
    nextAnniversary = new Date(nextYear, month, Math.min(day, daysInNextYearMonth));
  } else {
    // This year's anniversary has not arrived yet:
    // Current cycle runs from last year's anniversary to this year's anniversary.
    nextAnniversary = candidateThisYear;
    const prevYear = refYear - 1;
    cycleStartYear = prevYear;

    const daysInPrevYearMonth = new Date(prevYear, month + 1, 0).getDate();
    lastAnniversary = new Date(prevYear, month, Math.min(day, daysInPrevYearMonth));
  }

  const lastStr = toISODateString(lastAnniversary);
  const nextStr = toISODateString(nextAnniversary);

  return {
    lastAnniversaryDate: lastStr,
    nextAnniversaryDate: nextStr,
    daysUntilNextRefresh: Math.max(0, daysUntil(nextStr, ref)),
    cycleStartYear,
    cycleEndYear: cycleStartYear + 1,
    cycleLabel: `${formatDate(lastStr)} – ${formatDate(nextStr)}`,
  };
}

/**
 * Given a base date (such as a card open date, last annual payment date, or previous reset date),
 * calculates the next upcoming annual refresh date on or after the reference date.
 * Because credit card annual benefits and annual fees refresh every year after anniversary,
 * this is guaranteed to resolve to a date strictly on or after referenceDate, ensuring positive countdowns.
 *
 * @param baseDateStr The last annual payment date, card open date, or previous reset date (YYYY-MM-DD)
 * @param referenceDate Reference date for the calculation (defaults to today)
 * @returns Next annual refresh ISO date string (YYYY-MM-DD)
 */
export function getNextAnnualRefreshDate(
  baseDateStr?: string,
  referenceDate: Date = new Date()
): string {
  return getAnnualAnniversaryCycle(baseDateStr, referenceDate).nextAnniversaryDate;
}

/**
 * Returns sorted, unique redemption years for a 4-year (e.g. Global Entry) credit.
 * Reads positive entries from `annualCompletion`, falling back to `resetDate - 4 years`
 * for legacy active records without `annualCompletion` history.
 */
export function getFourYearRedeemedYears(
  benefit: Pick<Benefit, "usedValue" | "resetDate" | "annualCompletion">,
  referenceDate: Date = new Date()
): number[] {
  const years = new Set<number>();
  if (benefit.annualCompletion) {
    for (const [key, value] of Object.entries(benefit.annualCompletion)) {
      if (!/^\d{4}$/.test(key)) continue;
      if (Number(value) > 0) {
        years.add(Number(key));
      }
    }
  }
  if (
    years.size === 0 &&
    benefit.usedValue > 0 &&
    benefit.resetDate &&
    isValidIsoDateString(benefit.resetDate)
  ) {
    const todayStr = toISODateString(referenceDate);
    if (benefit.resetDate > todayStr) {
      const resetYear = parseLocalDate(benefit.resetDate).getFullYear();
      years.add(resetYear - 4);
    }
  }
  return Array.from(years).sort((a, b) => a - b);
}

/** Earliest year selectable in benefit/credit year steppers and calendar navigation. */
export const MIN_BENEFIT_YEAR = 2010;

/**
 * Steps the year selector for a 4-year credit.
 * - Unredeemed years advance/retreat by 1 year.
 * - Redeemed years skip the 3 intervening years (jumping +4 forward / -4 backward).
 * - When `maxYear` / `minYear` are provided, steps never exit `[minYear, maxYear]`.
 */
export function stepFourYearCreditYear(
  currentYear: number,
  delta: -1 | 1,
  redeemedYears: number[],
  maxYear?: number,
  minYear?: number
): number {
  const sorted = Array.from(new Set(redeemedYears)).sort((a, b) => a - b);
  let candidate = currentYear + delta;

  if (delta > 0) {
    let adjusted = true;
    while (adjusted) {
      adjusted = false;
      for (const redeemedYear of sorted) {
        if (candidate > redeemedYear && candidate < redeemedYear + 4) {
          candidate = redeemedYear + 4;
          adjusted = true;
          break;
        }
      }
    }
    if (maxYear !== undefined && candidate > maxYear) {
      return currentYear;
    }
    return candidate;
  }

  let adjusted = true;
  while (adjusted) {
    adjusted = false;
    for (let i = sorted.length - 1; i >= 0; i--) {
      const redeemedYear = sorted[i];
      if (candidate > redeemedYear && candidate < redeemedYear + 4) {
        candidate = redeemedYear;
        adjusted = true;
        break;
      }
    }
  }
  if (minYear !== undefined && candidate < minYear) {
    return currentYear;
  }
  return candidate;
}

/**
 * Removes any 4-year credit redemption entries within the 3-year cooldown window
 * strictly after `redemptionYear` (`redemptionYear + 1` through `redemptionYear + 3`).
 */
export function pruneFourYearCooldownEntries<T>(
  map: Record<string, T>,
  redemptionYear: number
): Record<string, T> {
  const next: Record<string, T> = { ...map };
  for (const key of Object.keys(next)) {
    if (!/^\d{4}$/.test(key)) continue;
    const y = Number(key);
    if (y > redemptionYear && y < redemptionYear + 4) {
      delete next[key];
    }
  }
  return next;
}

/**
 * Computes consistent `usedValue` and `resetDate` for a 4-year credit from its
 * updated `annualCompletion` map, preserving active/latest redemption semantics.
 */
export function reconcileFourYearBenefitState(params: {
  annualCompletion: Record<string, number>;
  todayStr: string;
  changedRedemptionDate?: string;
  currentResetDate?: string;
  redemptionDates?: Record<string, string>;
}): { usedValue: number; resetDate: string } {
  const {
    annualCompletion,
    todayStr,
    changedRedemptionDate,
    currentResetDate,
    redemptionDates,
  } = params;
  const positiveYears = Object.entries(annualCompletion)
    .filter(([key, value]) => /^\d{4}$/.test(key) && Number(value) > 0)
    .map(([key]) => Number(key))
    .sort((a, b) => a - b);

  if (positiveYears.length === 0) {
    return { usedValue: 0, resetDate: todayStr };
  }

  const maxYear = positiveYears[positiveYears.length - 1];
  const latestRawValue = Math.max(0, Number(annualCompletion[String(maxYear)]) || 0);
  const storedMaxDate = redemptionDates?.[String(maxYear)];

  let resetDate: string;
  if (
    changedRedemptionDate &&
    isValidIsoDateString(changedRedemptionDate) &&
    parseLocalDate(changedRedemptionDate).getFullYear() === maxYear
  ) {
    resetDate = getNextResetDate("four_years", parseLocalDate(changedRedemptionDate));
  } else if (storedMaxDate && isValidIsoDateString(storedMaxDate)) {
    resetDate = getNextResetDate("four_years", parseLocalDate(storedMaxDate));
  } else if (
    currentResetDate &&
    isValidIsoDateString(currentResetDate) &&
    parseLocalDate(currentResetDate).getFullYear() === maxYear + 4
  ) {
    resetDate = currentResetDate;
  } else {
    const refDate = isValidIsoDateString(todayStr) ? parseLocalDate(todayStr) : new Date();
    const month = refDate.getMonth();
    const daysInMonth = new Date(maxYear, month + 1, 0).getDate();
    resetDate = getNextResetDate(
      "four_years",
      new Date(maxYear, month, Math.min(refDate.getDate(), daysInMonth))
    );
  }

  return {
    usedValue: resetDate > todayStr ? latestRawValue : 0,
    resetDate,
  };
}

/**
 * Returns the raw (face-value-relative) used amount for a year-tracked statement credit
 * (anniversary/annual, calendar-year, or semi-annual) for a given cycle or calendar year.
 * Prevents stale `usedValue` from leaking into a new renewal cycle or a different year.
 */
export function getBenefitRawAnnualValueUsed(
  benefit: Benefit,
  year: number = new Date().getFullYear(),
  baseDateStr?: string,
  referenceDate: Date = new Date()
): number {
  if (benefit.annualCompletion && String(year) in benefit.annualCompletion) {
    return Math.max(0, Number(benefit.annualCompletion[String(year)]) || 0);
  }
  const todayStr = toISODateString(referenceDate);
  if (benefit.resetPeriod === "four_years" || benefit.resetPeriod === "one_time") {
    if (
      benefit.resetPeriod === "four_years" &&
      benefit.resetDate &&
      isValidIsoDateString(benefit.resetDate) &&
      benefit.resetDate <= todayStr
    ) {
      return 0;
    }
    if (
      benefit.resetPeriod === "four_years" &&
      benefit.annualCompletion &&
      Object.keys(benefit.annualCompletion).length > 0
    ) {
      if (benefit.resetDate && isValidIsoDateString(benefit.resetDate)) {
        const resetYear = parseLocalDate(benefit.resetDate).getFullYear();
        const cycleStartYear = resetYear - 4;
        if (year >= cycleStartYear && year < resetYear) {
          return Math.max(0, benefit.usedValue);
        }
      }
      return 0;
    }
    return Math.max(0, benefit.usedValue);
  }
  if (isCalendarYearTrackedCredit(benefit)) {
    const hasOtherYearHistory = Boolean(
      benefit.annualCompletion && Object.keys(benefit.annualCompletion).length > 0
    );
    if (hasOtherYearHistory) {
      return 0;
    }
    if (year !== referenceDate.getFullYear()) {
      return 0;
    }
    if (benefit.resetDate && isValidIsoDateString(benefit.resetDate)) {
      const resetYear = parseLocalDate(benefit.resetDate).getFullYear();
      if (resetYear < referenceDate.getFullYear()) {
        return 0;
      }
    }
    return Math.max(0, benefit.usedValue);
  }
  const cycle = getAnnualAnniversaryCycle(baseDateStr || benefit.resetDate, referenceDate);
  if (year !== cycle.cycleStartYear) {
    return 0;
  }
  const hasPriorYearHistory = Boolean(
    benefit.annualCompletion &&
      Object.keys(benefit.annualCompletion).some((k) => Number(k) < year)
  );
  if (hasPriorYearHistory) {
    return 0;
  }
  if (
    benefit.resetDate &&
    isValidIsoDateString(benefit.resetDate) &&
    benefit.resetDate <= todayStr
  ) {
    return 0;
  }
  return Math.max(0, benefit.usedValue);
}

/**
 * Returns the perceived used value for an annual statement credit for a given year.
 * If annualCompletion has an entry for the year, uses that raw value; if viewing the
 * current cycle year, falls back to benefit.usedValue; otherwise defaults to 0.
 * Scales proportionally against `getBenefitPerceivedValue(benefit)` when `perceivedValue` differs.
 */
export function getBenefitAnnualValueUsed(
  benefit: Benefit,
  year: number = new Date().getFullYear(),
  baseDateStr?: string,
  referenceDate: Date = new Date()
): number {
  const rawUsed = getBenefitRawAnnualValueUsed(benefit, year, baseDateStr, referenceDate);
  return scaleRawUsedToPerceived(benefit, rawUsed);
}

/**
 * Tracks the renewal date for a single annual credit, calculating remaining days,
 * completion, expiration status, and formatted renewal date using perceived value.
 *
 * Annual statement credits refresh every year after the card's anniversary,
 * ensuring days remaining is always positive and aligned with the upcoming renewal cycle.
 *
 * @param benefit The benefit object
 * @param renewalDate The card's last annual payment or open date (YYYY-MM-DD), if available
 * @param referenceDate Reference date for countdown (defaults to today)
 */
export function trackAnnualCreditRenewal(
  benefit: Benefit,
  renewalDate?: string,
  referenceDate: Date = new Date()
): AnnualCreditRenewalTrack {
  const effectiveBaseDate = renewalDate || benefit.resetDate;
  const cycle = getAnnualAnniversaryCycle(effectiveBaseDate, referenceDate);
  const nextRefreshDate = cycle.nextAnniversaryDate;
  const daysUntilRenewal = cycle.daysUntilNextRefresh;

  const rawUsed = getBenefitRawAnnualValueUsed(
    benefit,
    cycle.cycleStartYear,
    effectiveBaseDate,
    referenceDate
  );
  const perceivedMax = getBenefitPerceivedValue(benefit);
  const usedValue = scaleRawUsedToPerceived(benefit, rawUsed);
  const isCompleted =
    perceivedMax > 0
      ? usedValue >= perceivedMax || (benefit.annualValue > 0 && rawUsed >= benefit.annualValue)
      : benefit.annualValue > 0
        ? rawUsed >= benefit.annualValue
        : rawUsed > 0;
  const remainingValue = Math.max(0, perceivedMax - usedValue);
  const isExpiringSoon = daysUntilRenewal <= 30 && !isCompleted;

  let status: AnnualCreditRenewalTrack["status"] = "active";
  if (isCompleted) {
    status = "completed";
  } else if (isExpiringSoon) {
    status = "expiring_soon";
  }

  return {
    benefitId: benefit.id,
    cardId: benefit.cardId,
    name: benefit.name,
    description: benefit.description,
    annualValue: benefit.annualValue,
    perceivedValue: perceivedMax,
    usedValue,
    remainingValue,
    resetPeriod: benefit.resetPeriod,
    renewalDate: nextRefreshDate,
    daysUntilRenewal,
    isExpired: false, // Annual credits refresh every year; positive cycle
    isExpiringSoon,
    isCompleted,
    formattedRenewalDate: formatDate(nextRefreshDate),
    status,
  };
}

/**
 * Resolves the day of month for a monthly reset date in `(targetYear, targetMonthZeroIndexed)`.
 * Preserves end-of-month semantics across variable-length months (including recovering
 * ratcheted 29th/30th dates from prior shorter-month rollovers) while keeping explicit
 * statement closing days (1-28) intact.
 */
export function resolveMonthlyResetDay(
  resetDate: string | undefined,
  targetYear: number,
  targetMonthZeroIndexed: number
): number {
  const lastDay = new Date(targetYear, targetMonthZeroIndexed + 1, 0).getDate();
  if (!resetDate) return lastDay;

  const parsed = parseLocalDate(resetDate);
  if (Number.isNaN(parsed.getTime())) return lastDay;

  const day = parsed.getDate();
  const parsedMonthLastDay = new Date(
    parsed.getFullYear(),
    parsed.getMonth() + 1,
    0
  ).getDate();

  if (day === parsedMonthLastDay || day >= 29) {
    return lastDay;
  }

  return day >= 1 && day <= lastDay ? day : lastDay;
}

/**
 * Formats a non-negative day count as a compact duration string (`"17d"`, `"365d"`, `"~1 yr"`, `"~4 yrs"`).
 * Values `<= 365` return `"${days}d"`; values `> 365` round to nearest whole year with a `"~"` prefix.
 * Non-finite or negative inputs clamp to `"0d"`. Callers append context such as `"left"` or `"ago"`.
 */
export function formatDaysCountdown(days: number): string {
  if (!Number.isFinite(days)) return "0d";
  const wholeDays = Math.max(0, Math.round(days));
  if (wholeDays <= 365) {
    return `${wholeDays}d`;
  }
  const years = Math.max(1, Math.round(wholeDays / 365));
  return years === 1 ? "~1 yr" : `~${years} yrs`;
}

export function getBenefitTermResetInfo(
  benefit: Benefit,
  viewYear: number,
  viewMonth: number,
  referenceDate: Date = new Date(),
  renewalDate?: string
): { dateStr: string; daysLeft: number } {
  const ref = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  if (benefit.resetPeriod === "monthly") {
    // For monthly credits, the countdown is for the month
    const day = resolveMonthlyResetDay(benefit.resetDate, viewYear, viewMonth);
    const target = new Date(viewYear, viewMonth, day);
    const dateStr = toISODateString(target);
    const daysLeft = Math.round((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
    return { dateStr, daysLeft };
  }

  if (benefit.resetPeriod === "quarterly") {
    // For quarterly credits, the countdown is for the quarter
    const quarterEndMonthIndex = Math.floor(viewMonth / 3) * 3 + 2;
    const lastDayOfQuarter = new Date(viewYear, quarterEndMonthIndex + 1, 0).getDate();
    const target = new Date(viewYear, quarterEndMonthIndex, lastDayOfQuarter);
    const dateStr = toISODateString(target);
    const daysLeft = Math.round((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
    return { dateStr, daysLeft };
  }

  if (benefit.resetPeriod === "semi_annual") {
    // For semi-annual credits: H1 ends June 30, H2 ends Dec 31
    const semiEndMonthIndex = viewMonth < 6 ? 5 : 11;
    const lastDay = new Date(viewYear, semiEndMonthIndex + 1, 0).getDate();
    const target = new Date(viewYear, semiEndMonthIndex, lastDay);
    const dateStr = toISODateString(target);
    const daysLeft = Math.round((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
    return { dateStr, daysLeft };
  }

  if (
    benefit.resetPeriod === "four_years" ||
    benefit.resetPeriod === "one_time" ||
    (benefit.resetPeriod as string) === "other"
  ) {
    const target = parseLocalDate(benefit.resetDate);
    const daysLeft = Number.isNaN(target.getTime())
      ? 0
      : Math.round((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
    return { dateStr: benefit.resetDate, daysLeft };
  }

  if (benefit.resetPeriod === "calendar_year") {
    let target = new Date(viewYear, 11, 31);
    if (target.getTime() < ref.getTime()) {
      target = new Date(ref.getFullYear(), 11, 31);
      if (target.getTime() < ref.getTime()) {
        target = new Date(ref.getFullYear() + 1, 11, 31);
      }
    }
    const dateStr = toISODateString(target);
    const daysLeft = Math.max(0, Math.round((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24)));
    return { dateStr, daysLeft };
  }

  // annual / cardmember_year: refreshes every year based on last annual payment or card open date
  const refDateStr = renewalDate || benefit.resetDate;
  const nextRefreshDate = getNextAnnualRefreshDate(refDateStr, ref);
  const target = parseLocalDate(nextRefreshDate);
  if (Number.isNaN(target.getTime())) {
    return { dateStr: refDateStr, daysLeft: 0 };
  }
  const daysLeft = Math.max(0, Math.round((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24)));
  return { dateStr: nextRefreshDate, daysLeft };
}

export function advanceResetDate(currentDateStr: string, period: BenefitResetPeriod): string {
  if (!currentDateStr) {
    return getNextResetDate(period);
  }
  const current = parseLocalDate(currentDateStr);
  if (Number.isNaN(current.getTime())) {
    return getNextResetDate(period);
  }
  const year = current.getFullYear();
  const month = current.getMonth();

  switch (period) {
    case 'monthly': {
      const nextMonthStart = new Date(year, month + 1, 1);
      const targetYear = nextMonthStart.getFullYear();
      const targetMonth = nextMonthStart.getMonth();
      const targetDay = resolveMonthlyResetDay(currentDateStr, targetYear, targetMonth);
      return toISODateString(new Date(targetYear, targetMonth, targetDay));
    }
    case 'quarterly': {
      const nextQuarterEndMonth = Math.floor(month / 3) * 3 + 6;
      return toISODateString(new Date(year, nextQuarterEndMonth, 0));
    }
    case 'semi_annual': {
      const nextSemi = month < 6 ? new Date(year, 11, 31) : new Date(year + 1, 5, 30);
      return toISODateString(nextSemi);
    }
    case 'calendar_year': {
      return `${year + 1}-12-31`;
    }
    case 'four_years': {
      const daysInTargetMonth = new Date(year + 4, month + 1, 0).getDate();
      return toISODateString(new Date(year + 4, month, Math.min(current.getDate(), daysInTargetMonth)));
    }
    case 'one_time': {
      return toISODateString(current);
    }
    case 'cardmember_year':
    case 'annual':
    default: {
      const daysInTargetMonth = new Date(year + 1, month + 1, 0).getDate();
      return toISODateString(new Date(year + 1, month, Math.min(current.getDate(), daysInTargetMonth)));
    }
  }
}

export function formatSignedCurrency(amount: number): string {
  const rounded = Math.round(amount) || 0;
  return `${rounded >= 0 ? "+" : ""}${formatCurrency(rounded)}`;
}

export function clampDateToMonth(
  year: number,
  monthZeroIndexed: number,
  day: number
): Date {
  const lastDay = new Date(year, monthZeroIndexed + 1, 0).getDate();
  return new Date(year, monthZeroIndexed, Math.min(day, lastDay));
}

export function generateId(): string {
  return crypto.randomUUID();
}

export const SPEND_CATEGORIES: { value: SpendCategory; label: string; emoji: string }[] = [
  { value: 'dining', label: 'Dining', emoji: '🍽️' },
  { value: 'groceries', label: 'Groceries', emoji: '🛒' },
  { value: 'travel', label: 'Travel', emoji: '🧳' },
  { value: 'airfare', label: 'Airfare', emoji: '✈️' },
  { value: 'hotels', label: 'Hotels', emoji: '🏨' },
  { value: 'transit', label: 'Transit', emoji: '🚇' },
  { value: 'gas', label: 'Gas', emoji: '⛽' },
  { value: 'streaming', label: 'Streaming', emoji: '📺' },
  { value: 'online_shopping', label: 'Online Shopping', emoji: '🛍️' },
  { value: 'drugstores', label: 'Drugstores', emoji: '💊' },
  { value: 'home_improvement', label: 'Home Improvement', emoji: '🔨' },
  { value: 'rent', label: 'Rent', emoji: '🏠' },
  { value: 'other', label: 'Everything Else', emoji: '💳' },
];

const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  SPEND_CATEGORIES.map((c) => [c.value, c.label])
);

export function getCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] || category;
}

export function getCurrencyLabel(currency: string): string {
  const labels: Record<string, string> = {
    ultimate_rewards: 'Chase Ultimate Rewards',
    membership_rewards: 'Amex Membership Rewards',
    thankyou_points: 'Citi ThankYou Points',
    capital_one_miles: 'Capital One Miles',
    bilt_points: 'Bilt Points',
    wells_fargo_rewards: 'Wells Fargo Rewards',
    us_bank_points: 'U.S. Bank Points',
    rove_miles: 'Rove Miles',
    airline_miles: 'Airline Miles',
    hotel_points: 'Hotel Points',
    cash_back: 'Cash Back',
    custom: 'Custom Points',
  };
  return labels[currency] || currency;
}

export function getResetPeriodLabel(period: BenefitResetPeriod): string {
  const labels: Record<BenefitResetPeriod, string> = {
    monthly: 'Monthly',
    quarterly: 'Quarterly',
    semi_annual: 'Semi-Annual',
    annual: 'Annual',
    calendar_year: 'Calendar Year',
    cardmember_year: 'Cardmember Year',
    four_years: 'Every 4 Years',
    one_time: 'One-Time',
    other: 'Other',
  };
  return labels[period] || period;
}

export const HIDE_GLOBAL_ENTRY_CREDITS_SETTING_KEY = 'hideGlobalEntryCredits';
export const CREDIT_RECOVERY_PERIOD_SETTING_KEY = 'creditRecoveryPeriod';
export type CreditRecoveryPeriod = 'cardmember' | 'calendar';

export const HIDDEN_NAV_ROUTES_SETTING_KEY = 'hiddenNavRoutes';
export const HIDE_THEME_TOGGLE_SETTING_KEY = 'hideThemeToggle';
export const HIDE_REPORT_ISSUE_SETTING_KEY = 'hideReportIssue';

export const HIDEABLE_NAV_ROUTES = [
  { href: '/cards', label: 'My Cards' },
  { href: '/calendar', label: 'Benefit Calendar' },
  { href: '/transfer-partners', label: 'Transfer Partners' },
  { href: '/optimizer', label: 'Spend Optimizer' },
  { href: '/cards/changes', label: 'Card Changes' },
  { href: '/support', label: 'Support howcard' },
] as const;

export type HideableNavRoute = (typeof HIDEABLE_NAV_ROUTES)[number]['href'];

const HIDEABLE_NAV_ROUTE_SET = new Set<string>(HIDEABLE_NAV_ROUTES.map((r) => r.href));

/**
 * Parses persisted `hiddenNavRoutes` JSON from `appSettings`, keeping only
 * known hideable route paths in a deduplicated array.
 */
export function parseHiddenNavRoutes(raw?: string | null): HideableNavRoute[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<HideableNavRoute>();
    for (const item of parsed) {
      if (typeof item === 'string' && HIDEABLE_NAV_ROUTE_SET.has(item)) {
        seen.add(item as HideableNavRoute);
      }
    }
    return Array.from(seen);
  } catch {
    return [];
  }
}

const TRUSTED_TRAVELER_RE = /global\s*entry|tsa\s*pre\s*check|precheck|nexus|sentri/;
const ONE_TIME_CREDIT_RE = /one[\s-]time|single[\s-]use/;
const MULTI_YEAR_CREDIT_RE = /every\s+(?:2|3|4|5)\s+years?|multi[\s-]year|once\s+every/;
const ACTIVATION_DATE_RELEVANT_RE =
  /\b(activate by|when (?:first )?activated|from activation|upon activation|during 12-mo|dashpass|apple\s*tv)\b/i;

/**
 * Returns true for benefits whose duration/terms depend on when the user activated or redeemed them
 * (e.g. one-time credits, DashPass trials, Apple TV+ offers), or that already have an activatedDate.
 */
export function benefitNeedsActivationDate(
  benefit: Pick<Benefit, 'name' | 'description' | 'endNote' | 'activatedDate'> &
    Partial<Pick<Benefit, 'resetPeriod'>>
): boolean {
  if (benefit.activatedDate) return true;
  if (benefit.resetPeriod === 'one_time') return true;
  const text = `${benefit.name} ${benefit.description} ${benefit.endNote ?? ''}`;
  return ACTIVATION_DATE_RELEVANT_RE.test(text);
}

/**
 * Returns true if the benefit is a Global Entry, TSA PreCheck, NEXUS, or SENTRI credit.
 */
export function isTrustedTravelerCredit(
  benefit: Pick<Benefit, 'type' | 'name' | 'description'>
): boolean {
  if (benefit.type !== 'credit') return false;
  const text = `${benefit.name} ${benefit.description || ''}`.toLowerCase();
  return TRUSTED_TRAVELER_RE.test(text);
}

/**
 * Returns true if the credit/benefit is considered an "Other Credit"
 * (e.g. one-time credits, Global Entry, TSA PreCheck, NEXUS, or multi-year credits).
 */
export function isOtherCredit(benefit: Pick<Benefit, 'name' | 'description' | 'resetPeriod'>): boolean {
  if (
    benefit.resetPeriod === 'four_years' ||
    benefit.resetPeriod === 'one_time' ||
    (benefit.resetPeriod as string) === 'other'
  ) {
    return true;
  }
  const text = `${benefit.name} ${benefit.description || ''}`.toLowerCase();
  if (TRUSTED_TRAVELER_RE.test(text)) {
    return true;
  }
  if (ONE_TIME_CREDIT_RE.test(text) || MULTI_YEAR_CREDIT_RE.test(text)) {
    return true;
  }
  return false;
}

/**
 * Formats a clean, readable badge label for a benefit's frequency,
 * showing "Every 4 Years" for Global Entry/TSA PreCheck or "One-Time" for one-time credits.
 */
export function getBenefitFrequencyBadgeLabel(benefit: Pick<Benefit, 'name' | 'description' | 'resetPeriod'>): string {
  if (benefit.resetPeriod === 'four_years') return 'Every 4 Years';
  if (benefit.resetPeriod === 'one_time') return 'One-Time';
  if (benefit.resetPeriod === 'other') return 'Other';
  const text = `${benefit.name} ${benefit.description || ''}`.toLowerCase();
  if (TRUSTED_TRAVELER_RE.test(text)) {
    return 'Every 4 Years';
  }
  if (ONE_TIME_CREDIT_RE.test(text)) {
    return 'One-Time';
  }
  return getResetPeriodLabel(benefit.resetPeriod);
}

/**
 * Strips legacy annualized phrasing like "($30/yr annualized credit)" from benefit descriptions.
 */
export function cleanBenefitDescription(description?: string): string {
  if (!description) return '';
  return description
    .replace(/\s*\(\s*\$?\d*\/?(?:yr|year)?\s+annualized(?:\s+credit)?\s*\)/gi, '')
    .replace(/\s*annualized(?:\s+credit)?/gi, '')
    .trim();
}

export function getBenefitAnnualLabel(
  benefit: Pick<Benefit, 'type' | 'annualValue'> &
    Partial<Pick<Benefit, 'name' | 'description' | 'resetPeriod' | 'perceivedValue'>>
): string {
  const effectiveValue = getBenefitPerceivedValue(benefit);
  if (benefit.resetPeriod === 'four_years') {
    return `${formatCurrency(effectiveValue)} ${benefit.type === 'credit' ? 'credit' : 'value'} (every 4 years)`;
  }
  if (benefit.resetPeriod === 'one_time') {
    return `${formatCurrency(effectiveValue)} ${benefit.type === 'credit' ? 'credit' : 'value'} (one-time)`;
  }
  const text = `${benefit.name || ''} ${benefit.description || ''}`.toLowerCase();
  if (TRUSTED_TRAVELER_RE.test(text)) {
    return `${formatCurrency(effectiveValue)} credit (every 4 years)`;
  }
  if (ONE_TIME_CREDIT_RE.test(text)) {
    return `${formatCurrency(effectiveValue)} ${benefit.type === 'credit' ? 'credit' : 'value'} (one-time)`;
  }
  return `${formatCurrency(effectiveValue)} total annual ${benefit.type === 'credit' ? 'credit' : 'value'}`;
}

export function formatRatio(ratio: number, bonusPercent = 0): string {
  const effective = Number((ratio * (1 + bonusPercent / 100)).toFixed(3));
  const rounded = Number.isInteger(effective)
    ? effective.toString()
    : effective.toFixed(3).replace(/\.?0+$/, '');
  return `1:${rounded}`;
}

export function getIssuerColor(issuer: string): string {
  const colors: Record<string, string> = {
    chase: '#003087',
    amex: '#006FCF',
    citi: '#003B70',
    capital_one: '#D03027',
    bilt: '#000000',
    us_bank: '#D71E28',
    wells_fargo: '#B31B1B',
    barclays: '#00AEEF',
    bank_of_america: '#012169',
    discover: '#FF6000',
    custom: '#6B7280',
  };
  return colors[issuer] || colors.custom;
}

/**
 * Returns true if a 6-digit hex color is light enough that dark foreground text
 * provides better legibility than white text.
 */
export function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.32;
}

/**
 * Builds a tonal gradient background matching the card's color while preserving text contrast.
 */
export function getCardSurfaceGradient(color: string): string {
  const safeColor = sanitizeHexColor(color);
  if (isLightHexColor(safeColor)) {
    return `linear-gradient(135deg, color-mix(in srgb, ${safeColor} 82%, white) 0%, ${safeColor} 55%, color-mix(in srgb, ${safeColor} 80%, #18181b) 100%)`;
  }
  return `linear-gradient(135deg, color-mix(in srgb, ${safeColor} 86%, white) 0%, ${safeColor} 45%, color-mix(in srgb, ${safeColor} 78%, #09090b) 100%)`;
}

/**
 * Generates an ISO-formatted month key (e.g. "2026-03") for a 0-indexed month.
 */
export function getBenefitMonthKey(year: number, monthZeroIndexed: number): string {
  return `${year}-${String(monthZeroIndexed + 1).padStart(2, '0')}`;
}

/**
 * Checks if a benefit is completed for a specific month.
 * For monthly benefits, defaults to false (0 progress by default) unless explicitly set to true.
 */
export function isBenefitMonthCompleted(
  benefit: Benefit,
  year: number,
  monthZeroIndexed: number
): boolean {
  if (benefit.resetPeriod !== 'monthly') {
    return benefit.annualValue > 0 && benefit.usedValue >= benefit.annualValue;
  }
  const key = getBenefitMonthKey(year, monthZeroIndexed);
  if (benefit.monthlyCompletion && key in benefit.monthlyCompletion) {
    return Boolean(benefit.monthlyCompletion[key]);
  }
  // Monthly credits default to 0 progress (incomplete)
  return false;
}

/**
 * Returns the single-month credit amount for a monthly benefit using perceived value.
 */
export function getBenefitMonthlyValue(
  benefit: Pick<Benefit, 'annualValue' | 'perceivedValue'>
): number {
  const perceivedMax = getBenefitPerceivedValue(benefit);
  return Math.round(perceivedMax / 12);
}

/**
 * Counts how many months of the given year are marked complete for a benefit.
 */
export function countBenefitCompletedMonths(
  benefit: Benefit,
  year: number = new Date().getFullYear()
): number {
  let count = 0;
  for (let m = 0; m < 12; m++) {
    if (isBenefitMonthCompleted(benefit, year, m)) {
      count++;
    }
  }
  return count;
}

export interface QuarterDefinition {
  index: number;
  quarter: number;
  name: string;
  months: string;
  longMonths: string;
  label: string;
  startMonth: number;
  endMonth: number;
}

export const QUARTER_DEFINITIONS: QuarterDefinition[] = [
  {
    index: 0,
    quarter: 1,
    name: "Q1",
    months: "Jan – Mar",
    longMonths: "January – March",
    label: "Q1: Jan – Mar",
    startMonth: 0,
    endMonth: 2,
  },
  {
    index: 1,
    quarter: 2,
    name: "Q2",
    months: "Apr – Jun",
    longMonths: "April – June",
    label: "Q2: Apr – Jun",
    startMonth: 3,
    endMonth: 5,
  },
  {
    index: 2,
    quarter: 3,
    name: "Q3",
    months: "Jul – Sep",
    longMonths: "July – September",
    label: "Q3: Jul – Sep",
    startMonth: 6,
    endMonth: 8,
  },
  {
    index: 3,
    quarter: 4,
    name: "Q4",
    months: "Oct – Dec",
    longMonths: "October – December",
    label: "Q4: Oct – Dec",
    startMonth: 9,
    endMonth: 11,
  },
];

/**
 * Returns the 0-indexed quarter (0 to 3) for a 0-indexed month (0 to 11).
 */
export function getQuarterIndexFromMonth(monthZeroIndexed: number): number {
  return Math.floor(monthZeroIndexed / 3);
}

/**
 * Generates an identifier key (e.g. "2026-Q1") for a 0-indexed quarter.
 */
export function getBenefitQuarterKey(year: number, quarterZeroIndexed: number): string {
  return `${year}-Q${quarterZeroIndexed + 1}`;
}

/**
 * Checks if a benefit is completed for a specific quarter.
 * For quarterly benefits, defaults to false (0 progress by default) unless explicitly set to true.
 */
export function isBenefitQuarterCompleted(
  benefit: Benefit,
  year: number,
  quarterZeroIndexed: number
): boolean {
  if (benefit.resetPeriod !== 'quarterly') {
    return benefit.annualValue > 0 && benefit.usedValue >= benefit.annualValue;
  }
  const key = getBenefitQuarterKey(year, quarterZeroIndexed);
  if (benefit.quarterlyCompletion && key in benefit.quarterlyCompletion) {
    return Boolean(benefit.quarterlyCompletion[key]);
  }
  // Quarterly credits default to 0 progress (incomplete)
  return false;
}

/**
 * Returns the single-quarter credit amount for a quarterly benefit using perceived value.
 */
export function getBenefitQuarterlyValue(
  benefit: Pick<Benefit, 'annualValue' | 'perceivedValue'>
): number {
  const perceivedMax = getBenefitPerceivedValue(benefit);
  return Math.round(perceivedMax / 4);
}

/**
 * Counts how many quarters of the given year are marked complete for a benefit.
 */
export function countBenefitCompletedQuarters(
  benefit: Benefit,
  year: number = new Date().getFullYear()
): number {
  let count = 0;
  for (let q = 0; q < 4; q++) {
    if (isBenefitQuarterCompleted(benefit, year, q)) {
      count++;
    }
  }
  return count;
}

/**
 * Returns the single half-year perceived credit amount for a semi-annual benefit.
 */
export function getBenefitSemiAnnualHalfValue(
  benefit: Pick<Benefit, 'annualValue' | 'perceivedValue'>
): number {
  const perceivedMax = getBenefitPerceivedValue(benefit);
  return Math.round(perceivedMax / 2);
}

/**
 * Returns true if a semi-annual benefit has met its target for the given half-year
 * (`monthZeroIndexed < 6` for H1 Jan-Jun, `>= 6` for H2 Jul-Dec).
 */
export function isSemiAnnualPeriodCompleted(
  benefit: Benefit,
  monthZeroIndexed: number,
  year: number = new Date().getFullYear(),
  referenceDate?: Date
): boolean {
  const perceivedMax = getBenefitPerceivedValue(benefit);
  const used = calculateBenefitUsedValue(benefit, year, referenceDate);
  const rawUsed = isYearTrackedCredit(benefit)
    ? getBenefitRawAnnualValueUsed(benefit, year, undefined, referenceDate)
    : benefit.usedValue;
  if (monthZeroIndexed < 6) {
    const halfPerceived = getBenefitSemiAnnualHalfValue(benefit);
    if (halfPerceived > 0) return used >= halfPerceived;
    const halfFace = Math.round(benefit.annualValue / 2);
    return halfFace > 0 ? rawUsed >= halfFace : rawUsed > 0;
  }
  if (perceivedMax > 0) return used >= perceivedMax;
  return benefit.annualValue > 0 ? rawUsed >= benefit.annualValue : rawUsed > 0;
}

/**
 * Returns the target raw face-relative `usedValue` when marking the current
 * half-year of a semi-annual benefit complete (H1 targets half, H2 targets full year).
 */
export function getSemiAnnualCompletionTargetRaw(
  benefit: Pick<Benefit, 'annualValue' | 'usedValue'>,
  monthZeroIndexed: number
): number {
  if (benefit.annualValue <= 0) return Math.max(1, benefit.usedValue);
  if (monthZeroIndexed < 6) {
    const halfFace = Math.round(benefit.annualValue / 2);
    return Math.min(benefit.annualValue, Math.max(benefit.usedValue, halfFace));
  }
  return benefit.annualValue;
}

/**
 * Resolves the active cycle year for a benefit: for annual/cardmember-year credits,
 * returns the anniversary cycle's `cycleStartYear`; otherwise returns the calendar year.
 */
export function getAnnualBenefitCycleYear(
  benefit: Pick<Benefit, 'type' | 'resetPeriod' | 'resetDate'>,
  renewalDate?: string,
  referenceDate: Date = new Date()
): number {
  if (isAnnualCredit(benefit)) {
    const effectiveBaseDate = renewalDate || benefit.resetDate;
    return getAnnualAnniversaryCycle(effectiveBaseDate, referenceDate).cycleStartYear;
  }
  return referenceDate.getFullYear();
}

/**
 * Resolves the effective cycle year for querying or persisting a benefit's usage:
 * anniversary/annual credits use the card's `cycleStartYear` when viewing the current year;
 * all other periods (and explicit non-current year views) use `viewYear`.
 */
export function resolveBenefitUsageYear(
  benefit: Pick<Benefit, 'type' | 'resetPeriod' | 'resetDate'>,
  viewYear: number,
  renewalDate?: string,
  referenceDate: Date = new Date()
): number {
  if (isAnnualCredit(benefit) && viewYear === referenceDate.getFullYear()) {
    return getAnnualBenefitCycleYear(benefit, renewalDate, referenceDate);
  }
  return viewYear;
}

/**
 * Calculates the total perceived used value for a benefit based on its completion state.
 * For monthly benefits, computes completed months * perceived monthly credit value, capped at perceived annual value.
 * For quarterly benefits, computes completed quarters * perceived quarterly credit value, capped at perceived annual value.
 * For annual, calendar-year, and semi-annual credits, scales year-scoped usage proportionally to perceived annual value.
 */
export function calculateBenefitUsedValue(
  benefit: Benefit,
  year: number = new Date().getFullYear(),
  referenceDate?: Date,
  renewalDate?: string
): number {
  const perceivedMax = getBenefitPerceivedValue(benefit);
  if (benefit.resetPeriod === 'monthly') {
    const monthlyVal = getBenefitMonthlyValue(benefit);
    const completedCount = countBenefitCompletedMonths(benefit, year);
    if (monthlyVal === 0 && perceivedMax > 0 && completedCount > 0) {
      return Math.min(perceivedMax, Math.max(1, Math.round((completedCount / 12) * perceivedMax)));
    }
    return Math.min(perceivedMax, completedCount * monthlyVal);
  }
  if (benefit.resetPeriod === 'quarterly') {
    const quarterlyVal = getBenefitQuarterlyValue(benefit);
    const completedCount = countBenefitCompletedQuarters(benefit, year);
    if (quarterlyVal === 0 && perceivedMax > 0 && completedCount > 0) {
      return Math.min(perceivedMax, Math.max(1, Math.round((completedCount / 4) * perceivedMax)));
    }
    return Math.min(perceivedMax, completedCount * quarterlyVal);
  }
  if (isYearTrackedCredit(benefit)) {
    return getBenefitAnnualValueUsed(
      benefit,
      year,
      isAnnualCredit(benefit) ? (renewalDate || benefit.resetDate) : undefined,
      referenceDate
    );
  }
  return scaleRawUsedToPerceived(benefit, benefit.usedValue);
}

/**
 * Returns true if a card is part of the curated seed catalog (not custom and not CardAPI-synced).
 */
export function isCuratedCatalogCard(
  card: Pick<CreditCard, 'id' | 'isCustom'>
): boolean {
  return !card.isCustom && !card.id.startsWith('cardapi-');
}

/**
 * Returns the full formal display name for a credit card.
 * Prioritizes explicit card.fullName, with automatic formal expansion for Amex cards.
 */
export function getCardFullName(
  card?: { id?: string; name?: string; fullName?: string } | null
): string {
  if (!card) return '';
  if (card.fullName) return card.fullName;
  if (!card.name) return '';

  if (card.name.startsWith('Amex ')) {
    const rest = card.name.slice(5);
    return rest.endsWith('Card') ? `American Express ${rest}` : `American Express ${rest} Card`;
  }
  return card.name;
}

export const CURATED_CATALOG_CARD_COUNT = 112;
export const DEFAULT_CATALOG_CARD_COUNT = 447;

/**
 * Exports a file in the browser, preferring the native Share Sheet on touch/standalone
 * PWAs (with AbortError cancellation handling) and falling back to `<a download>`.
 */
export async function exportFileBlob(
  content: string | Blob,
  filename: string,
  mimeType: string
): Promise<"shared" | "downloaded" | "cancelled"> {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });

  const isTouchOrStandalone =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(pointer: coarse)")?.matches ||
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);

  if (
    isTouchOrStandalone &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function"
  ) {
    try {
      const file = new File([blob], filename, { type: mimeType });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return "shared";
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return "cancelled";
      }
      // Fall through to anchor download for unsupported share targets
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}

/**
 * Returns the total number of cards in the catalog, optionally falling back
 * to a default count (e.g. before client database hydration).
 */
export function getTotalCatalogCardCount(
  cards?: readonly { id: string }[] | null,
  fallback = 0
): number {
  return cards && cards.length > 0 ? cards.length : fallback;
}

export type BonusStatus = "active" | "upcoming" | "expired";

/**
 * Derives a transfer bonus's effective status from its date window and manual
 * kill-switch (`isActive === false`). Expired bonuses auto-expire when
 * `endDate < today` even if `isActive` is still `true`.
 */
export function isBenefitCompleteForPeriod(
  benefit: Benefit,
  year: number,
  monthZeroIndexed: number,
  referenceDate?: Date,
  renewalDate?: string
): boolean {
  if (benefit.resetPeriod === "monthly") {
    return isBenefitMonthCompleted(benefit, year, monthZeroIndexed);
  }
  if (benefit.resetPeriod === "quarterly") {
    return isBenefitQuarterCompleted(benefit, year, Math.floor(monthZeroIndexed / 3));
  }
  if (benefit.resetPeriod === "semi_annual") {
    return isSemiAnnualPeriodCompleted(benefit, monthZeroIndexed, year, referenceDate);
  }
  const perceivedMax = getBenefitPerceivedValue(benefit);
  const used = calculateBenefitUsedValue(benefit, year, referenceDate, renewalDate);
  if (perceivedMax > 0) {
    return used >= perceivedMax;
  }
  const rawUsed = isYearTrackedCredit(benefit)
    ? getBenefitRawAnnualValueUsed(
        benefit,
        year,
        isAnnualCredit(benefit) ? renewalDate : undefined,
        referenceDate
      )
    : benefit.usedValue;
  return benefit.annualValue > 0 ? rawUsed >= benefit.annualValue : rawUsed > 0;
}

export interface CardCreditStats {
  activeCredits: Benefit[];
  totalCreditValue: number;
  faceCreditValue: number;
  totalUsedValue: number;
  utilizationPct: number;
  utilizationDisplay: string;
  hasCustomPerceived: boolean;
  netUsed: number;
  safeFee: number;
}

export function getEffectiveAnnualFee(
  card: Pick<CreditCard, "annualFee">,
  userCard?: { annualFeeWaived?: boolean }
): number {
  if (userCard?.annualFeeWaived) return 0;
  return Math.max(0, Number.isFinite(card.annualFee) ? card.annualFee : 0);
}

/**
 * Returns the 12 consecutive `YYYY-MM` keys covering the cardmember year
 * starting at the last anniversary on or before `referenceDate`.
 */
export function getCardmemberYearMonthKeys(
  renewalDate: string,
  referenceDate: Date = new Date()
): string[] {
  const cycle = getAnnualAnniversaryCycle(renewalDate, referenceDate);
  const start = parseLocalDate(cycle.lastAnniversaryDate);
  if (Number.isNaN(start.getTime())) return [];
  const startYear = start.getFullYear();
  const startMonth = start.getMonth();
  const keys: string[] = [];
  for (let i = 0; i < 12; i++) {
    const total = startMonth + i;
    const y = startYear + Math.floor(total / 12);
    const m = total % 12;
    keys.push(getBenefitMonthKey(y, m));
  }
  return keys;
}

/**
 * Returns the 4 consecutive `YYYY-Q#` keys covering the cardmember year
 * starting at the quarter of the last anniversary on or before `referenceDate`.
 */
export function getCardmemberYearQuarterKeys(
  renewalDate: string,
  referenceDate: Date = new Date()
): string[] {
  const cycle = getAnnualAnniversaryCycle(renewalDate, referenceDate);
  const start = parseLocalDate(cycle.lastAnniversaryDate);
  if (Number.isNaN(start.getTime())) return [];
  const startYear = start.getFullYear();
  const startQuarter = getQuarterIndexFromMonth(start.getMonth());
  const keys: string[] = [];
  for (let i = 0; i < 4; i++) {
    const total = startQuarter + i;
    const y = startYear + Math.floor(total / 4);
    const q = total % 4;
    keys.push(getBenefitQuarterKey(y, q));
  }
  return keys;
}

/**
 * Calculates a credit's used value for annual-fee recovery / card utilization bars.
 * - In `'cardmember'` mode (default) with a valid `renewalDate`: measures usage over the
 *   current renewal cycle (`lastAnniversary -> nextAnniversary`) so monthly, quarterly,
 *   semi-annual, and calendar-year credits do not drop to `$0` on Jan 1 before renewal.
 *   (`calendar_year` and `semi_annual` map 1-to-1 to `cycleStartYear` so a mid-year
 *   renewal never double-counts 2x value.)
 * - In `'calendar'` mode (or without a valid `renewalDate`): uses the calendar year
 *   for non-anniversary credits and `cycleStartYear` for anniversary credits.
 */
export function calculateBenefitUsedValueForRecovery(
  benefit: Benefit,
  referenceDate: Date = new Date(),
  renewalDate?: string,
  recoveryPeriod: CreditRecoveryPeriod = 'cardmember'
): number {
  const parsedRenewal = renewalDate ? parseLocalDate(renewalDate) : null;
  const hasValidRenewal = Boolean(parsedRenewal && !Number.isNaN(parsedRenewal.getTime()));

  if (recoveryPeriod === 'calendar' || !hasValidRenewal || !renewalDate) {
    const cycleYear = getAnnualBenefitCycleYear(benefit, renewalDate, referenceDate);
    return calculateBenefitUsedValue(benefit, cycleYear, referenceDate, renewalDate);
  }

  const perceivedMax = getBenefitPerceivedValue(benefit);
  if (benefit.resetPeriod === 'monthly') {
    const monthKeys = getCardmemberYearMonthKeys(renewalDate, referenceDate);
    let completedCount = 0;
    for (const key of monthKeys) {
      if (benefit.monthlyCompletion && benefit.monthlyCompletion[key]) {
        completedCount++;
      }
    }
    const monthlyVal = getBenefitMonthlyValue(benefit);
    if (monthlyVal === 0 && perceivedMax > 0 && completedCount > 0) {
      return Math.min(perceivedMax, Math.max(1, Math.round((completedCount / 12) * perceivedMax)));
    }
    return Math.min(perceivedMax, completedCount * monthlyVal);
  }

  if (benefit.resetPeriod === 'quarterly') {
    const quarterKeys = getCardmemberYearQuarterKeys(renewalDate, referenceDate);
    let completedCount = 0;
    for (const key of quarterKeys) {
      if (benefit.quarterlyCompletion && benefit.quarterlyCompletion[key]) {
        completedCount++;
      }
    }
    const quarterlyVal = getBenefitQuarterlyValue(benefit);
    if (quarterlyVal === 0 && perceivedMax > 0 && completedCount > 0) {
      return Math.min(perceivedMax, Math.max(1, Math.round((completedCount / 4) * perceivedMax)));
    }
    return Math.min(perceivedMax, completedCount * quarterlyVal);
  }

  if (isYearTrackedCredit(benefit)) {
    const cycle = getAnnualAnniversaryCycle(renewalDate, referenceDate);
    return getBenefitAnnualValueUsed(
      benefit,
      cycle.cycleStartYear,
      isAnnualCredit(benefit) ? renewalDate : undefined,
      referenceDate
    );
  }

  return scaleRawUsedToPerceived(benefit, benefit.usedValue);
}

export function calculateCardCreditStats(
  card: Pick<CreditCard, "annualFee"> & { benefits: Benefit[] },
  referenceDate?: Date | null,
  renewalDate?: string,
  annualFeeWaived?: boolean,
  creditRecoveryPeriod: CreditRecoveryPeriod = 'cardmember'
): CardCreditStats {
  const safeFee = getEffectiveAnnualFee(card, { annualFeeWaived });
  const activeCredits = card.benefits.filter(
    (b) =>
      b.type === "credit" &&
      !isBenefitHidden(b) &&
      (!referenceDate || !isBenefitEnded(b, referenceDate))
  );
  let totalCreditValue = 0;
  let faceCreditValue = 0;
  let totalUsedValue = 0;

  for (const b of activeCredits) {
    const perceived = getBenefitPerceivedValue(b);
    totalCreditValue += perceived;
    faceCreditValue += b.annualValue;
    if (referenceDate) {
      totalUsedValue += Math.min(
        calculateBenefitUsedValueForRecovery(b, referenceDate, renewalDate, creditRecoveryPeriod),
        perceived
      );
    }
  }

  const utilizationPct =
    totalCreditValue > 0 ? Math.round((totalUsedValue / totalCreditValue) * 100) : 0;
  const utilizationDisplay =
    totalUsedValue > 0 && utilizationPct === 0 ? "<1%" : `${utilizationPct}%`;

  return {
    activeCredits,
    totalCreditValue,
    faceCreditValue,
    totalUsedValue,
    utilizationPct,
    utilizationDisplay,
    hasCustomPerceived: faceCreditValue !== totalCreditValue,
    netUsed: totalUsedValue - safeFee,
    safeFee,
  };
}

export interface WalletCreditSummary {
  totalAnnualFees: number;
  totalCreditValue: number;
  totalUsedValue: number;
  utilizationPct: number;
  utilizationDisplay: string;
  netUsed: number;
  netPotential: number;
}

export function calculateWalletCreditSummary(
  walletCards: Array<{
    card: Pick<CreditCard, "annualFee"> & { benefits: Benefit[] };
    userCard?: { renewalDate?: string; annualFeeWaived?: boolean };
  }>,
  referenceDate?: Date | null,
  creditRecoveryPeriod: CreditRecoveryPeriod = 'cardmember'
): WalletCreditSummary {
  let totalAnnualFees = 0;
  let totalCreditValue = 0;
  let totalUsedValue = 0;

  for (const { card, userCard } of walletCards) {
    const stats = calculateCardCreditStats(
      card,
      referenceDate,
      userCard?.renewalDate,
      userCard?.annualFeeWaived,
      creditRecoveryPeriod
    );
    totalAnnualFees += stats.safeFee;
    totalCreditValue += stats.totalCreditValue;
    totalUsedValue += stats.totalUsedValue;
  }

  const utilizationPct =
    totalCreditValue > 0 ? Math.round((totalUsedValue / totalCreditValue) * 100) : 0;
  const utilizationDisplay =
    totalUsedValue > 0 && utilizationPct === 0 ? "<1%" : `${utilizationPct}%`;

  return {
    totalAnnualFees,
    totalCreditValue,
    totalUsedValue,
    utilizationPct,
    utilizationDisplay,
    netUsed: totalUsedValue - totalAnnualFees,
    netPotential: totalCreditValue - totalAnnualFees,
  };
}

export function getBonusStatus(
  bonus: Pick<TransferBonus, "startDate" | "endDate" | "isActive">,
  todayStr?: string
): BonusStatus {
  const today = todayStr ?? toISODateString(new Date());
  if (!bonus.isActive || !isValidIsoDateString(bonus.endDate) || bonus.endDate < today) {
    return "expired";
  }
  if (isValidIsoDateString(bonus.startDate) && bonus.startDate > today) {
    return "upcoming";
  }
  return "active";
}


