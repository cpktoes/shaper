/**
 * What the site says about launch day before plans are on (Phase 31, D-07, D-12, D-13): the lines added to the pricing
 * page while it can only be read, the strip, and the small window the strip opens. The key beside each entry is its key
 * on the founder's words page, `31-WORDS.md`, and `launch-copy.test.ts` holds each to it letter for letter: change the
 * page first.
 *
 * A line that names a day has a second form for once launch day has passed and plans are still off. One function answers
 * both, by the notice's kind, and answers null when there is no notice. That second form names no day.
 *
 * No plan's name, no day and no count is typed here. The names are handed in from the tier table, the days are the
 * notice's own (`launch-day.ts`), and the counts are the app's.
 *
 * It reaches no billing code, so any page and any browser file may import it.
 */

import { HALF_PRICE_DAYS } from "@/lib/entitlements/founding";
import { LIMITS, type TierId } from "@/lib/entitlements/tier-table";
import type { LaunchDates, LaunchNotice } from "./launch-day";

/** The plans' names as a shaper reads them: `TIER_NAMES`, handed in. */
export type PlanNames = Readonly<Record<TierId, string>>;

/** Who is an early user (D-13), in the one sentence every page says it with. */
export const EARLY_USER_SENTENCE = "Everyone with an account before plans start is an early user.";

/** One line in its two forms: with the days while launch day is ahead, without them once it has passed, or nothing. */
function line(notice: LaunchNotice, dated: (days: LaunchDates) => string, soon: string): string | null {
  switch (notice.kind) {
    case "dated":
      return dated(notice.dates);
    case "soon":
      return soon;
    case "none":
      return null;
  }
}

const CAD_AND_LOGO = "STEP and 3D .dxf files, the One Long Sheet and your logo need the";
const PRINTS_AND_BOARDS = `full-size printing, photo tracing, .brd files, private boards and saving more than ${LIMITS.free.savedBoards} boards need the`;

export const LAUNCH_COPY = Object.freeze({
  /** The pricing page while it can only be read. */
  pricing: Object.freeze({
    /** PR1: above the three plans. */
    starts: (notice: LaunchNotice): string | null =>
      line(notice, ({ launchDay }) => `Plans start on ${launchDay}. Nothing can be bought before then.`, "Plans start soon. Nothing can be bought yet."),
    /** PR2: under it, the early user's offer. */
    offer: (notice: LaunchNotice, names: PlanNames): string | null =>
      line(
        notice,
        ({ lastFreeDay, halfPriceDay }) =>
          `${EARLY_USER_SENTENCE} Early users get the ${names.low} plan free through ${lastFreeDay}, and half price on a plan started by ${halfPriceDay}.`,
        `${EARLY_USER_SENTENCE} Early users get the ${names.low} plan free for a month, and half price on a plan started in the first ${HALF_PRICE_DAYS} days.`,
      ),
    /** PR3: on each paid plan's card, where the buying button will be. */
    cardStarts: (notice: LaunchNotice): string | null => line(notice, ({ launchDay }) => `Starts ${launchDay}`, "Starts soon"),
  }),

  /** The strip on the home page and the design pages. */
  strip: Object.freeze({
    /** S1: for a signed-in shaper. */
    shaper: (notice: LaunchNotice): string | null =>
      line(notice, ({ launchDay }) => `Paid plans start on ${launchDay}. You keep every board.`, "Paid plans start soon. You keep every board."),
    /** S2: its button, which opens the window. */
    button: "What Changes",
    /** S3: its put-away button, as a screen reader says it. */
    close: "Close",
    /** S12: for a visitor who is not signed in, on the home page only. */
    visitor: (notice: LaunchNotice): string | null =>
      line(
        notice,
        ({ launchDay }) => `Plans start on ${launchDay}. Designing stays free. From that day, printing needs a free account.`,
        "Plans start soon. Designing stays free. Once they start, printing needs a free account.",
      ),
    /** S13: the visitor's link, to the pricing page. */
    visitorLink: "See the Plans",
  }),

  /** The window the strip's button opens. Its lines stand in this order. */
  window: Object.freeze({
    /** S4: its title. */
    title: (notice: LaunchNotice): string | null => line(notice, ({ launchDay }) => `Paid plans start on ${launchDay}`, "Paid plans start soon"),
    /** S5: line 1, the free month and what comes after it. */
    freeMonth: (notice: LaunchNotice, names: PlanNames): string | null => {
      const after = `After that you're on the ${names.free} plan, which is free.`;
      return line(
        notice,
        ({ lastFreeDay }) => `You get the ${names.low} plan free through ${lastFreeDay}. ${after}`,
        `You get the ${names.low} plan free for a month from the day plans start. ${after}`,
      );
    },
    /** S6: line 2, what needs the higher paid plan. */
    needsHigh: (notice: LaunchNotice, names: PlanNames): string | null =>
      line(
        notice,
        ({ launchDay }) => `From ${launchDay}, ${CAD_AND_LOGO} ${names.high} plan.`,
        `From the day plans start, ${CAD_AND_LOGO} ${names.high} plan.`,
      ),
    /** S7: line 3, what needs the lower paid plan once the free month is over. */
    needsLow: (notice: LaunchNotice, names: PlanNames): string | null =>
      line(
        notice,
        ({ lastFreeDay }) => `After ${lastFreeDay}, ${PRINTS_AND_BOARDS} ${names.low} plan.`,
        `After your free month, ${PRINTS_AND_BOARDS} ${names.low} plan.`,
      ),
    /** S8: line 4, half price. */
    halfPrice: (notice: LaunchNotice): string | null =>
      line(
        notice,
        ({ halfPriceDay }) => `Start a paid plan by ${halfPriceDay} and you pay half price for as long as you keep it.`,
        `Start a paid plan in the first ${HALF_PRICE_DAYS} days and you pay half price for as long as you keep it.`,
      ),
    /** S9: line 5, with the day the terms page carries, already written out. Null, so no line, when it carries none. */
    newTerms: (newTermsDay: string | null): string | null =>
      newTermsDay === null ? null : `Our new terms apply to you from ${newTermsDay}, or from the day you buy a plan if that comes first.`,
    /** S9A: line 6, with the day the privacy page carries, already written out. Null, so no line, when it has no new policy. */
    newPrivacy: (newPrivacyDay: string | null): string | null => (newPrivacyDay === null ? null : `We have a new Privacy Policy, from ${newPrivacyDay}.`),
    /** S10: line 7. */
    email: "We'll email you news and offers only if you say yes.",
    /** S11: its three links and its button, in this order. */
    links: Object.freeze({
      pricing: "Compare the Plans",
      terms: "Read the Terms",
      privacy: "Read the Privacy Policy",
    }),
    close: "Close",
  }),
} as const);
