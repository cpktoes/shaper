import { devices, expect, test, type Locator, type Page } from "@playwright/test";
import { THREE_D_COPY } from "../components/3d/three-d-copy";

/**
 * 260909-hd9's own proof: the founder's report was "The buttons in the phone viewer should live
 * in the corner and grow from there when more than 1. Currently it appears buttons don't display
 * are still taking up room." The numbers measured below are what replaces "it looks right" — a
 * phone's corner-most icon sits flush with the drawing panel's own corner, the row is exactly as
 * wide as its visible icons plus the gap between them (a hidden icon costs the row nothing), and
 * on a desktop nothing has moved off the identical hand-picked spacing it has always had.
 */

const BANNER_DISMISSAL_KEY = "shaper-sign-in-banner-dismissed";
// 260909-hny insurance: today this changes no measurement, because the toolbar tip is already
// `display: none` in every Playwright project (see e2e/phone-toolbar-tip.spec.ts's header
// comment). It's dismissed here anyway so that if Playwright's WebKit ever implements
// `-webkit-touch-callout`, a strip does not silently appear above every pinned-height and
// bounding-box assertion in this file.
const TOOLBAR_TIP_DISMISSAL_KEY = "shaper-toolbar-tip-dismissed";

/** Matches this suite's own approach: dismiss the sign-in banner via sessionStorage, set before
 * navigation, so its own height never confuses a layout assertion. */
async function dismissSignInBanner(page: Page) {
  await page.addInitScript((key) => {
    window.sessionStorage.setItem(key, "true");
  }, BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => {
    window.localStorage.setItem(key, "true");
  }, TOOLBAR_TIP_DISMISSAL_KEY);
}

/** The gap `ViewerToolbar` puts between buttons — see components/viewer/toolbar-button.tsx's own
 * `VIEWER_TOOLBAR_ROW_CLASS` comment for the 34px-button + 6px-gap = 40px arithmetic this mirrors. */
const TOOLBAR_GAP_PX = 6;
/** The desktop step between buttons the old hand-picked slots produced (0, 40, 80, 120 in from
 * the corner) — hard-coded ONLY in the desktop describe below, on purpose: the desktop contract
 * is the identical line-up, not merely "some consistent spacing". */
const DESKTOP_STEP_PX = 40;

/** The 3D screen's first frame is slow on the suite's development server, slowest on WebKit (about 5 s measured). */
const FIRST_FRAME_MS = 30_000;

/** The 3D corner's five switches, corner first. */
const THREE_D_SWITCHES = [THREE_D_COPY.fins, THREE_D_COPY.blank, THREE_D_COPY.contourStripes, THREE_D_COPY.wireView, THREE_D_COPY.room];
/** Wide view's spoken name, as `three-d-screen.tsx` gives it with the sidebar showing. */
const WIDE_VIEW_NAME = "Hide the sidebar for a wider view";

type Box = { x: number; y: number; width: number; height: number };
type ButtonInfo = { name: string; box: Box };

/**
 * Given a page, returns the visible viewer toolbar row's own bounding box plus the bounding boxes
 * (and accessible names) of only its VISIBLE buttons, in DOM order. Because the row is
 * `flex-row-reverse` (components/viewer/toolbar-button.tsx), a hidden button is excluded by real
 * visibility rather than by name — the whole point being that a hidden button occupies nothing —
 * and the remaining visible buttons stay in DOM order, which is corner-first: index 0 is always
 * the corner-most button.
 */
async function measureToolbar(page: Page): Promise<{ rowBox: Box; buttons: ButtonInfo[] }> {
  const row = page.locator("[data-viewer-toolbar]:visible");
  const rowBox = await row.boundingBox();
  if (!rowBox) throw new Error("toolbar row is missing a bounding box");

  const visibleButtons = row.locator("button:visible");
  const count = await visibleButtons.count();
  const buttons: ButtonInfo[] = [];
  for (let i = 0; i < count; i++) {
    const button = visibleButtons.nth(i);
    const box = await button.boundingBox();
    if (!box) throw new Error("visible toolbar button is missing a bounding box");
    const name = (await button.getAttribute("aria-label")) ?? "";
    buttons.push({ name, box });
  }
  return { rowBox, buttons };
}

/** Opens the 3D screen and waits for the lit board and for React to own the corner (a click before hydration is lost,
 * and the row's buttons draw from the first paint). */
async function openThreeD(page: Page) {
  await page.goto("/design/3d");
  await expect(page.locator("[data-board-3d]")).toHaveAttribute("data-board-state", "ready", { timeout: FIRST_FRAME_MS });
  await page.waitForFunction(() => {
    const el = document.querySelector("[data-viewer-toolbar] button");
    return !!el && Object.keys(el).some((key) => key.startsWith("__reactFiber"));
  });
}

/** A button's touch size, by e2e/rocker-custom.spec.ts's house rule. */
async function touchSize(button: Locator): Promise<{ width: number; height: number }> {
  return button.evaluate((el) => {
    const b = el as HTMLElement;
    const after = getComputedStyle(b, "::after");
    const grow = after.content === "none" || after.position !== "absolute" ? 0 : -parseFloat(after.left || "0");
    return { width: b.offsetWidth + 2 * grow, height: b.offsetHeight + 2 * grow };
  });
}

/** The founder's complaint, stated as a number: the corner-most visible button's right edge sits
 * within 1px of the row's own right edge — no gap where a hidden button's slot used to be. */
function assertCornerFlush(rowBox: Box, cornerButton: ButtonInfo) {
  const distance = Math.abs(cornerButton.box.x + cornerButton.box.width - (rowBox.x + rowBox.width));
  expect(distance, "corner-most button's right edge should sit flush with the row's right edge").toBeLessThanOrEqual(1);
}

/** Proves a hidden button costs the row nothing: the row is exactly as wide as its visible
 * buttons' own measured widths plus one 6px gap for each space between them. */
function assertRowWidthMatchesVisibleButtons(rowBox: Box, buttons: ButtonInfo[]) {
  const totalButtonWidth = buttons.reduce((sum, b) => sum + b.box.width, 0);
  const expectedWidth = totalButtonWidth + TOOLBAR_GAP_PX * (buttons.length - 1);
  expect(
    Math.abs(rowBox.width - expectedWidth),
    "row width should equal the visible buttons' own widths plus one gap per space between them",
  ).toBeLessThanOrEqual(1);
}

/** The visible buttons are contiguous with no overlap: each one's right edge sits one measured
 * button width plus one gap left of the previous (more-corner) one's right edge. Derived from the
 * measured widths rather than a hard-coded step, so this survives a future icon-size change. */
function assertButtonsContiguous(buttons: ButtonInfo[]) {
  for (let i = 1; i < buttons.length; i++) {
    const prev = buttons[i - 1];
    const curr = buttons[i];
    const prevRightEdge = prev.box.x + prev.box.width;
    const currRightEdge = curr.box.x + curr.box.width;
    const expectedCurrRightEdge = prevRightEdge - prev.box.width - TOOLBAR_GAP_PX;
    expect(
      Math.abs(currRightEdge - expectedCurrRightEdge),
      `button ${i} should sit one button width plus one gap left of button ${i - 1}`,
    ).toBeLessThanOrEqual(1);
  }
}

test.describe("phone, upright — the corner icons pack tight with no gap where a hidden one used to be", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "phone-only corner-packing assertions");
    await dismissSignInBanner(page);
  });

  test("TEMPLATE (/design/outline): four icons pack into the corner, Print Template in it", async ({ page }) => {
    await page.goto("/design/outline");

    const { rowBox, buttons } = await measureToolbar(page);
    // Print Template, the drag-points button, (quick 261018-e6w) the fin-placement button, and (Phase 23, 23-01, D-01)
    // the Trace a Photo Camera, appended last so it lands leftmost.
    expect(buttons.length).toBe(4);
    expect(buttons[0].name).toBe("Print Template");
    expect(buttons[1].name).toMatch(/drag points$/);
    expect(buttons[2].name).toBe("Show fin placement");
    expect(buttons[3].name).toBe("Trace a Photo");
    assertCornerFlush(rowBox, buttons[0]);
    assertRowWidthMatchesVisibleButtons(rowBox, buttons);
    assertButtonsContiguous(buttons);
  });

  test("ROCKER (/design/rocker): one icon sits alone in the corner", async ({ page }) => {
    await page.goto("/design/rocker");

    const { rowBox, buttons } = await measureToolbar(page);
    expect(buttons.length).toBe(1);
    // The surviving button is the measuring-points toggle (Phase 11 — it replaced the construction
    // lines toggle in the same slot). Its label reads "Show measuring points" or "Hide measuring
    // points" — matched by pattern, not the whole string, so this is not also a test of its
    // default (phone-screens.spec.ts owns that).
    expect(buttons[0].name).toMatch(/measuring points$/);
    assertCornerFlush(rowBox, buttons[0]);
    assertRowWidthMatchesVisibleButtons(rowBox, buttons);
    assertButtonsContiguous(buttons);
  });

  // Phase 16 (16-17, D-35): Wide view has no sidebar to hide on an upright phone and the 3D screen has no Rotate (D-04),
  // so the five switches take the corner, Fins in it.
  test("3D (/design/3d): the five switches pack into the corner, Fins in it", async ({ page }) => {
    await openThreeD(page);

    const { rowBox, buttons } = await measureToolbar(page);
    expect(buttons.map((b) => b.name)).toEqual(THREE_D_SWITCHES);
    assertCornerFlush(rowBox, buttons[0]);
    assertRowWidthMatchesVisibleButtons(rowBox, buttons);
    assertButtonsContiguous(buttons);
    for (const name of THREE_D_SWITCHES) {
      const touch = await touchSize(page.getByRole("button", { name, exact: true }));
      expect(touch.width, `${name}'s touch box`).toBeGreaterThanOrEqual(44);
      expect(touch.height, `${name}'s touch box`).toBeGreaterThanOrEqual(44);
    }
  });

  test("3D at 320 × 568: the five switches stay inside the drawing", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "iphone", "one phone at the narrowest width");
    await page.setViewportSize({ width: 320, height: 568 });
    await openThreeD(page);

    const { rowBox, buttons } = await measureToolbar(page);
    expect(buttons.map((b) => b.name)).toEqual(THREE_D_SWITCHES);
    assertCornerFlush(rowBox, buttons[0]);
    const canvas = (await page.locator("[data-board-3d]").boundingBox())!;
    expect(rowBox.x).toBeGreaterThanOrEqual(canvas.x);
    expect(rowBox.x + rowBox.width).toBeLessThanOrEqual(canvas.x + canvas.width + 1);
    expect(rowBox.y).toBeGreaterThanOrEqual(canvas.y - 1);
    expect(rowBox.y + rowBox.height).toBeLessThanOrEqual(canvas.y + canvas.height);
  });
});

// D-10 (10-SWEEP-2.md, 2026-09-11) brings this describe home to a real sideways phone. 10-05 had
// re-pointed it at a tablet (`iPad Mini landscape`) because a sideways phone had briefly stopped
// being wide-AND-tall enough for that plan's own width-and-height switch; D-10 withdraws that
// switch, so this file's own subject — Rotate gone on a touch device even where a sidebar survives
// to hide — is provable on a real phone again, at the width real hardware reported (about 844 CSS
// px on an iPhone). Playwright's own `iPhone 14 landscape` descriptor reports 750 x 340 instead —
// an emulator's figure, already under 820px before AND after this plan — so the viewport is
// hand-set on top of that descriptor's other properties (touch, scale factor, user agent). Copied
// verbatim from e2e/phone-layout.spec.ts's own re-pointed describe rather than inventing a second
// pattern.
const {
  defaultBrowserType: iphoneLandscapeBrowserType,
  viewport: iphoneLandscapeEmulatorViewport,
  ...iphoneLandscapeRest
} = devices["iPhone 14 landscape"];
void iphoneLandscapeBrowserType;
void iphoneLandscapeEmulatorViewport;
const realSidewaysIphoneViewport = { ...iphoneLandscapeRest, viewport: { width: 844, height: 390 } };

test.describe("phone held sideways, iPhone — the corner still packs tight, controls beside the board (D-10)", () => {
  test.use({ ...realSidewaysIphoneViewport });

  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== "iphone",
      "this describe supplies its own viewport (a real sideways iPhone, 844x390, WebKit)",
    );
    await dismissSignInBanner(page);
  });

  test("TEMPLATE (/design/outline): five icons pack into the corner, Print Template in it", async ({
    page,
  }) => {
    await page.goto("/design/outline");

    // Load-bearing precondition: a coarse pointer AND a screen at least 820 wide — the switch now
    // reads width alone, so a real sideways iPhone clears the desktop-shell cutoff on width, and
    // the toolbar's own pointer-driven rules read the pointer separately.
    const preconditions = await page.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
      coarsePointer: window.matchMedia("(pointer: coarse)").matches,
      wideEnoughForDesktopShell: window.matchMedia("(min-width: 820px)").matches,
    }));
    expect(preconditions.width).toBe(844);
    expect(preconditions.height).toBe(390);
    expect(preconditions.coarsePointer).toBe(true);
    expect(preconditions.wideEnoughForDesktopShell).toBe(true);

    const { rowBox, buttons } = await measureToolbar(page);
    // Rotate is gone on a touch screen at any width; Wide view survives because the viewport
    // stays on the desktop side of the shell switch and still has a sidebar to hide — this is D-10
    // on real iPhone hardware.
    // Print Template, drag points, Wide View, (quick 261018-e6w) fin placement, and (Phase 23, 23-01) the Camera.
    expect(buttons.length).toBe(5);
    expect(buttons[0].name).toBe("Print Template");
    assertCornerFlush(rowBox, buttons[0]);
  });

  test("3D (/design/3d): Wide view in the corner, then the five switches", async ({ page }) => {
    await openThreeD(page);
    const { rowBox, buttons } = await measureToolbar(page);
    expect(buttons.map((b) => b.name)).toEqual([WIDE_VIEW_NAME, ...THREE_D_SWITCHES]);
    assertCornerFlush(rowBox, buttons[0]);
    assertButtonsContiguous(buttons);
  });
});

test.describe("desktop — the icons sit at the identical spacing they have always had", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "desktop-only spacing assertions");
    await dismissSignInBanner(page);
  });

  const DESKTOP_CASES = [
    // Rotate, Print Template, drag points, Wide View, (quick 261018-e6w) fin placement and (Phase 23, 23-01, D-01) the
    // Trace a Photo Camera, appended last so it sits 200px in on the same 40px step.
    { path: "/design/outline", label: "TEMPLATE", expectedCount: 6 },
    // Quick 261006-qfm added the blank-from-above toggle as ROCKER's fourth, DOM-last button, so it
    // sits 120px in on the same 40px step; the phone describe is unchanged, because the button is
    // hidden below 820.
    { path: "/design/rocker", label: "ROCKER", expectedCount: 4 },
    // Rails v2 (quick 261102-gec plan 02 and fast task 185, 2026-11-02): the Finished Rail toggle took the
    // corner, Ghost Bands sits beside it, and View Full-Size stepped to 80px — three on the same 40px step.
    { path: "/design/rails", label: "RAILS", expectedCount: 3 },
    // Phase 16 (16-17, D-35, D-42; 16-18, D-43): Wide view (no Rotate, D-04), then Fins, Blank, Contour Stripes, Wire
    // View and the Room, appended after it.
    { path: "/design/3d", label: "3D", expectedCount: 6 },
  ] as const;

  for (const { path, label, expectedCount } of DESKTOP_CASES) {
    test(`${label} (${path}): ${expectedCount} icon(s), each at the old 0/40/80/120px line-up`, async ({
      page,
    }) => {
      if (path === "/design/3d") await openThreeD(page);
      else await page.goto(path);

      const { rowBox, buttons } = await measureToolbar(page);
      expect(buttons.length).toBe(expectedCount);
      if (path === "/design/3d") expect(buttons.map((b) => b.name)).toEqual([WIDE_VIEW_NAME, ...THREE_D_SWITCHES]);

      // Hard-coded on purpose: on the desktop the contract is not "some consistent spacing", it
      // is "the identical line-up the hand-written positions produced" — the desktop baseline
      // screenshots alone cannot say which button is which.
      buttons.forEach((button, i) => {
        const distanceFromCorner = rowBox.x + rowBox.width - (button.box.x + button.box.width);
        expect(
          Math.abs(distanceFromCorner - i * DESKTOP_STEP_PX),
          `button ${i} should sit ${i * DESKTOP_STEP_PX}px in from the row's right edge`,
        ).toBeLessThanOrEqual(1);
      });
    });
  }
});
