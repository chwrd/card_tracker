import type {
  Benefit,
  CreditCard,
  UserCard,
  WalletCardWithDetails,
} from "../lib/types";

export function makeTestCard(overrides: Partial<CreditCard> = {}): CreditCard {
  return {
    id: "card-test-1",
    name: "Test Sapphire",
    issuer: "chase",
    network: "visa",
    pointsCurrency: "ultimate_rewards",
    pointsCurrencyName: "Ultimate Rewards",
    annualFee: 95,
    isCustom: false,
    color: "#1a365d",
    iconEmoji: "💳",
    ...overrides,
  };
}

export function makeTestBenefit(overrides: Partial<Benefit> = {}): Benefit {
  return {
    id: "b-test",
    cardId: "card-test",
    name: "Test Credit",
    description: "",
    type: "credit",
    annualValue: 120,
    usedValue: 0,
    resetPeriod: "monthly",
    resetDate: "2026-12-31",
    ...overrides,
  };
}

export function makeTestUserCard(overrides: Partial<UserCard> = {}): UserCard {
  return {
    id: "uc-test-1",
    cardId: "card-test-1",
    addedDate: "2026-01-15",
    renewalDate: "2027-01-15",
    isActive: true,
    notes: "",
    ...overrides,
  };
}

export function makeTestWalletCard(
  cardOverrides: Partial<CreditCard> = {},
  benefits: Benefit[] = [],
  userCardOverrides: Partial<UserCard> = {}
): WalletCardWithDetails {
  const card = makeTestCard({
    id: "card-test",
    name: "Test Platinum",
    issuer: "amex",
    network: "amex",
    pointsCurrency: "membership_rewards",
    pointsCurrencyName: "Membership Rewards",
    annualFee: 695,
    color: "#71717a",
    ...cardOverrides,
  });

  const userCard = makeTestUserCard({
    id: "uc-test",
    cardId: card.id,
    addedDate: "2025-03-15",
    renewalDate: "2026-03-15",
    ...userCardOverrides,
  });

  return {
    card: {
      ...card,
      earnRates: [],
      benefits,
      transfers: [],
    },
    userCard,
  };
}
