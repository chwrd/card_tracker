import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Benefit, BenefitResetPeriod, SpendCategory } from "./types";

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

export function daysUntil(dateStr: string): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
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
    case 'one_time': {
      const daysInTargetMonth = new Date(year + 1, month + 1, 0).getDate();
      const nextYear = new Date(year + 1, month, Math.min(fromDate.getDate(), daysInTargetMonth));
      return toISODateString(nextYear);
    }
    case 'cardmember_year':
    case 'annual':
    default: {
      const daysInTargetMonth = new Date(year + 1, month + 1, 0).getDate();
      const nextYear = new Date(year + 1, month, Math.min(fromDate.getDate(), daysInTargetMonth));
      return toISODateString(nextYear);
    }
  }
}

export function getBenefitTermResetInfo(
  benefit: Benefit,
  viewYear: number,
  viewMonth: number,
  referenceDate: Date = new Date()
): { dateStr: string; daysLeft: number } {
  const ref = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  if (benefit.resetPeriod === "monthly") {
    // For monthly credits, the countdown is for the month
    const lastDay = new Date(viewYear, viewMonth + 1, 0).getDate();
    const parsed = parseLocalDate(benefit.resetDate);
    const day =
      !Number.isNaN(parsed.getTime()) && parsed.getDate() <= lastDay && parsed.getDate() >= 1
        ? parsed.getDate()
        : lastDay;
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
    const target = new Date(viewYear, 11, 31);
    const dateStr = toISODateString(target);
    const daysLeft = Math.round((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
    return { dateStr, daysLeft };
  }

  // annual / cardmember_year:
  const parsed = parseLocalDate(benefit.resetDate);
  if (Number.isNaN(parsed.getTime())) {
    return { dateStr: benefit.resetDate, daysLeft: 0 };
  }

  const target = new Date(
    viewYear,
    parsed.getMonth(),
    Math.min(parsed.getDate(), new Date(viewYear, parsed.getMonth() + 1, 0).getDate())
  );
  const dateStr = toISODateString(target);
  const daysLeft = Math.round((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
  return { dateStr, daysLeft };
}

export function advanceResetDate(currentDateStr: string, period: BenefitResetPeriod): string {
  const current = parseLocalDate(currentDateStr);
  const year = current.getFullYear();
  const month = current.getMonth();

  switch (period) {
    case 'monthly': {
      const daysInNextMonth = new Date(year, month + 2, 0).getDate();
      const targetDay = Math.min(current.getDate(), daysInNextMonth);
      return toISODateString(new Date(year, month + 1, targetDay));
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
    case 'cardmember_year':
    case 'annual':
    default: {
      const daysInTargetMonth = new Date(year + 1, month + 1, 0).getDate();
      return toISODateString(new Date(year + 1, month, Math.min(current.getDate(), daysInTargetMonth)));
    }
  }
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

export function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    dining: 'Dining',
    travel: 'Travel',
    groceries: 'Groceries',
    gas: 'Gas',
    streaming: 'Streaming',
    transit: 'Transit',
    airfare: 'Airfare',
    hotels: 'Hotels',
    online_shopping: 'Online Shopping',
    drugstores: 'Drugstores',
    home_improvement: 'Home Improvement',
    rent: 'Rent',
    other: 'Everything Else',
  };
  return labels[category] || category;
}

export function getIssuerLabel(issuer: string): string {
  const labels: Record<string, string> = {
    chase: 'Chase',
    amex: 'American Express',
    citi: 'Citi',
    capital_one: 'Capital One',
    bilt: 'Bilt',
    us_bank: 'U.S. Bank',
    wells_fargo: 'Wells Fargo',
    barclays: 'Barclays',
    bank_of_america: 'Bank of America',
    discover: 'Discover',
    custom: 'Custom',
  };
  return labels[issuer] || issuer;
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
  // Check for Global Entry, TSA PreCheck, NEXUS, SENTRI
  if (/global\s*entry|tsa\s*pre\s*check|precheck|nexus|sentri/.test(text)) {
    return true;
  }
  // Check for one-time credits, single-use, multi-year (e.g. every 4 years), passes
  if (/one[\s-]time|single[\s-]use|every\s+(?:2|3|4|5)\s+years?|multi[\s-]year|once\s+every/.test(text)) {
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
  if (/global\s*entry|tsa\s*pre\s*check|precheck|nexus|sentri/.test(text)) {
    return 'Every 4 Years';
  }
  if (/one[\s-]time|single[\s-]use/.test(text)) {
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
  benefit: Pick<Benefit, 'type' | 'annualValue'> & Partial<Pick<Benefit, 'name' | 'description' | 'resetPeriod'>>
): string {
  if (benefit.resetPeriod === 'four_years') {
    return `${formatCurrency(benefit.annualValue)} ${benefit.type === 'credit' ? 'credit' : 'value'} (every 4 years)`;
  }
  if (benefit.resetPeriod === 'one_time') {
    return `${formatCurrency(benefit.annualValue)} ${benefit.type === 'credit' ? 'credit' : 'value'} (one-time)`;
  }
  const text = `${benefit.name || ''} ${benefit.description || ''}`.toLowerCase();
  if (/global\s*entry|tsa\s*pre\s*check|precheck|nexus|sentri/.test(text)) {
    return `${formatCurrency(benefit.annualValue)} credit (every 4 years)`;
  }
  if (/one[\s-]time|single[\s-]use/.test(text)) {
    return `${formatCurrency(benefit.annualValue)} ${benefit.type === 'credit' ? 'credit' : 'value'} (one-time)`;
  }
  return `${formatCurrency(benefit.annualValue)} total annual ${benefit.type === 'credit' ? 'credit' : 'value'}`;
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
  if (isLightHexColor(color)) {
    return `linear-gradient(135deg, color-mix(in srgb, ${color} 85%, white) 0%, ${color} 52%, color-mix(in srgb, ${color} 72%, #18181b) 100%)`;
  }
  return `linear-gradient(135deg, ${color} 0%, color-mix(in srgb, ${color} 85%, #09090b) 62%, #09090b 125%)`;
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
 * Returns the single-month credit amount for a monthly benefit.
 */
export function getBenefitMonthlyValue(benefit: Benefit): number {
  return Math.round(benefit.annualValue / 12);
}

/**
 * Counts how many months of the given year are marked complete for a benefit.
 */
export function countBenefitCompletedMonths(benefit: Benefit, year: number = 2026): number {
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
 * Returns the single-quarter credit amount for a quarterly benefit.
 */
export function getBenefitQuarterlyValue(benefit: Benefit): number {
  return Math.round(benefit.annualValue / 4);
}

/**
 * Counts how many quarters of the given year are marked complete for a benefit.
 */
export function countBenefitCompletedQuarters(benefit: Benefit, year: number = 2026): number {
  let count = 0;
  for (let q = 0; q < 4; q++) {
    if (isBenefitQuarterCompleted(benefit, year, q)) {
      count++;
    }
  }
  return count;
}

/**
 * Calculates the total used value for a benefit based on its completion state.
 * For monthly benefits, computes completed months * monthly credit value.
 * For quarterly benefits, computes completed quarters * quarterly credit value.
 */
export function calculateBenefitUsedValue(benefit: Benefit, year: number = 2026): number {
  if (benefit.resetPeriod === 'monthly') {
    const monthlyVal = getBenefitMonthlyValue(benefit);
    const completedCount = countBenefitCompletedMonths(benefit, year);
    return Math.min(benefit.annualValue, completedCount * monthlyVal);
  }
  if (benefit.resetPeriod === 'quarterly') {
    const quarterlyVal = getBenefitQuarterlyValue(benefit);
    const completedCount = countBenefitCompletedQuarters(benefit, year);
    return Math.min(benefit.annualValue, completedCount * quarterlyVal);
  }
  return benefit.usedValue;
}

