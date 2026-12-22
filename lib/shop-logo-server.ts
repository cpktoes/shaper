/**
 * A Pro shaper's logo for the Shop preview of one of their public boards (Phase 21, D-30 to D-33), read on the server
 * each time the preview opens. It answers the owner's paper logo — already through the order form's allow-list
 * (`shopLogoFor` → `parseStoredLogo`) — or null, and nothing else: never the owner's id, which no code here uses, and
 * never anything of the owner's account record. Its importers are `app/actions/shop-board.ts` (the preview) and
 * `app/actions/shop.ts` (Report Board's email, D-34); `lib/shop-logo-server.test.ts` pins both.
 *
 * In order: the board's owner, their switch, whether they have a logo and their own account record
 * (`shopLogoOwnerOf`, one statement, never the logo itself); then, only when the switch is on and a logo exists,
 * whether that record includes the Shop logo right now, decided by the one reader over the one tier table
 * (`ownerEntitlements(record).has("shop-logo")`, Phase 25, SRV-02) — so a lapsed owner's logo stops showing at once
 * and comes back on renewal, with nothing written or cleared; then, only after the reader said yes, the logo
 * (`shopLogoColumnsOf`, Phase 19 D-05).
 *
 * Clerk is not asked about anyone (it used to be: one Backend API call for every preview of a Pro board with a logo,
 * reading a Pro mark set by hand). This file imports nothing of Clerk's, so a mark set by hand in Clerk's dashboard
 * has no way to show a logo, and opening a preview costs no network call beyond the database's own.
 *
 * The question is about the board's OWNER, not the visitor. `ownerEntitlements` takes the owner's record and nothing
 * else: no dev view and no cookie, so the "See the app as" picker on the founder's machine can never hide a high-tier
 * owner's logo or reveal a free owner's (T-25-18).
 *
 * Any failure — the database down, the record's table not there — answers no logo, is logged with the error's kind
 * only (never the owner's id), and never stops the preview from opening.
 *
 * The dev-only Shop stand-in (`shopStandInForRequest`, never in a production build) answers from
 * `SHOP_STAND_IN_LOGOS` for its made-up owners. The stand-in viewer's own board follows the viewer: here the question
 * IS the visitor's own tier, so it goes to the reader as `standInEntitlements` (a pretend high-tier record for the
 * `pro` and `founder` cookies, none for `free`, under the real switch, and the dev picker wins when it is in force,
 * D-07), with the brand stand-in's paper logo and the switch kept in the community stand-in's store — so the switch
 * can be seen working end to end. The brand stand-in's cookie is read here for WHICH logo only, never for whether the
 * viewer is Pro (`lib/entitlements/stand-in-source.test.ts`). Its fixture logos are read from disk, so they are
 * imported with `await import(...)` on the stand-in's path alone (Phase 19's IN-02).
 */

import { cache } from "react";
import { cookies } from "next/headers";
import { boardIdOf } from "./account/import-designs";
import { BRAND_STAND_IN_CHOICES, BRAND_STAND_IN_COOKIE, brandStandInChoice, brandStandInEnabled } from "./brand/brand-stand-in";
import type { BrandFixtureLogoKey } from "./brand/__fixtures__/brand-fixture-logos";
import type { BrandLogo } from "./brand-preference";
import { standInBrandInShop } from "./community-server";
import { shopLogoColumnsOf, shopLogoOwnerOf } from "./db/shop-logo-queries";
import { ownerEntitlements, standInEntitlements } from "./entitlements-server";
import { shopLogoFor, shopLogoNeedsPremiumCheck } from "./shop/shop-logo";
import {
  SHOP_STAND_IN_LOGOS,
  shopStandInViewer,
  standInRowsFor,
  type ShopStandInChoice,
  type ShopStandInState,
} from "./shop/shop-stand-in";
import { shopStandInForRequest } from "./shop-stand-in-server";

/**
 * The brand stand-in's paper logo for this signed-out browser, or null (the brand stand-in off, or no paper logo). The
 * cookie says WHICH logo and nothing more: whether the viewer may show one is the reader's answer, asked by the caller.
 */
async function standInViewerPaperLogo(): Promise<BrandFixtureLogoKey | null> {
  if (!brandStandInEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_BRAND_STAND_IN })) return null;
  const choice = brandStandInChoice((await cookies()).get(BRAND_STAND_IN_COOKIE)?.value);
  if (choice === null) return null;
  const picked = BRAND_STAND_IN_CHOICES[choice];
  return picked === "unreadable" ? null : picked.logo;
}

/**
 * The stand-in's answer for one board: the viewer's own board follows the viewer (whether their tier includes the Shop
 * logo from the one reader, the logo from the brand stand-in, the switch from the community stand-in's store); a board in
 * the case table answers its made-up owner's case; any other board is a free shaper's, with no logo. A board hidden in
 * this session shows none, as the real read's public-only predicate gives none (quick 261213-363: the founder's preview
 * of a hidden board).
 */
async function standInShopLogo(id: string, choice: ShopStandInChoice | null, state: ShopStandInState): Promise<BrandLogo | null> {
  if (choice === "error" || state.hidden.has(id)) return null;
  const own = standInRowsFor(choice, state).find((row) => row.id === id)?.own === true;
  let owner: { premium: boolean; logo: BrandFixtureLogoKey | null; brandInShop: boolean } | undefined;
  if (own) {
    owner = {
      // The viewer's own tier, so the reader decides it: the cookie only says whose part the viewer plays.
      premium: (await standInEntitlements(shopStandInViewer(choice).premium)).has("shop-logo"),
      logo: await standInViewerPaperLogo(),
      brandInShop: await standInBrandInShop(),
    };
  } else {
    owner = SHOP_STAND_IN_LOGOS[id];
  }
  if (owner === undefined || owner.logo === null) return null;
  const { brandFixtureLogo } = await import("./brand/__fixtures__/brand-fixture-logos");
  return shopLogoFor({ premium: owner.premium, brandInShop: owner.brandInShop, logo: brandFixtureLogo(owner.logo) });
}

async function readShopLogoNow(id: string): Promise<BrandLogo | null> {
  try {
    const standIn = await shopStandInForRequest();
    if (standIn) return await standInShopLogo(id, standIn.choice, standIn.state);
    const boardId = boardIdOf(id);
    if (boardId === null) return null;
    const owner = await shopLogoOwnerOf(boardId);
    if (owner === null) return null;
    // Switched off or no logo: no logo whatever the owner's tier, so the tier is not looked at.
    if (!shopLogoNeedsPremiumCheck(owner)) return null;
    // The owner's own record decides, with no view and no cookie of the visitor's (T-25-18).
    const ownerHasIt = ownerEntitlements(owner.record).has("shop-logo");
    if (!ownerHasIt) return null;
    const columns = await shopLogoColumnsOf(boardId);
    // The flag handed on is the reader's own answer, never a yes written out here.
    return shopLogoFor({ premium: ownerHasIt, brandInShop: owner.brandInShop, logo: columns });
  } catch (error) {
    console.error("Shaper: a Shop logo could not be read", error instanceof Error ? error.name : typeof error);
    return null;
  }
}

/** The owner's logo for one public board's preview, or null. Never throws. */
export const readShopLogo = cache(readShopLogoNow);
