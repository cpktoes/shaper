import { expect, test, type Locator, type Page } from "@playwright/test";
import { BRAND_STAND_IN_SAVE_COOKIE, SALT_LINE_LINES } from "../lib/brand/brand-stand-in";
import { BRAND_LINE_KEYS } from "../lib/brand-preference";
import { YOUR_BRAND_COPY } from "../components/brand/your-brand-copy";
import { brandStandIn } from "./helpers/brand";
import { appSettingsDialog, openAppSettings } from "./helpers/settings";

/**
 * YOUR BRAND in App Default Settings (Phase 19, D-03, D-04, D-05, D-10, D-11, D-16, D-23; UI-SPEC § 1–§ 8, § 14). The suite
 * runs signed out, so a free shaper is a visitor with no cookie and a premium one is played by the dev-only stand-in
 * (`e2e/helpers/brand.ts`): the server hands the page a fixture brand through the real handoff, and the section draws it.
 * Saves from the stand-in write nothing, but the brand provider applies every change at once, so a change shows in the
 * same tab.
 */

const COPY = YOUR_BRAND_COPY;
const BANNER_DISMISSAL_KEY = "shaper-sign-in-banner-dismissed";
const TOOLBAR_TIP_DISMISSAL_KEY = "shaper-toolbar-tip-dismissed";

async function dismissBannerAndTip(page: Page) {
  await page.addInitScript((key) => window.sessionStorage.setItem(key, "true"), BANNER_DISMISSAL_KEY);
  await page.addInitScript((key) => window.localStorage.setItem(key, "true"), TOOLBAR_TIP_DISMISSAL_KEY);
}

/** Opens App Default Settings on TEMPLATE and returns YOUR BRAND, scrolled into view. */
async function openYourBrand(page: Page): Promise<Locator> {
  await page.goto("/design/outline");
  const dialog = await openAppSettings(page);
  const section = dialog.locator("[data-app-settings-brand]");
  await expect(section).toHaveCount(1);
  await section.scrollIntoViewIfNeeded();
  return section;
}

/** The premium section has finished loading (it arrives through next/dynamic). */
async function premiumLoaded(section: Locator) {
  await expect(section.locator("[data-brand-preview] svg")).toBeVisible({ timeout: 20_000 });
}

function field(section: Locator, key: string): Locator {
  return section.locator(`[data-brand-field="${key}"]`);
}

function tile(section: Locator, layout: "top" | "left"): Locator {
  return section.locator(`[data-brand-layout="${layout}"]`);
}

function preview(section: Locator): Locator {
  return section.locator("[data-brand-preview] svg");
}

function note(section: Locator, kind: string): Locator {
  return section.locator(`[data-brand-note="${kind}"]`);
}

/** A box as the DOM reports it (not `boundingBox()`, which WebKit gets wrong for SVG text). */
async function box(locator: Locator) {
  const b = await locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  if (b.width === 0 && b.height === 0) throw new Error("no bounding box");
  return b;
}

test.describe("YOUR BRAND in App Default Settings", () => {
  test.beforeEach(async ({ page }) => {
    await dismissBannerAndTip(page);
  });

  /* -- not premium ---------------------------------------------------------------------------- */

  test("a free visitor sees the heading and one line, and nothing to press", async ({ page }) => {
    const section = await openYourBrand(page);
    await expect(section).toHaveAttribute("aria-label", "YOUR BRAND");
    await expect(section.getByRole("heading", { name: "YOUR BRAND" })).toBeVisible();
    const locked = section.locator("[data-brand-locked]");
    await expect(locked).toHaveText(COPY.locked.notPremium);
    await expect(section.locator("input, button, svg, img")).toHaveCount(0);
    // The line wraps inside the dialog and is never clipped.
    const sizes = await locked.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
  });

  test("a premium shaper whose brand couldn't be read sees that line alone", async ({ page }) => {
    await brandStandIn(page, "unreadable");
    const section = await openYourBrand(page);
    await expect(section.locator("[data-brand-locked]")).toHaveText(COPY.locked.unreadable);
    await expect(section.locator("input, button, svg, img")).toHaveCount(0);
  });

  /* -- premium -------------------------------------------------------------------------------- */

  test("with no logo yet: the dashed No logo box, the five lines, Logo on Top and the placeholder everywhere", async ({
    page,
  }) => {
    await brandStandIn(page, "lines-only");
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    await expect(section.locator("[data-brand-locked]")).toHaveCount(0);
    await expect(section.getByText(COPY.section.hint)).toBeVisible();

    const logoBox = section.locator("[data-brand-logo-box]");
    await expect(logoBox).toHaveAttribute("data-brand-logo-box", "empty");
    await expect(logoBox).toHaveText(COPY.logo.empty);

    for (const key of BRAND_LINE_KEYS) await expect(field(section, key)).toHaveValue(SALT_LINE_LINES[key]);

    await expect(tile(section, "top")).toHaveAttribute("aria-pressed", "true");
    await expect(tile(section, "left")).toHaveAttribute("aria-pressed", "false");
    for (const place of [tile(section, "top"), tile(section, "left"), section.locator("[data-brand-preview]")]) {
      await expect(place.locator('[data-sheet-part="brand-placeholder"]')).toHaveCount(1);
      await expect(place.locator('[data-sheet-part="brand-logo"]')).toHaveCount(0);
    }
    await expect(note(section, "no-logo")).toHaveText(COPY.preview.notes.noLogo);
    await expect(section.locator("[data-brand-note]")).toHaveCount(1);
  });

  test("the five fields are free text with the contract's lengths and keyboard hints", async ({ page }) => {
    await brandStandIn(page, "lines-only");
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    const expected = {
      name: { max: "60", mode: "text", auto: "organization", cap: "words" },
      phone: { max: "30", mode: "tel", auto: "tel", cap: "off" },
      address1: { max: "60", mode: "text", auto: "address-line1", cap: "words" },
      address2: { max: "60", mode: "text", auto: "address-line2", cap: "words" },
      contact: { max: "80", mode: "email", auto: "email", cap: "off" },
    } as const;
    for (const key of BRAND_LINE_KEYS) {
      const input = field(section, key);
      await expect(input).toHaveAttribute("type", "text");
      await expect(input).toHaveAttribute("maxlength", expected[key].max);
      await expect(input).toHaveAttribute("inputmode", expected[key].mode);
      await expect(input).toHaveAttribute("autocomplete", expected[key].auto);
      await expect(input).toHaveAttribute("autocapitalize", expected[key].cap);
      await expect(input).toHaveAttribute("spellcheck", "false");
      await expect(input).toHaveAttribute("placeholder", COPY.fields[key].placeholder);
      await expect(section.getByLabel(COPY.fields[key].label, { exact: true })).toHaveCount(1);
    }
  });

  test("with a wide logo: the logo on paper and on the wall, Logo on Top pressed, the preview prints it", async ({ page }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await premiumLoaded(section);

    // Plan 19-09: the Paper row's box holds the paper logo; the Wall row's, with no wall logo stored, shows the same
    // picture on the wall colour, hidden from a screen reader.
    const paperSwatch = section.locator('[data-brand-logo-box="stored"] img');
    await expect(paperSwatch).toHaveCount(1);
    const paperSrc = (await paperSwatch.getAttribute("src")) ?? "";
    expect(paperSrc.startsWith("data:image/png;base64,")).toBe(true);
    await expect(paperSwatch).toHaveAttribute("alt", SALT_LINE_LINES.name);
    const wallSwatch = section.locator('[data-brand-wall-logo-box="paper"] img');
    await expect(wallSwatch).toHaveCount(1);
    await expect(wallSwatch).toHaveAttribute("src", paperSrc);
    await expect(wallSwatch).toHaveAttribute("aria-hidden", "true");
    await expect(section.getByText(COPY.logo.paper, { exact: true })).toBeVisible();
    await expect(section.getByText(COPY.logo.wall, { exact: true })).toBeVisible();

    await expect(tile(section, "top")).toHaveAttribute("aria-pressed", "true");
    await expect(tile(section, "top")).toHaveAttribute("aria-label", COPY.layout.top.spoken);
    await expect(tile(section, "left")).toHaveAttribute("aria-label", COPY.layout.left.spoken);
    await expect(preview(section)).toHaveAttribute("aria-label", COPY.preview.spokenName);
    await expect(preview(section).locator('[data-sheet-part="brand-logo"]')).toHaveCount(1);
    await expect(preview(section).locator('[data-sheet-part="brand-name"]')).toHaveText(SALT_LINE_LINES.name);
    await expect(preview(section).locator('[data-sheet-part="brand-placeholder"]')).toHaveCount(0);
    await expect(section.locator("[data-brand-note]")).toHaveCount(0);
  });

  test("with a square logo Logo at Left is pressed; tapping Logo on Top moves the logo above the lines", async ({ page }) => {
    await brandStandIn(page, "square");
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    await expect(tile(section, "left")).toHaveAttribute("aria-pressed", "true");

    const logo = preview(section).locator('[data-sheet-part="brand-logo"]');
    const name = preview(section).locator('[data-sheet-part="brand-name"]');
    const leftLogo = await box(logo);
    expect(leftLogo.x + leftLogo.width).toBeLessThanOrEqual((await box(name)).x + 0.5);

    await tile(section, "top").click();
    await expect(tile(section, "top")).toHaveAttribute("aria-pressed", "true");
    await expect(tile(section, "left")).toHaveAttribute("aria-pressed", "false");
    await expect(async () => {
      const topLogo = await box(logo);
      expect(topLogo.y + topLogo.height).toBeLessThanOrEqual((await box(name)).y + 0.5);
    }).toPass();

    // The pick holds when the dialog is closed and opened again.
    await appSettingsDialog(page).getByRole("button", { name: "Done" }).click();
    await expect(appSettingsDialog(page)).toBeHidden();
    const again = await openAppSettings(page);
    await expect(again.locator('[data-brand-layout="top"]')).toHaveAttribute("aria-pressed", "true");
  });

  test("typing a name redraws the preview at each keystroke; Enter keeps the field and the line is kept", async ({ page }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    const name = field(section, "name");
    const printed = preview(section).locator('[data-sheet-part="brand-name"]');

    await name.fill("");
    await expect(printed).toHaveCount(0);
    await name.pressSequentially("K");
    await expect(printed).toHaveText("K");
    await name.pressSequentially("a");
    await expect(printed).toHaveText("Ka");
    await name.pressSequentially("i Surf");
    await expect(printed).toHaveText("Kai Surf");
    // The tiles follow the draft too.
    await expect(tile(section, "left").locator('[data-sheet-part="brand-name"]')).toHaveText("Kai Surf");

    await name.press("Enter");
    await expect(name).toBeFocused();
    await expect(name).toHaveValue("Kai Surf");

    await appSettingsDialog(page).getByRole("button", { name: "Done" }).click();
    await expect(appSettingsDialog(page)).toBeHidden();
    const again = await openAppSettings(page);
    await expect(again.locator('[data-brand-field="name"]')).toHaveValue("Kai Surf");
  });

  test("a line still being typed saves when the dialog closes", async ({ page }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    await field(section, "address2").fill("Byron Bay NSW 2481");
    await page.keyboard.press("Escape");
    await expect(appSettingsDialog(page)).toBeHidden();
    const again = await openAppSettings(page);
    await expect(again.locator('[data-brand-field="address2"]')).toHaveValue("Byron Bay NSW 2481");
  });

  test("a character the sheet can't print is named in a note", async ({ page }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    await field(section, "phone").fill("☎ (805) 555-0123");
    await expect(note(section, "missing")).toHaveText(`${COPY.preview.notes.missingPrefix}☎`);
    await expect(preview(section).locator('[data-sheet-part="brand-phone"]')).toHaveText("(805) 555-0123");
  });

  test("long lines beside a square logo stop at the 7 pt floor and are cut, and both notes say so (fast 228)", async ({ page }) => {
    await brandStandIn(page, "square-long");
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    await expect(note(section, "smaller")).toHaveText(COPY.preview.notes.smaller);
    await expect(note(section, "cut")).toHaveText(COPY.preview.notes.cut);
    await expect(section.locator("[data-brand-note]")).toHaveCount(2);
  });

  test("a name too long even at the smallest size is cut, and both notes say so", async ({ page }) => {
    await brandStandIn(page, "too-long");
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    await expect(note(section, "smaller")).toHaveText(COPY.preview.notes.smaller);
    await expect(note(section, "cut")).toHaveText(COPY.preview.notes.cut);
    await expect(preview(section).locator('[data-sheet-part="brand-name"]')).toHaveText(/…$/);
  });

  test("a stored logo that fails to show turns the block to No logo", async ({ page }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    await expect(section.locator('[data-brand-logo-box="stored"]')).toHaveCount(1);
    await section.locator('[data-brand-logo-box="stored"] img').first().evaluate((img) => {
      (img as HTMLImageElement).src = "data:image/png;base64,AAAA";
    });
    await expect(section.locator('[data-brand-logo-box="empty"]')).toHaveText(COPY.logo.empty);
    await expect(preview(section).locator('[data-sheet-part="brand-placeholder"]')).toHaveCount(1);
    await expect(note(section, "no-logo")).toBeVisible();
  });

  /* -- sizes ---------------------------------------------------------------------------------- */

  test("the preview and the tiles take the dialog's width, with no sideways scroll", async ({ page }, testInfo) => {
    const desktop = testInfo.project.name === "desktop";
    if (!desktop) await page.setViewportSize({ width: 360, height: 640 });
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await premiumLoaded(section);

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(desktop ? 1280 : 360);
    const dialogSizes = await appSettingsDialog(page).evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(dialogSizes.scroll).toBeLessThanOrEqual(dialogSizes.client);

    const previewBox = await box(section.locator("[data-brand-preview]"));
    expect(Math.abs(previewBox.width - (desktop ? 352 : 296))).toBeLessThanOrEqual(2);
    expect(Math.abs(previewBox.height - (desktop ? 174 : 146))).toBeLessThanOrEqual(2);

    const tileTops: number[] = [];
    for (const layout of ["top", "left"] as const) {
      const picture = await box(tile(section, layout).locator("span[aria-hidden]").first());
      expect(Math.abs(picture.width - (desktop ? 173 : 145)), layout).toBeLessThanOrEqual(2);
      expect(Math.abs(picture.height - (desktop ? 86 : 72)), layout).toBeLessThanOrEqual(2);
      tileTops.push(picture.y);
    }
    expect(Math.abs(tileTops[0] - tileTops[1]), "the two tiles sit side by side").toBeLessThanOrEqual(1);
  });

  test("on a touch pointer every field and tile is at least 44 tall", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === "desktop", "touch sizes");
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    const controls = section.locator("[data-brand-field], [data-brand-layout]");
    await expect(controls).toHaveCount(7);
    const heights = await controls.evaluateAll((els) => els.map((el) => (el as HTMLElement).offsetHeight));
    for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);
  });

  /* -- plan 19-09: the note under the five lines (D-27) --------------------------------------- */

  for (const choice of ["wide", "lines-only", "wall-only"] as const) {
    test(`the note under the five lines reads as D-27 wrote it, under Email or Website and above Layout (${choice})`, async ({
      page,
    }) => {
      await brandStandIn(page, choice);
      const section = await openYourBrand(page);
      await premiumLoaded(section);
      const linesNote = section.locator("[data-brand-lines-note]");
      await expect(linesNote).toHaveCount(1);
      await expect(linesNote).toHaveText(COPY.fieldsNote);
      await expect(linesNote).toHaveClass(/text-surf-ink-muted/);
      const order = await section.evaluate((root) => {
        const noteEl = root.querySelector("[data-brand-lines-note]")!;
        const contact = root.querySelector('[data-brand-field="contact"]')!;
        const layoutLabel = [...root.querySelectorAll("div")].find(
          (el) => el.textContent === "Layout" && el.children.length === 0,
        )!;
        const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
        return {
          afterContact: follows(contact, noteEl),
          beforeLayout: follows(noteEl, layoutLabel),
          noteTop: noteEl.getBoundingClientRect().top,
          contactBottom: contact.getBoundingClientRect().bottom,
        };
      });
      expect(order.afterContact).toBe(true);
      expect(order.beforeLayout).toBe(true);
      expect(order.noteTop).toBeGreaterThanOrEqual(order.contactBottom - 0.5);
    });
  }

  /* -- code review WR-02: the lines' own save-failed line (UI-SPEC item 34) ---------------------- */

  test("the lines' status line is in the page and empty until a save fails, under the fields and above the note", async ({
    page,
  }) => {
    await brandStandIn(page, "wide");
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    const line = section.locator("[data-brand-lines-status]");
    await expect(line).toHaveCount(1);
    await expect(line).toHaveAttribute("role", "status");
    await expect(line).toHaveAttribute("aria-live", "polite");
    await expect(line).toHaveAttribute("data-brand-lines-status", "");
    await expect(line).toHaveText("");
    const order = await section.evaluate((root) => {
      const status = root.querySelector("[data-brand-lines-status]")!;
      const contact = root.querySelector('[data-brand-field="contact"]')!;
      const noteEl = root.querySelector("[data-brand-lines-note]")!;
      const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return { afterContact: follows(contact, status), beforeNote: follows(status, noteEl) };
    });
    expect(order).toEqual({ afterContact: true, beforeNote: true });
  });

  test("a line the server declines shows the lines' save-failed line at once, in warning ink, and the next change clears it", async ({
    page,
  }, testInfo) => {
    await brandStandIn(page, "wide");
    await page.context().addCookies([
      { name: BRAND_STAND_IN_SAVE_COOKIE, value: "refuse", url: testInfo.project.use.baseURL! },
    ]);
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    const line = section.locator("[data-brand-lines-status]");
    const name = field(section, "name");

    // The edit shows on the sheet at once; the declined save says so long before the retry ladder (20 s) could.
    await name.fill("Kai Surfboards");
    await name.press("Enter");
    await expect(preview(section).locator('[data-sheet-part="brand-name"]')).toHaveText("Kai Surfboards");
    await expect(line).toHaveAttribute("data-brand-lines-status", "save-failed", { timeout: 8_000 });
    await expect(line).toHaveText(COPY.linesStatus.saveFailed);
    await expect(line).toHaveClass(/text-surf-warning-ink/);

    // A declined layout tile says it too.
    await tile(section, "left").click();
    await expect(line).toHaveText(COPY.linesStatus.saveFailed, { timeout: 8_000 });

    // Once saves are accepted again, the next change that lands clears the line.
    await page.context().clearCookies({ name: BRAND_STAND_IN_SAVE_COOKIE });
    await field(section, "phone").fill("555 0100");
    await field(section, "phone").press("Enter");
    await expect(line).toHaveAttribute("data-brand-lines-status", "", { timeout: 8_000 });
    await expect(line).toHaveText("");
  });

  test("a line that can't be sent for good shows the same line once the retries run out", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "one computer waits out the retries");
    test.setTimeout(150_000);
    await brandStandIn(page, "wide");
    await page.context().addCookies([
      { name: BRAND_STAND_IN_SAVE_COOKIE, value: "fail", url: testInfo.project.use.baseURL! },
    ]);
    const section = await openYourBrand(page);
    await premiumLoaded(section);
    const line = section.locator("[data-brand-lines-status]");

    await field(section, "contact").fill("kai@example.com");
    await field(section, "contact").press("Enter");
    await expect(line).toHaveAttribute("data-brand-lines-status", "save-failed", { timeout: 40_000 });
    await expect(line).toHaveText(COPY.linesStatus.saveFailed);
  });

  for (const [name, choice] of [
    ["a free visitor", null],
    ["a premium shaper whose brand couldn't be read", "unreadable"],
  ] as const) {
    test(`${name} never sees the note under the lines or the Wall row`, async ({ page }) => {
      if (choice) await brandStandIn(page, choice);
      const section = await openYourBrand(page);
      await expect(section.locator("[data-brand-locked]")).toHaveCount(1);
      await expect(section.locator("[data-brand-lines-status]")).toHaveCount(0);
      await expect(section.locator("[data-brand-lines-note]")).toHaveCount(0);
      await expect(section.locator("[data-brand-logo-row]")).toHaveCount(0);
      await expect(section.locator("[data-brand-wall-note]")).toHaveCount(0);
    });
  }
});
