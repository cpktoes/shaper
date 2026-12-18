/**
 * Every word and number the Customize Rocker popup, its button and the DATASHEET's custom rows show
 * (quick 261016-mkb, sketch 016 D, 2026-10-16). Pure (CLAUDE.md Rule 1): no React, browser or
 * database import. Every figure prints through `measure-display.ts` (Rule 2) — a change's amount as a
 * mark (1/16" or a whole millimetre, P-1), where a bend starts as a dim, exactly like a Thinning Start
 * (`formatThinningStart`, P-2) — and only the note itself, the maker's order code, stays in inches in
 * both systems (D-01; written by `custom-rocker.ts`).
 */

import { formatThinningStart } from "./blank-reasons";
import { blankDisplayName, formatRockerNote, type BlankIdentity, type BlankRockerSpec } from "./custom-rocker";
import { isMakerStandardRocker } from "./maker-default-rockers";
import { columnUnitSuffix, formatSignedMark } from "./measure-display";
import { inchesToMm, type Mm, type UnitsSystem } from "./units";

type End = "nose" | "tail";

const END_WORD: Record<End, string> = { nose: "nose", tail: "tail" };
const END_TITLE: Record<End, string> = { nose: "Nose", tail: "Tail" };

/** The button under the blank card (D-04). */
export function customizeButtonLabel(custom: boolean): string {
  return custom ? "Edit Custom Rocker" : "Customize Rocker";
}

/** The popup's title (D-04). */
export function customizeTitle(custom: boolean): string {
  return custom ? "Edit Custom Rocker" : "Customize Rocker";
}

/** The two ends' headings, in the page's section-heading style (D-05). */
export function endHeading(end: End): string {
  return END_TITLE[end];
}

/** A change row's label: `Change`, then `Second change` (D-05). */
export function rockerChangeLabel(index: number): string {
  return index === 0 ? "Change" : "Second change";
}

/** The Rocker slider's own label and the Bend starts slider's, over each track. */
export const ROCKER_SLIDER_LABEL = "Rocker";
export const BEND_SLIDER_LABEL = "Bend starts";

/** A change's amount in its value box — a signed mark: `+1/2"`, `-1/4"`, `+13 mm`, `0"` (P-1). */
export function rockerAmountText(amount: Mm, system: UnitsSystem): string {
  return formatSignedMark(amount, system);
}

/**
 * Where a change's bend starts, in its value box (P-2): `At the center`, or the whole inches in from
 * the tip as a dim — `18" in`, or in Metric `45.7 cm in` (the slider still moves in whole inches,
 * because the bend point is part of the maker's order code).
 */
export function bendStartText(fromTipIn: number | null, system: UnitsSystem): string {
  if (fromTipIn === null) return "At the center";
  return `${formatThinningStart(inchesToMm(fromTipIn), system)} in`;
}

/** The hint under a Rocker slider when it sits on its floor (D-06). */
export const FLOOR_HINT = "Floor — the tip would drop below the center";

/** The two ends of a Rocker slider's hint line; the left one says so when the slider is on its floor. */
export function amountHints(atFloor: boolean): [string, string] {
  return [atFloor ? FLOOR_HINT : "Less", "More"];
}

/**
 * The two ends of a Bend starts slider's hint line, in the order the slider runs (fast task 170, the
 * founder, 2026-10-17: "left pulls the line to the center, right to the tail"). The slider runs the
 * way the drawing lies: the nose is drawn on the left, so a nose change's slider runs Near the nose →
 * At the center and the thumb moves the bend mark the way it moves itself; the tail is drawn on the
 * right, so its slider runs At the center → Near the tail — a thumb pushed right pushes the bend
 * toward the tail. A second change never reaches the center, so its center end reads Nearer the
 * center. The stored figure is inches in from the tip either way (`bendSliderPosition`).
 */
export function bendStartHints(end: End, index: number): [string, string] {
  const tip = `Near the ${END_WORD[end]}`;
  const centre = index === 0 ? "At the center" : "Nearer the center";
  return end === "nose" ? [tip, centre] : [centre, tip];
}

/** A Bend starts slider's range, in whole inches in from the tip, as `bendStartRange` gives it. */
export interface BendSliderRange {
  min: number;
  max: number;
}

/**
 * Where the thumb sits for a change that starts `fromTipIn` inches in from its tip. A nose slider
 * reads the figure as it is; a tail slider is mirrored over its range, so the thumb at the left end
 * means the center (the range's top) and at the right end the tip (its bottom) — see
 * `bendStartHints`. `bendStartFromSlider` reads a thumb position back; the two are inverses.
 */
export function bendSliderPosition(end: End, range: BendSliderRange, fromTipIn: number): number {
  return end === "nose" ? fromTipIn : range.min + range.max - fromTipIn;
}

/** The inches in from the tip that a Bend starts thumb at `position` stands for (the inverse of
 * `bendSliderPosition`, and the same map, because a mirror is its own inverse). */
export function bendStartFromSlider(end: End, range: BendSliderRange, position: number): number {
  return bendSliderPosition(end, range, position);
}

/** The link that adds a maker's two-point adjustment (D-05). */
export function addSecondChangeLabel(end: End): string {
  return `+ Add a second ${END_WORD[end]} change`;
}

/** A second change's Remove link. */
export const REMOVE_CHANGE_LABEL = "Remove";

/** Clears every change (D-05). */
export const NATURAL_ROCKER_LABEL = "↺ Natural rocker";

/** The one line under the rows. */
export const CUSTOM_ROCKER_FIT_LINE = "The fit never changes — bending a blank leaves its thickness and width alone.";

/**
 * The drawing's key (D-07), in parts so the two colour words can take their colours: `tone` 1 is the
 * first change's colour, 2 the second's, absent the plain ink.
 */
export const OVERLAY_KEY: readonly { text: string; tone?: 1 | 2 }[] = [
  { text: "Natural dashed · " },
  { text: "the first change red", tone: 1 },
  { text: " · " },
  { text: "the second change blue", tone: 2 },
  { text: ", on top of the first" },
];

/** The Show my board switch's name. */
export const SHOW_BOARD_LABEL = "Show my board";

/**
 * The heading over the popup's drawing, saying whose figures it carries (fast task 171, the founder,
 * 2026-10-17: "give that template a header … to make it clear"). Quick 261017-ojc (D-04): the drawing
 * is one picture of the blank in both states, so the heading always names the blank and adds the
 * board when it is drawn inside it — "&", not a dot (the founder's words).
 */
export function drawingHeading(showBoard: boolean): string {
  return showBoard ? "Blank Dimensions & Your Board" : "Blank Dimensions";
}

// ---------------------------------------------------------------------------------------------
// The one drawing (quick 261017-ojc, 2026-10-17)
// ---------------------------------------------------------------------------------------------

/**
 * What each line on the drawing says it is (D-02, D-03, P-5), in the chip's small type: under the
 * foam the catalogue's printed rocker (NAT), the rocker as ordered (CUSTOM — the DATASHEET's Custom
 * Rocker row) and the board's own (BOARD); above it, with the board shown, the blank's thickness and
 * the board's (BLANK, BOARD).
 */
export const FIGURE_TAGS = { nat: "NAT", custom: "CUSTOM", board: "BOARD", blank: "BLANK" } as const;

/** The drawing's two titles — the page viewer's own words (P-7): Thickness over the cards, Rocker
 * under the stacks. */
export const BLANK_VIEW_TITLES = { thickness: "Thickness", rocker: "Rocker" } as const;

/** The phone's second icon (D-07): it clears the figures so the foam fills the drawing. */
export const DIMENSIONS_LABEL = "Dimensions";

/**
 * The drawing's accessible name: the blank with its rocker, what the figures are, and — with Show my
 * board on — that the board is drawn inside it. The maker and name reach the page only as this plain
 * attribute (T-ojc-01). A picked plug rocker is named here too, through the one naming helper
 * (Phase 22 D-12).
 */
export function blankViewName(
  copy: BlankIdentity,
  spec: BlankRockerSpec | null | undefined,
  showBoard: boolean,
): string {
  const blank = `Side view of the ${blankDisplayName(copy, spec, { vendor: true })} blank, with its thickness above it and its rocker under it at its five stations`;
  return showBoard ? `${blank}, and your board drawn inside it with its own thickness and rocker` : blank;
}

/** The footer's words (D-09). */
export const FOOTER_WORDS = {
  cancel: "Cancel",
  saveNew: "Use and save as a new blank",
  editCurrent: "Use and edit current blank",
  useNatural: "Use the natural rocker",
} as const;

/**
 * The Customize Rocker popup's note on a board picked on a plug rocker (Phase 22, D-10, UI-SPEC §F; the
 * founder approved the words 2026-12-14): the bend starts from the Natural, and the plug is set aside.
 */
export function plugSetAsideNote(name: string): string {
  return bendSetAsideNote(null, name);
}

/**
 * The same note, naming what is bent (Phase 22, the founder 2026-12-14: "Bend the first-listed plug,
 * worded truthfully"): `null` is the blank's Natural rocker; a name is the first-listed file of a blank
 * whose maker sent no Natural (D-18), e.g. `Bends the R-64 Rocker. MO6 is set aside.`
 */
export function bendSetAsideNote(bent: string | null, setAside: string): string {
  return bent === null ? `Bends the Natural rocker. ${setAside} is set aside.` : `Bends the ${bent}. ${setAside} is set aside.`;
}

/**
 * The note when the rocker being bent is the maker's own standard (quick 261218-gxm; the founder's ruling
 * of 2026-12-18, "these new defaults act as the new natural for these blanks"): `Bends HG9, Arctic Foam's
 * standard rocker. Natural is set aside.`
 */
export function makerStandardSetAsideNote(bent: string, maker: string, setAside: string): string {
  return `Bends ${bent}, ${maker}'s standard rocker. ${setAside} is set aside.`;
}

/**
 * The one note the popup shows over its rows when an Apply would set the board's rocker aside, chosen by
 * what is bent (quick 261218-gxm): the Natural (`Bends the Natural rocker. R-Fish is set aside.`); the
 * maker's own standard rocker, named as such (`Bends HG9, Arctic Foam's standard rocker. Natural is set
 * aside.`); or, on a blank with no Natural file the maker named no standard for, its first-listed file
 * (D-22, `Bends the HG9. MO6 is set aside.`).
 */
export function setAsideNoteFor(bent: BlankIdentity, setAside: string): string {
  if (bent.rockerName === undefined) return bendSetAsideNote(null, setAside);
  if (isMakerStandardRocker(bent)) return makerStandardSetAsideNote(bent.rockerName, bent.vendor, setAside);
  return bendSetAsideNote(bent.rockerName, setAside);
}

/**
 * What the board sits on now, as the note names it when it is set aside (quick 261218-gxm): its rocker —
 * `Natural`, `COLE66` — and, when it already carries a bend, that bend too: `Natural -1/4"N18"`.
 */
export function setAsideRockerText(copy: BlankIdentity, spec?: BlankRockerSpec | null): string {
  const rocker = copy.rockerName ?? "Natural";
  const note = formatRockerNote(spec);
  return note === "" ? rocker : `${rocker} ${note}`;
}

/**
 * The link that clears every change, naming the rocker it goes back to: `↺ Natural rocker`, or on a
 * blank with no Natural file the first-listed file being bent, e.g. `↺ R-64 Rocker`.
 */
export function resetRockerLabel(bent: string | null): string {
  return bent === null ? NATURAL_ROCKER_LABEL : `↺ ${bent}`;
}

/**
 * The footer button that puts the board on the unbent rocker: `Use the natural rocker`, or on a blank
 * with no Natural file the first-listed file being bent, e.g. `Use R-64 Rocker` (the founder, 2026-12-18: "Use HG9").
 */
export function bentRockerUseLabel(bent: string | null): string {
  return bent === null ? FOOTER_WORDS.useNatural : `Use ${bent}`;
}

/** A Rocker slider's accessible name: `Nose rocker change`, `Second tail rocker change`. */
export function rockerSliderName(end: End, index: number): string {
  return index === 0 ? `${END_TITLE[end]} rocker change` : `Second ${END_WORD[end]} rocker change`;
}

/** A Bend starts slider's accessible name: `Nose bend starts`, `Second tail bend starts`. */
export function bendSliderName(end: End, index: number): string {
  return index === 0 ? `${END_TITLE[end]} bend starts` : `Second ${END_WORD[end]} bend starts`;
}

/** The DATASHEET's custom-blank rows (D-03): the catalogue's printed figures, then as ordered. */
export function naturalRockerRowLabel(system: UnitsSystem): string {
  return `Natural Rocker${columnUnitSuffix("mark", system)}`;
}

export function customRockerRowLabel(system: UnitsSystem): string {
  return `Custom Rocker${columnUnitSuffix("mark", system)}`;
}

/** The DATASHEET's footnote under a custom blank (D-03). */
export function customRockerFootnote(note: string): string {
  return `Natural Rocker is the catalog page's. Custom Rocker is the blank as ordered (${note}) — check it on the foam.`;
}
