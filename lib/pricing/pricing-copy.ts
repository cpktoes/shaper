/**
 * The pricing page's words (Phase 27, BILL-01; the founder's first drafts, 27-RESEARCH.md section R). Every word a
 * shaper reads on `/pricing` lives here, never inline in the page, so the founder marks up one file.
 *
 * A tier's name and a price are never typed here: the page reads them from `TIER_NAMES` and `TIER_PRICE_CENTS` in
 * `lib/entitlements/tier-table.ts`, through `lib/pricing/price-text.ts`. These are only the words around them.
 *
 * This plan holds the page's first slice: its title, headline, lead and the three small words a price is read with.
 * Plan 27-03 adds the cards' bullets, the Monthly and Yearly switch, the promises and the table to this same object.
 *
 * No React, Next, browser API or network import in this file.
 */

export const PRICING_COPY = Object.freeze({
  /** The browser tab's title. Set only when the page is shown at all. */
  pageTitle: "Shaper Assistant Pricing",
  headline: "Design free. Pay when you cut.",
  lead: "Every design screen is free on every plan. The paid plans add the true-size printing and the files.",
  /** What the free tier's price reads. */
  free: "Free",
  /** After a monthly price: "{price} a month". */
  aMonth: "a month",
  /** The yearly price beside the monthly one: "or {price} a year". */
  orAYear: (year: string): string => `or ${year} a year`,
} as const);
