import {
  formatCurrency,
  formatDate,
  getBenefitMonthlyValue,
  getBenefitQuarterlyValue,
  getNextAnnualRefreshDate,
  isAnnualCredit,
  MONTH_NAMES,
  parseLocalDate,
  toISODateString,
} from "./utils";
import type {
  TransferBonus,
  TransferPartner,
  WalletCardWithDetails,
} from "./types";

export interface IcsExportOptions {
  /**
   * Active wallet cards with their details and benefits.
   */
  walletCards: WalletCardWithDetails[];
  /**
   * Promotional transfer bonuses to export deadlines for.
   */
  transferBonuses?: TransferBonus[];
  /**
   * Transfer partners list to resolve partner names for bonus deadlines.
   */
  transferPartners?: TransferPartner[];
  /**
   * The calendar year to export periodic credits for (defaults to current year).
   */
  year?: number;
  /**
   * Reference date for relative calculations (defaults to today).
   */
  referenceDate?: Date;
  /**
   * Whether to include statement credit expiration events (default: true).
   */
  includeCredits?: boolean;
  /**
   * Whether to include card annual fee renewal events (default: true).
   */
  includeRenewals?: boolean;
  /**
   * Whether to include transfer bonus deadline events (default: true).
   */
  includeBonuses?: boolean;
}

interface IcsEventItem {
  uid: string;
  dtstamp: string;
  startDate: string; // YYYY-MM-DD
  summary: string;
  description: string;
  categories: string;
}

/**
 * Escapes text according to RFC 5545 section 3.3.11.
 * Backslashes, semicolons, and commas are escaped with a backslash;
 * newlines are replaced with literal "\n".
 */
export function escapeIcsText(text: string): string {
  if (!text) return "";
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * Folds lines longer than 75 octets according to RFC 5545 section 3.1.
 * Folded lines are separated by CRLF followed by a single whitespace character.
 */
export function foldIcsLine(line: string): string {
  if (line.length <= 75) return line;
  const chunks: string[] = [];
  chunks.push(line.slice(0, 75));
  let remaining = line.slice(75);
  while (remaining.length > 74) {
    chunks.push(" " + remaining.slice(0, 74));
    remaining = remaining.slice(74);
  }
  if (remaining.length > 0) {
    chunks.push(" " + remaining);
  }
  return chunks.join("\r\n");
}

/**
 * Converts a YYYY-MM-DD string to an RFC 5545 DATE value: YYYYMMDD.
 */
function toIcsDateOnly(dateStr: string): string {
  return dateStr.replace(/-/g, "").slice(0, 8);
}

/**
 * Calculates the next day for an all-day event and returns YYYYMMDD.
 * In RFC 5545, DTEND with VALUE=DATE is non-inclusive (the day following the event).
 */
function getIcsNextDayDateOnly(dateStr: string): string {
  const d = parseLocalDate(dateStr);
  if (Number.isNaN(d.getTime())) {
    return dateStr.replace(/-/g, "").slice(0, 8);
  }
  d.setDate(d.getDate() + 1);
  return toISODateString(d).replace(/-/g, "");
}

/**
 * Formats a Date object to RFC 5545 UTC timestamp (DTSTAMP): YYYYMMDDTHHMMSSZ.
 */
function toIcsUtcTimestamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

/**
 * Builds an RFC 5545 VEVENT block with folded lines.
 */
function buildVEvent(event: IcsEventItem): string[] {
  const dtstart = toIcsDateOnly(event.startDate);
  const dtend = getIcsNextDayDateOnly(event.startDate);

  const lines = [
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTAMP:${event.dtstamp}`,
    `DTSTART;VALUE=DATE:${dtstart}`,
    `DTEND;VALUE=DATE:${dtend}`,
    `SUMMARY:${escapeIcsText(event.summary)}`,
    `DESCRIPTION:${escapeIcsText(event.description)}`,
    `CATEGORIES:${escapeIcsText(event.categories)}`,
    "STATUS:CONFIRMED",
    "TRANSP:TRANSPARENT",
    "END:VEVENT",
  ];

  return lines.map(foldIcsLine);
}

/**
 * Generates RFC 5545 compliant .ics iCalendar text for credit expirations,
 * card annual fee renewals, and transfer bonus deadlines.
 */
export function generateCalendarIcs(options: IcsExportOptions): string {
  const refDate = options.referenceDate ?? new Date();
  const targetYear = options.year ?? refDate.getFullYear();
  const dtstamp = toIcsUtcTimestamp(refDate);

  const includeCredits = options.includeCredits ?? true;
  const includeRenewals = options.includeRenewals ?? true;
  const includeBonuses = options.includeBonuses ?? true;

  const events: IcsEventItem[] = [];

  // 1. Credit Expirations (Strict statement credit isolation: b.type === 'credit')
  if (includeCredits) {
    for (const { card, userCard } of options.walletCards) {
      const credits = card.benefits.filter(
        (b) => b.type === "credit" && b.annualValue > 0
      );

      for (const b of credits) {
        if (b.resetPeriod === "monthly") {
          // Generate expiration for each month of targetYear
          const monthlyVal = getBenefitMonthlyValue(b);
          for (let m = 0; m < 12; m++) {
            const lastDay = new Date(targetYear, m + 1, 0).getDate();
            const parsed = parseLocalDate(b.resetDate);
            const day =
              !Number.isNaN(parsed.getTime()) &&
              parsed.getDate() <= lastDay &&
              parsed.getDate() >= 1
                ? parsed.getDate()
                : lastDay;
            const targetDate = new Date(targetYear, m, day);
            const dateStr = toISODateString(targetDate);
            const monthName = MONTH_NAMES[m];
            const monthKey = `${targetYear}-${String(m + 1).padStart(2, "0")}`;

            events.push({
              uid: `credit-${card.id}-${b.id}-${monthKey}@howcard.app`,
              dtstamp,
              startDate: dateStr,
              summary: `${card.name}: ${b.name} ($${monthlyVal}/mo)`,
              description: [
                `Monthly statement credit for ${card.name} (${card.issuer.toUpperCase()}).`,
                `Benefit: ${b.name}`,
                `Monthly Value: ${formatCurrency(monthlyVal)} (${formatCurrency(b.annualValue)}/year)`,
                `Period: ${monthName} ${targetYear}`,
                b.description ? `Details: ${b.description}` : "",
                "Posting Cutoff Tip: Ensure qualifying transactions post before midnight on the statement cutoff date.",
              ]
                .filter(Boolean)
                .join("\n"),
              categories: "Credit Expiration,Finance",
            });
          }
        } else if (b.resetPeriod === "quarterly") {
          // Generate expiration for each of the 4 quarters
          const qVal = getBenefitQuarterlyValue(b);
          const quarterEndMonths = [2, 5, 8, 11]; // Mar, Jun, Sep, Dec
          for (let q = 0; q < 4; q++) {
            const qEndMonth = quarterEndMonths[q];
            const qLastDay = new Date(targetYear, qEndMonth + 1, 0).getDate();
            const dateStr = toISODateString(new Date(targetYear, qEndMonth, qLastDay));
            const qKey = `${targetYear}-Q${q + 1}`;

            events.push({
              uid: `credit-${card.id}-${b.id}-${qKey}@howcard.app`,
              dtstamp,
              startDate: dateStr,
              summary: `${card.name}: ${b.name} ($${qVal}/qtr) Q${q + 1} Expiration`,
              description: [
                `Quarterly statement credit for ${card.name} (${card.issuer.toUpperCase()}).`,
                `Benefit: ${b.name}`,
                `Quarterly Value: ${formatCurrency(qVal)} (${formatCurrency(b.annualValue)}/year)`,
                `Period: Q${q + 1} ${targetYear}`,
                b.description ? `Details: ${b.description}` : "",
                "Posting Cutoff Tip: Ensure qualifying charges post before midnight on the quarter end.",
              ]
                .filter(Boolean)
                .join("\n"),
              categories: "Credit Expiration,Finance",
            });
          }
        } else if (b.resetPeriod === "semi_annual") {
          const semiVal = Math.round(b.annualValue / 2);
          const dates = [
            { key: "H1", dateStr: `${targetYear}-06-30`, label: "H1 (Jan – Jun)" },
            { key: "H2", dateStr: `${targetYear}-12-31`, label: "H2 (Jul – Dec)" },
          ];
          for (const half of dates) {
            events.push({
              uid: `credit-${card.id}-${b.id}-${targetYear}-${half.key}@howcard.app`,
              dtstamp,
              startDate: half.dateStr,
              summary: `${card.name}: ${b.name} ($${semiVal}) ${half.key} Expiration`,
              description: [
                `Semi-annual statement credit for ${card.name} (${card.issuer.toUpperCase()}).`,
                `Benefit: ${b.name}`,
                `Value: ${formatCurrency(semiVal)} (${formatCurrency(b.annualValue)}/year)`,
                `Period: ${half.label} ${targetYear}`,
                b.description ? `Details: ${b.description}` : "",
              ]
                .filter(Boolean)
                .join("\n"),
              categories: "Credit Expiration,Finance",
            });
          }
        } else if (isAnnualCredit(b)) {
          // Annual credit aligned to card anniversary renewal
          const baseDate = userCard?.renewalDate || b.resetDate;
          const nextRefreshDate = getNextAnnualRefreshDate(baseDate, refDate);

          events.push({
            uid: `credit-${card.id}-${b.id}-${nextRefreshDate}@howcard.app`,
            dtstamp,
            startDate: nextRefreshDate,
            summary: `${card.name}: ${b.name} ($${b.annualValue}/yr) Refresh/Renewal`,
            description: [
              `Annual statement credit for ${card.name} (${card.issuer.toUpperCase()}).`,
              `Benefit: ${b.name}`,
              `Annual Value: ${formatCurrency(b.annualValue)}`,
              `Account Renewal Date: ${formatDate(nextRefreshDate)}`,
              b.description ? `Details: ${b.description}` : "",
              "Tip: Use all remaining annual credits before your cardmember year renews.",
            ]
              .filter(Boolean)
              .join("\n"),
            categories: "Credit Expiration,Finance",
          });
        } else if (b.resetPeriod === "calendar_year") {
          const dateStr = `${targetYear}-12-31`;
          events.push({
            uid: `credit-${card.id}-${b.id}-${targetYear}-calyear@howcard.app`,
            dtstamp,
            startDate: dateStr,
            summary: `${card.name}: ${b.name} ($${b.annualValue}/yr) Calendar Year Expiration`,
            description: [
              `Calendar year statement credit for ${card.name} (${card.issuer.toUpperCase()}).`,
              `Benefit: ${b.name}`,
              `Annual Value: ${formatCurrency(b.annualValue)}`,
              `Deadline: December 31, ${targetYear}`,
              b.description ? `Details: ${b.description}` : "",
            ]
              .filter(Boolean)
              .join("\n"),
            categories: "Credit Expiration,Finance",
          });
        } else {
          // four_years, one_time, other
          const dateStr = b.resetDate || `${targetYear}-12-31`;
          events.push({
            uid: `credit-${card.id}-${b.id}-${dateStr}@howcard.app`,
            dtstamp,
            startDate: dateStr,
            summary: `${card.name}: ${b.name} ($${b.annualValue}) Deadline`,
            description: [
              `Statement credit for ${card.name} (${card.issuer.toUpperCase()}).`,
              `Benefit: ${b.name}`,
              `Value: ${formatCurrency(b.annualValue)}`,
              `Target Date: ${formatDate(dateStr)}`,
              b.description ? `Details: ${b.description}` : "",
            ]
              .filter(Boolean)
              .join("\n"),
            categories: "Credit Expiration,Finance",
          });
        }
      }
    }
  }

  // 2. Card Annual Fee Renewal Dates
  if (includeRenewals) {
    for (const { card, userCard } of options.walletCards) {
      if (!userCard?.renewalDate) continue;
      const renewalDate = getNextAnnualRefreshDate(userCard.renewalDate, refDate);
      const feeStr = card.annualFee > 0 ? formatCurrency(card.annualFee) : "$0";

      events.push({
        uid: `renewal-${card.id}-${renewalDate}@howcard.app`,
        dtstamp,
        startDate: renewalDate,
        summary: `${card.name} - Annual Fee Renewal (${feeStr})`,
        description: [
          `Annual fee renewal for ${card.name} (${card.issuer.toUpperCase()}).`,
          `Annual Fee: ${feeStr}/year`,
          `Renewal Date: ${formatDate(renewalDate)}`,
          "Action: Review statement credit utilization, evaluate retention offers, or verify if the card delivered positive net return.",
        ].join("\n"),
        categories: "Card Renewal,Finance",
      });
    }
  }

  // 3. Transfer Bonus Deadlines
  if (includeBonuses && options.transferBonuses) {
    const todayStr = toISODateString(refDate);
    const partnerMap = new Map<string, TransferPartner>();
    if (options.transferPartners) {
      for (const p of options.transferPartners) {
        partnerMap.set(p.id, p);
      }
    }

    const activeOrUpcoming = options.transferBonuses.filter(
      (b) => b.isActive && b.endDate && b.endDate >= todayStr
    );

    for (const bonus of activeOrUpcoming) {
      const partner = partnerMap.get(bonus.partnerId);
      const partnerName = partner ? partner.name : bonus.partnerId;

      events.push({
        uid: `bonus-${bonus.id}-${bonus.endDate}@howcard.app`,
        dtstamp,
        startDate: bonus.endDate,
        summary: `+${bonus.bonusPercent}% Transfer Bonus Deadline: ${partnerName}`,
        description: [
          `Promotional transfer bonus to ${partnerName} (+${bonus.bonusPercent}% bonus).`,
          `Deadline: ${formatDate(bonus.endDate)}`,
          bonus.notes ? `Notes: ${bonus.notes}` : "",
          "Transfer points before deadline to lock in bonus points ratio.",
        ]
          .filter(Boolean)
          .join("\n"),
        categories: "Transfer Bonus,Points & Miles",
      });
    }
  }

  // Sort events chronologically by start date
  events.sort((a, b) => a.startDate.localeCompare(b.startDate));

  // Build complete VCALENDAR content
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//howcard//Credit Card Tracker//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:howcard Benefits & Renewals",
    "X-WR-TIMEZONE:UTC",
    ...events.flatMap(buildVEvent),
    "END:VCALENDAR",
  ];

  return lines.join("\r\n");
}

/**
 * Triggers a browser download of the generated .ics file.
 */
export function downloadCalendarIcs(
  icsContent: string,
  filename = "howcard-calendar.ics"
): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * High-level convenience function generating .ics text and triggering a browser download.
 */
export function exportCalendarToFile(
  options: IcsExportOptions,
  filename = "howcard-calendar.ics"
): void {
  const content = generateCalendarIcs(options);
  downloadCalendarIcs(content, filename);
}
