/**
 * The notice of the new terms: which two days it names, and until when it stands (Phase 32, plan 32-03; D-10). The terms
 * promise 14 days' notice of new terms, in the Service or by email. No launch email is sent, so this line in the app is
 * that notice, for everyone signed in, from the day the new page goes up until the day those terms reach the accounts
 * that were here before it.
 *
 * The rule is handed the two days the Terms page carries and the day it is in California. It answers nothing on the
 * new-terms day and after, for a page that carries no such day (the older terms), for a day that is not a real one, and for a
 * new-terms day that is not after the notice day. So the line goes by itself, and is never there without its days.
 *
 * Pure: it reads no page, setting, cookie or clock of its own. An answer is plain values, so a page may hand it to the
 * browser as it is.
 */

import { parseCalendarDay, shortDayText } from "./calendar-day";
import type { TermsNoticeDays } from "./terms-notice-copy";

/** The two days on the Terms page's own dated line, as `YYYY-MM-DD`; each null where the page carries none. */
export interface TermsPageDays {
  readonly noticeDay: string | null;
  readonly newTermsDay: string | null;
}

/** What the line says, with its days written out, and the day it goes, as `YYYY-MM-DD`. */
export interface TermsNotice extends TermsNoticeDays {
  readonly until: string;
}

/** The notice on `today`, a calendar day in California, or null for none. */
export function termsNoticeAt(days: TermsPageDays | null, today: string): TermsNotice | null {
  const noticeDay = parseCalendarDay(days?.noticeDay);
  const until = parseCalendarDay(days?.newTermsDay);
  // Days are texts that sort as days.
  if (noticeDay === null || until === null || until <= noticeDay || today >= until) return null;
  return { until, noticeDay: shortDayText(noticeDay), newTermsDay: shortDayText(until) };
}

/**
 * The cookie that plays the notice for one browser: a test's own, or the founder's at a look. It holds the notice day
 * and the new-terms day, `2027-01-01_2027-01-17`. The server opens it only where the dev picker is on, which is never in
 * a production build (`lib/launch-day-server.ts`).
 */
export const TERMS_NOTICE_COOKIE = "shaper-terms-notice-stand-in";

/** The two days that cookie holds, or null for no cookie or anything that is not exactly two real days. */
export function termsNoticeChoice(raw: string | undefined): TermsPageDays | null {
  const days = (raw ?? "").split("_").map(parseCalendarDay);
  if (days.length !== 2 || days.includes(null)) return null;
  return { noticeDay: days[0], newTermsDay: days[1] };
}
