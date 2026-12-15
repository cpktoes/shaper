/**
 * Units boundary.
 *
 * Millimetres are the only unit the geometry math (lib/geometry/board.ts,
 * lib/geometry/outline.ts, and everything built on top of them) ever sees.
 * Inches, feet-and-inches, and litres exist solely at this boundary: control
 * values coming from the UI are converted to millimetres here before they
 * enter design state, and millimetre values are converted back to inches
 * only when rendering a label. No other module should perform an inch/mm
 * conversion — route it through this file instead.
 */

/** Millimetres — the internal unit for every length/width/depth in the design state. */
export type Mm = number & { readonly __brand: "Mm" };
/** Degrees — angles (nose angle, tail angle, rocker angles, etc). */
export type Degrees = number & { readonly __brand: "Degrees" };
/** Litres — volume, computed from cubic millimetres. */
export type Litres = number & { readonly __brand: "Litres" };

export const mm = (value: number): Mm => value as Mm;
export const degrees = (value: number): Degrees => value as Degrees;
export const litres = (value: number): Litres => value as Litres;

export const MM_PER_INCH = 25.4;

export function mmToInches(value: Mm): number {
  return value / MM_PER_INCH;
}

export function inchesToMm(value: number): Mm {
  return mm(value * MM_PER_INCH);
}

/** Twelve inches to the foot. */
export const INCHES_PER_FOOT = 12;

/**
 * A length in feet, as a plain number (a 9'0" board is 9). Used where a rule is written in feet: the 3D board's
 * single fin is as deep, in inches, as the board is long in feet (Phase 16, D-22). It is a units conversion, so it
 * lives here with the others.
 */
export function mmToFeet(value: Mm): number {
  return mmToInches(value) / INCHES_PER_FOOT;
}

export function cubicMmToLitres(volumeMm3: number): Litres {
  return litres(volumeMm3 / 1_000_000);
}

/** Decilitres in a litre — Shape3D writes a board's `Volume` in decilitres (Phase 22). */
const DECILITRES_PER_LITRE = 10;

/**
 * Litres from decilitres (Phase 22, D-06). A maker's Shape3D file states its blank's volume in
 * decilitres — `560.304` is a 56.03-litre blank — and the generator reads it through here, once, so
 * the one decilitre factor in the app lives beside the other conversions. Unrounded: the caller
 * rounds for what it writes.
 */
export function decilitresToLitres(value: number): Litres {
  return litres(value / DECILITRES_PER_LITRE);
}

/**
 * A volume as a shaper reads it: litres to one decimal, then ` L` — `29.5 L` — the same in both
 * systems (CLAUDE.md Rule 2: litres read the same in Imperial and Metric). The Community Board
 * Shop's cards read through it (Phase 21); the same string `formatSummaryLine` builds inline.
 */
export function formatLitres(value: Litres | number): string {
  return `${value.toFixed(1)} L`;
}

/**
 * The app's two measuring systems. Imperial is one variant of this type, not the app's
 * privileged default — every display site that reads a design value takes a `UnitsSystem`
 * argument rather than defaulting to inches with a metric branch bolted alongside (v1.1
 * kickoff: adopt "chosen units system" as the primary noun before ~300 Phase 6 call sites are
 * written against it, so none of them inherit an Imperial-favoring asymmetry).
 */
export type UnitsSystem = "imperial" | "metric";

/** Every registered system, in menu order. Iterate this — never name the two systems by hand —
 * so a future system addition (or a silently dropped branch) fails a test instead of falling
 * back to Imperial. See `lib/geometry/summary-line.test.ts`'s invariant test. */
export const UNITS_SYSTEMS: readonly UnitsSystem[] = ["imperial", "metric"];

export const MM_PER_CM = 10;

export function mmToCentimetres(value: Mm): number {
  return value / MM_PER_CM;
}

export function centimetresToMm(value: number): Mm {
  return mm(value * MM_PER_CM);
}

/**
 * Formats a millimetre value as a bare centimetre number with exactly one decimal place —
 * `"188.0"`, never `"188"` and never with a unit suffix. A tenth of a centimetre is one
 * millimetre, which is what a metric tape measure actually reads, and the trailing zero is
 * kept deliberately (D-01): the unit itself is composed once, at the end of a whole dims line,
 * by the caller (`lib/geometry/summary-line.ts`), not by this function.
 *
 * Applies the same signed epsilon nudge (`1e-9`, negated for negative values) that
 * `formatInchesFraction` documents, before `toFixed(1)`: a value that round-tripped through
 * inches (or picked up float noise any other way) can land a few ULPs on the wrong side of a
 * tenths-of-a-centimetre rounding boundary, and the nudge pushes it back onto the correct side
 * without changing any genuinely different value's rounding.
 */
export function formatCentimetres(value: Mm): string {
  const cm = mmToCentimetres(value);
  const nudge = cm < 0 ? -1e-9 : 1e-9;
  const rounded = Math.round((cm + nudge) * 10) / 10;
  return rounded.toFixed(1);
}

/**
 * Formats a millimetre value as a bare whole-millimetre number — `"67"`, never `"67.0"` and never
 * with a unit suffix. This is D-02's **marks** family: rail band marks, rocker heights and the
 * five foil station thicknesses — the numbers a shaper measures with a rule against the board
 * rather than reads off as a size. `formatCentimetres` is the **dims** family (a board's length,
 * widths and headline thickness, the numbers a shaper quotes as a size); which family a value
 * belongs to is decided by what the number *is*, not by which screen it appears on — a foil's
 * centre thickness reads `6.7` on a card's dimensions line and `67` in the ROCKER datasheet
 * column, and both are correct for what they show.
 *
 * Applies the same signed epsilon nudge (`1e-9`, negated for negative values) that
 * `formatInchesFraction` and `formatCentimetres` document, before rounding: a value that
 * round-tripped through inches (or picked up float noise any other way) can land a few ULPs on
 * the wrong side of a whole-millimetre boundary, and the nudge pushes it back onto the correct
 * side — and, just as importantly, keeps this formatter's tie-break in agreement with
 * `formatCentimetres`'s, so the two never disagree about which way the same value rounds.
 */
export function formatWholeMm(value: Mm): string {
  const nudge = value < 0 ? -1e-9 : 1e-9;
  const rounded = Math.round(value + nudge);
  return String(rounded);
}

/**
 * Formats a millimetre value as a bare millimetre number with exactly one decimal place —
 * `"50.8"`, never `"51"` and never with a unit suffix. This is the app's one millimetre value that
 * carries a decimal, and it exists for exactly one reason: the printed template's scale-check
 * square is a calibration reference, not a shaping mark, so its caption has to agree with what is
 * actually drawn rather than follow the whole-millimetre house rule `formatWholeMm` applies to
 * every other mark. Rounding `50.8` to a whole `51` would put the printed caption 0.2mm out from
 * the square a shaper is measuring against — the one place that 0.2mm of "tidiness" would defeat
 * the square's entire purpose.
 *
 * Applies the same signed epsilon nudge (`1e-9`, negated for negative values) that
 * `formatCentimetres` and `formatWholeMm` both document, before `toFixed(1)`, so this formatter's
 * tie-break agrees with theirs: a value that round-tripped through inches (or picked up float
 * noise any other way) can land a few ULPs on the wrong side of a tenths-of-a-millimetre rounding
 * boundary, and the nudge pushes it back onto the correct side.
 */
export function formatTenthMm(value: Mm): string {
  const nudge = value < 0 ? -1e-9 : 1e-9;
  const rounded = Math.round((value + nudge) * 10) / 10;
  return rounded.toFixed(1);
}

/**
 * Snaps a millimetre value to the nearest whole millimetre — the metric counterpart of
 * `roundToSixteenthInch`. A snap on the model, not a display nicety: this is what Phase 6's
 * sliders step by when reading in Metric, so the stored value and the label always agree without
 * either one silently drifting a fraction of a millimetre from the other. Uses the same signed
 * epsilon nudge as `formatWholeMm`, so `formatWholeMm(roundToWholeMm(v))` always equals
 * `formatWholeMm(v)` — snapping first never changes what a shaper reads.
 */
export function roundToWholeMm(value: Mm): Mm {
  const nudge = value < 0 ? -1e-9 : 1e-9;
  return mm(Math.round(value + nudge));
}

/**
 * Snaps a millimetre value to the nearest tenth of a millimetre: the Metric step of a BOTTOM depth (quick 261116-tqs, D-09, the
 * founder, 2026-11-16: "1/64" (or .1mm) for depth"), the one family of mark finer than the whole-millimetre house rule. Uses the
 * same signed epsilon nudge as `roundToWholeMm` and `formatTenthMm`, so `formatTenthMm(roundToTenthMm(v))` always equals
 * `formatTenthMm(v)`.
 */
export function roundToTenthMm(value: Mm): Mm {
  const nudge = value < 0 ? -1e-9 : 1e-9;
  return mm(Math.round((value + nudge) * 10) / 10);
}

/**
 * Which family a design number belongs to (D-01, extending Phase 5 D-02): **dims** — a board's
 * length, widths and headline thickness, the numbers a shaper quotes as a size — read in
 * centimetres to one decimal; **marks** — rail band marks, rocker heights, the five foil station
 * thicknesses, the small stuff a shaper reads off with a rule against the board — read in whole
 * millimetres. This lives here beside `UnitsSystem` because which family a number belongs to is a
 * fact about the number itself, not about how `lib/geometry/measure-display.ts` happens to print
 * it (`lib/geometry/fins.ts` tags a placement row with it directly, without depending on the
 * display module).
 */
export type MeasureFamily = "dim" | "mark";

/** A metric slider's millimetre-domain bounds and step — `metricSliderRange`'s return shape. */
export interface MetricSliderRange {
  min: number;
  max: number;
  step: number;
}

/**
 * Derives a metric slider's millimetre-domain bounds from the app's existing inch-domain range
 * (D-05, D-06). A metric slider runs entirely in the millimetre domain with an integer step — 10mm
 * for board length, 1mm for everything else — so a drag can only land on a whole millimetre and
 * the stored number and its on-screen label can never disagree; the centimetre reading is the
 * label's job (`formatCentimetres`), not the track's.
 *
 * The inch minimum is converted to millimetres and rounded UP onto the `stepMm` grid; the inch
 * maximum is converted and rounded DOWN. Both ends round INWARD, never outward, because nothing a
 * metric shaper sets should ever be able to sit outside Imperial's own range — if it did, a later
 * imperial drag or typed clamp could silently move a board a metric shaper never touched (D-07,
 * UNIT-05). Rounding inward is what guarantees that can never happen.
 *
 * A signed `1e-9` nudge is applied against the rounding direction before `Math.ceil` / `Math.floor`
 * — subtracted before ceiling the minimum, added before flooring the maximum — the same idiom
 * `formatInchesFraction`, `formatCentimetres` and `formatWholeMm` already document. Without it, a
 * bound that is mathematically exactly on the grid can still land a few ULPs on the wrong side of
 * it in IEEE double arithmetic: `25 * 25.4` computes to `634.99999999999996`, not `635`, and
 * without the nudge the widepoint width slider's Metric maximum would silently stop at 634mm
 * instead of the 635mm a shaper's inch range actually allows.
 */
export function metricSliderRange(
  rangeIn: { min: number; max: number },
  stepMm: number,
): MetricSliderRange {
  const minMm = rangeIn.min * MM_PER_INCH;
  const maxMm = rangeIn.max * MM_PER_INCH;
  const rawMin = Math.ceil((minMm - 1e-9) / stepMm) * stepMm;
  const rawMax = Math.floor((maxMm + 1e-9) / stepMm) * stepMm;
  // A zero bound can come back as -0 (Math.ceil(-1e-9) is -0), which is === 0 but prints and
  // JSON-serialises as "-0" — normalise it to a plain positive zero rather than let a slider's
  // minimum silently carry a sign nobody meant.
  const min = rawMin === 0 ? 0 : rawMin;
  const max = rawMax === 0 ? 0 : rawMax;
  return { min, max, step: stepMm };
}

/**
 * Parses a free-form metric length string into millimetres (D-04). A bare number is read as
 * `fieldUnit` — a centimetre field reads `"51.4"` as 51.4cm, a millimetre field reads `"67"` as
 * 67mm — and an explicit `cm` or `mm` suffix (either case, with or without a preceding space)
 * overrides the field's own unit, so `"514 mm"` typed into a centimetre field still works.
 *
 * Returns `null` — never throws — for empty or whitespace-only input, for a suffix with no
 * number, and for anything that does not match cleanly: a comma decimal separator (`"51,4"`) and
 * an imperial fraction (`"5 1/2"`) are both rejected rather than guessed at, because guessing
 * either would silently produce a wrong number a shaper might cut to (T-05-15). This mirrors
 * `parseImperial`'s return-null-never-throw contract exactly, because the typed field's commit
 * path reverts to the last good value on `null`.
 */
export function parseMetric(input: string, fieldUnit: "cm" | "mm"): Mm | null {
  if (input == null) return null;
  const trimmed = input.trim();
  if (trimmed.length === 0) return null;

  const match = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*(cm|mm)?$/i);
  if (!match) return null;

  const [, numStr, unitSuffix] = match;
  const value = parseFloat(numStr);
  const unit = unitSuffix ? (unitSuffix.toLowerCase() as "cm" | "mm") : fieldUnit;
  return unit === "cm" ? centimetresToMm(value) : mm(value);
}

/**
 * Converts a design area from square millimetres to square inches — the only other place besides
 * `mmToInches` that turns `MM_PER_INCH` into a real device number, so the Overview Sheet's printed
 * "Template Area" can never drift from VOLUME's: both are `outlinePlanArea` in
 * `lib/geometry/outline.ts`, the outline as TEMPLATE draws it, tail cut included (quick 261103-gcm)
 * (CLAUDE.md Rule 2: never reach for 25.4 anywhere else).
 */
export function squareMmToSquareInches(areaMm2: number): number {
  return areaMm2 / (MM_PER_INCH * MM_PER_INCH);
}

/**
 * Converts a design area from square millimetres to square centimetres — the Metric sibling of
 * `squareMmToSquareInches`, and the only place the volume card's area line (D-04) converts, so it
 * can never drift from the same `area` field `lib/geometry/outline.ts` computes for everything
 * else (CLAUDE.md Rule 2: never reach for 10 anywhere else).
 */
export function squareMmToSquareCentimetres(areaMm2: number): number {
  return areaMm2 / (MM_PER_CM * MM_PER_CM);
}

/**
 * Converts a design volume from cubic millimetres to cubic centimetres — the volume card's
 * supporting-line conversion (D-04), landing beside `squareMmToSquareCentimetres` rather than as a
 * component-level `/ 1000`.
 */
export function cubicMmToCubicCentimetres(volumeMm3: number): number {
  return volumeMm3 / (MM_PER_CM * MM_PER_CM * MM_PER_CM);
}

/**
 * Converts a design volume from cubic inches to cubic millimetres — the volume estimator's own
 * inch-domain core (`lib/geometry/volume.ts`) reports `volumeCubicInches`, and this is the one
 * place that number crosses back into millimetres before `cubicMmToCubicCentimetres` takes it the
 * rest of the way to a metric supporting line, so neither factor is restated at the call site.
 */
export function cubicInchesToCubicMm(volumeIn3: number): number {
  return volumeIn3 * (MM_PER_INCH * MM_PER_INCH * MM_PER_INCH);
}

/**
 * Formats a millimetre value as an imperial fraction string, e.g. `18 1/2"`.
 * Ported from the prototype's `toFrac` (reference/project/Template.dc.html
 * lines 309-320): round to the nearest 1/denominator, split whole and
 * fractional parts, carry when the fraction rounds up to a full inch, and
 * reduce the fraction by repeatedly halving numerator and denominator.
 */
export function formatInchesFraction(
  value: Mm,
  denominator: 8 | 16 | 32 | 64 = 16,
): string {
  const inches = mmToInches(value);
  const sign = inches < 0 ? "-" : "";
  // Nudge away from zero by a tiny epsilon before rounding: a value that started life as an
  // exact N.5 sixteenth (e.g. an inch measurement round-tripped once through Mm) can land a few
  // floating-point ULPs on the wrong side of that boundary purely from the unit conversion, which
  // would otherwise flip Math.round's tie-break to the wrong sixteenth. 1e-9 is far larger than
  // that round-trip noise and far smaller than half of the coarsest supported denominator's unit
  // (1/16 at denominator=8), so it never changes a genuinely different value's rounding.
  const nudge = inches < 0 ? -1e-9 : 1e-9;
  const rounded = Math.abs(Math.round(inches * denominator + nudge) / denominator);
  let whole = Math.floor(rounded + 1e-9);
  let fracUnits = Math.round((rounded - whole) * denominator);
  if (fracUnits === denominator) {
    whole += 1;
    fracUnits = 0;
  }
  if (fracUnits === 0) {
    return `${sign}${whole}"`;
  }
  let num = fracUnits;
  let den = denominator;
  while (num % 2 === 0) {
    num /= 2;
    den /= 2;
  }
  return `${sign}${whole > 0 ? whole + " " : ""}${num}/${den}"`;
}

/**
 * Formats a millimetre value as a signed inch fraction — `+2 1/4"`, `-1 1/2"`, `0"`.
 *
 * For measurements taken *from* a datum rather than *of* something, where the direction is half
 * the meaning: the widepoint offset is the only one today (positive toward the nose, negative
 * toward the tail), read on both the outline editor's Offset slider and the order form's
 * dimensions row. `formatInchesFraction` alone cannot express it — it prints a leading `-` but
 * never a leading `+`, so a nose-side offset and a measurement of the same size look identical.
 *
 * Zero prints unsigned: a widepoint dead on centre has no direction to report.
 */
export function formatSignedInchesFraction(
  value: Mm,
  denominator: 8 | 16 | 32 | 64 = 16,
): string {
  // The sign is decided by what was PRINTED, not by the raw value. `formatInchesFraction` takes
  // its own sign from the input before rounding, so a value a hair below zero comes back as
  // `-0"` — normalised to `0"` here rather than in that function, whose output is pinned by
  // golden tests across the rail/fin/volume screens.
  const formatted = formatInchesFraction(value, denominator);
  if (formatted === '-0"' || formatted === '0"') return '0"';
  return formatted.startsWith("-") ? formatted : `+${formatted}`;
}

/**
 * A size this close to nothing IS nothing: the same `1e-9` the formatters above nudge by, so float
 * noise left over from a subtraction never reads as "something there".
 */
const NOTHING_THERE: Mm = mm(1e-9);

/**
 * `formatInchesFraction` for a size that must never read as nothing when something is there (the
 * founder, 2026-11-10: "say <1/16 if it's not actually 0"): a size above nothing that would round
 * to `0"` reads `<1/16"` instead — less than the smallest step an inch tape is read to. Everything
 * else, an actual zero included, prints exactly as `formatInchesFraction` prints it.
 *
 * The switch is decided by what WOULD be printed, not by a second copy of the rounding, so the two
 * can never disagree about a value on the boundary: half a step (1/32") and up reads `1/16"`, as it
 * always has. For sizes — a depth, a lift — not for signed offsets: a negative value is left to
 * `formatInchesFraction`.
 */
export function formatInchesFractionOrLess(value: Mm): string {
  const printed = formatInchesFraction(value);
  return value > NOTHING_THERE && printed === '0"' ? '<1/16"' : printed;
}

/**
 * `formatInchesFractionOrLess` at the 1/64" a BOTTOM depth reads to (quick 261116-tqs, D-09, the founder, 2026-11-16: "1/64" (or .1mm)
 * for depth"): the nearest 1/64" as a reduced fraction (`3/64"`, `1/8"`, `1 1/32"`), and a size above nothing that would round to
 * `0"` reads `<1/64"`. A depth that sits on a 1/16" step reads exactly as `formatInchesFractionOrLess` reads it. For sizes, not
 * signed offsets.
 */
export function formatInchesFractionOrLessFine(value: Mm): string {
  const printed = formatInchesFraction(value, 64);
  return value > NOTHING_THERE && printed === '0"' ? '<1/64"' : printed;
}

/**
 * The Metric counterpart of `formatInchesFractionOrLessFine`: a depth to a tenth of a millimetre, bare like `formatTenthMm`
 * (the caller adds `mm` where the value carries its own unit), and a size above nothing that would round to `0.0` reads `<0.1`.
 * An actual zero still reads `0.0`.
 */
export function formatTenthMmOrLess(value: Mm): string {
  const printed = formatTenthMm(value);
  return value > NOTHING_THERE && printed === "0.0" ? "<0.1" : printed;
}

/**
 * The Metric counterpart of `formatInchesFractionOrLess`: a size above nothing that would round to
 * a whole `0` reads `<1` — less than the one millimetre a metric tape is read to, bare like
 * `formatWholeMm` (the caller adds `mm` where the value carries its own unit). Half a millimetre
 * and up reads `1`, as it always has; an actual zero still reads `0`.
 */
export function formatWholeMmOrLess(value: Mm): string {
  const printed = formatWholeMm(value);
  return value > NOTHING_THERE && printed === "0" ? "<1" : printed;
}

/**
 * `formatInchesFraction` for a GAP — how far one thing misses another — rounded UP to the next sixteenth, never to the
 * nearest (the founder, 2026-11-14, quick 261114-vyl: the board-file preview's how-close figures "round up", so a shaper is
 * never told a fit is exact when it is not). A 2.07 mm miss reads `1/8"` (it is over a sixteenth), where the nearest
 * sixteenth would have read `1/16"`; a 0.3 mm miss reads `1/16"`. A gap within the same `1e-9` the other formatters nudge
 * by of a sixteenth is that sixteenth, so a measured `1/16"` never climbs to `1/8"` on float noise, and nothing at all
 * (`NOTHING_THERE` or less) reads `0"`. For gaps, which have no sign: a negative value is read as its size.
 */
export function formatInchesFractionUp(value: Mm): string {
  const size = Math.abs(value);
  if (size <= NOTHING_THERE) return formatInchesFraction(mm(0));
  const sixteenths = Math.ceil(mmToInches(mm(size)) * 16 - 1e-9);
  return formatInchesFraction(inchesToMm(sixteenths / 16));
}

/**
 * The Metric counterpart of `formatInchesFractionUp`: a gap rounded UP to the next whole millimetre, bare like
 * `formatWholeMm` (the caller adds `mm`). A 2.07 mm miss reads `3`, a 0.3 mm one `1`; a gap within `1e-9` of a whole
 * millimetre is that millimetre, and nothing at all reads `0`.
 */
export function formatWholeMmUp(value: Mm): string {
  const size = Math.abs(value);
  if (size <= NOTHING_THERE) return "0";
  return `${Math.ceil(size - 1e-9)}`;
}

/**
 * Snaps a millimetre value to the nearest 1/16 inch. Ported from the prototype's `round16`
 * (reference/project/Rails.dc.html line 652: `Math.round(x * 16) / 16`), applied here in the
 * inch domain then converted back to Mm. This is not a display nicety — it's the taper clamp
 * the rail-band calculator applies to Deck Profile's tapered rail thickness before that value
 * ever reaches a shaper's slider label, so it belongs on the model, not the formatter.
 */
export function roundToSixteenthInch(value: Mm): Mm {
  const inches = mmToInches(value);
  return inchesToMm(Math.round(inches * 16) / 16);
}

/**
 * The whole feet and whole inches a Board Length's two pickers show (TEMPLATE, FINS and VOLUME) —
 * rounded to the nearest whole inch FIRST, then split, so the inches are always 0–11. Splitting
 * first and rounding the inches afterwards printed an 8'0" board as `7'12"` (fast task, 2026-10-17,
 * the founder: "I just built a 8'0" board and the slider value says that, but the drop down selector
 * says 7'12"") — an 8'0" board comes back from millimetres as 95.99999...", whose feet floor to 7 and
 * whose leftover 11.99999" rounds to 12. The same rule `formatFeetInches` follows for its sixteenths.
 */
export function wholeFeetAndInches(value: Mm): { feet: number; inches: number } {
  const totalInches = Math.round(mmToInches(value));
  const feet = Math.floor(totalInches / 12);
  return { feet, inches: totalInches - feet * 12 };
}

/**
 * The whole feet a length range (in inches) spans, for a Board Length feet box: 48" to 144" is 4' to
 * 12'. A range that does not start or end on a whole foot lists only the feet that fit inside it.
 */
export function wholeFeetWithin(rangeIn: { min: number; max: number }): number[] {
  const first = Math.ceil(rangeIn.min / 12);
  const last = Math.floor(rangeIn.max / 12);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
}

/** A whole number of feet as a Board Length picker shows it, `6'`. The pickers are Imperial-only. */
export function formatWholeFeet(feet: number): string {
  return `${feet}'`;
}

/** A whole number of inches as a Board Length picker shows it, `0"`. The pickers are Imperial-only. */
export function formatWholeInches(inches: number): string {
  return `${inches}"`;
}

/**
 * Formats a millimetre value as feet-and-inches, e.g. `6'0"`. Rounds the
 * inch value to the nearest 1/16 FIRST, then splits feet/inches — this is
 * what prevents float drift from the millimetre round-trip (1828.8mm)
 * printing as `5'11 15/16"` instead of `6'0"`.
 *
 * The inch figure is always written, even when it is zero: a length a fraction over a whole foot
 * reads `8'0 1/8"` — eight foot and an eighth, the way a shaper writes it — never `8'1/8"`, which
 * puts the fraction where the inches go and reads like a misprint. A whole number of feet stays
 * `8'0"`, exactly as before (quick 261002-f8e, the founder's call; first seen on the ROCKER blank
 * list, where the US Blanks 8'0"H read `8'1/8"`). `formatInchesFraction` itself is untouched — a
 * bare `1/8"` is the right reading for a mark standing on its own.
 */
export function formatFeetInches(value: Mm): string {
  const inches = mmToInches(value);
  const roundedInches = Math.round(inches * 16) / 16;
  const feet = Math.floor((roundedInches + 1e-9) / 12);
  const remainderInches = roundedInches - feet * 12;
  // Under an inch but not zero: the fraction would otherwise stand where the inches go, so it
  // carries the zero a shaper writes. `remainderInches` is an exact sixteenth (both terms are),
  // so this comparison is exact too.
  const zeroInches = remainderInches > 0 && remainderInches < 1 ? "0 " : "";
  return `${feet}'${zeroInches}${formatInchesFraction(inchesToMm(remainderInches))}`;
}

/**
 * Parses a free-form imperial length string into millimetres. Accepts:
 * - an optional feet part (`6'`);
 * - an inch part that is a whole or decimal number (`19`, `18.5`), a whole
 *   number then at least one space then a fraction (`19 1/2`, `2 11/16`), or a
 *   fraction on its own with any numerator (`1/2`, `11/16` — eleven
 *   sixteenths, never 1 1/16);
 * - an optional trailing double-quote.
 * A minus may lead the whole number (`-2 11/16`) or a fraction on its own
 * (`-11/16`), but not a fraction that follows a whole number (`2 -11/16`).
 * Returns null for empty/whitespace-only or unreadable input.
 */
export function parseImperial(input: string): Mm | null {
  if (input == null) return null;
  const trimmed = input.trim();
  if (trimmed.length === 0) return null;

  let rest = trimmed;
  let feet = 0;
  let hasFeet = false;

  const feetMatch = rest.match(/^(-?\d+(?:\.\d+)?)\s*'/);
  if (feetMatch) {
    feet = parseFloat(feetMatch[1]);
    hasFeet = true;
    rest = rest.slice(feetMatch[0].length).trim();
  }

  if (rest.endsWith('"')) {
    rest = rest.slice(0, -1).trim();
  }

  let inchesValue = 0;
  let hasInches = false;

  if (rest.length > 0) {
    // Whitespace must separate a whole number from a fraction, so a fraction
    // standing alone is read whole, whatever its numerator: `11/16` is eleven
    // sixteenths, not 1 + 1/16. The inch part is exactly one of two shapes.
    const wholeThenFraction = rest.match(
      /^(-?\d+(?:\.\d+)?)(?:\s+(\d+)\s*\/\s*(\d+))?$/,
    );
    const bareFraction = wholeThenFraction
      ? null
      : rest.match(/^(-?)(\d+)\s*\/\s*(\d+)$/);
    if (!wholeThenFraction && !bareFraction) return null;

    let whole = 0;
    let isNegative = false;
    let numStr: string | undefined;
    let denStr: string | undefined;
    if (wholeThenFraction) {
      const wholeStr = wholeThenFraction[1];
      whole = parseFloat(wholeStr);
      isNegative = whole < 0 || wholeStr.startsWith("-");
      numStr = wholeThenFraction[2];
      denStr = wholeThenFraction[3];
    } else if (bareFraction) {
      isNegative = bareFraction[1] === "-";
      numStr = bareFraction[2];
      denStr = bareFraction[3];
    }

    let frac = 0;
    if (numStr !== undefined && denStr !== undefined) {
      const den = parseInt(denStr, 10);
      if (den === 0) return null;
      frac = parseInt(numStr, 10) / den;
    }
    inchesValue = isNegative ? whole - frac : whole + frac;
    hasInches = true;
  }

  if (!hasFeet && !hasInches) return null;

  const total = feet * 12 + inchesValue;
  return inchesToMm(total);
}
