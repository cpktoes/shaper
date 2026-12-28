import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PHONE_MOVE_VIA_MENU,
  RACK_COPY,
  holdToMoveEnabled,
  movesOffered,
  rackCountText,
  rackHeadingLine,
  rackHeadingFor,
  rackSavedElsewhere,
  rackCaptionLines,
  rackShowsStartedFrom,
  rackHintText,
  countedPrivateAllowance,
  rackPrivateCountText,
  rackCountsPrivate,
  rackPrivateFigure,
  rackShopRowOf,
  rackShopRowWords,
} from "./rack-config";
import { toHandoff, entitlementsFor, type TierView } from "@/lib/entitlements/reader";
import { LIMIT_COPY, overLineWords } from "@/components/limits/limit-copy";
import { limitsInForce, roomOf } from "@/lib/entitlements/board-limits";
import { LIMITS, TIER_IDS, type TierId } from "@/lib/entitlements/tier-table";
import type { RackShopState } from "@/lib/models/rack-models";
import { SHOP_COPY } from "@/lib/shop/shop-copy";

describe("rackCaptionLines: the date line, and a copy's Started from on a line of its own (quick 261214-kh4)", () => {
  const date = new Date(2026, 11, 14, 12, 0, 0);

  it("a board that is not a copy has the date line alone", () => {
    expect(rackCaptionLines(date, null)).toEqual({ lastTouched: RACK_COPY.lastTouched(date), startedFrom: null });
  });

  it("a copy keeps the date alone on its line and gets Started from {name} as its own", () => {
    const lines = rackCaptionLines(date, "Fish");
    expect(lines.lastTouched).toBe(RACK_COPY.lastTouched(date));
    expect(lines.lastTouched).not.toContain("Started from");
    expect(lines.startedFrom).toBe("Started from Fish");
    expect(lines.startedFrom).toBe(SHOP_COPY.rack.captionStartedFrom("Fish"));
  });

  it("an empty name is not a copy, exactly as the old one line treated it", () => {
    expect(rackCaptionLines(date, "").startedFrom).toBeNull();
  });

  it("rackShowsStartedFrom: true only when a board on the rack is a copy (the whole rack keeps the room)", () => {
    expect(rackShowsStartedFrom([])).toBe(false);
    expect(rackShowsStartedFrom([{ model: null }])).toBe(false);
    expect(
      rackShowsStartedFrom([{ model: null }, { model: { startedFromName: null } }, { model: { startedFromName: "" } }]),
    ).toBe(false);
    expect(
      rackShowsStartedFrom([{ model: null }, { model: { startedFromName: null } }, { model: { startedFromName: "Fish" } }]),
    ).toBe(true);
  });

  it("a long name or one with an emoji comes back whole — the CSS cuts it, never the code", () => {
    const long = "Overhead Point Break Rhino Chaser Step-Up for Big Winter Day";
    expect(long.length).toBe(60);
    expect(rackCaptionLines(date, long).startedFrom).toBe(`Started from ${long}`);
    expect(rackCaptionLines(date, "Fish 🐟 Twin").startedFrom).toBe("Started from Fish 🐟 Twin");
  });
});

describe("D-11: the moves-offered matrix", () => {
  it("is switched off by default", () => {
    expect(PHONE_MOVE_VIA_MENU).toBe(false);
  });

  it("with the switch off: a mouse drags and gets the ⋯ moves; a finger holds and gets none (D-12)", () => {
    expect(holdToMoveEnabled("hover", false)).toBe(false);
    expect(movesOffered("hover", false)).toBe(true);
    expect(holdToMoveEnabled("swipe", false)).toBe(true);
    expect(movesOffered("swipe", false)).toBe(false);
  });

  it("with the switch on: a finger stops holding and gets the ⋯ moves instead; a mouse is unchanged", () => {
    expect(holdToMoveEnabled("hover", true)).toBe(false);
    expect(movesOffered("hover", true)).toBe(true);
    expect(holdToMoveEnabled("swipe", true)).toBe(false);
    expect(movesOffered("swipe", true)).toBe(true);
  });

  it("reads the switch as the default", () => {
    expect(holdToMoveEnabled("swipe")).toBe(holdToMoveEnabled("swipe", PHONE_MOVE_VIA_MENU));
    expect(movesOffered("swipe")).toBe(movesOffered("swipe", PHONE_MOVE_VIA_MENU));
    expect(rackHintText("swipe")).toBe(rackHintText("swipe", PHONE_MOVE_VIA_MENU));
    expect(rackHeadingLine(3, "swipe")).toBe(rackHeadingLine(3, "swipe", PHONE_MOVE_VIA_MENU));
  });
});

describe("R7 / D-08: the heading's line always shows the count and the hint", () => {
  it("counts boards in plain words", () => {
    expect(rackCountText(1)).toBe("1 board");
    expect(rackCountText(0)).toBe("0 boards");
    expect(rackCountText(15)).toBe("15 boards");
  });

  it("gives each rack its hint", () => {
    expect(rackHintText("hover", false)).toBe("point to turn, drag to move");
    expect(rackHintText("hover", true)).toBe("point to turn, drag to move");
    expect(rackHintText("swipe", false)).toBe("hold to move");
    expect(rackHintText("swipe", true)).toBe("tap ⋯ to move");
  });

  it("joins count and hint with a middle dot", () => {
    expect(rackHeadingLine(15, "hover", false)).toBe("15 boards · point to turn, drag to move");
    expect(rackHeadingLine(15, "swipe", false)).toBe("15 boards · hold to move");
    expect(rackHeadingLine(1, "hover", false).startsWith("1 board · ")).toBe(true);
    expect(rackHeadingLine(15, "swipe", true)).toBe("15 boards · tap ⋯ to move");
    expect(rackHeadingLine(15, "hover", false)).toContain(" · ");
  });
});

describe("rackSavedElsewhere: the saved boards that count but can't stand on the rack (Phase 28)", () => {
  it("is null when the list could not be read, so nothing is ever claimed about a count", () => {
    expect(rackSavedElsewhere(false, 0, 0)).toBeNull();
    expect(rackSavedElsewhere(false, 12, 11)).toBeNull();
  });

  it("is how many saved boards could not be drawn: none, or the ones left off", () => {
    expect(rackSavedElsewhere(true, 0, 0)).toBe(0);
    expect(rackSavedElsewhere(true, 12, 12)).toBe(0);
    expect(rackSavedElsewhere(true, 12, 11)).toBe(1);
  });
});

describe("rackHeadingFor: the heading counts against the plan (Phase 28, D-05, D-11, D-15, D-16, D-20)", () => {
  const HINT = " · point to turn, drag to move";
  /** The heading for a shaper on `tier` with `saved` boards on the rack, every one of them saved unless said. */
  const heading = (tier: TierId, saved: number, over: Partial<Parameters<typeof rackHeadingFor>[0]> = {}) =>
    rackHeadingFor({ limits: LIMITS[tier], tier, savedOnRack: saved, savedElsewhere: 0, boardsOnRack: saved, kind: "hover", viaMenu: false, ...over });

  /** The over line as the words file has it: its sentence is never typed here. */
  const overWords = (tier: TierId, saved: number) => overLineWords(roomOf(tier, LIMITS[tier], { saved, private: 0 }));

  it("with no limit in force, or a list that could not be read, it is today's line and says nothing else", () => {
    for (const kind of ["hover", "swipe"] as const) {
      for (const viaMenu of [false, true]) {
        for (const boardsOnRack of [0, 1, 3, 12, 101]) {
          const today = { line: rackHeadingLine(boardsOnRack, kind, viaMenu), over: null };
          expect(heading("free", boardsOnRack, { limits: null, kind, viaMenu })).toEqual(today);
          expect(heading("free", boardsOnRack, { savedElsewhere: null, kind, viaMenu })).toEqual(today);
          // A list that could not be read leaves nothing saved on the rack: never "0 of 3 boards".
          expect(heading("free", 0, { savedElsewhere: null, boardsOnRack, kind, viaMenu })).toEqual(today);
        }
      }
    }
  });

  it("from the server's own hand-off, off, interim, a visitor and an unreadable plan all read today's line", () => {
    const now = new Date(Date.UTC(2026, 11, 27));
    const said = (view: TierView | null, mode: "off" | "interim" | "on", marks: { unreadable?: boolean; signedIn?: boolean } = {}) => {
      const answer = entitlementsFor({ record: { grantTier: null, grantEndsAt: null }, mode, signedIn: true, view, now });
      const handoff = toHandoff(answer, { unreadable: false, signedIn: true, picker: null, ...marks });
      return heading(handoff.tier, 2, { limits: limitsInForce(handoff) });
    };
    const today = { line: `2 boards${HINT}`, over: null };
    for (const mode of ["off", "interim"] as const) expect(said(null, mode), mode).toEqual(today);
    for (const view of ["live-today", "live-interim"] as const) expect(said(view, "on"), view).toEqual(today);
    expect(said(null, "on", { signedIn: false })).toEqual(today);
    expect(said(null, "on", { unreadable: true })).toEqual(today);
    expect(said(null, "on")).toEqual({ line: `2 of 3 boards${HINT}`, over: null });
  });

  it("a board not saved yet stands on the rack and is not in the number (D-16)", () => {
    expect(heading("free", 2, { boardsOnRack: 3 })).toEqual({ line: `2 of 3 boards${HINT}`, over: null });
    expect(heading("free", 0, { boardsOnRack: 1 }).line).toBe(`0 of 3 boards${HINT}`);
  });

  it("the first two plans always count against their number", () => {
    expect(heading("free", 3)).toEqual({ line: `3 of 3 boards${HINT}`, over: null });
    expect(heading("low", 12)).toEqual({ line: `12 of 25 boards${HINT}`, over: null });
    expect(heading("low", 25).line).toBe(`25 of 25 boards${HINT}`);
  });

  it("the top plan keeps the plain count until it has 90", () => {
    expect(heading("high", 1).line).toBe(`1 board${HINT}`);
    expect(heading("high", 37)).toEqual({ line: `37 boards${HINT}`, over: null });
    expect(heading("high", 89).line).toBe(`89 boards${HINT}`);
    expect(heading("high", 90).line).toBe(`90 of 100 boards${HINT}`);
    expect(heading("high", 94)).toEqual({ line: `94 of 100 boards${HINT}`, over: null });
  });

  it("over the number it is the plain count, and one line that says every board is kept (D-11, D-15)", () => {
    expect(heading("free", 12)).toEqual({
      line: `12 boards${HINT}`,
      over: overWords("free", 12),
    });
    expect(heading("free", 12).over?.text).toContain("12");
    expect(heading("free", 12).over?.linkWords).toBe(LIMIT_COPY.seePlansInLine);
    expect(heading("low", 26)).toEqual({ line: `26 boards${HINT}`, over: overWords("low", 26) });
    expect(heading("low", 26).over?.linkWords).toBe(LIMIT_COPY.seePlansInLine);
    // The top plan has no plan above it to point at.
    expect(heading("high", 101).line).toBe(`101 boards${HINT}`);
    expect(heading("high", 101).over?.linkWords).toBeNull();
  });

  it("a saved board that could not be drawn still counts", () => {
    expect(heading("free", 2, { savedElsewhere: 1 }).line).toBe(`3 of 3 boards${HINT}`);
    expect(heading("free", 3, { savedElsewhere: 1 }).line).toBe(`4 boards${HINT}`);
    expect(heading("free", 3, { savedElsewhere: 1 }).over).toEqual(overWords("free", 4));
  });

  it("never puts a larger number in front of a smaller one, for any count on any plan (D-20)", () => {
    for (const tier of TIER_IDS) {
      for (let saved = 0; saved <= 120; saved += 1) {
        for (const kind of ["hover", "swipe"] as const) {
          const { line, over } = heading(tier, saved, { kind });
          expect(over !== null, `${tier} ${saved}`).toBe(saved > LIMITS[tier].savedBoards);
          for (const [said, before, after] of `${line} ${over?.text ?? ""}`.matchAll(/(\d+) of (\d+)/g)) {
            expect(Number(before), `${tier} ${saved}: ${said}`).toBeLessThanOrEqual(Number(after));
          }
        }
      }
    }
  });
});

describe("rackPrivateCountText: how much of the private allowance is used (Phase 27, D-29)", () => {
  const apart = { savedBoards: 25, privateBoards: 5 };
  const count = (over: Partial<Parameters<typeof rackPrivateCountText>[0]> = {}) =>
    rackPrivateCountText({ used: 2, limits: apart, signedIn: true, planUnread: false, ...over });

  it("says how many are used, none and all included, and says a count over the allowance as it is", () => {
    expect(count()).toBe("2 of 5 private boards used");
    expect(count({ used: 0 })).toBe("0 of 5 private boards used");
    expect(count({ used: 5 })).toBe("5 of 5 private boards used");
    expect(count({ used: 7 })).toBe("7 of 5 private boards used");
    expect(count({ limits: { savedBoards: 3, privateBoards: 1 }, used: 1 })).toBe("1 of 1 private board used");
  });

  it("countedPrivateAllowance is the one rule for which plans have a count, read here and by the save box (D-31)", () => {
    const allowance = (over: Partial<Parameters<typeof countedPrivateAllowance>[0]> = {}) =>
      countedPrivateAllowance({ limits: apart, signedIn: true, planUnread: false, ...over });
    expect(allowance()).toBe(5);
    for (const none of [
      { signedIn: false },
      { planUnread: true },
      { limits: { savedBoards: null, privateBoards: 5 } },
      { limits: { savedBoards: 25, privateBoards: null } },
      { limits: { savedBoards: 3, privateBoards: 0 } },
      { limits: { savedBoards: 100, privateBoards: 100 } },
    ]) {
      expect(allowance(none), JSON.stringify(none)).toBeNull();
      expect(count(none), JSON.stringify(none)).toBeNull();
    }
  });

  it("says nothing with no limit, no private boards, or an allowance that is every saved board", () => {
    expect(count({ limits: { savedBoards: null, privateBoards: 5 } })).toBeNull();
    expect(count({ limits: { savedBoards: 25, privateBoards: null } })).toBeNull();
    expect(count({ limits: { savedBoards: null, privateBoards: null } })).toBeNull();
    expect(count({ limits: { savedBoards: 3, privateBoards: 0 } })).toBeNull();
    expect(count({ limits: { savedBoards: 100, privateBoards: 100 } })).toBeNull();
  });

  it("says nothing to a visitor, or while the plan can't be read", () => {
    expect(count({ signedIn: false })).toBeNull();
    expect(count({ planUnread: true })).toBeNull();
  });

  it("from the server's own hand-off, only the middle tier reads one: never the others, never with the switch off or at interim", () => {
    const now = new Date(Date.UTC(2026, 11, 26));
    const said = (view: TierView | null, mode: "off" | "interim" | "on", grantTier: string | null) => {
      const answer = entitlementsFor({ record: { grantTier, grantEndsAt: null }, mode, signedIn: true, view, now });
      return count({ limits: toHandoff(answer, { unreadable: false, signedIn: true, picker: null }).limits });
    };
    const words = `2 of ${LIMITS.low.privateBoards} private boards used`;
    expect(said("low", "off", null)).toBe(words);
    expect(said(null, "on", "low")).toBe(words);
    for (const other of ["free", "high", "live-today", "live-interim"] as const) expect(said(other, "off", null), other).toBeNull();
    for (const grant of [null, "low", "high"]) {
      expect(said(null, "off", grant), `off ${grant}`).toBeNull();
      expect(said(null, "interim", grant), `interim ${grant}`).toBeNull();
    }
    expect(said(null, "on", null)).toBeNull();
    expect(said(null, "on", "high")).toBeNull();
  });
});

describe("rackPrivateFigure: the rack's own count of private boards, agreeing with the server's (Phase 28)", () => {
  type Row = { id: string; shop: RackShopState; countsPrivate: boolean };
  /** A board as the rack holds it: its mark, and whether its row is not public. */
  const board = (id: string, isPublic: boolean, hidden = false): { model: Row } => ({
    model: { id, shop: hidden ? "hidden" : isPublic ? "public" : "private", countsPrivate: !isPublic },
  });
  /** No press made on this page: every board reads its own row's mark. */
  const asSaved = (model: Row) => model.shop;
  /** The presses made on this page, by board id, as the rack's `shopOf` reads them. */
  const pressed = (choices: Record<string, RackShopState>) => (model: Row) => choices[model.id] ?? model.shop;

  const RACK = [
    board("private-1", false),
    board("private-2", false),
    board("public-1", true),
    board("hidden-private", false, true),
    board("hidden-public", true, true),
  ];

  it("counts every row that is not public: a private board the founder hid is one, a public board he hid is not", () => {
    expect(rackPrivateFigure(RACK, asSaved)).toBe(3);
    expect(rackPrivateFigure([board("hidden-private", false, true)], asSaved)).toBe(1);
    expect(rackPrivateFigure([board("hidden-public", true, true)], asSaved)).toBe(0);
  });

  it("is the number of rows that are not public, for any mix of boards", () => {
    for (let mask = 0; mask < 1 << 6; mask += 1) {
      const rack = [0, 1, 2].map((i) => board(`b${i}`, (mask & (1 << (2 * i))) !== 0, (mask & (1 << (2 * i + 1))) !== 0));
      expect(rackPrivateFigure(rack, asSaved), String(mask)).toBe(rack.filter((entry) => entry.model.countsPrivate).length);
    }
  });

  it("moves with the shaper's own press on this page, before the server's redraw", () => {
    expect(rackPrivateFigure(RACK, pressed({ "private-1": "public" }))).toBe(2);
    expect(rackPrivateFigure(RACK, pressed({ "public-1": "private" }))).toBe(4);
    expect(rackPrivateFigure(RACK, pressed({ "private-1": "public", "public-1": "private" }))).toBe(3);
  });

  it("the founder's Unhide never changes the count: it changes who sees a board, not whether it is public", () => {
    expect(rackPrivateFigure(RACK, pressed({ "hidden-private": "public" }))).toBe(3);
    expect(rackPrivateFigure(RACK, pressed({ "hidden-public": "public" }))).toBe(3);
  });

  it("one board is private by the same rule: hidden ones by their row, the rest by the press made here", () => {
    const [privateOne, , publicOne, hiddenPrivate, hiddenPublic] = RACK.map((entry) => entry.model);
    expect(rackCountsPrivate(privateOne, asSaved)).toBe(true);
    expect(rackCountsPrivate(privateOne, pressed({ "private-1": "public" }))).toBe(false);
    expect(rackCountsPrivate(publicOne, asSaved)).toBe(false);
    expect(rackCountsPrivate(publicOne, pressed({ "public-1": "private" }))).toBe(true);
    expect(rackCountsPrivate(hiddenPrivate, asSaved)).toBe(true);
    expect(rackCountsPrivate(hiddenPrivate, pressed({ "hidden-private": "public" }))).toBe(true);
    expect(rackCountsPrivate(hiddenPublic, asSaved)).toBe(false);
  });

  it("skips the unsaved board and an empty rack counts none", () => {
    expect(rackPrivateFigure([{ model: null }, ...RACK], asSaved)).toBe(3);
    expect(rackPrivateFigure([], asSaved)).toBe(0);
    expect(rackPrivateFigure([{ model: null }], asSaved)).toBe(0);
  });
});

describe("every rack word, exactly as UI-SPEC § Copywriting has it", () => {
  it("names the rack and its boards", () => {
    expect(RACK_COPY.heading).toBe("Board Rack");
    expect(RACK_COPY.unsavedTag).toBe("In progress — not saved");
    expect(RACK_COPY.untitled).toBe("Untitled Board");
    expect(RACK_COPY.open).toBe("Open This Board");
    expect(RACK_COPY.continueBoard).toBe("Continue This Board");
  });

  it("dates the last touch the way the cards always have", () => {
    expect(RACK_COPY.lastTouched("Oct 4, 2026")).toBe("Last touched Oct 4, 2026");
    expect(RACK_COPY.lastTouched(new Date(2026, 9, 4, 12))).toBe("Last touched Oct 4, 2026");
  });

  it("says what a move did", () => {
    expect(RACK_COPY.moved("Daily Driver")).toBe("Moved Daily Driver. The rack keeps your order.");
    expect(RACK_COPY.unsavedStaysFirst).toBe("The unsaved board stays first until it's saved");
    expect(RACK_COPY.alreadyFirst("Fish")).toBe("Fish is already first.");
    expect(RACK_COPY.alreadyLast("Fish")).toBe("Fish is already last.");
    expect(RACK_COPY.saveFailed).toBe("Couldn't save the new order — try again.");
    expect(`${RACK_COPY.carryingPrefix}Fish${RACK_COPY.carryingSuffix}`).toBe(
      "Moving Fish. Let go where you want it.",
    );
  });

  it("says what duplicate and delete did", () => {
    expect(RACK_COPY.duplicated("Fish")).toBe("Duplicated Fish. The copy stands next to it.");
    expect(RACK_COPY.deleted("Fish")).toBe("Deleted Fish.");
    expect(RACK_COPY.duplicateFailed).toBe("Couldn't duplicate — try again.");
  });

  it("names Save board as file… and says what it did (quick 261103-k8o)", () => {
    expect(RACK_COPY.saveAsFile).toBe("Save board as file…");
    expect(RACK_COPY.savedAsFile("x.shaper-board.json")).toBe("Saved as x.shaper-board.json.");
    expect(RACK_COPY.saveAsFileFailed).toBe("Couldn't save this board as a file. Try again.");
  });

  it("gives screen readers the rack's words", () => {
    expect(RACK_COPY.groupName).toBe("Boards in your rack");
    expect(RACK_COPY.hoverInstructions).toBe(
      "Use the left and right arrow keys to look along the rack, Enter to open the board, and Alt with an arrow key to move it one place.",
    );
    expect(RACK_COPY.swipeInstructions).toBe(
      "Swipe, or use the left and right arrow keys, to look along the rack. Press Enter to open the board.",
    );
    expect(RACK_COPY.boardLabel("Fish", "5'8\" · 20 1/4\"", 2, 15)).toBe("Fish, 5'8\" · 20 1/4\", board 2 of 15");
    expect(RACK_COPY.boardLabel("Fish", "5'8\" · 20 1/4\"", 2, 15, true)).toBe(
      "Fish, locked, 5'8\" · 20 1/4\", board 2 of 15",
    );
    expect(RACK_COPY.boardLabel("Fish", "5'8\"", 1, 3, false)).toBe("Fish, 5'8\", board 1 of 3");
    expect(RACK_COPY.unsavedBoardLabel("Fish", "5'8\"", 15)).toBe(
      "Fish, in progress and not saved, 5'8\", board 1 of 15",
    );
    expect(RACK_COPY.captionGroup("Fish")).toBe("Fish actions");
  });

  it("names the menu's two move rows and the three hints", () => {
    expect(RACK_COPY.moveLeft).toBe("Move left");
    expect(RACK_COPY.moveRight).toBe("Move right");
    expect(RACK_COPY.hints).toEqual({
      hover: "point to turn, drag to move",
      swipe: "hold to move",
      swipeViaMenu: "tap ⋯ to move",
    });
  });
});

describe("the rack's words file stays importable by the browser tests", () => {
  it("has no React import (comments aside)", () => {
    const source = readFileSync(new URL("./rack-config.ts", import.meta.url), "utf8");
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/from\s+["']react["']|require\(["']react["']\)/);
    expect(code).not.toMatch(/^\s*["']use client["']/m);
  });
});

describe("the Shop row of a saved board's ⋯ menu: where the board stands, then what the press does (quick 261226-svh, D-01)", () => {
  // Every combination of where the board stands, private boards on the plan and the founder's mark: twelve rows, each with
  // the words the founder asked for on 2026-12-26, typed out.
  const TABLE = [
    { shop: "private", premium: false, canUnhide: false, row: "one-way", words: "Board is private - Make public…" },
    { shop: "private", premium: false, canUnhide: true, row: "one-way", words: "Board is private - Make public…" },
    { shop: "private", premium: true, canUnhide: false, row: "toggle", words: "Board is private - Make public" },
    { shop: "private", premium: true, canUnhide: true, row: "toggle", words: "Board is private - Make public" },
    { shop: "public", premium: false, canUnhide: false, row: "words", words: "Board is public" },
    { shop: "public", premium: false, canUnhide: true, row: "words", words: "Board is public" },
    { shop: "public", premium: true, canUnhide: false, row: "toggle", words: "Board is public - Make private" },
    { shop: "public", premium: true, canUnhide: true, row: "toggle", words: "Board is public - Make private" },
    { shop: "hidden", premium: false, canUnhide: false, row: null, words: null },
    { shop: "hidden", premium: false, canUnhide: true, row: "unhide", words: "Unhide" },
    { shop: "hidden", premium: true, canUnhide: false, row: null, words: null },
    { shop: "hidden", premium: true, canUnhide: true, row: "unhide", words: "Unhide" },
  ] as const;

  /** The row a menu offers and the words on it, or null for no row. */
  const read = (standing: Parameters<typeof rackShopRowOf>[0]) => {
    const row = rackShopRowOf(standing);
    return { row, words: row === null ? null : rackShopRowWords({ row, shop: standing.shop }) };
  };

  for (const { shop, premium, canUnhide, row, words } of TABLE) {
    const plan = premium ? "private boards on the plan" : "no private boards on the plan";
    it(`a ${shop} board, ${plan}, ${canUnhide ? "the founder" : "not the founder"}: ${words ?? "no row"}`, () => {
      expect(read({ shop, premium, canUnhide })).toEqual({ row, words });
    });
  }

  it("the founder's mark changes nothing for a board that is not hidden", () => {
    for (const shop of ["private", "public"] as const) {
      for (const premium of [false, true]) {
        expect(read({ shop, premium, canUnhide: true })).toEqual(read({ shop, premium, canUnhide: false }));
      }
    }
  });

  // Phase 27 (D-13): once charging has started, a signed-in shaper whose plan has no private boards.
  it("private boards locked: a public board gets the padlocked row in the same words as the open one, founder or not", () => {
    for (const canUnhide of [false, true]) {
      expect(read({ shop: "public", premium: false, canUnhide, privateLocked: true })).toEqual({
        row: "locked-private",
        words: "Board is public - Make private",
      });
    }
  });

  it("private boards locked: a private board keeps the one-way row, and a hidden board keeps its answer", () => {
    expect(read({ shop: "private", premium: false, canUnhide: false, privateLocked: true })).toEqual({
      row: "one-way",
      words: "Board is private - Make public…",
    });
    expect(rackShopRowOf({ shop: "hidden", premium: false, canUnhide: true, privateLocked: true })).toBe("unhide");
    expect(rackShopRowOf({ shop: "hidden", premium: false, canUnhide: false, privateLocked: true })).toBeNull();
  });

  it("a plan with private boards goes both ways, whatever privateLocked says", () => {
    for (const shop of ["private", "public"] as const) {
      expect(rackShopRowOf({ shop, premium: true, canUnhide: false, privateLocked: true })).toBe("toggle");
    }
  });

  it("privateLocked false (the switch off or at interim, or a visitor) is the table above in every case", () => {
    for (const { shop, premium, canUnhide, row, words } of TABLE) {
      expect(read({ shop, premium, canUnhide, privateLocked: false })).toEqual({ row, words });
    }
  });

  // Phase 27, D-24 (the founder, 2026-12-25): the one-way box is untrue for a shaper whose plan has private boards.
  it("a plan that can't be read: the words alone on a private or public board, whatever else is said", () => {
    for (const [shop, words] of [["private", "Board is private"], ["public", "Board is public"]] as const) {
      for (const premium of [false, true]) {
        for (const canUnhide of [false, true]) {
          for (const privateLocked of [false, true]) {
            expect(read({ shop, premium, canUnhide, privateLocked, planUnread: true })).toEqual({ row: "words", words });
          }
        }
      }
    }
  });

  it("a plan that can't be read leaves a hidden board alone, and planUnread false is the table above", () => {
    expect(rackShopRowOf({ shop: "hidden", premium: false, canUnhide: true, planUnread: true })).toBe("unhide");
    expect(rackShopRowOf({ shop: "hidden", premium: false, canUnhide: false, planUnread: true })).toBeNull();
    for (const { shop, premium, canUnhide, row, words } of TABLE) {
      expect(read({ shop, premium, canUnhide, planUnread: false })).toEqual({ row, words });
    }
  });
});
