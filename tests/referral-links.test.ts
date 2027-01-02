import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { isSafeHttpUrl } from "../lib/input-validation";
import * as referralConstants from "../lib/referral-constants";
import * as referralLinks from "../lib/referral-links";

const localRequire = createRequire(__filename);

const ENV_KEYS = [
  "NEXT_PUBLIC_BUY_ME_A_COFFEE_URL",
  "NEXT_PUBLIC_GITHUB_SPONSORS_URL",
  "NEXT_PUBLIC_KOFI_URL",
  "NEXT_PUBLIC_SUPPORT_URL",
  "NEXT_PUBLIC_REF_CSP",
  "NEXT_PUBLIC_REF_CSR",
  "NEXT_PUBLIC_REF_VX",
  "NEXT_PUBLIC_REF_AMEX_PLAT",
  "NEXT_PUBLIC_REF_AMEX_GOLD",
  "NEXT_PUBLIC_REF_HILTON_SURPASS",
  "NEXT_PUBLIC_REF_DELTA_PLAT",
  "NEXT_PUBLIC_REF_UNITED_EXPLORER",
  "NEXT_PUBLIC_REF_BILT",
] as const;

type ReferralConstantsModule = typeof referralConstants;
type ReferralLinksModule = typeof referralLinks;

function withEnv(
  overrides: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>>,
  run: () => void
): void {
  const saved: Record<string, string | undefined> = {};
  for (const key of ENV_KEYS) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  try {
    run();
  } finally {
    for (const key of ENV_KEYS) {
      if (saved[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = saved[key];
      }
    }
  }
}

function loadFreshModule<T>(moduleId: string): T {
  const resolved = localRequire.resolve(moduleId);
  delete localRequire.cache[resolved];
  return localRequire(resolved) as T;
}

function withFreshReferralModules(
  envOverrides: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>>,
  run: (mods: {
    constants: ReferralConstantsModule;
    links: ReferralLinksModule;
  }) => void
): void {
  withEnv(envOverrides, () => {
    const constantsResolved = localRequire.resolve("../lib/referral-constants");
    const linksResolved = localRequire.resolve("../lib/referral-links");
    try {
      const constants = loadFreshModule<ReferralConstantsModule>(
        "../lib/referral-constants"
      );
      const links = loadFreshModule<ReferralLinksModule>("../lib/referral-links");
      run({ constants, links });
    } finally {
      delete localRequire.cache[constantsResolved];
      delete localRequire.cache[linksResolved];
    }
  });
}

function createMockLocalStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  let quotaError = false;
  return {
    store,
    setQuotaError(flag: boolean) {
      quotaError = flag;
    },
    getItem(key: string): string | null {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string): void {
      if (quotaError) {
        throw new DOMException("Storage quota exceeded", "QuotaExceededError");
      }
      store.set(key, value);
    },
    removeItem(key: string): void {
      store.delete(key);
    },
  };
}

function withMockedHookRuntime(
  options: {
    env?: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>>;
    localStorage?: ReturnType<typeof createMockLocalStorage>;
    withWindow?: boolean;
  },
  run: (ctx: {
    constants: ReferralConstantsModule;
    useHook: () => ReturnType<ReferralLinksModule["useReferralLinks"]>;
    subscribeCount: () => number;
    notifyCount: () => number;
  }) => void
): void {
  const reactModule = localRequire("react") as {
    useSyncExternalStore: <T>(
      subscribe: (onStoreChange: () => void) => () => void,
      getSnapshot: () => T,
      getServerSnapshot?: () => T
    ) => T;
    useCallback: <T extends (...args: never[]) => unknown>(fn: T) => T;
  };
  const origUseSyncExternalStore = reactModule.useSyncExternalStore;
  const origUseCallback = reactModule.useCallback;

  const origWindowDesc = Object.getOwnPropertyDescriptor(globalThis, "window");
  const origStorageDesc = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const origDOMExceptionDesc = Object.getOwnPropertyDescriptor(
    globalThis,
    "DOMException"
  );

  let activeSubscriptions = 0;
  let notifications = 0;
  let cleanups: Array<() => void> = [];

  const listeners = new Map<string, Set<(e: StorageEvent) => void>>();
  const mockWindow = {
    addEventListener(type: string, listener: (e: StorageEvent) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    },
    removeEventListener(type: string, listener: (e: StorageEvent) => void) {
      listeners.get(type)?.delete(listener);
    },
  };

  const withWindow = options.withWindow ?? true;
  if (withWindow) {
    Object.defineProperty(globalThis, "window", {
      value: mockWindow,
      configurable: true,
      writable: true,
    });
    if (options.localStorage) {
      Object.defineProperty(globalThis, "localStorage", {
        value: options.localStorage,
        configurable: true,
        writable: true,
      });
    }
  } else {
    delete (globalThis as { window?: unknown }).window;
    delete (globalThis as { localStorage?: unknown }).localStorage;
  }

  if (typeof globalThis.DOMException === "undefined") {
    Object.defineProperty(globalThis, "DOMException", {
      value: class MockDOMException extends Error {
        constructor(message?: string, name?: string) {
          super(message);
          this.name = name || "Error";
        }
      },
      configurable: true,
      writable: true,
    });
  }

  reactModule.useSyncExternalStore = <T>(
    subscribe: (onStoreChange: () => void) => () => void,
    getSnapshot: () => T,
    getServerSnapshot?: () => T
  ): T => {
    const unsub = subscribe(() => {
      notifications += 1;
    });
    activeSubscriptions += 1;
    cleanups.push(unsub);
    return withWindow ? getSnapshot() : getServerSnapshot ? getServerSnapshot() : getSnapshot();
  };
  reactModule.useCallback = <T extends (...args: never[]) => unknown>(fn: T): T => fn;

  try {
    withFreshReferralModules(options.env ?? {}, ({ constants, links }) => {
      run({
        constants,
        useHook: () => links.useReferralLinks(),
        subscribeCount: () => activeSubscriptions,
        notifyCount: () => notifications,
      });
    });
  } finally {
    for (const unsub of cleanups) {
      unsub();
    }
    cleanups = [];
    reactModule.useSyncExternalStore = origUseSyncExternalStore;
    reactModule.useCallback = origUseCallback;

    if (origWindowDesc) {
      Object.defineProperty(globalThis, "window", origWindowDesc);
    } else {
      delete (globalThis as { window?: unknown }).window;
    }
    if (origStorageDesc) {
      Object.defineProperty(globalThis, "localStorage", origStorageDesc);
    } else {
      delete (globalThis as { localStorage?: unknown }).localStorage;
    }
    if (origDOMExceptionDesc) {
      Object.defineProperty(globalThis, "DOMException", origDOMExceptionDesc);
    } else {
      delete (globalThis as { DOMException?: unknown }).DOMException;
    }
  }
}

test("referral constants maintain valid static metadata and safe URLs", () => {
  assert.equal(referralConstants.STORAGE_KEY_USER_REFERRALS, "howcard-user-referral-links");
  assert.ok(referralConstants.FTC_DISCLOSURE_FULL.length > 0);
  assert.ok(referralConstants.FTC_DISCLOSURE_SHORT.length > 0);

  const cardIds = new Set<string>();
  for (const card of referralConstants.SUPPORT_REFERRAL_CARDS) {
    assert.equal(cardIds.has(card.cardId), false, `duplicate cardId: ${card.cardId}`);
    cardIds.add(card.cardId);
    assert.equal(
      isSafeHttpUrl(card.placeholderUrl),
      true,
      `placeholderUrl must be safe http(s): ${card.placeholderUrl}`
    );
    assert.ok(
      card.cardId in referralConstants.DEFAULT_CARD_REFERRALS,
      `expected ${card.cardId} in DEFAULT_CARD_REFERRALS`
    );
    assert.ok(card.annualFee >= 0, `annualFee must be non-negative for ${card.cardId}`);
  }

  for (const opt of referralConstants.SUPPORT_PLACEHOLDER_OPTIONS) {
    assert.equal(opt.isPlaceholder, true);
    assert.equal(isSafeHttpUrl(opt.url), true, `placeholder support URL must be safe: ${opt.url}`);
  }

  for (const [cardId, url] of Object.entries(referralConstants.DEFAULT_CARD_REFERRALS)) {
    if (url !== "") {
      assert.equal(isSafeHttpUrl(url), true, `default referral URL for ${cardId} must be safe`);
    }
  }
});

test("safeEnvUrl trims valid http(s) URLs and rejects unsafe schemes in SUPPORT_CONFIG and DEFAULT_CARD_REFERRALS", () => {
  withFreshReferralModules(
    {
      NEXT_PUBLIC_BUY_ME_A_COFFEE_URL: "  https://buymeacoffee.com/howcard  ",
      NEXT_PUBLIC_GITHUB_SPONSORS_URL: "javascript:alert(1)",
      NEXT_PUBLIC_KOFI_URL: "data:text/html,<script>alert(1)</script>",
      NEXT_PUBLIC_SUPPORT_URL: "http://localhost:3000/support",
      NEXT_PUBLIC_REF_CSP: "  https://refer.example.com/csp?src=1  ",
      NEXT_PUBLIC_REF_CSR: "javascript:void(0)",
      NEXT_PUBLIC_REF_VX: "vbscript:msgbox(1)",
      NEXT_PUBLIC_REF_AMEX_PLAT: "file:///etc/passwd",
      NEXT_PUBLIC_REF_AMEX_GOLD: "//evil.example.com/gold",
      NEXT_PUBLIC_REF_HILTON_SURPASS: "ftp://example.com/hilton",
      NEXT_PUBLIC_REF_DELTA_PLAT: "not-a-url",
      NEXT_PUBLIC_REF_UNITED_EXPLORER: "   ",
      NEXT_PUBLIC_REF_BILT: "http://bilt.example.com/refer",
    },
    ({ constants, links }) => {
      assert.equal(constants.SUPPORT_CONFIG.buyMeACoffeeUrl, "https://buymeacoffee.com/howcard");
      assert.equal(constants.SUPPORT_CONFIG.githubSponsorsUrl, "");
      assert.equal(constants.SUPPORT_CONFIG.kofiUrl, "");
      assert.equal(constants.SUPPORT_CONFIG.customSupportUrl, "http://localhost:3000/support");

      assert.equal(
        constants.DEFAULT_CARD_REFERRALS["card-chase-sapphire-preferred"],
        "https://refer.example.com/csp?src=1"
      );
      assert.equal(constants.DEFAULT_CARD_REFERRALS["card-chase-sapphire-reserve"], "");
      assert.equal(constants.DEFAULT_CARD_REFERRALS["card-capital-one-venture-x"], "");
      assert.equal(constants.DEFAULT_CARD_REFERRALS["card-amex-platinum"], "");
      assert.equal(constants.DEFAULT_CARD_REFERRALS["card-amex-gold"], "");
      assert.equal(constants.DEFAULT_CARD_REFERRALS["card-amex-hilton-surpass"], "");
      assert.equal(constants.DEFAULT_CARD_REFERRALS["card-amex-delta-platinum"], "");
      assert.equal(constants.DEFAULT_CARD_REFERRALS["card-chase-united-explorer"], "");
      assert.equal(
        constants.DEFAULT_CARD_REFERRALS["card-bilt-mastercard"],
        "http://bilt.example.com/refer"
      );

      assert.equal(links.hasSupportLink(), true);
      assert.deepEqual(links.getPrimarySupportLink(), {
        url: "https://buymeacoffee.com/howcard",
        label: "Buy Me a Coffee",
      });
    }
  );
});

test("getPrimarySupportLink, hasSupportLink, and getSupportPageOptions follow priority and placeholder fallback", () => {
  withFreshReferralModules({}, ({ constants, links }) => {
    assert.equal(constants.hasSupportLink(), false);
    assert.equal(links.hasSupportLink(), false);
    assert.equal(constants.getPrimarySupportLink(), null);
    assert.equal(links.getPrimarySupportLink(), null);

    const fallback = constants.getSupportPageOptions();
    assert.deepEqual(fallback, [...constants.SUPPORT_PLACEHOLDER_OPTIONS]);
    assert.notEqual(fallback, constants.SUPPORT_PLACEHOLDER_OPTIONS);
  });

  withFreshReferralModules(
    {
      NEXT_PUBLIC_GITHUB_SPONSORS_URL: "https://github.com/sponsors/howcard",
      NEXT_PUBLIC_KOFI_URL: "https://ko-fi.com/howcard",
      NEXT_PUBLIC_SUPPORT_URL: "https://howcard.example/support",
    },
    ({ constants }) => {
      assert.equal(constants.hasSupportLink(), true);
      assert.deepEqual(constants.getPrimarySupportLink(), {
        url: "https://github.com/sponsors/howcard",
        label: "GitHub Sponsors",
      });
      assert.deepEqual(
        constants.getSupportPageOptions().map((o) => ({ id: o.id, isPlaceholder: o.isPlaceholder })),
        [
          { id: "github-sponsors", isPlaceholder: false },
          { id: "kofi", isPlaceholder: false },
          { id: "custom", isPlaceholder: false },
        ]
      );
    }
  );

  withFreshReferralModules(
    {
      NEXT_PUBLIC_KOFI_URL: "https://ko-fi.com/howcard",
      NEXT_PUBLIC_SUPPORT_URL: "https://howcard.example/support",
    },
    ({ constants }) => {
      assert.deepEqual(constants.getPrimarySupportLink(), {
        url: "https://ko-fi.com/howcard",
        label: "Ko-fi",
      });
    }
  );

  withFreshReferralModules(
    { NEXT_PUBLIC_SUPPORT_URL: "https://howcard.example/support" },
    ({ constants }) => {
      assert.deepEqual(constants.getPrimarySupportLink(), {
        url: "https://howcard.example/support",
        label: "Support Project",
      });
    }
  );

  withFreshReferralModules(
    {
      NEXT_PUBLIC_BUY_ME_A_COFFEE_URL: "javascript:alert(1)",
      NEXT_PUBLIC_GITHUB_SPONSORS_URL: "data:text/plain,nope",
    },
    ({ constants }) => {
      assert.equal(constants.hasSupportLink(), false);
      assert.equal(constants.getPrimarySupportLink(), null);
      assert.deepEqual(
        constants.getSupportPageOptions(),
        [...constants.SUPPORT_PLACEHOLDER_OPTIONS]
      );
    }
  );
});

test("useReferralLinks sanitizes stored referral maps and handles malformed JSON", () => {
  const storage = createMockLocalStorage({
    [referralConstants.STORAGE_KEY_USER_REFERRALS]: JSON.stringify({
      "card-chase-sapphire-preferred": "  https://user.example/csp  ",
      "card-amex-gold": "javascript:alert(1)",
      "card-amex-platinum": "data:text/html,boom",
      "card-capital-one-venture-x": "vbscript:msgbox(1)",
      "card-bilt-mastercard": "http://user.example/bilt",
      "card-non-string-num": 123,
      "card-non-string-null": null,
      "card-non-string-bool": true,
      "card-non-string-arr": ["https://example.com"],
      "card-non-string-obj": { url: "https://example.com" },
      "card-empty": "   ",
      "card-relative": "/refer/local",
      "card-protocol-relative": "//evil.example/ref",
    }),
  });

  withMockedHookRuntime({ localStorage: storage }, ({ useHook }) => {
    const api = useHook();
    assert.deepEqual(api.userReferrals, {
      "card-chase-sapphire-preferred": "https://user.example/csp",
      "card-bilt-mastercard": "http://user.example/bilt",
    });
  });

  for (const rawPayload of ["not-json{", "null", "[]", '"hello"', "42"]) {
    const badStorage = createMockLocalStorage({
      [referralConstants.STORAGE_KEY_USER_REFERRALS]: rawPayload,
    });
    withMockedHookRuntime({ localStorage: badStorage }, ({ useHook }) => {
      assert.deepEqual(useHook().userReferrals, {});
    });
  }
});

test("useReferralLinks resolves user override over default env URL and falls back cleanly", () => {
  const storage = createMockLocalStorage({
    [referralConstants.STORAGE_KEY_USER_REFERRALS]: JSON.stringify({
      "card-chase-sapphire-preferred": "https://override.example/csp",
      "card-chase-sapphire-reserve": "javascript:alert(1)",
    }),
  });

  withMockedHookRuntime(
    {
      localStorage: storage,
      env: {
        NEXT_PUBLIC_REF_CSP: "https://env.example/csp",
        NEXT_PUBLIC_REF_CSR: "https://env.example/csr",
        NEXT_PUBLIC_REF_VX: "https://env.example/vx",
      },
    },
    ({ useHook }) => {
      const api = useHook();
      assert.equal(
        api.getCardReferralUrl("card-chase-sapphire-preferred"),
        "https://override.example/csp"
      );
      assert.equal(
        api.getCardReferralUrl("card-chase-sapphire-reserve"),
        "https://env.example/csr"
      );
      assert.equal(
        api.getCardReferralUrl("card-capital-one-venture-x"),
        "https://env.example/vx"
      );
      assert.equal(api.getCardReferralUrl("card-unknown"), undefined);
    }
  );
});

test("useReferralLinks set, remove, clear, validation, and QuotaExceededError handling", () => {
  const storage = createMockLocalStorage();

  withMockedHookRuntime({ localStorage: storage }, ({ constants, useHook, notifyCount }) => {
    const api = useHook();
    const key = constants.STORAGE_KEY_USER_REFERRALS;

    const badScheme = api.setCardReferralUrl("card-amex-gold", "javascript:alert(1)");
    assert.equal(badScheme.ok, false);
    assert.match(badScheme.error ?? "", /http:\/\/ or https:\/\//);
    assert.equal(storage.getItem(key), null);
    assert.equal(notifyCount(), 0);

    const saved = api.setCardReferralUrl("card-amex-gold", "  https://refer.example/gold  ");
    assert.deepEqual(saved, { ok: true });
    assert.equal(notifyCount(), 1);
    assert.deepEqual(JSON.parse(storage.getItem(key) ?? "{}"), {
      "card-amex-gold": "https://refer.example/gold",
    });

    const clearedByBlank = api.setCardReferralUrl("card-amex-gold", "   ");
    assert.deepEqual(clearedByBlank, { ok: true });
    assert.equal(notifyCount(), 2);
    assert.deepEqual(JSON.parse(storage.getItem(key) ?? "{}"), {});

    api.setCardReferralUrl("card-amex-platinum", "https://refer.example/plat");
    api.setCardReferralUrl("card-bilt-mastercard", "https://refer.example/bilt");
    api.removeCardReferralUrl("card-amex-platinum");
    assert.deepEqual(JSON.parse(storage.getItem(key) ?? "{}"), {
      "card-bilt-mastercard": "https://refer.example/bilt",
    });

    const origWarn = console.warn;
    console.warn = () => {};
    let quotaFail: { ok: boolean; error?: string };
    try {
      storage.setQuotaError(true);
      quotaFail = api.setCardReferralUrl("card-amex-gold", "https://refer.example/gold");
    } finally {
      storage.setQuotaError(false);
      console.warn = origWarn;
    }
    assert.equal(quotaFail.ok, false);
    assert.equal(quotaFail.error, "Browser storage quota exceeded.");

    api.clearAllReferralLinks();
    assert.equal(storage.getItem(key), null);
    assert.deepEqual(useHook().userReferrals, {});
  });
});

test("useReferralLinks returns safe defaults when window is unavailable (SSR)", () => {
  withMockedHookRuntime({ withWindow: false }, ({ useHook }) => {
    const api = useHook();
    assert.deepEqual(api.userReferrals, {});
    assert.equal(api.getCardReferralUrl("card-chase-sapphire-preferred"), undefined);
    assert.deepEqual(
      api.setCardReferralUrl("card-chase-sapphire-preferred", "https://refer.example/csp"),
      { ok: false, error: "Storage is unavailable on the server." }
    );
    assert.doesNotThrow(() => api.removeCardReferralUrl("card-chase-sapphire-preferred"));
    assert.doesNotThrow(() => api.clearAllReferralLinks());
  });
});
