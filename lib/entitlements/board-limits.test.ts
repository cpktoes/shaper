import { describe, expect, it } from "vitest";
import {
  asksBeforePublic,
  goingPrivateRefusal,
  headingCount,
  limitsInForce,
  newBoardRefusal,
  nextTierOf,
  roomOf,
  type BoardLimits,
} from "./board-limits";
import { PRETEND_HIGH_RECORD, entitlementsFor, type Entitlements, type TierView } from "./reader";
import { LIMITS, TIER_IDS, type TierId } from "./tier-table";

/**
 * The saved-board rule (Phase 28, LIMIT-01), pinned as sentences about a shaper. Every number here is read from the
 * tier table, so changing what a plan saves stays a one-line change there; the cases are named by where the shaper
 * stands against their plan's number (one under, at, one over), which is what the rule is about.
 */

const NOW = new Date("2026-12-27T12:00:00Z");

/** The reader's own answer for a tier view, exactly as a Server Action holds it: no extra field of any kind. */
function readerAnswer(view: TierView | null, mode: "off" | "interim" | "on" = "on", signedIn = true): Entitlements {
  return entitlementsFor({ record: null, mode, signedIn, view, now: NOW });
}

const limitsOf = (tier: TierId): BoardLimits => ({ ...LIMITS[tier] });

describe("limitsInForce: when a plan's two numbers are in force", () => {
  it.each(TIER_IDS)("the reader's bare answer for the %s tier puts that tier's two numbers in force", (tier) => {
    const answer = readerAnswer(tier);
    // This is the answer every Server Action that writes holds, so it carries neither mark.
    expect(Object.keys(answer).sort()).toEqual(["has", "limits", "live", "tier"]);
    expect(limitsInForce(answer)).toEqual(limitsOf(tier));
  });

  it("the switch on with no grant on the record is the free tier's numbers", () => {
    expect(limitsInForce(readerAnswer(null, "on"))).toEqual(limitsOf("free"));
  });

  it("a signed-out caller is claimed no limit, whatever the tier's numbers say", () => {
    for (const tier of TIER_IDS) expect(limitsInForce({ limits: LIMITS[tier], signedIn: false }), tier).toBeNull();
  });

  it("an account that couldn't be read is claimed no limit", () => {
    for (const tier of TIER_IDS) {
      expect(limitsInForce({ limits: LIMITS[tier], unreadable: true }), tier).toBeNull();
      expect(limitsInForce({ limits: LIMITS[tier], unreadable: true, signedIn: true }), tier).toBeNull();
    }
  });

  it("both marks set the ordinary way (readable, signed in) leave the numbers in force", () => {
    expect(limitsInForce({ limits: LIMITS.low, unreadable: false, signedIn: true })).toEqual(limitsOf("low"));
  });

  it("today's site has no limit in force, for a free account and for a Pro one", () => {
    // A free account's answer today carries a private 0 with no saved number: that is not a limit.
    const free = readerAnswer(null, "off");
    expect(free.limits).toEqual({ savedBoards: null, privateBoards: 0 });
    expect(limitsInForce(free)).toBeNull();
    expect(limitsInForce(entitlementsFor({ record: PRETEND_HIGH_RECORD, mode: "off", signedIn: true, view: null, now: NOW }))).toBeNull();
    expect(limitsInForce(readerAnswer("live-today", "on"))).toBeNull();
  });

  it("the interim state has no limit in force, signed in or signed out", () => {
    expect(limitsInForce(readerAnswer(null, "interim", true))).toBeNull();
    expect(limitsInForce(readerAnswer(null, "interim", false))).toBeNull();
    expect(limitsInForce(readerAnswer("live-interim", "on", true))).toBeNull();
  });

  it("a saved number with no private number means every saved board may be private", () => {
    expect(limitsInForce({ limits: { savedBoards: 7, privateBoards: null } })).toEqual({ savedBoards: 7, privateBoards: 7 });
  });
});

describe("newBoardRefusal: a new board, one under, at and one over each number", () => {
  const free = limitsOf("free");
  const low = limitsOf("low");
  const high = limitsOf("high");

  it("the free tier saves a new public board under its number and refuses it at and over", () => {
    expect(newBoardRefusal(free, { saved: free.savedBoards - 1, private: 0 }, true)).toBeNull();
    expect(newBoardRefusal(free, { saved: free.savedBoards, private: 0 }, true)).toBe("board-limit");
    expect(newBoardRefusal(free, { saved: free.savedBoards + 1, private: 0 }, true)).toBe("board-limit");
    expect(newBoardRefusal(free, { saved: 12, private: 0 }, true)).toBe("board-limit");
  });

  it("the low tier saves a new public board under its number and refuses it at and over", () => {
    expect(newBoardRefusal(low, { saved: low.savedBoards - 1, private: 0 }, true)).toBeNull();
    expect(newBoardRefusal(low, { saved: low.savedBoards, private: 0 }, true)).toBe("board-limit");
    expect(newBoardRefusal(low, { saved: low.savedBoards + 1, private: 0 }, true)).toBe("board-limit");
  });

  it("a new public board is never asked about private boards, however many there are", () => {
    expect(newBoardRefusal(low, { saved: 10, private: low.privateBoards + 3 }, true)).toBeNull();
  });

  it("a new private board on the low tier is saved under the private number and refused at and over", () => {
    expect(newBoardRefusal(low, { saved: 10, private: low.privateBoards - 1 }, false)).toBeNull();
    expect(newBoardRefusal(low, { saved: 10, private: low.privateBoards }, false)).toBe("private-limit");
    expect(newBoardRefusal(low, { saved: 10, private: low.privateBoards + 1 }, false)).toBe("private-limit");
  });

  it("the rack is asked first: a full rack reads as full even when the private boards are used up too", () => {
    expect(newBoardRefusal(low, { saved: low.savedBoards, private: low.privateBoards }, false)).toBe("board-limit");
    expect(newBoardRefusal(low, { saved: low.savedBoards + 2, private: 0 }, false)).toBe("board-limit");
  });

  it("the high tier saves a new board, public or private, under its number and refuses it at and over", () => {
    for (const isPublic of [true, false]) {
      expect(newBoardRefusal(high, { saved: high.savedBoards - 1, private: 40 }, isPublic)).toBeNull();
      expect(newBoardRefusal(high, { saved: high.savedBoards, private: 40 }, isPublic)).toBe("board-limit");
      expect(newBoardRefusal(high, { saved: high.savedBoards + 1, private: 40 }, isPublic)).toBe("board-limit");
    }
  });

  it("the free tier has no private board to give a new private one", () => {
    expect(newBoardRefusal(free, { saved: 0, private: 0 }, false)).toBe("private-limit");
  });
});

describe("nextTierOf and roomOf", () => {
  it("each tier's next plan up is the one after it, and the top tier has none", () => {
    expect(TIER_IDS.map(nextTierOf)).toEqual([...TIER_IDS.slice(1), null]);
  });

  it("the room a refusal carries is the server's counts beside the plan's two numbers", () => {
    expect(roomOf("free", limitsOf("free"), { saved: 12, private: 2 })).toEqual({
      tier: "free",
      saved: 12,
      savedLimit: LIMITS.free.savedBoards,
      private: 2,
      privateLimit: LIMITS.free.privateBoards,
    });
  });
});

describe("goingPrivateRefusal: a saved board going private, against the owner's other private boards", () => {
  const low = limitsOf("low");
  const high = limitsOf("high");

  it("the low tier lets a board go private under its private number and refuses at and over it", () => {
    expect(goingPrivateRefusal(low, low.privateBoards - 1)).toBeNull();
    expect(goingPrivateRefusal(low, low.privateBoards)).toBe("private-limit");
    expect(goingPrivateRefusal(low, low.privateBoards + 1)).toBe("private-limit");
    expect(goingPrivateRefusal(low, 20)).toBe("private-limit");
    expect(goingPrivateRefusal(low, 0)).toBeNull();
  });

  it("the high tier lets every board go private until all of its boards already are", () => {
    expect(goingPrivateRefusal(high, 0)).toBeNull();
    expect(goingPrivateRefusal(high, high.privateBoards - 1)).toBeNull();
    expect(goingPrivateRefusal(high, high.privateBoards)).toBe("private-limit");
  });

  it("a plan with no private boards has none to give (that plan's own lock answers first on the page)", () => {
    expect(goingPrivateRefusal(limitsOf("free"), 0)).toBe("private-limit");
  });
});

describe("asksBeforePublic: making a board public asks first only when it couldn't be made private again (D-08)", () => {
  const low = limitsOf("low");

  it("the low tier asks only above its private number", () => {
    expect(asksBeforePublic(low, 20)).toBe(true);
    expect(asksBeforePublic(low, low.privateBoards + 1)).toBe(true);
    expect(asksBeforePublic(low, low.privateBoards)).toBe(false);
    expect(asksBeforePublic(low, low.privateBoards - 1)).toBe(false);
    expect(asksBeforePublic(low, 0)).toBe(false);
  });

  it("a plan with no private boards never asks this way: it keeps its own one-way box", () => {
    for (const privates of [0, 1, 3, 12]) expect(asksBeforePublic(limitsOf("free"), privates), String(privates)).toBe(false);
  });

  it("the high tier asks only if it is somehow over its own number", () => {
    const high = limitsOf("high");
    expect(asksBeforePublic(high, high.privateBoards)).toBe(false);
    expect(asksBeforePublic(high, high.privateBoards + 1)).toBe(true);
  });
});

describe("headingCount: how the rack's heading counts (D-05, D-11)", () => {
  it.each(["free", "low"] as const)("the %s tier always counts against its number, and reads over above it", (tier) => {
    const limits = limitsOf(tier);
    expect(headingCount(limits, tier, 0)).toBe("of-limit");
    expect(headingCount(limits, tier, limits.savedBoards - 1)).toBe("of-limit");
    expect(headingCount(limits, tier, limits.savedBoards)).toBe("of-limit");
    expect(headingCount(limits, tier, limits.savedBoards + 1)).toBe("over");
    expect(headingCount(limits, tier, limits.savedBoards + 9)).toBe("over");
  });

  it("the top tier keeps the plain count until it is within ten of its number", () => {
    const limits = limitsOf("high");
    const near = limits.savedBoards - 10;
    expect(headingCount(limits, "high", 0)).toBe("plain");
    expect(headingCount(limits, "high", 37)).toBe("plain");
    expect(headingCount(limits, "high", near - 1)).toBe("plain");
    expect(headingCount(limits, "high", near)).toBe("of-limit");
    expect(headingCount(limits, "high", near + 4)).toBe("of-limit");
    expect(headingCount(limits, "high", limits.savedBoards)).toBe("of-limit");
    expect(headingCount(limits, "high", limits.savedBoards + 1)).toBe("over");
  });
});

describe("the rule names no board to change (D-12)", () => {
  it("every function answers a value about a count, and none takes a board, an id or a database", async () => {
    const source = (await import("node:fs")).readFileSync(new URL("./board-limits.ts", import.meta.url), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    const exported = [...code.matchAll(/export function (\w+)\(([^)]*)\)/g)].map((m) => ({ name: m[1], params: m[2] }));
    expect(exported.map((fn) => fn.name).sort()).toEqual(
      ["asksBeforePublic", "goingPrivateRefusal", "headingCount", "limitsInForce", "newBoardRefusal", "nextTierOf", "roomOf"].sort(),
    );
    for (const fn of exported) expect(fn.params, fn.name).not.toMatch(/\b(?:id|modelId|boardId|database|db|snapshot)\b/i);
    expect(code).not.toMatch(/\b(?:delete|hide|publish|unpublish)\w*\s*\(/i);
  });
});
