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
 *   own viewer, and the shaper prints it from there with File > Print or Cmd-P.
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
  const coarse = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  return coarse || isDesktopSafari(navigator.userAgent);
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
 * Prints `doc`: into `tab` when one was opened for a finger or desktop Safari, otherwise through an
 * invisible frame on this page. `fileName` names the PDF (its title, which the print window's "Save as
 * PDF" offers as the name) and the download Android gets, or a blocked or closed tab falls back to.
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
