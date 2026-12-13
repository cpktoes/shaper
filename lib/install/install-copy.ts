import type { InstallWay } from "./install-way";

/**
 * Every word the install note shows (quick 261212-w3q), in App Default Settings and in the Pick a display name box.
 *
 * Every word here went to the founder before it shipped; he ruled "words are fine" on 2026-12-12. A change is made here
 * and in `install-copy.test.ts`'s pin, nowhere else. Menu names are each browser's own, capitals included, because a
 * shaper is going to scan a menu for those exact words. "For more drawing room" is the Hide Toolbar tip's own opening
 * (`components/design/toolbar-tip.tsx`), so the two read as one voice.
 *
 * Where the words come from: Apple's iPhone guide (Share, then Add to Home Screen; with the Bottom or Top tab layout
 * Share is on the bar itself, hence "it may be in the page menu"); Apple's Mac guide (File, then Add to Dock, macOS
 * Sonoma or later); Google's Chrome help for a computer and for Android; Microsoft's Edge help.
 */
export const INSTALL_COPY = {
  /** App Default Settings' group heading. */
  group: "INSTALL AS AN APP",
  /** The one install sentence for each way (`lib/install/install-way.ts`). */
  how: {
    "ios-share":
      "For more drawing room, put Shaper Assistant on your Home Screen: tap Share (it may be in the page menu), then Add to Home Screen.",
    "mac-safari-dock":
      "For more drawing room, put Shaper Assistant in your Dock: in the menu bar, choose File, then Add to Dock.",
    prompt: "For more drawing room, install Shaper Assistant as an app, so it opens without the browser's bars.",
    "chrome-menu":
      "For more drawing room, install Shaper Assistant as an app: in Chrome's menu, choose Cast, save, and share, then Install.",
    "edge-menu":
      "For more drawing room, install Shaper Assistant as an app: in Edge's menu, choose More tools, then Apps, then Install this site as an app.",
    "android-menu":
      "For more drawing room, install Shaper Assistant as an app: in the browser's menu, choose Install or Add to Home screen.",
  } satisfies Record<Exclude<InstallWay, "none">, string>,
  /** After the install sentence, wherever one shows — a phone, a tablet or a computer (the founder, 2026-12-12). */
  biggerScreen:
    "A bigger screen helps a drawing program like this one: on a computer, an iPad or a phone held sideways, the board and its controls sit side by side.",
  /** The key that opens the browser's own install offer. */
  install: "Install",
  /** App Default Settings only: folds the group. */
  gotIt: "Got it",
  /** App Default Settings, after Got it: brings the words back. */
  showHow: "Show how to install",
} as const;
