import { afterEach, describe, expect, it } from "vitest";
import {
  BANNER_DISMISSAL_KEY,
  CARD_FAILED_STRIP_DISMISSAL_KEY,
  RACK_FULL_STRIP_DISMISSAL_KEY,
  readBannerDismissal,
  readCardFailedStripDismissal,
  readRackFullStripDismissal,
  shouldShowCardFailedStrip,
  shouldShowRackFullStrip,
  shouldShowSignInBanner,
  writeBannerDismissal,
  writeCardFailedStripDismissal,
  writeRackFullStripDismissal,
} from "./banner-dismissal";

describe("shouldShowSignInBanner", () => {
  it("signed out and not dismissed: offers the payoff", () => {
    expect(shouldShowSignInBanner({ signedIn: false, dismissed: false })).toBe(true);
  });

  it("signed out and dismissed: stays hidden for the rest of the visit", () => {
    expect(shouldShowSignInBanner({ signedIn: false, dismissed: true })).toBe(false);
  });

  it("signed in and not dismissed: a shaper who already has an account is not offered one", () => {
    expect(shouldShowSignInBanner({ signedIn: true, dismissed: false })).toBe(false);
  });

  it("signed in and dismissed: still hidden", () => {
    expect(shouldShowSignInBanner({ signedIn: true, dismissed: true })).toBe(false);
  });
});

describe("BANNER_DISMISSAL_KEY", () => {
  it("is a stable, non-empty string", () => {
    expect(typeof BANNER_DISMISSAL_KEY).toBe("string");
    expect(BANNER_DISMISSAL_KEY.length).toBeGreaterThan(0);
  });
});

/** Minimal sessionStorage stand-in, following lib/theme.test.ts's fakeRoot pattern. */
function fakeSessionStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => (store.has(key) ? (store.get(key) as string) : null),
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
}

describe("readBannerDismissal / writeBannerDismissal", () => {
  afterEach(() => {
    // @ts-expect-error test-only cleanup of a global these functions deliberately read through
    // a try/catch, so a stray fake from one test must not leak into the next.
    delete globalThis.sessionStorage;
  });

  it("returns false rather than throwing when sessionStorage does not exist at all", () => {
    // No sessionStorage global — the node test environment's default state, and also what a
    // server render sees.
    expect(() => readBannerDismissal()).not.toThrow();
    expect(readBannerDismissal()).toBe(false);
  });

  it("reads back what writeBannerDismissal wrote", () => {
    // @ts-expect-error assigning a fake sessionStorage for the node test environment
    globalThis.sessionStorage = fakeSessionStorage();
    expect(readBannerDismissal()).toBe(false);
    writeBannerDismissal();
    expect(readBannerDismissal()).toBe(true);
  });

  it("returns false for an unexpected stored value rather than throwing", () => {
    // @ts-expect-error assigning a fake sessionStorage for the node test environment
    globalThis.sessionStorage = fakeSessionStorage({ [BANNER_DISMISSAL_KEY]: "yes" });
    expect(readBannerDismissal()).toBe(false);
  });

  it("does not throw when storage access itself throws (Safari private mode, blocked cookies)", () => {
    // @ts-expect-error simulating a browser where sessionStorage access throws, the same
    // failure mode lib/theme.ts's THEME_INIT_SCRIPT guards against.
    globalThis.sessionStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(() => readBannerDismissal()).not.toThrow();
    expect(readBannerDismissal()).toBe(false);
    expect(() => writeBannerDismissal()).not.toThrow();
  });
});

describe("shouldShowRackFullStrip (Phase 28, D-01)", () => {
  const YES_NO = [true, false];
  const combinations = YES_NO.flatMap((limited) =>
    YES_NO.flatMap((signedIn) =>
      YES_NO.flatMap((neverSaved) =>
        YES_NO.flatMap((full) => YES_NO.map((dismissed) => ({ limited, signedIn, neverSaved, full, dismissed }))),
      ),
    ),
  );

  it("shows for exactly one of the thirty-two combinations: a limit, a shaper, a never-saved board, a full rack, not dismissed", () => {
    expect(combinations).toHaveLength(32);
    expect(combinations.filter(shouldShowRackFullStrip)).toEqual([
      { limited: true, signedIn: true, neverSaved: true, full: true, dismissed: false },
    ]);
  });
});

describe("the full-rack strip's dismissal", () => {
  afterEach(() => {
    // @ts-expect-error test-only cleanup, as above
    delete globalThis.sessionStorage;
  });

  it("has a key of its own, so dismissing one strip never dismisses the other", () => {
    expect(RACK_FULL_STRIP_DISMISSAL_KEY).not.toBe(BANNER_DISMISSAL_KEY);
    // @ts-expect-error assigning a fake sessionStorage for the node test environment
    globalThis.sessionStorage = fakeSessionStorage();
    writeRackFullStripDismissal();
    expect(readRackFullStripDismissal()).toBe(true);
    expect(readBannerDismissal()).toBe(false);
  });

  it("reads not dismissed, and never throws, with no storage, a stray value or storage that refuses", () => {
    expect(readRackFullStripDismissal()).toBe(false);
    expect(() => writeRackFullStripDismissal()).not.toThrow();
    // @ts-expect-error assigning a fake sessionStorage for the node test environment
    globalThis.sessionStorage = fakeSessionStorage({ [RACK_FULL_STRIP_DISMISSAL_KEY]: "yes" });
    expect(readRackFullStripDismissal()).toBe(false);
    // @ts-expect-error simulating a browser where sessionStorage access throws
    globalThis.sessionStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(readRackFullStripDismissal()).toBe(false);
    expect(() => writeRackFullStripDismissal()).not.toThrow();
  });
});

describe("shouldShowCardFailedStrip (Phase 29, D-06)", () => {
  it("shows only with a notice that has not been put away this visit", () => {
    expect(shouldShowCardFailedStrip({ failed: true, dismissed: false })).toBe(true);
    expect(shouldShowCardFailedStrip({ failed: true, dismissed: true })).toBe(false);
    expect(shouldShowCardFailedStrip({ failed: false, dismissed: false })).toBe(false);
    expect(shouldShowCardFailedStrip({ failed: false, dismissed: true })).toBe(false);
  });
});

describe("the failed-card strip's dismissal", () => {
  afterEach(() => {
    // @ts-expect-error test-only cleanup, as above
    delete globalThis.sessionStorage;
  });

  it("has a key of its own, so putting it away puts neither other strip away, and the other way round", () => {
    expect(CARD_FAILED_STRIP_DISMISSAL_KEY).toBe("shaper-card-failed-strip-dismissed");
    expect(new Set([BANNER_DISMISSAL_KEY, RACK_FULL_STRIP_DISMISSAL_KEY, CARD_FAILED_STRIP_DISMISSAL_KEY]).size).toBe(3);
    // @ts-expect-error assigning a fake sessionStorage for the node test environment
    globalThis.sessionStorage = fakeSessionStorage();
    writeRackFullStripDismissal();
    writeBannerDismissal();
    expect(readCardFailedStripDismissal()).toBe(false);
    // @ts-expect-error assigning a fake sessionStorage for the node test environment
    globalThis.sessionStorage = fakeSessionStorage();
    writeCardFailedStripDismissal();
    expect(readCardFailedStripDismissal()).toBe(true);
    expect(readRackFullStripDismissal()).toBe(false);
    expect(readBannerDismissal()).toBe(false);
  });

  it("reads not dismissed, and never throws, with no storage, a stray value or storage that refuses", () => {
    expect(readCardFailedStripDismissal()).toBe(false);
    expect(() => writeCardFailedStripDismissal()).not.toThrow();
    // @ts-expect-error assigning a fake sessionStorage for the node test environment
    globalThis.sessionStorage = fakeSessionStorage({ [CARD_FAILED_STRIP_DISMISSAL_KEY]: "yes" });
    expect(readCardFailedStripDismissal()).toBe(false);
    // @ts-expect-error simulating a browser where sessionStorage access throws
    globalThis.sessionStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(readCardFailedStripDismissal()).toBe(false);
    expect(() => writeCardFailedStripDismissal()).not.toThrow();
  });
});
