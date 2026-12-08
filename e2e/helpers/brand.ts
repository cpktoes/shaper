import { test, type Page } from "@playwright/test";
import { BRAND_STAND_IN_COOKIE, type BrandStandInChoice } from "../../lib/brand/brand-stand-in";

/**
 * Plays a premium shaper with this brand (Phase 19): sets the premium stand-in's cookie, which the dev server's brand
 * handoff reads for a signed-out visitor (`lib/brand-server.ts`; honoured only because `playwright.config.ts` turns the
 * stand-in on, and never in a production build). With no call, the visitor is free and sees today's order form.
 *
 * Call it before the first `goto`.
 */
export async function brandStandIn(page: Page, choice: BrandStandInChoice): Promise<void> {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  await page.context().addCookies([{ name: BRAND_STAND_IN_COOKIE, value: choice, url: baseURL }]);
}
