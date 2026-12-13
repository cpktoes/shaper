import { afterEach, describe, expect, it } from "vitest";
import { BANNER_DISMISSAL_KEY } from "../models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../models/toolbar-tip";
import {
  INSTALL_NOTE_DISMISSAL_KEY,
  clearInstallNoteDismissal,
  readInstallNoteDismissal,
  writeInstallNoteDismissal,
} from "./install-dismissal";

describe("INSTALL_NOTE_DISMISSAL_KEY", () => {
  it("is its own stable key", () => {
    expect(INSTALL_NOTE_DISMISSAL_KEY).toBe("shaper-install-note-dismissed");
  });

  it("is neither the Hide Toolbar tip's key nor the sign-in banner's", () => {
    expect(INSTALL_NOTE_DISMISSAL_KEY).not.toBe(TOOLBAR_TIP_DISMISSAL_KEY);
    expect(INSTALL_NOTE_DISMISSAL_KEY).not.toBe(BANNER_DISMISSAL_KEY);
  });
});

/** Minimal localStorage stand-in, as lib/models/toolbar-tip.test.ts keeps one. */
function fakeLocalStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => (store.has(key) ? (store.get(key) as string) : null),
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
}

describe("readInstallNoteDismissal / writeInstallNoteDismissal / clearInstallNoteDismissal", () => {
  afterEach(() => {
    // @ts-expect-error test-only cleanup of a global these functions read through a try/catch
    delete globalThis.localStorage;
  });

  it("nothing stored, or no store at all (the server): not dismissed, and no throw", () => {
    expect(() => readInstallNoteDismissal()).not.toThrow();
    expect(readInstallNoteDismissal()).toBe(false);
    // @ts-expect-error assigning a fake localStorage for the node test environment
    globalThis.localStorage = fakeLocalStorage();
    expect(readInstallNoteDismissal()).toBe(false);
  });

  it("write then read → dismissed; clear then read → not dismissed", () => {
    // @ts-expect-error assigning a fake localStorage for the node test environment
    globalThis.localStorage = fakeLocalStorage();
    writeInstallNoteDismissal();
    expect(readInstallNoteDismissal()).toBe(true);
    clearInstallNoteDismissal();
    expect(readInstallNoteDismissal()).toBe(false);
  });

  it("anything but the exact stored value reads as not dismissed", () => {
    // @ts-expect-error assigning a fake localStorage for the node test environment
    globalThis.localStorage = fakeLocalStorage({ [INSTALL_NOTE_DISMISSAL_KEY]: "yes" });
    expect(readInstallNoteDismissal()).toBe(false);
  });

  it("another note's Got it does not fold this one", () => {
    // @ts-expect-error assigning a fake localStorage for the node test environment
    globalThis.localStorage = fakeLocalStorage({ [TOOLBAR_TIP_DISMISSAL_KEY]: "true" });
    expect(readInstallNoteDismissal()).toBe(false);
  });

  it("a blocked store (Safari private mode, cookies off) never throws, and reads as not dismissed", () => {
    // @ts-expect-error simulating a browser where every storage call throws
    globalThis.localStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("SecurityError");
      },
      removeItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(() => writeInstallNoteDismissal()).not.toThrow();
    expect(() => clearInstallNoteDismissal()).not.toThrow();
    expect(readInstallNoteDismissal()).toBe(false);
  });
});
