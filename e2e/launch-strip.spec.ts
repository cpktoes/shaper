import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { TIER_NAMES } from "../lib/entitlements/tier-table";
import { addDays, shortDayText } from "../lib/launch/calendar-day";
import { LAUNCH_COPY } from "../lib/launch/launch-copy";
import { launchNoticeAt, type LaunchNotice } from "../lib/launch/launch-day";
import { LAUNCH_NOTE_CLOSED_KEY } from "../lib/launch/strip-dismissal";
import { LEGAL_DOCUMENTS, TERMS_ROUTE } from "../lib/legal/documents";
import { newPolicyDayOf, newTermsDayOf } from "../lib/legal/fill-days";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { PRICING_ROUTE } from "../lib/pricing/pricing-route";
import { PRIVACY_ROUTE } from "../lib/privacy/copy";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { builtOnce, noLiveReload } from "./helpers/billing";
import { brandStandIn } from "./helpers/brand";
import { standInClerk } from "./helpers/clerk";
import { hideDevBadge } from "./helpers/dev-badge";
import { dismissStrips } from "./helpers/guide";
import { LAUNCH_DAY_AHEAD, LAUNCH_DAY_PAST, launchDay } from "./helpers/launch-day";
import { asShaper, asVisitor } from "./helpers/plan";
import { goToScreen, screenHref } from "./helpers/screens";
import { tierView } from "./helpers/tier";

/**
 * The note on the site until launch day (Phase 31, plan 31-07; D-05, D-06, D-12), on a computer, an iPhone and an Android
 * phone: the strip on the home page and the design pages, and the window its button opens.
 *
 * The suite's server has no launch day and plans off, so a case that needs a day plays it for its own browser
 * (`e2e/helpers/launch-day.ts`). Every day and every word is worked out by the app's own files and never typed here: the
 * words are held to the founder's page in `lib/launch/launch-copy.test.ts`.
 */

/** A page's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
const HOME = "/";
const RAILS = screenHref("RAILS");
const TEMPLATE = screenHref("TEMPLATE");
const STRIP = LAUNCH_COPY.strip;
const WINDOW = LAUNCH_COPY.window;
/** Any day written the way the app writes one, or with its month in full. */
const WRITTEN_DAY = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2}, \d{4}\b/;

const strip = (page: Page) => page.locator("[data-launch-strip]");
const words = (page: Page) => page.locator("[data-launch-strip-words]");
const changes = (page: Page) => page.locator("[data-launch-strip-changes]");
const cross = (page: Page) => page.locator("[data-launch-strip-close]");
const seePlans = (page: Page) => page.locator("[data-launch-strip-plans]");
const note = (page: Page) => page.locator("[data-launch-window]");
const lines = (page: Page) => note(page).locator("[data-launch-window-line]");
const links = (page: Page) => note(page).getByRole("link");
const closeNote = (page: Page) => note(page).locator("[data-launch-window-close]");
const signInBanner = (page: Page) => page.locator("[data-print-hide]").filter({ has: page.getByRole("button", { name: "Dismiss", exact: true }) });
/** The rack page's own scroller content, and a design page's drawing. */
const rackPage = (page: Page) => page.locator("[data-setup-content]");
const drawing = (page: Page) => page.locator("[data-viewer-panel]").first();
const under = (page: Page, path: string) => (path === HOME ? rackPage(page) : drawing(page));

/** A finger's project: its controls draw 44 dots tall. */
const onPhone = () => test.info().project.name !== "desktop";
const press = (control: Locator) => (onPhone() ? control.tap() : control.click());

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("no box");
  return found;
}

/** What the server may say for a launch day right now, with plans not on: the app's own rule, asked as the server asks it. */
const noticeFor = (day: string): LaunchNotice => launchNoticeAt(day, false, new Date());

/** The line about the new terms, by the live terms page as it stands: null while that page is today's. */
function newTermsLine(): string | null {
  const day = newTermsDayOf(readFileSync(join(process.cwd(), LEGAL_DOCUMENTS.terms.file), "utf8"));
  return WINDOW.newTerms(day === null ? null : shortDayText(day));
}

/** The line about the new privacy policy, by the live privacy page as it stands: null while that page is today's. */
function newPrivacyLine(): string | null {
  const day = newPolicyDayOf(readFileSync(join(process.cwd(), LEGAL_DOCUMENTS.privacy.file), "utf8"));
  return WINDOW.newPrivacy(day === null ? null : shortDayText(day));
}

/** Every line the window holds for a launch day, in order. */
function windowLines(day: string): string[] {
  const notice = noticeFor(day);
  return [
    WINDOW.freeMonth(notice, TIER_NAMES),
    WINDOW.needsHigh(notice, TIER_NAMES),
    WINDOW.needsLow(notice, TIER_NAMES),
    WINDOW.halfPrice(notice),
    newTermsLine(),
    newPrivacyLine(),
    WINDOW.email,
  ].filter((line) => line !== null);
}

/** A signed-in shaper before plans are on: the live site's own state (interim), or with the switch off. */
async function asShaperBeforePlans(page: Page, view: "live-interim" | "live-today" = "live-interim"): Promise<void> {
  await tierView(page, view);
  await brandStandIn(page, "wide");
}

/** Loads a page and waits for what stands under the strip. */
async function open(page: Page, path: string): Promise<void> {
  await expect(async () => {
    await page.goto(path);
  }).toPass(SERVER);
  await expect(under(page, path)).toBeVisible(SERVER);
}

/** Loads both pages and finds no strip, once each has had time to draw one. */
async function expectNoStrip(page: Page, who: string, paths: readonly string[] = [HOME, RAILS]): Promise<void> {
  for (const path of paths) {
    await open(page, path);
    await page.waitForTimeout(700);
    await expect(strip(page), `${who} on ${path}`).toHaveCount(0);
    await expect(note(page), `${who} on ${path}`).toHaveCount(0);
  }
}

/** Presses What Changes and waits for the window to stand still. */
async function openNote(page: Page): Promise<void> {
  await press(changes(page));
  await expect(note(page)).toBeVisible();
  await note(page).evaluate(async (el) => {
    await Promise.all(el.getAnimations({ subtree: true }).map((animation) => animation.finished.catch(() => undefined)));
  });
}

/** A picture for the founder's look: nothing unless `LOOK_SHOTS` names a folder. */
async function look(page: Page, name: string): Promise<void> {
  const folder = process.env.LOOK_SHOTS;
  if (!folder) return;
  mkdirSync(folder, { recursive: true });
  await page.screenshot({ path: join(folder, `${name}-${test.info().project.name}.png`), animations: "disabled" });
}

test.describe("the note on the site until launch day (plan 31-07)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(300_000);
    await hideDevBadge(page);
    await noLiveReload(page);
    await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
    await builtOnce(page, HOME, RAILS);
  });

  test("ls1. with no launch day there is no strip, signed in or not; and a mistyped day is no day", async ({ page }) => {
    await dismissStrips(page);
    await expectNoStrip(page, "a visitor");
    await launchDay(page, "2098-6-15");
    await expectNoStrip(page, "a visitor, with a mistyped day");
    await page.context().clearCookies();
    for (const view of ["live-interim", "live-today"] as const) {
      await asShaperBeforePlans(page, view);
      await expectNoStrip(page, `a shaper at ${view}`);
    }
  });

  test("ls2. a launch day ahead, a signed-in shaper: the strip on the home page and a design page, and the window with its lines, its links and Close", async ({ page }) => {
    await dismissStrips(page);
    await launchDay(page, LAUNCH_DAY_AHEAD);
    const notice = noticeFor(LAUNCH_DAY_AHEAD);
    for (const view of ["live-today", "live-interim"] as const) {
      await asShaperBeforePlans(page, view);
      for (const path of [HOME, RAILS]) {
        const at = `${path} at ${view}`;
        await open(page, path);
        await expect(strip(page), at).toHaveCount(1, SERVER);
        await expect(strip(page), at).toHaveAttribute("data-launch-strip", "shaper");
        await expect(words(page), at).toHaveText(STRIP.shaper(notice)!);
        await expect(changes(page), at).toHaveText(STRIP.button);
        await expect(cross(page), at).toHaveAccessibleName(STRIP.close);
        await expect(seePlans(page), at).toHaveCount(0);
        // In the page's own flow, above the rack or the drawing, with nothing covered.
        const over = await box(strip(page));
        expect((await box(under(page, path))).y, at).toBeGreaterThanOrEqual(over.y + over.height - 0.5);
        if (!onPhone()) expect(over.height, `${at}: one line on a computer`).toBeCloseTo(36, 0);
      }
    }

    for (const path of [HOME, RAILS]) {
      await open(page, path);
      await expect(note(page)).toHaveCount(0);
      await openNote(page);
      await expect(page.getByRole("dialog", { name: WINDOW.title(notice)! })).toBeVisible();
      await expect(note(page).getByRole("heading")).toHaveText(WINDOW.title(notice)!);
      await expect(lines(page)).toHaveText(windowLines(LAUNCH_DAY_AHEAD));
      await expect(links(page)).toHaveText([WINDOW.links.pricing, WINDOW.links.terms, WINDOW.links.privacy]);
      expect(await links(page).evaluateAll((all) => all.map((link) => link.getAttribute("href")))).toEqual([PRICING_ROUTE, TERMS_ROUTE, PRIVACY_ROUTE]);
      await expect(closeNote(page)).toHaveText(WINDOW.close);
      await look(page, `launch-window-${path === HOME ? "home" : "rails"}`);

      await press(closeNote(page));
      await expect(note(page)).toHaveCount(0);
      await expect(changes(page)).toBeFocused();
      await expect(strip(page)).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(path);
    }

    // Opened from the keyboard it takes the focus, and Escape gives it back.
    await changes(page).press("Enter");
    await expect(note(page)).toBeVisible();
    await expect(note(page).getByRole("heading")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(note(page)).toHaveCount(0);
    await expect(changes(page)).toBeFocused();

    // Pressed twice in a hurry it opens once and stays open.
    await changes(page).dblclick();
    await page.waitForTimeout(400);
    await expect(note(page)).toBeVisible();

    // Compare the Plans leads to the pricing page to be read, and the window closes as it leaves.
    await press(links(page).first());
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE, SERVER);
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
    await expect(page.locator("[data-pricing-notice]")).toHaveText(LAUNCH_COPY.pricing.starts(notice)!);
    await expect(note(page)).toHaveCount(0);
  });

  test("ls2b. walked from page to page the strip stays, and the terms and the privacy page open from the window", async ({ page }) => {
    await dismissStrips(page);
    await launchDay(page, LAUNCH_DAY_AHEAD);
    await asShaperBeforePlans(page);
    await open(page, RAILS);
    await expect(strip(page)).toBeVisible(SERVER);
    await goToScreen(page, "FINS");
    await expect(page).toHaveURL((url) => url.pathname === screenHref("FINS"), SERVER);
    await expect(strip(page)).toBeVisible();
    for (const [at, route] of [[1, TERMS_ROUTE], [2, PRIVACY_ROUTE]] as const) {
      await open(page, HOME);
      await expect(strip(page)).toBeVisible(SERVER);
      await openNote(page);
      await press(links(page).nth(at));
      await expect(page).toHaveURL((url) => url.pathname === route, SERVER);
      await expect(page.locator("[data-legal-page]")).toBeVisible(SERVER);
      await expect(note(page)).toHaveCount(0);
    }
  });

  // It runs the half this checkout's two pages are in, and its name says which. The other half is held by
  // `lib/launch/new-terms-day.test.ts` and `new-privacy-day.test.ts` until the pages are filled in on go-live day.
  const ls3Half = newTermsLine() === null ? "the terms page carries no new-terms day, so the window has no line about it" : "the terms page carries its new-terms day, so the window has a line that names it";
  const ls3Privacy = newPrivacyLine() === null ? "the privacy page names no new policy, so there is no line about that either" : "the privacy page names its new policy's day, so a line about that stands straight after it";
  test(`ls3. the line about the new terms follows the terms page, and the line about the new privacy policy the privacy page. This half: ${ls3Half}; ${ls3Privacy}`, async ({ page }) => {
    await dismissStrips(page);
    await launchDay(page, LAUNCH_DAY_AHEAD);
    await asShaperBeforePlans(page);
    await open(page, HOME);
    await expect(strip(page)).toBeVisible(SERVER);
    await openNote(page);
    const line = newTermsLine();
    test.info().annotations.push({ type: "terms page", description: line === null ? "today's: no line" : "carries its new-terms day" });
    console.log(`ls3: the terms page ${line === null ? "is today's, so the window has no line about the new terms" : `carries its day, so the window says: ${line}`}`);
    const policy = newPrivacyLine();
    const said = await lines(page).allTextContents();
    // Both pages go live together: `lib/legal/drafts.test.ts` fails on one without the other.
    expect(policy === null).toBe(line === null);
    expect(said).toHaveLength(line === null ? 5 : 7);
    if (line === null) {
      // The line's own fixed words are nowhere on the page.
      const [before] = WINDOW.newTerms(LAUNCH_DAY_AHEAD)!.split(LAUNCH_DAY_AHEAD);
      await expect(page.getByText(before.trim())).toHaveCount(0);
      const [policyBefore] = WINDOW.newPrivacy(LAUNCH_DAY_AHEAD)!.split(LAUNCH_DAY_AHEAD);
      await expect(page.getByText(policyBefore.trim())).toHaveCount(0);
    } else {
      expect(said[4]).toBe(line);
      expect(line).toMatch(WRITTEN_DAY);
      expect(said[5]).toBe(policy);
      expect(policy).toMatch(WRITTEN_DAY);
    }
    expect(said[3]).toBe(WINDOW.halfPrice(noticeFor(LAUNCH_DAY_AHEAD)));
    expect(said.at(-1)).toBe(WINDOW.email);
    await look(page, "launch-window-terms");
  });

  test("ls4. put away with its cross: gone after a reload, on another design page and on a new visit; a different launch day brings it back", async ({ page, context }) => {
    await dismissStrips(page);
    await launchDay(page, LAUNCH_DAY_AHEAD);
    await asShaperBeforePlans(page);
    await open(page, RAILS);
    await expect(strip(page)).toBeVisible(SERVER);
    await press(cross(page));
    await expect(strip(page)).toHaveCount(0);
    await goToScreen(page, "FINS");
    await expect(page).toHaveURL((url) => url.pathname === screenHref("FINS"), SERVER);
    await expect(strip(page)).toHaveCount(0);
    await expectNoStrip(page, "put away", [RAILS, HOME, TEMPLATE]);

    // A new tab is a new visit, and the note is still put away: this mark lasts.
    const again = await context.newPage();
    await dismissStrips(again);
    await expectNoStrip(again, "put away, on a new visit", [HOME]);
    await again.close();

    const moved = addDays(LAUNCH_DAY_AHEAD, 7);
    await launchDay(page, moved);
    await open(page, RAILS);
    await expect(words(page)).toHaveText(STRIP.shaper(noticeFor(moved))!, SERVER);
  });

  test("ls4b. with the browser's storage blocked the strip still shows, its cross still works for the page, and nothing breaks", async ({ page }) => {
    const REFUSED = "this browser keeps nothing for the note";
    const errors: string[] = [];
    // Only the refusal itself: WebKit also reports the sign-in service's own calls as errors under this suite's fake keys.
    page.on("pageerror", (error) => {
      if (error.message.includes(REFUSED)) errors.push(error.message);
    });
    await dismissStrips(page);
    await page.addInitScript(
      ([key, refused]) => {
        const { getItem, setItem } = Storage.prototype;
        const asked = { read: 0, written: 0 };
        (window as unknown as { asked: typeof asked }).asked = asked;
        Storage.prototype.getItem = function (name) {
          if (name !== key) return getItem.call(this, name);
          asked.read += 1;
          throw new DOMException(refused, "SecurityError");
        };
        Storage.prototype.setItem = function (name, value) {
          if (name !== key) return setItem.call(this, name, value);
          asked.written += 1;
          throw new DOMException(refused, "SecurityError");
        };
      },
      [LAUNCH_NOTE_CLOSED_KEY, REFUSED] as const,
    );
    await launchDay(page, LAUNCH_DAY_AHEAD);
    await asShaperBeforePlans(page);
    await open(page, RAILS);
    await expect(strip(page)).toBeVisible(SERVER);
    await press(cross(page));
    await expect(strip(page)).toHaveCount(0);
    // The browser was asked, and refused, both times.
    const asked = await page.evaluate(() => (window as unknown as { asked: { read: number; written: number } }).asked);
    expect(asked.read).toBeGreaterThan(0);
    expect(asked.written).toBe(1);
    expect(errors).toEqual([]);
  });

  test("ls5. a launch day ahead, a visitor: one line on the home page with a link to the plans; on a design page no launch strip, and the sign-in banner as ever", async ({ page }) => {
    // Clerk has loaded and nobody is signed in, or the banner would not draw at all under this suite's fake keys.
    await standInClerk(page, { signedIn: false });
    await open(page, RAILS);
    await expect(signInBanner(page)).toHaveCount(1, SERVER);
    const asEver = await signInBanner(page).innerText();

    await launchDay(page, LAUNCH_DAY_AHEAD);
    await open(page, RAILS);
    await expect(signInBanner(page)).toHaveCount(1, SERVER);
    expect(await signInBanner(page).innerText()).toBe(asEver);
    await expect(strip(page)).toHaveCount(0);

    await open(page, HOME);
    await expect(strip(page)).toHaveCount(1, SERVER);
    await expect(strip(page)).toHaveAttribute("data-launch-strip", "visitor");
    await expect(words(page)).toHaveText(STRIP.visitor(noticeFor(LAUNCH_DAY_AHEAD))!);
    await expect(changes(page)).toHaveCount(0);
    await expect(cross(page)).toHaveCount(0);
    await expect(seePlans(page)).toHaveText(STRIP.visitorLink);
    await expect(seePlans(page)).toHaveAttribute("href", PRICING_ROUTE);
    const over = await box(strip(page));
    expect((await box(rackPage(page))).y).toBeGreaterThanOrEqual(over.y + over.height - 0.5);
    await look(page, "launch-strip-visitor");
    await press(seePlans(page));
    await expect(page).toHaveURL((url) => url.pathname === PRICING_ROUTE, SERVER);
    await expect(page.locator("[data-pricing-page]")).toBeVisible(SERVER);
  });

  test("ls6. a launch day that has passed with plans still not on: every line says soon, and no launch date stands anywhere", async ({ page }) => {
    await dismissStrips(page);
    await launchDay(page, LAUNCH_DAY_PAST);
    const notice = noticeFor(LAUNCH_DAY_PAST);
    await open(page, HOME);
    await expect(words(page)).toHaveText(STRIP.visitor(notice)!, SERVER);
    expect(await strip(page).innerText()).not.toMatch(WRITTEN_DAY);

    await asShaperBeforePlans(page);
    for (const path of [HOME, RAILS]) {
      await open(page, path);
      await expect(words(page)).toHaveText(STRIP.shaper(notice)!, SERVER);
      await expect(page.locator("[data-launch-strip-day]")).toHaveCount(0);
      expect(await strip(page).innerText()).not.toMatch(WRITTEN_DAY);
      await openNote(page);
      await expect(note(page).getByRole("heading")).toHaveText(WINDOW.title(notice)!);
      await expect(lines(page)).toHaveText(windowLines(LAUNCH_DAY_PAST));
      // The day the new terms apply and the new privacy policy's are those pages' own and may stand; no other day does.
      const said = (await note(page).innerText()).replace(newTermsLine() ?? "\u0000", "").replace(newPrivacyLine() ?? "\u0000", "");
      expect(said).not.toMatch(WRITTEN_DAY);
      await look(page, `launch-window-soon-${path === HOME ? "home" : "rails"}`);
      await press(closeNote(page));
      await expect(note(page)).toHaveCount(0);
    }
  });

  test("ls7. with plans on there is no launch strip for anyone, whatever the launch day still says", async ({ page }) => {
    await dismissStrips(page);
    for (const day of [LAUNCH_DAY_AHEAD, LAUNCH_DAY_PAST]) {
      await launchDay(page, day);
      await asVisitor(page);
      await expectNoStrip(page, `a visitor, ${day}`);
      for (const tier of ["free", "low", "high"] as const) {
        await asShaper(page, tier);
        await expectNoStrip(page, `a shaper on ${tier}, ${day}`);
      }
      await page.context().clearCookies();
    }
  });

  test("ls8. it fits a small phone, a phone upright, a phone on its side and a computer, in a light theme and a dark one, with the drawing pinned under it and the window whole on the screen", async ({ page }) => {
    await dismissStrips(page);
    const sizes = onPhone()
      ? [
          { name: "small", width: 360, height: 640 },
          { name: "upright", width: 390, height: 844 },
          { name: "sideways", width: 844, height: 340 },
        ]
      : [{ name: "computer", width: 1280, height: 800 }];
    await launchDay(page, LAUNCH_DAY_AHEAD);
    for (const theme of ["daylight", "slate"] as const) {
      await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);
      for (const size of sizes) {
        await page.setViewportSize(size);
        const oneLine = size.width > size.height;
        for (const who of ["shaper", "visitor"] as const) {
          await page.context().clearCookies();
          await launchDay(page, LAUNCH_DAY_AHEAD);
          if (who === "shaper") await asShaperBeforePlans(page);
          for (const path of who === "shaper" ? [RAILS, HOME] : [HOME]) {
            const at = `${who}, ${path} in ${theme}, ${size.name}`;
            await open(page, path);
            await expect(page.locator("html"), at).toHaveClass(new RegExp(`(^| )theme-${theme}( |$)`));
            await expect(strip(page), at).toBeVisible(SERVER);
            await look(page, `launch-strip-${who}-${path === HOME ? "home" : "rails"}-${theme}-${size.name}`);

            // Whole on the screen, with every word and nothing pushed out of the side.
            const controls = who === "shaper" ? [changes(page), cross(page)] : [seePlans(page)];
            for (const piece of [strip(page), strip(page).locator("p"), ...controls]) {
              const where = await box(piece);
              expect(where.x, at).toBeGreaterThanOrEqual(0);
              expect(where.x + where.width, at).toBeLessThanOrEqual(size.width + 0.5);
              expect(await piece.evaluate((el) => el.scrollWidth - el.clientWidth), at).toBeLessThanOrEqual(1);
            }
            expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), at).toBeLessThanOrEqual(0);

            // The failed-card strip's height: one line on its side and on a computer, two upright; the day is never split.
            const over = await box(strip(page));
            const tallest = oneLine ? 37 : 57;
            expect(over.height, at).toBeLessThanOrEqual(tallest);
            expect((await box(page.locator("[data-launch-strip-day]"))).height, `${at}: the day on one line`).toBeLessThanOrEqual(21);
            // The widest days, and the words for a day that has passed, take no more room than that.
            for (const day of ["2028-09-28", "2028-11-30", "2028-12-30", LAUNCH_DAY_PAST]) {
              const notice = noticeFor(day);
              const sentence = STRIP[who](notice)!;
              const written = notice.kind === "dated" ? notice.dates.launchDay : null;
              const tall = await words(page).evaluate(
                (el, [text, nowrap]) => {
                  const own = [...el.childNodes];
                  const copy = document.createElement("span");
                  if (nowrap === null) copy.textContent = text;
                  else copy.innerHTML = text!.replace(nowrap, `<span style="white-space:nowrap">${nowrap}</span>`);
                  el.replaceChildren(copy);
                  const { height } = el.closest("[data-launch-strip]")!.getBoundingClientRect();
                  el.replaceChildren(...own);
                  return height;
                },
                [sentence, written] as const,
              );
              expect(tall, `${at}: ${sentence}`).toBeLessThanOrEqual(tallest);
            }

            if (onPhone()) {
              for (const control of controls) {
                const where = await box(control);
                expect(where.height, at).toBeGreaterThanOrEqual(44);
                expect(where.width, at).toBeGreaterThanOrEqual(44);
              }
            }

            if (path === RAILS) {
              // The drawing starts under the strip, well inside the screen, and stays pinned above the controls.
              const drawn = await box(drawing(page));
              expect(drawn.y, at).toBeGreaterThanOrEqual(over.y + over.height);
              expect(size.height - drawn.y, `${at}: dots of drawing on the screen`).toBeGreaterThanOrEqual(150);
              if (onPhone() && !oneLine) {
                const settings = page.locator("[data-design-controls-scroll]").first();
                expect((await box(settings)).y, `${at}: the controls under the drawing`).toBeGreaterThanOrEqual(drawn.y + drawn.height - 0.5);
                const moved = await settings.evaluate((el) => {
                  el.scrollTop = el.scrollHeight;
                  return el.scrollTop;
                });
                expect(moved, `${at}: the controls scroll`).toBeGreaterThan(0);
                expect((await box(drawing(page))).y, `${at}: the drawing stays where it is`).toBeCloseTo(drawn.y, 0);
                expect((await box(strip(page))).y, `${at}: and so does the strip`).toBeCloseTo(over.y, 0);
                expect(await page.evaluate(() => window.scrollY), at).toBe(0);
              }
            }

            if (who === "shaper") {
              // The window is whole on the screen, opens at its top, and everything in it can be reached.
              await openNote(page);
              await look(page, `launch-window-${path === HOME ? "home" : "rails"}-${theme}-${size.name}`);
              const frame = await box(note(page));
              expect(frame.x, at).toBeGreaterThanOrEqual(0);
              expect(frame.x + frame.width, at).toBeLessThanOrEqual(size.width);
              expect(frame.y, at).toBeGreaterThanOrEqual(0);
              expect(frame.y + frame.height, at).toBeLessThanOrEqual(size.height);
              const read = await note(page).evaluate((el) => ({ side: el.scrollWidth - el.clientWidth, down: el.scrollHeight - el.clientHeight, top: el.scrollTop, how: getComputedStyle(el).overflowY }));
              expect(read.side, at).toBeLessThanOrEqual(0);
              expect(read.top, `${at}: it opens at its top`).toBe(0);
              expect(read.how, at).toBe("auto");
              if (size.name === "sideways") expect(read.down, `${at}: taller than the screen, so it scrolls inside itself`).toBeGreaterThan(0);
              for (const piece of [note(page).getByRole("heading"), lines(page).last(), links(page).last(), closeNote(page)]) {
                await piece.scrollIntoViewIfNeeded();
                const where = await box(piece);
                expect(where.y, at).toBeGreaterThanOrEqual(frame.y - 0.5);
                expect(where.y + where.height, at).toBeLessThanOrEqual(frame.y + frame.height + 0.5);
              }
              if (onPhone()) for (const control of [links(page).first(), links(page).last(), closeNote(page)]) expect((await box(control)).height, at).toBeGreaterThanOrEqual(44);
              await press(closeNote(page));
              await expect(note(page)).toHaveCount(0);
            }
          }
        }
      }
    }
  });

  test("ls8b. on an iPhone upright with Safari's bars showing, the whole window fits without scrolling with all seven of its lines, Close included, and every link and Close is a finger tall", async ({ page }) => {
    test.skip(!onPhone(), "a phone's own size");
    const size = { width: 390, height: 664 };
    await page.setViewportSize(size);
    await dismissStrips(page);
    // The founder's example day, January 12, in a year no run reaches.
    await launchDay(page, "2098-01-12");
    await asShaperBeforePlans(page);
    for (const path of [HOME, RAILS]) {
      await open(page, path);
      await expect(strip(page)).toBeVisible(SERVER);
      await openNote(page);
      // The lines about the new terms and the new privacy policy are drawn only once those two pages carry their days. Until
      // then each is put in here, in its place before the last line: the window's own words with an example day, in a copy
      // of one of its own lines, so it wraps and stands as the real one does and the height measured is the real height.
      const both = [newTermsLine() ?? WINDOW.newTerms(shortDayText("2098-01-17")), newPrivacyLine() ?? WINDOW.newPrivacy(shortDayText("2098-01-02"))].filter((line) => line !== null);
      await lines(page).last().evaluate((last, wanted) => {
        const drawn = [...last.parentElement!.children].map((one) => one.textContent);
        for (const text of wanted.filter((one) => !drawn.includes(one))) {
          const copy = last.cloneNode() as HTMLElement;
          copy.textContent = text;
          last.before(copy);
        }
      }, both);
      await expect(lines(page)).toHaveText([...windowLines("2098-01-12").slice(0, 4), ...both, WINDOW.email]);
      await look(page, `launch-window-fits-${path === HOME ? "home" : "rails"}`);
      const { scrollHeight, clientHeight } = await note(page).evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }));
      expect(scrollHeight, `${path}: nothing to scroll to`).toBeLessThanOrEqual(clientHeight);
      const frame = await box(note(page));
      expect(frame.y, path).toBeGreaterThanOrEqual(0);
      expect(frame.y + frame.height, path).toBeLessThanOrEqual(size.height);
      const close = await box(closeNote(page));
      expect(close.y + close.height, `${path}: Close is whole`).toBeLessThanOrEqual(frame.y + frame.height);
      await expect(links(page)).toHaveCount(3);
      for (const control of [...(await links(page).all()), closeNote(page)]) expect((await box(control)).height, path).toBeGreaterThanOrEqual(44);
    }
  });

  test("ls9. neither the strip nor its window is ever on paper", async ({ page }) => {
    await dismissStrips(page);
    await launchDay(page, LAUNCH_DAY_AHEAD);
    await open(page, HOME);
    await expect(strip(page)).toHaveAttribute("data-print-hide", "true", SERVER);
    await page.emulateMedia({ media: "print" });
    await expect(strip(page)).toBeHidden();
    await page.emulateMedia({ media: null });

    await asShaperBeforePlans(page);
    for (const path of [RAILS, screenHref("SUMMARY")]) {
      await expect(async () => {
        await page.goto(path);
      }).toPass(SERVER);
      await expect(strip(page), path).toBeVisible(SERVER);
      await expect(strip(page), path).toHaveAttribute("data-print-hide");
      await openNote(page);
      await expect(note(page), path).toHaveAttribute("data-print-hide");
      await page.emulateMedia({ media: "print" });
      await expect(strip(page), path).toBeHidden();
      await expect(note(page), path).toBeHidden();
      await page.emulateMedia({ media: null });
      await expect(note(page), path).toBeVisible();
    }
  });
});
