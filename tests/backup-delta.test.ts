import assert from "node:assert/strict";
import test from "node:test";
import {
  DELETED_CATALOG_IDS_SETTING_KEY,
  areCatalogRowsEqual,
  buildDeltaBackupData,
  hasAnyDeletedCatalogIds,
  hasBenefitUserState,
  mergeDeletedCatalogIds,
  parseDeletedCatalogIds,
  toCompactDeletedIds,
} from "../lib/backup-delta";
import { makeTestBenefit, makeTestCard, makeTestUserCard } from "./helpers";

test("deletedCatalogIds helpers parse, merge, deduplicate, sort, and compact safely", () => {
  assert.deepEqual(parseDeletedCatalogIds(undefined), {
    benefitIds: [],
    earnRateIds: [],
    bonusIds: [],
  });
  assert.deepEqual(parseDeletedCatalogIds("{not json"), {
    benefitIds: [],
    earnRateIds: [],
    bonusIds: [],
  });
  assert.deepEqual(parseDeletedCatalogIds("[]"), {
    benefitIds: [],
    earnRateIds: [],
    bonusIds: [],
  });

  const parsed = parseDeletedCatalogIds(
    JSON.stringify({
      benefitIds: [" b-2 ", "b-1", "b-1", ""],
      earnRateIds: ["e-1"],
    })
  );
  assert.deepEqual(parsed, {
    benefitIds: ["b-1", "b-2"],
    earnRateIds: ["e-1"],
    bonusIds: [],
  });

  const merged = mergeDeletedCatalogIds(parsed, {
    benefitIds: ["b-3", "b-1"],
    bonusIds: ["bn-1"],
  });
  assert.deepEqual(merged, {
    benefitIds: ["b-1", "b-2", "b-3"],
    earnRateIds: ["e-1"],
    bonusIds: ["bn-1"],
  });

  assert.equal(hasAnyDeletedCatalogIds(undefined), false);
  assert.equal(hasAnyDeletedCatalogIds({ benefitIds: [] }), false);
  assert.equal(hasAnyDeletedCatalogIds(merged), true);
  assert.equal(toCompactDeletedIds({ benefitIds: [] }), undefined);
  assert.deepEqual(toCompactDeletedIds({ benefitIds: ["b-2", "b-1"] }), {
    benefitIds: ["b-1", "b-2"],
  });
});

test("areCatalogRowsEqual ignores key order and treats undefined identically to omitted keys", () => {
  assert.equal(areCatalogRowsEqual({ a: 1, b: undefined }, { a: 1 }), true);
  assert.equal(areCatalogRowsEqual({ a: 1, b: 2 }, { b: 2, a: 1 }), true);
  assert.equal(areCatalogRowsEqual([1, { x: 2 }], [1, { x: 2, y: undefined }]), true);
  assert.equal(areCatalogRowsEqual({ a: 1 }, { a: 2 }), false);
  assert.equal(areCatalogRowsEqual([1, 2], [1, 2, 3]), false);
  assert.equal(areCatalogRowsEqual(NaN, NaN), true);
});

test("hasBenefitUserState detects all user-owned tracking fields", () => {
  assert.equal(hasBenefitUserState(makeTestBenefit()), false);
  assert.equal(hasBenefitUserState(makeTestBenefit({ usedValue: 10 })), true);
  assert.equal(hasBenefitUserState(makeTestBenefit({ activatedDate: "2026-05-01" })), true);
  assert.equal(hasBenefitUserState(makeTestBenefit({ perceivedValue: 60 })), true);
  assert.equal(hasBenefitUserState(makeTestBenefit({ perceivedValue: 120 })), false);
  assert.equal(
    hasBenefitUserState(makeTestBenefit({ monthlyCompletion: { "2026-01": true } })),
    true
  );
  assert.equal(
    hasBenefitUserState(makeTestBenefit({ monthlyCompletion: { "2026-01": false } })),
    false
  );
  assert.equal(
    hasBenefitUserState(makeTestBenefit({ quarterlyCompletion: { "2026-Q1": true } })),
    true
  );
  assert.equal(
    hasBenefitUserState(makeTestBenefit({ annualCompletion: { "2026": 50 } })),
    true
  );
  assert.equal(hasBenefitUserState(makeTestBenefit({ isHidden: true })), true);
  assert.equal(hasBenefitUserState(makeTestBenefit({ isHidden: false })), false);
  assert.equal(
    hasBenefitUserState(makeTestBenefit({ redemptionDates: { "2026": "2026-05-15" } })),
    true
  );
  assert.equal(hasBenefitUserState(makeTestBenefit({ redemptionDates: {} })), false);
});

test("buildDeltaBackupData strips unchanged defaults, unowned cardapi rows, and merges deletedIds", () => {
  const defaultCard = makeTestCard({ id: "card-default", name: "Default Card" });
  const customCard = makeTestCard({ id: "custom-1", name: "Custom Card", isCustom: true });
  const ownedCardApi = makeTestCard({ id: "cardapi-owned", name: "Owned Synced" });
  const unownedCardApi = makeTestCard({ id: "cardapi-unowned", name: "Unowned Synced" });

  const defaultBenefit = makeTestBenefit({
    id: "b-def",
    cardId: defaultCard.id,
    resetDate: "2026-12-31",
  });
  const resetOnlyBenefit = { ...defaultBenefit, resetDate: "2027-01-31" };

  const result = buildDeltaBackupData(
    {
      cards: [
        { ...defaultCard, signupBonus: "Updated promo", lastSyncedAt: "2026-12-28T00:00:00Z" },
        customCard,
        ownedCardApi,
        unownedCardApi,
        { ...makeTestCard({ id: "card-modified", name: "Modified" }), annualFee: 150 },
      ],
      earnRates: [
        { id: "er-default", cardId: defaultCard.id, category: "dining", categoryLabel: "Dining", multiplier: 3 },
        { id: "er-modified", cardId: defaultCard.id, category: "travel", categoryLabel: "Travel", multiplier: 5 },
        { id: "er-owned", cardId: ownedCardApi.id, category: "dining", categoryLabel: "Dining", multiplier: 3 },
        { id: "er-unowned", cardId: unownedCardApi.id, category: "dining", categoryLabel: "Dining", multiplier: 2 },
      ],
      benefits: [
        resetOnlyBenefit,
        makeTestBenefit({ id: "b-custom", cardId: customCard.id }),
      ],
      transferPartners: [],
      cardTransfers: [
        {
          id: "ct-disabled",
          cardId: defaultCard.id,
          partnerId: "partner-default",
          pointsCurrency: "ultimate_rewards",
          ratio: 0,
          disabled: true,
        },
      ],
      transferBonuses: [],
      userCards: [makeTestUserCard({ id: "uc-1", cardId: ownedCardApi.id })],
      pointValuations: [],
      appSettings: [
        {
          key: DELETED_CATALOG_IDS_SETTING_KEY,
          value: JSON.stringify({ benefitIds: ["b-old"] }),
        },
        { key: "theme", value: "dark" },
      ],
    },
    {
      cards: [defaultCard, makeTestCard({ id: "card-modified", name: "Modified", annualFee: 95 })],
      earnRates: [
        { id: "er-default", cardId: defaultCard.id, category: "dining", categoryLabel: "Dining", multiplier: 3 },
        { id: "er-modified", cardId: defaultCard.id, category: "travel", categoryLabel: "Travel", multiplier: 2 },
      ],
      benefits: [defaultBenefit],
      transferPartners: [],
      cardTransfers: [],
      transferBonuses: [],
    },
    { benefitIds: ["b-new"] }
  );

  assert.deepEqual(
    result.data.cards.map((c) => c.id),
    ["custom-1", "cardapi-owned", "card-modified"]
  );
  assert.deepEqual(
    result.data.earnRates.map((r) => r.id),
    ["er-modified", "er-owned"]
  );
  assert.deepEqual(
    result.data.benefits.map((b) => b.id),
    ["b-custom"],
    "auto-advanced resetDate alone should not emit delta; custom benefits are preserved"
  );
  assert.equal(result.data.cardTransfers.length, 1, "disabled cardTransfer tombstones are preserved");
  assert.deepEqual(result.data.appSettings, [{ key: "theme", value: "dark" }]);
  assert.deepEqual(result.deletedIds, { benefitIds: ["b-new", "b-old"] });
});

test("buildDeltaBackupData retains catalog benefit whose only modification is isHidden: true", () => {
  const defaultCard = makeTestCard({ id: "card-default", name: "Default Card" });
  const visibleDefault = makeTestBenefit({ id: "b-vis", cardId: defaultCard.id });
  const hiddenDefault = makeTestBenefit({ id: "b-hid", cardId: defaultCard.id });

  const result = buildDeltaBackupData(
    {
      cards: [defaultCard],
      earnRates: [],
      benefits: [visibleDefault, { ...hiddenDefault, isHidden: true }],
      transferPartners: [],
      cardTransfers: [],
      transferBonuses: [],
      userCards: [],
      pointValuations: [],
      appSettings: [],
    },
    {
      cards: [defaultCard],
      earnRates: [],
      benefits: [visibleDefault, hiddenDefault],
      transferPartners: [],
      cardTransfers: [],
      transferBonuses: [],
    }
  );

  assert.deepEqual(
    result.data.benefits.map((b) => b.id),
    ["b-hid"]
  );
  assert.equal(result.data.benefits[0].isHidden, true);
});

test("buildDeltaBackupData retains catalog benefit whose only modification is redemptionDates", () => {
  const defaultCard = makeTestCard({ id: "card-default", name: "Default Card" });
  const defaultBenefit = makeTestBenefit({
    id: "b-ge",
    cardId: defaultCard.id,
    resetPeriod: "four_years",
    resetDate: "2027-01-01",
  });
  const trackedBenefit = {
    ...defaultBenefit,
    redemptionDates: { "2022": "2022-05-15" },
  };

  const result = buildDeltaBackupData(
    {
      cards: [defaultCard],
      earnRates: [],
      benefits: [trackedBenefit],
      transferPartners: [],
      cardTransfers: [],
      transferBonuses: [],
      userCards: [],
      pointValuations: [],
      appSettings: [],
    },
    {
      cards: [defaultCard],
      earnRates: [],
      benefits: [defaultBenefit],
      transferPartners: [],
      cardTransfers: [],
      transferBonuses: [],
    }
  );

  assert.deepEqual(
    result.data.benefits.map((b) => b.id),
    ["b-ge"]
  );
  assert.deepEqual(result.data.benefits[0].redemptionDates, { "2022": "2022-05-15" });
});
