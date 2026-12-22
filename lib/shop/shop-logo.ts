/**
 * A Pro shaper's logo on the preview of their public boards (Phase 21, D-30 to D-33): the rules that decide whether it
 * shows and how big it draws. The paper logo Phase 19 keeps on the account (the order form's) is drawn in the preview's
 * head beside "Shaped by …" only when its owner's tier includes the Shop logo at read time (D-32), has a logo, and has
 * left `Show my logo in the Shop` on (D-31, null reads as on); and only after the order form's own allow-list
 * (`parseStoredLogo`) has passed it, because this is the first time one account's picture is shown to someone else
 * (D-33). This file is the one place the logo's on-screen size is worked out: 32 dots tall at its own shape, a very wide
 * logo capped at 160 dots wide and shrunk to keep that shape.
 *
 * Who says the owner's tier includes it (Phase 25, SRV-02): never this file. The caller hands `shopLogoFor` a plain
 * yes or no, and that answer comes from the one reader over the owner's own account record
 * (`ownerEntitlements(record).has("shop-logo")` in `lib/shop-logo-server.ts`). Nothing here reads Clerk, a session's
 * claims or an account's metadata, so a Pro mark set by hand in Clerk has no way to show a logo.
 *
 * Pure: it imports only `lib/brand-preference.ts` — no React, database or Clerk — so every rule here is tested on its
 * own.
 */

import { parseStoredLogo, type BrandLogo } from "@/lib/brand-preference";

/** The logo's height in the preview's head, in dots. */
export const SHOP_LOGO_HEIGHT = 32;

/** The widest the logo ever draws, in dots; a wider logo shrinks to this width and keeps its shape. */
export const SHOP_LOGO_MAX_WIDTH = 160;

/** The stored switch as the shaper sees it: never set (null, or no settings row) reads as on. */
export function brandInShopOf(stored: boolean | null | undefined): boolean {
  return stored !== false;
}

/** A switch value sent from the browser: a real boolean, or null (refused). */
export function readBrandInShopInput(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

/**
 * Is the owner's tier worth looking at? Only when the owner left the switch on and has a logo — for a switched-off or
 * logo-less owner the answer is no logo whatever their tier, so it is never asked.
 */
export function shopLogoNeedsPremiumCheck(owner: { brandInShop: boolean | null; hasLogo: boolean }): boolean {
  return brandInShopOf(owner.brandInShop) && owner.hasLogo;
}

/**
 * The logo a stranger may be shown, or null: only for an owner whose tier includes the Shop logo (`premium`, the one
 * reader's answer handed in by the caller), who left the switch on and has a logo, and only when the stored picture
 * passes the order form's allow-list (a real PNG data URL whose header matches its stored size).
 */
export function shopLogoFor(input: {
  premium: boolean;
  brandInShop: boolean | null;
  logo: { src: unknown; width: unknown; height: unknown } | null;
}): BrandLogo | null {
  if (!input.premium || !brandInShopOf(input.brandInShop) || input.logo === null) return null;
  return parseStoredLogo(input.logo.src, input.logo.width, input.logo.height);
}

/** The logo's box on the screen, in dots (not rounded): 32 tall at its own shape, or 160 wide when that is wider. */
export function shopLogoBox(logo: { width: number; height: number }): { width: number; height: number } {
  const width = (logo.width / logo.height) * SHOP_LOGO_HEIGHT;
  if (width > SHOP_LOGO_MAX_WIDTH) {
    return { width: SHOP_LOGO_MAX_WIDTH, height: (SHOP_LOGO_MAX_WIDTH * logo.height) / logo.width };
  }
  return { width, height: SHOP_LOGO_HEIGHT };
}
