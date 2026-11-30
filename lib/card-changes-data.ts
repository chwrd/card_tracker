import type { CreditCardChange, CardChangeCategory, CardChangeImpact } from './types';

export const CREDIT_CARD_CHANGES: CreditCardChange[] = [
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 1. UPCOMING CHANGES (Effective Late 2026 – 2027)
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  {
    id: 'change-bilt-hyatt-ratio-2027',
    cardId: 'card-bilt-mastercard',
    cardName: 'Bilt Mastercard',
    issuer: 'bilt',
    network: 'mastercard',
    title: 'World of Hyatt Transfer Ratio Decreasing to 4:3',
    summary:
      'Bilt Rewards transfer ratio to World of Hyatt will devalue from 1:1 to 4:3 effective January 1, 2027 across all status tiers.',
    category: 'transfer_ratio',
    impact: 'negative',
    effectiveDate: '2027-01-01',
    isUpcoming: true,
    highlight: true,
    source: 'Bilt Rewards & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/bilt-to-cut-hyatt-transfer-rate-from-11-to-43-live-1-1-27/',
    previousValue: '1:1 ratio (1,000 pts = 1,000 Hyatt)',
    newValue: '4:3 ratio (1,000 pts = 750 Hyatt)',
    details: [
      'All Bilt tiers (Blue, Silver, Gold, Platinum) will transfer to World of Hyatt at 4:3 starting January 1, 2027.',
      'All airline partners on Bilt remain at standard 1:1 parity.',
      'Transfer before December 31, 2026 to lock in the full 1:1 redemption value for high-value Hyatt stays.',
      'Mirrors the transfer ratio adjustment instituted by Chase on Sapphire Preferred and Ink cards.',
    ],
  },
  {
    id: 'change-southwest-assigned-seating-2026',
    cardId: 'card-chase-southwest-priority',
    cardName: 'Southwest Rapid Rewards Priority Credit Card',
    issuer: 'chase',
    network: 'visa',
    title: 'Historic Transition to Assigned Seating & Extra-Legroom Premium Seats',
    summary:
      'Southwest Airlines is discontinuing open seating in late 2026/2027, transitioning to assigned seating with premium extra-legroom seats and dedicated cardholder perks.',
    category: 'policy',
    impact: 'mixed',
    effectiveDate: '2026-12-01',
    isUpcoming: true,
    highlight: true,
    source: 'Southwest Airlines & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/southwest-airlines-new-fares-extra-legroom-credit-cards',
    previousValue: 'Open seating with A1-A15 boarding positions',
    newValue: 'Assigned seating with premium seat discounts and priority group boarding',
    details: [
      'Marks the biggest customer experience change in Southwest’s 50-year operating history.',
      'Replaces the legacy 4 upgraded boardings and $75 annual travel credit with Preferred seat selection at booking and Extra Legroom seat upgrades within 48 hours of departure.',
      'Cardholders receive Group 5 priority boarding and a free first checked bag for themselves and up to 8 companions.',
      'Retains 7,500 anniversary Rapid Rewards points each cardmember anniversary.',
    ],
  },
  {
    id: 'change-chase-lyft-partnership-ending-2027',
    cardId: 'card-chase-sapphire-preferred',
    cardName: 'Chase Sapphire Preferred & Reserve',
    issuer: 'chase',
    network: 'visa',
    title: 'Chase & Lyft 5x Bonus Points Partnership Window Ending Sept 2027',
    summary:
      'The Chase & Lyft partnership granting 5x points on Lyft rides (CSP/CSR) plus up to $10/month Lyft in-app credit (CSR) runs through September 30, 2027.',
    category: 'earn_rate',
    impact: 'neutral',
    effectiveDate: '2027-09-30',
    isUpcoming: true,
    highlight: true,
    source: 'Chase & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/chase-lyft-partnership-extended-through-2027-added-10-credit-lower-5x-earn/',
    previousValue: '5x bonus points on Lyft rides (10x on legacy CSR)',
    newValue: 'Scheduled sunset on September 30, 2027 (subject to renewal)',
    details: [
      'Sapphire Preferred and Sapphire Reserve cardholders earn 5x total points on Lyft rides through September 30, 2027.',
      'Sapphire Reserve cardholders also receive up to $10/month in Lyft in-app ride credits ($120/year) through September 30, 2027.',
      'If not renewed by Chase and Lyft, earn rates will revert to baseline multipliers.',
    ],
  },
  {
    id: 'change-chase-doordash-sunset-2027',
    cardId: 'card-chase-sapphire-preferred',
    cardName: 'Chase Sapphire, Freedom, Ink Preferred & Co-Brand Cards',
    issuer: 'chase',
    network: 'visa',
    title: 'DoorDash Credits & DashPass: Dec 2027 (Co-Brand/Ink) & Dec 2029 (Sapphire/Freedom)',
    summary:
      'Chase DoorDash benefits run through December 31, 2027 on Ink Business Preferred and Chase co-brand cards, and were extended through December 31, 2029 on Sapphire & Freedom cards (with CSR upgraded Oct 1, 2026 to $35/mo / $420/yr).',
    category: 'new_benefit',
    impact: 'neutral',
    effectiveDate: '2027-12-31',
    isUpcoming: true,
    source: 'Chase, DoorDash & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/chase-sapphire-reserve-doordash-benefit-enhancement-coming-october-1-2026/',
    previousValue: 'Ongoing DoorDash partnership (CSR $25/mo through Dec 2027)',
    newValue: 'Co-Brand/Ink through Dec 31, 2027; Sapphire/Freedom through Dec 31, 2029',
    details: [
      'CSP provides up to $10/month ($120/yr) on non-restaurant DoorDash orders + DashPass through December 31, 2029.',
      'CSR upgraded Oct 1, 2026 to $35/month ($420/yr: $15 any DoorDash order + two $10 grocery/retail promos) + DashPass through December 31, 2029.',
      'Freedom Flex & Freedom Unlimited retain $10/quarter ($40/yr) grocery/retail credits + 6-mo DashPass through December 31, 2029.',
      'Ink Business Preferred and eligible Chase Co-Brand cards (United, Hyatt, IHG, Southwest, Aeroplan, Marriott Boundless) carry DoorDash benefits through December 31, 2027.',
    ],
  },
  {
    id: 'change-wf-points-transfer-expansion-2027',
    cardId: 'card-wf-autograph-journey',
    cardName: 'Wells Fargo Autograph Journey & Autograph',
    issuer: 'wells_fargo',
    network: 'visa',
    title: 'Wells Fargo Points Transfer Program Expanding Additional Airline & Hotel Partners',
    summary:
      'Wells Fargo is scheduled to introduce additional domestic and international transfer partners in early 2027 to complement its inaugural roster.',
    category: 'transfer_partner',
    impact: 'positive',
    effectiveDate: '2027-01-15',
    isUpcoming: true,
    highlight: true,
    source: 'Wells Fargo Rewards & Upgraded Points',
    sourceUrl: 'https://upgradedpoints.com/news/wells-fargo-cathay-pacific-transfer-partner/',
    newValue: 'Additional airline and hotel transfer partners',
    details: [
      'Building on the initial 2024 launch of Flying Blue, LifeMiles, British Airways, Choice (1:2), and Wyndham.',
      'Aims to close the transfer portfolio gap with Chase Ultimate Rewards and American Express Membership Rewards.',
      'All transfer partners will remain accessible from the $0 annual fee Wells Fargo Autograph as well as the $95 Autograph Journey.',
    ],
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 2. TARGET WALLET CARDS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  // ── Hilton Honors American Express Surpass ──────────────────────────────────
  {
    id: 'change-hilton-surpass-refresh-2023',
    cardId: 'card-amex-hilton-surpass',
    cardName: 'Hilton Honors Surpass Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Major Card Overhaul: $150 Annual Fee, $200 Hilton Credit & 4x Online Retail',
    summary:
      'Annual fee increased from $95 to $150, but added up to $200 in quarterly Hilton property credits ($50/quarter), 4x on US online retail, and National Emerald Club Executive status.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2023-10-19',
    highlight: true,
    source: 'American Express, Hilton & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/american-express-makes-major-changes-to-hilton-surpass-aspire-cards/',
    previousValue: '$95 annual fee, no quarterly credit',
    newValue: '$150 annual fee, $200/yr Hilton credit, 4x online retail',
    details: [
      'Up to $50 in statement credits each calendar quarter on eligible purchases made directly with a Hilton property ($200 annually).',
      'Earn 4x Hilton Honors points per dollar on US online retail purchases up to $15,000 spend per calendar year.',
      'Complimentary National Car Rental Emerald Club Executive elite status added upon enrollment.',
      'Retains 12x on Hilton, 6x on US dining/groceries/gas, and complimentary Hilton Honors Gold status.',
      'Free Night Reward certificate earned after spending $15,000 in a calendar year.',
    ],
  },
  {
    id: 'change-hilton-surpass-priority-pass-cut',
    cardId: 'card-amex-hilton-surpass',
    cardName: 'Hilton Honors Surpass Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Priority Pass Select 10 Lounge Visits Discontinued',
    summary:
      'American Express eliminated the 10 complimentary Priority Pass lounge visits per membership year previously included on the Hilton Surpass.',
    category: 'removed_benefit',
    impact: 'negative',
    effectiveDate: '2024-02-01',
    source: 'American Express & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/big-changes-to-hilton-aspire-and-surpass-cards/',
    previousValue: '10 annual Priority Pass lounge visits',
    newValue: 'No airport lounge access included',
    details: [
      'Existing enrollments remained valid through the cardholder’s 2024 membership anniversary date.',
      'Surpass cardholders seeking airport lounge access must pair with cards like Capital One Venture X or Sapphire Reserve.',
      'The Hilton Honors Aspire Card ($550 AF) also had Priority Pass discontinued simultaneously.',
    ],
  },
  {
    id: 'change-hilton-surpass-fnr-clarification',
    cardId: 'card-amex-hilton-surpass',
    cardName: 'Hilton Honors Surpass Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Free Night Reward Flexibility Reaffirmed (Valid Any Night of Week)',
    summary:
      'Hilton confirmed that Free Night Rewards earned after $15,000 in calendar spend remain fully valid on any day of the week, with standard room reward availability at top luxury properties worldwide.',
    category: 'policy',
    impact: 'positive',
    effectiveDate: '2024-01-01',
    source: 'Hilton Honors & Upgraded Points',
    sourceUrl: 'https://upgradedpoints.com/news/hilton-free-night-rewards-update/',
    previousValue: 'Originally restricted to weekend nights prior to 2020',
    newValue: 'Permanent unconstrained any-night certificate',
    details: [
      'Valid at nearly any Hilton portfolio property (Waldorf Astoria, Conrad, LXR, Curio, etc.) where a Standard Room Reward is open.',
      'Can yield $1,000+ in redemption value when used at luxury resorts like Grand Wailea Maui or Conrad Maldives.',
      'Certificate is deposited electronically into your Hilton Honors account 8–12 weeks after meeting spend threshold.',
    ],
  },

  // ── Delta SkyMiles Platinum American Express ────────────────────────────────
  {
    id: 'change-delta-plat-amex-refresh-2024',
    cardId: 'card-amex-delta-platinum',
    cardName: 'Delta SkyMiles Platinum Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Major Card Refresh: Annual Fee Raised to $350 with $420+ New Lifestyle Credits',
    summary:
      'Annual fee increased from $250 to $350, accompanied by a $150 Delta Stays credit, $120 Rideshare credit, $120 Resy dining credit, and a $2,500 MQD Headstart toward status.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2024-02-01',
    highlight: true,
    source: 'American Express, Delta & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/big-changes-to-delta-gold-platinum-and-reserve-cards/',
    previousValue: '$250 annual fee',
    newValue: '$350 annual fee (+$420 in annual credits + $2,500 MQD)',
    details: [
      'New $150 Delta Stays annual statement credit for prepaid hotel bookings made through travelextras-delta.com.',
      'New $120 Rideshare credit: Up to $10 per month in statement credits on eligible rides with Uber, Lyft, Curb, Revel, and Alto.',
      'New $120 Resy dining credit: Up to $10 per month at participating U.S. Resy restaurants.',
      'Annual $2,500 Medallion Qualifying Dollar (MQD) Headstart deposited automatically every Medallion qualification year.',
      'MQD Boost: Earn $1 MQD for every $20 of eligible purchases on the card.',
      'TakeOff 15 maintained: 15% discount on Delta award flights booked using SkyMiles.',
    ],
  },
  {
    id: 'change-delta-plat-companion-expanded',
    cardId: 'card-amex-delta-platinum',
    cardName: 'Delta SkyMiles Platinum Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Main Cabin Companion Certificate Expanded to Hawaii, Alaska, Mexico & Caribbean',
    summary:
      'The annual Main Cabin companion certificate now includes flights to Hawaii, Alaska, Mexico, the Caribbean, and Central America in addition to the 48 contiguous states.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2024-02-01',
    highlight: true,
    source: 'Delta Air Lines & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/delta-companion-certificates/',
    details: [
      'Issued each year upon card renewal for eligible round-trip Main Cabin tickets in L, U, T, X, and V fare classes.',
      'Significantly increases value by unlocking high-fare leisure getaways to Honolulu, Cancun, Cabo, Montego Bay, and San Juan.',
      'Primary ticket must be purchased; companion pays only applicable taxes and fees (typically $23–$80 round-trip).',
    ],
  },
  {
    id: 'change-delta-plat-sky-club-removed',
    cardId: 'card-amex-delta-platinum',
    cardName: 'Delta SkyMiles Platinum Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Delta Sky Club $50 Per-Visit Access Discontinued',
    summary:
      'Delta Platinum Amex cardholders are no longer eligible for paid $50 per-visit admission to Delta Sky Clubs when flying Delta.',
    category: 'removed_benefit',
    impact: 'negative',
    effectiveDate: '2024-01-01',
    source: 'Delta Sky Club & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/delta-making-major-changes-to-skyclub-access/',
    previousValue: '$50 per-visit access available',
    newValue: 'No Sky Club access permitted',
    details: [
      'Sky Club visits now reserved for Delta Reserve Card, Amex Platinum, or Medallion members with paid Sky Club memberships.',
      'Delta Platinum cardholders cannot enter Sky Clubs even by paying guest fees.',
      'Cardholders needing Delta lounge access must upgrade to Delta Reserve or pair with Amex Platinum.',
    ],
  },
  {
    id: 'change-delta-plat-global-entry-120',
    cardId: 'card-amex-delta-platinum',
    cardName: 'Delta SkyMiles Platinum Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Global Entry / TSA PreCheck Statement Credit Increased to $120',
    summary:
      'Statement credit reimbursement updated from $100 to up to $120 every 4 years (or up to $85 every 4.5 years for TSA PreCheck) following federal fee adjustments.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2024-10-01',
    source: 'American Express & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/global-entry-fee-credit-card-raises/',
    previousValue: 'Up to $100 statement credit',
    newValue: 'Up to $120 statement credit',
    details: [
      'Covers the updated $120 application fee for Global Entry instituted by U.S. Customs and Border Protection on Oct 1, 2024.',
      'Applies automatically when paying the fee directly with the Delta SkyMiles Platinum Card.',
      'Can be used to reimburse yourself, a family member, or a friend.',
    ],
  },

  // ── Capital One Venture X ──────────────────────────────────────────────────
  {
    id: 'change-cap1-vx-copa-added',
    cardId: 'card-capital-one-venture-x',
    cardName: 'Capital One Venture X',
    issuer: 'capital_one',
    network: 'visa',
    title: 'Copa Airlines ConnectMiles Added as Transfer Partner (2:1.5 Ratio)',
    summary:
      'Capital One added Copa Airlines ConnectMiles to its transferable partner portfolio at a 2:1.5 ratio (1,000 Capital One miles = 750 ConnectMiles).',
    category: 'transfer_partner',
    impact: 'positive',
    effectiveDate: '2026-11-02',
    highlight: true,
    source: 'Capital One Rewards & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/capital-one-adds-copa-as-21-5-transfer-partner-launches-with-30-transfer-bonus/',
    newValue: '2:1.5 transfer ratio to Copa ConnectMiles',
    details: [
      'ConnectMiles is a Star Alliance program offering competitive award charts for travel across North, Central, and South America.',
      'Launched alongside a limited-time +30% promotional transfer bonus through December 1, 2026.',
      'Transfers process in increments of 1,000 Capital One miles.',
    ],
  },
  {
    id: 'change-cap1-vx-pp-non-lounge-cut',
    cardId: 'card-capital-one-venture-x',
    cardName: 'Capital One Venture X',
    issuer: 'capital_one',
    network: 'visa',
    title: 'Priority Pass Non-Lounge Experiences (Restaurants/Spas) Discontinued',
    summary:
      'Capital One removed Priority Pass restaurant, cafe, and spa access for Venture X cardholders. Full airport lounge access remains unchanged.',
    category: 'removed_benefit',
    impact: 'negative',
    effectiveDate: '2023-01-01',
    highlight: true,
    source: 'Capital One & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/venture-x-priority-pass-changes',
    previousValue: '$28/guest restaurant dining credits included',
    newValue: 'Airport lounges only (no restaurants or spas)',
    details: [
      'Traditional airport lounges (Priority Pass network + Capital One Lounges + Plaza Premium) remain 100% accessible with 2 complimentary guests.',
      'Complimentary authorized users also retain their own independent Priority Pass Select membership with 2 free guests.',
      'Preceded similar policy changes by American Express and Chase.',
    ],
  },
  {
    id: 'change-cap1-landings-launch',
    cardId: 'card-capital-one-venture-x',
    cardName: 'Capital One Venture X',
    issuer: 'capital_one',
    network: 'visa',
    title: 'Capital One Landing Airport Culinary Concepts Opened at DCA & LGA',
    summary:
      'Capital One launched its new "Capital One Landing" dining and relaxation spaces created in partnership with Chef José Andrés Group at Washington National (DCA) and New York LaGuardia (LGA).',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2024-11-01',
    source: 'Capital One Travel & One Mile at a Time',
    sourceUrl: 'https://onemileatatime.com/guides/capital-one-landing/',
    details: [
      'Venture X cardholders receive complimentary entry with one guest (additional guests $45).',
      'Features authentic Spanish tapas, craft beverage programs, and rapid grab-and-go artisan bites.',
      'Complements Capital One’s flagship airport lounges at DFW, IAD, DEN, JFK, and LAS.',
    ],
  },
  {
    id: 'change-cap1-vx-travel-credit-checkout',
    cardId: 'card-capital-one-venture-x',
    cardName: 'Capital One Venture X',
    issuer: 'capital_one',
    network: 'visa',
    title: '$300 Annual Travel Credit Transitioned to Instant Portal Checkout Discount',
    summary:
      'Capital One transitioned the $300 annual travel credit from a post-booking statement credit into an instant discount applied directly at checkout on Capital One Travel.',
    category: 'policy',
    impact: 'neutral',
    effectiveDate: '2023-11-01',
    source: 'Capital One & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/capital-one-venture-x-changes-300-travel-statement-credit-into-300-coupon/',
    previousValue: 'Retroactive statement credit on portal bookings',
    newValue: 'Direct checkout discount applied at booking time',
    details: [
      'Credit appears as a toggle at checkout when booking flights, hotels, or rental cars on Capital One Travel.',
      'Can be split across multiple bookings until the full $300 balance is depleted.',
      'Purchases discounted by the credit do not earn miles on the discounted portion (only out-of-pocket cash amounts earn 5x/10x).',
    ],
  },
  {
    id: 'change-cap1-emirates-ratio-split',
    cardId: 'card-capital-one-venture-x',
    cardName: 'Capital One Venture X',
    issuer: 'capital_one',
    network: 'visa',
    title: 'Emirates Skywards Transfer Ratio Split: Personal 1:1, Business 4:3',
    summary:
      'Capital One introduced tiered Emirates transfer ratios: personal cards (Venture X, Venture, VentureOne) retain 1:1, while Venture X Business transfers at 4:3.',
    category: 'transfer_ratio',
    impact: 'mixed',
    effectiveDate: '2026-01-01',
    source: 'Capital One Rewards & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/capital-one-to-rate-transfer-rate-to-emirates-to-1000750-43/',
    previousValue: '1:1 ratio across all cards',
    newValue: '1:1 personal / 4:3 business (1,000 miles = 750 Skywards)',
    details: [
      'Personal Venture X cardholders retain full 1:1 transfers to Emirates Skywards.',
      'Venture X Business accounts transfer at 4:3 (0.75 ratio).',
      'All other Capital One airline and hotel partners maintain standard 1:1 parity.',
    ],
  },
  {
    id: 'change-cap1-vx-global-entry-120',
    cardId: 'card-capital-one-venture-x',
    cardName: 'Capital One Venture X',
    issuer: 'capital_one',
    network: 'visa',
    title: 'Global Entry / TSA PreCheck Credit Increased to $120',
    summary:
      'Capital One updated its application fee statement credit to up to $120 every 4 years, fully covering the increased Global Entry cost.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2024-10-01',
    source: 'Capital One Cardholder Benefits',
    sourceUrl: 'https://www.capitalone.com/learn-grow/money-management/tsa-precheck-global-entry-credit/',
    previousValue: 'Up to $100 credit every 4 years',
    newValue: 'Up to $120 credit every 4 years',
    details: [
      'Matches the federal Global Entry fee increase from $100 to $120.',
      'Can be used for either Global Entry or TSA PreCheck ($85).',
      'Applies automatically as a statement credit within 1–2 billing cycles.',
    ],
  },
  {
    id: 'change-cap1-vx-hertz-presidents',
    cardId: 'card-capital-one-venture-x',
    cardName: 'Capital One Venture X',
    issuer: 'capital_one',
    network: 'visa',
    title: 'Hertz President’s Circle Elite Status Benefit Extended',
    summary:
      'Capital One reaffirmed complimentary top-tier Hertz President’s Circle status for Venture X primary cardholders and authorized users.',
    category: 'policy',
    impact: 'positive',
    effectiveDate: '2024-12-31',
    source: 'Capital One & Thrifty Traveler',
    sourceUrl: 'https://thriftytraveler.com/news/credit-card/capital-one-extends-hertz-elite-benefits/',
    newValue: 'Complimentary Hertz President’s Circle status',
    details: [
      'Grants guaranteed 1-class car upgrades, widest selection from the President’s Circle aisle, and 1.5x Hertz Gold Plus points.',
      'Authorized users can independently enroll and claim their own President’s Circle status.',
      'Must enroll through the dedicated Capital One link in the rewards portal.',
    ],
  },

  // ── Chase Sapphire Preferred ───────────────────────────────────────────────
  {
    id: 'change-chase-csp-hyatt-ratio-2026',
    cardId: 'card-chase-sapphire-preferred',
    cardName: 'Chase Sapphire Preferred',
    issuer: 'chase',
    network: 'visa',
    title: 'World of Hyatt Transfer Ratio Adjusted to 4:3',
    summary:
      'Transfers from Chase Sapphire Preferred to World of Hyatt changed from 1:1 to 4:3 (0.75 Hyatt points per UR point). Sapphire Reserve retains 1:1 parity.',
    category: 'transfer_ratio',
    impact: 'negative',
    effectiveDate: '2026-10-01',
    highlight: true,
    source: 'Chase, World of Hyatt & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/chase-sapphire-preferred-ink-business-preferred-will-no-longer-transfer-11-to-hyatt-43-rate/',
    previousValue: '1:1 ratio (1,000 pts = 1,000 Hyatt)',
    newValue: '4:3 ratio (1,000 pts = 750 Hyatt)',
    details: [
      'Took effect October 1, 2026 for Chase Sapphire Preferred, Ink Business Preferred, and legacy Ink Plus.',
      'Chase Sapphire Reserve and Sapphire Reserve for Business maintain direct 1:1 Hyatt transfers.',
      '1,000 Chase Ultimate Rewards points convert to 750 World of Hyatt points.',
      'Cardholders holding both CSP and CSR can pool points to CSR to transfer at full 1:1 value.',
    ],
  },
  {
    id: 'change-chase-csp-wyndham-added',
    cardId: 'card-chase-sapphire-preferred',
    cardName: 'Chase Sapphire Preferred',
    issuer: 'chase',
    network: 'visa',
    title: 'Wyndham Rewards Added as 1:1 Hotel Transfer Partner',
    summary:
      'Chase added Wyndham Rewards as a 1:1 transfer partner across all Ultimate Rewards cards, unlocking Vacasa vacation rental redemptions.',
    category: 'transfer_partner',
    impact: 'positive',
    effectiveDate: '2026-11-01',
    highlight: true,
    source: 'Chase Ultimate Rewards & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/chase-adds-wyndham-rewards-as-transfer-partner/',
    newValue: '1:1 transfer ratio (1,000 UR = 1,000 Wyndham)',
    details: [
      'Provides a direct pathway to book Vacasa vacation homes starting at 15,000 points per bedroom per night.',
      'Available instantly in the Chase transfer portal in 1,000-point increments.',
      'Launched alongside a +30% transfer bonus active through December 2026.',
    ],
  },
  {
    id: 'change-chase-csp-emirates-dropped',
    cardId: 'card-chase-sapphire-preferred',
    cardName: 'Chase Sapphire Preferred',
    issuer: 'chase',
    network: 'visa',
    title: 'Emirates Skywards Transfer Partnership Concluded',
    summary:
      'Chase Ultimate Rewards concluded its transfer partnership with Emirates Skywards; direct point transfers are no longer available.',
    category: 'transfer_partner',
    impact: 'negative',
    effectiveDate: '2025-10-31',
    source: 'Doctor of Credit & Chase Notices',
    sourceUrl: 'https://www.doctorofcredit.com/chase-to-end-access-to-emirates-transfers-on-10-16-25/',
    previousValue: '1:1 direct transfer to Emirates',
    newValue: 'Partner removed from Ultimate Rewards',
    details: [
      'Cardholders seeking Emirates award flights can transfer via Capital One (1:1), Amex MR (5:4), Citi (5:4), or Marriott Bonvoy (3:1).',
      'Chase retained all 10 remaining airline partners (Air France-KLM, British Airways, United, Southwest, Virgin Atlantic, etc.).',
    ],
  },
  {
    id: 'change-chase-csp-doordash-extended',
    cardId: 'card-chase-sapphire-preferred',
    cardName: 'Chase Sapphire Preferred',
    issuer: 'chase',
    network: 'visa',
    title: 'DoorDash Grocery Credits ($10/mo) & DashPass Renewed Through Dec 2027',
    summary:
      'Chase renewed complimentary DashPass and up to $10/month statement credits on DoorDash grocery and non-restaurant orders through December 31, 2027.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2025-01-01',
    source: 'Chase Sapphire & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/chase-doordash-partnership-details-free-dashpass-10-grocery-5-restaurant-credits/',
    newValue: '$120/year DoorDash grocery credit + DashPass',
    details: [
      'Up to $10 per month in statement credits applied automatically to eligible DoorDash grocery, convenience, or retail orders.',
      'Complimentary DashPass membership waives delivery fees and reduces service fees on qualifying orders.',
      'Requires enrolling the Sapphire Preferred as the default payment card on DoorDash.',
    ],
  },
  {
    id: 'change-chase-csp-instacart-ended',
    cardId: 'card-chase-sapphire-preferred',
    cardName: 'Chase Sapphire Preferred',
    issuer: 'chase',
    network: 'visa',
    title: 'Instacart+ Quarterly Statement Credits Discontinued',
    summary:
      'The $15 quarterly statement credit and complimentary 6 months of Instacart+ expired on July 31, 2024 and was not renewed on Sapphire Preferred.',
    category: 'removed_benefit',
    impact: 'negative',
    effectiveDate: '2024-07-31',
    source: 'Chase & Upgraded Points',
    sourceUrl: 'https://upgradedpoints.com/news/last-call-chase-instacart-credit/',
    previousValue: '$60/year Instacart+ credits ($15/quarter)',
    newValue: 'Benefit ended',
    details: [
      'Cardholders previously enjoyed $15 per quarter in statement credits for Instacart orders.',
      'Offset by the expanded $10/month DoorDash grocery credits ($120/yr).',
      'Instacart+ perks shifted over to co-branded airline cards such as United Explorer ($10/mo credit).',
    ],
  },
  {
    id: 'change-chase-csp-apple-promo',
    cardId: 'card-chase-sapphire-preferred',
    cardName: 'Chase Sapphire Preferred',
    issuer: 'chase',
    network: 'visa',
    title: 'Complimentary 1-Year Apple TV+ & Apple Music Promotion Added',
    summary:
      'Chase introduced a limited-time digital lifestyle perk offering Sapphire Preferred cardholders up to 12 months of complimentary Apple TV+ and Apple Music.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2025-05-01',
    source: 'Chase Sapphire & Thrifty Traveler',
    sourceUrl: 'https://thriftytraveler.com/guides/credit-card/chase-sapphire-apple-benefits/',
    newValue: '12 months free Apple TV+ & Apple Music ($180+ value)',
    details: [
      'Available through the Chase mobile app or Chase Offers hub for new and returning Apple subscribers.',
      'Provides access to Apple Originals and lossless spatial audio streaming.',
      'Must activate offer using the registered Chase Sapphire Preferred card.',
    ],
  },
  {
    id: 'change-chase-csp-global-entry-120',
    cardId: 'card-chase-sapphire-preferred',
    cardName: 'Chase Sapphire Preferred',
    issuer: 'chase',
    network: 'visa',
    title: 'Global Entry / TSA PreCheck / NEXUS Reimbursement Raised to $120',
    summary:
      'Chase updated the expedited screening fee statement credit to up to $120 every 4 years, including NEXUS coverage.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2024-10-01',
    source: 'Chase Sapphire & Upgraded Points',
    sourceUrl: 'https://upgradedpoints.com/news/chase-increase-global-entry-credit/',
    previousValue: 'Up to $100 statement credit',
    newValue: 'Up to $120 statement credit',
    details: [
      'Covers Global Entry ($120), TSA PreCheck ($85), or NEXUS ($120).',
      'NEXUS is especially valuable for frequent travelers between the U.S. and Canada and includes Global Entry + TSA PreCheck benefits.',
    ],
  },

  // ── United Explorer Card ───────────────────────────────────────────────────
  {
    id: 'change-chase-united-explorer-refresh',
    cardId: 'card-chase-united-explorer',
    cardName: 'United Explorer Card',
    issuer: 'chase',
    network: 'visa',
    title: 'Card Overhaul: $150 Annual Fee with $380+ Refreshed Travel & Lifestyle Credits',
    summary:
      'Annual fee adjusted to $150 ($0 intro for the first year), packed with $100 United Hotels ($50x2), $120 Instacart+, $100 JSX, and $60 rideshare credits.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2025-06-01',
    highlight: true,
    source: 'Chase & United MileagePlus Newsroom',
    sourceUrl: 'https://media.chase.com/news/united-refresh-2025',
    previousValue: '$95 annual fee',
    newValue: '$150 annual fee ($0 intro 1st yr, $380+ in credits)',
    details: [
      'Up to $100 in statement credits annually for prepaid United Hotels bookings ($50 semi-annually).',
      'New $120 Instacart+ membership credit ($10/month statement credit on Instacart).',
      'New $100 annual JSX hop-on jet service airfare statement credit.',
      'New $60 Rideshare statement credit ($5/month on Uber/Lyft).',
      'Up to $50 Avis/Budget rental credit per year on cars.united.com bookings.',
      'Free 1st checked bag, 2 United Club one-time passes annually, and 25 PQP per $500 spend (up to 1,000 PQP).',
    ],
  },
  {
    id: 'change-chase-united-explorer-pqp-boost',
    cardId: 'card-chase-united-explorer',
    cardName: 'United Explorer Card',
    issuer: 'chase',
    network: 'visa',
    title: 'Premier Qualifying Points (PQP) Earn Rate Enhanced to 25 PQP per $500 Spend',
    summary:
      'United and Chase boosted status qualification earning to 25 PQP per $500 in card spend, up to 1,000 PQP per calendar year toward Premier status.',
    category: 'earn_rate',
    impact: 'positive',
    effectiveDate: '2024-01-01',
    source: 'United MileagePlus & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/united-elite-status-changes/',
    previousValue: '500 PQP per $12,000 spend',
    newValue: '25 PQP per $500 spend (up to 1,000 PQP)',
    details: [
      'Helps bridge the gap toward United Premier Silver (5,000 PQP or 4,000 PQP + 12 PQF) and Gold tiers.',
      'PQP earned from credit card spend counts toward status qualification requirements up to Premier 1K.',
      'Deposited automatically into your MileagePlus account as spend thresholds are reached.',
    ],
  },
  {
    id: 'change-chase-united-explorer-bag-policy',
    cardId: 'card-chase-united-explorer',
    cardName: 'United Explorer Card',
    issuer: 'chase',
    network: 'visa',
    title: 'First Checked Bag Free Policy: Requires Ticket Purchase with Explorer Card',
    summary:
      'United clarified that the primary cardholder and one companion traveling on the same reservation must purchase their ticket with the Explorer card to receive free checked bags.',
    category: 'policy',
    impact: 'neutral',
    effectiveDate: '2023-04-01',
    source: 'United Airlines & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/free-checked-bags-via-credit-card-complete-guide/',
    newValue: 'Must charge flight taxes/fees to Explorer card',
    details: [
      'Saves up to $160 round-trip for two people on domestic flights ($40 per bag each way).',
      'On award tickets, paying the mandatory government taxes ($5.60 one-way) with the card satisfies the requirement.',
      'Unlike Delta Amex cards (where owning the card is enough), United strictly checks payment method.',
    ],
  },
  {
    id: 'change-chase-united-explorer-club-passes',
    cardId: 'card-chase-united-explorer',
    cardName: 'United Explorer Card',
    issuer: 'chase',
    network: 'visa',
    title: 'United Club One-Time Passes Transitioned to Digital In-App Delivery',
    summary:
      'Paper United Club passes were permanently retired; the 2 annual complimentary passes are now deposited electronically directly into the United app.',
    category: 'policy',
    impact: 'positive',
    effectiveDate: '2023-11-01',
    source: 'United MileagePlus & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/united-club-digital-day-passes/',
    previousValue: 'Paper vouchers mailed upon renewal',
    newValue: 'Instant digital passes in the United mobile app',
    details: [
      'Passes appear automatically under "Club Passes" in the United app upon account opening and each card anniversary.',
      'Can be scanned from your phone at any United Club location worldwide.',
      'Subject to United Club capacity restrictions during peak holiday rush hours.',
    ],
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 3. AMERICAN EXPRESS ECOSYSTEM CARDS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  // ── American Express Gold Card ──────────────────────────────────────────────
  {
    id: 'change-amex-gold-refresh-2024',
    cardId: 'card-amex-gold',
    cardName: 'American Express Gold Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Annual Fee Raised to $325 with New Resy & Dunkin\' Statement Credits',
    summary:
      'Amex increased the Gold Card annual fee from $250 to $325, adding $100 Resy ($50 semi-annually), $84 Dunkin\' ($7/mo), and Five Guys to the $120 dining credit.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2024-07-25',
    highlight: true,
    source: 'American Express & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/refreshed-american-express-gold-card-now-live/',
    previousValue: '$250 annual fee',
    newValue: '$325 annual fee (+$184 in new credits)',
    details: [
      'New $100 Resy dining credit: Up to $50 in statement credits semi-annually at U.S. Resy restaurants.',
      'New $84 Dunkin\' credit: Up to $7 per month in statement credits at U.S. Dunkin\' locations.',
      'Dining credit ($10/mo) updated: Five Guys added alongside Grubhub, Cheesecake Factory, Goldbelly, and Wine.com (Shake Shack removed).',
      'New limited-edition White Gold design introduced alongside classic Gold and Rose Gold.',
      'Retains 4x at U.S. supermarkets (up to $25k/yr) and 4x on worldwide dining (now capped at $50k/yr).',
    ],
  },
  {
    id: 'change-amex-gold-dining-cap',
    cardId: 'card-amex-gold',
    cardName: 'American Express Gold Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Worldwide Restaurants 4x Multiplier Capped at $50,000 per Calendar Year',
    summary:
      'Amex introduced an annual $50,000 spend cap on 4x earnings at restaurants worldwide (then 1x), matching the structure of the grocery category.',
    category: 'earn_rate',
    impact: 'negative',
    effectiveDate: '2024-07-25',
    source: 'American Express & Prince of Travel',
    sourceUrl: 'https://princeoftravel.com/news/amex-us-implements-changes-to-the-gold-card/',
    previousValue: 'Uncapped 4x points at restaurants',
    newValue: '4x points capped at $50,000 per year (then 1x)',
    details: [
      'Applies across dining at restaurants, takeout, and delivery worldwide.',
      'Resets each calendar year on January 1.',
      'Most casual diners will not exceed $50k annually, but high-spending business diners should monitor.',
    ],
  },

  // ── The Platinum Card from American Express ─────────────────────────────────
  {
    id: 'change-amex-plat-au-fee-hike',
    cardId: 'card-amex-platinum',
    cardName: 'The Platinum Card from American Express',
    issuer: 'amex',
    network: 'amex',
    title: 'Authorized User Fee Changed to $195 Per Additional Cardholder',
    summary:
      'American Express discontinued the $175 flat fee for up to 3 authorized users, moving to $195 per individual authorized user card.',
    category: 'annual_fee',
    impact: 'negative',
    effectiveDate: '2023-08-17',
    highlight: true,
    source: 'American Express & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/amex-platinum-increase-authorized-user-new-fee/',
    previousValue: '$175 total for up to 3 authorized users',
    newValue: '$195 per each authorized user',
    details: [
      'Each authorized user continues to receive their own Centurion Lounge, Priority Pass, and Delta Sky Club access.',
      'Also includes individual Global Entry/TSA PreCheck credits and hotel elite status (Hilton Gold, Marriott Gold).',
      'Companion Platinum cards (formerly Gold AU on Platinum accounts) remain $0 with no lounge access.',
    ],
  },
  {
    id: 'change-amex-plat-centurion-guest-rule',
    cardId: 'card-amex-platinum',
    cardName: 'The Platinum Card from American Express',
    issuer: 'amex',
    network: 'amex',
    title: 'Centurion Lounge Guest Policy Requires $75K Annual Spend for Free Guests',
    summary:
      'Cardholders must spend $75,000+ in a calendar year to bring two complimentary guests into Centurion Lounges. Otherwise guests cost $50 per adult.',
    category: 'policy',
    impact: 'negative',
    effectiveDate: '2023-02-01',
    source: 'American Express & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/american-express-will-no-longer-offer-free-guest-access-to-centurion-lounges/',
    previousValue: '2 complimentary guests per visit',
    newValue: '$50 per adult guest ($30 per child) unless $75k spent',
    details: [
      'Cardholders maintain unlimited complimentary visits for themselves.',
      'Children aged 2 through 17 cost $30 per visit; children under 2 enter free.',
      'Authorized users with their own Platinum card ($195/yr) enter without guest fees.',
    ],
  },
  {
    id: 'change-amex-plat-digital-entertainment',
    cardId: 'card-amex-platinum',
    cardName: 'The Platinum Card from American Express',
    issuer: 'amex',
    network: 'amex',
    title: 'Digital Entertainment Credit ($20/mo) Expanded to Wall Street Journal',
    summary:
      'Amex expanded the $240 annual digital entertainment credit ($20/month) to include The Wall Street Journal alongside Disney+, Hulu, ESPN+, Peacock, and The New York Times (Audible removed).',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2023-10-01',
    source: 'American Express & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/american-express-platinum-240-digital-credit-explained/',
    newValue: 'Wall Street Journal added; Audible removed',
    details: [
      'Covers digital and print subscriptions to The Wall Street Journal and Barron’s.',
      'Pairs seamlessly with the Disney Bundle (Disney+, Hulu, ESPN+) for complete monthly reimbursement.',
      'Requires enrollment in the Amex Benefits portal prior to billing.',
    ],
  },
  {
    id: 'change-amex-plat-clear-plus-199',
    cardId: 'card-amex-platinum',
    cardName: 'The Platinum Card from American Express',
    issuer: 'amex',
    network: 'amex',
    title: 'CLEAR Plus Statement Credit Increased to $199 Full Reimbursement',
    summary:
      'Amex increased the CLEAR Plus annual credit from $189 to $199, fully covering the price increase implemented by CLEAR.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2024-02-01',
    source: 'American Express & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/clear-plus-no-notice-price-rise-to-199-from-189-amex-increasing-credit/',
    previousValue: '$189 annual statement credit',
    newValue: '$199 annual statement credit',
    details: [
      'Covers the full cost of standard CLEAR Plus airport biometric security screening membership.',
      'Delta SkyMiles and United MileagePlus general members receive discounted pricing, allowing cardholders to add a family member under the $199 credit.',
    ],
  },

  // ── American Express Business Platinum & Gold ──────────────────────────────
  {
    id: 'change-amex-biz-plat-dell-sunset',
    cardId: 'card-amex-business-platinum',
    cardName: 'The Business Platinum Card from American Express',
    issuer: 'amex',
    network: 'amex',
    title: 'Dell Statement Credit Restructured ($150 Annual + $1,000 at $5K Spend)',
    summary:
      'Following the original $400 semi-annual Dell credit sunset and September 2025 Business Platinum refresh ($895 AF), Dell credits restructured to $150/year plus $1,000 after $5,000+ annual Dell spend.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2025-09-18',
    highlight: true,
    source: 'American Express & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/american-express-refreshes-platinum-business-platinum-cards-895-fee-175k-200k-bonus-many-new-credits/',
    previousValue: '$400/year Dell credit ($200 Jan-Jun, $200 Jul-Dec)',
    newValue: '$150 annual Dell credit + $1,000 after $5K+ Dell spend',
    details: [
      'Includes up to $150/calendar year on U.S. Dell purchases plus an additional $1,000 statement credit after spending $5,000+ with Dell in a calendar year.',
      'The $895 Business Platinum refresh also added $600/yr Hotel credit ($300 semi-annual), $250 Adobe credit, and $200/yr Hilton credit ($50/quarter).',
      'Retains the $200 airline fee incidental credit, $120 wireless phone credit ($10/mo), $360 Indeed credit ($90/qtr), and 35% Airline Bonus.',
    ],
  },
  {
    id: 'change-amex-biz-gold-overhaul',
    cardId: 'card-amex-business-gold',
    cardName: 'American Express Business Gold Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Business Gold Overhaul: $375 Annual Fee, $240 Flexible Business Credit & Walmart+',
    summary:
      'Fee raised from $295 to $375, introducing up to $240 in flexible business credits ($20/month at FedEx, Grubhub, office supply stores), Walmart+ membership ($155/yr), and cell phone protection.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2023-10-19',
    highlight: true,
    source: 'American Express & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/major-changes-to-the-american-express-business-gold-card-heres-whats-happening/',
    previousValue: '$295 annual fee, no monthly business credit',
    newValue: '$375 fee, $240 business credit, Walmart+, cell protection',
    details: [
      'Up to $20 back each month on eligible purchases at FedEx, Grubhub, and office supply stores ($240 annually).',
      'Earn 4x points on top 2 categories where business spends the most each billing cycle (up to $150k spend/yr).',
      'Categories include U.S. media advertising, U.S. electronic goods, U.S. restaurants, U.S. gas stations, U.S. transit, and monthly wireless bills.',
      'Cell phone protection up to $800 per claim with $50 deductible when paying bill with the card.',
    ],
  },

  // ── Hilton Honors American Express Aspire ───────────────────────────────────
  {
    id: 'change-amex-hilton-aspire-overhaul',
    cardId: 'card-amex-hilton-aspire',
    cardName: 'Hilton Honors Aspire Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Card Overhaul: $550 Fee, $400 Resort Credit, $200 Flight Credit & CLEAR Plus',
    summary:
      'Annual fee raised from $450 to $550; restructured airline credits into a $200 Flight Credit ($50/qtr); expanded resort credits to $400 ($200 semi-annual); added $199 CLEAR Plus; Priority Pass discontinued.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2023-10-19',
    highlight: true,
    source: 'American Express & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/american-express-makes-major-changes-to-hilton-surpass-aspire-cards/',
    previousValue: '$450 annual fee, $250 airline incidental, $250 resort credit',
    newValue: '$550 fee, $400 resort, $200 flight, $199 CLEAR, Diamond status',
    details: [
      'New $200 Flight Credit: Up to $50 each calendar quarter on flight purchases made directly with airlines or amextravel.com (no airline selection required).',
      'New $400 Hilton Resort Credit: Up to $200 semi-annually (Jan–Jun, Jul–Dec) at participating Hilton resorts.',
      'New $199 annual CLEAR Plus statement credit.',
      'Complimentary top-tier Hilton Honors Diamond status retained.',
      'Annual uncapped Free Night Reward certificate valid any night of the week.',
      'Priority Pass lounge access discontinued effective February 1, 2024.',
    ],
  },

  // ── Marriott Bonvoy Brilliant Card ──────────────────────────────────────────
  {
    id: 'change-amex-marriott-brilliant-refresh',
    cardId: 'card-amex-marriott-brilliant',
    cardName: 'Marriott Bonvoy Brilliant Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Overhaul: $650 Annual Fee with Automatic Platinum Elite Status & 85k Free Night',
    summary:
      'Fee set at $650, granting complimentary Marriott Bonvoy Platinum Elite status, up to $300 in annual dining credits ($25/mo), an 85,000-point Free Night Award, and 25 Elite Night Credits.',
    category: 'refresh',
    impact: 'positive',
    effectiveDate: '2023-01-01',
    highlight: true,
    source: 'American Express & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/marriott-releases-its-new-card-lineup-is-it-a-bevy-of-bountiful-brilliance/',
    previousValue: '$450 fee, Gold Elite status, 50k cert',
    newValue: '$650 fee, Platinum Elite status, 85k cert, $300 dining',
    details: [
      'Automatic Platinum Elite status unlocks 4 PM late checkout, lounge access, room upgrades (including suites), and complimentary breakfast at most brands.',
      'Up to $25 per month in statement credits at restaurants worldwide ($300 annual value).',
      'Annual Free Night Award valid for stays up to 85,000 points; can be topped off with up to 15,000 points (total 100k points).',
      '25 Elite Night Credits deposited annually toward Lifetime Elite status and Titanium tier.',
      'Priority Pass Select airport lounge access included.',
    ],
  },

  // ── Delta SkyMiles Reserve & Gold ───────────────────────────────────────────
  {
    id: 'change-delta-reserve-refresh-2024',
    cardId: 'card-amex-delta-reserve',
    cardName: 'Delta SkyMiles Reserve Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Card Refresh: $650 Annual Fee with $560 New Credits & 15-Day Sky Club Visit Cap',
    summary:
      'Annual fee increased from $550 to $650, adding $240 Resy ($20/mo), $120 rideshare ($10/mo), and $200 Delta Stays credits, while capping Delta Sky Club access at 15 visit-days per year.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2024-02-01',
    highlight: true,
    source: 'American Express & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/delta-credit-card-changes-2024',
    previousValue: '$550 annual fee, unlimited Sky Club visits',
    newValue: '$650 annual fee, 15 Sky Club visit-days/yr (unless $75k spend)',
    details: [
      'New $240 Resy dining statement credits (up to $20/month at participating Resy venues).',
      'New $120 Rideshare statement credits (up to $10/month on Uber/Lyft).',
      'New $200 annual Delta Stays hotel statement credit.',
      '15 annual Delta Sky Club visit days per Medallion Year (unlimited access unlocked after $75,000 calendar spend).',
      'Annual First Class, Delta Comfort+, or Main Cabin companion certificate valid to 50 states, Mexico, Caribbean, and Central America.',
      '$2,500 MQD Headstart deposited every year toward Medallion status.',
    ],
  },
  {
    id: 'change-delta-gold-refresh-2024',
    cardId: 'card-amex-delta-gold',
    cardName: 'Delta SkyMiles Gold Card',
    issuer: 'amex',
    network: 'amex',
    title: 'Delta Gold Refresh: $150 Annual Fee ($0 Intro 1st Yr) & $100 Delta Stays Credit',
    summary:
      'Fee increased to $150 ($0 intro first year), adding a $100 annual Delta Stays statement credit and $200 Delta flight credit after $10,000 spend.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2024-02-01',
    source: 'Delta Air Lines & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/american-express-increasing-annual-fees-adding-benefits-to-delta-cards/',
    previousValue: '$99 annual fee, $100 flight credit',
    newValue: '$150 annual fee ($0 intro 1st yr), $100 Stays + $200 flight credit',
    details: [
      'Up to $100 back on prepaid hotel bookings made through Delta Stays.',
      'Earn a $200 Delta Flight Credit after spending $10,000 in purchases in a calendar year.',
      'First checked bag free and Zone 5 priority boarding on Delta flights.',
      'TakeOff 15 provides 15% discount on award flights booked with SkyMiles.',
    ],
  },

  // ── Amex Green & Blue Cash ──────────────────────────────────────────────────
  {
    id: 'change-amex-green-loungebuddy-sunset',
    cardId: 'card-amex-green',
    cardName: 'American Express Green Card',
    issuer: 'amex',
    network: 'amex',
    title: 'LoungeBuddy $100 Annual Credit Discontinued as Platform Sunsets',
    summary:
      'American Express retired the $100 annual LoungeBuddy statement credit as the LoungeBuddy booking platform was phased out.',
    category: 'removed_benefit',
    impact: 'negative',
    effectiveDate: '2024-07-01',
    source: 'American Express & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/american-express-removes-100-loungbuddy-credit-on-green-card/',
    previousValue: '$100/year LoungeBuddy credit',
    newValue: 'Benefit discontinued',
    details: [
      'Card retains its strong 3x earn rate on broad travel, transit, and worldwide restaurants.',
      'Retains $199 annual CLEAR Plus statement credit (outweighing the $150 annual fee).',
    ],
  },
  {
    id: 'change-amex-bce-bcp-disney-credit',
    cardId: 'card-amex-blue-cash-everyday',
    cardName: 'Blue Cash Everyday & Preferred Cards',
    issuer: 'amex',
    network: 'amex',
    title: '$84 Disney Bundle Credit & 3% Online Retail Added to Blue Cash Cards',
    summary:
      'Amex added an $84 annual Disney Bundle credit ($7/month) to Blue Cash Everyday and Blue Cash Preferred, and 3% cash back on U.S. online retail (up to $6k/yr) on BCE.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2023-01-01',
    source: 'American Express & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/american-express-blue-cash-everyday-adds-disney-3-categories-for-gas-online-purchases/',
    newValue: '$84 Disney Bundle statement credit + 3% online retail on BCE',
    details: [
      'Up to $7 back each month when spending $9.99+ on eligible Disney Bundle, Disney+, Hulu, or ESPN+ subscriptions.',
      'BCE earns 3% cash back on U.S. online retail purchases up to $6,000 per calendar year ($0 annual fee).',
      'BCP maintains 6% cash back at U.S. supermarkets (up to $6k/yr) and 6% on select U.S. streaming subscriptions ($95 fee).',
    ],
  },
  {
    id: 'change-amex-mr-etihad-hawaiian-dropped',
    cardName: 'American Express Membership Rewards',
    issuer: 'amex',
    network: 'amex',
    title: 'Hawaiian Airlines & Etihad Guest Partnerships Concluded',
    summary:
      'American Express Membership Rewards ended transfers to Hawaiian Airlines (June 2025) and Etihad Guest (June 2026).',
    category: 'transfer_partner',
    impact: 'negative',
    effectiveDate: '2026-06-01',
    source: 'American Express & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/american-express-to-lose-etihad-as-transfer-partner-on-6-30-26/',
    previousValue: '1:1 direct transfers',
    newValue: 'Partners removed from Membership Rewards',
    details: [
      'Hawaiian Airlines transfers ended in June 2025 following the Alaska Airlines merger.',
      'Etihad Guest transfers discontinued in June 2026; Etihad remains accessible via Capital One and Citi.',
    ],
  },
  {
    id: 'change-amex-virgin-bonus-2026-11',
    cardId: 'card-amex-gold',
    cardName: 'American Express Membership Rewards Cards',
    issuer: 'amex',
    network: 'amex',
    title: '30% Transfer Bonus: Amex Membership Rewards to Virgin Atlantic Flying Club',
    summary:
      'American Express is offering a 30% transfer bonus to Virgin Atlantic Flying Club, boosting the standard 1:1 ratio to 1:1.3 through November 30, 2026.',
    category: 'transfer_ratio',
    impact: 'positive',
    effectiveDate: '2026-11-02',
    isUpcoming: false,
    highlight: true,
    source: 'American Express & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/american-express-transfer-bonus-30-to-virgin-atlantic-8/',
    previousValue: '1:1 ratio (1,000 MR = 1,000 Virgin points)',
    newValue: '1:1.3 ratio (1,000 MR = 1,300 Virgin points)',
    details: [
      'Valid from November 2, 2026 through November 30, 2026.',
      'Transfers require a minimum of 1,000 Membership Rewards points in 1,000-point increments.',
      'Enables high-value redemptions for Virgin Atlantic Upper Class and partner flights across SkyTeam.',
    ],
  },
  {
    id: 'change-amex-lifemiles-bonus-2026-11',
    cardId: 'card-amex-gold',
    cardName: 'American Express Membership Rewards Cards',
    issuer: 'amex',
    network: 'amex',
    title: '10% Transfer Bonus: Amex Membership Rewards to Avianca LifeMiles',
    summary:
      'American Express is offering a 10% transfer bonus when converting Membership Rewards to Avianca LifeMiles, providing 1,100 LifeMiles per 1,000 MR points through December 16, 2026.',
    category: 'transfer_ratio',
    impact: 'positive',
    effectiveDate: '2026-11-16',
    isUpcoming: false,
    highlight: false,
    source: 'American Express Rewards & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/10-transfer-bonus-to-avianca-lifemiles-from-amex-membership-rewards/',
    previousValue: '1:1 ratio (1,000 MR = 1,000 LifeMiles)',
    newValue: '1:1.10 ratio (1,000 MR = 1,100 LifeMiles)',
    details: [
      'Valid from November 16, 2026 through December 16, 2026 (11:59 PM Mountain Time).',
      'Provides strong value for Star Alliance award bookings on United, Lufthansa, and ANA without carrier fuel surcharges.',
      'Minimum transfer of 1,000 points; maximum single transfer of 750,000 points.',
    ],
  },
  {
    id: 'change-amex-family-language-expansion-2026',
    cardName: 'American Express Consumer & Business Cards',
    issuer: 'amex',
    network: 'amex',
    title: 'American Express Expands Family Language Anti-Churning Rules Across Portfolios',
    summary:
      'American Express reinforced family language restrictions across Delta SkyMiles, Blue Cash, Green, Gold, and Platinum families, preventing applicants who hold or held higher-tier cards from earning welcome bonuses on lower-tier cards.',
    category: 'policy',
    impact: 'negative',
    effectiveDate: '2026-04-01',
    isUpcoming: false,
    highlight: true,
    source: 'American Express & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/american-express-adds-family-language-to-green-card/',
    previousValue: 'Independent welcome bonus eligibility per individual card product',
    newValue: 'Family tier restrictions: holding higher-tier cards disqualifies lower-tier welcome bonuses',
    details: [
      'If you currently hold or have held an Amex Platinum card, you are generally ineligible for welcome bonuses on the Gold or Green cards.',
      'Delta portfolio: Holding Delta Reserve disqualifies Platinum and Gold welcome offers; holding Delta Platinum disqualifies Gold.',
      'Blue Cash portfolio: Holding Blue Cash Preferred disqualifies Blue Cash Everyday welcome offers.',
      'The Amex Welcome Offer Eligibility Tool (pop-up warning) alerts applicants before the credit inquiry is completed.',
    ],
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 4. CHASE ECOSYSTEM CARDS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  {
    id: 'change-chase-csr-sapphire-lounges',
    cardId: 'card-chase-sapphire-reserve',
    cardName: 'Chase Sapphire Reserve',
    issuer: 'chase',
    network: 'visa',
    title: 'Flagship Chase Sapphire Lounge Network Rolled Out (BOS, JFK, LGA, PHX, SAN, LAS)',
    summary:
      'Chase launched its premier airport lounge network, opening flagship Sapphire Lounges by The Club across major U.S. hubs with unlimited cardholder entry and 2 guests.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2024-01-16',
    highlight: true,
    source: 'Chase & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/chase-sapphire-lounges-locations-and-how-to-access-them/',
    newValue: 'Unlimited complimentary access with 2 guests',
    details: [
      'Locations open at Boston Logan (BOS), New York JFK (Terminal 4), New York LaGuardia (LGA), Phoenix Sky Harbor (PHX), San Diego (SAN), Las Vegas (LAS), and Philadelphia (PHL).',
      'Features local artisan dining, craft cocktail bars, private relaxation pods, showers, and children’s play areas.',
      'Priority Pass members without a CSR are restricted to one visit per calendar year across the network.',
    ],
  },
  {
    id: 'change-chase-csr-pp-restaurant-cut',
    cardId: 'card-chase-sapphire-reserve',
    cardName: 'Chase Sapphire Reserve',
    issuer: 'chase',
    network: 'visa',
    title: 'Priority Pass Airport Restaurant & Spa Benefit Discontinued',
    summary:
      'Chase removed Priority Pass restaurant dining credits ($28 per person) from Sapphire Reserve. Airport lounge access remains unaffected.',
    category: 'removed_benefit',
    impact: 'negative',
    effectiveDate: '2024-07-01',
    highlight: true,
    source: 'Chase & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/chase-sapphire-reserve-chase-ritz-carlton-lose-priority-pass-non-lounge-options-restaurants-spas/',
    previousValue: '$28 restaurant dining credits per guest',
    newValue: 'Lounge access only (no restaurant credits)',
    details: [
      'Priority Pass lounge access continues with up to 2 complimentary guests per visit.',
      'Chase expanded access to Sapphire Lounges by The Club for CSR cardholders.',
      'Aligns policy with Capital One Venture X and American Express Platinum.',
    ],
  },
  {
    id: 'change-chase-csr-doordash-enhancement',
    cardId: 'card-chase-sapphire-reserve',
    cardName: 'Chase Sapphire Reserve',
    issuer: 'chase',
    network: 'visa',
    title: 'DoorDash $25/Month Credits ($300/Yr) & DashPass Extended Through Dec 2027',
    summary:
      'Following the Sapphire Reserve refresh, cardholders receive up to $25/month ($300/year) in DoorDash credits ($5 restaurant + two $10 grocery/retail promos) plus complimentary DashPass through December 31, 2027.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2025-06-23',
    source: 'Chase & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/chase-dashpass-sapphire-freedom-slate',
    newValue: '$25/month ($300/yr) DoorDash credits + DashPass through Dec 2027',
    details: [
      'Includes $5/month for restaurant orders and two $10/month promo credits for non-restaurant grocery, convenience, or retail orders.',
      'Complimentary DashPass membership extended through December 31, 2027.',
      'DashPass saves an estimated $4–$5 per order in waived delivery and reduced service fees.',
    ],
  },
  {
    id: 'change-chase-csr-instacart-ended',
    cardId: 'card-chase-sapphire-reserve',
    cardName: 'Chase Sapphire Reserve',
    issuer: 'chase',
    network: 'visa',
    title: 'Instacart+ $15/Month Statement Credit Ended on July 31, 2024',
    summary:
      'The $15 monthly statement credit ($180/year) and complimentary 12 months of Instacart+ expired on July 31, 2024 on Chase Sapphire Reserve.',
    category: 'removed_benefit',
    impact: 'negative',
    effectiveDate: '2024-07-31',
    source: 'Chase & Upgraded Points',
    sourceUrl: 'https://upgradedpoints.com/news/last-call-chase-instacart-credit/',
    previousValue: '$180/year in Instacart+ credits ($15/month)',
    newValue: 'Benefit ended',
    details: [
      'Cardholders received notice prior to the July 31, 2024 expiration date.',
      'Partially balanced by continuing $300 annual travel credit, $5/mo DoorDash credit, and Sapphire Lounge additions.',
    ],
  },
  {
    id: 'change-chase-freedom-flex-doordash',
    cardId: 'card-chase-freedom-flex',
    cardName: 'Chase Freedom Flex & Freedom Unlimited',
    issuer: 'chase',
    network: 'mastercard',
    title: 'DoorDash DashPass & $10 Quarterly Non-Restaurant Credits Renewed',
    summary:
      'Chase renewed DoorDash perks for Freedom Flex and Freedom Unlimited: 3 months free DashPass, 9 months at 50% discount, and $10/quarter grocery credits through Dec 2027.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2025-01-01',
    source: 'Chase & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/chase-adds-doordash-benefits-on-several-cards/',
    newValue: '3 months free DashPass + $40/yr grocery credits',
    details: [
      'Receive $10 in statement credits each calendar quarter on DoorDash grocery or convenience orders.',
      'Freedom Flex retains 5% rotating quarterly categories (up to $1,500 spend) and 3% on dining/drugstores.',
      'Freedom Unlimited retains 1.5% cash back on all everyday purchases with $0 annual fee.',
    ],
  },
  {
    id: 'change-chase-cip-hyatt-ratio-2026',
    cardId: 'card-chase-ink-business-preferred',
    cardName: 'Chase Ink Business Preferred',
    issuer: 'chase',
    network: 'visa',
    title: 'World of Hyatt Transfer Ratio Adjusted to 4:3 on Ink Preferred',
    summary:
      'Transfers from Ink Business Preferred to World of Hyatt adjusted to 4:3 (1,000 UR = 750 Hyatt) effective October 1, 2026, matching Sapphire Preferred.',
    category: 'transfer_ratio',
    impact: 'negative',
    effectiveDate: '2026-10-01',
    source: 'Chase & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/chase-slashes-hyatt-transfer-ratio-to-43/',
    previousValue: '1:1 ratio',
    newValue: '4:3 ratio (1,000 pts = 750 Hyatt)',
    details: [
      'Applies to Ink Business Preferred and grandfathered Ink Plus accounts.',
      'Card retains 3x points on the first $150,000 in combined annual spend on travel, shipping, internet/cable/phone, and search advertising.',
      'Pairing with a personal Sapphire Reserve enables moving points to CSR for full 1:1 Hyatt transfers.',
    ],
  },
  {
    id: 'change-chase-hyatt-milestone-revamp',
    cardId: 'card-chase-world-of-hyatt',
    cardName: 'World of Hyatt Credit Card',
    issuer: 'chase',
    network: 'visa',
    title: 'World of Hyatt Revamped Milestone Rewards & Transferable Guest of Honor',
    summary:
      'Hyatt overhauled Milestone Rewards, introducing transferable Guest of Honor awards (usable on cash or point stays), FIND experience credits, and 2K Next Stay awards.',
    category: 'policy',
    impact: 'positive',
    effectiveDate: '2024-01-01',
    highlight: true,
    source: 'World of Hyatt & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/huge-mostly-positive-changes-to-hyatts-milestone-rewards/',
    newValue: 'Transferable Guest of Honor awards & milestone choices',
    details: [
      'Guest of Honor awards can now be gifted to friends or family for stays up to 7 nights, conferring full Globalist benefits.',
      'Cardholders earn 5 Tier-Qualifying Nights automatically plus 2 additional nights for every $5,000 spent on the card.',
      'Milestones start at 20 qualifying nights or 35,000 base points and extend up to 150 nights.',
    ],
  },
  {
    id: 'change-chase-hyatt-biz-refresh',
    cardId: 'card-chase-world-of-hyatt-business',
    cardName: 'World of Hyatt Business Credit Card',
    issuer: 'chase',
    network: 'visa',
    title: 'Hyatt Business Card: $100 Annual Hyatt Credit & 5 EQNs per $10k Spend',
    summary:
      'Hyatt Business Card offers up to $100 in annual statement credits ($50 twice per year on Hyatt spend) and 5 Tier-Qualifying Nights for every $10,000 spent.',
    category: 'refresh',
    impact: 'positive',
    effectiveDate: '2023-09-01',
    source: 'Chase & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/new-world-of-hyatt-business-credit-card-launches/',
    newValue: '$100 Hyatt credit + accelerated elite night earning',
    details: [
      'Earn 5 Tier-Qualifying Nights toward Globalist status for every $10,000 spent in a calendar year.',
      'Spend $50,000 in a calendar year and receive 10% of your redeemed points back for the rest of the year (up to 20,000 points back).',
      'Complimentary World of Hyatt Discoverist status for primary cardholder and up to 5 employees.',
    ],
  },
  {
    id: 'change-chase-aeroplan-pay-yourself-back',
    cardId: 'card-chase-aeroplan',
    cardName: 'Aeroplan Credit Card',
    issuer: 'chase',
    network: 'mastercard',
    title: 'Aeroplan Pay Yourself Back at 1.25¢ per Point for Travel Purchases',
    summary:
      'Chase renewed the Pay Yourself Back feature allowing cardholders to redeem Aeroplan points at a fixed 1.25¢ per point to erase travel purchases (up to 50,000 points/calendar year).',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2024-01-01',
    source: 'Chase & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/chase-aeroplan-pay-yourself-back-on-travel-purchases-1-25%C2%A2-per-point/',
    newValue: '1.25¢ per point redemption on broad travel (up to $625/yr)',
    details: [
      'Valid for flights, hotels, car rentals, and other travel purchases charged to the card.',
      'Card also includes complimentary Aeroplan 25K elite status for the year opened plus subsequent year.',
      'Earn 3x points on grocery stores, dining, and direct Air Canada purchases with $95 annual fee.',
    ],
  },
  {
    id: 'change-chase-marriott-boundless-top-off',
    cardId: 'card-chase-marriott-boundless',
    cardName: 'Marriott Bonvoy Boundless Credit Card',
    issuer: 'chase',
    network: 'visa',
    title: '35,000-Point Free Night Cert Top-Off with up to 15,000 Points',
    summary:
      'Cardholders can top off their annual 35,000-point Free Night Award with up to 15,000 Marriott Bonvoy points from their account, enabling redemptions up to 50,000 points.',
    category: 'policy',
    impact: 'positive',
    effectiveDate: '2023-05-01',
    source: 'Marriott Bonvoy & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/marriott-bonvoy-free-night-award-top-off-is-live-combine-certificates-with-up-to-15k-points/',
    newValue: 'Free night award top-off up to 50,000 total points',
    details: [
      'Greatly expands redemption options to premium city hotels and beachfront resorts that price between 35,000–50,000 points.',
      'Card provides 15 Elite Night Credits annually toward Silver, Gold, and Platinum status.',
      'Earn 3x points on the first $6,000 spent combined in grocery stores, gas stations, and dining each year.',
    ],
  },
  {
    id: 'change-chase-united-club-infinite-fee',
    cardId: 'card-chase-united-club-infinite',
    cardName: 'United Club Infinite Card',
    issuer: 'chase',
    network: 'visa',
    title: 'United Club Infinite Card Annual Fee Set at $695 with Enhanced 4x Spend',
    summary:
      'Annual fee set at $695, providing full United Club membership (including Star Alliance lounge access), 4x miles on United purchases, and up to 10,000 PQP via card spend.',
    category: 'annual_fee',
    impact: 'mixed',
    effectiveDate: '2024-01-01',
    source: 'Chase & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/a-tough-pill-to-swallow-big-annual-fee-increase-on-chase-united-club-card/',
    previousValue: '$525 annual fee',
    newValue: '$695 annual fee ($100 less than a standalone United Club membership)',
    details: [
      'Full United Club membership includes primary cardholder and up to 2 guests or immediate family.',
      'Earn 25 PQP for every $500 spent on the card (up to 10,000 PQP annually toward Premier 1K status).',
      'Free 1st and 2nd checked bags for cardholder and one companion traveling on the same itinerary.',
    ],
  },
  {
    id: 'change-chase-ur-virgin-bonus-2026-11',
    cardId: 'card-chase-sapphire-preferred',
    cardName: 'Chase Sapphire Preferred & Reserve',
    issuer: 'chase',
    network: 'visa',
    title: '40% Transfer Bonus: Chase Ultimate Rewards to Virgin Atlantic Flying Club',
    summary:
      'Chase launched a limited-time 40% transfer bonus from Ultimate Rewards to Virgin Atlantic Flying Club, boosting the standard 1:1 ratio to 1:1.4 through December 30, 2026.',
    category: 'transfer_ratio',
    impact: 'positive',
    effectiveDate: '2026-11-16',
    isUpcoming: false,
    highlight: true,
    source: 'Chase Ultimate Rewards & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/40-percent-transfer-bonus-chase-ultimate-rewards-virgin-atlantic-flying-club/',
    previousValue: '1:1 ratio (1,000 Ultimate Rewards = 1,000 Virgin points)',
    newValue: '1:1.4 ratio (1,000 Ultimate Rewards = 1,400 Virgin points)',
    details: [
      'Valid from November 16, 2026 through December 30, 2026 (11:59 PM Eastern Time).',
      'Applies to Chase Sapphire Preferred, Sapphire Reserve, and Ink Business Preferred.',
      'Enables outsized redemption value on Virgin Atlantic Upper Class flights and ANA first/business partner redemptions.',
      'Transfers execute in 1,000-point increments.',
    ],
  },
  {
    id: 'change-chase-southwest-priority-refresh-2026',
    cardId: 'card-chase-southwest-priority',
    cardName: 'Southwest Rapid Rewards Priority Credit Card',
    issuer: 'chase',
    network: 'visa',
    title: 'Card Overhaul: $229 Annual Fee, 4x Southwest Multiplier & 90K Welcome Offer',
    summary:
      'Annual fee increased from $149 to $229 across the portfolio refresh (Plus to $99, Premier to $149), boosting the Southwest purchase earn rate to 4x points and launching an elevated 90,000-point welcome offer through December 2, 2026.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2026-08-01',
    isUpcoming: false,
    highlight: true,
    source: 'Chase & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/source-chase-to-increase-annual-fee-on-their-southwest-card-line/',
    previousValue: '$149 annual fee, 3x on Southwest purchases',
    newValue: '$229 annual fee, 4x on Southwest purchases, 90k sign-up offer',
    details: [
      'Annual fee increased from $149 to $229 taking effect on 2026 cardholder renewal anniversaries.',
      'Earn rate on Southwest purchases boosted from 3x to 4x points per dollar.',
      'Limited-time elevated welcome offer of 90,000 points after $3,000 spend in first 3 months through Dec 2, 2026.',
      'Eliminates the $75 annual Southwest travel credit and 4 upgraded boardings, replacing them with Preferred seat selection at booking, Extra Legroom upgrades (48h prior), Group 5 boarding, and a free first checked bag (+8 companions), while retaining 7,500 anniversary points.',
      'Earn 2x points on gas stations and restaurants (replacing legacy 2x transit/rideshare and internet/cable/streaming categories).',
    ],
  },
  {
    id: 'change-chase-aeroplan-refresh-2026',
    cardId: 'card-chase-aeroplan',
    cardName: 'Chase Aeroplan Card',
    issuer: 'chase',
    network: 'mastercard',
    title: 'Card Overhaul: $195 Annual Fee, Automatic 25K Status & $100 Air Canada Credits',
    summary:
      'Annual fee increased from $95 to $195, adding automatic Aeroplan 25K elite status, $100 in annual Air Canada statement credits ($50 semi-annual), 15% award discount on flight bookings, and 2¢/pt Pay Yourself Back for annual fee.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2026-09-10',
    isUpcoming: false,
    highlight: true,
    source: 'Chase & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/chase-aeroplan-card-refresh-115000-points-bonus-195-annual-fee-keeps-pyb-adds-air-canada-benefits/',
    previousValue: '$95 annual fee, no airline credits, status required $15k spend',
    newValue: '$195 annual fee, automatic 25K status, $100 Air Canada credits, 15% award discount',
    details: [
      'Annual fee increased to $195 for new applicants on Sept 10, 2026 (rolling to existing renewals starting Dec 1, 2026).',
      'Automatic Aeroplan 25K Elite Status for the life of the card without annual spend requirements.',
      'Up to $100 in annual Air Canada statement credits split into two $50 semi-annual windows (Jan–Jun and Jul–Dec).',
      '15% discount when redeeming Aeroplan points for eligible Air Canada award flights.',
      'Pay Yourself Back upgraded to redeem points at 2.0¢/pt toward reimbursing the $195 annual fee.',
    ],
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 5. CAPITAL ONE ECOSYSTEM CARDS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  {
    id: 'change-cap1-savor-consolidation',
    cardId: 'card-capital-one-savor',
    cardName: 'Capital One Savor Cash Rewards Credit Card',
    issuer: 'capital_one',
    network: 'mastercard',
    title: 'Lineup Consolidation: $95 Savor Discontinued, Unified $0 Fee Savor Launched',
    summary:
      'Capital One discontinued the grandfathered $95 annual fee Savor card for new applicants, rebranding the $0 fee SavorOne under the unified name "Capital One Savor Cash Rewards" with 3% dining, entertainment, streaming, and grocery stores.',
    category: 'refresh',
    impact: 'neutral',
    effectiveDate: '2024-10-22',
    highlight: true,
    source: 'Capital One & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/capital-one-savorone-rebrands-to-savor-cash-rewards-credit-card',
    previousValue: 'Two separate cards: $95 Savor (4%) and $0 SavorOne (3%)',
    newValue: 'Single unified $0 fee Capital One Savor (3% categories)',
    details: [
      'Earns 3% cash back on dining, entertainment, popular streaming services, and grocery stores (excluding superstores).',
      'Earns 8% cash back on Capital One Entertainment purchases and 5% on hotels/rental cars booked through Capital One Travel.',
      'Cash back can be converted 1:1 into Capital One miles if paired with a Venture or Venture X card.',
      'Existing $95 Savor cardholders retain their grandfathered 4% earn rate.',
    ],
  },
  {
    id: 'change-cap1-savor-uber-ended',
    cardId: 'card-capital-one-savor',
    cardName: 'Capital One Savor Cash Rewards Credit Card',
    issuer: 'capital_one',
    network: 'mastercard',
    title: 'Uber 10% Cash Back & Complimentary Uber One Benefit Concluded',
    summary:
      'The multi-year partnership offering 10% cash back on Uber and Uber Eats rides/orders and complimentary Uber One membership ended on November 14, 2024.',
    category: 'removed_benefit',
    impact: 'negative',
    effectiveDate: '2024-11-14',
    source: 'Capital One & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/free-uber-one-10-back-at-uber-and-uber-eats-with-select-capital-one-cards/',
    previousValue: '10% cash back on Uber & free Uber One membership',
    newValue: 'Standard 1% (or 3% dining on Uber Eats)',
    details: [
      'Uber rides now earn baseline 1% cash back (or miles on Venture cards).',
      'Uber Eats food delivery continues to code as dining, earning 3% cash back.',
      'Uber One complimentary subscriptions ended automatically upon expiration.',
    ],
  },
  {
    id: 'change-cap1-venture-lounge-cut',
    cardId: 'card-capital-one-venture',
    cardName: 'Capital One Venture Rewards Credit Card',
    issuer: 'capital_one',
    network: 'mastercard',
    title: 'Complimentary 2 Annual Lounge Visits Discontinued on Venture Rewards',
    summary:
      'Capital One removed the 2 complimentary annual lounge passes to Capital One Lounges or Plaza Premium lounges for standard Venture cardholders effective January 1, 2025.',
    category: 'removed_benefit',
    impact: 'negative',
    effectiveDate: '2025-01-01',
    source: 'Capital One & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/capital-one-removing-lounge-access-for-venture-rewards-spark-miles-cardholders-from-1-1-25/',
    previousValue: '2 complimentary lounge passes per year',
    newValue: 'No lounge passes included ($45 entry fee applies)',
    details: [
      'Venture cardholders can still enter Capital One Lounges at a discounted rate of $45 per visit.',
      'Cardholders seeking complimentary lounge visits must upgrade to the Venture X card ($395 fee).',
      'Venture card retains its 2x miles everywhere and $120 Global Entry / TSA PreCheck credit.',
    ],
  },
  {
    id: 'change-cap1-lounge-expansion-jfk-las',
    cardId: 'card-capital-one-venture-x',
    cardName: 'Capital One Venture X & Venture X Business',
    issuer: 'capital_one',
    network: 'visa',
    title: 'Capital One Lounge Network Expanded to New York JFK & Las Vegas (LAS)',
    summary:
      'Capital One opened brand-new flagship airport lounges at New York JFK (Terminal 4) and Las Vegas Harry Reid (Concourse D), joining DFW, IAD, and DEN.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2024-12-01',
    source: 'Capital One & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/capital-one-lounge-jfk',
    newValue: 'Flagship lounges open at JFK (T4) & LAS',
    details: [
      'Features locally curated culinary menus, specialty espresso bars, private workstations, and shower suites.',
      'Venture X and Venture X Business primary cardholders and authorized users enter free with up to 2 guests.',
      'Located airside in high-traffic international and transcontinental terminals.',
    ],
  },
  {
    id: 'change-cap1-qatar-bonus-2026-11',
    cardId: 'card-capital-one-venture-x',
    cardName: 'Capital One Venture X & Venture',
    issuer: 'capital_one',
    network: 'visa',
    title: '15% Transfer Bonus: Capital One Miles to Qatar Airways Privilege Club (Avios)',
    summary:
      'Capital One launched a 15% transfer bonus to Qatar Airways Privilege Club (Avios), boosting the standard 1:1 ratio to 1:1.15 through December 14, 2026.',
    category: 'transfer_ratio',
    impact: 'positive',
    effectiveDate: '2026-11-15',
    isUpcoming: false,
    highlight: true,
    source: 'Capital One Rewards & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/capital-one-15-transfer-bonus-to-qatar-11-15/',
    previousValue: '1:1 ratio (1,000 miles = 1,000 Qatar Avios)',
    newValue: '1:1.15 ratio (1,000 miles = 1,150 Qatar Avios)',
    details: [
      'Valid from November 15, 2026 through December 14, 2026.',
      'First direct transfer bonus from Capital One to Qatar Airways Privilege Club.',
      'Avios can be combined 1:1 with British Airways, Iberia, and Finnair Avios accounts.',
      'Outstanding value for Qatar Airways Qsuite awards to the Middle East, Africa, and Maldives.',
    ],
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 6. CITI ECOSYSTEM CARDS
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  {
    id: 'change-citi-strata-premier-launch',
    cardId: 'card-citi-strata-premier',
    cardName: 'Citi Strata Premier Card',
    issuer: 'citi',
    network: 'mastercard',
    title: 'Rebranded from Citi Premier: Added 10x Portal Earn & AA Transfers Restored',
    summary:
      'Citi replaced the Citi Premier with the Citi Strata Premier ($95 fee), adding 10x points on Citi Travel bookings and restoring direct 1:1 transfers to American Airlines.',
    category: 'refresh',
    impact: 'positive',
    effectiveDate: '2024-05-09',
    highlight: true,
    source: 'Citi & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/citi-strata-premier-now-available-earn-75k-after-4k/',
    previousValue: 'Citi Premier with no AA transfer',
    newValue: 'Strata Premier with 10x travel & 1:1 AA AAdvantage',
    details: [
      'Earn 10x ThankYou points on hotels, car rentals, and attractions booked through cititravel.com.',
      'Direct 1:1 transfer to American Airlines AAdvantage restored for Strata Premier/Elite cardholders.',
      'Retains 3x points on air travel, other hotels, restaurants, supermarkets, and gas stations/EV charging.',
      '$100 annual hotel benefit on a single hotel stay of $500+ booked through Citi Travel.',
    ],
  },
  {
    id: 'change-citi-non-premium-transfer-scale',
    cardId: 'card-citi-double-cash',
    cardName: 'Citi Double Cash & Custom Cash',
    issuer: 'citi',
    network: 'mastercard',
    title: 'Direct Transfers Scaled to 1:0.7 Ratio Without Premium Card',
    summary:
      'Cardholders holding only no-fee cards (Double Cash, Custom Cash) transfer points at a 1:0.7 scale. Combining with a Strata card unlocks full 1:1 parity.',
    category: 'transfer_ratio',
    impact: 'negative',
    effectiveDate: '2024-05-09',
    source: 'Citi ThankYou Terms & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/citi-thankyou-rewards-transfer-partners/',
    previousValue: '1:1 ratio or locked without Premier',
    newValue: '1:0.7 ratio standalone (1:1 when paired with Strata Premier)',
    details: [
      '1,000 ThankYou points from Double Cash transfer to 700 partner points/miles standalone.',
      'Pool points with a Citi Strata Premier account to transfer at full 1:1 ratio to all partners including AA.',
    ],
  },
  {
    id: 'change-citi-custom-cash-categories',
    cardId: 'card-citi-custom-cash',
    cardName: 'Citi Custom Cash Card',
    issuer: 'citi',
    network: 'mastercard',
    title: '5% Top Category Spending Cap ($500 per Billing Cycle) Enforced',
    summary:
      'Citi reaffirmed that the 5% cash back / 5x points on your highest eligible spend category automatically applies to the first $500 spent each billing cycle (then 1%).',
    category: 'earn_rate',
    impact: 'neutral',
    effectiveDate: '2023-01-01',
    source: 'Citi Cardmember Terms',
    sourceUrl: 'https://www.citi.com/credit-cards/citi-custom-cash-credit-card',
    newValue: '5% on top category up to $500/billing cycle ($25/mo max)',
    details: [
      'Eligible categories: Restaurants, gas stations, grocery stores, select travel, select transit, select streaming services, drugstores, home improvement stores, fitness clubs, live entertainment.',
      'No category activation or pre-selection required; Citi automatically detects top spend.',
      'Can be paired with Strata Premier to yield 2,500 ThankYou points per month (transferable to airline partners).',
    ],
  },
  {
    id: 'change-citi-aa-executive-refresh',
    cardId: 'card-citi-aa-executive',
    cardName: 'Citi / AAdvantage Executive World Elite Mastercard',
    issuer: 'citi',
    network: 'mastercard',
    title: 'Major Overhaul: $595 Annual Fee, Admirals Club, $120 Avis, $120 Grubhub & $120 Lyft',
    summary:
      'Fee increased from $450 to $595, adding $120 Avis/Budget car rental credits, $120 Grubhub credits ($10/mo), $120 Lyft credits ($10/mo after 3 rides), 4x on AA, and 10k Loyalty Point milestones.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2023-07-23',
    highlight: true,
    source: 'Citi, American Airlines & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/citi-aadvantage-executive-card-refresh/',
    previousValue: '$450 annual fee, no lifestyle statement credits',
    newValue: '$595 fee, Admirals Club, $360 in credits, 4x AA, AU fee $175',
    details: [
      'Full Admirals Club airport lounge membership for primary cardholder (access for immediate family or up to 2 guests).',
      'Up to $120 back per calendar year on eligible Avis or Budget car rentals.',
      'Up to $120 Grubhub statement credit ($10 per monthly billing statement).',
      'Up to $120 Lyft statement credit ($10 per month after taking 3 eligible rides).',
      'Earn 4x AAdvantage miles on eligible American Airlines purchases (10x on hotels/cars booked through AA).',
      'Earn 10,000 Loyalty Point bonus after spending $40,000, and another 10,000 after $90,000.',
      'Authorized user fee set to $175 for up to 3 authorized users (each getting Admirals Club lounge access).',
    ],
  },
  {
    id: 'change-citi-aa-plat-select-bag-perk',
    cardId: 'card-citi-aa-platinum-select',
    cardName: 'Citi / AAdvantage Platinum Select World Elite Mastercard',
    issuer: 'citi',
    network: 'mastercard',
    title: 'AAdvantage Platinum Select: First Checked Bag Free for Cardholder & 4 Companions',
    summary:
      'Reaffirmed first checked bag free on domestic American Airlines flights for the primary cardholder and up to 4 travel companions on the same reservation ($99 fee, $0 intro 1st yr).',
    category: 'policy',
    impact: 'positive',
    effectiveDate: '2023-03-01',
    source: 'American Airlines Baggage Terms',
    sourceUrl: 'https://creditcards.aa.com/credit-cards/citi-aadvantage-platinum-select-world-elite-mastercard/',
    newValue: 'Free first checked bag for up to 5 passengers',
    details: [
      'Saves up to $400 round-trip for a family of 5 on domestic itineraries ($40 per bag each way).',
      'Does not require paying for the ticket with the card; having the card linked to your AAdvantage number is sufficient.',
      'Includes Preferred Boarding (Group 5) on all American Airlines flights.',
    ],
  },
  {
    id: 'change-citi-aa-executive-refresh-2026',
    cardId: 'card-citi-aa-executive',
    cardName: 'Citi / AAdvantage Executive World Elite Mastercard',
    issuer: 'citi',
    network: 'mastercard',
    title: 'Annual Fee Raised to $695 with $500 AA Vacations Credit, $200 inKind Dining & Status Perks',
    summary:
      'Annual fee increased from $595 to $695, introducing up to $500 in annual AA Vacations package credits ($250 semi-annual), $200 in annual inKind dining credits, Omni Hotels Champion status, and Avis President’s Club status; removed the $10 monthly Grubhub credit.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2026-08-15',
    isUpcoming: false,
    highlight: true,
    source: 'Citi, AAdvantage & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/citi-refreshes-american-airlines-executive-card-695-annual-fee-new-benefits/',
    previousValue: '$595 annual fee, $120 Grubhub credit',
    newValue: '$695 annual fee, $500 AA Vacations credit, $200 inKind credit, Omni/Avis status',
    details: [
      'Annual fee raised to $695; authorized user fee remains $175 for up to 3 authorized users.',
      'Up to $500 in statement credits annually for American Airlines Vacations packages ($250 semi-annually: Jan–Jun and Jul–Dec).',
      'Up to $200 in annual inKind dining statement credits ($100 semi-annually).',
      'Complimentary Omni Hotels Champion status with free night qualification and Avis President’s Club rental status.',
      'Discontinued the $10 monthly Grubhub credit ($120/yr value).',
      'Retains full Admirals Club lounge membership for primary cardholder and immediate family or up to 2 guests.',
    ],
  },
  {
    id: 'change-citi-turkish-bonus-2026-11',
    cardId: 'card-citi-strata-premier',
    cardName: 'Citi Strata Premier & ThankYou Cards',
    issuer: 'citi',
    network: 'mastercard',
    title: '40% Transfer Bonus: Citi ThankYou Points to Turkish Airlines Miles & Smiles',
    summary:
      'Citi is offering a 40% transfer bonus to Turkish Airlines Miles & Smiles (1:1.4 ratio; capped at 50,000 bonus miles) through November 30, 2026.',
    category: 'transfer_ratio',
    impact: 'positive',
    effectiveDate: '2026-11-01',
    isUpcoming: false,
    highlight: true,
    source: 'Citi ThankYou Rewards & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/citi-thankyou-points-40-transfer-bonus-to-turkish-airlines-miles-smiles-11-4/',
    previousValue: '1:1 ratio (1,000 Citi points = 1,000 Turkish miles)',
    newValue: '1:1.4 ratio (1,000 Citi points = 1,400 Turkish miles)',
    details: [
      'Valid from November 1, 2026 through November 30, 2026 (Türkiye time).',
      'Capped at a maximum bonus of 50,000 miles (full bonus applies to first 125,000 points transferred).',
      'Excellent redemption value for domestic United flights (from 7,500 miles) and transatlantic business class.',
    ],
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 7. BILT REWARDS ECOSYSTEM
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  {
    id: 'change-bilt-rent-day-10k-cap',
    cardId: 'card-bilt-mastercard',
    cardName: 'Bilt Mastercard',
    issuer: 'bilt',
    network: 'mastercard',
    title: 'Rent Day Double Points Capped at Maximum 10,000 Bonus Points per Month',
    summary:
      'Bilt capped the double points promotion on Rent Day (1st of every month: 6x dining, 4x travel, 2x other) at 10,000 bonus points per month (down from previous 100,000 cap).',
    category: 'earn_rate',
    impact: 'negative',
    effectiveDate: '2024-10-01',
    highlight: true,
    source: 'Bilt Rewards & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/bilt-lowers-max-rent-day-earn-to-1000-points-each-month-excludes-tax-payments-starts-october/',
    previousValue: '100,000 bonus points cap per Rent Day',
    newValue: '10,000 bonus points cap per Rent Day',
    details: [
      'Rent payments continue to earn 1x points (up to 100,000 points per calendar year) and do not count toward the 10,000 bonus point cap.',
      'Applies to the bonus portion of double points (e.g., dining pays 3x base + 3x bonus up to 10k bonus points).',
      'Cardholders must make 5 transactions per statement cycle to earn points across all spend categories.',
    ],
  },
  {
    id: 'change-bilt-aa-partnership-ended',
    cardId: 'card-bilt-mastercard',
    cardName: 'Bilt Mastercard',
    issuer: 'bilt',
    network: 'mastercard',
    title: 'American Airlines AAdvantage Transfer Partnership Concluded',
    summary:
      'Bilt Rewards and American Airlines ended their direct 1:1 transfer partnership on June 24, 2024.',
    category: 'transfer_partner',
    impact: 'negative',
    effectiveDate: '2024-06-24',
    highlight: true,
    source: 'Bilt Rewards & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/american-airlines-bilt-end-partnership/',
    previousValue: '1:1 direct transfers to AAdvantage',
    newValue: 'Partner removed from Bilt Rewards',
    details: [
      'Bilt was the only transferable bank points currency offering 1:1 transfers to American Airlines.',
      'Cardholders seeking AA awards must now earn through Citi AAdvantage cards, Barclays, or Citi Strata Premier transfers.',
    ],
  },
  {
    id: 'change-bilt-alaska-added',
    cardId: 'card-bilt-mastercard',
    cardName: 'Bilt Mastercard',
    issuer: 'bilt',
    network: 'mastercard',
    title: 'Alaska Airlines Mileage Plan Added as Exclusive 1:1 Transfer Partner',
    summary:
      'Bilt added Alaska Airlines Mileage Plan as a 1:1 transfer partner, becoming the exclusive transferable points currency with direct Alaska transfers.',
    category: 'transfer_partner',
    impact: 'positive',
    effectiveDate: '2024-03-21',
    highlight: true,
    source: 'Bilt Rewards & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/bilt-adds-alaska-airlines-as-transfer-partner-offering-3x-on-rent-payments/',
    newValue: '1:1 transfer ratio to Alaska Mileage Plan',
    details: [
      'Unlocks one of the most valuable airline award programs in the industry for oneworld and partner redemptions.',
      'Bilt cardholders paying rent with an Alaska Airlines Visa card through the Bilt portal earn 3x Alaska miles.',
      'Transfers process instantly in 1,000-point increments.',
    ],
  },
  {
    id: 'change-bilt-spirit-added',
    cardId: 'card-bilt-mastercard',
    cardName: 'Bilt Mastercard',
    issuer: 'bilt',
    network: 'mastercard',
    title: 'Spirit Airlines Free Spirit Added as Transfer Partner',
    summary:
      'Bilt Rewards added Spirit Airlines Free Spirit as a 1:1 transfer partner, expanding its airline portfolio to 20 partners.',
    category: 'transfer_partner',
    impact: 'positive',
    effectiveDate: '2025-12-01',
    source: 'Bilt Rewards & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/bilt-adds-spirit-airlines-as-transfer-partner/',
    newValue: '1:1 transfer ratio to Spirit Free Spirit',
    details: [
      'Spirit Free Spirit is an independent loyalty program offering dynamic pricing on budget domestic routes.',
      'Transfers process at 1:1 ratio with standard Bilt minimum transfer requirements.',
      'Bilt remains the only major U.S. bank points program with a direct Spirit transfer partnership.',
    ],
  },
  {
    id: 'change-bilt-tap-portugal-added',
    cardId: 'card-bilt-mastercard',
    cardName: 'Bilt Mastercard',
    issuer: 'bilt',
    network: 'mastercard',
    title: 'TAP Air Portugal Miles&Go Added as 1:1 Transfer Partner',
    summary:
      'Bilt Rewards added Star Alliance member TAP Air Portugal Miles&Go as a direct 1:1 points transfer partner.',
    category: 'transfer_partner',
    impact: 'positive',
    effectiveDate: '2024-08-01',
    source: 'Bilt Rewards & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/bilt-adds-accor-live-limitless-and-tap-air-portugal-as-transfer-partners/',
    newValue: '1:1 transfer ratio to TAP Miles&Go',
    details: [
      'TAP provides competitive transatlantic award pricing to Lisbon, Porto, and connecting European destinations.',
      'Expands Star Alliance redemption routing alongside Air Canada Aeroplan, United, Avianca, and Turkish Miles&Smiles.',
    ],
  },
  {
    id: 'change-bilt-dining-neighborhood',
    cardId: 'card-bilt-mastercard',
    cardName: 'Bilt Mastercard',
    issuer: 'bilt',
    network: 'mastercard',
    title: 'Bilt Neighborhood Dining Expanded: 5x to 10x Points at Partner Restaurants',
    summary:
      'Bilt expanded its Neighborhood Dining program nationwide, allowing members to earn 5x to 10x points at thousands of local partner restaurants on any card linked in Bilt Wallet.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2024-04-01',
    source: 'Bilt Dining & One Mile at a Time',
    sourceUrl: 'https://onemileatatime.com/news/bilt-dining-20000-restaurants/',
    newValue: '5x to 10x bonus points stacking with underlying cards',
    details: [
      'Points stack on top of the underlying card’s regular earnings (e.g. 10x Bilt + 4x Amex Gold = 14x total points).',
      'Reservations booked through Bilt Dining unlock extra bonus point promotions on Rent Day.',
    ],
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 8. WELLS FARGO ECOSYSTEM
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  {
    id: 'change-wf-autograph-journey-launch',
    cardId: 'card-wf-autograph-journey',
    cardName: 'Wells Fargo Autograph Journey',
    issuer: 'wells_fargo',
    network: 'visa',
    title: 'New Travel Card Launched: 5x Hotels, 4x Airfare & $50 Annual Airline Credit',
    summary:
      'Wells Fargo debuted Autograph Journey ($95 annual fee) alongside a brand-new points transfer program featuring 6 airlines and 2 hotel partners.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2024-03-20',
    highlight: true,
    source: 'Wells Fargo & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/wells-fargo-launches-wells-fargo-autograph-journey-card-with-60000-points-signup-bonus/',
    newValue: '$95 fee, 5x hotels, 4x airlines, $50 airline credit',
    details: [
      'Earn 5x on hotels, 4x on airlines, 3x on other travel and dining, and 1x on other purchases.',
      'Annual $50 statement credit on airline ticket purchases ($50 minimum transaction).',
      'Launched Wells Fargo Points Transfer: 1:1 to Flying Blue, Avianca, British Airways, and 1:2 to Choice Hotels.',
    ],
  },
  {
    id: 'change-wf-points-transfer-launch',
    cardId: 'card-wf-autograph',
    cardName: 'Wells Fargo Rewards Points Transfer Program',
    issuer: 'wells_fargo',
    network: 'visa',
    title: 'Points Transfer Program Launched: 1:1 to 6 Airlines & 1:2 to Choice Hotels',
    summary:
      'Wells Fargo launched its inaugural points transfer platform for Autograph cardholders, offering 1:1 transfers to major airlines and an industry-leading 1:2 ratio to Choice Privileges.',
    category: 'transfer_partner',
    impact: 'positive',
    effectiveDate: '2024-04-04',
    highlight: true,
    source: 'Wells Fargo & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/wells-fargo-launches-transfer-partners/',
    newValue: '1:1 airline transfers + 1:2 Choice Privileges',
    details: [
      'Airlines (1:1): Air France-KLM Flying Blue, Avianca LifeMiles, British Airways Executive Club, Aer Lingus AerClub, Iberia Plus, Virgin Red.',
      'Hotels: Choice Privileges (1:2 ratio — 1,000 WF points = 2,000 Choice points) and Wyndham Rewards (1:1).',
      'Accessible from both the $0 annual fee Autograph and $95 Autograph Journey.',
    ],
  },
  {
    id: 'change-wf-attune-launch',
    cardId: 'card-wf-attune',
    cardName: 'Wells Fargo Attune Card',
    issuer: 'wells_fargo',
    network: 'mastercard',
    title: 'Wells Fargo Attune Launched: 4% Unlimited Cash Back on Wellness, Fitness & Transit',
    summary:
      'Wells Fargo introduced Attune ($0 annual fee), offering unlimited 4% cash back on self-care, wellness, salons, gyms, concerts, sporting events, pet shops, and public transit.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2024-06-06',
    source: 'Wells Fargo & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/wells-fargo-launches-attune-world-elite-mastercard-100-bonus-4-on-select-categories-no-af/',
    newValue: '$0 fee, 4% cash back on self-care, entertainment & transit',
    details: [
      'Covers fitness clubs, yoga studios, beauty salons, barbers, spas, sporting events, theater, concerts, bookstores, pet stores, veterinary services, and EV charging.',
      'Cash rewards can be pooled into Wells Fargo Rewards and transferred to airline/hotel partners via an Autograph card.',
    ],
  },
  {
    id: 'change-wf-rewards-pooling-eliminated-2026',
    cardId: 'card-wf-autograph-journey',
    cardName: 'Wells Fargo Autograph Journey & Autograph',
    issuer: 'wells_fargo',
    network: 'visa',
    title: 'Wells Fargo Rewards Account Isolation: Automatic Pooling Discontinued Across Cards',
    summary:
      'Wells Fargo eliminated automatic pooling of rewards balances between multiple credit cards held by the same customer, requiring cardholders to manage and redeem points on a per-card basis.',
    category: 'policy',
    impact: 'negative',
    effectiveDate: '2026-08-01',
    isUpcoming: false,
    highlight: false,
    source: 'Wells Fargo & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/wells-fargo-making-changes-to-credit-cards-rewards-accounts-no-longer-combined/',
    previousValue: 'Automatic balance pooling across all Wells Fargo rewards accounts',
    newValue: 'Card-isolated rewards accounts; rewards balances must be redeemed separately',
    details: [
      'Cardholders with multiple Wells Fargo credit cards (such as Autograph Journey and Active Cash) must now track rewards separately for each individual card.',
      'Follows the earlier elimination of customer-to-customer rewards sharing and pooling.',
      'Transfer partner redemption options must be initiated directly from eligible transfer cards (e.g. Autograph or Autograph Journey).',
    ],
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 9. U.S. BANK ECOSYSTEM
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  {
    id: 'change-usbank-altitude-reserve-partners',
    cardId: 'card-usbank-altitude-reserve',
    cardName: 'U.S. Bank Altitude Reserve Visa Infinite',
    issuer: 'us_bank',
    network: 'visa',
    title: 'First-Ever Transfer Partners Launched: Flying Blue, LifeMiles, Qantas 1:1',
    summary:
      'U.S. Bank launched airline & hotel transfers for Altitude Reserve: Air France-KLM Flying Blue (1:1), Avianca LifeMiles (1:1), Qantas (1:1), Ethiopian (1:1), and Accor (2:1).',
    category: 'transfer_partner',
    impact: 'positive',
    effectiveDate: '2026-08-01',
    highlight: true,
    source: 'U.S. Bank & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/us-bank-launches-transfer-partners-now-transfer-to-accor-qantas-flying-blue-ethiopian-and-avianca/',
    newValue: '1:1 transfers to 4 airlines + 2:1 to Accor',
    details: [
      'Transforms the card from purely fixed-value redemptions into a transferable currency.',
      'Retains 3x points on direct travel and mobile wallet spend (capped at $5,000/month as of Dec 15, 2025).',
      'Card was closed to new applications in November 2024; existing cardholders retain all benefits and transfer capabilities.',
    ],
  },
  {
    id: 'change-usbank-altitude-connect-fee-zero',
    cardId: 'card-usbank-altitude-connect',
    cardName: 'U.S. Bank Altitude Connect Visa Signature',
    issuer: 'us_bank',
    network: 'visa',
    title: 'Altitude Connect Annual Fee Slashed from $95 to $0 Permanently',
    summary:
      'U.S. Bank permanently eliminated the $95 annual fee on Altitude Connect ($0 fee), maintaining 4x on travel and gas/EV charging (up to $1k/qtr), $100 Global Entry credit, and 4 Priority Pass visits/year.',
    category: 'refresh',
    impact: 'positive',
    effectiveDate: '2024-09-09',
    highlight: true,
    source: 'U.S. Bank & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/u-s-bank-announces-major-changes-coming-to-the-altitude-connect-card-removes-annual-fee/',
    previousValue: '$95 annual fee, 4 lounge visits',
    newValue: '$0 annual fee, 4x travel/gas, $100 Global Entry/TSA credit, 4 Priority Pass visits',
    details: [
      'Earn 4x points on travel and at gas stations / EV charging stations (up to $1,000 spend per calendar quarter).',
      'Retains up to $100 statement credit for Global Entry or TSA PreCheck application fees every 4 years on a $0 annual fee card.',
      'Retains 4 complimentary Priority Pass Select visits per membership year (including Priority Pass restaurants).',
    ],
  },
  {
    id: 'change-usbank-cash-plus-categories',
    cardId: 'card-usbank-cash-plus',
    cardName: 'U.S. Bank Cash+ Visa Signature',
    issuer: 'us_bank',
    network: 'visa',
    title: 'Cash+ 5% Quarterly Choice Categories Maintained Across Home Utilities & Internet',
    summary:
      'U.S. Bank reaffirmed the 5% cash back on your choice of two categories each quarter on up to $2,000 in combined spend ($100 cash back per quarter).',
    category: 'earn_rate',
    impact: 'neutral',
    effectiveDate: '2024-01-01',
    source: 'U.S. Bank Cash+ Terms',
    sourceUrl: 'https://www.usbank.com/credit-cards/cash-plus-visa-signature-credit-card.html',
    newValue: '5% on two categories up to $2,000 quarterly ($400/yr value)',
    details: [
      'Popular categories include Home Utilities, Cell Phone Providers, TV/Internet/Streaming, Gyms/Fitness, and Furniture Stores.',
      'One of the only cards in the industry offering 5% cash back on recurring utility electric, water, and gas bills with zero annual fee.',
    ],
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 10. BANK OF AMERICA & BARCLAYS ECOSYSTEM
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  {
    id: 'change-boa-alaska-refresh',
    cardId: 'card-boa-alaska-airlines',
    cardName: 'Alaska Airlines Visa Signature Credit Card',
    issuer: 'bank_of_america',
    network: 'visa',
    title: 'Alaska Visa Overhaul: $95 Fee, Companion Fare Requires $6,000 Annual Spend',
    summary:
      'Fee adjusted to $95; the Famous Companion Fare ($99 + taxes) now requires $6,000 in annual spend each anniversary year to unlock; added priority boarding and 20% inflight savings.',
    category: 'refresh',
    impact: 'mixed',
    effectiveDate: '2023-01-18',
    highlight: true,
    source: 'Bank of America, Alaska & TPG',
    sourceUrl: 'https://thepointsguy.com/news/alaska-airlines-credit-cards-perks-restrictions-annual-fee/',
    previousValue: '$75 fee, no minimum spend for companion fare',
    newValue: '$95 fee, $6,000 spend requirement for companion fare upon renewal',
    details: [
      'First-year companion fare received with welcome offer without the $6,000 spend requirement.',
      'Priority boarding on Alaska flights for cardholder and up to 6 companions on the same reservation.',
      'First checked bag free on Alaska flights for cardholder and up to 6 companions.',
      '$100 discount on an annual Alaska Lounge+ membership.',
      'Earn 3x miles on eligible Alaska Airlines purchases and 2x on gas, EV, cable, and local transit.',
    ],
  },
  {
    id: 'change-boa-alaska-hawaiian-1to1',
    cardId: 'card-boa-alaska-airlines',
    cardName: 'Alaska Airlines & Hawaiian Airlines Programs',
    issuer: 'bank_of_america',
    network: 'visa',
    title: 'Alaska Mileage Plan & Hawaiian HawaiianMiles 1:1 Points Transfer Integration',
    summary:
      'Following the merger completion, Alaska and Hawaiian launched instant 1:1 points transfers between Mileage Plan and HawaiianMiles, unlocking seamless inter-island and transpacific redemptions.',
    category: 'transfer_partner',
    impact: 'positive',
    effectiveDate: '2024-09-24',
    highlight: true,
    source: 'Alaska, Hawaiian & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/hawaiian-airline-miles-transfer-to-alaska-airline-miles-11-now-live/',
    newValue: '1:1 instant point transfers between Alaska and Hawaiian',
    details: [
      'Members can transfer points seamlessly in both directions with no fees or conversion loss.',
      'Maintains both co-branded credit card products and enables status matching across programs.',
    ],
  },
  {
    id: 'change-boa-ccr-preferred-rewards',
    cardId: 'card-boa-customized-cash',
    cardName: 'Bank of America Customized Cash Rewards',
    issuer: 'bank_of_america',
    network: 'visa',
    title: 'Customized Cash Rewards Delivers up to 5.25% Cash Back via Preferred Rewards',
    summary:
      'Bank of America’s Preferred Rewards Platinum Honors tier boosts the 3% choice category to 5.25% cash back and 2% grocery/wholesale clubs to 3.50% (on up to $2,500 quarterly spend).',
    category: 'earn_rate',
    impact: 'positive',
    effectiveDate: '2024-01-01',
    source: 'Bank of America Preferred Rewards',
    sourceUrl: 'https://www.bankofamerica.com/credit-cards/products/cash-back-credit-card/',
    newValue: 'Up to 5.25% cash back on choice category ($0 annual fee)',
    details: [
      'Requires $100,000+ in combined balances across Bank of America deposits and Merrill investment accounts for Platinum Honors (75% boost).',
      'Choice categories include Online Shopping, Dining, Gas/EV, Travel, Drugstores, and Home Improvement.',
      'Online Shopping category codes very broadly, making this one of the highest-yielding no-annual-fee cards in the nation.',
    ],
  },
  {
    id: 'change-barclays-aa-aviator-red-rules',
    cardId: 'card-barclays-aviator-red',
    cardName: 'AAdvantage Aviator Red World Elite Mastercard',
    issuer: 'barclays',
    network: 'mastercard',
    title: 'Barclays AAdvantage Aviator Red: First Checked Bag & $25 Wi-Fi Credit Maintained',
    summary:
      'Barclays confirmed continued servicing and full benefits for Aviator Red cardholders: first checked bag free, $25 annual inflight Wi-Fi credit, and preferred boarding ($99 fee).',
    category: 'policy',
    impact: 'neutral',
    effectiveDate: '2024-05-01',
    source: 'Barclays & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/american-airlines-citi-exclusive-partner-barclay-leaving/',
    newValue: 'Existing accounts fully serviced with $25 Wi-Fi credit',
    details: [
      'Card remains closed to new public applications as Citi solidifies primary issuing exclusivity with American Airlines.',
      'First checked bag free on domestic American Airlines itineraries for cardholder and up to 4 companions.',
      'Up to $25 back per calendar year on inflight Wi-Fi purchases on American Airlines flights.',
      '25% savings as statement credit on inflight food and beverage purchases.',
    ],
  },

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // 11. REGULATORY & CROSS-NETWORK POLICIES
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  {
    id: 'change-global-entry-fee-hike-120',
    cardName: 'Cross-Issuer Travel Cards',
    issuer: 'custom',
    title: 'Federal Global Entry Application Fee Increased to $120; Card Credits Raised',
    summary:
      'U.S. Customs and Border Protection increased the Global Entry application fee from $100 to $120. Major card issuers updated their statement credit reimbursements to match the full $120 fee.',
    category: 'policy',
    impact: 'positive',
    effectiveDate: '2024-10-01',
    highlight: true,
    source: 'U.S. CBP & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/global-entry-to-increase-fee-to-120-penfed-capital-one-american-express-barclays-chase-citi-to-increase-fee-reimbursement/',
    previousValue: '$100 application fee / statement credit',
    newValue: '$120 application fee / statement credit (effective Oct 1, 2024)',
    details: [
      'Global Entry includes full TSA PreCheck benefits and expedited entry upon return to the United States.',
      'Covers cards from American Express, Chase, Capital One, Citi, Bank of America, and U.S. Bank.',
      'Statement credit triggers automatically when paying the $120 fee with an eligible card.',
    ],
  },
  {
    id: 'change-clear-plus-fee-hike-199',
    cardName: 'Premium Travel Cards (Amex Platinum / Aspire / Green)',
    issuer: 'amex',
    network: 'amex',
    title: 'CLEAR Plus Annual Membership Increased to $199; Card Credits Matched',
    summary:
      'CLEAR increased its annual membership price from $189 to $199. American Express increased statement credits across consumer and business cards to match the full $199 fee.',
    category: 'policy',
    impact: 'neutral',
    effectiveDate: '2024-02-01',
    source: 'American Express, CLEAR & TPG',
    sourceUrl: 'https://thepointsguy.com/news/amex-clear-plus-credit-increase/',
    previousValue: '$189 annual fee and statement credit',
    newValue: '$199 annual fee and statement credit',
    details: [
      'Applies to The Platinum Card from American Express, Business Platinum, Amex Green, and Hilton Honors Aspire.',
      'Enables expedited biometric screening at dedicated airport security lines across more than 50 U.S. airports.',
    ],
  },
  {
    id: 'change-industry-pp-non-lounge-elimination',
    cardName: 'Industry Travel Card Portfolios',
    issuer: 'custom',
    title: 'Priority Pass Non-Lounge Experiences (Restaurants/Spas) Discontinued Across Banks',
    summary:
      'Major credit card issuers (Capital One, Chase, American Express) systematically eliminated Priority Pass restaurant, cafe, and spa dining credits ($28/guest), limiting memberships strictly to airport lounges.',
    category: 'removed_benefit',
    impact: 'negative',
    effectiveDate: '2024-07-01',
    highlight: true,
    source: 'Priority Pass & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/chase-sapphire-reserve-chase-ritz-carlton-lose-priority-pass-restaurant-access/',
    previousValue: '$28 restaurant dining credit per person on Priority Pass',
    newValue: 'Lounge and sleep pod access only (no restaurant credits)',
    details: [
      'Capital One discontinued restaurant access on Venture X in January 2023.',
      'Chase discontinued restaurant access on Sapphire Reserve and Ritz-Carlton in July 2024.',
      'Only select cards like U.S. Bank Altitude Reserve and Bank of America Premium Rewards Elite retain restaurant credits.',
    ],
  },
  {
    id: 'change-penfed-pathfinder-fee-waiver-cut-2026',
    cardName: 'PenFed Pathfinder Rewards Visa Signature',
    issuer: 'custom',
    network: 'visa',
    title: 'PenFed Pathfinder $95 Annual Fee Waiver Discontinued for Honors Advantage Members',
    summary:
      'PenFed eliminated the complete $95 annual fee waiver previously extended to Honors Advantage members, instituting a mandatory $95 annual fee across all account holders.',
    category: 'annual_fee',
    impact: 'negative',
    effectiveDate: '2026-09-28',
    isUpcoming: false,
    highlight: false,
    source: 'PenFed Credit Union & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/penfed-to-remove-annual-fee-waiver-on-pathfinder/',
    previousValue: '$0 annual fee with Honors Advantage status',
    newValue: '$95 mandatory annual fee regardless of Honors Advantage qualification',
    details: [
      'Effective September 28, 2026, Honors Advantage members no longer receive an automatic annual fee waiver.',
      'The card retains its $100 annual domestic airline incidental statement credit and Global Entry/TSA PreCheck credit.',
      'No longer functions as a fee-free keeper card for airline fee reimbursement.',
    ],
  },
  {
    id: 'change-chase-csr-fee-hike-795',
    cardId: 'card-chase-sapphire-reserve',
    cardName: 'Chase Sapphire Reserve',
    issuer: 'chase',
    network: 'visa',
    title: 'Chase Sapphire Reserve Annual Fee Increased to $795 with Expanded Travel Ecosystem',
    summary:
      'Chase updated the Sapphire Reserve annual fee to $795, retaining the flexible $300 annual travel credit, primary auto rental coverage, and expanding access across the proprietary Chase Sapphire Lounge network.',
    category: 'annual_fee',
    impact: 'mixed',
    effectiveDate: '2025-06-25',
    highlight: true,
    source: 'Chase & The Points Guy',
    sourceUrl: 'https://thepointsguy.com/news/chase-sapphire-reserve-refresh-795-annual-fee/',
    previousValue: '$550 annual fee',
    newValue: '$795 annual fee with expanded Sapphire Lounge access',
    details: [
      'Retains the $300 annual travel credit automatically credited against eligible travel purchases each cardmember year.',
      'Full access to Chase Sapphire Lounges by The Club (BOS, JFK, LGA, PHX, SAN, LAS, PHL) and Priority Pass Select lounges.',
      'Complimentary DoorDash DashPass and $25/month ($300/yr) DoorDash credits extended through December 2027.',
      'Global Entry, TSA PreCheck, or NEXUS credit of up to $120 every 4 years.',
    ],
  },
  {
    id: 'change-chase-united-quest-fee-350',
    cardId: 'card-chase-united-quest',
    cardName: 'United Quest Card',
    issuer: 'chase',
    network: 'visa',
    title: 'United Quest Card Annual Fee Set at $350 with $200 TravelBank & Partner Credits',
    summary:
      'Chase and United Airlines set the United Quest Card annual fee at $350, replacing the $125 United credit with $200 in annual United TravelBank cash plus Instacart, Rideshare, JSX, Renowned Hotels, and Avis/Budget credits.',
    category: 'annual_fee',
    impact: 'mixed',
    effectiveDate: '2025-01-23',
    source: 'Chase, United & Doctor of Credit',
    sourceUrl: 'https://www.doctorofcredit.com/chase-united-quest-card-changes-350-annual-fee/',
    previousValue: '$250 annual fee, $125 United purchase credit',
    newValue: '$350 annual fee, $200 TravelBank + $660 in partner credits',
    details: [
      '$200 in annual United TravelBank cash for United flight purchases each cardmember year.',
      'Adds $15/mo Instacart ($180/yr), $100/yr Rideshare credit, $150/yr JSX credit, $150/yr Renowned Hotels credit, and $80/yr Avis/Budget TravelBank cash.',
      'Two 5,000-mile award flight credits back (10,000 miles total) and 1,000 annual bonus PQPs.',
      'Free first and second checked bags for cardholder and one companion traveling on the same reservation.',
    ],
  },
  {
    id: 'change-boa-atmos-rewards-launch',
    cardName: 'Bank of America Atmos Rewards Portfolio',
    issuer: 'bank_of_america',
    network: 'visa',
    title: 'Bank of America Launches Atmos Rewards Card Suite for Unified Alaska-Hawaiian Program',
    summary:
      'Bank of America and the newly unified Atmos Rewards program (combining Alaska Airlines and Hawaiian Airlines) launched the Atmos Rewards Ascent Visa Signature, Summit Visa Infinite, and refreshed Business cards.',
    category: 'refresh',
    impact: 'positive',
    effectiveDate: '2026-11-15',
    highlight: true,
    source: 'Bank of America, Atmos & TPG',
    sourceUrl: 'https://thepointsguy.com/news/alaska-airlines-hawaiian-airlines-atmos-rewards-summit-card/',
    previousValue: 'Separate Alaska Airlines and Hawaiian Airlines card lineups',
    newValue: 'Unified Atmos Rewards Ascent ($95), Summit Visa Infinite ($395), and Business ($195) cards',
    details: [
      'Atmos Rewards Ascent Visa Signature features 3x airline earning and the Famous Companion Fare from $99 + taxes ($95 AF).',
      'Atmos Rewards Summit Visa Infinite introduces premium airport lounge access, $120 Global Entry credit, and fast-track elite status ($395 AF).',
      'Atmos Rewards Visa Business Card features up to 10x points through Atmos for Business booking portals and flexible employee expense controls ($195 AF).',
      'Full 1:1 cross-airline redemption flexibility across Alaska, Hawaiian, and oneworld alliance partners.',
    ],
  },
  {
    id: 'change-bilt-rent-day-jetblue-dec2026',
    cardId: 'card-bilt-mastercard',
    cardName: 'Bilt Mastercard & Bilt Rewards',
    issuer: 'bilt',
    network: 'mastercard',
    title: 'Bilt Rewards December 2026 Rent Day: JetBlue Mosaic Status Match & Statement Credit Bonus',
    summary:
      'Bilt announced its December 1, 2026 Rent Day featuring a 90-day JetBlue Mosaic elite status match challenge alongside an up to 100% statement credit redemption boost running through December 2.',
    category: 'new_benefit',
    impact: 'positive',
    effectiveDate: '2026-12-01',
    isUpcoming: true,
    highlight: true,
    source: 'Bilt Rewards & Frequent Miler',
    sourceUrl: 'https://frequentmiler.com/bilt-rent-day-up-to-a-100-bonus-when-using-points-for-a-statement-credit-jetblue-status-match/',
    newValue: '90-day JetBlue Mosaic status challenge + up to 100% statement credit redemption bonus',
    details: [
      '90-day JetBlue Mosaic status challenge: Bilt Blue members match to Mosaic 1 (10,000 pt transfer required); Silver and Gold match to Mosaic 1 and Platinum to Mosaic 2 with no transfer required.',
      'Targeted statement credit redemption bonus offering 25% (Blue), 50% (Obsidian), or 100% (Palladium) bonus value running Nov 20 – Dec 2, 2026.',
      'Standard Rent Day double points (excluding rent/mortgage) on December 1: 6x dining, 4x travel, 2x other (up to 1,000 bonus points).',
    ],
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function getCategoryLabel(category: CardChangeCategory): string {
  switch (category) {
    case 'annual_fee':
      return 'Annual Fee';
    case 'new_benefit':
      return 'New Benefit';
    case 'removed_benefit':
      return 'Removed Benefit';
    case 'transfer_partner':
      return 'Transfer Partner';
    case 'transfer_ratio':
      return 'Ratio Change';
    case 'earn_rate':
      return 'Earn Multiplier';
    case 'policy':
      return 'Policy Update';
    case 'refresh':
      return 'Card Overhaul';
    default:
      return category;
  }
}

export function getImpactBadgeInfo(impact: CardChangeImpact): {
  label: string;
  variant: 'success' | 'destructive' | 'warning' | 'secondary' | 'outline';
} {
  switch (impact) {
    case 'positive':
      return { label: 'Added Perk', variant: 'success' };
    case 'negative':
      return { label: 'Devaluation', variant: 'destructive' };
    case 'mixed':
      return { label: 'Fee & Perk Overhaul', variant: 'warning' };
    case 'neutral':
      return { label: 'Policy Update', variant: 'secondary' };
  }
}

export interface CardChangeFilterOptions {
  query?: string;
  issuer?: string;
  category?: string;
  impact?: string;
  walletOnly?: boolean;
  walletCardIds?: Set<string>;
  cardId?: string;
}

function normalizeSearchText(str: string): string {
  return str
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterCardChanges(
  changes: CreditCardChange[],
  options: CardChangeFilterOptions
): CreditCardChange[] {
  return changes.filter((change) => {
    if (options.walletOnly && options.walletCardIds) {
      if (!change.cardId || !options.walletCardIds.has(change.cardId)) {
        return false;
      }
    }

    if (options.cardId && options.cardId !== 'all') {
      if (change.cardId !== options.cardId) return false;
    }

    if (options.issuer && options.issuer !== 'all') {
      if (change.issuer !== options.issuer) return false;
    }

    if (options.category && options.category !== 'all') {
      if (change.category !== options.category) return false;
    }

    if (options.impact && options.impact !== 'all') {
      if (change.impact !== options.impact) return false;
    }

    if (options.query && options.query.trim()) {
      const qRaw = options.query.toLowerCase().trim();
      const qNorm = normalizeSearchText(options.query);
      const fields: (string | undefined)[] = [
        change.cardName,
        change.title,
        change.summary,
        change.issuer,
        change.previousValue,
        change.newValue,
        change.source,
        ...(change.details ?? []),
      ];

      const matches = fields.some((field) => {
        if (!field) return false;
        const fLower = field.toLowerCase();
        return (
          fLower.includes(qRaw) ||
          (qNorm.length > 0 && normalizeSearchText(field).includes(qNorm))
        );
      });

      if (!matches) {
        return false;
      }
    }

    return true;
  });
}

export function getUpcomingChanges(): CreditCardChange[] {
  return CREDIT_CARD_CHANGES.filter((c) => c.isUpcoming).sort((a, b) =>
    a.effectiveDate.localeCompare(b.effectiveDate)
  );
}

export function getWalletCardChanges(walletCardIds: Set<string>): CreditCardChange[] {
  return CREDIT_CARD_CHANGES.filter((c) => c.cardId && walletCardIds.has(c.cardId));
}
