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
  | 'rove_miles'
  | 'airline_miles'
  | 'hotel_points'
  | 'cash_back'
  | 'custom';

export type PartnerType = 'airline' | 'hotel' | 'rail';
export type BenefitResetPeriod =
  | 'monthly'
  | 'quarterly'
  | 'semi_annual'
  | 'annual'
  | 'calendar_year'
  | 'cardmember_year'
  | 'four_years'
  | 'one_time'
  | 'other';
export type SpendCategory = 'dining' | 'travel' | 'groceries' | 'gas' | 'streaming' | 'transit' | 'airfare' | 'hotels' | 'online_shopping' | 'drugstores' | 'home_improvement' | 'rent' | 'other';
export type ThemeMode = 'system' | 'light' | 'dark';

export interface CreditCard {
  id: string;
  name: string;
  fullName?: string;
  issuer: CardIssuer;
  customIssuerName?: string;
  network: 'visa' | 'mastercard' | 'amex' | 'discover';
  pointsCurrency: PointsCurrency;
  pointsCurrencyName: string;
  annualFee: number;
  isCustom: boolean;
  color: string; // hex color for card display
  iconEmoji: string; // emoji for quick visual identification
  imageUrl?: string; // card artwork image path or URL
  externalSlug?: string;
  signupBonus?: string;
  signupBonusPoints?: number | null;
  signupMinSpend?: number | null;
  signupMinSpendMonths?: number | null;
  applicationRules?: string | null;
  cardType?: 'personal' | 'business';
  ecosystemId?: string; // links card to TransferEcosystem for browser-side transfer joins
  transferRatioScale?: number; // e.g. 0.7 for no-AF Citi cards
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
  perceivedValue?: number; // user-configured perceived annual value in dollars; defaults to annualValue when undefined
  usedValue: number;
  resetPeriod: BenefitResetPeriod;
  resetDate: string; // ISO date string
  endDate?: string; // ISO 'YYYY-MM-DD'; credit/benefit permanently disappears strictly after this date
  endNote?: string; // optional note explaining why/when it ends, e.g. 'Ends Dec 31, 2027 (Chase DoorDash partnership)'
  activatedDate?: string; // ISO 'YYYY-MM-DD' when the user activated a time-limited offer/trial
  monthlyCompletion?: Record<string, boolean>; // e.g. { "2026-01": true, "2026-02": true, ... }
  quarterlyCompletion?: Record<string, boolean>; // e.g. { "2026-Q1": true, "2026-Q2": true, ... }
  annualCompletion?: Record<string, number>; // e.g. { "2026": 300, "2027": 0 }
}

export interface TransferPartner {
  id: string;
  name: string;
  type: PartnerType;
  program: string; // e.g. "World of Hyatt", "MileagePlus"
  alliance?: string; // e.g. "Star Alliance", "Oneworld", "SkyTeam"
  logoEmoji: string; // emoji for visual
  logoUrl?: string; // airline/partner logo image path or URL
  darkLogoUrl?: string; // optional dark-mode logo variant
  tpgValuationCpp?: number | null; // TPG cents-per-point valuation (null = Not valued)
  tpgPreviousValuationCpp?: number | null; // prior month TPG valuation
  tpgValuationUpdatedAt?: string;
  notes?: string;
}

export type TransferEcosystemCategory =
  | 'major_bank'
  | 'travel_platform'
  | 'hotel_hub'
  | 'corporate_niche';

export interface TransferEcosystem {
  id: string;
  name: string;
  issuer: string;
  pointsCurrency: PointsCurrency;
  category: TransferEcosystemCategory;
  tpgValuationCpp: number | null;
  tpgPreviousValuationCpp?: number | null;
  tpgValuationUpdatedAt?: string;
  defaultMinTransfer?: number;
  eligibleCards: string[];
  poolingNote?: string;
  airlinePartnerCount: number;
  hotelPartnerCount: number;
  railPartnerCount: number;
  notes: string;
  inTpgGuide: boolean;
}

export interface EcosystemTransfer {
  id: string;
  ecosystemId: string;
  partnerId: string;
  ratio: number; // partner units received per 1 ecosystem unit
  ratioDisplay: string; // e.g. "1:1", "5:4", "4:3", "2:1.5", "5:3", "1:2", "3:1"
  minTransfer?: number;
  cardTierNote?: string;
  notes?: string;
}

export interface ExtraTpgValuation {
  id: string;
  category: 'airline' | 'hotel';
  program: string;
  centsPerPoint: number;
  previousCentsPerPoint?: number | null;
  notes?: string;
}

export interface CardTransfer {
  id: string;
  cardId: string;
  partnerId: string;
  pointsCurrency: PointsCurrency;
  ratio: number; // e.g. 1 means 1:1
  ratioDisplay?: string;
  minTransfer?: number;
  disabled?: boolean; // true when a user explicitly unlinks an inherited ecosystem partner
}

export interface TransferBonus {
  id: string;
  cardId: string;
  partnerId: string;
  bonusPercent: number;
  startDate: string;
  endDate: string;
  notes: string;
  /** Manual kill-switch (`false` forces expired/archived); runtime active/upcoming/expired status is otherwise date-derived via `getBonusStatus`. */
  isActive: boolean;
}

export interface UserCard {
  id: string;
  cardId: string;
  addedDate: string; // ISO date string when card was added or opened
  renewalDate: string; // ISO date string: last annual payment date or card open date (refreshes every year)
  lastPaymentDate?: string; // Optional explicit last annual fee payment date
  openDate?: string; // Optional explicit card open date
  isActive: boolean;
  notes: string;
}

export interface PointValuation {
  currency: PointsCurrency;
  currencyName: string;
  centsPerPoint: number;
  tpgValuationCpp?: number | null;
  tpgPreviousValuationCpp?: number | null;
  tpgValuationUpdatedAt?: string;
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

export interface BackupDeletedIds {
  benefitIds?: string[];
  earnRateIds?: string[];
  bonusIds?: string[];
}

export interface DatabaseBackup {
  version: number;
  schemaVersion?: number;
  format?: 'delta' | 'full';
  exportedAt: string;
  deletedIds?: BackupDeletedIds;
  data: {
    cards: CreditCard[];
    earnRates: EarnRate[];
    benefits: Benefit[];
    transferPartners: TransferPartner[];
    cardTransfers: CardTransfer[];
    transferBonuses: TransferBonus[];
    userCards: UserCard[];
    pointValuations: PointValuation[];
    transferEcosystems?: TransferEcosystem[];
    ecosystemTransfers?: EcosystemTransfer[];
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

export type CardChangeCategory =
  | 'annual_fee'
  | 'new_benefit'
  | 'removed_benefit'
  | 'transfer_partner'
  | 'transfer_ratio'
  | 'points_devaluation'
  | 'earn_rate'
  | 'policy'
  | 'refresh';

export type CardChangeImpact = 'positive' | 'negative' | 'neutral' | 'mixed';

export interface CreditCardChange {
  id: string;
  cardId?: string; // Links to CreditCard.id if in catalog
  affectedEcosystemIds?: string[]; // Ecosystem IDs impacted (for wallet-only transfer/ecosystem filtering)
  affectedPartnerIds?: string[]; // Transfer partner IDs impacted (for wallet-only transfer partner filtering)
  cardName: string;
  issuer: CardIssuer;
  network?: 'visa' | 'mastercard' | 'amex' | 'discover';
  title: string;
  summary: string;
  category: CardChangeCategory;
  impact: CardChangeImpact;
  effectiveDate: string; // ISO date 'YYYY-MM-DD'
  isUpcoming?: boolean;
  highlight?: boolean; // Highlighted for selected summary lists
  source?: string;
  sourceUrl?: string;
  details?: string[];
  previousValue?: string;
  newValue?: string;
}

