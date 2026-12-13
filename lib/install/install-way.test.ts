import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { installAdvice, pickInstallWay, type InstallWay, type InstallWayInput } from "./install-way";

/**
 * Which install words a shaper's browser gets (quick 261212-w3q). Every row is a real browser's own user agent, asked
 * once with no install offer held and once with one, and then again running as the installed app and just installed
 * from this page — where nothing at all is shown. The bigger-screen sentence follows the install sentence on every
 * device that gets one (the founder, 2026-12-12: "show it on computers too").
 */

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/138.0.7204.156 Mobile/15E148 Safari/604.1",
  ipadOrMacSafari18:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15",
  macSafari16:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Safari/605.1.15",
  macSafari17:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
  chromeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36",
  chromeMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36",
  chromeLinux: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36",
  chromebook:
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36",
  edgeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36 Edg/138.0.0.0",
  operaWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36 OPR/120.0.0.0",
  firefoxMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:141.0) Gecko/20100101 Firefox/141.0",
  firefoxWindows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:141.0) Gecko/20100101 Firefox/141.0",
  androidChromePhone:
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36",
  androidChromeTablet:
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36",
  samsungInternet:
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36",
  firefoxAndroid: "Mozilla/5.0 (Android 15; Mobile; rv:141.0) Gecko/141.0 Firefox/141.0",
  // The three Playwright profiles' own agents, copied exactly (playwright.config.ts: iPhone 14, Pixel 7, Desktop Chrome).
  playwrightIphone14:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Mobile/15E148 Safari/604.1",
  playwrightPixel7:
    "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.8010.12 Mobile Safari/537.36",
  playwrightDesktopChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0.8010.12 Safari/537.36",
} as const;

interface Row {
  name: string;
  userAgent: string;
  maxTouchPoints: number;
  /** The way with no offer held. */
  noOffer: InstallWay;
  /** The way with the browser's own offer held. */
  withOffer: InstallWay;
}

const ROWS: Row[] = [
  { name: "iPhone Safari", userAgent: UA.iphoneSafari, maxTouchPoints: 5, noOffer: "ios-share", withOffer: "ios-share" },
  { name: "iPhone Chrome", userAgent: UA.iphoneChrome, maxTouchPoints: 5, noOffer: "ios-share", withOffer: "ios-share" },
  { name: "an iPad's desktop-class Safari (5 touch points)", userAgent: UA.ipadOrMacSafari18, maxTouchPoints: 5, noOffer: "ios-share", withOffer: "ios-share" },
  { name: "Mac Safari 18 (no touch points)", userAgent: UA.ipadOrMacSafari18, maxTouchPoints: 0, noOffer: "mac-safari-dock", withOffer: "prompt" },
  { name: "Mac Safari 16.6", userAgent: UA.macSafari16, maxTouchPoints: 0, noOffer: "none", withOffer: "prompt" },
  { name: "Mac Safari 17.0", userAgent: UA.macSafari17, maxTouchPoints: 0, noOffer: "mac-safari-dock", withOffer: "prompt" },
  { name: "Chrome on Windows", userAgent: UA.chromeWindows, maxTouchPoints: 0, noOffer: "chrome-menu", withOffer: "prompt" },
  { name: "Chrome on a Mac", userAgent: UA.chromeMac, maxTouchPoints: 0, noOffer: "chrome-menu", withOffer: "prompt" },
  { name: "Chrome on Linux", userAgent: UA.chromeLinux, maxTouchPoints: 0, noOffer: "chrome-menu", withOffer: "prompt" },
  { name: "Chrome on a Chromebook", userAgent: UA.chromebook, maxTouchPoints: 10, noOffer: "chrome-menu", withOffer: "prompt" },
  { name: "Edge on Windows", userAgent: UA.edgeWindows, maxTouchPoints: 0, noOffer: "edge-menu", withOffer: "prompt" },
  { name: "Opera on a computer", userAgent: UA.operaWindows, maxTouchPoints: 0, noOffer: "none", withOffer: "prompt" },
  { name: "Firefox on a Mac", userAgent: UA.firefoxMac, maxTouchPoints: 0, noOffer: "none", withOffer: "prompt" },
  { name: "Firefox on Windows", userAgent: UA.firefoxWindows, maxTouchPoints: 0, noOffer: "none", withOffer: "prompt" },
  { name: "Android Chrome phone", userAgent: UA.androidChromePhone, maxTouchPoints: 5, noOffer: "android-menu", withOffer: "prompt" },
  { name: "Android Chrome tablet", userAgent: UA.androidChromeTablet, maxTouchPoints: 10, noOffer: "android-menu", withOffer: "prompt" },
  { name: "Samsung Internet", userAgent: UA.samsungInternet, maxTouchPoints: 5, noOffer: "android-menu", withOffer: "prompt" },
  { name: "Firefox for Android", userAgent: UA.firefoxAndroid, maxTouchPoints: 5, noOffer: "android-menu", withOffer: "prompt" },
  { name: "Playwright's iPhone 14", userAgent: UA.playwrightIphone14, maxTouchPoints: 5, noOffer: "ios-share", withOffer: "ios-share" },
  { name: "Playwright's Pixel 7", userAgent: UA.playwrightPixel7, maxTouchPoints: 5, noOffer: "android-menu", withOffer: "prompt" },
  { name: "Playwright's Desktop Chrome", userAgent: UA.playwrightDesktopChrome, maxTouchPoints: 0, noOffer: "chrome-menu", withOffer: "prompt" },
];

function input(row: Row, overrides: Partial<InstallWayInput> = {}): InstallWayInput {
  return {
    userAgent: row.userAgent,
    maxTouchPoints: row.maxTouchPoints,
    promptHeld: false,
    runningInstalled: false,
    installedHere: false,
    ...overrides,
  };
}

describe("pickInstallWay and installAdvice — in the browser", () => {
  it.each(ROWS)("$name, no offer held → $noOffer", (row) => {
    expect(pickInstallWay(input(row))).toBe(row.noOffer);
    expect(installAdvice(input(row))).toEqual({ way: row.noOffer, biggerScreen: row.noOffer !== "none" });
  });

  it.each(ROWS)("$name, an offer held → $withOffer", (row) => {
    expect(pickInstallWay(input(row, { promptHeld: true }))).toBe(row.withOffer);
    expect(installAdvice(input(row, { promptHeld: true }))).toEqual({
      way: row.withOffer,
      biggerScreen: row.withOffer !== "none",
    });
  });
});

describe("pickInstallWay and installAdvice — the installed app shows nothing", () => {
  for (const promptHeld of [false, true]) {
    it.each(ROWS)(`$name, running installed (offer held: ${promptHeld}) → none`, (row) => {
      expect(installAdvice(input(row, { runningInstalled: true, promptHeld }))).toEqual({ way: "none", biggerScreen: false });
    });

    it.each(ROWS)(`$name, just installed from this page (offer held: ${promptHeld}) → none`, (row) => {
      expect(installAdvice(input(row, { installedHere: true, promptHeld }))).toEqual({ way: "none", biggerScreen: false });
    });
  }
});

describe("pickInstallWay — what the browser cannot yet say", () => {
  it("an empty user agent (the server, the first frame) → none, no bigger-screen sentence", () => {
    const empty: InstallWayInput = {
      userAgent: "",
      maxTouchPoints: 0,
      promptHeld: false,
      runningInstalled: false,
      installedHere: false,
    };
    expect(installAdvice(empty)).toEqual({ way: "none", biggerScreen: false });
    expect(installAdvice({ ...empty, promptHeld: true })).toEqual({ way: "none", biggerScreen: false });
  });

  it("an unknown browser on a computer → none", () => {
    const unknown = { name: "unknown", userAgent: "SomeBrowser/1.0", maxTouchPoints: 0, noOffer: "none", withOffer: "prompt" } as const;
    expect(installAdvice(input(unknown))).toEqual({ way: "none", biggerScreen: false });
  });
});

/** Line and block comments out, so a word in a comment never trips the purity check (lib/units-isolation.test.ts). */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

describe("install-way.ts stays pure", () => {
  const source = stripComments(readFileSync(join(__dirname, "install-way.ts"), "utf8"));

  it("imports nothing from React and nothing but types", () => {
    expect(source).not.toMatch(/from\s+["']react["']/);
    for (const line of source.split("\n").filter((l) => /^\s*import\s/.test(l))) {
      expect(line).toMatch(/^\s*import\s+type\s/);
    }
  });

  it("reads none of the browser's own globals", () => {
    for (const global of ["window", "navigator", "document", "localStorage", "matchMedia", "screen"]) {
      expect(source).not.toMatch(new RegExp(`\\b${global}\\b`));
    }
  });
});
