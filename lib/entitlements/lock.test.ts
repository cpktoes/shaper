import { describe, expect, it } from "vitest";
import { lockOf, lockTierOf, printNeedsAccount, type Lock } from "./lock";
import { entitlementsFor, type AccountRecord, type Entitlements, type SwitchMode } from "./reader";
import { FEATURES, FEATURE_IDS, TIER_IDS, tierHas, type FeatureId, type TierId } from "./tier-table";

/**
 * The one lock rule (Phase 27, D-06, D-16), pinned as sentences about a shaper.
 *
 * The promise that matters most is the first: with the go-live switch off or at interim, no control anywhere gains a
 * padlock, for anyone. It is proven here for every feature in the table, signed in and signed out, with no record, a
 * GOOD record and an EPIC record, through the real reader (`entitlementsFor`), so the live site cannot change until the
 * switch is turned on.
 *
 * Which tier a feature sits on is read from the tier table and never typed here, so moving a feature stays one word on
 * one line of `FEATURES` and nothing in this file fails.
 */

const NOW = new Date("2026-12-25T12:00:00Z");

const RECORDS: [name: string, record: AccountRecord | null][] = [
  ["no record", null],
  ["a GOOD record", { grantTier: "low", grantEndsAt: null }],
  ["an EPIC record", { grantTier: "high", grantEndsAt: null }],
];

const SIGNED: [name: string, signedIn: boolean][] = [
  ["signed in", true],
  ["signed out", false],
];

/** The reader's real answer for one account under one state of the switch, with no dev view. */
function answer(mode: SwitchMode, signedIn: boolean, record: AccountRecord | null): Entitlements {
  return entitlementsFor({ record, mode, signedIn, view: null, now: NOW });
}

/** What the page is handed: the reader's answer beside whether the record could be read. */
function handed(entitlements: Entitlements, unreadable = false) {
  return { live: entitlements.live, unreadable, has: entitlements.has };
}

/** The reader's answer with the switch on for an account on `tier`. */
function onTier(tier: TierId): Entitlements {
  const record: AccountRecord | null = tier === "free" ? null : { grantTier: tier, grantEndsAt: null };
  return answer("on", true, record);
}

describe("with the switch off or at interim nothing gains a padlock (the live site is untouched)", () => {
  for (const mode of ["off", "interim"] as const) {
    for (const [signedName, signedIn] of SIGNED) {
      for (const [recordName, record] of RECORDS) {
        it(`${mode}, ${signedName}, ${recordName}: no feature answers padlock`, () => {
          const entitlements = answer(mode, signedIn, record);
          expect(entitlements.live).toBe(false);
          for (const feature of FEATURE_IDS) {
            expect(lockOf(handed(entitlements), feature), feature).not.toBe("padlock");
            // And not even when the record could not be read.
            expect(lockOf(handed(entitlements, true), feature), `${feature}, unreadable`).not.toBe("padlock");
          }
          // And nobody is asked for an account before printing: a visitor prints as today.
          expect(printNeedsAccount({ ...handed(entitlements), signedIn })).toBe(false);
          expect(printNeedsAccount({ ...handed(entitlements, true), signedIn })).toBe(false);
        });
      }
    }
  }

  it("the matrix above really covers every feature in the table, in both states, both ways, for all three records", () => {
    expect(FEATURE_IDS.length).toBeGreaterThanOrEqual(12);
    let cells = 0;
    for (const mode of ["off", "interim"] as const) {
      for (const [, signedIn] of SIGNED) {
        for (const [, record] of RECORDS) {
          for (const feature of FEATURE_IDS) {
            const lock: Lock = lockOf(handed(answer(mode, signedIn, record)), feature);
            expect(["open", "today"]).toContain(lock);
            cells += 1;
          }
        }
      }
    }
    expect(cells).toBe(2 * 2 * 3 * FEATURE_IDS.length);
  });

  it("what is locked today answers today: a visitor's One Long Sheet, STEP and 3D .dxf keep today's greyed look", () => {
    const visitor = handed(answer("off", false, null));
    for (const feature of ["long-sheet", "step-export", "dxf-export"] as const) expect(lockOf(visitor, feature), feature).toBe("today");
    // What is free today is simply open: there is nothing to lock.
    for (const feature of ["brd-open", "brd-export", "photo-trace", "full-size-printing", "order-form-clean"] as const) {
      expect(lockOf(visitor, feature), feature).toBe("open");
    }
  });
});

describe("with the switch on, the tier table decides which controls carry a padlock", () => {
  const paid = FEATURE_IDS.filter((feature) => !tierHas("free", feature));

  it("FAIR: a padlock on every feature GOOD or EPIC adds, and none of the paid features is open", () => {
    const fair = handed(onTier("free"));
    expect(paid.length).toBeGreaterThan(0);
    for (const feature of paid) expect(lockOf(fair, feature), feature).toBe("padlock");
    expect(paid.filter((feature) => lockOf(fair, feature) === "open")).toEqual([]);
  });

  it("GOOD: a padlock on exactly EPIC's features, and everything GOOD has is open", () => {
    const good = handed(onTier("low"));
    const locked = FEATURE_IDS.filter((feature) => lockOf(good, feature) === "padlock");
    expect(locked).toEqual(FEATURE_IDS.filter((feature) => !tierHas("low", feature)));
    expect(locked).toEqual(FEATURE_IDS.filter((feature) => FEATURES[feature] === "high"));
    for (const feature of FEATURE_IDS.filter((f) => tierHas("low", f))) expect(lockOf(good, feature), feature).toBe("open");
  });

  it("EPIC: everything is open", () => {
    const epic = handed(onTier("high"));
    for (const feature of FEATURE_IDS) expect(lockOf(epic, feature), feature).toBe("open");
  });

  it("a signed-out visitor sees FAIR's locks (D-11)", () => {
    const visitor = handed(answer("on", false, null));
    const fair = handed(onTier("free"));
    for (const feature of FEATURE_IDS) expect(lockOf(visitor, feature), feature).toBe(lockOf(fair, feature));
  });

  it("with the switch on the answer is never today: a control is open or it carries the padlock", () => {
    for (const tier of TIER_IDS) {
      for (const feature of FEATURE_IDS) expect(lockOf(handed(onTier(tier)), feature), `${tier} ${feature}`).not.toBe("today");
    }
  });
});

describe("a record that could not be read never draws a padlock (D-16)", () => {
  it("unreadable with the new rules in force: every feature is open", () => {
    // What the server hands the page when the read fails: the free answer, beside the fact that it could not check.
    const couldNotCheck = handed(answer("on", true, null), true);
    expect(couldNotCheck.live).toBe(true);
    for (const feature of FEATURE_IDS) expect(lockOf(couldNotCheck, feature), feature).toBe("open");
  });

  it("the same account, read properly, would have had FAIR's padlocks: the difference is only that the read failed", () => {
    const read = handed(answer("on", true, null), false);
    expect(FEATURE_IDS.some((feature) => lockOf(read, feature) === "padlock")).toBe(true);
  });
});

describe("lockTierOf: the tier a lock window names is the lowest tier that has the feature", () => {
  /** The features GOOD adds and the features EPIC adds, as the founder ruled them; which is which is read from the table. */
  const NAMED: readonly FeatureId[] = [
    "brd-open",
    "photo-trace",
    "full-size-printing",
    "brd-export",
    "order-form-clean",
    "private-boards",
    "long-sheet",
    "step-export",
    "dxf-export",
    "branding",
    "shop-logo",
    "private-by-default",
  ];

  it("covers every feature in the table", () => {
    expect([...NAMED].sort()).toEqual([...FEATURE_IDS].sort());
  });

  for (const feature of NAMED) {
    it(`${feature}: the named tier has it, and the tier below does not`, () => {
      const tier = lockTierOf(feature);
      expect(tier).toBe(FEATURES[feature]);
      expect(tierHas(tier, feature)).toBe(true);
      const below = TIER_IDS[TIER_IDS.indexOf(tier) - 1];
      if (below !== undefined) expect(tierHas(below, feature)).toBe(false);
    });
  }

  it("a feature the low tier has is named for the low tier, never the high one that also has it", () => {
    for (const feature of FEATURE_IDS.filter((f) => tierHas("low", f) && !tierHas("free", f))) {
      expect(lockTierOf(feature), feature).toBe("low");
    }
    for (const feature of FEATURE_IDS.filter((f) => !tierHas("low", f))) expect(lockTierOf(feature), feature).toBe("high");
  });

  it("a locked control always names a tier above the shaper's own", () => {
    for (const tier of TIER_IDS) {
      for (const feature of FEATURE_IDS) {
        if (lockOf(handed(onTier(tier)), feature) !== "padlock") continue;
        expect(TIER_IDS.indexOf(lockTierOf(feature)), `${tier} ${feature}`).toBeGreaterThan(TIER_IDS.indexOf(tier));
      }
    }
  });
});

describe("printNeedsAccount: a visitor is asked for a free account before printing, once the new rules are in force (D-12)", () => {
  it("a visitor, with the new rules in force and the answer read: yes", () => {
    const visitor = answer("on", false, null);
    expect(visitor.live).toBe(true);
    expect(printNeedsAccount({ ...handed(visitor), signedIn: false })).toBe(true);
  });

  it("a signed-in shaper is never asked, on any tier", () => {
    for (const tier of TIER_IDS) {
      expect(printNeedsAccount({ ...handed(onTier(tier)), signedIn: true }), tier).toBe(false);
    }
  });

  it("with the switch off or at interim nobody is asked, signed in or not, whatever the record (D-15)", () => {
    let cells = 0;
    for (const mode of ["off", "interim"] as const) {
      for (const [, signedIn] of SIGNED) {
        for (const [, record] of RECORDS) {
          for (const unreadable of [false, true]) {
            expect(printNeedsAccount({ ...handed(answer(mode, signedIn, record), unreadable), signedIn }), `${mode} ${signedIn} ${unreadable}`).toBe(false);
            cells += 1;
          }
        }
      }
    }
    expect(cells).toBe(2 * 2 * 3 * 2);
  });

  it("an answer that could not be read asks nobody, even with the new rules in force (D-16)", () => {
    const couldNotCheck = handed(answer("on", true, null), true);
    expect(couldNotCheck.live).toBe(true);
    expect(printNeedsAccount({ ...couldNotCheck, signedIn: true })).toBe(false);
    expect(printNeedsAccount({ ...couldNotCheck, signedIn: false })).toBe(false);
  });

  it("it is true in exactly one of the eight cases: live, read, and not signed in", () => {
    const asked: string[] = [];
    for (const live of [true, false]) {
      for (const unreadable of [true, false]) {
        for (const signedIn of [true, false]) {
          if (printNeedsAccount({ live, unreadable, signedIn })) asked.push(JSON.stringify({ live, unreadable, signedIn }));
        }
      }
    }
    expect(asked).toEqual([JSON.stringify({ live: true, unreadable: false, signedIn: false })]);
  });

  it("it never depends on the tier: what a plan includes is the padlock's question, not this one", () => {
    // A visitor seen through each tier (the founder's picker can show a signed-out visitor any tier): still asked.
    for (const view of TIER_IDS) {
      const seen = entitlementsFor({ record: null, mode: "off", signedIn: false, view, now: NOW });
      expect(seen.live).toBe(true);
      expect(printNeedsAccount({ ...handed(seen), signedIn: false }), view).toBe(true);
    }
  });
});
