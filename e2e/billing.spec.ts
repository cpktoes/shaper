import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page, type Response } from "@playwright/test";
import { AGREEMENT_WORDS_VERSION, BILLING_COPY, agreementWords, offeredLookupKey, type PlanInterval } from "../lib/billing/billing-copy";
import { BILLING_STAND_IN_TO } from "../lib/billing/billing-stand-in";
import { HOME_PATH, PLAN_MARK, PLAN_MARK_WELCOME } from "../lib/billing/return-path";
import { TIER_NAMES, type PaidTierId } from "../lib/entitlements/tier-table";
import { NOT_FOUND_COPY } from "../lib/error-pages/copy";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { billingStandIn, builtOnce, standInBack, standInNowHolds, standInPage, standInPaid } from "./helpers/billing";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { asShaper, asVisitor } from "./helpers/plan";
import { tierView } from "./helpers/tier";

/**
 * Buying a plan, walked in a browser on a computer, an iPhone and an Android phone (Phase 29, BILL-02, BILL-03,
 * BILL-08; plan 29-11).
 *
 * The suite is signed out, has no Stripe key and never sends Stripe a request. A signed-in shaper is played by
 * `asShaper` (`e2e/helpers/plan.ts`), and Stripe by the stand-in (`e2e/helpers/billing.ts`): a press on Continue to
 * Payment is checked by the server as a real one is, and lands on the stand-in's page where Stripe's would be. Paying
 * is `standInNowHolds`, which from then on has Stripe and the app's own record both say the shaper holds the plan.
 *
 * Every plan name, price and sentence checked here is read from the file the page itself reads, never typed.
 * `e2e/prod/billing-stand-in.spec.ts` proves none of the stand-in exists in a production build.
 */

/** A page's first visit is built by the development server on the way, and so is a Server Action's first call. */
const SERVER = { timeout: 90_000 };
const LOW: PaidTierId = "low";
/** Where b1's page writes down what its window did on the way out, for the next page to read. */
const SEEN_KEY = "billing-spec-window-seen";

const agreement = (page: Page) => page.locator("[data-agreement]");
const go = (page: Page) => page.locator("[data-agreement-go]");
const tick = (page: Page) => page.locator("[data-agreement-tick]");
const said = (page: Page) => page.locator("[data-agreement-said]");
const planNote = (page: Page) => page.locator("[data-plan-note]");
const card = (page: Page, tier: string) => page.locator(`[data-pricing-card="${tier}"]`);
const choose = (page: Page, tier: PaidTierId) => card(page, tier).locator(`[data-pricing-choose="${tier}"]`);

/** A finger's project: its buttons draw 44 dots tall. */
const onPhone = () => test.info().project.name !== "desktop";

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

/** Presses a plan's Choose and waits for its window, in the page's own words. */
async function openWindow(page: Page, tier: PaidTierId, interval: PlanInterval = "month") {
  const lookupKey = offeredLookupKey(tier, interval);
  const words = agreementWords(lookupKey)!;
  await choose(page, tier).click();
  await expect(agreement(page)).toBeVisible();
  await expect(agreement(page)).toHaveAttribute("data-agreement", lookupKey);
  return { lookupKey, words };
}

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("no box");
  return found;
}

/** True for a request that is one of the page's calls to the server (a Server Action). */
const isServerCall = (request: { method(): string; headers(): Record<string, string> }) => request.method() === "POST" && !!request.headers()["next-action"];

/** The first answer the server gives one of the page's billing calls from now on, as the text it sent. */
function nextBillingAnswer(page: Page): Promise<string> {
  let text = "";
  return page
    .waitForResponse(async (response: Response) => {
      if (!isServerCall(response.request())) return false;
      text = await response.text().catch(() => "");
      return text.includes('"kind"');
    }, SERVER)
    .then(() => text);
}

/** A picture for the founder's look: nothing unless `LOOK_SHOTS` names a folder. */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

test.describe("buying a plan (plan 29-11)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(300_000);
    await quietPage(page);
  });

  test("b1. a free shaper chooses the lower paid plan: the window in its own words, dimmed until the tick and from the press until the browser has left, one press only, the payment page, then home with the note and a clean address", async ({
    page,
  }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await builtOnce(page, HOME_PATH, PRICING_ROUTE);
    await openPricing(page);
    await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(1);
    await expect(card(page, "free").locator("[data-pricing-your-plan]")).toBeVisible();

    const { lookupKey, words } = await openWindow(page, LOW);
    await expect(page.getByRole("dialog", { name: words.title })).toBeVisible();
    await expect(agreement(page).locator("[data-agreement-lines] p")).toHaveText([...words.lines]);
    await expect(agreement(page).locator("label")).toHaveText(words.tick);
    await expect(go(page)).toHaveText(words.go);
    await expect(page.locator("[data-agreement-cancel]")).toHaveText(words.cancel);

    // Dimmed until the box is ticked.
    await expect(tick(page)).not.toBeChecked();
    await expect(go(page)).toBeDisabled();
    await tick(page).check();
    await expect(go(page)).toBeEnabled();

    // What the window does between the press and the browser leaving is written down by the page itself, and read on
    // the far side: every time either control is dimmed or undimmed, and how both stood as the page was left.
    await page.evaluate((key) => {
      const goButton = document.querySelector<HTMLButtonElement>("[data-agreement-go]")!;
      const tickBox = document.querySelector<HTMLInputElement>("[data-agreement-tick]")!;
      const seen: string[] = [];
      const note = (what: string) => {
        seen.push(what);
        window.sessionStorage.setItem(key, JSON.stringify(seen));
      };
      new MutationObserver(() => note(`go ${goButton.disabled ? "dimmed" : "live"}`)).observe(goButton, { attributes: true, attributeFilter: ["disabled"] });
      new MutationObserver(() => note(`tick ${tickBox.disabled ? "dimmed" : "live"}`)).observe(tickBox, { attributes: true, attributeFilter: ["disabled"] });
      window.addEventListener("pagehide", () => note(`left with go ${goButton.disabled ? "dimmed" : "live"}, tick ${tickBox.disabled ? "dimmed" : "live"}, said "${document.querySelector("[data-agreement-said]")?.textContent ?? ""}"`));
    }, SEEN_KEY);
    const presses: string[] = [];
    page.on("request", (request) => {
      if (isServerCall(request) && (request.postData() ?? "").includes(lookupKey)) presses.push(request.postData() ?? "");
    });

    // Two presses, as fast as a hand can make them.
    await go(page).dblclick();
    await expect(standInPage(page)).toBeVisible(SERVER);
    expect(presses, "one press reached the server").toHaveLength(1);
    // What the server was sent: the plan by its name on the list, the yes, the words' version and a page. No price.
    expect(JSON.parse(presses[0])).toEqual([lookupKey, true, AGREEMENT_WORDS_VERSION, HOME_PATH]);
    // Dimmed at the press, both of them, never live again, and still dimmed as the browser left, with nothing said.
    const seen = JSON.parse((await page.evaluate((key) => window.sessionStorage.getItem(key), SEEN_KEY)) ?? "[]") as string[];
    expect([...seen].sort()).toEqual(["go dimmed", 'left with go dimmed, tick dimmed, said ""', "tick dimmed"]);
    expect(seen.at(-1)).toMatch(/^left with /);
    // The address carries the page to come back to and nothing else.
    const address = new URL(page.url());
    expect([...address.searchParams.keys()]).toEqual([BILLING_STAND_IN_TO]);
    expect(address.searchParams.get(BILLING_STAND_IN_TO)).toBe(HOME_PATH);

    // Paid.
    await standInNowHolds(page, "good-month");
    await standInPaid(page).click();
    await expect(page).toHaveURL((url) => url.pathname === HOME_PATH, SERVER);
    await expect(planNote(page)).toBeVisible(SERVER);
    await expect(planNote(page)).toContainText(BILLING_COPY.onPlan(TIER_NAMES[LOW]));
    // The mark Stripe's page added is gone from the address, with nothing left in its place.
    await expect(page).toHaveURL((url) => url.pathname === HOME_PATH && url.search === "" && url.hash === "");
    await expect(agreement(page)).toHaveCount(0);

    // The note is theirs to put away.
    await page.locator("[data-plan-note-dismiss]").click();
    await expect(planNote(page)).toHaveCount(0);

    // And the plan is theirs: the plans page marks it as their own.
    await openPricing(page);
    await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(1);
    await expect(card(page, LOW).locator("[data-pricing-your-plan]")).toBeVisible();
    await expect(planNote(page)).toHaveCount(0);
  });

  test("b2. backing out of the payment page lands home with no note, no mark and nothing changed, and the window can be opened again unticked", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await builtOnce(page, HOME_PATH, PRICING_ROUTE);
    await openPricing(page);
    await openWindow(page, LOW);
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);

    await standInBack(page).click();
    await expect(page).toHaveURL((url) => url.pathname === HOME_PATH && url.search === "", SERVER);
    await expect(page.locator("[data-site-footer]")).toHaveCount(1, SERVER);
    await expect(planNote(page)).toHaveCount(0);
    await expect(agreement(page)).toHaveCount(0);

    await openPricing(page);
    await expect(card(page, "free").locator("[data-pricing-your-plan]")).toBeVisible();
    await expect(planNote(page)).toHaveCount(0);
    await openWindow(page, LOW);
    await expect(tick(page)).not.toBeChecked();
    await expect(go(page)).toBeDisabled();

    // The browser's own Back from the payment page: the window it left is not waiting there, half pressed.
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    await page.goBack();
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    await expect(planNote(page)).toHaveCount(0);
    await expect(agreement(page)).toHaveCount(0);
  });

  test("b3. on a server where payment is not open, the press says so in the window and goes nowhere", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "no-key");
    await openPricing(page);
    for (const tier of ["low", "high"] as const) {
      await openWindow(page, tier);
      await tick(page).check();
      await go(page).click();
      await expect(said(page)).toHaveText(BILLING_COPY.refusals.notOpen, SERVER);
      await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
      // The window is theirs again: the box is still ticked and the button can be pressed.
      await expect(tick(page)).toBeChecked();
      await expect(go(page)).toBeEnabled();
      await page.locator("[data-agreement-cancel]").click();
      await expect(agreement(page)).toHaveCount(0);
    }
    await expect(planNote(page)).toHaveCount(0);

    // Coming back with Stripe's mark on that server shows no note either.
    const answer = nextBillingAnswer(page);
    await page.goto(`${HOME_PATH}?${PLAN_MARK}=${PLAN_MARK_WELCOME}`);
    expect(await answer).toContain("not-open");
    await expect(page).toHaveURL((url) => url.pathname === HOME_PATH && url.search === "", SERVER);
    await expect(planNote(page)).toHaveCount(0);
  });

  test("b4. terms that changed while the page was open: the server's words are shown with the box unticked again, and a second yes goes on", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await builtOnce(page, HOME_PATH, PRICING_ROUTE);
    await openPricing(page);
    const { lookupKey, words } = await openWindow(page, LOW);
    await tick(page).check();

    // This page's first press carries words from before the server's last change.
    let rewritten = 0;
    await page.route(
      (url) => url.pathname === PRICING_ROUTE,
      async (route) => {
        const request = route.request();
        const body = request.postData() ?? "";
        if (isServerCall(request) && rewritten === 0 && body.includes(AGREEMENT_WORDS_VERSION)) {
          rewritten += 1;
          await route.continue({ postData: body.replace(AGREEMENT_WORDS_VERSION, "words-from-an-older-page") });
          return;
        }
        await route.continue();
      },
    );

    await go(page).click();
    await expect(said(page)).toHaveText(BILLING_COPY.refusals.wordsChanged, SERVER);
    expect(rewritten).toBe(1);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    // The yes given to the old words is not carried over to the new ones.
    await expect(tick(page)).not.toBeChecked();
    await expect(go(page)).toBeDisabled();
    // The window still stands, for the same plan, in the server's words.
    await expect(agreement(page)).toHaveAttribute("data-agreement", lookupKey);
    await expect(page.getByRole("dialog", { name: words.title })).toBeVisible();
    await expect(agreement(page).locator("[data-agreement-lines] p")).toHaveText([...words.lines]);
    await expect(agreement(page).locator("label")).toHaveText(words.tick);

    // Read again and ticked again, it goes on.
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    expect(rewritten).toBe(1);
  });

  test("b5. seen as the live site today, and as the live site until charging starts: the plans page is not found, no window can open, and Stripe's mark shows no note", async ({
    page,
  }) => {
    for (const view of ["live-today", "live-interim"] as const) {
      // Every cookie that plays a paying shaper, with the plans themselves switched off.
      await tierView(page, view);
      await brandStandIn(page, "wide");
      await billingStandIn(page, "good-month");

      let response: Response | null = null;
      await expect(async () => {
        response = await page.goto(PRICING_ROUTE);
        await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE, { timeout: 5_000 });
      }).toPass({ timeout: 60_000 });
      expect((response as Response | null)?.status(), view).toBe(404);
      await expect(page.getByRole("heading", { name: NOT_FOUND_COPY.heading })).toBeVisible(SERVER);
      await expect(page.locator("[data-pricing-page]")).toHaveCount(0);
      await expect(page.locator("[data-pricing-choose]")).toHaveCount(0);
      await expect(agreement(page)).toHaveCount(0);

      // The mark makes the page ask the server, and the server says payment is not open.
      const answer = nextBillingAnswer(page);
      await page.goto(`${HOME_PATH}?${PLAN_MARK}=${PLAN_MARK_WELCOME}`);
      expect(await answer, view).toContain("not-open");
      await expect(page).toHaveURL((url) => url.pathname === HOME_PATH && url.search === "", SERVER);
      await expect(planNote(page)).toHaveCount(0);
      await expect(agreement(page)).toHaveCount(0);
    }
  });

  test("b6. the stand-in answers the suite's pretend shaper alone: a visitor with its cookie is asked to sign in, and Stripe's mark shows them no note", async ({ page }) => {
    await asVisitor(page);
    await billingStandIn(page, "good-month");
    await openPricing(page);
    await choose(page, LOW).click();
    await expect(page.getByRole("dialog", { name: PRICING_COPY.signInToChoose })).toBeVisible();
    await expect(agreement(page)).toHaveCount(0);
    await page.keyboard.press("Escape");

    const answer = nextBillingAnswer(page);
    await page.goto(`${HOME_PATH}?${PLAN_MARK}=${PLAN_MARK_WELCOME}`);
    expect(await answer).toContain("sign-in");
    await expect(page).toHaveURL((url) => url.pathname === HOME_PATH && url.search === "", SERVER);
    await expect(planNote(page)).toHaveCount(0);
  });

  test("b7. the window fits a 360-dot phone, with the tick's row and both buttons a finger's size, in a light theme and a dark one; and a computer's window too", async ({
    page,
  }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    // The narrowest phone the app is drawn for; and, on the computer's project, its own window as well.
    const phone = { width: 360, height: 640 };
    const own = page.viewportSize();
    const screens = onPhone() || own === null ? [phone] : [phone, own];

    for (const [theme, screen] of (["daylight", "slate"] as const).flatMap((each) => screens.map((size) => [each, size] as const))) {
      const at = `${theme} at ${screen.width}`;
      await page.setViewportSize(screen);
      await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);
      await openPricing(page);
      await expect(page.locator("html")).toHaveClass(new RegExp(`(^| )theme-${theme}( |$)`));
      // The year's words are the longer ones.
      await page.locator('[data-pricing-interval="year"]').click();
      await expect(page.locator('[data-pricing-interval="year"]')).toHaveAttribute("aria-pressed", "true");
      await choose(page, "high").scrollIntoViewIfNeeded();
      await openWindow(page, "high", "year");

      // Settled: the window's own entry has finished, so its box is where it stays.
      await expect.poll(async () => (await box(agreement(page))).width).toBeGreaterThan(300);
      const shot = screen === phone ? `agreement-window-${theme}` : `agreement-window-${theme}-computer`;
      await expect
        .poll(async () => {
          const first = await box(agreement(page));
          await page.waitForTimeout(120);
          const second = await box(agreement(page));
          return first.x === second.x && first.y === second.y && first.width === second.width && first.height === second.height;
        })
        .toBe(true);

      const frame = await box(agreement(page));
      expect(frame.x, at).toBeGreaterThanOrEqual(0);
      expect(frame.x + frame.width, at).toBeLessThanOrEqual(screen.width);
      expect(frame.y, at).toBeGreaterThanOrEqual(0);
      expect(frame.y + frame.height, at).toBeLessThanOrEqual(screen.height);
      // Nothing in the window is pushed out of its side.
      expect(await agreement(page).evaluate((el) => el.scrollWidth - el.clientWidth), at).toBeLessThanOrEqual(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), at).toBeLessThanOrEqual(0);

      // The tick's row is a finger's size for a mouse and a finger alike.
      expect((await box(agreement(page).locator("label"))).height, at).toBeGreaterThanOrEqual(44);
      const cancel = page.locator("[data-agreement-cancel]");
      for (const button of [cancel, go(page)]) {
        await button.scrollIntoViewIfNeeded();
        const where = await box(button);
        // Both buttons are inside the window, whole.
        expect(where.x, at).toBeGreaterThanOrEqual(frame.x);
        expect(where.x + where.width, at).toBeLessThanOrEqual(frame.x + frame.width);
        expect(where.y + where.height, at).toBeLessThanOrEqual(frame.y + frame.height);
        // A finger's buttons are 44 dots tall. A mouse keeps the app's ordinary button.
        if (onPhone()) expect(where.height, at).toBeGreaterThanOrEqual(44);
      }

      await look(page, shot);
      await tick(page).check();
      await expect(go(page)).toBeEnabled();
      await look(page, `${shot}-ticked`);

      await cancel.click();
      await expect(agreement(page)).toHaveCount(0);
    }
  });
});
