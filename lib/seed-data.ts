import type {
  CreditCard,
  EarnRate,
  Benefit,
  TransferPartner,
  CardTransfer,
  TransferBonus,
  PointValuation,
  BenefitResetPeriod,
  UserCard,
} from './types';
import { getNextResetDate, toISODateString } from './utils';

export const SEED_VERSION = 5;

// ─── Card IDs ────────────────────────────────────────────────────────────────
const CARD_IDS = {
  // Chase
  CSP: 'card-chase-sapphire-preferred',
  CSR: 'card-chase-sapphire-reserve',
  CFF: 'card-chase-freedom-flex',
  CFU: 'card-chase-freedom-unlimited',
  CIP: 'card-chase-ink-business-preferred',
  CIC: 'card-chase-ink-business-cash',
  CIU: 'card-chase-ink-business-unlimited',
  CI_PREMIER: 'card-chase-ink-business-premier',
  UNITED_EXPLORER: 'card-chase-united-explorer',
  UNITED_QUEST: 'card-chase-united-quest',
  UNITED_CLUB: 'card-chase-united-club-infinite',
  HYATT: 'card-chase-world-of-hyatt',
  HYATT_BIZ: 'card-chase-world-of-hyatt-business',
  IHG_PREMIER: 'card-chase-ihg-premier',
  SW_PRIORITY: 'card-chase-southwest-priority',
  AEROPLAN: 'card-chase-aeroplan',
  MARRIOTT_BOUNDLESS: 'card-chase-marriott-boundless',

  // Amex
  AMEX_GOLD: 'card-amex-gold',
  AMEX_PLAT: 'card-amex-platinum',
  AMEX_GREEN: 'card-amex-green',
  AMEX_BBP: 'card-amex-blue-business-plus',
  AMEX_BG: 'card-amex-business-gold',
  AMEX_BP: 'card-amex-business-platinum',
  AMEX_BCP: 'card-amex-blue-cash-preferred',
  AMEX_BCE: 'card-amex-blue-cash-everyday',
  DELTA_GOLD: 'card-amex-delta-gold',
  DELTA_PLAT: 'card-amex-delta-platinum',
  DELTA_RESERVE: 'card-amex-delta-reserve',
  HILTON_SURPASS: 'card-amex-hilton-surpass',
  HILTON_ASPIRE: 'card-amex-hilton-aspire',
  MARRIOTT_BRILLIANT: 'card-amex-marriott-brilliant',

  // Citi
  CITI_PREMIER: 'card-citi-strata-premier',
  CITI_DC: 'card-citi-double-cash',
  CITI_CC: 'card-citi-custom-cash',
  CITI_REWARDS_PLUS: 'card-citi-rewards-plus',
  CITI_AA_PLAT: 'card-citi-aa-platinum-select',
  CITI_AA_EXEC: 'card-citi-aa-executive',

  // Capital One
  CAP1_VX: 'card-capital-one-venture-x',
  CAP1_VX_BIZ: 'card-capital-one-venture-x-business',
  CAP1_V: 'card-capital-one-venture',
  CAP1_V_ONE: 'card-capital-one-venture-one',
  CAP1_SAVOR: 'card-capital-one-savor',
  CAP1_QUICKSILVER: 'card-capital-one-quicksilver',

  // Bilt
  BILT: 'card-bilt-mastercard',

  // U.S. Bank
  USB_ALTITUDE_RESERVE: 'card-usbank-altitude-reserve',
  USB_ALTITUDE_CONNECT: 'card-usbank-altitude-connect',
  USB_ALTITUDE_GO: 'card-usbank-altitude-go',
  USB_CASH_PLUS: 'card-usbank-cash-plus',

  // Wells Fargo
  WF_AUTOGRAPH_JOURNEY: 'card-wf-autograph-journey',
  WF_AUTOGRAPH: 'card-wf-autograph',
  WF_ACTIVE_CASH: 'card-wf-active-cash',
  WF_ATTUNE: 'card-wf-attune',

  // Bank of America & Barclays
  BOA_ALASKA: 'card-boa-alaska-airlines',
  BOA_CCR: 'card-boa-customized-cash',
  BOA_PREMIUM: 'card-boa-premium-rewards',
  BARCLAYS_AA_RED: 'card-barclays-aviator-red',
} as const;

export const TARGET_CARD_IDS = [
  CARD_IDS.HILTON_SURPASS,
  CARD_IDS.DELTA_PLAT,
  CARD_IDS.CAP1_VX,
  CARD_IDS.CSP,
  CARD_IDS.UNITED_EXPLORER,
] as const;

export const TARGET_CARD_ID_SET = new Set<string>(TARGET_CARD_IDS);

// ─── Partner IDs ─────────────────────────────────────────────────────────────
const PARTNER_IDS = {
  UNITED: 'partner-united-mileageplus',
  SOUTHWEST: 'partner-southwest-rapid-rewards',
  BRITISH_AIRWAYS: 'partner-british-airways-avios',
  AIR_FRANCE_KLM: 'partner-air-france-klm-flying-blue',
  SINGAPORE: 'partner-singapore-krisflyer',
  VIRGIN_ATLANTIC: 'partner-virgin-atlantic-flying-club',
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
  HYATT: 'partner-world-of-hyatt',
  MARRIOTT: 'partner-marriott-bonvoy',
  IHG: 'partner-ihg-one-rewards',
  HILTON: 'partner-hilton-honors',
  WYNDHAM: 'partner-wyndham-rewards',
  CHOICE: 'partner-choice-privileges',
  ACCOR: 'partner-accor-live-limitless',
} as const;

// ─── Cards (56 Popular Cards) ────────────────────────────────────────────────
export function getDefaultCards(): CreditCard[] {
  return [
    // Chase Ultimate Rewards & Co-Branded
    {
      id: CARD_IDS.CSP,
      name: 'Chase Sapphire Preferred',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'ultimate_rewards',
      pointsCurrencyName: 'Ultimate Rewards',
      annualFee: 95,
      isCustom: false,
      color: '#003087',
      iconEmoji: '💎',
      externalSlug: 'chase-sapphire-preferred-credit-card',
    },
    {
      id: CARD_IDS.CSR,
      name: 'Chase Sapphire Reserve',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'ultimate_rewards',
      pointsCurrencyName: 'Ultimate Rewards',
      annualFee: 550,
      isCustom: false,
      color: '#1A1A2E',
      iconEmoji: '🏆',
    },
    {
      id: CARD_IDS.CFF,
      name: 'Chase Freedom Flex',
      issuer: 'chase',
      network: 'mastercard',
      pointsCurrency: 'ultimate_rewards',
      pointsCurrencyName: 'Ultimate Rewards',
      annualFee: 0,
      isCustom: false,
      color: '#0068B3',
      iconEmoji: '🔄',
    },
    {
      id: CARD_IDS.CFU,
      name: 'Chase Freedom Unlimited',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'ultimate_rewards',
      pointsCurrencyName: 'Ultimate Rewards',
      annualFee: 0,
      isCustom: false,
      color: '#0070BA',
      iconEmoji: '♾️',
    },
    {
      id: CARD_IDS.CIP,
      name: 'Chase Ink Business Preferred',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'ultimate_rewards',
      pointsCurrencyName: 'Ultimate Rewards',
      annualFee: 95,
      isCustom: false,
      color: '#1C2340',
      iconEmoji: '🖋️',
    },
    {
      id: CARD_IDS.CIC,
      name: 'Chase Ink Business Cash',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'ultimate_rewards',
      pointsCurrencyName: 'Ultimate Rewards',
      annualFee: 0,
      isCustom: false,
      color: '#1B365D',
      iconEmoji: '💵',
    },
    {
      id: CARD_IDS.CIU,
      name: 'Chase Ink Business Unlimited',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'ultimate_rewards',
      pointsCurrencyName: 'Ultimate Rewards',
      annualFee: 0,
      isCustom: false,
      color: '#2B4C7E',
      iconEmoji: '🏢',
    },
    {
      id: CARD_IDS.CI_PREMIER,
      name: 'Chase Ink Business Premier',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'cash_back',
      pointsCurrencyName: 'Cash Back',
      annualFee: 195,
      isCustom: false,
      color: '#0F172A',
      iconEmoji: '💼',
    },
    {
      id: CARD_IDS.UNITED_EXPLORER,
      name: 'United Explorer Card',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'airline_miles',
      pointsCurrencyName: 'United MileagePlus',
      annualFee: 150,
      isCustom: false,
      color: '#002244',
      iconEmoji: '🛫',
      externalSlug: 'united-explorer-card',
    },
    {
      id: CARD_IDS.UNITED_QUEST,
      name: 'United Quest Card',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'airline_miles',
      pointsCurrencyName: 'United MileagePlus',
      annualFee: 250,
      isCustom: false,
      color: '#0A2E5C',
      iconEmoji: '🌍',
    },
    {
      id: CARD_IDS.UNITED_CLUB,
      name: 'United Club Infinite Card',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'airline_miles',
      pointsCurrencyName: 'United MileagePlus',
      annualFee: 525,
      isCustom: false,
      color: '#091E3A',
      iconEmoji: '🥂',
    },
    {
      id: CARD_IDS.HYATT,
      name: 'World of Hyatt Credit Card',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'hotel_points',
      pointsCurrencyName: 'World of Hyatt',
      annualFee: 95,
      isCustom: false,
      color: '#1E293B',
      iconEmoji: '🏨',
    },
    {
      id: CARD_IDS.HYATT_BIZ,
      name: 'World of Hyatt Business Card',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'hotel_points',
      pointsCurrencyName: 'World of Hyatt',
      annualFee: 199,
      isCustom: false,
      color: '#334155',
      iconEmoji: '🛎️',
    },
    {
      id: CARD_IDS.IHG_PREMIER,
      name: 'IHG One Rewards Premier',
      issuer: 'chase',
      network: 'mastercard',
      pointsCurrency: 'hotel_points',
      pointsCurrencyName: 'IHG One Rewards',
      annualFee: 99,
      isCustom: false,
      color: '#D9531E',
      iconEmoji: '🛏️',
    },
    {
      id: CARD_IDS.SW_PRIORITY,
      name: 'Southwest Rapid Rewards Priority',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'airline_miles',
      pointsCurrencyName: 'Rapid Rewards',
      annualFee: 149,
      isCustom: false,
      color: '#304CB2',
      iconEmoji: '❤️',
    },
    {
      id: CARD_IDS.AEROPLAN,
      name: 'Chase Aeroplan Card',
      issuer: 'chase',
      network: 'mastercard',
      pointsCurrency: 'airline_miles',
      pointsCurrencyName: 'Aeroplan Points',
      annualFee: 95,
      isCustom: false,
      color: '#D22630',
      iconEmoji: '🍁',
    },
    {
      id: CARD_IDS.MARRIOTT_BOUNDLESS,
      name: 'Marriott Bonvoy Boundless',
      issuer: 'chase',
      network: 'visa',
      pointsCurrency: 'hotel_points',
      pointsCurrencyName: 'Marriott Bonvoy',
      annualFee: 95,
      isCustom: false,
      color: '#8C1D40',
      iconEmoji: '🏩',
    },

    // Amex Membership Rewards & Co-Branded
    {
      id: CARD_IDS.AMEX_GOLD,
      name: 'American Express Gold Card',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'membership_rewards',
      pointsCurrencyName: 'Membership Rewards',
      annualFee: 325,
      isCustom: false,
      color: '#B8860B',
      iconEmoji: '🥇',
    },
    {
      id: CARD_IDS.AMEX_PLAT,
      name: 'American Express Platinum Card',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'membership_rewards',
      pointsCurrencyName: 'Membership Rewards',
      annualFee: 695,
      isCustom: false,
      color: '#64748B',
      iconEmoji: '💠',
    },
    {
      id: CARD_IDS.AMEX_GREEN,
      name: 'American Express Green Card',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'membership_rewards',
      pointsCurrencyName: 'Membership Rewards',
      annualFee: 150,
      isCustom: false,
      color: '#2E8B57',
      iconEmoji: '🌿',
    },
    {
      id: CARD_IDS.AMEX_BBP,
      name: 'Amex Blue Business Plus',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'membership_rewards',
      pointsCurrencyName: 'Membership Rewards',
      annualFee: 0,
      isCustom: false,
      color: '#006FCF',
      iconEmoji: '🔵',
    },
    {
      id: CARD_IDS.AMEX_BG,
      name: 'Amex Business Gold Card',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'membership_rewards',
      pointsCurrencyName: 'Membership Rewards',
      annualFee: 375,
      isCustom: false,
      color: '#DAA520',
      iconEmoji: '💼',
    },
    {
      id: CARD_IDS.AMEX_BP,
      name: 'Amex Business Platinum Card',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'membership_rewards',
      pointsCurrencyName: 'Membership Rewards',
      annualFee: 695,
      isCustom: false,
      color: '#475569',
      iconEmoji: '🏛️',
    },
    {
      id: CARD_IDS.AMEX_BCP,
      name: 'Amex Blue Cash Preferred',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'cash_back',
      pointsCurrencyName: 'Cash Back',
      annualFee: 95,
      isCustom: false,
      color: '#005A9C',
      iconEmoji: '🛒',
    },
    {
      id: CARD_IDS.AMEX_BCE,
      name: 'Amex Blue Cash Everyday',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'cash_back',
      pointsCurrencyName: 'Cash Back',
      annualFee: 0,
      isCustom: false,
      color: '#0077C8',
      iconEmoji: '🛍️',
    },
    {
      id: CARD_IDS.DELTA_GOLD,
      name: 'Delta SkyMiles Gold Amex',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'airline_miles',
      pointsCurrencyName: 'Delta SkyMiles',
      annualFee: 150,
      isCustom: false,
      color: '#003366',
      iconEmoji: '🔺',
    },
    {
      id: CARD_IDS.DELTA_PLAT,
      name: 'Delta SkyMiles Platinum Amex',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'airline_miles',
      pointsCurrencyName: 'Delta SkyMiles',
      annualFee: 350,
      isCustom: false,
      color: '#3B4D6B',
      iconEmoji: '🛫',
      externalSlug: 'delta-skymiles-platinum-card',
    },
    {
      id: CARD_IDS.DELTA_RESERVE,
      name: 'Delta SkyMiles Reserve Amex',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'airline_miles',
      pointsCurrencyName: 'Delta SkyMiles',
      annualFee: 650,
      isCustom: false,
      color: '#4A154B',
      iconEmoji: '✈️',
    },
    {
      id: CARD_IDS.HILTON_SURPASS,
      name: 'Hilton Honors Amex Surpass',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'hotel_points',
      pointsCurrencyName: 'Hilton Honors',
      annualFee: 150,
      isCustom: false,
      color: '#104C91',
      iconEmoji: '🌟',
      externalSlug: 'hilton-honors-surpass-card',
    },
    {
      id: CARD_IDS.HILTON_ASPIRE,
      name: 'Hilton Honors Amex Aspire',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'hotel_points',
      pointsCurrencyName: 'Hilton Honors',
      annualFee: 550,
      isCustom: false,
      color: '#0C2340',
      iconEmoji: '🏝️',
    },
    {
      id: CARD_IDS.MARRIOTT_BRILLIANT,
      name: 'Marriott Bonvoy Brilliant Amex',
      issuer: 'amex',
      network: 'amex',
      pointsCurrency: 'hotel_points',
      pointsCurrencyName: 'Marriott Bonvoy',
      annualFee: 650,
      isCustom: false,
      color: '#2B1B2D',
      iconEmoji: '✨',
    },

    // Citi
    {
      id: CARD_IDS.CITI_PREMIER,
      name: 'Citi Strata Premier',
      issuer: 'citi',
      network: 'mastercard',
      pointsCurrency: 'thankyou_points',
      pointsCurrencyName: 'ThankYou Points',
      annualFee: 95,
      isCustom: false,
      color: '#003B70',
      iconEmoji: '🌐',
    },
    {
      id: CARD_IDS.CITI_DC,
      name: 'Citi Double Cash',
      issuer: 'citi',
      network: 'mastercard',
      pointsCurrency: 'thankyou_points',
      pointsCurrencyName: 'ThankYou Points',
      annualFee: 0,
      isCustom: false,
      color: '#0073CF',
      iconEmoji: '2️⃣',
    },
    {
      id: CARD_IDS.CITI_CC,
      name: 'Citi Custom Cash',
      issuer: 'citi',
      network: 'mastercard',
      pointsCurrency: 'thankyou_points',
      pointsCurrencyName: 'ThankYou Points',
      annualFee: 0,
      isCustom: false,
      color: '#5B9BD5',
      iconEmoji: '🎯',
    },
    {
      id: CARD_IDS.CITI_REWARDS_PLUS,
      name: 'Citi Rewards+',
      issuer: 'citi',
      network: 'mastercard',
      pointsCurrency: 'thankyou_points',
      pointsCurrencyName: 'ThankYou Points',
      annualFee: 0,
      isCustom: false,
      color: '#1D4ED8',
      iconEmoji: '➕',
    },
    {
      id: CARD_IDS.CITI_AA_PLAT,
      name: 'Citi / AAdvantage Platinum Select',
      issuer: 'citi',
      network: 'mastercard',
      pointsCurrency: 'airline_miles',
      pointsCurrencyName: 'AAdvantage Miles',
      annualFee: 99,
      isCustom: false,
      color: '#0078D2',
      iconEmoji: '🦅',
    },
    {
      id: CARD_IDS.CITI_AA_EXEC,
      name: 'Citi / AAdvantage Executive',
      issuer: 'citi',
      network: 'mastercard',
      pointsCurrency: 'airline_miles',
      pointsCurrencyName: 'AAdvantage Miles',
      annualFee: 595,
      isCustom: false,
      color: '#1E293B',
      iconEmoji: '🛫',
    },

    // Capital One
    {
      id: CARD_IDS.CAP1_VX,
      name: 'Capital One Venture X',
      issuer: 'capital_one',
      network: 'visa',
      pointsCurrency: 'capital_one_miles',
      pointsCurrencyName: 'Capital One Miles',
      annualFee: 395,
      isCustom: false,
      color: '#D03027',
      iconEmoji: '✈️',
      externalSlug: 'capital-one-venture-x',
    },
    {
      id: CARD_IDS.CAP1_VX_BIZ,
      name: 'Capital One Venture X Business',
      issuer: 'capital_one',
      network: 'visa',
      pointsCurrency: 'capital_one_miles',
      pointsCurrencyName: 'Capital One Miles',
      annualFee: 395,
      isCustom: false,
      color: '#991B1B',
      iconEmoji: '💼',
    },
    {
      id: CARD_IDS.CAP1_V,
      name: 'Capital One Venture',
      issuer: 'capital_one',
      network: 'visa',
      pointsCurrency: 'capital_one_miles',
      pointsCurrencyName: 'Capital One Miles',
      annualFee: 95,
      isCustom: false,
      color: '#E04038',
      iconEmoji: '🧭',
    },
    {
      id: CARD_IDS.CAP1_V_ONE,
      name: 'Capital One VentureOne',
      issuer: 'capital_one',
      network: 'visa',
      pointsCurrency: 'capital_one_miles',
      pointsCurrencyName: 'Capital One Miles',
      annualFee: 0,
      isCustom: false,
      color: '#DC2626',
      iconEmoji: '🗺️',
    },
    {
      id: CARD_IDS.CAP1_SAVOR,
      name: 'Capital One Savor',
      issuer: 'capital_one',
      network: 'mastercard',
      pointsCurrency: 'capital_one_miles',
      pointsCurrencyName: 'Capital One Miles',
      annualFee: 95,
      isCustom: false,
      color: '#C41230',
      iconEmoji: '🍽️',
    },
    {
      id: CARD_IDS.CAP1_QUICKSILVER,
      name: 'Capital One Quicksilver',
      issuer: 'capital_one',
      network: 'mastercard',
      pointsCurrency: 'cash_back',
      pointsCurrencyName: 'Cash Back',
      annualFee: 0,
      isCustom: false,
      color: '#6B7280',
      iconEmoji: '⚡',
    },

    // Bilt
    {
      id: CARD_IDS.BILT,
      name: 'Bilt Mastercard',
      issuer: 'bilt',
      network: 'mastercard',
      pointsCurrency: 'bilt_points',
      pointsCurrencyName: 'Bilt Points',
      annualFee: 0,
      isCustom: false,
      color: '#111827',
      iconEmoji: '🏠',
    },

    // U.S. Bank
    {
      id: CARD_IDS.USB_ALTITUDE_RESERVE,
      name: 'U.S. Bank Altitude Reserve',
      issuer: 'us_bank',
      network: 'visa',
      pointsCurrency: 'us_bank_points',
      pointsCurrencyName: 'U.S. Bank Points',
      annualFee: 400,
      isCustom: false,
      color: '#0C2074',
      iconEmoji: '🏔️',
    },
    {
      id: CARD_IDS.USB_ALTITUDE_CONNECT,
      name: 'U.S. Bank Altitude Connect',
      issuer: 'us_bank',
      network: 'visa',
      pointsCurrency: 'us_bank_points',
      pointsCurrencyName: 'U.S. Bank Points',
      annualFee: 0,
      isCustom: false,
      color: '#1E3A8A',
      iconEmoji: '📡',
    },
    {
      id: CARD_IDS.USB_ALTITUDE_GO,
      name: 'U.S. Bank Altitude Go',
      issuer: 'us_bank',
      network: 'visa',
      pointsCurrency: 'us_bank_points',
      pointsCurrencyName: 'U.S. Bank Points',
      annualFee: 0,
      isCustom: false,
      color: '#B91C1C',
      iconEmoji: '🍜',
    },
    {
      id: CARD_IDS.USB_CASH_PLUS,
      name: 'U.S. Bank Cash+',
      issuer: 'us_bank',
      network: 'visa',
      pointsCurrency: 'cash_back',
      pointsCurrencyName: 'Cash Back',
      annualFee: 0,
      isCustom: false,
      color: '#2563EB',
      iconEmoji: '💵',
    },

    // Wells Fargo
    {
      id: CARD_IDS.WF_AUTOGRAPH_JOURNEY,
      name: 'Wells Fargo Autograph Journey',
      issuer: 'wells_fargo',
      network: 'visa',
      pointsCurrency: 'wells_fargo_rewards',
      pointsCurrencyName: 'Wells Fargo Rewards',
      annualFee: 95,
      isCustom: false,
      color: '#991B1B',
      iconEmoji: '🧳',
    },
    {
      id: CARD_IDS.WF_AUTOGRAPH,
      name: 'Wells Fargo Autograph',
      issuer: 'wells_fargo',
      network: 'visa',
      pointsCurrency: 'wells_fargo_rewards',
      pointsCurrencyName: 'Wells Fargo Rewards',
      annualFee: 0,
      isCustom: false,
      color: '#B31B1B',
      iconEmoji: '✍️',
    },
    {
      id: CARD_IDS.WF_ACTIVE_CASH,
      name: 'Wells Fargo Active Cash',
      issuer: 'wells_fargo',
      network: 'visa',
      pointsCurrency: 'cash_back',
      pointsCurrencyName: 'Cash Back',
      annualFee: 0,
      isCustom: false,
      color: '#DC2626',
      iconEmoji: '💳',
    },
    {
      id: CARD_IDS.WF_ATTUNE,
      name: 'Wells Fargo Attune',
      issuer: 'wells_fargo',
      network: 'mastercard',
      pointsCurrency: 'wells_fargo_rewards',
      pointsCurrencyName: 'Wells Fargo Rewards',
      annualFee: 0,
      isCustom: false,
      color: '#0F766E',
      iconEmoji: '🧘',
    },

    // Bank of America & Barclays
    {
      id: CARD_IDS.BOA_ALASKA,
      name: 'Alaska Airlines Visa Signature',
      issuer: 'bank_of_america',
      network: 'visa',
      pointsCurrency: 'airline_miles',
      pointsCurrencyName: 'Alaska Mileage Plan',
      annualFee: 95,
      isCustom: false,
      color: '#01426A',
      iconEmoji: '🏔️',
    },
    {
      id: CARD_IDS.BOA_CCR,
      name: 'BofA Customized Cash Rewards',
      issuer: 'bank_of_america',
      network: 'visa',
      pointsCurrency: 'cash_back',
      pointsCurrencyName: 'Cash Back',
      annualFee: 0,
      isCustom: false,
      color: '#012169',
      iconEmoji: '🔴',
    },
    {
      id: CARD_IDS.BOA_PREMIUM,
      name: 'BofA Premium Rewards',
      issuer: 'bank_of_america',
      network: 'visa',
      pointsCurrency: 'cash_back',
      pointsCurrencyName: 'BofA Points',
      annualFee: 95,
      isCustom: false,
      color: '#1E293B',
      iconEmoji: '🏅',
    },
    {
      id: CARD_IDS.BARCLAYS_AA_RED,
      name: 'AAdvantage Aviator Red',
      issuer: 'barclays',
      network: 'mastercard',
      pointsCurrency: 'airline_miles',
      pointsCurrencyName: 'AAdvantage Miles',
      annualFee: 99,
      isCustom: false,
      color: '#00AEEF',
      iconEmoji: '🛫',
    },
  ];
}

// ─── Earn Rates ──────────────────────────────────────────────────────────────
export function getDefaultEarnRates(): EarnRate[] {
  return [
    // Chase Sapphire Preferred
    { id: 'earn-csp-travel-portal', cardId: CARD_IDS.CSP, category: 'hotels', categoryLabel: 'Travel via Chase Travel', multiplier: 5 },
    { id: 'earn-csp-dining', cardId: CARD_IDS.CSP, category: 'dining', categoryLabel: 'Dining', multiplier: 3 },
    { id: 'earn-csp-groceries', cardId: CARD_IDS.CSP, category: 'groceries', categoryLabel: 'Online Grocery', multiplier: 3 },
    { id: 'earn-csp-streaming', cardId: CARD_IDS.CSP, category: 'streaming', categoryLabel: 'Select Streaming', multiplier: 3 },
    { id: 'earn-csp-gas', cardId: CARD_IDS.CSP, category: 'gas', categoryLabel: 'Gas Stations & EV Charging', multiplier: 3 },
    { id: 'earn-csp-travel', cardId: CARD_IDS.CSP, category: 'travel', categoryLabel: 'Other Travel', multiplier: 2 },
    { id: 'earn-csp-transit', cardId: CARD_IDS.CSP, category: 'transit', categoryLabel: 'Lyft', multiplier: 5 },
    { id: 'earn-csp-other', cardId: CARD_IDS.CSP, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // Chase Sapphire Reserve
    { id: 'earn-csr-dining', cardId: CARD_IDS.CSR, category: 'dining', categoryLabel: 'Dining', multiplier: 3 },
    { id: 'earn-csr-travel', cardId: CARD_IDS.CSR, category: 'travel', categoryLabel: 'Travel', multiplier: 3 },
    { id: 'earn-csr-hotels', cardId: CARD_IDS.CSR, category: 'hotels', categoryLabel: 'Hotels/Cars via Portal', multiplier: 10 },
    { id: 'earn-csr-airfare', cardId: CARD_IDS.CSR, category: 'airfare', categoryLabel: 'Flights via Chase Travel', multiplier: 5 },
    { id: 'earn-csr-transit', cardId: CARD_IDS.CSR, category: 'transit', categoryLabel: 'Lyft', multiplier: 10 },
    { id: 'earn-csr-other', cardId: CARD_IDS.CSR, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // Chase Freedom Flex
    { id: 'earn-cff-rotating', cardId: CARD_IDS.CFF, category: 'other', categoryLabel: 'Rotating Quarterly Categories', multiplier: 5, capAmount: 1500, capPeriod: 'quarterly' },
    { id: 'earn-cff-dining', cardId: CARD_IDS.CFF, category: 'dining', categoryLabel: 'Dining', multiplier: 3 },
    { id: 'earn-cff-drugstores', cardId: CARD_IDS.CFF, category: 'drugstores', categoryLabel: 'Drugstores', multiplier: 3 },
    { id: 'earn-cff-travel', cardId: CARD_IDS.CFF, category: 'travel', categoryLabel: 'Travel via Portal', multiplier: 5 },
    { id: 'earn-cff-other', cardId: CARD_IDS.CFF, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // Chase Freedom Unlimited
    { id: 'earn-cfu-dining', cardId: CARD_IDS.CFU, category: 'dining', categoryLabel: 'Dining', multiplier: 3 },
    { id: 'earn-cfu-drugstores', cardId: CARD_IDS.CFU, category: 'drugstores', categoryLabel: 'Drugstores', multiplier: 3 },
    { id: 'earn-cfu-travel', cardId: CARD_IDS.CFU, category: 'travel', categoryLabel: 'Travel via Portal', multiplier: 5 },
    { id: 'earn-cfu-other', cardId: CARD_IDS.CFU, category: 'other', categoryLabel: 'Everything Else', multiplier: 1.5 },

    // Chase Ink Business Preferred
    { id: 'earn-cip-travel', cardId: CARD_IDS.CIP, category: 'travel', categoryLabel: 'Travel', multiplier: 3, capAmount: 150000, capPeriod: 'annual' },
    { id: 'earn-cip-shipping', cardId: CARD_IDS.CIP, category: 'other', categoryLabel: 'Shipping / Internet / Ads', multiplier: 3, capAmount: 150000, capPeriod: 'annual' },
    { id: 'earn-cip-other', cardId: CARD_IDS.CIP, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // Chase Ink Business Cash
    { id: 'earn-cic-internet', cardId: CARD_IDS.CIC, category: 'streaming', categoryLabel: 'Internet, Cable, Phone & Office Supply', multiplier: 5, capAmount: 25000, capPeriod: 'annual' },
    { id: 'earn-cic-gas', cardId: CARD_IDS.CIC, category: 'gas', categoryLabel: 'Gas Stations', multiplier: 2, capAmount: 25000, capPeriod: 'annual' },
    { id: 'earn-cic-dining', cardId: CARD_IDS.CIC, category: 'dining', categoryLabel: 'Restaurants', multiplier: 2, capAmount: 25000, capPeriod: 'annual' },
    { id: 'earn-cic-other', cardId: CARD_IDS.CIC, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // Chase Ink Business Unlimited
    { id: 'earn-ciu-other', cardId: CARD_IDS.CIU, category: 'other', categoryLabel: 'All Purchases', multiplier: 1.5 },

    // Chase Ink Business Premier
    { id: 'earn-ciprem-large', cardId: CARD_IDS.CI_PREMIER, category: 'other', categoryLabel: 'Purchases $5,000+', multiplier: 2.5 },
    { id: 'earn-ciprem-other', cardId: CARD_IDS.CI_PREMIER, category: 'other', categoryLabel: 'All Other Purchases', multiplier: 2 },

    // Chase Co-Branded
    { id: 'earn-uexp-united-hotels', cardId: CARD_IDS.UNITED_EXPLORER, category: 'hotels', categoryLabel: 'United Hotels', multiplier: 5 },
    { id: 'earn-uexp-airfare', cardId: CARD_IDS.UNITED_EXPLORER, category: 'airfare', categoryLabel: 'United Purchases', multiplier: 2 },
    { id: 'earn-uexp-dining', cardId: CARD_IDS.UNITED_EXPLORER, category: 'dining', categoryLabel: 'Dining', multiplier: 2 },
    { id: 'earn-uexp-other', cardId: CARD_IDS.UNITED_EXPLORER, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-uquest-airfare', cardId: CARD_IDS.UNITED_QUEST, category: 'airfare', categoryLabel: 'United Purchases', multiplier: 3 },
    { id: 'earn-uquest-travel', cardId: CARD_IDS.UNITED_QUEST, category: 'travel', categoryLabel: 'Other Travel', multiplier: 2 },
    { id: 'earn-uquest-dining', cardId: CARD_IDS.UNITED_QUEST, category: 'dining', categoryLabel: 'Dining & Streaming', multiplier: 2 },
    { id: 'earn-uquest-other', cardId: CARD_IDS.UNITED_QUEST, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-uclub-airfare', cardId: CARD_IDS.UNITED_CLUB, category: 'airfare', categoryLabel: 'United Purchases', multiplier: 4 },
    { id: 'earn-uclub-travel', cardId: CARD_IDS.UNITED_CLUB, category: 'travel', categoryLabel: 'All Other Travel', multiplier: 2 },
    { id: 'earn-uclub-dining', cardId: CARD_IDS.UNITED_CLUB, category: 'dining', categoryLabel: 'Dining', multiplier: 2 },
    { id: 'earn-uclub-other', cardId: CARD_IDS.UNITED_CLUB, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-hyatt-hotels', cardId: CARD_IDS.HYATT, category: 'hotels', categoryLabel: 'Hyatt Stays', multiplier: 4 },
    { id: 'earn-hyatt-dining', cardId: CARD_IDS.HYATT, category: 'dining', categoryLabel: 'Dining', multiplier: 2 },
    { id: 'earn-hyatt-airfare', cardId: CARD_IDS.HYATT, category: 'airfare', categoryLabel: 'Airline Tickets Direct', multiplier: 2 },
    { id: 'earn-hyatt-transit', cardId: CARD_IDS.HYATT, category: 'transit', categoryLabel: 'Local Transit & Commuting', multiplier: 2 },
    { id: 'earn-hyatt-other', cardId: CARD_IDS.HYATT, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-hyattbiz-hotels', cardId: CARD_IDS.HYATT_BIZ, category: 'hotels', categoryLabel: 'Hyatt Stays', multiplier: 4 },
    { id: 'earn-hyattbiz-other', cardId: CARD_IDS.HYATT_BIZ, category: 'other', categoryLabel: 'Top 3 Spend Categories (incl. Dining, Airfare, Shipping)', multiplier: 2 },

    { id: 'earn-ihg-hotels', cardId: CARD_IDS.IHG_PREMIER, category: 'hotels', categoryLabel: 'IHG Hotels & Resorts', multiplier: 10 },
    { id: 'earn-ihg-travel', cardId: CARD_IDS.IHG_PREMIER, category: 'travel', categoryLabel: 'Travel', multiplier: 5 },
    { id: 'earn-ihg-dining', cardId: CARD_IDS.IHG_PREMIER, category: 'dining', categoryLabel: 'Dining', multiplier: 5 },
    { id: 'earn-ihg-gas', cardId: CARD_IDS.IHG_PREMIER, category: 'gas', categoryLabel: 'Gas Stations', multiplier: 5 },
    { id: 'earn-ihg-other', cardId: CARD_IDS.IHG_PREMIER, category: 'other', categoryLabel: 'Everything Else', multiplier: 3 },

    { id: 'earn-sw-airfare', cardId: CARD_IDS.SW_PRIORITY, category: 'airfare', categoryLabel: 'Southwest Purchases', multiplier: 3 },
    { id: 'earn-sw-transit', cardId: CARD_IDS.SW_PRIORITY, category: 'transit', categoryLabel: 'Local Transit & Rideshare', multiplier: 2 },
    { id: 'earn-sw-streaming', cardId: CARD_IDS.SW_PRIORITY, category: 'streaming', categoryLabel: 'Internet, Cable & Streaming', multiplier: 2 },
    { id: 'earn-sw-other', cardId: CARD_IDS.SW_PRIORITY, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-aero-groceries', cardId: CARD_IDS.AEROPLAN, category: 'groceries', categoryLabel: 'Grocery Stores', multiplier: 3 },
    { id: 'earn-aero-dining', cardId: CARD_IDS.AEROPLAN, category: 'dining', categoryLabel: 'Dining', multiplier: 3 },
    { id: 'earn-aero-airfare', cardId: CARD_IDS.AEROPLAN, category: 'airfare', categoryLabel: 'Air Canada Purchases', multiplier: 3 },
    { id: 'earn-aero-other', cardId: CARD_IDS.AEROPLAN, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-mbound-hotels', cardId: CARD_IDS.MARRIOTT_BOUNDLESS, category: 'hotels', categoryLabel: 'Marriott Bonvoy Hotels', multiplier: 6 },
    { id: 'earn-mbound-groceries', cardId: CARD_IDS.MARRIOTT_BOUNDLESS, category: 'groceries', categoryLabel: 'Grocery Stores (up to $6K/yr)', multiplier: 3, capAmount: 6000, capPeriod: 'annual' },
    { id: 'earn-mbound-gas', cardId: CARD_IDS.MARRIOTT_BOUNDLESS, category: 'gas', categoryLabel: 'Gas Stations (up to $6K/yr)', multiplier: 3, capAmount: 6000, capPeriod: 'annual' },
    { id: 'earn-mbound-dining', cardId: CARD_IDS.MARRIOTT_BOUNDLESS, category: 'dining', categoryLabel: 'Dining (up to $6K/yr)', multiplier: 3, capAmount: 6000, capPeriod: 'annual' },
    { id: 'earn-mbound-other', cardId: CARD_IDS.MARRIOTT_BOUNDLESS, category: 'other', categoryLabel: 'Everything Else', multiplier: 2 },

    // Amex Gold
    { id: 'earn-amex-gold-dining', cardId: CARD_IDS.AMEX_GOLD, category: 'dining', categoryLabel: 'Dining', multiplier: 4, capAmount: 50000, capPeriod: 'annual' },
    { id: 'earn-amex-gold-groceries', cardId: CARD_IDS.AMEX_GOLD, category: 'groceries', categoryLabel: 'U.S. Supermarkets', multiplier: 4, capAmount: 25000, capPeriod: 'annual' },
    { id: 'earn-amex-gold-airfare', cardId: CARD_IDS.AMEX_GOLD, category: 'airfare', categoryLabel: 'Airfare', multiplier: 3 },
    { id: 'earn-amex-gold-other', cardId: CARD_IDS.AMEX_GOLD, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // Amex Platinum
    { id: 'earn-amex-plat-airfare', cardId: CARD_IDS.AMEX_PLAT, category: 'airfare', categoryLabel: 'Airfare (booked directly)', multiplier: 5, capAmount: 500000, capPeriod: 'annual' },
    { id: 'earn-amex-plat-hotels', cardId: CARD_IDS.AMEX_PLAT, category: 'hotels', categoryLabel: 'Hotels via amextravel.com', multiplier: 5 },
    { id: 'earn-amex-plat-other', cardId: CARD_IDS.AMEX_PLAT, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // Amex Green
    { id: 'earn-amex-green-dining', cardId: CARD_IDS.AMEX_GREEN, category: 'dining', categoryLabel: 'Dining', multiplier: 3 },
    { id: 'earn-amex-green-travel', cardId: CARD_IDS.AMEX_GREEN, category: 'travel', categoryLabel: 'Travel', multiplier: 3 },
    { id: 'earn-amex-green-transit', cardId: CARD_IDS.AMEX_GREEN, category: 'transit', categoryLabel: 'Transit', multiplier: 3 },
    { id: 'earn-amex-green-other', cardId: CARD_IDS.AMEX_GREEN, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // Amex Blue Business Plus
    { id: 'earn-amex-bbp-all', cardId: CARD_IDS.AMEX_BBP, category: 'other', categoryLabel: 'Everything (up to $50K/yr)', multiplier: 2, capAmount: 50000, capPeriod: 'annual' },

    // Amex Business Gold
    { id: 'earn-amex-bg-dining', cardId: CARD_IDS.AMEX_BG, category: 'dining', categoryLabel: 'U.S. Restaurants (if Top 2)', multiplier: 4, capAmount: 150000, capPeriod: 'annual' },
    { id: 'earn-amex-bg-gas', cardId: CARD_IDS.AMEX_BG, category: 'gas', categoryLabel: 'U.S. Gas Stations (if Top 2)', multiplier: 4, capAmount: 150000, capPeriod: 'annual' },
    { id: 'earn-amex-bg-transit', cardId: CARD_IDS.AMEX_BG, category: 'transit', categoryLabel: 'Transit (if Top 2)', multiplier: 4, capAmount: 150000, capPeriod: 'annual' },
    { id: 'earn-amex-bg-other', cardId: CARD_IDS.AMEX_BG, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // Amex Business Platinum
    { id: 'earn-amex-bp-airfare', cardId: CARD_IDS.AMEX_BP, category: 'airfare', categoryLabel: 'Flights via Amex Travel', multiplier: 5 },
    { id: 'earn-amex-bp-hotels', cardId: CARD_IDS.AMEX_BP, category: 'hotels', categoryLabel: 'Prepaid Hotels via Amex Travel', multiplier: 5 },
    { id: 'earn-amex-bp-other', cardId: CARD_IDS.AMEX_BP, category: 'other', categoryLabel: 'Everything Else (1.5x on $5K+)', multiplier: 1 },

    // Amex Blue Cash Preferred
    { id: 'earn-bcp-groceries', cardId: CARD_IDS.AMEX_BCP, category: 'groceries', categoryLabel: 'U.S. Supermarkets (6%)', multiplier: 6, capAmount: 6000, capPeriod: 'annual' },
    { id: 'earn-bcp-streaming', cardId: CARD_IDS.AMEX_BCP, category: 'streaming', categoryLabel: 'Select U.S. Streaming (6%)', multiplier: 6 },
    { id: 'earn-bcp-transit', cardId: CARD_IDS.AMEX_BCP, category: 'transit', categoryLabel: 'Transit (3%)', multiplier: 3 },
    { id: 'earn-bcp-gas', cardId: CARD_IDS.AMEX_BCP, category: 'gas', categoryLabel: 'U.S. Gas Stations (3%)', multiplier: 3 },
    { id: 'earn-bcp-other', cardId: CARD_IDS.AMEX_BCP, category: 'other', categoryLabel: 'Everything Else (1%)', multiplier: 1 },

    // Amex Blue Cash Everyday
    { id: 'earn-bce-groceries', cardId: CARD_IDS.AMEX_BCE, category: 'groceries', categoryLabel: 'U.S. Supermarkets (3%)', multiplier: 3, capAmount: 6000, capPeriod: 'annual' },
    { id: 'earn-bce-online', cardId: CARD_IDS.AMEX_BCE, category: 'online_shopping', categoryLabel: 'U.S. Online Retail (3%)', multiplier: 3, capAmount: 6000, capPeriod: 'annual' },
    { id: 'earn-bce-gas', cardId: CARD_IDS.AMEX_BCE, category: 'gas', categoryLabel: 'U.S. Gas Stations (3%)', multiplier: 3, capAmount: 6000, capPeriod: 'annual' },
    { id: 'earn-bce-other', cardId: CARD_IDS.AMEX_BCE, category: 'other', categoryLabel: 'Everything Else (1%)', multiplier: 1 },

    // Delta Cards
    { id: 'earn-dgold-airfare', cardId: CARD_IDS.DELTA_GOLD, category: 'airfare', categoryLabel: 'Delta Purchases', multiplier: 2 },
    { id: 'earn-dgold-dining', cardId: CARD_IDS.DELTA_GOLD, category: 'dining', categoryLabel: 'Restaurants', multiplier: 2 },
    { id: 'earn-dgold-groceries', cardId: CARD_IDS.DELTA_GOLD, category: 'groceries', categoryLabel: 'U.S. Supermarkets', multiplier: 2 },
    { id: 'earn-dgold-other', cardId: CARD_IDS.DELTA_GOLD, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-dplat-airfare', cardId: CARD_IDS.DELTA_PLAT, category: 'airfare', categoryLabel: 'Delta Purchases', multiplier: 3 },
    { id: 'earn-dplat-hotels', cardId: CARD_IDS.DELTA_PLAT, category: 'hotels', categoryLabel: 'Hotels Direct', multiplier: 3 },
    { id: 'earn-dplat-dining', cardId: CARD_IDS.DELTA_PLAT, category: 'dining', categoryLabel: 'Restaurants', multiplier: 2 },
    { id: 'earn-dplat-groceries', cardId: CARD_IDS.DELTA_PLAT, category: 'groceries', categoryLabel: 'U.S. Supermarkets', multiplier: 2 },
    { id: 'earn-dplat-other', cardId: CARD_IDS.DELTA_PLAT, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-dres-airfare', cardId: CARD_IDS.DELTA_RESERVE, category: 'airfare', categoryLabel: 'Delta Purchases', multiplier: 3 },
    { id: 'earn-dres-other', cardId: CARD_IDS.DELTA_RESERVE, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // Hilton & Marriott Amex
    { id: 'earn-hsurp-hotels', cardId: CARD_IDS.HILTON_SURPASS, category: 'hotels', categoryLabel: 'Hilton Hotels & Resorts', multiplier: 12 },
    { id: 'earn-hsurp-dining', cardId: CARD_IDS.HILTON_SURPASS, category: 'dining', categoryLabel: 'U.S. Restaurants', multiplier: 6 },
    { id: 'earn-hsurp-groceries', cardId: CARD_IDS.HILTON_SURPASS, category: 'groceries', categoryLabel: 'U.S. Supermarkets', multiplier: 6 },
    { id: 'earn-hsurp-gas', cardId: CARD_IDS.HILTON_SURPASS, category: 'gas', categoryLabel: 'U.S. Gas Stations', multiplier: 6 },
    { id: 'earn-hsurp-online', cardId: CARD_IDS.HILTON_SURPASS, category: 'online_shopping', categoryLabel: 'U.S. Online Retail', multiplier: 4 },
    { id: 'earn-hsurp-other', cardId: CARD_IDS.HILTON_SURPASS, category: 'other', categoryLabel: 'Everything Else', multiplier: 3 },

    { id: 'earn-hasp-hotels', cardId: CARD_IDS.HILTON_ASPIRE, category: 'hotels', categoryLabel: 'Hilton Hotels & Resorts', multiplier: 14 },
    { id: 'earn-hasp-airfare', cardId: CARD_IDS.HILTON_ASPIRE, category: 'airfare', categoryLabel: 'Flights Direct / Amex Travel', multiplier: 7 },
    { id: 'earn-hasp-dining', cardId: CARD_IDS.HILTON_ASPIRE, category: 'dining', categoryLabel: 'U.S. Restaurants', multiplier: 7 },
    { id: 'earn-hasp-other', cardId: CARD_IDS.HILTON_ASPIRE, category: 'other', categoryLabel: 'Everything Else', multiplier: 3 },

    { id: 'earn-mbril-hotels', cardId: CARD_IDS.MARRIOTT_BRILLIANT, category: 'hotels', categoryLabel: 'Marriott Bonvoy Hotels', multiplier: 6 },
    { id: 'earn-mbril-dining', cardId: CARD_IDS.MARRIOTT_BRILLIANT, category: 'dining', categoryLabel: 'Restaurants Worldwide', multiplier: 3 },
    { id: 'earn-mbril-airfare', cardId: CARD_IDS.MARRIOTT_BRILLIANT, category: 'airfare', categoryLabel: 'Flights Direct', multiplier: 3 },
    { id: 'earn-mbril-other', cardId: CARD_IDS.MARRIOTT_BRILLIANT, category: 'other', categoryLabel: 'Everything Else', multiplier: 2 },

    // Citi
    { id: 'earn-citi-premier-airfare', cardId: CARD_IDS.CITI_PREMIER, category: 'airfare', categoryLabel: 'Airfare', multiplier: 3 },
    { id: 'earn-citi-premier-hotels', cardId: CARD_IDS.CITI_PREMIER, category: 'hotels', categoryLabel: 'Hotels', multiplier: 3 },
    { id: 'earn-citi-premier-dining', cardId: CARD_IDS.CITI_PREMIER, category: 'dining', categoryLabel: 'Restaurants', multiplier: 3 },
    { id: 'earn-citi-premier-groceries', cardId: CARD_IDS.CITI_PREMIER, category: 'groceries', categoryLabel: 'Supermarkets', multiplier: 3 },
    { id: 'earn-citi-premier-gas', cardId: CARD_IDS.CITI_PREMIER, category: 'gas', categoryLabel: 'Gas Stations', multiplier: 3 },
    { id: 'earn-citi-premier-other', cardId: CARD_IDS.CITI_PREMIER, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-citi-dc-all', cardId: CARD_IDS.CITI_DC, category: 'other', categoryLabel: 'Everything (1% buy + 1% pay)', multiplier: 2 },

    { id: 'earn-citi-cc-top', cardId: CARD_IDS.CITI_CC, category: 'other', categoryLabel: 'Top Eligible Spend Category', multiplier: 5, capAmount: 500, capPeriod: 'monthly' },
    { id: 'earn-citi-cc-other', cardId: CARD_IDS.CITI_CC, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-citi-rp-groceries', cardId: CARD_IDS.CITI_REWARDS_PLUS, category: 'groceries', categoryLabel: 'Supermarkets (up to $6K/yr)', multiplier: 2, capAmount: 6000, capPeriod: 'annual' },
    { id: 'earn-citi-rp-gas', cardId: CARD_IDS.CITI_REWARDS_PLUS, category: 'gas', categoryLabel: 'Gas Stations (up to $6K/yr)', multiplier: 2, capAmount: 6000, capPeriod: 'annual' },
    { id: 'earn-citi-rp-other', cardId: CARD_IDS.CITI_REWARDS_PLUS, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-citi-aaplat-airfare', cardId: CARD_IDS.CITI_AA_PLAT, category: 'airfare', categoryLabel: 'American Airlines Purchases', multiplier: 2 },
    { id: 'earn-citi-aaplat-dining', cardId: CARD_IDS.CITI_AA_PLAT, category: 'dining', categoryLabel: 'Restaurants', multiplier: 2 },
    { id: 'earn-citi-aaplat-gas', cardId: CARD_IDS.CITI_AA_PLAT, category: 'gas', categoryLabel: 'Gas Stations', multiplier: 2 },
    { id: 'earn-citi-aaplat-other', cardId: CARD_IDS.CITI_AA_PLAT, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-citi-aaexec-airfare', cardId: CARD_IDS.CITI_AA_EXEC, category: 'airfare', categoryLabel: 'American Airlines Purchases', multiplier: 4 },
    { id: 'earn-citi-aaexec-other', cardId: CARD_IDS.CITI_AA_EXEC, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // Capital One
    { id: 'earn-cap1-vx-hotels', cardId: CARD_IDS.CAP1_VX, category: 'hotels', categoryLabel: 'Hotels/Cars via Portal', multiplier: 10 },
    { id: 'earn-cap1-vx-airfare', cardId: CARD_IDS.CAP1_VX, category: 'airfare', categoryLabel: 'Flights via Portal', multiplier: 5 },
    { id: 'earn-cap1-vx-other', cardId: CARD_IDS.CAP1_VX, category: 'other', categoryLabel: 'Everything Else', multiplier: 2 },

    { id: 'earn-cap1-vxb-hotels', cardId: CARD_IDS.CAP1_VX_BIZ, category: 'hotels', categoryLabel: 'Hotels/Cars via Portal', multiplier: 10 },
    { id: 'earn-cap1-vxb-airfare', cardId: CARD_IDS.CAP1_VX_BIZ, category: 'airfare', categoryLabel: 'Flights via Portal', multiplier: 5 },
    { id: 'earn-cap1-vxb-other', cardId: CARD_IDS.CAP1_VX_BIZ, category: 'other', categoryLabel: 'Everything Else', multiplier: 2 },

    { id: 'earn-cap1-v-hotels', cardId: CARD_IDS.CAP1_V, category: 'hotels', categoryLabel: 'Hotels/Cars via Portal', multiplier: 5 },
    { id: 'earn-cap1-v-other', cardId: CARD_IDS.CAP1_V, category: 'other', categoryLabel: 'Everything Else', multiplier: 2 },

    { id: 'earn-cap1-v1-hotels', cardId: CARD_IDS.CAP1_V_ONE, category: 'hotels', categoryLabel: 'Hotels/Cars via Portal', multiplier: 5 },
    { id: 'earn-cap1-v1-other', cardId: CARD_IDS.CAP1_V_ONE, category: 'other', categoryLabel: 'Everything Else', multiplier: 1.25 },

    { id: 'earn-cap1-savor-dining', cardId: CARD_IDS.CAP1_SAVOR, category: 'dining', categoryLabel: 'Dining', multiplier: 4 },
    { id: 'earn-cap1-savor-entertainment', cardId: CARD_IDS.CAP1_SAVOR, category: 'other', categoryLabel: 'Entertainment', multiplier: 4 },
    { id: 'earn-cap1-savor-groceries', cardId: CARD_IDS.CAP1_SAVOR, category: 'groceries', categoryLabel: 'Groceries', multiplier: 3 },
    { id: 'earn-cap1-savor-streaming', cardId: CARD_IDS.CAP1_SAVOR, category: 'streaming', categoryLabel: 'Streaming', multiplier: 3 },
    { id: 'earn-cap1-savor-other', cardId: CARD_IDS.CAP1_SAVOR, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-cap1-qs-all', cardId: CARD_IDS.CAP1_QUICKSILVER, category: 'other', categoryLabel: 'All Purchases (1.5%)', multiplier: 1.5 },

    // Bilt
    { id: 'earn-bilt-dining', cardId: CARD_IDS.BILT, category: 'dining', categoryLabel: 'Dining', multiplier: 3 },
    { id: 'earn-bilt-travel', cardId: CARD_IDS.BILT, category: 'travel', categoryLabel: 'Travel', multiplier: 2 },
    { id: 'earn-bilt-rent', cardId: CARD_IDS.BILT, category: 'rent', categoryLabel: 'Rent', multiplier: 1, capAmount: 100000, capPeriod: 'annual' },
    { id: 'earn-bilt-other', cardId: CARD_IDS.BILT, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // U.S. Bank
    { id: 'earn-usbar-travel', cardId: CARD_IDS.USB_ALTITUDE_RESERVE, category: 'travel', categoryLabel: 'Travel & Mobile Wallet (Apple/Google Pay)', multiplier: 3 },
    { id: 'earn-usbar-hotels', cardId: CARD_IDS.USB_ALTITUDE_RESERVE, category: 'hotels', categoryLabel: 'Prepaid Hotels/Cars via Portal', multiplier: 5 },
    { id: 'earn-usbar-other', cardId: CARD_IDS.USB_ALTITUDE_RESERVE, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-usbac-travel', cardId: CARD_IDS.USB_ALTITUDE_CONNECT, category: 'travel', categoryLabel: 'Travel', multiplier: 4 },
    { id: 'earn-usbac-gas', cardId: CARD_IDS.USB_ALTITUDE_CONNECT, category: 'gas', categoryLabel: 'Gas & EV Charging', multiplier: 4, capAmount: 1000, capPeriod: 'quarterly' },
    { id: 'earn-usbac-dining', cardId: CARD_IDS.USB_ALTITUDE_CONNECT, category: 'dining', categoryLabel: 'Dining', multiplier: 2 },
    { id: 'earn-usbac-groceries', cardId: CARD_IDS.USB_ALTITUDE_CONNECT, category: 'groceries', categoryLabel: 'Grocery Stores', multiplier: 2 },
    { id: 'earn-usbac-streaming', cardId: CARD_IDS.USB_ALTITUDE_CONNECT, category: 'streaming', categoryLabel: 'Streaming', multiplier: 2 },
    { id: 'earn-usbac-other', cardId: CARD_IDS.USB_ALTITUDE_CONNECT, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-usbag-dining', cardId: CARD_IDS.USB_ALTITUDE_GO, category: 'dining', categoryLabel: 'Dining', multiplier: 4 },
    { id: 'earn-usbag-groceries', cardId: CARD_IDS.USB_ALTITUDE_GO, category: 'groceries', categoryLabel: 'Grocery Stores', multiplier: 2 },
    { id: 'earn-usbag-gas', cardId: CARD_IDS.USB_ALTITUDE_GO, category: 'gas', categoryLabel: 'Gas Stations', multiplier: 2 },
    { id: 'earn-usbag-streaming', cardId: CARD_IDS.USB_ALTITUDE_GO, category: 'streaming', categoryLabel: 'Streaming', multiplier: 2 },
    { id: 'earn-usbag-other', cardId: CARD_IDS.USB_ALTITUDE_GO, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-usbcash-home', cardId: CARD_IDS.USB_CASH_PLUS, category: 'home_improvement', categoryLabel: '2 Chosen Categories (e.g. Utilities/Home)', multiplier: 5, capAmount: 2000, capPeriod: 'quarterly' },
    { id: 'earn-usbcash-groceries', cardId: CARD_IDS.USB_CASH_PLUS, category: 'groceries', categoryLabel: '1 Chosen 2% Category (Groceries/Gas/Dining)', multiplier: 2 },
    { id: 'earn-usbcash-other', cardId: CARD_IDS.USB_CASH_PLUS, category: 'other', categoryLabel: 'Everything Else (1%)', multiplier: 1 },

    // Wells Fargo
    { id: 'earn-wfaj-hotels', cardId: CARD_IDS.WF_AUTOGRAPH_JOURNEY, category: 'hotels', categoryLabel: 'Hotels', multiplier: 5 },
    { id: 'earn-wfaj-airfare', cardId: CARD_IDS.WF_AUTOGRAPH_JOURNEY, category: 'airfare', categoryLabel: 'Airlines', multiplier: 4 },
    { id: 'earn-wfaj-travel', cardId: CARD_IDS.WF_AUTOGRAPH_JOURNEY, category: 'travel', categoryLabel: 'Other Travel', multiplier: 3 },
    { id: 'earn-wfaj-dining', cardId: CARD_IDS.WF_AUTOGRAPH_JOURNEY, category: 'dining', categoryLabel: 'Restaurants', multiplier: 3 },
    { id: 'earn-wfaj-other', cardId: CARD_IDS.WF_AUTOGRAPH_JOURNEY, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-wfa-dining', cardId: CARD_IDS.WF_AUTOGRAPH, category: 'dining', categoryLabel: 'Restaurants', multiplier: 3 },
    { id: 'earn-wfa-travel', cardId: CARD_IDS.WF_AUTOGRAPH, category: 'travel', categoryLabel: 'Travel', multiplier: 3 },
    { id: 'earn-wfa-gas', cardId: CARD_IDS.WF_AUTOGRAPH, category: 'gas', categoryLabel: 'Gas Stations', multiplier: 3 },
    { id: 'earn-wfa-transit', cardId: CARD_IDS.WF_AUTOGRAPH, category: 'transit', categoryLabel: 'Transit', multiplier: 3 },
    { id: 'earn-wfa-streaming', cardId: CARD_IDS.WF_AUTOGRAPH, category: 'streaming', categoryLabel: 'Popular Streaming', multiplier: 3 },
    { id: 'earn-wfa-other', cardId: CARD_IDS.WF_AUTOGRAPH, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-wfac-all', cardId: CARD_IDS.WF_ACTIVE_CASH, category: 'other', categoryLabel: 'All Purchases (2%)', multiplier: 2 },

    { id: 'earn-wfatt-selfcare', cardId: CARD_IDS.WF_ATTUNE, category: 'other', categoryLabel: 'Self-Care, Fitness, Entertainment & Transit', multiplier: 4 },
    { id: 'earn-wfatt-transit', cardId: CARD_IDS.WF_ATTUNE, category: 'transit', categoryLabel: 'Select Transit & EV Charging', multiplier: 4 },
    { id: 'earn-wfatt-other', cardId: CARD_IDS.WF_ATTUNE, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    // Bank of America & Barclays
    { id: 'earn-boaal-airfare', cardId: CARD_IDS.BOA_ALASKA, category: 'airfare', categoryLabel: 'Alaska Airlines Purchases', multiplier: 3 },
    { id: 'earn-boaal-gas', cardId: CARD_IDS.BOA_ALASKA, category: 'gas', categoryLabel: 'Gas & EV Charging', multiplier: 2 },
    { id: 'earn-boaal-transit', cardId: CARD_IDS.BOA_ALASKA, category: 'transit', categoryLabel: 'Local Transit & Rideshare', multiplier: 2 },
    { id: 'earn-boaal-streaming', cardId: CARD_IDS.BOA_ALASKA, category: 'streaming', categoryLabel: 'Select Streaming', multiplier: 2 },
    { id: 'earn-boaal-other', cardId: CARD_IDS.BOA_ALASKA, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },

    { id: 'earn-boaccr-online', cardId: CARD_IDS.BOA_CCR, category: 'online_shopping', categoryLabel: '3% Choice Category (Online Shopping / Dining / Gas / Travel)', multiplier: 3, capAmount: 2500, capPeriod: 'quarterly' },
    { id: 'earn-boaccr-groceries', cardId: CARD_IDS.BOA_CCR, category: 'groceries', categoryLabel: 'Grocery Stores & Wholesale Clubs (2%)', multiplier: 2, capAmount: 2500, capPeriod: 'quarterly' },
    { id: 'earn-boaccr-other', cardId: CARD_IDS.BOA_CCR, category: 'other', categoryLabel: 'Everything Else (1%)', multiplier: 1 },

    { id: 'earn-boapr-travel', cardId: CARD_IDS.BOA_PREMIUM, category: 'travel', categoryLabel: 'Travel', multiplier: 2 },
    { id: 'earn-boapr-dining', cardId: CARD_IDS.BOA_PREMIUM, category: 'dining', categoryLabel: 'Dining', multiplier: 2 },
    { id: 'earn-boapr-other', cardId: CARD_IDS.BOA_PREMIUM, category: 'other', categoryLabel: 'Everything Else', multiplier: 1.5 },

    { id: 'earn-barcaa-airfare', cardId: CARD_IDS.BARCLAYS_AA_RED, category: 'airfare', categoryLabel: 'American Airlines Purchases', multiplier: 2 },
    { id: 'earn-barcaa-other', cardId: CARD_IDS.BARCLAYS_AA_RED, category: 'other', categoryLabel: 'Everything Else', multiplier: 1 },
  ];
}

function makeBenefit(
  id: string,
  cardId: string,
  name: string,
  description: string,
  type: Benefit['type'],
  annualValue: number,
  resetPeriod: BenefitResetPeriod
): Benefit {
  return {
    id,
    cardId,
    name,
    description,
    type,
    annualValue,
    usedValue: 0,
    resetPeriod,
    resetDate: getNextResetDate(resetPeriod),
  };
}

// ─── Benefits ────────────────────────────────────────────────────────────────
export function getDefaultBenefits(): Benefit[] {
  return [
    // Chase Sapphire Preferred
    makeBenefit('benefit-csp-hotel-credit', CARD_IDS.CSP, '$100 Chase Travel Hotel Credit', '$100 annual statement credit on hotel stays booked through Chase Travel', 'credit', 100, 'cardmember_year'),
    makeBenefit('benefit-csp-doordash-credit', CARD_IDS.CSP, '$120 DoorDash Grocery/Retail Credit', 'Up to $10/month promo credit on eligible non-restaurant DoorDash orders', 'credit', 120, 'monthly'),
    makeBenefit('benefit-csp-global-entry', CARD_IDS.CSP, 'Global Entry / TSA PreCheck / NEXUS Credit', 'Up to $120 statement credit every 4 years', 'credit', 30, 'cardmember_year'),
    makeBenefit('benefit-csp-apple-tv', CARD_IDS.CSP, 'Complimentary Apple TV (1 Year)', 'Complimentary 1-year Apple TV subscription (activate by Dec 31, 2026)', 'perk', 180, 'annual'),
    makeBenefit('benefit-csp-dashpass', CARD_IDS.CSP, 'DoorDash DashPass', 'Complimentary DoorDash DashPass membership', 'perk', 120, 'annual'),
    makeBenefit('benefit-csp-trip-cancel', CARD_IDS.CSP, 'Trip Cancellation & Emergency Evacuation', 'Up to $10,000/person trip cancellation & $100,000 emergency evacuation coverage', 'insurance', 0, 'annual'),
    makeBenefit('benefit-csp-rental-car', CARD_IDS.CSP, 'Primary Rental Car Insurance', 'Primary coverage for theft and collision damage when renting a car', 'insurance', 0, 'annual'),

    // Chase Sapphire Reserve
    makeBenefit('benefit-csr-travel-credit', CARD_IDS.CSR, '$300 Annual Travel Credit', '$300 annual statement credit for travel purchases', 'credit', 300, 'cardmember_year'),
    makeBenefit('benefit-csr-priority-pass', CARD_IDS.CSR, 'Priority Pass Lounge Access', 'Unlimited Priority Pass Select & Chase Sapphire Lounge visits', 'access', 429, 'annual'),
    makeBenefit('benefit-csr-global-entry', CARD_IDS.CSR, 'Global Entry/TSA PreCheck Credit', 'Up to $120 credit for Global Entry, TSA PreCheck, or NEXUS every 4 years', 'credit', 30, 'cardmember_year'),
    makeBenefit('benefit-csr-dashpass', CARD_IDS.CSR, 'DoorDash DashPass & $5 Monthly Credit', 'Complimentary DashPass and monthly restaurant/retail credits', 'perk', 96, 'monthly'),
    makeBenefit('benefit-csr-rental-car', CARD_IDS.CSR, 'Primary Rental Car Insurance', 'Primary coverage for theft and collision damage', 'insurance', 0, 'annual'),

    // Chase Co-Branded & Ink
    makeBenefit('benefit-cip-cell', CARD_IDS.CIP, 'Cell Phone Protection', 'Up to $1,000 per claim against damage or theft when paying phone bill', 'insurance', 0, 'annual'),
    makeBenefit('benefit-uexp-hotels', CARD_IDS.UNITED_EXPLORER, '$100 United Hotels Credit', 'Up to $50 back on 1st and 2nd prepaid United Hotels stays each anniversary year', 'credit', 100, 'cardmember_year'),
    makeBenefit('benefit-uexp-instacart', CARD_IDS.UNITED_EXPLORER, '$120 Instacart+ Credit', 'Up to $10/month statement credit plus 3-month complimentary Instacart+ trial', 'credit', 120, 'monthly'),
    makeBenefit('benefit-uexp-jsx', CARD_IDS.UNITED_EXPLORER, '$100 JSX Flight Credit', 'Up to $100 annual statement credit on bookings directly with JSX', 'credit', 100, 'cardmember_year'),
    makeBenefit('benefit-uexp-rideshare', CARD_IDS.UNITED_EXPLORER, '$60 Rideshare Credit', 'Up to $5/month in statement credits on rideshare purchases (enrollment required)', 'credit', 60, 'monthly'),
    makeBenefit('benefit-uexp-avis', CARD_IDS.UNITED_EXPLORER, '$50 Avis/Budget Rental Credit', 'Up to $50 annual statement credit on car rentals via cars.united.com', 'credit', 50, 'cardmember_year'),
    makeBenefit('benefit-uexp-ge', CARD_IDS.UNITED_EXPLORER, 'Global Entry / TSA PreCheck / NEXUS Credit', 'Up to $120 statement credit every 4 years', 'credit', 30, 'cardmember_year'),
    makeBenefit('benefit-uexp-club', CARD_IDS.UNITED_EXPLORER, '2 United Club One-Time Passes', 'Two annual one-time passes to United Club airport lounges', 'access', 118, 'cardmember_year'),
    makeBenefit('benefit-uexp-bag', CARD_IDS.UNITED_EXPLORER, 'Free First Checked Bag', 'First checked bag free for cardholder and 1 companion on United', 'perk', 80, 'annual'),
    makeBenefit('benefit-uexp-boarding', CARD_IDS.UNITED_EXPLORER, 'Group 2 Priority Boarding', 'Priority Group 2 boarding for cardholder and companions on same reservation', 'perk', 0, 'annual'),
    makeBenefit('benefit-uexp-milestone', CARD_IDS.UNITED_EXPLORER, '$100 Travel Credit ($10K Spend Milestone)', '$100 United travel credit after $10,000 calendar-year spend (+ 10K mile discount at $20K)', 'perk', 0, 'calendar_year'),
    makeBenefit('benefit-uexp-pqp', CARD_IDS.UNITED_EXPLORER, 'Premier Qualifying Points (PQP)', 'Earn 1 PQP per $20 spent, up to 1,000 PQPs per calendar year', 'perk', 0, 'calendar_year'),
    makeBenefit('benefit-uquest-credit', CARD_IDS.UNITED_QUEST, '$125 United Purchase Credit', 'Up to $125 in statement credits for United purchases each cardmember year', 'credit', 125, 'cardmember_year'),
    makeBenefit('benefit-uquest-award', CARD_IDS.UNITED_QUEST, '10,000-Mile Award Flight Credits', 'Up to two 5,000-mile award flight credits back per year', 'perk', 130, 'cardmember_year'),
    makeBenefit('benefit-uclub-membership', CARD_IDS.UNITED_CLUB, 'United Club Membership', 'Full United Club airport lounge membership (worth $650+)', 'access', 650, 'cardmember_year'),
    makeBenefit('benefit-hyatt-fna', CARD_IDS.HYATT, 'Category 1-4 Free Night Award', 'One annual free night award at any Category 1-4 World of Hyatt property', 'perk', 200, 'cardmember_year'),
    makeBenefit('benefit-hyattbiz-credit', CARD_IDS.HYATT_BIZ, '$100 Hyatt Credit', '$50 statement credit twice per anniversary year on Hyatt stays', 'credit', 100, 'semi_annual'),
    makeBenefit('benefit-ihg-fna', CARD_IDS.IHG_PREMIER, 'Annual Free Night Award (40K pts)', 'One free night award up to 40,000 points each anniversary year', 'perk', 200, 'cardmember_year'),
    makeBenefit('benefit-ihg-united', CARD_IDS.IHG_PREMIER, '$50 United TravelBank Cash', '$25 semiannually deposited into United TravelBank', 'credit', 50, 'semi_annual'),
    makeBenefit('benefit-sw-credit', CARD_IDS.SW_PRIORITY, '$75 Southwest Travel Credit', '$75 annual credit toward Southwest Airlines purchases', 'credit', 75, 'cardmember_year'),
    makeBenefit('benefit-sw-anniv', CARD_IDS.SW_PRIORITY, '7,500 Anniversary Points', '7,500 Rapid Rewards bonus points each cardmember anniversary', 'perk', 100, 'cardmember_year'),
    makeBenefit('benefit-mbound-fna', CARD_IDS.MARRIOTT_BOUNDLESS, '35K Free Night Award', 'Annual Free Night Award worth up to 35,000 Marriott Bonvoy points', 'perk', 200, 'cardmember_year'),

    // Amex Gold
    makeBenefit('benefit-amex-gold-dining-credit', CARD_IDS.AMEX_GOLD, '$120 Dining Credit', '$10/month credit at Grubhub, The Cheesecake Factory, Goldbelly, Wine.com, and Five Guys', 'credit', 120, 'monthly'),
    makeBenefit('benefit-amex-gold-uber', CARD_IDS.AMEX_GOLD, '$120 Uber Cash', '$10/month in Uber Cash for Uber Eats orders or Uber rides in the US', 'credit', 120, 'monthly'),
    makeBenefit('benefit-amex-gold-resy', CARD_IDS.AMEX_GOLD, '$100 Resy Credit', '$50 semiannual credit at US Resy restaurants', 'credit', 100, 'semi_annual'),
    makeBenefit('benefit-amex-gold-dunkin', CARD_IDS.AMEX_GOLD, '$84 Dunkin\' Credit', '$7/month statement credit at Dunkin\' locations in the US', 'credit', 84, 'monthly'),

    // Amex Platinum
    makeBenefit('benefit-amex-plat-airline-fee', CARD_IDS.AMEX_PLAT, '$200 Airline Fee Credit', '$200 annual credit for incidental fees on one selected qualifying airline', 'credit', 200, 'calendar_year'),
    makeBenefit('benefit-amex-plat-hotel-credit', CARD_IDS.AMEX_PLAT, '$200 Hotel Credit', '$200 annual credit for prepaid Fine Hotels + Resorts or The Hotel Collection bookings', 'credit', 200, 'calendar_year'),
    makeBenefit('benefit-amex-plat-uber', CARD_IDS.AMEX_PLAT, '$200 Uber Cash', '$15/month in Uber Cash ($35 in December) for Uber rides or Uber Eats', 'credit', 200, 'monthly'),
    makeBenefit('benefit-amex-plat-walmart', CARD_IDS.AMEX_PLAT, '$155 Walmart+ Credit', 'Monthly statement credit covering a Walmart+ membership', 'credit', 155, 'monthly'),
    makeBenefit('benefit-amex-plat-digital', CARD_IDS.AMEX_PLAT, '$240 Digital Entertainment Credit', '$20/month credit for Disney+, Hulu, ESPN+, NYT, WSJ, Peacock', 'credit', 240, 'monthly'),
    makeBenefit('benefit-amex-plat-saks', CARD_IDS.AMEX_PLAT, '$100 Saks Credit', '$50 semiannual credit for purchases at Saks Fifth Avenue (Jan-Jun / Jul-Dec)', 'credit', 100, 'semi_annual'),
    makeBenefit('benefit-amex-plat-clear', CARD_IDS.AMEX_PLAT, '$199 CLEAR Plus Credit', 'Up to $199 annual credit for CLEAR Plus membership', 'credit', 199, 'calendar_year'),
    makeBenefit('benefit-amex-plat-centurion', CARD_IDS.AMEX_PLAT, 'Centurion & Priority Pass Lounges', 'Access to Amex Centurion Lounges, Delta Sky Club, and Priority Pass', 'access', 500, 'annual'),

    // Amex Green
    makeBenefit('benefit-amex-green-clear', CARD_IDS.AMEX_GREEN, '$199 CLEAR Plus Credit', 'Up to $199 annual credit toward a CLEAR Plus membership', 'credit', 199, 'calendar_year'),

    // Amex Business Gold & Platinum
    makeBenefit('benefit-amex-bg-credit', CARD_IDS.AMEX_BG, '$240 Flexible Business Credit', '$20/month credit at FedEx, Grubhub, and Office Supply Stores', 'credit', 240, 'monthly'),
    makeBenefit('benefit-amex-bg-walmart', CARD_IDS.AMEX_BG, '$155 Walmart+ Credit', 'Monthly credit for Walmart+ membership', 'credit', 155, 'monthly'),
    makeBenefit('benefit-amex-bp-dell', CARD_IDS.AMEX_BP, '$400 Dell Credit', '$200 semiannual statement credit for US Dell purchases', 'credit', 400, 'semi_annual'),
    makeBenefit('benefit-amex-bp-airline', CARD_IDS.AMEX_BP, '$200 Airline Fee Credit', '$200 annual credit for airline incidental fees', 'credit', 200, 'calendar_year'),
    makeBenefit('benefit-amex-bp-wireless', CARD_IDS.AMEX_BP, '$120 Wireless Credit', '$10/month statement credit for US wireless phone service', 'credit', 120, 'monthly'),
    makeBenefit('benefit-amex-bp-clear', CARD_IDS.AMEX_BP, '$199 CLEAR Plus Credit', 'Up to $199 annual credit for CLEAR Plus', 'credit', 199, 'calendar_year'),

    // Amex Blue Cash & Co-Branded
    makeBenefit('benefit-bcp-disney', CARD_IDS.AMEX_BCP, '$84 Disney Bundle Credit', '$7/month statement credit on eligible Disney Bundle subscriptions', 'credit', 84, 'monthly'),
    makeBenefit('benefit-dgold-flight', CARD_IDS.DELTA_GOLD, '$200 Delta Flight Credit', 'Earned after spending $10,000 in a calendar year', 'credit', 200, 'calendar_year'),
    makeBenefit('benefit-dgold-stays', CARD_IDS.DELTA_GOLD, '$100 Delta Stays Credit', '$100 annual credit for prepaid hotel stays booked through Delta Stays', 'credit', 100, 'calendar_year'),
    makeBenefit('benefit-dplat-stays', CARD_IDS.DELTA_PLAT, '$150 Delta Stays Credit', '$150 annual credit for prepaid hotel/vacation rental stays via Delta Stays', 'credit', 150, 'calendar_year'),
    makeBenefit('benefit-dplat-rideshare', CARD_IDS.DELTA_PLAT, '$120 Rideshare Credit', 'Up to $10/month in US rideshare statement credits (enrollment required)', 'credit', 120, 'monthly'),
    makeBenefit('benefit-dplat-resy', CARD_IDS.DELTA_PLAT, '$120 Resy Credit', 'Up to $10/month in US Resy restaurant statement credits (enrollment required)', 'credit', 120, 'monthly'),
    makeBenefit('benefit-dplat-ge', CARD_IDS.DELTA_PLAT, 'Global Entry / TSA PreCheck Credit', 'Up to $120 statement credit every 4 years', 'credit', 30, 'cardmember_year'),
    makeBenefit('benefit-dplat-companion', CARD_IDS.DELTA_PLAT, 'Annual Main Cabin Companion Certificate', 'Round-trip Main Cabin domestic/Caribbean/Mexico/Central America companion ticket each renewal', 'perk', 300, 'cardmember_year'),
    makeBenefit('benefit-dplat-takeoff15', CARD_IDS.DELTA_PLAT, 'TakeOff 15 Award Discount', '15% discount on Delta SkyMiles award flights booked on delta.com or Fly Delta app', 'perk', 0, 'annual'),
    makeBenefit('benefit-dplat-bag', CARD_IDS.DELTA_PLAT, 'First Checked Bag Free & Zone 1 Boarding', 'Free first checked bag for up to 8 companions plus Zone 1 priority boarding', 'perk', 70, 'annual'),
    makeBenefit('benefit-dplat-mqd', CARD_IDS.DELTA_PLAT, '$2,500 MQD Headstart & MQD Boost', 'Automatic $2,500 MQDs each Medallion qualification year plus $1 MQD per $20 spent', 'perk', 0, 'calendar_year'),
    makeBenefit('benefit-dres-stays', CARD_IDS.DELTA_RESERVE, '$200 Delta Stays Credit', '$200 annual credit for prepaid Delta Stays bookings', 'credit', 200, 'calendar_year'),
    makeBenefit('benefit-dres-resy', CARD_IDS.DELTA_RESERVE, '$240 Resy Credit', 'Up to $20/month in US Resy restaurant credits', 'credit', 240, 'monthly'),
    makeBenefit('benefit-dres-rideshare', CARD_IDS.DELTA_RESERVE, '$120 Rideshare Credit', 'Up to $10/month in US rideshare credits', 'credit', 120, 'monthly'),
    makeBenefit('benefit-hsurp-credit', CARD_IDS.HILTON_SURPASS, '$200 Hilton Credit', 'Up to $50/quarter in statement credits for eligible Hilton portfolio purchases', 'credit', 200, 'quarterly'),
    makeBenefit('benefit-hsurp-gold', CARD_IDS.HILTON_SURPASS, 'Complimentary Hilton Honors Gold Status', 'Automatic Gold elite status: 80% bonus points, room upgrades, and daily F&B credit', 'perk', 0, 'annual'),
    makeBenefit('benefit-hsurp-fna', CARD_IDS.HILTON_SURPASS, 'Free Night Reward ($15K Spend)', 'Earn a Hilton Free Night Reward after spending $15,000 in a calendar year', 'perk', 0, 'calendar_year'),
    makeBenefit('benefit-hsurp-national', CARD_IDS.HILTON_SURPASS, 'National Car Rental Emerald Club Executive', 'Complimentary Emerald Club Executive status (enrollment required)', 'perk', 0, 'annual'),
    makeBenefit('benefit-hsurp-insurance', CARD_IDS.HILTON_SURPASS, 'Rental Car, Baggage & Purchase Protection', 'Secondary car rental loss/damage insurance, baggage insurance, and extended warranty', 'insurance', 0, 'annual'),
    makeBenefit('benefit-hasp-resort', CARD_IDS.HILTON_ASPIRE, '$400 Hilton Resort Credit', 'Up to $200 semiannually at participating Hilton Resorts', 'credit', 400, 'semi_annual'),
    makeBenefit('benefit-hasp-airline', CARD_IDS.HILTON_ASPIRE, '$200 Flight Credit', 'Up to $50/quarter for eligible flight purchases', 'credit', 200, 'quarterly'),
    makeBenefit('benefit-hasp-fna', CARD_IDS.HILTON_ASPIRE, 'Uncapped Free Night Reward', 'Annual Hilton Free Night Reward valid at nearly any Hilton property', 'perk', 500, 'cardmember_year'),
    makeBenefit('benefit-mbril-dining', CARD_IDS.MARRIOTT_BRILLIANT, '$300 Brilliant Dining Credit', 'Up to $25/month in statement credits at restaurants worldwide', 'credit', 300, 'monthly'),
    makeBenefit('benefit-mbril-fna', CARD_IDS.MARRIOTT_BRILLIANT, '85K Free Night Award', 'Annual Free Night Award up to 85,000 Bonvoy points', 'perk', 450, 'cardmember_year'),

    // Capital One Venture X / Business
    makeBenefit('benefit-cap1-vx-travel-credit', CARD_IDS.CAP1_VX, '$300 Annual Travel Credit', '$300 annual credit for bookings through Capital One Travel', 'credit', 300, 'cardmember_year'),
    makeBenefit('benefit-cap1-vx-anniversary', CARD_IDS.CAP1_VX, '10,000 Anniversary Miles', '10,000 bonus miles on every account anniversary (worth $100–$185+)', 'perk', 185, 'cardmember_year'),
    makeBenefit('benefit-cap1-vx-priority-pass', CARD_IDS.CAP1_VX, 'Capital One & Priority Pass Lounges', 'Unlimited primary cardholder access to Capital One Lounges, Landings & Priority Pass', 'access', 429, 'annual'),
    makeBenefit('benefit-cap1-vx-global-entry', CARD_IDS.CAP1_VX, 'Global Entry / TSA PreCheck Credit', 'Up to $120 credit for Global Entry or TSA PreCheck every 4 years', 'credit', 30, 'cardmember_year'),
    makeBenefit('benefit-cap1-vx-hertz', CARD_IDS.CAP1_VX, 'Hertz President\'s Circle Status', 'Complimentary Hertz Gold Plus Rewards President\'s Circle elite status', 'perk', 0, 'annual'),
    makeBenefit('benefit-cap1-vx-hotel-collection', CARD_IDS.CAP1_VX, 'Premier & Lifestyle Collection Perks', '$100 experience credit, daily breakfast for 2, and upgrades on luxury portal stays', 'perk', 0, 'annual'),
    makeBenefit('benefit-cap1-vx-insurance', CARD_IDS.CAP1_VX, 'Primary Rental Car CDW & Cell Protection', 'Primary auto rental coverage and up to $800 cell phone protection', 'insurance', 0, 'annual'),
    makeBenefit('benefit-cap1-vxb-travel', CARD_IDS.CAP1_VX_BIZ, '$300 Annual Travel Credit', '$300 annual credit through Capital One Travel', 'credit', 300, 'cardmember_year'),
    makeBenefit('benefit-cap1-vxb-anniv', CARD_IDS.CAP1_VX_BIZ, '10,000 Anniversary Miles', '10,000 bonus miles every account anniversary', 'perk', 185, 'cardmember_year'),

    // Citi
    makeBenefit('benefit-citi-premier-hotel', CARD_IDS.CITI_PREMIER, '$100 Annual Hotel Savings Benefit', '$100 annual savings on single hotel stays of $500+ via CitiTravel.com', 'credit', 100, 'calendar_year'),
    makeBenefit('benefit-citi-aaexec-admirals', CARD_IDS.CITI_AA_EXEC, 'Admirals Club Membership', 'Full American Airlines Admirals Club lounge membership', 'access', 650, 'cardmember_year'),
    makeBenefit('benefit-citi-aaexec-credits', CARD_IDS.CITI_AA_EXEC, '$120 Grubhub & $120 Avis/Budget', 'Up to $10/mo Grubhub credit and $120 annual Avis/Budget car rental credit', 'credit', 240, 'monthly'),

    // Bilt
    makeBenefit('benefit-bilt-rent-day', CARD_IDS.BILT, 'Rent Day Bonus (1st of Month)', 'Earn bonus points on dining, travel, and Rent Day offers on the 1st of each month', 'perk', 0, 'monthly'),
    makeBenefit('benefit-bilt-cell', CARD_IDS.BILT, 'Cell Phone Protection', 'Up to $800 per claim against damage or theft when paying phone bill', 'insurance', 0, 'annual'),

    // U.S. Bank, Wells Fargo, BofA
    makeBenefit('benefit-usbar-credit', CARD_IDS.USB_ALTITUDE_RESERVE, '$325 Travel & Dining Credit', '$325 annual statement credit automatically applied to travel and dining', 'credit', 325, 'cardmember_year'),
    makeBenefit('benefit-usbar-lounges', CARD_IDS.USB_ALTITUDE_RESERVE, 'Priority Pass (8 Visits)', '8 complimentary Priority Pass Select visits per membership year', 'access', 250, 'cardmember_year'),
    makeBenefit('benefit-wfaj-air', CARD_IDS.WF_AUTOGRAPH_JOURNEY, '$50 Annual Airline Credit', '$50 annual statement credit on eligible $50+ airline purchases', 'credit', 50, 'cardmember_year'),
    makeBenefit('benefit-boapr-incidental', CARD_IDS.BOA_PREMIUM, '$100 Airline Incidental Credit', 'Up to $100 annual statement credit for qualifying airline incidental fees', 'credit', 100, 'calendar_year'),
    makeBenefit('benefit-boaal-companion', CARD_IDS.BOA_ALASKA, 'Alaska Famous Companion Fare', '$99 + taxes/fees companion fare each anniversary after $6,000 spend', 'perk', 200, 'cardmember_year'),
  ];
}

// ─── Transfer Partners ───────────────────────────────────────────────────────
export function getDefaultTransferPartners(): TransferPartner[] {
  return [
    // Airlines
    { id: PARTNER_IDS.UNITED, name: 'United Airlines', type: 'airline', program: 'MileagePlus', alliance: 'Star Alliance', logoEmoji: '✈️' },
    { id: PARTNER_IDS.SOUTHWEST, name: 'Southwest Airlines', type: 'airline', program: 'Rapid Rewards', logoEmoji: '❤️' },
    { id: PARTNER_IDS.BRITISH_AIRWAYS, name: 'British Airways', type: 'airline', program: 'Avios', alliance: 'Oneworld', logoEmoji: '🇬🇧' },
    { id: PARTNER_IDS.AIR_FRANCE_KLM, name: 'Air France-KLM', type: 'airline', program: 'Flying Blue', alliance: 'SkyTeam', logoEmoji: '🇫🇷' },
    { id: PARTNER_IDS.SINGAPORE, name: 'Singapore Airlines', type: 'airline', program: 'KrisFlyer', alliance: 'Star Alliance', logoEmoji: '🇸🇬' },
    { id: PARTNER_IDS.VIRGIN_ATLANTIC, name: 'Virgin Atlantic', type: 'airline', program: 'Flying Club', alliance: 'SkyTeam', logoEmoji: '🔴' },
    { id: PARTNER_IDS.IBERIA, name: 'Iberia', type: 'airline', program: 'Iberia Plus', alliance: 'Oneworld', logoEmoji: '🇪🇸' },
    { id: PARTNER_IDS.AER_LINGUS, name: 'Aer Lingus', type: 'airline', program: 'AerClub', logoEmoji: '🍀' },
    { id: PARTNER_IDS.JETBLUE, name: 'JetBlue', type: 'airline', program: 'TrueBlue', logoEmoji: '🔵' },
    { id: PARTNER_IDS.EMIRATES, name: 'Emirates', type: 'airline', program: 'Skywards', logoEmoji: '🇦🇪' },
    { id: PARTNER_IDS.AIR_CANADA, name: 'Air Canada', type: 'airline', program: 'Aeroplan', alliance: 'Star Alliance', logoEmoji: '🇨🇦' },
    { id: PARTNER_IDS.DELTA, name: 'Delta Air Lines', type: 'airline', program: 'SkyMiles', alliance: 'SkyTeam', logoEmoji: '🔺' },
    { id: PARTNER_IDS.ANA, name: 'ANA (All Nippon Airways)', type: 'airline', program: 'Mileage Club', alliance: 'Star Alliance', logoEmoji: '🇯🇵' },
    { id: PARTNER_IDS.CATHAY, name: 'Cathay Pacific', type: 'airline', program: 'Asia Miles', alliance: 'Oneworld', logoEmoji: '🇭🇰' },
    { id: PARTNER_IDS.ETIHAD, name: 'Etihad Airways', type: 'airline', program: 'Etihad Guest', logoEmoji: '🟡' },
    { id: PARTNER_IDS.AVIANCA, name: 'Avianca', type: 'airline', program: 'LifeMiles', alliance: 'Star Alliance', logoEmoji: '🇨🇴' },
    { id: PARTNER_IDS.QANTAS, name: 'Qantas', type: 'airline', program: 'Frequent Flyer', alliance: 'Oneworld', logoEmoji: '🇦🇺' },
    { id: PARTNER_IDS.HAWAIIAN, name: 'Hawaiian Airlines', type: 'airline', program: 'HawaiianMiles', logoEmoji: '🌺' },
    { id: PARTNER_IDS.EL_AL, name: 'El Al', type: 'airline', program: 'Matmid Club', logoEmoji: '🇮🇱' },
    { id: PARTNER_IDS.TURKISH, name: 'Turkish Airlines', type: 'airline', program: 'Miles&Smiles', alliance: 'Star Alliance', logoEmoji: '🇹🇷' },
    { id: PARTNER_IDS.THAI, name: 'Thai Airways', type: 'airline', program: 'Royal Orchid Plus', alliance: 'Star Alliance', logoEmoji: '🇹🇭' },
    { id: PARTNER_IDS.EVA_AIR, name: 'EVA Air', type: 'airline', program: 'Infinity MileageLands', alliance: 'Star Alliance', logoEmoji: '🟢' },
    { id: PARTNER_IDS.QATAR, name: 'Qatar Airways', type: 'airline', program: 'Privilege Club', alliance: 'Oneworld', logoEmoji: '🇶🇦' },
    { id: PARTNER_IDS.FINNAIR, name: 'Finnair', type: 'airline', program: 'Finnair Plus', alliance: 'Oneworld', logoEmoji: '🇫🇮' },
    { id: PARTNER_IDS.TAP, name: 'TAP Air Portugal', type: 'airline', program: 'Miles&Go', alliance: 'Star Alliance', logoEmoji: '🇵🇹' },
    { id: PARTNER_IDS.ALASKA, name: 'Alaska Airlines', type: 'airline', program: 'Mileage Plan', alliance: 'Oneworld', logoEmoji: '🏔️' },
    { id: PARTNER_IDS.AMERICAN, name: 'American Airlines', type: 'airline', program: 'AAdvantage', alliance: 'Oneworld', logoEmoji: '🦅' },

    // Hotels
    { id: PARTNER_IDS.HYATT, name: 'World of Hyatt', type: 'hotel', program: 'World of Hyatt', logoEmoji: '🏨' },
    { id: PARTNER_IDS.MARRIOTT, name: 'Marriott Bonvoy', type: 'hotel', program: 'Bonvoy', logoEmoji: '🏩' },
    { id: PARTNER_IDS.IHG, name: 'IHG One Rewards', type: 'hotel', program: 'IHG One Rewards', logoEmoji: '🛏️' },
    { id: PARTNER_IDS.HILTON, name: 'Hilton Honors', type: 'hotel', program: 'Hilton Honors', logoEmoji: '🌟' },
    { id: PARTNER_IDS.WYNDHAM, name: 'Wyndham Rewards', type: 'hotel', program: 'Wyndham Rewards', logoEmoji: '🔑' },
    { id: PARTNER_IDS.CHOICE, name: 'Choice Privileges', type: 'hotel', program: 'Choice Privileges', logoEmoji: '✅' },
    { id: PARTNER_IDS.ACCOR, name: 'Accor Live Limitless', type: 'hotel', program: 'ALL - Accor Live Limitless', logoEmoji: '🅰️' },
  ];
}

// ─── Card Transfers ──────────────────────────────────────────────────────────
export function getDefaultCardTransfers(): CardTransfer[] {
  const chaseCardIds = [CARD_IDS.CSP, CARD_IDS.CSR, CARD_IDS.CIP];
  const chasePartners: { partnerId: string; ratio: number }[] = [
    { partnerId: PARTNER_IDS.UNITED, ratio: 1 },
    { partnerId: PARTNER_IDS.SOUTHWEST, ratio: 1 },
    { partnerId: PARTNER_IDS.BRITISH_AIRWAYS, ratio: 1 },
    { partnerId: PARTNER_IDS.AIR_FRANCE_KLM, ratio: 1 },
    { partnerId: PARTNER_IDS.SINGAPORE, ratio: 1 },
    { partnerId: PARTNER_IDS.VIRGIN_ATLANTIC, ratio: 1 },
    { partnerId: PARTNER_IDS.IBERIA, ratio: 1 },
    { partnerId: PARTNER_IDS.AER_LINGUS, ratio: 1 },
    { partnerId: PARTNER_IDS.JETBLUE, ratio: 1 },
    { partnerId: PARTNER_IDS.EMIRATES, ratio: 1 },
    { partnerId: PARTNER_IDS.AIR_CANADA, ratio: 1 },
    { partnerId: PARTNER_IDS.HYATT, ratio: 1 },
    { partnerId: PARTNER_IDS.MARRIOTT, ratio: 1 },
    { partnerId: PARTNER_IDS.IHG, ratio: 1 },
  ];

  const amexCardIds = [
    CARD_IDS.AMEX_GOLD,
    CARD_IDS.AMEX_PLAT,
    CARD_IDS.AMEX_GREEN,
    CARD_IDS.AMEX_BBP,
    CARD_IDS.AMEX_BG,
    CARD_IDS.AMEX_BP,
  ];
  const amexPartners: { partnerId: string; ratio: number; minTransfer?: number }[] = [
    { partnerId: PARTNER_IDS.DELTA, ratio: 1 },
    { partnerId: PARTNER_IDS.BRITISH_AIRWAYS, ratio: 1 },
    { partnerId: PARTNER_IDS.AIR_FRANCE_KLM, ratio: 1 },
    { partnerId: PARTNER_IDS.SINGAPORE, ratio: 1 },
    { partnerId: PARTNER_IDS.VIRGIN_ATLANTIC, ratio: 1 },
    { partnerId: PARTNER_IDS.ANA, ratio: 1 },
    { partnerId: PARTNER_IDS.JETBLUE, ratio: 1, minTransfer: 250 },
    { partnerId: PARTNER_IDS.EMIRATES, ratio: 1 },
    { partnerId: PARTNER_IDS.CATHAY, ratio: 1 },
    { partnerId: PARTNER_IDS.ETIHAD, ratio: 1 },
    { partnerId: PARTNER_IDS.AVIANCA, ratio: 1 },
    { partnerId: PARTNER_IDS.QANTAS, ratio: 1 },
    { partnerId: PARTNER_IDS.IBERIA, ratio: 1 },
    { partnerId: PARTNER_IDS.AIR_CANADA, ratio: 1 },
    { partnerId: PARTNER_IDS.HAWAIIAN, ratio: 1 },
    { partnerId: PARTNER_IDS.EL_AL, ratio: 1 },
    { partnerId: PARTNER_IDS.HILTON, ratio: 2 },
    { partnerId: PARTNER_IDS.MARRIOTT, ratio: 1 },
    { partnerId: PARTNER_IDS.CHOICE, ratio: 1 },
  ];

  const citiCardIds = [CARD_IDS.CITI_PREMIER, CARD_IDS.CITI_DC, CARD_IDS.CITI_CC];
  const citiPartners: { partnerId: string; ratio: number }[] = [
    { partnerId: PARTNER_IDS.JETBLUE, ratio: 1 },
    { partnerId: PARTNER_IDS.TURKISH, ratio: 1 },
    { partnerId: PARTNER_IDS.SINGAPORE, ratio: 1 },
    { partnerId: PARTNER_IDS.CATHAY, ratio: 1 },
    { partnerId: PARTNER_IDS.AIR_FRANCE_KLM, ratio: 1 },
    { partnerId: PARTNER_IDS.AVIANCA, ratio: 1 },
    { partnerId: PARTNER_IDS.QANTAS, ratio: 1 },
    { partnerId: PARTNER_IDS.ETIHAD, ratio: 1 },
    { partnerId: PARTNER_IDS.VIRGIN_ATLANTIC, ratio: 1 },
    { partnerId: PARTNER_IDS.EMIRATES, ratio: 1 },
    { partnerId: PARTNER_IDS.THAI, ratio: 1 },
    { partnerId: PARTNER_IDS.EVA_AIR, ratio: 1 },
    { partnerId: PARTNER_IDS.QATAR, ratio: 1 },
    { partnerId: PARTNER_IDS.WYNDHAM, ratio: 1 },
    { partnerId: PARTNER_IDS.CHOICE, ratio: 1 },
    { partnerId: PARTNER_IDS.ACCOR, ratio: 1 },
    { partnerId: PARTNER_IDS.AMERICAN, ratio: 1 },
  ];

  const cap1CardIds = [CARD_IDS.CAP1_VX, CARD_IDS.CAP1_VX_BIZ, CARD_IDS.CAP1_V, CARD_IDS.CAP1_V_ONE, CARD_IDS.CAP1_SAVOR];
  const cap1Partners: { partnerId: string; ratio: number }[] = [
    { partnerId: PARTNER_IDS.AIR_FRANCE_KLM, ratio: 1 },
    { partnerId: PARTNER_IDS.SINGAPORE, ratio: 1 },
    { partnerId: PARTNER_IDS.VIRGIN_ATLANTIC, ratio: 1 },
    { partnerId: PARTNER_IDS.BRITISH_AIRWAYS, ratio: 1 },
    { partnerId: PARTNER_IDS.EMIRATES, ratio: 1 },
    { partnerId: PARTNER_IDS.AVIANCA, ratio: 1 },
    { partnerId: PARTNER_IDS.QANTAS, ratio: 1 },
    { partnerId: PARTNER_IDS.TURKISH, ratio: 1 },
    { partnerId: PARTNER_IDS.CATHAY, ratio: 1 },
    { partnerId: PARTNER_IDS.FINNAIR, ratio: 1 },
    { partnerId: PARTNER_IDS.TAP, ratio: 1 },
    { partnerId: PARTNER_IDS.ETIHAD, ratio: 1 },
    { partnerId: PARTNER_IDS.AIR_CANADA, ratio: 1 },
    { partnerId: PARTNER_IDS.WYNDHAM, ratio: 1 },
    { partnerId: PARTNER_IDS.ACCOR, ratio: 1 },
  ];

  const biltPartners: { partnerId: string; ratio: number }[] = [
    { partnerId: PARTNER_IDS.AMERICAN, ratio: 1 },
    { partnerId: PARTNER_IDS.UNITED, ratio: 1 },
    { partnerId: PARTNER_IDS.AIR_FRANCE_KLM, ratio: 1 },
    { partnerId: PARTNER_IDS.VIRGIN_ATLANTIC, ratio: 1 },
    { partnerId: PARTNER_IDS.BRITISH_AIRWAYS, ratio: 1 },
    { partnerId: PARTNER_IDS.TURKISH, ratio: 1 },
    { partnerId: PARTNER_IDS.EMIRATES, ratio: 1 },
    { partnerId: PARTNER_IDS.CATHAY, ratio: 1 },
    { partnerId: PARTNER_IDS.AIR_CANADA, ratio: 1 },
    { partnerId: PARTNER_IDS.HAWAIIAN, ratio: 1 },
    { partnerId: PARTNER_IDS.ALASKA, ratio: 1 },
    { partnerId: PARTNER_IDS.AVIANCA, ratio: 1 },
    { partnerId: PARTNER_IDS.HYATT, ratio: 1 },
    { partnerId: PARTNER_IDS.IHG, ratio: 1 },
    { partnerId: PARTNER_IDS.MARRIOTT, ratio: 1 },
  ];

  const wfCardIds = [CARD_IDS.WF_AUTOGRAPH_JOURNEY, CARD_IDS.WF_AUTOGRAPH];
  const wfPartners: { partnerId: string; ratio: number }[] = [
    { partnerId: PARTNER_IDS.AIR_FRANCE_KLM, ratio: 1 },
    { partnerId: PARTNER_IDS.AVIANCA, ratio: 1 },
    { partnerId: PARTNER_IDS.BRITISH_AIRWAYS, ratio: 1 },
    { partnerId: PARTNER_IDS.AER_LINGUS, ratio: 1 },
    { partnerId: PARTNER_IDS.IBERIA, ratio: 1 },
    { partnerId: PARTNER_IDS.CHOICE, ratio: 2 },
  ];

  const transfers: CardTransfer[] = [];

  for (const cardId of chaseCardIds) {
    for (const partner of chasePartners) {
      transfers.push({
        id: `transfer-${cardId}-${partner.partnerId}`,
        cardId,
        partnerId: partner.partnerId,
        pointsCurrency: 'ultimate_rewards',
        ratio: partner.ratio,
      });
    }
  }

  for (const cardId of amexCardIds) {
    for (const partner of amexPartners) {
      transfers.push({
        id: `transfer-${cardId}-${partner.partnerId}`,
        cardId,
        partnerId: partner.partnerId,
        pointsCurrency: 'membership_rewards',
        ratio: partner.ratio,
        ...(partner.minTransfer ? { minTransfer: partner.minTransfer } : {}),
      });
    }
  }

  for (const cardId of citiCardIds) {
    for (const partner of citiPartners) {
      transfers.push({
        id: `transfer-${cardId}-${partner.partnerId}`,
        cardId,
        partnerId: partner.partnerId,
        pointsCurrency: 'thankyou_points',
        ratio: partner.ratio,
      });
    }
  }

  for (const cardId of cap1CardIds) {
    for (const partner of cap1Partners) {
      transfers.push({
        id: `transfer-${cardId}-${partner.partnerId}`,
        cardId,
        partnerId: partner.partnerId,
        pointsCurrency: 'capital_one_miles',
        ratio: partner.ratio,
      });
    }
  }

  for (const partner of biltPartners) {
    transfers.push({
      id: `transfer-${CARD_IDS.BILT}-${partner.partnerId}`,
      cardId: CARD_IDS.BILT,
      partnerId: partner.partnerId,
      pointsCurrency: 'bilt_points',
      ratio: partner.ratio,
    });
  }

  for (const cardId of wfCardIds) {
    for (const partner of wfPartners) {
      transfers.push({
        id: `transfer-${cardId}-${partner.partnerId}`,
        cardId,
        partnerId: partner.partnerId,
        pointsCurrency: 'wells_fargo_rewards',
        ratio: partner.ratio,
      });
    }
  }

  return transfers;
}

// ─── Default Point Valuations ────────────────────────────────────────────────
export function getDefaultPointValuations(): PointValuation[] {
  return [
    { currency: 'ultimate_rewards', currencyName: 'Chase Ultimate Rewards', centsPerPoint: 2.0 },
    { currency: 'membership_rewards', currencyName: 'Amex Membership Rewards', centsPerPoint: 2.0 },
    { currency: 'bilt_points', currencyName: 'Bilt Points', centsPerPoint: 2.1 },
    { currency: 'capital_one_miles', currencyName: 'Capital One Miles', centsPerPoint: 1.85 },
    { currency: 'thankyou_points', currencyName: 'Citi ThankYou Points', centsPerPoint: 1.8 },
    { currency: 'wells_fargo_rewards', currencyName: 'Wells Fargo Rewards', centsPerPoint: 1.6 },
    { currency: 'us_bank_points', currencyName: 'U.S. Bank Points', centsPerPoint: 1.5 },
    { currency: 'airline_miles', currencyName: 'Airline Miles', centsPerPoint: 1.4 },
    { currency: 'hotel_points', currencyName: 'Hotel Points', centsPerPoint: 0.7 },
    { currency: 'cash_back', currencyName: 'Cash Back', centsPerPoint: 1.0 },
    { currency: 'custom', currencyName: 'Custom Points', centsPerPoint: 1.5 },
  ];
}

// ─── Default Transfer Bonuses (November 2026) ──────────────────────────────
export function getDefaultTransferBonuses(): TransferBonus[] {
  return [
    {
      id: 'bonus-ur-ba-2026-12',
      cardId: CARD_IDS.CSP,
      partnerId: PARTNER_IDS.BRITISH_AIRWAYS,
      bonusPercent: 30,
      startDate: '2026-11-01',
      endDate: '2026-12-01',
      notes: '30% transfer bonus from Chase Ultimate Rewards to British Airways Avios (1:1.3).',
      isActive: true,
    },
    {
      id: 'bonus-ur-iberia-2026-12',
      cardId: CARD_IDS.CSP,
      partnerId: PARTNER_IDS.IBERIA,
      bonusPercent: 30,
      startDate: '2026-11-01',
      endDate: '2026-12-01',
      notes: '30% transfer bonus from Chase Ultimate Rewards to Iberia Plus Avios (1:1.3).',
      isActive: true,
    },
    {
      id: 'bonus-ur-aerlingus-2026-12',
      cardId: CARD_IDS.CSP,
      partnerId: PARTNER_IDS.AER_LINGUS,
      bonusPercent: 30,
      startDate: '2026-11-01',
      endDate: '2026-12-01',
      notes: '30% transfer bonus from Chase Ultimate Rewards to Aer Lingus AerClub (1:1.3).',
      isActive: true,
    },
    {
      id: 'bonus-ur-ihg-2026-12',
      cardId: CARD_IDS.CSP,
      partnerId: PARTNER_IDS.IHG,
      bonusPercent: 80,
      startDate: '2026-11-01',
      endDate: '2026-12-03',
      notes: '80% transfer bonus from Chase Ultimate Rewards to IHG One Rewards (1:1.8).',
      isActive: true,
    },
    {
      id: 'bonus-cap1-virgin-2026-11',
      cardId: CARD_IDS.CAP1_VX,
      partnerId: PARTNER_IDS.VIRGIN_ATLANTIC,
      bonusPercent: 30,
      startDate: '2026-10-21',
      endDate: '2026-11-20',
      notes: '30% transfer bonus from Capital One Miles to Virgin Red / Virgin Atlantic Flying Club.',
      isActive: true,
    },
    {
      id: 'bonus-cap1-flyingblue-2026-11',
      cardId: CARD_IDS.CAP1_VX,
      partnerId: PARTNER_IDS.AIR_FRANCE_KLM,
      bonusPercent: 20,
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      notes: '20% transfer bonus from Capital One Miles to Air France-KLM Flying Blue.',
      isActive: true,
    },
    {
      id: 'bonus-amex-marriott-2026-12',
      cardId: CARD_IDS.AMEX_GOLD,
      partnerId: PARTNER_IDS.MARRIOTT,
      bonusPercent: 35,
      startDate: '2026-10-20',
      endDate: '2026-12-10',
      notes: '35% transfer bonus from Amex Membership Rewards to Marriott Bonvoy.',
      isActive: true,
    },
    {
      id: 'bonus-citi-cathay-2026-11',
      cardId: CARD_IDS.CITI_PREMIER,
      partnerId: PARTNER_IDS.CATHAY,
      bonusPercent: 10,
      startDate: '2026-10-25',
      endDate: '2026-11-14',
      notes: '10% transfer bonus from Citi ThankYou Points to Cathay Pacific Asia Miles.',
      isActive: true,
    },
    {
      id: 'bonus-ur-marriott-past-2026-10',
      cardId: CARD_IDS.CSP,
      partnerId: PARTNER_IDS.MARRIOTT,
      bonusPercent: 70,
      startDate: '2026-09-01',
      endDate: '2026-10-15',
      notes: 'Historical 70% transfer bonus from Chase Ultimate Rewards to Marriott Bonvoy.',
      isActive: false,
    },
    {
      id: 'bonus-cap1-ba-past-2026-10',
      cardId: CARD_IDS.CAP1_VX,
      partnerId: PARTNER_IDS.BRITISH_AIRWAYS,
      bonusPercent: 20,
      startDate: '2026-10-01',
      endDate: '2026-10-31',
      notes: 'Historical 20% transfer bonus from Capital One Miles to British Airways Avios.',
      isActive: false,
    },
  ];
}

// ─── Default User Wallet Cards ───────────────────────────────────────────────
export function getDefaultUserCards(): UserCard[] {
  const now = new Date();
  const addedDate = toISODateString(now);
  const addMonths = (m: number) =>
    toISODateString(new Date(now.getFullYear(), now.getMonth() + m, now.getDate()));

  return [
    {
      id: 'wallet-hilton-surpass',
      cardId: CARD_IDS.HILTON_SURPASS,
      addedDate,
      renewalDate: addMonths(7),
      isActive: true,
      notes: 'Track quarterly $50 Hilton credit ($200/yr) & $15K Free Night Reward progress.',
    },
    {
      id: 'wallet-delta-platinum',
      cardId: CARD_IDS.DELTA_PLAT,
      addedDate,
      renewalDate: addMonths(9),
      isActive: true,
      notes: 'Track monthly $10 Resy & $10 Rideshare credits, $150 Delta Stays, and Companion Cert.',
    },
    {
      id: 'wallet-venture-x',
      cardId: CARD_IDS.CAP1_VX,
      addedDate,
      renewalDate: addMonths(5),
      isActive: true,
      notes: '2x catch-all card; use $300 Capital One Travel credit before anniversary.',
    },
    {
      id: 'wallet-chase-sapphire-preferred',
      cardId: CARD_IDS.CSP,
      addedDate,
      renewalDate: addMonths(10),
      isActive: true,
      notes: 'Transfer hub for Chase UR; $100 Chase Travel hotel credit + $10/mo DoorDash promo.',
    },
    {
      id: 'wallet-united-explorer',
      cardId: CARD_IDS.UNITED_EXPLORER,
      addedDate,
      renewalDate: addMonths(11),
      isActive: true,
      notes: 'Refreshed $150 AF: United Hotels, Instacart+, JSX, Rideshare, and Avis/Budget credits.',
    },
  ];
}
