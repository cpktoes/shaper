/**
 * The rocker strip as page-description items, placed in a box on the paper.
 *
 * This is the compact side view page 1's Rocker box prints: the board's own side profile fitted to the board's length, unfilled,
 * with its dashed baseline, five thickness readings above it (tail tip, tail @ 12", centre, nose @ 12", nose tip, read nose to
 * tail) and four rocker readings below (nose tip, nose @ 12", tail @ 12", tail tip — the centre's rocker is the curve's own zero
 * and is never printed). Each reading is a bare value on a leader with a small 45-degree tick on the curve, nudged along its row
 * only as far as it must to clear its neighbour.
 *
 * It draws what the ROCKER screen's `RockerViewer` draws in its `callouts="compact"` mode with `fitToBoard` on and no fill: the
 * same sampled profile, the same frame, the same reading rows and the same separation sweep — all of it from
 * `components/rocker/rocker-view-frame.ts` — scaled to the box the way the viewer's svg is scaled into its container. The
 * figures read through `formatMark`, the one formatter the viewer uses, in the shaper's chosen system. Nothing here is a second
 * copy of the viewer's maths.
 *
 * Pure: no React, no browser.
 */
import {
  COMPACT_BASELINE_DASH,
  COMPACT_BASELINE_WIDTH,
  COMPACT_LEADER_WIDTH,
  COMPACT_TICK_SIZE,
  COMPACT_VALUE_SIZE,
  PAD_X,
  compactMaxDeckIn,
  compactRailReadingXs,
  compactValueWidth,
  rockerStationReadings,
  rockerViewLayout,
  sampleBoardProfile,
  type RockerCompactRow,
} from "@/components/rocker/rocker-view-frame";
import type { BoardSideProfile } from "@/lib/geometry/board-profile";
import { mmToInches, type UnitsSystem } from "@/lib/geometry/units";
import { ORDER_FORM_LAYOUT } from "../order-form-layout";
import { ruleItem, textItem, type SheetItem, type SheetPathCommand } from "../sheet-page";
import { mmToPoints } from "../sheet-text";

const L = ORDER_FORM_LAYOUT;
const S = L.page1.rockerStrip;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One reading as placed on the paper: its value, which row it is in, and where its text stands (centre and baseline, millimetres). */
export interface RockerStripReading {
  row: "deck" | "bottom";
  text: string;
  /** The centre of the value, as the separation sweep placed it. */
  x: number;
  /** The value's baseline. */
  baseline: number;
  /** The station on the curve the reading measures. */
  stationX: number;
}

export interface RockerStripDrawing {
  /** Everything the strip draws, in the order it draws, inside one group clipped to the box. */
  items: SheetItem[];
  /** The nine readings, deck row first then bottom row, each nose to tail. */
  readings: RockerStripReading[];
  /** Millimetres on the paper per unit of the viewer's own drawing space. */
  mmPerUnit: number;
  /** The part of the box the frame fills (the box less the room the fit leaves round it). */
  drawn: Rect;
}

/** Reads a dash written as a space-separated pattern in the viewer's units, e.g. `"8 6"`, as `[8, 6]`. */
function dashUnits(pattern: string): number[] {
  return pattern.split(/\s+/).filter(Boolean).map(Number);
}

/**
 * The rocker strip for `profile`, fitted into `box` (millimetres on the paper) the way the viewer's svg fits its frame into its
 * container: the whole frame as large as the box allows, centred in it.
 */
export function drawRockerStrip(
  profile: BoardSideProfile,
  system: UnitsSystem,
  box: Rect,
  options: { part?: string } = {},
): RockerStripDrawing {
  const part = options.part ?? "rocker-strip";
  const lengthIn = mmToInches(profile.length);
  const samples = sampleBoardProfile(profile);
  const layout = rockerViewLayout({
    lengthIn,
    maxDeckIn: compactMaxDeckIn(samples),
    orientation: "horizontal",
    fitToBoard: true,
    stationRails: "compact",
  });
  const { scale, baselineY, boardOffsetX, compactRows } = layout;

  // The viewer's own projection: the nose on the left, the tail further right.
  const pxX = (stationIn: number) => PAD_X + boardOffsetX + (lengthIn - stationIn) * scale;
  const pxY = (heightIn: number) => baselineY - heightIn * scale;

  // The viewer's own fit: the whole frame scaled to sit inside the box, centred.
  const k = Math.min(box.w / layout.width, box.h / layout.height);
  const drawn = { x: box.x + (box.w - layout.width * k) / 2, y: box.y + (box.h - layout.height * k) / 2, w: layout.width * k, h: layout.height * k };
  const X = (u: number) => drawn.x + (u - layout.minX) * k;
  const Y = (u: number) => drawn.y + (u - layout.minY) * k;

  const items: SheetItem[] = [];

  // The flat surface the board sits on: faint, dashed, spanning only the drawn board's own length.
  const noseX = pxX(lengthIn);
  const tailX = pxX(0);
  items.push(
    ruleItem({
      x1: X(tailX),
      y1: Y(baselineY),
      x2: X(noseX),
      y2: Y(baselineY),
      widthMm: COMPACT_BASELINE_WIDTH * k,
      color: L.palette.stationLine,
      dash: dashUnits(COMPACT_BASELINE_DASH).map((d) => d * k),
      part: `${part}-baseline`,
    }),
  );

  // The board's side profile: one closed shape, the bottom curve tail to nose and the deck curve back, unfilled.
  const bottomPoints = samples.map((s) => ({ x: X(pxX(s.stationIn)), y: Y(pxY(s.rockerLiftIn)) }));
  const deckPoints = samples.map((s) => ({ x: X(pxX(s.stationIn)), y: Y(pxY(s.deckIn)) }));
  const outlinePath: SheetPathCommand[] = [
    ...bottomPoints.map((p, i): SheetPathCommand => ({ op: i === 0 ? "M" : "L", x: p.x, y: p.y })),
    ...deckPoints.slice().reverse().map((p): SheetPathCommand => ({ op: "L", x: p.x, y: p.y })),
    { op: "Z" },
  ];
  items.push({ kind: "path", d: outlinePath, stroke: L.palette.ink, strokeMm: S.profileStrokeUnits * k, join: "round", part: `${part}-profile` });

  // The readings. `pxX` puts the nose at the frame's left, so ascending x runs nose to tail — the reverse of the profile's own order.
  const ascending = rockerStationReadings(profile, system).reverse();
  const deckList = ascending.map((s) => ({ stationX: pxX(s.stationIn), width: compactValueWidth(s.thicknessValue) }));
  const deckXs = compactRailReadingXs(layout, deckList);
  const bottomStations = ascending.filter((s) => s.rockerValue !== null);
  const bottomList = bottomStations.map((s) => ({ stationX: pxX(s.stationIn), width: compactValueWidth(s.rockerValue ?? "") }));
  const bottomXs = compactRailReadingXs(layout, bottomList);

  const readings: RockerStripReading[] = [];
  const readingPt = mmToPoints(COMPACT_VALUE_SIZE * k);
  const reading = (rowName: "deck" | "bottom", textX: number, stationX: number, row: RockerCompactRow, curveY: number, value: string) => {
    // The leader from the value down (or up) to its station, doglegging back to the station if the sweep nudged the type off it.
    items.push({
      kind: "path",
      d: [
        { op: "M", x: X(textX), y: Y(row.leaderStartY) },
        { op: "L", x: X(stationX), y: Y(row.kneeY) },
        { op: "L", x: X(stationX), y: Y(curveY) },
      ],
      stroke: L.palette.stationLine,
      strokeMm: COMPACT_LEADER_WIDTH * k,
      join: "miter",
      part: `${part}-leader`,
    });
    // The small 45-degree tick on the curve.
    items.push(
      ruleItem({
        x1: X(stationX - COMPACT_TICK_SIZE),
        y1: Y(curveY + COMPACT_TICK_SIZE),
        x2: X(stationX + COMPACT_TICK_SIZE),
        y2: Y(curveY - COMPACT_TICK_SIZE),
        widthMm: S.tickStrokeUnits * k,
        color: L.palette.ink,
        part: `${part}-tick`,
      }),
    );
    items.push(
      textItem({ x: X(textX), y: Y(row.textY), text: value, sizePt: readingPt, weight: S.readingWeight, color: L.palette.ink, align: "center", part: "rocker-reading" }),
    );
    readings.push({ row: rowName, text: value, x: X(textX), baseline: Y(row.textY), stationX: X(stationX) });
  };
  ascending.forEach((s, i) => reading("deck", deckXs[i], pxX(s.stationIn), compactRows.deck, pxY(s.deckHeightIn), s.thicknessValue));
  bottomStations.forEach((s, i) => reading("bottom", bottomXs[i], pxX(s.stationIn), compactRows.bottom, pxY(s.rockerHeightIn), s.rockerValue ?? ""));

  return { items: [{ kind: "group", items, clip: { ...box }, part }], readings, mmPerUnit: k, drawn };
}
