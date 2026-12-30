/**
 * The one place the seller's legal name and street address are read (Phase 30, D-19).
 *
 * Both payment windows show every buyer who is selling before they pay. The name and the address are the founder's own
 * (the address is his home at first, a private mailbox's later), so they are kept in no file of this repository. They
 * live in two settings on the server, `SHAPER_SELLER_NAME` and `SHAPER_SELLER_ADDRESS`, that he fills in himself. This
 * file reads those two settings and nothing else does (`lib/billing/seller-source.test.ts`).
 *
 * - **Read when a request asks, as plain property reads.** Neither name starts with the prefix that hands a setting to
 *   browsers, so neither value is ever written into a file a visitor downloads. Changing the address is a change of
 *   one setting and a redeploy: no code, no version of the stored words, nobody asked to agree again.
 * - **Reached from the billing actions alone** (`app/actions/billing.ts`): the one action that answers a payment
 *   window's question, and the two that sell. No layout, no page and no component imports this file, so the values
 *   are never part of a page's own HTML or of a prop.
 * - **Nothing here logs and nothing here throws.** A value can therefore reach neither a log line nor an error.
 *
 * **A copy of the site that has none.** With either setting missing or blank:
 *
 * - a development copy (this machine's dev server, the browser suite) answers `not-set`: the window draws a line that
 *   says so plainly, and goes on working;
 * - a production build (the live site, a Preview copy, `next start` on this machine) answers `missing`: the window
 *   says try again where its box would be, and the server refuses to sell before any yes is stored. Nothing is sold
 *   with no seller to show.
 *
 * `process.env.NODE_ENV` is read as a literal property access, the form Next writes in as "production" when it builds.
 */

/** What the settings answer: the seller to show, or which of the two ways a copy of the site is without one. */
export type SellerAnswer =
  /** Both settings are there. The name and the address, with the spaces around each taken off. */
  | { kind: "seller"; name: string; address: string }
  /** A development copy with a setting missing or blank. The window says so and goes on working. */
  | { kind: "not-set" }
  /** A production build with a setting missing or blank. Nothing is sold. */
  | { kind: "missing" };

/**
 * The rule, pure: both settings there, each with something other than spaces in it, is the seller. Either one missing
 * or blank is `missing` in a production build and `not-set` anywhere else.
 */
export function sellerAnswerOf(input: { nodeEnv: string | undefined; name: string | undefined; address: string | undefined }): SellerAnswer {
  const name = (input.name ?? "").trim();
  const address = (input.address ?? "").trim();
  if (name !== "" && address !== "") return { kind: "seller", name, address };
  return input.nodeEnv === "production" ? { kind: "missing" } : { kind: "not-set" };
}

/** The seller as this server's own settings have it, read now. */
export function sellerAnswer(): SellerAnswer {
  return sellerAnswerOf({ nodeEnv: process.env.NODE_ENV, name: process.env.SHAPER_SELLER_NAME, address: process.env.SHAPER_SELLER_ADDRESS });
}
