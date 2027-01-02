import type { SpendCategory } from "./types";

export const DEFAULT_MONTHLY_SPEND: Record<SpendCategory, number> = {
  dining: 600,
  groceries: 700,
  travel: 300,
  airfare: 250,
  hotels: 200,
  transit: 100,
  gas: 180,
  streaming: 60,
  online_shopping: 300,
  drugstores: 50,
  home_improvement: 100,
  rent: 2000,
  other: 1000,
};

export const EMPTY_MONTHLY_SPEND: Record<SpendCategory, number> = {
  dining: 0,
  groceries: 0,
  travel: 0,
  airfare: 0,
  hotels: 0,
  transit: 0,
  gas: 0,
  streaming: 0,
  online_shopping: 0,
  drugstores: 0,
  home_improvement: 0,
  rent: 0,
  other: 0,
};
