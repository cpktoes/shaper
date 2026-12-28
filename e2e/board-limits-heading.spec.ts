import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { overLineWords } from "../components/limits/limit-copy";
import { RACK_COPY, rackHeadingFor, rackHeadingLine, type RackHeading, type RackKind } from "../components/setup/rack-config";
import { roomOf } from "../lib/entitlements/board-limits";
import { LIMITS, type TierId } from "../lib/entitlements/tier-table";
import { BOARD_PRESETS } from "../lib/geometry/presets";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { IN_PROGRESS_KEY } from "../lib/models/rack-order";
import { RACK_STAND_IN_ROUTE } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { practiceCounts } from "./helpers/limits";
import { asShaper, asUnreadable, asVisitor } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { tierView } from "./helpers/tier";

/**
 * The Board Rack's count against the plan, and the two presses that ask first (Phase 28, plan 28-07; D-05, D-08, D-11,
 * D-13, D-15, D-16, D-20).
 *
 * The suite is signed out and has no database. `asShaper` plays a signed-in shaper on a plan, and the boards on the
 * practice rack are the shaper's own: `?boards=N` is how many are saved. The page counts them against the plan only when
 * the practice counts are set too (`practiceCounts`), so every other walk of this rack still reads today's line.
 *
 * Every word checked here is read from the file the page itself reads, never typed into the spec.
 */

/** A page's first draw, and any press that asks the server: on a busy dev server both take a while. */
const SERVER = { timeout: 90_000 };

const overLine = (page: Page) => page.locator("[data-rack-over-line]");
const headingRow = (page: Page) => page.getByRole("heading", { name: RACK_COPY.heading, exact: true }).locator("..");

/** Which rack this project's pointer gets: a mouse the hover rack, a finger the swipe rack. */
const rackKind = (): RackKind => (test.info().project.name === "desktop" ? "hover" : "swipe");

async function quietRack(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
  await freshPracticeRack(page);
}

/** The practice rack with `count` saved boards, and `unsaved` more standing in front of them. */
async function openRack(page: Page, count: number, unsaved = 0) {
  await page.goto(`${RACK_STAND_IN_ROUTE}?boards=${count}`);
  await expect(page.locator("[data-rack-board]")).toHaveCount(count + unsaved, SERVER);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(count + unsaved, SERVER);
}

/** The heading a shaper on `tier` with `saved` boards should read. */
const headingOf = (tier: TierId, saved: number, boardsOnRack = saved): RackHeading =>
  rackHeadingFor({ limits: LIMITS[tier], tier, savedOnRack: saved, savedElsewhere: 0, boardsOnRack, kind: rackKind() });

/** The one of the heading's two lines that this pointer shows. */
async function expectHeading(page: Page, words: string) {
  const shown = headingRow(page).locator("p").first().locator("span").filter({ visible: true });
  await expect(shown).toHaveText(words);
}

/** The heading's count and the whole page say no larger number in front of a smaller one (D-20). */
async function expectNoOverCount(page: Page) {
  const said = await page.locator("[data-rack-block]").innerText();
  for (const [phrase, before, after] of said.matchAll(/(\d+) of (\d+) boards/g)) {
    expect(Number(before), phrase).toBeLessThanOrEqual(Number(after));
  }
}

/** A picture for the founder's look, only when asked for. */
async function lookShot(page: Page, name: string) {
  if (!process.env.LOOK_SHOTS) return;
  await page.screenshot({ path: join(process.env.LOOK_SHOTS, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

test.describe("the heading counts the saved boards against the plan (D-05)", () => {
  const COUNTED: { tier: TierId; saved: number; starts: string }[] = [
    { tier: "free", saved: 2, starts: "2 of 3 boards" },
    { tier: "free", saved: 3, starts: "3 of 3 boards" },
    { tier: "low", saved: 12, starts: "12 of 25 boards" },
    { tier: "high", saved: 37, starts: "37 boards" },
    { tier: "high", saved: 94, starts: "94 of 100 boards" },
  ];

  for (const [i, { tier, saved, starts }] of COUNTED.entries()) {
    test(`blh${i + 1}. ${tier}, ${saved} saved: the heading reads "${starts}" and no other line is drawn`, async ({ page }) => {
      test.setTimeout(180_000);
      await quietRack(page);
      await asShaper(page, tier);
      await practiceCounts(page, { saved });
      await openRack(page, saved);
      const { line } = headingOf(tier, saved);
      expect(line.startsWith(starts)).toBe(true);
      await expectHeading(page, line);
      await expect(overLine(page)).toHaveCount(0);
      // The private count stands beside it on the plan that counts private boards apart, and nowhere else (Phase 27, D-29).
      await expect(page.locator("[data-rack-private-count]")).toHaveCount(tier === "low" ? 1 : 0);
      await lookShot(page, `heading-${tier}-${saved}`);
    });
  }

  test("blh6. a board not saved yet stands on the rack and is not in the number (D-16)", async ({ page }) => {
    test.setTimeout(180_000);
    await quietRack(page);
    await asShaper(page, "free");
    await practiceCounts(page, { saved: 2 });
    await openRack(page, 2);
    await page.getByRole("button", { name: new RegExp(BOARD_PRESETS[0].name) }).last().click();
    await page.waitForURL(/\/design\/outline/, SERVER);
    // The open board is kept in the browser a moment after it opens; the rack below shows it once it is.
    await expect(async () => {
      await openRack(page, 2, 1);
    }).toPass(SERVER);
    await expect(page.locator("[data-rack-board]").first()).toHaveAttribute("data-rack-board", IN_PROGRESS_KEY);
    const { line } = headingOf("free", 2, 3);
    expect(line.startsWith("2 of 3 boards")).toBe(true);
    await expectHeading(page, line);
    await expect(overLine(page)).toHaveCount(0);
  });
});

test.describe("more boards than the plan saves (D-11, D-15, D-20)", () => {
  test("blh7. the free plan holding 12: the plain count, one calm line with see plans as a link, and every board still on the rack with its whole menu", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await quietRack(page);
    await asShaper(page, "free");
    await practiceCounts(page, { saved: 12 });
    await openRack(page, 12);

    const { line } = headingOf("free", 12);
    expect(line.startsWith("12 boards")).toBe(true);
    await expectHeading(page, line);
    const words = overLineWords(roomOf("free", LIMITS.free, { saved: 12, private: 0 }));
    await expect(overLine(page)).toHaveText(words.text);
    const link = overLine(page).locator("[data-rack-over-see-plans]");
    await expect(link).toHaveText(words.linkWords ?? "");
    await expect(link).toHaveAttribute("href", PRICING_ROUTE);
    await expect(overLine(page).getByRole("link")).toHaveCount(1);
    await expectNoOverCount(page);
    await lookShot(page, "heading-over");

    // A board over the number is a board like any other (D-12): nothing on its menu is missing or greyed.
    await page.getByRole("button", { name: /^Board actions for / }).first().click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    for (const name of ["Rename", "Duplicate", RACK_COPY.saveAsFile, "Delete"]) {
      const row = menu.getByRole("menuitem", { name, exact: true });
      await expect(row).toBeVisible();
      await expect(row).not.toHaveAttribute("aria-disabled", "true");
    }
  });
});

test.describe("where nothing is counted, the heading is today's line", () => {
  const TODAY: { name: string; count: number; play: (page: Page) => Promise<void> }[] = [
    { name: "no count is known (as after a failed read of the board list)", count: 3, play: (page) => asShaper(page, "free") },
    {
      name: "the plan can't be read",
      count: 12,
      play: async (page) => {
        await asUnreadable(page);
        await practiceCounts(page, { saved: 12 });
      },
    },
    {
      name: "the time before charging starts",
      count: 12,
      play: async (page) => {
        await tierView(page, "live-interim");
        await brandStandIn(page, "wide");
        await practiceCounts(page, { saved: 12 });
      },
    },
    {
      name: "a visitor",
      count: 12,
      play: async (page) => {
        await asVisitor(page);
        await practiceCounts(page, { saved: 12 });
      },
    },
  ];

  for (const [i, { name, count, play }] of TODAY.entries()) {
    test(`blh${i + 8}. ${name}`, async ({ page }) => {
      test.setTimeout(180_000);
      await quietRack(page);
      await play(page);
      await openRack(page, count);
      await expectHeading(page, rackHeadingLine(count, rackKind()));
      await expect(overLine(page)).toHaveCount(0);
      await expect(page.locator("[data-rack-private-count]")).toHaveCount(0);
    });
  }
});
