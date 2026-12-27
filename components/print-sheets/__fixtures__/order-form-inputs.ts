/**
 * Test boards for the printed order form: an `OrderFormSheetInput` for a preset, in either system, worked out with the
 * very same library calls the design store makes (`components/design/design-store.tsx`'s memos, in the store's order) —
 * nothing here is a typed number, every figure comes out of the app's own maths (CLAUDE.md Rule 1).
 *
 * A preset opens as its card opens it (`presetDesignFields`: the preset's own blank, rocker, foil, rails and fins), with
 * options for: dropping the blank, a different fin setup, a different outline, a bottom with cuts, the Rail Band
 * Instructions tick and a board name.
 */
import { GATEABLE_RAIL_REFERENCE_GROUPS } from "@/components/rails/rail-reference-paths";
import type { SheetBrand } from "@/lib/brand-preference";
import { presetDesignFields } from "@/lib/blanks/preset-blanks";
import type { BlankRecord } from "@/lib/geometry/blank";
import type { BlankRockerSpec } from "@/lib/geometry/custom-rocker";
import { holdOutlineToLength } from "@/lib/geometry/board-size";
import type { OutlineSpec } from "@/lib/geometry/board";
import {
  BOTTOM_SECTIONS,
  DEFAULT_BOTTOM,
  pickCut,
  resolveBottom,
  startingChannels,
  tidyRailRoll,
  type BoardBottom,
  type BottomBoard,
  type BottomCutName,
  type BottomSectionKey,
  type ChannelCount,
} from "@/lib/geometry/bottom";
import { builtSectionAt } from "@/lib/geometry/bottom-draw";
import {
  bottomRailLift,
  deriveEffectiveFins,
  deriveEffectiveRails,
  deriveEffectiveVolume,
  deriveQuotedVolumeLitres,
  deriveRailValues,
  deriveTemplateValues,
  designBottomBoard,
  designCrossSectionInput,
  designFinPlacement,
  designSideProfile,
  LIVE_DESIGN_RULES,
  railAnchorStations,
  railBandsOnTheBottom,
  railStringerDistances,
  railsOnTheBottom,
} from "@/lib/geometry/design";
import { computeFinPlacement, importedFinTailFromOutline, type FinSetup } from "@/lib/geometry/fins";
import { buildOutline } from "@/lib/geometry/outline";
import { BOARD_PRESETS, type BoardPreset } from "@/lib/geometry/presets";
import { computeRailBands, type RailBandSpec } from "@/lib/geometry/rail-bands";
import { inchesToMm, type Mm, type UnitsSystem } from "@/lib/geometry/units";
import { computeCrossSectionVolume, computeVolume, DEFAULT_VOLUME_SPEC } from "@/lib/geometry/volume";
import { nextWing, outlineForFins, outlineWithoutWings } from "@/lib/geometry/wings";
import { resolveWingStations, wingFinEdges } from "@/lib/geometry/wing-lock";
import type { OrderFormSheetInput } from "../order-form-input";

/** Which cut each section of the bottom carries (a section left out stays flat), and how many channels — as the BOTTOM screen's own menus pick them. */
export interface BottomPicks {
  nose?: BottomCutName;
  center?: BottomCutName;
  tail?: BottomCutName;
  channels?: ChannelCount;
  /** The nose concave's Rail Roll, in inches, set as BOTTOM's slider sets it. */
  noseRailRollIn?: number;
}

/** A bottom with these cuts picked, each at the starting numbers BOTTOM gives it on this board (`pickCut`, `startingChannels`) — never a typed figure. */
export function bottomFromPicks(picks: BottomPicks, board: BottomBoard): BoardBottom {
  let bottom: BoardBottom = DEFAULT_BOTTOM;
  for (const section of BOTTOM_SECTIONS) {
    const name = picks[section as BottomSectionKey];
    if (name) bottom = pickCut(bottom, section, name, board);
  }
  if (picks.noseRailRollIn !== undefined) {
    bottom = { ...bottom, nose: tidyRailRoll("nose", { ...bottom.nose, railRoll: inchesToMm(picks.noseRailRollIn) }) };
  }
  if (picks.channels) bottom = { ...bottom, channels: startingChannels(picks.channels, board, bottom.channels) };
  return bottom;
}

export interface OrderFormInputOptions {
  preset?: BoardPreset["id"];
  system?: UnitsSystem;
  /** `false` takes the blank off (a hand-set board). The preset's own blank by default. */
  blank?: boolean;
  /** The fin setup the FINS screen chose, instead of the preset's own. */
  finSetup?: FinSetup;
  /** Rails to use instead of the preset's own. */
  rails?: RailBandSpec;
  /** An outline to use instead of the preset's own (a different length, tail). */
  outline?: OutlineSpec;
  /** How many wings "+ Add a wing" has put on the board (one or two), placed where TEMPLATE's own rule stands them. */
  wings?: 1 | 2;
  /** A bottom with cuts, instead of the flat one every board opens with. */
  bottom?: BoardBottom;
  /** Or: the cuts picked as BOTTOM's menus pick them, on this board (worked out once the board's own figures are known). */
  bottomPicks?: BottomPicks;
  /** The stock board at another length and wide-point width, in inches (4'0" to 12'0"); it carries no blank, as a hand-set board does. */
  size?: { lengthIn: number; widthIn: number };
  /** With `size`: every foil station set to this thickness, in inches (the thickest and thinnest boards the editor allows). */
  foilThicknessIn?: number;
  boardName?: string;
  printRailInstructions?: boolean;
  /** The blank carries this custom rocker (the changes the Customize Rocker card writes), instead of its natural one. */
  customRocker?: BlankRockerSpec;
  /** A premium shaper's brand on page 1 (Phase 19); none by default, which prints today's sheet. */
  brand?: SheetBrand | null;
  /** The blank a preset opened in at another time (a record taken before the presets' blanks moved to the makers'
   * files, Phase 22): its copy and placement in place of the preset's own; the preset's own blank by default. */
  blankOf?: (presetId: BoardPreset["id"]) => { copy: BlankRecord; placement: Mm };
}

/** The input for a board, built as the store builds it. */
export function orderFormInput(options: OrderFormInputOptions = {}): OrderFormSheetInput {
  const preset = BOARD_PRESETS.find((p) => p.id === (options.preset ?? "shortboard"));
  if (!preset) throw new Error(`no preset ${options.preset}`);
  const presetFields = presetDesignFields(preset);
  const fields =
    options.size && options.foilThicknessIn !== undefined
      ? {
          ...presetFields,
          foil: (() => {
            const t = inchesToMm(options.foilThicknessIn);
            return { ...presetFields.foil, noseTip: t, nose12: t, center: t, tail12: t, tailTip: t };
          })(),
        }
      : presetFields;
  const system = options.system ?? "imperial";
  const fins = options.finSetup ? { ...fields.fins, finSetup: options.finSetup } : fields.fins;
  const presetBlank = options.blank === false || options.size ? null : fields.blank;
  const pickedBlank = presetBlank && options.blankOf ? { ...presetBlank, ...options.blankOf(preset.id) } : presetBlank;
  const blank = pickedBlank && options.customRocker ? { ...pickedBlank, rocker: options.customRocker } : pickedBlank;
  const stockOutline = options.size
    ? { ...fields.outline, length: inchesToMm(options.size.lengthIn), widePointWidth: inchesToMm(options.size.widthIn) }
    : fields.outline;

  let startOutline = holdOutlineToLength(options.outline ?? stockOutline);
  for (let n = 0; n < (options.wings ?? 0); n += 1) {
    const edges = wingFinEdges(designFinPlacement({ outline: startOutline, fins, finsImportTemplate: true }).marks);
    const wing = nextWing(startOutline.wings ?? [], edges, buildOutline(outlineWithoutWings(startOutline)), "imperial");
    startOutline = resolveWingStations({ ...startOutline, wings: [...(startOutline.wings ?? []), wing] }, fins, true).outline;
  }
  const resolvedOutline = resolveWingStations(startOutline, fins, true).outline;
  const outlineGeometry = buildOutline(resolvedOutline);
  const sideProfile = designSideProfile({ outline: resolvedOutline, rocker: fields.rocker, foil: fields.foil, blank }, LIVE_DESIGN_RULES);
  const effectiveRails = deriveEffectiveRails(options.rails ?? fields.rails, sideProfile.effectiveFoil, true);
  const railAnchors = railAnchorStations(sideProfile.effectiveFoil, resolvedOutline.length);
  const railStringers = railStringerDistances(outlineGeometry, railAnchors);
  const railBands = computeRailBands(effectiveRails, "sixteenths", railStringers);
  const templateValues = deriveTemplateValues(resolvedOutline, outlineGeometry);
  const railValues = deriveRailValues(computeRailBands(effectiveRails, "exact"));
  const effectiveVolume = deriveEffectiveVolume(DEFAULT_VOLUME_SPEC, templateValues, railValues);
  const volumeResult = computeVolume(effectiveVolume, templateValues, railValues);

  const finOutline = outlineForFins(resolvedOutline);
  const finGeometry = finOutline === resolvedOutline ? outlineGeometry : buildOutline(finOutline);
  const effectiveFins = deriveEffectiveFins(fins, true, finOutline, finGeometry);
  const finPlacement = computeFinPlacement(effectiveFins, importedFinTailFromOutline(finGeometry));

  const bottomBoard = designBottomBoard(resolvedOutline, outlineGeometry, sideProfile, finPlacement);
  const bottom = options.bottom ?? (options.bottomPicks ? bottomFromPicks(options.bottomPicks, bottomBoard) : DEFAULT_BOTTOM);
  const resolvedBottom = resolveBottom(bottom, bottomBoard);
  const crossSectionInput = designCrossSectionInput(outlineGeometry, sideProfile, effectiveRails, resolvedOutline.length, { bottom, board: bottomBoard });
  const crossSection = computeCrossSectionVolume(crossSectionInput);
  const quotedVolumeLitres = deriveQuotedVolumeLitres(volumeResult, crossSection, volumeResult.importingTemplate);

  const railsOnBottom = railsOnTheBottom(effectiveRails, bottomRailLift(resolvedBottom, bottomBoard), railAnchors);
  const railBandsOnBottom = railBandsOnTheBottom(
    railsOnBottom === effectiveRails ? railBands : computeRailBands(railsOnBottom, "sixteenths", railStringers),
    resolvedBottom,
    bottomBoard,
    railAnchors,
    effectiveRails,
  );

  return {
    system,
    boardName: options.boardName ?? "",
    outline: resolvedOutline,
    outlineGeometry,
    sideProfile,
    boardThickness: railBands.center.boardThickness,
    railBandsOnBottom,
    finPlacement,
    finSetup: effectiveFins.finSetup,
    quotedVolumeLitres,
    blank,
    bottom,
    bottomBoard,
    resolvedBottom,
    bottomSectionAt: (station) => builtSectionAt(crossSectionInput, station),
    planerMaxDepth: inchesToMm(0.125),
    printRailInstructions: options.printRailInstructions ?? false,
    railLegendVisible: [...GATEABLE_RAIL_REFERENCE_GROUPS],
    printShade: "#e8f3f1",
    brand: options.brand ?? null,
  };
}

/** A board name far too long for the strip. */
export const LONG_BOARD_NAME = "The Everything Board For Long Slow Wintry Mornings At The Point, Version Seventeen Of Twenty";

/** The boards the page tests walk: the Shortboard, a quad (the Fish with four fins) and a long-named board, each in both systems. */
export function orderFormTestBoards(extra: Pick<OrderFormInputOptions, "blankOf"> = {}): { label: string; input: OrderFormSheetInput }[] {
  const boards: { label: string; input: OrderFormSheetInput }[] = [];
  for (const system of ["imperial", "metric"] as const) {
    boards.push({ label: `shortboard ${system}`, input: orderFormInput({ ...extra, system, boardName: "Daily Driver" }) });
    boards.push({ label: `quad ${system}`, input: orderFormInput({ ...extra, system, preset: "fish", finSetup: "quad", boardName: "Quad Fish" }) });
    boards.push({ label: `long name ${system}`, input: orderFormInput({ ...extra, system, boardName: LONG_BOARD_NAME }) });
  }
  return boards;
}
