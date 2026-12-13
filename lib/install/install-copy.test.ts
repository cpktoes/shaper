import { describe, expect, it } from "vitest";
import { INSTALL_COPY } from "./install-copy";

/**
 * Every word the install note shows, typed once more (quick 261212-w3q). The founder read these on 2026-12-12 and ruled
 * "words are fine"; a changed word fails here, so it is changed on purpose in both places or not at all.
 */
describe("INSTALL_COPY", () => {
  it("holds every word exactly as the founder approved it", () => {
    expect(INSTALL_COPY).toEqual({
      group: "INSTALL AS AN APP",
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
      },
      biggerScreen:
        "A bigger screen helps a drawing program like this one: on a computer, an iPad or a phone held sideways, the board and its controls sit side by side.",
      install: "Install",
      gotIt: "Got it",
      showHow: "Show how to install",
    });
  });

  it("has one install sentence for every way but none, each opening the Hide Toolbar tip's own words", () => {
    const ways = ["ios-share", "mac-safari-dock", "prompt", "chrome-menu", "edge-menu", "android-menu"] as const;
    expect(Object.keys(INSTALL_COPY.how).sort()).toEqual([...ways].sort());
    for (const way of ways) {
      const sentence = INSTALL_COPY.how[way];
      expect(sentence.startsWith("For more drawing room, ")).toBe(true);
      expect(sentence.endsWith(".")).toBe(true);
      // One sentence: no full stop before the last character.
      expect(sentence.slice(0, -1)).not.toMatch(/\.\s/);
    }
  });
});
