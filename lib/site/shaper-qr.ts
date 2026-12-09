/**
 * The QR code every printed template carries (quick 261209-keo): it opens https://www.shaperassistant.com.
 *
 * Copied, square for square, from the counter card's small code (`marketing/qr/qr-small.svg`, made by
 * `marketing/scripts/qr.mjs` with the `qrcode` library: version 2, 25 x 25 squares, error correction L). Never hand-edited:
 * one wrong square points every printed template somewhere else. The app imports nothing from `marketing/`; this file holds
 * the code itself, and `shaper-qr.test.ts` reads it back with its own reader and requires exactly `SITE_URL`.
 *
 * `#` is a dark square, `.` a light one, top row first. The 4-square blank border a reader needs round the code (the quiet
 * zone) is not in the rows; whoever draws the code leaves it.
 *
 * Pure: no imports.
 */

export const SHAPER_QR_ROWS: readonly string[] = [
  "#######.##.#.#.##.#######",
  "#.....#.###...#.#.#.....#",
  "#.###.#.##.....#..#.###.#",
  "#.###.#.#..#.####.#.###.#",
  "#.###.#..#.#.####.#.###.#",
  "#.....#.#.#.###...#.....#",
  "#######.#.#.#.#.#.#######",
  ".........#..#.###........",
  "##..###....##...#..#.####",
  ".#.#...#.#.###.###..##.#.",
  "##.#..##...#.#.#...####..",
  ".#####....###.###.##..##.",
  ".#.####.#.#......##..####",
  "######.##..#.#.###..#..#.",
  "....#.#.#.##.#.##..####..",
  "..####..###.#.###.###.##.",
  "##.##.#....##..########..",
  "........##.#..#.#...#....",
  "#######..####...#.#.#....",
  "#.....#.#.##..#.#...###.#",
  "#.###.#.#...#...########.",
  "#.###.#...##.#.##.##..###",
  "#.###.#..###.#.####..#.#.",
  "#.....#.#.###.#...######.",
  "#######.###....#......###",
];

/** Squares along each side of the code. */
export const SHAPER_QR_SIZE = 25;

/** The blank border, in squares, a reader needs on every side of the code. */
export const SHAPER_QR_QUIET_MODULES = 4;

/** One horizontal run of dark squares: its row, its first column and how many squares long it is. */
export interface ShaperQrRun {
  row: number;
  col: number;
  length: number;
}

/** Every run of dark squares, row by row, left to right — drawn as one rectangle each, so a printed code has no seams. */
export function shaperQrDarkRuns(): ShaperQrRun[] {
  const runs: ShaperQrRun[] = [];
  SHAPER_QR_ROWS.forEach((line, row) => {
    let col = 0;
    while (col < line.length) {
      if (line[col] !== "#") {
        col += 1;
        continue;
      }
      const start = col;
      while (col < line.length && line[col] === "#") col += 1;
      runs.push({ row, col: start, length: col - start });
    }
  });
  return runs;
}
