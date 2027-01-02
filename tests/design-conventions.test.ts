import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  HIDEABLE_NAV_ROUTES,
  MIN_BENEFIT_YEAR,
  parseHiddenNavRoutes,
} from "../lib/utils";

const ROOT_DIR = process.cwd();

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(ROOT_DIR, relativePath), "utf8");
}

function collectSourceFiles(dirRelative: string): string[] {
  const results: string[] = [];
  const fullDir = path.join(ROOT_DIR, dirRelative);
  if (!fs.existsSync(fullDir)) return results;

  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    const entryRelative = path.join(dirRelative, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(entryRelative));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(entryRelative);
    }
  }
  return results;
}

test("globals.css defines dark-first and light-theme semantic tokens with overflow guards", () => {
  const css = readRepoFile("app/globals.css");

  const requiredTokens = [
    "--bg-canvas",
    "--bg-sidebar",
    "--bg-surface",
    "--bg-elevated",
    "--bg-hover",
    "--emerald",
    "--amber",
    "--crimson",
  ];

  const lightIdx = css.indexOf('[data-theme="light"]');
  assert.ok(lightIdx > 0, "expected [data-theme=\"light\"] block in app/globals.css");

  const darkSection = css.slice(0, lightIdx);
  const lightSection = css.slice(lightIdx);

  for (const token of requiredTokens) {
    assert.ok(darkSection.includes(`${token}:`), `missing dark token ${token}`);
    assert.ok(lightSection.includes(`${token}:`), `missing light token ${token}`);
  }

  assert.ok(css.includes("overflow-x: clip"), "expected overflow-x: clip mobile overflow guard");
  assert.ok(
    css.includes("overscroll-behavior-y: contain"),
    "expected overscroll-behavior-y: contain guard"
  );
});

test("app and components never use window.confirm or window.alert", () => {
  const files = [...collectSourceFiles("app"), ...collectSourceFiles("components")];
  assert.ok(files.length > 0, "expected source files under app/ and components/");

  for (const file of files) {
    const content = readRepoFile(file);
    assert.equal(
      /\bwindow\.(confirm|alert)\s*\(/.test(content),
      false,
      `forbidden window.confirm/alert found in ${file}`
    );
  }
});

test("Dashboard (/) and Settings (/settings) cannot be hidden and nav order matches sidebar", () => {
  assert.deepEqual(
    HIDEABLE_NAV_ROUTES.map((r) => r.label),
    [
      "My Cards",
      "Benefit Calendar",
      "Transfer Partners",
      "Spend Optimizer",
      "Card Changes",
      "Support howcard",
    ]
  );

  const hrefs = HIDEABLE_NAV_ROUTES.map((r) => r.href) as string[];
  assert.equal(hrefs.includes("/"), false, "Dashboard must never be hideable");
  assert.equal(hrefs.includes("/settings"), false, "Settings must never be hideable");

  assert.deepEqual(
    parseHiddenNavRoutes(JSON.stringify(["/", "/settings", "/cards", "/support"])),
    ["/cards", "/support"]
  );
});

test("year steppers enforce MIN_BENEFIT_YEAR (2010) and BenefitDialogShell supports bounded steppers", () => {
  assert.equal(MIN_BENEFIT_YEAR, 2010);

  const calendarSrc = readRepoFile("app/calendar/page.tsx");
  const monthlySrc = readRepoFile("components/cards/monthly-benefit-dialog.tsx");
  const quarterlySrc = readRepoFile("components/cards/quarterly-benefit-dialog.tsx");
  const annualSrc = readRepoFile("components/cards/annual-benefit-dialog.tsx");
  const shellSrc = readRepoFile("components/cards/benefit-dialog-shell.tsx");

  for (const [name, src] of [
    ["app/calendar/page.tsx", calendarSrc],
    ["components/cards/monthly-benefit-dialog.tsx", monthlySrc],
    ["components/cards/quarterly-benefit-dialog.tsx", quarterlySrc],
    ["components/cards/annual-benefit-dialog.tsx", annualSrc],
  ] as const) {
    assert.ok(src.includes("MIN_BENEFIT_YEAR"), `${name} should enforce MIN_BENEFIT_YEAR`);
    assert.ok(src.includes("maxYear"), `${name} should enforce maxYear upper bound`);
  }

  assert.ok(shellSrc.includes("minYear?: number"), "BenefitDialogShell should accept minYear");
  assert.ok(shellSrc.includes("maxYear?: number"), "BenefitDialogShell should accept maxYear");
  assert.ok(shellSrc.includes("hideStepper?: boolean"), "BenefitDialogShell should accept hideStepper");
  assert.ok(
    shellSrc.includes("tabular-nums"),
    "BenefitDialogShell year display should use tabular-nums"
  );
  assert.ok(
    annualSrc.includes("stepFourYearCreditYear"),
    "AnnualBenefitDialog should step 4-year credits via stepFourYearCreditYear"
  );
  assert.ok(
    annualSrc.includes("pruneFourYearCooldownEntries"),
    "AnnualBenefitDialog should prune conflicting 4-year cooldown entries"
  );
});

test("RemoveWalletCardDialog uses non-destructive default, opt-in erase checkbox, and warning CalloutBanner", () => {
  const dialogSrc = readRepoFile("components/cards/remove-wallet-card-dialog.tsx");
  const cardsPageSrc = readRepoFile("app/cards/page.tsx");
  const detailPageSrc = readRepoFile("app/cards/[id]/page.tsx");

  assert.ok(dialogSrc.includes("ConfirmDialog"), "should wrap ConfirmDialog");
  assert.match(
    dialogSrc,
    /\bconst\s+\[\s*clearCardData\s*,\s*setClearCardData\s*\]\s*=\s*(?:React\.)?useState\(\s*false\s*\)/,
    "clearCardData checkbox should default to unchecked (non-destructive)"
  );
  assert.ok(dialogSrc.includes("Remove & Erase"), "should label destructive catalog removal");
  assert.ok(dialogSrc.includes("Remove & Delete"), "should label destructive custom removal");
  assert.ok(dialogSrc.includes("CalloutBanner"), "should show CalloutBanner warning when checked");
  assert.ok(dialogSrc.includes("Cannot be undone."), "should warn that permanent erasure cannot be undone");

  assert.ok(cardsPageSrc.includes("RemoveWalletCardDialog"), "wallet page should use RemoveWalletCardDialog");
  assert.ok(detailPageSrc.includes("RemoveWalletCardDialog"), "card detail page should use RemoveWalletCardDialog");
});

test("BonusesTab enforces Hide/Show copy, compact reuse on Dashboard, and avoids Reset Default in empty state", () => {
  const bonusesSrc = readRepoFile("components/transfers/bonuses-tab.tsx");
  const dashboardSrc = readRepoFile("app/page.tsx");

  assert.ok(bonusesSrc.includes("Custom Bonus"), "should use short 'Custom Bonus' label");
  assert.ok(bonusesSrc.includes("Show All ("), "should use 'Show All (N)' label");
  assert.ok(bonusesSrc.includes("Hidden Bonuses ("), "should group hidden bonuses in dedicated section");
  assert.equal(
    bonusesSrc.includes("Reset Default"),
    false,
    "BonusesTab must not show a Reset Default button in empty bonus states"
  );

  assert.ok(dashboardSrc.includes("<BonusesTab"), "Dashboard should reuse shared BonusesTab");
  assert.ok(dashboardSrc.includes("showPastSection={false}"), "Dashboard should hide Past section");
  assert.ok(dashboardSrc.includes("showHiddenSection={false}"), "Dashboard should hide Hidden section");
  assert.ok(dashboardSrc.includes("compact"), "Dashboard should pass compact flag to BonusesTab");
});

test("four_years credits show neutral Available messaging and advisory panels default collapsed", () => {
  const trackerSrc = readRepoFile("components/cards/benefit-tracker-card.tsx");
  const upcomingSrc = readRepoFile("components/dashboard/upcoming-expirations.tsx");
  const sunsetSrc = readRepoFile("components/cards/sunset-notices-card.tsx");
  const discontinuedSrc = readRepoFile("components/cards/discontinued-benefits-section.tsx");
  const changesPageSrc = readRepoFile("app/cards/changes/page.tsx");
  const selectedChangesSrc = readRepoFile("components/cards/selected-card-changes.tsx");

  assert.ok(trackerSrc.includes("Available to redeem"), "BenefitTrackerCard should show neutral copy");
  assert.ok(upcomingSrc.includes("Available to redeem"), "UpcomingExpirations should show neutral copy");
  assert.ok(upcomingSrc.includes("Available"), "UpcomingExpirations should show neutral Available badge");

  assert.match(
    sunsetSrc,
    /\bconst\s+\[\s*expanded\s*,\s*setExpanded\s*\]\s*=\s*(?:React\.)?useState\(\s*false\s*\)/,
    "SunsetNoticesCard should default to collapsed"
  );
  assert.match(
    discontinuedSrc,
    /\bconst\s+\[\s*isOpen\s*,\s*setIsOpen\s*\]\s*=\s*(?:React\.)?useState\(\s*false\s*\)/,
    "DiscontinuedBenefitsSection should default to collapsed"
  );

  assert.ok(
    changesPageSrc.includes("relative z-10"),
    "/cards/changes should isolate sibling links with relative z-10"
  );
  assert.ok(
    selectedChangesSrc.includes("relative z-10"),
    "SelectedCardChanges should isolate sibling links with relative z-10"
  );
});
