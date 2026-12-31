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

/** The most days from the notice day to the new-terms day. A longer wait is a mistyped month or year. */
export const LATEST_NEW_TERMS_GAP_DAYS = 60;

/** The day the new privacy page takes effect: a day after it is posted, which is the first day the email may go. */
export function newPrivacyDayFor(noticeDay: string): string {
  return addDays(noticeDay, PAGES_LIVE_BEFORE_EMAIL_DAYS);
}

/** The command's word that the email naming the new-terms day has not gone, typed out in full. */
export const EMAIL_NOT_SENT_OPTION = "--the-email-has-not-gone";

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
 * `LegalDaysRefusal`, and so gives no page at all, for a day that is not a real day, for a notice day that is not after the
 * older terms' own, for new terms with less notice than the terms promise or more than 60 days off, and for a page that
 * would still hold a slot. A page with no new-terms slot takes no notice of a
 * new-terms day handed with it.
 */
export function fillLegalDays(draft: string, { noticeDay, newTermsDay }: LegalDays): string {
  if (parseCalendarDay(noticeDay) === null) throw new LegalDaysRefusal(`The notice day ${JSON.stringify(noticeDay)} is not a real day written like 2027-01-05.`);
  let filled = draft.replaceAll(NOTICE_DAY_SLOT, longDayText(noticeDay)).replaceAll(NEW_PRIVACY_DAY_SLOT, longDayText(newPrivacyDayFor(noticeDay)));

  const older = olderTermsDayOf(draft);
  // Days are written so that they compare as texts.
  if (older !== null && noticeDay <= older) throw new LegalDaysRefusal(`The notice day has to come after ${longDayText(older)}, the day of the terms the new ones replace.`);

  if (draft.includes(NEW_TERMS_DAY_SLOT)) {
    if (newTermsDay === undefined) throw new LegalDaysRefusal("This page needs the new-terms day as well, and none was given.");
    if (parseCalendarDay(newTermsDay) === null) throw new LegalDaysRefusal(`The new-terms day ${JSON.stringify(newTermsDay)} is not a real day written like 2027-01-20.`);
    const earliest = addDays(noticeDay, EARLIEST_NEW_TERMS_GAP_DAYS);
    const latest = addDays(noticeDay, LATEST_NEW_TERMS_GAP_DAYS);
    if (newTermsDay < earliest) {
      throw new LegalDaysRefusal(`The new-terms day is too soon: with the pages live on ${longDayText(noticeDay)}, the earliest it can be is ${longDayText(earliest)} (${earliest}).`);
    }
    if (newTermsDay > latest) {
      throw new LegalDaysRefusal(`The new-terms day is too late: with the pages live on ${longDayText(noticeDay)}, the latest it can be is ${longDayText(latest)} (${latest}).`);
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
const OLDER_TERMS_SENTENCE = /\bUntil then the Terms dated ([A-Za-z]+ \d{1,2}, \d{4}) apply to you\./;
const OLDER_POLICY_SENTENCE = /\bUntil then, our policy dated ([A-Za-z]+ \d{1,2}, \d{4}) applies\./;

/** The first line that starts with the Effective date label, and only that one: a day anywhere else is never read. */
const datedLineOf = (markdown: string): string =>
  markdown
    .split(/\r?\n/)
    .map((one) => one.trim())
    .find((one) => DATED_LINE.test(one)) ?? "";

/**
 * The day the new terms reach an account that already exists, from the terms' own dated line, as `YYYY-MM-DD`; null when
 * that line does not say one: today's terms, a slot not filled in yet, or a day that is not real. Only the first line that
 * starts with the Effective date label is read, so a day anywhere else on the page is never taken for it.
 */
export function newTermsDayOf(markdown: string): string | null {
  return calendarDayOfLongText(NEW_TERMS_SENTENCE.exec(datedLineOf(markdown))?.[1]);
}

/**
 * The day a new privacy policy takes effect, from the privacy page's own dated line, as `YYYY-MM-DD`; null when that line
 * does not say an older policy applies until then. A page dated and nothing more is not a new policy: that is today's.
 * Null too for a slot not filled in yet, or a day that is not real. Only the dated line is read, as for the terms.
 */
export function newPolicyDayOf(markdown: string): string | null {
  if (calendarDayOfLongText(OLDER_POLICY_SENTENCE.exec(datedLineOf(markdown))?.[1]) === null) return null;
  return effectiveDayOf(markdown);
}

/** The day of the older terms the new ones replace, as the new terms' dated line names it; null when it names none. */
function olderTermsDayOf(markdown: string): string | null {
  return calendarDayOfLongText(OLDER_TERMS_SENTENCE.exec(datedLineOf(markdown))?.[1]);
}

/** What the live terms already say when the command runs, by their own dated line. */
export interface LiveTermsDays {
  noticeDay: string | null;
  /** Null while the live terms are the older ones. */
  newTermsDay: string | null;
}

/**
 * Why two real days may not go onto the live pages today, as one plain sentence, or null when they may. `today` is the
 * calendar day in California, handed in.
 *
 * - The notice day is the day the pages go live, so it is today or tomorrow. The one other day it may be is the one the
 *   new terms already carry, when they are live and only the new-terms day moves.
 * - Once the live terms carry a new-terms day, the email may have named it. An earlier one would give a shaper less notice
 *   than they were told, so it is taken only with the word that the email has not gone.
 */
export function goLiveDaysRefusal(
  { noticeDay, newTermsDay }: { noticeDay: string; newTermsDay: string },
  { today, live, emailNotSent }: { today: string; live: LiveTermsDays; emailNotSent: boolean },
): string | null {
  const tomorrow = addDays(today, 1);
  const keptNoticeDay = live.newTermsDay !== null && noticeDay === live.noticeDay;
  if (!keptNoticeDay && (noticeDay < today || noticeDay > tomorrow)) {
    return `The notice day is the day the pages go live, so it can only be today, ${longDayText(today)} (${today}), or tomorrow, ${longDayText(tomorrow)} (${tomorrow}).`;
  }
  if (live.newTermsDay !== null && newTermsDay < live.newTermsDay && !emailNotSent) {
    return `The live terms already say ${longDayText(live.newTermsDay)}, and an earlier day is taken only with ${EMAIL_NOT_SENT_OPTION}, which says the email has not gone.`;
  }
  return null;
}
