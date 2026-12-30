/**
 * The days of the new terms and privacy pages (Phase 31, D-06, D-11): how they are filled in, and how they are read
 * back. The new pages wait as drafts with a slot where each day will stand. On go-live day one command
 * (`scripts/fill-legal-days.ts`) fills the slots by the rule here and writes the live pages. Nobody types a day into a
 * page by hand.
 *
 * The notice day is the day both pages go live; it stands on the terms' Effective date line. The new-terms day is the
 * day the new terms reach an account that already exists; it stands on the same line. The privacy page has a day of its
 * own, the day after the notice day, because the page it replaces promises notice before a change takes effect. It is
 * worked out here and never typed, and it is also the first day the email may go.
 *
 * Pure: it reads no file, no setting and no clock. Every day is read and written by `lib/launch/calendar-day.ts`.
 */

import { addDays, calendarDayOfLongText, longDayText, parseCalendarDay } from "@/lib/launch/calendar-day";
import { termsEffectiveDay } from "./documents";

/** What the drafts hold where each day will stand. */
export const NOTICE_DAY_SLOT = "[NOTICE DAY]";
export const NEW_TERMS_DAY_SLOT = "[NEW TERMS DAY]";
export const NEW_PRIVACY_DAY_SLOT = "[NEW PRIVACY DAY]";

/*
 * Why the new terms start 15 days after the notice day at the soonest, and not 14: the terms promise 14 days' notice of
 * new terms (their section 13), and those days start when the email is sent. The email is sent at least a day after the
 * pages go live. The email's own rule reads the same two counts, so the two rules cannot drift apart.
 */

/** How many days' notice of new terms a shaper gets, counted from the day the email is sent. */
export const NEW_TERMS_NOTICE_DAYS = 14;

/** How many days the new pages are live before the email is sent, at the least. */
export const PAGES_LIVE_BEFORE_EMAIL_DAYS = 1;

/** The fewest days from the notice day to the new-terms day. */
export const EARLIEST_NEW_TERMS_GAP_DAYS = PAGES_LIVE_BEFORE_EMAIL_DAYS + NEW_TERMS_NOTICE_DAYS;

/** The day the new privacy page takes effect: a day after it is posted, which is the first day the email may go. */
export function newPrivacyDayFor(noticeDay: string): string {
  return addDays(noticeDay, PAGES_LIVE_BEFORE_EMAIL_DAYS);
}

/** Why a page was not filled in, as one plain sentence. */
export class LegalDaysRefusal extends Error {
  override name = "LegalDaysRefusal";
}

export interface LegalDays {
  /** The day both pages go live, as `YYYY-MM-DD`. */
  noticeDay: string;
  /** The day the new terms reach an account that already exists, as `YYYY-MM-DD`. Only the terms need it. */
  newTermsDay?: string;
}

/** A slot nobody has filled in: square brackets with a word in capitals between them. */
const SLOT_LEFT = /\[[^\]\n]*[A-Z]{2,}[^\]\n]*\]/;

/** The first slot a page still holds, exactly as it stands there, or null when every one is filled in. */
export function slotLeftIn(markdown: string): string | null {
  return SLOT_LEFT.exec(markdown)?.[0] ?? null;
}

/**
 * The draft with its days filled in, each in the long form ("January 5, 2027"), every place a slot stands. It throws a
 * `LegalDaysRefusal`, and so gives no page at all, for a day that is not a real day, for new terms with less notice than
 * the terms promise, and for a page that would still hold a slot. A page with no new-terms slot takes no notice of a
 * new-terms day handed with it.
 */
export function fillLegalDays(draft: string, { noticeDay, newTermsDay }: LegalDays): string {
  if (parseCalendarDay(noticeDay) === null) throw new LegalDaysRefusal(`The notice day ${JSON.stringify(noticeDay)} is not a real day written like 2027-01-05.`);
  let filled = draft.replaceAll(NOTICE_DAY_SLOT, longDayText(noticeDay)).replaceAll(NEW_PRIVACY_DAY_SLOT, longDayText(newPrivacyDayFor(noticeDay)));

  if (draft.includes(NEW_TERMS_DAY_SLOT)) {
    if (newTermsDay === undefined) throw new LegalDaysRefusal("This page needs the new-terms day as well, and none was given.");
    if (parseCalendarDay(newTermsDay) === null) throw new LegalDaysRefusal(`The new-terms day ${JSON.stringify(newTermsDay)} is not a real day written like 2027-01-20.`);
    const earliest = addDays(noticeDay, EARLIEST_NEW_TERMS_GAP_DAYS);
    // Days are written so that they compare as texts.
    if (newTermsDay < earliest) {
      throw new LegalDaysRefusal(`The new-terms day is too soon: with the pages live on ${longDayText(noticeDay)}, the earliest it can be is ${longDayText(earliest)} (${earliest}).`);
    }
    filled = filled.replaceAll(NEW_TERMS_DAY_SLOT, longDayText(newTermsDay));
  }

  const left = slotLeftIn(filled);
  if (left !== null) throw new LegalDaysRefusal(`The page still holds ${left}, which nobody has filled in.`);
  return filled;
}

/**
 * The day on a page's own Effective date line, as `YYYY-MM-DD`; null when it holds no real day. On the terms it is the
 * notice day, the day both pages went live. On the privacy page it is that page's own day, the day after.
 */
export function effectiveDayOf(markdown: string): string | null {
  return calendarDayOfLongText(termsEffectiveDay(markdown));
}

const DATED_LINE = /^(?:\*\*)?Effective date:/;
const NEW_TERMS_SENTENCE = /\bapply to you from ([A-Za-z]+ \d{1,2}, \d{4}),/;

/**
 * The day the new terms reach an account that already exists, from the terms' own dated line, as `YYYY-MM-DD`; null when
 * that line does not say one: today's terms, a slot not filled in yet, or a day that is not real. Only the first line that
 * starts with the Effective date label is read, so a day anywhere else on the page is never taken for it.
 */
export function newTermsDayOf(markdown: string): string | null {
  const line = markdown
    .split(/\r?\n/)
    .map((one) => one.trim())
    .find((one) => DATED_LINE.test(one));
  return calendarDayOfLongText(line === undefined ? null : NEW_TERMS_SENTENCE.exec(line)?.[1]);
}
