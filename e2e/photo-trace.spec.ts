import { expect, test, type Page } from "@playwright/test";
import { exifRotatedJpeg, type FilePayload } from "./helpers/brand-pictures";
import { dismissStrips, setMetricUnits } from "./helpers/guide";
import {
  choosePhoto,
  madeUpBoardPhoto,
  openPhotoMenu,
  photoRegistration,
  pickPoint,
  pickViewSettled,
  recordFileBodies,
  tracePhoto,
  type PicturePoint,
} from "./helpers/photo";

/**
 * Phase 23, plan 23-01 — the tracer for the photo guide. A shaper presses the Camera at the left end of TEMPLATE's
 * toolbar, chooses a picture, taps the nose tip and the tail's end, presses Done, and the picture sits under the outline
 * with its picked tips on the drawing's tips — measured here in screen dots, through the picture's own screen matrix and
 * the outline's own, on a computer, on both phones and with the board turned on its side. Signed out throughout (D-14).
 *
 * Every picture is a made-up board drawn in the page at test time; none is a real photo and none is a committed file.
 */

/** One screen dot: the registration the founder's rule asks for (D-10). */
const ONE_DOT = 1;

async function openTemplate(page: Page): Promise<void> {
  await page.goto("/design/outline");
  await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
  await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
}

async function expectRegistered(page: Page): Promise<{ nose: number; tail: number }> {
  let last = { nose: Number.NaN, tail: Number.NaN };
  // The drawing settles over a frame or two after a change (its frame is measured), so the reading is polled.
  await expect
    .poll(async () => {
      last = await photoRegistration(page);
      return Math.max(last.nose, last.tail);
    })
    .toBeLessThan(ONE_DOT);
  return last;
}

/** The accessible names of the visible toolbar buttons, in the page's order (the corner first). */
async function toolbarNames(page: Page): Promise<string[]> {
  return page
    .locator("[data-viewer-toolbar]:visible button:visible")
    .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label") ?? ""));
}

/** The red block's screen point and the drawing's nose and tail on screen, all through their own screen matrices. */
async function blockAgainstStringer(page: Page, block: PicturePoint) {
  return page.locator("[data-photo-layer]").evaluate((layer, b) => {
    const svg = (layer as SVGGElement).ownerSVGElement;
    const silhouette = svg?.querySelector<SVGGraphicsElement>('[data-board-silhouette="outline"]');
    const image = layer.querySelector<SVGGraphicsElement>("[data-photo-image]");
    const boardMatrix = silhouette?.getScreenCTM();
    const imageMatrix = image?.getScreenCTM();
    if (!silhouette || !boardMatrix || !imageMatrix) throw new Error("no drawing");
    const box = silhouette.getBBox();
    const nose = new DOMPoint(box.x + box.width / 2, box.y).matrixTransform(boardMatrix);
    const tail = new DOMPoint(box.x + box.width / 2, box.y + box.height).matrixTransform(boardMatrix);
    const at = new DOMPoint(b.x, b.y).matrixTransform(imageMatrix);
    return { nose: { x: nose.x, y: nose.y }, tail: { x: tail.x, y: tail.y }, block: { x: at.x, y: at.y } };
  }, block);
}

/** Which side of the line nose → tail a point lies on (the sign of the cross product). */
function side(nose: PicturePoint, tail: PicturePoint, p: PicturePoint): number {
  return Math.sign((tail.x - nose.x) * (p.y - nose.y) - (tail.y - nose.y) * (p.x - nose.x));
}

/** The stored picture, fetched from its object URL inside the page and decoded there: its size and two pixels. */
async function storedPicture(page: Page, selector: string) {
  return page.locator(selector).evaluate(async (el) => {
    const href = el.getAttribute("href") ?? "";
    const blob = await (await fetch(href)).blob();
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("no 2d context");
      context.drawImage(image, 0, 0);
      const pixel = (x: number, y: number) => Array.from(context.getImageData(x, y, 1, 1).data.slice(0, 3));
      return {
        type: blob.type,
        bytes: blob.size,
        width: image.naturalWidth,
        height: image.naturalHeight,
        centre: pixel(Math.floor(image.naturalWidth / 2), Math.floor(image.naturalHeight / 2)),
        corner: pixel(2, 2),
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  });
}

/** The board's live length as TEMPLATE's own Board Length heading reads it ("6'0\"", "218.4 cm"). */
async function boardLengthLabel(page: Page): Promise<string> {
  const heading = page.getByText(/^Board Length — /);
  await expect(heading).toBeVisible();
  const text = (await heading.textContent()) ?? "";
  return text.replace(/^Board Length — /, "").trim();
}

function expectColour(actual: number[], expected: [number, number, number], margin: number) {
  for (let i = 0; i < 3; i++) expect(Math.abs(actual[i] - expected[i])).toBeLessThanOrEqual(margin);
}

test.describe("the photo guide's tracer (Phase 23, 23-01)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissStrips(page);
  });

  test("desktop: the Camera is leftmost; an upright board registers within a dot, upright and turned; nothing is sent", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    // Playwright cannot see a body that is a file; this sees one handed to fetch, XHR or sendBeacon (WR-01).
    const sentFiles = recordFileBodies(page);
    await openTemplate(page);

    // D-01: the Camera is the last toolbar button in the page and the first from the left.
    const names = await toolbarNames(page);
    expect(names.at(-1)).toBe("Trace a Photo");
    const lefts = await page
      .locator("[data-viewer-toolbar]:visible button:visible")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().left));
    expect(lefts.at(-1)).toBe(Math.min(...lefts));

    // (6) From the moment the file is chosen, every request body is kept.
    const bodies: Buffer[] = [];
    page.on("request", (request) => {
      const body = request.postDataBuffer();
      if (body) bodies.push(body);
    });

    const photo = await madeUpBoardPhoto(page);
    await tracePhoto(page, photo);
    const upright = await expectRegistered(page);
    testInfo.annotations.push({ type: "registration upright", description: JSON.stringify(upright) });

    // The picture is drawn before the outline, so it sits behind it.
    const before = await page.locator("[data-photo-layer]").evaluate((layer) => {
      const silhouette = (layer as SVGGElement).ownerSVGElement?.querySelector('[data-board-silhouette="outline"]');
      return !!silhouette && (layer.compareDocumentPosition(silhouette) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    });
    expect(before).toBe(true);
    // No colour treatment on the picture (D-13).
    const treatment = await page
      .locator("[data-photo-image]")
      .evaluate((el) => ({ filter: getComputedStyle(el).filter, blend: getComputedStyle(el).mixBlendMode }));
    expect(treatment).toEqual({ filter: "none", blend: "normal" });

    // D-11: Rotate turns the board on its side and the picture goes with it.
    await page.getByRole("button", { name: "Rotate the board to horizontal" }).click();
    await expect(page.getByRole("button", { name: "Rotate the board to vertical" })).toBeVisible();
    const turned = await expectRegistered(page);
    testInfo.annotations.push({ type: "registration after Rotate", description: JSON.stringify(turned) });

    // (6) Nothing sent carries the picture: all the request bodies together are smaller than the stored picture, and
    // none opens with a JPEG's or a PNG's bytes.
    const stored = await storedPicture(page, "[data-photo-image]");
    const total = bodies.reduce((sum, body) => sum + body.length, 0);
    expect(total).toBeLessThan(stored.bytes);
    for (const body of bodies) {
      expect(body.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))).toBe(false);
      expect(body.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
    }
    expect(sentFiles(), "no file, form, raw bytes or stream was handed to fetch, XHR or sendBeacon").toEqual([]);
    testInfo.annotations.push({ type: "request bodies", description: `${bodies.length} bodies, ${total} bytes; picture ${stored.bytes} bytes` });
  });

  test("desktop: a picture turned 37° and one upside down register the same way, and nothing is mirrored", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await openTemplate(page);

    for (const turn of [0, 37, 180]) {
      const photo = await madeUpBoardPhoto(page, { turnDegrees: turn });
      await tracePhoto(page, photo);
      const reading = await expectRegistered(page);
      testInfo.annotations.push({ type: `registration turned ${turn}°`, description: JSON.stringify(reading) });

      // The red block was drawn right of the nose in the board's own frame; on the upright drawing it lies right of the
      // stringer, and on the same side of it as in the picture — so the fit never mirrors.
      const onScreen = await blockAgainstStringer(page, photo.block);
      expect(onScreen.block.x).toBeGreaterThan(onScreen.nose.x);
      expect(side(onScreen.nose, onScreen.tail, onScreen.block)).toBe(side(photo.nose, photo.tail, photo.block));
    }
  });

  test("desktop: Cancel throws a first upload away, keeps a replaced picture, and keeps the last picks", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await openTemplate(page);
    const photo = await madeUpBoardPhoto(page);
    const pickView = page.locator("[data-pick-tips]");

    // Cancel on a first pick: nothing under the drawing, and the menu still offers an upload.
    await choosePhoto(page, photo.file);
    await pickViewSettled(page);
    await pickPoint(page, photo.nose);
    await pickView.getByRole("button", { name: "Cancel" }).click();
    await expect(pickView).toHaveCount(0);
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await openPhotoMenu(page);
    await expect(page.locator('[data-photo-row="upload"]')).toHaveText("Upload Photo…");
    await expect(page.locator('[data-photo-row="again"]')).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-photo-menu]")).toHaveCount(0);

    // After a trace, Replace Photo… then Cancel keeps the same picture.
    await tracePhoto(page, photo);
    const url = await page.locator("[data-photo-image]").getAttribute("href");
    const picks = await page.locator("[data-photo-layer]").evaluate((el) => [el.getAttribute("data-photo-nose"), el.getAttribute("data-photo-tail")]);
    const other = await madeUpBoardPhoto(page, { turnDegrees: 37 });
    await openPhotoMenu(page);
    await expect(page.locator('[data-photo-row="upload"]')).toHaveText("Replace Photo…");
    await choosePhoto(page, other.file);
    await pickViewSettled(page);
    await pickView.getByRole("button", { name: "Cancel" }).click();
    await expect(pickView).toHaveCount(0);
    await expect(page.locator("[data-photo-image]")).toHaveAttribute("href", url ?? "");

    // Pick the Tips Again then Cancel keeps the same picks; the view opened with both tips where they were left.
    await openPhotoMenu(page);
    await page.locator('[data-photo-row="again"]').click();
    await pickViewSettled(page);
    await expect(page.locator("[data-pick-marker]")).toHaveCount(2);
    await expect(pickView.getByRole("button", { name: "Done" })).toBeEnabled();
    await page.keyboard.press("Escape");
    await expect(pickView).toHaveCount(0);
    const after = await page.locator("[data-photo-layer]").evaluate((el) => [el.getAttribute("data-photo-nose"), el.getAttribute("data-photo-tail")]);
    expect(after).toEqual(picks);
    await expect(page.locator("[data-photo-image]")).toHaveAttribute("href", url ?? "");
  });

  test("desktop: a file that is not a picture gives one plain line in the menu and opens nothing", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await openTemplate(page);
    const notAPicture: FilePayload = { name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a picture\n", "utf8") };
    await choosePhoto(page, notAPicture);
    const line = page.locator("[data-photo-problem]");
    await expect(line).toHaveText("That file couldn't be opened as a picture. Try a JPEG or a PNG.");
    await expect(line).toHaveCount(1);
    await expect(page.locator("[data-pick-tips]")).toHaveCount(0);
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await expect(page.locator('[data-photo-row="upload"]')).toHaveText("Upload Photo…");
  });

  test("desktop: a picture file the browser cannot open does not send the shaper to try a JPEG (WR-04)", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await openTemplate(page);
    const damaged: FilePayload = { name: "board.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a picture\n", "utf8") };
    await choosePhoto(page, damaged);
    const line = page.locator("[data-photo-problem]");
    await expect(line).toHaveText("That picture couldn't be opened here. It may be very large or damaged — try a smaller copy of it.");
    await expect(page.locator("[data-pick-tips]")).toHaveCount(0);
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
  });

  test("desktop: a picture over 3072 pixels is kept at 3072 on its long edge, upright, and registers (WR-04)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await openTemplate(page);
    const made = await madeUpBoardPhoto(page, { width: 4000, height: 2400, type: "jpeg" });
    // The picks are made in the stored picture's pixels, which are 3072 / 4000 of the file's.
    const k = 3072 / 4000;
    const photo = {
      ...made,
      nose: { x: made.nose.x * k, y: made.nose.y * k },
      tail: { x: made.tail.x * k, y: made.tail.y * k },
    };
    await tracePhoto(page, photo);
    const stored = await storedPicture(page, "[data-photo-image]");
    expect(stored.width).toBe(3072);
    expect(stored.height).toBe(1843);
    await expectRegistered(page);
  });

  test("desktop: the length note reads the live length, follows the slider, and the picture follows the tips", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await openTemplate(page);

    // The note in the menu, with the privacy line under it, before any picture is in.
    const length = await boardLengthLabel(page);
    await openPhotoMenu(page);
    const menu = page.locator("[data-photo-menu]");
    await expect(menu.locator("[data-photo-length-note]")).toContainText(`(it is ${length} now)`);
    await expect(menu.locator("[data-photo-length-note] b")).toHaveText(length);
    await expect(menu.locator("[data-photo-privacy-note]")).toHaveText(
      "The photo stays on this device only and is never saved with the board.",
    );
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);

    // The same two lines at the foot of the Pick the Tips view.
    const photo = await madeUpBoardPhoto(page);
    await choosePhoto(page, photo.file);
    await pickViewSettled(page);
    const pickView = page.locator("[data-pick-tips]");
    await expect(pickView.locator("[data-photo-length-note]")).toContainText(`(it is ${length} now)`);
    await expect(pickView.locator("[data-photo-privacy-note]")).toBeVisible();
    await pickPoint(page, photo.nose);
    await pickPoint(page, photo.tail);
    await pickView.getByRole("button", { name: "Done" }).click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(1);
    await expectRegistered(page);

    // A longer board: the note follows, and the picture is fitted again to the new tips (D-10).
    const slider = page.getByRole("slider", { name: "Board Length" });
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => boardLengthLabel(page)).not.toBe(length);
    const longer = await boardLengthLabel(page);
    const reading = await expectRegistered(page);
    testInfo.annotations.push({ type: `registration after ${length} → ${longer}`, description: JSON.stringify(reading) });
    await openPhotoMenu(page);
    await expect(menu.locator("[data-photo-length-note]")).toContainText(`(it is ${longer} now)`);
  });

  test("desktop: a Metric shaper's length note reads centimetres", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    await setMetricUnits(page);
    await openTemplate(page);
    // The saved pick is read once the page wakes up, so the heading is polled until it reads centimetres.
    await expect.poll(() => boardLengthLabel(page)).toMatch(/^\d+\.\d cm$/);
    const length = await boardLengthLabel(page);
    await openPhotoMenu(page);
    await expect(page.locator("[data-photo-menu] [data-photo-length-note]")).toContainText(`(it is ${length} now)`);
  });

  test("phones: the Camera is drawn with a 44-dot touch box, and a trace registers within a dot", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "phone projects only");
    await openTemplate(page);
    const button = page.locator("[data-photo-guide-button]");
    const touchBox = await button.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const after = getComputedStyle(el, "::after");
      const grow = (side: string) => Math.max(0, -parseFloat(side) || 0);
      return {
        width: rect.width + grow(after.left) + grow(after.right),
        height: rect.height + grow(after.top) + grow(after.bottom),
      };
    });
    expect(touchBox.width).toBeGreaterThanOrEqual(44);
    expect(touchBox.height).toBeGreaterThanOrEqual(44);
    const names = await toolbarNames(page);
    expect(names.at(-1)).toBe("Trace a Photo");

    const photo = await madeUpBoardPhoto(page);
    await tracePhoto(page, photo);
    const reading = await expectRegistered(page);
    testInfo.annotations.push({ type: `registration ${testInfo.project.name}`, description: JSON.stringify(reading) });
  });

  for (const path of ["bitmap", "image element"] as const) {
    test(`a phone photo stored on its side shows upright (${path})`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name === "android", "Chromium on the desktop project and WebKit on the iPhone");
      if (path === "image element") {
        // createImageBitmap refuses any options, which drives the loader to its image-element fallback.
        await page.addInitScript(() => {
          const original = window.createImageBitmap.bind(window);
          const w = window as unknown as { __photoBitmapRefused: number };
          w.__photoBitmapRefused = 0;
          window.createImageBitmap = ((...args: Parameters<typeof createImageBitmap>) => {
            if (args.length > 1) {
              w.__photoBitmapRefused += 1;
              throw new TypeError("options refused");
            }
            return original(...args);
          }) as typeof createImageBitmap;
        });
      }
      await openTemplate(page);
      const turned = await exifRotatedJpeg(page);
      await choosePhoto(page, turned);
      await pickViewSettled(page);

      const image = page.locator("[data-pick-image]");
      await expect(image).toHaveAttribute("width", "200");
      await expect(image).toHaveAttribute("height", "400");
      const stored = await storedPicture(page, "[data-pick-image]");
      expect(stored.type).toBe("image/jpeg");
      expect({ width: stored.width, height: stored.height }).toEqual({ width: 200, height: 400 });
      expectColour(stored.centre, [0x0c, 0x54, 0x5c], 24);
      expectColour(stored.corner, [255, 255, 255], 24);
      if (path === "image element") {
        expect(await page.evaluate(() => (window as unknown as { __photoBitmapRefused: number }).__photoBitmapRefused)).toBeGreaterThan(0);
      }
      testInfo.annotations.push({ type: `upright by ${path}`, description: JSON.stringify(stored) });
      await page.locator("[data-pick-tips]").getByRole("button", { name: "Cancel" }).click();
    });
  }
});

/**
 * Phase 23, plan 23-05 (D-11, D-10, D-21) — the picture stays on the outline's tips through every view change, measured
 * rather than assumed: zoom by the buttons, by the wheel and by fingers, a pan, Wide View, Rotate and their mixes, and a
 * change of length, on a computer, on an upright phone and on a phone held sideways. At 4x the distances are read in
 * screen dots like the rest, so a quarter-dot error at 1x would show as a whole dot there. In three of the states a
 * template drag point that lies over the picture is dragged and its label must change, so the picture never takes a
 * pointer.
 */
test.describe("lined up through every view change (Phase 23, 23-05)", () => {
  test.beforeEach(async ({ page }) => {
    await dismissStrips(page);
  });

  /** TEMPLATE's VIEWER drawing: the svg holding the board's outline. */
  const viewerSvg = (page: Page) => page.locator("svg", { has: page.locator('[data-board-silhouette="outline"]') }).first();
  const zoomLevel = (page: Page) => page.locator("[data-viewer-zoom] [data-zoom-level]");

  /** The largest distance seen in each state, in screen dots, for the record. */
  function recorder(testInfo: { annotations: { type: string; description?: string }[] }) {
    const seen: Record<string, number> = {};
    return {
      seen,
      async check(page: Page, state: string) {
        const reading = await expectRegistered(page);
        seen[state] = Math.max(reading.nose, reading.tail);
        testInfo.annotations.push({ type: `registration ${state}`, description: JSON.stringify(reading) });
      },
    };
  }

  async function zoomInTo(page: Page, level: string) {
    const plus = page.locator("[data-viewer-zoom]").getByRole("button", { name: "Zoom in" });
    for (let i = 0; i < 20 && (await zoomLevel(page).textContent()) !== level; i++) await plus.click();
    await expect(zoomLevel(page)).toHaveText(level);
  }

  async function backTo1x(page: Page) {
    const reset = page.locator("[data-viewer-zoom]").getByRole("button", { name: "Back to 1x — the whole drawing" });
    if (await reset.isEnabled()) await reset.click();
    await expect(zoomLevel(page)).toHaveText("1x");
  }

  /** A drawing point (the nose tip, the board's middle) on screen, through the silhouette's own matrix. */
  async function boardPoint(page: Page, where: "nose" | "middle"): Promise<PicturePoint> {
    return page.locator('[data-board-silhouette="outline"]').evaluate((el, w) => {
      const path = el as SVGGraphicsElement;
      const box = path.getBBox();
      const m = path.getScreenCTM();
      if (!m) throw new Error("no matrix");
      const p = new DOMPoint(box.x + box.width / 2, w === "nose" ? box.y + 0.5 : box.y + box.height / 2).matrixTransform(m);
      return { x: p.x, y: p.y };
    }, where);
  }

  /**
   * Drags the widepoint's drag point 30 dots down and 30 right, toward the tail, and requires the sidebar's Offset or
   * Width to change. Before the drag, the topmost element at the point's centre is the drag point itself, never
   * the picture under it.
   */
  async function dragOverPicture(page: Page) {
    const target = page.locator('[data-drag-target="widepoint"]');
    await expect(target).toBeVisible();
    const box = await target.boundingBox();
    if (!box) throw new Error("no widepoint drag point");
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    // Topmost at the point's centre is never the picture, which takes no pointer. (It is not always the grab area itself:
    // a widepoint leader line can be drawn over it, and the drawing's one press handler picks the drag point anyway.)
    const top = await page.evaluate(({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      return {
        inPhoto: !!el?.closest("[data-photo-layer]"),
        what: el ? `${el.tagName} ${[...el.attributes].map((a) => `${a.name}=${a.value}`).join(" ").slice(0, 160)}` : "nothing",
      };
    }, { x: cx, y: cy });
    expect(top.inPhoto, top.what).toBe(false);
    const overPicture = await page.locator("[data-photo-image]").evaluate((el, p) => {
      const m = (el as SVGGraphicsElement).getScreenCTM()?.inverse();
      if (!m) return false;
      const q = new DOMPoint(p.x, p.y).matrixTransform(m);
      return q.x >= 0 && q.y >= 0 && q.x <= Number(el.getAttribute("width")) && q.y <= Number(el.getAttribute("height"));
    }, { x: cx, y: cy });
    expect(overPicture, "the drag point lies over the picture").toBe(true);
    // The sidebar's own Offset and Width labels (a zoomed drawing writes a "Width —" of its own).
    const sidebar = page.locator("aside");
    const labels = async () =>
      [await sidebar.getByText(/^Offset — /).textContent(), await sidebar.getByText(/^Width — /).textContent()].join(" | ");
    const before = await labels();
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    // Down and to the right: toward the tail both upright (tail down) and turned on its side (tail right).
    await page.mouse.move(cx + 15, cy + 15, { steps: 4 });
    await page.mouse.move(cx + 30, cy + 30, { steps: 4 });
    await page.mouse.up();
    await expect.poll(labels).not.toBe(before);
  }

  test("desktop: within a dot at 1x, 4x, the wheel, a pan, Wide View, Rotate and their mixes, and after a length change", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop project only");
    test.slow();
    await openTemplate(page);
    const photo = await madeUpBoardPhoto(page, { turnDegrees: 20 });
    await tracePhoto(page, photo);
    const r = recorder(testInfo);
    const svg = viewerSvg(page);

    await r.check(page, "1x");
    await dragOverPicture(page);
    await r.check(page, "1x after a drag");

    await zoomInTo(page, "4x");
    await r.check(page, "4x (+ button)");

    // A pan while zoomed: a mouse drag on the board's middle, away from every drag point.
    const before = await svg.getAttribute("viewBox");
    const middle = await boardPoint(page, "middle");
    await page.mouse.move(middle.x, middle.y);
    await page.mouse.down();
    await page.mouse.move(middle.x - 60, middle.y - 90, { steps: 6 });
    await page.mouse.up();
    await expect(svg).not.toHaveAttribute("viewBox", before ?? "");
    await r.check(page, "4x panned");

    // The wheel over the nose, from 1x.
    await backTo1x(page);
    const nose = await boardPoint(page, "nose");
    await page.mouse.move(nose.x, nose.y);
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(200);
      await page.mouse.wheel(0, -100);
    }
    await expect(zoomLevel(page)).toHaveText("3x");
    await r.check(page, "3x (wheel over the nose)");

    // The wheel over the widepoint, then a drag of it while zoomed.
    await backTo1x(page);
    const wp = await page.locator('[data-drag-target="widepoint"]').boundingBox();
    if (!wp) throw new Error("no widepoint");
    await page.mouse.move(wp.x + wp.width / 2, wp.y + wp.height / 2);
    await page.waitForTimeout(200);
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(200);
    await page.mouse.wheel(0, -100);
    await expect(zoomLevel(page)).toHaveText("2x");
    await dragOverPicture(page);
    await r.check(page, "2x (wheel over the widepoint) after a drag");
    await backTo1x(page);

    // Wide View, then Wide View zoomed.
    await page.getByRole("button", { name: "Hide the sidebar for a wider view" }).click();
    await expect(page.getByRole("button", { name: "Show the sidebar" })).toBeVisible();
    await r.check(page, "Wide View");
    await zoomInTo(page, "4x");
    await r.check(page, "Wide View 4x");
    await backTo1x(page);
    await page.getByRole("button", { name: "Show the sidebar" }).click();
    await expect(page.getByRole("button", { name: "Hide the sidebar for a wider view" })).toBeVisible();

    // Rotate: on its side, zoomed, with Wide View, then back upright.
    await page.getByRole("button", { name: "Rotate the board to horizontal" }).click();
    await expect(page.getByRole("button", { name: "Rotate the board to vertical" })).toBeVisible();
    await r.check(page, "Rotate");
    await dragOverPicture(page);
    await r.check(page, "Rotate after a drag");
    await zoomInTo(page, "4x");
    await r.check(page, "Rotate 4x");
    await backTo1x(page);
    await page.getByRole("button", { name: "Hide the sidebar for a wider view" }).click();
    await expect(page.getByRole("button", { name: "Show the sidebar" })).toBeVisible();
    await r.check(page, "Rotate + Wide View");
    await page.getByRole("button", { name: "Show the sidebar" }).click();
    await page.getByRole("button", { name: "Rotate the board to vertical" }).click();
    await expect(page.getByRole("button", { name: "Rotate the board to horizontal" })).toBeVisible();
    await r.check(page, "upright 1x again");

    // D-10: the fit follows the length — six steps of the Board Length slider.
    const length = await boardLengthLabel(page);
    const slider = page.getByRole("slider", { name: "Board Length" });
    await slider.focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
    await expect.poll(() => boardLengthLabel(page)).not.toBe(length);
    await r.check(page, `length ${length} → ${await boardLengthLabel(page)}`);

    testInfo.annotations.push({ type: "largest per state", description: JSON.stringify(r.seen) });
    // The layer stayed first in the drawing's content, under the outline, all along.
    const first = await page.locator("[data-photo-layer]").evaluate((layer) => {
      const silhouette = (layer as SVGGElement).ownerSVGElement?.querySelector('[data-board-silhouette="outline"]');
      return !!silhouette && (layer.compareDocumentPosition(silhouette) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    });
    expect(first).toBe(true);
  });

  /** Two fingers spreading on Android (CDP touch); on WebKit, which a test cannot touch, a trackpad pinch (ctrl+wheel). */
  async function pinchIn(page: Page, projectName: string) {
    const svg = viewerSvg(page);
    const base = await svg.getAttribute("viewBox");
    // Just after the window turns sideways, WebKit's test driver can report no box for a drawing it
    // calls visible (measured: null at once, the real box 200 ms later), so the box is polled.
    await expect.poll(async () => (await svg.boundingBox()) !== null, { message: "the drawing has a box" }).toBe(true);
    const b = await svg.boundingBox();
    if (!b) throw new Error("no drawing");
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    if (projectName === "android") {
      const cdp = await page.context().newCDPSession(page);
      const points = (d: number) => [
        { x: cx - d / 2, y: cy, id: 0 },
        { x: cx + d / 2, y: cy, id: 1 },
      ];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(40) });
      for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(40 + (120 * i) / 8) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      await svg.evaluate((el, p) => {
        el.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, ctrlKey: true, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true }));
      }, { x: cx, y: cy });
    }
    await expect(svg).not.toHaveAttribute("viewBox", base ?? "");
    return base ?? "";
  }

  /** Scrolls the drawing's own scrolling column (a short screen's) to its end. */
  async function scrollDrawingColumnToEnd(page: Page) {
    return viewerSvg(page).evaluate((el) => {
      for (let node = el.parentElement; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if ((style.overflowY === "auto" || style.overflowY === "scroll") && node.scrollHeight > node.clientHeight) {
          node.scrollTop = node.scrollHeight;
          return node.scrollTop;
        }
      }
      return 0;
    });
  }

  test("phones: within a dot at 1x, zoomed by fingers and back, upright and held sideways", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "phone projects only");
    test.slow();
    await openTemplate(page);
    const photo = await madeUpBoardPhoto(page, { turnDegrees: 20 });
    await tracePhoto(page, photo);
    const r = recorder(testInfo);
    const svg = viewerSvg(page);

    await r.check(page, "upright 1x");
    const base = await pinchIn(page, testInfo.project.name);
    await r.check(page, "upright zoomed");
    // A double-tap goes back to 1x.
    const b = await svg.boundingBox();
    if (!b) throw new Error("no drawing");
    await expect(async () => {
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      await expect(svg).toHaveAttribute("viewBox", base, { timeout: 1_000 });
    }).toPass({ timeout: 10_000 });
    await r.check(page, "upright back at 1x");

    const sideways = testInfo.project.name === "iphone" ? { width: 844, height: 390 } : { width: 863, height: 360 };
    const name = `${String(sideways.width)}x${String(sideways.height)}`;
    await page.setViewportSize(sideways);
    await expect(page.getByRole("button", { name: "Trace a Photo" })).toBeVisible();
    const scrolled = await scrollDrawingColumnToEnd(page);
    testInfo.annotations.push({ type: `${name} drawing column scrolled to`, description: String(scrolled) });
    await r.check(page, `${name} 1x`);
    await pinchIn(page, testInfo.project.name);
    await scrollDrawingColumnToEnd(page);
    await r.check(page, `${name} zoomed`);

    testInfo.annotations.push({ type: "largest per state", description: JSON.stringify(r.seen) });
  });
});
