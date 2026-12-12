/**
 * The Community Board Shop's pages (Phase 21, D-15, D-16): twenty boards on the home page's shelf, fifty to a page on
 * `/shop`. A page number comes from the address bar, so anything that is not a whole number of at least 1 reads as
 * page 1, and a page past the end is clamped to the last.
 *
 * Pure: imports nothing.
 */

/** Boards on one `/shop` page. */
export const SHOP_PAGE_SIZE = 50;

/** Boards on the home page's shelf. */
export const SHOP_SHELF_SIZE = 20;

/** `?page=` as a page number: a whole number of at least 1, else 1. A repeated `?page=` reads as 1. */
export function shopPageOf(param: string | string[] | undefined): number {
  if (typeof param !== "string") return 1;
  if (!/^\d+$/.test(param)) return 1;
  const page = Number(param);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

/** How many pages `total` boards make — at least one, so an empty Shop is page 1 of 1. */
export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / SHOP_PAGE_SIZE));
}

/** A page number held inside 1 and the last page. */
export function clampPage(page: number, total: number): number {
  return Math.min(Math.max(1, page), pageCount(total));
}
