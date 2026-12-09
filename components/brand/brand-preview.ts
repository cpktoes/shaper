/**
 * The settings preview of a shaper's brand, and the two layout tiles (Phase 19, D-10, D-16, D-23, D-25; UI-SPEC § 5, § 7,
 * § 8): page 1's logo box exactly as it prints, drawn as a little page of its own so the sheet's own renderer
 * (`SheetPageSvg`) shows it on screen.
 *
 * One source for the preview and both tiles, and that source is the order form's own: the box is page 1's `logo-box`
 * rect, built from the same layout entries page 1 builds it from (the test proves the two equal), and everything inside it
 * is `fitBrandBlock`'s, the very function the order form calls. The little page is the box with the sheet's own padding of
 * white round it, so the box's rounded border shows.
 *
 * Light and pure on purpose: no React, and never page 1's or page 2's builder, only the light brand block, the page's
 * types and the layout file, so the premium settings section stays small (research Pattern 5, UI-SPEC Amended 7).
 */
import { fitBrandBlock, logoBoxRect, type BrandBlockFit, type BrandBlockInput } from "@/components/print-sheets/order-form-brand";
import { ORDER_FORM_LAYOUT } from "@/components/print-sheets/order-form-layout";
import { boxItem, type SheetPage } from "@/components/print-sheets/sheet-page";
import { preselectedLayout, type BrandLayout, type BrandLines, type StoredBrand } from "@/lib/brand-preference";
import { YOUR_BRAND_COPY } from "./your-brand-copy";

const L = ORDER_FORM_LAYOUT;
const P1 = L.page1;

/** The preview's page index: one no SUMMARY page uses, so clip ids never meet a sheet's on the same screen. */
export const BRAND_PREVIEW_PAGE_INDEX = 90;

/** The two tiles' page indexes, for the same reason. */
export const BRAND_TILE_PAGE_INDEX: Readonly<Record<BrandLayout, number>> = Object.freeze({ top: 91, left: 92 });

/**
 * What the preview draws while the shaper types: each line's draft (the field being typed in) over its stored line, the
 * layout asked for (a tile draws its own), else the stored one, else the one shown pressed until the shaper picks
 * (`preselectedLayout`). A logo whose picture failed to show (`logoBroken`) is drawn as no logo, and the preselection
 * follows it (UI E03's backstop: the section behaves as "no logo" until a new one is stored).
 */
export function brandDraftInput(
  stored: StoredBrand,
  drafts: Partial<BrandLines>,
  options: { layout?: BrandLayout; logoBroken?: boolean },
): BrandBlockInput {
  const logo = options.logoBroken === true ? null : stored.logo;
  return {
    logo,
    layout: options.layout ?? stored.layout ?? preselectedLayout(logo),
    lines: { ...stored.lines, ...drafts },
  };
}

/**
 * The logo box as it prints, as a page of its own: the sheet is the box grown by the sheet's padding on every side; the
 * items are page 1's `logo-box` rect, then the brand block fitted inside it — with the dashed `Your logo` placeholder
 * where the logo goes when there is none yet (never on the order form itself). `fit` carries the factor and the
 * characters left off, for the notes.
 */
export function brandPreviewPage(input: BrandBlockInput, label: string): { page: SheetPage; fit: BrandBlockFit } {
  const box = logoBoxRect();
  const pad = L.sheetPaddingMm;
  const half = P1.box.borderMm / 2;
  const fit = fitBrandBlock(input, box, { placeholder: input.logo === null });
  const sheet = { x: box.x - pad, y: box.y - pad, w: box.w + 2 * pad, h: box.h + 2 * pad };
  const page: SheetPage = {
    widthMm: sheet.w,
    heightMm: sheet.h,
    sheet,
    label,
    items: [
      boxItem({
        x: box.x + half,
        y: box.y + half,
        w: box.w - P1.box.borderMm,
        h: box.h - P1.box.borderMm,
        strokeMm: P1.box.borderMm,
        stroke: L.palette.ink,
        radiusMm: P1.box.radiusMm,
        part: "logo-box",
      }),
      ...fit.items,
    ],
  };
  return { page, fit };
}

/** One note under the preview. */
export type BrandPreviewNote = { kind: "smaller" | "missing" | "no-logo"; text: string };

/**
 * The notes under the preview, only those that apply, in this order (UI-SPEC § 7, § 8; D-25, D-23): the lines were drawn
 * smaller to fit (no line is ever cut since fast 229); characters the sheet can't print were left off (named, each
 * once, in the order typed); there is no logo yet — worded for the order form alone when a wall logo is already on the
 * bay's walls (`hasWallLogo`, D-26, UI-SPEC item 28). An invisible entry (a tab, a space) is never named (code review IN-04).
 */
export function brandPreviewNotes(fit: BrandBlockFit, hasLogo: boolean, hasWallLogo = false): BrandPreviewNote[] {
  const words = YOUR_BRAND_COPY.preview.notes;
  const notes: BrandPreviewNote[] = [];
  // Only a long line earns the note: five lines sharing the room's height are simply as large as they can be (fast 226).
  if (fit.widthBound) notes.push({ kind: "smaller", text: words.smaller });
  const named = fit.missing.filter((char) => !/^\s+$/.test(char));
  if (named.length > 0) notes.push({ kind: "missing", text: `${words.missingPrefix}${named.join(" ")}` });
  if (!hasLogo) notes.push({ kind: "no-logo", text: hasWallLogo ? words.noLogoWallOnly : words.noLogo });
  return notes;
}
