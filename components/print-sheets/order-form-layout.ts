/**
 * THE ONE PLACE the printed order form's layout lives.
 *
 * Want a box wider, a margin tighter, the type a point bigger, a rule heavier? Change the number here and nowhere else:
 * every page is built from these names (`order-form-page-2.ts` and the pages after it read them; no drawing code holds a
 * layout figure of its own). Everything is millimetres on the paper, or points for type, and each entry says in plain
 * English what it moves on the printed sheet.
 *
 * The figures are what today's HTML sheets print (the founder's rule, D-01: "match today's sheets"), read off the real
 * printed sheet at the computer's print size by a measuring pass (`261202-v6c-MEASUREMENTS.md`). Where this file and the
 * HTML differ, it is on purpose and said so in the entry's note.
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
   * The printed sheet's box on the paper: as wide as the paper less both margins (194 mm; today's HTML sheet is 8.27 in less
   * the margins, 0.06 mm wider than A4, which is the same sheet to a fortieth of a millimetre), and as tall as the printable
   * height less half a percent spare (262.08 mm, as measured). It starts at the margin, top and left.
   */
  sheet: {
    x: MARGIN_MM,
    y: MARGIN_MM,
    w: PAPER_WIDTH_MM - 2 * MARGIN_MM,
    h: (PAPER_HEIGHT_MM - 2 * MARGIN_MM) * (1 - SPARE_HEIGHT_SHARE),
  },

  /**
   * The ink border drawn round the whole sheet. The HTML asks for 1.5 dots but the browser lays a border out at a whole
   * dot, so what prints (and what every box inside is positioned from) is 1 dot.
   */
  sheetBorderMm: 0.265,
  /** Air between the sheet's border and what is inside it, all four sides. */
  sheetPaddingMm: 1.588,
  /** The gap between the bands stacked inside a sheet (the strip, the body, the page mark). */
  bandGapMm: 1.058,

  /** The ink, in the print's own (Daylight) colours: every theme prints the same ink on white paper (P-05). */
  palette: {
    /** Titles, figures, borders and rules. */
    ink: "#1f2a3b",
    /** Secondary words and numbers (labels, notes, the page mark). */
    inkMuted: "#566171",
    /** The faint rule under a table row. */
    ruleFaint: "#897c58",
    /** The paper. */
    paper: "#ffffff",
    /**
     * The faint grey a field's prompt is printed in when nothing has been typed (`Name this board`): the muted ink at 60% on
     * white, which is what today's sheet prints (its `placeholder:text-surf-ink-muted/60`).
     */
    placeholder: "#9aa0aa",
  },

  /**
   * Type sizes, in points, on page 2 (the shaper's reference). Page 2 has few, big elements so its type is larger than
   * page 1's. Each one is the size today's sheet prints at the computer's print width.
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
    /** Where the baseline of the name, the figures and the logo falls below the top of that line. */
    baselineFromTopMm: 4.498,
    /** Air between the line and the rule under it. */
    padBottomMm: 1.058,
    /** The rule under the strip (laid out at a whole dot, like the sheet's border). */
    ruleMm: 0.265,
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
    baselineFromTopMm: 3.704,
  },

  /**
   * The body of page 2, under the strip: the `Shaping Data` spine at the left, and beside it a column of four boxes
   * (PLANING and Rail Bands side by side, then Fin Placement, then Shaper Use Only).
   */
  page2: {
    /** The shaded spine down the left edge: its width, its outline and the rounding of its corners. */
    spine: {
      widthMm: 6.35,
      borderMm: 0.265,
      radiusMm: 0.794,
      /**
       * Where the spine label's baseline stands, measured from the spine's left edge: the label reads bottom to top, and the
       * browser sets its letters this far in.
       */
      labelBaselineFromLeftMm: 4.38,
    },
    /** The gap between the spine and the column, and between the column's boxes. */
    gapMm: 1.058,
    /** A box's outline and the rounding of its corners (a box is a hairline-boxed panel with a caption). */
    box: { borderMm: 0.265, radiusMm: 0.794 },
    /** A box's caption row: the air at its sides and above and below the caption, and its height with and without a right-hand note. */
    caption: {
      padXMm: 1.588,
      /** The row's height from the box's inner edge to the rule under it (the rule included), with a note at the right. */
      rowWithNoteMm: 6.09,
      /** The same row with no note, which is a touch shorter. */
      rowAloneMm: 5.54,
      /** Where the caption's baseline falls below the box's top edge, with a note beside it. */
      baselineWithNoteMm: 4.235,
      /** Where the caption's baseline falls below the box's top edge, alone in its row. */
      baselineAloneMm: 3.97,
      /** The rule under the caption row. */
      ruleMm: 0.265,
      /** The least gap between a caption and the right-hand note beside it; a note that would crowd closer is cut with an ellipsis. */
      noteGapMm: 2.117,
    },
    /** How the column shares its height: Rail Bands' row takes 1.6 shares and Fin Placement 1; Shaper Use Only keeps its natural height. */
    columnGrow: { railRow: 1.6, finPlacement: 1 },
    /** PLANING's share of the column's width; Rail Bands takes the rest. */
    planingWidthShare: 0.28,
    /** The Shaper Use Only box: three ruled fields in its body, each this tall, with this air round and between them. */
    shaperUse: {
      bodyPadMm: 2.117,
      fieldHeightMm: 6.52,
      fieldGapMm: 2.117,
      fieldCount: 3,
      /** The air between a field's label and what follows it (the value's line, or the `$`). */
      labelGapMm: 1.058,
      /** Where the label and the value stand: this far below the top of the field's own line. */
      baselineFromFieldTopMm: 4.498,
      /** The air between Board # and Price, side by side on the last line. */
      pairGapMm: 6.35,
      /** The rule the shop writes on, under the value. */
      ruleMm: 0.265,
    },

    /**
     * The PLANING table (how much foam comes off, and how many planer passes): a small Deck / Bottom table at the left of the
     * rail row, with a footnote under it. All figures are read off today's print.
     */
    planing: {
      /** Air at the left and right of the table inside its box. */
      padXMm: 1.058,
      /** Air between the caption row's rule and the table's header. */
      padTopMm: 2.117,
      /** Air under the last line, above the box's bottom edge. */
      padBottomMm: 2.117,
      /** The air at the left of each number column (it sets how far `Deck` sits from the label column). */
      columnPadMm: 1.587,
      /** The header row (`Deck`, `Bottom`): its height with its rule, where its words stand, and the rule's weight under it. */
      headerHeightMm: 6.86,
      headerBaselineMm: 3.97,
      headerRuleMm: 0.53,
      /** The first row (Foam Off) is taller than the rest, which gives it its breathing room under the header. */
      firstRowHeightMm: 6.75,
      firstRowBaselineMm: 5.02,
      /** The other row: its height, where its words stand, and the faint rule at its foot. */
      rowHeightMm: 5.56,
      rowBaselineMm: 3.84,
      rowRuleMm: 0.265,
      /** The air between the table and the footnote under it. */
      footnoteGapMm: 1.2,
      /** The footnote's line spacing, and where a line's words stand below the top of the line. */
      noteLineMm: 4.245,
      noteBaselineMm: 3.17,
      /** The air between the footnote and the thinning line under it. */
      thinningGapMm: 1.058,
    },

    /**
     * The Rail Bands table (one column of numbers each for Nose, Center and Tail), beside PLANING. Its label column takes
     * 1.75 shares to each number column's 1.
     */
    railTable: {
      /** Air round the table inside its box. */
      padMm: 2.117,
      /** The header row (`Nose`, `Center`, `Tail`): its height with its rule, where its words stand, the rule's weight. */
      headerHeightMm: 7.12,
      headerBaselineMm: 3.97,
      headerRuleMm: 0.53,
      /** The air between the header and the first group. */
      headerGapMm: 1.058,
      /** The air between the columns, and the label column's share against 1 for each number column. */
      columnGapMm: 2.117,
      labelShare: 1.75,
      /** A group's heading (`RAIL SIDE`): its height and where its capitals stand, and the air under it. */
      groupHeadingMm: 5.53,
      groupHeadingBaselineMm: 3.97,
      groupHeadingGapMm: 0.529,
      /** A row: its pitch, where its words stand below its top, and the faint rule at its foot. */
      rowMm: 5.564,
      rowBaselineMm: 3.705,
      rowRuleMm: 0.265,
      /** The air between one group and the next. */
      groupGapMm: 1.587,
    },

    /**
     * The Fin Placement panel: one column per fin section (at most three), each with its heading, its groups and rows, then
     * the notes under everything.
     */
    finTable: {
      /** Air round the panel's content inside its box. */
      padMm: 2.117,
      /** The air between the columns. */
      columnGapMm: 6.35,
      /** The most columns across; a fourth fin section would be too narrow for its numbers. */
      maxColumns: 3,
      /** The air under a section, which a taller neighbour's height counts (it is a margin below every section but the last). */
      sectionGapBelowMm: 2.117,
      /** A section's heading (`FRONT FINS`): its height with the ink rule under it, where its capitals stand, the rule's weight. */
      sectionHeadingMm: 5.8,
      sectionHeadingBaselineMm: 3.97,
      sectionRuleMm: 0.265,
      /** The air between that rule and the first group. */
      sectionHeadingGapMm: 0.529,
      /** A group's heading (`TRAILING EDGE`): its height and where its capitals stand. */
      groupHeadingMm: 5.094,
      groupHeadingBaselineMm: 3.7,
      /** A row: its pitch, where its words stand below its top, and the faint rule at its foot. */
      rowMm: 4.509,
      rowBaselineMm: 3.17,
      rowRuleMm: 0.265,
      /** The air between one group and the next. */
      groupGapMm: 1.058,
      /** The least air between a row's label and its number: a label too long for the room is cut with an ellipsis. */
      labelGapMm: 1.058,
      /** The notes under the columns: the air above them, the faint rule over them and its weight, the air under the rule. */
      notesGapAboveMm: 1.058,
      notesRuleMm: 0.265,
      notesPadTopMm: 1.058,
      /** A note's line spacing and where a line's words stand below the top of the line. */
      noteLineMm: 5.094,
      noteBaselineMm: 3.7,
    },
  },
} as const;

export type OrderFormLayout = typeof ORDER_FORM_LAYOUT;

/** The site address on every page mark: a link in the PDF and on screen. */
export const SITE_ADDRESS = { text: "www.ShaperAssistant.com", href: "https://www.ShaperAssistant.com" } as const;
