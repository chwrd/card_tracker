import assert from "node:assert/strict";
import test from "node:test";
import {
  escapeIcsText,
  foldIcsLine,
  generateCalendarIcs,
} from "../lib/ics-export";
import type {
  Benefit,
  TransferBonus,
  TransferPartner,
} from "../lib/types";
import { parseLocalDate } from "../lib/utils";
import { makeTestBenefit, makeTestWalletCard as makeWalletCard } from "./helpers";

const makeBenefit = (overrides: Partial<Benefit> = {}) =>
  makeTestBenefit({
    id: "b-1",
    name: "Dining Credit",
    description: "Monthly dining credit",
    ...overrides,
  });

function unfoldIcs(ics: string): string[] {
  return ics.replace(/\r\n /g, "").split("\r\n");
}

test("generateCalendarIcs outputs valid RFC 5545 VCALENDAR/VEVENT envelope and CRLF line endings", () => {
  const wallet = makeWalletCard({}, [
    makeBenefit({
      id: "b-cal",
      name: "Airline Fee Credit",
      resetPeriod: "calendar_year",
      annualValue: 200,
      resetDate: "2026-12-31",
    }),
  ]);

  const ics = generateCalendarIcs({
    walletCards: [wallet],
    year: 2026,
    referenceDate: parseLocalDate("2026-06-01"),
    includeRenewals: false,
    includeBonuses: false,
  });

  assert.ok(ics.includes("\r\n"));
  const lines = unfoldIcs(ics);
  assert.equal(lines[0], "BEGIN:VCALENDAR");
  assert.equal(lines[1], "VERSION:2.0");
  assert.equal(lines[lines.length - 1], "END:VCALENDAR");
  assert.equal(lines.filter((l) => l === "BEGIN:VEVENT").length, 1);
  assert.equal(lines.filter((l) => l === "END:VEVENT").length, 1);
  assert.ok(lines.includes("DTSTART;VALUE=DATE:20261231"));
  assert.ok(lines.includes("DTEND;VALUE=DATE:20270101"));
});

test("escapeIcsText and foldIcsLine follow RFC 5545 escaping and 75-char folding rules", () => {
  const raw = "Credit; 100% off, C:\\temp\nLine 2\r\nLine 3";
  assert.equal(
    escapeIcsText(raw),
    "Credit\\; 100% off\\, C:\\\\temp\\nLine 2\\nLine 3"
  );

  const longLine = "DESCRIPTION:" + "A".repeat(160);
  const folded = foldIcsLine(longLine);
  const segments = folded.split("\r\n");
  assert.ok(segments.length >= 3);
  assert.equal(segments[0].length, 75);
  assert.ok(segments[1].startsWith(" "));
  assert.equal(segments.map((s, idx) => (idx === 0 ? s : s.slice(1))).join(""), longLine);

  const wallet = makeWalletCard(
    { name: "Card; One, Two\\Three" },
    [
      makeBenefit({
        id: "b-escape",
        name: "Special; Credit, Test",
        description: "Line A\nLine B; C, D\\E",
        resetPeriod: "calendar_year",
        annualValue: 100,
      }),
    ]
  );

  const ics = generateCalendarIcs({
    walletCards: [wallet],
    year: 2026,
    referenceDate: parseLocalDate("2026-01-15"),
    includeRenewals: false,
    includeBonuses: false,
  });
  const lines = unfoldIcs(ics);
  const summaryLine = lines.find((l) => l.startsWith("SUMMARY:"));
  const descLine = lines.find((l) => l.startsWith("DESCRIPTION:"));
  assert.ok(summaryLine?.includes("Card\\; One\\, Two\\\\Three: Special\\; Credit\\, Test"));
  assert.ok(descLine?.includes("Details: Line A\\nLine B\\; C\\, D\\\\E"));
});

test("recurring monthly, quarterly, and annual credits respect perceived values, ended benefits, and endDate clamping", () => {
  const wallet = makeWalletCard(
    {},
    [
      // Ended strictly before referenceDate (2026-06-15 > 2026-05-31) -> excluded
      makeBenefit({
        id: "b-ended",
        name: "Expired Benefit",
        resetPeriod: "monthly",
        annualValue: 120,
        endDate: "2026-05-31",
      }),
      // Non-monetary perk -> excluded
      makeBenefit({
        id: "b-perk",
        name: "Lounge Access",
        type: "perk",
        resetPeriod: "annual",
        annualValue: 500,
      }),
      // Monthly credit ending mid-year (2026-08-15) -> 8 monthly events, Aug clamped to 20260815, End Notice included
      makeBenefit({
        id: "b-monthly-ending",
        name: "DoorDash Credit",
        resetPeriod: "monthly",
        annualValue: 120,
        perceivedValue: 96, // $8/mo
        resetDate: "2026-12-31",
        endDate: "2026-08-15",
        endNote: "Partnership ends Aug 15, 2026",
      }),
      // Quarterly credit -> 4 events (Mar 31, Jun 30, Sep 30, Dec 31)
      makeBenefit({
        id: "b-quarterly",
        name: "Resy Credit",
        resetPeriod: "quarterly",
        annualValue: 200,
        resetDate: "2026-12-31",
      }),
      // Annual credit aligned to userCard.renewalDate (2026-03-15 -> next refresh 2027-03-15 from refDate 2026-06-15)
      makeBenefit({
        id: "b-annual",
        name: "Hotel Credit",
        resetPeriod: "cardmember_year",
        annualValue: 250,
        resetDate: "2026-12-31",
      }),
    ],
    { renewalDate: "2026-03-15" }
  );

  const ics = generateCalendarIcs({
    walletCards: [wallet],
    year: 2026,
    referenceDate: parseLocalDate("2026-06-15"),
    includeRenewals: false,
    includeBonuses: false,
  });

  const lines = unfoldIcs(ics);
  const summaries = lines.filter((l) => l.startsWith("SUMMARY:"));
  const dtstarts = lines.filter((l) => l.startsWith("DTSTART;VALUE=DATE:"));
  const descriptions = lines.filter((l) => l.startsWith("DESCRIPTION:"));

  // Excluded items
  assert.equal(summaries.some((s) => s.includes("Expired Benefit")), false);
  assert.equal(summaries.some((s) => s.includes("Lounge Access")), false);

  // Monthly ending Aug 15 -> 8 events at $8/mo, August clamped to 20260815, End Notice present
  const monthlySummaries = summaries.filter((s) => s.includes("DoorDash Credit ($8/mo)"));
  assert.equal(monthlySummaries.length, 8);
  assert.ok(dtstarts.includes("DTSTART;VALUE=DATE:20260815"));
  assert.equal(dtstarts.includes("DTSTART;VALUE=DATE:20260930"), true); // from quarterly Q3
  assert.ok(
    descriptions.some((d) => d.includes("End Notice: Partnership ends Aug 15\\, 2026"))
  );

  // Quarterly -> 4 events at $50/qtr
  const quarterlySummaries = summaries.filter((s) => s.includes("Resy Credit ($50/qtr)"));
  assert.equal(quarterlySummaries.length, 4);
  assert.ok(dtstarts.includes("DTSTART;VALUE=DATE:20260331"));
  assert.ok(dtstarts.includes("DTSTART;VALUE=DATE:20260630"));
  assert.ok(dtstarts.includes("DTSTART;VALUE=DATE:20260930"));
  assert.ok(dtstarts.includes("DTSTART;VALUE=DATE:20261231"));

  // Annual -> next refresh 2027-03-15
  assert.ok(summaries.some((s) => s.includes("Hotel Credit ($250/yr) Refresh/Renewal")));
  assert.ok(dtstarts.includes("DTSTART;VALUE=DATE:20270315"));
});

test("card renewal dates and active transfer bonus expirations are exported chronologically", () => {
  const wallet = makeWalletCard(
    { id: "card-csp", name: "Sapphire Preferred", issuer: "chase", annualFee: 95 },
    [],
    { renewalDate: "2026-09-10" }
  );

  const partners: TransferPartner[] = [
    {
      id: "partner-virgin",
      name: "Virgin Atlantic",
      type: "airline",
      program: "Flying Club",
      logoEmoji: "✈️",
    },
  ];

  const bonuses: TransferBonus[] = [
    {
      id: "bonus-active",
      cardId: "card-csp",
      partnerId: "partner-virgin",
      bonusPercent: 30,
      startDate: "2026-06-01",
      endDate: "2026-07-15",
      notes: "Summer promo",
      isActive: true,
    },
    {
      id: "bonus-past",
      cardId: "card-csp",
      partnerId: "partner-virgin",
      bonusPercent: 25,
      startDate: "2026-01-01",
      endDate: "2026-02-01",
      notes: "Expired promo",
      isActive: true,
    },
    {
      id: "bonus-inactive",
      cardId: "card-csp",
      partnerId: "partner-virgin",
      bonusPercent: 20,
      startDate: "2026-08-01",
      endDate: "2026-08-31",
      notes: "Inactive",
      isActive: false,
    },
  ];

  const ics = generateCalendarIcs({
    walletCards: [wallet],
    transferBonuses: bonuses,
    transferPartners: partners,
    year: 2026,
    referenceDate: parseLocalDate("2026-06-15"),
    includeCredits: false,
    includeRenewals: true,
    includeBonuses: true,
  });

  const lines = unfoldIcs(ics);
  const summaries = lines.filter((l) => l.startsWith("SUMMARY:"));
  const dtstarts = lines.filter((l) => l.startsWith("DTSTART;VALUE=DATE:"));

  assert.equal(summaries.length, 2);
  // Sorted chronologically: 2026-07-15 bonus before 2026-09-10 renewal
  assert.deepEqual(dtstarts, [
    "DTSTART;VALUE=DATE:20260715",
    "DTSTART;VALUE=DATE:20260910",
  ]);
  assert.equal(
    summaries[0],
    "SUMMARY:+30% Transfer Bonus Deadline: Virgin Atlantic"
  );
  assert.equal(
    summaries[1],
    "SUMMARY:Sapphire Preferred - Annual Fee Renewal ($95)"
  );
});

test("sanitizes UIDs, folds UTF-8 emojis without splitting surrogates, skips invalid dates, and honors targetYear", () => {
  // Surrogate pair emoji repeated so fold boundary lands near multi-byte characters
  const emojiLine = "SUMMARY:" + "💳".repeat(30) + "Travel Credit";
  const folded = foldIcsLine(emojiLine);
  const encoder = new TextEncoder();
  for (const segment of folded.split("\r\n")) {
    assert.ok(encoder.encode(segment).length <= 75);
    assert.equal(segment.includes("\uFFFD"), false);
  }
  assert.equal(
    folded
      .split("\r\n")
      .map((s, idx) => (idx === 0 ? s : s.slice(1)))
      .join(""),
    emojiLine
  );

  const wallet = makeWalletCard(
    { id: "card\r\n inject" },
    [
      makeBenefit({
        id: "b annual\nid",
        name: "Annual Travel Credit",
        resetPeriod: "annual",
        annualValue: 300,
        resetDate: "2026-03-15",
      }),
      makeBenefit({
        id: "b-bad-date",
        name: "Bad Date Credit",
        resetPeriod: "one_time",
        annualValue: 50,
        resetDate: "2026-02-31",
      }),
    ],
    { renewalDate: "2026-03-15" }
  );

  const ics = generateCalendarIcs({
    walletCards: [wallet],
    year: 2028,
    referenceDate: parseLocalDate("2026-06-15"),
    includeRenewals: false,
    includeBonuses: false,
  });

  const lines = unfoldIcs(ics);
  const uids = lines.filter((l) => l.startsWith("UID:"));
  assert.equal(uids.length, 1);
  assert.equal(uids[0].includes(" "), false);
  assert.ok(lines.includes("DTSTART;VALUE=DATE:20280315"));
  assert.equal(lines.some((l) => l.includes("Bad Date Credit")), false);
});

test("monthly ICS events preserve true end-of-month deadlines when resetDate was seeded in a shorter month", () => {
  const wallet = makeWalletCard(
    { id: "card-amex-gold", name: "Amex Gold", issuer: "amex" },
    [
      makeBenefit({
        id: "b-dining",
        name: "Dining Credit",
        resetPeriod: "monthly",
        annualValue: 120,
        resetDate: "2026-11-30",
      }),
    ]
  );

  const ics = generateCalendarIcs({
    walletCards: [wallet],
    year: 2026,
    referenceDate: parseLocalDate("2026-01-15"),
    includeRenewals: false,
    includeBonuses: false,
  });

  const dtstarts = unfoldIcs(ics).filter((l) => l.startsWith("DTSTART;VALUE=DATE:"));
  assert.equal(dtstarts.length, 12);
  assert.ok(dtstarts.includes("DTSTART;VALUE=DATE:20260228"));
  assert.ok(dtstarts.includes("DTSTART;VALUE=DATE:20260430"));
  assert.ok(dtstarts.includes("DTSTART;VALUE=DATE:20261231"));
});

test("generateCalendarIcs omits hidden credits", () => {
  const wallet = makeWalletCard(
    { id: "card-amex-gold", name: "Amex Gold", issuer: "amex" },
    [
      makeBenefit({
        id: "b-visible",
        name: "Visible Credit",
        resetPeriod: "calendar_year",
        annualValue: 100,
        resetDate: "2026-12-31",
      }),
      makeBenefit({
        id: "b-hidden",
        name: "Hidden Credit",
        resetPeriod: "calendar_year",
        annualValue: 120,
        resetDate: "2026-12-31",
        isHidden: true,
      }),
    ]
  );

  const ics = generateCalendarIcs({
    walletCards: [wallet],
    year: 2026,
    referenceDate: parseLocalDate("2026-01-15"),
    includeRenewals: false,
    includeBonuses: false,
  });

  const summaries = unfoldIcs(ics).filter((l) => l.startsWith("SUMMARY:"));
  assert.equal(summaries.length, 1);
  assert.ok(summaries[0].includes("Visible Credit"));
  assert.equal(summaries.some((s) => s.includes("Hidden Credit")), false);
});

test("generateCalendarIcs omits hidden monthly/quarterly/semi-annual credits but keeps card renewal", () => {
  const wallet = makeWalletCard(
    { id: "card-amex-plat", name: "Amex Platinum", issuer: "amex" },
    [
      makeBenefit({
        id: "b-hidden-monthly",
        name: "Hidden Monthly",
        resetPeriod: "monthly",
        annualValue: 120,
        resetDate: "2026-12-31",
        isHidden: true,
      }),
      makeBenefit({
        id: "b-hidden-quarterly",
        name: "Hidden Quarterly",
        resetPeriod: "quarterly",
        annualValue: 200,
        resetDate: "2026-12-31",
        isHidden: true,
      }),
      makeBenefit({
        id: "b-hidden-semi",
        name: "Hidden Semi",
        resetPeriod: "semi_annual",
        annualValue: 100,
        resetDate: "2026-12-31",
        isHidden: true,
      }),
    ],
    { renewalDate: "2026-08-15" }
  );

  const ics = generateCalendarIcs({
    walletCards: [wallet],
    year: 2026,
    referenceDate: parseLocalDate("2026-01-15"),
    includeRenewals: true,
    includeBonuses: false,
  });

  const summaries = unfoldIcs(ics).filter((l) => l.startsWith("SUMMARY:"));
  assert.equal(summaries.length, 1);
  assert.ok(summaries[0].toLowerCase().includes("renewal"));
});

test("generateCalendarIcs renders waived annual fee renewals accurately", () => {
  const wallet = [
    makeWalletCard(
      { id: "card-waived-paid", name: "Waived Platinum", issuer: "amex", annualFee: 695 },
      [],
      { renewalDate: "2026-07-01", annualFeeWaived: true }
    ),
    makeWalletCard(
      { id: "card-waived-free", name: "No Fee Card", issuer: "chase", annualFee: 0 },
      [],
      { renewalDate: "2026-08-01", annualFeeWaived: true }
    ),
    makeWalletCard(
      { id: "card-regular-paid", name: "Venture X", issuer: "capital_one", annualFee: 395 },
      [],
      { renewalDate: "2026-09-01", annualFeeWaived: false }
    ),
  ];

  const ics = generateCalendarIcs({
    walletCards: wallet,
    year: 2026,
    referenceDate: parseLocalDate("2026-01-15"),
    includeRenewals: true,
    includeBonuses: false,
  });

  const summaries = unfoldIcs(ics).filter((l) => l.startsWith("SUMMARY:"));
  assert.deepEqual(summaries, [
    "SUMMARY:Waived Platinum - Annual Fee Renewal ($0 (Waived))",
    "SUMMARY:No Fee Card - Annual Fee Renewal ($0)",
    "SUMMARY:Venture X - Annual Fee Renewal ($395)",
  ]);
});
