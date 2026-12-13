/**
 * The Community Board Shop's server reads (Phase 21): the home shelf's twenty, one `/shop` page of fifty, and one board
 * by id for the preview. Each answers who is looking as two booleans (`ShopViewer`) — signed in, and whether they may
 * hide a board (the founder, `isFounderClaims`, D-26) — so the browser never reads a claim.
 *
 * The dev-only stand-in is taken first, when `shopStandInForRequest()` answers (never in a production build); else the
 * real public read (`lib/db/shop-queries.ts`). A read that throws is logged and answers `{ ok: false }` — the Shop
 * shows its error line, never a broken page.
 *
 * The founder's Hidden boards (quick 261213-363, the founder's ruling of 2026-12-13): `readHiddenShopBoards` lists the
 * boards he hid, and `readShopBoard` opens one for his preview. Both decide who is looking before they read, and only the
 * founder ever reaches `lib/db/shop-hidden-queries.ts` (or the stand-in's hidden rows); everyone else's answer is exactly
 * what it was. The shelf and the /shop pages never read a hidden board, so the Shop's count and paging never see one.
 */

import { cache } from "react";
import { auth } from "@clerk/nextjs/server";
import { boardIdOf } from "./account/import-designs";
import { hiddenBoardById, listHiddenBoards } from "./db/shop-hidden-queries";
import { countPublicBoards, listPublicBoards, publicBoardById, type ShopBoardRow } from "./db/shop-queries";
import { isFounderClaims } from "./founder";
import { SHOP_PAGE_SIZE, SHOP_SHELF_SIZE, clampPage, pageCount } from "./shop/paging";
import { shopCardsFromRows, type ShopHiddenRead, type ShopPageRead, type ShopRead, type ShopViewer } from "./shop/shop-board";
import { SHOP_STAND_IN_BROKEN_ID, shopStandInViewer, standInHiddenRowsFor, standInRowsFor } from "./shop/shop-stand-in";
import { shopStandInForRequest } from "./shop-stand-in-server";

/** Who is looking, from the session: the id for the reads, and the two booleans the browser gets. */
async function sessionViewer(): Promise<{ userId: string | null; viewer: ShopViewer }> {
  const { userId, sessionClaims } = await auth();
  return { userId: userId ?? null, viewer: { signedIn: Boolean(userId), canHide: Boolean(userId) && isFounderClaims(sessionClaims) } };
}

/**
 * The home page's shelf: the first twenty boards in the Shop's order, and how many stand in the Shop. Cached for the
 * request (`cache`), because the home page hands the same shelf to its rack's loading view and to the rack itself.
 */
export const readShopShelf = cache(readShopShelfNow);

async function readShopShelfNow(): Promise<ShopRead> {
  try {
    const standIn = await shopStandInForRequest();
    if (standIn) {
      if (standIn.choice === "error") throw new Error("the Shop stand-in was asked to fail");
      const { signedIn, canHide } = shopStandInViewer(standIn.choice);
      const rows = standInRowsFor(standIn.choice, standIn.state);
      return { ok: true, cards: shopCardsFromRows(rows.slice(0, SHOP_SHELF_SIZE)), total: rows.length, viewer: { signedIn, canHide } };
    }
    const { userId, viewer } = await sessionViewer();
    const [rows, total] = await Promise.all([
      listPublicBoards({ limit: SHOP_SHELF_SIZE, offset: 0, viewerId: userId }),
      countPublicBoards(),
    ]);
    return { ok: true, cards: shopCardsFromRows(rows), total, viewer };
  } catch (error) {
    console.error("Shaper: the Community Board Shop's shelf could not be read", error);
    return { ok: false };
  }
}

/**
 * One `/shop` page, fifty boards from `(page - 1) * 50` in the Shop's order — the order is the query's, never a sort
 * here. The boards are counted first and the page held inside 1 and the last page BEFORE the page is read, so a page far
 * past the end never runs a query at a huge offset (review WR-05); the answer's `page` is the page that was actually read,
 * and the caller sends the browser there when it differs from the address's.
 */
export async function readShopPage(page: number): Promise<ShopPageRead> {
  try {
    const standIn = await shopStandInForRequest();
    if (standIn) {
      if (standIn.choice === "error") throw new Error("the Shop stand-in was asked to fail");
      const { signedIn, canHide } = shopStandInViewer(standIn.choice);
      const rows = standInRowsFor(standIn.choice, standIn.state);
      const landed = clampPage(page, rows.length);
      const offset = (landed - 1) * SHOP_PAGE_SIZE;
      return {
        ok: true,
        cards: shopCardsFromRows(rows.slice(offset, offset + SHOP_PAGE_SIZE)),
        total: rows.length,
        page: landed,
        pages: pageCount(rows.length),
        viewer: { signedIn, canHide },
      };
    }
    const { userId, viewer } = await sessionViewer();
    const total = await countPublicBoards();
    const landed = clampPage(page, total);
    const rows = await listPublicBoards({ limit: SHOP_PAGE_SIZE, offset: (landed - 1) * SHOP_PAGE_SIZE, viewerId: userId });
    return { ok: true, cards: shopCardsFromRows(rows), total, page: landed, pages: pageCount(total), viewer };
  } catch (error) {
    console.error("Shaper: the Community Board Shop's page could not be read", error);
    return { ok: false };
  }
}

/**
 * One public board by id, or null: a uuid on the real path, a stand-in id under the stand-in; anything else is null. When
 * the public read finds nothing and only when the reader is the founder, a board he hid is tried next (quick 261213-363),
 * so his preview of a hidden board loads its drawings and Open as a Copy; nobody else's answer changes.
 */
export async function readShopBoard(id: string): Promise<ShopBoardRow | null> {
  const standIn = await shopStandInForRequest();
  if (standIn) {
    if (standIn.choice === "error" || id === SHOP_STAND_IN_BROKEN_ID) return null;
    const found = standInRowsFor(standIn.choice, standIn.state).find((row) => row.id === id);
    if (found) return found;
    if (!shopStandInViewer(standIn.choice).canHide) return null;
    return standInHiddenRowsFor(standIn.choice, standIn.state).find((row) => row.id === id) ?? null;
  }
  const boardId = boardIdOf(id);
  if (boardId === null) return null;
  const { userId, viewer } = await sessionViewer();
  const row = await publicBoardById(boardId, userId);
  if (row !== null || !viewer.canHide || userId === null) return row;
  return hiddenBoardById(boardId, userId);
}

/**
 * The founder's Hidden boards (quick 261213-363): every public board he hid, newest-hidden first, as the Shop's own cards
 * — or null for anyone who is not the founder, so /shop draws nothing for them. Who is looking is decided FIRST and outside
 * the read's own try, so nobody but the founder can ever be handed `{ ok: false }` (which would tell them the section
 * exists); a failure to tell who is looking answers null too. Only then is the list read, and a throw there is logged and
 * answers `{ ok: false }`, for the section's error line.
 */
export async function readHiddenShopBoards(): Promise<ShopHiddenRead | null> {
  let looking: { standIn: Awaited<ReturnType<typeof shopStandInForRequest>>; userId: string | null; viewer: ShopViewer };
  try {
    const standIn = await shopStandInForRequest();
    if (standIn) {
      const { signedIn, canHide, userId } = shopStandInViewer(standIn.choice);
      looking = { standIn, userId, viewer: { signedIn, canHide } };
    } else {
      looking = { standIn: null, ...(await sessionViewer()) };
    }
  } catch (error) {
    console.error("Shaper: who is looking at the Shop's Hidden boards could not be told", error);
    return null;
  }
  const { standIn, userId, viewer } = looking;
  if (!viewer.canHide || userId === null) return null;
  try {
    const rows = standIn ? standInHiddenRowsFor(standIn.choice, standIn.state) : await listHiddenBoards({ viewerId: userId });
    return { ok: true, cards: shopCardsFromRows(rows), viewer };
  } catch (error) {
    console.error("Shaper: the Community Board Shop's hidden boards could not be read", error);
    return { ok: false };
  }
}
