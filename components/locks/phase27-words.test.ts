/**
 * Every new word of Phase 27, on one page for the founder, held to the code (plan 27-09, ruling 7; T-27-37).
 *
 * `phase27Words()` below is the list: every string a shaper or the founder can read because of this phase, with the
 * screen it shows on, who sees it and when, and what stands there today. Each string is built by the file that owns it,
 * with real values (the tiers' names and prices from the tier table, the plotter roll's width as each system writes it),
 * so nothing here is a second copy of a word.
 *
 * The page is `27-WORDS.md`, found by its name anywhere under `.planning/`, because a finished phase moves to the archive
 * (the way `components/guide/words/read-words-page.ts` finds Phase 18's). The founder marks it up; the test then fails
 * and says in one sentence which string to change, and where. A word changed in the code and not on the page fails too.
 *
 * To write the page from the list after a word changes in the code:
 *
 *     WRITE_PHASE27_WORDS=1 npx vitest run components/locks/phase27-words.test.ts
 *
 * That rewrites only the tables, everything under the "Every new word" heading. The founder's notes above it are never
 * touched. Without the variable the test only compares.
 *
 * The list lives in a test file on purpose: it reads the Stripe price list for the two products' names, and
 * `lib/entitlements/names-source.test.ts` lets no page or component do that.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { THREE_D_COPY } from "@/components/3d/three-d-copy";
import { rackPrivateCountText } from "@/components/setup/rack-config";
import { YOUR_BRAND_COPY } from "@/components/brand/your-brand-copy";
import { PHOTO_GUIDE_COPY } from "@/components/outline/photo-guide-copy";
import { PAGE2_MARK_LOOK } from "@/components/print-sheets/order-form-page-2";
import { PAGE_MARK_DESIGNED, PAGE_MARK_SITE, pageMarkTitle, pageOfText } from "@/components/print-sheets/order-form-words";
import { BOTTOM_SHEET_COPY } from "@/components/summary/bottom-sheet-draw";
import { PRODUCTS } from "@/lib/billing/stripe-catalog";
import { lockTierOf } from "@/lib/entitlements/lock";
import { LIMITS, TIER_IDS, TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId, type TierId } from "@/lib/entitlements/tier-table";
import { formatMark } from "@/lib/geometry/measure-display";
import { LONG_SHEET_LOCKED_CAPTION, LONG_SHEET_ROLL_WIDTH_MM, longSheetCaption } from "@/lib/geometry/template";
import { monthOfYearText, priceText } from "@/lib/pricing/price-text";
import { boardsBullet, cellText, PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { buildPricingModel, type PricingBullet, type PricingRow } from "@/lib/pricing/pricing-model";
import { SHOP_COPY, saveBoxLead } from "@/lib/shop/shop-copy";
import {
  LOCK_COPY,
  LOCK_REFUSAL_FEATURES,
  LOCK_SUBJECT_FEATURE,
  LOCK_SUBJECTS,
  lockedName,
  lockedNote,
  lockRefusal,
  lockWindowWords,
  type LockRefusalFeature,
  type LockSubject,
} from "./lock-copy";

const PAGE_NAME = "27-WORDS.md";
/** Everything under this heading is the list; everything above it is the founder's to read and write in. */
const TABLES_HEADING = "## Every new word, screen by screen";
/** What the last column reads when nothing stands there today. */
const NOTHING = "nothing";
const WRITE = process.env.WRITE_PHASE27_WORDS === "1";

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
  /** Today's words in that place, or null. */
  today: string | null;
}

const { free: FAIR, low: GOOD, high: EPIC } = TIER_NAMES;
const ROLL = formatMark(LONG_SHEET_ROLL_WIDTH_MM, "imperial");
const ROLL_METRIC = formatMark(LONG_SHEET_ROLL_WIDTH_MM, "metric");

const listOf = (names: readonly string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** The tiers whose shapers meet a lock on this subject, and the visitor who sees the same. */
function lockedOut(subject: LockSubject): string {
  const has = TIER_IDS.indexOf(lockTierOf(LOCK_SUBJECT_FEATURE[subject]));
  return listOf(["a visitor", ...TIER_IDS.slice(0, has).map((tier) => TIER_NAMES[tier])]);
}

/** The full list, in the order a shaper would meet the words. */
export function phase27Words(): WordsEntry[] {
  const list: WordsEntry[] = [];
  let screen = "";
  const on = (name: string) => {
    screen = name;
  };
  const add = (place: string, who: string, words: string, today: string | null = null) => {
    list.push({ screen, place, who, words, today });
  };
  /** One lock window: its title, then its sentence with the price. */
  const lockWindow = (button: string, subject: LockSubject, who = lockedOut(subject), today: string | null = null) => {
    const words = lockWindowWords(subject, ROLL);
    add(`${button}, the window's title`, who, words.title, today);
    add(`${button}, the window's sentence`, who, words.body);
  };

  on("Every padlocked button");
  add("The quiet button in the small window", "anyone who presses a padlocked button", LOCK_COPY.notNow);
  add("The main button, which goes to the pricing page", "anyone who presses a padlocked button", LOCK_COPY.seePlans);
  add("The line under the window's words", "a visitor only", `${LOCK_COPY.visitor.question} ${LOCK_COPY.visitor.signIn}`);
  // The app's usual heading over that card, which stood here before D-23. Typed here: it is the sign-in card's own default.
  add("The heading over the sign-in card, from that line", "a visitor only", LOCK_COPY.visitor.signInHeading, "Sign in to save your boards");
  add(
    "The note when a mouse rests on it (the Camera shown here; every padlocked button follows it)",
    `on a computer, ${lockedOut("photo-trace")}`,
    lockedNote(PHOTO_GUIDE_COPY.button, "photo-trace"),
    PHOTO_GUIDE_COPY.button,
  );
  add(
    "The name a screen reader says (the Camera shown here; every padlocked button follows it)",
    lockedOut("photo-trace"),
    lockedName(PHOTO_GUIDE_COPY.button, "photo-trace"),
    PHOTO_GUIDE_COPY.button,
  );

  on("TEMPLATE");
  lockWindow("The Camera", "photo-trace");

  on("Print Template");
  lockWindow("Print, with the Full Sized Template picked", "full-size-template");
  lockWindow("Print, with the Paper Saver picked", "paper-saver");
  add("The line on the One Long Sheet's card", lockedOut("long-sheet"), longSheetCaption("imperial"), LONG_SHEET_LOCKED_CAPTION);
  lockWindow("Download PDF, with the One Long Sheet picked", "long-sheet");
  add(
    "The same sentence for a shaper who works in Metric",
    `${lockedOut("long-sheet")}, in Metric`,
    lockWindowWords("long-sheet", ROLL_METRIC).body,
  );

  on("RAILS, View Full Sized");
  lockWindow("Print", "full-size-rail");
  // The sentence a phone shows everywhere else, which stood here before D-23. Typed here: it is written in the view itself.
  add(
    "The line over the drawing on a phone held upright, while Print has a padlock",
    `${lockedOut("full-size-rail")}, on a phone`,
    LOCK_COPY.lockedRailCaption,
    "Shown smaller than actual size — tap Print for the full-sized rail.",
  );

  on("Opening a .brd file");
  lockWindow("Open as a Board", "brd-open");

  on("3D");
  lockWindow("Export .brd File", "brd-export");
  lockWindow("Export STEP File", "step-export", lockedOut("step-export"), THREE_D_COPY.exportCadLocked);
  lockWindow("Export 3D .dxf File", "dxf-export", lockedOut("dxf-export"), THREE_D_COPY.exportCadLocked);

  on("App Default Settings, YOUR BRAND");
  add(
    "The line under the heading",
    lockedOut("branding"),
    YOUR_BRAND_COPY.locked.comesWith(TIER_NAMES[lockTierOf("branding")]),
    YOUR_BRAND_COPY.locked.notPremium,
  );
  add("The padlocked button", lockedOut("branding"), YOUR_BRAND_COPY.locked.addLogo);
  lockWindow("Add Your Logo", "branding");

  on("The Board Rack");
  // A visitor has no saved boards, so only a signed-in shaper's rack can offer it.
  const signedInBelow = FAIR;
  add("A new padlocked row in a board's menu", `${signedInBelow}, on a board that is in the Shop`, SHOP_COPY.rack.makePrivate);
  lockWindow("Make Private", "private-boards", signedInBelow);
  // D-28 and D-29. The mark's word is drawn in capitals by its class.
  const privateBoards = "every shaper, on a private board, on the live site too";
  add("The tag after a private board's name, beside a crossed-out globe", privateBoards, SHOP_COPY.mark.privateWord.toUpperCase());
  add("The note when a mouse rests on the tag, and what a screen reader says", privateBoards, SHOP_COPY.mark.private);
  const counted = rackPrivateCountText({ used: 2, limits: LIMITS.low, signedIn: true, planUnread: false });
  if (counted === null) throw new Error("no plan counts its private boards apart from its saved boards");
  add("On the line beside the heading, how many of the private boards are used", GOOD, counted);

  on("The design pages, beside Save");
  add(
    "The word beside the crossed-out globe",
    `${privateBoards}; in a window 1120 dots wide or more (the globe alone below that, and on a phone)`,
    SHOP_COPY.mark.privateWord.toUpperCase(),
  );
  add("The note when a mouse rests on it, and what a screen reader says", privateBoards, SHOP_COPY.mark.pagePrivate);

  on("The save box");
  const lead = (input: { unreadable?: boolean; locked?: boolean }) =>
    `${saveBoxLead({
      live: true,
      unreadable: input.unreadable ?? false,
      locked: input.locked ?? false,
      tierName: TIER_NAMES[lockTierOf("private-boards")],
    })}${SHOP_COPY.saveBox.link}`;
  const leadToday = `${SHOP_COPY.saveBox.lead}${SHOP_COPY.saveBox.link}`;
  add("The line under the board's name", FAIR, lead({ locked: true }), leadToday);
  add("The same line, on the plan with some private boards", GOOD, lead({}), leadToday);
  add("The same line, when a shaper's plan can't be read for a moment", "any signed-in shaper, rarely", lead({ unreadable: true }), leadToday);

  on("When a visitor presses Print");
  const visitorPrints = "a visitor printing anything the free plan includes";
  add("The window's title", visitorPrints, LOCK_COPY.print.title, null);
  add("The window's sentence", visitorPrints, LOCK_COPY.print.body);
  add("The first button", visitorPrints, LOCK_COPY.print.signIn);
  add("The second button", visitorPrints, LOCK_COPY.print.signUp);
  add("The heading over the sign-in card, from the first button", visitorPrints, LOCK_COPY.print.signInHeading);
  add("The heading over the sign-in card, from the second button", visitorPrints, LOCK_COPY.print.signUpHeading);

  on("The order form, on screen and on paper");
  const freeSheet = `a visitor and ${FAIR}`;
  const address = PAGE_MARK_SITE.text;
  add("The foot of every page", freeSheet, `${PAGE_MARK_DESIGNED} ${address} · ${pageOfText(1, 2)}`, `${address} · ${pageOfText(1, 2)}`);
  // The two bottom sheets only a big or busy board prints. The foot prints its title in capitals.
  const footTitle = (title: string) => pageMarkTitle(title, "designed", 5, 6, PAGE2_MARK_LOOK).toUpperCase();
  for (const title of [BOTTOM_SHEET_COPY.marksPageTitle, BOTTOM_SHEET_COPY.notesPageTitle]) {
    const short = footTitle(title);
    add(`The title at the foot of the ${title.split(" · ")[1]} sheet`, `${freeSheet}, on a board whose bottom takes extra sheets`, short, title.toUpperCase());
  }

  on("When a plan ends while the page is open");
  const refusedToday: Record<LockRefusalFeature, string> = {
    "brd-export": THREE_D_COPY.exportBrdLocked,
    "step-export": THREE_D_COPY.exportCadLocked,
    "dxf-export": THREE_D_COPY.exportCadLocked,
    "long-sheet": LONG_SHEET_LOCKED_CAPTION,
  };
  const refusedPlace: Record<LockRefusalFeature, string> = {
    "brd-export": "3D, under Export .brd File",
    "step-export": "3D, under Export STEP File",
    "dxf-export": "3D, under Export 3D .dxf File",
    "long-sheet": "Print Template, under the One Long Sheet",
  };
  for (const feature of LOCK_REFUSAL_FEATURES) {
    add(refusedPlace[feature], "a shaper whose plan has just ended", lockRefusal(feature), refusedToday[feature]);
  }

  on("The foot of every page of the site");
  add("A new link before Terms and Privacy", "everyone", PRICING_COPY.footerLink);

  pricingPage(on, add);

  on("Your own picker, See the App As");
  // The three stand-in names the picker carried until this phase. They are gone from the code, so they are typed here.
  const pickerToday: Record<TierId, string> = { free: "Free", low: "Low tier", high: "High tier" };
  const nth: Record<TierId, string> = { free: "The first plan", low: "The second plan", high: "The third plan" };
  for (const tier of TIER_IDS) add(nth[tier], "you, on your own machine", TIER_NAMES[tier], pickerToday[tier]);

  on("A card receipt from Stripe");
  const productToday: Record<string, string> = { low: "Low tier", high: "High tier" };
  for (const product of PRODUCTS) {
    add(`The ${TIER_NAMES[product.tier as PaidTierId]} plan's line`, "a paying shaper, once you have run the catalogue command", product.name, productToday[product.tier]);
  }
  return list;
}

/** Every word of the pricing page, from the model the page itself draws. */
function pricingPage(on: (screen: string) => void, add: (place: string, who: string, words: string, today?: string | null) => void): void {
  const model = buildPricingModel();
  const everyone = "everyone";
  const heard = "heard by a screen reader, not drawn";
  const nameOf = (tier: TierId) => TIER_NAMES[tier];

  on("The pricing page, top and foot");
  add("The browser tab", everyone, PRICING_COPY.pageTitle);
  add("The headline", everyone, PRICING_COPY.headline);
  add("The line under it", everyone, PRICING_COPY.lead);
  add("The switch's name", heard, PRICING_COPY.interval.label);
  add("The switch, its first side (the one it opens on)", everyone, PRICING_COPY.interval.month);
  add("The switch, its second side", everyone, `${PRICING_COPY.interval.year} ${PRICING_COPY.interval.yearNote}`);
  add("Under the cards", everyone, PRICING_COPY.tax);
  const { cancel, boards, oneBoard } = PRICING_COPY.promises;
  add("The first promise", everyone, cancel.title);
  add("The first promise, its words", everyone, cancel.body);
  add("The second promise", everyone, boards.title);
  add("The second promise, its words", everyone, boards.body);
  add("The third promise", everyone, oneBoard.title);
  add("The third promise, its words", everyone, oneBoard.body(FAIR));

  on("The pricing page, the three cards");
  const bulletWords = (bullet: PricingBullet, roll: string): string => {
    if (bullet.boards) return boardsBullet(bullet.boards);
    const words = PRICING_COPY.bullets[bullet.key as keyof typeof PRICING_COPY.bullets];
    return typeof words === "function" ? words(roll) : words;
  };
  for (const card of model.cards) {
    const { name, tier, cents } = card;
    add(`${name}, the band`, everyone, name);
    if (cents) {
      add(`${name}, the price`, "with Monthly picked", `${priceText(cents.month)} ${PRICING_COPY.aMonth}`);
      add(`${name}, under the price`, "with Monthly picked", PRICING_COPY.orAYear(priceText(cents.year)));
      add(`${name}, the yearly price`, "with Yearly picked", `${priceText(cents.year)} ${PRICING_COPY.aYear}`);
      add(`${name}, under the yearly price`, "with Yearly picked", PRICING_COPY.aMonthPaidYearly(monthOfYearText(cents.year)));
    } else {
      add(`${name}, the price`, everyone, PRICING_COPY.free);
      add(`${name}, under the price`, everyone, PRICING_COPY.noCard);
    }
    add(`${name}, its one line`, everyone, PRICING_COPY.cardLine[tier]);
    if (card.below) add(`${name}, above the list`, everyone, PRICING_COPY.everythingIn(card.below));
    card.bullets.forEach((bullet, at) => {
      const words = bulletWords(bullet, ROLL);
      const metric = bulletWords(bullet, ROLL_METRIC);
      add(`${name}, list item ${at + 1}`, words === metric ? everyone : "everyone, in Imperial", words);
      if (words !== metric) add(`${name}, list item ${at + 1} in Metric`, "everyone, in Metric", metric);
    });
    add(`${name}, the button`, everyone, cents ? PRICING_COPY.choose(name) : PRICING_COPY.start);
  }
  add("Under a Choose button once it is pressed", "everyone, until payment is built", PRICING_COPY.notOpen);
  add("In place of the button on a shaper's own plan", "a signed-in shaper", PRICING_COPY.yourPlan);

  on("The pricing page, the full table");
  const table = PRICING_COPY.table;
  add("The heading", everyone, table.heading);
  add("The first column's heading", heard, table.whatColumn);
  model.groups.forEach((group, groupAt) => {
    add(`Group ${groupAt + 1}, its name`, everyone, table.groups[group.key]);
    group.rows.forEach((row, rowAt) => addRow(`Group ${groupAt + 1}, row ${rowAt + 1}`, row));
  });
  add("A tick", heard, table.included);
  add("A dash, where a plan does not have it", "everyone", table.notIncludedMark);
  add("The same dash", heard, table.notIncluded);

  /** A row's own words, then each value it reads, under the plans that read it. */
  function addRow(place: string, row: PricingRow): void {
    const source = table.rows[row.key];
    const ticked = TIER_IDS.filter((tier) => row.cells[tier].kind === "tick").map(nameOf);
    const values = new Map<string, string[]>();
    for (const tier of TIER_IDS) {
      const cell = row.cells[tier];
      if (cell.kind === "tick" || cell.kind === "blank") continue;
      const text = cellText(cell);
      values.set(text, [...(values.get(text) ?? []), nameOf(tier)]);
    }
    const who = ticked.length > 0 ? `everyone; ticked for ${listOf(ticked)}` : everyone;
    add(place, who, typeof source === "function" ? source(ROLL) : source);
    if (typeof source === "function") add(`${place}, in Metric`, "everyone, in Metric", source(ROLL_METRIC));
    for (const [text, tiers] of values) add(`${place}, under ${listOf(tiers)}`, everyone, text);
  }
}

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

const PAGE_PATH = findPage(PLANNING);

const COLUMNS = ["Where it shows", "Who sees it, and when", "The new words", "Today's words"] as const;

/** The tables, one per screen, as the page holds them. */
function tablesText(entries: readonly WordsEntry[]): string {
  const screens = [...new Set(entries.map((entry) => entry.screen))];
  const tables = screens.map((screen) => {
    const rows = entries
      .filter((entry) => entry.screen === screen)
      .map((entry) => `| ${[entry.place, entry.who, entry.words, entry.today ?? NOTHING].join(" | ")} |`);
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
    const [place, who, words, today] = cells;
    entries.push({ screen, place, who, words, today: today === NOTHING ? null : today });
  }
  return { entries, broken };
}

/** Everything the page and the code disagree on, each in one plain sentence. */
function disagreements(page: readonly WordsEntry[], code: readonly WordsEntry[]): string[] {
  const out: string[] = [];
  const same = (a: WordsEntry, b: WordsEntry) => a.screen === b.screen && a.place === b.place;
  const read = (words: string | null) => (words === null ? "nothing" : `"${words}"`);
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
    if (row.who !== entry.who) out.push(`"${name}" is seen by "${row.who}" on the page and by "${entry.who}" in the code.`);
    if (row.today !== entry.today) out.push(`"${name}" stands in for ${read(row.today)} on the page and for ${read(entry.today)} in the code.`);
  }
  for (const row of page) {
    if (!code.some((entry) => same(row, entry))) {
      out.push(`The page's row "${row.screen}: ${row.place}" ("${row.words}") is no word of the code's.`);
    }
  }
  return out;
}

/** A tier's name in anything but its capitals, standing alone as a word. */
function wrongCase(text: string): string[] {
  const names = TIER_IDS.map((tier) => TIER_NAMES[tier]);
  return (text.match(new RegExp(`\\b(?:${names.join("|")})\\b`, "gi")) ?? []).filter((found) => !names.includes(found as never));
}

const WORDS = phase27Words();

// Rewrites the page's tables and leaves everything above them alone, before the page is read below. Only when asked to.
if (WRITE) {
  if (!PAGE_PATH) throw new Error(`${PAGE_NAME} was not found under .planning; make an empty one in the phase's folder first`);
  const before = readFileSync(PAGE_PATH, "utf8");
  const at = before.indexOf(TABLES_HEADING);
  const above = (at < 0 ? before : before.slice(0, at)).trimEnd();
  writeFileSync(PAGE_PATH, `${above}\n\n${tablesText(WORDS)}`);
}

describe("every new word of the phase, on the founder's page and in the code", () => {
  const page = PAGE_PATH ? readFileSync(PAGE_PATH, "utf8") : "";

  it("finds the page", () => {
    expect(PAGE_PATH, `${PAGE_NAME} is under .planning`).not.toBeNull();
    expect(page).toContain(TABLES_HEADING);
  });

  it("the page and the code agree, row for row and word for word", () => {
    const { entries, broken } = rowsOf(page);
    expect(broken, "every row has its four columns").toEqual([]);
    expect(entries.length).toBeGreaterThan(100);
    expect(disagreements(entries, WORDS)).toEqual([]);
  });

  it("no new word holds an em dash or a mark that would break its row, and no two rows of a screen name one place", () => {
    for (const { place, who, words, today } of WORDS) {
      expect(words, place).not.toContain("—");
      for (const text of [place, who, words, today ?? ""]) {
        expect(text, place).not.toMatch(/[|\n]/);
        expect(text, place).toBe(text.trim());
      }
      expect(words, place).not.toBe("");
    }
    const places = WORDS.map(({ screen, place }) => `${screen}: ${place}`);
    expect(places.filter((name, at) => places.indexOf(name) !== at)).toEqual([]);
  });

  it("every tier's name is the stored capitals, in the list and in every row of the page", () => {
    for (const { place, who, words } of [...WORDS, ...rowsOf(page).entries]) {
      for (const text of [place, who, words]) expect(wrongCase(text), text).toEqual([]);
    }
    for (const tier of TIER_IDS) expect(WORDS.some(({ words }) => words.includes(TIER_NAMES[tier])), tier).toBe(true);
  });

  it("holds every lock, every price and both products", () => {
    const words = WORDS.map((entry) => entry.words);
    for (const subject of LOCK_SUBJECTS) {
      expect(words, subject).toContain(lockWindowWords(subject, ROLL).title);
      expect(words, subject).toContain(lockWindowWords(subject, ROLL).body);
    }
    for (const price of Object.values(TIER_PRICE_CENTS)) {
      for (const cents of [price.month, price.year]) expect(words.some((text) => text.startsWith(`${priceText(cents)} a `))).toBe(true);
    }
    for (const product of PRODUCTS) expect(words).toContain(product.name);
    expect(words.filter((text) => text.includes(ROLL_METRIC)).length).toBeGreaterThanOrEqual(2);
  });

  it("shows each of the two shortened foot titles really shortened", () => {
    const feet = WORDS.filter(({ place }) => place.startsWith("The title at the foot"));
    expect(feet).toHaveLength(2);
    for (const { words, today } of feet) {
      expect(today!.endsWith(words)).toBe(true);
      expect(words.length).toBeLessThan(today!.length);
    }
  });

  it("the check itself catches a changed word, a missing row, a row of its own and a name in lower case", () => {
    const [first, ...rest] = WORDS;
    expect(disagreements(WORDS, WORDS)).toEqual([]);
    expect(disagreements([{ ...first, words: "Maybe Later" }, ...rest], WORDS)).toEqual([
      `"${first.screen}: ${first.place}" reads "Maybe Later" on the page and "${first.words}" in the code.`,
    ]);
    expect(disagreements(rest, WORDS)).toHaveLength(1);
    expect(disagreements([...WORDS, { ...first, place: "Somewhere else" }], WORDS)).toHaveLength(1);
    expect(rowsOf(`${TABLES_HEADING}\n\n${tablesText(WORDS)}`).entries).toEqual(WORDS);
    expect(wrongCase(`Comes with ${GOOD.toLowerCase()}.`)).toEqual([GOOD.toLowerCase()]);
    expect(wrongCase(`Comes with ${EPIC}.`)).toEqual([]);
  });
});
