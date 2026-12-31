import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page, type Response } from "@playwright/test";
import { RACK_COPY, rackHeadingFor, type RackKind } from "../components/setup/rack-config";
import { BILLING_COPY, COPY_BY_EMAIL_WORDS, agreementWords, agreementWordsVersion, offeredLookupKey, termsLineText, type PlanInterval } from "../lib/billing/billing-copy";
import { BILLING_STAND_IN_TO, type BillingStandInChoice } from "../lib/billing/billing-stand-in";
import { PLAN_CHANNEL, PLAN_CHECK_EVERY_MS, PLAN_RETURN_PATH_KEY } from "../lib/billing/plan-return-rules";
import { HOME_PATH, PLAN_MARK, PLAN_MARK_WELCOME } from "../lib/billing/return-path";
import { PLAN_LATER_WAITS_MS } from "../components/billing/ask-for-plan";
import { lockTierOf } from "../lib/entitlements/lock";
import { LIMITS, TIER_NAMES, type PaidTierId, type TierId } from "../lib/entitlements/tier-table";
import { TERMS_ROUTE } from "../lib/legal/documents";
import { NOT_FOUND_COPY } from "../lib/error-pages/copy";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { RACK_STAND_IN_ROUTE } from "../lib/models/rack-stand-in";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRICING_COPY } from "../lib/pricing/pricing-copy";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { billingStandIn, builtOnce, comeToFront, frontOnlyWhenTold, standInBack, standInNowHolds, standInPage, standInPaid } from "./helpers/billing";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { practiceCounts } from "./helpers/limits";
import { goToScreen } from "./helpers/screens";
import { storedOpenBoard } from "./helpers/open-board";
import { asShaper, asVisitor } from "./helpers/plan";
import { freshPracticeRack } from "./helpers/practice-rack";
import { termsDay } from "./helpers/terms";
import { tierView } from "./helpers/tier";

/**
 * The day the Terms of Service are dated, read from the real Terms page with the app's own reader (Phase 30, D-17):
 * every window names the Terms by it, and every version is worked out with it. Never typed here.
 */
const TERMS_DAY = termsDay();
/** The version of the normal first-plan words, as the server works it out with that day. */
const NORMAL_VERSION = agreementWordsVersion(TERMS_DAY)!;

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
  const words = agreementWords(lookupKey, TERMS_DAY)!;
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

/** The stand-in's choice that is a paid plan on this tier, by the month. */
const HOLDING: Record<PaidTierId, BillingStandInChoice> = { low: "good-month", high: "epic-month" };

/** Deck Profile's far end, in percent (`e2e/rails-advanced.spec.ts` holds the slider to it). */
const DECK_PROFILE_END = 100;

/** The plan that has full-size printing: the one RAILS' padlocked Print asks for. */
const PRINT_TIER = lockTierOf("full-size-printing");

/** How many times this page has loaded whole from now on: a page that is only read again by the app does not load. */
function countLoads(page: Page): () => number {
  let loads = 0;
  page.on("load", () => {
    loads += 1;
  });
  return () => loads;
}

/** One answer the server gave a page's quiet check: the text it sent, and when the page asked. */
interface StampSeen {
  text: string;
  askedAt: number;
}

/** The answers the server gives this page's quiet checks from now on. */
function watchStamps(page: Page): StampSeen[] {
  const stamps: StampSeen[] = [];
  const asked = new Map<unknown, number>();
  page.on("request", (request) => {
    if (isServerCall(request)) asked.set(request, Date.now());
  });
  page.on("response", (response) => {
    if (!isServerCall(response.request())) return;
    void response
      .text()
      .then((text) => {
        if (text.includes('"kind":"stamp"')) stamps.push({ text, askedAt: asked.get(response.request()) ?? Date.now() });
      })
      .catch(() => {});
  });
  return stamps;
}

/** Brings the tab to the front until `heard` passes. Told twice inside thirty seconds, the page still asks only once. */
async function heardAtTheFront(page: Page, heard: () => Promise<void>, timeout = 90_000): Promise<void> {
  await expect(async () => {
    await comeToFront(page);
    await heard();
  }).toPass({ timeout });
}

/** Opens RAILS and waits until React owns its toolbar, so a press or a key is never lost. */
async function openRails(page: Page): Promise<void> {
  await expect(async () => {
    await page.goto("/design/rails");
    await expect(page).toHaveURL((url) => url.pathname === "/design/rails", { timeout: 5_000 });
  }).toPass(SERVER);
  await railsReady(page);
}

async function railsReady(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const button = document.querySelector("[data-viewer-toolbar] button");
      return !!button && Object.keys(button).some((key) => key.startsWith("__reactProps"));
    },
    undefined,
    SERVER,
  );
}

/** The centre rail's Deck Profile row: its label, which reads the setting, and its slider. On a phone, behind the CENTER tab. */
async function deckProfile(page: Page): Promise<{ label: Locator; slider: Locator }> {
  if (onPhone()) {
    const tab = page.getByRole("tablist").filter({ hasText: "NOSE" }).getByRole("tab", { name: "CENTER" });
    await expect(async () => {
      await tab.click();
      await expect(tab).toHaveAttribute("aria-selected", "true", { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
  }
  const label = page.locator('[data-rail-group="center"]').getByText(/^Deck Profile — /);
  await expect(label).toBeVisible();
  return { label, slider: label.locator("xpath=..").getByRole("slider") };
}

/** Moves Deck Profile to its far end and answers what its label then reads: never what it read at `start`. */
async function moveDeckProfile(row: { label: Locator; slider: Locator }, start: string): Promise<string> {
  await expect(async () => {
    await row.slider.press("End");
    await expect(row.label).not.toHaveText(start, { timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await expect.poll(async () => Number(await row.slider.inputValue())).toBe(DECK_PROFILE_END);
  return (await row.label.textContent())!;
}

/** RAILS' View Full-Size, opened, with its footer's Print button: found by its place, so it is found locked or not. */
async function openFullSized(page: Page): Promise<{ view: Locator; print: Locator }> {
  const opener = page.getByRole("button", { name: "View Full-Size" });
  const view = page.locator("[data-view-full-sized-dialog]");
  await expect(async () => {
    if (!(await view.isVisible())) await opener.click();
    await expect(view).toBeVisible({ timeout: 5_000 });
  }).toPass(SERVER);
  await expect(view.locator('[data-actual-size-box="plot"] svg').first()).toBeVisible();
  return { view, print: view.locator('[data-slot="dialog-footer"] button') };
}

/** Which rack this project's pointer gets: a mouse the hover rack, a finger the swipe rack. */
const rackKind = (): RackKind => (onPhone() ? "swipe" : "hover");

/** The one of the rack heading's two lines that this pointer shows. */
const rackLine = (page: Page) =>
  page.getByRole("heading", { name: RACK_COPY.heading, exact: true }).locator("..").locator("p").first().locator("span").filter({ visible: true });

/** The line a shaper on `tier` with `saved` boards reads over the rack. */
const rackLineFor = (tier: TierId, saved: number) =>
  rackHeadingFor({ limits: LIMITS[tier], tier, savedOnRack: saved, savedElsewhere: 0, boardsOnRack: saved, kind: rackKind() }).line;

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
    await expect(agreement(page).locator("[data-agreement-terms]")).toHaveText(termsLineText(words.terms));
    // The box can be ticked as soon as the window opens, with no wait (D-25): nothing is asked of the server first.
    await expect(tick(page)).toBeEnabled({ timeout: 1_000 });
    // How to get a copy by email stands above the box and under the Terms line, as one of the window's stored words,
    // and nothing on the page says who is selling.
    const copyLine = agreement(page).locator("[data-agreement-copy-by-email]");
    await expect(copyLine).toHaveText(words.copyByEmail);
    expect(words.copyByEmail).toBe(COPY_BY_EMAIL_WORDS);
    const [termsBox, copyBox, labelBox] = [await box(agreement(page).locator("[data-agreement-terms]")), await box(copyLine), await box(agreement(page).locator("label"))];
    expect(copyBox.y).toBeGreaterThanOrEqual(termsBox.y + termsBox.height);
    expect(labelBox.y).toBeGreaterThanOrEqual(copyBox.y + copyBox.height);
    await expect(page.getByText(["Sold", "by"].join(" "))).toHaveCount(0);
    // The Terms' own name in that line is a link that opens them in a new tab, which can't reach back into this one.
    const termsLink = agreement(page).locator("[data-agreement-terms-link]");
    await expect(termsLink).toHaveText(words.terms.link);
    await expect(termsLink).toHaveAttribute("href", TERMS_ROUTE);
    await expect(termsLink).toHaveAttribute("target", "_blank");
    await expect(termsLink).toHaveAttribute("rel", "noopener noreferrer");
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
    // What the server was sent: the plan by its name on the list, the yes, the words' version, a page, and the
    // browser's time zone (Phase 30, plan 30-11: the server writes the day of a first payment that waits for it). No price.
    const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(JSON.parse(presses[0])).toEqual([lookupKey, true, NORMAL_VERSION, HOME_PATH, zone]);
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

  // 29-REVIEW WR-02: an unfinished first payment used to lock Choose with words that pointed at Your plan, where
  // there was nothing to fix.
  test("b3b. a shaper whose last payment was never finished: the press says nothing was charged and to try again in a few minutes, goes nowhere, and points at no other page", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "unfinished");
    await openPricing(page);
    await openWindow(page, "low");
    await tick(page).check();
    await go(page).click();
    await expect(said(page)).toHaveText(BILLING_COPY.refusals.unfinished, SERVER);
    await expect(said(page)).not.toContainText("Your plan");
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    // The window is theirs again, to press in a few minutes.
    await expect(tick(page)).toBeChecked();
    await expect(go(page)).toBeEnabled();
    await look(page, "b3b-unfinished");
    await page.locator("[data-agreement-cancel]").click();
    await expect(agreement(page)).toHaveCount(0);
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
        if (isServerCall(request) && rewritten === 0 && body.includes(NORMAL_VERSION)) {
          rewritten += 1;
          await route.continue({ postData: body.replace(NORMAL_VERSION, "words-from-an-older-page") });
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
    await expect(agreement(page).locator("[data-agreement-terms]")).toHaveText(termsLineText(words.terms));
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

  // Quick 261229-bwb: the longer words made this window scroll on a phone held sideways, and it opened at its box to tick,
  // with the plan's name and price above the top edge. Plan 30-10 (D-23) cut the words to about half, and the window
  // still scrolls here, by 31 dots where it was far more (measured on 2026-12-29), so the check below still proves it.
  test("b8. on a phone held sideways, where the window is taller than the screen, it opens at its first line, and the box and both buttons are a scroll away", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await page.setViewportSize({ width: 844, height: 340 });
    await openPricing(page);
    await openWindow(page, "high", "month");
    const window = agreement(page);
    // The words are taller than the window here: were they not, this would prove nothing.
    expect(await window.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
    await page.waitForTimeout(400);
    expect(await window.evaluate((el) => el.scrollTop)).toBe(0);
    await expect(window.locator("[data-agreement-title]")).toBeInViewport({ ratio: 0.99 });
    await expect(window.locator("[data-agreement-lines] p").first()).toBeInViewport({ ratio: 0.99 });

    // A keyboard's first stop is still the box to tick.
    if (!onPhone()) {
      // The box waits for nothing: it can be ticked as soon as the window is open (D-25).
      await expect(tick(page)).toBeEnabled();
      await page.keyboard.press("Tab");
      await expect(tick(page)).toBeFocused();
    }
    await tick(page).check();
    await expect(go(page)).toBeEnabled();
    for (const button of [page.locator("[data-agreement-cancel]"), go(page)]) {
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 0.99 });
    }
  });
});

test.describe("back where they were, and other tabs and devices (plan 29-11)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(420_000);
    await quietPage(page);
  });

  test("r1. from RAILS with a slider moved, through a padlock's See Plans: the purchase lands back on RAILS with the slider where it was, the note, a clean address and the padlock gone", async ({
    page,
  }) => {
    if (PRINT_TIER === "free") throw new Error("Full-size printing is free in the tier table, so there is no padlock to start from");
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await builtOnce(page, HOME_PATH, PRICING_ROUTE, "/design/rails");

    // A board in the middle of being shaped.
    await openRails(page);
    const before = await deckProfile(page);
    const start = (await before.label.textContent())!;
    const moved = await moveDeckProfile(before, start);

    // The padlock, its window, and See Plans.
    const first = await openFullSized(page);
    await expect(first.print.locator("[data-padlock]")).toHaveCount(1);
    await first.print.click();
    const lock = page.locator('[data-plan-lock="full-size-rail"]');
    await expect(lock).toBeVisible();
    await expect(lock.locator("[data-plan-lock-title]")).toContainText(TIER_NAMES[PRINT_TIER]);
    await lock.locator("[data-plan-lock-see-plans]").click();
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE);
    // The plans page is not a place to come back to: the page before it still is.
    expect(await page.evaluate((key) => window.sessionStorage.getItem(key), PLAN_RETURN_PATH_KEY)).toBe("/design/rails");

    // The plan the padlock named, through the window, to the payment page.
    await openWindow(page, PRINT_TIER);
    await tick(page).check();
    const presses: string[] = [];
    page.on("request", (request) => {
      if (isServerCall(request) && (request.postData() ?? "").includes(NORMAL_VERSION)) presses.push(request.postData() ?? "");
    });
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    expect(presses).toHaveLength(1);
    // The page is the fourth thing sent; the browser's time zone follows it (Phase 30, plan 30-11).
    expect(JSON.parse(presses[0])[3], "the page sent to the server to come back to").toBe("/design/rails");
    expect(new URL(page.url()).searchParams.get(BILLING_STAND_IN_TO)).toBe("/design/rails");
    // The board was kept by the browser as the app was left, with the change not yet saved anywhere else.
    const kept = await storedOpenBoard(page);
    expect(kept).not.toBeNull();
    expect(kept!.dirty).toBe(true);

    // Paid: back on RAILS, with the note, a clean address and the board as it was left.
    await standInNowHolds(page, HOLDING[PRINT_TIER]);
    await standInPaid(page).click();
    await expect(page).toHaveURL((url) => url.pathname === "/design/rails", SERVER);
    await expect(planNote(page)).toBeVisible(SERVER);
    await expect(planNote(page)).toContainText(BILLING_COPY.onPlan(TIER_NAMES[PRINT_TIER]));
    await expect(page).toHaveURL((url) => url.pathname === "/design/rails" && url.search === "" && url.hash === "");
    await railsReady(page);
    const after = await deckProfile(page);
    await expect(after.label).toHaveText(moved);
    await expect(after.label).not.toHaveText(start);
    expect(Number(await after.slider.inputValue())).toBe(DECK_PROFILE_END);

    // And what was locked is open.
    const second = await openFullSized(page);
    await expect(second.print).toBeVisible();
    await expect(second.print.locator("[data-padlock]")).toHaveCount(0);
  });

  test("r2. backing out of the payment page from RAILS lands back on RAILS too, with the slider where it was and no note", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await builtOnce(page, HOME_PATH, PRICING_ROUTE, "/design/rails");
    await openRails(page);
    const before = await deckProfile(page);
    const start = (await before.label.textContent())!;
    const moved = await moveDeckProfile(before, start);

    // Straight to the plans page by its address this time: the page is left whole, and the tab still remembers RAILS.
    await openPricing(page);
    expect(await page.evaluate((key) => window.sessionStorage.getItem(key), PLAN_RETURN_PATH_KEY)).toBe("/design/rails");
    await openWindow(page, LOW);
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);

    await standInBack(page).click();
    await expect(page).toHaveURL((url) => url.pathname === "/design/rails" && url.search === "", SERVER);
    await railsReady(page);
    await expect((await deckProfile(page)).label).toHaveText(moved);
    await expect(planNote(page)).toHaveCount(0);
  });

  test("r3. a second tab open on the rack is drawn again for the new plan after the first tab's purchase, with no reload", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await freshPracticeRack(page);
    await practiceCounts(page, { saved: 2 });
    await builtOnce(page, RACK_STAND_IN_ROUTE, HOME_PATH, PRICING_ROUTE);

    // The other tab: the rack, counted against the free plan.
    const other = await page.context().newPage();
    await quietPage(other);
    // Told by the first tab alone: it makes no quiet check of its own on the way.
    await frontOnlyWhenTold(other);
    await other.goto(`${RACK_STAND_IN_ROUTE}?boards=2`);
    await expect(other.locator("[data-rack-board]")).toHaveCount(2, SERVER);
    await expect(rackLine(other)).toHaveText(rackLineFor("free", 2), SERVER);
    expect(rackLineFor(LOW, 2)).not.toBe(rackLineFor("free", 2));
    const otherLoads = countLoads(other);

    // This tab: the purchase.
    await openPricing(page);
    await openWindow(page, LOW);
    await tick(page).check();
    await go(page).click();
    await expect(standInPage(page)).toBeVisible(SERVER);
    await standInNowHolds(page, HOLDING[LOW]);
    // Nothing has told the other tab yet: it still reads the free plan's count.
    await expect(rackLine(other)).toHaveText(rackLineFor("free", 2));
    await standInPaid(page).click();
    await expect(planNote(page)).toContainText(BILLING_COPY.onPlan(TIER_NAMES[LOW]), SERVER);

    // The other tab, untouched by the test, now counts against the plan just bought.
    await expect(rackLine(other)).toHaveText(rackLineFor(LOW, 2), SERVER);
    await expect(other.locator("[data-rack-board]")).toHaveCount(2);
    expect(otherLoads(), "the other tab was read again, never loaded again").toBe(0);
    // The note is the buying tab's alone.
    await expect(planNote(other)).toHaveCount(0);
    await other.close();
  });

  test("r4. a tab that comes to the front after the plan changed somewhere else is drawn again, asking no more than once in thirty seconds", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await frontOnlyWhenTold(page);
    const stamps = watchStamps(page);
    await openPricing(page);
    await expect(card(page, "free").locator("[data-pricing-your-plan]")).toBeVisible();
    const loads = countLoads(page);
    expect(stamps, "a page that has only loaded has asked nothing").toHaveLength(0);

    // A tab that comes to the front with nothing changed asks once and draws nothing again.
    await heardAtTheFront(page, async () => {
      await expect.poll(() => stamps.length, { timeout: 3_000 }).toBe(1);
    });
    await expect(card(page, "free").locator("[data-pricing-your-plan]")).toBeVisible();

    // The plan is bought on another device. This tab knows nothing of it.
    await standInNowHolds(page, HOLDING[LOW]);
    await expect(card(page, "free").locator("[data-pricing-your-plan]")).toBeVisible();

    // Coming to the front again and again inside the thirty seconds asks nothing more.
    for (let again = 0; again < 5; again += 1) await comeToFront(page);
    await page.waitForTimeout(2_000);
    expect(stamps).toHaveLength(1);
    await expect(card(page, "free").locator("[data-pricing-your-plan]")).toBeVisible();

    // Once the thirty seconds are up, the next time it comes to the front it asks, and the page is drawn for the plan.
    await heardAtTheFront(
      page,
      async () => {
        await expect(card(page, LOW).locator("[data-pricing-your-plan]")).toBeVisible({ timeout: 2_500 });
      },
      PLAN_CHECK_EVERY_MS + 60_000,
    );
    await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(1);
    expect(stamps).toHaveLength(2);
    expect(stamps[1].text).not.toBe(stamps[0].text);
    // Half a second of room for the two clocks: the page's, which counts the thirty seconds, and this test's.
    expect(stamps[1].askedAt - stamps[0].askedAt, "not asked again inside the thirty seconds").toBeGreaterThanOrEqual(PLAN_CHECK_EVERY_MS - 500);
    expect(loads(), "the page was read again, never loaded again").toBe(0);
    // A quiet check never shows a note.
    await expect(planNote(page)).toHaveCount(0);
  });

  test("r5. a tab opened before the plan changed is drawn for it the first time it comes to the front", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await frontOnlyWhenTold(page);
    const stamps = watchStamps(page);
    await openPricing(page);
    await expect(card(page, "free").locator("[data-pricing-your-plan]")).toBeVisible();
    const loads = countLoads(page);

    await standInNowHolds(page, HOLDING.high);
    await heardAtTheFront(page, async () => {
      await expect(card(page, "high").locator("[data-pricing-your-plan]")).toBeVisible({ timeout: 2_500 });
    });
    await expect(page.locator("[data-pricing-your-plan]")).toHaveCount(1);
    expect(stamps).toHaveLength(1);
    expect(loads()).toBe(0);
    await expect(planNote(page)).toHaveCount(0);
  });

  test("r6. a visitor never asks: coming to the front makes no call, and neither does a shaper seen as the live site today", async ({ page }) => {
    const calls: string[] = [];
    page.on("request", (request) => {
      if (isServerCall(request)) calls.push(request.url());
    });

    await frontOnlyWhenTold(page);
    await asVisitor(page);
    await billingStandIn(page, "good-month");
    await openPricing(page);
    const settled = calls.length;
    // Told over a few seconds, so the page is certainly listening by the last of them.
    for (let again = 0; again < 4; again += 1) {
      await comeToFront(page);
      await page.waitForTimeout(800);
    }
    expect(calls.length).toBe(settled);

    await tierView(page, "live-today");
    await brandStandIn(page, "wide");
    await page.goto(HOME_PATH);
    await expect(page.locator("[data-site-footer]")).toHaveCount(1, SERVER);
    await page.waitForTimeout(1_000);
    const quiet = calls.length;
    for (let again = 0; again < 4; again += 1) {
      await comeToFront(page);
      await page.waitForTimeout(800);
    }
    expect(calls.length).toBe(quiet);
  });

  test("r6b. Stripe is slow to answer after a payment: the page goes on asking behind its note, and names the plan and opens for it by itself", async ({ page }) => {
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await freshPracticeRack(page);
    await practiceCounts(page, { saved: 2 });
    await frontOnlyWhenTold(page);
    await page.goto(`${RACK_STAND_IN_ROUTE}?boards=2&${PLAN_MARK}=${PLAN_MARK_WELCOME}`);
    await expect(planNote(page)).toContainText(BILLING_COPY.stillChecking, SERVER);
    await expect(rackLine(page)).toHaveText(rackLineFor("free", 2), SERVER);
    const loads = countLoads(page);

    // Stripe answers now. Nobody touches the page.
    await standInNowHolds(page, HOLDING[LOW]);
    await expect(planNote(page)).toContainText(BILLING_COPY.onPlan(TIER_NAMES[LOW]), SERVER);
    await expect(rackLine(page)).toHaveText(rackLineFor(LOW, 2), SERVER);
    expect(loads(), "the page was read again, never loaded again").toBe(0);
  });

  test("r6c. Stripe never answers, but its message opens the account: the page reads itself again after the last try, on whichever page the shaper has walked to, and asks no more", async ({ page }) => {
    if (PRINT_TIER === "free") throw new Error("Full-size printing is free in the tier table, so there is no padlock to start from");
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await frontOnlyWhenTold(page);
    let asked = 0;
    page.on("response", async (response) => {
      if (isServerCall(response.request()) && (await response.text().catch(() => "")).includes('"kind":"no-plan"')) asked += 1;
    });
    await page.goto(`/design/rocker?${PLAN_MARK}=${PLAN_MARK_WELCOME}`);
    await expect(planNote(page)).toContainText(BILLING_COPY.stillChecking, SERVER);
    // The development server starts a page's first round twice, so the later tries are counted from here.
    await expect.poll(() => asked).toBeGreaterThanOrEqual(5);
    await page.waitForTimeout(1_000);
    const first = asked;

    // Stripe's own message reaches the account. The note is closed, and the shaper walks on to a locked button.
    await tierView(page, PRINT_TIER);
    await page.locator("[data-plan-note-dismiss]").click();
    await goToScreen(page, "RAILS");
    await railsReady(page);
    const { print } = await openFullSized(page);
    await expect(print.locator("[data-padlock]")).toHaveCount(1);
    await expect(print.locator("[data-padlock]"), "opened by itself").toHaveCount(0, { timeout: 150_000 });
    expect(asked).toBe(first + PLAN_LATER_WAITS_MS.length);
    await page.waitForTimeout(3_000);
    expect(asked, "nothing is asked after the last try").toBe(first + PLAN_LATER_WAITS_MS.length);
    await expect(planNote(page), "a closed note stays closed").toHaveCount(0);
  });

  test("r7. sign in, then carry on: the card a visitor pressed is chosen for them once the page knows they are signed in, once only, and not at all if they closed the sign-in card", async ({
    page,
  }) => {
    const signInCard = page.getByRole("dialog", { name: PRICING_COPY.signInToChoose });
    const becomeVisitor = async () => {
      await page.context().clearCookies();
      await asVisitor(page);
    };

    // 1. A sign-in that loads the page again, as a sign-in through another site does.
    await becomeVisitor();
    await openPricing(page);
    await page.locator('[data-pricing-interval="year"]').click();
    await expect(page.locator('[data-pricing-interval="year"]')).toHaveAttribute("aria-pressed", "true");
    await choose(page, "high").click();
    await expect(signInCard).toBeVisible();
    await expect(agreement(page)).toHaveCount(0);
    // Signed in.
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await openPricing(page);
    // The same plan, paid the same way, with nothing ticked for them.
    await expect(agreement(page)).toBeVisible(SERVER);
    await expect(agreement(page)).toHaveAttribute("data-agreement", offeredLookupKey("high", "year"));
    await expect(tick(page)).not.toBeChecked();
    await expect(go(page)).toBeDisabled();
    await expect(signInCard).toHaveCount(0);
    await page.locator("[data-agreement-cancel]").click();
    await expect(agreement(page)).toHaveCount(0);
    // Once only: the page loaded again chooses nothing by itself.
    await openPricing(page);
    await page.waitForTimeout(1_500);
    await expect(agreement(page)).toHaveCount(0);

    // 2. A sign-in in the card itself: the page is read again without loading, and carries on.
    await becomeVisitor();
    await openPricing(page);
    await choose(page, LOW).click();
    await expect(signInCard).toBeVisible();
    const loads = countLoads(page);
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    // The page is read again, as it is the moment the sign-in card reports a session.
    await page.evaluate((name) => {
      const tabs = new BroadcastChannel(name);
      tabs.postMessage("read-again");
      tabs.close();
    }, PLAN_CHANNEL);
    await expect(agreement(page)).toBeVisible(SERVER);
    await expect(agreement(page)).toHaveAttribute("data-agreement", offeredLookupKey(LOW, "month"));
    await expect(signInCard).toHaveCount(0);
    expect(loads()).toBe(0);
    await page.locator("[data-agreement-cancel]").click();

    // 3. The sign-in card closed by hand: nothing is chosen for them when they sign in later.
    await becomeVisitor();
    await openPricing(page);
    await choose(page, LOW).click();
    await expect(signInCard).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(signInCard).toHaveCount(0);
    await asShaper(page, "free");
    await billingStandIn(page, "none");
    await openPricing(page);
    await page.waitForTimeout(1_500);
    await expect(agreement(page)).toHaveCount(0);
    await expect(card(page, LOW).locator("[data-pricing-line]")).toHaveCount(0);
  });
});
