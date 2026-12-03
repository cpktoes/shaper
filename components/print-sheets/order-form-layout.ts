/**
 * THE ONE PLACE the printed order form's layout lives.
 *
 * Want a box wider, a margin tighter, the type a point bigger, a rule heavier? Change the number here and nowhere else:
 * every page is built from these names (`order-form-page-2.ts` and the pages after it read them; no drawing code holds a
 * layout figure of its own). Everything is millimetres on the paper, or points for type, and each entry says in plain
 * English what it moves on the printed sheet.
 *
 * The figures started as what today's HTML sheets print (the founder's rule, D-01: "match today's sheets"), worked out from
 * the sheets' own stylesheet. A measuring pass then reads them off the real printed sheet
 * (`261202-v6c-MEASUREMENTS.md`) and this file is corrected to what it found.
 *
 * Pure: no React, no browser. A paper size is read from the one place the app keeps it (`PAPER_MM`).
 */
import { PAPER_MM } from "@/lib/geometry/template";

/** The paper the order form is cut for: A4's width by Letter's height, the smaller of the two papers on each side (P-02). */
const PAPER_WIDTH_MM: number = Math.min(PAPER_MM.letter.width, PAPER_MM.a4.width);
const PAPER_HEIGHT_MM: number = Math.min(PAPER_MM.letter.height, PAPER_MM.a4.height);

/** The blank border kept round every sheet, so a printer's own margin never clips it. */
const MARGIN_MM = 8;

/**
 * How much shorter the printed sheet is than the printable height, as a share. Today's sheet leaves half a percent spare so
 * a rounding hair never tips it onto a second page.
 */
const SPARE_HEIGHT_SHARE = 0.005;

export const ORDER_FORM_LAYOUT = {
  /** The paper: every page of the PDF is this size, so it prints at 100% on Letter or A4 with no paper choice. */
  paper: { widthMm: PAPER_WIDTH_MM, heightMm: PAPER_HEIGHT_MM },

  /** Blank paper left round the sheet on all four sides. */
  marginMm: MARGIN_MM,

  /**
   * The printed sheet's box on the paper: as wide as the paper less both margins and as tall as the printable height less
   * half a percent spare. It starts at the margin, top and left.
   */
  sheet: {
    x: MARGIN_MM,
    y: MARGIN_MM,
    w: PAPER_WIDTH_MM - 2 * MARGIN_MM,
    h: (PAPER_HEIGHT_MM - 2 * MARGIN_MM) * (1 - SPARE_HEIGHT_SHARE),
  },

  /** The ink border drawn round the whole sheet. */
  sheetBorderMm: 0.397,
  /** Air between the sheet's border and what is inside it, all four sides. */
  sheetPaddingMm: 1.588,
  /** The gap between the bands stacked inside a sheet (the strip, the body, the page mark). */
  bandGapMm: 1.058,

  /** The ink, in the print's own (Daylight) colours: every theme prints the same ink on white paper (P-05). */
  palette: {
    /** Titles, figures and rules. */
    ink: "#1f2a3b",
    /** Secondary words and numbers (labels, notes, the page mark). */
    inkMuted: "#566171",
    /** The faint rule under a table row. */
    ruleFaint: "#897c58",
    /** The paper. */
    paper: "#ffffff",
  },

  /**
   * Type sizes, in points, on page 2 (the shaper's reference). Page 2 has few, big elements so its type is larger than
   * page 1's. Each one is a size today's sheet prints at the computer's print width.
   */
  page2Type: {
    /** CAPTIONS: a box's title, a field's label, the spine label. Extrabold capitals, tracked wide. */
    captionPt: 10.452,
    /** The small notes: a box's right-hand note, table footnotes, the page mark. */
    microPt: 9.626,
    /** The figures and the board's name in the strip: bold. */
    valuePt: 11.827,
    /** A table row's words. */
    rowPt: 9.626,
    /** A section heading inside a box. */
    groupPt: 10.452,
  },

  /** The wide ALL-CAPS tracking on every caption, as a share of the type size (today's `--tracking-architectural`). */
  captionTrackingEm: 0.15,

  /** The strip across the top of page 2 (and every loose back page): the logo, the board's name, its four figures, a rule. */
  strip: {
    /** The height of the line the name and figures sit on. */
    rowHeightMm: 6.258,
    /** Where the baseline of the name and figures falls below the top of that line. */
    baselineFromTopMm: 4.647,
    /** Air between the line and the rule under it. */
    padBottomMm: 1.058,
    /** The rule under the strip. */
    ruleMm: 0.397,
    /** The logo's width in the strip (it stands on the same baseline as the name). */
    wordmarkWidthMm: 47.272,
    /** The gap between the logo and the board's name. */
    wordmarkGapMm: 2.117,
    /** The least gap kept between the board's name and the figures at the right. */
    nameToFiguresGapMm: 3.175,
  },

  /** The page mark at the foot of every sheet: the page's title at the left, the site address and `Page N of M` at the right. */
  pageMark: {
    /** Air above the mark's line. */
    padTopMm: 0.529,
    /** The height of its line. */
    rowHeightMm: 5.094,
    /** Where its baseline falls below the top of that line. */
    baselineFromTopMm: 3.783,
  },
} as const;

export type OrderFormLayout = typeof ORDER_FORM_LAYOUT;

/** The site address on every page mark: a link in the PDF and on screen. */
export const SITE_ADDRESS = { text: "www.ShaperAssistant.com", href: "https://www.ShaperAssistant.com" } as const;
