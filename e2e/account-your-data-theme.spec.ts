import { expect, test, type Locator, type Page } from "@playwright/test";
import { THEME_STORAGE_KEY } from "../lib/theme";
import { YOUR_DATA_COPY } from "../components/account/your-data-copy";

/**
 * The Your data page reads in every app theme, whatever the browser's own colour scheme (quick 261215-qip).
 *
 * The founder's report (2026-12-14, a dark theme, Chrome on a Mac): inside Clerk's account panel, Your data's headings and
 * the Choose a file… button's words were dark navy on a dark panel. Clerk's UI paints every colour with a light-dark()
 * fallback that follows the page's color-scheme, so the panel turned Clerk's own grey #212126 whenever the app was dark,
 * while the page still drew in Daylight's ink. The ruling (2026-12-15): the whole panel follows the app's theme.
 *
 * This suite runs signed out on fake Clerk keys, and Clerk never draws its panel here (`e2e/phone-account.spec.ts`'s
 * header). So these cases open `/test-your-data`, a test-only page that draws the real Your data page on a box painted
 * with Clerk's own card expressions (`app/test-your-data/page.tsx`): without `app/globals.css`'s Clerk colour block that
 * box turns Clerk's grey exactly as the real panel did. Slate with the browser light is the founder's failing case.
 *
 * Each case checks that the panel is the theme's own panel colour (the live `--surf-panel`, not the browser's scheme) and
 * that the words read at 4.5:1 or better on it (WCAG 2's ratio, from the colours the browser actually computes).
 */

type Preference = "system" | "daylight" | "chalk" | "slate" | "phosphor";
type Scheme = "light" | "dark";

interface ThemeCase {
  preference: Preference;
  scheme: Scheme;
}

const CASES: readonly ThemeCase[] = [
  { preference: "daylight", scheme: "dark" },
  { preference: "chalk", scheme: "dark" },
  // The founder's failing case: a dark theme on a light device.
  { preference: "slate", scheme: "light" },
  { preference: "phosphor", scheme: "light" },
  // System writes nothing to storage, so the device's scheme picks Daylight or Slate.
  { preference: "system", scheme: "light" },
  { preference: "system", scheme: "dark" },
];

type Rgb = readonly [number, number, number];

async function openStandIn(page: Page, { preference, scheme }: ThemeCase) {
  await page.emulateMedia({ colorScheme: scheme });
  await page.addInitScript(
    ([key, value]) => {
      if (value === "system") window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, value);
    },
    [THEME_STORAGE_KEY, preference] as const,
  );
  await page.goto("/test-your-data");
  await expect(page.getByRole("heading", { level: 1, name: YOUR_DATA_COPY.heading })).toBeVisible();
}

/** A computed colour of an element, as the browser returns it. */
function computed(locator: Locator, property: "color" | "backgroundColor"): Promise<string> {
  return locator.evaluate((element, property) => getComputedStyle(element)[property], property);
}

/**
 * Computed colours turned into sRGB inside the page, by painting each on a 1×1 canvas and reading the pixel back — that
 * copes with rgb(), color(srgb …) and any other form the browser returns. The live `--surf-panel` probe (the
 * `liveColour` pattern in e2e/app-settings.spec.ts) always comes back as `probe`.
 */
async function toRgb(page: Page, colours: Record<string, string>): Promise<Record<string, Rgb>> {
  return page.evaluate((colours) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("no 2d canvas");
    const paint = (colour: string): [number, number, number] => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = "#000000";
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
      return [r, g, b];
    };
    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(--surf-panel)";
    document.body.appendChild(probe);
    const out: Record<string, [number, number, number]> = { probe: paint(getComputedStyle(probe).backgroundColor) };
    probe.remove();
    for (const [name, colour] of Object.entries(colours)) out[name] = paint(colour);
    return out;
  }, colours);
}

/** WCAG 2's relative luminance and contrast ratio. */
function luminance([r, g, b]: Rgb): number {
  const channel = (value: number) => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const PANEL = "[data-your-data-stand-in-panel]";

test.describe("the Your data page follows the app's theme", () => {
  for (const themeCase of CASES) {
    const label = `${themeCase.preference} with the browser ${themeCase.scheme}`;

    test(`${label}: the panel is the theme's own colour and every word reads on it`, async ({ page }) => {
      await openStandIn(page, themeCase);
      const panel = page.locator(PANEL);
      const heading = (name: string, level: number) => panel.getByRole("heading", { level, name, exact: true });
      const button = (name: string) => panel.getByRole("button", { name, exact: true });
      const exportButton = button(YOUR_DATA_COPY.export.button);
      const importButton = button(YOUR_DATA_COPY.import.button);

      // Words that sit straight on the panel.
      const onPanel: Record<string, Locator> = {
        "the Your data heading": heading(YOUR_DATA_COPY.heading, 1),
        "the Export my designs title": heading(YOUR_DATA_COPY.export.title, 2),
        "the Import my designs title": heading(YOUR_DATA_COPY.import.title, 2),
        "the Delete my account title": heading(YOUR_DATA_COPY.delete.title, 2),
        "the intro sentence": panel.getByText(YOUR_DATA_COPY.intro, { exact: true }),
        "Delete my account…'s words": button(YOUR_DATA_COPY.delete.button),
      };
      const raw: Record<string, string> = {
        panel: await computed(panel, "backgroundColor"),
        exportFill: await computed(exportButton, "backgroundColor"),
        exportWords: await computed(exportButton, "color"),
        importFill: await computed(importButton, "backgroundColor"),
        importWords: await computed(importButton, "color"),
      };
      for (const [name, locator] of Object.entries(onPanel)) raw[name] = await computed(locator, "color");
      const colours = await toRgb(page, raw);

      expect(colours.panel, `${label}: the panel is the theme's --surf-panel`).toEqual(colours.probe);
      for (const name of Object.keys(onPanel)) {
        const ratio = contrast(colours[name], colours.panel);
        expect(ratio, `${label}: ${name} read at ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
      }
      const exportRatio = contrast(colours.exportWords, colours.exportFill);
      expect(exportRatio, `${label}: Export my designs' words read at ${exportRatio.toFixed(2)}:1 on the button`).toBeGreaterThanOrEqual(
        4.5,
      );
      // Phase 27 D-25: Import's button is the same color as Export's, words and all.
      expect(colours.importFill, `${label}: Choose a file… is filled like Export my designs`).toEqual(colours.exportFill);
      expect(colours.importWords, `${label}: Choose a file…'s words match Export my designs'`).toEqual(colours.exportWords);
    });
  }
});
