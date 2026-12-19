import { expect, test, type Page } from "@playwright/test";
import { BANNER_DISMISSAL_KEY } from "../../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../../lib/models/toolbar-tip";
import { madeUpBoardPhoto, openPhotoMenu, photoRegistration, tracePhoto } from "../helpers/photo";

/**
 * Production-build proof of the photo guide (Phase 23, 23-05, T-23-13). This lives under e2e/prod/ and runs against a real
 * production build (`next start`) through playwright.prod.config.ts, never the dev server: there React's StrictMode runs
 * every effect twice, so a picture's address let go in the wrong effect could work on the dev server and break here, or
 * the other way round. So the whole path runs once, as a shaper would: upload through the Camera's menu, the two picks,
 * Done, the picture on its tips; a hop to ROCKER and back with the same picture; the chip's eye hiding and showing it;
 * and Remove Photo, after which the picture's old address no longer answers. One browser, the desktop size. The picture
 * is a made-up board drawn in the page; signed out.
 */

const ONE_DOT = 1;

async function dismissStrips(page: Page) {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
}

async function expectRegistered(page: Page) {
  let last = { nose: Number.NaN, tail: Number.NaN };
  await expect
    .poll(async () => {
      last = await photoRegistration(page);
      return Math.max(last.nose, last.tail);
    })
    .toBeLessThan(ONE_DOT);
  return last;
}

test("the photo guide on a production build: trace, a hop to ROCKER and back, the eye, and Remove", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "one browser, the desktop size");
  await dismissStrips(page);
  await page.goto("/design/outline");
  await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
  await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();

  // Upload through the Camera's menu, pick the nose then the tail, Done.
  const photo = await madeUpBoardPhoto(page, { turnDegrees: 20 });
  await tracePhoto(page, photo);
  const traced = await expectRegistered(page);
  testInfo.annotations.push({ type: "registration", description: JSON.stringify(traced) });
  const image = page.locator("[data-photo-image]");
  const url = (await image.getAttribute("href")) ?? "";
  expect(url.startsWith("blob:")).toBe(true);
  await page.evaluate(() => ((window as unknown as { __photoProd: number }).__photoProd = 1));

  // ROCKER and back by the page's own links: the same picture, still on its tips, and no reload.
  const nav = page.locator("nav:not([aria-label])");
  await nav.getByRole("link", { name: "ROCKER", exact: true }).click();
  await page.waitForURL("**/design/rocker");
  await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
  await nav.getByRole("link", { name: "TEMPLATE", exact: true }).click();
  await page.waitForURL("**/design/outline");
  await expect(page.locator("[data-photo-layer]")).toHaveCount(1);
  await expect(image).toHaveAttribute("href", url);
  expect(await page.evaluate(() => (window as unknown as { __photoProd?: number }).__photoProd)).toBe(1);
  const back = await expectRegistered(page);
  testInfo.annotations.push({ type: "registration after ROCKER and back", description: JSON.stringify(back) });

  // The chip's eye hides it and shows it again.
  const eye = page.locator("[data-photo-chip-eye]");
  await eye.click();
  await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
  await expect(page.locator("[data-photo-chip]")).toBeVisible();
  await eye.click();
  await expect(page.locator("[data-photo-layer]")).toHaveCount(1);
  await expect(image).toHaveAttribute("href", url);

  // Remove Photo takes it away and lets its address go.
  await openPhotoMenu(page);
  await page.locator('[data-photo-row="remove"]').click();
  await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
  await expect(page.locator("[data-photo-chip]")).toHaveCount(0);
  const fetched = await page.evaluate(async (href) => {
    try {
      await fetch(href);
      return "fetched";
    } catch {
      return "refused";
    }
  }, url);
  expect(fetched).toBe("refused");
});
