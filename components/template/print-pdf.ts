/**
 * Prints a finished template PDF instead of downloading it (fast task, 2026-10-15, the founder:
 * "print the output rather than force a download. The user can save to PDF if they want. But
 * everything else on the app prints rather than downloads"). The print window's own "Save as PDF"
 * is how a shaper keeps a file.
 *
 * Four paths, chosen by the device and the browser in hand — the pointer, Safari on a Mac, and
 * Android — never by the layout (CLAUDE.md):
 * - **A mouse or trackpad in Chrome, Firefox or Edge** gets the browser's print window straight
 *   away: the PDF loads into an invisible frame on this page and that frame prints itself.
 * - **Safari on a Mac** gets the PDF opened in a new tab. Desktop Safari cannot print a PDF from
 *   inside a frame: it said "This webpage is trying to print", then showed a print preview of a
 *   solid grey box and a blank page (the founder, 2026-12-18). In the tab the PDF shows in Safari's
 *   own viewer, and once it has loaded there the app asks that tab to print, so Safari's print
 *   window comes up by itself (Safari may first ask "This webpage is trying to print"). If Safari
 *   ignores that, the PDF is still open in the tab and File > Print or Cmd-P prints it (the founder,
 *   2026-12-19: Cmd-P alone is not good enough). While that tab stays open, the app's own tab shows a
 *   strip under the top bar with a Print button the shaper can see (the founder, 2026-12-19: "Add a
 *   visible print button too", quick 261219-x69). The strip's Print asks the same tab to print again
 *   through the same guarded call the automatic print uses, so this file stays the only one that prints.
 * - **A finger on an iPhone or iPad** gets the PDF opened in a new tab too: Safari cannot print a
 *   PDF from inside a page (it prints only the page around it), so the tab is where it prints from —
 *   Share → Print.
 * - **Android** cannot show a PDF in a browser tab at all — Chrome downloads it instead and leaves
 *   the tab blank — so there the PDF downloads, exactly as before, and prints from the phone's own
 *   PDF viewer.
 *
 * A tab must be opened inside the click or tap itself or the browser blocks it, which is why
 * `openPrintTab` runs before the PDF is built and `printPdf` fills it afterwards. If the browser
 * refuses the tab anyway (a pop-up blocker), or the shaper closed it before the PDF was ready, the
 * PDF downloads instead, so a shaper never ends up with nothing.
 */

import type jsPDF from "jspdf";

/** Marks the invisible print frame, so the next print replaces it and a test can find it. */
export const PRINT_FRAME_ATTRIBUTE = "data-print-pdf";

/** How long a finished PDF's address is kept for the tab that shows it before it is let go. */
const TAB_URL_LIFETIME_MS = 60_000;

/** How often the app looks to see whether the PDF has arrived in its tab (desktop Safari). */
const TAB_LOAD_LOOK_MS = 250;

/**
 * About fifteen seconds of looking (longer when Safari slows a background tab's timers), then it gives
 * up and leaves the tab for Cmd-P.
 */
const TAB_LOAD_MAX_LOOKS = 60;

/** A moment after the PDF has loaded, so Safari's viewer has drawn its pages before it prints. */
const TAB_PRINT_SETTLE_MS = 1_000;

/** How often the app checks that the PDF's tab is still open, so the strip about it goes when the tab does (desktop Safari). */
const PRINT_TAB_WATCH_MS = 500;

/**
 * True for Safari on a Mac alone. Desktop Safari exists only on macOS, so the Mac's own user-agent is
 * required; Chrome, Firefox, Edge and Opera on a Mac, every Android browser, Linux WebKit browsers and
 * an iPhone's or iPad's phone-style user-agent are all false. An iPad asking for the desktop site
 * claims to be a Mac running Safari, so it is true here as well as a finger — the same tab either way.
 */
export function isDesktopSafari(userAgent: string): boolean {
  if (!userAgent.includes("Macintosh") || !userAgent.includes("Version/") || !userAgent.includes("Safari/")) {
    return false;
  }
  return !/Chrome|Chromium|CriOS|FxiOS|Edg|OPR|Android/.test(userAgent);
}

/**
 * True on a finger, or desktop Safari — the PDF opens in a tab (or, on Android, downloads) rather
 * than printing in place.
 */
function printsInTab(): boolean {
  return hasCoarsePointer() || isDesktopSafari(navigator.userAgent);
}

/** True when the device in hand is a finger rather than a mouse or trackpad. */
function hasCoarsePointer(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
}

/**
 * True for desktop Safari with a mouse or trackpad alone — the one browser whose PDF tab is asked to
 * print by itself. An iPad asking for the desktop site claims to be Mac Safari but is a finger, so it
 * is false here and keeps its tab exactly as before (Share → Print).
 */
function printsTabByItself(): boolean {
  return isDesktopSafari(navigator.userAgent) && !hasCoarsePointer();
}

/** True on Android, whose browser downloads a PDF rather than showing it in a tab. */
function isAndroid(): boolean {
  return /Android/i.test(navigator.userAgent);
}

/**
 * Opens the empty tab a finger's (or desktop Safari's) PDF will show in — call it inside the click or
 * tap's own handler, before the PDF is built. Returns `null` on a mouse or trackpad in any other
 * browser, where nothing opens, on Android, and when the browser blocks the tab.
 */
export function openPrintTab(): Window | null {
  if (!printsInTab() || isAndroid()) return null;
  return window.open("", "_blank");
}

/**
 * Brings `tab` to the front and asks it to print — the one guarded print of a PDF's tab, used both by
 * the automatic print and by the strip's Print button. A closed tab is left alone; if Safari refuses
 * the print, nothing is thrown and the tab is never closed, so the PDF stays open there for Cmd-P.
 */
function printTabNow(tab: Window): void {
  try {
    if (tab.closed) return;
    tab.focus();
    tab.print();
  } catch {
    // Safari refused the print: the PDF stays open in its tab for Cmd-P.
  }
}

/**
 * Waits for the PDF to arrive in `tab` (desktop Safari's print tab), then asks that tab to print
 * itself once, so Safari's print window comes up without Cmd-P.
 *
 * It looks at the tab from the app's side every `TAB_LOAD_LOOK_MS` rather than listening for the
 * tab's own load: Safari can replace the empty tab's window when the PDF arrives, so a listener added
 * to it may never hear anything, while looking from here works whichever way Safari does it. The tab
 * comes to the front when it opens, so this app's own tab is in the background and Safari slows its
 * timers to about once a second; the looks are therefore counted, not timed, and a slow look only
 * delays the print. Once the tab shows this PDF's own address fully loaded, it waits
 * `TAB_PRINT_SETTLE_MS` for Safari's viewer to draw the pages, then focuses the tab and prints it.
 *
 * Safari usually asks "This webpage is trying to print. Do you want to print this webpage?" first;
 * that question is expected, and its Print button carries on. Every look and the print itself are
 * guarded: a closed tab, a tab the app may not read, a tab that never loads within the looks allowed,
 * or Safari refusing the print all stop quietly, never close the tab, and leave the PDF open there for
 * Cmd-P and File > Save As. It prints once at most.
 */
export function printTabWhenLoaded(tab: Window, url: string): void {
  let looks = 0;
  const look = () => {
    looks += 1;
    try {
      if (tab.closed) return;
      if (tab.location.href === url && tab.document.readyState === "complete") {
        window.setTimeout(() => printTabNow(tab), TAB_PRINT_SETTLE_MS);
        return;
      }
      if (looks < TAB_LOAD_MAX_LOOKS) window.setTimeout(look, TAB_LOAD_LOOK_MS);
    } catch {
      // The tab could not be read (moved elsewhere, or torn down mid-look): stop looking.
    }
  };
  window.setTimeout(look, TAB_LOAD_LOOK_MS);
}

/*
 * The strip in the app's own tab (quick 261219-x69). After desktop Safari's PDF opens in its own tab,
 * the app remembers that one tab, and the strip under the top bar offers Print, Show Tab and a cross
 * while it stays open. Only `printPdf`'s desktop-Safari branch ever remembers a tab, so no other browser
 * or device can show the strip. A newer printout replaces the remembered tab.
 */

/** The one PDF tab the strip is about, with the PDF's own address, or nothing. */
let rememberedPrintTab: { tab: Window; url: string } | null = null;

/** Everything that wants to hear when the strip should show or go (the strip itself). */
const printTabListeners = new Set<() => void>();

function tellPrintTabListeners(): void {
  for (const listener of printTabListeners) listener();
}

/** Remembers `tab` as the one the strip is about, and starts checking every half second that it is still open. */
function rememberPrintTab(tab: Window, url: string): void {
  rememberedPrintTab = { tab, url };
  tellPrintTabListeners();
  window.setTimeout(() => watchPrintTab(tab), PRINT_TAB_WATCH_MS);
}

/**
 * Forgets `tab` — but only when it is still the remembered one, so the last check of an older printout's
 * tab never hides the strip about a newer one.
 */
function forgetPrintTab(tab: Window): void {
  if (rememberedPrintTab?.tab !== tab) return;
  rememberedPrintTab = null;
  tellPrintTabListeners();
}

/**
 * One check of the remembered tab: forgets it once it is closed, or once it cannot be read (the shaper
 * moved it to another site), and otherwise checks again in half a second. Safari slows a background
 * tab's timers to about once a second, so while the shaper is in the PDF's tab this runs about once a
 * second and the strip may take a second to go. There is no limit on the checks: the strip stays as
 * long as the tab does.
 */
function watchPrintTab(tab: Window): void {
  if (rememberedPrintTab?.tab !== tab) return;
  try {
    if (tab.closed) {
      forgetPrintTab(tab);
    } else {
      void tab.location.href; // throws once the tab has moved to another site
    }
  } catch {
    forgetPrintTab(tab);
  }
  if (rememberedPrintTab?.tab === tab) window.setTimeout(() => watchPrintTab(tab), PRINT_TAB_WATCH_MS);
}

/** Lets the strip hear when it should show or go; returns the call that stops it listening. */
export function subscribeToPrintTabNotice(listener: () => void): () => void {
  printTabListeners.add(listener);
  return () => {
    printTabListeners.delete(listener);
  };
}

/** True while a printout's tab is open and the strip should show (Safari on a Mac with a mouse or trackpad alone). */
export function isPrintTabNoticeShown(): boolean {
  return rememberedPrintTab !== null;
}

/**
 * The strip's Print: asks the PDF's tab to print again, through the same guarded call as the automatic
 * print. It prints only while the tab is open, still shows this PDF and has finished loading it. A tab
 * that has closed, moved to another page or cannot be read is forgotten instead, which hides the strip;
 * a PDF still loading is left alone and the strip stays. After a print the strip stays for another copy.
 */
export function printOpenTabAgain(): void {
  const remembered = rememberedPrintTab;
  if (!remembered) return;
  const { tab, url } = remembered;
  try {
    if (tab.closed || tab.location.href !== url) {
      forgetPrintTab(tab);
      return;
    }
    if (tab.document.readyState !== "complete") return;
  } catch {
    forgetPrintTab(tab);
    return;
  }
  printTabNow(tab);
}

/** The strip's Show Tab: brings the PDF's tab to the front without printing; a closed or unreadable tab is forgotten. */
export function showOpenPrintTab(): void {
  const remembered = rememberedPrintTab;
  if (!remembered) return;
  const { tab } = remembered;
  try {
    if (tab.closed) {
      forgetPrintTab(tab);
      return;
    }
    tab.focus();
  } catch {
    forgetPrintTab(tab);
  }
}

/** The strip's cross: hides the strip and forgets the tab, leaving the PDF's tab itself open and untouched. */
export function dismissPrintTabNotice(): void {
  if (!rememberedPrintTab) return;
  rememberedPrintTab = null;
  tellPrintTabListeners();
}

/**
 * Prints `doc`: into `tab` when one was opened for a finger or desktop Safari, otherwise through an
 * invisible frame on this page. On desktop Safari with a mouse or trackpad the tab is then asked to
 * print itself once the PDF has loaded there (`printTabWhenLoaded`), and the app's own tab shows the
 * strip with a visible Print button while that tab stays open (quick 261219-x69). `fileName` names the PDF (its
 * title, which the print window's "Save as PDF" offers as the name) and the download Android gets, or
 * a blocked or closed tab falls back to.
 */
export function printPdf(doc: jsPDF, fileName: string, tab: Window | null): void {
  doc.setDocumentProperties({ title: fileName.replace(/\.pdf$/i, "") });

  if (printsInTab()) {
    if (!tab || tab.closed) {
      doc.save(fileName);
      return;
    }
    const url = URL.createObjectURL(doc.output("blob"));
    tab.location.href = url;
    window.setTimeout(() => URL.revokeObjectURL(url), TAB_URL_LIFETIME_MS);
    if (printsTabByItself()) {
      printTabWhenLoaded(tab, url);
      rememberPrintTab(tab, url);
    }
    return;
  }

  for (const old of document.querySelectorAll<HTMLIFrameElement>(`iframe[${PRINT_FRAME_ATTRIBUTE}]`)) {
    URL.revokeObjectURL(old.src);
    old.remove();
  }
  const url = URL.createObjectURL(doc.output("blob"));
  const frame = document.createElement("iframe");
  frame.setAttribute(PRINT_FRAME_ATTRIBUTE, "");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.title = fileName;
  // Not zero-sized and not display:none: Firefox and Chrome leave a PDF unloaded in a frame they
  // consider invisible, and it then prints blank. A 1-dot-wide, fully transparent frame is laid out.
  frame.style.cssText =
    "position:fixed;left:0;top:0;width:1px;height:100px;opacity:0;border:0;margin:0;padding:0;pointer-events:none";
  frame.addEventListener("load", () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  });
  frame.src = url;
  document.body.appendChild(frame);
}
