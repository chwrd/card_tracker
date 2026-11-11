import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Benefit, BenefitResetPeriod, SpendCategory } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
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
    case 'cardmember_year':
    case 'annual':
    default: {
      const nextYear = new Date(year + 1, month, fromDate.getDate());
      return toISODateString(nextYear);
    }
  }
}

export function advanceResetDate(currentDateStr: string, period: BenefitResetPeriod): string {
  const current = parseLocalDate(currentDateStr);
  const year = current.getFullYear();
  const month = current.getMonth();

  switch (period) {
    case 'monthly': {
      const nextMonthEnd = new Date(year, month + 2, 0);
      return toISODateString(nextMonthEnd);
    }
    case 'quarterly': {
      const nextQuarterEnd = new Date(year, month + 4, 0);
      return toISODateString(nextQuarterEnd);
    }
    case 'semi_annual': {
      const nextSemi = month < 6 ? new Date(year, 11, 31) : new Date(year + 1, 5, 30);
      return toISODateString(nextSemi);
    }
    case 'calendar_year': {
      return `${year + 1}-12-31`;
    }
    case 'cardmember_year':
    case 'annual':
    default: {
      return toISODateString(new Date(year + 1, month, current.getDate()));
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
  };
  return labels[period] || period;
}

export function getBenefitAnnualLabel(benefit: Pick<Benefit, 'type' | 'annualValue'>): string {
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
