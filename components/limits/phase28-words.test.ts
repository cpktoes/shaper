/**
 * Every new or changed word of Phase 28, on one page for the founder, held to the code (plan 28-11, ruling 7; T-28-49).
 *
 * `phase28Words()` below is the list: every string a shaper or the founder can read because of this phase, with the screen
 * it shows on, who sees it and when, and what stood there before. Each string is built by the file that owns it, with
 * example numbers: the free plan at 2, 3 and 12 boards, the middle plan at 12 boards with 5 and with 20 private, the top
 * plan at 37, 94 and 100. Nothing here is a second copy of a word, except three things that are typed because no code
 * holds them any more, or exports them: what a place said before Phase 28 put "plan" after each plan's name (D-23), and
 * the label of the founder's own picker, which is read out of its file.
 *
 * The page is `28-WORDS.md`, found by its name anywhere under `.planning/`, because a finished phase moves to the archive.
 * The founder marks it up; the test then fails and says in one sentence which string to change, and where. A word changed
 * in the code and not on the page fails too.
 *
 * To write the page from the list after a word changes in the code:
 *
 *     WRITE_PHASE28_WORDS=1 npx vitest run components/limits/phase28-words.test.ts
 *
 * That rewrites everything from the "Every new or changed word" heading down. The founder's notes above it are never
 * touched. Without the variable the test only compares.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { YOUR_DATA_COPY } from "@/components/account/your-data-copy";
import { YOUR_BRAND_COPY } from "@/components/brand/your-brand-copy";
import {
  LIMIT_COPY,
  copyAskWords,
  copyWindowWords,
  nameBoxLineWords,
  overLineWords,
  privateWindowWords,
  publicAskWords,
  saveFileName,
  saveWindowWords,
  stripWords,
} from "@/components/limits/limit-copy";
import { LOCK_REFUSAL_FEATURES, LOCK_SUBJECT_FEATURE, LOCK_SUBJECTS, LOCK_COPY, lockedName, lockedNote, lockRefusal, lockWindowWords } from "@/components/locks/lock-copy";
import { PHOTO_GUIDE_COPY } from "@/components/outline/photo-guide-copy";
import { RACK_COPY, countedPrivateAllowance, rackCountText, rackHeadingFor, rackPrivateCountText } from "@/components/setup/rack-config";
import { roomOf, type BoardRoom } from "@/lib/entitlements/board-limits";
import { lockTierOf } from "@/lib/entitlements/lock";
import { LIMITS, TIER_IDS, TIER_NAMES, tierHas, type TierId } from "@/lib/entitlements/tier-table";
import { LONG_SHEET_ROLL_WIDTH_MM } from "@/lib/geometry/template";
import { formatMark } from "@/lib/geometry/measure-display";
import { boardFileName } from "@/lib/models/board-file";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { SHOP_COPY, saveBoxLead } from "@/lib/shop/shop-copy";

const PAGE_NAME = "28-WORDS.md";
const PHASE_FOLDER = "phases/28-saved-board-limits-that-never-take-a-board-away";
/** Everything from this heading down is the list; everything above it is the founder's to read and write in. */
const TABLES_HEADING = "## Every new or changed word, screen by screen";
const CHANGED_HEADING = "## Changed from the first draft";
/** What the "Before" column reads when nothing stood there. */
const NEW = "new";
const WRITE = process.env.WRITE_PHASE28_WORDS === "1";

/** The notes of the last column: whose wording a row already is. */
const YOUR_WORDS = "your own words";
const YOUR_PLAN_RULING = "your ruling: \"plan\" after the name";
const YOUR_COUNT_RULING = "your ruling: kept as it is";
const PLANNED = "set when the phase was planned";
const ELSEWHERE = "the app's own words, used here too";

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
  /** What stood in that place before this phase, or "new". */
  before: string;
  /** Whose wording it already is, or nothing. */
  note: string;
}

const { free: FAIR, low: GOOD, high: EPIC } = TIER_NAMES;
const ROLL = formatMark(LONG_SHEET_ROLL_WIDTH_MM, "imperial");

/** The server's answer for a plan holding these numbers, built by the rule's own function. */
const room = (tier: TierId, saved: number, privates = 0): BoardRoom =>
  roomOf(tier, LIMITS[tier], { saved, private: privates });

/**
 * A sentence as it read before Phase 28 put "plan" after each plan's name (D-23): the bare name, as Phase 27 wrote it.
 */
function beforePlan(words: string): string {
  let out = words;
  for (const name of Object.values(TIER_NAMES)) {
    out = out.replace(new RegExp(`\\b[Tt]he ${name} plan\\b`, "g"), name).replace(new RegExp(`\\b${name} [Pp]lan\\b`, "g"), name);
  }
  return out;
}

const listOf = (names: readonly string[]): string =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** The founder's picker's sixth choice, read out of the picker itself: it exports only the row. */
function unreadableChoiceLabel(): string {
  const source = readFileSync(fileURLToPath(new URL("../tier-picker.tsx", import.meta.url)), "utf8");
  const found = /value:\s*"unreadable",\s*label:\s*"([^"]+)"/.exec(source);
  if (!found) throw new Error("the picker's choice for a plan that can't be read was not found");
  return found[1];
}

/** The full list, screen by screen. */
export function phase28Words(): WordsEntry[] {
  const list: WordsEntry[] = [];
  let screen = "";
  const on = (name: string) => {
    screen = name;
  };
  const add = (place: string, who: string, words: string, before = NEW, note = "") => {
    list.push({ screen, place, who, words, before, note });
  };

  on("The strip on the design pages");
  const onNewBoard = "on a board not saved yet";
  add("The strip at the number", `${FAIR} with 3 boards, ${onNewBoard}`, stripWords(room("free", 3)).text);
  add("The strip over the number", `${FAIR} with 12 boards, ${onNewBoard}`, stripWords(room("free", 12)).text);
  add("The strip at the top plan's number", `${EPIC} with 100 boards, ${onNewBoard}`, stripWords(room("high", 100)).text);
  add("Its link to the pricing page", `${FAIR} and ${GOOD}, not ${EPIC}`, LIMIT_COPY.seePlans);
  add("Its cross, as a screen reader says it", "anyone the strip shows to", stripWords(room("free", 3)).dismissLabel);

  on("The full-rack window");
  const pressSave = "pressing Save on a new board";
  add("The title", `anyone with a full rack, ${pressSave}`, saveWindowWords(room("free", 3)).title);
  add("The words, at the number", `${FAIR} with 3 boards, ${pressSave}`, saveWindowWords(room("free", 3)).body);
  add("The words, over the number", `${FAIR} with 12 boards, ${pressSave}`, saveWindowWords(room("free", 12)).body);
  add("The words, on the top plan", `${EPIC} with 100 boards, ${pressSave}`, saveWindowWords(room("high", 100)).body);
  add(
    "The words, when the rack had room again by the time it was counted",
    "rarely: another device changed the rack at the same moment",
    saveWindowWords(room("free", 2)).body,
  );
  add("The first button", "everyone who meets the window", LIMIT_COPY.notNow);
  add("The second button", "a new board only", LIMIT_COPY.saveFile);
  add("The third button", "a new board only", LIMIT_COPY.myBoards);
  add("The fourth button", `${FAIR} and ${GOOD}, not ${EPIC}`, LIMIT_COPY.seePlans);
  add("The file's name from Save as a File, when the board has no name", "anyone pressing it", saveFileName(""), NEW, YOUR_WORDS);
  add("Under the buttons after Save as a File", "a board named Salt Fish", LIMIT_COPY.savedAsFile(boardFileName("Salt Fish")));
  add("Under the buttons if the browser won't make the file", "rarely", LIMIT_COPY.saveFileFailed);

  on("The box that names a new board");
  const naming = "the box that names a new board";
  for (const [tier, saved] of [["free", 1], ["low", 12], ["high", 37]] as const) {
    const words = nameBoxLineWords(saved, LIMITS[tier].savedBoards);
    if (words === null) throw new Error("the name box's line is missing under the number");
    add(`The line under the name, on the ${TIER_NAMES[tier]} plan`, `${TIER_NAMES[tier]} with ${saved} ${saved === 1 ? "board" : "boards"}, in ${naming}`, words);
  }
  const lead = saveBoxLead({
    live: true,
    unreadable: false,
    startsPrivate: tierHas("free", "private-by-default"),
    locked: !tierHas("free", "private-boards"),
    privateTierName: TIER_NAMES[lockTierOf("private-boards")],
    ownTierName: TIER_NAMES.free,
    allowance: countedPrivateAllowance({ limits: LIMITS.free, signedIn: true, planUnread: false }),
    used: null,
  });
  const shopLine = `${lead}${SHOP_COPY.saveBox.link}`;
  add("The Shop line under it", `${FAIR}, in ${naming}`, shopLine, beforePlan(shopLine), YOUR_PLAN_RULING);

  on("The Board Rack");
  const heading = (tier: TierId, saved: number) =>
    rackHeadingFor({ limits: LIMITS[tier], tier, savedOnRack: saved, savedElsewhere: 0, boardsOnRack: saved, kind: "hover" });
  /** The count alone, without the hint about pointing and dragging that follows it. */
  const count = (tier: TierId, saved: number) => heading(tier, saved).line.split(" · ")[0];
  for (const [tier, saved] of [["free", 2], ["free", 3], ["free", 12], ["low", 12], ["high", 37], ["high", 94], ["high", 100]] as const) {
    add(`The count beside the heading, ${TIER_NAMES[tier]} with ${saved}`, `${TIER_NAMES[tier]} with ${saved} saved boards`, count(tier, saved), rackCountText(saved));
  }
  const over = heading("free", 12).over;
  if (over === null) throw new Error("no line under the heading over the number");
  add("The line under the heading, over the number", `${FAIR} with 12 boards`, over.text, NEW, PLANNED);
  add("The words in that line that go to the pricing page", `${FAIR} and ${GOOD}, over the number`, over.linkWords ?? "");
  const topOver = overLineWords(room("high", 105)).text;
  add("The same line on the top plan, which has no plan above it", `${EPIC} with more than 100 boards (not reachable in the app today)`, topOver);
  const privates = rackPrivateCountText({ used: 20, limits: LIMITS.low, signedIn: true, planUnread: false });
  if (privates === null) throw new Error("the middle plan has no private count");
  add("The private count beside it, over the number", `${GOOD} with 20 private boards`, privates, privates, YOUR_COUNT_RULING);

  on("The window after a refused copy");
  const duplicate = "pressing Duplicate on the rack";
  add("The title", `anyone with a full rack, ${duplicate}`, copyWindowWords(room("free", 3), "Fish").title);
  add("The words, at the number", `${FAIR} with 3 boards, ${duplicate} on Fish`, copyWindowWords(room("free", 3), "Fish").body);
  add("The words, over the number", `${FAIR} with 12 boards, ${duplicate} on Fish`, copyWindowWords(room("free", 12), "Fish").body);
  add("The words, on the top plan", `${EPIC} with 100 boards, ${duplicate} on Fish`, copyWindowWords(room("high", 100), "Fish").body);
  add("The words, for a board with no name", `${FAIR} with 3 boards`, copyWindowWords(room("free", 3), "").body);
  add("The words, when the rack had room again by the time it was counted", "rarely", copyWindowWords(room("free", 2), "Fish").body);
  add("The first button", "everyone who meets the window", LIMIT_COPY.notNow);
  add("The second button", `${FAIR} and ${GOOD}, not ${EPIC}`, LIMIT_COPY.seePlans);

  on("The private-boards window");
  const goPrivate = "pressing Make Private on the rack";
  const atFive = privateWindowWords(room("low", 12, 5));
  const atTwenty = privateWindowWords(room("low", 12, 20));
  add("The title, at the number", `${GOOD} with 5 private boards, ${goPrivate}`, atFive.title);
  add("The words, at the number", `${GOOD} with 5 private boards, ${goPrivate}`, atFive.body);
  add("The title, over the number", `${GOOD} with 20 private boards, ${goPrivate}`, atTwenty.title);
  add("The words, over the number", `${GOOD} with 20 private boards, ${goPrivate}`, atTwenty.body);
  add("The words, when one was free again by the time they were counted", "rarely", privateWindowWords(room("low", 12, 4)).body);
  const dropped = privateWindowWords(room("free", 2));
  const planEnded = `a shaper whose plan dropped to ${FAIR} while the page was open`;
  add("The title, on a plan with no private boards", planEnded, dropped.title);
  add("The words, on a plan with no private boards", planEnded, dropped.body);
  add("The first button", "everyone who meets the window", LIMIT_COPY.notNow);
  add("The second button", GOOD, LIMIT_COPY.seePlans);

  on("The two boxes that ask first");
  const publicAsk = publicAskWords(20, LIMITS.low.privateBoards, "low", "Salt Fish");
  const manyPrivate = `${GOOD} with 20 private boards, pressing Make Public on Salt Fish`;
  add("Make Public, the title", manyPrivate, publicAsk.title);
  add("Make Public, the title for a board with no name", `${GOOD} with 20 private boards`, publicAskWords(20, LIMITS.low.privateBoards, "low", "").title);
  add("Make Public, the words", manyPrivate, publicAsk.body);
  add("Make Public, the confirm button", manyPrivate, publicAsk.confirm);
  add("Make Public, the cancel button", manyPrivate, publicAsk.cancel);
  const copyAsk = copyAskWords();
  const privateCopy = `${FAIR} or ${GOOD}, pressing Duplicate on a private board`;
  add("Duplicate, the title", privateCopy, copyAsk.title);
  add("Duplicate, the words", privateCopy, copyAsk.body, NEW, YOUR_WORDS);
  add("Duplicate, the confirm button", privateCopy, copyAsk.confirm, NEW, YOUR_WORDS);
  add("Duplicate, the cancel button", privateCopy, copyAsk.cancel, NEW, YOUR_WORDS);
  add("Make Public, inside the box if it doesn't go through", "rarely", SHOP_COPY.rack.publicFailed, NEW, ELSEWHERE);
  add("Duplicate, inside the box if it doesn't go through", "rarely", RACK_COPY.duplicateFailed, NEW, ELSEWHERE);

  importWords(on, add);
  rewordedWords(on, add);

  on("Only on your machine: See the App As");
  add("The new choice", "you, in App Default Settings on your own machine", unreadableChoiceLabel());
  return list;
}

type Add = (place: string, who: string, words: string, before?: string, note?: string) => void;

/** Import my designs, on the Your data page. */
function importWords(on: (screen: string) => void, add: Add): void {
  const all = YOUR_DATA_COPY.import;
  const choose = all.choose;
  const names = Array.from({ length: 40 }, (_, i) => `Board ${i + 1}`);
  const choosing = "choosing a file of two or more new boards";

  on("Import my designs");
  add(
    "What the file has, and the room for it",
    `${FAIR} with 2 boards, ${choosing}`,
    choose.countLine({ newBoards: 40, copies: 0, tier: "free", roomFor: 1 }),
    all.willAdd(40, names),
  );
  add(
    "The same line with no room left",
    `${FAIR} with 3 boards, a file of one new board`,
    choose.countLine({ newBoards: 1, copies: 0, tier: "free", roomFor: 0 }),
    all.willAdd(1, names.slice(0, 1)),
  );
  add("The same line with copies", `${GOOD} with 12 boards, copies ticked`, choose.countLine({ newBoards: 3, copies: 2, tier: "low", roomFor: 13 }));
  add("The same line with copies only", `${FAIR} with 2 boards, copies ticked`, choose.countLine({ newBoards: 0, copies: 2, tier: "free", roomFor: 1 }));
  add("After it, when the file holds more than fits", `${FAIR} with 2 boards, ${choosing}`, choose.makeRoom({ boards: 40, saved: 2, savedLimit: 3 })!);
  add("After it, for one board with no room left", `${FAIR} with 3 boards, a file of one new board`, choose.makeRoom({ boards: 1, saved: 3, savedLimit: 3 })!);
  add("After it, over the number", `${FAIR} with 12 boards, ${choosing}`, choose.makeRoom({ boards: 40, saved: 12, savedLimit: 3 })!);
  add("Over Import, before anything is added", `${FAIR} and ${GOOD}, ${choosing}`, choose.inShop(2));
  add("The same line for one board", `${FAIR} and ${GOOD}, choosing a file of one new board`, choose.inShop(1));
  add("How many are ticked", choosing, choose.chosenLine(1, 40));
  add("The first button over the list", choosing, choose.tickAll);
  add("The second button over the list", choosing, choose.untickAll);
  add("The link after the room", `${FAIR} and ${GOOD}, over the list`, choose.seePlans);
  add("The list's name, as a screen reader says it", choosing, choose.listLabel);
  add("After the line about one board already there", "with the list showing", choose.takesNoRoom(1), all.alreadyThere(1));
  add("After the line about several already there", "with the list showing", choose.takesNoRoom(3), all.alreadyThere(3));
  add("On a row that fits, as a private board", `${GOOD} with private boards left, a name the Shop can't show`, choose.comesPrivate);
  add("On a row that can't be ticked: no room", choosing, choose.rowReason("room", false));
  add("On a row that can't be ticked: its name", `${FAIR}, or ${GOOD} with 5 private boards`, choose.rowReason("name", false));
  add("On a row that can't be ticked: private boards used", `${FAIR} or ${GOOD}`, choose.rowReason("private-room", false));
  add("On a row that can't be ticked: no display name", "an account with no display name", choose.rowReason("private-room", true));
  add("Over a row's name box", "a row left out for its name", choose.renameHint);
  add("That box's name, as a screen reader says it", "a row named Fish", choose.renameLabel("Fish"));
  add("On Import while the server is asked again", "after a new name or a display name", choose.checking);

  const display = all.displayName;
  const noName = "an account with no display name, under the file";
  add("Why a display name is asked for", noName, display.lead);
  add("The field's label", noName, display.label, NEW, ELSEWHERE);
  add("Its button", noName, display.save, NEW, ELSEWHERE);
  for (const reason of ["taken", "empty", "reserved", "blocked-name", "failed"] as const) {
    add(`A refused name: ${reason}`, noName, display.refusal(reason), NEW, ELSEWHERE);
  }

  const left = all.leftOut;
  const after = "after Import, when boards could not come in";
  add("The heading over what was left out, one board", after, left.title(1));
  add("The same heading, several boards", after, left.title(6));
  add("Why: no room", after, left.reason("room", 6));
  add("Why: a name, one board", after, left.reason("name", 1));
  add("Why: names, several boards", after, left.reason("name", 2));
  add("Why: private boards, one board", after, left.reason("private-room", 1));
  add("Why: private boards, several boards", after, left.reason("private-room", 2));
}

/** Phase 27's words that say "plan" after a plan's name now (D-23). Nothing else in them changed. */
function rewordedWords(on: (screen: string) => void, add: Add): void {
  const reworded = (place: string, who: string, words: string, before = beforePlan(words)) =>
    add(place, who, words, before, YOUR_PLAN_RULING);
  /** The plans that meet a lock on this feature, and the visitor who sees the same. */
  const lockedOut = (tier: TierId) => listOf(["a visitor", ...TIER_IDS.slice(0, TIER_IDS.indexOf(tier)).map((t) => TIER_NAMES[t])]);

  on("Padlocked buttons and their windows");
  for (const subject of LOCK_SUBJECTS) {
    const title = lockWindowWords(subject, ROLL).title;
    reworded(`The window's title: ${subject}`, lockedOut(lockTierOf(LOCK_SUBJECT_FEATURE[subject])), title);
  }
  for (const tier of TIER_IDS) {
    const line = LOCK_COPY.priceLine(tier);
    if (line !== null) reworded(`The price line in a window for the ${TIER_NAMES[tier]} plan`, lockedOut(tier), line);
  }
  const camera = PHOTO_GUIDE_COPY.button;
  const traceTier = lockTierOf("photo-trace");
  reworded("The note when a mouse rests on a padlocked button (the Camera shown)", `on a computer, ${lockedOut(traceTier)}`, lockedNote(camera, "photo-trace"));
  reworded("What a screen reader says for one (the Camera shown)", lockedOut(traceTier), lockedName(camera, "photo-trace"));
  for (const feature of LOCK_REFUSAL_FEATURES) {
    reworded(`A refused file: ${feature}`, "a shaper whose plan has just ended", lockRefusal(feature));
  }
  reworded(
    "App Default Settings, YOUR BRAND, the line under the heading",
    lockedOut(lockTierOf("branding")),
    YOUR_BRAND_COPY.locked.comesWith(TIER_NAMES[lockTierOf("branding")]),
  );

  on("The pricing page");
  for (const tier of TIER_IDS) {
    const below = TIER_IDS[TIER_IDS.indexOf(tier) - 1];
    if (below !== undefined) reworded(`${TIER_NAMES[tier]}, above the list`, "everyone", PRICING_COPY.everythingIn(TIER_NAMES[below]));
  }
  for (const tier of TIER_IDS) {
    if (tier !== "free") reworded(`${TIER_NAMES[tier]}, the button`, "everyone", PRICING_COPY.choose(TIER_NAMES[tier]));
  }
  // Shortened by Phase 30 (plan 30-10, the founder: "shorten the pricing page and Your plan sentences too"). What it
  // read before Phase 28 is typed here as it stood, with the plan's name from the tier table: `beforePlan` can only
  // take the word "plan" back out of today's sentence, and today's sentence is no longer that one with "plan" in it.
  add(
    "The third promise, its words",
    "everyone",
    PRICING_COPY.promises.oneBoard.body(FAIR),
    `Take one month, print your template, then go back to ${FAIR}. Your boards stay.`,
    `${YOUR_PLAN_RULING}; shortened in Phase 30`,
  );
}

/** The closing list: what differs from the drawn examples and first drafts. */
const CHANGED_FROM_FIRST_DRAFT: readonly string[] = [
  "The strip over the number no longer starts with \"Your rack is full:\", so it fits two lines on a small phone.",
  "The private-boards window over the number no longer says \"Make another board public or delete one\", since one would not be enough there. It says what number to get under.",
  "The line under the rack's heading says \"open, edit and save as before\", not \"print as before\", which is your ruling: not every plan prints full size.",
  "Every sentence that names a plan says \"plan\" after the name, which is your ruling.",
];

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

const COLUMNS = ["Where it shows", "Who sees it, and when", "The new words", "Before this phase", "Note"] as const;

const INTRO = [
  "# Phase 28: every new word, for you to mark up",
  "",
  "Every row shows only once charging is turned on.",
  "With the switch off or at interim the app keeps today's words.",
  "Mark up any row, and the code is changed to match.",
  "",
  "Some rows are already settled, and the last column says so: the box before duplicating a private board",
  "and the file name \"Untitled Board\" are your own words. \"6 of 5 private boards used\" is your ruling,",
  "and so is the word \"plan\" after a plan's name wherever a sentence names one.",
  "",
  `The example numbers: ${FAIR} holds 2, 3 or 12 boards. ${GOOD} holds 12, with 5 or 20 private. ${EPIC} holds 37, 94 or 100.`,
  "",
  "",
].join("\n");

/** The tables, one per screen, and the closing list, as the page holds them. */
function pageBody(entries: readonly WordsEntry[]): string {
  const screens = [...new Set(entries.map((entry) => entry.screen))];
  const tables = screens.map((screen) => {
    const rows = entries
      .filter((entry) => entry.screen === screen)
      .map((entry) => `| ${[entry.place, entry.who, entry.words, entry.before, entry.note].join(" | ")} |`);
    return [`### ${screen}`, "", `| ${COLUMNS.join(" | ")} |`, "|---|---|---|---|---|", ...rows].join("\n");
  });
  const changed = CHANGED_FROM_FIRST_DRAFT.map((line) => `- ${line}`).join("\n");
  return `${TABLES_HEADING}\n\n${tables.join("\n\n")}\n\n${CHANGED_HEADING}\n\n${changed}\n`;
}

/** The page's rows, read off its tables. A row that is not five columns wide is returned as it is, so it can be named. */
function rowsOf(page: string): { entries: WordsEntry[]; broken: string[] } {
  const at = page.indexOf(TABLES_HEADING);
  const end = page.indexOf(CHANGED_HEADING);
  const entries: WordsEntry[] = [];
  const broken: string[] = [];
  let screen = "";
  for (const line of (at < 0 ? "" : page.slice(at, end < 0 ? undefined : end)).split("\n")) {
    const heading = /^### (.+)$/.exec(line);
    if (heading) screen = heading[1].trim();
    if (!line.startsWith("|") || /^\|[-| ]+\|$/.test(line)) continue;
    const cells = line.trim().slice(1, -1).split("|").map((cell) => cell.trim());
    if (cells.join("|") === COLUMNS.join("|")) continue;
    if (cells.length !== COLUMNS.length) {
      broken.push(line);
      continue;
    }
    const [place, who, words, before, note] = cells;
    entries.push({ screen, place, who, words, before, note });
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
    if (row.who !== entry.who) out.push(`"${name}" is seen by "${row.who}" on the page and by "${entry.who}" in the code.`);
    if (row.before !== entry.before) out.push(`"${name}" stood as "${row.before}" on the page and as "${entry.before}" in the list.`);
    if (row.note !== entry.note) out.push(`"${name}" is noted "${row.note}" on the page and "${entry.note}" in the list.`);
  }
  for (const row of page) {
    if (!code.some((entry) => same(row, entry))) {
      out.push(`The page's row "${row.screen}: ${row.place}" ("${row.words}") is no word of the code's.`);
    }
  }
  return out;
}

const WORDS = phase28Words();

if (WRITE) {
  const above = existsSync(PAGE_PATH) ? readFileSync(PAGE_PATH, "utf8").split(TABLES_HEADING)[0] : INTRO;
  writeFileSync(PAGE_PATH, `${above}${pageBody(WORDS)}`);
}

const PAGE = existsSync(PAGE_PATH) ? readFileSync(PAGE_PATH, "utf8") : "";

describe("28-WORDS.md is the code's own words, row for row", () => {
  it("the page is there", () => {
    expect(PAGE.length, `${PAGE_NAME} is missing: write it with WRITE_PHASE28_WORDS=1`).toBeGreaterThan(0);
  });

  it("the page and the code agree, row for row and word for word", () => {
    const { entries, broken } = rowsOf(PAGE);
    expect(broken, "a row on the page is not five columns wide").toEqual([]);
    expect(disagreements(entries, WORDS)).toEqual([]);
  });

  it("the closing list is on the page once, under its heading", () => {
    expect(PAGE.split(CHANGED_HEADING)).toHaveLength(2);
    for (const line of CHANGED_FROM_FIRST_DRAFT) expect(PAGE).toContain(`- ${line}`);
  });

  it("holds the sentence before a private board is copied (D-13) and the line over the number (D-15), in full", () => {
    expect(PAGE).toContain("This board is private. The copy will be in the Shop.");
    expect(PAGE).toContain(
      `The ${FAIR} plan saves 3 boards. You keep all 12, and they open, edit and save as before. To save a new one, get under 3 or see plans.`,
    );
  });

  it("the comparison says what is wrong when the page and the code differ", () => {
    const [first, second] = WORDS;
    expect(disagreements(WORDS, WORDS)).toEqual([]);
    expect(disagreements([{ ...first, words: "Something else" }], [first])).toEqual([
      `"${first.screen}: ${first.place}" reads "Something else" on the page and "${first.words}" in the code.`,
    ]);
    expect(disagreements([], [first])).toHaveLength(1);
    expect(disagreements([first, second], [first])).toHaveLength(1);
  });
});

describe("what the list may say", () => {
  it("every row names a screen, a place, who sees it and some words, and no place twice on one screen", () => {
    for (const entry of WORDS) {
      for (const value of [entry.screen, entry.place, entry.who, entry.words, entry.before]) {
        expect(value.trim(), JSON.stringify(entry)).not.toBe("");
        expect(value, JSON.stringify(entry)).not.toMatch(/\||\n/);
      }
    }
    const places = WORDS.map((entry) => `${entry.screen} / ${entry.place}`);
    expect(places.filter((place, i) => places.indexOf(place) !== i)).toEqual([]);
  });

  it("every plan's name is the tier table's own capitals, and in a sentence is followed by the word plan (D-23)", () => {
    const names = Object.values(TIER_NAMES);
    for (const entry of WORDS) {
      for (const name of names) {
        const anyCase = [...`${entry.words} ${entry.who}`.matchAll(new RegExp(`\\b${name}\\b`, "gi"))].map((m) => m[0]);
        // "good" in plain English is a word; a plan is only ever written in the table's capitals.
        expect(anyCase.filter((found) => found !== name), entry.words).toEqual([]);
        expect(entry.words, entry.place).not.toMatch(new RegExp(`\\b${name}\\b(?! [Pp]lan\\b)`));
      }
    }
  });

  it("no row holds a larger number in front of \"of\" than behind it, except the private count the founder kept (D-20, D-24)", () => {
    const offenders = WORDS.filter((entry) => {
      return [...entry.words.matchAll(/(\d+) of (\d+)/g)].some(([, have, limit]) => Number(have) > Number(limit));
    });
    expect(offenders.map((entry) => [entry.words, entry.note])).toEqual([["20 of 5 private boards used", YOUR_COUNT_RULING]]);
  });

  it("the plain check of the sentence before D-23 takes the word plan out and nothing else", () => {
    expect(beforePlan(`The ${GOOD} plan is $6 a month.`)).toBe(`${GOOD} is $6 a month.`);
    expect(beforePlan(`Trace a Photo: ${GOOD} plan`)).toBe(`Trace a Photo: ${GOOD}`);
    expect(beforePlan(`Choose ${EPIC} Plan`)).toBe(`Choose ${EPIC}`);
    expect(beforePlan("To save this one, delete a board.")).toBe("To save this one, delete a board.");
  });

  it("every word of the limit's own file is on the page", () => {
    const said = WORDS.map((entry) => entry.words).join("\n");
    for (const [key, value] of Object.entries(LIMIT_COPY)) {
      if (typeof value === "string") expect(said, key).toContain(value);
    }
  });
});
