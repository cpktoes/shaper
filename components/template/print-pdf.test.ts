import type jsPDF from "jspdf";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PRINT_FRAME_ATTRIBUTE,
  dismissPrintTabNotice,
  isDesktopSafari,
  isPrintTabNoticeShown,
  openPrintTab,
  printOpenTabAgain,
  printPdf,
  printTabWhenLoaded,
  showOpenPrintTab,
  subscribeToPrintTabNotice,
} from "./print-pdf";

/**
 * Which way each browser prints (quick 261218-vwe).
 *
 * Desktop Safari cannot print a PDF from inside a hidden frame (it showed the founder a grey box and a blank page,
 * 2026-12-18), so it now opens the PDF in a new tab the way an iPhone or iPad does. Chrome, Firefox and Edge on a computer
 * keep the invisible frame that prints itself, and Android keeps its download. These tests tell the browsers apart on their
 * real identity strings, then press the two print steps with a stand-in browser around them, so every route is pinned.
 *
 * Cmd-P alone was not good enough (the founder, 2026-12-19, quick 261219-vk9): on desktop Safari with a mouse or trackpad
 * the app now looks at the PDF's tab until the PDF has loaded there, waits a moment, and asks the tab to print itself, once.
 * Stand-in tabs that load, load slowly, never load, are closed, cannot be read or refuse to print pin every way that can go,
 * and the iPhone, an iPad asking for the desktop site, Chrome and the downloads are pinned to print exactly as before.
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

interface TabOptions {
  /** Reading the tab's address or page throws, as Safari does for a page the app may not read. */
  unreadable?: boolean;
  /** The tab's print throws, as a Safari that refuses the call might. */
  printThrows?: boolean;
}

/**
 * A stand-in tab, open or already closed by the shaper. It starts on the empty page (`about:blank`, still loading); a test
 * moves it along by setting `location.href` and `document.readyState`.
 */
function standInTab(closed = false, options: TabOptions = {}) {
  const location = { href: "about:blank" };
  const document = { readyState: "loading" as DocumentReadyState };
  const tab = {
    closed,
    focus: vi.fn(),
    print: vi.fn(() => {
      if (options.printThrows) throw new Error("Safari refused to print");
    }),
    close: vi.fn(),
    location,
    document,
  };
  if (options.unreadable) {
    Object.defineProperty(tab, "location", {
      get() {
        throw new Error("SecurityError: the tab cannot be read");
      },
    });
    Object.defineProperty(tab, "document", {
      get() {
        throw new Error("SecurityError: the tab cannot be read");
      },
    });
  }
  return tab;
}

/** Puts the PDF in a stand-in tab, fully loaded. */
function loadPdf(tab: ReturnType<typeof standInTab>, url = BLOB_URL) {
  tab.location.href = url;
  tab.document.readyState = "complete";
}

/**
 * Steps through the timers `window.setTimeout` was asked for, without real time passing: `run(delay)` runs the earliest one
 * not yet run with that delay, and `waiting()` lists the delays of those not yet run, in the order they were asked for.
 */
function timers(setTimeout: ReturnType<typeof vi.fn>) {
  const ran = new Set<number>();
  return {
    run(delay: number) {
      const index = setTimeout.mock.calls.findIndex((call, i) => !ran.has(i) && call[1] === delay);
      expect(index, `a timer of ${delay} ms is waiting`).toBeGreaterThanOrEqual(0);
      ran.add(index);
      (setTimeout.mock.calls[index][0] as () => void)();
    },
    waiting() {
      return setTimeout.mock.calls.filter((_call, i) => !ran.has(i)).map((call) => call[1] as number);
    },
  };
}

afterEach(() => {
  // The strip's remembered tab lives in the module, so no test's tab may leak into the next.
  dismissPrintTabNotice();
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
    // No timer at all: Chrome never looks for a tab to print.
    expect(browser.setTimeout).not.toHaveBeenCalled();
  });

  it("desktop Safari with an open tab shows the PDF there, makes no frame, saves nothing, and lets the address go after a minute", () => {
    const browser = standInBrowser({ userAgent: SAFARI_26_MAC, finger: false });
    const { pdf, doc } = standInPdf();
    const tab = standInTab();
    printPdf(doc, "My Board-template.pdf", tab as unknown as Window);

    expect(tab.location.href).toBe(BLOB_URL);
    expect(browser.createElement).not.toHaveBeenCalled();
    expect(pdf.save).not.toHaveBeenCalled();
    // Three timers: the address's release after a minute, the first look for the PDF in the tab (quick 261219-vk9), and the
    // first check that the tab is still open, for the strip in the app (quick 261219-x69).
    expect(browser.setTimeout).toHaveBeenCalledTimes(3);
    const calls = browser.setTimeout.mock.calls as [() => void, number][];
    const releaseCall = calls.find(([, delay]) => delay === 60_000);
    expect(releaseCall, "the address is let go after a minute").toBeDefined();
    expect(calls.filter(([, delay]) => delay !== 60_000).map(([, delay]) => delay)).toEqual([250, 500]);
    expect(browser.revokeObjectURL).not.toHaveBeenCalled();
    releaseCall![0]();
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
    // One timer, the address's release; the iPhone's tab is never asked to print (quick 261219-vk9).
    expect(browser.setTimeout).toHaveBeenCalledTimes(1);
    expect(browser.setTimeout.mock.calls[0][1]).toBe(60_000);
    expect(tab.print).not.toHaveBeenCalled();
  });
});

// ---- The PDF's tab printing by itself in desktop Safari (quick 261219-vk9) ----

describe("printTabWhenLoaded: Safari on a Mac asks the PDF's tab to print once it has loaded", () => {
  it("never looks or prints straight away: the first look comes after 250 ms", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const tab = standInTab();
    loadPdf(tab);
    printTabWhenLoaded(tab as unknown as Window, BLOB_URL);

    expect(timers(browser.setTimeout).waiting()).toEqual([250]);
    expect(tab.focus).not.toHaveBeenCalled();
    expect(tab.print).not.toHaveBeenCalled();
  });

  it("a look while the tab still shows the empty page looks again in 250 ms and prints nothing", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const tab = standInTab();
    printTabWhenLoaded(tab as unknown as Window, BLOB_URL);
    steps.run(250);

    expect(steps.waiting()).toEqual([250]);
    expect(tab.print).not.toHaveBeenCalled();
  });

  it("a look while the PDF is still loading looks again and prints nothing", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const tab = standInTab();
    tab.location.href = BLOB_URL;
    printTabWhenLoaded(tab as unknown as Window, BLOB_URL);
    steps.run(250);

    expect(steps.waiting()).toEqual([250]);
    expect(tab.print).not.toHaveBeenCalled();
  });

  it("once the PDF has loaded it waits a second, then brings the tab forward and prints it, once", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const tab = standInTab();
    printTabWhenLoaded(tab as unknown as Window, BLOB_URL);
    loadPdf(tab);
    steps.run(250);

    // One print waiting, and no further look.
    expect(steps.waiting()).toEqual([1_000]);
    expect(tab.print).not.toHaveBeenCalled();
    steps.run(1_000);
    expect(tab.focus).toHaveBeenCalledTimes(1);
    expect(tab.print).toHaveBeenCalledTimes(1);
    expect(tab.focus.mock.invocationCallOrder[0]).toBeLessThan(tab.print.mock.invocationCallOrder[0]);
    expect(steps.waiting()).toEqual([]);
  });

  it("a PDF that loads slowly is printed once it arrives, and only once", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const tab = standInTab();
    printTabWhenLoaded(tab as unknown as Window, BLOB_URL);
    for (let look = 0; look < 10; look += 1) steps.run(250);
    tab.location.href = BLOB_URL;
    for (let look = 0; look < 5; look += 1) steps.run(250);
    tab.document.readyState = "complete";
    steps.run(250);
    steps.run(1_000);

    expect(tab.print).toHaveBeenCalledTimes(1);
    expect(steps.waiting()).toEqual([]);
  });

  it("a tab closed before the PDF loaded stops the looking and is never printed", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const tab = standInTab();
    printTabWhenLoaded(tab as unknown as Window, BLOB_URL);
    tab.closed = true;
    steps.run(250);

    expect(steps.waiting()).toEqual([]);
    expect(tab.print).not.toHaveBeenCalled();
  });

  it("a tab closed after the PDF loaded, during the second's pause, is never printed", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const tab = standInTab();
    printTabWhenLoaded(tab as unknown as Window, BLOB_URL);
    loadPdf(tab);
    steps.run(250);
    tab.closed = true;
    steps.run(1_000);

    expect(tab.focus).not.toHaveBeenCalled();
    expect(tab.print).not.toHaveBeenCalled();
  });

  it("a tab that cannot be read stops the looking quietly and is never printed", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const tab = standInTab(false, { unreadable: true });
    printTabWhenLoaded(tab as unknown as Window, BLOB_URL);

    expect(() => steps.run(250)).not.toThrow();
    expect(steps.waiting()).toEqual([]);
    expect(tab.print).not.toHaveBeenCalled();
  });

  it("a tab that refuses to print throws nothing and is left open for Cmd-P", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const tab = standInTab(false, { printThrows: true });
    printTabWhenLoaded(tab as unknown as Window, BLOB_URL);
    loadPdf(tab);
    steps.run(250);

    expect(() => steps.run(1_000)).not.toThrow();
    expect(tab.print).toHaveBeenCalledTimes(1);
    expect(tab.close).not.toHaveBeenCalled();
    expect(steps.waiting()).toEqual([]);
  });

  it("a PDF that never finishes loading is given up on after the 60th look, and never printed", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const tab = standInTab();
    tab.location.href = BLOB_URL;
    printTabWhenLoaded(tab as unknown as Window, BLOB_URL);
    for (let look = 1; look < 60; look += 1) {
      steps.run(250);
      expect(steps.waiting(), `look ${look} asks for another`).toEqual([250]);
    }
    steps.run(250);

    expect(steps.waiting(), "nothing after the 60th look").toEqual([]);
    expect(browser.setTimeout).toHaveBeenCalledTimes(60);
    expect(tab.print).not.toHaveBeenCalled();
  });

  it("a tab showing some other address, even fully loaded, is never printed", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const tab = standInTab();
    loadPdf(tab, "https://example.com/");
    printTabWhenLoaded(tab as unknown as Window, BLOB_URL);
    steps.run(250);

    expect(steps.waiting()).toEqual([250]);
    expect(tab.print).not.toHaveBeenCalled();
  });
});

describe("printPdf: only Safari on a Mac with a mouse or trackpad prints its tab by itself", () => {
  it("Safari on a Mac asks the PDF's tab to print once it has loaded", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const { pdf, doc } = standInPdf();
    const tab = standInTab();
    printPdf(doc, "My Board-template.pdf", tab as unknown as Window);

    // Filled exactly as before: the address set, released after a minute, no frame, nothing saved.
    expect(tab.location.href).toBe(BLOB_URL);
    expect(browser.createElement).not.toHaveBeenCalled();
    expect(pdf.save).not.toHaveBeenCalled();
    // ... the first look for the PDF in its tab, and the first check that the tab is still open (the strip, quick 261219-x69).
    expect(steps.waiting()).toEqual([60_000, 250, 500]);

    tab.document.readyState = "complete";
    steps.run(250);
    steps.run(1_000);
    expect(tab.print).toHaveBeenCalledTimes(1);
    expect(steps.waiting()).toEqual([60_000, 500]);
  });

  it("an iPhone still never prints by itself: one timer, the release, and no print", () => {
    const browser = standInBrowser({ userAgent: IPHONE_SAFARI, finger: true });
    const { doc } = standInPdf();
    const tab = standInTab();
    printPdf(doc, "My Board-template.pdf", tab as unknown as Window);
    tab.document.readyState = "complete";

    expect(tab.location.href).toBe(BLOB_URL);
    expect(timers(browser.setTimeout).waiting()).toEqual([60_000]);
    expect(tab.print).not.toHaveBeenCalled();
  });

  it("an iPad asking for the desktop site (a finger with Mac Safari's identity) still never prints by itself", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: true });
    const { pdf, doc } = standInPdf();
    const tab = standInTab();
    printPdf(doc, "My Board-template.pdf", tab as unknown as Window);
    tab.document.readyState = "complete";

    expect(tab.location.href).toBe(BLOB_URL);
    expect(pdf.save).not.toHaveBeenCalled();
    expect(timers(browser.setTimeout).waiting()).toEqual([60_000]);
    expect(tab.print).not.toHaveBeenCalled();
  });

  it("Chrome with a mouse keeps the invisible frame and schedules no timer at all", () => {
    const browser = standInBrowser({ userAgent: CHROME_MAC, finger: false });
    const { doc } = standInPdf();
    printPdf(doc, "My Board-template.pdf", null);

    expect(browser.frames).toHaveLength(1);
    expect(browser.setTimeout).not.toHaveBeenCalled();
  });

  it("Safari on a Mac with no tab downloads as before, and schedules and prints nothing", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const { pdf, doc } = standInPdf();
    printPdf(doc, "My Board-template.pdf", null);

    expect(pdf.save).toHaveBeenCalledWith("My Board-template.pdf");
    expect(browser.setTimeout).not.toHaveBeenCalled();
  });

  it("Safari on a Mac with a closed tab downloads as before, and schedules and prints nothing", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const { pdf, doc } = standInPdf();
    const tab = standInTab(true);
    printPdf(doc, "My Board-template.pdf", tab as unknown as Window);

    expect(pdf.save).toHaveBeenCalledWith("My Board-template.pdf");
    expect(browser.setTimeout).not.toHaveBeenCalled();
    expect(tab.print).not.toHaveBeenCalled();
  });
});

// ---- The strip in the app's own tab while the PDF's tab is open (quick 261219-x69) ----

describe("the strip in the app while the PDF's tab is open (quick 261219-x69)", () => {
  /** Prints in Safari on a Mac with a mouse into `tab`, which is how a tab comes to be remembered for the strip. */
  function printInSafari(tab: ReturnType<typeof standInTab>) {
    const { doc } = standInPdf();
    printPdf(doc, "My Board-template.pdf", tab as unknown as Window);
  }

  it("with nothing printed the strip is hidden, and its three buttons do nothing and throw nothing", () => {
    standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    expect(isPrintTabNoticeShown()).toBe(false);
    expect(() => printOpenTabAgain()).not.toThrow();
    expect(() => showOpenPrintTab()).not.toThrow();
    expect(() => dismissPrintTabNotice()).not.toThrow();
    expect(isPrintTabNoticeShown()).toBe(false);
  });

  it("printing in Safari on a Mac shows the strip, tells the strip once, and starts checking the tab every half second", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const listener = vi.fn();
    const stop = subscribeToPrintTabNotice(listener);
    printInSafari(standInTab());

    expect(isPrintTabNoticeShown()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(timers(browser.setTimeout).waiting()).toEqual([60_000, 250, 500]);
    stop();
  });

  it("a check while the tab is open and readable checks again in half a second, and the strip stays", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const tab = standInTab();
    printInSafari(tab);
    loadPdf(tab);
    steps.run(500);

    expect(isPrintTabNoticeShown()).toBe(true);
    expect(steps.waiting().filter((delay) => delay === 500)).toEqual([500]);
  });

  it("a check after the shaper closed the PDF's tab hides the strip, tells the strip, and stops checking", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const listener = vi.fn();
    const stop = subscribeToPrintTabNotice(listener);
    const tab = standInTab();
    printInSafari(tab);
    tab.closed = true;
    steps.run(500);

    expect(isPrintTabNoticeShown()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(steps.waiting()).not.toContain(500);
    stop();
  });

  it("a check on a tab that cannot be read (moved to another site) hides the strip quietly and stops checking", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    // An unreadable tab cannot be filled by printPdf, so it becomes unreadable after the PDF was handed over.
    const tab = standInTab();
    printInSafari(tab);
    Object.defineProperty(tab, "location", {
      get() {
        throw new Error("SecurityError: the tab cannot be read");
      },
    });

    expect(() => steps.run(500)).not.toThrow();
    expect(isPrintTabNoticeShown()).toBe(false);
    expect(steps.waiting()).not.toContain(500);
  });

  it("the strip's Print, with the PDF loaded, brings the tab forward and prints it once, and the strip stays", () => {
    standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const tab = standInTab();
    printInSafari(tab);
    loadPdf(tab);
    printOpenTabAgain();

    expect(tab.focus).toHaveBeenCalledTimes(1);
    expect(tab.print).toHaveBeenCalledTimes(1);
    expect(tab.focus.mock.invocationCallOrder[0]).toBeLessThan(tab.print.mock.invocationCallOrder[0]);
    expect(isPrintTabNoticeShown()).toBe(true);
  });

  it("the strip's Print while the PDF is still loading prints nothing, and the strip stays", () => {
    standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const tab = standInTab();
    printInSafari(tab);
    printOpenTabAgain();

    expect(tab.print).not.toHaveBeenCalled();
    expect(isPrintTabNoticeShown()).toBe(true);
  });

  it("the strip's Print on a tab the shaper closed prints nothing and hides the strip", () => {
    standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const tab = standInTab();
    printInSafari(tab);
    loadPdf(tab);
    tab.closed = true;
    printOpenTabAgain();

    expect(tab.focus).not.toHaveBeenCalled();
    expect(tab.print).not.toHaveBeenCalled();
    expect(isPrintTabNoticeShown()).toBe(false);
  });

  it("the strip's Print on a tab now showing another page prints nothing and hides the strip", () => {
    standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const tab = standInTab();
    printInSafari(tab);
    loadPdf(tab, "https://example.com/");
    printOpenTabAgain();

    expect(tab.print).not.toHaveBeenCalled();
    expect(isPrintTabNoticeShown()).toBe(false);
  });

  it("the strip's Print on a tab that cannot be read throws nothing and hides the strip", () => {
    standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const tab = standInTab();
    printInSafari(tab);
    Object.defineProperty(tab, "location", {
      get() {
        throw new Error("SecurityError: the tab cannot be read");
      },
    });

    expect(() => printOpenTabAgain()).not.toThrow();
    expect(tab.print).not.toHaveBeenCalled();
    expect(isPrintTabNoticeShown()).toBe(false);
  });

  it("the strip's Print on a tab that refuses to print throws nothing, never closes the tab, and the strip stays", () => {
    standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const tab = standInTab(false, { printThrows: true });
    printInSafari(tab);
    loadPdf(tab);

    expect(() => printOpenTabAgain()).not.toThrow();
    expect(tab.print).toHaveBeenCalledTimes(1);
    expect(tab.close).not.toHaveBeenCalled();
    expect(isPrintTabNoticeShown()).toBe(true);
  });

  it("Show Tab brings the open tab forward without printing it", () => {
    standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const tab = standInTab();
    printInSafari(tab);
    loadPdf(tab);
    showOpenPrintTab();

    expect(tab.focus).toHaveBeenCalledTimes(1);
    expect(tab.print).not.toHaveBeenCalled();
    expect(isPrintTabNoticeShown()).toBe(true);
  });

  it("Show Tab on a tab the shaper closed does nothing but hide the strip", () => {
    standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const tab = standInTab();
    printInSafari(tab);
    tab.closed = true;
    showOpenPrintTab();

    expect(tab.focus).not.toHaveBeenCalled();
    expect(isPrintTabNoticeShown()).toBe(false);
  });

  it("the cross hides the strip, never touches the tab, and the waiting check neither checks again nor brings it back", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const listener = vi.fn();
    const stop = subscribeToPrintTabNotice(listener);
    const tab = standInTab();
    printInSafari(tab);
    loadPdf(tab);
    dismissPrintTabNotice();

    expect(isPrintTabNoticeShown()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);
    expect(tab.close).not.toHaveBeenCalled();
    expect(tab.print).not.toHaveBeenCalled();
    steps.run(500);
    expect(isPrintTabNoticeShown()).toBe(false);
    expect(steps.waiting()).not.toContain(500);
    stop();
  });

  it("a newer printout replaces the older one: the strip's Print prints the newer tab only, and the older tab's closing leaves it shown", () => {
    const browser = standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const steps = timers(browser.setTimeout);
    const tabA = standInTab();
    printInSafari(tabA);
    loadPdf(tabA);
    const tabB = standInTab();
    printInSafari(tabB);
    loadPdf(tabB);

    printOpenTabAgain();
    expect(tabB.print).toHaveBeenCalledTimes(1);
    expect(tabA.print).not.toHaveBeenCalled();

    // A's check was asked for first; with A closed it must not hide B's strip.
    tabA.closed = true;
    steps.run(500);
    expect(isPrintTabNoticeShown()).toBe(true);
  });

  it("the call handed back when listening stops any further news to that listener", () => {
    standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const listener = vi.fn();
    const stop = subscribeToPrintTabNotice(listener);
    stop();
    printInSafari(standInTab());

    expect(isPrintTabNoticeShown()).toBe(true);
    expect(listener).not.toHaveBeenCalled();
  });

  it.each([
    ["an iPhone", IPHONE_SAFARI, true],
    ["an iPad asking for the desktop site (a finger with Mac Safari's identity)", SAFARI_18_MAC, true],
  ])("%s with an open tab never shows the strip", (_label, userAgent, finger) => {
    standInBrowser({ userAgent, finger });
    printInSafari(standInTab());
    expect(isPrintTabNoticeShown()).toBe(false);
  });

  it("Chrome with a mouse never shows the strip", () => {
    standInBrowser({ userAgent: CHROME_MAC, finger: false });
    const { doc } = standInPdf();
    printPdf(doc, "My Board-template.pdf", null);
    expect(isPrintTabNoticeShown()).toBe(false);
  });

  it("Safari on a Mac with no tab, or a closed one, downloads and never shows the strip", () => {
    standInBrowser({ userAgent: SAFARI_18_MAC, finger: false });
    const { doc } = standInPdf();
    printPdf(doc, "My Board-template.pdf", null);
    expect(isPrintTabNoticeShown()).toBe(false);
    printInSafari(standInTab(true));
    expect(isPrintTabNoticeShown()).toBe(false);
  });
});
