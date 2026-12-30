/**
 * The thank-you email, held to the founder's words page, the tier table, the site's own addresses and the rule for its
 * days (Phase 31, plan 31-04; T-31-30, T-31-34, T-31-36, T-31-37).
 *
 * It also holds the two samples in the phase folder, made with made-up days, to what the code writes. To write them again:
 *
 *     WRITE_PHASE31_EMAIL_SAMPLE=1 npx vitest run lib/launch/launch-email.test.ts
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { CONTACT_ADDRESS, CONTACT_SENDER } from "@/lib/contact/message";
import { foundingDates, lastWholeDayText } from "@/lib/entitlements/founding";
import { FEATURES, LIMITS, TIER_NAMES, type FeatureId } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, TERMS_ROUTE } from "@/lib/legal/documents";
import { EARLIEST_NEW_TERMS_GAP_DAYS, LegalDaysRefusal, NEW_TERMS_DAY_SLOT, NEW_TERMS_NOTICE_DAYS, PAGES_LIVE_BEFORE_EMAIL_DAYS, fillLegalDays, slotLeftIn } from "@/lib/legal/fill-days";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { SITE_URL } from "@/lib/site/metadata";
import { buildLaunchEmailCommand, insideCheckout } from "@/scripts/build-launch-email";
import { SLOTS, WORDS_PAGE_NAME, forbiddenPhrasesIn, planNameRuleBreaks, wordsOf } from "./__fixtures__/words-page";
import { addDays, shortDayText } from "./calendar-day";
import { launchDatesOf } from "./launch-day";
import { LAST_LAUNCH_DAY_OF_MONTH, LAUNCH_EMAIL_ADDRESS_LINE, LAUNCH_EMAIL_UNSUBSCRIBE, launchEmail, launchEmailRefusal, sendDayRefusal, type LaunchEmailDays } from "./launch-email";

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** The words page's own slots, standing where the days will. */
const SLOT_DAYS: LaunchEmailDays = { launchDay: SLOTS.launchDay, lastFreeDay: SLOTS.lastFreeDay, halfPriceDay: SLOTS.halfPriceDay, newTermsDay: SLOTS.newTermsDay };
const ON_THE_PAGE = launchEmail(SLOT_DAYS, SLOTS.unsubscribeLink);

/** The sample's made-up days. */
const LAUNCH_DAY = "2027-01-12";
const NEW_TERMS_DAY = "2027-01-20";
const SAMPLE_DAYS: LaunchEmailDays = { ...launchDatesOf(LAUNCH_DAY)!, newTermsDay: shortDayText(NEW_TERMS_DAY) };
const SAMPLE = launchEmail(SAMPLE_DAYS);

/** An HTML page's words: its tags taken out, its entities read, its spaces evened. */
function wordsOfHtml(html: string): string {
  const entities: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&amp;": "&" };
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:lt|gt|quot|#39|amp);/g, (entity) => entities[entity])
    .replace(/\s+/g, " ")
    .trim();
}

/** The plain text's words, the same way. A point's leading dash is the plain text's own mark for what the HTML draws as a list. */
const wordsOfText = (text: string): string => text.replace(/^- /gm, "").replace(/\s+/g, " ").trim();

describe("the email says the words page's words", () => {
  it("the subject is E1, the preview line E2, the sender E3 and the message E4, line for line", () => {
    expect(ON_THE_PAGE.subject).toBe(wordsOf("E1"));
    expect(ON_THE_PAGE.preview).toBe(wordsOf("E2"));
    expect(ON_THE_PAGE.from).toBe(wordsOf("E3"));
    expect(ON_THE_PAGE.text.split("\n")).toEqual(wordsOf("E4").split("\n"));
  });

  it("the HTML says the same words as the text", () => {
    for (const email of [ON_THE_PAGE, SAMPLE]) expect(wordsOfHtml(email.html)).toBe(wordsOfText(email.text));
  });

  it("its lists are real lists, point for point", () => {
    const points = SAMPLE.text.split("\n").filter((line) => line.startsWith("- "));
    expect(points).toHaveLength(6);
    expect([...SAMPLE.html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((point) => `- ${wordsOfHtml(point[1])}`)).toEqual(points);
  });

  it("keeps the plan-name rule and holds none of the phase's forbidden phrases", () => {
    expect(planNameRuleBreaks(SAMPLE.text)).toEqual([]);
    expect(planNameRuleBreaks(SAMPLE.preview)).toEqual([]);
    expect(forbiddenPhrasesIn(SAMPLE.text)).toEqual([]);
  });
});

describe("the email says what the app does", () => {
  const line = (start: string) => SAMPLE.text.split("\n").find((one) => one.startsWith(start)) ?? "";

  it("it is from the site's own address and replies go there", () => {
    expect(SAMPLE.from).toBe(CONTACT_SENDER);
    expect(SAMPLE.replyTo).toBe(CONTACT_ADDRESS);
  });

  it("names the three plans by the tier table's names, and the free plan's own board number", () => {
    const { free, low, high } = TIER_NAMES;
    expect(SAMPLE.text).toContain(`three plans: ${free}, ${low} and ${high}.`);
    expect(SAMPLE.text).toContain(`saving more than ${LIMITS.free.savedBoards} boards`);
  });

  it("holds no dollar sign and no price", () => {
    for (const said of [SAMPLE.text, SAMPLE.html, SAMPLE.subject, SAMPLE.preview]) expect(said).not.toMatch(/\$|\bUSD\b|\bdollars?\b|\ba (?:month|year)\b(?! of)/i);
  });

  it("every feature each paid plan's line names is that plan's, and none of that plan's is left out", () => {
    const named: Record<"high" | "low", [string, FeatureId[]][]> = {
      high: [
        ["STEP", ["step-export"]],
        ["3D .dxf files", ["dxf-export"]],
        ["the One Long Sheet", ["long-sheet"]],
        ["your logo and contact details", ["branding", "shop-logo"]],
      ],
      low: [
        ["full-size templates", ["full-size-printing"]],
        ["photo tracing", ["photo-trace"]],
        [".brd files", ["brd-export", "brd-open"]],
        ["private boards", ["private-boards"]],
      ],
    };
    for (const tier of ["high", "low"] as const) {
      const said = line(`- ${TIER_NAMES[tier]} plan, `);
      for (const [words, features] of named[tier]) {
        expect(said).toContain(words);
        for (const feature of features) expect(FEATURES[feature], feature).toBe(tier);
      }
      // One feature is not in the email: a new board that starts private. The FAQ says it.
      const all = Object.entries(FEATURES).filter(([id, at]) => at === tier && id !== "private-by-default").map(([id]) => id);
      expect(named[tier].flatMap(([, features]) => features).sort()).toEqual(all.sort());
    }
  });

  it("the foot is the town and ZIP, between the signature and the unsubscribe line", () => {
    const lines = SAMPLE.text.split("\n");
    expect(LAUNCH_EMAIL_ADDRESS_LINE).toBe(wordsOf("E4").split("\n").at(-2));
    expect(lines.at(-3)).toBe("Shaper Assistant");
    expect(lines.at(-2)).toBe(LAUNCH_EMAIL_ADDRESS_LINE);
    expect(lines.at(-1)).toBe(`Unsubscribe from news and offers: ${LAUNCH_EMAIL_UNSUBSCRIBE}`);
  });
});

describe("the email loads nothing and links to three places", () => {
  it("the three links are the pricing page, the terms and Resend's own unsubscribe marker, in both bodies", () => {
    const links = [`${SITE_URL}${PRICING_ROUTE}`, `${SITE_URL}${TERMS_ROUTE}`, "{{{RESEND_UNSUBSCRIBE_URL}}}"];
    expect([...SAMPLE.html.matchAll(/href="([^"]*)"/g)].map((link) => link[1])).toEqual(links);
    expect(SAMPLE.text.match(/https?:\/\/\S+|\{\{\{\w+\}\}\}/g)).toEqual(links);
    for (const link of links) expect(link === LAUNCH_EMAIL_UNSUBSCRIBE || link.startsWith("https://")).toBe(true);
  });

  it("the HTML has only plain tags: no picture, script, style sheet, form or frame, and no address outside a link", () => {
    const tags = new Set([...SAMPLE.html.matchAll(/<\/?([a-z0-9]+)/gi)].map((tag) => tag[1].toLowerCase()));
    expect([...tags].sort()).toEqual(["a", "body", "br", "div", "head", "html", "li", "meta", "p", "ul"]);
    expect(SAMPLE.html).not.toMatch(/\b(?:src|srcset|background|action|on\w+)\s*=|url\(|@import|display:\s*none|color:/i);
    const outside = SAMPLE.html.replace(/<a [^>]*>[^<]*<\/a>/g, "");
    expect(outside).not.toMatch(/https?:|\/\/|\{\{\{/);
  });
});

describe("the email never leaves a gap", () => {
  it("with real days neither body holds a slot, and every day stands in both", () => {
    for (const said of [SAMPLE.text, SAMPLE.html, SAMPLE.preview, SAMPLE.subject]) expect(slotLeftIn(said)).toBeNull();
    for (const day of Object.values(SAMPLE_DAYS)) {
      expect(SAMPLE.text).toContain(day);
      expect(SAMPLE.html).toContain(day);
    }
  });

  it.each(Object.keys(SLOT_DAYS))("it refuses an empty %s", (day) => {
    for (const empty of ["", " "]) expect(() => launchEmail({ ...SAMPLE_DAYS, [day]: empty })).toThrow(day);
  });
});

/** Days on which the email may go: sent on the only day the earliest new-terms day leaves. */
const NOTICE_DAY = addDays(NEW_TERMS_DAY, -EARLIEST_NEW_TERMS_GAP_DAYS);
const SEND_DAY = addDays(NOTICE_DAY, PAGES_LIVE_BEFORE_EMAIL_DAYS);
const GOOD_DAYS = { launchDay: LAUNCH_DAY, sendDay: SEND_DAY, noticeDay: NOTICE_DAY, newTermsDay: NEW_TERMS_DAY };

describe("when the email may be made", () => {
  it("says nothing for days that keep every promise", () => {
    expect(launchEmailRefusal(GOOD_DAYS)).toBeNull();
  });

  it.each([
    ["a launch day that is not real", { launchDay: "2027-02-30" }, 'The launch day "2027-02-30" is not a real day'],
    ["a send day that is not real", { sendDay: "tomorrow" }, 'The send day "tomorrow" is not a real day'],
    ["a notice day that is not real", { noticeDay: "" }, 'The notice day "" is not a real day'],
    ["a new-terms day that is not real", { newTermsDay: "2027-13-01" }, 'The new-terms day "2027-13-01" is not a real day'],
    ["no notice day", { noticeDay: null }, "doesn't say which day it went live"],
    ["a terms page not filled in yet", { newTermsDay: null }, "has no new-terms day yet"],
    ["a launch day on the 28th", { launchDay: "2027-01-28" }, "has to be on the 1st to the 27th of a month"],
    ["a launch day on the 31st", { launchDay: "2027-01-31" }, "has to be on the 1st to the 27th of a month"],
    ["launch day on the send day", { launchDay: SEND_DAY }, "has to come after the day you send"],
    ["launch day before the send day", { launchDay: addDays(SEND_DAY, -1) }, "has to come after the day you send"],
    ["new terms a day too soon after the email", { newTermsDay: addDays(NEW_TERMS_DAY, -1) }, `the last day to send it is ${shortDayText(addDays(SEND_DAY, -1))}`],
    ["pages that went live on the send day", { noticeDay: SEND_DAY }, `the first day to send it is ${shortDayText(addDays(SEND_DAY, 1))}`],
  ])("refuses %s, in one sentence", (_name, change, said) => {
    const refusal = launchEmailRefusal({ ...GOOD_DAYS, ...change });
    expect(refusal).toContain(said);
    expect(refusal).toMatch(/^[A-Z][^\n]*\.$/);
    expect(refusal!.match(/\.(?:\s|$)/g)).toHaveLength(1);
  });

  it("takes a launch day up to the 27th, and for each of those a switch from 4 in the morning to 4 in the afternoon in California keeps every day the email names", () => {
    expect(LAST_LAUNCH_DAY_OF_MONTH).toBe(27);
    for (let launchDay = "2027-01-07"; launchDay < "2028-01-01"; launchDay = addDays(launchDay, 1)) {
      const refused = launchEmailRefusal({ ...GOOD_DAYS, launchDay }) !== null;
      expect(refused, launchDay).toBe(Number(launchDay.slice(-2)) > 27);
      // A few days of each month are enough, its last ones among them.
      if (refused || !/-(?:01|14|26|27)$/.test(launchDay)) continue;
      const said = launchDatesOf(launchDay)!;
      // 4 in the morning and a minute before 4 in the afternoon, by California's own clock that day.
      const hour = (at: Date) => Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Los_Angeles" }).format(at));
      const morning = [11, 12].map((utc) => new Date(`${launchDay}T${utc}:00:00Z`)).find((at) => hour(at) === 4)!;
      for (const launchAt of [morning, new Date(morning.getTime() + (12 * 60 - 1) * 60 * 1000)]) {
        const { freeUntil, halfPriceUntil } = foundingDates(launchAt)!;
        for (const zone of ["Pacific/Honolulu", "America/Los_Angeles", "America/New_York", "Europe/Paris"]) {
          expect(new Date(lastWholeDayText(freeUntil, zone)!) >= new Date(said.lastFreeDay), `${launchDay}, ${zone}: free month`).toBe(true);
          expect(new Date(lastWholeDayText(halfPriceUntil, zone)!) >= new Date(said.halfPriceDay), `${launchDay}, ${zone}: half price`).toBe(true);
        }
      }
    }
  });

  it("agrees with the command that fills in the terms on every pair of days", () => {
    const launchDay = addDays(NOTICE_DAY, 200);
    for (let gap = 0; gap <= 40; gap += 1) {
      const newTermsDay = addDays(NOTICE_DAY, gap);
      let filled = true;
      try {
        fillLegalDays(`Effective date: soon. ${NEW_TERMS_DAY_SLOT}`, { noticeDay: NOTICE_DAY, newTermsDay });
      } catch (error) {
        if (!(error instanceof LegalDaysRefusal)) throw error;
        filled = false;
      }
      const sendDays = Array.from({ length: 60 }, (_, on) => addDays(NOTICE_DAY, on - 5)).filter(
        (sendDay) => launchEmailRefusal({ launchDay, sendDay, noticeDay: NOTICE_DAY, newTermsDay }) === null,
      );
      expect(sendDays.length > 0, `${gap} days apart`).toBe(filled);
      expect(sendDays.length).toBe(Math.max(0, gap - PAGES_LIVE_BEFORE_EMAIL_DAYS - NEW_TERMS_NOTICE_DAYS + 1));
    }
  });
});

/* -- the command ---------------------------------------------------------------------------------- */

const FOLDERS: string[] = [];
function newFolder(): string {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), "launch-email-")));
  FOLDERS.push(folder);
  return folder;
}
afterAll(() => {
  for (const folder of FOLDERS) rmSync(folder, { recursive: true, force: true });
});

/** A made-up site whose terms page is the words page's own dated line and nothing else. */
function siteWithTerms(dated: string): string {
  const root = newFolder();
  const file = join(root, LEGAL_DOCUMENTS.terms.file);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `# Terms\n\n${dated}\n`);
  return root;
}
const NEW_TERMS_LINE = fillLegalDays(wordsOf("T1"), { noticeDay: NOTICE_DAY, newTermsDay: NEW_TERMS_DAY });
const argsFor = (out: string, launchDay = LAUNCH_DAY, sendDay = SEND_DAY) => ["--launch-day", launchDay, "--send-day", sendDay, "--out", out];

describe("the command that writes the email", () => {
  it("writes both files, and prints the subject, the preview line, the sender, the four days and the reminder", () => {
    const out = join(newFolder(), "email");
    const { exitCode, lines } = buildLaunchEmailCommand(argsFor(out), siteWithTerms(NEW_TERMS_LINE), SEND_DAY);
    expect(exitCode).toBe(0);
    expect(readdirSync(out).sort()).toEqual(["launch-email.html", "launch-email.txt"]);
    expect(readFileSync(join(out, "launch-email.txt"), "utf8")).toBe(`${SAMPLE.text}\n`);
    expect(readFileSync(join(out, "launch-email.html"), "utf8")).toBe(`${SAMPLE.html}\n`);
    const said = lines.join("\n");
    for (const part of [SAMPLE.subject, SAMPLE.preview, SAMPLE.from, SAMPLE.replyTo, ...Object.values(SAMPLE_DAYS)]) expect(said).toContain(part);
    expect(lines.at(-1)).toBe(`Check: the pricing page must show ${SAMPLE_DAYS.launchDay} as the day plans start.`);
  });

  it("with the terms not filled in yet it refuses and writes nothing", () => {
    const out = join(newFolder(), "email");
    const { exitCode, lines } = buildLaunchEmailCommand(argsFor(out), siteWithTerms("Effective date: October 6, 2026"), SEND_DAY);
    expect(exitCode).toBe(1);
    expect(lines).toEqual(["Refused. Nothing was written.", "The terms page has no new-terms day yet: the new terms are not live, so the email can't be made."]);
    expect(existsSync(out)).toBe(false);
  });

  it("refuses a day the rule refuses, and writes nothing", () => {
    const out = join(newFolder(), "email");
    const root = siteWithTerms(NEW_TERMS_LINE);
    for (const args of [argsFor(out, "2027-1-12"), argsFor(out, LAUNCH_DAY, addDays(SEND_DAY, 1)), argsFor(out, LAUNCH_DAY, NOTICE_DAY)]) {
      expect(buildLaunchEmailCommand(args, root, SEND_DAY).exitCode).toBe(1);
    }
    expect(existsSync(out)).toBe(false);
  });

  it("refuses a send day that has already passed in California, and takes today and a later one", () => {
    expect(sendDayRefusal(SEND_DAY, SEND_DAY)).toBeNull();
    expect(sendDayRefusal(addDays(SEND_DAY, 1), SEND_DAY)).toBeNull();
    const out = join(newFolder(), "email");
    const { exitCode, lines } = buildLaunchEmailCommand(argsFor(out), siteWithTerms(NEW_TERMS_LINE), addDays(SEND_DAY, 1));
    expect(exitCode).toBe(1);
    expect(lines).toEqual(["Refused. Nothing was written.", sendDayRefusal(SEND_DAY, addDays(SEND_DAY, 1))]);
    expect(lines[1]).toContain("already passed in California");
    expect(existsSync(out)).toBe(false);
  });

  it("after a refusal it says when the folder still holds an earlier run's email, and leaves that as it was", () => {
    const out = join(newFolder(), "email");
    const root = siteWithTerms(NEW_TERMS_LINE);
    expect(buildLaunchEmailCommand(argsFor(out), root, SEND_DAY).exitCode).toBe(0);
    const { exitCode, lines } = buildLaunchEmailCommand(argsFor(out, "2027-01-28"), root, SEND_DAY);
    expect(exitCode).toBe(1);
    expect(lines).toHaveLength(3);
    expect(lines[2]).toBe("The folder still holds an email from an earlier run. Don't send that one.");
    expect(readFileSync(join(out, "launch-email.txt"), "utf8")).toBe(`${SAMPLE.text}\n`);
  });

  it("refuses a folder typed with .. in it, which a link could lead into a checkout", () => {
    const { exitCode, lines } = buildLaunchEmailCommand(argsFor(`${newFolder()}/a-link/../email`), siteWithTerms(NEW_TERMS_LINE), SEND_DAY);
    expect(exitCode).toBe(1);
    expect(lines.at(-1)).toContain("without .. in it");
  });

  it("refuses a folder inside a checkout, through a link too", () => {
    const link = join(newFolder(), "looks-outside");
    symlinkSync(REPO_ROOT, link);
    for (const out of [REPO_ROOT, join(REPO_ROOT, "not-there", "email"), join(link, "email")]) {
      const { exitCode, lines } = buildLaunchEmailCommand(argsFor(out), siteWithTerms(NEW_TERMS_LINE), SEND_DAY);
      expect(exitCode).toBe(1);
      expect(lines.at(-1)).toContain("inside the project");
    }
    expect(existsSync(join(REPO_ROOT, "not-there"))).toBe(false);
    expect(insideCheckout(newFolder())).toBe(false);
  });

  it.each([
    ["an option missing", ["--launch-day", LAUNCH_DAY, "--send-day", SEND_DAY], "All three options are needed."],
    ["an option it doesn't know", ["--launchday", LAUNCH_DAY], "does not take --launchday here"],
    ["an option typed twice", ["--send-day", SEND_DAY, "--send-day", SEND_DAY], "does not take --send-day here"],
    ["an option with nothing after it", ["--launch-day", "--send-day", SEND_DAY], "--launch-day needs a value"],
  ])("refuses %s", (_name, args, said) => {
    const { exitCode, lines } = buildLaunchEmailCommand(args, REPO_ROOT, SEND_DAY);
    expect(exitCode).toBe(1);
    expect(lines.at(-1)).toContain(said);
  });
});

/* -- the two samples in the phase folder ---------------------------------------------------------- */

/** The phase folder: wherever the words page is, because a finished phase moves to the archive. */
function phaseFolder(dir: string): string | null {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name === WORDS_PAGE_NAME) return dir;
    const found = entry.isDirectory() ? phaseFolder(join(dir, entry.name)) : null;
    if (found) return found;
  }
  return null;
}

const SAMPLE_TEXT = [
  "THIS IS A SAMPLE. Its days are made up. The real email is made on the day it is sent.",
  "Resend fills in the last line's unsubscribe address, a different one for each reader.",
  "",
  `Subject: ${SAMPLE.subject}`,
  `Preview line: ${SAMPLE.preview}`,
  `From: ${SAMPLE.from}`,
  `Replies to: ${SAMPLE.replyTo}`,
  "",
  "----------",
  "",
  SAMPLE.text,
  "",
].join("\n");

describe("the two samples are what the code writes", () => {
  const folder = phaseFolder(join(REPO_ROOT, ".planning"));

  it.each([
    ["31-EMAIL-SAMPLE.txt", SAMPLE_TEXT],
    ["31-EMAIL-SAMPLE.html", `${SAMPLE.html}\n`],
  ])("%s", (name, written) => {
    expect(folder).not.toBeNull();
    const path = join(folder!, name);
    if (process.env.WRITE_PHASE31_EMAIL_SAMPLE === "1") writeFileSync(path, written);
    expect(readFileSync(path, "utf8")).toBe(written);
  });
});
