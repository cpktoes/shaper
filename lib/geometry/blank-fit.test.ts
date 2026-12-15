import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BLANK_CSV_COLUMNS, isPickable } from "@/lib/blanks/catalog";
import { parseCsv } from "@/lib/blanks/csv";
import { readSeedCatalog, SEED_CSV_DIR } from "@/lib/blanks/seed-files";
import { readShippedCatalog } from "@/lib/blanks/shipped-catalog";
import { DEFAULT_FIT_DEFAULTS, toFitSettings } from "@/lib/fit-defaults-preference";
import golden from "./__fixtures__/phase11-foil-golden.json";
import { phase11GoldenBlank } from "./__fixtures__/phase11-golden-blank";
import {
  DEFAULT_BLANK_CUT,
  type BlankRecord,
  type BlankStation,
  type FineTuneSurface,
  type FitSettings,
  type TipStyle,
} from "./blank";
import {
  BLANK_PLACEMENT_BUFFER_MM,
  blankStationOf,
  blankTipRockers,
  boardOnBlank,
  catalogueExtremes,
  clampPlacement,
  FIT_EPSILON_MM,
  FIT_SAMPLE_STEP_MM,
  fitAt,
  FLOOR_EPSILON_MM,
  floorCheck,
  judgeBlank,
  lengthShortBy,
  levelCurve,
  listBlanks,
  longEnoughByMaker,
  MIN_FOIL_THICKNESS_MM,
  nearestFit,
  nearestFittingPlacement,
  placementRange,
  prepareBlank,
  runsOutCause,
  tweakExceedsDeckSkin,
  type BlankListResult,
  type BlankVerdict,
  type BoardFitContext,
  type BoardOnBlank,
  type BoardOnBlankInput,
  type PreparedBlank,
} from "./blank-fit";
import { BOARD_LENGTH_RANGE_IN, DEFAULT_BOARD_SPEC, type OutlineSpec } from "./board";
import { buildBlankProfile, printedBlankStations } from "./board-profile";
import { FOIL_THICKNESS_RANGE_IN } from "./foil";
import { buildOutline, MEASURE_STATION_MM, sampleOutline } from "./outline";
import { BOARD_PRESETS } from "./presets";
import { preparePchip, type PreparedPchip } from "./pchip";
import { rockerStationPositions } from "./rocker";
import { prepareRootCurve, type RootKind } from "./root-curve";
import {
  steadyTaper,
  THINNING_START_MIN_MM,
  THINNING_START_STEP_MM,
  type PlanerCut,
  type TipView,
} from "./tip-taper";
import { inchesToMm, mm, mmToInches, type Mm } from "./units";

// Every catalogue figure below is read from the committed CSVs — through the tested reader, or as
// the raw cell text parsed here — never typed into this file (CLAUDE.md Rule 1).
const CATALOG = readSeedCatalog();

const MARKO_FILE = "marko_foam_stations.csv";
const MARKO_VENDOR = "Marko Foam";
const M_REGULAR = `6'0" M-Regular`;

function findBlank(vendor: string, name: string): BlankRecord {
  const blank = CATALOG.find((b) => b.vendor === vendor && b.name === name);
  if (!blank) throw new Error(`${vendor} ${name} is not in the seeded catalogue`);
  return blank;
}

/** A catalogue cell exactly as the CSV prints it, parsed as a number. */
function csvNumber(file: string, vendor: string, name: string, label: string, column: string): number {
  const rows = parseCsv(readFileSync(join(SEED_CSV_DIR, file), "utf8"));
  const col = (c: string) => BLANK_CSV_COLUMNS.indexOf(c as (typeof BLANK_CSV_COLUMNS)[number]);
  const row = rows.find(
    (r) => r[col("vendor")] === vendor && r[col("blank_name")] === name && r[col("station")] === label,
  );
  if (!row) throw new Error(`${vendor} ${name} has no ${label} row in ${file}`);
  const text = row[col(column)];
  if (text === "") throw new Error(`${vendor} ${name} ${label} has an empty ${column}`);
  return Number(text);
}

/**
 * A board with no tip or fine-tune influence — only the rocker is read in test (a). Bottom Tip
 * Style, so any tip thinning comes off the deck and the rocker under the board is the blank's own
 * everywhere, tips included (Phase 12 D-06).
 */
function plainBoard(blank: BlankRecord): BoardOnBlankInput {
  const centre = blank.stations.find((s) => s.label === "C")!.thicknessMm!;
  return {
    length: blank.lengthMm,
    centerThickness: centre,
    noseTip: mm(0),
    tailTip: mm(0),
    nose12Offset: mm(0),
    tail12Offset: mm(0),
    ...DEFAULT_BLANK_CUT,
    tipStyle: "bottom",
  };
}

describe("the brief's four named tests (R16)", () => {
  it(`reproduces the catalogue rocker at the tips and 12" stations for a board exactly as long as Marko 6'0" M-Regular at placement 0`, () => {
    const blank = findBlank(MARKO_VENDOR, M_REGULAR);
    const onBlank = boardOnBlank(prepareBlank(blank), plainBoard(blank), mm(0));
    const labels = { tailTip: "T0", tail12: "T12", nose12: "N12", noseTip: "N0" } as const;
    for (const { key, station } of rockerStationPositions(blank.lengthMm)) {
      if (key === "center") continue;
      const expected = csvNumber(MARKO_FILE, MARKO_VENDOR, M_REGULAR, labels[key], "rocker_in");
      expect(mmToInches(mm(onBlank.rockerAt(station)))).toBeCloseTo(expected, 9);
    }
  });

  it("the blank's curves never overshoot between two stations on any seeded blank", () => {
    // The live curves (Phase 14 D-13): a pickable blank's own prepared bottom, thickness and width,
    // and the same square-root rule straight through the knots for a blank that cannot be picked
    // (`prepareBlank` refuses a blank with no centre thickness).
    const attributes: {
      pick: (s: BlankStation) => Mm | null;
      kind: RootKind;
      live: (prepared: PreparedBlank) => PreparedPchip;
    }[] = [
      { pick: (s) => s.rockerMm, kind: "rise", live: (prepared) => prepared.rocker.curve },
      { pick: (s) => s.thicknessMm, kind: "fall", live: (prepared) => prepared.thickness },
      { pick: (s) => s.widthMm, kind: "fall", live: (prepared) => prepared.width },
    ];
    let intervals = 0;
    let outside = 0;
    for (const blank of CATALOG) {
      const prepared = isPickable(blank) ? prepareBlank(blank) : null;
      for (const { pick, kind, live } of attributes) {
        // Each attribute over its OWN stations: an empty cell is not a knot (R10).
        const knots = blank.stations
          .filter((s) => pick(s) !== null)
          .map((s) => ({ x: s.fromTailMm as number, y: pick(s) as number }));
        if (knots.length < 2) continue;
        const curve = prepared ? live(prepared) : prepareRootCurve(knots, kind);
        for (let k = 0; k < knots.length - 1; k++) {
          intervals++;
          const [a, b] = [knots[k], knots[k + 1]];
          const lo = Math.min(a.y, b.y) - 1e-9;
          const hi = Math.max(a.y, b.y) + 1e-9;
          for (let i = 0; i <= 200; i++) {
            const y = curve.sample(a.x + ((b.x - a.x) * i) / 200);
            if (y < lo || y > hi) outside++;
          }
        }
      }
    }
    expect(intervals).toBeGreaterThan(CATALOG.length * 3);
    expect(outside).toBe(0);
  });

  it("levelling the blank's bottom puts its minimum at exactly 0", () => {
    // 1. Every seeded blank, pickable or not, on the live curve (Phase 14 D-13): the whole-blank
    //    minimum of the levelled rocker — its two ends and every knot, which is exact because the
    //    curve stays between its two neighbouring stations — is exactly 0. A pickable blank's own
    //    prepared bottom; the same rule through the knots for a blank that cannot be picked.
    for (const blank of CATALOG) {
      const knots = blank.stations
        .filter((s) => s.rockerMm !== null)
        .map((s) => ({ x: s.fromTailMm as number, y: s.rockerMm as number }));
      const levelled = isPickable(blank)
        ? prepareBlank(blank).rocker
        : levelCurve(prepareRootCurve(knots, "rise"), 0, blank.lengthMm);
      const lowest = Math.min(
        levelled.sample(0),
        levelled.sample(blank.lengthMm),
        ...knots.map((k) => levelled.sample(k.x)),
      );
      expect(lowest, `${blank.vendor} ${blank.name}`).toBe(0);
    }

    // 2. The four blanks whose printed rocker never reaches 0 (a datum drift in the catalogue):
    //    their lowest printed rocker, read from the CSV, is not 0 — and after levelling it is.
    const datumBlanks = [
      `Wakesurf Regular`,
      `5'3" Foil`,
      `10'2" M`,
      `10'2" M Thick`,
    ].map((name) => findBlank(MARKO_VENDOR, name));
    for (const blank of datumBlanks) {
      const printed = blank.stations
        .filter((s) => s.rockerMm !== null)
        .map((s) => csvNumber(MARKO_FILE, MARKO_VENDOR, blank.name, s.label, "rocker_in"));
      const lowestPrinted = Math.min(...printed);
      expect(lowestPrinted, blank.name).not.toBe(0);
      const prepared = prepareBlank(blank);
      expect(mmToInches(mm(prepared.rocker.minimum))).toBeCloseTo(lowestPrinted, 9);
      const lowest = Math.min(...blank.stations.map((s) => prepared.rocker.sample(s.fromTailMm)));
      expect(lowest, blank.name).toBe(0);
    }

    // 3. An off-centre crop re-levels to its own low point. A board 6" shorter than each blank
    //    at its most nose-ward placement, and the shortest board the app allows at both ends of
    //    its range (which is what actually moves the low point off the blank's own), each read
    //    rocker ≥ 0 under the whole board with a minimum of 0.
    const buffer = inchesToMm(0.5);
    let reLevelled = 0;
    for (const blank of CATALOG.filter(isPickable)) {
      const prepared = prepareBlank(blank);
      const cases: { length: number; placement: number }[] = [];
      const sixShorter = blank.lengthMm - inchesToMm(6);
      cases.push({ length: sixShorter, placement: (blank.lengthMm - sixShorter) / 2 - buffer });
      const shortest = inchesToMm(BOARD_LENGTH_RANGE_IN.min);
      const reach = (blank.lengthMm - shortest) / 2 - buffer;
      if (reach > 0) cases.push({ length: shortest, placement: reach }, { length: shortest, placement: -reach });
      for (const { length, placement } of cases) {
        const onBlank = boardOnBlank(prepared, { ...plainBoard(blank), length: mm(length) }, mm(placement));
        if (onBlank.cropMinimum > 1e-9) reLevelled++;
        // A dense 1/16" sweep, plus both ends and every blank station under the board (the only
        // places the crop's low point can sit).
        const stations = new Set<number>([0, length]);
        for (let s = 0; s <= length; s += inchesToMm(1 / 16)) stations.add(s);
        const tailOnBlank = blankStationOf(mm(0), mm(placement), mm(length), blank.lengthMm);
        for (const knot of prepared.rocker.curve.xs) {
          const s = knot - tailOnBlank;
          if (s > 0 && s < length) stations.add(s);
        }
        let lowest = Infinity;
        for (const s of stations) lowest = Math.min(lowest, onBlank.rockerAt(s));
        // Never below 0 anywhere under the board, and 0 at its low point.
        expect(Math.abs(lowest), `${blank.vendor} ${blank.name} @ ${placement}`).toBeLessThanOrEqual(1e-9);
      }
    }
    expect(reLevelled).toBeGreaterThan(0);
  });

  it("the fit check rejects a board thicker than the blank near the nose even when the centre fits", () => {
    const blank = findBlank(MARKO_VENDOR, M_REGULAR);
    const prepared = prepareBlank(blank);
    const noseTipCsv = csvNumber(MARKO_FILE, MARKO_VENDOR, M_REGULAR, "N0", "thickness_in");
    // The out-of-the-box cut (Pin deck): a nose tip thicker than the blank's nose drops the bottom
    // below the blank's bottom there (Phase 12 D-09, D-16).
    const board: BoardOnBlankInput = {
      ...plainBoard(blank),
      ...DEFAULT_BLANK_CUT,
      centerThickness: inchesToMm(2.5),
      tailTip: inchesToMm(1 / 4),
      noseTip: inchesToMm(noseTipCsv + 1 / 16),
    };
    const onBlank = boardOnBlank(prepared, board, mm(0));
    const result = fitAt(onBlank, narrowerBy(onBlank, inchesToMm(2)), mm(board.length / 2), rulesWith(inchesToMm(1)));
    expect(result.fits).toBe(false);
    expect(result.worst.kind).toBe("thin");
    expect(board.length - result.worst.station).toBeLessThanOrEqual(inchesToMm(1));
    expect(result.worst.amount).toBeGreaterThan(0);
    // The centre itself fits: the board is thinner than the blank there.
    const centre = board.length / 2;
    expect(onBlank.thicknessAt(centre)).toBeLessThan(onBlank.blankThicknessAt(centre));
  });
});

/**
 * The per-placement fit rules with a given width margin and the default Planer Max Depth (the one
 * pass that must survive under the board's centre, D-15) — the settings exercised, not expected values.
 */
function rulesWith(widthMargin: Mm) {
  return { widthMargin, planerMaxDepth: toFitSettings(DEFAULT_FIT_DEFAULTS).planerMaxDepth };
}

/** A board outline `by` narrower than the blank under it at every station (half-width, ≥ 0). */
function narrowerBy(onBlank: BoardOnBlank, by: number) {
  return (s: Mm) => Math.max(0, (onBlank.blankWidthAt(s) - by) / 2);
}

/** The default tip settings (`DEFAULT_FIT_DEFAULTS`) and the out-of-the-box cut — inputs, not expected values. */
function defaultBoard(blank: BlankRecord, length: number, centre: number): BoardOnBlankInput {
  return {
    ...plainBoard(blank),
    ...DEFAULT_BLANK_CUT,
    length: mm(length),
    centerThickness: mm(centre),
    noseTip: DEFAULT_FIT_DEFAULTS.noseTipThickness,
    tailTip: DEFAULT_FIT_DEFAULTS.tailTipThickness,
  };
}

// ---------------------------------------------------------------------------------------------
// Phase 12: the board cut from its blank the way a planer does. Every blank below is read from the
// committed CSVs, Phase 11's numbers from the generated golden fixture, and every expected value
// is computed here from the functions under test and the settings being exercised.
// ---------------------------------------------------------------------------------------------

const PICKABLE = CATALOG.filter(isPickable);
const TIP_STYLES: TipStyle[] = ["pinDeck", "bottom"];
const SURFACES: FineTuneSurface[] = ["deck", "bottom"];

/** Every 1/4" from the tail tip to the nose tip, plus the nose tip itself. */
function quarterStations(length: number): number[] {
  const quarter = inchesToMm(1 / 4);
  const out: number[] = [];
  for (let s = 0; s <= length; s += quarter) out.push(s);
  out.push(length);
  return out;
}

/** A board 2" shorter than its blank, 2 1/2" centre, default tips, the out-of-the-box cut, then `cut`. */
function cutBoard(blank: BlankRecord, cut: Partial<BoardOnBlankInput> = {}): BoardOnBlankInput {
  return { ...defaultBoard(blank, blank.lengthMm - inchesToMm(2), inchesToMm(2.5)), ...cut };
}

/** The one-sided slope jump of `f` at `x`, with step `h`. */
function slopeJump(f: (s: number) => number, x: number, h: number): number {
  return Math.abs((f(x + h) - f(x)) / h - (f(x) - f(x - h)) / h);
}

describe("the phase's named geometry tests (R7)", () => {
  it("the board's deck sits exactly the deck skin below the blank's deck at every station, on every seeded blank", () => {
    const deckSkin = inchesToMm(1 / 8);
    let checked = 0;
    for (const record of PICKABLE) {
      const board = cutBoard(record, { deckSkin, tipStyle: "pinDeck", fineTuneSurface: "deck" });
      const profile = buildBlankProfile(prepareBlank(record), board, mm(0));
      for (const s of quarterStations(board.length)) {
        checked++;
        expect(profile.deckAt(mm(s)), `${record.vendor} ${record.name} @ ${s}`).toBeCloseTo(
          profile.blank!.deckAt(mm(s)) - deckSkin,
          9,
        );
      }
    }
    expect(checked).toBeGreaterThan(PICKABLE.length * 100);
  });

  it("the board's bottom sits exactly the centre gap above the blank's bottom at every station, so the rocker is the blank's own", () => {
    for (const record of PICKABLE) {
      const board = cutBoard(record, { tipStyle: "bottom", fineTuneSurface: "deck" });
      const onBlank = boardOnBlank(prepareBlank(record), board, mm(0));
      for (const s of quarterStations(board.length)) {
        expect(onBlank.bottomOffAt(s), `${record.vendor} ${record.name} @ ${s}`).toBeCloseTo(onBlank.centerGap, 9);
      }
    }
    // Phase 11's own rocker, recorded from tag v1.3 before this phase touched the maths — on each
    // case's blank as the catalogue held it then (the pinned fixture), since a saved Phase 11 board
    // carries its blank by value and a later catalogue correction must not disturb it. That golden is
    // Phase 11's PCHIP rocker, so its blank's bottom is drawn here the way Phase 11 drew it — pchip
    // straight through the printed rocker, levelled over the whole blank (the preparation the site
    // used before Phase 14, retired from blank-fit.ts in quick 261018-dvu). Only the bottom is
    // swapped: under Bottom with no fine-tune the board's rocker reads nothing else. The assertion
    // above, and named tests (a)–(e)'s others, run on the live rule.
    for (const entry of golden.cases) {
      const record = phase11GoldenBlank(entry.vendor, entry.name);
      const length = mm(entry.boardLengthMm);
      const knots = record.stations
        .filter((station) => station.rockerMm !== null)
        .map((station) => ({ x: station.fromTailMm as number, y: station.rockerMm as number }));
      const onBlank = boardOnBlank(
        { ...prepareBlank(record), rocker: levelCurve(preparePchip(knots), 0, record.lengthMm) },
        {
          length,
          centerThickness: mm(entry.centerThicknessMm),
          noseTip: mm(entry.noseTipMm),
          tailTip: mm(entry.tailTipMm),
          nose12Offset: mm(0),
          tail12Offset: mm(0),
          deckSkin: inchesToMm(1 / 8),
          tipStyle: "bottom",
          fineTuneSurface: "deck",
        },
        mm(entry.placementMm),
      );
      for (const { key, station } of rockerStationPositions(length)) {
        expect(onBlank.rockerAt(station), `${entry.label} ${key}`).toBeCloseTo(entry.rockerMm[key], 9);
      }
    }
  });

  it(`each 12" station's thickness is the blank's less the skin and the gap, unless that tip's thinning starts further in (D-07)`, () => {
    let planerCut = 0;
    let taper = 0;
    for (const record of PICKABLE) {
      const prepared = prepareBlank(record);
      for (const tipStyle of TIP_STYLES) {
        const board = cutBoard(record, { tipStyle });
        const onBlank = boardOnBlank(prepared, board, mm(0));
        const L = board.length;
        const skin = board.deckSkin!;
        // The planer cut seen from each tip, built the way the board is cut: the blank's thickness
        // less everything the parallel cut takes off, and the blank's own thickness slope there.
        const drop = onBlank.blankThicknessAt(L / 2) - board.centerThickness;
        const slopeAt = (s: number) =>
          prepared.thickness.slopeAt(blankStationOf(mm(s), onBlank.placement, L, prepared.lengthMm));
        const ends: { view: TipView; station: number; cut: PlanerCut; tip: Mm; d: number }[] = [
          {
            view: onBlank.tips.tail,
            station: MEASURE_STATION_MM,
            cut: { at: (d) => onBlank.blankThicknessAt(d) - drop, slopeAt: (d) => slopeAt(d) },
            tip: board.tailTip,
            d: MEASURE_STATION_MM,
          },
          {
            view: onBlank.tips.nose,
            station: L - MEASURE_STATION_MM,
            cut: { at: (d) => onBlank.blankThicknessAt(L - d) - drop, slopeAt: (d) => -slopeAt(L - d) },
            tip: board.noseTip,
            d: L - (L - MEASURE_STATION_MM),
          },
        ];
        for (const { view, station, cut, tip, d } of ends) {
          const where = `${record.vendor} ${record.name} ${tipStyle} @ ${station}`;
          const cutThere = onBlank.blankThicknessAt(station) - skin - onBlank.centerGap;
          if (!view.reachesStation) {
            planerCut++;
            expect(onBlank.derivedThicknessAt(station), where).toBeCloseTo(cutThere, 9);
          } else {
            taper++;
            expect(onBlank.derivedThicknessAt(station), where).toBe(steadyTaper(cut, tip, view.fromTip)(d));
            expect(onBlank.derivedThicknessAt(station), where).toBeGreaterThan(cutThere);
          }
        }
      }
    }
    // Both kinds of tip occur in the catalogue, so neither branch is vacuous.
    expect(planerCut).toBeGreaterThan(0);
    expect(taper).toBeGreaterThan(0);
  });

  it("changing Tip Style or a tip thickness moves no number at or inside each tip's Thinning Starts point", () => {
    const n = PICKABLE.length;
    const blanks = [
      findBlank(MARKO_VENDOR, M_REGULAR),
      PICKABLE[Math.floor(n / 4)],
      PICKABLE[Math.floor(n / 2)],
      PICKABLE[Math.floor((3 * n) / 4)],
    ];
    const tips = [
      { noseTip: inchesToMm(5 / 16), tailTip: inchesToMm(1 / 4) },
      { noseTip: inchesToMm(1 / 2), tailTip: inchesToMm(7 / 16) },
    ];
    // Both starts set by hand, the same across every variation, so neither can move: the tail's
    // further in than its 12" fine-tune, the nose's a little in from 12".
    const tailThinningStart = mm(MEASURE_STATION_MM + 6 * THINNING_START_STEP_MM);
    const noseThinningStart = mm(MEASURE_STATION_MM + 2 * THINNING_START_STEP_MM);
    for (const record of blanks) {
      const prepared = prepareBlank(record);
      for (const fineTuneSurface of SURFACES) {
        const base = cutBoard(record, {
          fineTuneSurface,
          nose12Offset: inchesToMm(1 / 16),
          tail12Offset: mm(-inchesToMm(1 / 16)),
          tailThinningStart,
          noseThinningStart,
        });
        const L = base.length;
        const from = tailThinningStart;
        const to = L - noseThinningStart;
        const stations: number[] = [from, to];
        for (let s: number = from; s <= to; s += inchesToMm(1 / 4)) stations.push(s);
        const read = (onBlank: BoardOnBlank) =>
          stations.map((s) => [onBlank.thicknessAt(s), onBlank.rockerAt(s), onBlank.deckOffAt(s), onBlank.bottomOffAt(s)]);
        const first = boardOnBlank(prepared, { ...base, tipStyle: "pinDeck", ...tips[0] }, mm(0));
        expect([first.tips.tail.fromTip, first.tips.nose.fromTip]).toEqual([tailThinningStart, noseThinningStart]);
        const reference = read(first);
        for (const tipStyle of TIP_STYLES) {
          for (const tip of tips) {
            const onBlank = boardOnBlank(prepared, { ...base, tipStyle, ...tip }, mm(0));
            expect([onBlank.tips.tail.fromTip, onBlank.tips.nose.fromTip]).toEqual([tailThinningStart, noseThinningStart]);
            const other = read(onBlank);
            other.forEach((values, i) => {
              values.forEach((value, j) => {
                expect(value, `${record.name} ${fineTuneSurface} ${tipStyle} @ ${stations[i]} [${j}]`).toBe(reference[i][j]);
              });
            });
          }
        }
      }
    }
  });

  it("the steady taper leaves the planer cut along its own slope at each start", () => {
    const h = 1e-3;
    let starts = 0;
    for (const record of PICKABLE) {
      const prepared = prepareBlank(record);
      for (const tipStyle of TIP_STYLES) {
        const board = cutBoard(record, { tipStyle });
        const profile = buildBlankProfile(prepared, board, mm(0));
        const onBlank = profile.blank!.onBlank;
        const view = profile.blank!;
        const where = `${record.vendor} ${record.name} ${tipStyle}`;
        // On Automatic, at every tip whose start can run down steadily.
        const joins = [onBlank.tips.tail, onBlank.tips.nose].filter((tip) => tip.automatic && tip.automaticFound);
        starts += joins.length;
        for (const x of joins.map((tip) => tip.station)) {
          expect(slopeJump(onBlank.thicknessAt, x, h), `${where} thickness @ ${x}`).toBeLessThanOrEqual(
            slopeJump(onBlank.blankThicknessAt, x, h) + 1e-5,
          );
          if (tipStyle === "pinDeck") {
            expect(slopeJump(onBlank.rockerAt, x, h), `${where} bottom @ ${x}`).toBeLessThanOrEqual(
              slopeJump((s) => view.bottomAt(mm(s)), x, h) + 1e-5,
            );
          } else {
            expect(slopeJump((s) => profile.deckAt(mm(s)), x, h), `${where} deck @ ${x}`).toBeLessThanOrEqual(
              slopeJump((s) => view.deckAt(mm(s)), x, h) + 1e-5,
            );
          }
        }
      }
    }
    expect(starts).toBeGreaterThan(PICKABLE.length);
  });
});

describe("prepareBlank (R14)", () => {
  it("keeps its own copy, so changing the record afterwards changes nothing it samples", () => {
    const record = structuredClone(findBlank(MARKO_VENDOR, M_REGULAR));
    const prepared = prepareBlank(record);
    const xs = [0, 100, 500, 915, 1500, record.lengthMm];
    const before = xs.map((x) => [prepared.rocker.sample(x), prepared.thickness.sample(x), prepared.width.sample(x)]);
    record.stations[3].thicknessMm = mm(0);
    record.stations[1].rockerMm = mm(500);
    record.stations.push({ ...record.stations[0], fromTailMm: mm(record.lengthMm + 100) });
    expect(xs.map((x) => [prepared.rocker.sample(x), prepared.thickness.sample(x), prepared.width.sample(x)])).toEqual(before);
  });

  it("fits each attribute over its own stations only — a width-only row is not a rocker or thickness knot (R10)", () => {
    const blank = CATALOG.find((b) => isPickable(b) && b.stations.some((s) => s.widthMm !== null && s.thicknessMm === null))!;
    const prepared = prepareBlank(blank);
    const count = (pick: (s: BlankStation) => unknown) => blank.stations.filter((s) => pick(s) !== null).length;
    expect(prepared.thickness.xs).toHaveLength(count((s) => s.thicknessMm));
    expect(prepared.rocker.curve.xs).toHaveLength(count((s) => s.rockerMm));
    expect(prepared.width.xs).toHaveLength(count((s) => s.widthMm));
    expect(prepared.width.xs.length).toBeGreaterThan(prepared.thickness.xs.length);
  });

  it("reads the blank's own centre-station thickness", () => {
    const blank = findBlank(MARKO_VENDOR, M_REGULAR);
    expect(mmToInches(prepareBlank(blank).centerThicknessMm)).toBeCloseTo(
      csvNumber(MARKO_FILE, MARKO_VENDOR, M_REGULAR, "C", "thickness_in"),
      9,
    );
  });
});

describe("placement on the blank (R3, D-08)", () => {
  const blank = findBlank(MARKO_VENDOR, M_REGULAR);
  const Lb = blank.lengthMm;
  const csvLength = csvNumber(MARKO_FILE, MARKO_VENDOR, M_REGULAR, "C", "length_in");

  it("slides a 70\" board half the spare length less a half inch either way", () => {
    const range = placementRange(Lb, inchesToMm(70));
    const expected = (csvLength - 70) / 2 - 0.5;
    expect(mmToInches(range.max)).toBeCloseTo(expected, 9);
    expect(range.min).toBe(-range.max);
  });

  it("gives a board as long as its blank no room to slide", () => {
    expect(placementRange(Lb, Lb)).toEqual({ min: 0, max: 0 });
    expect(placementRange(Lb, mm(Lb + inchesToMm(4)))).toEqual({ min: 0, max: 0 });
  });

  it("puts the board's centre on the blank's centre at placement 0, and moves toward the nose when positive", () => {
    const L = inchesToMm(70);
    expect(blankStationOf(mm(L / 2), mm(0), L, Lb)).toBeCloseTo(Lb / 2, 9);
    expect(blankStationOf(mm(L / 2), inchesToMm(0.25), L, Lb)).toBeCloseTo(Lb / 2 + inchesToMm(0.25), 9);
  });

  it("clamps an out-of-range placement to the nearer end, and a non-finite one to centre", () => {
    const L = inchesToMm(70);
    const { min, max } = placementRange(Lb, L);
    expect(clampPlacement(inchesToMm(10), Lb, L)).toBe(max);
    expect(clampPlacement(inchesToMm(-10), Lb, L)).toBe(min);
    expect(clampPlacement(inchesToMm(0.25), Lb, L)).toBe(inchesToMm(0.25));
    expect(clampPlacement(mm(NaN), Lb, L)).toBe(0);
  });

  it("clamps a stored placement on read without changing what was passed in (Pitfall 8)", () => {
    const L = inchesToMm(70);
    const stored = inchesToMm(10);
    const onBlank = boardOnBlank(prepareBlank(blank), defaultBoard(blank, L, inchesToMm(2.5)), stored);
    expect(onBlank.placement).toBe(placementRange(Lb, L).max);
    expect(stored).toBe(inchesToMm(10));
  });
});

describe("the board's foil, cut from the blank (D-05, D-09, D-13, D-16)", () => {
  const blank = findBlank(MARKO_VENDOR, M_REGULAR);
  const prepared = prepareBlank(blank);
  const L = inchesToMm(70);
  const centre = inchesToMm(2.5);
  const board = defaultBoard(blank, L, centre);
  const { min, max } = placementRange(blank.lengthMm, L);
  const W = MEASURE_STATION_MM;
  const outline = (onBlank: BoardOnBlank) => narrowerBy(onBlank, inchesToMm(2));

  it("puts both tips exactly on their settings and the centre on the target at every placement, under either Tip Style", () => {
    for (const tipStyle of TIP_STYLES) {
      for (const p of [min, mm(0), max]) {
        const onBlank = boardOnBlank(prepared, { ...board, tipStyle }, p);
        expect(onBlank.thicknessAt(0)).toBe(board.tailTip);
        expect(onBlank.thicknessAt(L)).toBe(board.noseTip);
        expect(Math.abs(onBlank.thicknessAt(L / 2) - centre)).toBeLessThanOrEqual(1e-9);
        // The centre gap is the blank under the board's centre less the skin and the target (D-03).
        expect(onBlank.centerGap).toBeCloseTo(onBlank.blankThicknessAt(L / 2) - board.deckSkin! - centre, 12);
      }
    }
  });

  it("takes the tip thinning off the bottom under Pin deck and off the deck under Bottom — the thickness is the same either way", () => {
    const pin = boardOnBlank(prepared, { ...board, tipStyle: "pinDeck" }, mm(0));
    const bottom = boardOnBlank(prepared, { ...board, tipStyle: "bottom" }, mm(0));
    for (const s of quarterStations(L)) {
      expect(pin.thicknessAt(s)).toBe(bottom.thicknessAt(s));
      expect(pin.deckOffAt(s)).toBeCloseTo(board.deckSkin!, 12);
      expect(pin.bottomOffAt(s)).toBeCloseTo(pin.centerGap + pin.tipThinningAt(s), 12);
      expect(bottom.bottomOffAt(s)).toBeCloseTo(bottom.centerGap, 12);
      expect(bottom.deckOffAt(s)).toBeCloseTo(board.deckSkin! + bottom.tipThinningAt(s), 12);
      expect(pin.rockerAt(s)).toBeCloseTo(bottom.rockerAt(s) + pin.tipThinningAt(s), 12);
    }
    // Each tip's thinning is the un-thinned thickness there less its setting (D-16).
    for (const [s, tip] of [
      [0, board.tailTip],
      [L, board.noseTip],
    ] as const) {
      expect(pin.tipThinningAt(s)).toBeCloseTo(pin.blankThicknessAt(s) - board.deckSkin! - pin.centerGap - tip, 9);
    }
    expect(pin.tipThinningAt(W)).toBe(0);
    expect(pin.tipThinningAt(L - W)).toBe(0);
  });

  it("never lets a tip window dig under both its tip setting and the parallel cut, now the Phase 11 guard is gone", () => {
    // Inside a tip window the ease runs between the parallel cut (the blank's thickness less the
    // skin and the gap) and the tip setting. With the Phase 11 never-below guard retired (D-16),
    // this pins what holds instead: the thickness is never under the lower of the two, and where
    // the parallel cut leaves at least the tip setting all through the window, never more than
    // 1/64" under the setting. Where the cut itself leaves less than the setting (a thin centre in a
    // long, thick blank — the foil running out, D-18's territory), the board follows the cut there
    // and only the tip itself is made as thick as set.
    const sixtyFourth = inchesToMm(1 / 64);
    const sixteenth = inchesToMm(1 / 16);
    let boards = 0;
    let cutBelowSetting = 0;
    let worstUnderBoth = -Infinity;
    let worstUnderSetting = 0;
    for (const record of PICKABLE) {
      const blankPrepared = prepareBlank(record);
      const length = mm(record.lengthMm - inchesToMm(2));
      const range = placementRange(record.lengthMm, length);
      for (const c of [2.25, 2.5, 2.75, 3].map(inchesToMm)) {
        if (blankPrepared.centerThicknessMm < c + inchesToMm(1 / 4)) continue;
        const input = defaultBoard(record, length, c);
        for (const p of [range.min, mm(0), range.max]) {
          boards++;
          const onBlank = boardOnBlank(blankPrepared, input, p);
          expect(onBlank.thicknessAt(0)).toBe(input.tailTip);
          expect(onBlank.thicknessAt(length)).toBe(input.noseTip);
          const parallel = (s: number) => onBlank.blankThicknessAt(s) - input.deckSkin! - onBlank.centerGap;
          for (const [tip, at] of [
            [input.tailTip, (d: number) => d],
            [input.noseTip, (d: number) => length - d],
          ] as const) {
            let cutKeepsSetting = true;
            let underSetting = 0;
            for (let d = 0; d <= W; d += sixteenth) {
              const s = at(d);
              const t = onBlank.thicknessAt(s);
              worstUnderBoth = Math.max(worstUnderBoth, Math.min(tip, parallel(s)) - t);
              underSetting = Math.max(underSetting, tip - t);
              if (parallel(s) < tip) cutKeepsSetting = false;
            }
            if (cutKeepsSetting) worstUnderSetting = Math.max(worstUnderSetting, underSetting);
            else cutBelowSetting++;
          }
        }
      }
    }
    expect(boards).toBeGreaterThan(PICKABLE.length);
    expect(cutBelowSetting).toBeGreaterThan(0);
    expect(worstUnderBoth).toBeLessThanOrEqual(1e-9);
    expect(worstUnderSetting).toBeLessThanOrEqual(sixtyFourth);
  });

  it("makes a tip thicker than the parallel foil there as thick as set: Pin deck drops the tip rocker, Bottom lifts the deck above the blank's and fails (D-16)", () => {
    const preset = BOARD_PRESETS.find((p) => p.id === "shortboard")!;
    // The Shortboard's own pick was Marko Foam 6'4" TP until Phase 13 item 5 replaced it with the
    // founder's US Blanks 6'3"EA, whose tail is thick enough to leave nothing for this test to
    // prove. The old pick is still a real blank in the catalogue, so it is named here directly.
    const shortboardPrepared = prepareBlank(findBlank("Marko Foam", `6'4" TP`));
    const input: BoardOnBlankInput = {
      length: preset.outline.length,
      centerThickness: preset.foil.center,
      noseTip: preset.foil.noseTip,
      tailTip: preset.foil.tailTip,
      nose12Offset: mm(0),
      tail12Offset: mm(0),
      ...DEFAULT_BLANK_CUT,
    };
    const pin = boardOnBlank(shortboardPrepared, { ...input, tipStyle: "pinDeck" }, mm(0));
    const bottom = boardOnBlank(shortboardPrepared, { ...input, tipStyle: "bottom" }, mm(0));
    expect(pin.tipThinningAt(0)).toBeLessThan(0);
    expect(pin.thicknessAt(0)).toBe(input.tailTip);
    expect(pin.rockerAt(0)).toBeLessThan(bottom.rockerAt(0));
    expect(bottom.deckOffAt(0)).toBeCloseTo(input.deckSkin! + bottom.tipThinningAt(0), 12);
    expect(bottom.deckOffAt(0)).toBeLessThan(0);
    const result = fitAt(bottom, outline(bottom), mm(input.length / 2), rulesWith(inchesToMm(1)));
    expect(result.fits).toBe(false);
    expect(result.worst.kind).toBe("thin");
    expect(result.worst.station).toBeLessThanOrEqual(inchesToMm(1));
    // Only a runsOut worst ever carries a cause (Phase 13 item 4).
    expect(result.worst.cause).toBeUndefined();
  });

  it("puts a Deck fine-tune on the deck alone: the 12\" station moves by the tweak and the bottom and rocker stay put (D-13)", () => {
    const offset = inchesToMm(1 / 16);
    for (const p of [min, mm(0), max]) {
      const plain = boardOnBlank(prepared, board, p);
      const tuned = boardOnBlank(prepared, { ...board, fineTuneSurface: "deck", nose12Offset: offset }, p);
      expect(tuned.thicknessAt(L - W)).toBeCloseTo(tuned.derivedThicknessAt(L - W) + offset, 9);
      expect(tuned.thicknessAt(0)).toBe(plain.thicknessAt(0));
      expect(tuned.thicknessAt(L)).toBe(plain.thicknessAt(L));
      expect(tuned.thicknessAt(L / 2)).toBe(plain.thicknessAt(L / 2));
      expect(tuned.thicknessAt(W)).toBe(plain.thicknessAt(W));
      expect(tuned.deckOffAt(L - W)).toBeCloseTo(board.deckSkin! - offset, 9);
      for (const s of quarterStations(L)) {
        expect(tuned.rockerAt(s)).toBe(plain.rockerAt(s));
        expect(tuned.bottomOffAt(s)).toBe(plain.bottomOffAt(s));
      }
    }
  });

  it("puts a Bottom fine-tune on the bottom alone: the deck stays put and the rocker re-levels on its own low point (D-13)", () => {
    const offset = inchesToMm(1 / 8);
    const plain = boardOnBlank(prepared, { ...board, fineTuneSurface: "bottom" }, mm(0));
    const tuned = boardOnBlank(prepared, { ...board, fineTuneSurface: "bottom", tail12Offset: offset }, mm(0));
    for (const s of quarterStations(L)) expect(tuned.deckOffAt(s)).toBe(plain.deckOffAt(s));
    expect(tuned.bottomOffAt(W)).toBeCloseTo(tuned.centerGap - offset, 9);
    expect(tuned.thicknessAt(W)).toBeCloseTo(tuned.derivedThicknessAt(W) + offset, 9);
    let lowest = Infinity;
    for (let s = 0; s <= L; s += inchesToMm(1 / 64)) lowest = Math.min(lowest, tuned.rockerAt(s));
    expect(lowest).toBeGreaterThanOrEqual(-1e-3);
    expect(lowest).toBeLessThanOrEqual(1e-3);
  });

  it("gives the identical board on either fine-tune surface when both tweaks are zero (D-13)", () => {
    for (const tipStyle of TIP_STYLES) {
      const deck = boardOnBlank(prepared, { ...board, tipStyle, fineTuneSurface: "deck" }, max);
      const bottom = boardOnBlank(prepared, { ...board, tipStyle, fineTuneSurface: "bottom" }, max);
      for (const s of quarterStations(L)) {
        expect(bottom.rockerAt(s)).toBe(deck.rockerAt(s));
        expect(bottom.thicknessAt(s)).toBe(deck.thicknessAt(s));
        expect(bottom.deckOffAt(s)).toBe(deck.deckOffAt(s));
        expect(bottom.bottomOffAt(s)).toBe(deck.bottomOffAt(s));
      }
    }
  });

  it("fails the fit where a Deck tweak lifts the deck above the blank's deck (D-09)", () => {
    const plain = boardOnBlank(prepared, board, mm(0));
    expect(fitAt(plain, outline(plain), mm(L / 2), rulesWith(inchesToMm(1))).fits).toBe(true);
    const tuned = boardOnBlank(
      prepared,
      { ...board, fineTuneSurface: "deck", nose12Offset: mm(board.deckSkin! + inchesToMm(1 / 16)) },
      mm(0),
    );
    expect(tuned.deckOffAt(L - W)).toBeLessThan(0);
    const result = fitAt(tuned, outline(tuned), mm(L / 2), rulesWith(inchesToMm(1)));
    expect(result.fits).toBe(false);
    expect(result.worst.kind).toBe("thin");
    expect(Math.abs(result.worst.station - (L - W))).toBeLessThanOrEqual(inchesToMm(1));
  });

  it("fails the fit where the blank is too thin under the board's centre for the target and the skin — the bottom drops below the blank's (D-09)", () => {
    const plain = boardOnBlank(prepared, board, mm(0));
    const tooThick = mm(plain.blankThicknessAt(L / 2) - board.deckSkin! + inchesToMm(1 / 16));
    const onBlank = boardOnBlank(prepared, { ...board, centerThickness: tooThick }, mm(0));
    expect(onBlank.centerGap).toBeLessThan(0);
    for (const s of [W, L / 2, L - W]) expect(onBlank.bottomOffAt(s)).toBeLessThan(0);
    const result = fitAt(onBlank, outline(onBlank), mm(L / 2), rulesWith(inchesToMm(1)));
    expect(result.fits).toBe(false);
    expect(result.worst.kind).toBe("thin");
  });

  it("on realistic boards on every blank the list puts under FITS: never below zero, centre on target, tips on their settings", () => {
    const quarter = inchesToMm(1 / 4);
    const boards: { label: string; outline: OutlineSpec; length: Mm; tips: { noseTip: Mm; tailTip: Mm } }[] = [
      {
        label: "default",
        outline: DEFAULT_BOARD_SPEC.outline,
        length: DEFAULT_BOARD_SPEC.outline.length,
        tips: { noseTip: DEFAULT_FIT_DEFAULTS.noseTipThickness, tailTip: DEFAULT_FIT_DEFAULTS.tailTipThickness },
      },
      ...BOARD_PRESETS.map((preset) => ({
        label: preset.id,
        outline: preset.outline,
        length: preset.outline.length,
        tips: { noseTip: preset.foil.noseTip, tailTip: preset.foil.tailTip },
      })),
    ];
    let checked = 0;
    const problems: string[] = [];
    for (const { label, outline: spec, length, tips } of boards) {
      for (let c: number = inchesToMm(2); c <= inchesToMm(3) + 1e-9; c += quarter) {
        const ctx = fitContext(spec, length, mm(c), tips);
        for (const verdict of listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS).fits) {
          checked++;
          const onBlank = boardOnBlank(verdict.prepared, ctx.board, verdict.placement);
          const where = `${label} c=${c} ${keyOf(verdict.prepared.record)}`;
          if (Math.abs(onBlank.thicknessAt(length / 2) - c) > 1e-9) problems.push(`${where}: centre`);
          if (onBlank.thicknessAt(0) !== tips.tailTip) problems.push(`${where}: tail tip`);
          if (onBlank.thicknessAt(length) !== tips.noseTip) problems.push(`${where}: nose tip`);
          for (const s of quarterStations(length)) {
            if (onBlank.thicknessAt(s) < 0) problems.push(`${where}: below zero at ${s}`);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
    expect(problems).toEqual([]);
    // A whole-catalogue sweep, several lists deep: its own time limit, so a busy machine can't fail
    // it — the speed guard is "judges the whole catalogue for the default board in under 250 ms".
  }, 30_000);
});

describe("the fit check (R12, D-05)", () => {
  const blank = findBlank(MARKO_VENDOR, M_REGULAR);
  const prepared = prepareBlank(blank);
  const L = blank.lengthMm;
  const margin = inchesToMm(1);

  it("passes the M-Regular at full length with default tips and an outline 2\" narrower everywhere", () => {
    const onBlank = boardOnBlank(prepared, defaultBoard(blank, L, inchesToMm(2.5)), mm(0));
    const result = fitAt(onBlank, narrowerBy(onBlank, inchesToMm(2)), mm(L / 2), rulesWith(margin));
    expect(result.fits).toBe(true);
    expect(result.worst.amount).toBeLessThanOrEqual(0);
  });

  it("fails wide by the missing clearance where the board is only 1/2\" narrower than the blank", () => {
    const onBlank = boardOnBlank(prepared, defaultBoard(blank, L, inchesToMm(2.5)), mm(0));
    const tight = L / 2;
    const narrow = narrowerBy(onBlank, inchesToMm(2));
    const halfWidthAt = (s: Mm) => (s === tight ? onBlank.blankWidthAt(s) / 2 - inchesToMm(1 / 4) : narrow(s));
    const result = fitAt(onBlank, halfWidthAt, mm(tight), rulesWith(margin));
    expect(result.fits).toBe(false);
    expect(result.worst.kind).toBe("wide");
    expect(result.worst.station).toBe(tight);
    expect(result.worst.amount).toBeCloseTo(margin - inchesToMm(1 / 2), 9);
  });

  it("never checks width where the board has none — a rounded-nose blank's zero-width tip is not a failure", () => {
    const rounded = CATALOG.find((b) => isPickable(b) && b.stations[b.stations.length - 1].widthMm === 0)!;
    expect(rounded).toBeDefined();
    const roundedPrepared = prepareBlank(rounded);
    const Lr = rounded.lengthMm;
    const first = rounded.stations[0].thicknessMm!;
    const last = rounded.stations[rounded.stations.length - 1].thicknessMm!;
    const input: BoardOnBlankInput = {
      ...defaultBoard(rounded, Lr, roundedPrepared.centerThicknessMm - inchesToMm(1 / 2)),
      tailTip: mm(first / 2),
      noseTip: mm(last / 2),
    };
    const onBlank = boardOnBlank(roundedPrepared, input, mm(0));
    expect(onBlank.blankWidthAt(Lr)).toBe(0);
    const result = fitAt(onBlank, narrowerBy(onBlank, inchesToMm(2)), mm(Lr / 2), rulesWith(margin));
    expect(result.fits).toBe(true);
  });

  it("fails a board longer than its blank, where there is no foam at all (Pitfall 8)", () => {
    const longer = mm(L + inchesToMm(2));
    const onBlank = boardOnBlank(prepared, defaultBoard(blank, longer, inchesToMm(2.5)), mm(0));
    expect(onBlank.blankThicknessAt(0)).toBe(0);
    expect(onBlank.blankWidthAt(longer)).toBe(0);
    const result = fitAt(onBlank, narrowerBy(onBlank, inchesToMm(2)), mm(longer / 2), rulesWith(margin));
    expect(result.fits).toBe(false);
    expect(result.worst.kind).toBe("thin");
  });

  it("samples every quarter inch", () => {
    expect(FIT_SAMPLE_STEP_MM).toBe(inchesToMm(1 / 4));
    expect(BLANK_PLACEMENT_BUFFER_MM).toBe(inchesToMm(1 / 2));
  });
});

// ---------------------------------------------------------------------------------------------
// Judging the catalogue (11-03). Every length and thickness below is read from a catalogue record
// or computed from the settings; blank names appear only to FIND the two blanks the SPEC names.
// ---------------------------------------------------------------------------------------------

/** Every blank the maths can prepare — pickable or not — so the pickable filter is really tested. */
const PREPARED_ALL: PreparedBlank[] = CATALOG.flatMap((blank) => {
  try {
    return [prepareBlank(blank)];
  } catch {
    return [];
  }
});

const DEFAULT_SETTINGS: FitSettings = toFitSettings(DEFAULT_FIT_DEFAULTS);
const SIXTEENTH_MM = inchesToMm(1 / 16);
const QUARTER_MM = inchesToMm(1 / 4);
/**
 * How much a blank's printed centre must stand above the target centre out of the box (Phase 12
 * D-10): the board's Deck Skin plus one pass of the Planer Max Depth — both read from the defaults.
 */
const DEFAULT_CENTRE_FLOOR = mm(DEFAULT_BLANK_CUT.deckSkin + DEFAULT_SETTINGS.planerMaxDepth);

/** The floor check's view of a board: its length, target centre and its own Deck Skin. */
function floorBoard(length: Mm, centerThickness: Mm, deckSkin: Mm = DEFAULT_BLANK_CUT.deckSkin) {
  return { length, centerThickness, deckSkin };
}

/** A board built from an outline at the given length and centre, with the given tips. */
function fitContext(
  outline: OutlineSpec,
  length: Mm,
  centre: Mm,
  tips: { noseTip: Mm; tailTip: Mm } = {
    noseTip: DEFAULT_FIT_DEFAULTS.noseTipThickness,
    tailTip: DEFAULT_FIT_DEFAULTS.tailTipThickness,
  },
): BoardFitContext {
  const geometry = buildOutline({ ...outline, length });
  return {
    board: {
      length,
      centerThickness: centre,
      noseTip: tips.noseTip,
      tailTip: tips.tailTip,
      nose12Offset: mm(0),
      tail12Offset: mm(0),
      ...DEFAULT_BLANK_CUT,
    },
    halfWidthAt: (s: Mm) => sampleOutline(geometry, s),
    widePointStation: geometry.widePointStation,
  };
}

/** The default outline at a given length and centre, default tips. */
function defaultContext(lengthIn: number, centreIn: number): BoardFitContext {
  return fitContext(DEFAULT_BOARD_SPEC.outline, inchesToMm(lengthIn), inchesToMm(centreIn));
}

/** The same board with both Thinning Starts set by hand at 6", the nearest to a tip a shaper may set them. */
function startsAtSix(ctx: BoardFitContext): BoardFitContext {
  return {
    ...ctx,
    board: { ...ctx.board, noseThinningStart: THINNING_START_MIN_MM, tailThinningStart: THINNING_START_MIN_MM },
  };
}

/** The boards the property-style tests sweep: the default board at 72" and 70", and every preset. */
function sweepContexts(): { label: string; ctx: BoardFitContext }[] {
  return [
    { label: `default 72"`, ctx: defaultContext(72, 2.5) },
    { label: `default 70"`, ctx: defaultContext(70, 2.5) },
    ...BOARD_PRESETS.map((preset) => ({
      label: preset.id,
      ctx: fitContext(preset.outline, preset.outline.length, preset.foil.center, {
        noseTip: preset.foil.noseTip,
        tailTip: preset.foil.tailTip,
      }),
    })),
  ];
}

const keyOf = (record: Pick<BlankRecord, "vendor" | "name">) => `${record.vendor} ${record.name}`;
const listedKeys = (result: BlankListResult) =>
  [...result.fits, ...result.wontFit].map((verdict) => keyOf(verdict.prepared.record));

/** The fit check exactly as the list runs it, at one placement. */
function fitHere(prepared: PreparedBlank, ctx: BoardFitContext, settings: FitSettings, placement: number) {
  return fitAt(
    boardOnBlank(prepared, ctx.board, mm(placement)),
    ctx.halfWidthAt,
    ctx.widePointStation,
    settings,
  );
}

/** Every placement on the 1/16" grid (multiples of 1/16" from centre) inside the slider's range. */
function sixteenthGrid(prepared: PreparedBlank, boardLength: Mm): number[] {
  const { min, max } = placementRange(prepared.lengthMm, boardLength);
  const first = Math.ceil(min / SIXTEENTH_MM - 1e-9);
  const last = Math.floor(max / SIXTEENTH_MM + 1e-9);
  const grid: number[] = [];
  for (let i = first; i <= last; i++) grid.push(i * SIXTEENTH_MM);
  return grid;
}

describe("judging the catalogue (D-04, D-06, D-07)", () => {
  const mRegular = findBlank(MARKO_VENDOR, M_REGULAR);
  const arcticSb = findBlank("Arctic Foam", `5'8" SB`);

  it(`R2: a 5'10" board at 2 1/2" lists Marko 6'0" M-Regular, not Arctic 5'8" SB, and the settings move the floors`, () => {
    const ctx = defaultContext(70, 2.5);
    // The catalogue's own figures decide which side of the floor each blank lands — read, not typed.
    expect(mRegular.lengthMm).toBeGreaterThanOrEqual(ctx.board.length + DEFAULT_SETTINGS.extraLength);
    expect(arcticSb.lengthMm).toBeLessThan(ctx.board.length + DEFAULT_SETTINGS.extraLength);

    const listed = listedKeys(listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS));
    expect(listed).toContain(keyOf(mRegular));
    expect(listed).not.toContain(keyOf(arcticSb));

    const longer: FitSettings = {
      ...DEFAULT_SETTINGS,
      extraLength: mm(DEFAULT_SETTINGS.extraLength + inchesToMm(3)),
    };
    expect(listedKeys(listBlanks(PREPARED_ALL, ctx, longer))).not.toContain(keyOf(mRegular));

    // A planer pass deep enough that M-Regular's centre can't hold the skin and one pass any more:
    // since quick 261015-ve9 (D-07) it is LISTED in WON'T FIT, too thin by that sixteenth, not hidden.
    const mRegularCentre = prepareBlank(mRegular).centerThicknessMm;
    const thicker: FitSettings = {
      ...DEFAULT_SETTINGS,
      planerMaxDepth: mm(mRegularCentre - ctx.board.centerThickness - DEFAULT_BLANK_CUT.deckSkin + SIXTEENTH_MM),
    };
    const thickerList = listBlanks(PREPARED_ALL, ctx, thicker);
    expect(thickerList.fits.map((v) => keyOf(v.prepared.record))).not.toContain(keyOf(mRegular));
    const greyed = thickerList.wontFit.find((v) => keyOf(v.prepared.record) === keyOf(mRegular));
    expect(greyed).toBeDefined();
    expect(greyed!.centerShortBy).toBeCloseTo(SIXTEENTH_MM, 9);
    expect(greyed!.placement).toBe(0);
  });

  it("Pitfall 6: a board exactly Extra Length shorter than a blank lists it, even with float noise; a millimetre longer hides it", () => {
    const prepared = prepareBlank(mRegular);
    const boundary = prepared.lengthMm - DEFAULT_SETTINGS.extraLength;
    const centre = inchesToMm(2.5);
    for (const length of [boundary, boundary + 1e-9, boundary - 1e-9]) {
      const check = floorCheck(prepared, floorBoard(mm(length), centre), DEFAULT_SETTINGS);
      expect(check.passes).toBe(true);
      expect(check.lengthShortBy).toBeNull();
      const ctx = fitContext(DEFAULT_BOARD_SPEC.outline, mm(length), centre);
      expect(listedKeys(listBlanks([prepared], ctx, DEFAULT_SETTINGS))).toEqual([keyOf(mRegular)]);
    }
    const tooLong = floorCheck(prepared, floorBoard(mm(boundary + 1), centre), DEFAULT_SETTINGS);
    expect(tooLong.passes).toBe(false);
    expect(tooLong.lengthShortBy).toBeCloseTo(1, 9);
    const ctx = fitContext(DEFAULT_BOARD_SPEC.outline, mm(boundary + 1), centre);
    expect(listedKeys(listBlanks([prepared], ctx, DEFAULT_SETTINGS))).toEqual([]);

    // The centre floor, the same way: exactly on it passes, a millimetre over fails by that much.
    const centreBoundary = prepared.centerThicknessMm - DEFAULT_CENTRE_FLOOR;
    const onCentre = floorCheck(prepared, floorBoard(inchesToMm(60), mm(centreBoundary + 1e-9)), DEFAULT_SETTINGS);
    expect(onCentre.passes).toBe(true);
    expect(onCentre.centerShortBy).toBeNull();
    const overCentre = floorCheck(prepared, floorBoard(inchesToMm(60), mm(centreBoundary + 1)), DEFAULT_SETTINGS);
    expect(overCentre.passes).toBe(false);
    expect(overCentre.lengthShortBy).toBeNull();
    expect(overCentre.centerShortBy).toBeCloseTo(1, 9);
    expect(FLOOR_EPSILON_MM).toBe(1e-6);

    // The list reads the centre boundary the same way (quick 261015-ve9, D-07): exactly on the floor
    // the blank is judged normally; a millimetre over, it is listed too thin by that millimetre.
    const onList = listBlanks(
      [prepared],
      fitContext(DEFAULT_BOARD_SPEC.outline, inchesToMm(60), mm(centreBoundary + 1e-9)),
      DEFAULT_SETTINGS,
    );
    const onVerdict = [...onList.fits, ...onList.wontFit];
    expect(onVerdict).toHaveLength(1);
    expect(onVerdict[0].centerShortBy).toBeUndefined();
    const overList = listBlanks(
      [prepared],
      fitContext(DEFAULT_BOARD_SPEC.outline, inchesToMm(60), mm(centreBoundary + 1)),
      DEFAULT_SETTINGS,
    );
    expect(overList.fits).toEqual([]);
    expect(overList.wontFit).toHaveLength(1);
    expect(overList.wontFit[0].centerShortBy).toBeCloseTo(1, 9);
  });

  it("floorCheck reports how short and how thin, and null for a floor that passes", () => {
    const prepared = prepareBlank(mRegular);
    const inch = inchesToMm(1);
    const eighth = inchesToMm(1 / 8);
    const length = mm(prepared.lengthMm - DEFAULT_SETTINGS.extraLength + inch);
    const centre = mm(prepared.centerThicknessMm - DEFAULT_CENTRE_FLOOR + eighth);
    const both = floorCheck(prepared, floorBoard(length, centre), DEFAULT_SETTINGS);
    expect(both.passes).toBe(false);
    expect(both.lengthShortBy).toBeCloseTo(inch, 9);
    expect(both.centerShortBy).toBeCloseTo(eighth, 9);
    const fine = floorCheck(prepared, floorBoard(inchesToMm(60), inchesToMm(2)), DEFAULT_SETTINGS);
    expect(fine).toEqual({ passes: true, lengthShortBy: null, centerShortBy: null });
  });

  it("D-10: out of the box the centre floor is the target + 1/4\" — the 1/8\" Deck Skin and one 1/8\" planer pass", () => {
    expect(DEFAULT_CENTRE_FLOOR).toBeCloseTo(inchesToMm(1 / 4), 9);
    // A blank thinner than centre + skin + one pass at its printed centre is greyed as too thin
    // (quick 261015-ve9, D-07 — it used to be hidden); exactly on it is judged normally.
    const prepared = prepareBlank(mRegular);
    const onFloor = mm(prepared.centerThicknessMm - DEFAULT_CENTRE_FLOOR);
    const list = (centre: Mm) =>
      listBlanks([prepared], fitContext(DEFAULT_BOARD_SPEC.outline, inchesToMm(70), centre), DEFAULT_SETTINGS);
    expect(listedKeys(list(onFloor))).toEqual([keyOf(mRegular)]);
    expect([...list(onFloor).fits, ...list(onFloor).wontFit][0].centerShortBy).toBeUndefined();
    const thin = list(mm(onFloor + SIXTEENTH_MM));
    expect(thin.fits).toEqual([]);
    expect(thin.wontFit.map((v) => keyOf(v.prepared.record))).toEqual([keyOf(mRegular)]);
    expect(thin.wontFit[0].centerShortBy).toBeCloseTo(SIXTEENTH_MM, 9);
    const under = floorCheck(prepared, floorBoard(inchesToMm(70), mm(onFloor + SIXTEENTH_MM)), DEFAULT_SETTINGS);
    expect(under.passes).toBe(false);
    expect(under.lengthShortBy).toBeNull();
    expect(under.centerShortBy).toBeCloseTo(SIXTEENTH_MM, 9);
  });

  it("D-10: a thicker Deck Skin on the board raises the centre floor by exactly as much", () => {
    const prepared = prepareBlank(mRegular);
    const centre = mm(prepared.centerThicknessMm - DEFAULT_CENTRE_FLOOR);
    const thickerSkin = mm(DEFAULT_BLANK_CUT.deckSkin + SIXTEENTH_MM);
    expect(floorCheck(prepared, floorBoard(inchesToMm(70), centre), DEFAULT_SETTINGS).passes).toBe(true);
    const raised = floorCheck(prepared, floorBoard(inchesToMm(70), centre, thickerSkin), DEFAULT_SETTINGS);
    expect(raised.passes).toBe(false);
    expect(raised.centerShortBy).toBeCloseTo(SIXTEENTH_MM, 9);

    // The list reads the skin from the board it is handed: the same board with the thicker skin
    // greys M-Regular as too thin (quick 261015-ve9, D-07), and the length floor alone decides what
    // is listed, so both skins list the same blanks.
    const ctx = fitContext(DEFAULT_BOARD_SPEC.outline, inchesToMm(70), centre);
    const thickCtx: BoardFitContext = { ...ctx, board: { ...ctx.board, deckSkin: thickerSkin } };
    const withDefault = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
    const withThicker = listBlanks(PREPARED_ALL, thickCtx, DEFAULT_SETTINGS);
    const tooThin = (list: BlankListResult) =>
      list.wontFit.filter((v) => v.centerShortBy !== undefined).map((v) => keyOf(v.prepared.record));
    expect(tooThin(withDefault)).not.toContain(keyOf(mRegular));
    expect(tooThin(withThicker)).toContain(keyOf(mRegular));
    expect([...listedKeys(withThicker)].sort()).toEqual([...listedKeys(withDefault)].sort());
    for (const key of tooThin(withDefault)) expect(tooThin(withThicker)).toContain(key);
  });

  it("D-10: a deeper Planer Max Depth raises the centre floor by exactly as much", () => {
    const prepared = prepareBlank(mRegular);
    const centre = mm(prepared.centerThicknessMm - DEFAULT_CENTRE_FLOOR);
    const deeper: FitSettings = { ...DEFAULT_SETTINGS, planerMaxDepth: mm(DEFAULT_SETTINGS.planerMaxDepth + SIXTEENTH_MM) };
    const raised = floorCheck(prepared, floorBoard(inchesToMm(70), centre), deeper);
    expect(raised.passes).toBe(false);
    expect(raised.centerShortBy).toBeCloseTo(SIXTEENTH_MM, 9);
  });

  it("D-10: for the default board the list only grows against Phase 11's 3/8\" Extra Center Thickness rule", () => {
    // Phase 11's floor, restated here only to compare against: printed centre ≥ target + 3/8".
    const oldCentreFloor = inchesToMm(3 / 8);
    expect(DEFAULT_CENTRE_FLOOR).toBeLessThan(oldCentreFloor);
    let grewSomewhere = false;
    for (const centreIn of [2.25, 2.5, 2.75, 3]) {
      const ctx = defaultContext(72, centreIn);
      const listed = listedKeys(listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS));
      const oldListed = PREPARED_ALL.filter(
        (p) =>
          isPickable(p.record) &&
          p.lengthMm >= ctx.board.length + DEFAULT_SETTINGS.extraLength - FLOOR_EPSILON_MM &&
          p.centerThicknessMm >= ctx.board.centerThickness + oldCentreFloor - FLOOR_EPSILON_MM,
      ).map((p) => keyOf(p.record));
      for (const key of oldListed) expect(listed).toContain(key);
      if (listed.length > oldListed.length) grewSomewhere = true;
    }
    expect(grewSomewhere).toBe(true);
  });

  it("D-07: across the default board and every preset, each fitting verdict sits at the fitting 1/16\" placement closest to centre", () => {
    // No placement parameter at all, so a slider move cannot recompute a verdict (R14).
    expect(judgeBlank.length).toBe(3);
    expect(listBlanks.length).toBe(3);

    let checked = 0;
    for (const { ctx } of sweepContexts()) {
      const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
      for (const verdict of result.fits) {
        checked++;
        const p = verdict.placement;
        expect(fitHere(verdict.prepared, ctx, DEFAULT_SETTINGS, p).fits).toBe(true);
        if (Math.abs(p) < 1e-9) continue;
        // No 1/16" placement closer to centre, on either side, fits.
        for (const g of sixteenthGrid(verdict.prepared, ctx.board.length)) {
          if (Math.abs(g) < Math.abs(p) - 1e-9) {
            expect(fitHere(verdict.prepared, ctx, DEFAULT_SETTINGS, g).fits).toBe(false);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it(`D-07: the default 72" board at 2 1/2" — the 1/16" step nearer centre never fits`, () => {
    const ctx = defaultContext(72, 2.5);
    const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
    expect(result.fits.length).toBeGreaterThan(0);
    for (const verdict of result.fits) {
      const p = verdict.placement;
      if (Math.abs(p) < 1e-9) continue;
      const nearer = p - Math.sign(p) * SIXTEENTH_MM;
      expect(fitHere(verdict.prepared, ctx, DEFAULT_SETTINGS, nearer).fits).toBe(false);
    }
  });

  it("D-06: a WON'T FIT blank passed both floors and is judged at its nearly-fits placement — or is too thin at its centre, read centred (261015-ve9)", () => {
    let wontFit = 0;
    let tooThin = 0;
    for (const { ctx } of sweepContexts()) {
      const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
      for (const verdict of result.wontFit) {
        const { prepared } = verdict;
        const L = ctx.board.length;
        const floor = floorCheck(prepared, ctx.board, DEFAULT_SETTINGS);
        expect(floor.lengthShortBy).toBeNull();
        if (verdict.centerShortBy !== undefined) {
          // Too thin at the centre (D-07, P-1): never searched, read centred, the centre shortfall.
          tooThin++;
          expect(verdict.centerShortBy).toBe(floor.centerShortBy);
          expect(verdict).toEqual({
            prepared,
            fits: false,
            placement: 0,
            worst: { kind: "thin", station: L / 2, amount: floor.centerShortBy },
            centerShortBy: floor.centerShortBy,
          });
          continue;
        }
        wontFit++;
        expect(floor.passes).toBe(true);
        expect(verdict.fits).toBe(false);
        expect(verdict.worst.amount).toBeGreaterThan(FIT_EPSILON_MM);
        expect(verdict.worst.station).toBeGreaterThanOrEqual(0);
        expect(verdict.worst.station).toBeLessThanOrEqual(L);
        const range = placementRange(prepared.lengthMm, L);
        expect(verdict.placement).toBeGreaterThanOrEqual(range.min);
        expect(verdict.placement).toBeLessThanOrEqual(range.max);
        // The reading is exactly the fit check at that placement...
        expect(fitHere(prepared, ctx, DEFAULT_SETTINGS, verdict.placement)).toEqual({
          fits: false,
          worst: verdict.worst,
        });
        // ...no quarter-inch placement fits, and none reads a smaller worst shortfall.
        for (const g of sixteenthGrid(prepared, L)) {
          if (Math.abs(Math.round(g / QUARTER_MM) * QUARTER_MM - g) > 1e-6) continue;
          const here = fitHere(prepared, ctx, DEFAULT_SETTINGS, g);
          expect(here.fits).toBe(false);
          expect(verdict.worst.amount).toBeLessThanOrEqual(here.worst.amount + 1e-9);
        }
      }
      for (const verdict of result.fits) {
        expect(verdict.fits).toBe(true);
        expect(verdict.worst.amount).toBeLessThanOrEqual(FIT_EPSILON_MM);
      }
    }
    expect(wontFit).toBeGreaterThan(0);
    expect(tooThin).toBeGreaterThan(0);
  });

  it("orders both groups by length, shortest first, ties by name", () => {
    const inOrder = (verdicts: readonly BlankVerdict[]) => {
      for (let i = 1; i < verdicts.length; i++) {
        const a = verdicts[i - 1].prepared;
        const b = verdicts[i].prepared;
        expect(a.lengthMm).toBeLessThanOrEqual(b.lengthMm);
        if (a.lengthMm === b.lengthMm) expect(a.record.name <= b.record.name).toBe(true);
      }
    };
    for (const { ctx } of sweepContexts()) {
      const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
      inOrder(result.fits);
      inOrder(result.wontFit);
    }
  });

  it("lists only pickable blanks, whatever it is handed", () => {
    const notPickable = CATALOG.filter((blank) => !isPickable(blank)).map(keyOf);
    expect(notPickable.length).toBeGreaterThan(0);
    for (const { ctx } of [{ ctx: defaultContext(60, 2) }, ...sweepContexts()]) {
      const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
      for (const key of listedKeys(result)) expect(notPickable).not.toContain(key);
      for (const verdict of [...result.fits, ...result.wontFit]) {
        expect(isPickable(verdict.prepared.record)).toBe(true);
      }
    }
  });

  // The two "judges the whole catalogue" tests below once asserted a 250 ms limit; it failed on a busy machine and is gone
  // (quick 261114-118, IN-05). What each one proves besides speed is kept.
  it("judges the whole catalogue for the default board", () => {
    const ctx = defaultContext(72, 2.5);
    const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
    expect(result.fits.length + result.wontFit.length).toBeGreaterThan(0);
  });

  it("judgeBlank reads the same verdict listBlanks does (for every blank listBlanks searches)", () => {
    const ctx = defaultContext(70, 2.5);
    const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
    // A blank too thin at its centre is listed without a search (P-1), so judgeBlank is not its reading.
    const searched = [...result.wontFit, ...result.fits].filter((v) => v.centerShortBy === undefined);
    for (const verdict of searched.slice(0, 20)) {
      expect(judgeBlank(verdict.prepared, ctx, DEFAULT_SETTINGS)).toEqual(verdict);
    }
  });

  it("catalogueExtremes reads the longest blank and the thickest centre over pickable blanks", () => {
    const pickable = PREPARED_ALL.filter((p) => isPickable(p.record));
    const extremes = catalogueExtremes(PREPARED_ALL);
    expect(extremes.longest).toBe(Math.max(...pickable.map((p) => p.lengthMm)));
    expect(extremes.thickestCenter).toBe(Math.max(...pickable.map((p) => p.centerThicknessMm)));
  });

  describe("an empty list says the length floor emptied it; a list of only too-thin blanks says why (261015-ve9)", () => {
    const extremes = catalogueExtremes(PREPARED_ALL);

    it("null whenever something is listed, and no too-thin reason when a listed blank is thick enough", () => {
      const result = listBlanks(PREPARED_ALL, defaultContext(72, 2.5), DEFAULT_SETTINGS);
      expect(result.emptyReason).toBeNull();
      expect(result.tooThinReason).toBeNull();
    });

    it("thickness — a centre above every blank's centre less the Deck Skin and one planer pass lists every long-enough blank greyed", () => {
      const centre = mm(extremes.thickestCenter - DEFAULT_CENTRE_FLOOR + SIXTEENTH_MM);
      const ctx = fitContext(DEFAULT_BOARD_SPEC.outline, inchesToMm(72), centre);
      const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
      expect(result.fits).toEqual([]);
      const longEnough = PREPARED_ALL.filter(
        (p) => isPickable(p.record) && floorCheck(p, ctx.board, DEFAULT_SETTINGS).lengthShortBy === null,
      );
      expect(result.wontFit).toHaveLength(longEnough.length);
      for (const verdict of result.wontFit) expect(verdict.centerShortBy).toBeDefined();
      expect(result.emptyReason).toBeNull();
      expect(result.tooThinReason).toBe("thickness");
    });

    it("length — a board longer than every blank less Extra Length", () => {
      const ctx = defaultContext(72, 2.5);
      const settings: FitSettings = {
        ...DEFAULT_SETTINGS,
        extraLength: mm(extremes.longest - ctx.board.length + inchesToMm(1)),
      };
      const result = listBlanks(PREPARED_ALL, ctx, settings);
      expect(result.fits).toEqual([]);
      expect(result.wontFit).toEqual([]);
      expect(result.emptyReason).toBe("length");
      expect(result.tooThinReason).toBeNull();
    });

    it("length wins even when the centre floor fails too — nothing is listed, so no too-thin reason", () => {
      const centre = mm(extremes.thickestCenter - DEFAULT_CENTRE_FLOOR + SIXTEENTH_MM);
      const ctx = fitContext(DEFAULT_BOARD_SPEC.outline, inchesToMm(72), centre);
      const settings: FitSettings = {
        ...DEFAULT_SETTINGS,
        extraLength: mm(extremes.longest - ctx.board.length + inchesToMm(1)),
      };
      const result = listBlanks(PREPARED_ALL, ctx, settings);
      expect(result.emptyReason).toBe("length");
      expect(result.tooThinReason).toBeNull();
    });

    it("both — each floor alone leaves blanks, but no blank passes both: the long one is listed greyed", () => {
      // The catalogue's longest blank is also among its thickest, so "both" needs a pair of real
      // blanks where the longer one is the thinner: floors set so only the long one is long enough
      // and only the thick one is thick enough.
      const ctx = defaultContext(72, 2.5);
      const pickable = PREPARED_ALL.filter((p) => isPickable(p.record));
      let pair: [PreparedBlank, PreparedBlank] | null = null;
      for (const long of pickable) {
        const thick = pickable.find(
          (p) => p.lengthMm < long.lengthMm && p.centerThicknessMm > long.centerThicknessMm,
        );
        if (thick) {
          pair = [long, thick];
          break;
        }
      }
      expect(pair).not.toBeNull();
      const [long, thick] = pair!;
      const settings: FitSettings = {
        ...DEFAULT_SETTINGS,
        extraLength: mm(long.lengthMm - ctx.board.length),
        planerMaxDepth: mm(thick.centerThicknessMm - ctx.board.centerThickness - DEFAULT_BLANK_CUT.deckSkin),
      };
      const result = listBlanks([long, thick], ctx, settings);
      expect(result.fits).toEqual([]);
      expect(result.wontFit.map((v) => keyOf(v.prepared.record))).toEqual([keyOf(long.record)]);
      expect(result.wontFit[0].centerShortBy).toBeDefined();
      expect(result.emptyReason).toBeNull();
      expect(result.tooThinReason).toBe("both");
    });
  });

  describe("the default 6'0\" board at its own centre (261015-ve9, D-07)", () => {
    const outline = DEFAULT_BOARD_SPEC.outline;
    const ctx = fitContext(outline, outline.length, DEFAULT_BOARD_SPEC.foil.center);

    it("lists every blank passing the length floor; the too-thin ones are exactly those failing the centre floor", () => {
      const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
      const pickable = PREPARED_ALL.filter((p) => isPickable(p.record));
      const floors = pickable.map((p) => floorCheck(p, ctx.board, DEFAULT_SETTINGS));
      const longEnough = floors.filter((f) => f.lengthShortBy === null).length;
      const thinOnly = floors.filter((f) => f.lengthShortBy === null && f.centerShortBy !== null).length;
      expect(result.fits.length + result.wontFit.length).toBe(longEnough);
      expect(result.wontFit.filter((v) => v.centerShortBy !== undefined)).toHaveLength(thinOnly);
      for (const verdict of result.fits) {
        expect(floorCheck(verdict.prepared, ctx.board, DEFAULT_SETTINGS).passes).toBe(true);
        expect(verdict.centerShortBy).toBeUndefined();
      }
    });

    it("a blank failing the length floor is never listed, whatever its centre", () => {
      const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
      const listed = new Set(listedKeys(result));
      for (const p of PREPARED_ALL) {
        if (floorCheck(p, ctx.board, DEFAULT_SETTINGS).lengthShortBy !== null) {
          expect(listed.has(keyOf(p.record))).toBe(false);
        }
      }
    });

    it("too-thin verdicts sort with the other WON'T FIT verdicts, by length then name — the default board and every preset", () => {
      let mixed = 0;
      for (const { ctx: board } of sweepContexts()) {
        const result = listBlanks(PREPARED_ALL, board, DEFAULT_SETTINGS);
        const thin = result.wontFit.some((v) => v.centerShortBy !== undefined);
        const searched = result.wontFit.some((v) => v.centerShortBy === undefined);
        if (thin && searched) mixed++;
        for (let i = 1; i < result.wontFit.length; i++) {
          const a = result.wontFit[i - 1].prepared;
          const b = result.wontFit[i].prepared;
          expect(a.lengthMm).toBeLessThanOrEqual(b.lengthMm);
          if (a.lengthMm === b.lengthMm) expect(a.record.name <= b.record.name).toBe(true);
        }
      }
      expect(mixed).toBeGreaterThan(0);
    });

    it("nearestFit never offers a too-thin blank", () => {
      const thick = mm(DEFAULT_BOARD_SPEC.foil.center + inchesToMm(1));
      const thickCtx = fitContext(outline, outline.length, thick);
      const list = listBlanks(PREPARED_ALL, thickCtx, DEFAULT_SETTINGS);
      const thin = new Set(list.wontFit.filter((v) => v.centerShortBy !== undefined).map((v) => keyOf(v.prepared.record)));
      expect(thin.size).toBeGreaterThan(0);
      for (const current of [...list.fits.slice(0, 5), ...list.wontFit.slice(0, 5)]) {
        const offer = nearestFit(current.prepared.record, list.fits, thick);
        if (offer) expect(thin.has(keyOf(offer.prepared.record))).toBe(false);
        // Handing in the whole list by mistake still never offers a too-thin blank.
        const anyOffer = nearestFit(current.prepared.record, [...list.fits, ...list.wontFit], thick);
        if (anyOffer) expect(thin.has(keyOf(anyOffer.prepared.record))).toBe(false);
      }
    });
  });

  describe("longEnoughByMaker and blankTipRockers (261015-ve9)", () => {
    it("counts, per maker, the pickable blanks passing the length floor — and they sum to what is listed", () => {
      const outline = DEFAULT_BOARD_SPEC.outline;
      const ctx = fitContext(outline, outline.length, DEFAULT_BOARD_SPEC.foil.center);
      const counts = longEnoughByMaker(PREPARED_ALL, ctx.board.length, DEFAULT_SETTINGS.extraLength);
      for (const [vendor, count] of counts) {
        const expected = PREPARED_ALL.filter(
          (p) =>
            p.record.vendor === vendor &&
            isPickable(p.record) &&
            lengthShortBy(p, ctx.board.length, DEFAULT_SETTINGS.extraLength) === null,
        ).length;
        expect(count).toBe(expected);
      }
      expect(counts.size).toBeGreaterThan(1);
      const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
      const sum = [...counts.values()].reduce((a, b) => a + b, 0);
      expect(sum).toBe(result.fits.length + result.wontFit.length);
    });

    it("lengthShortBy is floorCheck's length half", () => {
      for (const p of PREPARED_ALL.slice(0, 40)) {
        for (const lengthIn of [60, 72, 90]) {
          const board = floorBoard(inchesToMm(lengthIn), inchesToMm(2.5));
          expect(lengthShortBy(p, board.length, DEFAULT_SETTINGS.extraLength)).toBe(
            floorCheck(p, board, DEFAULT_SETTINGS).lengthShortBy,
          );
        }
      }
    });

    // The founder overruled P-6 on 2026-10-16: a card quotes the catalogue's printed N0 / T0 rocker,
    // the same figure its station table's Rocker row prints, and only falls back to the levelled
    // curve's tip where the catalogue printed no rocker at that tip.
    it("blankTipRockers reads the catalogue's printed N0 / T0 rocker, exactly as the station table prints it", () => {
      let printed = 0;
      for (const p of PREPARED_ALL) {
        const tips = blankTipRockers(p);
        const table = printedBlankStations(p.record);
        const raw = findBlank(p.record.vendor, p.record.name);
        const rawN0 = raw.stations.find((s) => s.label === "N0")?.rockerMm ?? null;
        const rawT0 = raw.stations.find((s) => s.label === "T0")?.rockerMm ?? null;
        if (table.noseTip.rocker !== null) {
          printed++;
          expect(tips.nose).toBe(table.noseTip.rocker);
          expect(tips.nose).toBe(rawN0);
        } else {
          expect(tips.nose).toBe(p.rocker.sample(p.lengthMm));
        }
        if (table.tailTip.rocker !== null) {
          expect(tips.tail).toBe(table.tailTip.rocker);
          expect(tips.tail).toBe(rawT0);
        } else {
          expect(tips.tail).toBe(p.rocker.sample(0));
        }
        expect(tips.nose).toBeGreaterThanOrEqual(-1e-9);
        expect(tips.tail).toBeGreaterThanOrEqual(-1e-9);
      }
      expect(printed).toBeGreaterThan(100);
    });

    it(`Marko 10'2" M: the printed N0 wins over the levelled nose, which sits lower by the printed C rocker`, () => {
      const p = prepareBlank(findBlank(MARKO_VENDOR, `10'2" M`));
      const table = printedBlankStations(p.record);
      const tips = blankTipRockers(p);
      const levelledNose = p.rocker.sample(p.lengthMm);
      // The catalogue's lowest printed rocker here is not 0 (C prints above the bottom), so the two
      // numbers differ — the case that tells the printed figure from the levelled one.
      expect(table.center.rocker).not.toBeNull();
      expect(table.center.rocker!).toBeGreaterThan(0);
      expect(tips.nose).toBe(table.noseTip.rocker);
      expect(Math.abs(tips.nose - levelledNose)).toBeGreaterThan(1);
      expect(tips.nose).toBeGreaterThan(levelledNose);
    });

    it("a tip the catalogue prints no rocker for falls back to the levelled curve's tip", () => {
      const p = PREPARED_ALL.find((b) => b.record.stations.some((s) => s.label === "N0" && s.rockerMm !== null))!;
      const stripped = {
        ...p,
        record: {
          ...p.record,
          stations: p.record.stations.map((s) => (s.label === "N0" || s.label === "T0" ? { ...s, rockerMm: null } : s)),
        },
      };
      const tips = blankTipRockers(stripped);
      expect(tips.nose).toBe(p.rocker.sample(p.lengthMm));
      expect(tips.tail).toBe(p.rocker.sample(0));
      // A printed 0 stays 0 rather than falling through to the curve.
      const zeroed = {
        ...p,
        record: { ...p.record, stations: p.record.stations.map((s) => (s.label === "T0" ? { ...s, rockerMm: mm(0) } : s)) },
      };
      expect(blankTipRockers(zeroed).tail).toBe(0);
    });
  });
});

describe("the offer and the rescue (D-08, R6)", () => {
  /** The offer's properties (Pitfall 12): fits, is not the current blank, and nothing is closer. */
  function expectClosestOffer(
    offer: BlankVerdict,
    current: Pick<BlankRecord, "vendor" | "name" | "lengthMm">,
    fits: readonly BlankVerdict[],
    target: Mm,
  ) {
    expect(offer.fits).toBe(true);
    expect(keyOf(offer.prepared.record)).not.toBe(keyOf(current));
    const gap = Math.abs(offer.prepared.lengthMm - current.lengthMm);
    const spare = offer.prepared.centerThicknessMm - target;
    for (const other of fits) {
      if (keyOf(other.prepared.record) === keyOf(current)) continue;
      const otherGap = Math.abs(other.prepared.lengthMm - current.lengthMm);
      expect(otherGap).toBeGreaterThanOrEqual(gap - 1e-9);
      // Same length gap: the offer leaves no more spare foam at the centre.
      if (Math.abs(otherGap - gap) <= 1e-9) {
        expect(spare).toBeLessThanOrEqual(other.prepared.centerThicknessMm - target + 1e-9);
      }
    }
  }

  it("R6: M-Regular stops passing the centre floor, and the offer is the closest-length blank that fits", () => {
    const mRegular = findBlank(MARKO_VENDOR, M_REGULAR);
    const prepared = prepareBlank(mRegular);
    const before = defaultContext(70, 2.5);
    expect(listedKeys(listBlanks(PREPARED_ALL, before, DEFAULT_SETTINGS))).toContain(keyOf(mRegular));

    const centre = mm(prepared.centerThicknessMm - DEFAULT_CENTRE_FLOOR + SIXTEENTH_MM);
    const after = fitContext(DEFAULT_BOARD_SPEC.outline, inchesToMm(70), centre);
    const floor = floorCheck(prepared, after.board, DEFAULT_SETTINGS);
    expect(floor.passes).toBe(false);
    expect(floor.centerShortBy).toBeCloseTo(SIXTEENTH_MM, 9);

    const list = listBlanks(PREPARED_ALL, after, DEFAULT_SETTINGS);
    const offer = nearestFit(mRegular, list.fits, centre);
    expect(offer).not.toBeNull();
    expectClosestOffer(offer!, mRegular, list.fits, centre);
  });

  it("the offer is always the closest-length fitting blank, over every preset at three centres", () => {
    let offers = 0;
    for (const preset of BOARD_PRESETS) {
      for (const extra of [0, 0.25, 0.5]) {
        const target = mm(preset.foil.center + inchesToMm(extra));
        const ctx = fitContext(preset.outline, preset.outline.length, target, {
          noseTip: preset.foil.noseTip,
          tailTip: preset.foil.tailTip,
        });
        const list = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
        for (const current of list.fits.slice(0, 3)) {
          const offer = nearestFit(current.prepared.record, list.fits, target);
          if (offer === null) {
            // Only possible when the current blank is the one fitting blank.
            expect(list.fits.filter((v) => v !== current)).toEqual([]);
            continue;
          }
          offers++;
          expectClosestOffer(offer, current.prepared.record, list.fits, target);
        }
      }
    }
    expect(offers).toBeGreaterThan(20);
  });

  it("ties on length go to the blank with less spare foam at the centre", () => {
    // Two copies of one real blank at the same length, one a sixteenth thicker at its centre.
    const base = prepareBlank(findBlank(MARKO_VENDOR, M_REGULAR));
    const ctx = defaultContext(70, 2.5);
    const verdict = judgeBlank(base, ctx, DEFAULT_SETTINGS);
    expect(verdict.fits).toBe(true);
    const thinner: BlankVerdict = {
      ...verdict,
      prepared: { ...base, record: { ...base.record, name: "thinner" } },
    };
    const thicker: BlankVerdict = {
      ...verdict,
      prepared: {
        ...base,
        record: { ...base.record, name: "thicker" },
        centerThicknessMm: mm(base.centerThicknessMm + SIXTEENTH_MM),
      },
    };
    const current = { vendor: "Nobody", name: "current", lengthMm: base.lengthMm };
    expect(nearestFit(current, [thicker, thinner], ctx.board.centerThickness)?.prepared.record.name).toBe("thinner");
    expect(nearestFit(current, [thinner, thicker], ctx.board.centerThickness)?.prepared.record.name).toBe("thinner");
  });

  it("F5: no offer when nothing fits, or when only the current blank does", () => {
    const ctx = defaultContext(70, 2.5);
    const list = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
    const current = list.fits[0];
    expect(nearestFit(current.prepared.record, [], ctx.board.centerThickness)).toBeNull();
    expect(nearestFit(current.prepared.record, [current], ctx.board.centerThickness)).toBeNull();
    // A not-fitting verdict handed in by mistake is never offered.
    const failing = list.wontFit[0] ?? { ...list.fits[1], fits: false };
    expect(nearestFit(current.prepared.record, [current, failing], ctx.board.centerThickness)).toBeNull();
  });

  describe("Move to Where It Fits (nearestFittingPlacement)", () => {
    it("moves to the fitting placement nearest to where the board is now — no 1/16\" step closer fits", () => {
      let rescued = 0;
      for (const { ctx } of sweepContexts()) {
        const list = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
        for (const verdict of list.fits) {
          const { prepared } = verdict;
          const range = placementRange(prepared.lengthMm, ctx.board.length);
          for (const from of [0, range.min, range.max, range.max / 3]) {
            if (fitHere(prepared, ctx, DEFAULT_SETTINGS, from).fits) continue;
            if (rescued >= 25) break;
            rescued++;
            const p = nearestFittingPlacement(prepared, ctx, DEFAULT_SETTINGS, mm(from));
            expect(p).not.toBeNull();
            expect(fitHere(prepared, ctx, DEFAULT_SETTINGS, p!).fits).toBe(true);
            expect(p!).toBeGreaterThanOrEqual(range.min);
            expect(p!).toBeLessThanOrEqual(range.max);
            for (const g of sixteenthGrid(prepared, ctx.board.length)) {
              if (Math.abs(g - from) < Math.abs(p! - from) - 1e-9) {
                expect(fitHere(prepared, ctx, DEFAULT_SETTINGS, g).fits).toBe(false);
              }
            }
          }
        }
      }
      expect(rescued).toBeGreaterThan(5);
    });

    it("returns null for a blank that fits nowhere", () => {
      let checked = 0;
      for (const { ctx } of sweepContexts()) {
        for (const verdict of listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS).wontFit.slice(0, 2)) {
          checked++;
          expect(nearestFittingPlacement(verdict.prepared, ctx, DEFAULT_SETTINGS, verdict.placement)).toBeNull();
        }
      }
      expect(checked).toBeGreaterThan(0);
    });

    it("returns where the board already is (clamped into range) when it already fits there", () => {
      const ctx = defaultContext(72, 2.5);
      const list = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
      let clampedChecked = 0;
      for (const verdict of list.fits) {
        const { prepared } = verdict;
        expect(nearestFittingPlacement(prepared, ctx, DEFAULT_SETTINGS, verdict.placement)).toBe(verdict.placement);
        const range = placementRange(prepared.lengthMm, ctx.board.length);
        if (range.max > 0 && fitHere(prepared, ctx, DEFAULT_SETTINGS, range.max).fits) {
          clampedChecked++;
          const past = mm(range.max + inchesToMm(10));
          expect(nearestFittingPlacement(prepared, ctx, DEFAULT_SETTINGS, past)).toBe(
            clampPlacement(past, prepared.lengthMm, ctx.board.length),
          );
        }
      }
      expect(clampedChecked).toBeGreaterThan(0);
    });
  });
});

describe("one planer pass under the board's centre where it sits (D-15)", () => {
  it("a board slid to where less than one pass would come off the bottom at its centre fails thin at the centre by exactly the missing foam, yet the blank still fits elsewhere (F2) and the rescue leaves a full pass", () => {
    const ctx = defaultContext(72, 2.5);
    const L = ctx.board.length;
    const pass = DEFAULT_SETTINGS.planerMaxDepth;
    const list = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
    let underOnePass = 0;
    let found = 0;
    for (const verdict of [...list.fits, ...list.wontFit]) {
      const { prepared } = verdict;
      const range = placementRange(prepared.lengthMm, L);
      for (const end of [range.min, range.max]) {
        const gap = boardOnBlank(prepared, ctx.board, end).bottomOffAt(L / 2);
        if (!(gap > 0 && gap < pass - FIT_EPSILON_MM)) continue;
        underOnePass++;
        const here = fitHere(prepared, ctx, DEFAULT_SETTINGS, end);
        expect(here.fits, keyOf(prepared.record)).toBe(false);
        // Whatever else is tight at this end, the centre alone is short by the missing pass …
        expect(here.worst.amount).toBeGreaterThanOrEqual(pass - gap - 1e-9);
        // … and where the centre is the worst place and the blank fits somewhere else — the flag's
        // F2, "{amount} too thin at the center" — the amount is exactly the missing foam.
        if (here.worst.station !== L / 2) continue;
        if (!judgeBlank(prepared, ctx, DEFAULT_SETTINGS).fits) continue;
        found++;
        expect(here.worst.kind).toBe("thin");
        expect(here.worst.amount).toBeCloseTo(pass - gap, 9);
        const to = nearestFittingPlacement(prepared, ctx, DEFAULT_SETTINGS, end);
        expect(to).not.toBeNull();
        expect(boardOnBlank(prepared, ctx.board, to!).bottomOffAt(L / 2)).toBeGreaterThanOrEqual(pass - FIT_EPSILON_MM);
        expect(fitHere(prepared, ctx, DEFAULT_SETTINGS, to!).fits).toBe(true);
      }
    }
    expect(underOnePass).toBeGreaterThan(0);
    expect(found).toBeGreaterThan(0);
  });

  it("every fitting verdict leaves at least one pass under the board's centre at its placement", () => {
    for (const { label, ctx } of sweepContexts()) {
      for (const verdict of listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS).fits) {
        const onBlank = boardOnBlank(verdict.prepared, ctx.board, verdict.placement);
        expect(
          onBlank.bottomOffAt(ctx.board.length / 2),
          `${label} ${keyOf(verdict.prepared.record)}`,
        ).toBeGreaterThanOrEqual(DEFAULT_SETTINGS.planerMaxDepth - FIT_EPSILON_MM);
      }
    }
  });
});

describe("a board under 1/4\" thick anywhere does not fit (D-18, raised in Phase 13 item 4)", () => {
  it("the least foam a board may be anywhere is 1/4\", and a tip set to exactly that still fits", () => {
    expect(FOIL_THICKNESS_RANGE_IN.min).toBe(1 / 4);
    expect(MIN_FOIL_THICKNESS_MM).toBe(inchesToMm(FOIL_THICKNESS_RANGE_IN.min));
    expect(MIN_FOIL_THICKNESS_MM).toBe(inchesToMm(1 / 4));
    const blank = findBlank(MARKO_VENDOR, M_REGULAR);
    const prepared = prepareBlank(blank);
    const L = blank.lengthMm;
    const board = {
      ...defaultBoard(blank, L, inchesToMm(2.5)),
      noseTip: MIN_FOIL_THICKNESS_MM,
      tailTip: MIN_FOIL_THICKNESS_MM,
    };
    const onBlank = boardOnBlank(prepared, board, mm(0));
    expect(onBlank.thicknessAt(0)).toBe(MIN_FOIL_THICKNESS_MM);
    const result = fitAt(onBlank, narrowerBy(onBlank, inchesToMm(2)), mm(L / 2), DEFAULT_SETTINGS);
    expect(result.fits).toBe(true);
    // The tips are the tightest place, with exactly nothing to spare.
    expect(result.worst.kind).toBe("runsOut");
    expect(result.worst.amount).toBe(0);

    // A sixteenth thinner at the tail tip and the check fires there, by exactly that sixteenth.
    const thinner = boardOnBlank(prepared, { ...board, tailTip: mm(MIN_FOIL_THICKNESS_MM - SIXTEENTH_MM) }, mm(0));
    const failed = fitAt(thinner, narrowerBy(thinner, inchesToMm(2)), mm(L / 2), DEFAULT_SETTINGS);
    expect(failed.fits).toBe(false);
    expect(failed.worst.kind).toBe("runsOut");
    expect(failed.worst.station).toBe(0);
    expect(failed.worst.amount).toBeCloseTo(SIXTEENTH_MM, 9);
    expect(failed.worst.cause).toBe("tipSetting");
  });

  it('D-20: on Automatic the default 72" board at a 1" centre has no runs-out verdict in the catalogue', () => {
    const list = listBlanks(PREPARED_ALL, defaultContext(72, 1), DEFAULT_SETTINGS);
    const verdicts = [...list.fits, ...list.wontFit];
    expect(verdicts.length).toBeGreaterThan(0);
    const runsOut = verdicts.filter((verdict) => verdict.worst.kind === "runsOut").map((v) => keyOf(v.prepared.record));
    expect(runsOut).toEqual([]);
  });

  it("a 1\" center on the default board runs out of foam in at least one blank, and says where by how much", () => {
    // Since Phase 14 (D-20) Automatic moves a thin board's thinning in until it runs down steadily,
    // so the board only runs out with both starts set by hand too close to the tips.
    const ctx = startsAtSix(defaultContext(72, 1));
    let runsOut = 0;
    for (const prepared of PREPARED_ALL) {
      if (!isPickable(prepared.record)) continue;
      const verdict = judgeBlank(prepared, ctx, DEFAULT_SETTINGS);
      if (verdict.fits || verdict.worst.kind !== "runsOut") continue;
      runsOut++;
      const onBlank = boardOnBlank(prepared, ctx.board, verdict.placement);
      expect(onBlank.thicknessAt(verdict.worst.station)).toBeCloseTo(MIN_FOIL_THICKNESS_MM - verdict.worst.amount, 9);
      expect(verdict.worst.amount).toBeGreaterThan(FIT_EPSILON_MM);
    }
    expect(runsOut).toBeGreaterThan(0);
  });

  it("from a 2\" center up, no listed blank is ruled out for running out — the default board and every preset", () => {
    const boards = [
      { label: "default", outline: DEFAULT_BOARD_SPEC.outline, length: inchesToMm(72), tips: undefined },
      ...BOARD_PRESETS.map((preset) => ({
        label: preset.id,
        outline: preset.outline,
        length: preset.outline.length,
        tips: { noseTip: preset.foil.noseTip, tailTip: preset.foil.tailTip },
      })),
    ];
    // A FITTING verdict's `worst` is its tightest place with foam to spare, and that can be the
    // thinnest spot on the board (a negative runs-out amount) — so the rule is on the verdicts that
    // fail: none of them fails for running out.
    let judged = 0;
    for (const { label, outline, length, tips } of boards) {
      for (let centreIn = 2; centreIn <= 3; centreIn += 1 / 4) {
        const ctx = fitContext(outline, length, inchesToMm(centreIn), tips);
        const list = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
        for (const verdict of [...list.fits, ...list.wontFit]) {
          judged++;
          const ruledOutForRunningOut = !verdict.fits && verdict.worst.kind === "runsOut";
          expect(ruledOutForRunningOut, `${label} at ${centreIn}": ${keyOf(verdict.prepared.record)}`).toBe(false);
          if (verdict.worst.kind === "runsOut") expect(verdict.worst.amount).toBeLessThanOrEqual(FIT_EPSILON_MM);
        }
      }
    }
    expect(judged).toBeGreaterThan(BOARD_PRESETS.length * 5);
  }, 120_000);
});

describe("the runs-out reason names its cause (Phase 13 item 4)", () => {
  it("(a) a thin centre in a thick blank, both starts set by hand at 6\": every runs-out verdict on the default 1\" centre board names the start (thinningStart)", () => {
    // Until Phase 14 this was the thinCenter case: a 1" centre in a thick blank leaves too little foam
    // near the tips. With both starts set by hand at 6" the board runs out at the start itself, and
    // on Automatic it does not run out anywhere (D-20) — so since D-05 the true reason is the start
    // set too close to the tip. thinCenter stays reachable (tip-flow.test.ts, UI-SPEC §10).
    const ctx = startsAtSix(defaultContext(72, 1));
    let runsOut = 0;
    for (const prepared of PREPARED_ALL) {
      if (!isPickable(prepared.record)) continue;
      const verdict = judgeBlank(prepared, ctx, DEFAULT_SETTINGS);
      if (verdict.fits || verdict.worst.kind !== "runsOut") continue;
      runsOut++;
      expect(verdict.worst.cause).toBe("thinningStart");
    }
    expect(runsOut).toBeGreaterThan(0);
  });

  it.each(SURFACES)(
    "(b) a negative 12\" fine-tune on the %s takes an otherwise-fine spot under the floor: cause fineTune",
    (fineTuneSurface) => {
      const blank = findBlank(MARKO_VENDOR, M_REGULAR);
      const prepared = prepareBlank(blank);
      const L = blank.lengthMm - inchesToMm(2);
      const base = { ...defaultBoard(blank, L, inchesToMm(2.5)), fineTuneSurface };
      const untweaked = boardOnBlank(prepared, base, mm(0));
      const station = L - MEASURE_STATION_MM;
      const nose12Offset = mm(MIN_FOIL_THICKNESS_MM - SIXTEENTH_MM - untweaked.derivedThicknessAt(station));
      const board = { ...base, nose12Offset };
      const onBlank = boardOnBlank(prepared, board, mm(0));
      const result = fitAt(onBlank, narrowerBy(onBlank, inchesToMm(2)), mm(L / 2), DEFAULT_SETTINGS);
      expect(result.fits).toBe(false);
      expect(result.worst.kind).toBe("runsOut");
      expect(result.worst.station).toBeGreaterThan(L / 2);
      expect(onBlank.derivedThicknessAt(result.worst.station)).toBeGreaterThanOrEqual(
        MIN_FOIL_THICKNESS_MM - FIT_EPSILON_MM,
      );
      expect(result.worst.cause).toBe("fineTune");
    },
  );

  it("(b′) a fine-tune is not blamed where the board would be under the floor without it", () => {
    // Both starts set by hand at 6" — on Automatic this board no longer runs out anywhere (D-20).
    const ctx = startsAtSix(defaultContext(72, 1));
    let checked = 0;
    for (const prepared of PREPARED_ALL) {
      if (!isPickable(prepared.record)) continue;
      const verdict = judgeBlank(prepared, ctx, DEFAULT_SETTINGS);
      if (verdict.fits || verdict.worst.kind !== "runsOut") continue;
      const tweaked = {
        ...ctx.board,
        nose12Offset: mm(-inchesToMm(1 / 16)),
        tail12Offset: mm(-inchesToMm(1 / 16)),
      };
      const onBlank = boardOnBlank(verdict.prepared, tweaked, verdict.placement);
      // The tweak never takes the blame; the board keeps the reason it had without it (since Phase
      // 14 D-05 that is the start set by hand at 6", where it was thinCenter before).
      const cause = runsOutCause(onBlank, verdict.worst.station);
      expect(cause).not.toBe("fineTune");
      expect(cause).toBe(verdict.worst.cause);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("(c) the board runs past the end of the blank: cause offBlank, and onFoamAt is true at every station of a board 2\" shorter than its blank", () => {
    const blank = findBlank(MARKO_VENDOR, M_REGULAR);
    const prepared = prepareBlank(blank);
    const length = mm(blank.lengthMm + inchesToMm(30));
    // Both starts set by hand at 6", inside the stretch that hangs off the blank (D-20: on Automatic
    // the thinning moves in past it).
    const board = {
      ...defaultBoard(blank, length, inchesToMm(1.5)),
      noseThinningStart: THINNING_START_MIN_MM,
      tailThinningStart: THINNING_START_MIN_MM,
    };
    const onBlank = boardOnBlank(prepared, board, mm(0));
    const result = fitAt(onBlank, narrowerBy(onBlank, inchesToMm(2)), mm(length / 2), DEFAULT_SETTINGS);
    expect(result.fits).toBe(false);
    expect(result.worst.kind).toBe("runsOut");
    expect(onBlank.onFoamAt(result.worst.station)).toBe(false);
    expect(result.worst.cause).toBe("offBlank");

    const shortLength = blank.lengthMm - inchesToMm(2);
    const shortBoard = defaultBoard(blank, shortLength, inchesToMm(2.5));
    const shortOnBlank = boardOnBlank(prepared, shortBoard, mm(0));
    for (const s of quarterStations(shortLength)) {
      expect(shortOnBlank.onFoamAt(s)).toBe(true);
    }
  });

  it("(d) a tip setting under the floor: cause tipSetting, at either end", () => {
    const blank = findBlank(MARKO_VENDOR, M_REGULAR);
    const prepared = prepareBlank(blank);
    const L = blank.lengthMm - inchesToMm(2);

    const tailBoard = {
      ...defaultBoard(blank, L, inchesToMm(2.5)),
      tailTip: mm(MIN_FOIL_THICKNESS_MM - SIXTEENTH_MM),
    };
    const tailOnBlank = boardOnBlank(prepared, tailBoard, mm(0));
    const tailResult = fitAt(tailOnBlank, narrowerBy(tailOnBlank, inchesToMm(2)), mm(L / 2), DEFAULT_SETTINGS);
    expect(tailResult.fits).toBe(false);
    expect(tailResult.worst.kind).toBe("runsOut");
    expect(tailResult.worst.station).toBe(0);
    expect(tailResult.worst.cause).toBe("tipSetting");

    const noseBoard = {
      ...defaultBoard(blank, L, inchesToMm(2.5)),
      noseTip: mm(MIN_FOIL_THICKNESS_MM - SIXTEENTH_MM),
    };
    const noseOnBlank = boardOnBlank(prepared, noseBoard, mm(0));
    const noseResult = fitAt(noseOnBlank, narrowerBy(noseOnBlank, inchesToMm(2)), mm(L / 2), DEFAULT_SETTINGS);
    expect(noseResult.fits).toBe(false);
    expect(noseResult.worst.kind).toBe("runsOut");
    expect(noseResult.worst.station).toBe(L);
    expect(noseResult.worst.cause).toBe("tipSetting");
  });
});

describe("a Deck fine-tune bigger than the Deck Skin fits nowhere, and is read at once (D-13)", () => {
  // The default board with its nose 12" tweak pushed `by` past the skin, on the chosen surface.
  const overSkin = (surface: FineTuneSurface, by: Mm = SIXTEENTH_MM): BoardFitContext => {
    const ctx = defaultContext(72, 2.5);
    return { ...ctx, board: { ...ctx.board, nose12Offset: mm(ctx.board.deckSkin + by), fineTuneSurface: surface } };
  };
  const longest = () => PREPARED_ALL.reduce((a, b) => (b.lengthMm > a.lengthMm ? b : a));

  it("no blank fits, each is read at the centre placement, and most read exactly the tweak less the skin too thin at the nose 12\"", () => {
    const ctx = overSkin("deck");
    const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
    expect(result.fits).toHaveLength(0);
    expect(result.wontFit.length).toBeGreaterThan(100);
    const nose12 = rockerStationPositions(ctx.board.length).find((p) => p.key === "nose12")!.station;
    let readAsTheTweak = 0;
    for (const verdict of result.wontFit) {
      expect(verdict.fits).toBe(false);
      expect(verdict.placement).toBe(0);
      // Nowhere is the worst smaller than the over-skin amount itself.
      expect(verdict.worst.amount).toBeGreaterThanOrEqual(SIXTEENTH_MM - FIT_EPSILON_MM);
      if (Math.abs(verdict.worst.amount - SIXTEENTH_MM) < 1e-6) {
        expect(verdict.worst.kind).toBe("thin");
        expect(verdict.worst.station).toBeCloseTo(nose12, 6);
        readAsTheTweak++;
      }
    }
    // Where nothing else is tighter — most of the catalogue for the default board — the reason IS the tweak.
    expect(readAsTheTweak).toBeGreaterThan(result.wontFit.length / 2);
  });

  it("hides no fitting placement: every 1/4\" placement of the longest blank fails by at least that much", () => {
    const ctx = overSkin("deck");
    const prepared = longest();
    const { min, max } = placementRange(prepared.lengthMm, ctx.board.length);
    expect(max - min).toBeGreaterThan(inchesToMm(24));
    let tried = 0;
    for (let placement: number = min; placement <= max + 1e-9; placement += QUARTER_MM) {
      const onBlank = boardOnBlank(prepared, ctx.board, clampPlacement(mm(placement), prepared.lengthMm, ctx.board.length));
      const result = fitAt(onBlank, ctx.halfWidthAt, ctx.widePointStation, DEFAULT_SETTINGS);
      expect(result.fits).toBe(false);
      expect(result.worst.amount).toBeGreaterThanOrEqual(SIXTEENTH_MM - FIT_EPSILON_MM);
      tried++;
    }
    expect(tried).toBeGreaterThan(90);
    expect(nearestFittingPlacement(prepared, ctx, DEFAULT_SETTINGS, mm(0))).toBeNull();
  });

  it("the same tweak on the Bottom is searched as before and still fits most of the catalogue", () => {
    const result = listBlanks(PREPARED_ALL, overSkin("bottom"), DEFAULT_SETTINGS);
    expect(result.fits.length).toBeGreaterThan(100);
  });

  it("a tweak exactly the skin is not over it — the list still fits", () => {
    const result = listBlanks(PREPARED_ALL, overSkin("deck", mm(0)), DEFAULT_SETTINGS);
    expect(result.fits.length).toBeGreaterThan(100);
  });

  it("tweakExceedsDeckSkin: true for a Deck tweak 1/16\" past the skin at either 12\" station, false at the skin, on the Bottom or for a negative tweak", () => {
    const board = defaultContext(72, 2.5).board;
    const skin = board.deckSkin;
    const over = mm(skin + SIXTEENTH_MM);
    // Nose or tail, on the Deck: over the skin.
    expect(tweakExceedsDeckSkin({ ...board, fineTuneSurface: "deck", nose12Offset: over, tail12Offset: mm(0) })).toBe(true);
    expect(tweakExceedsDeckSkin({ ...board, fineTuneSurface: "deck", nose12Offset: mm(0), tail12Offset: over })).toBe(true);
    // Exactly the skin is not over it.
    expect(tweakExceedsDeckSkin({ ...board, fineTuneSurface: "deck", nose12Offset: skin, tail12Offset: skin })).toBe(false);
    // The same tweak on the Bottom never lifts the deck.
    expect(tweakExceedsDeckSkin({ ...board, fineTuneSurface: "bottom", nose12Offset: over, tail12Offset: over })).toBe(false);
    // A negative tweak takes foam away — never over the skin.
    const under = mm(-(skin + SIXTEENTH_MM));
    expect(tweakExceedsDeckSkin({ ...board, fineTuneSurface: "deck", nose12Offset: under, tail12Offset: under })).toBe(false);
  });

  it("judges the whole catalogue when nothing fits (12-08 measured 1.3 s in Node, ~40 s on WebKit)", () => {
    const ctx = overSkin("deck");
    const result = listBlanks(PREPARED_ALL, ctx, DEFAULT_SETTINGS);
    expect(result.wontFit.length).toBeGreaterThan(100);
  });
});

describe("prepareBlank from a maker's curves (Phase 22, D-05, D-16, D-20)", () => {
  // The committed generated file laid over the CSVs — every figure read from committed files.
  const shipped = readShippedCatalog();
  const fileBacked = shipped.filter((record) => record.curves !== undefined);

  it("draws each station's three figures from the knots within 0.06 mm", () => {
    expect(fileBacked.length).toBeGreaterThan(0);
    for (const record of fileBacked) {
      const prepared = prepareBlank(record);
      for (const s of record.stations) {
        const where = `${record.vendor} ${record.name} ${s.label}`;
        expect(Math.abs(prepared.rocker.curve.sample(s.fromTailMm) - s.rockerMm!), where).toBeLessThanOrEqual(0.06);
        expect(Math.abs(prepared.thickness.sample(s.fromTailMm) - s.thicknessMm!), where).toBeLessThanOrEqual(0.06);
        expect(Math.abs(prepared.width.sample(s.fromTailMm) - s.widthMm!), where).toBeLessThanOrEqual(0.06);
      }
    }
  });

  it("keeps the maker's tail: the width at the tail tip is the tail knot's, and a blunt tail reads wide", () => {
    for (const record of fileBacked) {
      expect(prepareBlank(record).width.sample(0)).toBe(record.curves!.width[0][1]);
    }
    expect(fileBacked.some((record) => prepareBlank(record).width.sample(0) > 0)).toBe(true);
  });

  it("levels the rocker over the whole blank, its lowest point at 0", () => {
    for (const record of fileBacked) {
      const prepared = prepareBlank(record);
      let lowest = Infinity;
      for (let x = 0; x <= record.lengthMm; x += 1) lowest = Math.min(lowest, prepared.rocker.sample(x));
      expect(lowest, `${record.vendor} ${record.name}`).toBeGreaterThanOrEqual(-1e-9);
      expect(lowest, `${record.vendor} ${record.name}`).toBeLessThan(0.01);
    }
  });

  it("owns its knots: changing the record afterwards changes nothing", () => {
    const record = structuredClone(fileBacked[0]);
    const prepared = prepareBlank(record);
    const before = prepared.width.sample(record.lengthMm / 2);
    record.curves!.width.forEach((knot) => (knot[1] = 0));
    expect(prepared.width.sample(record.lengthMm / 2)).toBe(before);
    expect(prepared.record.curves!.width[1][1]).not.toBe(0);
  });

  it("draws a blank with no curves exactly as before", () => {
    // The same CSV record, with and without an absent `curves` key: the same curves, and no curves
    // on the prepared copy — so every golden that prepares a CSV blank reads unchanged.
    const csv = readSeedCatalog().filter(isPickable)[0];
    const plain = prepareBlank(csv);
    const keyed = prepareBlank({ ...csv, curves: undefined });
    expect("curves" in plain.record).toBe(false);
    for (let x = 0; x <= csv.lengthMm; x += 25) {
      expect(keyed.rocker.sample(x)).toBe(plain.rocker.sample(x));
      expect(keyed.thickness.sample(x)).toBe(plain.thickness.sample(x));
      expect(keyed.width.sample(x)).toBe(plain.width.sample(x));
    }
    // And the curves are what decide it: the same stations with knots draw the knots.
    const knotted = prepareBlank({ ...csv, curves: fileBacked[0].curves });
    expect(knotted.width.sample(0)).toBe(fileBacked[0].curves!.width[0][1]);
  });
});
