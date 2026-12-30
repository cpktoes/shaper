import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { addDays, longDayText } from "@/lib/launch/calendar-day";
import { SLOTS, wordsOf } from "@/lib/launch/__fixtures__/words-page";
import { fillLegalDaysCommand } from "../../scripts/fill-legal-days";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "./documents";
import {
  EARLIEST_NEW_TERMS_GAP_DAYS,
  LegalDaysRefusal,
  NEW_PRIVACY_DAY_SLOT,
  NEW_TERMS_DAY_SLOT,
  NEW_TERMS_NOTICE_DAYS,
  NOTICE_DAY_SLOT,
  PAGES_LIVE_BEFORE_EMAIL_DAYS,
  effectiveDayOf,
  fillLegalDays,
  newPrivacyDayFor,
  newTermsDayOf,
} from "./fill-days";

/**
 * The days of the new terms and privacy pages, filled in by one rule and one command (Phase 31, D-06, D-11). The
 * pages in these tests are made up but for the last lines, which read the founder's own; the terms' dated line is the
 * words page's T1, so a change to its sentence fails here until the reader follows it.
 */

const TERMS = `# Terms of Service\n\n**Somebody** (example.com)\n${wordsOf("T1")}\n\nThese Terms are a contract.\n`;
const PRIVACY = `# Privacy Policy\n\n**Somebody** (example.com)\n${wordsOf("P1")}\n\nWords.\n`;

/** The sentence a refusal gives, or a failure when nothing was refused. */
function refusalOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(LegalDaysRefusal);
    return (error as Error).message;
  }
  throw new Error("nothing was refused");
}

describe("the counts", () => {
  it("14 days of notice, a day for the pages to be live first, and the two together", () => {
    expect(NEW_TERMS_NOTICE_DAYS).toBe(14);
    expect(PAGES_LIVE_BEFORE_EMAIL_DAYS).toBe(1);
    expect(EARLIEST_NEW_TERMS_GAP_DAYS).toBe(15);
  });

  it("the three slots are the words page's own", () => {
    expect(NOTICE_DAY_SLOT).toBe(SLOTS.noticeDay);
    expect(NEW_TERMS_DAY_SLOT).toBe(SLOTS.newTermsDay);
    expect(NEW_PRIVACY_DAY_SLOT).toBe(SLOTS.newPrivacyDay);
  });
});

describe("fillLegalDays", () => {
  it("writes both days in the long form, every place they stand", () => {
    const draft = `${TERMS}Again: [NOTICE DAY] and [NEW TERMS DAY].\n`;
    const filled = fillLegalDays(draft, { noticeDay: "2027-01-05", newTermsDay: "2027-01-20" });
    expect(filled).toBe(draft.replaceAll("[NOTICE DAY]", "January 5, 2027").replaceAll("[NEW TERMS DAY]", "January 20, 2027"));
    expect(filled.match(/January 5, 2027/g)).toHaveLength(2);
    expect(filled.match(/January 20, 2027/g)).toHaveLength(2);
  });

  it("fills the privacy page from the notice day alone, with the day after it, and ignores a new-terms day handed with it", () => {
    const filled = PRIVACY.replace("[NEW PRIVACY DAY]", "January 6, 2027");
    expect(filled).not.toBe(PRIVACY);
    expect(fillLegalDays(PRIVACY, { noticeDay: "2027-01-05" })).toBe(filled);
    expect(fillLegalDays(PRIVACY, { noticeDay: "2027-01-05", newTermsDay: "2027-01-06" })).toBe(filled);
    expect(fillLegalDays(PRIVACY, { noticeDay: "2027-01-05", newTermsDay: "no day" })).toBe(filled);
  });

  it.each(["2027-02-30", "2027-1-5", "January 5, 2027", "", " 2027-01-05", "2025-12-31"])("refuses the notice day %j: it is not a real day", (noticeDay) => {
    expect(refusalOf(() => fillLegalDays(TERMS, { noticeDay, newTermsDay: "2027-03-01" }))).toMatch(/^The notice day .*is not a real day/);
  });

  it("refuses a new-terms day that is not a real day", () => {
    expect(refusalOf(() => fillLegalDays(TERMS, { noticeDay: "2027-01-05", newTermsDay: "2027-02-29" }))).toMatch(/^The new-terms day .*is not a real day/);
  });

  it("refuses a page that needs the new-terms day when none was given", () => {
    expect(refusalOf(() => fillLegalDays(TERMS, { noticeDay: "2027-01-05" }))).toMatch(/needs the new-terms day/);
  });

  it.each([
    ["the worked example", "2027-01-05", "2027-01-19", "2027-01-20"],
    ["across a month's end", "2027-04-20", "2027-05-04", "2027-05-05"],
    ["across a year's end", "2026-12-28", "2027-01-11", "2027-01-12"],
    ["across the end of February in a leap year", "2028-02-20", "2028-03-05", "2028-03-06"],
    ["across the end of February in any other year", "2027-02-20", "2027-03-06", "2027-03-07"],
  ])("refuses the notice day plus 14 and takes the notice day plus 15: %s", (_name, noticeDay, tooSoon, earliest) => {
    expect(refusalOf(() => fillLegalDays(TERMS, { noticeDay, newTermsDay: tooSoon }))).toContain(longDayText(earliest));
    expect(newTermsDayOf(fillLegalDays(TERMS, { noticeDay, newTermsDay: earliest }))).toBe(earliest);
  });

  it("refuses a new-terms day before the notice day", () => {
    expect(refusalOf(() => fillLegalDays(TERMS, { noticeDay: "2027-01-05", newTermsDay: "2026-12-01" }))).toContain("January 20, 2027");
  });

  it.each(["[LAUNCH DAY]", "[DATE]", "[PAYMENT PROVIDER]", "[the LAUNCH day]"])("refuses a page that still holds %s, and names it", (slot) => {
    expect(refusalOf(() => fillLegalDays(`${TERMS}Plans start on ${slot}.\n`, { noticeDay: "2027-01-05", newTermsDay: "2027-01-20" }))).toContain(slot);
  });

  it("leaves an ordinary link alone", () => {
    const linked = `${PRIVACY}See [our terms](https://example.com/terms).\n`;
    expect(fillLegalDays(linked, { noticeDay: "2027-01-05" })).toContain("[our terms](https://example.com/terms)");
  });

  it("says why in one plain sentence each time", () => {
    const refusals = [
      () => fillLegalDays(TERMS, { noticeDay: "soon" }),
      () => fillLegalDays(TERMS, { noticeDay: "2027-01-05" }),
      () => fillLegalDays(TERMS, { noticeDay: "2027-01-05", newTermsDay: "soon" }),
      () => fillLegalDays(TERMS, { noticeDay: "2027-01-05", newTermsDay: "2027-01-19" }),
      () => fillLegalDays(`${PRIVACY}[DATE]`, { noticeDay: "2027-01-05" }),
    ].map(refusalOf);
    for (const sentence of refusals) expect(sentence).toMatch(/^[A-Z][^\n.]*\.$/);
    expect(new Set(refusals).size).toBe(refusals.length);
  });
});

describe("reading the days back", () => {
  it("gives the two days that went in, for a run of days", () => {
    for (let step = 0; step < 430; step += 1) {
      const noticeDay = addDays("2026-12-30", step);
      const newTermsDay = addDays(noticeDay, EARLIEST_NEW_TERMS_GAP_DAYS + (step % 9));
      const terms = fillLegalDays(TERMS, { noticeDay, newTermsDay });
      expect([effectiveDayOf(terms), newTermsDayOf(terms)]).toEqual([noticeDay, newTermsDay]);
      expect(termsEffectiveDay(terms)).toBe(longDayText(noticeDay));
      expect(effectiveDayOf(fillLegalDays(PRIVACY, { noticeDay }))).toBe(newPrivacyDayFor(noticeDay));
      expect(newPrivacyDayFor(noticeDay)).toBe(addDays(noticeDay, 1));
    }
  });

  it("gives neither day for a page whose slots are not filled", () => {
    expect([effectiveDayOf(TERMS), newTermsDayOf(TERMS)]).toEqual([null, null]);
    expect([effectiveDayOf(PRIVACY), newTermsDayOf(PRIVACY)]).toEqual([null, null]);
    expect(newTermsDayOf(TERMS.replace("[NOTICE DAY]", "January 5, 2027"))).toBeNull();
  });

  it.each([
    ["a day that is not real", "Effective date: January 5, 2027. These Terms apply to you from February 30, 2027, or sooner."],
    ["no such sentence", "Effective date: January 5, 2027"],
    ["the sentence on another line", "Effective date: January 5, 2027\nThese Terms apply to you from January 20, 2027, or sooner."],
    ["the sentence before the dated line", "These Terms apply to you from January 20, 2027, or sooner.\nEffective date: January 5, 2027"],
    ["the sentence on a second dated line", "Effective date: January 5, 2027\nEffective date: January 6, 2027. They apply to you from January 20, 2027, or sooner."],
    ["the older terms' day alone", "Effective date: January 5, 2027. Until then the Terms dated October 6, 2026 apply to you."],
    ["an empty text", ""],
  ])("newTermsDayOf gives no day for %s", (_name, text) => {
    expect(newTermsDayOf(text)).toBeNull();
  });

  it("effectiveDayOf gives no day for one that is not real", () => {
    expect(effectiveDayOf("Effective date: February 30, 2027")).toBeNull();
    expect(effectiveDayOf("")).toBeNull();
  });
});

describe("the command of go-live day", () => {
  const folders: string[] = [];
  afterEach(() => {
    for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
  });

  /** A folder of its own with the two made-up drafts and two made-up live pages in it. */
  function folder({ terms = TERMS, privacy = PRIVACY }: { terms?: string | null; privacy?: string | null } = {}): string {
    const root = mkdtempSync(join(tmpdir(), "fill-legal-days-"));
    folders.push(root);
    mkdirSync(join(root, "content/legal/drafts"), { recursive: true });
    if (terms !== null) writeFileSync(join(root, "content/legal/drafts/terms.md"), terms);
    if (privacy !== null) writeFileSync(join(root, "content/legal/drafts/privacy.md"), privacy);
    for (const { file } of Object.values(LEGAL_DOCUMENTS)) writeFileSync(join(root, file), "as it was");
    return root;
  }
  const live = (root: string) => Object.values(LEGAL_DOCUMENTS).map(({ file }) => readFileSync(join(root, file), "utf8"));
  const untouched = ["as it was", "as it was"];
  const days = (noticeDay: string, newTermsDay: string) => ["--notice-day", noticeDay, "--new-terms-day", newTermsDay];

  it("writes both live pages from the drafts, and says what must be in the same commit", () => {
    const root = folder();
    const { exitCode, lines } = fillLegalDaysCommand(days("2027-01-05", "2027-01-22"), root);
    expect(exitCode).toBe(0);
    const at = { noticeDay: "2027-01-05", newTermsDay: "2027-01-22" };
    expect(live(root)).toEqual([fillLegalDays(TERMS, at), fillLegalDays(PRIVACY, at)]);
    // The drafts keep their slots, so a day that moves is the same command again.
    expect(readFileSync(join(root, "content/legal/drafts/terms.md"), "utf8")).toBe(TERMS);

    const said = lines.join("\n");
    expect(said).toContain("The new privacy page applies from January 6, 2027, the day after.");
    for (const part of ["January 5, 2027", "January 22, 2027", LEGAL_DOCUMENTS.terms.file, LEGAL_DOCUMENTS.privacy.file]) expect(said).toContain(part);
    const order = ["WRITE_PHASE29_WORDS=1 npx vitest run components/billing/phase29-words.test.ts", "WRITE_PHASE30_WORDS=1 npx vitest run components/billing/phase30-words.test.ts", "npm test", "Commit"];
    const places = order.map((part) => said.indexOf(part));
    expect(places.every((place) => place >= 0)).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    // The email: from the day after the pages, to 14 days before the new terms.
    expect(said).toContain("from January 6, 2027 to January 8, 2027");
  });

  it("says so when the email can go on one day only", () => {
    const said = fillLegalDaysCommand(days("2027-01-05", "2027-01-20"), folder()).lines.join("\n");
    expect(said).toContain("on January 6, 2027 only");
  });

  it("--check says what it would write, and writes nothing", () => {
    const root = folder();
    const { exitCode, lines } = fillLegalDaysCommand([...days("2027-01-05", "2027-01-20"), "--check"], root);
    expect(exitCode).toBe(0);
    expect(lines.join("\n")).toContain("nothing was written");
    expect(lines.join("\n")).toContain("January 20, 2027");
    expect(live(root)).toEqual(untouched);
  });

  it.each([
    ["a notice day that is no day", { noticeDay: "2027-02-30", newTermsDay: "2027-04-01" }, TERMS, PRIVACY],
    ["a new-terms day that is no day", { noticeDay: "2027-01-05", newTermsDay: "tomorrow" }, TERMS, PRIVACY],
    ["a new-terms day one day short", { noticeDay: "2027-01-05", newTermsDay: "2027-01-19" }, TERMS, PRIVACY],
    ["a slot left in the terms", { noticeDay: "2027-01-05", newTermsDay: "2027-01-20" }, `${TERMS}[LAUNCH DAY]`, PRIVACY],
    ["a slot left in the privacy page alone", { noticeDay: "2027-01-05", newTermsDay: "2027-01-20" }, TERMS, `${PRIVACY}[DATE]`],
  ])("refuses what the rule refuses, in the rule's own sentence, and writes neither page: %s", (_name, at, terms, privacy) => {
    const sentence = refusalOf(() => {
      fillLegalDays(terms, at);
      fillLegalDays(privacy, at);
    });
    for (const check of [[], ["--check"]]) {
      const root = folder({ terms, privacy });
      const { exitCode, lines } = fillLegalDaysCommand([...days(at.noticeDay, at.newTermsDay), ...check], root);
      expect(exitCode).toBe(1);
      expect(lines).toContain(sentence);
      expect(live(root)).toEqual(untouched);
    }
  });

  it("refuses when the new-terms day is not given, in the rule's own sentence", () => {
    const root = folder();
    const { exitCode, lines } = fillLegalDaysCommand(["--notice-day", "2027-01-05"], root);
    expect(exitCode).toBe(1);
    expect(lines).toContain(refusalOf(() => fillLegalDays(TERMS, { noticeDay: "2027-01-05" })));
    expect(live(root)).toEqual(untouched);
  });

  it.each([
    ["no option at all", []],
    ["an option it does not know", [...days("2027-01-05", "2027-01-20"), "--force"]],
    ["a day with no option", ["2027-01-05"]],
    ["an option with no day after it", ["--new-terms-day", "2027-01-20", "--notice-day"]],
    ["an option where a day should be", ["--notice-day", "--check", "--new-terms-day", "2027-01-20"]],
    ["the same day twice", [...days("2027-01-05", "2027-01-20"), "--notice-day", "2027-01-06"]],
  ])("refuses %s, and writes nothing", (_name, args) => {
    const root = folder();
    expect(fillLegalDaysCommand(args, root).exitCode).toBe(1);
    expect(live(root)).toEqual(untouched);
  });

  it.each([
    ["terms", { terms: null }],
    ["privacy", { privacy: null }],
  ])("says so when the %s draft is missing, and writes nothing", (name, missing) => {
    const root = folder(missing);
    const { exitCode, lines } = fillLegalDaysCommand(days("2027-01-05", "2027-01-20"), root);
    expect(exitCode).toBe(1);
    expect(lines.join("\n")).toContain(`content/legal/drafts/${name}.md`);
    expect(live(root)).toEqual(untouched);
  });

  it("reads no setting and reaches no service", () => {
    const path = fileURLToPath(new URL("../../scripts/fill-legal-days.ts", import.meta.url));
    expect(existsSync(path)).toBe(true);
    const source = readFileSync(path, "utf8");
    expect(source).not.toMatch(/process\.env|dotenv|fetch\(/);
    expect([...source.matchAll(/from "([^"]+)"/g)].map((found) => found[1]).sort()).toEqual([
      "@/lib/launch/calendar-day",
      "@/lib/legal/documents",
      "@/lib/legal/fill-days",
      "node:fs",
      "node:path",
      "node:url",
    ]);
  });
});
