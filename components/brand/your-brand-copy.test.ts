import { describe, expect, it } from "vitest";
import { lockTierOf } from "@/lib/entitlements/lock";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { YOUR_BRAND_COPY } from "./your-brand-copy";

/**
 * The wall logo's words and the note under the five lines (plan 19-09, D-26, D-27, D-28), held character for character
 * to 19-UI-SPEC.md § "Added at 19-07's look (2026-12-08, plan 19-09)" — typed here from the contract, never read from the
 * copy file — so a wrong character fails a unit test, not only a browser test that compares against the copy file itself.
 */
describe("YOUR BRAND's wall-logo words are the contract's, character for character", () => {
  it("the Wall row's buttons, its swatch's alt and its hint line (D-26, D-28)", () => {
    expect(YOUR_BRAND_COPY.wallLogo.upload).toBe("Upload Wall Logo…");
    expect(YOUR_BRAND_COPY.wallLogo.replace).toBe("Replace Wall Logo…");
    expect(YOUR_BRAND_COPY.wallLogo.remove).toBe("Remove Wall Logo…");
    expect(YOUR_BRAND_COPY.wallLogo.alt).toBe("Your wall logo");
    expect(YOUR_BRAND_COPY.wallLogo.hint).toBe("A simple white logo on a see-through background looks best on the walls.");
  });

  it("Remove Wall Logo…'s question, its two lines and its two buttons", () => {
    expect(YOUR_BRAND_COPY.wallRemove.question).toBe("Remove your wall logo?");
    expect(YOUR_BRAND_COPY.wallRemove.lineToPaper).toBe(
      "The 3D bay's walls go back to your paper logo. Your order forms don't change.",
    );
    expect(YOUR_BRAND_COPY.wallRemove.lineToOwn).toBe(
      "The 3D bay's walls go back to Shaper Assistant's own logo. Your order forms don't change.",
    );
    expect(YOUR_BRAND_COPY.wallRemove.keep).toBe("Keep Wall Logo");
    expect(YOUR_BRAND_COPY.wallRemove.confirm).toBe("Remove Wall Logo");
  });

  it("Remove Logo…'s line while a wall logo is stored", () => {
    expect(YOUR_BRAND_COPY.remove.lineWallStays).toBe(
      "Your order forms go back to Shaper Assistant's own logo. Your wall logo stays in the 3D bay, and your lines are kept.",
    );
    // 19-07's line is unchanged.
    expect(YOUR_BRAND_COPY.remove.line).toBe(
      "Your order forms and the 3D bay go back to Shaper Assistant's own logo. Your lines are kept.",
    );
  });

  it("the Wall row's own status lines", () => {
    expect(YOUR_BRAND_COPY.wallStatus.reading).toBe("Getting your wall logo ready…");
    expect(YOUR_BRAND_COPY.wallStatus.small).toBe(
      "This logo is small, so it may look a little soft on the walls. A picture at least 1024 pixels across looks sharper.",
    );
    expect(YOUR_BRAND_COPY.wallStatus.saveFailed).toBe(
      "Your wall logo couldn't be saved. Check your connection and try again.",
    );
  });

  it("the preview's note with only a wall logo stored", () => {
    expect(YOUR_BRAND_COPY.preview.notes.noLogoWallOnly).toBe("Upload a logo to put your brand on the order form.");
  });

  it("the note under the five lines (D-27)", () => {
    expect(YOUR_BRAND_COPY.fieldsNote).toBe(
      "All five lines are optional. Lines that fit the box print at full size; with Logo on Top, fewer lines leave more room for the logo.",
    );
    expect(YOUR_BRAND_COPY.fieldsNote).toHaveLength(131);
  });

  it("the lines' own save-failed line (code review WR-02, UI-SPEC item 34)", () => {
    expect(YOUR_BRAND_COPY.linesStatus.saveFailed).toBe(
      "Your lines couldn't be saved. Check your connection and try again.",
    );
  });

  it("uses straight apostrophes and the one-character ellipsis throughout the new words", () => {
    const words = [
      ...Object.values(YOUR_BRAND_COPY.wallLogo),
      ...Object.values(YOUR_BRAND_COPY.wallRemove),
      ...Object.values(YOUR_BRAND_COPY.wallStatus),
      YOUR_BRAND_COPY.remove.lineWallStays,
      YOUR_BRAND_COPY.preview.notes.noLogoWallOnly,
      YOUR_BRAND_COPY.fieldsNote,
      YOUR_BRAND_COPY.linesStatus.saveFailed,
    ];
    for (const line of words) {
      expect(line, line).not.toMatch(/[‘’]/);
      expect(line, line).not.toContain("...");
    }
  });
});

describe("YOUR BRAND's words once charging has started (Phase 27, D-06, D-16)", () => {
  it("the line puts the plan's name it is given into the sentence, with the word plan after it (Phase 28, D-23)", () => {
    expect(YOUR_BRAND_COPY.locked.comesWith("PLAN")).toBe(
      "Your logo on order forms, in the 3D bay and in the Shop comes with the PLAN plan.",
    );
    expect(YOUR_BRAND_COPY.locked.addLogo).toBe("Add Your Logo");
  });

  it("neither new string holds an em dash or a typed plan name", () => {
    for (const line of [YOUR_BRAND_COPY.locked.comesWith(""), YOUR_BRAND_COPY.locked.addLogo]) {
      expect(line, line).not.toContain("\u2014");
      for (const name of Object.values(TIER_NAMES)) expect(line, line).not.toMatch(new RegExp(`\\b${name}\\b`, "i"));
    }
  });

  it("the two lines the live site shows today are unchanged, and the unreadable one names no plan", () => {
    expect(YOUR_BRAND_COPY.locked.notPremium).toBe(
      "Put your own logo and contact details on the order form and on the 3D bay's walls. Branding is a premium feature.",
    );
    expect(YOUR_BRAND_COPY.locked.unreadable).toBe("Your brand couldn't be loaded. Reload the page to try again.");
  });

  it("one plan has both the logo on paper and in the bay and the logo in the Shop, so one line can speak for both", () => {
    expect(
      lockTierOf("shop-logo"),
      "the logo in the Shop and the logo on paper now come with different plans: split YOUR_BRAND_COPY.locked.comesWith into two lines",
    ).toBe(lockTierOf("branding"));
  });
});
