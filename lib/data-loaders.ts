type SeedCatalogModule = typeof import("./seed-data");
type TransferCatalogModule = typeof import("./transfer-catalog");
type CardChangesModule = typeof import("./card-changes-data");

let seedCatalogPromise: Promise<SeedCatalogModule> | null = null;
let transferCatalogPromise: Promise<TransferCatalogModule> | null = null;
let cardChangesPromise: Promise<CardChangesModule> | null = null;

/**
 * Dynamically loads and caches `lib/seed-data` so cold client bundles do not
 * eagerly include the full curated card catalog.
 */
export function loadSeedCatalog(): Promise<SeedCatalogModule> {
  if (!seedCatalogPromise) {
    seedCatalogPromise = import("./seed-data").catch((err) => {
      seedCatalogPromise = null;
      throw err;
    });
  }
  return seedCatalogPromise;
}

/**
 * Dynamically loads and caches `lib/transfer-catalog`.
 */
export function loadTransferCatalog(): Promise<TransferCatalogModule> {
  if (!transferCatalogPromise) {
    transferCatalogPromise = import("./transfer-catalog").catch((err) => {
      transferCatalogPromise = null;
      throw err;
    });
  }
  return transferCatalogPromise;
}

/**
 * Dynamically loads and caches `lib/card-changes-data` so routes that do not
 * immediately display the full change log do not eagerly bundle it.
 */
export function loadCardChangesData(): Promise<CardChangesModule> {
  if (!cardChangesPromise) {
    cardChangesPromise = import("./card-changes-data").catch((err) => {
      cardChangesPromise = null;
      throw err;
    });
  }
  return cardChangesPromise;
}
