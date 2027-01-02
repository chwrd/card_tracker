import type { PointValuation } from './types';

/**
 * Lightweight catalog constants and curated counts that can be imported
 * by client components without bundling `lib/seed-data.ts`, `lib/transfer-catalog.ts`,
 * or `lib/card-changes-data.ts`.
 */

export const TPG_TRANSFER_GUIDE_URL =
  'https://thepointsguy.com/credit-cards/credit-card-transfer-partners';
export const TPG_VALUATIONS_URL =
  'https://thepointsguy.com/loyalty-programs/monthly-valuations/';
export const TPG_TRANSFER_GUIDE_UPDATED_AT = '2026-12-28';
export const TPG_VALUATIONS_UPDATED_AT = '2026-12-01';

export const PARTNER_IDS = {
  // Core TPG & Legacy Airlines
  UNITED: 'partner-united-mileageplus',
  SOUTHWEST: 'partner-southwest-rapid-rewards',
  BRITISH_AIRWAYS: 'partner-british-airways-avios',
  AIR_FRANCE_KLM: 'partner-air-france-klm-flying-blue',
  SINGAPORE: 'partner-singapore-krisflyer',
  VIRGIN_ATLANTIC: 'partner-virgin-atlantic-flying-club',
  VIRGIN_RED: 'partner-virgin-red',
  IBERIA: 'partner-iberia-plus',
  AER_LINGUS: 'partner-aer-lingus-aerclub',
  JETBLUE: 'partner-jetblue-trueblue',
  EMIRATES: 'partner-emirates-skywards',
  AIR_CANADA: 'partner-air-canada-aeroplan',
  DELTA: 'partner-delta-skymiles',
  ANA: 'partner-ana-mileage-club',
  CATHAY: 'partner-cathay-pacific-asia-miles',
  ETIHAD: 'partner-etihad-guest',
  AVIANCA: 'partner-avianca-lifemiles',
  QANTAS: 'partner-qantas-frequent-flyer',
  HAWAIIAN: 'partner-hawaiian-airlines-hawaiianmiles',
  EL_AL: 'partner-el-al-matmid-club',
  TURKISH: 'partner-turkish-airlines-miles-smiles',
  THAI: 'partner-thai-airways-royal-orchid-plus',
  EVA_AIR: 'partner-eva-air-infinity-mileagelands',
  QATAR: 'partner-qatar-airways-privilege-club',
  FINNAIR: 'partner-finnair-plus',
  TAP: 'partner-tap-miles-go',
  ALASKA: 'partner-alaska-airlines-mileage-plan',
  AMERICAN: 'partner-american-airlines-aadvantage',
  AEROMEXICO: 'partner-aeromexico-rewards',
  JAL: 'partner-jal-mileage-bank',

  // Additional Transferable Airlines (Capital One Nov 2026, U.S. Bank, Rove, Bilt, Marriott Hub)
  COPA: 'partner-copa-connectmiles',
  AIR_INDIA: 'partner-air-india-maharaja-club',
  ETHIOPIAN: 'partner-ethiopian-shebamiles',
  FRONTIER: 'partner-frontier-miles',
  HAINAN: 'partner-hainan-fortune-wings',
  LUFTHANSA: 'partner-lufthansa-miles-and-more',
  SAS: 'partner-sas-eurobonus',
  SPIRIT: 'partner-spirit-free-spirit',
  VIETNAM: 'partner-vietnam-airlines-lotusmiles',
  AEGEAN: 'partner-aegean-miles-plus-bonus',
  AIR_CHINA: 'partner-air-china-phoenixmiles',
  AIR_NEW_ZEALAND: 'partner-air-new-zealand-airpoints',
  ASIANA: 'partner-asiana-club',
  CHINA_SOUTHERN: 'partner-china-southern-sky-pearl',
  LATAM: 'partner-latam-pass',
  OMAN_AIR: 'partner-oman-air-sindbad',
  SAUDIA: 'partner-saudia-alfursan',
  VIRGIN_AUSTRALIA: 'partner-virgin-australia-velocity',
  VUELING: 'partner-vueling-club',

  // Hotels
  HYATT: 'partner-world-of-hyatt',
  MARRIOTT: 'partner-marriott-bonvoy',
  IHG: 'partner-ihg-one-rewards',
  HILTON: 'partner-hilton-honors',
  WYNDHAM: 'partner-wyndham-rewards',
  CHOICE: 'partner-choice-privileges',
  ACCOR: 'partner-accor-live-limitless',
  I_PREFER: 'partner-i-prefer-hotel-rewards',
  LEADERS_CLUB: 'partner-leaders-club',

  // Rail
  AMTRAK: 'partner-amtrak-guest-rewards',
} as const;

export function getDefaultPointValuations(): PointValuation[] {
  return [
    { currency: 'bilt_points', currencyName: 'Bilt Points', centsPerPoint: 2.2, tpgValuationCpp: 2.2, tpgPreviousValuationCpp: 2.2 },
    { currency: 'ultimate_rewards', currencyName: 'Chase Ultimate Rewards', centsPerPoint: 2.1, tpgValuationCpp: 2.1, tpgPreviousValuationCpp: 2.05 },
    { currency: 'rove_miles', currencyName: 'Rove Miles', centsPerPoint: 2.05, tpgValuationCpp: 2.05, tpgPreviousValuationCpp: null },
    { currency: 'membership_rewards', currencyName: 'Amex Membership Rewards', centsPerPoint: 2.0, tpgValuationCpp: 2.0, tpgPreviousValuationCpp: 2.0 },
    { currency: 'thankyou_points', currencyName: 'Citi ThankYou Points', centsPerPoint: 1.95, tpgValuationCpp: 1.95, tpgPreviousValuationCpp: 1.9 },
    { currency: 'capital_one_miles', currencyName: 'Capital One Miles', centsPerPoint: 1.85, tpgValuationCpp: 1.85, tpgPreviousValuationCpp: 1.85 },
    { currency: 'wells_fargo_rewards', currencyName: 'Wells Fargo Rewards', centsPerPoint: 1.8, tpgValuationCpp: 1.8, tpgPreviousValuationCpp: 1.75 },
    { currency: 'us_bank_points', currencyName: 'U.S. Bank Points', centsPerPoint: 1.6, tpgValuationCpp: 1.6, tpgPreviousValuationCpp: null },
    { currency: 'airline_miles', currencyName: 'Airline Miles', centsPerPoint: 1.4, tpgValuationCpp: 1.4 },
    { currency: 'hotel_points', currencyName: 'Hotel Points', centsPerPoint: 0.7, tpgValuationCpp: 0.7 },
    { currency: 'cash_back', currencyName: 'Cash Back', centsPerPoint: 1.0, tpgValuationCpp: 1.0 },
    { currency: 'custom', currencyName: 'Custom Points', centsPerPoint: 1.5, tpgValuationCpp: null },
  ];
}

export const TARGET_CARD_IDS = [
  'card-chase-sapphire-preferred',
  'card-amex-gold',
  'card-capital-one-venture-x',
  'card-chase-united-explorer',
  'card-chase-world-of-hyatt',
] as const;

export const TARGET_CARD_ID_SET = new Set<string>(TARGET_CARD_IDS);

export const CURATED_CATALOG_CARD_COUNT = 112;
export const DEFAULT_CATALOG_CARD_COUNT = 447;
export const ECOSYSTEM_COUNT = 12;
export const TRANSFER_PARTNER_COUNT = 59;
export const CREDIT_CARD_CHANGES_COUNT = 154;
