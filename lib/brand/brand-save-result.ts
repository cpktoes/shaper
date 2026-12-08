/**
 * What a brand save says back (Phase 19 code review, WR-01). A save the server declines — the caller is signed out, the
 * session is no longer premium, or the parser refused the payload — used to resolve quietly like a save that landed, so
 * the screen went on showing a logo and five typed lines the account never kept. Now each of the three brand actions
 * answers with this plain object: `{ saved: true }` when the write ran, or `{ saved: false, reason }` when nothing was
 * written. It is never thrown across the server boundary (a refused save is an answer, not a failure of the network) and
 * never carries the stored data back.
 *
 * Pure types and one helper: no React, no database, safe in a client bundle.
 */

/** Why nothing was written: no session, a session that is no longer premium, or a payload the parser refused. */
export type BrandSaveRefusal = "signed-out" | "locked" | "refused";

export type BrandSaveResult = { saved: true } | { saved: false; reason: BrandSaveRefusal };

/** The answer for a write that ran. */
export const BRAND_SAVED: BrandSaveResult = Object.freeze({ saved: true });

/** The answer for a write that was declined. */
export function brandRefused(reason: BrandSaveRefusal): BrandSaveResult {
  return { saved: false, reason };
}
