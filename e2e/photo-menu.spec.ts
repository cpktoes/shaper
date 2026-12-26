import { expect, test, type Page } from "@playwright/test";
import { decodePng, hexToRgb } from "./helpers/canvas-pixels";
import {
  choosePhoto,
  madeUpBoardPhoto,
  openPhotoMenu,
  pickViewSettled,
  tracePhoto,
  type MadeUpBoardPhoto,
  type PicturePoint,
} from "./helpers/photo";
import { setMetricUnits } from "./helpers/guide";

/**
 * Phase 23, plan 23-04 — the Trace a Photo's whole menu in the founder's order and words (D-02), the dot on the Camera
 * (D-01), the shooting line before a picture is in (D-17), and every row at a finger's size on a phone, upright and held
 * sideways (D-21). Signed out throughout: no row carries a lock, a Pro mark or a sign-in prompt (D-14).
 *
 * Every picture is a made-up board drawn in the page at test time; none is a real photo and none is a committed file.
 */

const SHOOTING_LINE = "Best from straight above and well back — a close or angled shot bends the outline.";

async function openTemplate(page: Page): Promise<void> {
  await page.goto("/design/outline");
  await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
  await expect(page.locator('[data-board-silhouette="outline"]')).toBeVisible();
}

/**
 * The menu's rows and lines, top to bottom: a row reads as `row:words` (the See-through and Crop Width rows by their
 * labels), the shooting
 * line as `shooting`, and the two notes as `length` and `privacy`.
 */
async function menuLines(page: Page): Promise<string[]> {
  return page
    .locator("[data-photo-menu]")
    .evaluate((menu) =>
      Array.from(
        menu.querySelectorAll(
          "[data-photo-row], [data-photo-shooting-line], [data-photo-length-note], [data-photo-privacy-note]",
        ),
      ).map((el) => {
        if (el.hasAttribute("data-photo-shooting-line")) return "shooting";
        if (el.hasAttribute("data-photo-length-note")) return "length";
        if (el.hasAttribute("data-photo-privacy-note")) return "privacy";
        const row = el.getAttribute("data-photo-row") ?? "";
        const words =
          row === "see-through"
            ? (el.querySelector("[data-photo-see-through-label]")?.textContent ?? "")
            : row === "crop-width"
              ? (el.querySelector("[data-photo-crop-width-label]")?.textContent ?? "")
              : (el.textContent ?? "");
        return `${row}:${words.trim()}`;
      }),
    );
}

const MENU_WITHOUT_PHOTO = ["upload:Upload Photo…", "shooting", "length", "privacy"];

function menuWithPhoto(percent: number): (string | ReturnType<typeof expect.stringMatching>)[] {
  return [
    "upload:Replace Photo…",
    "again:Pick the Tips Again",
    "show:Show Photo",
    "crop:Crop to This Board",
    `see-through:See-through — ${String(percent)}%`,
    // Quick 261220-k0m: Crop Width, straight under See-through while Crop to This Board is on, in the house dim form.
    expect.stringMatching(/^crop-width:Crop Width — \d+(?: \d+\/\d+)?"$/),
    "remove:Remove Photo",
    "length",
    "privacy",
  ];
}

/** The page's Undo: absent (nothing to undo yet), or there and enabled or disabled. */
async function undoState(page: Page): Promise<string> {
  const undo = page.getByRole("button", { name: "Undo", exact: true }).filter({ visible: true });
  if ((await undo.count()) === 0) return "absent";
  return (await undo.first().isDisabled()) ? "disabled" : "enabled";
}

async function closeMenu(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-photo-menu]")).toHaveCount(0);
}

test.describe("the Trace a Photo menu on a computer", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the menu's rows and controls are proved once, on a computer");
  });

  test("before a picture: Upload Photo…, the shooting line and the two notes, and no dot", async ({ page }) => {
    await openTemplate(page);
    await expect(page.locator("[data-photo-dot]")).toHaveCount(0);
    await openPhotoMenu(page);
    expect(await menuLines(page)).toEqual(MENU_WITHOUT_PHOTO);
    await expect(page.locator("[data-photo-shooting-line]")).toHaveText(SHOOTING_LINE);
    // D-14: nothing in the menu asks the shaper to sign in or pay.
    await expect(page.locator("[data-photo-menu]")).not.toContainText(/sign in|pro\b|upgrade/i);
  });

  test("the pick view never holds the shooting line", async ({ page }) => {
    await openTemplate(page);
    const photo = await madeUpBoardPhoto(page);
    await choosePhoto(page, photo.file);
    await pickViewSettled(page);
    await expect(page.locator("[data-pick-tips]")).not.toContainText(SHOOTING_LINE);
    await expect(page.locator("[data-photo-shooting-line]")).toHaveCount(0);
  });

  test("after a trace the rows read in D-02's order, the shooting line is gone and the dot is drawn", async ({ page }) => {
    await openTemplate(page);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    await expect(page.locator("[data-photo-dot]")).toHaveCount(1);
    await expect(page.locator("[data-photo-guide-button]")).toHaveAttribute("aria-label", "Trace a Photo");
    await openPhotoMenu(page);
    expect(await menuLines(page)).toEqual(menuWithPhoto(35));
    await expect(page.locator("[data-photo-shooting-line]")).toHaveCount(0);
    await expect(page.locator('[data-photo-row="show"]')).toHaveAttribute("aria-checked", "true");
    await expect(page.locator('[data-photo-row="crop"]')).toHaveAttribute("aria-checked", "true");
  });

  test("Show Photo off takes the picture away and on brings it back with the same picks", async ({ page }) => {
    await openTemplate(page);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    const layer = page.locator("[data-photo-layer]");
    const nose = await layer.getAttribute("data-photo-nose");
    const tail = await layer.getAttribute("data-photo-tail");
    await openPhotoMenu(page);
    const show = page.locator('[data-photo-row="show"]');
    await show.click();
    await expect(show).toHaveAttribute("aria-checked", "false");
    await expect(layer).toHaveCount(0);
    // A hidden picture is still in: the dot stays.
    await expect(page.locator("[data-photo-dot]")).toHaveCount(1);
    await show.click();
    await expect(show).toHaveAttribute("aria-checked", "true");
    await expect(layer).toHaveCount(1);
    await expect(layer).toHaveAttribute("data-photo-nose", nose ?? "");
    await expect(layer).toHaveAttribute("data-photo-tail", tail ?? "");
  });

  test("See-through moves the picture's opacity, makes no Undo step and brings no ghost", async ({ page }) => {
    await openTemplate(page);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    const undoBefore = await undoState(page);
    const ghosts = page.getByRole("button", { name: /ghost of the last edit/ });
    const ghostsBefore = await ghosts.count();
    await openPhotoMenu(page);

    const slider = page.getByRole("slider", { name: "See-through" });
    const thumb = page.locator('[data-photo-row="see-through"] [data-slot="slider-thumb"]');
    const label = page.locator("[data-photo-see-through-label]");
    const image = page.locator("[data-photo-image]");
    await slider.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(label).toHaveText("See-through — 45%");
    await expect(image).toHaveAttribute("opacity", "0.45");
    await expect(slider).toHaveAttribute("aria-valuetext", "45%");
    await page.keyboard.press("Home");
    await expect(label).toHaveText("See-through — 10%");
    await expect(image).toHaveAttribute("opacity", "0.1");
    await page.keyboard.press("End");
    await expect(label).toHaveText("See-through — 90%");
    await expect(image).toHaveAttribute("opacity", "0.9");

    // A real press and drag of the dot, the path that reports a hold: back towards Faint.
    const box = await thumb.boundingBox();
    if (!box) throw new Error("no slider dot");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x - 120, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect(label).not.toHaveText("See-through — 90%");
    const dragged = Number(await image.getAttribute("opacity"));
    expect(dragged).toBeLessThan(0.9);
    expect(dragged).toBeGreaterThanOrEqual(0.1);

    await closeMenu(page);
    expect(await undoState(page)).toBe(undoBefore);
    expect(await ghosts.count()).toBe(ghostsBefore);
  });

  /* ── Quick 261220-k0m: Crop Width ── */

  test("Crop Width: Crop to This Board off hides the row; on brings it back with the same label", async ({ page }) => {
    await openTemplate(page);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    await openPhotoMenu(page);
    const row = page.locator('[data-photo-row="crop-width"]');
    const label = page.locator("[data-photo-crop-width-label]");
    await expect(row).toHaveCount(1);
    const before = await label.textContent();
    await page.locator('[data-photo-row="crop"]').click();
    await expect(page.locator('[data-photo-row="crop"]')).toHaveAttribute("aria-checked", "false");
    await expect(row).toHaveCount(0);
    await page.locator('[data-photo-row="crop"]').click();
    await expect(page.locator('[data-photo-row="crop"]')).toHaveAttribute("aria-checked", "true");
    await expect(label).toHaveText(before ?? "");
  });

  test("Crop Width: untouched it reads the automatic width; Home narrows the band about the same centre, with no Undo step", async ({
    page,
  }) => {
    await openTemplate(page);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    const undoBefore = await undoState(page);
    const ghosts = page.getByRole("button", { name: /ghost of the last edit/ });
    const ghostsBefore = await ghosts.count();
    const mask = page.locator("[data-photo-crop-mask]");
    const layer = page.locator("[data-photo-layer]");
    const image = page.locator("[data-photo-image]");
    const readMask = async () => ({
      x: Number(await mask.getAttribute("x")),
      width: Number(await mask.getAttribute("width")),
      share: Number(await layer.getAttribute("data-photo-crop-share")),
    });
    const untouched = await readMask();
    await openPhotoMenu(page);
    const seeThroughBefore = await page.locator("[data-photo-see-through-label]").textContent();
    const opacityBefore = await image.getAttribute("opacity");
    const label = page.locator("[data-photo-crop-width-label]");
    await expect(label).toHaveText(/^Crop Width — \d+(?: \d+\/\d+)?"$/);

    const slider = page.getByRole("slider", { name: "Crop Width" });
    await slider.focus();
    await page.keyboard.press("Home");
    await expect(label).toHaveText('Crop Width — 4"');
    await expect(slider).toHaveAttribute("aria-valuetext", '4"');
    await expect.poll(async () => (await readMask()).width).toBeLessThan(untouched.width);
    const narrowed = await readMask();
    expect(narrowed.x + narrowed.width / 2).toBeCloseTo(untouched.x + untouched.width / 2, 6);
    expect(narrowed.share).toBeLessThan(untouched.share);
    await expect(page.locator("[data-photo-see-through-label]")).toHaveText(seeThroughBefore ?? "");
    await expect(image).toHaveAttribute("opacity", opacityBefore ?? "");

    await page.keyboard.press("End");
    await expect(label).toHaveText('Crop Width — 60"');
    await closeMenu(page);
    expect(await undoState(page)).toBe(undoBefore);
    expect(await ghosts.count()).toBe(ghostsBefore);
  });

  test("Crop Width: in Metric it reads centimetres, and the band is the label's share of the length", async ({ page }) => {
    await setMetricUnits(page);
    await openTemplate(page);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    await openPhotoMenu(page);
    const label = page.locator("[data-photo-crop-width-label]");
    await expect(label).toHaveText(/^Crop Width — \d+\.\d cm$/);
    const cm = (text: string | null) => Number(/([\d.]+) cm/.exec(text ?? "")?.[1]);
    const width = cm(await label.textContent());
    const length = cm(await page.locator("[data-photo-length-note] b").textContent());
    const share = Number(await page.locator("[data-photo-layer]").getAttribute("data-photo-crop-share"));
    expect(Math.abs(width / length - share)).toBeLessThan(0.002);
    await page.getByRole("slider", { name: "Crop Width" }).focus();
    await page.keyboard.press("Home");
    await expect(label).toHaveText("Crop Width — 10.5 cm");
  });

  test("Crop Width: Pick the Tips Again keeps it; a new picture and Remove Photo start it again at automatic", async ({
    page,
  }) => {
    await openTemplate(page);
    const photo = await madeUpBoardPhoto(page);
    await tracePhoto(page, photo);
    await openPhotoMenu(page);
    const label = page.locator("[data-photo-crop-width-label]");
    const untouched = (await label.textContent()) ?? "";
    expect(untouched).not.toBe('Crop Width — 4"');
    await page.getByRole("slider", { name: "Crop Width" }).focus();
    await page.keyboard.press("Home");
    await expect(label).toHaveText('Crop Width — 4"');

    // Pick the Tips Again, then Done: kept.
    await page.locator('[data-photo-row="again"]').click();
    await pickViewSettled(page);
    await page.locator("[data-pick-tips]").getByRole("button", { name: "Done" }).click();
    await expect(page.locator("[data-pick-tips]")).toHaveCount(0);
    await openPhotoMenu(page);
    await expect(label).toHaveText('Crop Width — 4"');
    await closeMenu(page);

    // Replace Photo… with a second made-up picture, then Done: back to automatic.
    await tracePhoto(page, await madeUpBoardPhoto(page, { decoy: true }));
    await openPhotoMenu(page);
    await expect(label).toHaveText(untouched);

    // Narrowed again, then Remove Photo and a new trace: automatic.
    await page.getByRole("slider", { name: "Crop Width" }).focus();
    await page.keyboard.press("Home");
    await expect(label).toHaveText('Crop Width — 4"');
    await page.locator('[data-photo-row="remove"]').click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await tracePhoto(page, photo);
    await openPhotoMenu(page);
    await expect(label).toHaveText(untouched);
  });

  test("Remove Photo takes the picture, the dot and the rows away, and lets the picture go", async ({ page }) => {
    await openTemplate(page);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    const url = (await page.locator("[data-photo-image]").getAttribute("href")) ?? "";
    expect(url.startsWith("blob:")).toBe(true);
    await openPhotoMenu(page);
    await page.locator('[data-photo-row="remove"]').click();
    await expect(page.locator("[data-photo-menu]")).toHaveCount(0);
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await expect(page.locator("[data-photo-dot]")).toHaveCount(0);
    await openPhotoMenu(page);
    expect(await menuLines(page)).toEqual(MENU_WITHOUT_PHOTO);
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
});

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Whether two boxes share any area (touching edges do not count). */
function boxesCross(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/** The chip's box and the board silhouette's box on screen, once the drawing has settled. */
async function chipAndBoard(page: Page): Promise<{ chip: Box; board: Box }> {
  let last: { chip: Box; board: Box } | null = null;
  // The drawing settles over a frame or two after a change of size or a turn; read until two reads agree.
  await expect
    .poll(async () => {
      const read = await page.evaluate(() => {
        const box = (el: Element | null): Box => {
          if (!el) throw new Error("missing");
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
        };
        return {
          chip: box(document.querySelector("[data-photo-chip]")),
          board: box(document.querySelector('[data-board-silhouette="outline"]')),
        };
      });
      const same = last !== null && JSON.stringify(last) === JSON.stringify(read);
      last = read;
      return same;
    })
    .toBe(true);
  if (!last) throw new Error("no reading");
  return last;
}

/**
 * How many points of the chip's box, grown by 3 dots and read on a 2-dot grid, lie on the board itself: inside the
 * outline or on its line, asked of the outline path's own shape through its screen matrix. On a phone the chip sits
 * beside the narrow tail, inside the board's bounding box (whose corners beside a tail are empty) but never on the board.
 */
async function chipPointsOnBoard(page: Page): Promise<number> {
  return page.evaluate(() => {
    const chip = document.querySelector("[data-photo-chip]");
    const path = document.querySelector<SVGPathElement>('path[data-board-silhouette="outline"]');
    const matrix = path?.getScreenCTM()?.inverse();
    if (!chip || !path || !matrix) throw new Error("no chip or no board");
    const r = chip.getBoundingClientRect();
    const margin = 3;
    let on = 0;
    for (let x = r.left - margin; x <= r.right + margin; x += 2) {
      for (let y = r.top - margin; y <= r.bottom + margin; y += 2) {
        const p = new DOMPoint(x, y).matrixTransform(matrix);
        if (path.isPointInFill(p) || path.isPointInStroke(p)) on += 1;
      }
    }
    return on;
  });
}

/** Whether a press 1 dot inside each edge of a box, at the middle of that edge, lands on the button (nothing clips it). */
async function pressBoxEdgesHit(page: Page, selector: string, box: Box): Promise<boolean[]> {
  return page.locator(selector).evaluate((el, b) => {
    const cx = (b.left + b.right) / 2;
    const cy = (b.top + b.bottom) / 2;
    const points = [
      [b.left + 1, cy],
      [b.right - 1, cy],
      [cx, b.top + 1],
      [cx, b.bottom - 1],
    ];
    return points.map(([x, y]) => {
      const hit = document.elementFromPoint(x, y);
      return !!hit && (hit === el || el.contains(hit));
    });
  }, box);
}

/** A button's press box: its own box grown to its `::after` touch box when it has one. */
async function pressBox(page: Page, selector: string): Promise<Box> {
  return page.locator(selector).evaluate((el) => {
    const r = el.getBoundingClientRect();
    const after = getComputedStyle(el, "::after");
    if (after.content === "none" || after.position !== "absolute") {
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }
    const left = r.left + parseFloat(after.left);
    const top = r.top + parseFloat(after.top);
    const width = parseFloat(after.width);
    const height = parseFloat(after.height);
    return {
      left: Math.min(r.left, left),
      top: Math.min(r.top, top),
      right: Math.max(r.right, left + width),
      bottom: Math.max(r.bottom, top + height),
    };
  });
}

test.describe("the chip on a computer", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "the chip's words and buttons are proved on a computer");
  });

  test("reads the live percent, hides and shows, opens the menu and removes the photo", async ({ page }) => {
    await openTemplate(page);
    const chip = page.locator("[data-photo-chip]");
    await expect(chip).toHaveCount(0);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    await expect(chip).toBeVisible();
    const words = page.locator("[data-photo-chip-label]");
    await expect(words).toHaveText("Photo · 35%", { useInnerText: true });

    await openPhotoMenu(page);
    await page.getByRole("slider", { name: "See-through" }).focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(words).toHaveText("Photo · 45%", { useInnerText: true });
    await closeMenu(page);

    const eye = page.locator("[data-photo-chip-eye]");
    await expect(eye).toHaveAttribute("aria-label", "Hide the photo");
    await eye.click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await expect(eye).toHaveAttribute("aria-label", "Show the photo");
    await expect(chip).toBeVisible();
    await expect(page.locator("[data-photo-dot]")).toHaveCount(1);
    await eye.click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(1);
    await expect(eye).toHaveAttribute("aria-label", "Hide the photo");

    await words.click();
    await expect(page.locator("[data-photo-menu]")).toBeVisible();
    expect(await menuLines(page)).toEqual(menuWithPhoto(45));
    await closeMenu(page);

    await page.locator("[data-photo-chip-remove]").click();
    await expect(chip).toHaveCount(0);
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    await expect(page.locator("[data-photo-dot]")).toHaveCount(0);
  });

  test("never lies over the board, upright or turned on its side", async ({ page }, testInfo) => {
    await openTemplate(page);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    // On a computer the chip clears even the board's whole box, and so the board itself.
    const upright = await chipAndBoard(page);
    expect(boxesCross(upright.chip, upright.board), JSON.stringify(upright)).toBe(false);
    expect(await chipPointsOnBoard(page)).toBe(0);
    await page.getByRole("button", { name: "Rotate the board to horizontal" }).click();
    await expect(page.getByRole("button", { name: "Rotate the board to vertical" })).toBeVisible();
    const turned = await chipAndBoard(page);
    expect(boxesCross(turned.chip, turned.board), JSON.stringify(turned)).toBe(false);
    expect(await chipPointsOnBoard(page)).toBe(0);
    testInfo.annotations.push({ type: "chip", description: JSON.stringify({ upright, turned }) });
  });
});

test.describe("the chip on a phone", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "the trimmed chip and a finger's sizes");
  });

  test("is trimmed, has two separate 44-dot buttons and never lies over the board, upright or sideways", async ({
    page,
  }, testInfo) => {
    await openTemplate(page);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    await expect(page.locator("[data-photo-chip-label]")).toHaveText("Photo 35%", { useInnerText: true });
    const readings: Record<string, unknown> = {};

    const check = async (name: string) => {
      const eye = await pressBox(page, "[data-photo-chip-eye]");
      const remove = await pressBox(page, "[data-photo-chip-remove]");
      for (const [which, box] of [
        ["eye", eye],
        ["remove", remove],
      ] as const) {
        expect(box.right - box.left, `${name} ${which} width`).toBeGreaterThanOrEqual(43.5);
        expect(box.bottom - box.top, `${name} ${which} height`).toBeGreaterThanOrEqual(43.5);
        const selector = which === "eye" ? "[data-photo-chip-eye]" : "[data-photo-chip-remove]";
        expect(await pressBoxEdgesHit(page, selector, box), `${name} ${which}: a press at each edge lands`).toEqual([
          true,
          true,
          true,
          true,
        ]);
      }
      expect(boxesCross(eye, remove), `${name}: the eye's and the ×'s boxes overlap`).toBe(false);
      // The chip may sit inside the board's bounding box, in the empty corner beside a narrow tail (as sketch 028's phone
      // picture has it); it never lies on the board itself.
      const boxes = await chipAndBoard(page);
      const onBoard = await chipPointsOnBoard(page);
      expect(onBoard, `${name}: ${JSON.stringify(boxes)}`).toBe(0);
      readings[name] = { ...boxes, eye, remove, crossesBoardBox: boxesCross(boxes.chip, boxes.board) };
    };

    await check("upright");
    const sideways = testInfo.project.name === "iphone" ? { width: 844, height: 390 } : { width: 863, height: 360 };
    await page.setViewportSize(sideways);
    await expect(page.locator("[data-photo-chip]")).toBeVisible();
    // On a short screen the words are trimmed too (23-05: the full chip, 209 dots wide, crossed the VIEWER's WP OFFSET
    // card at the bottom-left corner it takes at this width); its height and touch boxes are the computer-width ones.
    await expect(page.locator("[data-photo-chip-label]")).toHaveText("Photo 35%", { useInnerText: true });
    await check(`${String(sideways.width)}x${String(sideways.height)}`);
    testInfo.annotations.push({ type: "chip", description: JSON.stringify(readings) });
  });
});

/** The popup's box and the window's size, and every row's height. */
async function menuFit(page: Page) {
  return page.locator("[data-photo-menu]").evaluate((menu) => {
    const box = menu.getBoundingClientRect();
    const rows = Array.from(menu.querySelectorAll("[data-photo-row]")).map((row) => ({
      row: row.getAttribute("data-photo-row") ?? "",
      height: row.getBoundingClientRect().height,
    }));
    return {
      box: { left: box.left, top: box.top, right: box.right, bottom: box.bottom },
      window: { width: window.innerWidth, height: window.innerHeight },
      rows,
      scrolls: menu.scrollHeight > menu.clientHeight + 1,
    };
  });
}

/** The popup lies inside the window, and its last line can be scrolled into view inside it. */
async function expectMenuFits(page: Page): Promise<Awaited<ReturnType<typeof menuFit>>> {
  // The popup's opening animation scales it; wait until it has finished.
  await expect
    .poll(() =>
      page.locator("[data-photo-menu]").evaluate((el) => el.getAnimations().filter((a) => a.playState === "running").length),
    )
    .toBe(0);
  const fit = await menuFit(page);
  expect(fit.box.left).toBeGreaterThanOrEqual(0);
  expect(fit.box.top).toBeGreaterThanOrEqual(0);
  expect(fit.box.right).toBeLessThanOrEqual(fit.window.width);
  expect(fit.box.bottom).toBeLessThanOrEqual(fit.window.height);
  const last = page.locator("[data-photo-menu] [data-photo-privacy-note]");
  await last.scrollIntoViewIfNeeded();
  const lastBox = await last.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom };
  });
  expect(lastBox.top).toBeGreaterThanOrEqual(fit.box.top - 0.5);
  expect(lastBox.bottom).toBeLessThanOrEqual(fit.box.bottom + 0.5);
  return fit;
}

test.describe("the Trace a Photo menu on a phone", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "a finger's sizes and a phone's window");
  });

  test("every row is 44 dots tall and the menu fits the window, upright and sideways", async ({ page }, testInfo) => {
    await openTemplate(page);
    await tracePhoto(page, await madeUpBoardPhoto(page));
    await expect(page.locator("[data-photo-dot]")).toHaveCount(1);
    await openPhotoMenu(page);
    expect(await menuLines(page)).toEqual(menuWithPhoto(35));
    const upright = await expectMenuFits(page);
    for (const row of upright.rows) expect(row.height, row.row).toBeGreaterThanOrEqual(44);
    await closeMenu(page);

    const sideways = testInfo.project.name === "iphone" ? { width: 844, height: 390 } : { width: 863, height: 360 };
    await page.setViewportSize(sideways);
    await expect(page.locator("[data-photo-guide-button]")).toBeVisible();
    await openPhotoMenu(page);
    const turned = await expectMenuFits(page);
    for (const row of turned.rows) expect(row.height, row.row).toBeGreaterThanOrEqual(44);
    testInfo.annotations.push({
      type: "menu height",
      description: `${String(sideways.width)}×${String(sideways.height)}: ${String(Math.round(turned.box.bottom - turned.box.top))} dots, scrolls inside itself: ${String(turned.scrolls)}`,
    });
  });
});

/* ── Task 3: Crop to This Board (D-12) and the picture as it is in Slate (D-13) ───────────────────────────────────── */

type Rgb = [number, number, number];

/** The made-up board's own colours (e2e/helpers/photo.ts draws them). */
const PICTURE_BOARD = hexToRgb("#8fb8d4");
const PICTURE_DECOY = hexToRgb("#c9d7cf");
/** The see-through at Solid. */
const SOLID = 0.9;

/**
 * A point of the made-up picture in its board's own frame: `across` and `along` in shares of the board's length from its
 * nose (the picture is drawn upright and never turned in these tests). The picked board spans about ±0.11 across at 0.3
 * along and about ±0.125 at its widest; the decoy beside it about −0.25 to −0.47; Crop to This Board's band is a hard cut
 * at ±0.2 (the founder, 2026-12-19: no fade anywhere, so the board's own rails are drawn exactly as See-through says).
 */
function boardFramePoint(photo: MadeUpBoardPhoto, across: number, along: number): PicturePoint {
  const length = photo.tail.y - photo.nose.y;
  return { x: photo.nose.x + across * length, y: photo.nose.y + along * length };
}

/** Picture pixels carried to the screen through `[data-photo-image]`'s own screen matrix. */
async function onScreen(page: Page, points: PicturePoint[]): Promise<PicturePoint[]> {
  return page.locator("[data-photo-image]").evaluate((el, ps) => {
    const matrix = (el as SVGGraphicsElement).getScreenCTM();
    if (!matrix) throw new Error("no screen matrix");
    return ps.map((p) => {
      const s = new DOMPoint(p.x, p.y).matrixTransform(matrix);
      return { x: s.x, y: s.y };
    });
  }, points);
}

/** The screen's colour at each point (a 3 × 3 average, in CSS pixels) from one screenshot. */
async function pixelsAt(page: Page, points: PicturePoint[]): Promise<Rgb[]> {
  const shot = decodePng(await page.screenshot({ scale: "css" }));
  return points.map((p) => {
    const sum: Rgb = [0, 0, 0];
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = Math.round(p.x) + dx;
        const y = Math.round(p.y) + dy;
        if (x < 0 || y < 0 || x >= shot.width || y >= shot.height) continue;
        const i = (y * shot.width + x) * 4;
        sum[0] += shot.rgba[i];
        sum[1] += shot.rgba[i + 1];
        sum[2] += shot.rgba[i + 2];
        n += 1;
      }
    }
    if (n === 0) throw new Error(`point off screen: ${JSON.stringify(p)}`);
    return [sum[0] / n, sum[1] / n, sum[2] / n];
  });
}

function farthest(a: Rgb, b: Rgb): number {
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
}

/** `top` at `alpha` over `ground`. */
function over(top: Rgb, alpha: number, ground: Rgb): Rgb {
  return [0, 1, 2].map((i) => alpha * top[i] + (1 - alpha) * ground[i]) as Rgb;
}

/** Polls the screen until each point reads within `tolerance` of its expected colour; answers the last reading. */
async function expectColours(page: Page, points: PicturePoint[], expected: Rgb[], tolerance: number, what: string) {
  let last: Rgb[] = [];
  await expect
    .poll(
      async () => {
        last = await pixelsAt(page, points);
        return last.every((c, i) => farthest(c, expected[i]) <= tolerance);
      },
      { message: `${what}: read ${JSON.stringify(last)}, expected ${JSON.stringify(expected)}`, timeout: 10_000 },
    )
    .toBe(true);
  return last;
}

/** Sets See-through to Solid (90%) and leaves the menu shut. */
async function seeThroughSolid(page: Page): Promise<void> {
  await openPhotoMenu(page);
  await page.getByRole("slider", { name: "See-through" }).focus();
  await page.keyboard.press("End");
  await expect(page.locator("[data-photo-image]")).toHaveAttribute("opacity", String(SOLID));
  await closeMenu(page);
}

/** Switches Crop to This Board on or off through the menu, and leaves the menu shut. */
async function setCrop(page: Page, on: boolean): Promise<void> {
  await openPhotoMenu(page);
  const row = page.locator('[data-photo-row="crop"]');
  if ((await row.getAttribute("aria-checked")) !== String(on)) await row.click();
  await expect(row).toHaveAttribute("aria-checked", String(on));
  await expect(page.locator("[data-photo-layer]")).toHaveAttribute("data-photo-crop", on ? "on" : "off");
  await closeMenu(page);
}

/** How much the picture is drawn enlarged on screen (its screen matrix's own scale). */
async function pictureScreenScale(page: Page): Promise<number> {
  return page.locator("[data-photo-image]").evaluate((el) => {
    const m = (el as SVGGraphicsElement).getScreenCTM();
    if (!m) throw new Error("no screen matrix");
    return Math.hypot(m.a, m.b);
  });
}

/** Wheel notches dispatched on the drawing at a screen point: half a level each, toward that point (in) or away (out). */
async function wheelAt(page: Page, at: PicturePoint, notches: number): Promise<void> {
  await page.locator("[data-photo-layer]").evaluate(
    (el, { at, notches }) => {
      const svg = (el as SVGElement).ownerSVGElement ?? el;
      for (let i = 0; i < Math.abs(notches); i++) {
        svg.dispatchEvent(
          new WheelEvent("wheel", {
            deltaY: notches > 0 ? -100 : 100,
            clientX: at.x,
            clientY: at.y,
            bubbles: true,
            cancelable: true,
          }),
        );
      }
    },
    { at, notches },
  );
}

/** Six notches: 1x to 4x. */
const TO_4X = 6;

test.describe("Crop to This Board", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name === "android", "the crop is proved on a computer and in WebKit on an iPhone");
  });

  test("hides a second board in the shot and keeps the picked one, at 1x, at 4x and turned", async ({ page }, testInfo) => {
    await openTemplate(page);
    const photo = await madeUpBoardPhoto(page, { decoy: true });
    await tracePhoto(page, photo);
    await expect(page.locator("[data-photo-layer]")).toHaveAttribute("data-photo-crop", "on");
    await expect(page.locator("[data-photo-crop-mask]")).toHaveCount(1);
    await seeThroughSolid(page);

    const boardAt = boardFramePoint(photo, 0.05, 0.3);
    const decoyAt = boardFramePoint(photo, -0.31, 0.3);
    // Right at the picked board's rail, just inside its edge at the widest: the photo there is at the See-through value.
    const railAt = boardFramePoint(photo, 0.115, 0.45);
    const readings: Record<string, unknown> = {};

    // The ground under both points, read with the picture hidden (and the decoy's point is outside the board's outline).
    const [boardScreen, decoyScreen, railScreen] = await onScreen(page, [boardAt, decoyAt, railAt]);
    await page.locator("[data-photo-chip-eye]").click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    const [, ground] = await pixelsAt(page, [boardScreen, decoyScreen]);
    await page.locator("[data-photo-chip-eye]").click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(1);
    readings.ground = ground;

    const boardSolid = over(PICTURE_BOARD, SOLID, ground);
    const railSolid = boardSolid;
    const decoySolid = over(PICTURE_DECOY, SOLID, ground);
    expect(farthest(decoySolid, ground), "the decoy must read apart from the ground").toBeGreaterThan(25);

    // Crop on: the decoy is the ground, the picked board is the board.
    readings.on = await expectColours(page, [boardScreen, decoyScreen], [boardSolid, ground], 12, "crop on");
    // A hard cut: at the rail the picture is exactly as See-through says (tight tolerance: any fade there would show),
    // and outside the band the decoy is not drawn at all.
    readings.rail = await expectColours(page, [railScreen], [railSolid], 6, "crop on, at the picked board's rail");
    // Crop off: the decoy shows.
    await setCrop(page, false);
    await expect(page.locator("[data-photo-crop-mask]")).toHaveCount(0);
    readings.off = await expectColours(page, [boardScreen, decoyScreen], [boardSolid, decoySolid], 12, "crop off");
    // On again: the ground once more.
    await setCrop(page, true);
    readings.onAgain = await expectColours(page, [boardScreen, decoyScreen], [boardSolid, ground], 12, "crop on again");

    // 4x, toward each point in turn (a phone's window holds only one of them at that size), then back to 1x.
    for (const [name, at, colour] of [
      ["decoy", decoyAt, ground],
      ["board", boardAt, boardSolid],
    ] as const) {
      const before = await pictureScreenScale(page);
      const [screen] = await onScreen(page, [at]);
      await wheelAt(page, screen, TO_4X);
      await expect.poll(async () => (await pictureScreenScale(page)) / before).toBeCloseTo(4, 2);
      const [still] = await onScreen(page, [at]);
      readings[`4x-${name}`] = await expectColours(page, [still], [colour], 12, `4x crop on, ${name}`);
      await wheelAt(page, screen, -TO_4X);
      await expect.poll(async () => (await pictureScreenScale(page)) / before).toBeCloseTo(1, 2);
    }

    if (testInfo.project.name === "desktop") {
      await page.getByRole("button", { name: "Rotate the board to horizontal" }).click();
      await expect(page.getByRole("button", { name: "Rotate the board to vertical" })).toBeVisible();
      await expect.poll(async () => JSON.stringify(await onScreen(page, [boardAt, decoyAt]))).not.toBe(
        JSON.stringify([boardScreen, decoyScreen]),
      );
      // Read the turned points again once the drawing has settled.
      let turned = await onScreen(page, [boardAt, decoyAt]);
      await expect
        .poll(async () => {
          const again = await onScreen(page, [boardAt, decoyAt]);
          const same = JSON.stringify(again) === JSON.stringify(turned);
          turned = again;
          return same;
        })
        .toBe(true);
      readings.turned = await expectColours(page, turned, [boardSolid, ground], 12, "turned, crop on");
    }
    testInfo.annotations.push({ type: "crop pixels", description: JSON.stringify(readings) });
  });
  test("Crop Width narrowed to 4\" cuts the photo's own rails away and keeps its stringer (quick 261220-k0m)", async ({
    page,
  }, testInfo) => {
    await openTemplate(page);
    const photo = await madeUpBoardPhoto(page, { decoy: true });
    await tracePhoto(page, photo);
    await seeThroughSolid(page);

    // Just beside the stringer (the drawing's own centre line is drawn right on it): inside even a 4" band.
    const stringerAt = boardFramePoint(photo, 0.015, 0.3);
    const railAt = boardFramePoint(photo, 0.115, 0.45);
    const decoyAt = boardFramePoint(photo, -0.31, 0.3);
    const [stringerScreen, railScreen, decoyScreen] = await onScreen(page, [stringerAt, railAt, decoyAt]);
    // The ground, read beside the board with the picture hidden (as the crop test above reads it).
    await page.locator("[data-photo-chip-eye]").click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(0);
    const [, ground] = await pixelsAt(page, [stringerScreen, decoyScreen]);
    await page.locator("[data-photo-chip-eye]").click();
    await expect(page.locator("[data-photo-layer]")).toHaveCount(1);
    const boardSolid = over(PICTURE_BOARD, SOLID, ground);

    // Untouched, the rail is drawn: the automatic band clears it.
    const untouched = await expectColours(page, [stringerScreen, railScreen], [boardSolid, boardSolid], 12, "automatic band");

    await openPhotoMenu(page);
    await page.getByRole("slider", { name: "Crop Width" }).focus();
    await page.keyboard.press("Home");
    await expect(page.locator("[data-photo-crop-width-label]")).toHaveText('Crop Width — 4"');
    await closeMenu(page);

    const stringer = await expectColours(page, [stringerScreen], [boardSolid], 12, "narrowed, at the stringer");
    let rail: Rgb[] = [];
    await expect
      .poll(async () => {
        rail = await pixelsAt(page, [railScreen]);
        return farthest(rail[0], boardSolid);
      })
      .toBeGreaterThan(25);
    testInfo.annotations.push({ type: "crop width pixels", description: JSON.stringify({ ground, untouched, stringer, rail }) });
  });
});

/** The image's and every group's computed filter and blend mode, from the picture up to the drawing. */
async function pictureTreatment(page: Page): Promise<{ filters: string[]; blends: string[] }> {
  return page.locator("[data-photo-image]").evaluate((image) => {
    const filters: string[] = [];
    const blends: string[] = [];
    let el: Element | null = image;
    while (el && el.tagName.toLowerCase() !== "svg") {
      const style = getComputedStyle(el);
      filters.push(style.filter);
      blends.push(style.mixBlendMode);
      el = el.parentElement;
    }
    return { filters, blends };
  });
}

test.describe("the picture as it is, in every theme", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name === "android", "proved on a computer and in WebKit on an iPhone");
  });

  for (const theme of ["slate", "daylight"] as const) {
    test(`${theme}: the red block stays red, with no filter and no blend, and See-through still works`, async ({
      page,
    }, testInfo) => {
      await page.addInitScript((t) => window.localStorage.setItem("shaper-theme", t), theme);
      await openTemplate(page);
      await expect(page.locator("html")).toHaveClass(new RegExp(`theme-${theme}`));
      const photo = await madeUpBoardPhoto(page, { decoy: true });
      await tracePhoto(page, photo);

      const treatment = await pictureTreatment(page);
      expect(treatment.filters.every((f) => f === "none"), JSON.stringify(treatment)).toBe(true);
      expect(treatment.blends.every((b) => b === "normal"), JSON.stringify(treatment)).toBe(true);
      await expect(page.locator("[data-photo-image]")).not.toHaveAttribute("filter", /.+/);
      await expect(page.locator("[data-photo-image]")).toHaveAttribute("opacity", "0.35");

      await seeThroughSolid(page);
      const [block] = await onScreen(page, [photo.block]);
      let red: Rgb = [0, 0, 0];
      await expect
        .poll(async () => {
          [red] = await pixelsAt(page, [block]);
          return red[0] - Math.max(red[1], red[2]);
        })
        .toBeGreaterThan(90);
      testInfo.annotations.push({ type: `${theme} red block`, description: JSON.stringify(red) });
    });
  }
});
