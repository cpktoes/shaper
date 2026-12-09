/**
 * The settings preview of a shaper's brand (Phase 19, D-10, D-23, D-25; UI-SPEC § 5, § 7, § 8). The preview and both layout
 * tiles are drawn from one pure source, and that source is provably the order form's own logo box: every expected item here
 * is worked out by calling the sheet's own builders (`buildPage1`, `fitBrandBlock`), never typed.
 */
import { describe, expect, it } from "vitest";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { KONTOES_LINES, SALT_LINE_LINES } from "@/lib/brand/brand-stand-in";
import { EMPTY_BRAND_LINES, preselectedLayout, type StoredBrand } from "@/lib/brand-preference";
import { orderFormInput } from "@/components/print-sheets/__fixtures__/order-form-inputs";
import { fitBrandBlock, logoBoxRect, type BrandBlockInput } from "@/components/print-sheets/order-form-brand";
import { ORDER_FORM_LAYOUT } from "@/components/print-sheets/order-form-layout";
import { buildPage1 } from "@/components/print-sheets/order-form-page-1";
import {
  BRAND_PREVIEW_PAGE_INDEX,
  BRAND_TILE_PAGE_INDEX,
  brandDraftInput,
  brandPreviewNotes,
  brandPreviewPage,
} from "./brand-preview";
import { YOUR_BRAND_COPY } from "./your-brand-copy";

const LABEL = YOUR_BRAND_COPY.preview.spokenName;
const NOTES = YOUR_BRAND_COPY.preview.notes;

function wideTop(): BrandBlockInput {
  return { logo: brandFixtureLogo("wide"), layout: "top", lines: SALT_LINE_LINES };
}

describe("brandPreviewPage: the preview is the order form's own logo box", () => {
  it("draws the sheet's logo-box rect, then exactly fitBrandBlock's items, on the box grown by the sheet's padding", () => {
    const input = wideTop();
    const { page, fit } = brandPreviewPage(input, LABEL);
    expect(page.label).toBe(LABEL);

    const box = logoBoxRect();
    const pad = ORDER_FORM_LAYOUT.sheetPaddingMm;
    expect(page.sheet).toEqual({ x: box.x - pad, y: box.y - pad, w: box.w + 2 * pad, h: box.h + 2 * pad });

    // The first item is page 1's own logo-box, exactly as the order form draws it.
    const page1LogoBox = buildPage1(orderFormInput({ brand: { ...input, logo: input.logo! } }), 1, 2).items.find(
      (item) => item.part === "logo-box",
    );
    expect(page1LogoBox).toBeDefined();
    expect(page.items[0]).toEqual(page1LogoBox);

    // The rest is the sheet's own brand block.
    const expected = fitBrandBlock(input, logoBoxRect(), { placeholder: false });
    expect(page.items.slice(1)).toEqual(expected.items);
    expect(fit).toEqual(expected);
  });

  it("draws the dashed `Your logo` placeholder only when there is no logo", () => {
    const parts = (input: BrandBlockInput) => brandPreviewPage(input, LABEL).page.items.map((item) => item.part);

    const noLogo = parts({ logo: null, layout: "top", lines: SALT_LINE_LINES });
    expect(noLogo.filter((part) => part === "brand-placeholder")).toHaveLength(1);
    expect(noLogo.filter((part) => part === "brand-placeholder-label")).toHaveLength(1);
    expect(noLogo).not.toContain("brand-logo");

    const withLogo = parts(wideTop());
    expect(withLogo).not.toContain("brand-placeholder");
    expect(withLogo).not.toContain("brand-placeholder-label");
    expect(withLogo).toContain("brand-logo");
  });

  it("keeps the preview and the two tiles on page indexes no SUMMARY page uses", () => {
    expect(BRAND_PREVIEW_PAGE_INDEX).toBe(90);
    expect(BRAND_TILE_PAGE_INDEX).toEqual({ top: 91, left: 92 });
  });
});

describe("brandDraftInput: what the preview draws while the shaper types", () => {
  const stored: StoredBrand = { logo: brandFixtureLogo("square"), wallLogo: null, layout: null, lines: SALT_LINE_LINES };

  it("lets each draft override its own stored line, and keeps the others", () => {
    const input = brandDraftInput(stored, { phone: "555 0000", name: "" }, {});
    expect(input.lines).toEqual({ ...SALT_LINE_LINES, phone: "555 0000", name: "" });
    expect(brandDraftInput(stored, {}, {}).lines).toEqual(SALT_LINE_LINES);
  });

  it("takes the layout asked for, else the stored one, else the one preselected for the logo", () => {
    expect(brandDraftInput(stored, {}, { layout: "top" }).layout).toBe("top");
    expect(brandDraftInput({ ...stored, layout: "top" }, {}, {}).layout).toBe("top");
    expect(brandDraftInput(stored, {}, {}).layout).toBe(preselectedLayout(stored.logo));
    expect(brandDraftInput(stored, {}, {}).layout).toBe("left");
    expect(brandDraftInput({ logo: null, wallLogo: null, layout: null, lines: EMPTY_BRAND_LINES }, {}, {}).layout).toBe("top");
  });

  it("draws a logo that failed to show as no logo", () => {
    expect(brandDraftInput(stored, {}, {}).logo).toEqual(stored.logo);
    expect(brandDraftInput(stored, {}, { logoBroken: true }).logo).toBeNull();
    // With the logo gone the preselection follows: no logo is Logo on Top.
    expect(brandDraftInput(stored, {}, { logoBroken: true }).layout).toBe("top");
  });
});

describe("brandPreviewNotes: the notes under the preview say what the box had to do", () => {
  const notesFor = (input: BrandBlockInput) => brandPreviewNotes(brandPreviewPage(input, LABEL).fit, input.logo !== null);

  it("the Salt Line lines with the wide logo on top need no note", () => {
    expect(notesFor(wideTop())).toEqual([]);
  });

  it("the Kontoes lines beside the square logo are drawn smaller, and say so once", () => {
    const notes = notesFor({ logo: brandFixtureLogo("square"), layout: "left", lines: KONTOES_LINES });
    expect(notes).toEqual([{ kind: "smaller", text: NOTES.smaller }]);
  });

  it("the Kontoes lines with Logo on Top are drawn a little smaller for the room's width, and say so once", () => {
    const notes = notesFor({ logo: brandFixtureLogo("square"), layout: "top", lines: KONTOES_LINES });
    expect(notes).toEqual([{ kind: "smaller", text: NOTES.smaller }]);
  });

  it("a 59-character name beside the square logo is drawn smaller, whole, and says so once — nothing is ever cut (fast 229)", () => {
    const name = "Pacific Coast Custom Surfboards, Glassing & Design Workshop";
    expect(name).toHaveLength(59);
    const input = { logo: brandFixtureLogo("square"), layout: "left" as const, lines: { ...SALT_LINE_LINES, name } };
    expect(notesFor(input)).toEqual([{ kind: "smaller", text: NOTES.smaller }]);
    const drawnName = brandPreviewPage(input, LABEL).fit.items.find((item) => item.kind === "text" && item.part === "brand-name");
    expect(drawnName && drawnName.kind === "text" ? drawnName.text : null).toBe(name);
  });

  it("names each character the sheet can't print once, in the order typed", () => {
    const notes = notesFor({ ...wideTop(), lines: { ...SALT_LINE_LINES, phone: "☎ (805) 555-0123 ☎ 📞" } });
    expect(notes).toEqual([{ kind: "missing", text: `${NOTES.missingPrefix}☎ 📞` }]);
  });

  it("never names a character you can't see: a tab prints as a space, and a whitespace entry is dropped (code review IN-04)", () => {
    expect(notesFor({ ...wideTop(), lines: { ...SALT_LINE_LINES, name: "Salt\tLine Surfboards" } })).toEqual([]);
    const fit = { items: [], factor: 1, widthBound: false };
    expect(brandPreviewNotes({ ...fit, missing: ["\t", "☎", " "] }, true)).toEqual([{ kind: "missing", text: `${NOTES.missingPrefix}☎` }]);
    expect(brandPreviewNotes({ ...fit, missing: ["\t", "\n"] }, true)).toEqual([]);
  });

  it("with no logo, the upload note comes last", () => {
    // Beside the square placeholder the five 9 pt lines are width-bound, so the smaller note leads (fast 226).
    const notes = notesFor({ logo: null, layout: "left", lines: { ...SALT_LINE_LINES, phone: "☎ 555" } });
    expect(notes.map((note) => note.kind)).toEqual(["smaller", "missing", "no-logo"]);
    expect(notes[notes.length - 1]).toEqual({ kind: "no-logo", text: NOTES.noLogo });
  });

  it("with only a wall logo stored, the upload note speaks of the order form alone (D-26, UI-SPEC item 28)", () => {
    const input: BrandBlockInput = { logo: null, layout: "top", lines: SALT_LINE_LINES };
    const fit = brandPreviewPage(input, LABEL).fit;
    expect(brandPreviewNotes(fit, false, true)).toEqual([{ kind: "no-logo", text: NOTES.noLogoWallOnly }]);
    expect(brandPreviewNotes(fit, false, false)).toEqual([{ kind: "no-logo", text: NOTES.noLogo }]);
    expect(brandPreviewNotes(fit, false)).toEqual([{ kind: "no-logo", text: NOTES.noLogo }]);
    // A paper logo stored: no upload note, wall logo or not.
    expect(brandPreviewNotes(brandPreviewPage(wideTop(), LABEL).fit, true, true)).toEqual([]);
    expect(NOTES.noLogoWallOnly).toBe("Upload a logo to put your brand on the order form.");
  });

  it("every note's words are the copy contract's", () => {
    expect(NOTES.smaller).toBe("Your lines are drawn smaller so the longest fits the box. Shorten it, or try the other layout.");
    expect(NOTES.missingPrefix).toBe("These characters can't be printed and are left off: ");
    expect(NOTES.noLogo).toBe("Upload a logo to put your brand on the order form and in the 3D bay.");
  });
});
