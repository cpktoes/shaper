/**
 * Every new or changed word of Phase 29, on one page for the founder, held to the code (plan 29-08; T-29-40).
 *
 * `phase29Words()` below is the list: every string a shaper or the founder can read because of this phase, with the
 * screen it shows on and who sees it and when. Each string is built by the file that owns it, with example plans and
 * example days. Nothing here is a second copy of a word.
 *
 * The page is `29-WORDS.md`, found by its name anywhere under `.planning/`, because a finished phase moves to the
 * archive. The founder marks it up; the test then fails and says in one sentence which string to change, and where. A
 * word changed in the code and not on the page fails too.
 *
 * To write the page from the list after a word changes in the code:
 *
 *     WRITE_PHASE29_WORDS=1 npx vitest run components/billing/phase29-words.test.ts
 *
 * That rewrites everything from the "Every new or changed word" heading down. What stands above it is written by hand
 * and is never touched. Without the variable the test only compares.
 *
 * One hand-written part can quote the code: "Words worth a second look". Any item on it must quote the string as it is
 * built (`SECOND_LOOK`), so an item can be taken off the page once it is settled, and one that stays can never quote
 * words the app no longer says. The founder settled every item on 2026-12-29, so there are none on it now.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { YOUR_DATA_COPY } from "@/components/account/your-data-copy";
import {
  BILLING_COPY,
  KEPT_BOARDS_EITHER_WAY_WORDS,
  KEPT_BOARDS_WORDS,
  OFFERED_PLANS,
  agreementText,
  agreementWords,
  agreementWordsVersion,
  moveUpText,
  moveUpWords,
  termsLineText,
  type PlanInterval,
} from "@/lib/billing/billing-copy";
import type { ChargePlanFate, PlanChange, PlanChangeKind } from "@/lib/billing/plan-change";
import { planDayText } from "@/lib/billing/plan-view";
import { PLAN_NOTICE_COPY, buildPlanNotice, type PlanNoticeWho } from "@/lib/contact/plan-notice";
import { TIER_NAMES } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "@/lib/legal/documents";
import { priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";

const PAGE_NAME = "29-WORDS.md";
const PHASE_FOLDER = "phases/29-paying-checkout-managing-a-plan-and-the-emails";
/** Everything from this heading down is the list; everything above it is written by hand. */
const TABLES_HEADING = "## Every new or changed word, screen by screen";
const SECOND_LOOK_HEADING = "## Words worth a second look";
const HAND_WRITTEN = [
  SECOND_LOOK_HEADING,
  "## Emails a shaper gets",
  "## Sentences that stop being true the day charging opens",
  "## Put off, on purpose",
] as const;
const WRITE = process.env.WRITE_PHASE29_WORDS === "1";

/** The note on a string that stood in the app before this phase and is shown in a new place, or only stands beside new ones. */
const SAME = "said before this phase too";

/* -- the list ------------------------------------------------------------------------------------- */

interface WordsEntry {
  /** The screen: one table on the page each. */
  screen: string;
  /** The place on it. No two rows of one screen name the same place. */
  place: string;
  /** Who sees it, and when. */
  who: string;
  /** The words, exactly as the code builds them. */
  words: string;
  /** Anything the founder should know about the row, or nothing. */
  note: string;
}

const { free: FAIR, low: GOOD, high: EPIC } = TIER_NAMES;

/** The example day, written by the function every screen writes its days with. */
const DAY = planDayText("2027-01-28T20:00:00Z", "America/Los_Angeles") ?? "";

/**
 * The day the Terms of Service are dated, read from the real Terms page (Phase 30, plan 30-06, D-17): both windows name
 * the Terms by it, so the page shows the line as a shaper reads it today. Never typed here. When the date on the Terms
 * page changes, this page is written again with the command above.
 */
const TERMS_DAY = termsEffectiveDay(readFileSync(fileURLToPath(new URL(`../../${LEGAL_DOCUMENTS.terms.file}`, import.meta.url)), "utf8"))!;
const TERMS_NOTE = "the date is read from the Terms page itself; the words Terms of Service are a link that opens the Terms in a new tab";

const PERIOD: Record<PlanInterval, string> = { month: "by the month", year: "by the year" };

/** The founder's notes are shown for this made-up shaper, and at these moments. */
const JANE: PlanNoticeWho = { name: "Jane Shaper", email: "jane@example.com", stripeCustomerId: "cus_example" };
const NOTE_AT = Date.UTC(2027, 0, 5, 20, 0);
const NOTE_ENDS = new Date(Date.UTC(2027, 0, 28, 20, 0));

/**
 * The one kind of note this page leaves out, on purpose and in the open (Phase 30, plan 30-03): "unearned-price", the
 * note for a plan found at the early user's price on an account that is not an early user's. It was added by Phase 30,
 * so its words, and the Price line a note can now carry, are on Phase 30's page (plan 30-08), never here: this page is
 * Phase 29's, the founder has marked it up, and it must not change. Every note below is built with no price, so each
 * is word for word what Phase 29 shipped.
 */
const NOT_ON_THIS_PAGE = "unearned-price" satisfies PlanChangeKind;
/**
 * And the second kind Phase 30 added (plan 30-12, D-24): the first payment of a plan bought in the free month that
 * does not go through. Left out here for the same reason, and on Phase 30's page with the first.
 */
const NOT_ON_THIS_PAGE_EITHER = "first-payment-failed" satisfies PlanChangeKind;
/** And the one kind Phase 32 added (plan 32-02): a payment from a customer no account here holds. On Phase 30's page with the others. */
const NOR_THIS_ONE = "unknown-customer" satisfies PlanChangeKind;
type Phase29Kind = Exclude<PlanChangeKind, typeof NOT_ON_THIS_PAGE | typeof NOT_ON_THIS_PAGE_EITHER | typeof NOR_THIS_ONE>;

/** One change of each of Phase 29's kinds, and the row's words for when its note is sent. */
const NOTES: Record<Phase29Kind, { change: PlanChange; when: string }> = {
  "new-plan": { change: { kind: "new-plan", tier: "low", interval: "month" }, when: "a shaper buys a plan" },
  "moved-up": { change: { kind: "moved-up", tier: "high", interval: "month" }, when: "a shaper moves up and the difference is paid" },
  cancelled: { change: { kind: "cancelled", tier: "high", interval: "year", endsAt: NOTE_ENDS }, when: "a shaper cancels" },
  "two-plans": { change: { kind: "two-plans", tier: "high", interval: "month" }, when: "one account holds two plans, which should never happen" },
  refunded: { change: { kind: "refunded", tier: "low", interval: "month", refundedBefore: false, planFate: "ended" }, when: "a charge is refunded in full" },
  disputed: { change: { kind: "disputed", tier: "low", interval: "month", planFate: "ended" }, when: "a shaper's bank disputes a charge" },
};

/** The full list, screen by screen. */
export function phase29Words(): WordsEntry[] {
  const list: WordsEntry[] = [];
  let screen = "";
  const on = (name: string) => {
    screen = name;
  };
  const add = (place: string, who: string, words: string, note = "") => {
    list.push({ screen, place, who, words, note });
  };

  on("The window before Stripe's page, for a first plan");
  const choosing = "a signed-in shaper with no paid plan, pressing Choose";
  for (const plan of OFFERED_PLANS) {
    const words = agreementWords(plan.lookupKey, TERMS_DAY)!;
    const which = `${TIER_NAMES[plan.tier]} ${PERIOD[plan.interval]}`;
    add(`${which}: the title`, choosing, words.title);
    add(`${which}: the price`, choosing, words.lines[0]);
    add(`${which}: that it renews, and where to cancel`, choosing, words.lines[1]);
  }
  // The rest is the same in all four windows, which a test below holds. Each window has three sentences since the
  // founder cut them to about half their words (Phase 30, plan 30-10, D-23): the price, renewing and cancelling, the refund.
  const every = agreementWords(OFFERED_PLANS[0].lookupKey, TERMS_DAY)!;
  const all = "the same in all four windows";
  add("The refund", choosing, every.lines[2], all);
  add("The Terms of Service, by their date", choosing, termsLineText(every.terms), `${all}; ${TERMS_NOTE}`);
  add("How to get a copy by email (added in Phase 30)", choosing, every.copyByEmail, `${all}; stored with every yes`);
  add("Beside the box to tick", choosing, every.tick, all);
  add("The button on to Stripe's page, dimmed until the box is ticked", choosing, every.go, all);
  add("The button that closes the window", choosing, every.cancel, all);

  on("The window before Stripe's page, for moving up");
  const moving = (interval: PlanInterval) => `a shaper paying for ${GOOD} ${PERIOD[interval]}, pressing Choose on ${EPIC}`;
  const both = `a shaper paying for ${GOOD}, pressing Choose on ${EPIC}`;
  const month = moveUpWords("month", DAY, TERMS_DAY);
  const year = moveUpWords("year", DAY, TERMS_DAY);
  add("The title", both, month.title);
  add("What is paid today, and where the exact amount is", both, month.lines[0]);
  add("The renewal day, the price from that day, renewing and where to cancel, by the month", moving("month"), month.lines[1]);
  add("The renewal day, the price from that day, renewing and where to cancel, by the year", moving("year"), year.lines[1]);
  add("The refund", both, month.lines[2], "the first window's own sentence, and your ruling: one rule, from the first payment");
  add("The Terms of Service, by their date", both, termsLineText(month.terms), TERMS_NOTE);
  add("How to get a copy by email (added in Phase 30)", both, month.copyByEmail, "the first window's own sentence; stored with every yes");
  add("Beside the box to tick", both, month.tick);
  add("The button on to Stripe's page, dimmed until the box is ticked", both, month.go);
  add("The button that closes the window", both, month.cancel);

  on("In either window, when the press doesn't go through");
  const refusals = BILLING_COPY.refusals;
  add("The box is not ticked", "rarely: the button is dimmed until it is", refusals.notAgreed);
  add("The terms changed while the page was open", "rarely: the window then shows the new terms with the box unticked", refusals.wordsChanged);
  add("They already have a plan", "a shaper who bought on another device a moment ago", refusals.havePlan);
  add("They already have a plan, and its card failed", "a shaper whose plan waits on a payment", refusals.planWaiting);
  add("Their last payment was never finished", "a shaper whose first payment stopped at the card or at the bank's check, if Stripe is still closing it", refusals.unfinished);
  add("They were signed out meanwhile", "rarely", refusals.signedOut);
  add("Too many tries", "after ten in an hour", refusals.tooMany);
  add("The first payment's date can't be taken today (added in Phase 30)", "an early user buying by the month in their free month, on a few days of the year", refusals.notYet);
  add("Anything else", "rarely", refusals.tryAgain);
  add("Payment is not switched on", "nobody, once charging has started", refusals.notOpen, SAME);

  on("Back from Stripe's page");
  const paid = "a shaper who has just paid, across the top of the page they came from";
  for (const name of [GOOD, EPIC]) add(`The note, on ${name}`, paid, BILLING_COPY.onPlan(name));
  add("The note, while Stripe is still checking", "the same shaper, if Stripe is slow", BILLING_COPY.stillChecking);
  add("Its cross, as a screen reader says it", paid, BILLING_COPY.dismissNote);

  on("The pricing page");
  add("The sign-in card's heading", "a visitor pressing Choose", PRICING_COPY.signInToChoose);
  add("Under the button: a lower plan", `a shaper on ${EPIC}, pressing Choose on ${GOOD}. Your plan then opens`, PRICING_COPY.onHigherPlan);
  add("Under the button: the plan can't be read", "rarely", PRICING_COPY.cantCheck);
  add("Under the button: payment is not switched on", "nobody, once charging has started", PRICING_COPY.notOpen, SAME);
  add("The line that opens Your plan", "a shaper who is paying, under the cards", BILLING_COPY.yourPlan.manage);

  yourPlanWords(on, add);

  on("The strip that says a card failed");
  const strip = BILLING_COPY.cardFailedStrip;
  const failed = "a shaper whose card failed, for 14 days, on the design pages and over the Board Rack";
  for (const name of [GOOD, EPIC]) add(`The sentence, on ${name}`, failed, strip.sentence(name, DAY));
  add("Its button, which opens Your plan", failed, strip.fix);
  add("Its cross, as a screen reader says it", failed, strip.dismiss);

  on("Delete my account");
  const deleting = YOUR_DATA_COPY.delete;
  for (const name of [GOOD, EPIC]) add(`The last line in the box, on ${name}`, "a shaper with a paid plan, opening the box", deleting.planEnds(name));
  add("The same line, when the plan's name is not known", "rarely", deleting.planEnds(null));
  add("If the plan can't be ended at Stripe", "rarely: nothing is deleted and they can press again", deleting.planNotEnded);

  founderNotes(on, add);
  return list;
}

type Add = (place: string, who: string, words: string, note?: string) => void;

/** The Your plan page: in the account window, and in the app's own window from the pricing page and the strip. */
function yourPlanWords(on: (screen: string) => void, add: Add): void {
  const copy = BILLING_COPY.yourPlan;

  on("Your plan");
  add("Its row in the account menu, and its heading", "every signed-in shaper", copy.label);
  add("While it loads", "everyone, for a moment", copy.checking);
  for (const name of [FAIR, GOOD, EPIC]) add(`The first line, on ${name}`, `a shaper on ${name}`, copy.planName(name));

  for (const plan of OFFERED_PLANS) {
    const which = `${TIER_NAMES[plan.tier]} ${PERIOD[plan.interval]}`;
    add(`The price, ${which}`, `a shaper paying for ${which}`, copy.price[plan.interval](priceText(plan.cents)));
  }
  const paying = "a shaper whose plan is paid up";
  add("When it renews", paying, copy.renews(DAY));
  add("How to change the card", paying, copy.cardHow);
  add("Over Move Up", `a shaper paying for ${GOOD}`, BILLING_COPY.moveUp.how(EPIC));
  add("The Move Up button", `a shaper paying for ${GOOD}`, BILLING_COPY.moveUp.button(EPIC));

  const cancelled = "a shaper who has cancelled, until the last day";
  add("Cancelled", cancelled, copy.ending(DAY));
  add("Cancelled: how to keep the plan", cancelled, copy.keepIt);

  const owing = "a shaper whose card failed, for 14 days";
  for (const name of [GOOD, EPIC]) add(`The card failed, on ${name}`, owing, copy.cardFailed(name, DAY));
  const stopped = "a shaper whose card was not fixed in those 14 days";
  for (const name of [GOOD, EPIC]) add(`The plan has stopped, on ${name}`, stopped, copy.stopped(name));
  add("How to fix the card", "both of these shapers", copy.cardHowOwed);
  add("Beside Pay Now", "both of these shapers", copy.payHow);

  for (const name of [GOOD, EPIC]) add(`The plan has ended, on ${name}`, "a shaper whose plan ran out, was refunded or was stopped by Stripe", copy.ended(name));
  add("The plan has ended, when its name is not known", "rarely", copy.ended(null));
  add("No paid plan", `a shaper on ${FAIR}`, copy.free);
  for (const name of [GOOD, EPIC]) add(`A plan you gave them, ${name}`, "a shaper you gave a plan to", copy.granted(name));
  add("Its last day, if it has one", "the same shaper", copy.grantedUntil(DAY));
  add("The plan can't be read", "rarely", copy.unreadable);
  add("Payment is not switched on", "nobody, once charging has started", copy.notOpen, SAME);
  add("Nobody is signed in", "rarely: signed out while the page was open", copy.signIn);

  add("The card button", "every shaper with a paid plan that is not ending", copy.buttons.card);
  add("The pay button", "a shaper whose card failed", copy.buttons.pay);
  add("The bills button", "every shaper who has or had a paid plan", copy.buttons.bills);
  add("The cancel button", "every shaper with a paid plan that is not ending", copy.buttons.cancel);
  add("The plans button", `a shaper on ${FAIR}`, copy.buttons.seePlans, SAME);
  add("The button that closes the window", "opened from the pricing page or the strip", copy.close);

  add("Under the buttons: Stripe's page didn't open", "rarely", copy.refusals.tryAgain);
  add("Under the buttons: no plan was found", "rarely", copy.refusals.noPlan);
  add("Under the buttons: signed out", "rarely", copy.refusals.signedOut);
}

/** The founder's own notes at support@ (D-09): each kind's subject and first line, then the lines they share. */
function founderNotes(on: (screen: string) => void, add: Add): void {
  on("Your own notes at support@");
  const you = (kind: Phase29Kind) => `you, when ${NOTES[kind].when}`;
  const body = (kind: Phase29Kind, change = NOTES[kind].change) => buildPlanNotice(change, JANE, NOTE_AT);
  const lineOf = (text: string, start: string) => {
    const found = text.split("\n").filter((line) => line.startsWith(start));
    if (found.length !== 1) throw new Error(`the note has ${found.length} lines that start with "${start}"`);
    return found[0];
  };
  // Phase 29's kinds only: the kind Phase 30 added is left out (see NOT_ON_THIS_PAGE).
  for (const kind of Object.keys(NOTES) as Phase29Kind[]) {
    const { subject, text } = body(kind);
    const named = PLAN_NOTICE_COPY.kinds[kind].subject;
    add(`${named}: the subject`, you(kind), subject);
    add(`${named}: the first line`, you(kind), text.split("\n")[0]);
  }
  // A refund or a disputed charge whose plan was not ended by it (29-REVIEW CR-01).
  const other = (kind: "refunded" | "disputed", planFate: ChargePlanFate, place: string, when: string) => {
    const note = body(kind, { ...NOTES[kind].change, planFate });
    add(`${place}: the subject`, when, note.subject);
    add(`${place}: the first line`, when, note.text.split("\n")[0]);
  };
  other("refunded", "already-ended", "refunded, the plan was over already", "you, rarely");
  other("refunded", "not-found", "refunded, no plan found", "you, if the charge's plan can't be found. Look in Stripe");
  other("disputed", "not-found", "charge disputed, no plan found", "you, if the charge's plan can't be found. Look in Stripe");
  const { text } = body("new-plan");
  const always = "you, in every note";
  add("The plan", always, lineOf(text, "Plan:"));
  add("The day it ends", you("cancelled"), lineOf(body("cancelled").text, "Ends:"));
  add("Whether it is the first refund: yes", you("refunded"), lineOf(body("refunded").text, "Refunded before:"));
  const again: PlanChange = { ...NOTES.refunded.change, refundedBefore: true };
  add("Whether it is the first refund: no", you("refunded"), lineOf(body("refunded", again).text, "Refunded before:"));
  add("Who it is", always, lineOf(text, "Name:"));
  add("Their email", always, lineOf(text, "Email:"));
  add("What to search Stripe for", always, lineOf(text, "Stripe customer:"), "yours to say if you would rather it did not name this");
  add("When", always, lineOf(text, "When:"));
  add("When a name, an email or a plan can't be found", "you, rarely", PLAN_NOTICE_COPY.whoUnknown);
  add("The last line", always, PLAN_NOTICE_COPY.signOff);
}

/**
 * The strings the hand-written "Words worth a second look" quotes, by the letter that opens the item. Empty since the
 * founder settled every item on 2026-12-29. A new item on the page needs its strings here, under its letter.
 */
const SECOND_LOOK: Readonly<Record<string, readonly string[]>> = {};

/* -- the page ------------------------------------------------------------------------------------- */

const PLANNING = fileURLToPath(new URL("../../.planning/", import.meta.url));

function findPage(dir: string): string | null {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isFile() && entry.name === PAGE_NAME) return path;
    if (entry.isDirectory()) {
      const found = findPage(path);
      if (found) return found;
    }
  }
  return null;
}

const PAGE_PATH = findPage(PLANNING) ?? join(PLANNING, PHASE_FOLDER, PAGE_NAME);

const COLUMNS = ["Where it shows", "Who sees it, and when", "The words", "Note"] as const;

/** The tables, one per screen, as the page holds them. */
function pageBody(entries: readonly WordsEntry[]): string {
  const screens = [...new Set(entries.map((entry) => entry.screen))];
  const tables = screens.map((screen) => {
    const rows = entries
      .filter((entry) => entry.screen === screen)
      .map((entry) => `| ${[entry.place, entry.who, entry.words, entry.note].join(" | ")} |`);
    return [`### ${screen}`, "", `| ${COLUMNS.join(" | ")} |`, "|---|---|---|---|", ...rows].join("\n");
  });
  return `${TABLES_HEADING}\n\n${tables.join("\n\n")}\n`;
}

/** The page's rows, read off its tables. A row that is not four columns wide is returned as it is, so it can be named. */
function rowsOf(page: string): { entries: WordsEntry[]; broken: string[] } {
  const at = page.indexOf(TABLES_HEADING);
  const entries: WordsEntry[] = [];
  const broken: string[] = [];
  let screen = "";
  for (const line of (at < 0 ? "" : page.slice(at)).split("\n")) {
    const heading = /^### (.+)$/.exec(line);
    if (heading) screen = heading[1].trim();
    if (!line.startsWith("|") || /^\|[-| ]+\|$/.test(line)) continue;
    const cells = line.trim().slice(1, -1).split("|").map((cell) => cell.trim());
    if (cells.join("|") === COLUMNS.join("|")) continue;
    if (cells.length !== COLUMNS.length) {
      broken.push(line);
      continue;
    }
    const [place, who, words, note] = cells;
    entries.push({ screen, place, who, words, note });
  }
  return { entries, broken };
}

/** Everything the page and the code disagree on, each in one plain sentence. */
function disagreements(page: readonly WordsEntry[], code: readonly WordsEntry[]): string[] {
  const out: string[] = [];
  const same = (a: WordsEntry, b: WordsEntry) => a.screen === b.screen && a.place === b.place;
  for (const entry of code) {
    const rows = page.filter((row) => same(row, entry));
    const name = `${entry.screen}: ${entry.place}`;
    if (rows.length === 0) {
      out.push(`The page has no row for "${name}", where the code says "${entry.words}".`);
      continue;
    }
    if (rows.length > 1) out.push(`The page has ${rows.length} rows for "${name}"; one is enough.`);
    const [row] = rows;
    if (row.words !== entry.words) out.push(`"${name}" reads "${row.words}" on the page and "${entry.words}" in the code.`);
    if (row.who !== entry.who) out.push(`"${name}" is seen by "${row.who}" on the page and by "${entry.who}" in the list.`);
    if (row.note !== entry.note) out.push(`"${name}" is noted "${row.note}" on the page and "${entry.note}" in the list.`);
  }
  for (const row of page) {
    if (!code.some((entry) => same(row, entry))) {
      out.push(`The page's row "${row.screen}: ${row.place}" ("${row.words}") is no word of the code's.`);
    }
  }
  return out;
}

/** The items of "Words worth a second look" still on the page, by letter: each starts a line with "- (a)". */
function secondLookItems(page: string): Map<string, string> {
  const from = page.indexOf(SECOND_LOOK_HEADING);
  const rest = from < 0 ? "" : page.slice(from + SECOND_LOOK_HEADING.length);
  const section = rest.split(/^## /m)[0];
  return new Map([...section.matchAll(/^- \(([a-z])\)([\s\S]*?)(?=^- \([a-z]\)|(?![\s\S]))/gm)].map((found) => [found[1], found[2]]));
}

/** What is wrong with the items under "Words worth a second look": one with no strings here, or one that misquotes them. */
function secondLookComplaints(page: string, quotes: Readonly<Record<string, readonly string[]>>): string[] {
  const out: string[] = [];
  for (const [letter, text] of secondLookItems(page)) {
    if (!Object.hasOwn(quotes, letter)) {
      out.push(`Item (${letter}) is on the page and not in SECOND_LOOK.`);
      continue;
    }
    for (const words of quotes[letter]) if (!text.includes(`"${words}"`)) out.push(`Item (${letter}) does not quote "${words}".`);
  }
  return out;
}

const WORDS = phase29Words();

if (WRITE) {
  const above = existsSync(PAGE_PATH) ? readFileSync(PAGE_PATH, "utf8").split(TABLES_HEADING)[0] : "# Phase 29: every new word, for you to mark up\n\n";
  writeFileSync(PAGE_PATH, `${above}${pageBody(WORDS)}`);
}

const PAGE = existsSync(PAGE_PATH) ? readFileSync(PAGE_PATH, "utf8") : "";

describe("29-WORDS.md is the code's own words, row for row", () => {
  it("the page is there, with its hand-written parts above the tables, each once", () => {
    expect(PAGE.length, `${PAGE_NAME} is missing: write it with WRITE_PHASE29_WORDS=1`).toBeGreaterThan(0);
    for (const heading of [...HAND_WRITTEN, TABLES_HEADING]) expect(PAGE.split(`${heading}\n`), heading).toHaveLength(2);
    for (const heading of HAND_WRITTEN) expect(PAGE.indexOf(heading), heading).toBeLessThan(PAGE.indexOf(TABLES_HEADING));
  });

  it("the page and the code agree, row for row and word for word", () => {
    const { entries, broken } = rowsOf(PAGE);
    expect(broken, "a row on the page is not four columns wide").toEqual([]);
    expect(disagreements(entries, WORDS)).toEqual([]);
  });

  it("every item still under Words worth a second look quotes the words as the app builds them", () => {
    expect(secondLookComplaints(PAGE, SECOND_LOOK)).toEqual([]);
  });

  // The founder has settled every item, so the page may hold none. This keeps the check above honest for the next one.
  it("that check works on an item: one quoted as built passes, and a misquoted one or one nobody listed is named", () => {
    const pay = BILLING_COPY.yourPlan.payHow;
    const pageWith = (item: string) => `${SECOND_LOOK_HEADING}\n\n${item}\n\n## Next\n`;
    expect(secondLookComplaints(pageWith(`- (a) Beside Pay Now: "${pay}"\n  My suggestion: leave it.`), { a: [pay] })).toEqual([]);
    expect(secondLookComplaints(pageWith('- (a) Beside Pay Now: "Something else."'), { a: [pay] })).toEqual([`Item (a) does not quote "${pay}".`]);
    expect(secondLookComplaints(pageWith(`- (z) Beside Pay Now: "${pay}"`), { a: [pay] })).toEqual(["Item (z) is on the page and not in SECOND_LOOK."]);
  });

  it("the page has no em dash anywhere", () => {
    expect(PAGE).not.toContain("\u2014");
  });

  it("the comparison says what is wrong when the page and the code differ, either way round", () => {
    const [first, second] = WORDS;
    expect(disagreements(WORDS, WORDS)).toEqual([]);
    expect(disagreements([{ ...first, words: "Something else" }], [first])).toEqual([
      `"${first.screen}: ${first.place}" reads "Something else" on the page and "${first.words}" in the code.`,
    ]);
    expect(disagreements([], [first])).toHaveLength(1);
    expect(disagreements([first, second], [first])).toHaveLength(1);
    const items = secondLookItems(`${SECOND_LOOK_HEADING}\n\n- (a) one\n  more\n- (c) two\n\n## Next\n\n- (d) not this`);
    expect([...items.keys()]).toEqual(["a", "c"]);
    expect(items.get("a")).toContain("more");
  });
});

describe("the list leaves nothing out", () => {
  const said = WORDS.map((entry) => entry.words);

  it("every line and label of each of the four agreement windows and both move-up windows is a row", () => {
    const texts = [...OFFERED_PLANS.map((plan) => agreementText(plan.lookupKey, TERMS_DAY)!), moveUpText("month", DAY, TERMS_DAY), moveUpText("year", DAY, TERMS_DAY)];
    expect(texts).toHaveLength(6);
    for (const text of texts) for (const line of text.split("\n")) expect(said).toContain(line);
    // Three sentences to a window, and the move up's first is the same by the month and by the year (plan 30-10, D-23).
    for (const plan of OFFERED_PLANS) expect(agreementWords(plan.lookupKey, TERMS_DAY)!.lines).toHaveLength(3);
    expect(moveUpWords("month", DAY, TERMS_DAY).lines).toHaveLength(3);
    expect(moveUpWords("year", DAY, TERMS_DAY).lines[0]).toBe(moveUpWords("month", DAY, TERMS_DAY).lines[0]);
    expect(moveUpWords("year", DAY, TERMS_DAY).lines[2]).toBe(moveUpWords("month", DAY, TERMS_DAY).lines[2]);
    for (const plan of OFFERED_PLANS) {
      const words = agreementWords(plan.lookupKey, TERMS_DAY)!;
      const first = agreementWords(OFFERED_PLANS[0].lookupKey, TERMS_DAY)!;
      expect([...words.lines.slice(2), termsLineText(words.terms), words.copyByEmail, words.tick, words.go, words.cancel]).toEqual([...first.lines.slice(2), termsLineText(first.terms), first.copyByEmail, first.tick, first.go, first.cancel]);
      expect(said).toContain(words.go);
      expect(said).toContain(words.cancel);
    }
  });

  it("each window shows the line that names the Terms of Service by their date, and the words beside the box that say the plan renews (Phase 30, D-17, D-18)", () => {
    const line = `Our Terms of Service, dated ${TERMS_DAY}, apply.`;
    const first = WORDS.filter((entry) => entry.screen === "The window before Stripe's page, for a first plan");
    const move = WORDS.filter((entry) => entry.screen === "The window before Stripe's page, for moving up");
    for (const [table, tick] of [
      [first, "I agree that my plan renews until I cancel, and I ask for it to start now."],
      [move, `I agree that my ${EPIC} plan renews until I cancel, and I ask for it to start now.`],
    ] as const) {
      expect(table.filter((entry) => entry.words === line)).toHaveLength(1);
      expect(table.find((entry) => entry.place === "The Terms of Service, by their date")?.words).toBe(line);
      expect(table.find((entry) => entry.place === "Beside the box to tick")?.words).toBe(tick);
      // The line stands above the box, as the window draws it, with one line between them since D-25: how to get a
      // copy by email, which is stored with every yes.
      const places = table.map((entry) => entry.place);
      expect(places.indexOf("How to get a copy by email (added in Phase 30)")).toBe(places.indexOf("The Terms of Service, by their date") + 1);
      expect(places.indexOf("Beside the box to tick")).toBe(places.indexOf("The Terms of Service, by their date") + 2);
      expect(table.find((entry) => entry.place === "How to get a copy by email (added in Phase 30)")?.words).toBe("Email support@shaperassistant.com for a copy of this and our refund policy.");
    }
  });

  it("every word of the billing copy is a row: a text as it is, and a sentence with a gap filled as some row fills it", () => {
    const examples = [FAIR, GOOD, EPIC, DAY, ...OFFERED_PLANS.map((plan) => priceText(plan.cents))];
    const missing: string[] = [];
    const visit = (at: string, value: unknown) => {
      if (typeof value === "string") {
        if (!said.some((words) => words.includes(value))) missing.push(at);
      } else if (typeof value === "function") {
        const build = value as (...args: string[]) => string;
        if (!examples.some((example) => said.includes(build(example, DAY)))) missing.push(at);
      } else if (value && typeof value === "object") {
        for (const [key, inner] of Object.entries(value)) visit(`${at}.${key}`, inner);
      }
    };
    visit("BILLING_COPY", BILLING_COPY);
    for (const line of [PRICING_COPY.cantCheck, PRICING_COPY.onHigherPlan, PRICING_COPY.signInToChoose]) expect(said).toContain(line);
    expect(missing).toEqual([]);
  });

  it("every kind of note the founder gets is there, with its subject, its first line and every other line it can hold", () => {
    // Every kind the code has words for, but the one Phase 30 added, whose note is on Phase 30's page (plan 30-08).
    // Any other kind added later still fails here until somebody decides which page it belongs on.
    const kinds = (Object.keys(PLAN_NOTICE_COPY.kinds) as PlanChangeKind[]).filter((kind): kind is Phase29Kind => kind !== NOT_ON_THIS_PAGE && kind !== NOT_ON_THIS_PAGE_EITHER && kind !== NOR_THIS_ONE);
    expect([...kinds].sort()).toEqual(Object.keys(NOTES).sort());
    expect(Object.keys(PLAN_NOTICE_COPY.kinds)).toContain(NOT_ON_THIS_PAGE);
    expect(Object.keys(PLAN_NOTICE_COPY.kinds)).toContain(NOT_ON_THIS_PAGE_EITHER);
    expect(Object.keys(PLAN_NOTICE_COPY.kinds)).toContain(NOR_THIS_ONE);
    for (const kind of kinds) {
      const { subject, text } = buildPlanNotice(NOTES[kind].change, JANE, NOTE_AT);
      expect(said).toContain(subject);
      const lines = text.split("\n").filter((line) => line !== "" && line !== "--" && !line.startsWith("Plan:"));
      for (const line of lines) expect(said, kind).toContain(line);
    }
  });
});

describe("what the words may say", () => {
  it("every row names a screen, a place, who sees it and some words, and no place twice on one screen", () => {
    for (const entry of WORDS) {
      for (const value of [entry.screen, entry.place, entry.who, entry.words]) {
        expect(value.trim(), JSON.stringify(entry)).not.toBe("");
        expect(value, JSON.stringify(entry)).not.toMatch(/\||\n/);
      }
    }
    const places = WORDS.map((entry) => `${entry.screen} / ${entry.place}`);
    expect(places.filter((place, i) => places.indexOf(place) !== i)).toEqual([]);
  });

  it("every plan's name is the tier table's own capitals, and in a sentence is followed by the word plan", () => {
    for (const entry of WORDS) {
      for (const name of Object.values(TIER_NAMES)) {
        const anyCase = [...`${entry.words} ${entry.who}`.matchAll(new RegExp(`\\b${name}\\b`, "gi"))].map((found) => found[0]);
        expect(anyCase.filter((found) => found !== name), entry.words).toEqual([]);
        expect(entry.words, entry.place).not.toMatch(new RegExp(`\\b${name}\\b(?! [Pp]lan\\b)`));
      }
    }
  });

  it("no word holds an em dash", () => {
    for (const entry of WORDS) expect(Object.values(entry).join(" "), entry.place).not.toContain("\u2014");
  });

  it("no word hints that a board is taken away: the one thing said about boards is that every one is kept", () => {
    // Plan 30-10: a card that can still be fixed says the same thing with "either way" after it.
    for (const entry of WORDS) expect(entry.words.replaceAll(KEPT_BOARDS_WORDS, "").replaceAll(KEPT_BOARDS_EITHER_WAY_WORDS, ""), entry.place).not.toMatch(/\bboards?\b/i);
  });

  it("every sentence to a shaper about a plan ending carries the kept-boards words, but for the strip and the delete box", () => {
    const ending = /has ended|has stopped|is cancelled|to keep your|plan ends as soon as/;
    const keeps = (words: string) => words.includes(KEPT_BOARDS_WORDS) || words.includes(KEPT_BOARDS_EITHER_WAY_WORDS);
    const offenders = WORDS.filter((entry) => ending.test(entry.words) && !keeps(entry.words));
    // The strip is one short line, and Your plan, one press away, says the rest. Deleting an account does delete its
    // boards, and that box says so itself.
    expect([...new Set(offenders.map((entry) => entry.screen))]).toEqual(["The strip that says a card failed", "Delete my account"]);
    expect(WORDS.filter((entry) => keeps(entry.words)).length).toBeGreaterThanOrEqual(6);
  });

  it("the agreement's words have a version, worked out from the words themselves", () => {
    expect(agreementWordsVersion(TERMS_DAY)).toMatch(/^[0-9a-f]{16}$/);
  });
});
