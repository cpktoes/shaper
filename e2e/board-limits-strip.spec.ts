import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { LIMIT_COPY, stripWords } from "../components/limits/limit-copy";
import { RACK_COPY } from "../components/setup/rack-config";
import { PRIVATE_BOARDS_URL } from "../components/setup/use-private-count";
import { LIMITS, type TierId } from "../lib/entitlements/tier-table";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { standInClerk } from "./helpers/clerk";
import { hideDevBadge } from "./helpers/dev-badge";
import { dismissStrips, openPreset } from "./helpers/guide";
import { practiceCounts } from "./helpers/limits";
import { asShaper, asUnreadable } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { goToScreen } from "./helpers/screens";
import { tierView } from "./helpers/tier";

/**
 * What the design pages say about the number of boards a plan saves, before a save is ever sent (Phase 28, plan 28-08;
 * D-01, D-06, D-14, D-20): the strip over a never-saved board when the rack is full.
 *
 * The suite is signed out and has no database. `standInClerk` makes the browser believe a shaper is signed in, `asShaper`
 * plays that shaper's plan on the server, and `practiceCounts` plays how many boards they already have, read through the
 * real count route.
 *
 * Every word checked here is read from the file the page itself reads, never typed into the spec.
 */

const SERVER = { timeout: 90_000 };

const strip = (page: Page) => page.locator("[data-rack-full-strip]");
const saveButton = (page: Page) => page.getByRole("button", { name: "Save Board", exact: true });

/** The numbers the page works with for a shaper on `tier` with `saved` boards and no private ones. */
const roomOf = (tier: TierId, saved: number) => ({
  tier,
  saved,
  savedLimit: LIMITS[tier].savedBoards,
  private: 0,
  privateLimit: LIMITS[tier].privateBoards,
});

/** What every case shares: the two older strips put away, and a shaper the browser believes is signed in. */
async function quiet(page: Page) {
  await dismissStrips(page);
  await hideDevBadge(page);
  await standInClerk(page, { signedIn: true });
}

/** A signed-in shaper on `tier` who already has `saved` boards. */
async function start(page: Page, tier: TierId, saved: number, privateBoards = 0) {
  await quiet(page);
  await asShaper(page, tier);
  await practiceCounts(page, { saved, private: privateBoards });
}

/** Counts every request this page makes to the count route from here on. */
function countRouteRequests(page: Page): () => number {
  let asked = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === PRIVATE_BOARDS_URL) asked += 1;
  });
  return () => asked;
}

/** The next answer of the count route, whatever it says. */
const countAnswered = (page: Page) =>
  page.waitForResponse((response) => new URL(response.url()).pathname === PRIVATE_BOARDS_URL, SERVER);

/** A picture for the founder's look: nothing unless `LOOK_SHOTS` names a folder. */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

test.describe("the strip over a board that has never been saved, when the rack is full (D-01, D-20)", () => {
  test.beforeEach(() => {
    test.setTimeout(240_000);
  });

  test("bls1. at the plan's number: one line that counts against the plan, one count asked for, and See Plans goes to the plans page", async ({ page }) => {
    await start(page, "free", LIMITS.free.savedBoards);
    const asked = countRouteRequests(page);
    await openPreset(page, "fish", "TEMPLATE");
    await expect(strip(page)).toBeVisible(SERVER);
    await expect(strip(page).locator("p")).toHaveText(stripWords(roomOf("free", LIMITS.free.savedBoards)).text);
    await expect(strip(page).locator("p")).toContainText(`${LIMITS.free.savedBoards} of ${LIMITS.free.savedBoards} boards saved`);
    expect(asked(), "one ask as the page loads").toBe(1);
    await look(page, "strip");

    // The board under it is an ordinary board: it can be walked from page to page with the strip above it.
    await goToScreen(page, "ROCKER");
    await expect(strip(page)).toBeVisible();
    expect(asked(), "the next design page asks nothing more").toBe(1);

    const seePlans = strip(page).locator("[data-rack-full-see-plans]");
    await expect(seePlans).toHaveText(LIMIT_COPY.seePlans);
    await expect(seePlans).toHaveAttribute("href", PRICING_ROUTE);
    await seePlans.click();
    await page.waitForURL(`**${PRICING_ROUTE}`, SERVER);
  });

  test("bls2. over the plan's number: what the plan saves and how many they have, and never a count in front of a smaller one", async ({ page }) => {
    const saved = LIMITS.free.savedBoards + 9;
    await start(page, "free", saved);
    await page.goto("/design/outline");
    await expect(strip(page)).toBeVisible(SERVER);
    const text = (await strip(page).locator("p").textContent()) ?? "";
    expect(text).toBe(stripWords(roomOf("free", saved)).text);
    expect(text).toContain(String(saved));
    expect(text).not.toMatch(/\d+ of \d+/);
    await look(page, "strip-over");
  });

  test("bls3. the top plan at its number: the strip has no plan to point at", async ({ page }) => {
    await start(page, "high", LIMITS.high.savedBoards);
    await page.goto("/design/outline");
    await expect(strip(page)).toBeVisible(SERVER);
    await expect(strip(page).locator("p")).toHaveText(stripWords(roomOf("high", LIMITS.high.savedBoards)).text);
    await expect(strip(page).getByRole("link")).toHaveCount(0);
  });

  test("bls4. put away: gone on every design page and after a reload, and back on a new visit", async ({ page, context }) => {
    await start(page, "free", LIMITS.free.savedBoards);
    await page.goto("/design/outline");
    await expect(strip(page)).toBeVisible(SERVER);
    await strip(page).getByRole("button", { name: LIMIT_COPY.dismiss }).click();
    await expect(strip(page)).toHaveCount(0);
    await goToScreen(page, "RAILS");
    await expect(strip(page)).toHaveCount(0);

    const answered = countAnswered(page);
    await page.reload();
    await answered;
    await expect(saveButton(page)).toBeVisible(SERVER);
    await expect(strip(page)).toHaveCount(0);

    // A new tab is a new visit: the browser keeps the dismissal for the one tab only.
    const again = await context.newPage();
    await quiet(again);
    await again.goto("/design/outline");
    await expect(strip(again)).toBeVisible(SERVER);
    await again.close();
  });

  test("bls5. a saved board open: no strip, at the plan's number and over it", async ({ page }) => {
    const [first] = standInRackRows(4);
    await start(page, "free", LIMITS.free.savedBoards);
    await freshPracticeRack(page);
    for (const saved of [LIMITS.free.savedBoards, LIMITS.free.savedBoards + 9]) {
      await practiceCounts(page, { saved });
      await page.goto(`${RACK_STAND_IN_ROUTE}?boards=4`);
      await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(4, SERVER);
      await page.getByRole("group", { name: RACK_COPY.captionGroup(first.name) }).getByRole("button", { name: RACK_COPY.open }).click();
      await page.waitForURL("**/design/outline", SERVER);
      await expect(page.locator("[data-board-name-band]")).toHaveText(first.name, SERVER);

      // Loaded afresh, the saved board comes back a moment after the page does, so a count may be asked for: whatever it
      // says, nothing is drawn.
      await page.reload();
      await expect(page.locator("[data-board-name-band]")).toHaveText(first.name, SERVER);
      await page.waitForTimeout(1_500);
      await expect(strip(page)).toHaveCount(0);
    }
  });

  test("bls6. room for one more: the count is known and there is no strip", async ({ page }) => {
    await start(page, "free", LIMITS.free.savedBoards - 1);
    const answered = countAnswered(page);
    await page.goto("/design/outline");
    expect(await (await answered).json()).toEqual({ used: 0, saved: LIMITS.free.savedBoards - 1 });
    await expect(saveButton(page)).toBeVisible(SERVER);
    await page.waitForTimeout(500);
    await expect(strip(page)).toHaveCount(0);
  });

  for (const view of ["live-today", "live-interim", "unreadable"] as const) {
    test(`bls7. as ${view} with a full practice rack: no strip, and no count is ever asked for`, async ({ page }) => {
      await quiet(page);
      if (view === "unreadable") await asUnreadable(page);
      else {
        await asShaper(page, "free");
        await tierView(page, view);
      }
      await practiceCounts(page, { saved: LIMITS.free.savedBoards });
      const asked = countRouteRequests(page);
      await page.goto("/design/outline");
      await expect(saveButton(page)).toBeVisible(SERVER);
      await goToScreen(page, "ROCKER");
      await page.waitForTimeout(1_000);
      await expect(strip(page)).toHaveCount(0);
      expect(asked()).toBe(0);
    });
  }

  test("bls8. the strip is never on paper", async ({ page }) => {
    await start(page, "free", LIMITS.free.savedBoards);
    await page.goto("/design/rails");
    await expect(strip(page)).toBeVisible(SERVER);
    await page.emulateMedia({ media: "print" });
    await expect(strip(page)).toBeHidden();
  });
});
