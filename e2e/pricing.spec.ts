import { expect, test, type Locator, type Page } from "@playwright/test";
import { agreementWords, offeredLookupKey, termsLineText, type PlanInterval } from "../lib/billing/billing-copy";
import { PLAN_MARK, PLAN_MARK_WELCOME } from "../lib/billing/return-path";
import { TIER_IDS, TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId } from "../lib/entitlements/tier-table";
import { formatMark } from "../lib/geometry/measure-display";
import { LONG_SHEET_ROLL_WIDTH_MM } from "../lib/geometry/template";
import type { UnitsSystem } from "../lib/geometry/units";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { monthOfYearText, priceText } from "../lib/pricing/price-text";
import { FAQ_LINKS } from "../lib/faq/faq-links";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_GROUPS, buildPricingModel } from "../lib/pricing/pricing-model";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { billingStandIn, builtOnce, onStandInPage, standInPage } from "./helpers/billing";
import { hideDevBadge } from "./helpers/dev-badge";
import { asShaper, asUnreadable, asVisitor } from "./helpers/plan";
import { openAppSettings } from "./helpers/settings";
import { termsDay } from "./helpers/terms";
import { tierView } from "./helpers/tier";

/**
 * The day the Terms of Service are dated, read from the real Terms page with the app's own reader (Phase 30, D-17):
 * every window names the Terms by it, and every version is worked out with it. Never typed here.
 */
const TERMS_DAY = termsDay();

/**
 * The pricing page (Phase 27, BILL-01, plan 27-03), as a visitor and a signed-in shaper meet it once charging has
 * started, on a computer, an iPhone and an Android phone. Every plan name and price below is read from the tier table and
 * every word from the page's own copy file, never typed.
 *
 * The suite's go-live switch stays off; a test that needs the new rules plays a plan through `e2e/helpers/plan.ts`.
 * `locks-tracer.spec.ts` proves the page is not found with the switch off and at interim, and `e2e/prod/pricing.spec.ts`
 * proves it on a production build.
 */

/** A page's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
const PAID: readonly PaidTierId[] = ["low", "high"];

/** What each theme draws across the top of the three cards, and the letters on it (D-03, D-20, D-21). */
const BANDS = {
  daylight: { bands: ["#dfdcd3", "#8ec1b8", "#1f2a3b"], letters: ["#1f2a3b", "#1f2a3b", "#ffffff"] },
  chalk: { bands: ["#dfdcd3", "#3490bc", "#1f2a3b"], letters: ["#1f2a3b", "#090e16", "#ffffff"] },
  slate: { bands: ["#1b1f26", "#18526d", "#d2b887"], letters: ["#f2f4f7", "#f2f4f7", "#12141a"] },
  phosphor: { bands: ["#142414", "#2ca62c", "#6dff6d"], letters: ["#26d026", "#050805", "#050805"] },
} as const;
type ThemeId = keyof typeof BANDS;

/** A hex colour as the browser reports a painted one. */
const rgb = (hex: string) => `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(", ")})`;

/** Wears one theme from the next page load on, as a shaper who picked it in App Default Settings. */
async function pickTheme(page: Page, theme: ThemeId) {
  await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);
}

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
async function openPricing(page: Page): Promise<Locator> {
  await page.goto(PRICING_ROUTE);
  const pricing = page.locator("[data-pricing-page]");
  await expect(pricing).toBeVisible(SERVER);
  await page.waitForFunction(() => {
    const button = document.querySelector("[data-pricing-interval]");
    return !!button && Object.keys(button).some((key) => key.startsWith("__reactFiber"));
  });
  return pricing;
}

const card = (page: Page, tier: string) => page.locator(`[data-pricing-card="${tier}"]`);
const interval = (page: Page, which: "month" | "year") => page.locator(`[data-pricing-interval="${which}"]`);

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("no box");
  return found;
}

/** Neither the document nor the page's own scroller is wider than the screen. */
async function expectNothingSideways(page: Page, at: string) {
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const root = document.documentElement;
          const scroller = document.querySelector("[data-pricing-page]")!;
          return [root.scrollWidth - root.clientWidth, scroller.scrollWidth - scroller.clientWidth];
        }),
      { message: `nothing scrolls sideways at ${at}` },
    )
    .toEqual([0, 0]);
}

test.describe("the pricing page (plan 27-03)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(240_000);
    await quietPage(page);
  });

  test("p1. a visitor sees the three plans in order, by the month, then by the year; the tax line; and the full table", async ({ page }) => {
    await asVisitor(page);
    const pricing = await openPricing(page);
    await expect(page).toHaveTitle(PRICING_COPY.pageTitle);
    await expect(pricing.getByRole("heading", { level: 1 })).toHaveText(PRICING_COPY.headline);

    await expect(pricing.locator("[data-pricing-name]")).toHaveText(TIER_IDS.map((tier) => TIER_NAMES[tier]));
    await expect(interval(page, "month")).toHaveAttribute("aria-pressed", "true");
    await expect(interval(page, "year")).toHaveAttribute("aria-pressed", "false");
    await expect(interval(page, "year")).toContainText(PRICING_COPY.interval.yearNote);

    const free = card(page, "free");
    await expect(free.locator("[data-pricing-price]")).toHaveText(PRICING_COPY.free);
    await expect(free).toContainText(PRICING_COPY.noCard);
    const head = (tier: string) => pricing.locator(`[data-pricing-head="${tier}"]`);
    await expect(head("free")).toContainText(PRICING_COPY.free);
    for (const tier of PAID) {
      const { month, year } = TIER_PRICE_CENTS[tier];
      await expect(card(page, tier).locator("[data-pricing-price]")).toHaveText(`${priceText(month)} ${PRICING_COPY.aMonth}`);
      await expect(card(page, tier)).toContainText(PRICING_COPY.orAYear(priceText(year)));
      await expect(head(tier)).toHaveText(`${TIER_NAMES[tier]} ${priceText(month)} ${PRICING_COPY.aMonth}`);
    }

    // The bullets and rows on the page are the model's, in its order.
    const model = buildPricingModel();
    for (const one of model.cards) {
      const keys = await card(page, one.tier).locator("[data-pricing-bullet]").evaluateAll((els) => els.map((el) => el.getAttribute("data-pricing-bullet")));
      expect(keys).toEqual(one.bullets.map((bullet) => bullet.key));
    }
    const rows = await pricing.locator("[data-pricing-row]").evaluateAll((els) => els.map((el) => el.getAttribute("data-pricing-row")));
    expect(rows).toEqual(model.groups.flatMap((group) => group.rows.map((row) => row.key)));
    await expect(pricing.getByRole("heading", { name: PRICING_COPY.table.heading })).toBeVisible();
    for (const group of PRICING_GROUPS) await expect(pricing.locator(`[data-pricing-group="${group}"]`)).toContainText(PRICING_COPY.table.groups[group]);
    // A tick and a dash each say what they mean.
    const photo = pricing.locator('[data-pricing-row="photo"]');
    await expect(photo.locator('[data-pricing-cell="free"]').getByRole("img", { name: PRICING_COPY.table.notIncluded, exact: true })).toBeVisible();
    await expect(photo.locator('[data-pricing-cell="low"]').getByRole("img", { name: PRICING_COPY.table.included, exact: true })).toBeVisible();

    await interval(page, "year").click();
    await expect(interval(page, "year")).toHaveAttribute("aria-pressed", "true");
    await expect(interval(page, "month")).toHaveAttribute("aria-pressed", "false");
    await expect(free.locator("[data-pricing-price]")).toHaveText(PRICING_COPY.free);
    for (const tier of PAID) {
      const { year } = TIER_PRICE_CENTS[tier];
      await expect(card(page, tier).locator("[data-pricing-price]")).toHaveText(`${priceText(year)} ${PRICING_COPY.aYear}`);
      await expect(card(page, tier).locator("[data-pricing-month-worth]")).toHaveText(PRICING_COPY.aMonthPaidYearly(monthOfYearText(year)));
      await expect(head(tier)).toHaveText(`${TIER_NAMES[tier]} ${priceText(year)} ${PRICING_COPY.aYear}`);
    }

    await expect(pricing.locator("[data-pricing-tax]")).toHaveText(PRICING_COPY.tax);
    await expect(pricing.locator("[data-pricing-promises]")).toContainText(PRICING_COPY.promises.oneBoard.body(TIER_NAMES.free));
    await expect(pricing.locator("[data-pricing-your-plan]")).toHaveCount(0);
  });

  test("p2. the cards stand side by side on a computer and under one another on a phone, and nothing scrolls sideways", async ({ page }, testInfo) => {
    await asVisitor(page);
    await openPricing(page);
    const boxes = async () => Promise.all(TIER_IDS.map((tier) => box(card(page, tier))));
    const expectAcross = async () => {
      const [free, low, high] = await boxes();
      expect(low.y).toBeCloseTo(free.y, 0);
      expect(high.y).toBeCloseTo(free.y, 0);
      expect(low.x).toBeGreaterThan(free.x + free.width);
      expect(high.x).toBeGreaterThan(low.x + low.width);
    };
    const expectStacked = async () => {
      const [free, low, high] = await boxes();
      expect(low.y).toBeGreaterThanOrEqual(free.y + free.height);
      expect(high.y).toBeGreaterThanOrEqual(low.y + low.height);
      expect(low.x).toBeCloseTo(free.x, 0);
    };

    if (testInfo.project.name === "desktop") {
      await expectAcross();
      await expectNothingSideways(page, "1280 wide");
      // The app's own layout line, and the last width under it.
      await page.setViewportSize({ width: 820, height: 800 });
      await expect(expectAcross).toPass({ timeout: 10_000 });
      await expectNothingSideways(page, "820 wide");
      await page.setViewportSize({ width: 819, height: 800 });
      await expect(expectStacked).toPass({ timeout: 10_000 });
      await expectNothingSideways(page, "819 wide");
      return;
    }

    await expectStacked();
    const upright = page.viewportSize()!;
    await expectNothingSideways(page, `${upright.width} wide`);
    for (const width of [360, 430]) {
      await page.setViewportSize({ width, height: upright.height });
      await expect(expectStacked).toPass({ timeout: 10_000 });
      await expectNothingSideways(page, `${width} wide`);
      await interval(page, "year").click();
      await expectNothingSideways(page, `${width} wide, yearly`);
      await interval(page, "month").click();
    }
    // Held sideways: the phone's own two sides, swapped.
    await page.setViewportSize({ width: upright.height, height: upright.width });
    await expectNothingSideways(page, "held sideways");
    // And every word of the table is inside its own cell at the narrowest width.
    await page.setViewportSize({ width: 360, height: upright.height });
    const spilling = () =>
      page.locator("[data-pricing-table] th, [data-pricing-table] td").evaluateAll((cells) => cells.filter((cell) => cell.scrollWidth > cell.clientWidth + 1).map((cell) => cell.textContent));
    await expect.poll(spilling).toEqual([]);
  });

  test("p3. Start Designing goes to the home page, with no board needed", async ({ page }) => {
    await asVisitor(page);
    await openPricing(page);
    const start = card(page, "free").locator("[data-pricing-start]");
    await expect(start).toHaveText(PRICING_COPY.start);
    await start.click();
    await expect(page).toHaveURL((url) => url.pathname === "/", SERVER);
    await expect(page.locator("[data-pricing-page]")).toHaveCount(0);
  });

  test("p4. Choose opens the agreement window with that plan's own words, its button to payment dimmed until the box is ticked, going nowhere until it is pressed; pressed, it goes on to the payment page", async ({
    page,
  }) => {
    // Phase 29 (plan 29-01, D-01). Until then every press said payment wasn't open, on a line under the button.
    // The suite never reaches Stripe: the last press here lands on the stand-in's page (plan 29-11, e2e/helpers/billing.ts),
    // and e2e/billing.spec.ts walks the purchase from there.
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await builtOnce(page, PRICING_ROUTE);
    await openPricing(page);
    const agreement = page.locator("[data-agreement]");
    const go = page.locator("[data-agreement-go]");
    const tick = page.locator("[data-agreement-tick]");
    await expect(agreement).toHaveCount(0);

    const press = async (tier: PaidTierId, which: PlanInterval) => {
      const words = agreementWords(offeredLookupKey(tier, which), TERMS_DAY)!;
      const choose = card(page, tier).locator(`[data-pricing-choose="${tier}"]`);
      await expect(choose).toHaveText(PRICING_COPY.choose(TIER_NAMES[tier]));
      await expect(choose).toBeEnabled();
      await expect(choose).not.toHaveAttribute("aria-disabled", /.*/);
      expect(await choose.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
      await choose.scrollIntoViewIfNeeded();
      const cardBefore = await box(card(page, tier));
      await choose.click();

      // The window is this plan's, at this price, in the page's own words.
      await expect(agreement).toBeVisible();
      await expect(agreement).toHaveAttribute("data-agreement", offeredLookupKey(tier, which));
      await expect(page.getByRole("dialog", { name: words.title })).toBeVisible();
      await expect(agreement.locator("[data-agreement-lines] p")).toHaveText([...words.lines]);
      await expect(agreement.locator("[data-agreement-terms]")).toHaveText(termsLineText(words.terms));
      await expect(agreement.locator("label")).toHaveText(words.tick);
      await expect(go).toHaveText(words.go);
      await expect(page.locator("[data-agreement-cancel]")).toHaveText(words.cancel);

      // Dimmed until the box is ticked, and dimmed again when it is cleared.
      await expect(tick).not.toBeChecked();
      await expect(go).toBeDisabled();
      await tick.check();
      await expect(go).toBeEnabled();
      await tick.uncheck();
      await expect(go).toBeDisabled();
      // The box sits in a row a finger can't miss.
      expect((await box(agreement.locator("label"))).height).toBeGreaterThanOrEqual(44);

      // Nothing was said under the button, the card did not move and the page went nowhere.
      await expect(card(page, tier).locator("[data-pricing-line]")).toHaveCount(0);
      await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
      await page.locator("[data-agreement-cancel]").click();
      await expect(agreement).toHaveCount(0);
      expect((await box(card(page, tier))).height).toBeCloseTo(cardBefore.height, 0);
      await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    };

    for (const tier of PAID) await press(tier, "month");
    // Paying yearly, the window quotes the year's price.
    await interval(page, "year").click();
    await expect(interval(page, "year")).toHaveAttribute("aria-pressed", "true");
    for (const tier of PAID) await press(tier, "year");
    expect(agreementWords(offeredLookupKey("low", "year"), TERMS_DAY)!.lines).not.toEqual(agreementWords(offeredLookupKey("low", "month"), TERMS_DAY)!.lines);

    // A window opened again starts with nothing ticked.
    await card(page, "low").locator('[data-pricing-choose="low"]').click();
    await tick.check();
    await page.keyboard.press("Escape");
    await expect(agreement).toHaveCount(0);
    await card(page, "low").locator('[data-pricing-choose="low"]').click();
    await expect(tick).not.toBeChecked();
    await expect(go).toBeDisabled();

    // Ticked and pressed, the window says nothing and the browser goes on to the payment page, for the page it left.
    await expect(agreement).toHaveAttribute("data-agreement", offeredLookupKey("low", "year"));
    await tick.check();
    await go.click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    await expect(page).toHaveURL(onStandInPage);
    await expect(page.locator("[data-pricing-page]")).toHaveCount(0);
  });

  test("p4b. a visitor who presses Choose is asked to sign in first, and no agreement window opens", async ({ page }) => {
    await asVisitor(page);
    await openPricing(page);
    for (const tier of PAID) {
      await card(page, tier).locator(`[data-pricing-choose="${tier}"]`).click();
      const signIn = page.getByRole("dialog", { name: PRICING_COPY.signInToChoose });
      await expect(signIn).toBeVisible();
      await expect(page.locator("[data-agreement]")).toHaveCount(0);
      await expect(card(page, tier).locator("[data-pricing-line]")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(signIn).toHaveCount(0);
      await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    }
  });

  test("p4c. a press that opens no window says why in one line under the button, moving nothing: a plan below their own, and a plan that can't be read", async ({ page }) => {
    // The narrowest the three cards ever stand side by side, and a roomy computer window.
    for (const width of [820, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const said = async (tier: PaidTierId, expected: string) => {
        const choose = card(page, tier).locator(`[data-pricing-choose="${tier}"]`);
        const line = card(page, tier).locator("[data-pricing-line]");
        await expect(line).toHaveCount(0);
        await choose.scrollIntoViewIfNeeded();
        const cardBefore = await box(card(page, tier));
        await choose.click();
        await expect(card(page, tier).getByRole("status")).toHaveText(expected);
        await expect(line).toBeVisible();
        await expect(page.locator("[data-agreement]")).toHaveCount(0);
        const cardAfter = await box(card(page, tier));
        expect(cardAfter.height).toBeCloseTo(cardBefore.height, 0);
        const [button, words] = [await box(choose), await box(line)];
        expect(words.height, `${width}: one line`).toBeLessThanOrEqual(17);
        expect(words.y).toBeGreaterThanOrEqual(button.y + button.height - 1);
        expect(words.y + words.height).toBeLessThanOrEqual(cardAfter.y + cardAfter.height);
        await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
      };

      await asShaper(page, "high");
      await openPricing(page);
      await said("low", PRICING_COPY.onHigherPlan);

      // Nothing is sold on a guess: with the plan unreadable, neither button opens the window.
      await asUnreadable(page);
      await openPricing(page);
      for (const tier of PAID) await said(tier, PRICING_COPY.cantCheck);
    }
  });

  test("p4d. a plan above their own opens the window: the server decides from the account whether one is already paid for", async ({ page }) => {
    // What the page knows is the plan in force, which can be a gift. Buying never replaces one, so the press is let
    // through and the server answers from Stripe.
    await asShaper(page, "low");
    await openPricing(page);
    await card(page, "high").locator('[data-pricing-choose="high"]').click();
    await expect(page.locator("[data-agreement]")).toHaveAttribute("data-agreement", offeredLookupKey("high", "month"));
    await expect(card(page, "high").locator("[data-pricing-line]")).toHaveCount(0);
  });

  test("p4e. the mark Stripe's page sends back is taken off the address at once, and by itself it shows no note and unlocks nothing", async ({ page }) => {
    // Anyone can type the mark. All it does is make the page ask the server, which answers from the account.
    await asVisitor(page);
    await page.goto(`${PRICING_ROUTE}?${PLAN_MARK}=${PLAN_MARK_WELCOME}&from=somewhere#plans`);
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE && url.search === "?from=somewhere" && url.hash === "#plans");
    await expect(page.locator("[data-plan-note]")).toHaveCount(0);
    await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(0);
    for (const tier of PAID) await expect(card(page, tier).locator(`[data-pricing-choose="${tier}"]`)).toBeVisible();

    // A value that is not the mark is left alone.
    await page.goto(`${PRICING_ROUTE}?${PLAN_MARK}=free-forever`);
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
    await page.waitForFunction(() => {
      const button = document.querySelector("[data-pricing-interval]");
      return !!button && Object.keys(button).some((key) => key.startsWith("__reactFiber"));
    });
    await expect(page).toHaveURL((url) => url.search === "?plan=free-forever");
    await expect(page.locator("[data-plan-note]")).toHaveCount(0);
  });

  test("p5. a signed-in shaper sees Your plan on their own plan's card alone", async ({ page }) => {
    for (const tier of TIER_IDS) {
      await asShaper(page, tier);
      const pricing = await openPricing(page);
      await expect(pricing.locator("[data-pricing-your-plan]")).toHaveCount(1);
      await expect(card(page, tier).locator("[data-pricing-your-plan]")).toHaveText(PRICING_COPY.yourPlan);
      // On a paid card it stands where the button was; the free card keeps its way in.
      if (tier === "free") await expect(card(page, tier).locator("[data-pricing-start]")).toBeVisible();
      else await expect(card(page, tier).locator("[data-pricing-choose]")).toHaveCount(0);
      for (const other of PAID.filter((paid) => paid !== tier)) await expect(card(page, other).locator("[data-pricing-choose]")).toBeVisible();
    }
  });

  test("p6. the One Long Sheet's roll reads in the shaper's own system, on the card and in the table", async ({ page }) => {
    await asVisitor(page);
    const pricing = await openPricing(page);
    const expectRoll = async (system: UnitsSystem) => {
      const roll = formatMark(LONG_SHEET_ROLL_WIDTH_MM, system);
      await expect(pricing.locator("[data-pricing-roll]")).toHaveText([roll, roll]);
      await expect(card(page, "high").locator('[data-pricing-bullet="long-sheet"]')).toHaveText(PRICING_COPY.bullets["long-sheet"](roll));
      await expect(pricing.locator('[data-pricing-row="long-sheet"] th')).toHaveText(PRICING_COPY.table.rows["long-sheet"](roll));
    };
    await expectRoll("imperial");
    const settings = await openAppSettings(page);
    await settings.getByRole("group", { name: "Units" }).getByRole("button", { name: /^Metric/ }).click();
    await page.keyboard.press("Escape");
    await expect(settings).toBeHidden();
    await expectRoll("metric");
  });

  test("p7. none of the founders' half prices is on the page, by the month or the year", async ({ page }) => {
    await asVisitor(page);
    const pricing = await openPricing(page);
    // Worked out here as half of each normal price; the catalogue that holds them is never read. A half price that is
    // also some plan's honest figure (none is today) would be a false alarm, so it is left out by name.
    const honest = new Set(PAID.flatMap((tier) => [priceText(TIER_PRICE_CENTS[tier].month), priceText(TIER_PRICE_CENTS[tier].year), monthOfYearText(TIER_PRICE_CENTS[tier].year)]));
    const halves = PAID.flatMap((tier) => [TIER_PRICE_CENTS[tier].month / 2, TIER_PRICE_CENTS[tier].year / 2]).map(priceText);
    expect(halves).toHaveLength(4);
    expect(halves.filter((half) => honest.has(half))).toEqual([]);
    for (const which of ["month", "year"] as const) {
      await interval(page, which).click();
      await expect(interval(page, which)).toHaveAttribute("aria-pressed", "true");
      const figures = (await pricing.innerText()).match(/\$\d+(?:\.\d+)?/g) ?? [];
      expect(figures.length).toBeGreaterThan(0);
      for (const half of halves) expect(figures).not.toContain(half);
      for (const figure of figures) expect(honest.has(figure), figure).toBe(true);
    }
  });

  test("p8. every button is at least 44 dots tall for a finger", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "a finger's size is asked of the phones");
    await asVisitor(page);
    const pricing = await openPricing(page);
    const buttons = pricing.locator("[data-pricing-interval], [data-pricing-start], [data-pricing-choose]");
    await expect(buttons).toHaveCount(5);
    for (const button of await buttons.all()) expect((await box(button)).height).toBeGreaterThanOrEqual(44);
  });

  test("p9. each card's band is the founder's colour in all four themes, and Choose is the accent", async ({ page }) => {
    await asVisitor(page);
    // With nothing picked the page follows the device, so the two system defaults are walked too.
    const walks: { theme: ThemeId; scheme?: "light" | "dark" }[] = [
      { theme: "daylight", scheme: "light" },
      { theme: "slate", scheme: "dark" },
      ...(Object.keys(BANDS) as ThemeId[]).map((theme) => ({ theme })),
    ];
    for (const { theme, scheme } of walks) {
      const at = scheme ? `the device's ${scheme} default` : theme;
      if (scheme) await page.emulateMedia({ colorScheme: scheme });
      else await pickTheme(page, theme);
      await openPricing(page);
      const read = await page.evaluate(() => {
        const style = (selector: string) => getComputedStyle(document.querySelector(selector)!);
        const name = (tier: string) => style(`[data-pricing-card="${tier}"] [data-pricing-name]`);
        const tiers = ["free", "low", "high"];
        return {
          bands: tiers.map((tier) => name(tier).backgroundColor),
          letters: tiers.map((tier) => name(tier).color),
          choose: ["low", "high"].map((tier) => style(`[data-pricing-choose="${tier}"]`).backgroundColor),
        };
      });
      expect(read.bands, `${at}: the bands`).toEqual(BANDS[theme].bands.map(rgb));
      expect(read.letters, `${at}: the letters`).toEqual(BANDS[theme].letters.map(rgb));
      expect(read.choose, `${at}: Choose`).toEqual([rgb(BANDS[theme].bands[1]), rgb(BANDS[theme].bands[1])]);
    }
  });

  test("p10. the footer reads Pricing, FAQ, Terms, Privacy once charging has started, on the home page and on a design screen, and Pricing opens the page", async ({
    page,
  }) => {
    await asVisitor(page);
    for (const route of ["/", "/design/outline"]) {
      await page.goto(route);
      const footer = page.locator("[data-site-footer]");
      await expect(footer).toHaveCount(1, SERVER);
      await expect(footer.getByRole("link")).toHaveText([PRICING_COPY.footerLink, FAQ_LINKS.footerLink, "Terms", "Privacy"]);
      const link = footer.locator("[data-footer-pricing]");
      await expect(link).toHaveAttribute("href", PRICING_ROUTE);
      // The only way in from this page besides a lock: no menu and no other spot links to it.
      await expect(page.locator(`a[href="${PRICING_ROUTE}"]`)).toHaveCount(1);
      await link.scrollIntoViewIfNeeded();
      await expect(async () => {
        if (new URL(page.url()).pathname !== PRICING_ROUTE) await link.click({ timeout: 5_000 });
        await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE, { timeout: 15_000 });
      }).toPass(SERVER);
      await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
    }
    // The page's own footer carries it too.
    await expect(page.locator("[data-site-footer]").getByRole("link")).toHaveText([PRICING_COPY.footerLink, FAQ_LINKS.footerLink, "Terms", "Privacy"]);
  });

  test("p11. nothing picked (the switch off, as the live site), and at interim: no Pricing link anywhere", async ({ page }) => {
    for (const view of [null, "live-interim"] as const) {
      if (view) await tierView(page, view);
      for (const route of ["/", "/design/outline"]) {
        await page.goto(route);
        await expect(page.locator("[data-site-footer]").getByRole("link")).toHaveText(["Terms", "Privacy"], SERVER);
        await expect(page.locator(`a[href="${PRICING_ROUTE}"]`)).toHaveCount(0);
      }
    }
  });

  test("p12. the pictures: the page in all four themes, by the month and the year, on a computer and a phone", async ({ page }, testInfo) => {
    const dir = process.env.PRICING_PICTURES_DIR;
    test.skip(!dir, "taken only when a folder is named");
    const name = testInfo.project.name;
    await asVisitor(page);
    // The whole page in one picture: the window is made as tall as what the page's scroller holds.
    const picture = async (file: string) => {
      const width = page.viewportSize()!.width;
      const tall = await page.locator("[data-pricing-page]").evaluate((el) => window.innerHeight - el.clientHeight + el.scrollHeight);
      const before = page.viewportSize()!;
      await page.setViewportSize({ width, height: tall });
      await page.screenshot({ path: `${dir}/${file}.png` });
      await page.setViewportSize(before);
    };
    for (const theme of Object.keys(BANDS) as ThemeId[]) {
      await pickTheme(page, theme);
      await openPricing(page);
      await picture(`${name}-${theme}-monthly`);
      await interval(page, "year").click();
      await picture(`${name}-${theme}-yearly`);
    }
    // A GOOD shaper's page, with the other paid plan's button pressed.
    await asShaper(page, "low");
    await openPricing(page);
    await page.locator('[data-pricing-choose="high"]').click();
    await picture(`${name}-your-plan-and-not-open`);
  });
});
