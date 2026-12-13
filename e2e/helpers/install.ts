import type { Locator, Page } from "@playwright/test";

/**
 * The install note's helpers (quick 261212-w3q). The note shows in App Default Settings (`place` "settings") and in the
 * Pick a display name box (`place` "name-box").
 */

/** The install note in one of its two places. */
export function installNote(page: Page, place: "settings" | "name-box"): Locator {
  return page.locator(`[data-install-note="${place}"]`);
}

/**
 * Plays the page running as the installed app. `page.emulateMedia` cannot set a display mode, so an init script replaces
 * `window.matchMedia` before the app loads: a query naming `display-mode: standalone` answers a matching stand-in list,
 * and every other query goes to the browser's own. Call it before the first `goto`.
 */
export async function runAsInstalledApp(page: Page): Promise<void> {
  await page.context().addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (query: string): MediaQueryList => {
      if (!/display-mode:\s*standalone/.test(query)) return real(query);
      const list = {
        matches: true,
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      };
      return list as unknown as MediaQueryList;
    };
  });
}
