/**
 * The notes a shaper reads beside a board file (the `.brd`), worked out from the board itself: whether its swallow is
 * written as a square tail, whether its channels are left out, the bottom the file is written from, and the stations
 * where that bottom changes.
 *
 * It exists so the page can read a board file and write its notes without carrying the code that writes one. Since
 * Phase 26 (D-03) the server writes the `.brd`; the 3D page still says, under its Export button, that a swallow is
 * written square and that channels are left out, and those lines come from the board on screen, not from the file. The
 * server's builder (`lib/pro-files/brd-file.ts`) reads the same helpers, so the note and the file can never disagree.
 *
 * Moved here unchanged from `lib/export/brd.ts`, which still hands every name on. This file imports the board's own
 * maths from `lib/geometry/` and nothing else: never the writer, never the scramble
 * (`lib/export/brd-split.test.ts` holds it to that).
 *
 * Pure: no React, browser or database import.
 */
import type { BoardSurface } from "../geometry/board-surface";
import {
  bottomHasChannels,
  switchChannelCount,
  type BoardBottom,
  type BottomBoard,
  type ResolvedBottom,
} from "../geometry/bottom";
import { mm, type Mm } from "../geometry/units";

/**
 * Whether the file writes this board's tail square although it is not: a swallow (a ring of two pieces) is written as a
 * wide square tail at the width of its points, and its notch is left to be cut by hand (the founder, 2026-11-10, quick
 * 261110-veo: "fish files on the aku site don't have swallows cut, just a big wide tail").
 */
export function brdTailWrittenSquare(surface: BoardSurface): boolean {
  return surface.rings.some((ring) => ring.pieces.length === 2);
}

/**
 * Whether the file leaves this bottom's channels out: it does whenever the bottom cuts any (quick 261112-c2d, the founder
 * 2026-11-12). The 3D page's line under the export button reads this same answer, so the two never disagree.
 */
export function brdLeavesChannelsOut(bottom: BoardBottom): boolean {
  return bottomHasChannels(bottom);
}

/**
 * The bottom the file is written from: the board before the channels are cut — every nose, center and tail cut, and the
 * wing rule, kept exactly; the channels switched off by the app's own None. A bottom that cuts no channels is handed back
 * as the very same object, so a board without channels is written byte for byte as it always was.
 */
export function brdFileBottom(bottom: BoardBottom, board: BottomBoard): BoardBottom {
  if (!brdLeavesChannelsOut(bottom)) return bottom;
  return { ...bottom, channels: switchChannelCount(bottom.channels, 0, board) };
}

/**
 * The stations where the bottom changes, for the file's sections to stand at: the start, deepest and end of each of the
 * nose, center and tail cuts that is not flat and has depth, and the channels' start, deepest and end when there are
 * channels with depth. Sorted, repeats dropped.
 */
export function brdBottomStations(resolved: ResolvedBottom): Mm[] {
  const found: number[] = [];
  for (const cut of [resolved.nose, resolved.center, resolved.tail]) {
    if (cut.kind !== "flat" && cut.depth > 0) found.push(cut.start, cut.deepest, cut.end);
  }
  const { channels } = resolved;
  if (channels.count > 0 && channels.depth > 0) found.push(channels.start, channels.deepest, channels.end);
  return [...new Set(found)].sort((a, b) => a - b).map((value) => mm(value));
}
