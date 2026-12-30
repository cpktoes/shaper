import { test, type Page } from "@playwright/test";
import { EMAIL_ANSWER_COOKIE, playedAnswersOf, playedAnswersText, type PlayedAnswers } from "../../lib/email-answer-stand-in";

/**
 * Plays what a shaper has told us, for this browser alone (Phase 32, plan 32-07): their email answer and the plan they
 * chose, held in the stand-in's cookie in place of the database (`lib/email-answer-server.ts`; honoured only because
 * `playwright.config.ts` turns the dev picker on, and never in a production build). With nothing given it plays a shaper
 * who was never asked. With no call there is no answer to know, as for a visitor.
 *
 * The row and the lines are for a signed-in shaper, so call `asShaper` too. Call it before the first `goto`.
 */
export async function playAnswers(page: Page, { email = null, plan = null, savesFail }: Partial<PlayedAnswers> = {}): Promise<void> {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  await page.context().addCookies([{ name: EMAIL_ANSWER_COOKIE, value: playedAnswersText({ email, plan, savesFail }), url: baseURL }]);
}

/** What the cookie holds now, or null for none. */
export async function keptAnswers(page: Page): Promise<PlayedAnswers | null> {
  return playedAnswersOf((await page.context().cookies()).find((cookie) => cookie.name === EMAIL_ANSWER_COOKIE)?.value);
}
