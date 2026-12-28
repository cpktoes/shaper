import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BoardCounts } from "@/lib/entitlements/board-limits";
import { LIMITS } from "@/lib/entitlements/tier-table";

/**
 * A full rack is said before any name is asked (Phase 28, D-14). The rule is pure and tested on its own; the check that
 * runs it is called here with the page's three contexts played by hand; and where Save and the board's name in the tab
 * band call it is held on the source. The browser half is `e2e/board-limits-strip.spec.ts`.
 */

const page = vi.hoisted(() => ({
  entitlements: {} as Record<string, unknown>,
  limit: {} as Record<string, unknown>,
  design: {} as Record<string, unknown>,
}));
vi.mock("@/components/entitlements-provider", () => ({ useEntitlements: () => page.entitlements }));
vi.mock("@/components/limits/board-limit-provider", () => ({ useBoardLimit: () => page.limit }));
vi.mock("@/components/design/design-store", () => ({ useDesign: () => page.design }));

const { FRESH_COUNT_WAIT_MS, rackFullDecision, useRackFullCheck } = await import("./use-rack-full-check");

const limits = { savedBoards: 3, privateBoards: 0 };
const has = (saved: number): BoardCounts => ({ saved, private: 0 });

describe("rackFullDecision (D-14)", () => {
  it.each([
    ["no limit in force", { limits: null, known: has(12), fresh: has(12) }, "proceed"],
    ["the known count has room", { limits, known: has(2), fresh: null }, "proceed"],
    ["it looked full and the fresh count is full", { limits, known: has(3), fresh: has(3) }, "window"],
    ["it looked full, over the number, and still is", { limits, known: has(12), fresh: has(11) }, "window"],
    ["it looked full and the fresh count has room", { limits, known: has(3), fresh: has(2) }, "proceed"],
    ["it looked full and the fresh count can't be read", { limits, known: has(3), fresh: null }, "proceed"],
    ["no count was known", { limits, known: null, fresh: has(12) }, "proceed"],
  ] as const)("%s: %s gives %s", (_what, input, decision) => {
    expect(rackFullDecision(input)).toBe(decision);
  });
});

describe("useRackFullCheck", () => {
  const askCount = vi.fn<() => Promise<BoardCounts | null>>();
  const showLimit = vi.fn();
  const FIELDS = { boardName: "", outline: "the outline" };
  /** The store's number for the board on screen: a different board, saved or not, is a different number. */
  let onScreen = 1;

  /** The check as a control on the page holds it, for a free shaper whose page knows `known`. */
  function check(known: BoardCounts | null, entitlements: Record<string, unknown> = {}) {
    page.entitlements = { tier: "free", limits: LIMITS.free, unreadable: false, signedIn: true, ...entitlements };
    page.limit = { count: known, askCount, showLimit };
    page.design = { modelId: null, snapshotFields: () => FIELDS, boardOnScreenNow: () => onScreen };
    const held: ReturnType<typeof useRackFullCheck>[] = [];
    renderToStaticMarkup(
      createElement(function Control() {
        held.push(useRackFullCheck());
        return null;
      }),
    );
    return held[0];
  }

  beforeEach(() => {
    askCount.mockReset();
    showLimit.mockReset();
    onScreen = 1;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["room on the rack", has(LIMITS.free.savedBoards - 1), {}],
    ["no count known", null, {}],
    ["the plans off or at interim", has(12), { limits: { savedBoards: null, privateBoards: 0 } }],
    ["a plan that can't be read", has(12), { unreadable: true }],
    ["nobody signed in", has(12), { signedIn: false }],
  ])("%s: goes on at once, with nothing awaited and nothing asked for", (_what, known, entitlements) => {
    expect(check(known, entitlements)("")).toBe(false);
    expect(askCount).not.toHaveBeenCalled();
    expect(showLimit).not.toHaveBeenCalled();
  });

  it("a rack that is still full opens the window with the fresh numbers, the board's present name and its fields", async () => {
    askCount.mockResolvedValue(has(12));
    expect(await check(has(3))("Fish")).toBe(true);
    expect(askCount).toHaveBeenCalledTimes(1);
    expect(showLimit).toHaveBeenCalledTimes(1);
    expect(showLimit).toHaveBeenCalledWith({
      kind: "save",
      reason: "board-limit",
      room: { tier: "free", saved: 12, savedLimit: LIMITS.free.savedBoards, private: 0, privateLimit: LIMITS.free.privateBoards },
      name: "Fish",
      fields: { boardName: "Fish", outline: "the outline" },
    });
  });

  it.each([
    ["has room", has(2)],
    ["can't be read", null],
  ])("a fresh count that %s lets the press go on, with no window", async (_what, fresh) => {
    askCount.mockResolvedValue(fresh);
    expect(await check(has(3))("")).toBe(false);
    expect(showLimit).not.toHaveBeenCalled();
  });

  it.each([
    ["still full", has(3)],
    ["with room now", has(2)],
    ["not to be read", null],
  ])("another board, saved or not, took the screen while the count was out, and it is %s: the press stops, with no window", async (_what, fresh) => {
    let land: (counts: BoardCounts | null) => void = () => undefined;
    askCount.mockReturnValue(new Promise((resolve) => (land = resolve)));
    const answer = check(has(3))("Fish");
    onScreen = 2;
    land(fresh);
    expect(await answer).toBe(true);
    expect(showLimit).not.toHaveBeenCalled();

    // The board now on screen has a check of its own.
    askCount.mockResolvedValue(has(3));
    expect(await check(has(3))("Second")).toBe(true);
    expect(showLimit).toHaveBeenCalledTimes(1);
    expect(showLimit.mock.calls[0][0]).toMatchObject({ name: "Second" });
  });

  it("two quick presses, from either control, ask once and open one window", async () => {
    let land: (counts: BoardCounts) => void = () => undefined;
    askCount.mockReturnValue(new Promise((resolve) => (land = resolve)));
    const first = check(has(3))("");
    const second = check(has(3))("");
    expect(await second).toBe(true);
    expect(showLimit).not.toHaveBeenCalled();
    land(has(3));
    expect(await first).toBe(true);
    expect(askCount).toHaveBeenCalledTimes(1);
    expect(showLimit).toHaveBeenCalledTimes(1);

    // The next press is a check of its own.
    askCount.mockResolvedValue(has(2));
    expect(await check(has(3))("")).toBe(false);
  });

  it("a count that never comes back doesn't hold the save: after the wait the press goes on", async () => {
    vi.useFakeTimers();
    askCount.mockReturnValue(new Promise(() => undefined));
    const answer = check(has(3))("");
    await vi.advanceTimersByTimeAsync(FRESH_COUNT_WAIT_MS);
    expect(await answer).toBe(false);
    expect(showLimit).not.toHaveBeenCalled();
  });
});

describe("where the check runs, on the source", () => {
  function source(file: string): string {
    return readFileSync(new URL(file, import.meta.url), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .map((line) => line.replace(/\/\/.*$/, ""))
      .join("\n");
  }
  /** One of the component's own functions, from its `const` to the line that closes it. */
  function bodyOf(text: string, name: string): string {
    const start = text.indexOf(`  const ${name} = async () => {`);
    expect(start, name).toBeGreaterThan(0);
    return text.slice(start, text.indexOf("\n  };", start));
  }
  const STOPS = /const full = checkFull\(([^\n]*)\);\s*if \(full !== false && \(await full\)\) return;/;

  it("Save checks before it opens the name box and before it sends a named board, and after its signed-out and saved-board ways out", () => {
    const text = source("./save-button.tsx");
    const body = bodyOf(text, "startSave");
    const checked = body.search(STOPS);
    expect(checked).toBeGreaterThan(0);
    expect(body.match(STOPS)?.[1]).toBe("trimmed");
    expect(body.indexOf("setSignInOpen(true)")).toBeLessThan(checked);
    expect(body.indexOf("requestSave()")).toBeGreaterThan(0);
    expect(body.indexOf("requestSave()")).toBeLessThan(checked);
    expect(body.indexOf("setNamePromptOpen(true)")).toBeGreaterThan(checked);
    expect(body.indexOf("runFirstSave(")).toBeGreaterThan(checked);
    // Both buttons and the save resumed after sign-in come through this one function.
    expect(text.match(/void startSave\(\)/g)).toHaveLength(3);
    expect(text).toMatch(/resumeSaveAfterSignIn\.current = false;\s*void startSave\(\);/);
  });

  it("the name in the tab band checks before it opens the name box, with the board's present name", () => {
    const text = source("./board-name-tab.tsx");
    const body = bodyOf(text, "startNaming");
    const checked = body.search(STOPS);
    expect(checked).toBeGreaterThan(0);
    expect(body.match(STOPS)?.[1]).toBe("boardName.trim()");
    expect(body.indexOf("setSignInOpen(true)")).toBeLessThan(checked);
    expect(body.indexOf("setNamePromptOpen(true)")).toBeGreaterThan(checked);
    expect(text.match(/setNamePromptOpen\(true\)/g)).toHaveLength(1);
    expect(text).toMatch(/resumeAfterSignIn\.current = false;\s*void startNaming\(\);/);
  });

  it("the press remembers which board it was about, and nothing opens for any other: the one check Save and the tab band share", () => {
    const text = source("./use-rack-full-check.ts");
    const remembers = text.indexOf("const boardAtPress = boardOnScreenNow();");
    const moved = text.indexOf("if (boardOnScreenNow() !== boardAtPress) return true;");
    const waited = text.indexOf("await withinTheWait(");
    // A press that has nothing to wait for has already gone on.
    expect(remembers).toBeGreaterThan(text.indexOf("return false;"));
    expect(waited).toBeGreaterThan(remembers);
    expect(moved).toBeGreaterThan(waited);
    expect(text.indexOf("showLimit({")).toBeGreaterThan(moved);
  });

  it("a saved board that took the screen while the count was out gets no window and no name box", () => {
    const text = source("./use-rack-full-check.ts");
    const swapped = text.indexOf("if (modelIdRef.current !== null) return true;");
    expect(swapped).toBeGreaterThan(text.indexOf("await withinTheWait("));
    expect(text.indexOf("showLimit({")).toBeGreaterThan(swapped);
  });
});
