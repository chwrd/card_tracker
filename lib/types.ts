// Core types for the credit card tracker

export type CardIssuer =
  | 'chase'
  | 'amex'
  | 'citi'
  | 'capital_one'
  | 'bilt'
  | 'us_bank'
  | 'wells_fargo'
  | 'barclays'
  | 'bank_of_america'
  | 'discover'
  | 'custom';

export type PointsCurrency =
  | 'ultimate_rewards'
  | 'membership_rewards'
  | 'thankyou_points'
  | 'capital_one_miles'
  | 'bilt_points'
  | 'wells_fargo_rewards'
  | 'us_bank_points'
  | 'airline_miles'
  | 'hotel_points'
  | 'cash_back'
  | 'custom';

export type PartnerType = 'airline' | 'hotel';
export type BenefitResetPeriod = 'monthly' | 'quarterly' | 'semi_annual' | 'annual' | 'calendar_year' | 'cardmember_year';
export type SpendCategory = 'dining' | 'travel' | 'groceries' | 'gas' | 'streaming' | 'transit' | 'airfare' | 'hotels' | 'online_shopping' | 'drugstores' | 'home_improvement' | 'rent' | 'other';
export type ThemeMode = 'system' | 'light' | 'dark';

export interface CreditCard {
  id: string;
  name: string;
  issuer: CardIssuer;
  network: 'visa' | 'mastercard' | 'amex' | 'discover';
  pointsCurrency: PointsCurrency;
  pointsCurrencyName: string;
  annualFee: number;
  isCustom: boolean;
  color: string; // hex color for card display
  iconEmoji: string; // emoji for quick visual identification
  externalSlug?: string;
  signupBonus?: string;
  signupBonusPoints?: number | null;
  signupMinSpend?: number | null;
  signupMinSpendMonths?: number | null;
  applicationRules?: string | null;
  cardType?: 'personal' | 'business';
  lastSyncedAt?: string;
}

export interface EarnRate {
  id: string;
  cardId: string;
  category: SpendCategory;
  categoryLabel: string;
  multiplier: number; // e.g. 3 means 3x
  capAmount?: number; // quarterly/annual cap in dollars
  capPeriod?: 'monthly' | 'quarterly' | 'annual';
}

export interface Benefit {
  id: string;
  cardId: string;
  name: string;
  description: string;
  type: 'credit' | 'perk' | 'insurance' | 'access';
  annualValue: number;
  usedValue: number;
  resetPeriod: BenefitResetPeriod;
  resetDate: string; // ISO date string
}

export interface TransferPartner {
  id: string;
  name: string;
  type: PartnerType;
  program: string; // e.g. "World of Hyatt", "MileagePlus"
  alliance?: string; // e.g. "Star Alliance", "Oneworld", "SkyTeam"
  logoEmoji: string; // emoji for visual
}

export interface CardTransfer {
  id: string;
  cardId: string;
  partnerId: string;
  pointsCurrency: PointsCurrency;
  ratio: number; // e.g. 1 means 1:1
  minTransfer?: number;
}

export interface TransferBonus {
  id: string;
  cardId: string;
  partnerId: string;
  bonusPercent: number;
  startDate: string;
  endDate: string;
  notes: string;
  isActive: boolean;
}

export interface UserCard {
  id: string;
  cardId: string;
  addedDate: string;
  renewalDate: string;
  isActive: boolean;
  notes: string;
}

export interface PointValuation {
  currency: PointsCurrency;
  currencyName: string;
  centsPerPoint: number;
}

export interface AppSetting {
  key: string;
  value: string;
}

// Joined types for display
export interface CardWithDetails extends CreditCard {
  earnRates: EarnRate[];
  benefits: Benefit[];
  transfers: (CardTransfer & { partner: TransferPartner })[];
}

export interface WalletCardWithDetails {
  userCard: UserCard;
  card: CardWithDetails;
}

export interface TransferPartnerWithCards extends TransferPartner {
  cards: (CardTransfer & { card: CreditCard })[];
}

export interface DatabaseBackup {
  version: number;
  exportedAt: string;
  data: {
    cards: CreditCard[];
    earnRates: EarnRate[];
    benefits: Benefit[];
    transferPartners: TransferPartner[];
    cardTransfers: CardTransfer[];
    transferBonuses: TransferBonus[];
    userCards: UserCard[];
    pointValuations: PointValuation[];
    appSettings?: AppSetting[];
  };
}

export interface CardApiUsage {
  configured: boolean;
  tier?: string;
  dailyUsed?: number;
  dailyLimit?: number;
  monthlyUsed?: number;
  monthlyLimit?: number;
  totalCards?: number;
  publishedCards?: number;
  lastUpdated?: string;
  error?: string;
}

export interface LiveCardCandidate {
  slug: string;
  card: CreditCard;
  earnRates: EarnRate[];
  country?: string;
  matchedCategoryNote?: string | null;
  matchedMultiplier?: number | null;
}
