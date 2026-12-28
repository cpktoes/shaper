import { expect, test, type Locator, type Page } from "@playwright/test";
import { YOUR_BRAND_COPY } from "../components/brand/your-brand-copy";
import { LOCK_COPY, lockedNote } from "../components/locks/lock-copy";
import { RACK_COPY } from "../components/setup/rack-config";
import { lockTierOf } from "../lib/entitlements/lock";
import { TIER_NAMES, TIER_PRICE_CENTS, type TierId } from "../lib/entitlements/tier-table";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { RACK_STAND_IN_ROUTE, standInRackRows } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { priceText } from "../lib/pricing/price-text";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { SHOP_COPY } from "../lib/shop/shop-copy";
import { hideDevBadge } from "./helpers/dev-badge";
import { asShaper, asVisitor } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { openAppSettings } from "./helpers/settings";
import { pressUntilPicked } from "./helpers/tier";

/**
 * The locks on a shaper's own things (Phase 27, plan 27-07): YOUR BRAND in App Default Settings, and the padlocked Make
 * private in a board's menu on the Board Rack.
 *
 * What each person sees once charging has started: a visitor, a FAIR shaper and a GOOD shaper read that a logo comes with
 * EPIC, with one padlocked button that opens the small lock window inside the settings. An EPIC shaper has the form.
 * On the rack a signed-in FAIR shaper's public board offers a padlocked Make private, which explains and never writes; a
 * GOOD shaper's row goes both ways; and a visitor's menu says the board is public, in words alone. With nothing picked (the
 * suite's switch is pinned off) both places are exactly the live site's.
 *
 * Two things cannot be played here. A record that could not be read has no stand-in: the line that shaper reads is held by
 * `components/brand/your-brand-copy.test.ts` and `lib/entitlements/lock.test.ts`. And the save box opens only for somebody
 * Clerk itself says is signed in, which this suite's fake keys never do: `save-box-lines.spec.ts` plays that part with a
 * stand-in and reads each plan's line in the box.
 *
 * Every plan name and price is read from the tier table, never typed, and a plan is picked by its value.
 */

/** The page is drawn again by the server after a pick: on a busy dev server that can take a while. */
const SERVER = { timeout: 90_000 };
/** A closed window leaves the page once its short fade has finished; a busy phone page can take seconds (27-01). */
const WINDOW_GONE = { timeout: 30_000 };

const BRAND_TIER = lockTierOf("branding");
const BRAND_TIER_NAME = TIER_NAMES[BRAND_TIER];

async function quietPage(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
  await hideDevBadge(page);
}

async function openYourBrand(page: Page, from = "/design/outline"): Promise<{ dialog: Locator; section: Locator }> {
  await page.goto(from);
  // The first page a development server is asked for is built on the way, and can take longer than the settings helper
  // waits for React to own the top bar (the first test of a cold run): wait for it here, on a longer clock.
  await page.waitForFunction(
    () =>
      Array.from(document.querySelectorAll("nav button, header button")).some((el) =>
        Object.keys(el).some((key) => key.startsWith("__reactFiber")),
      ),
    undefined,
    SERVER,
  );
  const dialog = await openAppSettings(page);
  const section = dialog.locator("[data-app-settings-brand]");
  await expect(section).toHaveCount(1);
  await section.scrollIntoViewIfNeeded();
  return { dialog, section };
}

/** The section with a padlock: one line naming the plan, one button to press, and nothing of a brand. */
async function expectBrandPadlocked(section: Locator) {
  await expect(section.locator("[data-brand-locked]")).toHaveText(YOUR_BRAND_COPY.locked.comesWith(BRAND_TIER_NAME), SERVER);
  await expect(section.locator("[data-brand-locked]")).toContainText(BRAND_TIER_NAME);
  const add = section.locator("[data-brand-add-logo]");
  await expect(add).toHaveText(YOUR_BRAND_COPY.locked.addLogo);
  await expect(add).toHaveAccessibleName(new RegExp(`${BRAND_TIER_NAME} plan$`));
  await expect(add.locator("[data-padlock]")).toHaveCount(1);
  await expect(add).toBeEnabled();
  await expect(add).not.toHaveAttribute("aria-disabled", /.*/);
  expect(await add.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  // No upload, no field, no layout tile, no picture and no preview; the padlock is the only drawing.
  await expect(section.locator("input, img, [data-brand-preview], [data-brand-layout], [data-brand-logo-box]")).toHaveCount(0);
  await expect(section.locator("button")).toHaveCount(1);
  await expect(section.locator("svg")).toHaveCount(1);
}

test.describe("YOUR BRAND's lock (plan 27-07)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(180_000);
    await quietPage(page);
  });

  const BELOW: { who: string; play: (page: Page) => Promise<void>; visitor: boolean }[] = [
    { who: "a visitor", play: (page) => asVisitor(page), visitor: true },
    { who: "a FAIR shaper", play: (page) => asShaper(page, "free"), visitor: false },
    { who: "a GOOD shaper", play: (page) => asShaper(page, "low"), visitor: false },
  ];

  for (const { who, play, visitor } of BELOW) {
    test(`a1. ${who} reads that a logo comes with EPIC; the padlocked button opens the window; Escape closes it alone`, async ({
      page,
    }, testInfo) => {
      if (BRAND_TIER === "free") throw new Error("branding is free in the tier table, so there is no lock to walk");
      await play(page);
      const { dialog, section } = await openYourBrand(page);
      await expectBrandPadlocked(section);

      const add = section.locator("[data-brand-add-logo]");
      if (testInfo.project.name !== "desktop") {
        const height = await add.evaluate((el) => el.getBoundingClientRect().height);
        expect(height, "a finger gets 44 dots").toBeGreaterThanOrEqual(44);
      }

      await add.click();
      const lock = page.locator('[data-plan-lock="branding"]');
      await expect(lock).toBeVisible();
      await expect(lock.locator("[data-plan-lock-title]")).toContainText(BRAND_TIER_NAME);
      await expect(lock.locator("[data-plan-lock-body]")).toContainText(priceText(TIER_PRICE_CENTS[BRAND_TIER].month));
      await expect(lock.locator("[data-plan-lock-see-plans]")).toHaveText(LOCK_COPY.seePlans);
      await expect(lock.locator("[data-plan-lock-visitor]")).toHaveCount(visitor ? 1 : 0);
      await expect(lock.locator("[data-plan-lock-not-now]")).toBeFocused();
      // A press never goes to the pricing page by itself.
      await expect(page).toHaveURL(/\/design\/outline$/);

      await page.keyboard.press("Escape");
      await expect(lock).toHaveCount(0, WINDOW_GONE);
      await expect(dialog).toBeVisible();
      await expect(section.locator("[data-brand-add-logo]")).toBeVisible();
    });
  }

  test("a1b. See Plans from Add Your Logo shows the pricing page with App Default Settings gone", async ({ page }) => {
    await asShaper(page, "free");
    // The settings come from the computer's gear on the desktop and from ☰ on the phone (`openAppSettings`).
    const { dialog, section } = await openYourBrand(page);
    await section.locator("[data-brand-add-logo]").click();
    const lock = page.locator('[data-plan-lock="branding"]');
    await expect(lock).toBeVisible();

    await lock.locator("[data-plan-lock-see-plans]").click();
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE, SERVER);
    await expect(lock).toHaveCount(0, WINDOW_GONE);
    await expect(dialog).toHaveCount(0, WINDOW_GONE);
    // Nothing is left over the page: its heading is the topmost thing where it stands, and takes a finger or a mouse.
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible(SERVER);
    await expect(async () => {
      expect(
        await heading.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return el === top || el.contains(top);
        }),
      ).toBe(true);
    }).toPass({ timeout: 10_000 });
  });

  test("a1d. opened on the pricing page itself, See Plans closes the settings too, though the address stays", async ({ page }) => {
    await asShaper(page, "free");
    const { dialog, section } = await openYourBrand(page, PRICING_ROUTE);
    await section.locator("[data-brand-add-logo]").click();
    const lock = page.locator('[data-plan-lock="branding"]');
    await expect(lock).toBeVisible();

    await lock.locator("[data-plan-lock-see-plans]").click();
    await expect(lock).toHaveCount(0, WINDOW_GONE);
    await expect(dialog).toHaveCount(0, WINDOW_GONE);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
  });

  test("a1c. Back to another page closes the settings, and a fit value still being typed is saved, not dropped", async ({
    page,
  }) => {
    await page.goto("/design/outline");
    // A step inside the app, so Back changes the page without loading it afresh.
    const next = page.locator('[data-step="next"]');
    await next.scrollIntoViewIfNeeded();
    await next.click();
    await expect(page).toHaveURL(/\/design\/rocker$/, SERVER);

    const dialog = await openAppSettings(page);
    const skin = dialog.getByRole("textbox", { name: "Deck Skin", exact: true });
    await skin.scrollIntoViewIfNeeded();
    const before = await skin.inputValue();
    await skin.click();
    await skin.fill("1/4");
    expect(before).not.toBe('1/4"');
    await expect(skin).toBeFocused();

    await page.goBack();
    await expect(page).toHaveURL(/\/design\/outline$/, SERVER);
    await expect(dialog).toHaveCount(0, WINDOW_GONE);
    const again = await openAppSettings(page);
    await expect(again.getByRole("textbox", { name: "Deck Skin", exact: true })).toHaveValue('1/4"');
  });

  test("a2. an EPIC shaper has the form and no padlock; when the plan ends mid-visit the section turns to the line and the button, with nothing of the kept brand", async ({
    page,
  }) => {
    const lapsedTo: TierId = "free";
    await asShaper(page, BRAND_TIER);
    const { dialog, section } = await openYourBrand(page);
    await expect(section.locator("[data-brand-preview] svg")).toBeVisible(SERVER);
    await expect(section.locator('input[type="file"]').first()).toHaveCount(1);
    await expect(section.locator("[data-brand-locked]")).toHaveCount(0);
    await expect(section.locator("[data-brand-add-logo]")).toHaveCount(0);
    await expect(section.locator("[data-padlock]")).toHaveCount(0);

    const choice = dialog.locator(`[data-tier-choice="${lapsedTo}"]`);
    await choice.scrollIntoViewIfNeeded();
    await pressUntilPicked(choice);
    await expectBrandPadlocked(section);
  });

  test("a3. nothing picked (the switch off, as the live site): today's line and no button", async ({ page }) => {
    const { section } = await openYourBrand(page);
    await expect(section.locator("[data-brand-locked]")).toHaveText(YOUR_BRAND_COPY.locked.notPremium);
    await expect(section.locator("input, button, svg, img")).toHaveCount(0);
  });
});

/* -- the Board Rack's ⋯ menu (D-13) ------------------------------------------------------------- */

const COUNT = 16;
const ROWS = standInRackRows(COUNT);
const FIRST = ROWS[0];
const SECOND = ROWS[1];
const PRIVATE_TIER_NAME = TIER_NAMES[lockTierOf("private-boards")];

async function openRack(page: Page) {
  await page.goto(`${RACK_STAND_IN_ROUTE}?boards=${COUNT}`);
  await expect(page.locator("[data-rack-board]")).toHaveCount(COUNT, SERVER);
  await expect(page.locator("[data-rack-art][data-turn]")).toHaveCount(COUNT, SERVER);
}

const caption = (page: Page, name: string) => page.getByRole("group", { name: RACK_COPY.captionGroup(name) });
const shopGlobe = (page: Page, name: string) => caption(page, name).getByRole("img", { name: SHOP_COPY.mark.public });
const makePrivateRow = (page: Page) => page.locator("[data-rack-make-private]");

/** Turns a board so its caption shows: a mouse rests on it, a finger's rack brings a focused board to the middle. */
async function turnBoard(page: Page, projectName: string, key: string) {
  const button = page.locator(`[data-rack-board="${key}"]`);
  if (projectName === "desktop") {
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    if (!box) throw new Error(`no box for board ${key}`);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
  } else {
    await button.focus();
  }
  await expect(page.locator(`[data-rack-art="${key}"]`)).toHaveAttribute("data-turn", "90");
}

async function openMenu(page: Page, name: string): Promise<Locator> {
  await page.getByRole("button", { name: `Board actions for ${name}` }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  return menu;
}

async function closeMenu(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
}

/** Puts a private board in the Shop through today's one-way row and its confirm: the way a shaper without private boards does. */
async function makePublicForGood(page: Page, name: string) {
  const menu = await openMenu(page, name);
  await menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots }).click();
  const confirm = page.locator("[data-make-public-dialog]");
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: SHOP_COPY.rack.confirmAction }).click();
  await expect(confirm).toHaveCount(0, SERVER);
  await expect(shopGlobe(page, name)).toBeVisible(SERVER);
}

test.describe("the Board Rack's padlocked Make private (plan 27-07)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await quietPage(page);
    await freshPracticeRack(page);
  });

  test("a4. a FAIR shaper: a public board offers Make private with a padlock; it opens the window beside the rack and changes nothing; a private board keeps today's one-way row", async ({
    page,
  }, testInfo) => {
    await asShaper(page, "free");
    await openRack(page);
    await makePublicForGood(page, FIRST.name);

    let menu = await openMenu(page, FIRST.name);
    const row = makePrivateRow(page);
    await expect(row).toHaveText(SHOP_COPY.rack.makePrivate);
    await expect(row).toHaveAccessibleName(new RegExp(`${PRIVATE_TIER_NAME} plan$`));
    await expect(menu.locator("[data-padlock]")).toHaveCount(1);
    await expect(row.locator("[data-padlock]")).toHaveCount(1);
    await expect(row).not.toHaveAttribute("aria-disabled", "true");
    await expect(menu.locator("[data-rack-make-public]")).toHaveCount(0);
    // The padlocked row says where the board stands by itself: no second line of words beside it.
    await expect(menu.locator("[data-rack-shop-state]")).toHaveCount(0);
    // The padlock sits inside the row, at its right end, in line with the words.
    const boxes = await row.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const p = el.querySelector("[data-padlock]")!.getBoundingClientRect();
      return { row: [r.left, r.top, r.right, r.bottom], pad: [p.left, p.top, p.right, p.bottom] };
    });
    expect(boxes.pad[0]).toBeGreaterThan((boxes.row[0] + boxes.row[2]) / 2);
    expect(boxes.pad[2]).toBeLessThanOrEqual(boxes.row[2]);
    expect(boxes.pad[1]).toBeGreaterThanOrEqual(boxes.row[1]);
    expect(boxes.pad[3]).toBeLessThanOrEqual(boxes.row[3]);

    // A mouse resting on the row reads which plan has it (D-06), beside the menu and never over another row.
    if (testInfo.project.name === "desktop") {
      await row.hover();
      const note = page.locator("[data-locked-note]");
      await expect(note).toBeVisible();
      await expect(note).toHaveText(lockedNote(SHOP_COPY.rack.makePrivate, "private-boards"));
      await expect(async () => {
        const noteBox = (await note.boundingBox())!;
        const menuBox = (await menu.boundingBox())!;
        const beside = noteBox.x + noteBox.width <= menuBox.x + 8 || noteBox.x >= menuBox.x + menuBox.width - 8;
        expect(beside, "the note stands beside the menu").toBe(true);
      }).toPass({ timeout: 5_000 });
      await page.screenshot({ path: testInfo.outputPath("rack-note.png") });
    }

    // Everything the page sends to this site from the press on (the dev server's own notes about errors aside).
    const own = new URL(page.url()).origin;
    const posts: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (request.method() === "POST" && url.origin === own && !url.pathname.startsWith("/__nextjs")) posts.push(url.pathname);
    });

    await row.click();
    const lock = page.locator('[data-plan-lock="private-boards"]');
    await expect(lock).toBeVisible();
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(lock.locator("[data-plan-lock-title]")).toContainText(PRIVATE_TIER_NAME);
    await expect(lock.locator("[data-plan-lock-visitor]")).toHaveCount(0);
    await expect(lock.locator("[data-plan-lock-not-now]")).toBeFocused();
    await page.waitForTimeout(1_500);
    expect(posts, "the row explains and never writes").toEqual([]);

    await page.keyboard.press("Escape");
    await expect(lock).toHaveCount(0, WINDOW_GONE);
    await expect(page).toHaveURL((url) => url.pathname === RACK_STAND_IN_ROUTE);

    // Still public: its globe, and the same row again.
    await expect(shopGlobe(page, FIRST.name)).toBeVisible();
    menu = await openMenu(page, FIRST.name);
    await expect(makePrivateRow(page)).toHaveCount(1);
    await closeMenu(page);
    expect(posts).toEqual([]);

    // A private board on the same rack: today's one-way row, and no padlock.
    await turnBoard(page, testInfo.project.name, SECOND.id);
    menu = await openMenu(page, SECOND.name);
    await expect(menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublicDots })).toHaveCount(1);
    await expect(makePrivateRow(page)).toHaveCount(0);
    await expect(menu.locator("[data-padlock]")).toHaveCount(0);
  });

  test("a5. a GOOD shaper: a board goes public, its row then offers private again, and there is no padlock", async ({ page }) => {
    await asShaper(page, lockTierOf("private-boards"));
    await openRack(page);
    let menu = await openMenu(page, FIRST.name);
    await menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePublic }).click();
    // The practice rack holds more private boards than this plan keeps, so Make Public asks first (Phase 28, D-08).
    await page.locator('[data-ask-first="public"] [data-ask-first-confirm]').click();
    await expect(shopGlobe(page, FIRST.name)).toBeVisible(SERVER);
    menu = await openMenu(page, FIRST.name);
    await expect(menu.getByRole("menuitem", { name: SHOP_COPY.rack.makePrivate })).toHaveCount(1);
    await expect(makePrivateRow(page)).toHaveCount(0);
    await expect(menu.locator("[data-padlock]")).toHaveCount(0);
  });

  const NO_ROW: { who: string; play: (page: Page) => Promise<void> }[] = [
    { who: "a visitor, once charging has started", play: (page) => asVisitor(page) },
    { who: "nothing picked (the switch off, as the live site)", play: async () => {} },
  ];
  for (const { who, play } of NO_ROW) {
    test(`a6. ${who}: a public board's menu says Board is public, with nothing to press`, async ({ page }) => {
      await play(page);
      await openRack(page);
      await makePublicForGood(page, FIRST.name);
      const menu = await openMenu(page, FIRST.name);
      await expect(menu.getByRole("menuitem", { name: RACK_COPY.saveAsFile })).toBeVisible();
      await expect(menu.locator("[data-rack-shop-state]")).toHaveText(SHOP_COPY.rack.isPublic);
      await expect(makePrivateRow(page)).toHaveCount(0);
      await expect(menu.locator("[data-rack-make-public]")).toHaveCount(0);
      await expect(menu.locator("[data-padlock]")).toHaveCount(0);
    });
  }
});
