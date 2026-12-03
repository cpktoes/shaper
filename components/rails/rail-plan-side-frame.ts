/**
 * The plan and side reference figure's frame, with no drawing in it: how its four columns share its width, where its labels
 * and note stand, the figure's own size and its line key's sizes, and the nine legend entries.
 *
 * Moved here UNCHANGED out of `rail-plan-side-figure.tsx` (quick 261202-v6c, plan 06, P-08) so the RAILS screen's INSTRUCTIONS
 * tab and the printed Rail Band Instructions page lay the figure out from one copy of these figures: the component imports them
 * back (and re-exports the names it always exported). Nothing here knows about React, a screen or a printer.
 */

import { formatDim } from "@/lib/geometry/measure-display";
import { inchesToMm, type UnitsSystem } from "@/lib/geometry/units";
import { REF_GROUP_SCREEN_COLORS, type RailReferenceGroup } from "./rail-reference-paths";

/** The bottom-tuck-to-hard-edge distance range (Step 3's own copy, and this figure's taper note,
 * D-04) — a position along the board, so it's a dim: composed through the display boundary with
 * the unit carried once at the end of the range, mirroring `templateNameBlockDimsText`'s own
 * "strip the earlier end's redundant unit" idiom (`components/template/build-template-pdf.ts`).
 * Imperial reproduces the prototype's own `16-22"` verbatim; Metric reads centimetres end to end.
 * Never hand-typed, never a conversion factor inlined here — `inchesToMm`/`formatDim` do the job. */
const TAPER_TUCK_RANGE_IN = { from: 16, to: 22 } as const;

/** Exported so `RailInstructions` (Task 3) composes the identical range for Step 3's own copy,
 * rather than a second, potentially-drifting composition of the same two literal inches. */
export function formatTaperTuckRange(system: UnitsSystem): string {
  const from = formatDim(inchesToMm(TAPER_TUCK_RANGE_IN.from), system);
  const to = formatDim(inchesToMm(TAPER_TUCK_RANGE_IN.to), system);
  const fromBare = system === "metric" ? from.replace(/ cm$/, "") : from.replace(/"$/, "");
  return `${fromBare}-${to}`;
}

/** The three lines of the figure's taper note, in the words the prototype's own figure carries. */
export function taperNoteLines(system: UnitsSystem): [string, string, string] {
  return ["Taper Tuck to", "a Sharp Edge at", `${formatTaperTuckRange(system)} off Tail`];
}

export interface RailReferenceLegendEntry {
  key: RailReferenceGroup;
  label: string;
  color: string;
}

/** The prototype's own nine legend entries (Rails.dc.html lines 1290-1298), in its own order —
 * D-01/D-02's "all nine start ticked" is the shared `RailLegendProvider`'s own seed
 * (`rail-legend-provider.tsx`), not this list. */
export const RAIL_REFERENCE_LEGEND: RailReferenceLegendEntry[] = [
  { key: "deckMark1", label: "Deck Mark 1", color: REF_GROUP_SCREEN_COLORS.deckMark1 },
  { key: "deckBand1", label: "Deck Band 1", color: REF_GROUP_SCREEN_COLORS.deckBand1 },
  { key: "deckMark3", label: "Deck Mark 3", color: REF_GROUP_SCREEN_COLORS.deckMark3 },
  { key: "deckBand2", label: "Deck Band 2", color: REF_GROUP_SCREEN_COLORS.deckBand2 },
  { key: "deckMark3Full", label: "Deck Mark 3 Center (full board)", color: REF_GROUP_SCREEN_COLORS.deckMark3Full },
  { key: "railMark1", label: "Rail Mark 1", color: REF_GROUP_SCREEN_COLORS.railMark1 },
  { key: "railBand1", label: "Rail Band 1", color: REF_GROUP_SCREEN_COLORS.railBand1 },
  { key: "railTuck1", label: "Rail Tuck 1", color: REF_GROUP_SCREEN_COLORS.railTuck1 },
  { key: "tuckBlend", label: "Tuck blend to hard tail", color: REF_GROUP_SCREEN_COLORS.tuckBlend },
];

// The prototype's own 499x630 layout box (Rails.dc.html line 417), before its hard-coded
// `scale(0.7492)` — ported here as proportions of one box that fits its container, never that
// literal transform (UI-SPEC "The figure's fit"). The note column's true visual footprint (the
// "Taper Tuck..." text) is roughly 144px wide inside that same box; the prototype achieves this by
// giving the column itself only an 8px flex-basis and letting the note text overflow into the
// box's own unused right margin (justify-content: center over-provisions 499px of width for 357px
// of packed columns). That overflow trick has no responsive equivalent, so this port gives the
// note column its own honest share of the width instead — the column widths below sum back to the
// prototype's own 499px total, so the whole figure keeps its original proportions.
export const FIGURE_HEIGHT = 630;
export const FIGURE_GAP = 14;
export const FIGURE_COLUMNS = { plan: 223, label: 19, side: 65, note: 150 } as const;
export const FIGURE_CONTENT_WIDTH =
  FIGURE_COLUMNS.plan + FIGURE_COLUMNS.label + FIGURE_COLUMNS.side + FIGURE_COLUMNS.note + FIGURE_GAP * 3;

// The prototype's own rendered size for this whole figure (Rails.dc.html lines 415-417): its
// 499x630 layout box sat inside a 500px-tall frame at a hard-coded `scale(0.7492)`, so it actually
// drew at 630 * 0.7492 = 472px tall. That is the ceiling this figure now scales up to, so the
// whole example board stays on screen instead of stretching to fill an arbitrarily wide column.
// The width is derived from the height and the two existing layout constants above, never typed
// by hand, so it can never drift out of the 499:630 ratio those columns already sum to (it lands
// on 373.85px, the prototype's own frame width).
export const FIGURE_MAX_RENDERED_HEIGHT = 472;
export const FIGURE_MAX_RENDERED_WIDTH = (FIGURE_MAX_RENDERED_HEIGHT * FIGURE_CONTENT_WIDTH) / FIGURE_HEIGHT;

// The card's own height chrome (quick 260910-kz2) — its `p-3.5` padding (14px, Tailwind's spacing
// scale: 3.5 * 4px) top and bottom, plus its `border` (Tailwind's default 1px) top and bottom.
// Named as two factors rather than one typed total, so `rail-plan-side-figure.test.ts` can pin
// each factor against the card's own Tailwind classes independently, and a future edit to either
// class is caught rather than silently drifting from this number.
export const FIGURE_CARD_PADDING_PX = 14;
export const FIGURE_CARD_BORDER_PX = 1;
export const FIGURE_CARD_CHROME_PX = FIGURE_CARD_PADDING_PX * 2 + FIGURE_CARD_BORDER_PX * 2;

/** The tallest this card is ever drawn — the prototype's own rendered figure height plus the
 * card's own chrome. Exported so `RailInstructionsSheet` (quick 260910-kz2) can cap the box it
 * hands this figure at exactly this number rather than a second, potentially-drifting copy of it:
 * the pixel cap has exactly one home. Composed from the two constants above, never typed as the
 * literal 502 the browser measures this as (501.98, sub-pixel rendering aside). */
export const FIGURE_MAX_CARD_HEIGHT_PX = FIGURE_MAX_RENDERED_HEIGHT + FIGURE_CARD_CHROME_PX;

// The key's own three constants (quick 260910-jfp). Measured at plan time (see PLAN.md
// must_haves.key_links) so none of these is a guess: the gap between drawing and key, the
// narrowest column the key may ever be drawn in, and the row width at which it turns on.
/** The gap between the drawing and the key, in the row's flex `gap`. */
export const KEY_GAP_PX = 12;
/** The narrowest the key's own column is ever allowed to be when it draws — guaranteed by the
 * `@min-[...]/rail-key` container query on the row below, not by a `min-width` on the key itself
 * (a `min-width` there would re-open the very drawing-shrink path this key must never cause). */
export const KEY_MIN_COLUMN_PX = 100;
/** The row width at which the key turns on — below it, the key is not drawn at all and the figure
 * is byte-identical to today's. `Math.ceil` rounds UP on purpose: rounding up can only ever turn
 * the key on LATER, never earlier, so this can never draw the key in a column narrower than
 * `KEY_MIN_COLUMN_PX`. The matching literal lives in the Tailwind class in the component
 * (`@min-[486px]/rail-key:block`) — Tailwind cannot compose a class name from a variable, so that
 * literal is unavoidable, and `rail-plan-side-figure.test.ts` pins the two against each other. */
export const KEY_ROW_MIN_WIDTH_PX = Math.ceil(FIGURE_MAX_RENDERED_WIDTH + KEY_GAP_PX + KEY_MIN_COLUMN_PX);

/** The station labels' `cqw` percentage, factored out of the component's `LABEL_FONT_SIZE` so it appears
 * exactly once — both the clamp string and the key's own font size (quick 260910-jfp)
 * are built from this one number, and can never drift into two different copies of the same
 * percentage. */
export const LABEL_FONT_CQW = 3.2;

/** The key's own font size (quick 260910-jfp). Not a `cqw` of its own: the key sits BESIDE the
 * drawing's `@container`, outside it, so a `cqw` there would read the key column's own
 * page-dependent width instead of the figure's fixed one. It therefore takes the station labels'
 * percentage directly against the figure's fixed rendered width — the same 11.96px the labels
 * themselves compute to at that cap, so the key prints at the sheet's own floor size, never below
 * it. */
export const KEY_FONT_SIZE_PX = FIGURE_MAX_RENDERED_WIDTH * (LABEL_FONT_CQW / 100);

/** The key's line pitch, as a multiple of its type size. */
export const KEY_LINE_HEIGHT = 1.4;

/** The station labels' centres, down the label column, as a share of the figure's height (the middle one is the column's own middle). */
export const STATION_LABEL_TOP_PERCENT = { upper: 19.01, center: 50, lower: 81.23 } as const;

/** The taper note's top, as a share of the figure's height, and its line pitch as a multiple of its type size. */
export const NOTE_TOP_PERCENT = 62;
export const NOTE_LINE_HEIGHT = 1.4;
