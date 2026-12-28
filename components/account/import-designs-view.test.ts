import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BOARD_FILE_ACCEPT } from "@/lib/models/board-file";
import { YOUR_DATA_CLASSES } from "./your-data-classes";
import { YOUR_DATA_COPY } from "./your-data-copy";
import { ImportDesignsView, doneLineTotals, type ImportDesignsViewProps, type ImportPreview } from "./import-designs-view";
import { importShowsList, tickRows, ticksAfterRefit, ticksFilledToRoom, type ImportTicks } from "./import-designs-view";
import { importFit, tickableKeys, type ImportCandidate, type ImportRoom } from "@/lib/account/import-designs";
import { LIMITS, type TierId } from "@/lib/entitlements/tier-table";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";

/**
 * Import my designs' section on the Your data page (quick 261103-k8o, plan 02, R3, PC22), rendered on
 * the server. Clerk never settles under the browser suite's fake keys, so the page can't be opened in
 * a browser test (`e2e/phone-account.spec.ts`'s header); this render and the source contract below are
 * the proof, and the founder tries the real page signed in on his own review server.
 */

const IMPORT = YOUR_DATA_COPY.import;
const NOOP = () => {};
const THREE = ["Grom Stick 5'2\"", "Daily Driver", "Log 9'4\""];

function render(props: Partial<ImportDesignsViewProps>): string {
  return renderToStaticMarkup(
    createElement(ImportDesignsView, {
      step: { kind: "idle" },
      status: null,
      onChoose: NOOP,
      onFileChosen: NOOP,
      onToggleCopies: NOOP,
      onImport: NOOP,
      onCancel: NOOP,
      ...props,
    }),
  );
}

/** Markup's text with its tags taken out and its entities read. */
function text(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

/** Every `<tag …>` opening tag in the markup. */
function tags(markup: string, tag: string): string[] {
  return [...markup.matchAll(new RegExp(`<${tag}\\b[^>]*>`, "g"))].map((m) => m[0]);
}

const PREVIEW: ImportPreview = {
  fileName: "shaper-assistant-designs-2026-11-03.json",
  addNames: THREE,
  alreadyThere: 9,
  unreadable: [],
  includeCopies: false,
};

describe("ImportDesignsView — idle", () => {
  const markup = render({});

  it("Choose a file… is filled with the accent, the same color as Export my designs (Phase 27 D-25)", () => {
    const button = tags(render({}), "button")[0];
    expect(button).toContain(YOUR_DATA_CLASSES.accentButton);
    expect(button).not.toContain(YOUR_DATA_CLASSES.outlinedButton);
  });

  it("shows the title, the body and Choose a file…", () => {
    expect(text(markup)).toContain(IMPORT.title);
    expect(text(markup)).toContain(IMPORT.body);
    expect(text(markup)).toContain(IMPORT.button);
  });

  it("holds a hidden file input that takes a board file or a download file", () => {
    const [input] = tags(markup, "input");
    expect(input).toMatch(/type="file"/);
    expect(input).toContain(`accept="${BOARD_FILE_ACCEPT}"`);
    expect(input).toMatch(/\shidden(=""|\s|>)/);
  });

  it("is a section labelled by its own title", () => {
    const [section] = tags(markup, "section");
    const labelledBy = /aria-labelledby="([^"]+)"/.exec(section)![1];
    expect(markup).toContain(`<h2 id="${labelledBy}"`);
  });
});

describe("ImportDesignsView — the preview, before anything is written", () => {
  it("says what will be added by name, what is already there, and offers the copies box unticked", () => {
    const markup = render({ step: { kind: "preview", preview: PREVIEW } });
    const words = text(markup);
    expect(words).toContain(IMPORT.fromFile(PREVIEW.fileName));
    expect(words).toContain(IMPORT.willAdd(3, THREE));
    expect(words).toContain(IMPORT.alreadyThere(9));
    const [box] = tags(markup, "input").filter((tag) => tag.includes('type="checkbox"'));
    expect(box).toBeDefined();
    expect(box).not.toMatch(/checked/);
    expect(words).toContain(IMPORT.copiesBox(9));
    expect(buttonNamed(markup, IMPORT.importButton)).not.toMatch(/\sdisabled=""/);
    expect(buttonNamed(markup, IMPORT.cancel)).not.toMatch(/\sdisabled=""/);
    expect(text(markup)).not.toContain(IMPORT.nothingToAdd);
  });

  it("ticks the box when the shaper has", () => {
    const markup = render({ step: { kind: "preview", preview: { ...PREVIEW, includeCopies: true } } });
    const [box] = tags(markup, "input").filter((tag) => tag.includes('type="checkbox"'));
    expect(box).toMatch(/checked/);
  });

  it("with nothing to add and the box off, says so and Import can't be pressed", () => {
    const markup = render({ step: { kind: "preview", preview: { ...PREVIEW, addNames: [], alreadyThere: 12 } } });
    expect(text(markup)).toContain(IMPORT.nothingToAdd);
    expect(buttonNamed(markup, IMPORT.importButton)).toMatch(/\sdisabled=""/);
  });

  it("with nothing to add but the box ticked, Import can be pressed", () => {
    const markup = render({
      step: { kind: "preview", preview: { ...PREVIEW, addNames: [], alreadyThere: 12, includeCopies: true } },
    });
    expect(buttonNamed(markup, IMPORT.importButton)).not.toMatch(/\sdisabled=""/);
  });

  it("draws no copies box when nothing in the file is already on the account, and names what couldn't be read", () => {
    const markup = render({
      step: { kind: "preview", preview: { ...PREVIEW, alreadyThere: 0, unreadable: ["board 4"] } },
    });
    expect(tags(markup, "input").filter((tag) => tag.includes('type="checkbox"'))).toEqual([]);
    expect(text(markup)).toContain(IMPORT.unreadable(1, ["board 4"]));
  });
});

describe("ImportDesignsView — importing and the status line", () => {
  it("shows the progress, and neither button can be pressed", () => {
    const markup = render({ step: { kind: "importing", preview: PREVIEW, done: 25, total: 40 } });
    expect(text(markup)).toContain(IMPORT.importing(25, 40));
    expect(buttonNamed(markup, IMPORT.importing(25, 40))).toMatch(/\sdisabled=""/);
    expect(buttonNamed(markup, IMPORT.cancel)).toMatch(/\sdisabled=""/);
  });

  it("draws a warning in the theme's warning ink, and a plain line in its muted ink", () => {
    const warning = render({ status: { text: IMPORT.notOurs, tone: "warning" } });
    const [line] = tags(warning, "p").filter((tag) => tag.includes('role="status"'));
    expect(line).toContain("text-surf-warning-ink");
    expect(line).toContain('aria-live="polite"');
    expect(text(warning)).toContain(IMPORT.notOurs);
    const plain = render({ status: { text: "Added 3 boards", tone: "plain" } });
    const [plainLine] = tags(plain, "p").filter((tag) => tag.includes('role="status"'));
    expect(plainLine).toContain("text-surf-ink-muted");
  });

  it("every button and the tick box's row are finger-sized under a touch pointer", () => {
    for (const markup of [
      render({}),
      render({ step: { kind: "preview", preview: PREVIEW } }),
      render({ step: { kind: "importing", preview: PREVIEW, done: 1, total: 2 } }),
    ]) {
      for (const button of tags(markup, "button")) expect(button).toContain("coarse:min-h-11");
      for (const label of tags(markup, "label")) expect(label).toContain("coarse:min-h-11");
    }
  });
});

/** The opening tag of the button whose text includes `name`. */
function buttonNamed(markup: string, name: string): string {
  const found = [...markup.matchAll(/(<button\b[^>]*>)([\s\S]*?)<\/button>/g)].find((m) => text(m[2]).includes(name));
  expect(found, `no button reading ${name}`).toBeDefined();
  return found![1];
}

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** Strips `//` line comments and block comments — the helper `nav-auth-control.test.ts` uses. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

function readStripped(relativePath: string): string {
  return stripComments(readFileSync(path.join(REPO_ROOT, relativePath), "utf8"));
}

/**
 * Phase 28 (D-09, D-10, D-22): with a saved-board limit in force, a file of two or more new boards is a tick list. The
 * plan's numbers come from the tier table and every sentence is compared with the copy's own answer.
 */
const CHOOSE = IMPORT.choose;

/** The server's answer for a shaper on `tier` with this many boards. */
function roomFor(tier: TierId, saved: number, more: Partial<ImportRoom> = {}): ImportRoom {
  return {
    tier,
    saved,
    savedLimit: LIMITS[tier].savedBoards,
    private: 0,
    privateLimit: LIMITS[tier].privateBoards,
    named: true,
    startsPrivate: tier === "high",
    ...more,
  };
}

/** A file's candidates, `new-1` on; `rude` are the places (from 1) of the boards whose name the Shop can't show. */
function candidatesOf(count: number, rude: readonly number[] = []): ImportCandidate[] {
  return Array.from({ length: count }, (_, i) => ({
    key: `new-${i + 1}`,
    name: `Board ${i + 1}`,
    unshowable: rude.includes(i + 1),
  }));
}

/** The first ticks, as the section makes them. */
function firstTicks(candidates: readonly ImportCandidate[], room: ImportRoom): Set<string> {
  return new Set(importFit(candidates, room).rows.filter((row) => row.fits).map((row) => row.key));
}

function ticksOf(candidates: ImportCandidate[], room: ImportRoom, ticked = firstTicks(candidates, room), copies = 0): ImportTicks {
  return { candidates, copies, room, ticked, checking: false };
}

function previewWith(ticks: ImportTicks | null): ImportPreview {
  return {
    fileName: PREVIEW.fileName,
    addNames: (ticks?.candidates ?? []).slice(0, (ticks?.candidates.length ?? 0) - (ticks?.copies ?? 0)).map((c) => c.name),
    alreadyThere: ticks?.copies ?? 0,
    unreadable: [],
    includeCopies: (ticks?.copies ?? 0) > 0,
    ticks,
  };
}

const renderTicks = (ticks: ImportTicks | null) => render({ step: { kind: "preview", preview: previewWith(ticks) } });

/** Each row of the tick list: its key, whether it is ticked, whether it can be pressed, and everything it says. */
function rowsOf(markup: string) {
  return [...markup.matchAll(/<li\b[^>]*data-import-tick-row="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => {
    const box = tags(m[2], "input").find((tag) => tag.includes('type="checkbox"'))!;
    return {
      key: m[1],
      ticked: /\schecked=""/.test(box),
      disabled: /\sdisabled=""/.test(box),
      words: text(m[2]).trim(),
      comesPrivate: m[2].includes("data-import-comes-private"),
      nameBox: m[2].includes("data-import-row-name"),
    };
  });
}

const keysOf = (rows: readonly { key: string; ticked: boolean }[]) => rows.filter((row) => row.ticked).map((row) => row.key);
const importTag = (markup: string) => buttonNamed(markup, IMPORT.importButton);

describe("the tick list: when it is drawn (D-22)", () => {
  it("with no room answered the preview is today's, element for element", () => {
    const today = render({ step: { kind: "preview", preview: PREVIEW } });
    expect(render({ step: { kind: "preview", preview: { ...PREVIEW, ticks: null } } })).toBe(today);
    expect(today).not.toContain("data-import-ticks");
  });

  it("one new board that fits: today's preview, with no list, and Import as today", () => {
    const candidates = candidatesOf(1);
    const markup = renderTicks(ticksOf(candidates, roomFor("free", 0)));
    expect(markup).toBe(render({ step: { kind: "preview", preview: { ...previewWith(ticksOf(candidates, roomFor("free", 0))), ticks: null } } }));
    expect(markup).not.toContain("data-import-ticks");
    expect(importTag(markup)).not.toMatch(/\sdisabled=""/);
  });

  it("one new board that does not fit: the list, its one row unticked with its reason, and Import not offered", () => {
    const markup = renderTicks(ticksOf(candidatesOf(1), roomFor("free", LIMITS.free.savedBoards)));
    const rows = rowsOf(markup);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ ticked: false, disabled: true });
    expect(rows[0].words).toContain(CHOOSE.rowReason("room", false));
    expect(importTag(markup)).toMatch(/\sdisabled=""/);
  });

  it("two boards that both fit: the list with both ticked, the count line, and Import offered at once", () => {
    const room = roomFor("free", 0);
    const markup = renderTicks(ticksOf(candidatesOf(2), room));
    expect(keysOf(rowsOf(markup))).toEqual(["new-1", "new-2"]);
    expect(text(markup)).toContain(CHOOSE.countLine({ newBoards: 2, copies: 0, tier: "free", roomFor: room.savedLimit }));
    expect(importTag(markup)).not.toMatch(/\sdisabled=""/);
    // The list takes the place of the sentence that names what will be added.
    expect(text(markup)).not.toContain(IMPORT.willAdd(2, ["Board 1", "Board 2"]));
  });

  it("the rule itself: two or more always, one only when it does not fit, none never", () => {
    expect(importShowsList(candidatesOf(0), roomFor("free", 0))).toBe(false);
    expect(importShowsList(candidatesOf(1), roomFor("free", 0))).toBe(false);
    expect(importShowsList(candidatesOf(1), roomFor("free", LIMITS.free.savedBoards))).toBe(true);
    expect(importShowsList(candidatesOf(2), roomFor("high", 0))).toBe(true);
  });
});

describe("the tick list: what a row says (D-10, D-22)", () => {
  it("the top plan with room and a name the Shop can't show: all three ticked, and no row says anything more than its name", () => {
    const rows = rowsOf(renderTicks(ticksOf(candidatesOf(3, [2]), roomFor("high", 10))));
    expect(keysOf(rows)).toEqual(["new-1", "new-2", "new-3"]);
    expect(rows.map((row) => row.words)).toEqual(["Board 1", "Board 2", "Board 3"]);
    expect(rows.some((row) => row.comesPrivate || row.nameBox)).toBe(false);
  });

  it("the server's mark alone draws nothing: two files that differ only in it are drawn the same on a plan whose boards all start private", () => {
    const room = roomFor("high", 10);
    expect(renderTicks(ticksOf(candidatesOf(2, [2]), room))).toBe(renderTicks(ticksOf(candidatesOf(2), room)));
  });

  it("the middle plan with private boards left: all ticked, and only that row says it comes in private, with no name box", () => {
    const rows = rowsOf(renderTicks(ticksOf(candidatesOf(3, [2]), roomFor("low", 6, { private: 2 }))));
    expect(keysOf(rows)).toEqual(["new-1", "new-2", "new-3"]);
    expect(rows.map((row) => row.comesPrivate)).toEqual([false, true, false]);
    expect(rows[1].words).toContain(CHOOSE.comesPrivate);
    expect(rows[0].words).toBe("Board 1");
    expect(rows[2].words).toBe("Board 3");
    expect(rows.some((row) => row.nameBox)).toBe(false);
  });

  it("the middle plan with every private board used: that row is left out for its name, and the other two are ticked", () => {
    const rows = rowsOf(renderTicks(ticksOf(candidatesOf(3, [2]), roomFor("low", 6, { private: LIMITS.low.privateBoards }))));
    expect(keysOf(rows)).toEqual(["new-1", "new-3"]);
    expect(rows[1]).toMatchObject({ ticked: false, disabled: true, comesPrivate: false });
    expect(rows[1].words).toContain(CHOOSE.rowReason("name", false));
  });
});

describe("the tick list: the ticks are held to the room (D-09)", () => {
  const room = roomFor("free", LIMITS.free.savedBoards - 2);
  const five = candidatesOf(5);

  it("five new boards and room for two: the count line says so, the first two are ticked and the other three can't be", () => {
    const markup = renderTicks(ticksOf(five, room));
    expect(text(markup)).toContain(CHOOSE.countLine({ newBoards: 5, copies: 0, tier: "free", roomFor: 2 }));
    expect(text(markup)).toContain(CHOOSE.chosenLine(2, 5));
    const rows = rowsOf(markup);
    expect(rows).toHaveLength(5);
    expect(keysOf(rows)).toEqual(["new-1", "new-2"]);
    expect(rows.map((row) => row.disabled)).toEqual([false, false, true, true, true]);
    for (const row of rows.slice(2)) expect(row.words).toContain(CHOOSE.rowReason("room", false));
  });

  it("unticking one lets exactly one other be ticked", () => {
    const one = new Set(["new-2"]);
    expect(rowsOf(renderTicks(ticksOf(five, room, one))).map((row) => row.disabled)).toEqual([false, false, false, false, false]);
    for (const key of ["new-1", "new-3", "new-4", "new-5"]) {
      const two = new Set([...one, key]);
      expect(tickableKeys(five, two, room).size, key).toBe(0);
      expect(tickRows(five, room, two).filter((row) => !row.ticked && row.tickable)).toEqual([]);
    }
  });

  it("the chosen line always matches the ticks, and with none ticked Import is not offered", () => {
    for (const ticked of [[], ["new-4"], ["new-1", "new-5"]]) {
      const markup = renderTicks(ticksOf(five, room, new Set(ticked)));
      expect(text(markup)).toContain(CHOOSE.chosenLine(ticked.length, 5));
      expect(keysOf(rowsOf(markup))).toEqual(ticked);
      if (ticked.length === 0) expect(importTag(markup)).toMatch(/\sdisabled=""/);
      else expect(importTag(markup)).not.toMatch(/\sdisabled=""/);
    }
  });

  it("copies stand after the new boards, are counted, and each takes one place", () => {
    const withCopies = [...candidatesOf(1), { key: "copy-2", name: "Copy of Log", unshowable: false }, { key: "copy-3", name: "Copy of Egg", unshowable: false }];
    const markup = renderTicks(ticksOf(withCopies, room, undefined, 2));
    expect(text(markup)).toContain(CHOOSE.countLine({ newBoards: 1, copies: 2, tier: "free", roomFor: 2 }));
    expect(text(markup)).toContain(CHOOSE.takesNoRoom(2));
    expect(rowsOf(markup).map((row) => row.key)).toEqual(["new-1", "copy-2", "copy-3"]);
    expect(keysOf(rowsOf(markup))).toEqual(["new-1", "copy-2"]);
  });

  it("one new board is today's preview until its file's one copy joins it, and then the two are a list", () => {
    const one = candidatesOf(1);
    const both = [...one, { key: "copy-2", name: "Copy of Log", unshowable: false }];
    expect(renderTicks(ticksOf(one, room))).not.toContain("data-import-ticks");
    const ticked = ticksAfterRefit({ candidates: one, room }, new Set(["new-1"]), { candidates: both, room });
    expect(keysOf(rowsOf(renderTicks(ticksOf(both, room, ticked, 1))))).toEqual(["new-1", "copy-2"]);
  });

  it("copies joining the list never tick a board the shaper unticked, and take only the room left", () => {
    const three = candidatesOf(3);
    const joined = [...three, { key: "copy-4", name: "Copy of Log", unshowable: false }, { key: "copy-5", name: "Copy of Egg", unshowable: false }];
    // Room for two: the shaper kept only the second board.
    expect([...ticksAfterRefit({ candidates: three, room }, new Set(["new-2"]), { candidates: joined, room })].sort()).toEqual(["copy-4", "new-2"]);
    // The copies leave again: their ticks go with them and nothing else is ticked in their place.
    expect([...ticksAfterRefit({ candidates: joined, room }, new Set(["new-2", "copy-4"]), { candidates: three, room })]).toEqual(["new-2"]);
  });

  it("the count line, the chosen line, both buttons and Import stand outside the part that scrolls", () => {
    const markup = renderTicks(ticksOf(five, room));
    const [list] = [...markup.matchAll(/<ul\b[^>]*>[\s\S]*?<\/ul>/g)].map((m) => m[0]);
    expect(tags(list, "ul")[0]).toContain("overflow-y-auto");
    const outside = markup.replace(list, "");
    for (const words of [CHOOSE.chosenLine(2, 5), CHOOSE.tickAll, CHOOSE.untickAll, IMPORT.importButton]) {
      expect(text(outside)).toContain(words);
      expect(text(list)).not.toContain(words);
    }
  });

  it("every button and row is finger-sized under a touch pointer, and nothing can be pressed while importing", () => {
    const ticks = ticksOf(five, room);
    const markup = renderTicks(ticks);
    for (const button of tags(markup, "button")) expect(button).toContain("coarse:min-h-11");
    for (const label of tags(markup, "label")) expect(label).toContain("coarse:min-h-11");
    const busy = render({ step: { kind: "importing", preview: previewWith(ticks), done: 1, total: 2 } });
    for (const button of tags(busy, "button")) expect(button).toMatch(/\sdisabled=""/);
    expect(rowsOf(busy).every((row) => row.disabled)).toBe(true);
  });

  it("the top plan's room line offers no See Plans; the others do, and it goes to the pricing page", () => {
    const seePlans = (tier: TierId) =>
      tags(renderTicks(ticksOf(candidatesOf(2), roomFor(tier, 0))), "a").filter((tag) => tag.includes(`href="${PRICING_ROUTE}"`)).length;
    expect(seePlans("high")).toBe(0);
    expect(seePlans("low")).toBe(1);
    expect(seePlans("free")).toBe(1);
  });
});

describe("Tick all that fit and Untick all", () => {
  it("keeps the shaper's own ticks and adds the first others the room allows, in the file's order", () => {
    const room = roomFor("low", LIMITS.low.savedBoards - 3);
    expect([...ticksFilledToRoom(candidatesOf(6), room, new Set(["new-5"]))].sort()).toEqual(["new-1", "new-2", "new-5"]);
  });

  it("never ticks a board left out for its name", () => {
    const room = roomFor("free", 0);
    expect([...ticksFilledToRoom(candidatesOf(3, [1]), room, new Set())]).toEqual(["new-2", "new-3"]);
  });

  it("of 500 boards and room for 100, ticks 100", () => {
    const room = roomFor("high", 0);
    const ticks = ticksFilledToRoom(candidatesOf(500), room, new Set());
    expect(ticks.size).toBe(room.savedLimit);
    expect(tickableKeys(candidatesOf(500), ticks, room).size).toBe(0);
  });

  it("with everything ticked that fits, Tick all that fit has nothing to do; with nothing ticked, neither has Untick all", () => {
    const room = roomFor("free", 1);
    const five = candidatesOf(5);
    const full = renderTicks(ticksOf(five, room));
    expect(buttonNamed(full, CHOOSE.tickAll)).toMatch(/\sdisabled=""/);
    expect(buttonNamed(full, CHOOSE.untickAll)).not.toMatch(/\sdisabled=""/);
    const none = renderTicks(ticksOf(five, room, new Set()));
    expect(buttonNamed(none, CHOOSE.tickAll)).not.toMatch(/\sdisabled=""/);
    expect(buttonNamed(none, CHOOSE.untickAll)).toMatch(/\sdisabled=""/);
  });
});

describe("the section and the ticks, on the source", () => {
  const section = readStripped("components/account/import-designs-section.tsx");
  const view = readStripped("components/account/import-designs-view.tsx");

  it("the first ticks come from the fit rule, a tick is allowed only by it, and only the ticked boards are sent", () => {
    expect(section).toMatch(/importFit\(/);
    expect(section).toMatch(/tickableKeys\(/);
    expect(section).toMatch(/ticked\.has\(row\.key\)/);
    expect(section).toMatch(/importBatches\(sending\)/);
  });

  it("neither file branches on the server's mark for a name: it is only handed to the fit rule", () => {
    expect(view).not.toMatch(/\.unshowable\b/);
    expect(section).not.toMatch(/(?:if\s*\(|&&|\|\||\?)[^\n;]*\.unshowable\s*(?:\)|&&|\|\||\?[^?])/);
  });

  it("each row is its own memoised part, and rows off the screen cost nothing to lay out", () => {
    expect(view).toMatch(/ImportTickRow = memo\(/);
    expect(view).toContain("[content-visibility:auto]");
  });
});

/**
 * Phase 28 (plan 28-05): with a saved-board limit in force an import can leave boards out. Until plan 28-09 draws its
 * own list of them, their names stand in the done line where boards that could not be added are already listed. The
 * line is compared with the copy's own answer, so no sentence is typed here.
 */
describe("the done line when a limit left boards out (Phase 28, until plan 28-09 draws its own list)", () => {
  const LEFT_OUT = [
    { name: "Daily Driver", reason: "room" as const },
    { name: "Log 9'4\"", reason: "name" as const },
  ];

  it("still says how many were added, and names the two left-out boards where boards that couldn't be added are listed", () => {
    const totals = { added: 2, alreadyThere: 1, copies: 0, failed: [], leftOut: LEFT_OUT };
    const line = IMPORT.done(doneLineTotals(totals));
    // The same line the copy writes for two boards that could not be added, so nothing about its layout is new.
    expect(line).toBe(IMPORT.done({ added: 2, alreadyThere: 1, copies: 0, failed: ["Daily Driver", "Log 9'4\""] }));
    expect(line.startsWith(IMPORT.done({ added: 2, alreadyThere: 1, copies: 0, failed: [] }))).toBe(true);
    expect(line).toContain("Daily Driver");
    expect(line).toContain("Log 9'4\"");
    // Drawn as the status line, in the warning ink a line with boards that could not be added already takes.
    const markup = render({ status: { text: line, tone: "warning" } });
    expect(text(markup)).toContain(line);
    expect(tags(markup, "p").find((tag) => tag.includes('role="status"'))).toContain("text-surf-warning-ink");
  });

  it("boards that couldn't be read come first, then the ones left out, each once", () => {
    const totals = { added: 0, alreadyThere: 0, copies: 0, failed: ["board 3"], leftOut: LEFT_OUT };
    expect(doneLineTotals(totals).failed).toEqual(["board 3", "Daily Driver", "Log 9'4\""]);
    // The totals handed in are not changed.
    expect(totals.failed).toEqual(["board 3"]);
  });

  it("with nothing left out, or no limit in force, the line is exactly today's", () => {
    for (const totals of [
      { added: 3, alreadyThere: 9, copies: 9, failed: ["Fish"] },
      { added: 3, alreadyThere: 9, copies: 9, failed: ["Fish"], leftOut: [] },
    ]) {
      expect(IMPORT.done(doneLineTotals(totals))).toBe(IMPORT.done({ added: 3, alreadyThere: 9, copies: 9, failed: ["Fish"] }));
    }
  });

  it("the section hands its totals to the done line through it, and the view gains no control for it", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const section = readFileSync(path.join(here, "import-designs-section.tsx"), "utf8");
    expect(section).toMatch(/COPY\.done\(doneLineTotals\(totals\)\)/);
    // A call that fails for any reason but a signed-out one ends in the failure line the section already has; the
    // display-name stop is one of those until plan 28-09 draws its field.
    expect(section).not.toMatch(/no-display-name/);
  });
});

describe("the section's source contract", () => {
  const view = readStripped("components/account/import-designs-view.tsx");
  const section = readStripped("components/account/import-designs-section.tsx");

  // Quick 261215-qip retired D-05 (Daylight colours only) on the founder's ruling of 2026-12-15: the page follows the app's theme.
  it("follows the app's theme: every colour the Your data page names is a live surf- colour", () => {
    const files = [
      "components/account/your-data-classes.ts",
      "components/account/your-data-page.tsx",
      "components/account/import-designs-view.tsx",
      "components/account/import-designs-section.tsx",
    ];
    for (const file of files) {
      const source = readStripped(file);
      // No ramp variable, and no CSS variable named at all: a colour is a Tailwind surf- utility or nothing.
      expect(source, file).not.toMatch(/--ramp-/);
      expect([...source.matchAll(/--[a-z][a-z0-9-]*/g)].map((m) => m[0]), file).toEqual([]);
      // No literal white or black, no hex or rgb colour, and no Tailwind palette colour.
      expect(source, file).not.toMatch(/\b(?:text|bg|border|ring|ring-offset|accent|outline|fill|stroke)-(?:white|black)\b/);
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(/);
      expect(source, file).not.toMatch(
        /\b(?:text|bg|border|ring|ring-offset|accent)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d/,
      );
    }
    // The three files that draw colour draw it in surf- utilities.
    for (const file of files.slice(0, 3)) expect(readStripped(file), file).toMatch(/\b(?:text|bg|border)-surf-/);
  });

  it("app/globals.css hands Clerk exactly eight live surf colours on the page root, and none in @theme", () => {
    const css = readFileSync(path.join(REPO_ROOT, "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const declarations = [...css.matchAll(/(--clerk-color-[a-z-]+)\s*:\s*([^;]+);/g)];
    expect(declarations.map((m) => m[1]).sort()).toEqual(
      [
        "--clerk-color-background",
        "--clerk-color-foreground",
        "--clerk-color-input",
        "--clerk-color-input-foreground",
        "--clerk-color-muted-foreground",
        "--clerk-color-neutral",
        "--clerk-color-primary",
        "--clerk-color-primary-foreground",
      ].sort(),
    );
    for (const [, name, value] of declarations) expect(value.trim(), name).toMatch(/^var\(--surf-[a-z-]+\)$/);
    expect(css).not.toMatch(/--clerk-color-(?:danger|success|warning)/);

    // Each sits directly inside a plain `:root { … }` block.
    for (const match of declarations) {
      let depth = 0;
      let open = -1;
      for (let i = match.index - 1; i >= 0; i--) {
        if (css[i] === "}") depth++;
        else if (css[i] === "{") {
          if (depth === 0) {
            open = i;
            break;
          }
          depth--;
        }
      }
      const selector = css.slice(css.lastIndexOf("}", open) + 1, open).trim();
      expect(selector, match[1]).toBe(":root");
    }

    // And none inside the static bridge.
    const start = css.indexOf("@theme static {");
    expect(start).toBeGreaterThan(-1);
    let depth = 0;
    let end = start;
    for (let i = css.indexOf("{", start); i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}" && --depth === 0) {
        end = i;
        break;
      }
    }
    expect(css.slice(start, end)).not.toMatch(/--clerk/);
  });

  it("no colour is passed to Clerk from JavaScript, so nothing can override the CSS", () => {
    for (const file of ["app/layout.tsx", "components/auth/nav-auth-control.tsx"]) {
      expect(readStripped(file), file).not.toMatch(/\bvariables\s*:/);
    }
  });

  it("never opens a pop-up: no dialog, no confirm, no alert", () => {
    for (const source of [view, section]) {
      expect(source).not.toMatch(/dialog/i);
      expect(source).not.toMatch(/\b(window\.)?(confirm|alert)\s*\(/);
    }
  });

  it("the view reads no action and nothing of Clerk's, so it can be drawn anywhere", () => {
    expect(view).not.toMatch(/@\/app\/actions/);
    expect(view).not.toMatch(/@clerk/);
  });

  it("the file input lives inside the section's own markup, never on the page body", () => {
    expect(view).toMatch(/<input[\s\S]*?type="file"/);
    expect(section).not.toMatch(/<input/);
    expect(section).not.toMatch(/document\.(body|createElement)/);
    expect(section).toMatch(/listMyBoardIds\(/);
    expect(section).toMatch(/importMyDesigns\(/);
    expect(section).toMatch(/planImport\(/);
  });
});
