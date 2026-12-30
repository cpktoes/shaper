import { test, type Page } from "@playwright/test";
import { LAUNCH_DAY_COOKIE } from "../../lib/launch/launch-day";

/** A launch day no run of this suite can reach. */
export const LAUNCH_DAY_AHEAD = "2098-06-15";
/** A launch day every run of this suite is past. */
export const LAUNCH_DAY_PAST = "2026-01-15";

/**
 * Plays a launch day for this browser alone (Phase 31, D-07, D-11): sets the stand-in's cookie, which the dev server's
 * one reader of the launch day opens before its own setting (`lib/launch-day-server.ts`; honoured only because
 * `playwright.config.ts` turns the dev picker on, and never in a production build). The day is written `YYYY-MM-DD`; a
 * text that is no such day is no launch day, as a mistyped setting is.
 *
 * Both suite configs leave the setting out, so the suite as a whole proves the site with no launch day. A test that
 * needs one asks for it here. The notice shows only while plans are off or at interim: with a plan's view picked
 * (`asVisitor`, `asShaper`) plans are on, and there is none.
 *
 * Call it before the first `goto`.
 */
export async function launchDay(page: Page, day: string): Promise<void> {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  await page.context().addCookies([{ name: LAUNCH_DAY_COOKIE, value: day, url: baseURL }]);
}
