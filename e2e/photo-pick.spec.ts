import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { ZOOM_STEP } from "../components/viewer/zoom-math";
import { dismissStrips } from "./helpers/guide";
import {
  choosePhoto,
  madeUpBoardPhoto,
  photoRegistration,
  pickPoint,
  pickViewSettled,
  type PicturePoint,
} from "./helpers/photo";

/**
 * Phase 23, plan 23-03 — the Pick the Tips view as the founder chose it in sketch 028: a picture that zooms (the wheel,
 * a pinch, − and +) and pans, two numbered crosshair markers that are tapped into place and then slid, kept on the
 * picture. Signed out throughout. Every picture is a made-up board drawn in the page at test time, never a real photo.
 *
 * Every screen place is read through an element's own screen matrix (`getScreenCTM`), never a stroked element's
 * client rectangle (the Safari rule).
 */

async function openTemplate(page: Page): Promise<void> {
  await page.goto("/design/outline");
  await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
  await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
}

/** Opens TEMPLATE, chooses a made-up board and waits for the pick view. */
async function openPickView(page: Page, options: Parameters<typeof madeUpBoardPhoto>[1] = {}) {
  await openTemplate(page);
  const photo = await madeUpBoardPhoto(page, options);
  await choosePhoto(page, photo.file);
  await pickViewSettled(page);
  return photo;
}

/** A marker's pick, read from its own attributes at full precision. */
async function markerPick(page: Page, which: "nose" | "tail"): Promise<PicturePoint> {
  const marker = page.locator(`[data-pick-marker="${which}"]`);
  await expect(marker).toHaveCount(1);
  return {
    x: Number(await marker.getAttribute("data-x")),
    y: Number(await marker.getAttribute("data-y")),
  };
}

/** A picture pixel's place on screen, through the stage's picture's own screen matrix. */
async function screenOf(page: Page, point: PicturePoint): Promise<PicturePoint> {
  return page.locator("[data-pick-image]").evaluate((el, p) => {
    const matrix = (el as SVGGraphicsElement).getScreenCTM();
    if (!matrix) throw new Error("no screen matrix");
    const s = new DOMPoint(p.x, p.y).matrixTransform(matrix);
    return { x: s.x, y: s.y };
  }, point);
}

/** The picture pixel under a screen point. */
async function pictureOf(page: Page, point: PicturePoint): Promise<PicturePoint> {
  return page.locator("[data-pick-image]").evaluate((el, p) => {
    const matrix = (el as SVGGraphicsElement).getScreenCTM();
    if (!matrix) throw new Error("no screen matrix");
    const s = new DOMPoint(p.x, p.y).matrixTransform(matrix.inverse());
    return { x: s.x, y: s.y };
  }, point);
}

/** Screen dots per picture pixel as the stage draws now (the picture's own matrix). */
async function stageScale(page: Page): Promise<number> {
  return page.locator("[data-pick-image]").evaluate((el) => (el as SVGGraphicsElement).getScreenCTM()?.a ?? 0);
}

/** A marker ring's radius on screen, in dots. */
async function ringRadiusOnScreen(page: Page, which: "nose" | "tail"): Promise<number> {
  return page.locator(`[data-pick-marker="${which}"] [data-pick-marker-ring]`).evaluate((el) => {
    const ring = el as SVGCircleElement;
    const matrix = ring.getScreenCTM();
    if (!matrix) throw new Error("no screen matrix");
    return Number(ring.getAttribute("r")) * Math.hypot(matrix.a, matrix.b);
  });
}

function zoomLevel(page: Page) {
  return page.locator('[data-pick-zoom="level"]');
}

/** The stage's box on screen. */
async function stageBox(page: Page) {
  const box = await page.locator("[data-pick-stage]").boundingBox();
  if (!box) throw new Error("no stage");
  return box;
}

/** A mouse press at `from`, moved in steps to `to`, and let go. */
async function mouseDrag(page: Page, from: PicturePoint, to: PicturePoint, steps = 8): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps });
  await page.mouse.up();
}

type Cdp = CDPSession;

/** One finger down and up at (x, y). */
async function touchTap(cdp: Cdp, x: number, y: number): Promise<void> {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 0 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/** One finger from `from` to `to`. */
async function touchDrag(cdp: Cdp, from: PicturePoint, to: PicturePoint, steps = 6): Promise<void> {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from.x, y: from.y, id: 0 }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps, id: 0 }],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/** Two fingers landing together `from` dots apart about (cx, cy) and spreading to `to` (as e2e/viewer-zoom.spec.ts does). */
async function pinch(cdp: Cdp, cx: number, cy: number, from: number, to: number): Promise<void> {
  const points = (d: number) => [
    { x: cx - d / 2, y: cy, id: 0 },
    { x: cx + d / 2, y: cy, id: 1 },
  ];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(from) });
  for (let i = 1; i <= 8; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(from + ((to - from) * i) / 8) });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/** A frame, so a change made by an event has been drawn before it is read. */
async function nextFrame(page: Page): Promise<void> {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))));
}

test.describe("the Pick the Tips view (Phase 23, 23-03)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissStrips(page);
  });

  test("desktop: click to place, + and the wheel zoom, a marker slides, the picture pans, a tip stays on the picture", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a mouse and its wheel");
    const photo = await openPickView(page);

    // A click places marker 1 at the clicked picture pixel, a second click marker 2.
    await pickPoint(page, photo.nose);
    const nose = await markerPick(page, "nose");
    expect(Math.hypot(nose.x - photo.nose.x, nose.y - photo.nose.y)).toBeLessThan(1);
    await pickPoint(page, photo.tail);
    const tail = await markerPick(page, "tail");
    expect(Math.hypot(tail.x - photo.tail.x, tail.y - photo.tail.y)).toBeLessThan(1);
    const ringAtOne = await ringRadiusOnScreen(page, "tail");

    // + three times: three of the viewers' own steps, read from ZOOM_STEP.
    await expect(zoomLevel(page)).toHaveText("1x");
    for (let i = 0; i < 3; i++) await page.locator('[data-pick-zoom="in"]').click();
    await expect(zoomLevel(page)).toHaveText(`${1 + 3 * ZOOM_STEP}x`);
    await nextFrame(page);
    // The markers keep their drawn size on screen.
    expect(Math.abs((await ringRadiusOnScreen(page, "tail")) - ringAtOne)).toBeLessThan(1);
    expect(Math.abs((await ringRadiusOnScreen(page, "nose")) - ringAtOne)).toBeLessThan(1);

    // Back to 1x with −, then a wheel turn over a tip zooms about that point: the tip stays under the pointer.
    for (let i = 0; i < 3; i++) await page.locator('[data-pick-zoom="out"]').click();
    await expect(zoomLevel(page)).toHaveText("1x");
    await nextFrame(page);
    // A wheel event's position is a whole pixel, so what the zoom holds still is the picture point under that pixel.
    const tailOnScreen = await screenOf(page, tail);
    const pointer = { x: Math.round(tailOnScreen.x), y: Math.round(tailOnScreen.y) };
    const held = await pictureOf(page, pointer);
    await page.mouse.move(pointer.x, pointer.y);
    for (let i = 1; i <= 3; i++) {
      // Each notch after a pause is a burst of its own, one step each.
      await page.waitForTimeout(250);
      await page.mouse.wheel(0, -100);
      await expect(zoomLevel(page)).toHaveText(`${1 + i * ZOOM_STEP}x`);
    }
    await nextFrame(page);
    const heldAfter = await screenOf(page, held);
    expect(Math.hypot(heldAfter.x - pointer.x, heldAfter.y - pointer.y)).toBeLessThan(1);
    // …and the tip itself is still under the pointer, within the half pixel times the zoom.
    const tailAfterWheel = await screenOf(page, tail);
    expect(Math.hypot(tailAfterWheel.x - pointer.x, tailAfterWheel.y - pointer.y)).toBeLessThan(0.75 * (1 + 3 * ZOOM_STEP));

    // Dragging marker 2 by 40 dots moves its pick by 40 dots' worth of picture pixels at this zoom.
    const scale = await stageScale(page);
    await mouseDrag(page, tailAfterWheel, { x: tailAfterWheel.x + 40, y: tailAfterWheel.y });
    const slid = await markerPick(page, "tail");
    expect((slid.x - tail.x) * scale).toBeCloseTo(40, 1);
    expect(Math.abs(slid.y - tail.y) * scale).toBeLessThan(0.05);
    expect(await markerPick(page, "nose")).toEqual(nose);

    // Dragging empty picture while zoomed moves the picture and no marker's pick.
    const box = await stageBox(page);
    const empty = { x: box.x + box.width * 0.25, y: box.y + box.height * 0.5 };
    const before = await screenOf(page, { x: 0, y: 0 });
    await mouseDrag(page, empty, { x: empty.x + 60, y: empty.y - 30 });
    const after = await screenOf(page, { x: 0, y: 0 });
    expect(after.x - before.x).toBeGreaterThan(30);
    expect(await markerPick(page, "tail")).toEqual(slid);
    expect(await markerPick(page, "nose")).toEqual(nose);

    // Back to 1x with −, then a marker dragged past the picture's edge stops on the edge.
    for (let i = 0; i < 3; i++) await page.locator('[data-pick-zoom="out"]').click();
    await expect(zoomLevel(page)).toHaveText("1x");
    await expect(page.locator('[data-pick-zoom="out"]')).toBeDisabled();
    await nextFrame(page);
    const slidOnScreen = await screenOf(page, slid);
    const viewport = page.viewportSize();
    if (!viewport) throw new Error("no viewport");
    await mouseDrag(page, slidOnScreen, { x: viewport.width - 2, y: viewport.height - 2 }, 12);
    const edged = await markerPick(page, "tail");
    expect(edged.x).toBe(photo.width);
    expect(edged.y).toBe(photo.height);

    // Slide it back onto the tail and press Done: the picture registers under 1 dot on the drawing.
    await mouseDrag(page, await screenOf(page, edged), await screenOf(page, photo.tail), 12);
    const back = await markerPick(page, "tail");
    expect(Math.hypot(back.x - photo.tail.x, back.y - photo.tail.y)).toBeLessThan(1);
    await page.locator("[data-pick-tips]").getByRole("button", { name: "Done" }).click();
    await expect(page.locator("[data-pick-tips]")).toHaveCount(0);
    await expect
      .poll(async () => {
        const r = await photoRegistration(page);
        return Math.max(r.nose, r.tail);
      })
      .toBeLessThan(1);
  });

  test("android: a tap places, a touch drag slides, a pinch zooms and places no tip; the zoom buttons are thumb-sized", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "android", "touch driven through CDP (WebKit cannot be)");
    const photo = await openPickView(page);
    const cdp = await page.context().newCDPSession(page);

    // − and + are drawn on a phone too, each with a 44-dot touch box; the level between them.
    for (const which of ["out", "in"] as const) {
      const button = page.locator(`[data-pick-zoom="${which}"]`);
      await expect(button).toBeVisible();
      const touch = await button.evaluate((el) => {
        const after = getComputedStyle(el, "::after");
        return { width: parseFloat(after.width), height: parseFloat(after.height) };
      });
      expect(touch.width).toBeGreaterThanOrEqual(44);
      expect(touch.height).toBeGreaterThanOrEqual(44);
    }
    await expect(zoomLevel(page)).toBeVisible();

    // A tap places the nose where it lands.
    const noseOnScreen = await screenOf(page, photo.nose);
    await touchTap(cdp, noseOnScreen.x, noseOnScreen.y);
    const nose = await markerPick(page, "nose");
    expect(Math.hypot(nose.x - photo.nose.x, nose.y - photo.nose.y)).toBeLessThan(1);

    // A two-finger pinch away from the marker zooms and places no tip.
    const box = await stageBox(page);
    await pinch(cdp, box.x + box.width / 2, box.y + box.height / 2, 40, 160);
    await expect.poll(async () => Number(await zoomLevel(page).getAttribute("data-zoom-level"))).toBeGreaterThan(1);
    await expect(page.locator('[data-pick-marker="tail"]')).toHaveCount(0);
    expect(await markerPick(page, "nose")).toEqual(nose);
    expect(await page.evaluate(() => window.visualViewport?.scale ?? 1)).toBe(1);

    // Back to 1x with −, so the whole picture is in view again.
    while ((await zoomLevel(page).textContent()) !== "1x") await page.locator('[data-pick-zoom="out"]').click();
    await nextFrame(page);

    // A tap places the tail; a touch drag that starts on it slides it.
    const tailOnScreen = await screenOf(page, photo.tail);
    await touchTap(cdp, tailOnScreen.x, tailOnScreen.y);
    const tail = await markerPick(page, "tail");
    expect(Math.hypot(tail.x - photo.tail.x, tail.y - photo.tail.y)).toBeLessThan(1);
    const scale = await stageScale(page);
    await touchDrag(cdp, tailOnScreen, { x: tailOnScreen.x + 30, y: tailOnScreen.y });
    const slid = await markerPick(page, "tail");
    expect((slid.x - tail.x) * scale).toBeCloseTo(30, 1);
    expect(await markerPick(page, "nose")).toEqual(nose);
    // The picture under the finger is where the marker now sits.
    const under = await pictureOf(page, { x: tailOnScreen.x + 30, y: tailOnScreen.y });
    expect(Math.hypot(under.x - slid.x, under.y - slid.y) * scale).toBeLessThan(0.5);
  });
});
