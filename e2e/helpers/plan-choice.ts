import { expect, test, type Page } from "@playwright/test";
import { PLAN_CHOICE_COOKIE, playedPlanChoiceOf, playedPlanChoiceText, type PlanChoiceState, type PlayedPlanChoice } from "../../lib/launch/plan-choice-rule";

/**
 * Plays the choose-a-plan window for this browser alone (Phase 32, plan 32-06; D-11): sets the stand-in's cookie, which
 * the dev server opens in place of the window's switch, the session and the account's record (`lib/plan-choice-asked-server.ts`;
 * honoured only because `playwright.config.ts` turns the dev picker on, and never in a production build). Nothing is
 * written anywhere: an answer moves the cookie on, to `answered` or to the box as it was left.
 *
 * With no call there is no window in any spec, because this suite has no real session and sets no switch. Where a price or
 * the payment window matters, play the shaper too (`asEarlyUser`, `asShaper`): the cookie says only who is asked.
 *
 * Call it before the first `goto`.
 */
export async function planChoice(page: Page, state: PlanChoiceState, saidYes: boolean | null = null): Promise<void> {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  await page.context().addCookies([{ name: PLAN_CHOICE_COOKIE, value: playedPlanChoiceText({ state, saidYes }), url: baseURL }]);
}

/** What the server has been told so far: the cookie, as an answer left it. */
export async function planChoiceKept(page: Page): Promise<PlayedPlanChoice | null> {
  return playedPlanChoiceOf((await page.context().cookies()).find(({ name }) => name === PLAN_CHOICE_COOKIE)?.value);
}

/** Waits until the server holds this, which is a moment after the press: the window never waits for it. */
export async function expectKept(page: Page, state: PlanChoiceState, saidYes: boolean | null): Promise<void> {
  await expect.poll(() => planChoiceKept(page), { timeout: 30_000 }).toEqual({ state, saidYes });
}

/** The window, in either form. */
export const planWindow = (page: Page) => page.locator("[data-choose-plan]");
/** Its free choice. */
export const freeChoice = (page: Page) => page.locator("[data-choose-plan-free]");
