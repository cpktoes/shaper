/**
 * The six-inch stations of a blank read from its maker's file (Phase 22, D-07): a mark every six
 * inches from the tail tip toward the centre, the centre itself, and the same from the nose tip —
 * `T0 T6 T12 … C … N12 N6 N0`, the way US Blanks prints its catalogue, whatever the blank's maker
 * printed. No tail or nose mark sits within three inches of the centre.
 *
 * The figures are sampled from the maker's TRUE curve (the dense Bézier), never from the thinned
 * knots, so a station's error from the file never accumulates (research anti-pattern). They are the
 * numbers the DATASHEET, the dots, the Pick a Blank card and Customize Rocker read.
 *
 * Pure: no file system, no React, browser or database import.
 */
import type { BlankStation } from "@/lib/geometry/blank";
import { inchesToMm, mm, type Mm } from "@/lib/geometry/units";
import { BLANK_STATIONS_MAX } from "../catalog";

/** The step between two stations: six inches. */
const STATION_STEP_IN = 6;
/** No tail or nose mark within this of the centre: three inches. */
const CENTRE_CLEARANCE_IN = 3;

/** The three figures of the maker's curve at a distance from the tail, in millimetres. */
export interface StationSampler {
  rocker(fromTailMm: number): number;
  thickness(fromTailMm: number): number;
  width(fromTailMm: number): number;
}

function hundredth(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/** A distance as written: to the thousandth of a millimetre, so the centre stays exactly half. */
function thousandth(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * The D-07 station list for a blank `lengthMm` long, every figure sampled from `sample` and written to
 * the hundredth of a millimetre. Throws if the list would be longer than BLANK_STATIONS_MAX (a blank
 * over about 15'6", far past any maker's blank).
 */
export function sixInchStations(lengthMm: Mm, sample: StationSampler): BlankStation[] {
  if (!(lengthMm > 0)) throw new Error("sixInchStations needs a positive length");
  const step = inchesToMm(STATION_STEP_IN);
  const reach = lengthMm / 2 - inchesToMm(CENTRE_CLEARANCE_IN);
  const marks: number[] = [];
  for (let k = 0; k * step <= reach + 1e-9; k++) marks.push(k);

  const station = (label: string, at: number): BlankStation => ({
    label,
    fromTailMm: mm(thousandth(at)),
    rockerMm: mm(hundredth(sample.rocker(at))),
    thicknessMm: mm(hundredth(sample.thickness(at))),
    widthMm: mm(hundredth(sample.width(at))),
    flag: null,
  });

  const stations: BlankStation[] = [
    ...marks.map((k) => station(`T${k * STATION_STEP_IN}`, k * step)),
    station("C", lengthMm / 2),
    ...[...marks].reverse().map((k) => station(`N${k * STATION_STEP_IN}`, lengthMm - k * step)),
  ];
  if (stations.length > BLANK_STATIONS_MAX) {
    throw new Error(`a ${lengthMm} mm blank would list ${stations.length} stations, over ${BLANK_STATIONS_MAX}`);
  }
  return stations;
}
