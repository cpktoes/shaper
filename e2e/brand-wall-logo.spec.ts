import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { YOUR_BRAND_COPY } from "../components/brand/your-brand-copy";
import { BRAND_FIXTURE_DIR, BRAND_FIXTURE_LOGOS } from "../lib/brand/__fixtures__/brand-fixture-logos";
import { BRAND_STAND_IN_SAVE_COOKIE } from "../lib/brand/brand-stand-in";
import { LOGO_ACCEPT, LOGO_MAX_CHARS } from "../lib/brand/logo-size";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { brandStandIn } from "./helpers/brand";
import { logoPng, noisePng, pickWallLogo, textFile } from "./helpers/brand-pictures";
import { appSettingsDialog, openAppSettings } from "./helpers/settings";

/**
 * YOUR BRAND's Wall row (Phase 19, plan 19-09; D-26, D-28; UI-SPEC items 22–33): a premium shaper's optional second logo
 * for the 3D bay's walls, with its own Upload Wall Logo… / Replace Wall Logo…, Remove Wall Logo… and its own question and
 * status line, through the very same picture rules as the paper logo. A premium shaper is played by the dev-only stand-in
 * (`e2e/helpers/brand.ts`); the white wall logo picked here is the committed fixture drawn by
 * `scripts/make-brand-fixture-logos.ts`, and every other picture is generated (`e2e/helpers/brand-pictures.ts`). Sizes are
 * checked against the rules, never an exact encoded length (ruling 5).
 */

const COPY = YOUR_BRAND_COPY;
/** The 3D bay's first frame is slow on WebKit on the suite's development server (brand-bay.spec.ts). */
const FIRST_FRAME_MS = 30_000;
/** The committed white wall logo, picked by its path the way a shaper picks a file. */
const WHITE_WALL_PATH = path.join(BRAND_FIXTURE_DIR, BRAND_FIXTURE_LOGOS.wallWhite.file);

test.beforeEach(async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(
    ([bannerKey, tipKey]) => {
      window.sessionStorage.setItem(bannerKey, "true");
      window.localStorage.setItem(tipKey, "true");
    },
    [BANNER_DISMISSAL_KEY, TOOLBAR_TIP_DISMISSAL_KEY] as const,
  );
});

/** Opens App Default Settings on a page and returns YOUR BRAND once its premium part has loaded. */
async function openYourBrand(page: Page, where = "/design/outline"): Promise<Locator> {
  if (where !== "") await page.goto(where);
  const dialog = await openAppSettings(page);
  const section = dialog.locator("[data-app-settings-brand]");
  await expect(section.locator("[data-brand-preview] svg")).toBeVisible({ timeout: 20_000 });
  await section.locator('[data-brand-logo-row="wall"]').scrollIntoViewIfNeeded();
  return section;
}

const wallBox = (section: Locator) => section.locator("[data-brand-wall-logo-box]");
const wallImg = (section: Locator) => section.locator("[data-brand-wall-logo-box] img");
const paperImg = (section: Locator) => section.locator('[data-brand-logo-box="stored"] img');
const wallStatus = (section: Locator) => section.locator("[data-brand-wall-logo-status]");
const paperStatus = (section: Locator) => section.locator("[data-brand-logo-status]");
const wallQuestion = (section: Locator) => section.locator("[data-brand-wall-remove-confirm]");
const paperQuestion = (section: Locator) => section.locator("[data-brand-remove-confirm]");
const button = (section: Locator, name: string) => section.getByRole("button", { name, exact: true });
const previewLogo = (section: Locator) => section.locator('[data-brand-preview] [data-sheet-part="brand-logo"]');

/** Starts recording the Wall row's status line's changes, with the Wall swatch's state at each. */
async function watchWallStatus(page: Page) {
  await page.evaluate(() => {
    const line = document.querySelector("[data-brand-wall-logo-status]");
    if (!line) throw new Error("no wall status line");
    const log: { kind: string; box: string }[] = [];
    (window as unknown as { __wallStatusLog: typeof log }).__wallStatusLog = log;
    const record = () => {
      const box = document.querySelector("[data-brand-wall-logo-box]");
      log.push({ kind: line.getAttribute("data-brand-wall-logo-status") ?? "", box: box?.getAttribute("data-brand-wall-logo-box") ?? "" });
    };
    record();
    new MutationObserver(record).observe(line, { attributes: true, attributeFilter: ["data-brand-wall-logo-status"] });
  });
}

async function wallStatusLog(page: Page): Promise<{ kind: string; box: string }[]> {
  return page.evaluate(() => (window as unknown as { __wallStatusLog: { kind: string; box: string }[] }).__wallStatusLog);
}

async function expectInk(line: Locator, ink: "muted" | "warning") {
  await expect(line).toHaveClass(new RegExp(ink === "muted" ? "text-surf-ink-muted" : "text-surf-warning-ink"));
}

test.describe("YOUR BRAND's Wall row", () => {
  test("with only a paper logo the Wall swatch shows it, Upload Wall Logo… shows, and the picker is the paper row's", async ({
    page,
  }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await expect(wallBox(section)).toHaveAttribute("data-brand-wall-logo-box", "paper");
    expect(await wallImg(section).getAttribute("src")).toBe(await paperImg(section).getAttribute("src"));
    await expect(wallImg(section)).toHaveAttribute("aria-hidden", "true");
    await expect(button(section, COPY.wallLogo.upload)).toBeVisible();
    await expect(button(section, COPY.wallLogo.remove)).toHaveCount(0);
    const input = section.locator("[data-brand-wall-logo-input]");
    await expect(input).toHaveAttribute("accept", LOGO_ACCEPT);
    await expect(input).toHaveAttribute("type", "file");
    expect(await input.getAttribute("capture")).toBeNull();
    await expect(wallStatus(section)).toHaveAttribute("role", "status");
    await expect(wallStatus(section)).toHaveAttribute("data-brand-wall-logo-status", "");
    // The two rows' captions, and the Wall row's hint as its last line (D-28).
    const wallRow = section.locator('[data-brand-logo-row="wall"]');
    await expect(section.locator('[data-brand-logo-row="paper"]').getByText(COPY.logo.paper, { exact: true })).toBeVisible();
    await expect(wallRow.getByText(COPY.logo.wall, { exact: true })).toBeVisible();
    await expect(wallRow.locator("[data-brand-wall-note]")).toHaveText(COPY.wallLogo.hint);
    expect(await wallRow.evaluate((row) => row.lastElementChild?.hasAttribute("data-brand-wall-note"))).toBe(true);
  });

  test("with no logo at all both swatches read No logo, and the hint still shows", async ({ page }) => {
    await brandStandIn(page, "lines-only");
    const section = await openYourBrand(page);
    await expect(section.locator("[data-brand-logo-box]")).toHaveAttribute("data-brand-logo-box", "empty");
    await expect(wallBox(section)).toHaveAttribute("data-brand-wall-logo-box", "empty");
    await expect(wallBox(section)).toHaveText(COPY.logo.empty);
    await expect(section.locator("[data-brand-wall-note]")).toHaveText(COPY.wallLogo.hint);
  });

  test("picking the white logo: getting ready, then the Wall swatch, Replace and Remove; the paper logo untouched", async ({
    page,
  }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    const paperBefore = await paperImg(section).getAttribute("src");
    const previewBefore = await previewLogo(section).getAttribute("href");
    await watchWallStatus(page);

    await pickWallLogo(page, WHITE_WALL_PATH);
    await expect(wallBox(section)).toHaveAttribute("data-brand-wall-logo-box", "stored");
    const log = await wallStatusLog(page);
    expect(log.some((entry) => entry.kind === "reading"), JSON.stringify(log)).toBe(true);
    // While it was being read the swatch still showed the paper logo.
    for (const entry of log.filter((e) => e.kind === "reading")) expect(entry.box).toBe("paper");
    await expect(wallStatus(section)).toHaveAttribute("data-brand-wall-logo-status", "");

    const img = wallImg(section);
    await expect(img).toHaveAttribute("alt", COPY.wallLogo.alt);
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    const picture = await img.evaluate((el: HTMLImageElement) => ({
      width: el.naturalWidth,
      height: el.naturalHeight,
      src: el.getAttribute("src") ?? "",
    }));
    expect(picture.width).toBe(1024);
    expect(picture.height).toBe(512);
    expect(picture.src.startsWith("data:image/png;base64,")).toBe(true);
    expect(picture.src.length).toBeLessThanOrEqual(LOGO_MAX_CHARS);
    console.log(`[stored] ${test.info().project.name} white wall logo: ${picture.width} x ${picture.height}, ${picture.src.length} chars`);

    await expect(button(section, COPY.wallLogo.replace)).toBeVisible();
    await expect(button(section, COPY.wallLogo.remove)).toBeVisible();
    await expect(button(section, COPY.wallLogo.upload)).toHaveCount(0);
    expect(await paperImg(section).getAttribute("src")).toBe(paperBefore);
    expect(await previewLogo(section).getAttribute("href")).toBe(previewBefore);
    await expect(paperStatus(section)).toHaveAttribute("data-brand-logo-status", "");
  });

  test("a picture with too much detail is refused on the Wall row alone, the swatch kept", async ({ page }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await pickWallLogo(page, noisePng());
    await expect(wallStatus(section)).toHaveAttribute("data-brand-wall-logo-status", "too-much-detail", { timeout: 30_000 });
    await expect(wallStatus(section)).toHaveText(COPY.status.tooMuchDetail);
    await expectInk(wallStatus(section), "warning");
    await expect(paperStatus(section)).toHaveAttribute("data-brand-logo-status", "");
    await expect(wallBox(section)).toHaveAttribute("data-brand-wall-logo-box", "paper");
  });

  test("a file that isn't a picture is refused with the paper row's own words", async ({ page }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await pickWallLogo(page, textFile());
    await expect(wallStatus(section)).toHaveAttribute("data-brand-wall-logo-status", "not-a-picture");
    await expect(wallStatus(section)).toHaveText(COPY.status.notAPicture);
    await expect(wallBox(section)).toHaveAttribute("data-brand-wall-logo-box", "paper");
  });

  test("a small wall logo is kept, with the wall's own small line in muted ink", async ({ page }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await pickWallLogo(page, logoPng(200, 100));
    await expect(wallBox(section)).toHaveAttribute("data-brand-wall-logo-box", "stored");
    await expect(wallStatus(section)).toHaveAttribute("data-brand-wall-logo-status", "small");
    await expect(wallStatus(section)).toHaveText(COPY.wallStatus.small);
    await expectInk(wallStatus(section), "muted");
  });
});

test.describe("Remove Wall Logo…, asked in place", () => {
  test("the question says the walls go back to the paper logo; Esc, Keep and Remove each do their part", async ({ page }) => {
    await brandStandIn(page, "wide-white-wall");
    const section = await openYourBrand(page);
    const dialog = appSettingsDialog(page);
    await expect(wallBox(section)).toHaveAttribute("data-brand-wall-logo-box", "stored");
    const before = await wallImg(section).getAttribute("src");

    await button(section, COPY.wallLogo.remove).click();
    await expect(wallQuestion(section)).toBeVisible();
    await expect(wallQuestion(section)).toContainText(COPY.wallRemove.question);
    await expect(wallQuestion(section)).toContainText(COPY.wallRemove.lineToPaper);
    const keep = button(section, COPY.wallRemove.keep);
    await expect(keep).toBeFocused();
    expect(await wallQuestion(section).getByRole("button").allTextContents()).toEqual([
      COPY.wallRemove.keep,
      COPY.wallRemove.confirm,
    ]);

    // Esc closes the question and keeps the settings open and the wall logo.
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(wallQuestion(section)).toHaveCount(0);
    expect(await wallImg(section).getAttribute("src")).toBe(before);

    // Keep returns focus to Remove Wall Logo….
    await button(section, COPY.wallLogo.remove).click();
    await expect(keep).toBeFocused();
    await keep.click();
    await expect(wallQuestion(section)).toHaveCount(0);
    await expect(button(section, COPY.wallLogo.remove)).toBeFocused();

    // Remove sends the walls back to the paper logo, and focus to Upload Wall Logo….
    await button(section, COPY.wallLogo.remove).click();
    await button(section, COPY.wallRemove.confirm).click();
    await expect(wallBox(section)).toHaveAttribute("data-brand-wall-logo-box", "paper");
    await expect(button(section, COPY.wallLogo.upload)).toBeFocused();
    await expect(button(section, COPY.wallLogo.remove)).toHaveCount(0);
    await expect(section.locator('[data-brand-logo-box="stored"]')).toHaveCount(1);
  });

  test("with no paper logo the question says the walls go back to Shaper Assistant's own, and removal leaves No logo", async ({
    page,
  }) => {
    await brandStandIn(page, "wall-only");
    const section = await openYourBrand(page);
    await expect(wallBox(section)).toHaveAttribute("data-brand-wall-logo-box", "stored");
    await button(section, COPY.wallLogo.remove).click();
    await expect(wallQuestion(section)).toContainText(COPY.wallRemove.lineToOwn);
    await button(section, COPY.wallRemove.confirm).click();
    await expect(wallBox(section)).toHaveAttribute("data-brand-wall-logo-box", "empty");
    await expect(wallBox(section)).toHaveText(COPY.logo.empty);
  });

  test("with a wall logo stored, the paper question says the wall logo stays; one question at a time", async ({ page }) => {
    await brandStandIn(page, "wide-white-wall");
    const section = await openYourBrand(page);
    await button(section, COPY.logo.remove).click();
    await expect(paperQuestion(section)).toContainText(COPY.remove.lineWallStays);
    await expect(button(section, COPY.remove.keep)).toBeFocused();

    // Opening the wall's question closes the paper's.
    await button(section, COPY.wallLogo.remove).click();
    await expect(wallQuestion(section)).toBeVisible();
    await expect(paperQuestion(section)).toHaveCount(0);
    await expect(button(section, COPY.wallRemove.keep)).toBeFocused();

    // Esc still closes the open question, not the settings.
    await page.keyboard.press("Escape");
    await expect(wallQuestion(section)).toHaveCount(0);
    await expect(appSettingsDialog(page)).toBeVisible();

    // And the other way round.
    await button(section, COPY.wallLogo.remove).click();
    await button(section, COPY.logo.remove).click();
    await expect(paperQuestion(section)).toBeVisible();
    await expect(wallQuestion(section)).toHaveCount(0);
  });
});

test.describe("the Wall row on a phone", () => {
  test("on a touch pointer the wall's buttons and its question's are each at least 44 tall", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "touch sizes");
    await brandStandIn(page, "wide-white-wall");
    const section = await openYourBrand(page);
    const tall = (name: string) => button(section, name).evaluate((el) => (el as HTMLElement).offsetHeight);
    for (const name of [COPY.wallLogo.replace, COPY.wallLogo.remove]) expect(await tall(name), name).toBeGreaterThanOrEqual(44);
    await button(section, COPY.wallLogo.remove).click();
    for (const name of [COPY.wallRemove.keep, COPY.wallRemove.confirm]) {
      expect(await tall(name), name).toBeGreaterThanOrEqual(44);
    }
    await button(section, COPY.wallRemove.confirm).click();
    expect(await tall(COPY.wallLogo.upload)).toBeGreaterThanOrEqual(44);
  });

  test("on a 360 phone the Wall row, its question and the note under the lines cause no sideways scroll", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "a phone's width");
    await page.setViewportSize({ width: 360, height: 640 });
    await brandStandIn(page, "wide-white-wall");
    const section = await openYourBrand(page);
    const noSideways = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      const sizes = await appSettingsDialog(page).evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
      expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
    };
    await noSideways();
    for (const hook of ['[data-brand-logo-row="wall"]', "[data-brand-wall-note]", "[data-brand-lines-note]"]) {
      const box = await section.locator(hook).evaluate((el) => {
        const r = el.getBoundingClientRect();
        const s = el.closest("[data-app-settings-brand]")!.getBoundingClientRect();
        return { left: r.left, right: r.right, sectionLeft: s.left, sectionRight: s.right };
      });
      expect(box.left, hook).toBeGreaterThanOrEqual(box.sectionLeft - 0.5);
      expect(box.right, hook).toBeLessThanOrEqual(box.sectionRight + 0.5);
    }
    await button(section, COPY.wallLogo.remove).click();
    const question = await wallQuestion(section).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { right: r.right, buttonsRight: Math.max(...[...el.querySelectorAll("button")].map((b) => b.getBoundingClientRect().right)) };
    });
    expect(question.buttonsRight).toBeLessThanOrEqual(question.right + 0.5);
    await noSideways();
  });
});

test.describe("the bay follows the wall logo while 3D is open", () => {
  /** Records every change of the 3D host's `data-bay-logos`, from now on. */
  async function watchHost(host: Locator) {
    await host.evaluate((el) => {
      const log: (string | null)[] = [];
      (window as unknown as { __bayLog: typeof log }).__bayLog = log;
      new MutationObserver(() => log.push(el.getAttribute("data-bay-logos"))).observe(el, {
        attributes: true,
        attributeFilter: ["data-bay-logos"],
      });
    });
  }
  const bayLog = (page: Page) => page.evaluate(() => (window as unknown as { __bayLog: (string | null)[] }).__bayLog);

  async function openBay(page: Page) {
    await page.goto("/design/3d");
    const host = page.locator("[data-board-3d]");
    await expect(host).toHaveAttribute("data-board-state", "ready", { timeout: FIRST_FRAME_MS });
    await expect(host).toHaveAttribute("data-bay-logos", "ready", { timeout: FIRST_FRAME_MS });
    return host;
  }

  test("a wall logo picked over the bay re-hangs the walls with it; Remove Wall Logo hangs the paper logo again", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "android", "the computer and the iPhone carry it");
    test.setTimeout(150_000);
    await brandStandIn(page, "wide");
    const host = await openBay(page);
    await expect(host).toHaveAttribute("data-bay-brand-logo", "paper");

    const section = await openYourBrand(page, "");
    await watchHost(host);
    await pickWallLogo(page, WHITE_WALL_PATH);
    await expect(wallBox(section)).toHaveAttribute("data-brand-wall-logo-box", "stored");
    await expect.poll(async () => (await bayLog(page)).includes(null), { timeout: FIRST_FRAME_MS }).toBe(true);
    await expect.poll(async () => (await bayLog(page)).at(-1), { timeout: FIRST_FRAME_MS }).toBe("ready");
    await expect(host).toHaveAttribute("data-bay-logo-source", "brand");
    await expect(host).toHaveAttribute("data-bay-brand-logo", "wall");

    await watchHost(host);
    await button(section, COPY.wallLogo.remove).click();
    await button(section, COPY.wallRemove.confirm).click();
    await expect(host).toHaveAttribute("data-bay-brand-logo", "paper", { timeout: FIRST_FRAME_MS });
    await expect.poll(async () => (await bayLog(page)).at(-1), { timeout: FIRST_FRAME_MS }).toBe("ready");
    await expect(host).toHaveAttribute("data-bay-logo-source", "brand");
  });

  test("with only a wall logo, removing it hangs Shaper Assistant's own logos", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "android", "the computer and the iPhone carry it");
    test.setTimeout(150_000);
    await brandStandIn(page, "wall-only");
    const host = await openBay(page);
    await expect(host).toHaveAttribute("data-bay-logo-source", "brand");
    await expect(host).toHaveAttribute("data-bay-brand-logo", "wall");

    const section = await openYourBrand(page, "");
    await watchHost(host);
    await button(section, COPY.wallLogo.remove).click();
    await button(section, COPY.wallRemove.confirm).click();
    await expect(host).toHaveAttribute("data-bay-logo-source", "founder", { timeout: FIRST_FRAME_MS });
    await expect(host).not.toHaveAttribute("data-bay-brand-logo");
    await expect.poll(async () => (await bayLog(page)).at(-1), { timeout: FIRST_FRAME_MS }).toBe("ready");
  });
});

test.describe("a wall logo that can't be saved says so", () => {
  test("the wall's save-failed line shows after the retries, the paper line stays empty, and a new pick clears it", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one computer waits out the retries");
    test.setTimeout(150_000);
    await brandStandIn(page, "wide-white-wall");
    await page.context().addCookies([{ name: BRAND_STAND_IN_SAVE_COOKIE, value: "fail", url: testInfo.project.use.baseURL! }]);
    const section = await openYourBrand(page);
    const before = await wallImg(section).getAttribute("src");

    // The pick shows at once; the save behind it fails after 1, 4 and 15 seconds of retries.
    await pickWallLogo(page, logoPng(1024, 512));
    await expect.poll(async () => (await wallImg(section).getAttribute("src")) !== before).toBe(true);
    await expect(wallStatus(section)).toHaveAttribute("data-brand-wall-logo-status", "save-failed", { timeout: 40_000 });
    await expect(wallStatus(section)).toHaveText(COPY.wallStatus.saveFailed);
    await expectInk(wallStatus(section), "warning");
    await expect(paperStatus(section)).toHaveAttribute("data-brand-logo-status", "");

    // A new wall pick clears it at once.
    await pickWallLogo(page, logoPng(800, 400));
    await expect(wallStatus(section)).not.toHaveAttribute("data-brand-wall-logo-status", "save-failed");
  });
});

test.describe("a wall logo the server declines says so at once (code review WR-01)", () => {
  test("a refused wall save shows the wall's save-failed line within seconds, and the paper line stays empty", async ({
    page,
  }, testInfo) => {
    await brandStandIn(page, "wide-white-wall");
    await page.context().addCookies([{ name: BRAND_STAND_IN_SAVE_COOKIE, value: "refuse", url: testInfo.project.use.baseURL! }]);
    const section = await openYourBrand(page);
    const before = await wallImg(section).getAttribute("src");

    await pickWallLogo(page, logoPng(1024, 512));
    await expect.poll(async () => (await wallImg(section).getAttribute("src")) !== before).toBe(true);
    await expect(wallStatus(section)).toHaveAttribute("data-brand-wall-logo-status", "save-failed", { timeout: 8_000 });
    await expect(wallStatus(section)).toHaveText(COPY.wallStatus.saveFailed);
    await expect(paperStatus(section)).toHaveAttribute("data-brand-logo-status", "");
  });
});
