import { expect, test, type Page } from "@playwright/test";
import { dismissStrips } from "./helpers/guide";
import { goToScreen, type ScreenLabel } from "./helpers/screens";
import {
  choosePhoto,
  madeUpBoardPhoto,
  openPhotoMenu,
  photoRegistration,
  photoUrlHolders,
  pickViewSettled,
  recordFileBodies,
  recordUploads,
  tracePhoto,
  type PhotoUrlHolder,
} from "./helpers/photo";

/**
 * Phase 23, plan 23-05 — the picture shows under TEMPLATE's own drawings and nowhere else, and nothing about it is ever
 * sent (D-15, D-18, D-16). One whole working session, never reloaded: a trace, every row of the Camera's menu, the GUIDE,
 * WINGS, the Print Template window with each of its pages and both papers, every other design page in turn through the
 * page's own navigation, and Home. At each stop every element on the page is read for the picture's address (any
 * attribute), and at the end every request the browser sent is read for the picture: its bytes, its size and its
 * address. Then back to TEMPLATE, where the same picture is still on its tips.
 *
 * Every picture is a made-up board drawn in the page (with a decoy board beside it, as on a maker's shot); signed out.
 */

const ONE_DOT = 1;

/** The design pages after TEMPLATE, in the order a board is shaped (`NAV_LINKS`). */
const OTHER_SCREENS: ScreenLabel[] = ["ROCKER", "BOTTOM", "RAILS", "VOLUME", "FINS", "SUMMARY", "3D"];

async function openTemplate(page: Page): Promise<void> {
  await page.goto("/design/outline");
  await expect(page.locator("[data-photo-guide-button]")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
}

/** The holders of the picture's addresses at one stop, kept for the test's notes. */
async function holdersAt(page: Page, urls: string[], stop: string, log: string[]): Promise<PhotoUrlHolder[]> {
  const holders = await photoUrlHolders(page, urls);
  log.push(`${stop}: ${holders.map((h) => `${h.tag}[${h.attribute}] in ${h.where}`).join(", ") || "none"}`);
  return holders;
}

/** Exactly one holder, TEMPLATE's own picture layer. */
async function expectOnlyTheDrawing(page: Page, urls: string[], stop: string, log: string[]) {
  await expect.poll(async () => JSON.stringify(await holdersAt(page, urls, stop, log))).toBe(
    JSON.stringify([{ tag: "image", attribute: "href", where: "drawing" }]),
  );
}

/** No element at all holds the picture's address. */
async function expectNoHolder(page: Page, urls: string[], stop: string, log: string[]) {
  expect(await holdersAt(page, urls, stop, log), stop).toEqual([]);
}

/** Another page is drawn: TEMPLATE's Camera is gone and the page has stopped fetching. */
async function pageSettled(page: Page) {
  await expect(page.locator("[data-photo-guide-button]")).toHaveCount(0, { timeout: 30_000 });
  await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => undefined);
}

/** The picture's stored size in bytes, fetched from its object URL inside the page. */
async function storedBytes(page: Page, url: string): Promise<number> {
  return page.evaluate(async (href) => (await (await fetch(href)).blob()).size, url);
}

test.describe("the picture shows nowhere else and nothing is sent (Phase 23, 23-05)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissStrips(page);
  });

  test("a whole session: every menu row, the GUIDE, WINGS, the print window, every page and Home — only TEMPLATE's drawing holds it, no request carries it", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "android", "a computer and an iPhone");
    test.setTimeout(600_000);
    const phone = testInfo.project.name !== "desktop";
    const log: string[] = [];
    // A print is never sent to a printer here: the window's own Print is not pressed.
    const sent = recordUploads(page);
    // Playwright cannot see a body that is a file; this sees one handed to fetch, XHR or sendBeacon (WR-01).
    const sentFiles = recordFileBodies(page);

    await openTemplate(page);
    // A marker on the window: a reload would lose it, and a reload would also lose the picture for the wrong reason.
    await page.evaluate(() => ((window as unknown as { __photoJourney: number }).__photoJourney = 1));
    const photo = await madeUpBoardPhoto(page, { decoy: true });
    await tracePhoto(page, photo);
    const urls: string[] = [];
    let url = (await page.locator("[data-photo-image]").getAttribute("href")) ?? "";
    expect(url.startsWith("blob:")).toBe(true);
    urls.push(url);
    let biggest = await storedBytes(page, url);
    await expectOnlyTheDrawing(page, urls, "VIEWER after the trace", log);

    // ── Every row of the Camera's menu, once ──
    // Replace Photo…: the pick view holds the new picture while it is open; Cancel keeps the old one.
    await openPhotoMenu(page);
    await expect(page.locator('[data-photo-row="upload"]')).toHaveText("Replace Photo…");
    await choosePhoto(page, photo.file);
    await pickViewSettled(page);
    const pending = (await page.locator("[data-pick-image]").getAttribute("href")) ?? "";
    urls.push(pending);
    const inPick = await holdersAt(page, urls, "pick view (Replace Photo…)", log);
    expect(inPick.filter((h) => h.where !== "drawing" && h.where !== "pick"), "only the drawing and the pick view").toEqual([]);
    expect(inPick.some((h) => h.where === "pick")).toBe(true);
    await page.locator("[data-pick-tips]").getByRole("button", { name: "Cancel" }).click();
    await expect(page.locator("[data-pick-tips]")).toHaveCount(0);
    await expectOnlyTheDrawing(page, urls, "VIEWER after Cancel", log);

    // Pick the Tips Again.
    await openPhotoMenu(page);
    await page.locator('[data-photo-row="again"]').click();
    await pickViewSettled(page);
    const again = await holdersAt(page, urls, "pick view (Pick the Tips Again)", log);
    expect(again.filter((h) => h.where !== "drawing" && h.where !== "pick")).toEqual([]);
    expect(again.some((h) => h.where === "pick")).toBe(true);
    await page.locator("[data-pick-tips]").getByRole("button", { name: "Cancel" }).click();
    await expect(page.locator("[data-pick-tips]")).toHaveCount(0);

    // Show Photo off holds it nowhere; on brings it back. Crop off and on. See-through and Crop Width a step each way.
    await openPhotoMenu(page);
    const show = page.locator('[data-photo-row="show"]');
    await show.click();
    await expect(show).toHaveAttribute("aria-checked", "false");
    await expectNoHolder(page, urls, "Show Photo off", log);
    await show.click();
    await expect(show).toHaveAttribute("aria-checked", "true");
    const crop = page.locator('[data-photo-row="crop"]');
    await crop.click();
    await expect(crop).toHaveAttribute("aria-checked", "false");
    await crop.click();
    await expect(crop).toHaveAttribute("aria-checked", "true");
    const seeThrough = page.getByRole("slider", { name: "See-through" });
    await seeThrough.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    // Crop Width a step each way (quick 261220-k0m): it lives with the photo and goes nowhere else either.
    const cropWidth = page.getByRole("slider", { name: "Crop Width" });
    const cropWidthLabel = page.locator("[data-photo-crop-width-label]");
    const cropWidthBefore = (await cropWidthLabel.textContent()) ?? "";
    await cropWidth.focus();
    await page.keyboard.press("ArrowLeft");
    await expect(cropWidthLabel).not.toHaveText(cropWidthBefore);
    await page.keyboard.press("ArrowRight");
    await expectOnlyTheDrawing(page, urls, "menu rows (Show, Crop, See-through, Crop Width)", log);

    // Remove Photo, then Upload Photo… and a second trace: the session carries on with a new picture.
    await page.locator('[data-photo-row="remove"]').click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await expectNoHolder(page, urls, "after Remove Photo", log);
    await openPhotoMenu(page);
    await expect(page.locator('[data-photo-row="upload"]')).toHaveText("Upload Photo…");
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-photo-menu]")).toHaveCount(0);
    await tracePhoto(page, photo);
    url = (await page.locator("[data-photo-image]").getAttribute("href")) ?? "";
    urls.push(url);
    biggest = Math.max(biggest, await storedBytes(page, url));
    await expectOnlyTheDrawing(page, urls, "VIEWER after Upload Photo…", log);

    // ── TEMPLATE's GUIDE: its cards draw the board, never the picture ──
    await page.getByRole("tab", { name: "GUIDE", exact: true }).click();
    const cards = page.locator("[data-guide] [data-guide-card]");
    await expect(cards.first()).toBeVisible();
    await cards.last().scrollIntoViewIfNeeded();
    await cards.first().scrollIntoViewIfNeeded();
    expect(await cards.count()).toBeGreaterThan(0);
    await expectNoHolder(page, urls, "TEMPLATE's GUIDE", log);

    // ── WINGS: the close-up and the whole board hold it, as TEMPLATE's own drawings ──
    await page.getByRole("tab", { name: "ADD WINGS" }).click();
    const controls = phone ? page.locator("[data-design-controls-scroll]") : page.locator("aside");
    await controls.getByRole("button", { name: "+ Add a wing" }).click();
    const dialIn = page.getByRole("dialog", { name: "Dial in your wing placement" });
    await dialIn.getByRole("button", { name: "Got it" }).click();
    await expect(dialIn).toHaveCount(0);
    await expect(page.locator("svg[data-wing-close-up] [data-photo-layer]")).toHaveCount(1);
    await expectOnlyTheDrawing(page, urls, "WINGS close-up", log);
    await page.getByRole("button", { name: "Show the whole board" }).click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(1);
    await expectOnlyTheDrawing(page, urls, "WINGS whole board", log);
    await page.getByRole("button", { name: "Show the tail close-up" }).click();

    // ── The Print Template window: each page and both papers, then closed ──
    await page.getByRole("tab", { name: "VIEWER" }).click();
    await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
    await page.getByRole("button", { name: "Print Template" }).click();
    const printWindow = page.getByRole("dialog").first();
    await expect(printWindow).toBeVisible();
    for (const cardName of [/^Overview Sheet/, /^Full Sized Template(?! - )/, /^Full Sized Template - Paper Saver/]) {
      const card = printWindow.getByRole("group", { name: "What to print" }).getByRole("button", { name: cardName });
      await card.click();
      await expect(card).toHaveAttribute("aria-pressed", "true");
      for (const paper of ["A4", "Letter"]) {
        const button = printWindow.getByRole("group", { name: "Paper size" }).getByRole("button", { name: paper, exact: true });
        await button.click();
        await expect(button).toHaveAttribute("aria-pressed", "true");
        const inPrint = await holdersAt(page, urls, `Print Template window (${cardName.source}, ${paper})`, log);
        // The drawing behind the window still holds its own picture; nothing inside the window does.
        expect(inPrint.filter((h) => h.where !== "drawing"), "nothing in the print window").toEqual([]);
      }
    }
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expectOnlyTheDrawing(page, urls, "VIEWER after the print window", log);

    // ── Every other design page, through the page's own navigation ──
    for (const screen of OTHER_SCREENS) {
      await goToScreen(page, screen);
      await pageSettled(page);
      await expectNoHolder(page, urls, screen, log);
    }

    // ── Home, by the wordmark ──
    await page.locator('a[href="/"]:visible').first().click();
    await page.waitForURL((u) => new URL(u).pathname === "/");
    await pageSettled(page);
    await expectNoHolder(page, urls, "Home", log);

    // ── Back to TEMPLATE: the same picture, on its tips, with no reload on the way ──
    await goToScreen(page, "TEMPLATE");
    await expect(page.locator("[data-photo-layer]")).toHaveCount(1);
    await expect(page.locator("[data-photo-image]")).toHaveAttribute("href", url);
    expect(await page.evaluate(() => (window as unknown as { __photoJourney?: number }).__photoJourney)).toBe(1);
    await expect.poll(async () => {
      const r = await photoRegistration(page);
      return Math.max(r.nose, r.tail);
    }).toBeLessThan(ONE_DOT);
    await expectOnlyTheDrawing(page, urls, "TEMPLATE again", log);

    // ── Nothing sent carries the picture (D-18) ──
    const requests = sent();
    const bodies = requests.flatMap((r) => (r.body ? [r.body] : []));
    const total = bodies.reduce((sum, body) => sum + body.length, 0);
    expect(total, "all the request bodies together are smaller than the picture").toBeLessThan(biggest);
    for (const r of requests) {
      for (const u of urls) {
        expect(r.url.includes(u), `${r.method} ${r.url} names the picture's address`).toBe(false);
        // An object URL's own id, without its blob: prefix, would carry it as well.
        const id = u.split("/").at(-1) ?? u;
        if (r.body) expect(r.body.toString("latin1").includes(id), `${r.method} ${r.url} carries the picture's address`).toBe(false);
      }
      if (!r.body) continue;
      expect(r.body.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])), `${r.method} ${r.url} opens with a JPEG's bytes`).toBe(false);
      expect(r.body.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])), `${r.method} ${r.url} opens with a PNG's bytes`).toBe(false);
    }
    expect(sentFiles(), "no file, form, raw bytes or stream was handed to fetch, XHR or sendBeacon").toEqual([]);
    testInfo.annotations.push(
      { type: "stops", description: log.join("\n") },
      {
        type: "requests",
        description: `${requests.length} requests, ${bodies.length} with a body, ${total} bytes in bodies; the biggest picture ${biggest} bytes`,
      },
    );
  });

  test("printed straight from the browser, the photo layer is not drawn — on the VIEWER and on the WINGS close-up (CR-01)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "android", "a computer and an iPhone");
    test.setTimeout(300_000);
    const phone = testInfo.project.name !== "desktop";
    await openTemplate(page);
    const photo = await madeUpBoardPhoto(page, { decoy: true });
    await tracePhoto(page, photo);

    /** Every photo layer on the page, each with the display it is drawn with right now. */
    const displays = () =>
      page.evaluate(() => Array.from(document.querySelectorAll("[data-photo-layer]")).map((el) => getComputedStyle(el).display));

    // On the screen the layer is drawn.
    expect(await displays()).toEqual(["inline"]);
    await page.emulateMedia({ media: "print" });
    expect(await displays(), "VIEWER under print media").toEqual(["none"]);
    await page.emulateMedia({ media: "screen" });
    expect(await displays()).toEqual(["inline"]);

    // The WINGS close-up and its whole-board view.
    await page.getByRole("tab", { name: "ADD WINGS" }).click();
    const controls = phone ? page.locator("[data-design-controls-scroll]") : page.locator("aside");
    await controls.getByRole("button", { name: "+ Add a wing" }).click();
    const dialIn = page.getByRole("dialog", { name: "Dial in your wing placement" });
    await dialIn.getByRole("button", { name: "Got it" }).click();
    await expect(dialIn).toHaveCount(0);
    await expect(page.locator("svg[data-wing-close-up] [data-photo-layer]")).toHaveCount(1);
    expect(await displays()).toEqual(["inline"]);
    await page.emulateMedia({ media: "print" });
    expect(await displays(), "WINGS close-up under print media").toEqual(["none"]);
    await page.emulateMedia({ media: "screen" });
    await page.getByRole("button", { name: "Show the whole board" }).click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(1);
    expect(await displays()).toEqual(["inline"]);
    await page.emulateMedia({ media: "print" });
    expect(await displays(), "WINGS whole board under print media").toEqual(["none"]);
    await page.emulateMedia({ media: null });
  });

  test("the file-body recorder sees a Blob, a form with a file, a beacon and raw bytes that Playwright's own records miss (WR-01)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    const sentFiles = recordFileBodies(page);
    // Answered here, so the dev server never compiles a 404 page for these test-only addresses.
    await page.route("**/__never-a-route-*", (route) => route.fulfill({ status: 204 }));
    await page.goto("/privacy");
    await page.evaluate(async () => {
      const bytes = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]);
      const blob = new Blob([bytes], { type: "image/jpeg" });
      const form = new FormData();
      form.append("photo", new File([bytes], "board.jpg", { type: "image/jpeg" }));
      await fetch("/__never-a-route-1", { method: "POST", body: blob }).catch(() => undefined);
      await fetch("/__never-a-route-2", { method: "POST", body: form }).catch(() => undefined);
      await fetch("/__never-a-route-3", { method: "POST", body: bytes }).catch(() => undefined);
      navigator.sendBeacon("/__never-a-route-4", blob);
      await new Promise<void>((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/__never-a-route-5");
        xhr.onloadend = () => resolve();
        xhr.send(blob);
      });
    });
    await expect.poll(() => sentFiles().length).toBe(5);
    expect(sentFiles().map((b) => `${b.via}:${b.kind}:${String(b.size)}`)).toEqual([
      "fetch:Blob:6",
      "fetch:FormData with a file:6",
      "fetch:Uint8Array:6",
      "beacon:Blob:6",
      "xhr:Blob:6",
    ]);
  });
});
