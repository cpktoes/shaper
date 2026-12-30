import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test, type Page } from "@playwright/test";
import { TERMS_NOTICE_COOKIE } from "../../lib/launch/terms-notice";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "../../lib/legal/documents";

/**
 * The day the Terms of Service are dated, for the suite (Phase 30, plan 30-06, D-17).
 *
 * The window before Stripe's page names the Terms by the day on the Effective date line of the Terms' own page, and
 * the words a shaper agrees to are stored and versioned with it. So a spec that builds a window's words, to compare
 * them with what is on the screen or to know the version a press must carry, needs the same day the server reads.
 *
 * `termsDay()` reads it from the real file, `content/legal/terms.md`, with the app's own reader. No spec types the
 * day: change the date on the Terms page and every expected sentence and version follows it.
 */
export function termsDay(): string {
  const day = termsEffectiveDay(readFileSync(join(process.cwd(), LEGAL_DOCUMENTS.terms.file), "utf8"));
  if (day === null) throw new Error(`${LEGAL_DOCUMENTS.terms.file} has no day on its Effective date line`);
  return day;
}

/** A notice day and a new-terms day no run of this suite can reach. */
export const TERMS_DAYS_AHEAD = { noticeDay: "2098-05-30", newTermsDay: "2098-06-15" } as const;
/** The same two, both over before any run of this suite. */
export const TERMS_DAYS_OVER = { noticeDay: "2026-01-01", newTermsDay: "2026-01-16" } as const;

/**
 * Plays the notice of the new terms for this browser alone (Phase 32, D-10): sets the stand-in's cookie, which the dev
 * server opens before it looks for a real session or reads the Terms page (`resolveTermsNotice` in
 * `lib/launch-day-server.ts`; honoured only because `playwright.config.ts` turns the dev picker on, and never in a
 * production build). This suite has no real session, so without this call there is no notice in any spec, whether or
 * not the Terms page has been filled in.
 *
 * Call it before the first `goto`.
 */
export async function termsNotice(page: Page, { noticeDay, newTermsDay }: { noticeDay: string; newTermsDay: string } = TERMS_DAYS_AHEAD): Promise<void> {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  await page.context().addCookies([{ name: TERMS_NOTICE_COOKIE, value: `${noticeDay}_${newTermsDay}`, url: baseURL }]);
}
