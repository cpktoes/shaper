/**
 * The Shop's mark — the one rule for which small picture tells a shaper where a board stands with the Community Board
 * Shop, and which words go with it (quick 261213-fah, sketch 025, the founder's choice of 2026-12-13).
 *
 * A board in the Shop gets a globe, a board the founder hid from the Shop gets a crossed-out eye, and a private board gets
 * a crossed-out globe (Phase 27, D-28, the founder 2026-12-26: "a more distinct Private Board mark"; it used to get
 * nothing). On the Board Rack the mark stands after the board's name, a private board's as a tag with the word PRIVATE; on
 * the design pages it stands beside Save and after the name in the tab band. Never a padlock: that means a locked board.
 *
 * Pure: no React, browser or database import, so the rule is tested on its own.
 */

import type { RackShopState } from "@/lib/models/rack-models";
import { SHOP_COPY } from "./shop-copy";

/** The three pictures the mark can be: lucide's `Globe`, `EyeOff` and `GlobeOff`. */
export type ShopMarkIcon = "globe" | "eye-off" | "globe-off";

/** A mark to draw: the board's Shop state, its picture, and its note (the hover note and the screen-reader name). */
export interface ShopMarkFace {
  state: RackShopState;
  icon: ShopMarkIcon;
  note: string;
}

/** The rack card's mark after a saved board's name. The unsaved board has none: its caption never asks. */
export function rackShopMark(shop: RackShopState): ShopMarkFace {
  if (shop === "public") return { state: "public", icon: "globe", note: SHOP_COPY.mark.public };
  if (shop === "hidden") return { state: "hidden", icon: "eye-off", note: SHOP_COPY.mark.hidden };
  return { state: "private", icon: "globe-off", note: SHOP_COPY.mark.private };
}

/** The design screens are the addresses under `/design/`: TEMPLATE, ROCKER, BOTTOM, RAILS, VOLUME, FINS, SUMMARY and 3D. */
const DESIGN_SCREEN_PREFIX = "/design/";

/**
 * The design pages' mark, or null. It draws only for a saved board (one with a place in the rack) and only on the eight
 * design screens. The mark is about the board being edited, so the home page, the Shop and every other page get none:
 * there it would read as a stray globe next to Save. `shop` is null for a board that came back from this browser with no
 * word of where it stands; it gets no mark either, since calling it private could be untrue.
 */
export function pageShopMark({
  modelId,
  shop,
  pathname,
}: {
  modelId: string | null;
  shop: RackShopState | null;
  pathname: string | null;
}): ShopMarkFace | null {
  if (modelId === null) return null;
  if (pathname === null || !pathname.startsWith(DESIGN_SCREEN_PREFIX) || pathname.length <= DESIGN_SCREEN_PREFIX.length) {
    return null;
  }
  if (shop === "public") return { state: "public", icon: "globe", note: SHOP_COPY.mark.pagePublic };
  if (shop === "hidden") return { state: "hidden", icon: "eye-off", note: SHOP_COPY.mark.pageHidden };
  if (shop === "private") return { state: "private", icon: "globe-off", note: SHOP_COPY.mark.pagePrivate };
  return null;
}
