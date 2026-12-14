/**
 * The Community Board Shop's stars (Phase 21, D-08, D-09): how a board's rating reads, and the order the Shop stands
 * its boards in.
 *
 * The order is the weighted score the film sites use (the "IMDb form"): a board's own average counts for more the more
 * ratings it has, and until then it leans on a middling 3.5 board. `m = SHOP_PRIOR_VOTES` is how many ratings it takes
 * for a board's own average to count for half. The anchor is fixed (the founder, 2026-12-14, quick 261214-kh3): leaning
 * on the Shop's live average, which stood above 4, a second 4-star rating pulled a board down, so a board with one 4
 * stood above a board with two. Against a fixed 3.5, every rating above 3.5 lifts its board, rating one board never moves
 * another, and one perfect rating still cannot beat forty good ones.
 *
 * The score is never shown. The SQL `ORDER BY` in `lib/db/shop-queries.ts` is the same formula and the same
 * tie-break, written from these constants; `orderForShop` is its oracle in TypeScript.
 *
 * Pure: imports only the copy.
 */

import { SHOP_COPY } from "./shop-copy";

/** How many ratings it takes for a board's own average to count for half its score. */
export const SHOP_PRIOR_VOTES = 5;

/**
 * The middling board every board's score starts from and leans on until it has ratings of its own: half a star above
 * the middle of 1 to 5. Fixed, never the Shop's live average (the founder, 2026-12-14, quick 261214-kh3).
 */
export const SHOP_PRIOR_MEAN = 3.5;

/**
 * The weighted score: `(v · R + m · C) / (v + m)`, where R is the board's mean, v its count of ratings, m
 * `SHOP_PRIOR_VOTES` and C `SHOP_PRIOR_MEAN`. It is the same number as `v/(v+m) · R + m/(v+m) · C`, written with one
 * division, in the SQL's own order, so two boards whose scores are truly equal come out exactly equal and the tie-break
 * decides. With no ratings it is the middling 3.5.
 */
export function weightedRating(mean: number, count: number): number {
  if (count <= 0) return SHOP_PRIOR_MEAN;
  return (count * mean + SHOP_PRIOR_VOTES * SHOP_PRIOR_MEAN) / (count + SHOP_PRIOR_VOTES);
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
export function orderForShop<T extends Orderable>(boards: readonly T[]): T[] {
  const scored = boards.map((board) => ({
    board,
    rated: board.ratingCount > 0 && board.ratingAverage !== null,
    score: board.ratingCount > 0 && board.ratingAverage !== null
      ? weightedRating(board.ratingAverage, board.ratingCount)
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
