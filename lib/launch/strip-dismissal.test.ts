import { afterEach, describe, expect, it } from "vitest";
import { INSTALL_NOTE_DISMISSAL_KEY } from "../install/install-dismissal";
import {
  BANNER_DISMISSAL_KEY,
  CARD_FAILED_STRIP_DISMISSAL_KEY,
  EARLY_USER_STRIP_DISMISSAL_KEY,
  RACK_FULL_STRIP_DISMISSAL_KEY,
} from "../models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../models/toolbar-tip";
import {
  LAUNCH_NOTE_CLOSED_KEY,
  TERMS_NOTICE_CLOSED_KEY,
  closeLaunchNote,
  closeTermsNotice,
  launchNoteClosed,
  termsNoticeClosed,
  type MarkedNotice,
} from "./strip-dismissal";

const DAY: MarkedNotice = { kind: "dated", day: "2027-01-12" };
const MOVED: MarkedNotice = { kind: "dated", day: "2027-01-19" };
/** The same day once it has passed with plans still off. */
const SOON: MarkedNotice = { kind: "soon", day: "2027-01-12" };

/** Minimal storage stand-in, as lib/models/toolbar-tip.test.ts keeps one. */
function fakeStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => (store.has(key) ? (store.get(key) as string) : null),
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
}

/** Puts a stand-in in place of the browser's lasting storage, or of the visit's. */
function give(name: "localStorage" | "sessionStorage", storage: unknown) {
  Object.defineProperty(globalThis, name, { value: storage, configurable: true, writable: true });
}

describe("the launch note's put-away mark (D-12)", () => {
  afterEach(() => {
    for (const name of ["localStorage", "sessionStorage"]) Reflect.deleteProperty(globalThis, name);
  });

  it("has a key of its own, which no other strip or note uses", () => {
    expect(LAUNCH_NOTE_CLOSED_KEY).toBe("shaper-launch-note-closed");
    expect([
      BANNER_DISMISSAL_KEY,
      RACK_FULL_STRIP_DISMISSAL_KEY,
      CARD_FAILED_STRIP_DISMISSAL_KEY,
      EARLY_USER_STRIP_DISMISSAL_KEY,
      TOOLBAR_TIP_DISMISSAL_KEY,
      INSTALL_NOTE_DISMISSAL_KEY,
      TERMS_NOTICE_CLOSED_KEY,
    ]).not.toContain(LAUNCH_NOTE_CLOSED_KEY);
  });

  it("nothing stored: not closed; closed for a day: closed for that day", () => {
    give("localStorage", fakeStorage());
    expect(launchNoteClosed(DAY)).toBe(false);
    closeLaunchNote(DAY);
    expect(launchNoteClosed(DAY)).toBe(true);
  });

  it("a launch day that has moved is not closed, and closing that one puts the first out of mind", () => {
    give("localStorage", fakeStorage());
    closeLaunchNote(DAY);
    expect(launchNoteClosed(MOVED)).toBe(false);
    closeLaunchNote(MOVED);
    expect(launchNoteClosed(MOVED)).toBe(true);
    expect(launchNoteClosed(DAY)).toBe(false);
  });

  it("a launch day that passes with plans still off brings the strip back once, because its words change", () => {
    give("localStorage", fakeStorage());
    closeLaunchNote(DAY);
    expect(launchNoteClosed(SOON)).toBe(false);
    closeLaunchNote(SOON);
    expect(launchNoteClosed(SOON)).toBe(true);
  });

  it.each(["", "true", "2027-01-12", "dated", "dated:2027-1-12", "dated:2027-01-12 ", "soon:2027-01-12", "null", "{}"])("a mark of %j is not this notice's", (held) => {
    give("localStorage", fakeStorage({ [LAUNCH_NOTE_CLOSED_KEY]: held }));
    expect(launchNoteClosed(DAY)).toBe(false);
  });

  it("lasts across visits: it is in the lasting storage and never in the visit's", () => {
    const lasting = fakeStorage();
    const visit = fakeStorage();
    give("localStorage", lasting);
    give("sessionStorage", visit);
    closeLaunchNote(DAY);
    expect(lasting.getItem(LAUNCH_NOTE_CLOSED_KEY)).toBe("dated:2027-01-12");
    expect(visit.getItem(LAUNCH_NOTE_CLOSED_KEY)).toBeNull();
    // A new visit: the visit's storage is empty, and the note is still closed.
    give("sessionStorage", fakeStorage());
    expect(launchNoteClosed(DAY)).toBe(true);
  });

  it("with no storage at all, as on the server, it reads as not closed and writes nothing, with no error", () => {
    give("localStorage", undefined);
    expect(launchNoteClosed(DAY)).toBe(false);
    expect(() => closeLaunchNote(DAY)).not.toThrow();
    expect(launchNoteClosed(DAY)).toBe(false);
  });

  it("with storage blocked, it reads as not closed and writing does nothing, with no error", () => {
    const blocked = () => {
      throw new Error("SecurityError");
    };
    give("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(() => launchNoteClosed(DAY)).not.toThrow();
    expect(launchNoteClosed(DAY)).toBe(false);
    expect(() => closeLaunchNote(DAY)).not.toThrow();
  });

  it("with the storage itself refused, as Safari does with cookies blocked, the same", () => {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get: () => {
        throw new Error("SecurityError");
      },
    });
    expect(launchNoteClosed(DAY)).toBe(false);
    expect(() => closeLaunchNote(DAY)).not.toThrow();
  });
});

describe("the notice of the new terms, put away for the visit (Phase 32, D-10)", () => {
  const APPLIES = "2027-01-17";
  afterEach(() => {
    for (const name of ["localStorage", "sessionStorage"]) Reflect.deleteProperty(globalThis, name);
  });

  it("has a key of its own, which no other strip or note uses", () => {
    expect(TERMS_NOTICE_CLOSED_KEY).toBe("shaper-terms-notice-closed");
    expect([
      BANNER_DISMISSAL_KEY,
      RACK_FULL_STRIP_DISMISSAL_KEY,
      CARD_FAILED_STRIP_DISMISSAL_KEY,
      EARLY_USER_STRIP_DISMISSAL_KEY,
      TOOLBAR_TIP_DISMISSAL_KEY,
      INSTALL_NOTE_DISMISSAL_KEY,
    ]).not.toContain(TERMS_NOTICE_CLOSED_KEY);
  });

  it("is away for the visit and back at the next one: the mark is in the visit's storage and never in the lasting one", () => {
    const lasting = fakeStorage();
    give("localStorage", lasting);
    give("sessionStorage", fakeStorage());
    expect(termsNoticeClosed(APPLIES)).toBe(false);
    closeTermsNotice(APPLIES);
    expect(termsNoticeClosed(APPLIES)).toBe(true);
    expect(lasting.getItem(TERMS_NOTICE_CLOSED_KEY)).toBeNull();
    give("sessionStorage", fakeStorage());
    expect(termsNoticeClosed(APPLIES)).toBe(false);
  });

  it("a new-terms day that moves brings it back in the same visit, and the launch note's own mark does nothing to it", () => {
    give("localStorage", fakeStorage());
    give("sessionStorage", fakeStorage());
    closeLaunchNote(DAY);
    expect(termsNoticeClosed(APPLIES)).toBe(false);
    closeTermsNotice(APPLIES);
    expect(termsNoticeClosed("2027-01-18")).toBe(false);
  });

  it("with storage missing or blocked it is not put away, and no error reaches the page", () => {
    const blocked = () => {
      throw new Error("SecurityError");
    };
    for (const storage of [undefined, { getItem: blocked, setItem: blocked, removeItem: blocked }]) {
      give("sessionStorage", storage);
      expect(() => closeTermsNotice(APPLIES)).not.toThrow();
      expect(termsNoticeClosed(APPLIES)).toBe(false);
    }
  });
});
