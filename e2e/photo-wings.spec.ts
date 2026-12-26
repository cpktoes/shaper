import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { DEFAULT_BOARD_SPEC } from "../lib/geometry/board";
import { mmToInches } from "../lib/geometry/units";
import { dismissStrips } from "./helpers/guide";
import { closeUpRegistration, madeUpBoardPhoto, openPhotoMenu, photoRegistration, tracePhoto } from "./helpers/photo";

/**
 * Phase 23, plan 23-05 — the traced photo on the WINGS tab (D-15, D-03, D-21). With a picture in, the tail close-up and
 * the whole-board view both draw it under the board, fitted to the same two picked tips as on the VIEWER, so a wing can be
 * traced off it; the chip sits in the panel's corner with its eye and its ×, its words a plain label (WINGS has no
 * Camera); and the WINGS toolbar holds exactly what it held before.
 *
 * The close-up is measured against `closeUpFrame`'s own `toY(0)` and `toY(length)` on the stringer, rebuilt from the
 * hooks it already carries (`closeUpRegistration`); the board's length is the stock board's, read from the lib module
 * the design store starts from, never typed. Every picture is a made-up board drawn in the page; signed out throughout.
 */

/** One screen dot: the registration the founder's rule asks for (D-10, D-11). */
const ONE_DOT = 1;

/** The stock board a fresh `/design/outline` opens: the design store starts from `DEFAULT_BOARD_SPEC`. */
const STOCK_LENGTH_IN = mmToInches(DEFAULT_BOARD_SPEC.outline.length);

function closeUp(page: Page): Locator {
  return page.locator("svg[data-wing-close-up]");
}

/** The WINGS whole-board view: the one drawing on the tab holding the board's outline. */
function wholeBoard(page: Page): Locator {
  return page.locator("svg", { has: page.locator('[data-board-silhouette="outline"]') }).first();
}

async function openTemplate(page: Page): Promise<void> {
  await page.goto("/design/outline");
  // The run's first visit compiles TEMPLATE on the dev server, so the first wait is a long one.
  await expect(page.locator("[data-photo-guide-button]")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
}

/** From TEMPLATE, the ADD WINGS tab and its "+ Add a wing" (the sidebar on a computer, the stacked controls on a phone). */
async function addFirstWing(page: Page, phone: boolean): Promise<void> {
  await page.getByRole("tab", { name: "ADD WINGS" }).click();
  const controls = phone ? page.locator("[data-design-controls-scroll]") : page.locator("aside");
  await controls.getByRole("button", { name: "+ Add a wing" }).click();
  const dialog = page.getByRole("dialog", { name: "Dial in your wing placement" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Got it" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "WINGS · 1" })).toBeVisible();
  await expect(closeUp(page)).toBeVisible();
}

async function expectCloseUpRegistered(page: Page): Promise<{ nose: number; tail: number }> {
  let last = { nose: Number.NaN, tail: Number.NaN };
  await expect
    .poll(async () => {
      last = await closeUpRegistration(page, STOCK_LENGTH_IN);
      return Math.max(last.nose, last.tail);
    })
    .toBeLessThan(ONE_DOT);
  return last;
}

async function expectWholeBoardRegistered(page: Page): Promise<{ nose: number; tail: number }> {
  let last = { nose: Number.NaN, tail: Number.NaN };
  await expect
    .poll(async () => {
      last = await photoRegistration(page, { scope: wholeBoard(page) });
      return Math.max(last.nose, last.tail);
    })
    .toBeLessThan(ONE_DOT);
  return last;
}

/** The close-up's board fill: the path drawn straight before its ink line (no hook of its own, on purpose). */
async function closeUpFill(page: Page): Promise<string | null> {
  return closeUp(page).evaluate((svg) => svg.querySelector('[data-board-silhouette="wings"]')?.previousElementSibling?.getAttribute("fill") ?? null);
}

/** The accessible names of the visible toolbar buttons, in the page's order. */
async function toolbarNames(page: Page): Promise<string[]> {
  return page.locator("[data-viewer-toolbar]:visible button:visible").evaluateAll((els) => els.map((el) => el.getAttribute("aria-label") ?? ""));
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function boxesCross(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/**
 * What the chip runs into on the drawing it sits over: how many points of its box, grown by 3 dots on a 2-dot grid, lie
 * on the board (inside its fill or on its ink line, asked of the paths' own shapes through their screen matrices), and
 * the boxes of the wing data cards and the tail block's words it crosses. The close-up's fill is the path straight
 * before its ink line; the whole board's is its outline.
 */
async function chipCollisions(page: Page, view: "close-up" | "whole board" | "viewer") {
  return page.evaluate((which) => {
    const chip = document.querySelector("[data-photo-chip]");
    if (!chip) throw new Error("no chip");
    const svg =
      which === "close-up"
        ? document.querySelector("svg[data-wing-close-up]")
        : document.querySelector('[data-board-silhouette="outline"]')?.closest("svg") ?? null;
    if (!svg) throw new Error("no drawing");
    const ink = svg.querySelector<SVGPathElement>(which === "close-up" ? '[data-board-silhouette="wings"]' : '[data-board-silhouette="outline"]');
    const fill = which === "close-up" ? (ink?.previousElementSibling as SVGPathElement | null) : ink;
    if (!ink || !fill) throw new Error("no board");
    const r = chip.getBoundingClientRect();
    const chipBox = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    const fillMatrix = fill.getScreenCTM()?.inverse();
    const inkMatrix = ink.getScreenCTM()?.inverse();
    if (!fillMatrix || !inkMatrix) throw new Error("no matrix");
    let onBoard = 0;
    const margin = 3;
    for (let x = r.left - margin; x <= r.right + margin; x += 2) {
      for (let y = r.top - margin; y <= r.bottom + margin; y += 2) {
        if (fill.isPointInFill(new DOMPoint(x, y).matrixTransform(fillMatrix))) onBoard += 1;
        else if (ink.isPointInStroke(new DOMPoint(x, y).matrixTransform(inkMatrix))) onBoard += 1;
      }
    }
    // Every card on the drawing, the tail block's words, and the Undo and Redo pair that floats over the panel once the
    // board has an edit (a wing is one).
    const named = [
      ...[...svg.querySelectorAll("[data-callout-chip]")].map((el) => ({ el, name: el.getAttribute("data-callout-chip") ?? "card" })),
      ...[...svg.querySelectorAll("[data-tail-block-words]")].map((el) => ({ el, name: "TAIL BLOCK words" })),
      ...[...document.querySelectorAll("[data-phone-undo-bar] button")].map((el) => ({ el, name: el.getAttribute("aria-label") ?? "undo bar" })),
    ];
    const boxes = named.map(({ el, name }) => {
      const b = el.getBoundingClientRect();
      return { name, left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    });
    return { chip: chipBox, onBoard, boxes };
  }, view);
}

/**
 * On the WINGS tab as it is: the close-up registers and the chip clears it, then the whole board does the same, then back
 * to the close-up. Each reading goes in the test's notes.
 */
async function checkBothViews(page: Page, testInfo: TestInfo, label: string) {
  await expect(page.locator("[data-photo-chip]")).toBeVisible();
  // On WINGS the chip is the trimmed one at every width: its words open nothing.
  await expect(page.locator("[data-photo-chip-label]")).toHaveText("Photo 35%", { useInnerText: true });
  await expect(closeUp(page).locator("[data-photo-layer]")).toHaveCount(1);
  const close = await expectCloseUpRegistered(page);
  const inClose = await settledCollisions(page, "close-up");
  testInfo.annotations.push({ type: `${testInfo.project.name} ${label} close-up`, description: JSON.stringify({ close, ...inClose }) });
  expect(inClose.onBoard, JSON.stringify(inClose)).toBe(0);
  expect(inClose.boxes.length).toBeGreaterThan(0);
  for (const b of inClose.boxes) expect(boxesCross(inClose.chip, b), JSON.stringify({ label, chip: inClose.chip, b })).toBe(false);

  await page.getByRole("button", { name: "Show the whole board" }).click();
  await expect(wholeBoard(page).locator("[data-photo-layer]")).toHaveCount(1);
  const whole = await expectWholeBoardRegistered(page);
  const inWhole = await settledCollisions(page, "whole board");
  testInfo.annotations.push({ type: `${testInfo.project.name} ${label} whole board`, description: JSON.stringify({ whole, ...inWhole }) });
  expect(inWhole.onBoard, JSON.stringify(inWhole)).toBe(0);
  for (const b of inWhole.boxes) expect(boxesCross(inWhole.chip, b), JSON.stringify({ label, chip: inWhole.chip, b })).toBe(false);
  await page.getByRole("button", { name: "Show the tail close-up" }).click();
  await expect(closeUp(page)).toBeVisible();

  // The VIEWER's chip, with the same edit made (the Undo pair showing): clear of the board, its cards and the pair.
  await page.getByRole("tab", { name: "VIEWER" }).click();
  await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
  await expect(page.locator("[data-photo-layer]")).toHaveCount(1);
  const inViewer = await settledCollisions(page, "viewer");
  testInfo.annotations.push({ type: `${testInfo.project.name} ${label} viewer`, description: JSON.stringify(inViewer) });
  expect(inViewer.onBoard, JSON.stringify(inViewer)).toBe(0);
  for (const b of inViewer.boxes) expect(boxesCross(inViewer.chip, b), JSON.stringify({ label, chip: inViewer.chip, b })).toBe(false);
  await page.getByRole("tab", { name: "WINGS · 1" }).click();
  await expect(closeUp(page)).toBeVisible();
}

/** `chipCollisions`, read until two reads agree (the drawing settles over a frame or two after a change of size). */
async function settledCollisions(page: Page, view: "close-up" | "whole board" | "viewer") {
  let last: Awaited<ReturnType<typeof chipCollisions>> | null = null;
  await expect
    .poll(async () => {
      const read = await chipCollisions(page, view);
      const same = last !== null && JSON.stringify(last) === JSON.stringify(read);
      last = read;
      return same;
    })
    .toBe(true);
  if (!last) throw new Error("no reading");
  return last as Awaited<ReturnType<typeof chipCollisions>>;
}

test.describe("the photo on the WINGS tab (Phase 23, 23-05)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissStrips(page);
  });

  test("desktop: traced first, then a first wing — the close-up and the whole board draw the photo on its tips, with the chip", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await openTemplate(page);
    const photo = await madeUpBoardPhoto(page);
    await tracePhoto(page, photo);

    // Edge: the first wing added with a picture already in shows it on WINGS at once.
    await addFirstWing(page, false);
    const layer = closeUp(page).locator("[data-photo-layer]");
    await expect(layer).toHaveCount(1);
    const before = await closeUp(page).evaluate((svg) => {
      const l = svg.querySelector("[data-photo-layer]");
      const ink = svg.querySelector('[data-board-silhouette="wings"]');
      return !!l && !!ink && (l.compareDocumentPosition(ink) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    });
    expect(before, "the photo is drawn before the close-up's outline").toBe(true);
    // The values of every board hook under the page: still only outline / profile / wings.
    const silhouetteKinds = await page.locator("[data-board-silhouette]").evaluateAll((els) => [...new Set(els.map((el) => el.getAttribute("data-board-silhouette")))]);
    expect(silhouetteKinds).toEqual(["wings"]);

    const at1 = await expectCloseUpRegistered(page);
    testInfo.annotations.push({ type: "close-up 1x", description: JSON.stringify(at1) });
    // While the picture is drawn the board's fill is off, so it shows through.
    expect(await closeUpFill(page)).toBe("none");

    // Zoomed in twice: still on its tips, measured in screen dots.
    const zoomIn = page.locator("[data-viewer-zoom]").getByRole("button", { name: "Zoom in" });
    await zoomIn.click();
    await zoomIn.click();
    await expect(page.locator("[data-viewer-zoom] [data-zoom-level]")).not.toHaveText("1x");
    const zoomed = await expectCloseUpRegistered(page);
    testInfo.annotations.push({
      type: `close-up ${await page.locator("[data-viewer-zoom] [data-zoom-level]").textContent()}`,
      description: JSON.stringify(zoomed),
    });

    // The toolbar is what it was: four buttons on a computer, none added (D-21).
    const names = await toolbarNames(page);
    expect(names).toHaveLength(4);
    expect(names[0]).toMatch(/drag points/);
    expect(names).not.toContain("Trace a Photo");

    // The chip: drawn, its words a plain label (not a button), its eye hides the photo here and the fill comes back.
    const chip = page.locator("[data-photo-chip]");
    await expect(chip).toBeVisible();
    expect(await page.locator("[data-photo-chip-label]").evaluate((el) => el.tagName)).toBe("SPAN");
    await expect(chip.getByRole("button")).toHaveCount(2);
    await page.locator("[data-photo-chip-eye]").click();
    await expect(layer).toHaveCount(0);
    expect(await closeUpFill(page)).toBe("var(--outline-board-fill)");
    await page.locator("[data-photo-chip-eye]").click();
    await expect(layer).toHaveCount(1);
    expect(await closeUpFill(page)).toBe("none");

    // The whole board: both tips on the photo's picks.
    await page.getByRole("button", { name: "Show the whole board" }).click();
    await expect(closeUp(page)).toHaveCount(0);
    await expect(wholeBoard(page).locator("[data-photo-layer]")).toHaveCount(1);
    const whole = await expectWholeBoardRegistered(page);
    testInfo.annotations.push({ type: "whole board 1x", description: JSON.stringify(whole) });

    // One picture: hidden on WINGS is hidden on the VIEWER too.
    await page.locator("[data-photo-chip-eye]").click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await page.getByRole("tab", { name: "VIEWER" }).click();
    await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
    await expect(page.locator("[data-photo-chip]")).toBeVisible();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await page.locator("[data-photo-chip-eye]").click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(1);

    // × on WINGS removes it everywhere.
    await page.getByRole("tab", { name: "WINGS · 1" }).click();
    await expect(wholeBoard(page).locator("[data-photo-layer]")).toHaveCount(1);
    const url = await page.locator("[data-photo-image]").getAttribute("href");
    await page.locator("[data-photo-chip-remove]").click();
    await expect(page.locator("[data-photo-chip]")).toHaveCount(0);
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await page.getByRole("tab", { name: "VIEWER" }).click();
    await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await expect(page.locator("[data-photo-chip]")).toHaveCount(0);
    const gone = await page.evaluate(async (href) => {
      try {
        await fetch(href ?? "");
        return false;
      } catch {
        return true;
      }
    }, url);
    expect(gone, "the removed photo's address no longer answers").toBe(true);
  });

  test("desktop: a wing first, then a trace — the same result, and the WINGS toolbar unchanged by the picture", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await openTemplate(page);
    await addFirstWing(page, false);
    const without = await toolbarNames(page);
    // With no picture the close-up keeps its own fill.
    expect(await closeUpFill(page)).toBe("var(--outline-board-fill)");

    await page.getByRole("tab", { name: "VIEWER" }).click();
    const photo = await madeUpBoardPhoto(page, { turnDegrees: 20 });
    await tracePhoto(page, photo);
    await page.getByRole("tab", { name: "WINGS · 1" }).click();
    await expect(closeUp(page).locator("[data-photo-layer]")).toHaveCount(1);
    expect(await toolbarNames(page)).toEqual(without);
    const reading = await expectCloseUpRegistered(page);
    testInfo.annotations.push({ type: "close-up 1x (wing first, photo turned 20°)", description: JSON.stringify(reading) });

    await page.getByRole("button", { name: "Show the whole board" }).click();
    const whole = await expectWholeBoardRegistered(page);
    testInfo.annotations.push({ type: "whole board 1x (wing first)", description: JSON.stringify(whole) });
    // The whole-board view's toolbar is the same buttons, the whole-board one now reading its other name.
    const after = await toolbarNames(page);
    expect(after).toHaveLength(without.length);
  });

  test("phones, upright and sideways: the close-up and the whole board register; the chip clears the board, the wing card and the tail block", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "phone projects only");
    test.slow();
    await openTemplate(page);
    const photo = await madeUpBoardPhoto(page);
    await tracePhoto(page, photo);
    await addFirstWing(page, true);
    // Upright, the chip is the trimmed one.
    await expect(page.locator("[data-photo-chip-label]")).toHaveText("Photo 35%", { useInnerText: true });
    await checkBothViews(page, testInfo, "upright");
    // Sideways at the size the real phone reports: the desktop shell on a short screen.
    const sideways = testInfo.project.name === "iphone" ? { width: 844, height: 390 } : { width: 863, height: 360 };
    await page.setViewportSize(sideways);
    await checkBothViews(page, testInfo, `${String(sideways.width)}x${String(sideways.height)}`);
  });

  test("desktop: the chip clears the board, the wing card and the tail block in both WINGS views", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await openTemplate(page);
    const photo = await madeUpBoardPhoto(page);
    await tracePhoto(page, photo);
    await addFirstWing(page, false);
    await checkBothViews(page, testInfo, "computer");
  });
  test("desktop: Crop Width moved on the VIEWER crops the close-up and the whole board by the same share (quick 261220-k0m)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await openTemplate(page);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    await addFirstWing(page, false);

    const share = (layer: Locator) => layer.getAttribute("data-photo-crop-share").then(Number);
    /** Crop Width moved on TEMPLATE's VIEWER by one key; answers the VIEWER's share after it. */
    const moveOnViewer = async (key: string): Promise<number> => {
      await page.getByRole("tab", { name: "VIEWER" }).click();
      await openPhotoMenu(page);
      const viewerLayer = page.locator("[data-photo-layer]");
      const before = await share(viewerLayer);
      await page.getByRole("slider", { name: "Crop Width" }).focus();
      await page.keyboard.press(key);
      await expect.poll(() => share(viewerLayer)).not.toBe(before);
      const after = await share(viewerLayer);
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-photo-menu]")).toHaveCount(0);
      await page.getByRole("tab", { name: "WINGS · 1" }).click();
      return after;
    };
    /** The close-up's share, then the whole board's, then back to the close-up. */
    const wingsShares = async (): Promise<{ closeUp: number; whole: number }> => {
      const closeLayer = closeUp(page).locator("[data-photo-layer]");
      await expect(closeLayer).toHaveAttribute("data-photo-crop", "on");
      const close = await share(closeLayer);
      await page.getByRole("button", { name: "Show the whole board" }).click();
      const wholeLayer = wholeBoard(page).locator("[data-photo-layer]");
      await expect(wholeLayer).toHaveAttribute("data-photo-crop", "on");
      const whole = await share(wholeLayer);
      await page.getByRole("button", { name: "Show the tail close-up" }).click();
      await expect(closeUp(page)).toBeVisible();
      return { closeUp: close, whole };
    };

    const narrowed = await moveOnViewer("Home");
    const first = await wingsShares();
    expect(Math.abs(first.closeUp - narrowed)).toBeLessThan(1e-9);
    expect(Math.abs(first.whole - narrowed)).toBeLessThan(1e-9);

    const widened = await moveOnViewer("ArrowRight");
    expect(widened).toBeGreaterThan(narrowed);
    const second = await wingsShares();
    expect(Math.abs(second.closeUp - widened)).toBeLessThan(1e-9);
    expect(Math.abs(second.whole - widened)).toBeLessThan(1e-9);
    testInfo.annotations.push({ type: "crop shares", description: JSON.stringify({ narrowed, first, widened, second }) });
  });
});
