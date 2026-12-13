/**
 * Which install words a shaper sees (quick 261212-w3q) — one pure answer from what the browser says about itself.
 *
 * The answers, for the shaper:
 * - `none` — nothing is shown: the app is already running installed (or was just installed from this page), the browser
 *   has not said what it is yet (the server, the first frame), or it is a computer browser with no way to install a site
 *   as an app (Firefox, Opera with no offer, Safari before 17, anything unknown).
 * - `ios-share` — an iPhone or iPad, in any browser there: every browser on iOS puts a site on the Home Screen through
 *   Share, and none of them offers its own install.
 * - `mac-safari-dock` — Safari 17 or later on a Mac: File, then Add to Dock.
 * - `prompt` — the browser has offered its own install (Chrome, Edge, Samsung Internet), so an Install key can open it.
 * - `chrome-menu` / `edge-menu` — Chrome or Edge on a computer with no offer held: the browser's own menu items.
 * - `android-menu` — any Android browser with no offer held: Install or Add to Home screen in its menu.
 *
 * The bigger-screen sentence follows the install sentence wherever one shows — a phone, a tablet or a computer (the
 * founder, 2026-12-12: "show it on computers too") — so `biggerScreen` is simply `way !== "none"`, and nothing here
 * asks whether the device is a phone.
 *
 * The platform is read from the user agent and the touch points only. The 820-dot layout switch, the pointer and the
 * screen's height are never consulted (CLAUDE.md: width picks the layout, pointer the control size, height the
 * short-screen rules) — which words show is a question about the browser, not about any layout. An iPad's Safari
 * reports itself as a Mac, so a "Macintosh" agent with more than one touch point is read as an iPad. Safari 17 on a Mac
 * older than macOS Sonoma cannot be told apart by its agent, so it gets the Dock words too: rare, and harmless.
 *
 * Pure: no React, no browser global, nothing imported but types — the hook in `components/install/use-install-advice.ts`
 * reads the browser and hands its facts in here, and `install-way.test.ts` checks this file stays that way.
 */

export type InstallWay = "none" | "ios-share" | "mac-safari-dock" | "prompt" | "chrome-menu" | "edge-menu" | "android-menu";

export interface InstallWayInput {
  /** The browser's user agent; empty on the server and in the first frame. */
  userAgent: string;
  /** How many touch points the device reports; tells an iPad (which says "Macintosh") from a Mac. */
  maxTouchPoints: number;
  /** The browser's own install offer is held, so the Install key can open it. */
  promptHeld: boolean;
  /** The page is running as the installed app (any installed display mode, or the iPhone's own flag). */
  runningInstalled: boolean;
  /** The browser has just said the app was installed from this page. */
  installedHere: boolean;
}

export interface InstallAdvice {
  way: InstallWay;
  /** The bigger-screen sentence shows after the install sentence: wherever one shows (the founder, 2026-12-12). */
  biggerScreen: boolean;
}

/** The first whole number after `Version/` — Safari's own version. */
function safariVersion(userAgent: string): number | null {
  const match = /Version\/(\d+)/.exec(userAgent);
  return match ? Number(match[1]) : null;
}

export function pickInstallWay(input: InstallWayInput): InstallWay {
  const { userAgent: ua, maxTouchPoints, promptHeld, runningInstalled, installedHere } = input;
  if (runningInstalled || installedHere) return "none";
  if (ua === "") return "none";

  // An iPhone, iPad or iPod — or an iPad's Safari asking for the desktop site, which says "Macintosh" but has touch.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) return "ios-share";

  if (promptHeld) return "prompt";

  if (/Android/.test(ua)) return "android-menu";

  // A computer. Edge's agent names Chrome too, and Opera's names both, so they are asked first.
  if (/Edg\//.test(ua)) return "edge-menu";
  if (/OPR\//.test(ua)) return "none";
  if (/Firefox\//.test(ua)) return "none";
  if (/Chrome\/|Chromium\//.test(ua)) return "chrome-menu";
  if (/Macintosh/.test(ua) && /Safari\//.test(ua)) {
    const version = safariVersion(ua);
    if (version !== null && version >= 17) return "mac-safari-dock";
  }
  return "none";
}

export function installAdvice(input: InstallWayInput): InstallAdvice {
  const way = pickInstallWay(input);
  return { way, biggerScreen: way !== "none" };
}
