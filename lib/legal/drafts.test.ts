import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { REFUND_DAYS } from "@/lib/billing/billing-copy";
import { CONTACT_ADDRESS } from "@/lib/contact/message";
import { FREE_MONTHS, HALF_PRICE_DAYS } from "@/lib/entitlements/founding";
import { CARD_GRACE_DAYS } from "@/lib/entitlements/reader";
import { FEATURES, LIMITS, TIER_NAMES } from "@/lib/entitlements/tier-table";
import { addDays } from "@/lib/launch/calendar-day";
import { SLOTS, forbiddenPhrasesIn, planNameRuleBreaks, wordsOf } from "@/lib/launch/__fixtures__/words-page";
import { wordsOf32 } from "@/lib/launch/__fixtures__/words-page-32";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { PRO_FILE_CAP_PER_HOUR } from "@/lib/pro-files/protocol";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { SITE_URL } from "@/lib/site/metadata";
import { LEGAL_DRAFTS, filledPagesFault, firstLineThatDiffers, legalStateOf, liveLegalState, readDrafts, readLivePages, type LegalPages } from "./__fixtures__/legal-state";
import { legalOutline, termsEffectiveDay } from "./documents";
import { EARLIEST_NEW_TERMS_GAP_DAYS, NEW_TERMS_NOTICE_DAYS, effectiveDayOf, fillLegalDays, newTermsDayOf } from "./fill-days";

/**
 * The new terms and privacy page, waiting as drafts (Phase 31, LEGAL-01, LEGAL-02), and the guard on the two live ones.
 *
 * - The guard: each live page is today's, byte for byte, or exactly its draft with real days filled in. Nothing between.
 * - Each draft is the founder's own file with the words page's lines put in, and nothing else changed.
 * - Every number, plan and address in the drafts is the app's own, one case for each, so a number that moves in the code
 *   fails here by name until the page says the same.
 *
 * One line of each page holds a person's name, so no case compares or prints a whole page: a difference is given as a line's
 * number, and a sentence is looked for in the one line it stands on.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const { free: FREE, low: LOW, high: HIGH } = TIER_NAMES;

const drafts = readDrafts();
const linesOf = (page: string) => page.split("\n");
const countOf = (text: string, part: string) => text.split(part).length - 1;

/** The one line of a page that opens with these words. */
function lineOpening(page: string, lead: string): string {
  const found = linesOf(page).filter((line) => line.startsWith(lead));
  expect(found.length, `lines that open with "${lead}"`).toBe(1);
  return found[0];
}

/** The lines of the section whose heading opens so ("## 13."). */
function sectionLines(page: string, heading: string): string[] {
  const lines = linesOf(page);
  const from = lines.findIndex((line) => line.startsWith(`${heading} `));
  expect(from, `the section ${heading}`).toBeGreaterThanOrEqual(0);
  const to = lines.findIndex((line, at) => at > from && line.startsWith("## "));
  return lines.slice(from + 1, to === -1 ? undefined : to).filter((line) => line !== "");
}

describe("the guard: the live pages are today's, or the drafts filled in, and nothing between", () => {
  it("the two live pages in this checkout", () => {
    // Throws, in a plain sentence, when one page is new and the other is not.
    const state = liveLegalState();
    const fault = state === "filled" ? filledPagesFault(readLivePages(), drafts) : null;
    // Thrown rather than compared, so the whole sentence is what the failure says.
    if (fault !== null) throw new Error(fault);
  });

  const days = { noticeDay: "2027-01-05", newTermsDay: "2027-01-20" };
  const filled: LegalPages = { terms: fillLegalDays(drafts.terms, days), privacy: fillLegalDays(drafts.privacy, days) };

  it("takes the two drafts filled in, for the earliest new-terms day and for later ones", () => {
    expect(legalStateOf(filled)).toBe("filled");
    expect(filledPagesFault(filled, drafts)).toBeNull();
    const later = { noticeDay: "2027-02-20", newTermsDay: "2027-04-01" };
    expect(filledPagesFault({ terms: fillLegalDays(drafts.terms, later), privacy: fillLegalDays(drafts.privacy, later) }, drafts)).toBeNull();
  });

  it("refuses a draft put live as it is, and any slot left in either page", () => {
    expect(filledPagesFault(drafts, drafts)).toContain("content/legal/terms.md still holds the slot [NOTICE DAY]");
    expect(filledPagesFault({ ...filled, privacy: drafts.privacy }, drafts)).toContain("content/legal/privacy.md still holds the slot [NEW PRIVACY DAY]");
    expect(filledPagesFault({ ...filled, terms: filled.terms.replace("January 20, 2027", SLOTS.newTermsDay) }, drafts)).toContain(SLOTS.newTermsDay);
  });

  it("refuses a page edited by hand, naming the line by its number only", () => {
    for (const slug of ["terms", "privacy"] as const) {
      const lines = linesOf(filled[slug]);
      lines[9] = `${lines[9]} More.`;
      const fault = filledPagesFault({ ...filled, [slug]: lines.join("\n") }, drafts);
      expect(fault).toContain(`content/legal/${slug}.md was edited by hand: line 10 is not the draft's`);
      expect(filledPagesFault({ ...filled, [slug]: `${filled[slug]}\n` }, drafts)).toContain("was edited by hand");
    }
  });

  it("dates the privacy page the day after the terms, and refuses any other day on it", () => {
    expect([effectiveDayOf(filled.terms), effectiveDayOf(filled.privacy)]).toEqual(["2027-01-05", "2027-01-06"]);
    for (const day of ["January 5, 2027", "January 7, 2027", "January 20, 2027"]) {
      const other = { ...filled, privacy: filled.privacy.replace("January 6, 2027", day) };
      expect(filledPagesFault(other, drafts), day).toContain("content/legal/privacy.md is not dated the day after content/legal/terms.md");
    }
  });

  it("refuses new terms with too little notice, and two pages filled on different days", () => {
    const tooSoon = addDays(days.noticeDay, EARLIEST_NEW_TERMS_GAP_DAYS - 1);
    expect(tooSoon).toBe("2027-01-19");
    expect(filledPagesFault({ ...filled, terms: filled.terms.replace("January 20, 2027", "January 19, 2027") }, drafts)).toContain("too soon");
    const other = fillLegalDays(drafts.privacy, { noticeDay: "2027-01-06" });
    expect(filledPagesFault({ ...filled, privacy: other }, drafts)).toContain("is not dated the day after");
  });

  // Needs today's pages to stand beside a filled one, so it runs while they are still here.
  it.runIf(liveLegalState() === "frozen")("refuses one new page beside one of today's", () => {
    const today = readLivePages();
    expect(legalStateOf(today)).toBe("frozen");
    expect(() => legalStateOf({ ...today, terms: filled.terms })).toThrow("content/legal/terms.md has changed and content/legal/privacy.md has not");
    expect(() => legalStateOf({ ...today, privacy: filled.privacy })).toThrow("content/legal/privacy.md has changed and content/legal/terms.md has not");
  });
});

describe("the drafts wait, with their slots, and no page serves them", () => {
  it("the terms hold their two slots once each, on the dated line, and no other", () => {
    const dated = lineOpening(drafts.terms, "Effective date:");
    for (const slot of [SLOTS.noticeDay, SLOTS.newTermsDay]) {
      expect(countOf(drafts.terms, slot), slot).toBe(1);
      expect(dated).toContain(slot);
    }
    expect(drafts.terms.match(/\[[^\]\n]*\]/g)).toEqual([SLOTS.noticeDay, SLOTS.newTermsDay]);
  });

  it("the privacy page holds the slot for its own day once, on the dated line, and no other", () => {
    expect(lineOpening(drafts.privacy, "Effective date:")).toContain(SLOTS.newPrivacyDay);
    expect(drafts.privacy.match(/\[[^\]\n]*\]/g)).toEqual([SLOTS.newPrivacyDay]);
  });

  it("neither the server's reader, nor the build's list of files, nor any screen names a draft", () => {
    const files = ["lib/legal/read-document.ts", "next.config.ts"];
    const walk = (dir: string) => {
      for (const entry of readdirSync(join(REPO_ROOT, dir), { withFileTypes: true })) {
        const path = `${dir}/${entry.name}`;
        if (entry.isDirectory()) walk(path);
        else if (/\.(tsx?|mjs|css|json)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) files.push(path);
      }
    };
    walk("app");
    walk("components");
    expect(files.length).toBeGreaterThan(100);
    expect(files.filter((file) => /legal\/drafts\b(?!\.)|drafts\/(?:terms|privacy)/.test(readFileSync(join(REPO_ROOT, file), "utf8")))).toEqual([]);
  });
});

/** The founder's own files, found by name anywhere under `.planning/`, because a finished phase moves to the archive. */
function foundersFile(name: string): string {
  const look = (dir: string): string | null => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isFile() && entry.name === name) return path;
      const found = entry.isDirectory() ? look(path) : null;
      if (found) return found;
    }
    return null;
  };
  const path = look(join(REPO_ROOT, ".planning"));
  if (!path) throw new Error(`${name} was not found under .planning`);
  return readFileSync(path, "utf8");
}

/** A page with the one line that opens so written anew. */
function withLine(page: string, lead: string, write: (line: string) => string): string {
  const old = lineOpening(page, lead);
  return linesOf(page).map((line) => (line === old ? write(line) : line)).join("\n");
}

describe("each draft is the founder's own file with the words page's lines in it, and nothing else changed", () => {
  it("the terms: section 8's first paragraph and the Early users paragraph", () => {
    let expected = withLine(foundersFile("terms-draft.md"), "Plans start on ", () => wordsOf("T2"));
    expected = withLine(expected, "**Early users.**", () => wordsOf("T3"));
    expect(firstLineThatDiffers(drafts.terms, expected), "the first line that differs").toBeNull();
  });

  it("the privacy page: the dated line, one sentence of Your plan, what Resend sees, and Phase 32's four lines on what a shaper tells us", () => {
    const sentence = "We also keep any plan we've given you for nothing, and when it ends.";
    let expected = withLine(foundersFile("privacy-draft.md"), "Effective date:", () => wordsOf("P1"));
    expect(countOf(expected, sentence)).toBe(1);
    expected = expected.replace(sentence, () => wordsOf("P2"));
    expected = withLine(expected, "| Resend |", (row) => `${row.split(" | ").slice(0, -1).join(" | ")} | ${wordsOf("P3")} |`);
    // Phase 32 (D-10, D-12): V1 to V4 of that phase's words page. News and offers go only to a shaper who said yes.
    expected = withLine(expected, "**What you agreed to.**", (line) => `${wordsOf32("V1")}\n\n${line}`);
    expected = withLine(expected, "- To send you news and offers", () => wordsOf32("V2"));
    expected = withLine(expected, "| Neon |", (row) => `${row.split(" | ").slice(0, -1).join(" | ")} | ${wordsOf32("V3")} |`);
    expected = withLine(expected, "- **Email:**", () => wordsOf32("V4"));
    expect(firstLineThatDiffers(drafts.privacy, expected), "the first line that differs").toBeNull();
  });

  it("T1, T2 and T3 of the words page are lines of the terms, and P1, P2 and P3 stand in the privacy page", () => {
    for (const key of ["T1", "T2", "T3"]) expect(linesOf(drafts.terms).filter((line) => line === wordsOf(key)).length, key).toBe(1);
    expect(lineOpening(drafts.privacy, "Effective date:")).toBe(wordsOf("P1"));
    expect(lineOpening(drafts.privacy, "**Your plan.**")).toContain(wordsOf("P2"));
    expect(lineOpening(drafts.privacy, "| Resend |").endsWith(`${wordsOf("P3")} |`)).toBe(true);
  });

  it("the days go into the words page's own dated line and read back from it", () => {
    const terms = fillLegalDays(drafts.terms, { noticeDay: "2027-01-05", newTermsDay: "2027-01-20" });
    expect([effectiveDayOf(terms), newTermsDayOf(terms)]).toEqual(["2027-01-05", "2027-01-20"]);
  });
});

describe("the terms' facts are the app's", () => {
  const { terms } = drafts;
  const paidPlans = sectionLines(terms, "## 8.");
  const early = lineOpening(terms, "**Early users.**");

  it("15 sections, with today's headings in today's order", () => {
    const sections = legalOutline(terms).sections;
    expect(sections).toHaveLength(15);
    expect(sections).toEqual(legalOutline(readLivePages().terms).sections);
    expect(sections[0]).toBe("1. What the Service is");
    expect(sections.at(-1)).toBe("15. Contact");
  });

  it(`public and private boards: up to ${LIMITS.low.privateBoards} private on the ${LOW} plan, and only the ${HIGH} plan starts a board private`, () => {
    const paragraph = lineOpening(terms, "**Public and private boards.**");
    expect(paragraph).toContain(`On the ${LOW} plan a new board starts public, and you can have up to ${LIMITS.low.privateBoards} private boards.`);
    expect(paragraph).toContain(`On the ${FREE} plan, which is free, every new board you save is public.`);
    expect(FEATURES["private-by-default"]).toBe("high");
    expect(paragraph).toContain(`On the ${HIGH} plan a new board starts private`);
    expect(countOf(paragraph, "starts private")).toBe(1);
    expect(lineOpening(terms, "**Don't save what you can't share.**")).toContain(`on the ${FREE} or ${LOW} plan, where new boards start public.`);
  });

  it("stands where the Shop's paragraph stands today: between You own them and Don't save", () => {
    const leads = sectionLines(terms, "## 5.").map((line) => /^\*\*(.+?)\*\*/.exec(line)?.[1]);
    expect(leads).toEqual(["You own them.", "Public and private boards.", "Don't save what you can't share."]);
  });

  it(`refunds: in full within ${REFUND_DAYS} days of the first payment, once for each shaper`, () => {
    const refunds = lineOpening(terms, "- **Refunds.**");
    expect(refunds).toContain(`within ${REFUND_DAYS} days of your first payment and you get a full refund.`);
    expect(refunds).toContain("That's once for each shaper");
    expect(refunds).toContain(`Moving up doesn't start a new ${REFUND_DAYS} days.`);
  });

  it(`a failed payment has ${CARD_GRACE_DAYS} days, in both places`, () => {
    expect(lineOpening(terms, "- **If a payment fails.**")).toContain(`You keep your plan for ${CARD_GRACE_DAYS} days from the first failed payment`);
    expect(early).toContain(`because a failed payment wasn't fixed in its ${CARD_GRACE_DAYS} days`);
  });

  it(`half price: a plan started within ${HALF_PRICE_DAYS} days of launch day`, () => {
    expect(early).toContain(`within ${HALF_PRICE_DAYS} days of launch day, you pay half the normal price`);
    expect([...early.matchAll(/(\d+) days/g)].map((found) => Number(found[1]))).toEqual([HALF_PRICE_DAYS, HALF_PRICE_DAYS, HALF_PRICE_DAYS, CARD_GRACE_DAYS]);
  });

  it("the free month is one month of the plan the early users get", () => {
    expect(FREE_MONTHS).toBe(1);
    expect(early).toContain(`you have the ${LOW} plan free for one month from launch day.`);
  });

  it("the free month and a plan bought in it: the words page's paragraph, whole, and no other (D-08, D-13)", () => {
    expect(early).toBe(wordsOf("T3"));
    expect(linesOf(terms).filter((line) => /early user|free month/i.test(line))).toEqual([wordsOf("T3")]);
  });

  it(`new terms are told at least ${NEW_TERMS_NOTICE_DAYS} days ahead`, () => {
    expect(sectionLines(terms, "## 13.").join("\n")).toContain(`at least ${NEW_TERMS_NOTICE_DAYS} days before they take effect`);
  });

  it("19 bullet lines: 4 about the account, 5 things not to do, 10 about paid plans", () => {
    const bullets = (heading: string) => sectionLines(terms, heading).filter((line) => line.startsWith("- ")).length;
    expect([bullets("## 4."), bullets("## 7."), bullets("## 8.")]).toEqual([4, 5, 10]);
    expect(terms.match(/^- /gm)).toHaveLength(19);
  });

  it("the pricing page's address is the site's own", () => {
    const address = `${new URL(SITE_URL).host.replace(/^www\./, "")}${PRICING_ROUTE}`;
    expect(paidPlans[0]).toContain(`our pricing page (${address})`);
  });

  it("no launch date stands in the terms: they say launch day and point to the pricing page", () => {
    expect(countOf(terms, SLOTS.launchDay)).toBe(0);
    expect(paidPlans[0]).toBe(wordsOf("T2"));
    expect(terms.match(/(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}/g)).toHaveLength(1);
  });

  // The day named is today's page's, so it can only be compared while today's page is still live.
  it.runIf(liveLegalState() === "frozen")("the older terms are named by today's page's own day", () => {
    expect(lineOpening(terms, "Effective date:")).toContain(`Until then the Terms dated ${termsEffectiveDay(readLivePages().terms)} apply to you.`);
  });

  it.runIf(liveLegalState() === "frozen")("the older privacy page is named by today's page's own day", () => {
    expect(lineOpening(drafts.privacy, "Effective date:")).toContain(`Until then, our policy dated ${termsEffectiveDay(readLivePages().privacy)} applies.`);
  });

  it("LEGAL-01: a new price or a smaller plan is emailed 30 days ahead, starts only at a renewal, and can be cancelled first", () => {
    const price = lineOpening(terms, "- **Price changes.**");
    expect(price).toContain("Prices may change.");
    expect(price).toContain("we email you at least 30 days before the renewal the new price starts at");
    expect(price).toContain("You can cancel before then");
    const plan = lineOpening(terms, "- **Changes to what a plan includes.**");
    expect(plan).toContain("Which features are on which plan, and how many boards a plan saves, may change.");
    expect(plan).toContain("reaches you only at your next renewal, and we email you at least 30 days before");
    expect(plan).toContain("You can cancel before then");
  });

  it("LEGAL-02: Stripe takes the payment, the plan comes from us, and renewal, cancelling and refunds have a line each", () => {
    const pay = lineOpening(terms, "- **Who you pay.**");
    expect(pay).toContain("Your plan comes from us. Stripe, our payment provider, charges and collects every payment for it");
    expect(lineOpening(terms, "- **Renewal.**")).toContain("renews every month or every year, whichever you chose, until you cancel");
    expect(lineOpening(terms, "- **Cancelling.**")).toContain("You can cancel any time, online, in Your plan.");
    lineOpening(terms, "- **Refunds.**");
  });
});

describe("the privacy page's facts are the app's", () => {
  const { privacy } = drafts;

  it("11 sections, with today's headings in today's order", () => {
    const sections = legalOutline(privacy).sections;
    expect(sections).toHaveLength(11);
    expect(sections).toEqual(legalOutline(readLivePages().privacy).sections);
    expect(sections[0]).toBe("1. Who we are");
    expect(sections.at(-1)).toBe("11. Contact");
  });

  it("section 2's paragraphs, in order", () => {
    expect(sectionLines(privacy, "## 2.").map((line) => /^\*\*(.+?)\.\*\*/.exec(line)?.[1])).toEqual([
      "Account information",
      "Your designs",
      "Your brand",
      "Photos you trace",
      "Usage information",
      "Files we make for you",
      "Payment information",
      "Your plan",
      "What you told us",
      "What you agreed to",
      "Cookies",
      "What we don't collect",
    ]);
  });

  it(`up to ${LIMITS.low.privateBoards} private boards on the ${LOW} plan, and only the ${HIGH} plan starts a board private`, () => {
    const designs = lineOpening(privacy, "**Your designs.**");
    expect(designs).toContain(`The ${LOW} plan lets you have up to ${LIMITS.low.privateBoards} private boards.`);
    expect(designs).toContain(`On the ${FREE} and ${LOW} plans, new boards you save join the Shop`);
    expect(designs).toContain(`On the ${HIGH} plan a new board starts private`);
    expect(countOf(designs, "starts private")).toBe(1);
  });

  it(`the logo shows in the Shop on the ${HIGH} plan, and the page names the tick box that turns it off`, () => {
    expect(FEATURES["shop-logo"]).toBe("high");
    const brand = lineOpening(privacy, "**Your brand.**");
    expect(brand).toContain(`while you're on the ${HIGH} plan, it's shown small on the preview of each of your public boards in the Community Board Shop`);
    expect(brand.endsWith(`unless you turn off ${SHOP_COPY.logo.settingsLabel} in App Default Settings.`)).toBe(true);
  });

  it(`${PRO_FILE_CAP_PER_HOUR} files an hour`, () => {
    expect(lineOpening(privacy, "**Files we make for you.**")).toContain(`To hold each shaper to ${PRO_FILE_CAP_PER_HOUR} files an hour`);
  });

  it("the table of services has six rows, Stripe with its Link service among them", () => {
    const rows = linesOf(privacy).filter((line) => line.startsWith("| ")).map((line) => line.split(" | ")[0].slice(2));
    expect(rows).toEqual(["Service", "Clerk", "Neon", "Vercel", "Stripe, with its Link service", "Zoho", "Resend"]);
  });

  it("the database's row holds what the paying phase added: the plan, and what was agreed", () => {
    const row = lineOpening(privacy, "| Neon |");
    for (const kept of ["Your designs", "your brand", "account ID", "the record of files made for you", "your plan", "what you agreed to when you bought it", "what you told us"]) expect(row).toContain(kept);
  });

  it("Resend sees an email address when we email a notice, news or an offer, as sections 3 and 6 allow (D-05)", () => {
    expect(lineOpening(privacy, "| Resend |")).toContain("your email address when we email you a notice, news or an offer");
    expect(lineOpening(privacy, "- To send you news and offers")).toContain("Every one has an unsubscribe link");
    expect(lineOpening(privacy, "- **Email:**")).toContain("unsubscribe from news and offers with the link in any of them");
  });

  it("news and offers go only to a shaper who said yes, and the answer can be taken back in the app or by email (Phase 32, D-12)", () => {
    const why = lineOpening(privacy, "- To send you news and offers");
    expect(why).toContain("only if you said yes when we asked");
    expect(why).toContain(`in App Default Settings or by emailing ${CONTACT_ADDRESS}.`);
    expect(lineOpening(privacy, "- **Email:**")).toContain("or change your answer in App Default Settings");
    expect(privacy).not.toContain("where the law requires it");
  });

  it("the page says what is kept of a shaper's answers, and that it goes with the account (Phase 32, D-11, D-12)", () => {
    const told = lineOpening(privacy, "**What you told us.**");
    for (const kept of ["the plan you chose and the day", "your answer about email, the day you gave it", "the words you were shown"]) expect(told).toContain(kept);
    expect(told.endsWith("All of it is deleted with your account.")).toBe(true);
  });
});

describe("the word rules (D-01)", () => {
  for (const slug of ["terms", "privacy"] as const) {
    it(`${LEGAL_DRAFTS[slug]}: "plan" after every plan's name, no old free-month rule, nobody called a founder, no payment provider left unnamed`, () => {
      expect(planNameRuleBreaks(drafts[slug])).toEqual([]);
      expect(forbiddenPhrasesIn(drafts[slug])).toEqual([]);
      expect(/founder/i.test(drafts[slug])).toBe(false);
      expect(/\[PAYMENT PROVIDER\]/i.test(drafts[slug])).toBe(false);
    });
  }
});
