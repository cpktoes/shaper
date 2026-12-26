import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BOARD_LOCK_COPY } from "@/components/design/board-lock-copy";
import { SHOP_COPY } from "@/lib/shop/shop-copy";

/**
 * Source contracts for the marks' drawn notes (quick 261213-nt3), in `components/setup/rack-source.test.ts`'s idiom: each
 * reads a file and fails loudly if it takes a shape the plan forbids.
 *
 * What it guards: on a computer the Shop's globe or crossed eye and the padlock show a note drawn by the app the moment
 * the pointer rests on them, in the page's own colours — never the browser's own slow note, which waits about a second
 * and which the founder never saw on his Mac. So no mark may hand its words to a native title again; each mark is a
 * picture drawn as a span (it lives inside the band's rename button), never a stop on the keyboard's Tab path; its note
 * never takes the pointer; one provider at the root groups the notes; and the note stays in the panel, ink and faint
 * line, never the accent or the warning colour.
 */

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

/** A file's source with comments stripped. */
function code(path: string): string {
  return stripComments(readFileSync(join(REPO_ROOT, path), "utf8"));
}

/** The three files that draw a mark through `NotedMark`. */
const MARK_FILES = [
  "components/shop/shop-mark.tsx",
  "components/setup/rack-caption.tsx",
  "components/design/board-name-tab.tsx",
] as const;

/** Every `title=` attribute's value in a file, as written: `{expression}` or `"string"`. */
function titleValues(source: string): string[] {
  const values: string[] = [];
  for (const match of source.matchAll(/\btitle=(\{[^}]*\}|"[^"]*")/g)) values.push(match[1]);
  return values;
}

const MARK_WORDS = [
  SHOP_COPY.mark.public,
  SHOP_COPY.mark.hidden,
  SHOP_COPY.mark.pagePublic,
  SHOP_COPY.mark.pageHidden,
  SHOP_COPY.mark.private,
  SHOP_COPY.mark.pagePrivate,
  BOARD_LOCK_COPY.padlock,
];

describe("one provider at the root groups the marks' notes", () => {
  it("the root layout draws the note provider exactly once", () => {
    const layout = code("app/layout.tsx");
    expect(layout.match(/<TooltipProvider>/g) ?? []).toHaveLength(1);
    expect(layout).toMatch(/import \{ TooltipProvider \} from "@\/components\/ui\/tooltip"/);
  });
});

describe("a mark never hands its words to the browser's own slow note", () => {
  for (const path of MARK_FILES) {
    it(`${path} draws its marks through NotedMark`, () => {
      expect(code(path)).toMatch(/<NotedMark\b/);
    });

    it(`${path} gives no native title a mark's words (the band button's name and the Last touched line keep theirs)`, () => {
      for (const value of titleValues(code(path))) {
        expect(value, `title=${value}`).not.toMatch(/\bnote\b|padlock|SHOP_COPY\.mark|face\./);
        for (const words of MARK_WORDS) expect(value, `title=${value}`).not.toContain(words);
      }
    });
  }

  it("the band's rename button keeps its own name note, and the rack's Last touched and Started from lines keep their own titles", () => {
    expect(titleValues(code("components/design/board-name-tab.tsx"))).toEqual(["{shown}"]);
    expect(titleValues(code("components/setup/rack-caption.tsx"))).toEqual(["{lastTouched}", "{startedFrom}"]);
  });
});

describe("NotedMark: a picture with a drawn note, never a button and never a Tab stop", () => {
  const mark = code("components/noted-mark.tsx");

  it("draws its trigger as a span, never the default button (the band's mark lives inside a button)", () => {
    expect(mark).toMatch(/render=\{<span\s*\/>\}/);
  });

  it("gives the mark an empty native title, so neither the browser's note nor the band button's shows over it", () => {
    expect(mark).toMatch(/\btitle=""/);
    expect(titleValues(mark)).toEqual(['""']);
  });

  it("keeps the mark's words as its screen-reader name, a picture", () => {
    expect(mark).toMatch(/role="img"/);
    expect(mark).toMatch(/aria-label=\{note\}/);
  });

  it("is no stop on the keyboard's Tab path", () => {
    expect(mark).not.toMatch(/tabIndex/i);
  });

  it("its note never takes the pointer and is never read twice by a screen reader", () => {
    expect(mark).toMatch(/\bdisableHoverablePopup\b/);
    expect(mark).toMatch(/pointer-events-none/);
    expect(mark).toMatch(/\baria-hidden\b/);
    expect(mark).toMatch(/\bdata-mark-note\b/);
  });

  it("opens after a 150 ms rest and closes at once", () => {
    expect(mark).toMatch(/const MARK_NOTE_OPEN_DELAY_MS = 150;/);
    expect(mark).toMatch(/const MARK_NOTE_CLOSE_DELAY_MS = 0;/);
    expect(mark).toMatch(/delay=\{MARK_NOTE_OPEN_DELAY_MS\}/);
    expect(mark).toMatch(/closeDelay=\{MARK_NOTE_CLOSE_DELAY_MS\}/);
  });
});

describe("the note uses the page's own colours only", () => {
  for (const path of ["components/ui/tooltip.tsx", "components/noted-mark.tsx"]) {
    it(`${path} uses no accent, warning, inverted or hex colour, and no arrow`, () => {
      const source = code(path);
      expect(source).not.toMatch(/accent/);
      expect(source).not.toMatch(/warning/);
      expect(source).not.toMatch(/bg-foreground|text-background/);
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source).not.toMatch(/\bArrow\b/);
    });
  }

  it("the plate is the panel, the ink and the faint line", () => {
    const tooltip = code("components/ui/tooltip.tsx");
    expect(tooltip).toMatch(/bg-surf-panel/);
    expect(tooltip).toMatch(/text-surf-ink\b/);
    expect(tooltip).toMatch(/border-surf-line-faint/);
  });
});
