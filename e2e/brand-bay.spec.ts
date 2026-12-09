import { expect, test, type Locator, type Page } from "@playwright/test";
import { THREE_D_COPY } from "../components/3d/three-d-copy";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { decodePng } from "./helpers/canvas-pixels";
import { brandStandIn } from "./helpers/brand";

/**
 * A premium shaper's own logo on the four walls of the 3D bay (Phase 19, plan 05, D-14, D-15, D-23, D-24, R4, R5).
 *
 * The host says whose logos hang (`data-bay-logo-source`: `brand` or `founder`), which of the shaper's two logos it is
 * (`data-bay-brand-logo`: `paper` or `wall`, plan 19-09, D-26; absent for the founder's) and when both of a hanging's
 * pictures have come (`data-bay-logos="ready"`). The test logos are the stand-in's fixtures: a teal field (rgb 12, 84, 92) with a white
 * shape inside, see-through around it, so the shaper's logo is counted by its teal and the founder's by its white. The
 * white wall logo (`wide-white-wall`, `wall-only`) is white with a see-through bar: counted by its white, with no teal
 * up high to show the wide paper logo is not what hangs.
 *
 * The helpers are copies of `e2e/three-d-bay.spec.ts`'s, which this spec leaves untouched.
 */

/** WebKit draws its first frame more slowly on the suite's development server. */
const FIRST_FRAME_MS = 30_000;
/** The fixture logos' teal (`lib/brand/__fixtures__/brand-fixture-logos.ts`), and how far a dot may stray from it. */
const TEAL: readonly [number, number, number] = [12, 84, 92];
const TEAL_TOLERANCE = 10;

async function dismissStrips(page: Page) {
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
}

function boardHost(page: Page) {
  return page.locator("[data-board-3d]");
}

async function waitForBoard(page: Page) {
  const host = boardHost(page);
  await expect(host).toHaveAttribute("data-board-state", "ready", { timeout: FIRST_FRAME_MS });
  await expect
    .poll(async () => Number((await host.getAttribute("data-frames")) ?? 0), { timeout: FIRST_FRAME_MS })
    .toBeGreaterThanOrEqual(1);
  return host;
}

function view(page: Page, name: string) {
  return page.getByRole("group", { name: THREE_D_COPY.viewsGroup, exact: true }).getByRole("button", { name, exact: true });
}

function modeButton(page: Page, name: string) {
  return page.getByRole("group", { name: THREE_D_COPY.modeGroup, exact: true }).getByRole("button", { name, exact: true });
}

function cornerSwitch(page: Page, name: string) {
  return page.locator("[data-viewer-toolbar]").getByRole("button", { name, exact: true });
}

/** Waits until nothing is moving: the same turn and the same viewer across a quarter second. */
async function settled(host: Locator) {
  let last = "";
  await expect
    .poll(
      async () => {
        const now = `${await host.getAttribute("data-turn")} ${await host.getAttribute("data-viewer")}`;
        const same = now === last;
        last = now;
        return same;
      },
      { intervals: [250], timeout: 10_000 },
    )
    .toBe(true);
}

/** Two presses of the Room icon, from the theme room to no room: the first stops at the bright blue room. */
async function toNoRoom(page: Page, host: Locator) {
  const room = cornerSwitch(page, THREE_D_COPY.room);
  await room.click();
  await expect(host).toHaveAttribute("data-bay-look", "blue");
  await room.click();
  await expect(host).toHaveAttribute("data-bay-look", "none");
}

type Region = readonly [x0: number, x1: number, y0: number, y1: number];

/** Up high in the middle of the first view, where it faces the back wall's logo and nothing else (three-d-bay's test 20). */
const UP_HIGH: Region = [0.3, 0.7, 0, 0.35];
/** The far end wall's logo, high above the board, from Walk Around's Nose (three-d-bay's test 20b). */
const FAR_WALL: Region = [0.3, 0.7, 0, 0.3];
/** The side wall's logo, where the circle hangs, from Walk Around's Side (three-d-bay's test 20b). */
const SIDE_WALL: Region = [0.4, 0.6, 0.15, 0.4];

const isTeal = (r: number, g: number, b: number) =>
  Math.abs(r - TEAL[0]) <= TEAL_TOLERANCE && Math.abs(g - TEAL[1]) <= TEAL_TOLERANCE && Math.abs(b - TEAL[2]) <= TEAL_TOLERANCE;
const isWhite = (r: number, g: number, b: number) => r > 245 && g > 245 && b > 245;

/** How many dots of a colour the drawing shows in a share of the picture, with the corner's buttons out of the way. */
async function countIn(host: Locator, [x0, x1, y0, y1]: Region, like: (r: number, g: number, b: number) => boolean) {
  const { width, height, rgba } = decodePng(
    await host.screenshot({ style: "[data-viewer-zoom], [data-viewer-toolbar] { visibility: hidden !important; }" }),
  );
  let count = 0;
  for (let y = Math.round(height * y0); y < height * y1; y++) {
    for (let x = Math.round(width * x0); x < width * x1; x++) {
      const i = 4 * (y * width + x);
      if (like(rgba[i], rgba[i + 1], rgba[i + 2])) count++;
    }
  }
  return count;
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  await dismissStrips(page);
});

test.describe("a premium shaper's logo on the bay's walls", () => {
  test("a square logo hangs on the back wall in the theme room, the blue room and with no room (D-14, D-15)", async ({ page }) => {
    await brandStandIn(page, "square");
    await page.goto("/design/3d");
    const host = await waitForBoard(page);
    await expect(host).toHaveAttribute("data-bay-logo-source", "brand");
    await expect(host).toHaveAttribute("data-bay-brand-logo", "paper");
    await expect(host).toHaveAttribute("data-bay-logos", "ready", { timeout: FIRST_FRAME_MS });
    const tealUpHigh = () => countIn(host, UP_HIGH, isTeal);
    await expect.poll(tealUpHigh).toBeGreaterThan(100);
    await cornerSwitch(page, THREE_D_COPY.room).click();
    await expect(host).toHaveAttribute("data-bay-look", "blue");
    await expect.poll(tealUpHigh).toBeGreaterThan(100);
    await cornerSwitch(page, THREE_D_COPY.room).click();
    await expect(host).toHaveAttribute("data-bay", "off");
    await expect.poll(tealUpHigh).toBeGreaterThan(100);
    // The shaper's logo is what hangs from the first frame: it never gave way to the founder's.
    await expect(host).toHaveAttribute("data-bay-logo-source", "brand");
  });

  for (const choice of ["tall", "very-wide"] as const) {
    test(`a ${choice} logo hangs too, both of its pictures come`, async ({ page }) => {
      await brandStandIn(page, choice);
      await page.goto("/design/3d");
      const host = await waitForBoard(page);
      await expect(host).toHaveAttribute("data-bay-logo-source", "brand");
      await expect(host).toHaveAttribute("data-bay-brand-logo", "paper");
      await expect(host).toHaveAttribute("data-bay-logos", "ready", { timeout: FIRST_FRAME_MS });
    });
  }

  test("a white wall logo hangs on the back wall in place of the paper logo, and alone with no room (D-26)", async ({
    page,
  }) => {
    await brandStandIn(page, "wide-white-wall");
    await page.goto("/design/3d");
    const host = await waitForBoard(page);
    await expect(host).toHaveAttribute("data-bay-logo-source", "brand");
    await expect(host).toHaveAttribute("data-bay-brand-logo", "wall");
    await expect(host).toHaveAttribute("data-bay-logos", "ready", { timeout: FIRST_FRAME_MS });
    // White up high, and none of the wide paper logo's teal: the wall logo hangs, not the paper one.
    await expect.poll(() => countIn(host, UP_HIGH, isWhite)).toBeGreaterThan(100);
    expect(await countIn(host, UP_HIGH, isTeal)).toBeLessThan(20);
    await toNoRoom(page, host);
    await settled(host);
    await expect.poll(() => countIn(host, UP_HIGH, isWhite)).toBeGreaterThan(100);
    expect(await countIn(host, UP_HIGH, isTeal)).toBeLessThan(20);
    await expect(host).toHaveAttribute("data-bay-brand-logo", "wall");
  });

  test("a wall logo with no paper logo hangs on the walls too (D-26)", async ({ page }) => {
    await brandStandIn(page, "wall-only");
    await page.goto("/design/3d");
    const host = await waitForBoard(page);
    await expect(host).toHaveAttribute("data-bay-logo-source", "brand");
    await expect(host).toHaveAttribute("data-bay-brand-logo", "wall");
    await expect(host).toHaveAttribute("data-bay-logos", "ready", { timeout: FIRST_FRAME_MS });
  });

  for (const [name, choice] of [
    ["a free visitor", null],
    ["a premium shaper with no logo stored", "lines-only"],
  ] as const) {
    test(`${name} gets the founder's logos, as today (D-23, R5)`, async ({ page }) => {
      if (choice) await brandStandIn(page, choice);
      await page.goto("/design/3d");
      const host = await waitForBoard(page);
      await expect(host).toHaveAttribute("data-bay-logo-source", "founder");
      await expect(host).not.toHaveAttribute("data-bay-brand-logo");
      await expect(host).toHaveAttribute("data-bay-logos", "ready", { timeout: FIRST_FRAME_MS });
      await expect.poll(() => countIn(host, UP_HIGH, isWhite)).toBeGreaterThan(100);
    });
  }

  test("the side wall and the far end wall carry the logo with the room, and lose it with no room (D-15)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one computer has the dots to count a logo by");
    await brandStandIn(page, "square");
    await page.goto("/design/3d");
    const host = await waitForBoard(page);
    await expect(host).toHaveAttribute("data-bay-logos", "ready", { timeout: FIRST_FRAME_MS });
    await modeButton(page, THREE_D_COPY.modeWalk).click();

    // Nose faces the far end wall, and its logo, high above the board.
    await view(page, THREE_D_COPY.views.nose).click();
    await settled(host);
    const farWithRoom = await countIn(host, FAR_WALL, isTeal);
    await toNoRoom(page, host);
    await settled(host);
    const farNoRoom = await countIn(host, FAR_WALL, isTeal);

    // Two presses back to the theme room: the first is the fourth step, no room and no logo (fast 227).
    await cornerSwitch(page, THREE_D_COPY.room).click();
    await expect(host).toHaveAttribute("data-bay-look", "bare");
    await cornerSwitch(page, THREE_D_COPY.room).click();
    await expect(host).toHaveAttribute("data-bay-look", "theme");
    await settled(host);
    await view(page, THREE_D_COPY.views.side).click();
    await settled(host);
    const sideWithRoom = await countIn(host, SIDE_WALL, isTeal);
    await toNoRoom(page, host);
    await settled(host);
    const sideNoRoom = await countIn(host, SIDE_WALL, isTeal);

    expect(farWithRoom).toBeGreaterThan(100);
    expect(farNoRoom).toBeLessThan(farWithRoom / 10);
    expect(sideWithRoom).toBeGreaterThan(100);
    expect(sideNoRoom).toBeLessThan(sideWithRoom / 10);
  });

  test("a white wall logo hangs on the side wall with the room, and no teal paper logo there (D-26)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one computer has the dots to count a logo by");
    await brandStandIn(page, "wide-white-wall");
    await page.goto("/design/3d");
    const host = await waitForBoard(page);
    await expect(host).toHaveAttribute("data-bay-logos", "ready", { timeout: FIRST_FRAME_MS });
    await expect(host).toHaveAttribute("data-bay-brand-logo", "wall");
    await modeButton(page, THREE_D_COPY.modeWalk).click();
    await view(page, THREE_D_COPY.views.side).click();
    await settled(host);
    expect(await countIn(host, SIDE_WALL, isWhite)).toBeGreaterThan(100);
    expect(await countIn(host, SIDE_WALL, isTeal)).toBeLessThan(20);
  });
});

test.describe("a stored picture that will not decode never leaves bare walls (code review IN-06)", () => {
  test("the bay falls back to the founder's logos, says so, and still reports its logos ready", async ({ page }) => {
    // The stand-in's logo is a data URL; the scene's texture loader sets it as an <img> src. Handing the loader a data
    // URL that is no picture at all (only for the long ones, the logos') makes that one fail to decode, as a stored picture
    // with a good header and a bad body would.
    await page.addInitScript(() => {
      const proto = HTMLImageElement.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(proto, "src");
      if (!descriptor || !descriptor.set) return;
      Object.defineProperty(proto, "src", {
        ...descriptor,
        set(value: string) {
          const broken = typeof value === "string" && value.startsWith("data:image/png;base64,") && value.length > 1000;
          descriptor.set!.call(this, broken ? "data:image/png;base64,AAAA" : value);
        },
      });
    });
    await brandStandIn(page, "square");
    await page.goto("/design/3d");
    const host = await waitForBoard(page);
    await expect(host).toHaveAttribute("data-bay-logos", "ready", { timeout: FIRST_FRAME_MS });
    await expect(host).toHaveAttribute("data-bay-logo-source", "founder");
    await expect(host).not.toHaveAttribute("data-bay-brand-logo");
    // The founder's white logo hangs up high, and none of the shaper's teal.
    await expect.poll(() => countIn(host, UP_HIGH, isWhite)).toBeGreaterThan(100);
    expect(await countIn(host, UP_HIGH, isTeal)).toBeLessThan(20);
  });
});
