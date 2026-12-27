import { expect, test, type Page } from "@playwright/test";
import { PRIVATE_BOARDS_URL } from "../../components/setup/use-private-count";
import { LIMITS } from "../../lib/entitlements/tier-table";
import { BANNER_DISMISSAL_KEY } from "../../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { brandStandIn } from "../helpers/brand";
import { standInClerk } from "../helpers/clerk";
import { practiceCounts } from "../helpers/limits";
import { freshPracticeRack } from "../helpers/practice-rack";
import { tierView } from "../helpers/tier";

/**
 * Production-build proof (Phase 28, T-28-04) that runs against a real `next start`, never the dev server: the same
 * reason `e2e/prod/test-rack.spec.ts` exists.
 *
 * On a test server the browser suite plays a shaper whose rack is full with three cookies: a plan to be seen as, the
 * stand-in that makes the server count its visitor as signed in, and a practice count of saved boards
 * (`e2e/helpers/limits.ts`). Together they make Save on a new board open the full-rack window
 * (`e2e/board-limits.spec.ts`). None of that may exist on the live site. The server's side of each reads the literal
 * `process.env.NODE_ENV`, which Next inlines as "production" at build time, and answers before any cookie is opened.
 *
 * So here the very same cookies are sent to a production build, and nothing comes of them: Save opens no limit
 * window, and the count route counts nothing for a caller who is not signed in.
 *
 * `next start` loads this machine's own Development settings, which may turn the stand-ins' own settings on for this
 * local server. That is exactly why this is a real test of the build-time guard, and not of a setting that happens to
 * be missing.
 */

const SERVER = { timeout: 90_000 };

const nameBox = (page: Page) => page.getByRole("dialog", { name: "Name this board" });
const limitWindow = (page: Page) => page.locator("[data-board-limit]");

async function dismissPhoneBanners(page: Page) {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
}

/** Every cookie that plays a free shaper with a full rack on a test server. */
async function playAFullRack(page: Page) {
  await tierView(page, "free");
  await brandStandIn(page, "wide");
  await practiceCounts(page, { saved: LIMITS.free.savedBoards });
}

/** True when a value holds a number anywhere inside it. */
function holdsANumber(value: unknown): boolean {
  if (typeof value === "number") return true;
  if (Array.isArray(value)) return value.some(holdsANumber);
  if (typeof value === "object" && value !== null) return Object.values(value).some(holdsANumber);
  return false;
}

test.describe("the saved-board limit's practice count (production build)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissPhoneBanners(page);
  });

  test("blp1. with a plan and a full practice rack both sent, Save on a new board opens no limit window", async ({ page }) => {
    test.setTimeout(180_000);
    await playAFullRack(page);
    // The browser is told a shaper is signed in, as the dev suite tells it, so that the Save button would go on to its
    // name box and ask the server. If the real sign-in script takes over instead, Save asks for a sign-in: that is the
    // live site's own answer, and still no limit window.
    await standInClerk(page, { signedIn: true });
    await page.goto("/design/outline");

    const save = page.getByRole("button", { name: "Save Board", exact: true });
    await expect(save).toBeVisible(SERVER);
    await expect(async () => {
      if ((await page.getByRole("dialog").count()) === 0) await save.click();
      await expect(page.getByRole("dialog").first()).toBeVisible({ timeout: 3_000 });
    }).toPass(SERVER);
    await expect(limitWindow(page)).toHaveCount(0);

    if (await nameBox(page).isVisible()) {
      // The server is asked for the save. It has nobody signed in and no practice count to refuse with, so it answers
      // as it always has, and the name box says the save did not go through.
      await nameBox(page).getByLabel("Board name").fill("Salt Fish");
      await nameBox(page).getByRole("button", { name: "Save", exact: true }).click();
      await expect(nameBox(page).getByText(/^Couldn't save/).or(limitWindow(page)).first()).toBeVisible(SERVER);
      test.info().annotations.push({ type: "path", description: "the name box opened and the server was asked for the save" });
    } else {
      test.info().annotations.push({ type: "path", description: "Save asked for a sign-in; the server was not asked for the save" });
    }
    await expect(limitWindow(page)).toHaveCount(0);
  });

  test("blp2. signed out with every practice cookie sent, the count route answers with no number in any field", async ({ page }) => {
    await playAFullRack(page);
    await freshPracticeRack(page);
    const response = await page.request.get(PRIVATE_BOARDS_URL);
    expect(response.status()).toBe(200);
    const body: unknown = await response.json();
    expect(typeof body === "object" && body !== null).toBe(true);
    expect(holdsANumber(body)).toBe(false);
    const cacheControl = response.headers()["cache-control"] ?? "";
    expect(cacheControl).toContain("no-store");
  });

  test("the number detector tells an answer with a count from one without", () => {
    expect(holdsANumber({ used: null })).toBe(false);
    expect(holdsANumber({ used: null, saved: null })).toBe(false);
    expect(holdsANumber({ used: 3 })).toBe(true);
    expect(holdsANumber({ used: null, counts: { saved: 3 } })).toBe(true);
    expect(holdsANumber({ used: null, list: [null, 0] })).toBe(true);
  });
});
