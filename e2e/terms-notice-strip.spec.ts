import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { shortDayText } from "../lib/launch/calendar-day";
import { TERMS_NOTICE_COPY } from "../lib/launch/terms-notice-copy";
import { LEGAL_DOCUMENTS, TERMS_ROUTE } from "../lib/legal/documents";
import { newTermsDayOf } from "../lib/legal/fill-days";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { builtOnce, noLiveReload } from "./helpers/billing";
import { brandStandIn } from "./helpers/brand";
import { hideDevBadge } from "./helpers/dev-badge";
import { asEarlyUser } from "./helpers/early";
import { dismissStrips } from "./helpers/guide";
import { LAUNCH_DAY_AHEAD, launchDay } from "./helpers/launch-day";
import { asShaper, asVisitor } from "./helpers/plan";
import { goToScreen, screenHref } from "./helpers/screens";
import { TERMS_DAYS_AHEAD, TERMS_DAYS_OVER, termsNotice } from "./helpers/terms";
import { tierView } from "./helpers/tier";

/**
 * The notice of the new terms (Phase 32, plan 32-03; D-10), on a computer, an iPhone and an Android phone: one thin line
 * above the rack and above the drawing, until the new terms apply.
 *
 * This suite has no real session, so the line is only ever there for a test that plays it (`termsNotice` in
 * `e2e/helpers/terms.ts`). Who is handed it on the live site, and until which second, is held in
 * `lib/launch/terms-notice.test.ts`; its words are held to the founder's page in `lib/launch/words-page-32.test.ts`.
 */

/** A page's first visit is built by the development server on the way. */
const SERVER = { timeout: 90_000 };
const HOME = "/";
const RAILS = screenHref("RAILS");
const SUMMARY = screenHref("SUMMARY");

const strip = (page: Page) => page.locator("[data-terms-notice]");
const words = (page: Page) => page.locator("[data-terms-notice-words]");
const days = (page: Page) => page.locator("[data-terms-notice-day]");
const link = (page: Page) => page.locator("[data-terms-notice-link]");
const cross = (page: Page) => page.locator("[data-terms-notice-close]");
const launchStrip = (page: Page) => page.locator("[data-launch-strip]");
const earlyStrip = (page: Page) => page.locator("[data-early-user-strip]");
const drawing = (page: Page) => page.locator("[data-viewer-panel]").first();
/** What stands under the strips: the rack page's own content, or a design page's drawing. */
const under = (page: Page, path: string) => (path === HOME ? page.locator("[data-setup-content]") : drawing(page));

/** A finger's project: its controls draw 44 dots tall. */
const onPhone = () => test.info().project.name !== "desktop";
const press = (control: Locator) => (onPhone() ? control.tap() : control.click());

async function box(locator: Locator) {
  const found = await locator.boundingBox();
  if (!found) throw new Error("no box");
  return found;
}

/** The line for two days, as the app writes it. */
const sentenceFor = ({ noticeDay, newTermsDay }: { noticeDay: string; newTermsDay: string }) =>
  TERMS_NOTICE_COPY.sentence({ noticeDay: shortDayText(noticeDay), newTermsDay: shortDayText(newTermsDay) });
const SENTENCE = sentenceFor(TERMS_DAYS_AHEAD);

/** Loads a page and waits for what stands under the strips. */
async function open(page: Page, path: string): Promise<void> {
  await expect(async () => {
    await page.goto(path);
  }).toPass(SERVER);
  await expect(under(page, path)).toBeVisible(SERVER);
}

/** Loads both pages and finds no line, once each has had time to draw one. */
async function expectNoLine(page: Page, who: string, paths: readonly string[] = [HOME, RAILS]): Promise<void> {
  for (const path of paths) {
    await open(page, path);
    await page.waitForTimeout(700);
    await expect(strip(page), `${who} on ${path}`).toHaveCount(0);
  }
}

test.describe("the notice of the new terms (plan 32-03)", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(300_000);
    await dismissStrips(page);
    await hideDevBadge(page);
    await noLiveReload(page);
    await builtOnce(page, HOME, RAILS);
  });

  test("tn4. the line names both days, its link leads to the Terms, and its cross puts it away for this visit and not the next", async ({ page, context }) => {
    await termsNotice(page);
    await open(page, HOME);
    await expect(strip(page)).toHaveCount(1, SERVER);
    await expect(words(page)).toHaveText(SENTENCE);
    await expect(days(page)).toHaveText([shortDayText(TERMS_DAYS_AHEAD.noticeDay), shortDayText(TERMS_DAYS_AHEAD.newTermsDay)]);
    await expect(link(page)).toHaveText(TERMS_NOTICE_COPY.link);
    await expect(cross(page)).toHaveAccessibleName(TERMS_NOTICE_COPY.close);

    await press(link(page));
    await expect(page).toHaveURL((url) => url.pathname === TERMS_ROUTE, SERVER);
    await expect(page.locator("[data-legal-page]")).toBeVisible(SERVER);

    await open(page, RAILS);
    await expect(strip(page)).toBeVisible(SERVER);
    await press(cross(page));
    await expect(strip(page)).toHaveCount(0);
    await goToScreen(page, "FINS");
    await expect(page).toHaveURL((url) => url.pathname === screenHref("FINS"), SERVER);
    await expect(strip(page)).toHaveCount(0);
    await expectNoLine(page, "put away", [RAILS, HOME]);

    // A new tab is a new visit, and the line is back.
    const again = await context.newPage();
    await dismissStrips(again);
    await open(again, HOME);
    await expect(words(again)).toHaveText(SENTENCE, SERVER);
    await again.close();
  });

  test("tn5. it is the same line with the launch strip showing, with that one put away, and with plans on beside another strip", async ({ page }) => {
    await termsNotice(page);
    await launchDay(page, LAUNCH_DAY_AHEAD);
    await tierView(page, "live-interim");
    await brandStandIn(page, "wide");
    for (const path of [HOME, RAILS]) {
      await open(page, path);
      await expect(launchStrip(page), path).toBeVisible(SERVER);
      await expect(words(page), path).toHaveText(SENTENCE);
      // Straight after the launch strip, above the rack or the drawing, with nothing covered.
      const first = await box(launchStrip(page));
      const line = await box(strip(page));
      expect(line.y, path).toBeCloseTo(first.y + first.height, 0);
      expect((await box(under(page, path))).y, path).toBeGreaterThanOrEqual(line.y + line.height - 0.5);
      if (!onPhone()) expect(line.height, `${path}: one line on a computer`).toBeCloseTo(36, 0);
    }

    await press(page.locator("[data-launch-strip-close]"));
    await expect(launchStrip(page)).toHaveCount(0);
    for (const path of [RAILS, HOME]) {
      await open(page, path);
      await expect(words(page), path).toHaveText(SENTENCE, SERVER);
      await expect(launchStrip(page), path).toHaveCount(0);
    }

    await asEarlyUser(page, "early-last-week");
    for (const path of [HOME, RAILS]) {
      await open(page, path);
      await expect(earlyStrip(page), path).toBeVisible(SERVER);
      await expect(words(page), path).toHaveText(SENTENCE);
      await expect(launchStrip(page), path).toHaveCount(0);
    }
  });

  test("tn5b. on the day the new terms apply, and after, the line is gone", async ({ page }) => {
    await termsNotice(page, TERMS_DAYS_OVER);
    await expectNoLine(page, "with both days over");
  });

  test("tn6. it fits a small phone, a phone upright, a phone on its side and a computer, light and dark, with the launch strip above it and the drawing pinned under it", async ({ page }) => {
    const sizes = onPhone()
      ? [
          { name: "small", width: 360, height: 640 },
          { name: "upright", width: 390, height: 844 },
          { name: "sideways", width: 844, height: 340 },
        ]
      : [{ name: "computer", width: 1280, height: 800 }];
    await termsNotice(page);
    await launchDay(page, LAUNCH_DAY_AHEAD);
    await tierView(page, "live-interim");
    await brandStandIn(page, "wide");
    for (const theme of ["daylight", "slate"] as const) {
      await page.addInitScript(([key, value]) => window.localStorage.setItem(key, value), [THEME_STORAGE_KEY, theme] as const);
      for (const size of sizes) {
        await page.setViewportSize(size);
        const oneLine = size.width > size.height;
        for (const path of [RAILS, HOME]) {
          const at = `${path} in ${theme}, ${size.name}`;
          await open(page, path);
          await expect(strip(page), at).toBeVisible(SERVER);
          await expect(launchStrip(page), at).toBeVisible();

          for (const piece of [strip(page), strip(page).locator("p"), link(page), cross(page)]) {
            const where = await box(piece);
            expect(where.x, at).toBeGreaterThanOrEqual(0);
            expect(where.x + where.width, at).toBeLessThanOrEqual(size.width + 0.5);
            expect(await piece.evaluate((el) => el.scrollWidth - el.clientWidth), at).toBeLessThanOrEqual(1);
          }
          expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), at).toBeLessThanOrEqual(0);

          // One line on its side and on a computer, two upright, whatever the days; and no day is split across the two.
          const over = await box(strip(page));
          const tallest = oneLine ? 37 : 57;
          expect(over.height, at).toBeLessThanOrEqual(tallest);
          for (const day of await days(page).all()) expect((await box(day)).height, `${at}: a day on one line`).toBeLessThanOrEqual(21);
          const widest = await days(page).evaluateAll((all) => {
            const own = all.map((el) => el.textContent);
            for (const el of all) el.textContent = "Sep 28, 2028";
            const { height } = all[0].closest("[data-terms-notice]")!.getBoundingClientRect();
            all.forEach((el, i) => (el.textContent = own[i]));
            return height;
          });
          expect(widest, `${at}: with the widest days`).toBeLessThanOrEqual(tallest);

          if (onPhone()) {
            for (const control of [link(page), cross(page)]) {
              const where = await box(control);
              expect(where.height, at).toBeGreaterThanOrEqual(44);
              expect(where.width, at).toBeGreaterThanOrEqual(44);
            }
          }

          if (path === RAILS) {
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
              expect((await box(strip(page))).y, `${at}: and so does the line`).toBeCloseTo(over.y, 0);
            }
          }
        }
      }
    }
  });

  test("tn7. it is never on paper", async ({ page }) => {
    await termsNotice(page);
    for (const path of [SUMMARY, HOME]) {
      await expect(async () => {
        await page.goto(path);
      }).toPass(SERVER);
      await expect(strip(page), path).toBeVisible(SERVER);
      await expect(strip(page), path).toHaveAttribute("data-print-hide");
      await page.emulateMedia({ media: "print" });
      await expect(strip(page), path).toBeHidden();
      await page.emulateMedia({ media: null });
    }
  });

  // It runs the half this checkout's Terms page is in, and its name says which.
  const filled = newTermsDayOf(readFileSync(join(process.cwd(), LEGAL_DOCUMENTS.terms.file), "utf8")) !== null;
  test(`tn8. no other spec meets it: with no cookie there is no line for a visitor or a stand-in shaper. This half: the Terms page ${filled ? "carries its two days" : "is the older one"}`, async ({ page }) => {
    await asVisitor(page);
    await expectNoLine(page, "a visitor");
    await asShaper(page, "low");
    await expectNoLine(page, "a stand-in shaper with plans on");
    await tierView(page, "live-interim");
    await expectNoLine(page, "a stand-in shaper before plans");
  });
});
