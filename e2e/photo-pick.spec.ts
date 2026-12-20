import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { ZOOM_STEP } from "../components/viewer/zoom-math";
import { PHOTO_GUIDE_COPY } from "../components/outline/photo-guide-copy";
import { NUDGE_DOTS, NUDGE_SHIFT_DOTS } from "../components/outline/pick-tips-layout";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { dismissStrips } from "./helpers/guide";
import {
  choosePhoto,
  madeUpBoardPhoto,
  openPhotoMenu,
  photoRegistration,
  pickPoint,
  pickViewSettled,
  tracePhoto,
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

  test("android: two quick taps on a marker at 4x never throw the zoom back to 1x (WR-06)", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "android", "touch driven through CDP (WebKit cannot be)");
    const photo = await openPickView(page);
    const cdp = await page.context().newCDPSession(page);
    const noseOnScreen = await screenOf(page, photo.nose);
    await touchTap(cdp, noseOnScreen.x, noseOnScreen.y);
    const nose = await markerPick(page, "nose");

    // Pinch in on the board's middle, then bring the marker back under the finger with the zoom's own centre of attention.
    const box = await stageBox(page);
    await pinch(cdp, box.x + box.width / 2, box.y + box.height / 2, 40, 160);
    await expect.poll(async () => Number(await zoomLevel(page).getAttribute("data-zoom-level"))).toBeGreaterThan(1);
    const zoomed = Number(await zoomLevel(page).getAttribute("data-zoom-level"));

    // Two quick taps on the marker (or, off screen at this zoom, on the stage's middle): the zoom stays.
    const markerOnScreen = await screenOf(page, nose);
    const inside =
      markerOnScreen.x > box.x + 20 && markerOnScreen.x < box.x + box.width - 20 && markerOnScreen.y > box.y + 20 && markerOnScreen.y < box.y + box.height - 20;
    const at = inside ? markerOnScreen : { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await touchTap(cdp, at.x, at.y);
    await touchTap(cdp, at.x, at.y);
    await nextFrame(page);
    expect(Number(await zoomLevel(page).getAttribute("data-zoom-level"))).toBe(zoomed);
    await expect(zoomLevel(page)).not.toHaveText("1x");
  });

  test("desktop: with a mouse the photo pans at any time and only a click places a tip (WR-05)", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a mouse and its wheel");
    const photo = await openPickView(page);
    await pickPoint(page, photo.nose);
    const nose = await markerPick(page, "nose");

    // Zoom in on the nose with the wheel, then drag the photo to reach the tail: the tail is not placed by the press.
    const noseOnScreen = await screenOf(page, nose);
    const pointer = { x: Math.round(noseOnScreen.x), y: Math.round(noseOnScreen.y) };
    await page.mouse.move(pointer.x, pointer.y);
    for (let i = 0; i < 3; i++) {
      await page.waitForTimeout(250);
      await page.mouse.wheel(0, -100);
    }
    await expect(zoomLevel(page)).not.toHaveText("1x");
    await nextFrame(page);
    const box = await stageBox(page);
    const empty = { x: box.x + box.width * 0.7, y: box.y + box.height * 0.5 };
    const before = await screenOf(page, { x: 0, y: 0 });
    await mouseDrag(page, empty, { x: empty.x - 80, y: empty.y - 40 });
    const after = await screenOf(page, { x: 0, y: 0 });
    expect(before.x - after.x).toBeGreaterThan(40);
    await expect(page.locator('[data-pick-marker="tail"]')).toHaveCount(0);
    expect(await markerPick(page, "nose")).toEqual(nose);
    await expect(page.locator("[data-pick-instruction]")).toHaveText(PHOTO_GUIDE_COPY.tapTail);

    // A plain click still places the next tip, where it is let go.
    const click = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 };
    await page.mouse.click(click.x, click.y);
    const tail = await markerPick(page, "tail");
    const under = await pictureOf(page, click);
    expect(Math.hypot(tail.x - under.x, tail.y - under.y)).toBeLessThan(1);
  });

  test("desktop: a tip can be placed and nudged from the keyboard, its chip named Nose tip or Tail tip (WR-07)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a keyboard");
    const photo = await openPickView(page);
    const noseChip = page.getByRole("button", { name: "Nose tip" });
    const tailChip = page.getByRole("button", { name: "Tail tip" });
    await expect(noseChip).toBeVisible();
    await expect(tailChip).toBeVisible();

    // Enter on a tip that is not placed puts it at the middle of the picture on screen.
    await noseChip.focus();
    await expect(page.locator('[data-pick-marker="nose"]')).toHaveCount(0);
    await page.keyboard.press("Enter");
    const placed = await markerPick(page, "nose");
    expect(Math.abs(placed.x - photo.width / 2)).toBeLessThan(1);
    expect(Math.abs(placed.y - photo.height / 2)).toBeLessThan(1);
    await expectChips(page, "placed", "next");

    // Arrow keys move it a dot a press, ten with Shift; the page behind never scrolls.
    const scale = await stageScale(page);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    const right = await markerPick(page, "nose");
    expect((right.x - placed.x) * scale).toBeCloseTo(3, 1);
    expect(right.y).toBe(placed.y);
    await page.keyboard.press("Shift+ArrowUp");
    const up = await markerPick(page, "nose");
    expect((placed.y - up.y) * scale).toBeCloseTo(10, 1);
    expect(up.x).toBe(right.x);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    // An arrow on a tip that is not placed places it first; Space does the same as Enter on a placed one, doing nothing.
    await tailChip.focus();
    await page.keyboard.press("ArrowDown");
    const tail = await markerPick(page, "tail");
    expect(Math.abs(tail.x - photo.width / 2)).toBeLessThan(1);
    expect(Math.abs(tail.y - photo.height / 2)).toBeLessThan(1);
    await page.keyboard.press("Space");
    expect(await markerPick(page, "tail")).toEqual(tail);
    await expectChips(page, "placed", "placed");

    // A tip pushed past the picture's edge stops on it.
    await noseChip.focus();
    for (let i = 0; i < 80; i++) await page.keyboard.press("Shift+ArrowLeft");
    expect((await markerPick(page, "nose")).x).toBe(0);
  });

  test("desktop: a tip just clicked onto the photo takes the arrow keys without Tab, and nothing moves before a touch (quick 261220-j91)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a keyboard");
    const photo = await openPickView(page);

    // Before any tip is touched the arrows do nothing at all: no tip placed, nothing scrolled.
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Shift+ArrowLeft");
    await expect(page.locator("[data-pick-marker]")).toHaveCount(0);
    await expectChips(page, "next", "waiting");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    // Click the nose onto the photo: the keyboard's focus is in the view but on no chip, so no Tab was pressed.
    await pickPoint(page, photo.nose);
    const placed = await markerPick(page, "nose");
    const focus = await page.evaluate(() => {
      const active = document.activeElement;
      return {
        inView: !!active?.closest("[data-pick-tips]"),
        onChip: !!active?.closest("[data-pick-chip]"),
      };
    });
    expect(focus).toEqual({ inView: true, onChip: false });

    // The arrows move it a dot a press, ten with Shift.
    const scale = await stageScale(page);
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    const right = await markerPick(page, "nose");
    expect((right.x - placed.x) * scale).toBeCloseTo(3 * NUDGE_DOTS, 1);
    expect(right.y).toBe(placed.y);
    await page.keyboard.press("Shift+ArrowDown");
    const down = await markerPick(page, "nose");
    expect((down.y - right.y) * scale).toBeCloseTo(NUDGE_SHIFT_DOTS, 1);
    expect(down.x).toBe(right.x);

    // No tail was placed by any of it, and the page never scrolled.
    await expect(page.locator('[data-pick-marker="tail"]')).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("desktop: the arrows follow the last tip touched — the tail once placed, the nose once dragged, at any zoom — and stop when the view closes (quick 261220-j91)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a keyboard");
    const photo = await openPickView(page);
    await pickPoint(page, photo.nose);
    const nose = await markerPick(page, "nose");
    await pickPoint(page, photo.tail);
    const tail = await markerPick(page, "tail");
    const scale = await stageScale(page);

    // The tail was placed last, so the arrows move the tail and leave the nose alone.
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    const tailLeft = await markerPick(page, "tail");
    expect((tailLeft.x - tail.x) * scale).toBeCloseTo(-2 * NUDGE_DOTS, 1);
    expect(tailLeft.y).toBe(tail.y);
    expect(await markerPick(page, "nose")).toEqual(nose);

    // Drag the nose marker: now the arrows move the nose, and the tail stays put.
    const noseOnScreen = await screenOf(page, nose);
    await mouseDrag(page, noseOnScreen, { x: noseOnScreen.x + 15, y: noseOnScreen.y });
    const dragged = await markerPick(page, "nose");
    expect(dragged).not.toEqual(nose);
    await page.keyboard.press("ArrowUp");
    const noseUp = await markerPick(page, "nose");
    expect((noseUp.y - dragged.y) * scale).toBeCloseTo(-NUDGE_DOTS, 1);
    expect(noseUp.x).toBe(dragged.x);
    expect(await markerPick(page, "tail")).toEqual(tailLeft);

    // Zoomed in a step, Shift+arrow moves the nose ten dots at the new scale, and never zooms, pans or scrolls.
    await page.locator('[data-pick-zoom="in"]').click();
    await expect(zoomLevel(page)).toHaveText(`${1 + ZOOM_STEP}x`);
    await nextFrame(page);
    const zoomedScale = await stageScale(page);
    const corner = await screenOf(page, { x: 0, y: 0 });
    await page.keyboard.press("Shift+ArrowRight");
    const noseRight = await markerPick(page, "nose");
    expect((noseRight.x - noseUp.x) * zoomedScale).toBeCloseTo(NUDGE_SHIFT_DOTS, 1);
    expect(noseRight.y).toBe(noseUp.y);
    await expect(zoomLevel(page)).toHaveText(`${1 + ZOOM_STEP}x`);
    await nextFrame(page);
    const cornerAfter = await screenOf(page, { x: 0, y: 0 });
    expect(Math.hypot(cornerAfter.x - corner.x, cornerAfter.y - corner.y)).toBeLessThan(0.01);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await markerPick(page, "tail")).toEqual(tailLeft);

    // Once the view has closed, arrow keys change no pick.
    await page.locator("[data-pick-tips]").getByRole("button", { name: "Done" }).click();
    await expect(page.locator("[data-pick-tips]")).toHaveCount(0);
    const kept = await layerPicks(page);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await nextFrame(page);
    expect(await layerPicks(page)).toEqual(kept);
  });

  test("desktop: a chip focused or pressed makes its tip the one the arrows move; its own arrows move it once; Escape still cancels (quick 261220-j91)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a keyboard");
    const photo = await openPickView(page);
    await pickPoint(page, photo.nose);
    const nose = await markerPick(page, "nose");
    await pickPoint(page, photo.tail);
    const tail = await markerPick(page, "tail");
    const scale = await stageScale(page);
    const noseChip = page.getByRole("button", { name: "Nose tip" });
    const tailChip = page.getByRole("button", { name: "Tail tip" });
    const cancel = page.locator("[data-pick-tips]").getByRole("button", { name: PHOTO_GUIDE_COPY.cancel });

    // The tail was placed last, but focusing the nose chip makes the nose the one the arrows move, even once the
    // keyboard's focus has gone on to Cancel.
    await noseChip.focus();
    await cancel.focus();
    await page.keyboard.press("ArrowRight");
    const noseRight = await markerPick(page, "nose");
    expect((noseRight.x - nose.x) * scale).toBeCloseTo(NUDGE_DOTS, 1);
    expect(noseRight.y).toBe(nose.y);
    expect(await markerPick(page, "tail")).toEqual(tail);

    // A focused chip's own arrow moves its own tip exactly once, never twice.
    await tailChip.focus();
    await page.keyboard.press("ArrowDown");
    const tailDown = await markerPick(page, "tail");
    expect((tailDown.y - tail.y) * scale).toBeCloseTo(NUDGE_DOTS, 1);
    expect(tailDown.x).toBe(tail.x);
    expect(await markerPick(page, "nose")).toEqual(noseRight);

    // Escape still cancels the view.
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-pick-tips]")).toHaveCount(0);
  });

  test("desktop: a level line through each tip right across the view, the stringer past both, the loupe above the cursor at ×6 or more", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a mouse and its wheel");
    const photo = await openPickView(page);
    const box = await stageBox(page);

    // One tip: one level line, as wide as the stage, through the marker's centre; no stringer yet.
    await pickPoint(page, photo.nose);
    await expect(page.locator("[data-pick-level]")).toHaveCount(1);
    await expect(page.locator("[data-pick-stringer]")).toHaveCount(0);
    const noseOnScreen = await screenOf(page, await markerPick(page, "nose"));
    const level = await levelLineOnScreen(page, "nose");
    expect(Math.abs(level.left - box.x)).toBeLessThan(1);
    expect(Math.abs(level.right - (box.x + box.width))).toBeLessThan(1);
    expect(Math.abs(level.y - noseOnScreen.y)).toBeLessThan(1);

    // Both: two level lines, and a stringer whose ends lie past each marker along the line between them.
    await pickPoint(page, photo.tail);
    await expect(page.locator("[data-pick-level]")).toHaveCount(2);
    await expect(page.locator("[data-pick-stringer]")).toHaveCount(1);
    const tail = await markerPick(page, "tail");
    const tailOnScreen = await screenOf(page, tail);
    const tailLevel = await levelLineOnScreen(page, "tail");
    expect(Math.abs(tailLevel.y - tailOnScreen.y)).toBeLessThan(1);
    const ends = await stringerOnScreen(page);
    const along = { x: tailOnScreen.x - noseOnScreen.x, y: tailOnScreen.y - noseOnScreen.y };
    const dot = (a: PicturePoint, b: PicturePoint) => a.x * b.x + a.y * b.y;
    const fromNose = { x: ends.from.x - noseOnScreen.x, y: ends.from.y - noseOnScreen.y };
    const pastTail = { x: ends.to.x - tailOnScreen.x, y: ends.to.y - tailOnScreen.y };
    expect(Math.hypot(fromNose.x, fromNose.y)).toBeCloseTo(30, 0);
    expect(Math.hypot(pastTail.x, pastTail.y)).toBeCloseTo(30, 0);
    expect(dot(fromNose, along)).toBeLessThan(0);
    expect(dot(pastTail, along)).toBeGreaterThan(0);

    // Holding marker 2 at 1x: the loupe straight above the cursor, ×6, its picture six times the stage's.
    await page.mouse.move(tailOnScreen.x, tailOnScreen.y);
    await page.mouse.down();
    let loupe = await loupeOnScreen(page);
    // 85 dots round with a mouse: 25% over sketch 028's 68 (quick 261220-k0m).
    expect(loupe.radius).toBeCloseTo(85, 1);
    expect(Math.abs(loupe.centre.x - tailOnScreen.x)).toBeLessThan(1);
    expect(loupe.centre.y).toBeLessThan(tailOnScreen.y - loupe.radius);
    expect(loupe.label).toBe("×6");
    expect(loupe.ratio).toBeCloseTo(6, 1);
    expect(Math.abs(loupe.ratio - 6)).toBeLessThan(0.05);
    // Slid to the top of the stage, it drops below the cursor; brought back and let go, it is gone.
    const top = { x: tailOnScreen.x, y: box.y + 10 };
    await page.mouse.move(top.x, top.y, { steps: 6 });
    loupe = await loupeOnScreen(page);
    expect(loupe.centre.y).toBeGreaterThan(top.y + loupe.radius);
    await page.mouse.move(tailOnScreen.x, tailOnScreen.y, { steps: 6 });
    await page.mouse.up();
    await expect(page.locator("[data-pick-loupe]")).toHaveCount(0);
    const returned = await markerPick(page, "tail");
    expect(Math.hypot(returned.x - tail.x, returned.y - tail.y)).toBeLessThan(0.05);

    // At 3x it is still ×6 (its own factor 2); at 4x it is ×8 (still 2).
    const pointer = { x: Math.round(tailOnScreen.x), y: Math.round(tailOnScreen.y) };
    for (const [notches, level, label] of [
      [4, "3x", "×6"],
      [2, "4x", "×8"],
    ] as const) {
      await page.mouse.move(pointer.x, pointer.y);
      for (let i = 0; i < notches; i++) {
        await page.waitForTimeout(250);
        await page.mouse.wheel(0, -100);
      }
      await expect(zoomLevel(page)).toHaveText(level);
      await nextFrame(page);
      const held = await screenOf(page, await markerPick(page, "tail"));
      await page.mouse.move(held.x, held.y);
      await page.mouse.down();
      loupe = await loupeOnScreen(page);
      expect(loupe.label).toBe(label);
      expect(Math.abs(loupe.ratio - 2)).toBeLessThan(0.05);
      expect(Math.abs(loupe.centre.x - held.x)).toBeLessThan(1);
      await page.mouse.up();
      await expect(page.locator("[data-pick-loupe]")).toHaveCount(0);
    }
  });

  test("desktop, Slate: the level line's halo and its ink are both drawn", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one theme check is enough");
    await page.addInitScript((key) => window.localStorage.setItem(key, "slate"), THEME_STORAGE_KEY);
    const photo = await openPickView(page);
    await pickPoint(page, photo.nose);
    const drawn = await page.locator('[data-pick-level="nose"]').evaluate((g) => {
      const read = (selector: string) => {
        const line = g.querySelector(selector) as SVGLineElement;
        const style = getComputedStyle(line);
        const [r, gr, b] = (style.stroke.match(/[\d.]+/g) ?? []).map(Number);
        const matrix = line.getScreenCTM();
        return {
          stroke: style.stroke,
          luminance: 0.2126 * r + 0.7152 * gr + 0.0722 * b,
          width: parseFloat(style.strokeWidth) * (matrix ? Math.hypot(matrix.a, matrix.b) : 0),
          opacity: Number(style.opacity),
        };
      };
      return { halo: read("[data-pick-level-halo]"), ink: read("[data-pick-level-ink]") };
    });
    for (const part of [drawn.halo, drawn.ink]) {
      expect(part.stroke).toMatch(/^rgb/);
      expect(part.opacity).toBeGreaterThan(0.5);
    }
    // Slate's ground is dark and its ink light, so the light ink sits on a dark halo, wider than it.
    expect(drawn.halo.luminance).toBeLessThan(drawn.ink.luminance);
    expect(drawn.halo.width).toBeCloseTo(3.4, 1);
    expect(drawn.ink.width).toBeCloseTo(1.1, 1);
  });

  test("android: a touch slide shows the loupe at the finger's size", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "android", "touch driven through CDP (WebKit cannot be)");
    const photo = await openPickView(page);
    const cdp = await page.context().newCDPSession(page);
    const tailOnScreen = await screenOf(page, photo.tail);
    await touchTap(cdp, (await screenOf(page, photo.nose)).x, (await screenOf(page, photo.nose)).y);
    await touchTap(cdp, tailOnScreen.x, tailOnScreen.y);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: tailOnScreen.x, y: tailOnScreen.y, id: 0 }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: tailOnScreen.x + 4, y: tailOnScreen.y, id: 0 }],
    });
    const loupe = await loupeOnScreen(page);
    // 72.5 dots round on a finger: 25% over sketch 028's 58 (quick 261220-k0m).
    expect(loupe.radius).toBeCloseTo(72.5, 1);
    expect(Math.abs(loupe.centre.x - (tailOnScreen.x + 4))).toBeLessThan(1);
    expect(loupe.label).toBe("×6");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.locator("[data-pick-loupe]")).toHaveCount(0);
    // A phone has no arrow keys, so no chip is ringed for them (quick 261220-k0m).
    await expect(page.locator('[data-pick-marker="tail"]')).toHaveCount(1);
    await expect(page.locator("[data-arrow-keys]")).toHaveCount(0);
  });

  test("desktop: the founder's words at every moment, the mouse's hint, and the chips follow", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a mouse");
    const photo = await openPickView(page);
    const instruction = page.locator("[data-pick-instruction]");
    await expect(page.locator("[data-pick-hint]")).toHaveText(PHOTO_GUIDE_COPY.hintFine);
    // The wording the founder approved on 2026-12-20, pinned to his approval and not just to the copy file.
    await expect(page.locator("[data-pick-hint]")).toHaveText(
      "Scroll or use + to zoom in on a tip; drag the photo to move it. The arrow keys nudge the last tip you touched \u2014 hold Shift for bigger steps.",
    );
    const noseChip = page.locator('[data-pick-chip="nose"]');
    const tailChip = page.locator('[data-pick-chip="tail"]');
    const borderOf = (chip: typeof noseChip) => chip.evaluate((el) => getComputedStyle(el).borderTopColor);

    await expect(instruction).toHaveText(PHOTO_GUIDE_COPY.tapNose);
    await expectChips(page, "next", "waiting");
    // Before any tip is touched, no chip is ringed for the arrow keys (quick 261220-k0m).
    await expect(page.locator("[data-arrow-keys]")).toHaveCount(0);
    // Held down on empty picture a mouse press is a click or a drag of the photo, so nothing is placed until it is let go.
    const nose = await screenOf(page, photo.nose);
    await page.mouse.move(nose.x, nose.y);
    await page.mouse.down();
    await expect(instruction).toHaveText(PHOTO_GUIDE_COPY.tapNose);
    await expectChips(page, "next", "waiting");
    await page.mouse.up();
    await expect(instruction).toHaveText(PHOTO_GUIDE_COPY.tapTail);
    await expectChips(page, "placed", "next");
    // The nose just clicked takes the arrows: its chip wears the same accent ring as the tail's "next" chip.
    await expect(noseChip).toHaveAttribute("data-arrow-keys", "true");
    await expect(tailChip).not.toHaveAttribute("data-arrow-keys", /.*/);
    expect(await borderOf(noseChip)).toBe(await borderOf(tailChip));

    const tail = await screenOf(page, photo.tail);
    await page.mouse.move(tail.x, tail.y);
    await page.mouse.down();
    await expect(instruction).toHaveText(PHOTO_GUIDE_COPY.tapTail);
    await expectChips(page, "placed", "next");
    await page.mouse.up();
    await expect(instruction).toHaveText(PHOTO_GUIDE_COPY.fineTune);
    await expectChips(page, "placed", "placed");
    // The tail placed: the ring moves to the tail, and it is the only ring drawn.
    await expect(tailChip).toHaveAttribute("data-arrow-keys", "true");
    await expect(noseChip).not.toHaveAttribute("data-arrow-keys", /.*/);
    const ringed = await borderOf(tailChip);
    expect(await borderOf(noseChip)).not.toBe(ringed);

    // Sliding the nose again later reads the nose's slide line, and the ring goes back to the nose.
    await page.mouse.move(nose.x, nose.y);
    await page.mouse.down();
    await expect(instruction).toHaveText(PHOTO_GUIDE_COPY.slideNose);
    await expectChips(page, "next", "placed");
    await expect(noseChip).toHaveAttribute("data-arrow-keys", "true");
    await page.mouse.up();
    await expect(instruction).toHaveText(PHOTO_GUIDE_COPY.fineTune);
    await expect(noseChip).toHaveAttribute("data-arrow-keys", "true");
    await expect(tailChip).not.toHaveAttribute("data-arrow-keys", /.*/);
    expect(await borderOf(noseChip)).toBe(ringed);
  });

  test("desktop: the mouse's hint is one line in a wide window and wraps cleanly in a narrow one (quick 261220-k0m)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a mouse");
    const hint = page.locator("[data-pick-hint]");
    const measure = async () => {
      // WebKit can answer no box for a moment after a resize: read until it does.
      await expect.poll(async () => (await hint.boundingBox()) !== null).toBe(true);
      return hint.evaluate((el) => {
        const row = el.parentElement?.parentElement;
        const style = getComputedStyle(el);
        return {
          height: el.getBoundingClientRect().height,
          lineHeight: parseFloat(style.lineHeight),
          rowScrolls: row ? row.scrollWidth > row.clientWidth : true,
          viewScrolls: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });
    };
    await page.setViewportSize({ width: 1600, height: 900 });
    await openPickView(page);
    await expect(hint).toHaveText(PHOTO_GUIDE_COPY.hintFine);
    let read = await measure();
    expect(read.height, JSON.stringify(read)).toBeLessThanOrEqual(1.5 * read.lineHeight);
    const wide = read;

    await page.setViewportSize({ width: 700, height: 800 });
    await expect.poll(async () => (await measure()).height).toBeGreaterThan(1.5 * wide.lineHeight);
    read = await measure();
    expect(read.rowScrolls, JSON.stringify(read)).toBe(false);
    expect(read.viewScrolls, JSON.stringify(read)).toBe(false);
    testInfo.annotations.push({ type: "hint", description: JSON.stringify({ wide, narrow: read }) });
  });

  test("desktop: a swallow tail reads the very same words", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a mouse");
    const photo = await openPickView(page, { tail: "swallow" });
    const instruction = page.locator("[data-pick-instruction]");
    await expect(instruction).toHaveText(PHOTO_GUIDE_COPY.tapNose);
    await pickPoint(page, photo.nose);
    await expect(instruction).toHaveText(PHOTO_GUIDE_COPY.tapTail);
    const tail = await screenOf(page, photo.tail);
    await page.mouse.move(tail.x, tail.y);
    await page.mouse.down();
    await expect(instruction).toHaveText(PHOTO_GUIDE_COPY.tapTail);
    await page.mouse.up();
    await expect(instruction).toHaveText(PHOTO_GUIDE_COPY.fineTune);
  });

  test("desktop: Pick the Tips Again starts from the last marks; Cancel keeps them; Done keeps the one not moved; the drawing's own drag points still work", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "a mouse");
    await openTemplate(page);
    const photo = await madeUpBoardPhoto(page);
    await tracePhoto(page, photo);
    const first = await layerPicks(page);

    // Opened again: both marks exactly where they were left, both level lines and the stringer, Done on.
    await pickAgain(page);
    expect(await markerPick(page, "nose")).toEqual(first.nose);
    expect(await markerPick(page, "tail")).toEqual(first.tail);
    await expect(page.locator("[data-pick-level]")).toHaveCount(2);
    await expect(page.locator("[data-pick-stringer]")).toHaveCount(1);
    await expect(page.locator("[data-pick-instruction]")).toHaveText(PHOTO_GUIDE_COPY.fineTune);
    await expectChips(page, "placed", "placed");
    const done = page.locator("[data-pick-tips]").getByRole("button", { name: "Done" });
    await expect(done).toBeEnabled();
    // Done without touching anything answers the very same picks.
    await done.click();
    await expect(page.locator("[data-pick-tips]")).toHaveCount(0);
    expect(await layerPicks(page)).toEqual(first);

    // Slid, then Cancel: nothing changes.
    await pickAgain(page);
    const tailOnScreen = await screenOf(page, first.tail);
    await mouseDrag(page, tailOnScreen, { x: tailOnScreen.x + 15, y: tailOnScreen.y });
    expect((await markerPick(page, "tail")).x).not.toBe(first.tail.x);
    await page.locator("[data-pick-tips]").getByRole("button", { name: "Cancel" }).click();
    await expect(page.locator("[data-pick-tips]")).toHaveCount(0);
    expect(await layerPicks(page)).toEqual(first);

    // Slid, then Done: the tail's pick changes and the nose's does not, and the picture still registers.
    await pickAgain(page);
    await mouseDrag(page, await screenOf(page, first.tail), { x: tailOnScreen.x + 15, y: tailOnScreen.y });
    const moved = await markerPick(page, "tail");
    await page.locator("[data-pick-tips]").getByRole("button", { name: "Done" }).click();
    await expect(page.locator("[data-pick-tips]")).toHaveCount(0);
    const second = await layerPicks(page);
    expect(second.nose).toEqual(first.nose);
    expect(second.tail).toEqual(moved);
    expect(second.tail).not.toEqual(first.tail);
    await expect
      .poll(async () => {
        const r = await photoRegistration(page);
        return Math.max(r.nose, r.tail);
      })
      .toBeLessThan(1);

    // On the drawing itself the picture cannot be dragged: a drag across it changes no pick.
    const drawing = page.locator('svg:has([data-board-silhouette="outline"])');
    const box = await drawing.boundingBox();
    if (!box) throw new Error("no drawing");
    const across = { x: box.x + box.width * 0.85, y: box.y + box.height * 0.62 };
    await mouseDrag(page, across, { x: across.x - 60, y: across.y - 30 }, 6);
    expect(await layerPicks(page)).toEqual(second);

    // And the template's own drag points still work with a picture in: the widepoint moves Offset.
    const offset = page.getByText(/^Offset — /);
    const before = await offset.textContent();
    const widepoint = await page.locator('[data-drag-target="widepoint"]').evaluate((el) => {
      const circle = el as SVGCircleElement;
      const matrix = circle.getScreenCTM();
      if (!matrix) throw new Error("no screen matrix");
      const at = new DOMPoint(circle.cx.baseVal.value, circle.cy.baseVal.value).matrixTransform(matrix);
      return { x: at.x, y: at.y };
    });
    await mouseDrag(page, widepoint, { x: widepoint.x, y: widepoint.y - 40 }, 8);
    await expect(offset).not.toHaveText(before ?? "");
    expect(await layerPicks(page)).toEqual(second);
  });

  test("android: the touch hint, and Cancel and Done thumb-sized", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "android", "a coarse pointer");
    await openPickView(page);
    await expect(page.locator("[data-pick-hint]")).toHaveText(PHOTO_GUIDE_COPY.hintCoarse);
    for (const name of ["Cancel", "Done"]) {
      const box = await page.locator("[data-pick-tips]").getByRole("button", { name }).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    }
  });

  for (const size of [
    { width: 844, height: 390 },
    { width: 863, height: 360 },
  ]) {
    test(`phones held sideways (${size.width}x${size.height}): the stage keeps at least half the window, the foot's two notes drawn`, async ({
      page,
    }, testInfo) => {
      test.skip(testInfo.project.name === "desktop", "the two phones");
      await page.setViewportSize(size);
      await openPickView(page);
      const stage = await stageBox(page);
      testInfo.annotations.push({ type: "stage height", description: `${stage.height} of ${size.height}` });
      expect(stage.height).toBeGreaterThanOrEqual(size.height / 2);
      const view = page.locator("[data-pick-tips]");
      for (const note of ["[data-photo-length-note]", "[data-photo-privacy-note]"]) {
        const box = await view.locator(note).boundingBox();
        expect(box).not.toBeNull();
        expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(size.height + 0.5);
        expect(box?.height ?? 0).toBeGreaterThan(0);
      }
    });
  }

  test("iphone: turning the phone in the middle of a pick keeps both marks", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "iphone", "an iPhone turned on its side");
    const photo = await openPickView(page);
    await pickPoint(page, photo.nose);
    await pickPoint(page, photo.tail);
    const nose = await markerPick(page, "nose");
    const tail = await markerPick(page, "tail");
    await page.setViewportSize({ width: 844, height: 390 });
    await nextFrame(page);
    expect(await markerPick(page, "nose")).toEqual(nose);
    expect(await markerPick(page, "tail")).toEqual(tail);
    // Both still drawn on the picture inside the stage, which re-fitted to the new shape.
    const stage = await stageBox(page);
    for (const pick of [nose, tail]) {
      const at = await screenOf(page, pick);
      expect(at.x).toBeGreaterThanOrEqual(stage.x);
      expect(at.x).toBeLessThanOrEqual(stage.x + stage.width);
      expect(at.y).toBeGreaterThanOrEqual(stage.y);
      expect(at.y).toBeLessThanOrEqual(stage.y + stage.height);
    }
    await expect(page.locator("[data-pick-tips]").getByRole("button", { name: "Done" })).toBeEnabled();
  });
});

/** The chips' states, nose then tail. */
async function expectChips(page: Page, nose: string, tail: string): Promise<void> {
  await expect(page.locator('[data-pick-chip="nose"]')).toHaveAttribute("data-state", nose);
  await expect(page.locator('[data-pick-chip="tail"]')).toHaveAttribute("data-state", tail);
}

/** The picks the drawing's picture layer holds, at full precision. */
async function layerPicks(page: Page): Promise<{ nose: PicturePoint; tail: PicturePoint }> {
  const layer = page.locator("[data-photo-layer]");
  await expect(layer).toHaveCount(1);
  const read = async (name: string) => {
    const [x, y] = ((await layer.getAttribute(name)) ?? "").split(",").map(Number);
    return { x, y };
  };
  return { nose: await read("data-photo-nose"), tail: await read("data-photo-tail") };
}

/** Opens the Camera's menu and presses Pick the Tips Again, then waits for the view. */
async function pickAgain(page: Page): Promise<void> {
  await openPhotoMenu(page);
  await page.locator('[data-photo-row="again"]').click();
  await pickViewSettled(page);
}

/** A level line's two ends and its height on screen, through the ink line's own screen matrix. */
async function levelLineOnScreen(page: Page, which: "nose" | "tail") {
  return page.locator(`[data-pick-level="${which}"] [data-pick-level-ink]`).evaluate((el) => {
    const line = el as SVGLineElement;
    const matrix = line.getScreenCTM();
    if (!matrix) throw new Error("no screen matrix");
    const n = (name: string) => Number(line.getAttribute(name));
    const a = new DOMPoint(n("x1"), n("y1")).matrixTransform(matrix);
    const b = new DOMPoint(n("x2"), n("y2")).matrixTransform(matrix);
    return { left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), y: (a.y + b.y) / 2 };
  });
}

/** The dashed stringer's two ends on screen. */
async function stringerOnScreen(page: Page) {
  return page.locator("[data-pick-stringer-ink]").evaluate((el) => {
    const line = el as SVGLineElement;
    const matrix = line.getScreenCTM();
    if (!matrix) throw new Error("no screen matrix");
    const n = (name: string) => Number(line.getAttribute(name));
    const a = new DOMPoint(n("x1"), n("y1")).matrixTransform(matrix);
    const b = new DOMPoint(n("x2"), n("y2")).matrixTransform(matrix);
    return { from: { x: a.x, y: a.y }, to: { x: b.x, y: b.y } };
  });
}

/**
 * The loupe as drawn: its centre and radius on screen (through its ring's screen matrix), its label, and how much
 * larger its picture is drawn than the stage's (the ratio of the two images' own screen scales).
 */
async function loupeOnScreen(page: Page) {
  await expect(page.locator("[data-pick-loupe]")).toHaveCount(1);
  return page.evaluate(() => {
    const ring = document.querySelector("[data-pick-loupe-ring]") as SVGCircleElement;
    const loupeImage = document.querySelector("[data-pick-loupe-image]") as SVGGraphicsElement;
    const stageImage = document.querySelector("[data-pick-image]") as SVGGraphicsElement;
    const ringMatrix = ring.getScreenCTM();
    const loupeMatrix = loupeImage.getScreenCTM();
    const stageMatrix = stageImage.getScreenCTM();
    if (!ringMatrix || !loupeMatrix || !stageMatrix) throw new Error("no screen matrix");
    const centre = new DOMPoint(Number(ring.getAttribute("cx")), Number(ring.getAttribute("cy"))).matrixTransform(ringMatrix);
    return {
      centre: { x: centre.x, y: centre.y },
      radius: Number(ring.getAttribute("r")) * Math.hypot(ringMatrix.a, ringMatrix.b),
      label: document.querySelector("[data-pick-loupe-label]")?.textContent ?? "",
      ratio: Math.hypot(loupeMatrix.a, loupeMatrix.b) / Math.hypot(stageMatrix.a, stageMatrix.b),
    };
  });
}
