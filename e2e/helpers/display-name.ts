import { randomUUID } from "node:crypto";
import { test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { COMMUNITY_STAND_IN_NO_NAME_COOKIE } from "../../lib/shop/shop-stand-in";

/**
 * The display-name dialog's helpers (Phase 21, 21-11, D-36).
 *
 * Every stand-in shaper starts with a name (`COMMUNITY_STAND_IN_DEFAULT_NAME`), so no other spec ever meets the dialog;
 * `noDisplayName` plays a shaper who has not picked one yet. Call it before the first `goto`, beside `shopStandIn`, which
 * is what makes the visitor signed in.
 */
export async function noDisplayName(page: Page): Promise<void> {
  const baseURL = test.info().project.use.baseURL;
  if (!baseURL) throw new Error("the Playwright project has no baseURL");
  await page.context().addCookies([{ name: COMMUNITY_STAND_IN_NO_NAME_COOKIE, value: "1", url: baseURL }]);
}

/** The dialog that asks for a display name. */
export function displayNameDialog(page: Page): Locator {
  return page.locator("[data-display-name-dialog]");
}

/**
 * A name for this project alone: `${base} ${project} ${tag}`, where `tag` is four fresh hex characters on every call. The
 * three projects run one after another on one server, and a local server is reused between runs, so a name saved by
 * another project, an earlier run or an earlier repeat of the same test would otherwise read as taken. A case that needs
 * one name twice calls this once and keeps the value. Throws past the field's 32 characters.
 */
export function projectName(testInfo: TestInfo, base: string): string {
  const tag = randomUUID().replace(/-/g, "").slice(0, 4);
  const name = `${base} ${testInfo.project.name} ${tag}`;
  if (name.length > 32) throw new Error(`"${name}" is longer than a display name may be (32 characters)`);
  return name;
}
