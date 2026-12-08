import { expect, test, type Locator, type Page } from "@playwright/test";
import { YOUR_BRAND_COPY } from "../components/brand/your-brand-copy";
import { BRAND_LINE_KEYS } from "../lib/brand-preference";
import { BRAND_STAND_IN_SAVE_COOKIE, SALT_LINE_LINES } from "../lib/brand/brand-stand-in";
import { LOGO_ACCEPT, LOGO_LONG_SIDES, LOGO_MAX_CHARS, LOGO_SOFT_BELOW_PX } from "../lib/brand/logo-size";
import { BANNER_DISMISSAL_KEY } from "../lib/models/banner-dismissal";
import { TOOLBAR_TIP_DISMISSAL_KEY } from "../lib/models/toolbar-tip";
import { brandStandIn } from "./helpers/brand";
import {
  bigFile,
  damagedPng,
  exifRotatedJpeg,
  logoPng,
  noisePng,
  pickLogo,
  svgText,
  textFile,
} from "./helpers/brand-pictures";
import { appSettingsDialog, openAppSettings } from "./helpers/settings";

/**
 * YOUR BRAND's logo: Upload Logo…, Replace Logo…, Remove Logo… and the status line (Phase 19, plan 07; D-06, D-07, D-16,
 * D-19; UI-SPEC § 2, § 3, § 15, Amended 4 and 8; the SPEC's upload edges). A premium shaper is played by the dev-only
 * stand-in (`e2e/helpers/brand.ts`); every picture is generated (`e2e/helpers/brand-pictures.ts`), never a committed file.
 *
 * The status line's in-flight state is read by a MutationObserver installed before each pick, which records, at every
 * change of the line, its kind and the Paper swatch's picture (or `empty`), so "the old logo stays until the new one is
 * ready" is proven without racing it. Sizes are checked against the ladder and the cap, never an exact encoded length:
 * WebKit's PNG encoder writes 10–25% fewer characters than Chromium's (ruling 5).
 */

const COPY = YOUR_BRAND_COPY;
const [TOP_RUNG] = LOGO_LONG_SIDES;
/** The 3D bay's first frame is slow on WebKit on the suite's development server (brand-bay.spec.ts). */
const FIRST_FRAME_MS = 30_000;

type StatusRecord = { kind: string; swatch: string };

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
async function openYourBrand(page: Page, path = "/design/outline"): Promise<Locator> {
  if (path !== "") await page.goto(path);
  const dialog = await openAppSettings(page);
  const section = dialog.locator("[data-app-settings-brand]");
  await expect(section.locator("[data-brand-preview] svg")).toBeVisible({ timeout: 20_000 });
  await section.locator("[data-brand-logo-box]").scrollIntoViewIfNeeded();
  return section;
}

const status = (section: Locator) => section.locator("[data-brand-logo-status]");
const logoBox = (section: Locator) => section.locator("[data-brand-logo-box]");
const paper = (section: Locator) => section.locator('[data-brand-logo-box="stored"] img').first();
const confirmation = (section: Locator) => section.locator("[data-brand-remove-confirm]");
const button = (section: Locator, name: string) => section.getByRole("button", { name, exact: true });

/** Starts recording the status line's changes, with the Paper swatch's picture at each. */
async function watchStatus(page: Page) {
  await page.evaluate(() => {
    const line = document.querySelector("[data-brand-logo-status]");
    if (!line) throw new Error("no status line");
    const log: { kind: string; swatch: string }[] = [];
    (window as unknown as { __brandStatusLog: typeof log }).__brandStatusLog = log;
    const record = () => {
      const img = document.querySelector('[data-brand-logo-box="stored"] img');
      log.push({ kind: line.getAttribute("data-brand-logo-status") ?? "", swatch: img ? (img.getAttribute("src") ?? "") : "empty" });
    };
    record();
    new MutationObserver(record).observe(line, { attributes: true, attributeFilter: ["data-brand-logo-status"] });
  });
}

async function statusLog(page: Page): Promise<StatusRecord[]> {
  return page.evaluate(() => (window as unknown as { __brandStatusLog: StatusRecord[] }).__brandStatusLog);
}

/** The Paper swatch's picture: its pixel size and its length in characters. */
async function storedPicture(section: Locator) {
  const img = paper(section);
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  return img.evaluate((el: HTMLImageElement) => ({
    width: el.naturalWidth,
    height: el.naturalHeight,
    chars: el.getAttribute("src")?.length ?? 0,
    prefix: el.getAttribute("src")?.slice(0, 22) ?? "",
  }));
}

/** Writes what the browser stored to the run's output, for the SUMMARY's table. */
function report(what: string, picture: { width: number; height: number; chars: number }) {
  console.log(`[stored] ${test.info().project.name} ${what}: ${picture.width} x ${picture.height}, ${picture.chars} chars`);
}

async function expectInk(line: Locator, ink: "muted" | "warning") {
  await expect(line).toHaveClass(new RegExp(ink === "muted" ? "text-surf-ink-muted" : "text-surf-warning-ink"));
}

test.describe("YOUR BRAND's logo: upload", () => {
  test("the picker takes JPEG, PNG and SVG, JPEG first, and never forces the camera", async ({ page }) => {
    await brandStandIn(page, "lines-only");
    const section = await openYourBrand(page);
    const input = section.locator("[data-brand-logo-input]");
    await expect(input).toHaveAttribute("accept", LOGO_ACCEPT);
    await expect(input).toHaveAttribute("type", "file");
    expect(await input.getAttribute("capture")).toBeNull();
    await expect(input).toBeHidden();
    await expect(button(section, COPY.logo.upload)).toBeVisible();
    await expect(button(section, COPY.logo.remove)).toHaveCount(0);
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "");
    await expect(status(section)).toHaveAttribute("role", "status");
  });

  test("a wide logo: getting ready with the old box kept, then the swatches, Replace Logo…, Logo on Top and the preview", async ({
    page,
  }) => {
    await brandStandIn(page, "lines-only");
    const section = await openYourBrand(page);
    await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "empty");
    await watchStatus(page);

    await pickLogo(page, logoPng(1024, 256));

    await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "stored");
    await expect(button(section, COPY.logo.replace)).toBeVisible();
    await expect(button(section, COPY.logo.remove)).toBeVisible();
    await expect(section.locator('[data-brand-layout="top"]')).toHaveAttribute("aria-pressed", "true");
    const logo = section.locator('[data-brand-preview] [data-sheet-part="brand-logo"]');
    await expect(logo).toHaveCount(1);
    expect(await logo.getAttribute("href")).toMatch(/^data:image\/png;base64,/);
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "");
    await expect(status(section)).toHaveText("");

    const log = await statusLog(page);
    const reading = log.filter((entry) => entry.kind === "reading");
    expect(reading.length, "the line said Getting your logo ready…").toBeGreaterThan(0);
    for (const entry of reading) expect(entry.swatch, "the No logo box stayed while reading").toBe("empty");

    const picture = await storedPicture(section);
    expect(picture.prefix).toBe("data:image/png;base64,");
    expect(picture.width).toBe(TOP_RUNG);
    expect(picture.height).toBe(TOP_RUNG / 4);
    expect(picture.chars).toBeLessThanOrEqual(LOGO_MAX_CHARS);
    report("logoPng(1024, 256)", picture);
  });

  test("while a new picture is read, the old logo stays; the reading line is muted", async ({ page }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    const before = await paper(section).getAttribute("src");
    await watchStatus(page);
    await pickLogo(page, logoPng(900, 300));
    await expect.poll(async () => (await paper(section).getAttribute("src")) !== before).toBe(true);
    const log = await statusLog(page);
    const reading = log.filter((entry) => entry.kind === "reading");
    expect(reading.length).toBeGreaterThan(0);
    for (const entry of reading) expect(entry.swatch).toBe(before);
    report("logoPng(900, 300)", await storedPicture(section));
  });

  const refusals = [
    { what: "a picture with too much detail", kind: "too-much-detail", text: COPY.status.tooMuchDetail },
    { what: "a text file", kind: "not-a-picture", text: COPY.status.notAPicture },
    { what: "a file over 20 MB", kind: "too-big", text: COPY.status.tooBig },
    { what: "a damaged PNG", kind: "cannot-open", text: COPY.status.couldNotOpen },
    { what: "an SVG with no size", kind: "cannot-open", text: COPY.status.couldNotOpen },
  ] as const;

  for (const refusal of refusals) {
    test(`${refusal.what} is refused with its line, and the logo, the tiles and the preview are kept`, async ({ page }, testInfo) => {
      await brandStandIn(page, "wide");
      const section = await openYourBrand(page);
      const before = await paper(section).getAttribute("src");
      const previewBefore = await section.locator("[data-brand-preview]").innerHTML();
      const tilesBefore = await section.locator("[data-brand-layout]").evaluateAll((els) => els.map((el) => el.innerHTML));
      await watchStatus(page);

      const file =
        refusal.what === "a picture with too much detail"
          ? noisePng()
          : refusal.what === "a text file"
            ? textFile()
            : refusal.what === "a file over 20 MB"
              ? bigFile(testInfo.outputPath("big.png"))
              : refusal.what === "a damaged PNG"
                ? damagedPng()
                : svgText("nosize");
      await pickLogo(page, file);

      await expect(status(section)).toHaveAttribute("data-brand-logo-status", refusal.kind, { timeout: 20_000 });
      await expect(status(section)).toHaveText(refusal.text);
      await expectInk(status(section), "warning");
      await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "stored");
      expect(await paper(section).getAttribute("src")).toBe(before);
      expect(await section.locator("[data-brand-preview]").innerHTML()).toBe(previewBefore);
      expect(await section.locator("[data-brand-layout]").evaluateAll((els) => els.map((el) => el.innerHTML))).toEqual(tilesBefore);
      for (const entry of await statusLog(page)) expect(entry.swatch, "nothing was ever stored").toBe(before);
    });
  }

  test("an SVG with only a viewBox is drawn at the top rung, 1024 × 256", async ({ page }) => {
    await brandStandIn(page, "lines-only");
    const section = await openYourBrand(page);
    await pickLogo(page, svgText("viewbox-only"));
    await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "stored");
    const picture = await storedPicture(section);
    expect([picture.width, picture.height]).toEqual([TOP_RUNG, TOP_RUNG / 4]);
    expect(picture.prefix).toBe("data:image/png;base64,");
    expect(picture.chars).toBeLessThanOrEqual(LOGO_MAX_CHARS);
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "");
    report('svgText("viewbox-only")', picture);
  });

  test("an SVG 120 × 60 is drawn larger, at 1024 × 512, never stored tiny", async ({ page }) => {
    await brandStandIn(page, "lines-only");
    const section = await openYourBrand(page);
    await pickLogo(page, svgText("sized"));
    await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "stored");
    const picture = await storedPicture(section);
    expect([picture.width, picture.height]).toEqual([TOP_RUNG, TOP_RUNG / 2]);
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "");
    report('svgText("sized")', picture);
  });

  test("a small logo is stored as it is and says it may print a little soft, in muted ink", async ({ page }) => {
    await brandStandIn(page, "lines-only");
    const section = await openYourBrand(page);
    await pickLogo(page, logoPng(200, 100));
    await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "stored");
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "small");
    await expect(status(section)).toHaveText(COPY.status.small);
    await expectInk(status(section), "muted");
    const picture = await storedPicture(section);
    expect([picture.width, picture.height]).toEqual([200, 100]);
    expect(Math.max(picture.width, picture.height)).toBeLessThan(LOGO_SOFT_BELOW_PX);
    report("logoPng(200, 100)", picture);
  });

  test("a photo marked to turn a quarter (EXIF orientation 6) is stored upright, taller than wide", async ({ page }) => {
    await brandStandIn(page, "lines-only");
    const section = await openYourBrand(page);
    await pickLogo(page, await exifRotatedJpeg(page));
    await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "stored");
    const picture = await storedPicture(section);
    expect([picture.width, picture.height]).toEqual([200, 400]);
    expect(picture.prefix).toBe("data:image/png;base64,");
    report("exifRotatedJpeg (400 x 200, orientation 6)", picture);
  });

  test("a cancelled picker leaves the box and the line as they were", async ({ page }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    const before = await paper(section).getAttribute("src");
    await pickLogo(page, []);
    await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "stored");
    expect(await paper(section).getAttribute("src")).toBe(before);
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "");
    await expect(status(section)).toHaveText("");
  });

  test("a new pick clears the last refusal's line at once", async ({ page }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await pickLogo(page, textFile());
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "not-a-picture");
    await pickLogo(page, logoPng(1024, 256));
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "");
  });
});

test.describe("YOUR BRAND's logo: remove, asked in place", () => {
  test("Esc on the question closes the question and keeps the settings open and the logo; Keep and Remove move focus", async ({
    page,
  }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    const dialog = appSettingsDialog(page);
    const before = await paper(section).getAttribute("src");

    await button(section, COPY.logo.remove).click();
    await expect(confirmation(section)).toBeVisible();
    await expect(confirmation(section)).toContainText(COPY.remove.question);
    await expect(confirmation(section)).toContainText(COPY.remove.line);
    const keep = button(section, COPY.remove.keep);
    await expect(keep).toBeFocused();
    // Keep Logo comes first.
    const order = await confirmation(section).getByRole("button").allTextContents();
    expect(order).toEqual([COPY.remove.keep, COPY.remove.confirm]);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(confirmation(section)).toHaveCount(0);
    await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "stored");
    expect(await paper(section).getAttribute("src")).toBe(before);
    await expect(button(section, COPY.logo.remove)).toBeVisible();

    await button(section, COPY.logo.remove).click();
    await expect(keep).toBeFocused();
    await keep.click();
    await expect(confirmation(section)).toHaveCount(0);
    await expect(button(section, COPY.logo.remove)).toBeFocused();

    await button(section, COPY.logo.remove).click();
    await button(section, COPY.remove.confirm).click();
    await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "empty");
    await expect(logoBox(section)).toHaveText(COPY.logo.empty);
    await expect(button(section, COPY.logo.upload)).toBeFocused();
    await expect(button(section, COPY.logo.remove)).toHaveCount(0);
    for (const key of BRAND_LINE_KEYS) await expect(section.locator(`[data-brand-field="${key}"]`)).toHaveValue(SALT_LINE_LINES[key]);
    await expect(section.locator('[data-brand-preview] [data-sheet-part="brand-logo"]')).toHaveCount(0);
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "");
  });

  test("a second Esc closes the settings, as today, and the logo is kept", async ({ page }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await button(section, COPY.logo.remove).click();
    await expect(confirmation(section)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(confirmation(section)).toHaveCount(0);
    await expect(appSettingsDialog(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(appSettingsDialog(page)).toHaveCount(0);
    const again = await openYourBrand(page, "");
    await expect(logoBox(again)).toHaveAttribute("data-brand-logo-box", "stored");
  });
});

test.describe("YOUR BRAND's logo on a phone", () => {
  test("on a touch pointer Replace, Remove Logo…, Keep and Remove are each at least 44 tall", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "touch sizes");
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    for (const name of [COPY.logo.replace, COPY.logo.remove]) {
      expect(await button(section, name).evaluate((el) => (el as HTMLElement).offsetHeight), name).toBeGreaterThanOrEqual(44);
    }
    await button(section, COPY.logo.remove).click();
    for (const name of [COPY.remove.keep, COPY.remove.confirm]) {
      expect(await button(section, name).evaluate((el) => (el as HTMLElement).offsetHeight), name).toBeGreaterThanOrEqual(44);
    }
    await button(section, COPY.remove.confirm).click();
    expect(await button(section, COPY.logo.upload).evaluate((el) => (el as HTMLElement).offsetHeight)).toBeGreaterThanOrEqual(44);
  });

  test("on a 360 phone the small-logo line wraps inside the section, with no sideways scroll", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "a phone's width");
    await page.setViewportSize({ width: 360, height: 640 });
    await brandStandIn(page, "lines-only");
    const section = await openYourBrand(page);
    await pickLogo(page, logoPng(200, 100));
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "small");

    const line = await status(section).evaluate((el) => {
      const r = el.getBoundingClientRect();
      const s = el.closest("[data-app-settings-brand]")!.getBoundingClientRect();
      return {
        left: r.left,
        right: r.right,
        height: r.height,
        lineHeight: parseFloat(getComputedStyle(el).lineHeight),
        sectionLeft: s.left,
        sectionRight: s.right,
        scroll: el.scrollWidth,
        client: el.clientWidth,
      };
    });
    expect(line.left).toBeGreaterThanOrEqual(line.sectionLeft - 0.5);
    expect(line.right).toBeLessThanOrEqual(line.sectionRight + 0.5);
    expect(line.scroll).toBeLessThanOrEqual(line.client);
    expect(line.height, "the line wraps").toBeGreaterThan(line.lineHeight * 1.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    const dialogSizes = await appSettingsDialog(page).evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(dialogSizes.scroll).toBeLessThanOrEqual(dialogSizes.client);

    // The remove question's two buttons sit side by side or wrap, never past the edge.
    await button(section, COPY.logo.remove).click();
    const confirmBox = await confirmation(section).evaluate((el) => {
      const r = el.getBoundingClientRect();
      const buttons = [...el.querySelectorAll("button")].map((b) => b.getBoundingClientRect().right);
      return { right: r.right, buttonsRight: Math.max(...buttons) };
    });
    expect(confirmBox.buttonsRight).toBeLessThanOrEqual(confirmBox.right + 0.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });
});

test.describe("the bay follows a new or removed logo while 3D is open", () => {
  test("a new logo re-hangs the walls as the shaper's; Remove Logo hangs the founder's", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "android", "the computer and the iPhone carry it");
    test.setTimeout(150_000);
    await brandStandIn(page, "square");
    await page.goto("/design/3d");
    const host = page.locator("[data-board-3d]");
    await expect(host).toHaveAttribute("data-board-state", "ready", { timeout: FIRST_FRAME_MS });
    await expect(host).toHaveAttribute("data-bay-logo-source", "brand");
    await expect(host).toHaveAttribute("data-bay-logos", "ready", { timeout: FIRST_FRAME_MS });

    const watchHost = () =>
      host.evaluate((el) => {
        const log: (string | null)[] = [];
        (window as unknown as { __bayLog: typeof log }).__bayLog = log;
        new MutationObserver(() => log.push(el.getAttribute("data-bay-logos"))).observe(el, {
          attributes: true,
          attributeFilter: ["data-bay-logos"],
        });
      });
    const bayLog = () => page.evaluate(() => (window as unknown as { __bayLog: (string | null)[] }).__bayLog);

    const section = await openYourBrand(page, "");
    await watchHost();
    await pickLogo(page, logoPng(1024, 128));
    await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "stored");
    await expect.poll(async () => (await bayLog()).includes(null), { timeout: FIRST_FRAME_MS }).toBe(true);
    await expect.poll(async () => (await bayLog()).at(-1), { timeout: FIRST_FRAME_MS }).toBe("ready");
    await expect(host).toHaveAttribute("data-bay-logo-source", "brand");

    await watchHost();
    await button(section, COPY.logo.remove).click();
    await button(section, COPY.remove.confirm).click();
    await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "empty");
    await expect(host).toHaveAttribute("data-bay-logo-source", "founder", { timeout: FIRST_FRAME_MS });
    await expect.poll(async () => (await bayLog()).at(-1), { timeout: FIRST_FRAME_MS }).toBe("ready");
    await expect(host).toHaveAttribute("data-bay-logos", "ready");
  });
});

test.describe("a logo that can't be saved says so", () => {
  test("the save-failed line shows after the retries, a new pick clears it, and a failed removal shows it again", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one computer waits out the retries");
    test.setTimeout(150_000);
    await brandStandIn(page, "wide");
    const baseURL = testInfo.project.use.baseURL!;
    await page.context().addCookies([{ name: BRAND_STAND_IN_SAVE_COOKIE, value: "fail", url: baseURL }]);
    const section = await openYourBrand(page);
    const before = await paper(section).getAttribute("src");

    // The pick shows at once; the save behind it fails after 1, 4 and 15 seconds of retries.
    await pickLogo(page, logoPng(1024, 256));
    await expect.poll(async () => (await paper(section).getAttribute("src")) !== before).toBe(true);
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "save-failed", { timeout: 40_000 });
    await expect(status(section)).toHaveText(COPY.status.saveFailed);
    await expectInk(status(section), "warning");

    // A new pick clears the line at once.
    await pickLogo(page, logoPng(800, 200));
    await expect(status(section)).not.toHaveAttribute("data-brand-logo-status", "save-failed");

    // A removal that can't be saved says the same line (E04's backstop).
    await button(section, COPY.logo.remove).click();
    await button(section, COPY.remove.confirm).click();
    await expect(logoBox(section)).toHaveAttribute("data-brand-logo-box", "empty");
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "save-failed", { timeout: 40_000 });
    await expect(status(section)).toHaveText(COPY.status.saveFailed);
  });
});

test.describe("a picture the page cannot read for a reason nobody foresaw (code review IN-01)", () => {
  test("the reading line clears and the couldn't-be-opened line shows, with the logo kept", async ({ page }) => {
    // `URL.createObjectURL` is outside the picture code's own guards; making it throw stands in for any surprise.
    await page.addInitScript(() => {
      URL.createObjectURL = () => {
        throw new Error("a surprise nobody foresaw");
      };
    });
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    const before = await paper(section).getAttribute("src");

    await pickLogo(page, svgText("sized"));
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "cannot-open", { timeout: 20_000 });
    await expect(status(section)).toHaveText(COPY.status.couldNotOpen);
    await expectInk(status(section), "warning");
    expect(await paper(section).getAttribute("src")).toBe(before);
  });
});

test.describe("a logo the server declines says so at once (code review WR-01)", () => {
  test("a refused save shows the save-failed line within seconds, with no retry ladder, and a new pick clears it", async ({
    page,
  }, testInfo) => {
    await brandStandIn(page, "wide");
    await page.context().addCookies([
      { name: BRAND_STAND_IN_SAVE_COOKIE, value: "refuse", url: testInfo.project.use.baseURL! },
    ]);
    const section = await openYourBrand(page);
    const before = await paper(section).getAttribute("src");

    // The pick shows at once; the server declines it, and the line shows long before the ladder's 1 + 4 + 15 seconds
    // could have run out (a network failure takes about 20 s to say the same).
    await pickLogo(page, logoPng(1024, 256));
    await expect.poll(async () => (await paper(section).getAttribute("src")) !== before).toBe(true);
    await expect(status(section)).toHaveAttribute("data-brand-logo-status", "save-failed", { timeout: 8_000 });
    await expect(status(section)).toHaveText(COPY.status.saveFailed);
    await expectInk(status(section), "warning");

    // A new pick clears the line at once.
    await pickLogo(page, logoPng(800, 200));
    await expect(status(section)).not.toHaveAttribute("data-brand-logo-status", "save-failed");
  });
});
