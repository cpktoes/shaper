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
}
const pretendTab = (closed = false): PretendTab => ({ closed, opener: "the app", location: { replace: vi.fn() } });

/** The module with nothing remembered, on a browser that opens `tab` and runs as an installed app or not. */
async function browser({ tab = null as PretendTab | null, displayMode = false, homeScreen = false, throws = false } = {}) {
  vi.resetModules();
  const open = vi.fn(() => {
    if (throws) throw new Error("no tabs here");
    return tab;
  });
  const assign = vi.fn();
  vi.stubGlobal("window", { open, location: { assign }, matchMedia: () => ({ matches: displayMode }), addEventListener: vi.fn() });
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
    ["installed anywhere else", { displayMode: true }],
  ])("is never opened in the app %s", async (_where, how) => {
    const { open, openStripeTab } = await browser({ tab: pretendTab(), ...how });
    expect(openStripeTab()).toBeNull();
    expect(open).not.toHaveBeenCalled();
  });

  it("is none where the browser blocks it, by saying nothing or by refusing", async () => {
    expect((await browser()).openStripeTab()).toBeNull();
    expect((await browser({ throws: true })).openStripeTab()).toBeNull();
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
    expect(press).toMatch(/if \(result\.kind === "go"\) return;\s*tab\?\.close\(\);/);
    // The one way to Stripe's page is through this file, with the address the server answered with.
    expect(page.match(/goToStripe\([^)]*\)/g)).toEqual(["goToStripe(tab, result.url)"]);
    expect(page).not.toMatch(/window\.open|location\.(assign|replace|href)/);
  });

  it("buying a plan and moving up stay in the one tab", () => {
    expect(code("components/billing/agreement-window.tsx")).not.toMatch(/stripe-tab|window\.open|_blank/);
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
