/**
 * The Shop's mark — the one rule for which small picture, if any, tells a shaper where a board stands with the Community
 * Board Shop, and which words go with it (quick 261213-fah, sketch 025, the founder's choice of 2026-12-13).
 *
 * A board in the Shop gets a globe, a board the founder hid from the Shop gets a crossed-out eye, and a private board gets
 * nothing. On the Board Rack the mark stands after the board's name; on the design pages it stands beside Save and after
 * the name in the tab band, as a little reminder that saving this board changes what the Shop shows too.
 *
 * Pure: no React, browser or database import, so the rule is tested on its own.
 */

import type { RackShopState } from "@/lib/models/rack-models";
import { SHOP_COPY } from "./shop-copy";

/** The two pictures the mark can be: lucide's `Globe` and `EyeOff`. */
export type ShopMarkIcon = "globe" | "eye-off";

/** A mark to draw: the board's Shop state, its picture, and its note (the hover note and the screen-reader name). */
export interface ShopMarkFace {
  state: "public" | "hidden";
  icon: ShopMarkIcon;
  note: string;
}

/** The rack card's mark after a board's name, or null for a private board. */
export function rackShopMark(shop: RackShopState): ShopMarkFace | null {
  if (shop === "public") return { state: "public", icon: "globe", note: SHOP_COPY.mark.public };
  if (shop === "hidden") return { state: "hidden", icon: "eye-off", note: SHOP_COPY.mark.hidden };
  return null;
}

/** The design screens are the addresses under `/design/`: TEMPLATE, ROCKER, BOTTOM, RAILS, VOLUME, FINS, SUMMARY and 3D. */
const DESIGN_SCREEN_PREFIX = "/design/";

/**
 * The design pages' mark, or null. It draws only for a saved board (one with a place in the rack), only on the eight
 * design screens, and only when that board is in the Shop or hidden from it. The reminder is about editing this board, so
 * the home page, the Shop and every other page get none: there it would read as a stray globe next to Save.
 */
export function pageShopMark({
  modelId,
  shop,
  pathname,
}: {
  modelId: string | null;
  shop: RackShopState;
  pathname: string | null;
}): ShopMarkFace | null {
  if (modelId === null) return null;
  if (pathname === null || !pathname.startsWith(DESIGN_SCREEN_PREFIX) || pathname.length <= DESIGN_SCREEN_PREFIX.length) {
    return null;
  }
  if (shop === "public") return { state: "public", icon: "globe", note: SHOP_COPY.mark.pagePublic };
  if (shop === "hidden") return { state: "hidden", icon: "eye-off", note: SHOP_COPY.mark.pageHidden };
  return null;
}
