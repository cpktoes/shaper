/**
 * A Pro shaper's logo on the preview of their public boards (Phase 21, D-30 to D-33): the rules that decide whether it
 * shows and how big it draws. The paper logo Phase 19 keeps on the account (the order form's) is drawn in the preview's
 * head beside "Shaped by …" only when its owner is premium at read time (D-32, the one rule `isPremiumClaims` applied to
 * the owner's Clerk public metadata), has a logo, and has left `Show my logo in the Shop` on (D-31, null reads as on);
 * and only after the order form's own allow-list (`parseStoredLogo`) has passed it, because this is the first time one
 * account's picture is shown to someone else (D-33). This file is the one place the logo's on-screen size is worked out:
 * 32 dots tall at its own shape, a very wide logo capped at 160 dots wide and shrunk to keep that shape.
 *
 * Pure: it imports only `lib/premium.ts` and `lib/brand-preference.ts` — no React, database or Clerk — so every rule here
 * is tested on its own.
 */

import { parseStoredLogo, type BrandLogo } from "@/lib/brand-preference";
import { isPremiumClaims } from "@/lib/premium";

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

/** Is the board's OWNER premium? Their Clerk public metadata read by the one rule the session's claims are (D-20). */
export function ownerIsPremium(publicMetadata: unknown): boolean {
  return isPremiumClaims({ metadata: publicMetadata });
}

/**
 * Should Clerk be asked whether the owner is premium? Only when the owner left the switch on and has a logo — a
 * switched-off or logo-less owner never costs a Clerk call.
 */
export function shopLogoNeedsPremiumCheck(owner: { brandInShop: boolean | null; hasLogo: boolean }): boolean {
  return brandInShopOf(owner.brandInShop) && owner.hasLogo;
}

/**
 * The logo a stranger may be shown, or null: only for a premium owner who left the switch on and has a logo, and only
 * when the stored picture passes the order form's allow-list (a real PNG data URL whose header matches its stored size).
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
