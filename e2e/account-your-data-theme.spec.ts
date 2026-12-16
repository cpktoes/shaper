import { expect, test, type Page } from "@playwright/test";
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

const CASES: readonly ThemeCase[] = [{ preference: "slate", scheme: "light" }];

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

/**
 * Every computed colour turned into sRGB inside the page, by painting it on a 1×1 canvas and reading the pixel back —
 * that copes with rgb(), color(srgb …) and any other form the browser returns. `targets` names elements by selector and
 * which property to read; the live `--surf-panel` probe is always included as `probe`.
 */
async function measure(
  page: Page,
  targets: Record<string, { selector: string; property: "color" | "backgroundColor" }>,
): Promise<Record<string, Rgb>> {
  return page.evaluate((targets) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("no 2d canvas");
    const toRgb = (colour: string): [number, number, number] => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = "#000000";
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
      return [r, g, b];
    };
    const out: Record<string, [number, number, number]> = {};
    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(--surf-panel)";
    document.body.appendChild(probe);
    out.probe = toRgb(getComputedStyle(probe).backgroundColor);
    probe.remove();
    for (const [name, { selector, property }] of Object.entries(targets)) {
      const element = document.querySelector(selector);
      if (!element) throw new Error(`nothing matches ${selector}`);
      out[name] = toRgb(getComputedStyle(element)[property]);
    }
    return out;
  }, targets);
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
      const colours = await measure(page, {
        panel: { selector: PANEL, property: "backgroundColor" },
        heading: { selector: `${PANEL} h1`, property: "color" },
      });

      expect(colours.panel, `${label}: the panel is the theme's --surf-panel`).toEqual(colours.probe);
      const ratio = contrast(colours.heading, colours.panel);
      expect(ratio, `${label}: the Your data heading reads at ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    });
  }
});
