import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Stripe's page in a tab of its own (quick 261229-1a8): when a tab is opened, when this one goes instead, and that the tab
 * is cut loose before it is sent on. The browser here is a stand-in; `e2e/your-plan.spec.ts` presses the real buttons.
 */

const STRIPE = "https://billing.stripe.com/p/session/test_1";

interface PretendTab {
  closed: boolean;
  opener: unknown;
  location: { replace: ReturnType<typeof vi.fn> };
  close: ReturnType<typeof vi.fn>;
}
const pretendTab = (closed = false): PretendTab => ({ closed, opener: "the app", location: { replace: vi.fn() }, close: vi.fn() });

const refused = () => {
  throw new Error("another site's tab");
};
/** A tab the shaper took to another site before Stripe's address came: a browser will not let its link be cut. */
function strayTab(): PretendTab {
  const tab = pretendTab();
  Object.defineProperty(tab, "opener", { get: () => "the app", set: refused });
  return tab;
}

/** The module with nothing remembered, on a browser that opens `tab` and runs as an installed app or not. */
async function browser({ tab = null as PretendTab | "this window" | null, displayMode = "browser", homeScreen = false, throws = false, noMatchMedia = false } = {}) {
  vi.resetModules();
  const open = vi.fn(() => {
    if (throws) throw new Error("no tabs here");
    return tab === "this window" ? window : tab;
  });
  const assign = vi.fn();
  const matchMedia = noMatchMedia ? undefined : (query: string) => ({ matches: query === `(display-mode: ${displayMode})` });
  vi.stubGlobal("window", { open, location: { assign }, matchMedia, addEventListener: vi.fn() });
  vi.stubGlobal("navigator", { standalone: homeScreen });
  return { open, assign, ...(await import("./stripe-tab")) };
}

beforeEach(() => {
  vi.useFakeTimers({ now: 5_000 });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("an empty tab, inside the press", () => {
  it("is opened in the browser, with nothing in it yet", async () => {
    const tab = pretendTab();
    const { open, openStripeTab } = await browser({ tab });
    expect(openStripeTab()).toBe(tab);
    expect(open.mock.calls).toEqual([["", "_blank"]]);
  });

  it.each([
    ["on an iPhone's Home Screen", { homeScreen: true }],
    ["installed anywhere else", { displayMode: "standalone" }],
    ["installed with a small bar", { displayMode: "minimal-ui" }],
    ["installed with its buttons in the title bar", { displayMode: "window-controls-overlay" }],
  ])("is never opened in the app %s", async (_where, how) => {
    const { open, openStripeTab } = await browser({ tab: pretendTab(), ...how });
    expect(openStripeTab()).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });

  it("is opened in a browser that fills the whole screen, which names itself as an installed app might", async () => {
    // Measured in Chromium, 2026-12-29: a full-screen window matches "fullscreen" and no longer "browser".
    const tab = pretendTab();
    const { open, openStripeTab } = await browser({ tab, displayMode: "fullscreen" });
    expect(openStripeTab()).toBe(tab);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("is none where the browser blocks it, by saying nothing or by refusing", async () => {
    expect((await browser()).openStripeTab()).toBeNull();
    expect((await browser({ throws: true })).openStripeTab()).toBeNull();
  });

  it("is none where the browser hands back the app's own window, or can't say whether the app is installed", async () => {
    expect((await browser({ tab: "this window" })).openStripeTab()).toBeNull();
    expect((await browser({ tab: pretendTab(), noMatchMedia: true })).openStripeTab()).toBeNull();
  });
});

describe("going to Stripe's page", () => {
  it("sends the tab there with its link to the app cut first, leaves this tab alone, and remembers when", async () => {
    const tab = pretendTab();
    const { assign, goToStripe, stripeOpenedMs } = await browser();
    expect(stripeOpenedMs()).toBeNull();
    let openerWhenSent: unknown = "never sent";
    tab.location.replace.mockImplementation(() => {
      openerWhenSent = tab.opener;
    });
    expect(goToStripe(tab as unknown as Window, STRIPE)).toBe("beside");
    expect(tab.location.replace.mock.calls).toEqual([[STRIPE]]);
    expect(openerWhenSent).toBeNull();
    expect(assign).not.toHaveBeenCalled();
    expect(stripeOpenedMs()).toBe(5_000);
  });

  it.each([
    ["there is no tab", null],
    ["the tab was closed before the address came", pretendTab(true)],
  ])("sends this tab where %s, and remembers nothing", async (_why, tab) => {
    const { assign, goToStripe, stripeOpenedMs } = await browser();
    expect(goToStripe(tab as unknown as Window | null, STRIPE)).toBe("here");
    expect(assign.mock.calls).toEqual([[STRIPE]]);
    expect(tab?.location.replace.mock.calls ?? []).toEqual([]);
    expect(stripeOpenedMs()).toBeNull();
  });

  it.each([
    ["its link to the app can't be cut", strayTab],
    [
      "it can't be sent on",
      () => {
        const tab = pretendTab();
        tab.location.replace.mockImplementation(refused);
        return tab;
      },
    ],
    [
      "it can't be closed either",
      () => {
        const tab = strayTab();
        tab.close.mockImplementation(refused);
        return tab;
      },
    ],
  ])("sends this tab where the other one is no longer the app's (%s), closes that one, and remembers nothing", async (_why, made) => {
    const tab = made();
    const { assign, goToStripe, stripeOpenedMs } = await browser();
    expect(goToStripe(tab as unknown as Window, STRIPE)).toBe("here");
    expect(assign.mock.calls).toEqual([[STRIPE]]);
    expect(tab.close).toHaveBeenCalledTimes(1);
    expect(stripeOpenedMs()).toBeNull();
  });
});

describe("closing the empty tab when nothing opened", () => {
  it("closes it, and never throws: with no tab, or one that can't be closed, the page still says why", async () => {
    const { closeStripeTab } = await browser();
    const tab = pretendTab();
    closeStripeTab(tab as unknown as Window);
    expect(tab.close).toHaveBeenCalledTimes(1);
    tab.close.mockImplementation(refused);
    expect(() => closeStripeTab(tab as unknown as Window)).not.toThrow();
    expect(() => closeStripeTab(null)).not.toThrow();
  });
});

describe("the word that the plan has been read again", () => {
  it("reaches every open Your plan page until it stops listening", async () => {
    const { onPlanReadAgain, planReadAgain } = await browser();
    const first = vi.fn();
    const second = vi.fn();
    const stop = onPlanReadAgain(first);
    onPlanReadAgain(second);
    planReadAgain();
    stop();
    planReadAgain();
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
  });
});

describe("who opens a tab", () => {
  const ROOT = fileURLToPath(new URL("../..", import.meta.url));
  const code = (path: string) =>
    readFileSync(join(ROOT, path), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(^|\s)\/\/.*$/gm, "$1");

  it("Your plan opens it inside the press, before the server is asked, and closes it where nothing opened", () => {
    const page = code("components/account/your-plan-page.tsx");
    const press = page.slice(page.indexOf("const open = async (page: PortalPage)"), page.indexOf("const frame ="));
    expect(page.match(/openStripeTab\(\)/g)).toHaveLength(1);
    expect(press.indexOf("openStripeTab()")).toBeGreaterThan(0);
    expect(press.indexOf("openStripeTab()")).toBeLessThan(press.indexOf("await "));
    expect(press).toMatch(/if \(result\.kind === "go"\) return;\s*closeStripeTab\(tab\);\s*setSaid\(SAID\[result\.kind\]\);/);
    expect(page).not.toMatch(/\.close\(/);
    // The one way to Stripe's page is through this file, with the address the server answered with.
    expect(page.match(/goToStripe\([^)]*\)/g)).toEqual(["goToStripe(tab, result.url)"]);
    expect(page).not.toMatch(/window\.open|location\.(assign|replace|href)/);
  });

  it("buying a plan and moving up stay in the one tab: the only new tab the window opens is the Terms page (Phase 30, D-17)", () => {
    const window = code("components/billing/agreement-window.tsx");
    expect(window).not.toMatch(/stripe-tab|window\.open/);
    // One link, to the Terms, cut loose from this page. Nothing else in the window opens a tab.
    expect(window.match(/<a\s[^>]*>/g)).toEqual([expect.stringMatching(/^<a href=\{TERMS_LINE_ROUTE\} target="_blank" rel="noopener noreferrer"/)]);
    expect(window.match(/_blank/g)).toHaveLength(1);
  });

  it("a tab is opened by a script in two files only: this one, and the one that prints", () => {
    const files = ["app", "components", "lib"].flatMap((folder) =>
      readdirSync(join(ROOT, folder), { recursive: true, encoding: "utf8" })
        .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
        .map((name) => `${folder}/${name}`),
    );
    expect(files.filter((path) => /window\.open\(/.test(code(path))).sort()).toEqual(["components/billing/stripe-tab.ts", "components/template/print-pdf.ts"]);
  });
});
