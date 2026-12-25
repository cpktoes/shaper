/**
 * The one lock rule (Phase 27, D-06, D-16): the only place the app decides whether a control on a screen is locked.
 * Every screen that draws a padlock asks `lockOf`, through `components/locks/use-lock.ts`, and gets one of three
 * answers.
 *
 * - `open`: the shaper's tier has the feature. The control does what it does.
 * - `today`: the tier lacks the feature, and the new tier rules are not in force (the go-live switch is off or at
 *   interim). The screen does exactly what it does today: a greyed card, a "premium feature" line, or nothing at all.
 *   No padlock, no window, no word changes. This is what keeps the live site untouched until charging starts.
 * - `padlock`: the tier lacks the feature and the new rules are in force. The control stays in its place, readable and
 *   pressable, with a small padlock, and a press opens the window that names the tier that has it.
 *
 * Why three answers and not "locked or not": a yes-or-no answer cannot tell "locked the way the live site locks it
 * today" from "locked with a padlock once charging starts", and treating the two as one would change the live site.
 *
 * A record that could not be read is treated as open, never as a padlock (D-16). When the database hiccups, the server
 * hands the page the free answer beside the fact that it could not check. Drawing padlocks from that would tell a
 * paying shaper they have no plan, which is the worse mistake. The server still refuses to make a file it cannot
 * check, with its own "try again" words, so nothing is given away by this.
 *
 * Pure: it imports only the tier table, so the whole rule is tested on its own (`lock.test.ts`), for every feature in
 * every state of the switch.
 */

import { TIER_IDS, tierHas, type FeatureId, type TierId } from "./tier-table";

/** What a screen does with a control: leave it open, do what it does today, or draw the padlock. */
export type Lock = "open" | "today" | "padlock";

/**
 * Is `feature` locked for this shaper, and in which way? `ent` is what the server handed the page: whether the new
 * rules are in force (`live`), whether the account's record could be read (`unreadable`), and what the tier includes
 * (`has`).
 */
export function lockOf(ent: { live: boolean; unreadable: boolean; has(feature: FeatureId): boolean }, feature: FeatureId): Lock {
  if (ent.has(feature)) return "open";
  if (!ent.live) return "today";
  return ent.unreadable ? "open" : "padlock";
}

/**
 * The lowest tier that has `feature`: the tier a lock window names. Worked out from the table (the first tier, lowest
 * first, that includes it), so moving a feature between tiers moves the name in every window with no word retyped.
 */
export function lockTierOf(feature: FeatureId): TierId {
  return TIER_IDS.find((tier) => tierHas(tier, feature)) ?? TIER_IDS[TIER_IDS.length - 1];
}

/**
 * Must this shaper have an account before a print is made (D-12)? True only for a visitor once the new rules are in
 * force: printing what the free tier includes stays free, and it takes an account, so the screen opens the small
 * "Printing is free with an account" window where it would have printed.
 *
 * False with the switch off or at interim, so a visitor on the live site prints exactly as today (D-15). False when the
 * answer could not be read (D-16): nobody is stopped on a guess. False for anyone signed in, on any tier: what a tier
 * includes is `lockOf`'s question, not this one.
 *
 * `signedIn` is the server's own word, handed to the page beside the answer. The page never works it out.
 */
export function printNeedsAccount(ent: { live: boolean; unreadable: boolean; signedIn: boolean }): boolean {
  return ent.live && !ent.unreadable && !ent.signedIn;
}
