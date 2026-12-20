/**
 * The review report the generator leaves for the founder (Phase 22, D-14), committed as
 * `db/seed/blanks/shape3d-review.md`: every decision the generator made about the makers' Shape3D
 * files, and every printed station where a file and the printed catalogue disagree by more than a
 * quarter inch, so he can raise it with the maker. The file still wins (D-05).
 *
 * The report is built from figures and the catalogue's own names only — the maker, the blank's name as
 * the catalogue spells it, a plug rocker's allow-listed name — never a file's name and never any text
 * from inside a file (D-02, D-17).
 *
 * Pure: no file system, no React, browser or database import.
 */
import { formatInchesFraction, formatSignedInchesFraction, mm } from "@/lib/geometry/units";

/** What one readable file became. */
export interface MatchRow {
  vendor: string;
  name: string;
  /** `Natural`, the plug's name, or a note such as `held` / `duplicate`. */
  became: string;
  /** True when this entry is the blank's default (first in the chooser). */
  isDefault: boolean;
}

export interface NewBlankRow {
  vendor: string;
  name: string;
  link: string | null;
  rockers: string[];
}

export interface SkipRow {
  vendor: string;
  /** The blank the file is of, as the catalogue (or the table) names it. */
  name: string;
  reason: string;
}

export interface HoldRow {
  vendor: string;
  name: string;
  /** What is held: the whole blank, or one entry. */
  what: string;
  reason: string;
}

export interface DuplicateRow {
  vendor: string;
  name: string;
  kept: string;
  dropped: string;
}

export interface PrintedLitresRow {
  vendor: string;
  name: string;
  rocker: string;
  /** The printed litres kept, or null for a new blank with no printed figure. */
  litres: number | null;
}

export interface LengthMoveRow {
  vendor: string;
  name: string;
  printedMm: number;
  fileMm: number;
  /** For a board exactly Extra Length shorter than the printed length: is the blank still long enough? */
  stillLongEnough: boolean;
}

/** A file-backed blank whose file's litres differ from the printed litres by more than 5% (quick 261218-rkt). */
export interface LitresMoveRow {
  vendor: string;
  name: string;
  printedLitres: number;
  fileLitres: number;
}

export interface DisagreementRow {
  vendor: string;
  name: string;
  label: string;
  figure: "rocker" | "thickness" | "width";
  printedMm: number;
  fileMm: number;
}

/** One thing the founder can ask a maker for (the files that are missing, unreadable or unclear). */
export interface AskRow {
  vendor: string;
  name: string;
  /** What to ask for, in a sentence a maker can act on. */
  ask: string;
}

/**
 * One blank the maker-default table names (quick 261218-fe8): the maker's pick and the old rule's pick
 * (D-09 / D-18), each set against the printed rocker stations.
 */
export interface MakerDefaultRow {
  vendor: string;
  name: string;
  /** The plug the maker-default table names for this blank. */
  asked: string;
  /** What leads the chooser: `asked` when its file exists, else the old rule's pick. */
  became: string;
  /** What the old rule (Natural, else the plug closest to the print) would lead with. */
  rulePick: string;
  /** The root-mean-square gap from the old rule's pick to the printed rocker stations, or null with none printed. */
  ruleRmsMm: number | null;
  /** The same for the maker's pick, or null when the blank has no file of it (or none printed). */
  makerRmsMm: number | null;
  /** True when the maker's plug has no file on this blank, so the old rule's pick stands. */
  fellBack: boolean;
  /** Each printed rocker station, the old pick and the maker's pick read there — only where the default changed. */
  stations: { label: string; printedMm: number; ruleMm: number; makerMm: number }[];
}

export interface ReviewReport {
  /** The day the generator ran, `YYYY-MM-DD`. */
  date: string;
  /** The generator's totals line, verbatim. */
  totals: string;
  /** Extra Length the length moves were judged with, in millimetres. */
  extraLengthMm: number;
  /** What to ask each maker for, first on the page: every blank whose file is missing, unreadable, unnamed, without a Natural, or without a volume. */
  asks: AskRow[];
  matches: MatchRow[];
  newBlanks: NewBlankRow[];
  skips: SkipRow[];
  holds: HoldRow[];
  duplicates: DuplicateRow[];
  printedLitresKept: PrintedLitresRow[];
  lengthMoves: LengthMoveRow[];
  /** Every file-backed blank whose file's litres move more than 5% from the print (quick 261218-rkt). */
  litresMoves: LitresMoveRow[];
  disagreements: DisagreementRow[];
  /** The maker-default table's blanks, each set against the print (quick 261218-fe8). */
  makerDefaults: MakerDefaultRow[];
}

/** Millimetres to one decimal, halves away from zero (so -6.35 reads -6.4, as 6.35 reads 6.4). */
function tenths(valueMm: number): string {
  const rounded = (Math.sign(valueMm) * Math.round(Math.abs(valueMm) * 10 + 1e-9)) / 10;
  return (Object.is(rounded, -0) ? 0 : rounded).toFixed(1);
}

/** A figure in inches to the nearest 1/16", with millimetres beside it: `2 3/16" (55.6 mm)`. */
export function figure(valueMm: number): string {
  return `${formatInchesFraction(mm(valueMm), 16)} (${tenths(valueMm)} mm)`;
}

/** A signed difference the same way: `+5/16" (+7.9 mm)`. */
export function signedFigure(valueMm: number): string {
  const text = tenths(valueMm);
  const sign = text !== "0.0" && valueMm > 0 ? "+" : "";
  return `${formatSignedInchesFraction(mm(valueMm), 16)} (${sign}${text} mm)`;
}

/** Litres to two places: `70.73 L`. */
function litres(value: number): string {
  return `${value.toFixed(2)} L`;
}

/** The move from printed to file litres, signed, with its percentage: `+13.17 L (+18.6%)`. */
export function litresMoved(printedLitres: number, fileLitres: number): string {
  const signed = (text: string) => (text.startsWith("-") || /^0\.0+$/.test(text) ? text : `+${text}`);
  const difference = Math.round((fileLitres - printedLitres) * 100) / 100;
  const percent = Math.round(((fileLitres / printedLitres - 1) * 100) * 10) / 10;
  const clean = (n: number) => (Object.is(n, -0) ? 0 : n);
  return `${signed(clean(difference).toFixed(2))} L (${signed(clean(percent).toFixed(1))}%)`;
}

/** A table cell: no pipe or line break can break the table. */
function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
}

function table(headings: string[], rows: string[][]): string {
  if (rows.length === 0) return "None.\n";
  const head = `| ${headings.join(" | ")} |\n| ${headings.map(() => "---").join(" | ")} |\n`;
  return head + rows.map((row) => `| ${row.map(cell).join(" | ")} |`).join("\n") + "\n";
}

function section(title: string, count: number, preface: string, body: string): string {
  return `## ${title} (${count})\n\n${preface}\n\n${body}`;
}

/** The whole report, in markdown, one table per section. */
export function renderReviewReport(report: ReviewReport): string {
  const blank = (row: { vendor: string; name: string }) => `${row.vendor} ${row.name}`;
  const parts: string[] = [];
  parts.push(
    `# The makers' Shape3D files — review, ${report.date}\n\n` +
      "This page is written by `scripts/generate-shape3d-blanks.ts` each time it reads the makers' Shape3D design " +
      "files on the founder's machine; never edit it by hand. For every blank with a file, the file's figures are " +
      "the ones the app now quotes (D-05) — its length, litres, rocker, thickness and width — so where a file and the " +
      "printed catalogue disagree the file wins, and the disagreement is listed here to raise with the maker. " +
      "Everything below is a maker's name, a blank's name as the catalogue spells it, a plug rocker's name from the " +
      "reviewed list, or a figure; nothing on this page was read from inside a file but its curves.\n\n" +
      "The generator's totals:\n\n" +
      "```\n" +
      `${report.totals}\n` +
      "```\n",
  );
  parts.push(
    section(
      "To ask the makers for",
      report.asks.length,
      "Everything a maker could still send, by blank — a design file where the catalogue has none, a Natural " +
        "rocker where only plugs came, an unprotected copy, a name for an unnamed file, a corrected file, a current " +
        "re-save of an older one, or a catalogue page for a blank the print does not list. Each row is one request; " +
        "the sections below carry the detail.",
      table(["Maker", "Blank", "Ask for"], report.asks.map((row) => [row.vendor, row.name, row.ask])),
    ),
  );
  const gapWord = (row: MakerDefaultRow): string => {
    if (row.fellBack) return "no file";
    if (row.became === row.rulePick) return "same rocker";
    if (row.makerRmsMm === null || row.ruleRmsMm === null) return "no printed rocker";
    if (tenths(row.makerRmsMm) === tenths(row.ruleRmsMm)) return "same";
    return row.makerRmsMm < row.ruleRmsMm ? "closer" : "further";
  };
  const gap = (valueMm: number | null) => (valueMm === null ? "—" : figure(valueMm));
  const changed = report.makerDefaults.filter((row) => row.stations.length > 0);
  parts.push(
    section(
      "Maker's defaults",
      report.makerDefaults.length,
      "Arctic Foam told the founder (2026-12-18) that these blanks ship with the rocker their printed catalogue " +
        "draws. Where that rocker's file exists it leads the chooser, and the old rule's pick — the Natural, else the " +
        "plug closest to the print (D-09 / D-18) — stays a choice beside it. Each gap is the root-mean-square " +
        "difference between a rocker and the printed rocker stations, each station read on that rocker's own length " +
        "(a tail station as far from the tail as printed, a nose station as far in from the nose). The last column " +
        "says whether the maker's pick sits closer to the print than the old pick, or further from it.",
      table(
        ["Blank", "Maker's pick", "Gap to the print", "Old rule's pick", "Gap to the print", "Maker's pick sits"],
        report.makerDefaults.map((row) => [
          blank(row),
          row.fellBack
            ? `${row.asked} was asked for; this blank has no file of it, so ${row.rulePick} stays the default (D-09/D-18)`
            : row.became,
          gap(row.makerRmsMm),
          row.rulePick,
          gap(row.ruleRmsMm),
          gapWord(row),
        ]),
      ) +
        (changed.length === 0
          ? ""
          : "\nThe printed rocker stations of each blank whose default changed, with both rockers read there:\n\n" +
            table(
              ["Blank", "Station", "Printed", "Old rule's pick", "Maker's pick"],
              changed.flatMap((row) =>
                row.stations.map((station) => [
                  blank(row),
                  station.label,
                  figure(station.printedMm),
                  figure(station.ruleMm),
                  figure(station.makerMm),
                ]),
              ),
            )),
    ),
  );
  parts.push(
    section(
      "Matches",
      report.matches.length,
      "Every readable file, by the blank it belongs to and what it became: the Natural rocker, a plug rocker under " +
        "its maker's name, or an entry held or dropped (see the sections below). The default is the entry first in " +
        "the chooser.",
      table(
        ["Blank", "Became", "Default"],
        report.matches.map((row) => [blank(row), row.became, row.isDefault ? "yes" : ""]),
      ),
    ),
  );
  parts.push(
    section(
      "New blanks",
      report.newBlanks.length,
      "Files whose blank the printed catalogue does not list (D-13). Each ships as a full blank with no catalogue " +
        "page; its store link is the maker's page for the model once the founder gives one.",
      table(
        ["Blank", "Rockers", "Store link"],
        report.newBlanks.map((row) => [blank(row), row.rockers.join(", "), row.link ?? "none yet — founder"]),
      ),
    ),
  );
  parts.push(
    section(
      "Skipped",
      report.skips.length,
      "Files not read (D-04, D-14): older files the maker marked OLD, protected files whose curves cannot be read, " +
        "and older revisions of a file the maker has since re-issued (the newest revision is read instead). " +
        "A catalogue blank with no other file keeps its printed stations.",
      table(["Blank", "Why"], report.skips.map((row) => [blank(row), row.reason])),
    ),
  );
  parts.push(
    section(
      "Held",
      report.holds.length,
      "Files read but not shipped, each for a reason only the founder can settle.",
      table(["Blank", "What", "Why"], report.holds.map((row) => [blank(row), row.what, row.reason])),
    ),
  );
  parts.push(
    section(
      "Duplicates",
      report.duplicates.length,
      "Two files with the same curves (every knot within 0.01 mm): one ships — the Natural-named one, else the first " +
        "A–Z — and the other is listed here.",
      table(["Blank", "Shipped", "Same curves as"], report.duplicates.map((row) => [blank(row), row.kept, row.dropped])),
    ),
  );
  parts.push(
    section(
      "Printed litres kept",
      report.printedLitresKept.length,
      "Older (version 8) files state no volume, so these keep the printed catalogue's litres (D-06).",
      table(
        ["Blank", "Rocker", "Litres"],
        report.printedLitresKept.map((row) => [blank(row), row.rocker, row.litres === null ? "none printed" : row.litres.toFixed(2)]),
      ),
    ),
  );
  parts.push(
    section(
      "Length moves",
      report.lengthMoves.length,
      `Every file-backed blank whose file length differs from the printed length (D-06: the file's plan length ` +
        `wins). "Still long enough" answers, with Extra Length at ${figure(report.extraLengthMm)}, whether a board ` +
        "exactly Extra Length shorter than the PRINTED length still fits the blank at its file length — a no is a " +
        "blank that leaves the list for that board.",
      table(
        ["Blank", "Printed", "File", "Moved", "Still long enough"],
        report.lengthMoves.map((row) => [
          blank(row),
          figure(row.printedMm),
          figure(row.fileMm),
          signedFigure(row.fileMm - row.printedMm),
          row.stillLongEnough ? "yes" : "no",
        ]),
      ),
    ),
  );
  parts.push(
    section(
      "Litres moves",
      report.litresMoves.length,
      "Every file-backed blank whose litres from its file (D-06: Shape3D's own volume) differ from the printed " +
        "litres by more than 5%. The file's litres are the ones the app now shows.",
      table(
        ["Blank", "Printed", "File", "Moved"],
        report.litresMoves.map((row) => [
          blank(row),
          litres(row.printedLitres),
          litres(row.fileLitres),
          litresMoved(row.printedLitres, row.fileLitres),
        ]),
      ),
    ),
  );
  parts.push(
    section(
      "Disagreements over a quarter inch",
      report.disagreements.length,
      "Every printed station of a matched blank where the file's default rocker and the printed catalogue differ by " +
        "more than 1/4\" in rocker, thickness or width. A tail station (T…) is read on the file as far from the tail as " +
        "printed, a nose station (N…) as far in from the nose as printed, and the centre at the middle of the file's " +
        "length. The file's figure is the one the app now shows.",
      table(
        ["Blank", "Station", "Figure", "Printed", "File", "Difference"],
        report.disagreements.map((row) => [
          blank(row),
          row.label,
          row.figure,
          figure(row.printedMm),
          figure(row.fileMm),
          signedFigure(row.fileMm - row.printedMm),
        ]),
      ),
    ),
  );
  return parts.join("\n");
}
