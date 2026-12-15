/**
 * The Board Rack's layout (Phase 15, R2): where every board stands on the home page's rack.
 *
 * Every board is drawn at ONE true scale on one floor line, so a shaper sees their quiver the way
 * it stands against a wall — the tallest board sets that scale, and it is never set below a 7'0"
 * reference, so a lone 5'2" fish still looks short. On a computer (the hover rack) the boards stand
 * in rows of 48-dot slots, the top row filled before the next is started; on a phone (the swipe
 * rack) they stand on one long sideways
 * track of 40-dot slots that snaps a board to the middle. Dashed height lines mark every foot from
 * 4' (every 50 cm from 150 cm in Metric) behind them.
 *
 * Every figure here comes from 15-UI-SPEC.md §3 and the sketches (009, 010, 011 —
 * `.claude/skills/sketch-findings-shaper/references/board-rack.md`), and each is a start point the
 * founder may tune on a real device: change it here once and the whole rack follows.
 *
 * Pure, like everything under `lib/geometry/` (CLAUDE.md Rule 1): no React, browser or database
 * imports, so the layout can be checked in isolation. Every distance along the board goes through
 * `./units` (CLAUDE.md Rule 2) — no conversion factor is typed here.
 */

import { SPINE_ANCHOR_GAP, SPINE_DESCENDER_EM } from "./rack-art";
import { centimetresToMm, inchesToMm, type Mm, type UnitsSystem } from "./units";

/** The shortest "tallest board" the rack is ever scaled to: 7'0". Below it, a short quiver is drawn
 * short rather than stretched to fill the rack. */
export const RACK_REFERENCE_LENGTH_MM = inchesToMm(84);

/** One board's width at rest on the hover rack (a computer). */
export const HOVER_SLOT = 48;
/** One board's width at rest on the swipe rack (a phone or an iPad) — a board, not a control, so
 * it may sit under the 44-dot touch box (UI-SPEC "Exceptions"). */
export const SWIPE_SLOT = 40;
/** Room at the left of the floor for the height-line labels. */
export const LABEL_GUTTER = 28;
/** The tallest board's drawn height, in every row: the boards are never shrunk once the rack wraps
 * to a second row (the founder, 2026-12-08). */
export const HOVER_ONE_ROW_HEIGHT = 380;
/** Room above each row's tallest board (the carried board lifts into it). */
export const HOVER_ROW_TOP_ROOM = 24;
/** The band under each row's floor line: the 24-dot drop-mark strip and the caption's room. Every
 * row reserves it, so moving between rows never moves the page. The caption, measured, starts 16
 * under the floor and is 103.6 dots tall (124.4 for a copy's own Started from line, quick 261214-kh4,
 * and 20.8 more for a Duplicate or lock error line), so its last lines hang past the band into the
 * room under the rack or the next row's top room — the rack holds still while the pointer is on it. */
export const HOVER_ROW_BAND = 116;
/** The strip under the floor line where the accent drop mark shows the gap. */
export const DROP_STRIP = 24;
/** The swipe rack's room above its tallest board. */
export const SWIPE_TOP_PAD = 16;
/** The swipe rack's caption block under the floor (its Open This Board is a 44-tall tap box). */
export const SWIPE_CAPTION_HEIGHT = 118;
/** A copy's own Started from line on the swipe rack (quick 261214-kh4): a 4-dot gap and a 16.8-dot
 * line, to the whole dot. A rack that holds a copy reserves it under the caption for the whole rack,
 * never per turned board, so swiping onto or off the copy never moves the page. Its CSS twin is
 * `--rack-swipe-h-started-from` in `app/globals.css`, pinned by `rack-source.test.ts`. */
export const SWIPE_STARTED_FROM_LINE = 21;

/** The swipe rack's caption block: 118, or 139 on a rack that holds a copy (quick 261214-kh4). */
export function swipeCaptionHeight(hasStartedFrom: boolean): number {
  return SWIPE_CAPTION_HEIGHT + (hasStartedFrom ? SWIPE_STARTED_FROM_LINE : 0);
}
/** The swipe rack's tallest board is never drawn shorter than this, nor taller than the max. */
export const SWIPE_MIN_HEIGHT = 220;
export const SWIPE_MAX_HEIGHT = 420;
/** How far a carried board lifts above the floor. */
export const CARRY_LIFT = 12;
/** The accent mark under the floor that shows where a carried board will drop. */
export const DROP_MARK_WIDTH = 28;
/** The hover rack's caption width, centred under the turned board. */
export const HOVER_CAPTION_WIDTH = 272;
/** The space between a board's name and its card line in the vertical words. */
export const SPINE_WORD_GAP = 8;
/** The smallest the vertical words ever get before the name is cut. */
export const SPINE_FLOOR_SIZE = 10;
/** The vertical words' size on the hover rack, before any shrink to fit (UI-SPEC § Typography,
 * "Small text"). */
export const HOVER_WORD_SIZE = 12;
/** The vertical words' size on the swipe rack, before any shrink to fit (UI-SPEC § Typography,
 * "Phone words"). */
export const SWIPE_WORD_SIZE = 11;
/** The stroke width of the ground-coloured halo drawn behind the vertical words. Half of it shows
 * beyond the glyphs' own edges. */
export const SPINE_HALO_WIDTH = 3;
/** How far a glyph reaches from the words' baseline, as a share of the font size: a whole font size,
 * on the safe side of Inter's own ascent (0.97). */
export const SPINE_GLYPH_EM = 1;
/** Clear air kept between a board's ink and the halo of its neighbour's words. It also covers the
 * outline's own ink line, half of whose 1.1-dot stroke sits outside the drawn edge. */
export const SPINE_CLEARANCE = 2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Dots per millimetre for a rack `rackHeight` dots tall whose longest board is `longestMm`: the
 * tallest board fills the rack, unless it is shorter than 7'0", in which case 7'0" would.
 */
export function rackScale(rackHeight: number, longestMm: number): number {
  return rackHeight / Math.max(longestMm, RACK_REFERENCE_LENGTH_MM);
}

/** The hover rack's rows, worked out once for a list of boards and a width. */
export interface HoverRackLayout {
  /** How many boards stand on the rack. */
  count: number;
  /** How many rows they stand in. */
  rows: number;
  /** How many boards stand in the top row; every row but the last holds exactly this many. */
  perRow: number;
  /** The tallest board's drawn height, in dots. */
  rackHeight: number;
  /** The ONE scale every board of every row is drawn at, in dots per millimetre. */
  scale: number;
  /** Room kept free beside each row so the widest board can turn fully — its outline and the column
   * of words it makes room for — without leaving the rack: half at each end of the row. */
  reserve: number;
  /** One board's width at rest. */
  slot: number;
  /** Room at the left for the height-line labels. */
  gutter: number;
  /** One row's whole height: top room, drawing and band. */
  rowBlock: number;
  /** The width the rack was laid out in. */
  contentWidth: number;
}

/**
 * Lays the hover rack out. Every row stands at the 380-dot height, however many rows there are — the
 * founder, 2026-12-08: "lets not shrink them when there's more than 1 row". Each row holds as many
 * boards as fit at that height, and the rows fill one at a time — the founder, the same day: "No, not
 * balanced rows. Fully fill top row before adding a single then second board in second row." So the
 * first board that does not fit starts the second row on its own, and every row is full but the last.
 * A row holds as many 48-dot slots as fit beside the label gutter and the room the widest board needs
 * to turn fully — exactly the
 * `boardExtra` it opens fully turned, so `widestHalfMm` is how far the widest board reaches from its
 * axis turned (`halfExtent` at a full turn, in millimetres) and `wordColumnPx` is the
 * `spineWordColumn` the rack opens around every turning board.
 */
export function hoverRackLayout(input: {
  count: number;
  contentWidth: number;
  longestMm: number;
  widestHalfMm: number;
  wordColumnPx: number;
}): HoverRackLayout {
  const { contentWidth, longestMm, widestHalfMm, wordColumnPx } = input;
  const count = Math.max(0, Math.floor(input.count));
  const slot = HOVER_SLOT;
  const gutter = LABEL_GUTTER;

  const fit = (rackHeight: number) => {
    const scale = rackScale(rackHeight, longestMm);
    const reserve = boardExtra(widestHalfMm * scale, slot, wordColumnPx);
    const cap = Math.max(1, Math.floor((contentWidth - gutter - reserve) / slot));
    return { rackHeight, scale, reserve, cap };
  };

  const chosen = fit(HOVER_ONE_ROW_HEIGHT);
  const perRow = Math.max(1, Math.min(count, chosen.cap));
  const rows = Math.max(1, Math.ceil(count / perRow));

  return {
    count,
    rows,
    perRow,
    rackHeight: chosen.rackHeight,
    scale: chosen.scale,
    reserve: chosen.reserve,
    slot,
    gutter,
    rowBlock: HOVER_ROW_TOP_ROOM + chosen.rackHeight + HOVER_ROW_BAND,
    contentWidth,
  };
}

/**
 * How many boards stand in `row`. Every row is full but the last, which holds what is left (100
 * boards with room for 18 a row are 18, 18, 18, 18, 18 and 10).
 */
function hoverRowCount(layout: HoverRackLayout, row: number): number {
  return Math.max(0, Math.min(layout.perRow, layout.count - row * layout.perRow));
}

/** The index of the first board in `row`. */
function hoverRowStart(layout: HoverRackLayout, row: number): number {
  return row * layout.perRow;
}

/**
 * How wide the rack's top row is, its widest: the label gutter, the room for the widest board to
 * turn fully, and one slot per board in the top row.
 */
export function hoverRackUsedWidth(layout: HoverRackLayout): number {
  return layout.gutter + layout.reserve + layout.perRow * layout.slot;
}

/**
 * How wide the rack is drawn on a computer (quick 261208-ktp): as wide as its top row needs, never
 * narrower than `floor` (the preset cards' column, so a short rack lines up with them) and never
 * wider than the room the rack was laid out in. Where the room is narrower than the floor, the room.
 */
export function hoverRackBlockWidth(layout: HoverRackLayout, floor: number): number {
  const room = layout.contentWidth;
  return Math.min(room, Math.max(Math.min(floor, room), hoverRackUsedWidth(layout)));
}

/** Where board `index` stands: its row and column, the centre of its slot, its row's floor line
 * and the top of its row's drawing. */
export function hoverSlotPosition(
  layout: HoverRackLayout,
  index: number,
): { row: number; col: number; x: number; floorY: number; topY: number } {
  let row = 0;
  while (row < layout.rows - 1 && index >= hoverRowStart(layout, row + 1)) row++;
  const col = index - hoverRowStart(layout, row);
  const x = layout.gutter + layout.reserve / 2 + col * layout.slot + layout.slot / 2;
  const topY = row * layout.rowBlock + HOVER_ROW_TOP_ROOM;
  return { row, col, x, floorY: topY + layout.rackHeight, topY };
}

function hoverRowAt(layout: HoverRackLayout, y: number): number {
  return clamp(Math.floor(y / layout.rowBlock), 0, Math.max(0, layout.rows - 1));
}

/**
 * Which board a pointer at (`x`, `y`) is over: its row (a pointer in a row's band, below its floor
 * line, still belongs to that row) and the nearest column, clamped to the boards in that row.
 */
export function hoverSlotAt(layout: HoverRackLayout, x: number, y: number): number {
  if (layout.count === 0) return 0;
  const row = hoverRowAt(layout, y);
  const firstCentre = layout.gutter + layout.reserve / 2 + layout.slot / 2;
  const col = clamp(Math.round((x - firstCentre) / layout.slot), 0, hoverRowCount(layout, row) - 1);
  return clamp(hoverRowStart(layout, row) + col, 0, layout.count - 1);
}

/**
 * Whether a pointer at height `y` is over a row's drawing (from the row's top down to its floor
 * line — the boards turn) or its band (below the floor — the rack holds still so the shaper can
 * reach the caption).
 */
export function hoverPointerZone(
  layout: HoverRackLayout,
  y: number,
): { row: number; zone: "drawing" | "band" } {
  const row = hoverRowAt(layout, y);
  const floorY = row * layout.rowBlock + HOVER_ROW_TOP_ROOM + layout.rackHeight;
  return { row, zone: y <= floorY ? "drawing" : "band" };
}

/** The hover rack's whole height, every row's band reserved (one row: 24 + 380 + 116 = 520). */
export function hoverRackHeight(layout: HoverRackLayout): number {
  return layout.rows * layout.rowBlock;
}

/** One dashed height line behind the boards: how high it stands, and its label. */
export interface RackHeightLine {
  heightMm: Mm;
  label: string;
}

/**
 * The dashed height lines behind the boards, up to the taller of the longest board and 7'0":
 * every foot from 4' in Imperial (`4′`, `5′`, ... with a prime), every 50 cm from 150 cm in Metric
 * (bare `150`, `200`, ... — the unit is said once elsewhere).
 */
export function rackHeightLines(system: UnitsSystem, longestMm: number): RackHeightLine[] {
  const top = Math.max(longestMm, RACK_REFERENCE_LENGTH_MM);
  const lines: RackHeightLine[] = [];
  if (system === "metric") {
    for (let cm = 150; centimetresToMm(cm) <= top; cm += 50) {
      lines.push({ heightMm: centimetresToMm(cm), label: `${cm}` });
    }
  } else {
    for (let feet = 4; inchesToMm(12 * feet) <= top; feet++) {
      lines.push({ heightMm: inchesToMm(12 * feet), label: `${feet}′` });
    }
  }
  return lines;
}

/**
 * How far a board turns, in radians, from edge-on (0) to showing its whole outline (PI/2): it
 * follows the board's `distance` from the cursor (or the middle of the phone's track) with no lag,
 * fully turned at 0 and edge-on from `reach` away. Two boards with the cursor exactly between them
 * are both at 45 degrees (UI-SPEC §2 "Angle follows distance").
 */
export function turnAngle(distance: number, reach: number): number {
  if (!(reach > 0)) return distance === 0 ? Math.PI / 2 : 0;
  return (Math.PI / 2) * clamp(1 - Math.abs(distance) / reach, 0, 1);
}

/**
 * The full width, in dots, a board's vertical words take up beside it — from the board's own drawn
 * left edge to the far side of the words' halo, plus clear air before anything else may stand:
 *
 * - `SPINE_ANCHOR_GAP` (4): the gap `spineAnchorX` leaves between the board and its words;
 * - `SPINE_DESCENDER_EM` × size (a quarter): how much further left `spineAnchorX` sets the
 *   baseline, so descenders stay clear of the board;
 * - `SPINE_GLYPH_EM` × size (one whole size): the glyphs themselves, reaching left from the baseline;
 * - half of `SPINE_HALO_WIDTH` (1.5): the halo's stroke beyond the glyphs;
 * - `SPINE_CLEARANCE` (2): air between that halo and the next board's ink.
 *
 * 22.5 dots for the hover rack's 12px words, 21.25 for the phone's 11px. Pass the words' base size —
 * the largest they ever draw — so a shrunken name is never given less room than it takes.
 */
export function spineWordColumn(fontSize: number): number {
  return (
    SPINE_ANCHOR_GAP +
    SPINE_DESCENDER_EM * fontSize +
    SPINE_GLYPH_EM * fontSize +
    SPINE_HALO_WIDTH / 2 +
    SPINE_CLEARANCE
  );
}

/**
 * The extra width a board needs while it turns, never less than nothing: how much wider than its
 * slot its picture plus a column of words is. `halfExtentPx` is how far the picture reaches from the
 * board's axis at its current turn (`halfExtent`); `wordColumnPx` is `spineWordColumn` of the rack's
 * word size. The words count because a board's neighbour stands its words in the gap beside it —
 * the room has to hold them as well as the outline, or they cross it. On the computer's rack every
 * board at rest, words and all, fits its 48-dot slot, so a resting rack is still spaced by its slots
 * alone (rack-room.test.ts).
 */
export function boardExtra(halfExtentPx: number, slot: number, wordColumnPx: number): number {
  return Math.max(0, 2 * halfExtentPx + wordColumnPx - slot);
}

/**
 * How far each board steps aside so the rack opens around a turning board (UI-SPEC §1): every
 * board left of a widened board moves left by half that board's extra width, every board right of
 * it moves right by the same, and the widened board itself stays where it is. `extras[k]` is board
 * k's `boardExtra`; the result is each board's sideways offset in dots.
 */
export function rackRoomOffsets(extras: readonly number[]): number[] {
  const total = extras.reduce((sum, extra) => sum + extra, 0);
  const offsets: number[] = [];
  let before = 0;
  for (const extra of extras) {
    const after = total - before - extra;
    offsets.push(before / 2 - after / 2);
    before += extra;
  }
  return offsets;
}

/**
 * The swipe rack's slot, in whole dots, for a quiver drawn at one scale: `SWIPE_SLOT` (40), or wider
 * when the widest board standing at rest — its side profile and the column of 11px words its
 * neighbour stands beside it — would not fit 40. `restingHalfExtentsPx` is every board's
 * `halfExtent(art, 0, scale)`; `wordColumnPx` is `spineWordColumn(SWIPE_WORD_SIZE)`.
 *
 * With the slot this wide a resting swipe rack needs no room at all (every board's `boardExtra` at
 * rest is 0), so the boards at rest stand exactly on their slots and the scroller's snap points sit
 * under the drawn boards. That matters on a tall phone or an iPad: with 11px words a resting board
 * fits 40 dots only up to a drawn rack height of about 383 for the practice quiver (about 303 for a
 * quiver of boards under 7'0", which draws at a larger scale), and the swipe rack runs up to 420.
 * Whole dots, so every snap point and every programmatic scroll is a whole number (WebKit 160622).
 * A reach that is not a finite number is ignored, so a bad board can never make the slot NaN.
 */
export function swipeSlotFor(
  restingHalfExtentsPx: readonly number[],
  wordColumnPx: number = spineWordColumn(SWIPE_WORD_SIZE),
): number {
  const widest = restingHalfExtentsPx.reduce((most, half) => (Number.isFinite(half) ? Math.max(most, half) : most), 0);
  return Math.max(SWIPE_SLOT, Math.ceil(2 * widest + wordColumnPx));
}

/** The phone track's padding at each end, so the first and last boards can reach the middle. */
export function swipePadding(viewportWidth: number, slot: number = SWIPE_SLOT): number {
  return (viewportWidth - slot) / 2;
}

/** The phone track's whole width: both paddings plus one slot per board. */
export function swipeTrackWidth(count: number, viewportWidth: number, slot: number = SWIPE_SLOT): number {
  return 2 * swipePadding(viewportWidth, slot) + count * slot;
}

/** The centre of board `index` along the phone's track. */
export function swipeSlotCentre(index: number, viewportWidth: number, slot: number = SWIPE_SLOT): number {
  return swipePadding(viewportWidth, slot) + index * slot + slot / 2;
}

/** The scroll position that puts board `index` in the middle of the screen. */
export function swipeScrollLeftFor(index: number, slot: number = SWIPE_SLOT): number {
  return index * slot;
}

/** Which board is nearest the middle of the screen at scroll position `scrollLeft`. */
export function swipeMiddleIndex(scrollLeft: number, count: number, slot: number = SWIPE_SLOT): number {
  if (count <= 0) return 0;
  return clamp(Math.round(scrollLeft / slot), 0, count - 1);
}

/** Which board a tap at `trackX` (measured along the whole track) lands on. */
export function swipeSlotAt(
  trackX: number,
  count: number,
  viewportWidth: number,
  slot: number = SWIPE_SLOT,
): number {
  if (count <= 0) return 0;
  return clamp(Math.floor((trackX - swipePadding(viewportWidth, slot)) / slot), 0, count - 1);
}

/** The tallest board's drawn height on the phone, from the scroller's measured height less its top
 * pad and the drop-mark strip under the floor. */
export function swipeRackHeightFromScroller(scrollerClientHeight: number): number {
  return Math.max(0, scrollerClientHeight - SWIPE_TOP_PAD - DROP_STRIP);
}

/** How a board's vertical words fit beside it: the size they draw at, the name as drawn, and
 * whether the name had to be cut. */
export interface SpineFit {
  fontSize: number;
  name: string;
  cut: boolean;
}

function splitGraphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment);
  }
  // Older browsers without Intl.Segmenter: whole code points, so an emoji's two halves stay together.
  return Array.from(text);
}

/**
 * Fits a board's vertical words — its name (weight 600), a gap, then its card line (weight 400) —
 * into `maxLength` dots. The words shrink from `baseSize` in half-point steps down to the floor
 * size (10); if they still do not fit there, only the NAME is cut, to the longest run of whole
 * letters (graphemes, so an accent or an emoji is never split) plus "…" that fits. The card line's
 * numbers are never shortened. `measure` is the browser's text measure, passed in so this stays
 * pure. Both loops are bounded — the shrink by the number of half-point steps, the cut by the
 * name's length — so a name of any length is safe (T-15-03).
 */
export function fitSpineWords(input: {
  name: string;
  line: string;
  maxLength: number;
  baseSize: number;
  floorSize?: number;
  step?: number;
  gap?: number;
  measure: (text: string, fontSize: number, weight: 600 | 400) => number;
}): SpineFit {
  const { name, line, maxLength, baseSize, measure } = input;
  const floorSize = input.floorSize ?? SPINE_FLOOR_SIZE;
  const gap = input.gap ?? SPINE_WORD_GAP;
  const step = input.step !== undefined && input.step > 0 ? input.step : 0.5;
  const fits = (words: string, size: number) =>
    measure(words, size, 600) + gap + measure(line, size, 400) <= maxLength;

  let size = baseSize;
  for (;;) {
    if (fits(name, size)) return { fontSize: size, name, cut: false };
    if (size <= floorSize) break;
    size = Math.max(floorSize, size - step);
  }

  const letters = splitGraphemes(name);
  // A one-letter (or empty) name has nothing to cut; it draws whole at the floor size.
  if (letters.length <= 1) return { fontSize: size, name, cut: false };
  for (let keep = letters.length - 1; keep >= 1; keep--) {
    const cutName = `${letters.slice(0, keep).join("")}…`;
    if (fits(cutName, size)) return { fontSize: size, name: cutName, cut: true };
  }
  return { fontSize: size, name: `${letters[0]}…`, cut: true };
}
