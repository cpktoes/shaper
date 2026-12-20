import type jsPDF from "jspdf";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PRINT_FRAME_ATTRIBUTE, isDesktopSafari, openPrintTab, printPdf } from "./print-pdf";

/**
 * Which way each browser prints (quick 261218-vwe).
 *
 * Desktop Safari cannot print a PDF from inside a hidden frame (it showed the founder a grey box and a blank page,
 * 2026-12-18), so it now opens the PDF in a new tab the way an iPhone or iPad does. Chrome, Firefox and Edge on a computer
 * keep the invisible frame that prints itself, and Android keeps its download. These tests tell the browsers apart on their
 * real identity strings, then press the two print steps with a stand-in browser around them, so every route is pinned.
 */

// ---- Real browser identity strings (user-agents) ----

/** Safari 17 on a Mac. */
const SAFARI_17_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15";
/** Safari 18 on a Mac. */
const SAFARI_18_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15";
/** Safari 26 on a Mac. */
const SAFARI_26_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
/** Playwright's own Desktop Safari profile (the real-WebKit browser test uses it). */
const PLAYWRIGHT_DESKTOP_SAFARI =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15";
/** Chrome on a Mac. */
const CHROME_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
/** Firefox on a Mac. */
const FIREFOX_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0";
/** Edge on a Mac. */
const EDGE_MAC = `${CHROME_MAC} Edg/131.0.0.0`;
/** Opera on a Mac. */
const OPERA_MAC = `${CHROME_MAC} OPR/115.0.0.0`;
/** Chrome on Windows. */
const CHROME_WINDOWS =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
/** Safari on an iPhone. */
const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
/** Safari on an iPad, in its phone-style string. */
const IPAD_SAFARI =
  "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
/** Chrome on an iPhone. */
const CHROME_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
/** Firefox on an iPhone. */
const FIREFOX_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15";
/** Chrome on an Android phone. */
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
/** A Linux WebKit browser (GNOME Web, also called Epiphany). */
const LINUX_WEBKIT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15 Epiphany/605.1.15";

// ---- A stand-in browser around print-pdf.ts (vitest runs in node: no window, no document) ----

const BLOB_URL = "blob:http://localhost/print-pdf-test";

interface FakeFrame {
  setAttribute: ReturnType<typeof vi.fn>;
  addEventListener: ReturnType<typeof vi.fn>;
  style: { cssText: string };
  src: string;
  tabIndex: number;
  title: string;
  attributes: Record<string, string>;
}

interface StandIn {
  open: ReturnType<typeof vi.fn>;
  setTimeout: ReturnType<typeof vi.fn>;
  createElement: ReturnType<typeof vi.fn>;
  appendChild: ReturnType<typeof vi.fn>;
  frames: FakeFrame[];
  createObjectURL: ReturnType<typeof vi.spyOn>;
  revokeObjectURL: ReturnType<typeof vi.spyOn>;
}

/** Installs a browser with this identity string and pointer; `openReturns` is what `window.open` hands back. */
function standInBrowser(options: { userAgent: string; finger: boolean; openReturns?: unknown }): StandIn {
  const frames: FakeFrame[] = [];
  const open = vi.fn(() => options.openReturns ?? null);
  const setTimeout = vi.fn();
  const createElement = vi.fn(() => {
    const frame: FakeFrame = {
      attributes: {},
      setAttribute: vi.fn((name: string, value: string) => {
        frame.attributes[name] = value;
      }),
      addEventListener: vi.fn(),
      style: { cssText: "" },
      src: "",
      tabIndex: 0,
      title: "",
    };
    frames.push(frame);
    return frame;
  });
  const appendChild = vi.fn();

  vi.stubGlobal("navigator", { userAgent: options.userAgent });
  vi.stubGlobal("window", {
    matchMedia: (query: string) => ({ matches: options.finger && query === "(pointer: coarse)" }),
    open,
    setTimeout,
  });
  vi.stubGlobal("document", {
    querySelectorAll: () => [],
    createElement,
    body: { appendChild },
  });
  const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue(BLOB_URL);
  const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  return { open, setTimeout, createElement, appendChild, frames, createObjectURL, revokeObjectURL };
}

/** A stand-in PDF: never loads the PDF library, only records what was asked of it. */
function standInPdf() {
  const pdf = {
    setDocumentProperties: vi.fn(),
    output: vi.fn(() => new Blob(["%PDF-1.3"], { type: "application/pdf" })),
    save: vi.fn(),
  };
  return { pdf, doc: pdf as unknown as jsPDF };
}

/** A stand-in tab, open or already closed by the shaper. */
function standInTab(closed = false) {
  return { closed, location: { href: "" } };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// ---- Telling desktop Safari apart ----

describe("isDesktopSafari tells Safari on a Mac from every other browser", () => {
  it.each([
    ["Safari 17 on a Mac", SAFARI_17_MAC],
    ["Safari 18 on a Mac", SAFARI_18_MAC],
    ["Safari 26 on a Mac", SAFARI_26_MAC],
    ["Playwright's Desktop Safari", PLAYWRIGHT_DESKTOP_SAFARI],
  ])("%s is desktop Safari", (_label, userAgent) => {
    expect(isDesktopSafari(userAgent)).toBe(true);
  });

  it.each([
    ["Chrome on a Mac", CHROME_MAC],
    ["Firefox on a Mac", FIREFOX_MAC],
    ["Edge on a Mac", EDGE_MAC],
    ["Opera on a Mac", OPERA_MAC],
    ["Chrome on Windows", CHROME_WINDOWS],
    ["Safari on an iPhone", IPHONE_SAFARI],
    ["Safari on an iPad (phone-style string)", IPAD_SAFARI],
    ["Chrome on an iPhone", CHROME_IOS],
    ["Firefox on an iPhone", FIREFOX_IOS],
    ["Chrome on Android", ANDROID_CHROME],
    ["a Linux WebKit browser", LINUX_WEBKIT],
    ["an empty string", ""],
  ])("%s is not desktop Safari", (_label, userAgent) => {
    expect(isDesktopSafari(userAgent)).toBe(false);
  });
});

// ---- Opening the tab inside the click ----

describe("openPrintTab opens a tab only where the PDF prints from one", () => {
  it("Chrome with a mouse opens nothing: it prints from the hidden frame", () => {
    const browser = standInBrowser({ userAgent: CHROME_MAC, finger: false, openReturns: standInTab() });
    expect(openPrintTab()).toBeNull();
    expect(browser.open).not.toHaveBeenCalled();
  });

  it("desktop Safari with a mouse opens one empty tab and hands it back", () => {
    const tab = standInTab();
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false, openReturns: tab });
    expect(openPrintTab()).toBe(tab);
    expect(browser.open).toHaveBeenCalledTimes(1);
    expect(browser.open).toHaveBeenCalledWith("", "_blank");
  });

  it("desktop Safari whose pop-up blocker refuses the tab gets nothing back", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false, openReturns: null });
    expect(openPrintTab()).toBeNull();
    expect(browser.open).toHaveBeenCalledTimes(1);
  });

  it("a finger on an iPhone opens a tab, as before", () => {
    const tab = standInTab();
    const browser = standInBrowser({ userAgent: IPHONE_SAFARI, finger: true, openReturns: tab });
    expect(openPrintTab()).toBe(tab);
    expect(browser.open).toHaveBeenCalledWith("", "_blank");
  });

  it("a finger on Android opens nothing: the PDF downloads, as before", () => {
    const browser = standInBrowser({ userAgent: ANDROID_CHROME, finger: true, openReturns: standInTab() });
    expect(openPrintTab()).toBeNull();
    expect(browser.open).not.toHaveBeenCalled();
  });
});

// ---- Printing the finished PDF ----

describe("printPdf: desktop Safari gets a tab, Chrome keeps the frame", () => {
  it("Chrome with a mouse loads the PDF into one hidden frame, titled with the file's name, and saves nothing", () => {
    const browser = standInBrowser({ userAgent: CHROME_MAC, finger: false });
    const { pdf, doc } = standInPdf();
    printPdf(doc, "My Board-template.pdf", null);

    expect(pdf.setDocumentProperties).toHaveBeenCalledWith({ title: "My Board-template" });
    expect(browser.frames).toHaveLength(1);
    expect(browser.frames[0].attributes).toHaveProperty(PRINT_FRAME_ATTRIBUTE);
    expect(browser.frames[0].src).toBe(BLOB_URL);
    expect(browser.appendChild).toHaveBeenCalledWith(browser.frames[0]);
    expect(pdf.save).not.toHaveBeenCalled();
    expect(browser.open).not.toHaveBeenCalled();
  });

  it("desktop Safari with an open tab shows the PDF there, makes no frame, saves nothing, and lets the address go after a minute", () => {
    const browser = standInBrowser({ userAgent: SAFARI_26_MAC, finger: false });
    const { pdf, doc } = standInPdf();
    const tab = standInTab();
    printPdf(doc, "My Board-template.pdf", tab as unknown as Window);

    expect(tab.location.href).toBe(BLOB_URL);
    expect(browser.createElement).not.toHaveBeenCalled();
    expect(pdf.save).not.toHaveBeenCalled();
    expect(browser.setTimeout).toHaveBeenCalledTimes(1);
    const [release, delay] = browser.setTimeout.mock.calls[0] as [() => void, number];
    expect(delay).toBe(60_000);
    expect(browser.revokeObjectURL).not.toHaveBeenCalled();
    release();
    expect(browser.revokeObjectURL).toHaveBeenCalledWith(BLOB_URL);
  });

  it("desktop Safari with no tab (the pop-up was blocked) downloads the PDF instead", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const { pdf, doc } = standInPdf();
    printPdf(doc, "My Board-template.pdf", null);

    expect(pdf.save).toHaveBeenCalledWith("My Board-template.pdf");
    expect(browser.createElement).not.toHaveBeenCalled();
    expect(browser.createObjectURL).not.toHaveBeenCalled();
  });

  it("desktop Safari whose tab the shaper already closed downloads the PDF instead", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const { pdf, doc } = standInPdf();
    printPdf(doc, "My Board-template.pdf", standInTab(true) as unknown as Window);

    expect(pdf.save).toHaveBeenCalledWith("My Board-template.pdf");
    expect(browser.createElement).not.toHaveBeenCalled();
    expect(browser.createObjectURL).not.toHaveBeenCalled();
  });

  it("a finger on Android, with no tab, downloads the PDF, as before", () => {
    const browser = standInBrowser({ userAgent: ANDROID_CHROME, finger: true });
    const { pdf, doc } = standInPdf();
    printPdf(doc, "My Board-order-form.pdf", null);

    expect(pdf.save).toHaveBeenCalledWith("My Board-order-form.pdf");
    expect(browser.createElement).not.toHaveBeenCalled();
  });

  it("a finger on an iPhone with an open tab shows the PDF there, as before", () => {
    const browser = standInBrowser({ userAgent: IPHONE_SAFARI, finger: true });
    const { pdf, doc } = standInPdf();
    const tab = standInTab();
    printPdf(doc, "My Board-order-form.pdf", tab as unknown as Window);

    expect(tab.location.href).toBe(BLOB_URL);
    expect(browser.createElement).not.toHaveBeenCalled();
    expect(pdf.save).not.toHaveBeenCalled();
  });
});
