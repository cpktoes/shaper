/**
 * The Community Board Shop's stars (Phase 21, D-08, D-09): how a board's rating reads, and the order the Shop stands
 * its boards in.
 *
 * The order is the weighted score the film sites use (the "IMDb form"): a board's own average counts for more the more
 * ratings it has, and until then it leans on the Shop's mean. `m = SHOP_PRIOR_VOTES` is how many ratings it takes for a
 * board's own average to count for half; the Shop's mean is the mean of every rating on a public, unhidden board, or
 * `SHOP_PRIOR_MEAN_FALLBACK` when there are none yet. One perfect rating cannot beat forty good ones.
 *
 * The score is never shown. The SQL `ORDER BY` in `lib/db/shop-queries.ts` is the same formula and the same
 * tie-break, written from these constants; `orderForShop` is its oracle in TypeScript.
 *
 * Pure: imports only the copy.
 */

import { SHOP_COPY } from "./shop-copy";

/** How many ratings it takes for a board's own average to count for half its score. */
export const SHOP_PRIOR_VOTES = 5;

/** The Shop's mean before anyone has rated anything: half a star above the middle of 1 to 5. */
export const SHOP_PRIOR_MEAN_FALLBACK = 3.5;

/**
 * The weighted score: `(v / (v + m)) · R + (m / (v + m)) · C`, where R is the board's mean, v its count of ratings and
 * C the Shop's mean. With no ratings it is the Shop's mean.
 */
export function weightedRating(mean: number, count: number, shopMean: number, m: number = SHOP_PRIOR_VOTES): number {
  if (count <= 0) return shopMean;
  return (count / (count + m)) * mean + (m / (count + m)) * shopMean;
}

interface Orderable {
  ratingAverage: number | null;
  ratingCount: number;
  updatedAt: string | Date;
  id: string;
}

function timeOf(value: string | Date): number {
  return value instanceof Date ? value.getTime() : Date.parse(value);
}

/**
 * The Shop's order: rated boards by score, highest first; then unrated boards, newest first. Ties go to the board with
 * more ratings, then the newer, then the larger id — a total order, so paging never repeats or drops a board.
 */
export function orderForShop<T extends Orderable>(boards: readonly T[], shopMean: number): T[] {
  const scored = boards.map((board) => ({
    board,
    rated: board.ratingCount > 0 && board.ratingAverage !== null,
    score: board.ratingCount > 0 && board.ratingAverage !== null
      ? weightedRating(board.ratingAverage, board.ratingCount, shopMean)
      : 0,
    time: timeOf(board.updatedAt),
  }));
  scored.sort((a, b) => {
    if (a.rated !== b.rated) return a.rated ? -1 : 1;
    if (a.rated && a.score !== b.score) return b.score - a.score;
    if (a.board.ratingCount !== b.board.ratingCount) return b.board.ratingCount - a.board.ratingCount;
    if (a.time !== b.time) return b.time - a.time;
    return a.board.id < b.board.id ? 1 : a.board.id > b.board.id ? -1 : 0;
  });
  return scored.map((entry) => entry.board);
}

/**
 * A board's rating as one line: `★ 4.8 (40)` — one decimal always, the count with an en-US thousands separator — or
 * `☆ Not rated` when nobody has rated it.
 */
export function formatRatingLine(average: number | null, count: number): string {
  const figures = formatRatingFigures(average, count);
  return figures === null ? SHOP_COPY.notRated : `★ ${figures}`;
}

/**
 * The figures after a card's five stars (sketch 024, round eight): `4.8 (40)` — one decimal always, the count with an en-US
 * thousands separator — or null when nobody has rated the board (the card then reads five empty stars and `Not rated`).
 */
export function formatRatingFigures(average: number | null, count: number): string | null {
  if (count <= 0 || average === null) return null;
  return `${average.toFixed(1)} (${count.toLocaleString("en-US")})`;
}

/**
 * How full each of a card's five stars is drawn, 0 to 1, left to right: the rating as it reads (one decimal), so the stars
 * and the figure beside them agree — 4.8 fills four stars and four-fifths of the fifth. An unrated board's stars are empty.
 */
export function starFills(average: number | null, count: number): number[] {
  const shown = count <= 0 || average === null ? 0 : Math.round(average * 10) / 10;
  return [0, 1, 2, 3, 4].map((i) => Math.min(1, Math.max(0, shown - i)));
}
