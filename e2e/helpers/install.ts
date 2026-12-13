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

/**
 * Keeps a real install offer from the test browser away from the app, so no test meets an Install key by chance (a
 * headless Chrome can fire `beforeinstallprompt` on its own now the manifest asks for standalone). A capturing listener,
 * added before the app's own, stops any offer the browser itself made (`isTrusted`); the stand-in offers below are made
 * by the test, so they still arrive. Call it before the first `goto`.
 */
export async function stopBrowserInstallOffers(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.addEventListener(
      "beforeinstallprompt",
      (event) => {
        if (event.isTrusted) event.stopImmediatePropagation();
      },
      { capture: true },
    );
  });
}

/**
 * Makes a stand-in install offer, as Chrome or Edge would. Its `prompt()` sets `window.__shaperInstallPromptOpened` and
 * resolves. Call it once the page is alive (App Default Settings open, or the name box showing).
 */
export async function offerInstall(page: Page): Promise<void> {
  await page.evaluate(() => {
    const offer = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(offer, {
      prompt: () => {
        (window as unknown as { __shaperInstallPromptOpened?: boolean }).__shaperInstallPromptOpened = true;
        return Promise.resolve({ outcome: "dismissed" });
      },
    });
    window.dispatchEvent(offer);
  });
}

/** Whether the stand-in offer's prompt was opened. */
export async function installPromptOpened(page: Page): Promise<boolean> {
  return page.evaluate(
    () => (window as unknown as { __shaperInstallPromptOpened?: boolean }).__shaperInstallPromptOpened === true,
  );
}

/** The browser saying the app was installed from this page. */
export async function appInstalled(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.dispatchEvent(new Event("appinstalled"));
  });
}
