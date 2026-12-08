/**
 * What a printed page IS, written down once.
 *
 * A page is a list of simple things — pieces of text, lines, boxes, curves — each one placed in millimetres from the
 * page's top-left corner. Nothing here knows about a board, about paper brands or about screens. Two different artists
 * read the same list: `sheet-pdf.ts` draws it into the PDF that comes out of the printer, and `sheet-page-svg.tsx` draws
 * it on the Summary screen. Because both draw from this one list, what a shaper sees on screen is what prints.
 *
 * Conventions (the same for every item):
 * - Positions and sizes are millimetres, `y` growing downward. Type sizes are points. Colours are `#rrggbb`.
 * - A piece of text is placed by its BASELINE (the line the letters stand on), not its top.
 * - No layout numbers live in this file; they are in `order-form-layout.ts`.
 */

/** The four weights the sheets use: Regular, Medium, Bold, ExtraBold (Inter). */
export type SheetWeight = 400 | 500 | 700 | 800;

/** One step of a curve: pen to a point, a straight line, a cubic curve, or close the shape. */
export type SheetPathCommand =
  | { op: "M" | "L"; x: number; y: number }
  | { op: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { op: "Z" };

export type SheetItem =
  | {
      kind: "text";
      /** The left end of the run, its centre, or its right end — whichever `align` says (left when omitted). */
      x: number;
      /** The baseline. */
      y: number;
      text: string;
      sizePt: number;
      weight: SheetWeight;
      color: string;
      align?: "left" | "center" | "right";
      /** Extra space after every letter, as a share of the type size (the wide ALL-CAPS tracking). */
      letterSpacingEm?: number;
      /**
       * `-90` turns the run to read bottom to top. Then `x` is the baseline's x and `y` is where along the run `align`
       * is measured (its start, centre or end), the run extending UP the page from there.
       */
      rotate?: 0 | -90;
      /** Makes the whole run a link to this address. */
      link?: string;
      /** A name a test (or the browser suite) can find this item by. */
      part?: string;
    }
  | {
      kind: "line";
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      widthMm: number;
      color: string;
      dash?: number[];
      cap?: "butt" | "round";
      part?: string;
    }
  | {
      kind: "rect";
      x: number;
      y: number;
      w: number;
      h: number;
      /** The outline's width; with no `stroke` colour the box is not outlined. */
      strokeMm?: number;
      stroke?: string;
      fill?: string;
      radiusMm?: number;
      part?: string;
    }
  | {
      kind: "path";
      d: SheetPathCommand[];
      strokeMm?: number;
      stroke?: string;
      fill?: string;
      fillRule?: "nonzero" | "evenodd";
      dash?: number[];
      cap?: "butt" | "round";
      join?: "miter" | "round";
      part?: string;
    }
  | {
      /**
       * A picture, stretched to this box: a file served from the site (`src` is its address under `public/`, e.g.
       * `/rail-bands-plan-bg.png`), or the shaper's logo as a PNG data URL (`data:image/png;base64,…`, Phase 19).
       */
      kind: "image";
      src: string;
      x: number;
      y: number;
      w: number;
      h: number;
      part?: string;
    }
  | {
      kind: "group";
      items: SheetItem[];
      /** Nothing inside the group draws outside this box. */
      clip?: { x: number; y: number; w: number; h: number };
      /** Or: nothing inside the group draws outside this closed shape (the board's own outline, for the shade inside it). */
      clipPath?: SheetPathCommand[];
      opacity?: number;
      part?: string;
    };

/** One page: its paper size, the sheet drawn on it, and everything on it. */
export interface SheetPage {
  widthMm: number;
  heightMm: number;
  /** The printed sheet's box (inside the paper's margin) — the screen shows exactly this part of the paper. */
  sheet: { x: number; y: number; w: number; h: number };
  /** What a screen reader calls this page, e.g. "Page 2 of 2 — Shaper Reference". */
  label: string;
  items: SheetItem[];
}

/** A whole printout: its pages, the PDF's title and the file name a saved copy gets. */
export interface SheetDoc {
  title: string;
  fileName: string;
  pages: SheetPage[];
}

/** A run of text. */
export function textItem(
  item: Omit<Extract<SheetItem, { kind: "text" }>, "kind">,
): Extract<SheetItem, { kind: "text" }> {
  return { kind: "text", ...item };
}

/** A straight rule. */
export function ruleItem(
  item: Omit<Extract<SheetItem, { kind: "line" }>, "kind">,
): Extract<SheetItem, { kind: "line" }> {
  return { kind: "line", ...item };
}

/** A box, outlined, filled or both. */
export function boxItem(
  item: Omit<Extract<SheetItem, { kind: "rect" }>, "kind">,
): Extract<SheetItem, { kind: "rect" }> {
  return { kind: "rect", ...item };
}

/** Every item of a page, groups opened, in the order they draw. Handy for tests. */
export function flattenItems(items: readonly SheetItem[]): SheetItem[] {
  const out: SheetItem[] = [];
  for (const item of items) {
    out.push(item);
    if (item.kind === "group") out.push(...flattenItems(item.items));
  }
  return out;
}

/** Every picture address a printout names (an `image` item), once each, in the order the pages meet them. */
export function sheetImageSources(doc: SheetDoc): string[] {
  const sources: string[] = [];
  for (const page of doc.pages) {
    for (const item of flattenItems(page.items)) {
      if (item.kind === "image" && !sources.includes(item.src)) sources.push(item.src);
    }
  }
  return sources;
}
