import { describe, expect, it } from "vitest";
import { limitsInForce, newBoardRefusal, nextTierOf, roomOf, type BoardLimits } from "./board-limits";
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
