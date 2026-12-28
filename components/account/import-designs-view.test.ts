import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BOARD_FILE_ACCEPT } from "@/lib/models/board-file";
import { YOUR_DATA_CLASSES } from "./your-data-classes";
import { YOUR_DATA_COPY } from "./your-data-copy";
import { ImportDesignsView, ImportLeftOutList, ImportNameField, leftOutAfterImport, nameToSend, type ImportDesignsViewProps, type ImportPreview } from "./import-designs-view";
import { importShowsList, tickRows, ticksAfterRefit, ticksFilledToRoom, type ImportTicks } from "./import-designs-view";
import { importFit, tickableKeys, type ImportCandidate, type ImportLeftOut, type ImportRoom } from "@/lib/account/import-designs";
import { LIMITS, TIER_IDS, type TierId } from "@/lib/entitlements/tier-table";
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

  it("one new board that fits: today's preview and the Shop line (D-25), with no list, and Import as today", () => {
    const candidates = candidatesOf(1);
    const markup = renderTicks(ticksOf(candidates, roomFor("free", 0)));
    const line = markup.match(/<p data-import-in-shop[^>]*>[^<]*<\/p>/)?.[0] ?? "";
    expect(text(line).trim()).toBe(CHOOSE.inShop(1));
    // Take the line out and what is left is today's preview, element for element.
    expect(markup.replace(line, "")).toBe(
      render({ step: { kind: "preview", preview: { ...previewWith(ticksOf(candidates, roomFor("free", 0))), ticks: null } } }),
    );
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

  it("what doesn't fit is told how to make room on every plan, the top one too; a file that fits is told nothing", () => {
    for (const tier of TIER_IDS) {
      const { savedBoards } = LIMITS[tier];
      const full = roomFor(tier, savedBoards);
      const says = (candidates: ImportCandidate[], at: ImportRoom) => text(renderTicks(ticksOf(candidates, at)));
      expect(says(candidatesOf(1), full), tier).toContain("To make room, delete a board from your rack.");
      expect(says(five, full), tier).toContain("To make room for more, delete boards from your rack.");
      expect(says(five, roomFor(tier, savedBoards + 4)), tier).toContain(`To make room, get under ${savedBoards} saved boards.`);
      expect(says(candidatesOf(2), roomFor(tier, 0)), tier).not.toContain("To make room");
    }
  });

  it("says the boards will be in the Shop only where they will: not on the top plan, with no display name, or with no limit in force", () => {
    for (const count of [1, 2, 5]) {
      const line = CHOOSE.inShop(count);
      expect(text(renderTicks(ticksOf(candidatesOf(count), roomFor("free", 0))))).toContain(line);
      expect(text(renderTicks(ticksOf(candidatesOf(count), roomFor("low", 0))))).toContain(line);
      expect(text(renderTicks(ticksOf(candidatesOf(count), roomFor("high", 0))))).not.toContain(line);
      expect(text(renderTicks(ticksOf(candidatesOf(count), roomFor("free", 0, { named: false }))))).not.toContain(line);
    }
    expect(renderTicks(null)).not.toContain("data-import-in-shop");
    // One board the Shop can't show comes in private on GOOD, and one there is no room for does not come in at all.
    expect(renderTicks(ticksOf([{ ...candidatesOf(1)[0], unshowable: true }], roomFor("low", 0)))).not.toContain("data-import-in-shop");
    expect(renderTicks(ticksOf(candidatesOf(1), roomFor("free", LIMITS.free.savedBoards)))).not.toContain("data-import-in-shop");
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

  it("a list that comes down to one board that fits: the page says it will be added, so it is ticked, even one unticked before", () => {
    const one = candidatesOf(1);
    const both = [...one, { key: "copy-2", name: "Copy of Log", unshowable: false }];
    // Copies on, the new board unticked, copies off again. No list is drawn, and Import can be pressed.
    for (const left of [["copy-2"], []]) {
      const ticked = ticksAfterRefit({ candidates: both, room }, new Set(left), { candidates: one, room });
      expect([...ticked]).toEqual(["new-1"]);
    }
    expect(renderTicks(ticksOf(one, room))).not.toContain("data-import-ticks");
    expect(importTag(renderTicks(ticksOf(one, room)))).not.toMatch(/\sdisabled=""/);
  });

  it("the same for one board there was no room for, once a place comes free and the list comes down to it", () => {
    const one = candidatesOf(1);
    const both = [...one, { key: "copy-2", name: "Copy of Log", unshowable: false }];
    const full = roomFor("free", LIMITS.free.savedBoards);
    expect(firstTicks(one, full).size).toBe(0);
    // The rack was full; copies were ticked, the server told of a place free since, and copies were unticked again.
    const joined = ticksAfterRefit({ candidates: one, room: full }, new Set(), { candidates: both, room: full });
    const heard = ticksAfterRefit({ candidates: both, room: full }, joined, { candidates: both, room });
    expect([...ticksAfterRefit({ candidates: both, room }, heard, { candidates: one, room })]).toEqual(["new-1"]);
    // And with the one board alone, when the room is what changed.
    expect([...ticksAfterRefit({ candidates: one, room: full }, new Set(), { candidates: one, room })]).toEqual(["new-1"]);
    // One that still does not fit is still a list, and still unticked.
    expect([...ticksAfterRefit({ candidates: both, room: full }, new Set(), { candidates: one, room: full })]).toEqual([]);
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

  it("each row is its own memoised part, and in a long file rows off the screen cost nothing to lay out", () => {
    expect(view).toMatch(/ImportTickRow = memo\(/);
    const listTag = (count: number) =>
      tags(renderTicks(ticksOf(candidatesOf(count), roomFor("high", 0))), "ul")[0].replace(/&gt;/g, ">");
    expect(listTag(500)).toContain("[content-visibility:auto]");
    // A short list is always measured whole: a row that grew as it came onto the screen would move Import under a press.
    expect(listTag(5)).not.toContain("content-visibility");
  });
});

describe("a row left out for its name (D-10, D-21)", () => {
  const used = roomFor("low", 6, { private: LIMITS.low.privateBoards });

  it("is unticked, says why, and has a name box holding the board's name; no other row has one", () => {
    const markup = renderTicks(ticksOf(candidatesOf(3, [2]), used));
    const rows = rowsOf(markup);
    expect(rows.map((row) => row.nameBox)).toEqual([false, true, false]);
    expect(rows[1]).toMatchObject({ ticked: false, disabled: true });
    expect(rows[1].words).toContain(CHOOSE.rowReason("name", false));
    const box = tags(markup, "input").find((tag) => tag.includes("data-import-row-name"))!;
    expect(box).toContain('value="Board 2"');
    expect(box).toContain(`aria-label="${CHOOSE.renameLabel("Board 2")}"`);
    expect(box).toContain("coarse:min-h-11");
    // 16-dot text, so an iPhone does not zoom the page when the box takes focus.
    expect(box).toContain("text-base");
  });

  it("one that fits as a private board keeps its tick and its word, with no reason and no name box", () => {
    const [, row] = rowsOf(renderTicks(ticksOf(candidatesOf(3, [2]), roomFor("low", 6, { private: 1 }))));
    expect(row).toMatchObject({ ticked: true, comesPrivate: true, nameBox: false });
    expect(row.words).toBe(`Board 2 ${CHOOSE.comesPrivate}`);
  });

  it("given a name the Shop can show it can be ticked, and is ticked while there is room", () => {
    const before = candidatesOf(3, [2]);
    const after = before.map((c) => (c.key === "new-2" ? { ...c, name: "Log", unshowable: false } : c));
    const ticked = ticksAfterRefit({ candidates: before, room: used }, firstTicks(before, used), { candidates: after, room: used });
    const rows = rowsOf(renderTicks(ticksOf(after, used, ticked)));
    expect(keysOf(rows)).toEqual(["new-1", "new-2", "new-3"]);
    expect(rows[1]).toMatchObject({ words: "Log", nameBox: false });
  });

  it("when the Shop still can't show the new name nothing on the row changes, and the shaper's ticks stay", () => {
    const before = candidatesOf(3, [2]);
    const ticked = new Set(["new-3"]);
    expect([...ticksAfterRefit({ candidates: before, room: used }, ticked, { candidates: before, room: used })]).toEqual(["new-3"]);
  });

  it("the board goes in under the name on its row: a copy's row keeps its Copy of, however the name was typed", () => {
    expect(nameToSend("  Log  ", false)).toBe("Log");
    expect(nameToSend("Copy of Log", false)).toBe("Copy of Log");
    expect(nameToSend("Copy of Log", true)).toBe("Log");
    expect(nameToSend("Log", true)).toBe("Log");
    expect(nameToSend("   ", false)).toBeNull();
    expect(nameToSend("Copy of ", true)).toBeNull();
    // The section sends the row's own board, which carries the typed name.
    const section = readStripped("components/account/import-designs-section.tsx");
    expect(section).toMatch(/const sentRows = rows\s*\.filter\(\(row\) => ticked\.has\(row\.key\)\)/);
    expect(section).toMatch(/sending = sentRows\.map\(\(row\) => row\.board\)/);
  });

  it("a row kept out twice over says its name first; with a new name it says no room, and a freed place lets it in", () => {
    const room = roomFor("free", LIMITS.free.savedBoards - 2);
    const before = candidatesOf(5, [4]);
    const first = firstTicks(before, room);
    const [, , third, fourth] = rowsOf(renderTicks(ticksOf(before, room, first)));
    expect(third.words).toContain(CHOOSE.rowReason("room", false));
    expect(fourth.words).toContain(CHOOSE.rowReason("name", false));
    expect(fourth.nameBox).toBe(true);

    const after = before.map((c) => (c.key === "new-4" ? { ...c, name: "Log", unshowable: false } : c));
    const ticked = ticksAfterRefit({ candidates: before, room }, first, { candidates: after, room });
    expect([...ticked].sort()).toEqual(["new-1", "new-2"]);
    const renamed = rowsOf(renderTicks(ticksOf(after, room, ticked)))[3];
    expect(renamed).toMatchObject({ disabled: true, nameBox: false });
    expect(renamed.words).toBe(`Log ${CHOOSE.rowReason("room", false)}`);

    expect(rowsOf(renderTicks(ticksOf(after, room, new Set(["new-1"]))))[3]).toMatchObject({ disabled: false, words: "Log" });
  });

  it("while the server is asked again Import waits and says so", () => {
    const markup = renderTicks({ ...ticksOf(candidatesOf(3, [2]), used), checking: true });
    expect(buttonNamed(markup, CHOOSE.checking)).toMatch(/\sdisabled=""/);
  });
});

describe("a shaper with no display name (D-21)", () => {
  const unnamed = roomFor("free", 0, { named: false });
  const words = IMPORT.displayName;

  it("is asked for one in the section, with a box and a Save, and every row says that is what it needs", () => {
    const markup = renderTicks(ticksOf(candidatesOf(3), unnamed));
    expect(markup).toContain("data-import-display-name");
    expect(text(markup)).toContain(words.label);
    expect(text(markup)).toContain(words.lead);
    // Nothing is typed yet, so there is nothing to save.
    expect(buttonNamed(markup, words.save)).toMatch(/\sdisabled=""/);
    const rows = rowsOf(markup);
    expect(keysOf(rows)).toEqual([]);
    for (const row of rows) expect(row.words).toContain(CHOOSE.rowReason("private-room", true));
  });

  it("is not asked with a name, on a plan whose boards all start private, or with no limit in force", () => {
    for (const ticks of [ticksOf(candidatesOf(3), roomFor("free", 0)), ticksOf(candidatesOf(3), roomFor("high", 0, { named: false })), null]) {
      expect(renderTicks(ticks)).not.toContain("data-import-display-name");
    }
  });

  it("the box is finger-sized with 16-dot text, and holds no more letters than a display name may", () => {
    const markup = renderToStaticMarkup(createElement(ImportNameField, { onSave: async () => null }));
    const box = tags(markup, "input")[0];
    expect(box).toContain("coarse:min-h-11");
    expect(box).toContain("text-base");
    expect(box).toMatch(/maxLength="32"/i);
  });

  it("with a name saved, the first boards that fit are ticked", () => {
    const three = candidatesOf(5);
    const named = roomFor("free", 0);
    const ticked = ticksAfterRefit({ candidates: three, room: unnamed }, new Set(), { candidates: three, room: named });
    expect([...ticked]).toEqual(["new-1", "new-2", "new-3"]);
  });

  it("the name is saved the app's one way, the room is asked again, and the server's own stop shows the field and no failure line", () => {
    const section = readStripped("components/account/import-designs-section.tsx");
    expect(section).toMatch(/const \{ save \} = useCommunity\(\)/);
    expect(section).toMatch(/await save\(name\)/);
    const stop = section.indexOf('answer.reason === "no-display-name"');
    expect(stop).toBeGreaterThan(-1);
    expect(stop).toBeLessThan(section.indexOf("COPY.failed, \"warning\""));
    for (const file of ["import-designs-section.tsx", "import-designs-view.tsx"]) {
      expect(readFileSync(path.join(REPO_ROOT, "components/account", file), "utf8")).not.toContain("askForDisplayName");
    }
  });
});

describe("leftOutAfterImport: every board that did not come in and could not have (D-09)", () => {
  const two = roomFor("free", LIMITS.free.savedBoards - 2);
  const five = candidatesOf(5);
  const entry = (n: number, reason: ImportLeftOut["reason"]): ImportLeftOut => ({ name: `Board ${n}`, reason });

  it("no room: the three that could not be ticked, whichever two the shaper chose", () => {
    expect(leftOutAfterImport(five, two, new Set(["new-1", "new-2"]), [])).toEqual([entry(3, "room"), entry(4, "room"), entry(5, "room")]);
    expect(leftOutAfterImport(five, two, new Set(["new-2", "new-3"]), [])).toEqual([entry(1, "room"), entry(4, "room"), entry(5, "room")]);
  });

  it("a name the Shop can't show", () => {
    const three = candidatesOf(3, [2]);
    const room = roomFor("free", 0);
    expect(leftOutAfterImport(three, room, firstTicks(three, room), [])).toEqual([entry(2, "name")]);
  });

  it("no private board left: the middle plan with all of them used and no display name", () => {
    const room = roomFor("low", 6, { private: LIMITS.low.privateBoards, named: false });
    expect(leftOutAfterImport(candidatesOf(2), room, new Set(), [])).toEqual([entry(1, "private-room"), entry(2, "private-room")]);
  });

  it("chosen off: with a place still free no board is listed, because each could have been ticked", () => {
    expect(leftOutAfterImport(five, two, new Set(["new-1"]), [])).toEqual([]);
  });

  it("answered twice: a board the page already listed is listed once, with the server's reason", () => {
    expect(leftOutAfterImport(five, two, new Set(["new-1", "new-2"]), [entry(4, "private-room")])).toEqual([
      entry(3, "room"),
      entry(4, "private-room"),
      entry(5, "room"),
    ]);
  });

  it("a ticked board the server left out comes after the page's own, with the server's reason", () => {
    expect(leftOutAfterImport(five, two, new Set(["new-1", "new-2"]), [entry(2, "room")])).toEqual([
      entry(3, "room"),
      entry(4, "room"),
      entry(5, "room"),
      entry(2, "room"),
    ]);
  });

  it("two boards with the same name are two lines, and the server's word goes to the one that was sent", () => {
    const twins = five.map((c) => (c.key === "new-2" || c.key === "new-4" ? { ...c, name: "Log" } : c));
    const chosen = new Set(["new-1", "new-2"]);
    expect(leftOutAfterImport(twins, two, chosen, [])).toEqual([entry(3, "room"), { name: "Log", reason: "room" }, entry(5, "room")]);
    expect(leftOutAfterImport(twins, two, chosen, [{ name: "Log", reason: "name" }])).toEqual([
      entry(3, "room"),
      { name: "Log", reason: "room" },
      entry(5, "room"),
      { name: "Log", reason: "name" },
    ]);
  });

  it("an entry that matches no board is listed as the server gave it", () => {
    expect(leftOutAfterImport(candidatesOf(1), roomFor("free", 0), new Set(["new-1"]), [{ name: "Elsewhere", reason: "room" }])).toEqual([
      { name: "Elsewhere", reason: "room" },
    ]);
  });

  it("all fit, all ticked and none left out: nothing, and no list is drawn", () => {
    const room = roomFor("free", 0);
    const pair = candidatesOf(2);
    expect(leftOutAfterImport(pair, room, firstTicks(pair, room), [])).toEqual([]);
    expect(render({ status: { text: "Added 2 boards", tone: "plain" }, leftOut: [] })).toBe(
      render({ status: { text: "Added 2 boards", tone: "plain" } }),
    );
    expect(render({ leftOut: [] })).not.toContain("data-import-left-out");
  });
});

describe("after Import: the done line, then the boards left out (D-09)", () => {
  const LEFT_OUT: ImportLeftOut[] = [
    { name: "Daily Driver", reason: "room" },
    { name: "Log 9'4\"", reason: "name" },
    { name: "Egg", reason: "room" },
  ];
  const totals = { added: 2, alreadyThere: 1, copies: 0, failed: [], leftOut: LEFT_OUT };

  // Plan 28-05's stopgap wrote these names into the done line, among boards that couldn't be read. They have a list now.
  it("the done line says how many were added and nothing of the boards left out, which the list names under their reasons", () => {
    const line = IMPORT.done(totals);
    expect(line).toBe(IMPORT.done({ added: 2, alreadyThere: 1, copies: 0, failed: [] }));
    const markup = render({ status: { text: line, tone: "plain" }, leftOut: LEFT_OUT });
    const words = text(markup);
    expect(words.indexOf(line)).toBeGreaterThan(-1);
    expect(words.indexOf(IMPORT.leftOut.title(3))).toBeGreaterThan(words.indexOf(line));
    const list = text(renderToStaticMarkup(createElement(ImportLeftOutList, { leftOut: LEFT_OUT }))).trim();
    expect(list).toBe(
      `${IMPORT.leftOut.title(3)} ${IMPORT.leftOut.reason("room", 2)} Daily Driver Egg ${IMPORT.leftOut.reason("name", 1)} Log 9'4"`,
    );
  });

  it("the section draws what leftOutAfterImport answers from the ticks as they stood at the press", () => {
    const section = readStripped("components/account/import-designs-section.tsx");
    expect(section).toMatch(/leftOutAfterImport\(rows, room, ticked, [^)]*\)/);
    expect(section).toMatch(/COPY\.done\(totals\)/);
    expect(section + readStripped("components/account/import-designs-view.tsx")).not.toContain("doneLineTotals");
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
