/**
 * A board file made and its preview read back from it, in one call: for the server and the tests only.
 *
 * `brdFileWithPreview` lived in `lib/export/brd-preview.ts` until Phase 26 (plan 26-07) and is moved here unchanged. It is
 * the one function that needs both the code that WRITES a `.brd` (`lib/export/brd.ts`) and the code that draws a preview
 * from one. While it sat in the preview's file, every page that drew a preview carried the writer too. Now the preview's
 * file reads and draws and nothing else, and the writer stays behind this file, which no page may import:
 * `lib/export/pro-files-source.test.ts` walks the browser's whole import graph and names this file among the builders it
 * must never reach.
 *
 * Pure: no React, browser or database import (CLAUDE.md Rule 1).
 */
import type { BoardSurface } from "../geometry/board-surface";
import { brdFile, type BrdOptions } from "./brd";
import { brdPreview, brdPreviewProfile, type BrdFileWithPreview, type BrdSideProfileInput } from "./brd-preview";
import { readBrdText } from "./brd-read-client";
import { unscrambleBrd } from "./brd-scramble";

/**
 * The board file for a surface and its preview, read back from the very bytes the file is made of: `data` is the array
 * `brdFile` returned, untouched, so what Save downloads is what was drawn. Everything drawn comes from those bytes except
 * the rail line and the maximum thickness, which are worked out from the board maths beside them (`sides`).
 */
export function brdFileWithPreview(
  surface: BoardSurface,
  boardName: string,
  options: BrdOptions,
  sides: BrdSideProfileInput,
): BrdFileWithPreview {
  const file = brdFile(surface, boardName, options);
  const preview = brdPreview(readBrdText(unscrambleBrd(file.data)));
  return { name: file.name, data: file.data, sectionCount: file.sectionCount, preview, profile: brdPreviewProfile(preview, sides) };
}
