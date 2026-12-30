import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page, type Request } from "@playwright/test";
import { BILLING_COPY, offeredLookupKey, type PlanInterval } from "../lib/billing/billing-copy";
import { billingStandInStanding, type BillingStandInChoice } from "../lib/billing/billing-stand-in";
import { HOME_PATH } from "../lib/billing/return-path";
import { SELLER_BY_EMAIL, SELLER_COPY } from "../lib/billing/seller-line";
import { CONTACT_ADDRESS } from "../lib/contact/message";
import type { PaidTierId } from "../lib/entitlements/tier-table";
import { TERMS_ROUTE } from "../lib/legal/documents";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import config from "../playwright.config";
import { billingStandIn, frontOnlyWhenTold, standInPage } from "./helpers/billing";
import { hideDevBadge } from "./helpers/dev-badge";
import { asEarlyUser } from "./helpers/early";
import { asShaper, asVisitor } from "./helpers/plan";

/**
 * Who is selling, in both windows before Stripe's page (Phase 30, plan 30-06; D-19).
 *
 * Every buyer is shown the seller's legal name and full street address before they pay: a block of its own under the
 * line that names the Terms and above the box, in type no smaller than the price, with a line on how to get it by
 * email. On the live site the two are the founder's own, kept in his own settings and in no file. This file holds:
 *
 * - the block, in a first plan's window and in a move up's, with the words around it read from their own file;
 * - that nothing can be ticked or pressed until the block has drawn;
 * - that the window asks the server once and keeps the answer while the page stays open;
 * - that on a phone, upright and on its side, each window still opens at its first line with the price in sight;
 * - that where payment is not open no block is drawn and the window is what it was;
 * - and the address's absence: it is in no page's own HTML and in nothing a browser is sent, until a signed-in shaper
 *   opens a payment window, and then it is in that one answer alone.
 *
 * **The name and the address here are made up, and say so.** They are the suite's own server settings
 * (`playwright.config.ts`), read from that file and never typed here, so no picture, trace or report of a run can carry
 * a real one. The suite is signed out, has no Stripe key and never sends Stripe a request.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const LOW: PaidTierId = "low";
const HIGH: PaidTierId = "high";
/** The mark the move-up window carries where a first plan's carries its plan's own key. */
const MOVE_UP = "move-up";

/** The suite's own server settings: the made-up seller this run's windows must draw. */
const SUITE_SETTINGS = (config.webServer as { env: Record<string, string> }).env;
const SELLER_NAME = SUITE_SETTINGS.SHAPER_SELLER_NAME;
const SELLER_ADDRESS = SUITE_SETTINGS.SHAPER_SELLER_ADDRESS;
/** The street alone: the part of the address that must never be found where it does not belong. */
const SELLER_STREET = SELLER_ADDRESS.split(",")[0];

const agreement = (page: Page) => page.locator("[data-agreement]");
const go = (page: Page) => page.locator("[data-agreement-go]");
const tick = (page: Page) => page.locator("[data-agreement-tick]");
const said = (page: Page) => page.locator("[data-agreement-said]");
const cancel = (page: Page) => page.locator("[data-agreement-cancel]");
/** The sentences a yes is stored with, as the window draws them. */
const sentences = (page: Page) => agreement(page).locator("[data-agreement-lines] p");
/**
 * The words that name the price: the first thing in the window, in the order it is read, that holds a dollar amount.
 * Found by what it is and where it stands, never by its wording, which is another file's to change.
 */
const priceLine = (page: Page) => agreement(page).locator("[data-agreement-title], [data-agreement-lines] p").filter({ hasText: /\$\d/ }).first();
const termsLine = (page: Page) => agreement(page).locator("[data-agreement-terms]");
const seller = (page: Page) => agreement(page).locator("[data-agreement-seller]");
const card = (page: Page, tier: string) => page.locator(`[data-pricing-card="${tier}"]`);
/** A paid plan's own button, whichever words it carries today: Choose, or that paying starts now. */
const planButton = (page: Page, tier: PaidTierId) => card(page, tier).locator("[data-pricing-choose], [data-pricing-start-paying]");

/** A finger's project. */
const onPhone = () => test.info().project.name !== "desktop";

/** A phone held sideways: about what a real one leaves the page once the browser's own bar is drawn. */
const SIDEWAYS = { width: 844, height: 340 };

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

/** Opens the pricing page and waits until React owns its switch: a tap on the server's markup alone reaches nothing. */
async function openPricing(page: Page): Promise<void> {
  await page.goto(PRICING_ROUTE);
  await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
  await page.waitForFunction(() => {
    const button = document.querySelector("[data-pricing-interval]");
    return !!button && Object.keys(button).some((key) => key.startsWith("__reactFiber"));
  });
}

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("no box");
  return found;
}

/** Waits until a window has finished arriving, so its box is where it stays. */
async function settled(locator: Locator): Promise<void> {
  await expect
    .poll(async () => {
      const first = await box(locator);
      await locator.page().waitForTimeout(120);
      const second = await box(locator);
      return first.x === second.x && first.y === second.y && first.width === second.width && first.height === second.height;
    })
    .toBe(true);
}

/** Plays a shaper who is not an early user, drawn as the tier a choice's plan is worth today, with Stripe holding that plan. */
async function holding(page: Page, choice: BillingStandInChoice): Promise<void> {
  await asShaper(page, billingStandInStanding(choice, new Date())?.tier ?? "free");
  await billingStandIn(page, choice);
}

/** Shows the plans by the month or by the year. */
async function payingBy(page: Page, interval: PlanInterval): Promise<void> {
  const button = page.locator(`[data-pricing-interval="${interval}"]`);
  if ((await button.getAttribute("aria-pressed")) !== "true") await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}

/** Presses a paid plan's button and waits for that plan's own first-plan window. The seller's block is not waited for. */
async function pressFirstPlan(page: Page, tier: PaidTierId, interval: PlanInterval): Promise<void> {
  await payingBy(page, interval);
  await planButton(page, tier).click();
  await expect(agreement(page)).toBeVisible(SERVER);
  await expect(agreement(page)).toHaveAttribute("data-agreement", offeredLookupKey(tier, interval));
}

/** Opens a first plan's window and waits until the seller's block has drawn and the window has stopped moving. */
async function openFirstPlan(page: Page, tier: PaidTierId, interval: PlanInterval): Promise<void> {
  await pressFirstPlan(page, tier, interval);
  await expect(seller(page)).toBeVisible(SERVER);
  await settled(agreement(page));
}

/** Opens the move-up window and waits until the seller's block has drawn and the window has stopped moving. */
async function openMoveUp(page: Page): Promise<void> {
  await planButton(page, HIGH).click();
  await expect(agreement(page)).toBeVisible(SERVER);
  await expect(agreement(page)).toHaveAttribute("data-agreement", MOVE_UP);
  await expect(seller(page)).toBeVisible(SERVER);
  await settled(agreement(page));
}

/** Puts the window away by its own button. */
async function putAway(page: Page): Promise<void> {
  await cancel(page).click();
  await expect(agreement(page)).toHaveCount(0);
}

/** The size, weight and face a line of words is drawn in. */
const typeOf = (line: Locator) =>
  line.evaluate((el) => {
    const style = getComputedStyle(el);
    return { size: Number.parseFloat(style.fontSize), weight: Number(style.fontWeight), face: style.fontFamily, lineHeight: style.lineHeight };
  });

/** True for a request that is one of the page's calls to the server (a Server Action). */
const isServerCall = (request: Request) => request.method() === "POST" && !!request.headers()["next-action"];

/**
 * The seller's block as every window draws it: who is selling and from where, then how to get it by email, under the
 * line that names the Terms and above the box, in the price sentence's own type and never smaller.
 */
async function expectSellerBlock(page: Page): Promise<void> {
  // The words, with the made-up name and address the suite's own server was given.
  const soldBy = SELLER_COPY.soldBy(SELLER_NAME, SELLER_ADDRESS);
  await expect(seller(page)).toHaveAttribute("data-agreement-seller", "seller");
  await expect(seller(page).locator("p")).toHaveText([soldBy, SELLER_BY_EMAIL]);
  expect(soldBy).toContain(SELLER_NAME);
  expect(soldBy).toContain(SELLER_ADDRESS);
  expect(SELLER_BY_EMAIL).toBe(SELLER_COPY.byEmail(CONTACT_ADDRESS));
  expect(SELLER_BY_EMAIL).toContain(CONTACT_ADDRESS);
  // Nothing in the block leads anywhere: it is words, and opens no tab.
  await expect(seller(page).locator("a, button")).toHaveCount(0);

  // On the screen: the price and the other sentences, the line that names the Terms, the seller, then the box.
  await seller(page).scrollIntoViewIfNeeded();
  const terms = await box(termsLine(page));
  const block = await box(seller(page));
  const label = await box(agreement(page).locator("label"));
  expect(block.y, "under the line that names the Terms").toBeGreaterThanOrEqual(terms.y + terms.height);
  expect(label.y, "above the box").toBeGreaterThanOrEqual(block.y + block.height);
  // And it is whole on the screen from side to side, inside the window.
  const frame = await box(agreement(page));
  expect(block.x).toBeGreaterThanOrEqual(frame.x);
  expect(block.x + block.width).toBeLessThanOrEqual(frame.x + frame.width);
  expect(await agreement(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);

  // No smaller than the price: both computed sizes are read, and each of the block's lines is held to the price's.
  // And the block is set in the very type the window's own sentences are set in.
  const price = await typeOf(priceLine(page));
  const sentence = await typeOf(sentences(page).first());
  expect(price.size).toBeGreaterThan(0);
  for (const line of await seller(page).locator("p").all()) {
    const own = await typeOf(line);
    expect(own.size, "the seller's type is no smaller than the price's").toBeGreaterThanOrEqual(price.size);
    expect(own, "and it is the window's own sentences' type").toEqual(sentence);
  }

  // The box says who is selling as well as which Terms: a screen reader hears both when it reaches the box.
  const described = (await tick(page).getAttribute("aria-describedby"))?.split(" ") ?? [];
  expect(described).toContain(await seller(page).getAttribute("id"));
  expect(described).toContain(await termsLine(page).getAttribute("id"));
}

test.describe("the seller's name and address in both payment windows (plan 30-06, D-19)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(420_000);
    await quietPage(page);
    // The page asks the server about the shaper's plan when its tab comes to the front. Only the test says when, so
    // every call to the server counted or read below is one the window made.
    await frontOnlyWhenTold(page);
  });

  test("s0. the suite's own seller is made up and says so: this run can draw no real name and no real address", async () => {
    expect(SELLER_NAME).toContain("Example");
    expect(SELLER_NAME).toContain("made-up");
    expect(SELLER_ADDRESS).toContain("Example");
    expect(SELLER_STREET).toContain("Example");
    expect(SELLER_STREET.length).toBeGreaterThan(8);
  });

  test("s1. a first plan's window draws who is selling, under the line that names the Terms and above the box, in type no smaller than the price: for either plan, by the month and by the year", async ({
    page,
  }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await openPricing(page);
    for (const [tier, interval] of [
      [LOW, "month"],
      [HIGH, "year"],
    ] as const) {
      await openFirstPlan(page, tier, interval);
      await expectSellerBlock(page);
      // The window goes on working: ticked, the button can be pressed.
      await expect(go(page)).toBeDisabled();
      await tick(page).check();
      await expect(go(page)).toBeEnabled();
      await putAway(page);
    }
  });

  test("s2. the move-up window draws the same block, and so does an early user's window in the free month", async ({ page }) => {
    await holding(page, "good-month");
    await openPricing(page);
    await openMoveUp(page);
    await expectSellerBlock(page);
    await tick(page).check();
    await expect(go(page)).toBeEnabled();
    await putAway(page);

    await asEarlyUser(page, "early-free");
    await openPricing(page);
    await openFirstPlan(page, HIGH, "year");
    await expectSellerBlock(page);
    await putAway(page);

    await asEarlyUser(page, "early-good-month");
    await openPricing(page);
    await openMoveUp(page);
    await expectSellerBlock(page);
  });

  test("s3. until the block has drawn the box can't be ticked and the button can't be pressed; once it has, the window works as it did", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await openPricing(page);

    // The server's answer to the window's question is held back until the test lets it go.
    let letGo: () => void = () => {};
    const heldBack = new Promise<void>((resolve) => {
      letGo = resolve;
    });
    let asked = 0;
    await page.route(
      (url) => url.pathname === PRICING_ROUTE,
      async (route) => {
        if (isServerCall(route.request())) {
          asked += 1;
          await heldBack;
        }
        await route.continue();
      },
    );

    await pressFirstPlan(page, LOW, "month");
    await expect.poll(() => asked).toBe(1);
    // The window is open, with its plan and its price, and nobody is selling yet as far as the screen says.
    await expect(priceLine(page)).toBeVisible();
    await expect(seller(page)).toHaveCount(0);
    await expect(tick(page)).toBeDisabled();
    await expect(go(page)).toBeDisabled();
    // A press that is made anyway does nothing: the box stays unticked and the server is asked nothing more.
    await tick(page).click({ force: true });
    await go(page).click({ force: true });
    await page.waitForTimeout(300);
    await expect(tick(page)).not.toBeChecked();
    await expect(seller(page)).toHaveCount(0);
    expect(asked).toBe(1);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);

    // The answer arrives: the block draws, and only then can the box be ticked.
    letGo();
    await expect(seller(page)).toBeVisible(SERVER);
    await expect(tick(page)).toBeEnabled();
    await expect(tick(page)).not.toBeChecked();
    await expect(go(page)).toBeDisabled();
    await settled(agreement(page));
    await expectSellerBlock(page);
    await tick(page).check();
    await expect(go(page)).toBeEnabled();
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });

  test("s4. the window asks the server once and keeps the answer while the page stays open: opened again, for the same plan or another, it asks nothing and the block is there at once", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await openPricing(page);
    let asked = 0;
    const answers: Promise<string>[] = [];
    page.on("request", (request) => {
      if (isServerCall(request)) asked += 1;
    });
    page.on("response", (response) => {
      if (isServerCall(response.request())) answers.push(response.text().catch(() => ""));
    });
    /** How many of the server's answers so far carried the seller. */
    const sellerSent = async () => (await Promise.all(answers)).filter((text) => text.includes(SELLER_STREET)).length;

    await openFirstPlan(page, LOW, "month");
    expect(asked).toBe(1);
    expect(await sellerSent()).toBe(1);
    await putAway(page);

    for (const [tier, interval] of [
      [LOW, "month"],
      [HIGH, "month"],
      [HIGH, "year"],
    ] as const) {
      await pressFirstPlan(page, tier, interval);
      // No wait for the server: the block is in the window as it opens, and the box can be ticked.
      await expect(seller(page)).toBeVisible({ timeout: 2_000 });
      await expect(tick(page)).toBeEnabled({ timeout: 2_000 });
      await expectSellerBlock(page);
      await putAway(page);
    }
    expect(asked, "the window asked once in all").toBe(1);
    expect(await sellerSent(), "and the seller was sent once in all").toBe(1);

    // A page loaded again has kept nothing: its first window asks once more.
    await openPricing(page);
    await openFirstPlan(page, LOW, "month");
    expect(asked).toBe(2);
    expect(await sellerSent()).toBe(2);
  });

  test("s5. on a phone, upright and on its side, each window still opens at its first line with the price in sight, and the seller, the box and both buttons are there or a scroll away", async ({
    page,
  }) => {
    test.skip(!onPhone(), "a phone's check: on a computer the windows are whole on the screen (s1, s2)");
    const upright = page.viewportSize();
    if (upright === null) throw new Error("no screen size");

    const WINDOWS: readonly (readonly [string, (page: Page) => Promise<void>, (page: Page) => Promise<void>])[] = [
      [
        "a first plan",
        async (p) => {
          await asShaper(p, "free");
          await billingStandIn(p, "none");
        },
        (p) => openFirstPlan(p, HIGH, "month"),
      ],
      ["a move up", (p) => holding(p, "good-month"), (p) => openMoveUp(p)],
      ["an early user's first plan in the free month, the longest of all", (p) => asEarlyUser(p, "early-free"), (p) => openFirstPlan(p, HIGH, "year")],
    ];

    for (const [name, as, open] of WINDOWS) {
      for (const [held, screen] of [
        ["upright", upright],
        ["on its side", SIDEWAYS],
      ] as const) {
        const which = `${name}, ${held}`;
        await page.setViewportSize(screen);
        await as(page);
        await openPricing(page);
        await open(page);
        const window = agreement(page);
        // The block has drawn, and the window did not move from its first line when it did.
        await page.waitForTimeout(400);
        expect(await window.evaluate((el) => el.scrollTop), which).toBe(0);
        await expect(window.locator("[data-agreement-title]"), which).toBeInViewport({ ratio: 0.99 });
        await expect(priceLine(page), which).toBeInViewport({ ratio: 0.99 });
        // The window is never wider than the screen, with the block in it.
        const frame = await box(window);
        expect(frame.x, which).toBeGreaterThanOrEqual(0);
        expect(frame.x + frame.width, which).toBeLessThanOrEqual(screen.width);

        // Everything under the price is there, or a scroll away.
        for (const below of [seller(page), tick(page), cancel(page), go(page)]) {
          await below.scrollIntoViewIfNeeded();
          await expect(below, which).toBeInViewport({ ratio: 0.99 });
        }
        await expectSellerBlock(page);
        await tick(page).check();
        await expect(go(page)).toBeEnabled();
        await putAway(page);
      }
    }
  });

  test("s6. where payment is not open no block is drawn, nothing of the seller is sent, and the window is what it was: the press says payment is not open", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "no-key");
    await openPricing(page);

    const answers: string[] = [];
    page.on("response", (response) => {
      if (isServerCall(response.request())) void response.text().then((text) => answers.push(text), () => {});
    });

    await pressFirstPlan(page, LOW, "month");
    // The server has answered once the box can be ticked.
    await expect(tick(page)).toBeEnabled(SERVER);
    await expect.poll(() => answers.length).toBe(1);
    expect(answers[0]).toContain("not-open");
    expect(answers[0]).not.toContain(SELLER_STREET);
    expect(answers[0]).not.toContain(SELLER_NAME);
    await expect(seller(page)).toHaveCount(0);
    await expect(agreement(page)).not.toContainText(SELLER_STREET);

    await tick(page).check();
    await go(page).click();
    await expect(said(page)).toHaveText(BILLING_COPY.refusals.notOpen, SERVER);
    await expect(seller(page)).toHaveCount(0);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    await expect(standInPage(page)).toHaveCount(0);
    for (const answer of answers) expect(answer).not.toContain(SELLER_STREET);
  });
});

test.describe("the address is in no page's own HTML, and in nothing a browser is sent until a payment window is open (plan 30-06, D-19)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(420_000);
    await quietPage(page);
    // The page asks the server about the shaper's plan when its tab comes to the front. Only the test says when, so
    // every call to the server counted or read below is one the window made.
    await frontOnlyWhenTold(page);
  });

  /** The made-up seller's three marks: its name, its street and its town. None may be found where the seller is not shown. */
  const MARKS = [SELLER_NAME, SELLER_STREET, SELLER_ADDRESS.split(",")[1].trim()];
  const holdsTheSeller = (text: string) => MARKS.some((mark) => text.includes(mark));

  /** The HTML the server sends for a page, asked for as this browser would ask, with this browser's own cookies. */
  async function htmlOf(page: Page, path: string): Promise<string> {
    const response = await page.request.get(path, { headers: { accept: "text/html" }, timeout: 90_000 });
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html.length, path).toBeGreaterThan(1_000);
    return html;
  }

  test("a1. the HTML the server sends for the home page, the plans page and the Terms page holds nothing of the seller, for a visitor", async ({ page }) => {
    await asVisitor(page);
    for (const path of [HOME_PATH, PRICING_ROUTE, TERMS_ROUTE]) {
      const html = await htmlOf(page, path);
      expect(holdsTheSeller(html), path).toBe(false);
    }
    // The marks are real marks: the test would see them if they were there.
    expect(holdsTheSeller(`<p>${SELLER_COPY.soldBy(SELLER_NAME, SELLER_ADDRESS)}</p>`)).toBe(true);
  });

  test("a2. nor does it for a signed-in shaper, on the plans page before a window is opened, on the home page or on the Terms page: on any plan, early user or not", async ({ page }) => {
    for (const as of [
      async () => {
        await asShaper(page, "free");
        await billingStandIn(page, "none");
      },
      () => holding(page, "good-month"),
      () => asEarlyUser(page, "early-free"),
      () => asEarlyUser(page, "early-good-month"),
    ]) {
      await as();
      for (const path of [PRICING_ROUTE, HOME_PATH, TERMS_ROUTE]) {
        expect(holdsTheSeller(await htmlOf(page, path)), path).toBe(false);
      }
    }
  });

  test("a3. everything the plans page sends a signed-in shaper's browser holds nothing of the seller until the window is opened, and then one answer holds it: the answer to the window's own question", async ({
    page,
  }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");

    // Every answer this browser is sent from the app's own site: pages, scripts, styles and the server's calls.
    const baseURL = test.info().project.use.baseURL!;
    const sent: { url: string; call: boolean; text: Promise<string> }[] = [];
    page.on("response", (response) => {
      if (!response.url().startsWith(baseURL)) return;
      sent.push({ url: response.url(), call: isServerCall(response.request()), text: response.text().catch(() => "") });
    });
    const holding_ = async () => {
      const found: { url: string; call: boolean }[] = [];
      for (const one of sent) if (holdsTheSeller(await one.text)) found.push({ url: one.url, call: one.call });
      return found;
    };

    await openPricing(page);
    await page.waitForLoadState("networkidle");
    expect(sent.length).toBeGreaterThan(5);
    expect(await holding_(), "before a window is opened").toEqual([]);
    expect(holdsTheSeller(await page.content()), "the page as it stands, before a window is opened").toBe(false);

    // The window is opened: now, and only now, the seller is sent, in one answer to one call.
    await openFirstPlan(page, LOW, "month");
    await expect(seller(page).locator("p").first()).toHaveText(SELLER_COPY.soldBy(SELLER_NAME, SELLER_ADDRESS));
    const after = await holding_();
    expect(after).toHaveLength(1);
    expect(after[0].call, "it is the answer to the window's own call to the server").toBe(true);
    expect(new URL(after[0].url).pathname).toBe(PRICING_ROUTE);

    // Put away, the window takes the seller off the page with it.
    await putAway(page);
    expect(holdsTheSeller(await page.content())).toBe(false);
  });
});

/**
 * Two pictures for the founder's look (the name and address on them are made up): an early user's first plan in the
 * free month, the longest window there is, and an early user's move up. Each as it opens, and again brought to the
 * seller's block where that is a scroll away. On the computer's project they are the computer's; on a phone's, that
 * phone upright and on its side. Saved under the run's own output folder, and in the folder `LOOK_SHOTS` names.
 */
test.describe("a picture of two windows with the seller's block in them (plan 30-06, D-19)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(420_000);
    await quietPage(page);
  });

  async function picture(page: Page, name: string): Promise<void> {
    const file = `${name}-${test.info().project.name}.png`;
    await page.screenshot({ path: test.info().outputPath("seller", file), animations: "disabled" });
    const folder = process.env.LOOK_SHOTS;
    if (!folder) return;
    mkdirSync(folder, { recursive: true });
    await page.screenshot({ path: join(folder, file), animations: "disabled" });
  }

  const WINDOWS: readonly (readonly [string, (page: Page) => Promise<void>, (page: Page) => Promise<void>])[] = [
    ["seller-early-free-month-first-plan", (page) => asEarlyUser(page, "early-free"), (page) => openFirstPlan(page, HIGH, "year")],
    ["seller-early-move-up", (page) => asEarlyUser(page, "early-good-month"), (page) => openMoveUp(page)],
  ];

  for (const [name, as, open] of WINDOWS) {
    test(`look. ${name}: as it opens, and at the seller's block`, async ({ page }) => {
      const own = page.viewportSize();
      if (own === null) throw new Error("no screen size");
      const screens = onPhone() ? ([["upright", own], ["sideways", SIDEWAYS]] as const) : ([["computer", own]] as const);
      for (const [held, screen] of screens) {
        await page.setViewportSize(screen);
        await as(page);
        await openPricing(page);
        await open(page);
        await page.waitForTimeout(400);
        // As it opens: at its first line, with the price in sight.
        expect(await agreement(page).evaluate((el) => el.scrollTop)).toBe(0);
        await expect(agreement(page).locator("[data-agreement-title]")).toBeInViewport({ ratio: 0.99 });
        await expect(priceLine(page)).toBeInViewport({ ratio: 0.99 });
        await picture(page, `${name}-${held}`);

        // Where the block is a scroll away, a second picture with it brought into sight.
        const inSight = await seller(page).evaluate((el) => {
          const at = el.getBoundingClientRect();
          const frame = el.closest("[data-agreement]")!.getBoundingClientRect();
          return at.top >= Math.max(0, frame.top) && at.bottom <= Math.min(window.innerHeight, frame.bottom);
        });
        if (!inSight) {
          await seller(page).scrollIntoViewIfNeeded();
          await expect(seller(page)).toBeInViewport({ ratio: 0.99 });
          await picture(page, `${name}-${held}-at-the-seller`);
        }
        await putAway(page);
      }
    });
  }
});
