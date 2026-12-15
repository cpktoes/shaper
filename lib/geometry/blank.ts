/**
 * Foam blank types (Phase 11) — the shapes a vendor's catalogue blank and a board's chosen blank
 * take everywhere in the app — plus the one out-of-the-box cut a board is made with (Phase 12).
 * Types and that one constant only: the maths lives in `lib/geometry/blank-fit.ts`, the catalogue
 * reading in `lib/blanks/`.
 *
 * Every length is millimetres (CLAUDE.md Rule 2) — the catalogues print inches, and they are
 * converted once, at the units boundary, when the CSV is read.
 */
import type { BlankRockerSpec } from "./custom-rocker";
import { inchesToMm, type Litres, type Mm } from "./units";

/**
 * One measured station on a blank, exactly as the catalogue printed it. An empty catalogue cell is
 * `null`, never 0: a station missing a value is simply not a knot of that attribute's curve (R10).
 */
export interface BlankStation {
  /** The catalogue's own station label: `T0`, `T12`, `C`, `N12`, `N0`, `N3`, … */
  label: string;
  /** Distance from the blank's tail tip. */
  fromTailMm: Mm;
  /** Bottom rocker height at this station, as printed (before levelling), or null if not printed. */
  rockerMm: Mm | null;
  /** Blank thickness at this station, or null if not printed. */
  thicknessMm: Mm | null;
  /** Full blank width at this station (not half-width), or null if not printed. */
  widthMm: Mm | null;
  /** The catalogue transcriber's note on this row, verbatim, or null when there is none. */
  flag: string | null;
}

/**
 * One knot of a blank's curve read from its maker's Shape3D file (Phase 22, D-05): the distance from
 * the blank's tail tip and the value there, both in millimetres.
 */
export type Knot = [fromTailMm: number, valueMm: number];

/**
 * A file-backed blank's three curves (Phase 22, D-05, D-16): the maker's own curve thinned to the few
 * knots the app's pchip needs to redraw it within 0.05 mm, each list strictly tail to nose. `rocker`
 * is the bottom's height (the low point at 0), `thickness` the deck minus the bottom, `width` the FULL
 * width (not half). Only these knots carry the curve — `stations` stay the six-inch list the
 * DATASHEET, the dots and the cards read.
 */
export interface BlankCurves {
  rocker: Knot[];
  thickness: Knot[];
  width: Knot[];
}

/** The most knots one of a blank's curves may carry. The makers' files thin to at most about 110 knots a curve (the width curves most). */
export const BLANK_CURVE_KNOTS_MAX = 200;

/**
 * One of a catalogue blank's plug rockers (Phase 22, D-09, D-20): a whole record of its own — its own
 * bottom, deck and outline, its own length and litres — under the maker's own name for the plug.
 * The blank's default rocker (Natural) is not one of these: it sits in the record's own fields.
 */
export interface BlankRockerOption {
  /** The maker's name for the plug, e.g. `Wake Surf`. */
  name: string;
  lengthMm: Mm;
  volumeLitres: number | null;
  /** The six-inch stations sampled from this plug's own file (D-07). */
  stations: BlankStation[];
  curves: BlankCurves;
}

/** One vendor blank: its identity, provenance and every station in tail-to-nose order. */
export interface BlankRecord {
  /** The vendor as the catalogue names it, e.g. `Marko Foam`. */
  vendor: string;
  /** The blank's catalogue name, e.g. `6'0" M-Regular`. */
  name: string;
  /** The catalogue page slug the rows were read from (provenance). */
  catalogSlug: string;
  /** The page of the catalogue PDF the rows were read from (provenance). */
  pdfPage: number;
  /**
   * The maker's own web page for this blank, written out in full (quick 261114-vwo, the founder's ruling of
   * 2026-11-14): a US Blanks catalogue page, a Marko Foam or Millennium Foam store page, or Arctic Foam's
   * catalogue PDF opened at the blank's page. `null` where the maker has no page for the blank; ABSENT on a
   * board's copy saved before the column existed. Only `lib/blanks/catalog-link.ts` turns it into a link,
   * and only when it starts with that maker's known address.
   */
  catalogUrl?: string | null;
  /** Tip-to-tip length. */
  lengthMm: Mm;
  /** Deck length where the catalogue prints one, else null. */
  deckLengthMm: Mm | null;
  /** Catalogue volume where printed, else null. */
  volumeLitres: Litres | null;
  /**
   * Every station, tail to nose — however many the catalogue printed (5 to 15); on a blank read from
   * its maker's Shape3D file, one every six inches from each tip to the centre (Phase 22, D-07).
   */
  stations: BlankStation[];
  /**
   * The maker's own curves, read from the blank's Shape3D file (Phase 22, D-05, D-16). When present
   * they ARE the blank — `prepareBlank` fits from them, not from the stations — and they supersede the
   * printed figures. Absent on every blank with no file and on every board's copy saved before.
   */
  curves?: BlankCurves;
  /**
   * The plug rocker a board's copy carries (Phase 22, D-12, D-20), e.g. `Wake Surf`. Absent on the
   * default entry (Natural), so every board saved before reads unchanged.
   */
  rockerName?: string;
  /**
   * A catalogue blank's other plug rockers, in the chooser's order after the default (Phase 22, D-09).
   * Catalogue rows only — a board's copy carries the one entry it was picked with.
   */
  rockers?: BlankRockerOption[];
}

/**
 * Where the tip thinning comes off (Phase 12 D-04): `pinDeck` takes it off the bottom, so the tip
 * rocker grows (or falls, when the tip needs more foam than the cut leaves — D-16); `bottom` takes
 * it off the deck, so the rocker stays the blank's own.
 */
export type TipStyle = "pinDeck" | "bottom";

/**
 * Which surface a 12" fine-tune moves (Phase 12 D-13), chosen per board independently of the Tip
 * Style: on the `deck` the rocker never moves; on the `bottom` the bottom re-levels on its own low
 * point, so every rocker number can shift.
 */
export type FineTuneSurface = "deck" | "bottom";

/** How a board is cut from its blank (Phase 12): the deck skin, the Tip Style, the fine-tune surface. */
export interface BlankCut {
  /** Foam planed off the blank's deck everywhere (D-01, D-02). */
  deckSkin: Mm;
  tipStyle: TipStyle;
  fineTuneSurface: FineTuneSurface;
}

/**
 * The cut a board has out of the box: a 1/8" deck skin — about one planer pass (Phase 12 D-02) —
 * Pin deck tips (D-04), fine-tunes on the Deck (D-13). A preset opens with exactly this cut rather
 * than the account's default (D-17), and a board carried over from Phase 11 takes its skin from
 * here (D-07/D-14).
 */
export const DEFAULT_BLANK_CUT: BlankCut = {
  deckSkin: inchesToMm(1 / 8),
  tipStyle: "pinDeck",
  fineTuneSurface: "deck",
};

/**
 * A board's chosen blank (D-01): the board carries its blank's rows BY VALUE, so a later catalogue
 * correction can never silently move a saved board, plus where the board sits on it, the two
 * 12" fine-tunes and (Phase 12) how it is cut from the blank.
 */
export interface BoardBlank {
  /** The blank's record exactly as it was when picked. */
  copy: BlankRecord;
  /** Board centre relative to the blank centre, positive toward the nose (D-08). */
  placement: Mm;
  /** Signed fine-tune at the nose 12" station, on the board's fine-tune surface (D-11, D-13). */
  nose12Offset: Mm;
  /** Signed fine-tune at the tail 12" station, on the board's fine-tune surface (D-11, D-13). */
  tail12Offset: Mm;
  /** The board's own deck skin (Phase 12 D-01). */
  deckSkin: Mm;
  /** The board's own Tip Style (Phase 12 D-04). */
  tipStyle: TipStyle;
  /** The board's own fine-tune surface (Phase 12 D-13). */
  fineTuneSurface: FineTuneSurface;
  /**
   * Where the nose's thinning starts, in millimetres in from the nose tip (Phase 14 D-02, D-24).
   * Absent means Automatic. Set only by the Thinning Starts slider and removed by its Automatic
   * button. Not part of `BlankCut`, and not counted by the cut's "all three or none" rule.
   */
  noseThinningStart?: Mm;
  /**
   * Where the tail's thinning starts, in millimetres in from the tail tip (Phase 14 D-02, D-24).
   * Absent means Automatic. Set only by the Thinning Starts slider and removed by its Automatic
   * button. Not part of `BlankCut`, and not counted by the cut's "all three or none" rule.
   */
  tailThinningStart?: Mm;
  /**
   * The blank's rocker as ordered from the maker (quick 261016-mkb, D-01, 2026-10-16) — changes to
   * its natural rocker in US Blanks' notation, millimetres. Absent means the natural rocker, which is
   * every board saved before 2026-10-16. Set only by `setBlankRocker` and by picking a saved blank of
   * the shaper's own; a plain pick of another blank clears it (D-10). Not part of `BlankCut`.
   */
  rocker?: BlankRockerSpec;
}

/**
 * Whether a board carries a Nose or Tail @ 12" tweak (quick 261019-gqo, plan 03, P-18): either stored 12"
 * offset is not exactly zero. The ONE test for "this board carries a tweak" — ROCKER's ↺ Reset Fine-Tune
 * button reads it for whether it has anything to reset, and FOIL's Advanced fold reads it for whether to
 * start open (D-13), so the fold opens by itself exactly when Reset has something to reset.
 */
export function hasFineTune(blank: Pick<BoardBlank, "nose12Offset" | "tail12Offset">): boolean {
  return blank.nose12Offset !== 0 || blank.tail12Offset !== 0;
}

/** The shaper's fit settings (the third account preference, D-09). */
export interface FitSettings {
  /** How much longer than the board a blank must be to be listed. */
  extraLength: Mm;
  /**
   * How deep the shaper's planer cuts in one pass (Phase 12 D-03). Half of the centre floor
   * (D-10): a blank is listed only when its printed centre is at least the target centre plus the
   * board's Deck Skin plus one pass of this depth — room for one deck pass and at least one bottom
   * pass. It replaced Phase 11's Extra Center Thickness.
   */
  planerMaxDepth: Mm;
  /** How much narrower than the blank the board must be at every station (D-05; default 1"). */
  widthMargin: Mm;
}

/**
 * Why a `runsOut` shortfall happened (Phase 13 item 4, FD-4) — classified from values the fit check
 * already holds, no new geometry:
 *
 * - `thinCenter`: the blank is so much thicker than the target centre that the parallel cut leaves
 *   too little foam somewhere. The wording every runs-out had before the other causes existed, and
 *   what a runs-out with no cause at all still reads as.
 * - `fineTune`: a negative 12" fine-tune — typed just now, or carried over from a Phase 11 board —
 *   took that spot under the floor when the board would have had enough foam there without it.
 * - `offBlank`: the station is past the end of the blank, where the blank reads 0 thick.
 * - `tipSetting`: that end's own tip is set under the floor — only an older saved board or a stored
 *   default can hold one now, since no control offers a thinner tip.
 * - `thinningStart` (Phase 14 D-05): a Thinning Starts point set by hand too close to the tip took
 *   that spot under the floor, when the tip setting itself is fine and the board would have had
 *   enough foam there on Automatic. Not a new way to fail — the floor already refused such a board;
 *   this only gives the refusal its true reason.
 */
export type RunsOutCause = "thinCenter" | "fineTune" | "offBlank" | "tipSetting" | "thinningStart";

/**
 * The worst place a board sits on (or pokes out of) its blank. `station` is measured from the
 * board's tail tip; `amount > 0` means it does not fit there by that much, `amount <= 0` is the
 * spare foam at the tightest place.
 *
 * `thin`: the board pokes out through the deck or the bottom, or leaves less than one bottom pass
 * under its centre. `wide`: it is too wide for the blank plus the width margin. `runsOut` (Phase 12
 * D-18): the board itself would be less than the floor thick there. `cause` is set by `fitAt` on
 * every `runsOut` worst (never on `thin` or `wide`) — see `RunsOutCause`.
 */
export interface BlankShortfall {
  kind: "thin" | "wide" | "runsOut";
  station: Mm;
  amount: Mm;
  cause?: RunsOutCause;
}

/** The fit verdict: whether the board fits, and its tightest (or failing) place either way. */
export interface FitResult {
  fits: boolean;
  worst: BlankShortfall;
}
