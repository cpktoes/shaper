/**
 * The one tier table (Phase 25, TIER-07): what Free, the low tier and the high tier each include, features and board
 * counts both. This file is the one place a feature moves between tiers and the one place a board count changes.
 *
 * - Moving a feature is one word on one line of `FEATURES`: to put `.brd` export back on the high tier, change
 *   `"brd-export": "low"` to `"high"`.
 * - Changing a count is one number on one line of `LIMITS`. (`lib/entitlements/tier-table.test.ts` pins the founder's
 *   six numbers, so a count needs a second edit there on purpose: it is a money decision.)
 *
 * Only what a tier can lock appears here. Everything not listed (every design screen, the GUIDE, the Overview Sheet,
 * the order form with its line, the app's own board file, a `.brd`'s preview, deleting an account) is free for
 * everyone.
 *
 * The tier ids `free`, `low` and `high` are the stable ids behind the names a shaper reads: FAIR, GOOD and EPIC, set once
 * in `TIER_NAMES` below (Phase 27, D-01, D-02). The ids are what the account record, Stripe's lookup keys and every
 * check hold, so a name could change without touching any of them. The four normal prices sit beside the names, in
 * `TIER_PRICE_CENTS`, so the pricing page, the lock windows and Stripe's catalogue all read one figure. Nothing here
 * says who has which tier: that is the account record, read through `lib/entitlements/reader.ts`.
 *
 * Pure on purpose: it imports nothing (`lib/entitlements/purity.test.ts`), so the table is tested on its own and no
 * check can reach a database, Clerk or Stripe through it.
 */

/** The tiers, lowest first. A tier has every feature of the tiers before it. */
export const TIER_IDS = ["free", "low", "high"] as const;

export type TierId = (typeof TIER_IDS)[number];

/**
 * The name a shaper reads for each tier (Phase 27, D-01): FAIR is the free tier, GOOD the $6 one and EPIC the $15 one.
 * Always in capitals, and stored that way, so a name reads the same in a sentence, on a button, on a receipt and to a
 * search, and nothing depends on a text style. This is the one place a tier's name is typed: every screen, the lock
 * windows, the pricing page, the dev picker and Stripe's product names read it from here (D-02).
 */
export const TIER_NAMES = Object.freeze({
  free: "FAIR",
  low: "GOOD",
  high: "EPIC",
} as const satisfies Record<TierId, string>);

/** The two tiers a shaper pays for. */
export type PaidTierId = Exclude<TierId, "free">;

/**
 * The four normal prices, in US cents: GOOD is $6 a month or $48 a year, EPIC $15 a month or $120 a year. A year is
 * eight months' price, which is what lets the pricing page say "save a third" (`tier-table.test.ts` holds it). The one
 * place a normal price is typed; the founders' half prices are not here, so they never reach a page.
 */
export const TIER_PRICE_CENTS = Object.freeze({
  low: Object.freeze({ month: 600, year: 4800 }),
  high: Object.freeze({ month: 1500, year: 12000 }),
} as const satisfies Record<PaidTierId, { month: number; year: number }>);

/** Each lockable feature and the lowest tier that has it. One line per feature; moving one is editing its word. */
export const FEATURES = {
  // May turn a board private, up to the tier's own count in LIMITS.
  "private-boards": "low",
  // A NEW board starts private. The high tier only (D-16): a low-tier shaper's new board starts public, and they make
  // up to five private by hand.
  "private-by-default": "high",
  // The Full Sized Template, the Paper Saver and RAILS' full-size rail print. Not the order form's Bottom Contours or
  // Rail Band pages: the whole order form is free (Phase 27, D-09).
  "full-size-printing": "low",
  // The order form without its "Designed with Shaper Assistant" line.
  "order-form-clean": "low",
  // Tracing an outline from a photo.
  "photo-trace": "low",
  // Export .brd File (the founder's ruling of 2026-12-21: on the low tier).
  "brd-export": "low",
  // Open as a Board from a .brd file.
  "brd-open": "low",
  // The One Long Sheet.
  "long-sheet": "high",
  // Export STEP File.
  "step-export": "high",
  // Export 3D .dxf File.
  "dxf-export": "high",
  // The shaper's logo and lines on the order form, and the logo on the 3D bay's walls.
  branding: "high",
  // The shaper's logo beside their boards in the Shop.
  "shop-logo": "high",
} as const satisfies Record<string, TierId>;

export type FeatureId = keyof typeof FEATURES;

/** Every feature id, taken from `FEATURES` itself, so a new feature is one new line there and nothing here. */
export const FEATURE_IDS = Object.keys(FEATURES) as FeatureId[];

/**
 * How many boards each tier may save, and how many of those may be private (REQUIREMENTS.md LIMIT-01: a free shaper
 * saves up to 3 boards, all public; a low-tier shaper up to 25, of which up to 5 private; a high-tier shaper up to 100,
 * all of which may be private).
 */
export const LIMITS = {
  free: { savedBoards: 3, privateBoards: 0 },
  low: { savedBoards: 25, privateBoards: 5 },
  high: { savedBoards: 100, privateBoards: 100 },
} as const satisfies Record<TierId, { savedBoards: number; privateBoards: number }>;

/**
 * The seven things an account marked Pro by hand has on today's site. While the go-live switch is off, these (and only
 * these) are what a high-tier record turns on, and everything else in `FEATURES` stays open to everyone (D-04).
 */
export const TODAY_PRO_FEATURES = [
  "private-boards",
  "private-by-default",
  "branding",
  "long-sheet",
  "step-export",
  "dxf-export",
  "shop-logo",
] as const satisfies readonly FeatureId[];

/** The only texts an account record's `grant_tier` may hold to count as a grant. Anything else reads as free. */
export const GRANT_TIERS = ["low", "high"] as const satisfies readonly TierId[];

/**
 * Where a grant in the account record came from: `hand-mark` (moved from the Pro mark set by hand in Clerk, D-08) or
 * `site-owner` (the site owner's own account, D-10).
 */
export const GRANT_SOURCES = ["hand-mark", "site-owner"] as const;

export type GrantSource = (typeof GRANT_SOURCES)[number];

/**
 * True when `tier` includes `feature`: the tier stands at or above the feature's lowest tier. A text that is no tier or
 * no feature in this table is never included.
 */
export function tierHas(tier: TierId, feature: FeatureId): boolean {
  if (!Object.hasOwn(FEATURES, feature)) return false;
  const at = TIER_IDS.indexOf(tier);
  return at >= 0 && at >= TIER_IDS.indexOf(FEATURES[feature]);
}
