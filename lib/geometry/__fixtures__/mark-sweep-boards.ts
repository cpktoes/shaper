/**
 * The boards the Shaper Assistant mark's placement is proved on (quick 261209-keo): every preset's outline at every 6" from
 * 4'0" to 12'0", 16", 20.5" and 25" wide — and 31" from 7'0", the widest the app allows there — 248 boards, then the 28
 * winged boards of `phase16WingBoards`. Each comes with its marks (wings placed as the board draws them) and the name block's
 * dims, as the export dialog builds them. Every size goes through `inchesToMm` (Rule 2).
 */
import type { OutlineSpec } from "../board";
import { buildOutline, type OutlineGeometry } from "../outline";
import { BOARD_PRESETS } from "../presets";
import { computeTemplateMarks, type TemplateMarks } from "../template";
import { inchesToMm, litres, mm, type Mm, type Litres } from "../units";
import { placedWings } from "../wings";
import { phase16WingBoards } from "./phase16-boards";

export interface MarkSweepBoard {
  label: string;
  outline: OutlineSpec;
  geometry: OutlineGeometry;
  marks: TemplateMarks;
  dims: {
    length: Mm;
    widePointWidth: Mm;
    centerThickness: Mm;
    noseWidth12in: Mm;
    tailWidth12in: Mm;
    widePointOffset: Mm;
    volumeLitres: Litres;
  };
}

function sweepBoard(label: string, outline: OutlineSpec, centerThickness: Mm): MarkSweepBoard {
  const geometry = buildOutline(outline);
  return {
    label,
    outline,
    geometry,
    marks: computeTemplateMarks(geometry, placedWings(outline.wings ?? [], geometry)),
    dims: {
      length: geometry.length,
      widePointWidth: mm(2 * geometry.halfWidePointWidth),
      centerThickness,
      noseWidth12in: geometry.noseWidthAt12in,
      tailWidth12in: geometry.tailWidthAt12in,
      widePointOffset: outline.widePointOffset,
      volumeLitres: litres(30),
    },
  };
}

/** The 248 preset boards, then the 28 winged ones. */
export function markSweepBoards(): MarkSweepBoard[] {
  const boards: MarkSweepBoard[] = [];
  for (const preset of BOARD_PRESETS) {
    for (let lengthIn = 48; lengthIn <= 144; lengthIn += 6) {
      const widths = lengthIn >= 84 ? [16, 20.5, 25, 31] : [16, 20.5, 25];
      for (const widthIn of widths) {
        const outline = { ...preset.outline, length: inchesToMm(lengthIn), widePointWidth: inchesToMm(widthIn) };
        boards.push(sweepBoard(`${preset.id} ${lengthIn}" x ${widthIn}"`, outline, preset.rails.center.boardThickness));
      }
    }
  }
  for (const winged of phase16WingBoards()) {
    boards.push(sweepBoard(winged.label, winged.fields.outline, winged.fields.rails.center.boardThickness));
  }
  return boards;
}

/** One named board: a preset at a length and width (inches), or the preset as it ships. */
export function markNamedBoard(id: string, lengthIn?: number, widthIn?: number): MarkSweepBoard {
  const preset = BOARD_PRESETS.find((p) => p.id === id)!;
  const outline = {
    ...preset.outline,
    ...(lengthIn ? { length: inchesToMm(lengthIn) } : {}),
    ...(widthIn ? { widePointWidth: inchesToMm(widthIn) } : {}),
  };
  return sweepBoard(`${id}${lengthIn ? ` ${lengthIn}"` : ""}${widthIn ? ` x ${widthIn}"` : ""}`, outline, preset.rails.center.boardThickness);
}
