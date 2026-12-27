/**
 * The board set behind the "foam off once" change (quick 261226-skr, the founder, 2026-12-26): every board whose
 * litres, cross-sections and RAILS figures were written down from the app BEFORE a belly or a vee on Symmetrical (50/50)
 * rails stopped taking the same foam off twice, so that every board the change does not reach can be shown to read
 * exactly as it did, to the last digit.
 *
 * - The 151 boards the app's other records are taken on (`phase16SurfaceBoards`, `phase17ChannelBoards`), under their
 *   own labels.
 * - `sweep|<preset>|<rails>|<bottom>`: the four presets, each under six rail patterns (`SYMMETRICAL_LIFT_RAILS`), each
 *   with a flat bottom, with every cut BOTTOM offers at its own starting numbers, with every vee and belly again 1/2"
 *   deep, with the three nose concaves carrying a 1/4" Rail Roll, and with a belly, a Rolled Vee and a Teardrop together
 *   on no channels, six and eight.
 * - `shape|<preset>|<rails>|<shape>`: a belly on a swallow, a diamond, a pin and a winged tail, with a single tuck, with
 *   a Sharp Bottom Tuck, and with the board's own blend settings stored.
 * - `hand|<board>|<rails>|<bottom>`: hand-set boards with no blank: the Longboard 1/2" and 3/4" thick all over (thin
 *   enough that a 1/2" Rolled Belly Entry reaches the deck), and the shortest and the longest boards the app draws.
 *
 * No litres figure and no cut's own figure is typed here: every cut opens on BOTTOM's numbers for that board
 * (`pickCut`, `startingChannels`, `tidyRailRoll`). The only figures are the inches that name a case.
 *
 * It also holds the one place a test or the record's script works out what RAILS shows for a board
 * (`railsSectionsRead`), as the design store does, and the digests both sides compare.
 *
 * TEST SUPPORT ONLY. It reads `node:crypto`, so nothing a screen imports may ever import it.
 */
import { createHash } from "node:crypto";
import type { OrderFormInputOptions } from "../../../components/print-sheets/__fixtures__/order-form-inputs";
import {
  BOTTOM_CUT_NAMES,
  BOTTOM_SECTIONS,
  cutKind,
  DEFAULT_BOTTOM,
  pickCut,
  railRollInUse,
  resolveBottom,
  startingChannels,
  tidyRailRoll,
  type BoardBottom,
  type BottomBoard,
  type BottomCutName,
  type BottomSectionKey,
  type ChannelCount,
} from "../bottom";
import { holdOutlineToLength } from "../board-size";
import {
  bottomRailLift,
  deriveEffectiveRails,
  designBottomBoard,
  designCrossSectionInput,
  designFinPlacement,
  designSideProfile,
  LIVE_DESIGN_RULES,
  railAnchorStations,
  railBandsOnTheBottom,
  railDomeNudgeTops,
  railStringerDistances,
  railsOnTheBottom,
  type DesignSummaryFields,
} from "../design";
import { buildOutline } from "../outline";
import { BOARD_PRESETS, type BoardPreset } from "../presets";
import { computeRailBands, type RailBandSpec, type RailBandsOutput, type RailSectionKey } from "../rail-bands";
import { inchesToMm, mm } from "../units";
import { boardSectionEnds, DEFAULT_VOLUME_SPEC, type BoardSection } from "../volume";
import { phase16SurfaceBoards, phase16WingBoards, PHASE16_TAILS } from "./phase16-boards";
import { phase17ChannelBoards } from "./phase17-channel-boards";
import { recordedPresetDesignFields } from "./phase14-preset-blanks";

export interface SymmetricalLiftBoard {
  label: string;
  fields: DesignSummaryFields;
}

/* ============ the rails ============ */

/** Which of the three sections' Symmetrical ticks are on, and the tail's Hard Edge. */
function symmetricalAt(rails: RailBandSpec, on: readonly RailSectionKey[], tailHardEdge: boolean): RailBandSpec {
  const section = (key: RailSectionKey) => ({ ...rails[key], symmetrical: on.includes(key) });
  return { ...rails, nose: section("nose"), center: section("center"), tail: section("tail"), tailHardEdge };
}

/**
 * The six rail patterns. `hard` is the one a tick can mislead: the tail's Symmetrical is on under its Hard Edge, which
 * is cut with the hard edge, not as a 50/50 rail.
 */
export const SYMMETRICAL_LIFT_RAILS: Readonly<Record<string, (rails: RailBandSpec) => RailBandSpec>> = {
  none: (r) => symmetricalAt(r, [], r.tailHardEdge),
  all: (r) => symmetricalAt(r, ["nose", "center", "tail"], false),
  center: (r) => symmetricalAt(r, ["center"], false),
  nose: (r) => symmetricalAt(r, ["nose"], false),
  tail: (r) => symmetricalAt(r, ["tail"], false),
  hard: (r) => symmetricalAt(r, ["nose", "center", "tail"], true),
};

/* ============ the bottoms ============ */

/** The board the bottom is read against, for a board with no bottom of its own yet. */
export function bottomBoardOf(fields: DesignSummaryFields): BottomBoard {
  const geometry = buildOutline(fields.outline);
  return designBottomBoard(fields.outline, geometry, designSideProfile(fields, LIVE_DESIGN_RULES), designFinPlacement(fields));
}

export interface LiftPicks {
  nose?: BottomCutName;
  center?: BottomCutName;
  tail?: BottomCutName;
  /** How deep every cut picked is, in inches, in place of its starting depth (a Spiral Vee's Vee Lift, not its double). */
  depthIn?: number;
  /** The nose concave's Rail Roll, in inches. */
  railRollIn?: number;
  channels?: ChannelCount;
}

/** The board with these cuts picked as BOTTOM's menus pick them. */
export function withCuts(fields: DesignSummaryFields, picks: LiftPicks, board: BottomBoard = bottomBoardOf(fields)): DesignSummaryFields {
  let bottom: BoardBottom = DEFAULT_BOTTOM;
  for (const section of BOTTOM_SECTIONS) {
    const name = picks[section];
    if (!name) continue;
    bottom = pickCut(bottom, section, name, board);
    if (picks.depthIn !== undefined) {
      const depth = inchesToMm(picks.depthIn);
      bottom = { ...bottom, [section]: { ...bottom[section], ...(name === "Spiral Vee" ? { veeLift: depth } : { depth }) } };
    }
  }
  if (picks.railRollIn !== undefined) {
    bottom = { ...bottom, nose: tidyRailRoll("nose", { ...bottom.nose, railRoll: inchesToMm(picks.railRollIn) }) };
  }
  if (picks.channels) bottom = { ...bottom, channels: startingChannels(picks.channels, board, bottom.channels) };
  return { ...fields, bottom };
}

const BELLY: BottomCutName = "Continuous Belly / Rolled Mid";
const NOSE_ENTRY: BottomCutName = "Rolled Belly Entry";
const TOGETHER: LiftPicks = { nose: "Teardrop Nose Concave", center: BELLY, tail: "Rolled Vee" };

/** Whether a cut is one of the lifts: a vee, a belly, or the Spiral Vee, whose vee sits under its double. */
const cutLifts = (name: BottomCutName) => cutKind(name) === "vee" || cutKind(name) === "belly" || name === "Spiral Vee";

/** The sweep's bottoms, by name: 29 of them. */
export function symmetricalLiftBottoms(): Record<string, LiftPicks> {
  const bottoms: Record<string, LiftPicks> = { flat: {} };
  for (const section of BOTTOM_SECTIONS) {
    for (const name of BOTTOM_CUT_NAMES[section] as readonly BottomCutName[]) {
      if (cutKind(name) === "flat") continue;
      bottoms[name] = { [section]: name };
      if (cutLifts(name)) bottoms[`${name} 1/2in`] = { [section]: name, depthIn: 1 / 2 };
      if (section === "nose" && cutKind(name) === "single") bottoms[`${name} rolled 1/4in`] = { nose: name, railRollIn: 1 / 4 };
    }
  }
  bottoms["together"] = TOGETHER;
  bottoms["together, 6 channels"] = { ...TOGETHER, channels: 6 };
  bottoms["together, 8 channels"] = { ...TOGETHER, channels: 8 };
  return bottoms;
}

/* ============ the boards ============ */

const presetFields = (preset: BoardPreset): DesignSummaryFields => ({
  ...recordedPresetDesignFields(preset),
  railsImportFoilThickness: true,
  volume: DEFAULT_VOLUME_SPEC,
});

/** One preset on its recorded blank, for a test that needs a board of its own. */
export function liftPreset(id: BoardPreset["id"], rails: keyof typeof SYMMETRICAL_LIFT_RAILS = "all"): DesignSummaryFields {
  const fields = presetFields(BOARD_PRESETS.find((preset) => preset.id === id)!);
  return { ...fields, rails: SYMMETRICAL_LIFT_RAILS[rails](fields.rails) };
}

/** A hand-set board with no blank, the Longboard's own outline held to another size, one thickness all over when given. */
export function handSetLongboard(size: { lengthIn: number; widthIn: number; thicknessIn?: number }, rails: keyof typeof SYMMETRICAL_LIFT_RAILS = "all"): DesignSummaryFields {
  const base = liftPreset("longboard", rails);
  const outline = holdOutlineToLength({ ...base.outline, length: inchesToMm(size.lengthIn), widePointWidth: inchesToMm(size.widthIn) });
  if (size.thicknessIn === undefined) return { ...base, outline, blank: null };
  const t = inchesToMm(size.thicknessIn);
  return { ...base, outline, blank: null, foil: { ...base.foil, noseTip: t, nose12: t, center: t, tail12: t, tailTip: t } };
}

/** One change to the whole board, each a shape the sweep's own boards do not have. */
const SHAPES: Readonly<Record<string, (fields: DesignSummaryFields, preset: BoardPreset) => DesignSummaryFields>> = {
  swallow: (f) => ({ ...f, outline: { ...f.outline, tail: PHASE16_TAILS.swallow! } }),
  diamond: (f) => ({ ...f, outline: { ...f.outline, tail: PHASE16_TAILS.diamond! } }),
  pin: (f) => ({ ...f, outline: { ...f.outline, tail: PHASE16_TAILS.pin! } }),
  winged: (f, preset) => ({ ...f, outline: phase16WingBoards().find((b) => b.label === `wing|${preset.id}|two`)!.fields.outline }),
  "single tuck": (f) => ({ ...f, rails: { ...f.rails, center: { ...f.rails.center, singleTuck: true } } }),
  "sharp bottom tuck": (f) => ({ ...f, rails: { ...f.rails, center: { ...f.rails.center, sharpBottomTuck: true } } }),
  "stored blends": (f) => ({
    ...f,
    rails: {
      ...f.rails,
      tailHardEdgeBlendsFrom: inchesToMm(16),
      tailHardEdgeEndsAt: inchesToMm(26),
      noseRailBlendsFrom: inchesToMm(18),
      noseRailEndsAt: inchesToMm(30),
    },
  }),
};

function sweepBoards(): SymmetricalLiftBoard[] {
  const boards: SymmetricalLiftBoard[] = [];
  for (const preset of BOARD_PRESETS) {
    const base = presetFields(preset);
    // The rails never reach the board the bottom is read against, so it is worked out once a preset.
    const board = bottomBoardOf(base);
    for (const [railsName, rails] of Object.entries(SYMMETRICAL_LIFT_RAILS)) {
      for (const [bottomName, picks] of Object.entries(symmetricalLiftBottoms())) {
        boards.push({ label: `sweep|${preset.id}|${railsName}|${bottomName}`, fields: withCuts({ ...base, rails: rails(base.rails) }, picks, board) });
      }
    }
  }
  return boards;
}

function shapeBoards(): SymmetricalLiftBoard[] {
  const boards: SymmetricalLiftBoard[] = [];
  for (const id of ["longboard", "shortboard"] as const) {
    const preset = BOARD_PRESETS.find((p) => p.id === id)!;
    for (const railsName of ["none", "all", "center"]) {
      for (const [shape, change] of Object.entries(SHAPES)) {
        boards.push({ label: `shape|${id}|${railsName}|${shape}`, fields: withCuts(change(liftPreset(id, railsName), preset), { center: BELLY }) });
      }
    }
  }
  return boards;
}

function handSetBoards(): SymmetricalLiftBoard[] {
  const sizes = {
    "1/2in thick": { lengthIn: 108, widthIn: 22.5, thicknessIn: 1 / 2 },
    "3/4in thick": { lengthIn: 108, widthIn: 22.5, thicknessIn: 3 / 4 },
    "4ft": { lengthIn: 48, widthIn: 18 },
    "12ft": { lengthIn: 144, widthIn: 31 },
  };
  const bottoms: Record<string, LiftPicks> = {
    flat: {},
    "entry 1/2in": { nose: NOSE_ENTRY, depthIn: 1 / 2 },
    belly: { center: BELLY },
    "together, 6 channels": { ...TOGETHER, channels: 6 },
  };
  const boards: SymmetricalLiftBoard[] = [];
  for (const [size, of] of Object.entries(sizes)) {
    for (const railsName of ["none", "all", "center"]) {
      for (const [bottomName, picks] of Object.entries(bottoms)) {
        boards.push({ label: `hand|${size}|${railsName}|${bottomName}`, fields: withCuts(handSetLongboard(of, railsName), picks) });
      }
    }
  }
  return boards;
}

/** Every board of the record, in a fixed order, each under its own label. */
export function symmetricalLiftBoards(): SymmetricalLiftBoard[] {
  return [...phase16SurfaceBoards(), ...phase17ChannelBoards(), ...sweepBoards(), ...shapeBoards(), ...handSetBoards()];
}

/* ============ what the change can reach, read off the board itself ============ */

/** Whether the board's bottom has a lift: a vee or a belly with a Depth, a Spiral Vee with a Vee Lift, a Rail Roll in use. */
export function boardHasLift(fields: DesignSummaryFields): boolean {
  if (!fields.bottom) return false;
  return BOTTOM_SECTIONS.some((section: BottomSectionKey) => {
    const cut = fields.bottom![section];
    if (!(cut.depth > 0)) return false;
    const kind = cutKind(cut.name);
    return kind === "vee" || kind === "belly" || (cut.name === "Spiral Vee" && cut.veeLift > 0) || railRollInUse(section, cut) > 0;
  });
}

/** The sections cut as a 50/50 rail: Symmetrical ticked, and not a tail with its Hard Edge on. */
export function symmetricalSections(fields: DesignSummaryFields): RailSectionKey[] {
  return (["nose", "center", "tail"] as const).filter(
    (key) => fields.rails[key].symmetrical && !(key === "tail" && fields.rails.tailHardEdge),
  );
}

/** Whether the change can reach the board at all: a lift, and at least one 50/50 rail. */
export const boardInReach = (fields: DesignSummaryFields) => boardHasLift(fields) && symmetricalSections(fields).length > 0;

/* ============ what is written down for each board ============ */

/** Everything the maths works out on the way to a board's sections. */
export function boardParts(fields: DesignSummaryFields) {
  const geometry = buildOutline(fields.outline);
  const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
  const board = designBottomBoard(fields.outline, geometry, profile, designFinPlacement(fields));
  const rails = deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness);
  const bottom = fields.bottom ?? DEFAULT_BOTTOM;
  const input = designCrossSectionInput(geometry, profile, rails, fields.outline.length, { bottom, board });
  return { geometry, profile, board, rails, bottom, resolved: resolveBottom(bottom, board), input };
}

/**
 * RAILS' three sections and its Domed Deck Band tops for a board, worked out as the design store works them out. The one
 * place outside the store and the order form's test boards that calls `railBandsOnTheBottom` for this record, so a
 * change to what it is handed is made here once.
 */
export function railsSectionsRead(parts: ReturnType<typeof boardParts>, length: DesignSummaryFields["outline"]["length"]): {
  sections: RailBandsOutput;
  domeTops: Record<RailSectionKey, number>;
} {
  const { geometry, profile, board, rails, resolved } = parts;
  const anchors = railAnchorStations(profile.effectiveFoil, length);
  const stringers = railStringerDistances(geometry, anchors);
  const onBottom = railsOnTheBottom(rails, bottomRailLift(resolved, board), anchors);
  return {
    sections: railBandsOnTheBottom(computeRailBands(onBottom, "sixteenths", stringers), resolved, board, anchors, rails),
    domeTops: railDomeNudgeTops(geometry, anchors, onBottom),
  };
}

export const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");

/** The digest of a board's cross-sections, every number of every one. */
export const sectionsDigest = (sections: readonly BoardSection[]) => sha256(JSON.stringify(sections));

/** The digest of the two unblended ends (`boardSectionEnds`) halfway along each of the two blends. */
export function endsDigest(parts: ReturnType<typeof boardParts>, length: DesignSummaryFields["outline"]["length"]): string {
  const { tail, center, nose } = railAnchorStations(parts.profile.effectiveFoil, length);
  return sha256(JSON.stringify([(tail + center) / 2, (center + nose) / 2].map((s) => boardSectionEnds(parts.input, mm(s)))));
}

/** RAILS' digests for a board: one for each section, one for the three Domed Deck Band tops. */
export function railsDigests(parts: ReturnType<typeof boardParts>, length: DesignSummaryFields["outline"]["length"]) {
  const { sections, domeTops } = railsSectionsRead(parts, length);
  const one = (key: RailSectionKey) => sha256(JSON.stringify(sections[key]));
  return { nose: one("nose"), center: one("center"), tail: one("tail"), domeTops: sha256(JSON.stringify(domeTops)) };
}

/* ============ the sixteen boards whose files are written down too ============ */

/** Sixteen of the sweep's boards, both kinds of rail and every kind of cut among them. */
export const SYMMETRICAL_LIFT_FILE_LABELS: readonly string[] = [
  "sweep|longboard|all|flat",
  "sweep|longboard|all|Continuous Belly / Rolled Mid",
  "sweep|longboard|none|Continuous Belly / Rolled Mid",
  "sweep|longboard|center|Continuous Belly / Rolled Mid",
  "sweep|longboard|all|Tri-Plane Hull Center",
  "sweep|longboard|all|Teardrop Nose Concave rolled 1/4in",
  "sweep|longboard|all|Deep Single Concave",
  "sweep|longboard|hard|Rolled Vee",
  "sweep|longboard|all|together, 6 channels",
  "sweep|longboard|none|together, 6 channels",
  "sweep|shortboard|none|Panel Vee",
  "sweep|shortboard|all|Spiral Vee",
  "sweep|fish|all|Tri-Plane Hull Center",
  "sweep|fish|none|together",
  "sweep|midlength|none|Rolled Belly Entry",
  "sweep|midlength|nose|Reverse Vee Nose",
];

/** The order form's own options for one of the sixteen: the same preset on the same blank, its rails and its bottom. */
export function orderFormOptionsOf(board: SymmetricalLiftBoard): OrderFormInputOptions {
  const preset = board.label.split("|")[1] as BoardPreset["id"];
  const { blank } = recordedPresetDesignFields(BOARD_PRESETS.find((p) => p.id === preset)!);
  return {
    preset,
    blankOf: () => ({ copy: blank.copy, placement: blank.placement }),
    rails: board.fields.rails,
    bottom: board.fields.bottom,
    boardName: board.label,
  };
}
