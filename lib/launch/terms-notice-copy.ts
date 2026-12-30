/**
 * The words of the notice of the new terms (Phase 32, plan 32-03; D-10): the one line that stands in the app until the
 * new terms reach the accounts that were here before them. The key beside each entry is its key on the founder's words
 * page, `32-WORDS.md`, and `words-page-32.test.ts` holds each to it letter for letter: change the page first.
 *
 * The line is a question and its answer, so it is true for every reader and no account's age has to be looked up. Its
 * second half is the Terms' own: a shaper who buys a plan before that day agrees to the new terms as they buy.
 */

/** The two days the line names, each already written out (`Jan 17, 2027`). */
export interface TermsNoticeDays {
  /** The day the new Terms page went live. */
  readonly noticeDay: string;
  /** The day the new terms reach an account that was here before it. */
  readonly newTermsDay: string;
}

export const TERMS_NOTICE_COPY = Object.freeze({
  /** N1: the strip's one sentence. */
  sentence: ({ noticeDay, newTermsDay }: TermsNoticeDays): string => `Joined before ${noticeDay}? New terms apply from ${newTermsDay}, or when you buy a plan.`,
  /** N2: its link, to the Terms page. */
  link: "Read the Terms",
  /** N3: its put-away button, as a screen reader says it. */
  close: "Close",
} as const);
