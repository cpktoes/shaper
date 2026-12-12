/**
 * A Pro shaper's logo for the Shop preview of one of their public boards (Phase 21, D-30 to D-33), read on the server
 * each time the preview opens. It answers the owner's paper logo — already through the order form's allow-list
 * (`shopLogoFor` → `parseStoredLogo`) — or null, and nothing else: never the owner's id, which is used here for one Clerk
 * call and dropped. Its importers are `app/actions/shop-board.ts` (the preview) and `app/actions/shop.ts` (Report Board's
 * email, D-34); `lib/shop-logo-server.test.ts` pins both.
 *
 * In order: the board's owner, their switch and whether they have a logo (`shopLogoOwnerOf`, never the logo itself);
 * then, only when the switch is on and a logo exists, whether the owner is premium right now, from their Clerk public
 * metadata through the one rule (`ownerIsPremium`, D-20, D-32) — so a lapsed owner's logo stops showing at once and comes
 * back on renewal, with nothing written or cleared; then, only after Clerk said premium, the logo (`shopLogoColumnsOf`,
 * Phase 19 D-05).
 *
 * The cost, said plainly: opening the preview of a Pro-with-logo board makes one Clerk Backend API call
 * (`users.getUser`), deduped within one request by React `cache()` and skipped when the switch is off or there is no
 * logo. Any failure — Clerk down or rate-limited, the database — answers no logo, is logged with the error's kind only
 * (never the owner's id), and never stops the preview from opening.
 *
 * The dev-only Shop stand-in (`shopStandInForRequest`, never in a production build) answers from
 * `SHOP_STAND_IN_LOGOS`; its fixture logos are read from disk, so they are imported with `await import(...)` on the
 * stand-in's path alone (Phase 19's IN-02).
 */

import { cache } from "react";
import { clerkClient } from "@clerk/nextjs/server";
import { boardIdOf } from "./account/import-designs";
import type { BrandLogo } from "./brand-preference";
import { shopLogoColumnsOf, shopLogoOwnerOf } from "./db/shop-logo-queries";
import { ownerIsPremium, shopLogoFor, shopLogoNeedsPremiumCheck } from "./shop/shop-logo";
import { SHOP_STAND_IN_LOGOS, type ShopStandInChoice } from "./shop/shop-stand-in";
import { shopStandInForRequest } from "./shop-stand-in-server";

/** The stand-in's answer for one board: the case table's owner, or no logo. */
async function standInShopLogo(id: string, choice: ShopStandInChoice | null): Promise<BrandLogo | null> {
  if (choice === "error") return null;
  const entry = SHOP_STAND_IN_LOGOS[id];
  if (entry === undefined || entry.logo === null) return null;
  const { brandFixtureLogo } = await import("./brand/__fixtures__/brand-fixture-logos");
  return shopLogoFor({ premium: entry.premium, brandInShop: entry.brandInShop, logo: brandFixtureLogo(entry.logo) });
}

async function readShopLogoNow(id: string): Promise<BrandLogo | null> {
  try {
    const standIn = await shopStandInForRequest();
    if (standIn) return await standInShopLogo(id, standIn.choice);
    const boardId = boardIdOf(id);
    if (boardId === null) return null;
    const owner = await shopLogoOwnerOf(boardId);
    if (owner === null) return null;
    if (!shopLogoNeedsPremiumCheck(owner)) return null;
    const user = await (await clerkClient()).users.getUser(owner.ownerId);
    if (!ownerIsPremium(user.publicMetadata)) return null;
    const columns = await shopLogoColumnsOf(boardId);
    return shopLogoFor({ premium: true, brandInShop: owner.brandInShop, logo: columns });
  } catch (error) {
    console.error("Shaper: a Shop logo could not be read", error instanceof Error ? error.name : typeof error);
    return null;
  }
}

/** The owner's logo for one public board's preview, or null. Never throws. */
export const readShopLogo = cache(readShopLogoNow);
