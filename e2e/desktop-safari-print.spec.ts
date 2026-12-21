import { expect, test, type Locator, type Page } from "@playwright/test";
import { dismissChrome } from "./helpers/sheet-pages";

/**
 * Desktop Safari prints through a new tab (quick 261218-vwe), and that tab now prints by itself (quick 261219-vk9).
 *
 * Safari on a Mac cannot print a PDF from inside a hidden frame: it said "This webpage is trying to print" and then showed
 * a print preview of a grey box and a blank page (the founder, 2026-12-18). So on Safari with a mouse or trackpad the PDF
 * opens in its own new tab, the way it already did on an iPhone. Cmd-P alone was not good enough (the founder, 2026-12-19),
 * so once the PDF has loaded in that tab the app asks the tab to print itself.
 *
 * This runs only on the desktop-safari project: the real WebKit engine with a Mac Safari user-agent and a fine pointer, so the
 * tab is chosen by the Safari rule and not by the finger rule. What is proven here: a tab holding the PDF, no hidden frame,
 * the page's own print never asked, the tab's print asked exactly once and only after the PDF in it had finished loading, and
 * a tab that refuses to print or is closed at once throws nothing at the page. What is not proven: whether Safari then shows
 * a real print window with real pages. Headless WebKit has no print window and no PDF viewer, so the tab's print is counted
 * rather than run, and only the founder's own Safari can show the rest.
 *
 * The Print strip in the app's own tab (quick 261219-x69) is proven here too: it appears after TEMPLATE's Print, its Print
 * reaches the PDF's tab once more, Show Tab brings that tab forward, and it goes when the tab is closed. Still not proven:
 * whether Safari honours a print asked from the app's tab, which only the founder's Safari shows.
 */

type Recorded = {
  __printCalls: number;
  __blobs: Blob[];
  __tabPrintCalls: number;
  __tabFocusCalls: number;
  __tabPrintSeen: { href: string; readyState: string }[];
  __printTab: Window | null;
};

/**
 * Records every blob the page makes, every call of the browser's own print, and every call of the PDF tab's print, before
 * anything runs. The page's `window.open` is wrapped so the tab the app receives is a stand-in for the real one: everything is
 * passed through to the real tab except `print`, which is counted (with what the tab showed at that moment) and, when
 * `tabRefuses` is set, throws the way a refusing Safari would. Only this opener page is wrapped, never the PDF tab itself.
 */
async function recordPrints(page: Page, options: { tabRefuses?: boolean } = {}) {
  await page.addInitScript(
    ({ tabRefuses }) => {
      const w = window as unknown as Recorded;
      w.__printCalls = 0;
      w.__blobs = [];
      w.__tabPrintCalls = 0;
      w.__tabFocusCalls = 0;
      w.__tabPrintSeen = [];
      w.__printTab = null;
      window.print = () => {
        w.__printCalls += 1;
      };
      const original = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (object: Blob | MediaSource) => {
        if (object instanceof Blob) w.__blobs.push(object);
        return original(object);
      };
      const realOpen = window.open.bind(window);
      window.open = (...args: Parameters<typeof window.open>) => {
        const real = realOpen(...args);
        if (!real) return null;
        w.__printTab = real;
        return new Proxy(real, {
          get(target, property) {
            if (property === "print") {
              return () => {
                w.__tabPrintCalls += 1;
                w.__tabPrintSeen.push({ href: target.location.href, readyState: target.document.readyState });
                if (tabRefuses) throw new Error("This tab refuses to print");
              };
            }
            if (property === "focus") {
              return () => {
                w.__tabFocusCalls += 1;
                target.focus();
              };
            }
            const value = Reflect.get(target, property);
            return typeof value === "function" ? value.bind(target) : value;
          },
          set(target, property, value) {
            return Reflect.set(target, property, value);
          },
        });
      };
    },
    { tabRefuses: options.tabRefuses ?? false },
  );
}

/** Collects every uncaught error on the opener page, so a test can prove nothing broke. */
function collectPageErrors(page: Page): Error[] {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  return errors;
}

/** Waits until React owns the element, so a click right after the page loads never lands on server HTML. */
async function waitForReactOwned(locator: Locator) {
  await expect
    .poll(() => locator.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber"))), { timeout: 30_000 })
    .toBe(true);
}

/** Opens TEMPLATE, opens its Print Template window, and returns that window and its Print button. */
async function openPrintTemplate(page: Page) {
  await page.goto("/design/outline");
  const trigger = page.getByRole("button", { name: "Print Template" }).filter({ visible: true }).first();
  await expect(trigger).toBeVisible({ timeout: 30_000 });
  await waitForReactOwned(trigger);
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Print Template" });
  await expect(dialog).toBeVisible();
  const print = dialog.getByRole("button", { name: "Print", exact: true });
  await expect(print).toBeVisible();
  return { dialog, print };
}

const tabPrintCalls = (page: Page) => page.evaluate(() => (window as unknown as Recorded).__tabPrintCalls);
const tabFocusCalls = (page: Page) => page.evaluate(() => (window as unknown as Recorded).__tabFocusCalls);
const pagePrintCalls = (page: Page) => page.evaluate(() => (window as unknown as Recorded).__printCalls);

test("desktop Safari: the app shows a strip with a Print button while the PDF's tab is open, and it goes when the tab closes", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-safari", "the desktop Safari print path is proven on real WebKit alone");
  test.setTimeout(180_000);
  await dismissChrome(page);
  await recordPrints(page);
  const errors = collectPageErrors(page);
  const { dialog, print } = await openPrintTemplate(page);

  const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
  await expect.poll(() => tab.url(), { message: "the PDF opens in a tab to print from", timeout: 60_000 }).toMatch(/^blob:/);
  await expect.poll(() => tabPrintCalls(page), { message: "the automatic print", timeout: 30_000 }).toBe(1);
  await expect(dialog).toBeHidden();

  // The strip is in the app's own tab, under the top bar, as wide as the window: a strip in the page, not a floating pill.
  const notice = page.locator("[data-print-tab-notice]");
  await expect(notice).toBeVisible();
  await expect(notice.getByText("Your printout is open in another tab.", { exact: true })).toHaveCount(1);
  const box = await notice.boundingBox();
  const viewport = page.viewportSize();
  expect(box && viewport && Math.abs(box.width - viewport.width), "the strip spans the window").toBeLessThanOrEqual(1);

  // Its Print asks the PDF's tab to print once more, bringing it forward first.
  await page.bringToFront();
  await page.locator("[data-print-tab-notice-print]").click();
  await expect.poll(() => tabPrintCalls(page), { message: "the strip's Print reaches the tab", timeout: 10_000 }).toBe(2);
  expect(await tabFocusCalls(page), "the automatic print focused once, the strip's Print once").toBe(2);

  // Show Tab only brings the tab forward.
  await page.bringToFront();
  await page.locator("[data-print-tab-notice-show]").click();
  await expect.poll(() => tabFocusCalls(page), { message: "Show Tab focuses the tab", timeout: 10_000 }).toBe(3);
  expect(await tabPrintCalls(page), "Show Tab never prints").toBe(2);
  await expect(notice).toBeVisible();

  // Closing the PDF's tab takes the strip away by itself.
  await tab.close();
  await expect(notice).toHaveCount(0, { timeout: 10_000 });
  expect(errors).toEqual([]);
  expect(await pagePrintCalls(page), "the page's own print is never asked").toBe(0);
});

test("desktop Safari: TEMPLATE's Print opens the PDF in a new tab, which then prints by itself", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-safari", "the desktop Safari print path is proven on real WebKit alone");
  test.setTimeout(180_000);
  await dismissChrome(page);
  await recordPrints(page);
  const errors = collectPageErrors(page);
  const { dialog, print } = await openPrintTemplate(page);

  // The browser is what this test claims: Safari on a Mac, with a mouse or trackpad rather than a finger.
  const identity = await page.evaluate(() => ({
    userAgent: navigator.userAgent,
    coarse: window.matchMedia("(pointer: coarse)").matches,
  }));
  expect(identity.userAgent).toMatch(/Macintosh.*Version\/[\d.]+ Safari/);
  expect(identity.coarse, "a fine pointer, so the tab comes from the Safari rule").toBe(false);

  const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
  await expect.poll(() => tab.url(), { message: "the PDF opens in a tab to print from", timeout: 60_000 }).toMatch(/^blob:/);

  // Once the PDF has loaded there, the app asks the tab to print — once, not on every look.
  await expect.poll(() => tabPrintCalls(page), { message: "the PDF's tab is asked to print", timeout: 30_000 }).toBe(1);
  await page.waitForTimeout(3_000);
  expect(await tabPrintCalls(page), "it prints once").toBe(1);
  const seen = await page.evaluate(() => (window as unknown as Recorded).__tabPrintSeen);
  expect(seen).toHaveLength(1);
  expect(seen[0].href, "asked while the tab held the PDF").toMatch(/^blob:/);
  expect(seen[0].readyState, "asked after the PDF had loaded, not before").toBe("complete");

  const blobs = await page.evaluate(async () => {
    const recorded = (window as unknown as Recorded).__blobs;
    return Promise.all(recorded.map(async (blob) => ({ type: blob.type, head: await blob.slice(0, 5).text() })));
  });
  expect(blobs.some((blob) => blob.type === "application/pdf" && blob.head === "%PDF-")).toBe(true);
  // No hidden print frame, and the page's own print was never asked: Safari prints from the tab.
  await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as Recorded).__printCalls)).toBe(0);
  await tab.close();

  // Once the PDF has been handed over the Print Template window closes, as it does after any print; a failure would keep it
  // open with an error instead.
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
});

test("desktop Safari: a tab that refuses to print leaves the PDF open and breaks nothing", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-safari", "the desktop Safari print path is proven on real WebKit alone");
  test.setTimeout(180_000);
  await dismissChrome(page);
  await recordPrints(page, { tabRefuses: true });
  const errors = collectPageErrors(page);
  const { dialog, print } = await openPrintTemplate(page);

  const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
  await expect.poll(() => tab.url(), { message: "the PDF opens in a tab to print from", timeout: 60_000 }).toMatch(/^blob:/);
  await expect.poll(() => tabPrintCalls(page), { message: "the PDF's tab is asked to print", timeout: 30_000 }).toBe(1);

  expect(errors, "a refused print throws nothing at the page").toEqual([]);
  expect(tab.isClosed(), "the PDF stays open in its tab for Cmd-P").toBe(false);
  await expect(dialog).toBeHidden();

  // The strip's Print on a refusing tab is asked once more and still breaks nothing; the strip stays for another try.
  await page.bringToFront();
  await page.locator("[data-print-tab-notice-print]").click();
  await expect.poll(() => tabPrintCalls(page), { message: "the strip's Print reaches the tab", timeout: 10_000 }).toBe(2);
  expect(errors, "a refused print from the strip throws nothing at the page").toEqual([]);
  expect(tab.isClosed(), "the PDF stays open in its tab").toBe(false);
  await expect(page.locator("[data-print-tab-notice]")).toBeVisible();
  await tab.close();
});

test("desktop Safari: a tab closed straight away is never printed and breaks nothing", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-safari", "the desktop Safari print path is proven on real WebKit alone");
  test.setTimeout(180_000);
  await dismissChrome(page);
  await recordPrints(page);
  const errors = collectPageErrors(page);
  const { print } = await openPrintTemplate(page);

  // Depending on timing the app either downloads the PDF (closed before it was handed over) or stops looking (closed after);
  // both are correct, so neither is asserted — only that nothing prints and nothing breaks.
  const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
  await tab.close();
  await page.waitForTimeout(5_000);

  expect(await tabPrintCalls(page), "a closed tab is never printed").toBe(0);
  expect(errors, "a closed tab throws nothing at the page").toEqual([]);
  await expect(page.locator("[data-print-tab-notice]"), "no strip about a tab that is gone").toHaveCount(0);
});

test("desktop Safari: with RAILS' View Full Sized still open the strip waits behind it, then prints and dismisses", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop-safari", "the desktop Safari print path is proven on real WebKit alone");
  test.setTimeout(180_000);
  await dismissChrome(page);
  await recordPrints(page);
  const errors = collectPageErrors(page);

  await page.goto("/design/rails");
  const trigger = page.getByRole("button", { name: "View Full Sized" }).filter({ visible: true }).first();
  await expect(trigger).toBeVisible({ timeout: 30_000 });
  await waitForReactOwned(trigger);
  await trigger.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const print = dialog.getByRole("button", { name: /^Print$/ });
  await expect(print).toBeVisible();

  const [tab] = await Promise.all([page.waitForEvent("popup"), print.click()]);
  await expect.poll(() => tab.url(), { message: "the PDF opens in a tab to print from", timeout: 60_000 }).toMatch(/^blob:/);
  await expect.poll(() => tabPrintCalls(page), { message: "the automatic print", timeout: 30_000 }).toBe(1);

  // The window stays open after Print, and the strip is already in the page behind it. A modal window hides the rest of the
  // page from role queries, so the strip is found by its own marks.
  const notice = page.locator("[data-print-tab-notice]");
  await expect(notice).toHaveCount(1);
  await expect(dialog).toBeVisible();

  // Closing the window uncovers the strip; its Print reaches the tab once more.
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.bringToFront();
  await page.locator("[data-print-tab-notice-print]").click();
  await expect.poll(() => tabPrintCalls(page), { message: "the strip's Print reaches the tab", timeout: 10_000 }).toBe(2);

  // The cross hides the strip and leaves the PDF's tab alone, and the half-second check never brings it back.
  await page.locator("[data-print-tab-notice-dismiss]").click();
  await expect(notice).toHaveCount(0);
  expect(tab.isClosed(), "the PDF stays open in its tab").toBe(false);
  expect(await tabPrintCalls(page)).toBe(2);
  await page.waitForTimeout(2_000);
  await expect(notice, "the strip stays gone").toHaveCount(0);
  await tab.close();
  expect(errors).toEqual([]);
});

test("Chrome on a computer never shows the strip", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Chrome with a mouse prints from the hidden frame, proven on the desktop project");
  test.setTimeout(180_000);
  await dismissChrome(page);
  await recordPrints(page);
  const errors = collectPageErrors(page);
  const { dialog, print } = await openPrintTemplate(page);

  await print.click();
  await expect(page.locator("iframe[data-print-pdf]")).toHaveCount(1, { timeout: 60_000 });
  await expect(dialog).toBeHidden();
  await page.waitForTimeout(3_000);

  await expect(page.locator("[data-print-tab-notice]")).toHaveCount(0);
  expect(page.context().pages(), "no tab was opened").toHaveLength(1);
  expect(await pagePrintCalls(page), "the page's own print is never asked").toBe(0);
  expect(errors).toEqual([]);
});
