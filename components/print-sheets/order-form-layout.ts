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
import { inchesToMm } from "@/lib/geometry/units";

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

/** One screen dot (a CSS pixel, 1/96 inch) in millimetres: the unit today's browser print lays its hairlines and gaps out in. */
export const DOT_MM = inchesToMm(1 / 96);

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
    /** The ink the rail plot's first band (the accent hue) prints in: the Daylight accent ink. */
    accentInk: "#48605c",
    /** The board's own colour, which the full-sized rail's finished shape is filled with: the Daylight board fill. */
    boardFill: "#d9f2ed",
    /** The rail plot's grid (12% of the muted ink on white), its reference and apex lines (30%) and its stringer (36%), as solid colours. */
    plotGrid: "#ebecee",
    plotReference: "#ccd0d4",
    plotStringer: "#c2c6cc",
    /**
     * The construction lines on the rocker strip and the two outline drawings (the stringer, the station lines, the widepoint
     * line, the leaders and the dashed baseline): the muted ink at 65% on white, the strength today's print raises them to so a
     * home printer does not drop them. The widepoint line prints in the same ink as the stations (today's sheet sets it so).
     */
    stationLine: "#9198a3",
    /** The pencil lines on the Bottom Contours top view (a concave's edge, a double's flat, a channel wall): the muted ink at 78% on white. */
    pencilLine: "#7b8490",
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

  /**
   * Page 1 — the order form: the logo block and rider fields across the top, the `Surfboard Shape and Design` body (the
   * dimensions row, then the rail section plots beside the rocker strip and the colour-design panel) and the `Glassing` band
   * across the foot. Every figure is what today's sheet prints at the computer's print width (read off the measuring pass);
   * where a figure is worked out rather than read, its note says how.
   */
  page1: {
    /**
     * Type sizes in points. Page 1 is dense, so its type is smaller than page 2's. The dimensions row's value steps down
     * through three sizes when a value is too long for its cell (`dimensionValueFitStep`): the base size, then one and two
     * steps smaller — the three sizes today's three classes print at.
     */
    type: {
      /** Captions: a box's title, a field's label, the spine labels, the small capitals over a plot. Extrabold, tracked wide. */
      captionPt: 9,
      /** The small notes: a box's right-hand note, the Fin System note, the page mark. */
      microPt: 9,
      /** Written-in and printed values: a ticked option's name. Bold capitals. */
      valuePt: 9.9,
      /** The dimensions row's values, by step: the base size, one step down, two steps down. Extrabold. */
      dimPt: [12.65, 10.75, 9],
      /** The axis numbers on a rail plot (the same 11-dot size every callout in the app is pinned to). Regular. */
      axisPt: 8.25,
    },

    /** How the bands share the sheet: each as a share of the height of what it sits in (the body band takes what is left). */
    share: {
      /** The header band (logo block and rider fields) takes this share of the sheet's inner height. */
      header: 0.12,
      /** The Glassing band takes this share of the sheet's inner height. */
      glassing: 0.11,
      /** The dimensions row takes this share of the body band's height. */
      dims: 0.074,
      /** The left column (the logo block, Rail Sections, Laminating) is this share of the width the body column has. */
      leftColumn: 0.32,
      /** The Rocker strip takes this share of the right column's height; Color Design & Logos has the rest. */
      rocker: 0.18,
    },

    /** The shaded spines (`Rider Info`, `Surfboard Shape and Design`, `Glassing`): width, outline, rounding, and where the label's baseline stands from the left edge (its line is centred in the spine; worked from Inter's rounded ascent and descent). */
    spine: { widthMm: 6.35, borderMm: 0.265, radiusMm: 0.794, labelBaselineFromLeftMm: 4.235 },

    /** A box's outline and the rounding of its corners. */
    box: { borderMm: 0.265, radiusMm: 0.794 },

    /** A box's caption row. The same parts as page 2's, in page 1's smaller type. */
    caption: {
      /** Air at the left and right of the caption. */
      padXMm: 1.588,
      /** The row's height (rule included) with a right-hand note beside the caption, and with the caption alone. */
      rowWithNoteMm: 5.82,
      rowAloneMm: 5.03,
      /** Where the caption's baseline falls below the box's top edge, with a note and alone. */
      baselineWithNoteMm: 4.234,
      baselineAloneMm: 3.704,
      /** The rule under the caption row. */
      ruleMm: 0.265,
      /** The least gap between a caption and its note; a note that would crowd closer is cut with an ellipsis. */
      noteGapMm: 2.117,
    },

    /** The page mark at the foot of page 1: the air above its line, its height and where its baseline falls below its top. */
    pageMark: { padTopMm: 0.529, rowHeightMm: 4.762, baselineFromTopMm: 3.44 },

    /** The header band: the logo block at the left, the `Rider Info` spine, then the write-in fields. */
    header: {
      /** The air between the logo block's border and the logo at the left and right. */
      logoPadXMm: 3.175,
      /** A write-in field (`Name:` and a ruled line): its height, where its words stand below its top, and the rule's weight. */
      fieldHeightMm: 5.5,
      fieldBaselineMm: 3.704,
      fieldRuleMm: 0.265,
      /** The air between a field's label and its ruled line. */
      fieldLabelGapMm: 1.058,
      /** The air between Height and Weight on the last line. */
      pairGapMm: 3.175,
      /** How many lines of fields stack (Name, Ph #, then Height and Weight side by side); the band spreads them evenly. */
      lineCount: 3,
    },

    /**
     * A premium shaper's own brand inside the logo box (Phase 19), drawn in place of the wordmark on a branded sheet: their
     * logo and up to five lines (name, phone, two address lines, contact). Every figure is a whole number of the sheet's
     * dots (0.529 mm = 2 dots, 6.35 mm = 24 dots).
     */
    brand: {
      /**
       * Air between the logo box's border and the brand block, all four sides: 2 dots, the least that keeps the ink off
       * the border (8 dots until the founder, 2026-12-08, fast 229: "Reduce margins to a minimum near the text to make the
       * most space").
       */
      padMm: 0.529,
      /**
       * The company or shaper name, in bold, and the other four lines, in regular: every line starts at 11 pt (the founder,
       * 2026-12-08, fast 229: "make the starting size 11pt"; 9 pt, the Rider Info labels' size, from fast 226 that morning)
       * and the whole block shrinks by one factor to whatever fits — however many lines and characters are typed, never
       * cut: "The user can choose to use less characters to get a larger font."
       */
      namePt: 11,
      linePt: 11,
      /** A line's pitch (its baseline to the next line's baseline) as a multiple of its own type size. */
      leading: 1.2,
      /** Logo on Top: the gap between the logo and the first line (2 dots; 6 until fast 229). */
      topGapMm: 0.529,
      /**
       * Logo on Top: the least height the logo keeps (24 dots) — the lines shrink before they would push the logo below it,
       * so a five-line brand still shows its picture.
       */
      topLogoMinHeightMm: 6.35,
      /** Logo at Left: the widest the logo may print. */
      leftLogoMaxWidthMm: 22,
      /** Logo at Left: the gap between the logo's right edge and the lines (2 dots; 8 until fast 229). */
      leftGapMm: 0.529,
    },

    /** The dimensions row: a rounded ink box of seven cells divided by ink rules, each a caption over its value. */
    dims: {
      /** The air at a cell's left and right, and above and below its two lines. */
      cellPadXMm: 2.117,
      cellPadYMm: 1.587,
      /** The caption's line height (it is set tight) and where its baseline stands below that line's top. */
      captionLineMm: 3.175,
      captionBaselineMm: 2.646,
      /** The air between the caption and the value under it. */
      captionGapMm: 0.794,
      /** The value's line height as a multiple of its type size. */
      valueLineHeight: 1.15,
      /** The rule between two cells. */
      dividerMm: 0.265,
    },

    /** The Rail Sections box: the three plots stacked, each under a small title. */
    railSections: {
      /** Air between the box's body edge and the plots, and between one plot's slot and the next. */
      padMm: 1.058,
      gapMm: 1.058,
      /** A plot's title line (`NOSE`): its height and where its baseline stands below the line's top. */
      titleLineMm: 4.762,
      titleBaselineMm: 3.44,
    },

    /** The Rocker box: the air round the drawing inside it. */
    rocker: { padXMm: 1.587, padYMm: 1.058 },

    /**
     * The rocker strip's drawing: the board's side profile and nine readings, laid out in the ROCKER screen's own units
     * (`rocker-view-frame.ts` sets the type size, the leaders, the baseline and the tick) and scaled to fit the box. What is
     * set here is what the viewer draws inline: how heavy the profile's own line is and how heavy a reading's tick, in those
     * same units, and how bold a reading is set. Because they are units they grow and shrink with the fit, as on screen.
     */
    rockerStrip: {
      /** The profile's outline: this many units wide. */
      profileStrokeUnits: 2,
      /** A reading's small 45-degree tick on the curve: this many units wide. */
      tickStrokeUnits: 1.1,
      /** A reading's weight (bold). */
      readingWeight: 700,
    },

    /**
     * The two outline drawings of the board from above (Deck and Bottom), in the TEMPLATE screen's own units
     * (`outline-frame.ts` sets the frame and the scale) fitted to each half's box. What is set here is what the viewer draws
     * inline or reads from its dash tokens: the board's line, every faint line, their dashes (long-short for the stringer and
     * the mid-length centreline, short for the 12" stations, dotted for the widepoint), and the fin marks — a line each,
     * with a dot at both ends. All in the viewer's units, so they scale with the fit.
     */
    outlines: {
      /** The board's outline: this many units wide. */
      boardStrokeUnits: 2,
      /** Every faint line (the stringer, the stations, the widepoint line): this many units wide. */
      hairUnits: 1,
      /** The stringer and mid-length centreline's long-short dash, the 12" stations' dash and the widepoint line's dots, as `[dash, gap, ...]` units. */
      stringerDashUnits: [16, 4, 4, 4],
      stationDashUnits: [5, 4],
      widepointDashUnits: [2, 3],
      /** A fin mark's line width, and the radius of the dot at each of its ends. */
      finStrokeUnits: 2,
      finDotRadiusUnits: 3.5,
    },

    /** The Color Design & Logos box: two outline drawings side by side, each captioned beneath (`drawings/outline-plan.ts` draws them). */
    colorDesign: {
      /** Air between the box's body edge and the two halves. */
      padMm: 1.587,
      /** The air between the two halves. */
      halfGapMm: 3.175,
      /** The caption under a half: the air above it, its line height and where its baseline stands below that line's top. */
      captionPadTopMm: 0.529,
      captionLineMm: 4.762,
      captionBaselineMm: 3.44,
    },

    /** The Glassing band's boxes: Laminating (two write-in lines), Fin System, Leash and Finish (two ticked options each). */
    glassing: {
      /** The air inside a box's body, and between the lines of its content. */
      bodyPadMm: 2.117,
      lineGapMm: 2.117,
      /** A ticked option: the little ink square's size and outline, the air between it and its name, the name's line height and baseline. */
      tick: { squareMm: 3.6, squareBorderMm: 0.265, squareGapMm: 1.588, lineMm: 5.24, baselineMm: 3.704 },
      /**
       * The Fin System box: where the drop-down used to be there is an empty ruled line to write the box system on (the
       * founder's ruling, D-04) and nothing else: the muted "which fin setup the FINS screen chose" note was dropped at LOOK B
       * (2026-12-03). The ruled row's height and the rule's weight.
       */
      finSystem: { ruledRowMm: 5.5, ruleMm: 0.265 },
    },

    /**
     * A rail section plot, at the size today's sheet draws it. The drawing is laid out in its own view-box units (the viewer's
     * own, from `rail-plot-frame.ts`) and scaled into its box; what is measured here is what does not scale with it.
     */
    railPlot: {
      /** One hairline: the grid, the reference lines, the apex line, the stringer and every tick are one screen dot wide. */
      hairMm: DOT_MM,
      /** A band's line is two dots wide. */
      bandMm: 2 * DOT_MM,
      /** The finished rail's ink line (the full-sized rail's Finished Rail switch) is three dots wide. */
      finishedMm: 3 * DOT_MM,
      /** The dot on a mark, as a radius in the plot's own view-box units. */
      dotRadiusUnits: 2.75,
      /** The dashes, in dots: the two reference lines, the apex line, and the stringer's long-short pattern. */
      refDashDots: [3, 3],
      apexDashDots: [2, 3],
      stringerDashDots: [16, 4, 4, 4],
      /** A tick's half length, and how far below the axis an x-axis number's baseline stands, in view-box units. */
      tickHalfUnits: 4,
      xLabelDropUnits: 16,
      /** A y-axis number's baseline sits this far below its line; one standing outside the plot ends this far left of it. */
      yLabelDropUnits: 3,
      yLabelGapUnits: 8,
      /** The clear paper behind a number read inside the plot, standing in for the soft white glow today's screen gives it: the air round the number. */
      haloMm: 1.5 * DOT_MM,
      /**
       * The mark names on the Rail Band Instructions page's example rail, as the RAILS viewer draws them: letter-spacing as a share
       * of the type size; the gap between a mark and the start of its name, and the leader line's start and end gaps, in view-box
       * units; the width of a drafting tick, in view-box units; and how far a name's baseline stands under the height it is
       * centred on, as a share of the type size.
       */
      callout: {
        trackingEm: 0.02,
        textGapUnits: 4,
        leaderStartGapUnits: 2,
        leaderEndGapUnits: 7,
        tickStrokeUnits: 1.1,
        baselineBelowMiddleEm: 0.27,
      },
    },
  },

  /**
   * RAILS' View Full Sized printout: one landscape page holding one section's rail at true size (one inch of the board is one inch
   * on the paper). The page is as wide as the shorter of Letter's and A4's long sides and as tall as the shorter of their short
   * sides, so it prints at 100% on either paper; the printed rail is never shrunk to fit, so whatever does not fit is a fault to
   * report, never to scale away. The figures are what the dialog prints today (its heading, the line with the scale check, the plot,
   * the key under it), each written as the screen dots today's browser lays them out in.
   */
  railFullSize: {
    /** The paper turned sideways: the shorter long side across, the shorter short side down. */
    paper: { widthMm: PAPER_HEIGHT_MM, heightMm: PAPER_WIDTH_MM },
    /** Blank paper left round the content on all four sides (today's 8 mm print margin). */
    marginMm: MARGIN_MM,
    /** The heading (`Nose Rail — Actual Size`): its type size and weight, and its line's height as a multiple of the type (a line as tall as the type). */
    heading: { sizePt: 12, weight: 500, lineHeight: 1 },
    /** The air between the heading and the line with the scale check under it. */
    headingGapMm: 16 * DOT_MM,
    /** The sentence at the left of that line: its type size, its line height as a multiple of the type, and the widest it runs before it wraps (448 dots). */
    caveat: { sizePt: 10.5, lineHeight: 20 / 14, maxWidthMm: 448 * DOT_MM },
    /**
     * The check bar at the right of that line: an ink bar exactly two inches long (its length is `inchesToMm(2)`, never a figure
     * here), this tall, with its ends rounded this much, and its caption under it: the air between, the caption's type size and its line.
     */
    checkBar: { heightMm: 6 * DOT_MM, radiusMm: 3 * DOT_MM, captionGapMm: 4 * DOT_MM, captionPt: 9, captionLineHeight: 16 / 12 },
    /** Under that line: the air before the faint rule that closes it, and the rule's weight (a dot). */
    rowPadBottomMm: 12 * DOT_MM,
    rowRuleMm: DOT_MM,
    /** The air between that rule and the plot (the panel's gap and the plot's own padding), and between the plot and its key. */
    plotGapAboveMm: 28 * DOT_MM,
    keyGapAboveMm: 12 * DOT_MM,
    /**
     * The key under the plot: names in this type size on this line height (a multiple of the type), each with its swatch — a round dot,
     * or for the finished rail a short heavy line — then the air between a swatch and its name, between one entry and the next
     * along a line, and between lines.
     */
    key: {
      sizePt: 7.5,
      lineHeight: 1.5,
      dotMm: 9 * DOT_MM,
      lineSwatchMm: { w: 14 * DOT_MM, h: 3 * DOT_MM },
      swatchGapMm: 6 * DOT_MM,
      entryGapMm: 24 * DOT_MM,
      lineGapMm: 8 * DOT_MM,
    },
    /**
     * The Shaper Assistant mark at the page's foot, under the rail and its key (quick 261209-keo; the founder, 2026-12-09: "Under
     * the rail", and on a rail too thick to leave room, "Shrink to fit"): the least air kept between the key (or the plot) and
     * the block at its design size, about 4.2 mm. It shrinks with the block to the size the mark prints at (`markPrintScale`,
     * the Overview corner's size since the founder's second look — about 2.3 mm free), and again with it on a thick rail.
     */
    mark: { minGapAboveMm: 16 * DOT_MM },
  },

  /**
   * The Rail Band Instructions page (the last sheet, when "Include Rail Band Instructions in Print" is ticked): a heading and a
   * line under it, then one column holding the Flat example rail above the plan and side reference figure. It has no
   * identification strip; its page mark is page 2's. The figures are what today's sheet prints (`261202-v6c-MEASUREMENTS.md`,
   * "The Rail Band Instructions page"), each written as the screen dots today's browser lays them out in.
   */
  instructionsPage: {
    /** The heading: extrabold tracked capitals, on a line this tall with its baseline this far below the line's top. */
    heading: { sizePt: 13.5, lineMm: 28 * DOT_MM, baselineMm: 20 * DOT_MM },
    /** The line under the heading (`Example rail with mark definitions` left, the example's thickness right): its air above, height and baseline. */
    subline: { sizePt: 10.5, gapAboveMm: 4 * DOT_MM, lineMm: 20 * DOT_MM, baselineMm: 15 * DOT_MM },
    /** The gap between the heading block and the column of drawings, and between the example rail and the figure under it. */
    gapMm: 12 * DOT_MM,
    /**
     * The plan and side reference figure's card: it takes at most the smaller of its own natural height (the prototype's drawing,
     * 472 dots tall, in a card with a dot of border and 14 dots of padding all round) and `maxColumnShare` of the column the two
     * drawings share. The example rail keeps the rest (quick 260910-kz2: the two drawings shrink together on a small page, never
     * one of them to nothing).
     */
    figure: {
      cardBorderMm: DOT_MM,
      cardPaddingMm: 14 * DOT_MM,
      cardRadiusMm: 10 * DOT_MM,
      drawingHeightMm: 472 * DOT_MM,
      maxColumnShare: 0.85,
      /** The station labels and the taper note: their type is 3.2% of the drawing's width, held between these two sizes; a label's line is 1.5 times its type. */
      labelFontMm: { min: 9 * DOT_MM, max: 20 * DOT_MM },
      labelLineHeight: 1.5,
      /** The key beside the drawing: its round swatch's width, and the gap between a swatch and its line's name. */
      keySwatchMm: 9 * DOT_MM,
      keySwatchGapMm: 6 * DOT_MM,
    },
  },

  /**
   * The Bottom Contours pages (one to three loose sheets for a board whose bottom has a cut): the strip and page mark are page
   * 1's smaller type, boxes and captions are page 1's too (`page1.box`, `page1.caption`, `page1.type`), and what is new is set here.
   * The figures are what today's sheet prints (`261202-v6c-MEASUREMENTS.md`, "Bottom Contours").
   */
  bottomPages: {
    /** The strip across the top of each sheet: smaller type than page 2's (so a shorter line), the same logo and rule. */
    strip: {
      /** The height of the line the name and figures sit on, where their baseline stands below its top, and their type size. */
      rowHeightMm: 5.277,
      baselineFromTopMm: 3.744,
      valuePt: 9.9,
    },
    /** The air between a box's caption row and its content (above and below), and at its left and right. */
    bodyPadXMm: 1.587,
    bodyPadYMm: 1.058,
    /** The gap between the parts stacked down a sheet (the picture, the sections, the tables, the notes), and between two sections side by side. */
    gapMm: 1.058,
    /** The tables' type: a heading word (extrabold) and a row's words, in points. */
    type: { headPt: 9, rowPt: 9.35 },
    /** One line of small running text (9 pt on a tight line): its height and where its baseline stands below the line's top. */
    microLine: { heightMm: 3.969, baselineMm: 3.175 },
    /** The air above the line of stations under a section's picture. */
    stationsGapMm: 0.529,
    /** The air between two How to shape notes, or two table notes. */
    noteGapMm: 0.794,
    /** The tables' notes under a table: the air at their left and right, and above the first one. */
    tableNotes: { padXMm: 0.529, padTopMm: 0.529 },
    /**
     * Two tables side by side share the page's width by these shares: the depths table takes `depths`, the marks table one share
     * per layout-mark column and `marksExtra` more (today's flex ratios: 5.5 to columns + 1.5).
     */
    tablesBeside: { depths: 5.5, marksExtra: 1.5 },

    /**
     * A table, as today's HTML table sets it: columns as wide as their words ask, the spare shared out by their widths; a
     * heading wraps at its spaces when its column is narrow. Rows are 4.92 mm (4.39 mm with their dot of padding taken off, on the
     * tables' own sheet when its notes need the room); the first row is a hair taller where the heading's rule meets it.
     */
    table: {
      /** The air at the left of a number column and at the right of the station column. */
      cellPadMm: 1.587,
      /** A heading row: one line tall, each further wrapped line adds a line, and side by side every heading is held two lines tall. */
      headOneLineMm: 4.762,
      headLineStepMm: 3.969,
      headBesideMm: 8.73,
      /** A heading's last line stands this far above the heading row's foot. */
      headBaselineAboveFootMm: 1.587,
      /** The rule under the heading row. */
      headRuleMm: 0.529,
      /** A row: its height, the tight height, the extra the first row takes, and where its words stand below its top (tight, and first row's extra, move with it). */
      rowMm: 4.921,
      rowTightMm: 4.392,
      firstRowExtraMm: 0.132,
      rowBaselineMm: 3.572,
      rowTightBaselineMm: 3.307,
      /** The faint rule under every row. */
      rowRuleMm: 0.265,
    },

    /**
     * The bottom from above, in the picture's own dots (660 across; one dot is 0.283 mm on paper). Every width is a share of a dot,
     * so it scales with the picture. The labels' sizes are today's (a name 10 dots, a value 11.5).
     */
    topView: {
      labelDots: 10,
      valueDots: 11.5,
      labelTrackingEm: 0.12,
      /** The shade's strength per 1/32" level, each level a wash over the last. */
      shadeOpacity: 0.04,
      /** The board's outline, every faint line and pencil line, and the fins: widths in dots. */
      boardStrokeDots: 1.1,
      hairDots: 1,
      finStrokeDots: 2.5,
      /** Dashes in dots: the stringer's long-short, the 12" front-fin line's, the widepoint's and a trough's dots. */
      stringerDashDots: [16, 4, 4, 4],
      stationDashDots: [5, 4],
      widepointDashDots: [2, 3],
      troughDashDots: [1, 3],
      /** A tick above the board runs this far past the board's edge and the label rail. */
      upperTickOverDots: 3,
      /** A cut's row: where its name's baseline stands below the row's top, the ruled span's height, the ticks' top and foot, and the labels' baseline. */
      rowNameBaselineDots: 8,
      rowRuleDots: 5,
      rowTickTopDots: 1,
      rowTickFootDots: 9,
      rowLabelBaselineDots: 19,
    },

    /** A cross-section, in the picture's own dots (650 across for one cut alone, 322 for two side by side). */
    section: {
      labelDots: 10,
      valueDots: 11.5,
      labelTrackingEm: 0.12,
      /** Where `HEIGHT ×4` and `PLANED BOTTOM` stand (baselines, in dots from the picture's top and from the straightedge). */
      heightBaselineDots: 8,
      plannedBottomBelowDots: 13,
      /** The slab's outline, the break line's white wash and its ink line, the hairlines (stringer, extension lines, straightedge): widths in dots. */
      pieceStrokeDots: 1.1,
      breakWashDots: 7,
      breakInkDots: 1,
      hairDots: 1,
      /** A gauge's dimension line: the width of the line, the half length and width of its 45-degree tick. */
      dimensionDots: 1,
      tickHalfDots: 4,
      tickStrokeDots: 1.1,
      /** The stringer's long-short dash and the straightedge's short dash, in dots. */
      stringerDashDots: [16, 4, 4, 4],
      straightedgeDashDots: [5, 4],
    },
  },
} as const;

export type OrderFormLayout = typeof ORDER_FORM_LAYOUT;

/** The site address on every page mark: a link in the PDF and on screen. */
export const SITE_ADDRESS = { text: "www.ShaperAssistant.com", href: "https://www.ShaperAssistant.com" } as const;
