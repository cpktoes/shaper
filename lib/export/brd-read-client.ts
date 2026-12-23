/**
 * Reading a board file's text (the `.brd`, once unlocked): the header's one-line fields, then the outline, the bottom
 * and the deck as runs of knots, then the cross-sections.
 *
 * It exists so the page can read a board file and write its notes without carrying the code that writes one. Since
 * Phase 26 (D-03) the server writes the `.brd`; the page still reads one, for the Board file preview (now drawn from
 * the server's bytes) and for Open a board file…. So the reader lives here, on its own.
 *
 * Moved here unchanged from `lib/export/brd.ts`, which still hands every name on. This file imports nothing at all
 * (`lib/export/brd-split.test.ts` holds it to that).
 *
 * Pure: no React, browser or database import.
 */

/** One knot read back from a file, in centimetres. */
export interface BrdReadKnot {
  point: [number, number];
  before: [number, number];
  after: [number, number];
  smooth: boolean;
}

export interface BrdRead {
  /** The one-line fields in file order (p01…, the machine fields), as written. */
  header: [string, string][];
  outline: BrdReadKnot[];
  bottom: BrdReadKnot[];
  deck: BrdReadKnot[];
  sections: { station: number; knots: BrdReadKnot[] }[];
}

const NUM = "(-?\\d+\\.\\d+)";
const KNOT = new RegExp(`^\\(cp \\[${Array(6).fill(NUM).join(",")}\\] (true|false) false\\)$`);
const SECTION_HEAD = new RegExp(`^\\(p36 ${NUM} -1\\.0 -1\\.0$`);

/**
 * A strict reader for the board text (the tests and the browser specs use it): the header's one-line fields, then the
 * outline, bottom and deck knots, then the sections. It throws on any line it does not expect.
 */
export function readBrdText(text: string): BrdRead {
  if (!text.endsWith(")\n")) throw new Error("A board file ends with a closing bracket and a newline.");
  const lines = text.slice(0, -1).split("\n");
  let at = 0;
  const fail = (why: string): never => {
    throw new Error(`Board file line ${at + 1}: ${why} (${JSON.stringify(lines[at] ?? "")})`);
  };
  const next = () => lines[at++];

  const header: [string, string][] = [];
  while (at < lines.length && lines[at] !== "p32 : (") {
    const m = /^([A-Za-z0-9]+) : (\S.*)$/.exec(lines[at]);
    if (!m || m[2] === "(") fail("expected a header field");
    else header.push([m[1], m[2]]);
    at++;
  }
  const knot = (): BrdReadKnot => {
    const m = KNOT.exec(lines[at] ?? "");
    if (!m) return fail("expected a knot");
    at++;
    const v = m.slice(1, 7).map(Number);
    return {
      point: [v[0], v[1]],
      before: [v[2], v[3]],
      after: [v[4], v[5]],
      smooth: m[7] === "true",
    };
  };
  const knots = (): BrdReadKnot[] => {
    const out: BrdReadKnot[] = [];
    while (lines[at] !== ")") out.push(knot());
    at++;
    return out;
  };
  const expectLine = (want: string) => {
    if (next() !== want) {
      at--;
      fail(`expected ${want}`);
    }
  };

  expectLine("p32 : (");
  const outline = knots();
  expectLine("p33 : (");
  const bottom = knots();
  expectLine("p34 : (");
  const deck = knots();
  expectLine("p35 : (");
  const sections: BrdRead["sections"] = [];
  while (lines[at] !== ")") {
    const m = SECTION_HEAD.exec(lines[at] ?? "");
    if (!m) fail("expected a section");
    at++;
    sections.push({ station: Number(m![1]), knots: knots() });
  }
  at++;
  if (at !== lines.length) fail("unexpected line after the last section");
  return { header, outline, bottom, deck, sections };
}
