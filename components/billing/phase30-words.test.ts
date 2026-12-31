/**
 * Every new or changed word of Phase 30, on one page for the founder, held to the code (plan 30-08; T-30-50).
 *
 * `phase30Words()` below is the list: what an early user reads, what every buyer now reads in the two payment windows,
 * the founder's own notes, and what his two scripts print. Each row is built by the file that owns the words. Nothing
 * here is a second copy of a word, but for the two box sentences this phase replaced, which are history.
 *
 * The page is `30-WORDS.md`, found by its name anywhere under `.planning/`, because a finished phase moves to the
 * archive. A word changed in the code and not on the page fails here, and so does one changed on the page alone.
 *
 * To write the page from the list after a word changes in the code:
 *
 *     WRITE_PHASE30_WORDS=1 npx vitest run components/billing/phase30-words.test.ts
 *
 * That rewrites everything from the "Every new or changed word" heading down. What stands above it is written by hand
 * and is never touched. Without the variable the test only compares.
 *
 * **No day and no price is typed here.** One made-up launch moment, `LAUNCH`, gives every day on the page, written by
 * the functions the screens write theirs with, in one named time zone, so the page is the same whatever day it is run.
 * The prices are the tier table's and the early users' own list's. The day the Terms are dated is the real Terms
 * page's, so the commit that changes that day must write this page again, and Phase 29's.
 *
 * **No name and no address is on the page.** Neither payment window says who is selling (D-25), and
 * `lib/billing/no-seller-source.test.ts` holds that. The one line left from that block, how to get a copy by email, is
 * in each window's own rows, where the window draws it.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BILLING_COPY, OFFERED_PLANS, START_NOW, agreementWords, moveUpWords, termsLineText, tickWords, type AgreementWords, type PlanInterval } from "@/lib/billing/billing-copy";
import { EARLY_COPY, earlyAgreementWords, earlyMoveUpWords } from "@/lib/billing/early-copy";
import { EARLY_USER_COPY, cancelledNotChargedLine, firstPaymentLine, freeMonthLines, moveUpHowLine, noPlanLines, planStartsNote } from "@/lib/billing/early-user-copy";
import { foundersCents } from "@/lib/billing/founders-guard";
import type { PlanChange } from "@/lib/billing/plan-change";
import { planDayText } from "@/lib/billing/plan-view";
import { PLAN_NOTICE_COPY, buildPlanNotice, type PlanNoticeWho } from "@/lib/contact/plan-notice";
import { earlyCheckLines, summariseEarlyCheck, writtenLines, type EarlyAccount, type EarlyRow } from "@/lib/entitlements/early-users-plan";
import { foundingDates, lastWholeDayText, type EarlyUserView } from "@/lib/entitlements/founding";
import type { ClerkAccount } from "@/lib/entitlements/hand-mark";
import { HAND_MARK_SOURCE, SITE_OWNER_SOURCE, checkLines, moveLines, planMove, removalRefusal, summariseCheck, type RecordRow } from "@/lib/entitlements/move-plan";
import { TIER_NAMES, TIER_PRICE_CENTS, type PaidTierId } from "@/lib/entitlements/tier-table";
import { LEGAL_DOCUMENTS, termsEffectiveDay } from "@/lib/legal/documents";
import { monthOfYearText, priceText } from "@/lib/pricing/price-text";
import { PRICING_COPY } from "@/lib/pricing/pricing-copy";
import { buildPricingModel, type PricingShaper } from "@/lib/pricing/pricing-model";

const PAGE_NAME = "30-WORDS.md";
const PHASE_FOLDER = "phases/30-the-founders-reward";
/** Everything from this heading down is the list; everything above it is written by hand. */
const TABLES_HEADING = "## Every new or changed word, screen by screen";
const SECOND_LOOK_HEADING = "## Words worth a second look";
const WRITE = process.env.WRITE_PHASE30_WORDS === "1";

/* -- the example shaper's days and prices ---------------------------------------------------------- */

const { free: FAIR, low: GOOD, high: EPIC } = TIER_NAMES;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The made-up launch moment every day on the page is worked out from, and the time zone they are written in. */
const LAUNCH = new Date("2027-01-05T17:00:00Z");
const ZONE = "America/Los_Angeles";
const DATES = foundingDates(LAUNCH)!;

/** The last whole day of the free month, and the last whole day half price can be started. */
const FREE_DAY = lastWholeDayText(DATES.freeUntil, ZONE)!;
const HALF_DAY = lastWholeDayText(DATES.halfPriceUntil, ZONE)!;
/** The day the free month ends, which is the day a plan bought in it is first paid for (D-24). */
const FIRST_PAYMENT_DAY = planDayText(DATES.freeUntil, ZONE)!;

/** The day a plan renews, so many days after the made-up launch. */
const renewal = (daysOn: number): string => planDayText(new Date(LAUNCH.getTime() + daysOn * DAY_MS), ZONE)!;
/** A plan started ten days into the free month: its first renewal, one after the 60 days, and a yearly plan's first. */
const RENEWS = { inside: renewal(41), after: renewal(69), yearly: renewal(375) };

/** The real Terms page's day. Never typed here. */
const TERMS_DAY = termsEffectiveDay(readFileSync(fileURLToPath(new URL(`../../${LEGAL_DOCUMENTS.terms.file}`, import.meta.url)), "utf8"))!;

const early = (tier: PaidTierId, interval: PlanInterval): number => foundersCents(tier, interval)!;
const usual = (tier: PaidTierId, interval: PlanInterval): number => TIER_PRICE_CENTS[tier][interval];

/** The button that keeps the free month's plan, at the early user's price its card shows. */
const keepWords = (interval: PlanInterval): string => PRICING_COPY.early.keepPlan(GOOD, priceText(early("low", interval)), interval);

const BY: Record<PlanInterval, string> = { month: "by the month", year: "by the year" };
const INTERVALS: readonly PlanInterval[] = ["month", "year"];

/* -- the list ------------------------------------------------------------------------------------- */

interface WordsEntry {
  /** The screen: one table on the page each. */
  screen: string;
  /** Where it shows. No two rows of one screen name the same place. */
  place: string;
  /** What it says, a line to each line on the screen. */
  lines: readonly string[];
}

const SCREENS = {
  pricing: "1. The pricing page, for an early user",
  firstEarly: "2. The window before Stripe's page, for an early user's first plan",
  firstEveryone: "3. The same window, for every other buyer",
  moveUp: "4. The window for moving up",
  priceChanged: "5. In either window, when something changed while it was open",
  yourPlan: "6. Your plan, for an early user",
  strip: "7. The strip in the free month's last seven days",
  notes: "8. Your own notes at support@",
  scripts: "9. What the two scripts print for you",
  wayBack: "10. The note on the way back from Stripe's page",
} as const;

/** One sentence under a table, where the rows alone would mislead. */
const UNDER: Partial<Record<string, string>> = {
  [SCREENS.scripts]: "No shaper reads any of these. The counts are made up.",
};

/** One window as it is read, from its title to the words beside the box. */
const windowLines = (words: AgreementWords | null): string[] => {
  if (words === null) throw new Error("a window on this page can't be built");
  return [words.title, ...words.lines, termsLineText(words.terms), words.copyByEmail, words.tick];
};

/** When an early user's window is opened: in the free month, in its last two hours, or after it. */
type WindowWhen = "free" | "last-hours" | "after";

/** How each of the three is named in a row's place. */
const WHEN: readonly (readonly [string, WindowWhen])[] = [
  ["in the free month", "free"],
  ["in the free month's last two hours", "last-hours"],
  ["after the free month", "after"],
];

/**
 * An early user's window for one plan. Only the lower plan, bought with two hours of the free month left, is first
 * paid for later; the top plan bought then is paid for that day and its window says so (plan 32-10, 32-CONTEXT D-14).
 * `replacesLowerPlan` is the window of a shaper whose lower plan was bought in the free month and not yet
 * charged, pressing for the top plan (plan 30-12).
 */
const earlyWindow = (tier: PaidTierId, interval: PlanInterval, when: WindowWhen, replacesLowerPlan = false) => {
  const plan = OFFERED_PLANS.find((one) => one.tier === tier && one.interval === interval)!;
  return windowLines(
    earlyAgreementWords({
      lookupKey: plan.lookupKey,
      earlyCents: early(tier, interval),
      usualCents: usual(tier, interval),
      freeMonth: when !== "after",
      termsDay: TERMS_DAY,
      firstPaymentDay: when === "free" && tier === "low" ? FIRST_PAYMENT_DAY : null,
      paysToday: when === "free" && tier === "high",
      replacesLowerPlan,
    }),
  );
};

/** How the row of a window that takes the lower plan's place is named. */
const IN_PLACE_OF = `in the free month, in place of a ${TIER_NAMES.low} plan bought in it and not yet charged`;

/** An early user's window for moving up, inside the 60 days or after them. */
const earlyMove = (interval: PlanInterval, inside: boolean) =>
  windowLines(
    earlyMoveUpWords({
      interval,
      renewsOn: interval === "year" ? RENEWS.yearly : inside ? RENEWS.inside : RENEWS.after,
      cents: inside ? early("high", interval) : usual("high", interval),
      usualCents: usual("high", interval),
      halfPriceLastDay: inside ? null : HALF_DAY,
      termsDay: TERMS_DAY,
    }),
  );

/** What the pricing page is handed for an early user in the free month, with nothing paid for. */
const OWED: EarlyUserView = {
  freeUntil: DATES.freeUntil.toISOString(),
  halfPriceUntil: DATES.halfPriceUntil.toISOString(),
  cents: { low: { month: early("low", "month"), year: early("low", "year") }, high: { month: early("high", "month"), year: early("high", "year") } },
};

/** A paid card's price lines for a shaper, by the page's own rule for which prices they are shown. */
const cardLines = (shaper: PricingShaper, tier: PaidTierId, interval: PlanInterval): string[] => {
  const card = buildPricingModel(undefined, undefined, shaper).cards.find((one) => one.tier === tier)!;
  const often = interval === "year" ? PRICING_COPY.aYear : PRICING_COPY.aMonth;
  const under = interval === "year" ? PRICING_COPY.aMonthPaidYearly(monthOfYearText(card.cents!.year)) : PRICING_COPY.orAYear(priceText(card.cents!.year));
  const usually = card.usual?.[interval];
  return [`${priceText(card.cents![interval])} ${often}`, under, ...(usually === undefined ? [] : [PRICING_COPY.early.halfPrice(`${priceText(usually)} ${often}`)])];
};

/** An early user who pays half price for the lower plan by the month, once the 60 days are over. */
const HALF_PAYER_AFTER: PricingShaper = { early: null, paid: { tier: "low", interval: "month", cents: early("low", "month"), early: true } };

/** The full list, screen by screen. */
export function phase30Words(): WordsEntry[] {
  const list: WordsEntry[] = [];
  const add = (screen: string, place: string, ...lines: string[]) => {
    list.push({ screen, place, lines });
  };
  const nameOf = (tier: PaidTierId) => TIER_NAMES[tier];
  const TIERS: readonly PaidTierId[] = ["low", "high"];

  // 1.
  const page = PRICING_COPY.early;
  add(SCREENS.pricing, "Above the cards, in the free month and after it, until the 60 days end", page.aboveStart(HALF_DAY));
  add(SCREENS.pricing, `Above the cards, already paying half price for the ${GOOD} plan`, page.aboveMoveUp(EPIC, HALF_DAY));
  for (const tier of TIERS) {
    for (const interval of INTERVALS) add(SCREENS.pricing, `The ${nameOf(tier)} card, ${BY[interval]}`, ...cardLines({ early: OWED, paid: null }, tier, interval));
  }
  add(SCREENS.pricing, `The ${GOOD} card in the free month, under its price`, page.freeThrough(FREE_DAY));
  // The two buttons of the free month (plan 30-13, D-24): nothing is paid that day, and neither says it is.
  // The one that keeps the plan says the card's own price (the founder's words of 2026-12-31).
  for (const interval of INTERVALS) add(SCREENS.pricing, `The ${GOOD} card's button in the free month, under Your plan, ${BY[interval]}`, keepWords(interval));
  add(SCREENS.pricing, `The ${EPIC} card's button in the free month`, page.getPlanNow(EPIC));
  add(SCREENS.pricing, `The ${GOOD} card after the 60 days, for a shaper paying half price for it by the month`, ...cardLines(HALF_PAYER_AFTER, "low", "month"));

  // 2.
  for (const [said, when] of WHEN) {
    for (const tier of TIERS) for (const interval of INTERVALS) add(SCREENS.firstEarly, `${nameOf(tier)} plan ${BY[interval]}, ${said}`, ...earlyWindow(tier, interval, when));
  }
  for (const interval of INTERVALS) add(SCREENS.firstEarly, `${EPIC} plan ${BY[interval]}, ${IN_PLACE_OF}`, ...earlyWindow("high", interval, "free", true));
  add(SCREENS.firstEarly, "Under the button, by the month, on the few days of the year when Stripe would refuse that first payment's date", BILLING_COPY.refusals.notYet);

  // 3.
  for (const plan of OFFERED_PLANS) add(SCREENS.firstEveryone, `${nameOf(plan.tier)} plan ${BY[plan.interval]}`, ...windowLines(agreementWords(plan.lookupKey, TERMS_DAY)));
  const everyone = agreementWords(OFFERED_PLANS[0].lookupKey, TERMS_DAY)!;
  add(SCREENS.firstEveryone, "New in this phase: the line that names the Terms by their date", termsLineText(everyone.terms));
  add(SCREENS.firstEveryone, "New in this phase: how to get a copy by email, in every window and stored with every yes", everyone.copyByEmail);
  add(SCREENS.firstEveryone, "New in this phase: the words beside the box", everyone.tick);
  add(SCREENS.firstEveryone, "The words beside the box before this phase", "I agree, and I ask for my plan to start now.");

  // 4.
  for (const interval of INTERVALS) add(SCREENS.moveUp, `An early user inside the 60 days, ${BY[interval]}`, ...earlyMove(interval, true));
  for (const interval of INTERVALS) add(SCREENS.moveUp, `An early user after the 60 days, ${BY[interval]}`, ...earlyMove(interval, false));
  for (const interval of INTERVALS) {
    add(SCREENS.moveUp, `Every other buyer, ${BY[interval]}`, ...windowLines(moveUpWords(interval, interval === "year" ? RENEWS.yearly : RENEWS.after, TERMS_DAY)));
  }
  add(SCREENS.moveUp, "The words beside the box before this phase", `I agree, and I ask for my ${EPIC} plan to start now.`);

  // 5.
  add(SCREENS.priceChanged, "The 60 days ended, so the price changed", EARLY_COPY.priceChanged(HALF_DAY));
  add(SCREENS.priceChanged, "The words changed and the price did not (as before)", BILLING_COPY.refusals.wordsChanged);

  // 6.
  const mine = BILLING_COPY.yourPlan;
  const view = { freeUntil: OWED.freeUntil, halfPriceUntil: OWED.halfPriceUntil };
  add(SCREENS.yourPlan, "In the free month", mine.planName(GOOD), ...freeMonthLines(view, ZONE));
  add(SCREENS.yourPlan, "After the free month, with nothing paid for, until the 60 days end", mine.planName(FAIR), ...noPlanLines(mine.free, { ended: false, halfPriceUntil: view.halfPriceUntil }, ZONE));
  for (const tier of TIERS) {
    for (const interval of INTERVALS) {
      const renews = interval === "year" ? RENEWS.yearly : RENEWS.inside;
      add(SCREENS.yourPlan, `On the ${nameOf(tier)} plan at half price, ${BY[interval]}`, mine.planName(nameOf(tier)), mine.price[interval](priceText(early(tier, interval))), EARLY_USER_COPY.yourPlan.halfPrice, mine.renews(renews));
    }
  }
  add(
    SCREENS.yourPlan,
    `On the ${GOOD} plan by the month, bought in the free month and not yet paid for`,
    mine.planName(GOOD),
    mine.price.month(priceText(early("low", "month"))),
    EARLY_USER_COPY.yourPlan.halfPrice,
    firstPaymentLine({ kind: "paid", firstPaymentAt: DATES.freeUntil.toISOString() }, ZONE)!,
  );
  add(
    SCREENS.yourPlan,
    "Under that plan, above its button for the plan above, in place of the sentence about paying the difference",
    moveUpHowLine({ kind: "paid", canMoveUp: true, firstPaymentAt: DATES.freeUntil.toISOString() }, ZONE)!,
    BILLING_COPY.moveUp.button(EPIC),
  );
  // The top plan bought in the free month is paid for that day (plan 32-10, 32-CONTEXT D-14): Your plan reads as for
  // any plan at half price that renews, so it has no row of its own here.
  add(
    SCREENS.yourPlan,
    `The ${GOOD} plan by the month, bought in the free month and cancelled before its first payment`,
    mine.planName(GOOD),
    cancelledNotChargedLine({ kind: "ending", day: DATES.freeUntil.toISOString(), firstPaymentAt: DATES.freeUntil.toISOString() }, ZONE)!,
    mine.keepIt,
  );
  add(SCREENS.yourPlan, "After a plan that ended inside the 60 days", mine.planName(FAIR), ...noPlanLines(mine.ended(GOOD), { ended: true, halfPriceUntil: view.halfPriceUntil }, ZONE));

  // 7.
  const strip = EARLY_USER_COPY.strip;
  add(SCREENS.strip, "The sentence, on the design pages and over the Board Rack", strip.sentence(FREE_DAY, early("low", "month")));
  add(SCREENS.strip, "Its link", strip.seePlans);
  add(SCREENS.strip, "Its cross, as a screen reader says it", strip.dismiss);

  // 8.
  for (const [who, cents] of [
    ["at the early user's price", early("low", "month")],
    ["at the usual price", usual("low", "month")],
  ] as const) {
    add(SCREENS.notes, `A new plan, a move up or a cancellation, ${who}: one new line`, noteLine(cents));
  }
  // A plan bought in the free month (plan 30-12, D-24): what three notes say more, and the one new kind.
  const waiting = { tier: "low", interval: "month", amountCents: early("low", "month") } as const;
  const lineOf = (change: PlanChange, lead: string): string => {
    const found = buildPlanNotice(change, JANE, LAUNCH.getTime())
      .text.split("\n")
      .filter((line) => line.startsWith(lead));
    if (found.length !== 1) throw new Error(`the note has ${found.length} lines that start "${lead}"`);
    return found[0];
  };
  add(
    SCREENS.notes,
    "A new plan or a move up, bought in the free month and not yet charged: one more line, under the price",
    lineOf({ kind: "new-plan", ...waiting, firstPaymentAt: DATES.freeUntil }, PLAN_NOTICE_COPY.firstPaymentLead),
  );
  add(
    SCREENS.notes,
    "A cancellation before the first payment: one more line, under the day the plan ends",
    lineOf({ kind: "cancelled", ...waiting, endsAt: DATES.freeUntil, beforeFirstPayment: true }, PLAN_NOTICE_COPY.cancelledBeforeFirstPayment),
  );
  const failed = buildPlanNotice({ kind: "first-payment-failed", ...waiting }, JANE, LAUNCH.getTime());
  add(SCREENS.notes, "A first payment that doesn't go through: the subject", failed.subject);
  add(SCREENS.notes, "A first payment that doesn't go through: the note's first line", failed.text.split("\n")[0]);
  const unearned = buildPlanNotice({ kind: "unearned-price", tier: "low", interval: "month", amountCents: early("low", "month") }, JANE, LAUNCH.getTime());
  add(SCREENS.notes, "A plan at the early user's price that nobody should have: the subject", unearned.subject);
  add(SCREENS.notes, "The same note: its first line", unearned.text.split("\n")[0]);
  // Added by Phase 32 (plan 32-02, D-08), beside the other notes that came after Phase 29's page was marked up.
  const unknown = buildPlanNotice({ kind: "unknown-customer", tier: null, interval: null }, { name: null, email: null, stripeCustomerId: null }, LAUNCH.getTime());
  add(SCREENS.notes, "A payment for a plan from a customer no account here holds (added in Phase 32): the subject", unknown.subject);
  add(SCREENS.notes, "A payment for a plan from a customer no account here holds: the note's first line", unknown.text.split("\n")[0]);

  scriptWords((place, lines) => add(SCREENS.scripts, place, ...lines));

  // 10.
  add(SCREENS.wayBack, `An early user who bought the ${GOOD} plan in the free month`, planStartsNote("low", DATES.freeUntil.toISOString(), ZONE)!);
  // The top plan was paid for on Stripe's page (plan 32-10, 32-CONTEXT D-14): no note of its own, whatever it is handed.
  add(SCREENS.wayBack, `An early user who bought the ${EPIC} plan in the free month and paid for it that day: the note every buyer reads`, planStartsNote("high", DATES.freeUntil.toISOString(), ZONE) ?? BILLING_COPY.onPlan(EPIC));
  add(SCREENS.wayBack, "Every buyer, while Stripe has not yet answered (changed in this phase)", BILLING_COPY.stillChecking);
  add(SCREENS.wayBack, "The same note before this phase", "We're still checking your payment. Your plan will show as soon as it's through.");
  return list;
}

/** The founder's notes are shown for this made-up shaper. */
const JANE: PlanNoticeWho = { name: "Jane Shaper", email: "jane@example.com", stripeCustomerId: "cus_example" };

/** The Price line of a note for the lower plan by the month, as the note itself writes it. */
function noteLine(cents: number): string {
  const { text } = buildPlanNotice({ kind: "new-plan", tier: "low", interval: "month", amountCents: cents }, JANE, LAUNCH.getTime());
  const found = text.split("\n").filter((line) => line.startsWith(PLAN_NOTICE_COPY.priceLead));
  if (found.length !== 1) throw new Error(`the note has ${found.length} price lines`);
  return found[0];
}

/** The made-up record the scripts' lines are shown for: how many accounts, how many hold the old tag, how many are new. */
const MADE_UP = { accounts: 260, oldTags: 12, madeInTheMinutes: 3, minutes: 7 };

/** What the marking script and the hand-marks script print, from their own rules, over the made-up record. */
function scriptWords(add: (place: string, lines: readonly string[]) => void): void {
  const { accounts: count, oldTags, madeInTheMinutes, minutes } = MADE_UP;
  const idOf = (at: number) => `made-up-${at}`;
  const accounts: EarlyAccount[] = Array.from({ length: count }, (_, at) => ({ id: idOf(at), createdAt: LAUNCH.getTime() - (at + 1) * DAY_MS }));
  // The site owner's account is the first and the old tag's are the next twelve; nobody else has a row before the run.
  const rowOf = (at: number, marked: boolean): EarlyRow => {
    const source = at === 0 ? SITE_OWNER_SOURCE : at <= oldTags ? HAND_MARK_SOURCE : null;
    return {
      id: idOf(at),
      foundingLaunchAt: marked ? LAUNCH : null,
      grantTier: source === null ? null : "high",
      grantSource: source,
      grantEndsAt: marked && source === HAND_MARK_SOURCE ? LAUNCH : null,
      paidStatus: null,
    };
  };
  const before = accounts.slice(0, oldTags + 1).map((_, at) => rowOf(at, false));
  const after = accounts.map((_, at) => rowOf(at, true));
  const production = { production: true, movedFrom: null, slip: false, siteOwnerPlansBefore: null };

  const look = summariseEarlyCheck({ ...production, accounts, rows: before, launchAt: LAUNCH, stage: "look" });
  add("Launch day, a few minutes before the switch: the look first", earlyCheckLines(look));
  add("The real run", writtenLines({ kind: "first", moved: 0, marked: look.unmarked, markedPaying: look.unmarkedPaying, ended: look.handMarkOpen }));
  const readBack = summariseEarlyCheck({ ...production, accounts, rows: after, launchAt: LAUNCH, stage: "read-back", siteOwnerPlansBefore: look.siteOwnerPlans });
  add("Its read-back, printed straight after it and again by the check on its own", earlyCheckLines(readBack));

  const moved = new Date(LAUNCH.getTime() + minutes * 60 * 1000);
  const late: EarlyAccount[] = Array.from({ length: madeInTheMinutes }, (_, at) => ({ id: idOf(count + at), createdAt: LAUNCH.getTime() + (at + 1) * 60 * 1000 }));
  const move = summariseEarlyCheck({ ...production, accounts: [...accounts, ...late], rows: after, launchAt: moved, movedFrom: LAUNCH, stage: "look" });
  add("Just after the switch, moving the launch moment to now: the look first", earlyCheckLines(move));
  add("The move, for real", writtenLines({ kind: "move", moved: move.markedRows, marked: move.unmarked, markedPaying: move.unmarkedPaying, ended: move.handMarkElsewhere }));

  const inClerk: ClerkAccount[] = accounts.map(({ id }, at) => ({ id, handMark: at > 0 && at <= oldTags ? "pro" : null, siteOwner: at === 0 }));
  const record: RecordRow[] = after.map((row) => ({ ...row, stripeCustomerId: null }));
  add("The hand-marks script's check, once launch day is on the record", checkLines(summariseCheck(inClerk, record)));
  const ran = moveLines({ instance: "production", accounts: inClerk, plan: planMove(inClerk, record), moved: 0, removed: null, cleared: null });
  add("The hand-marks script run by mistake after that: its last line", ran.slice(-1));
  add("The hand-marks script asked to take a plan back after that", [removalRefusal(inClerk, record)!]);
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

const PAGE_PATH = findPage(PLANNING) ?? join(PLANNING, PHASE_FOLDER, PAGE_NAME);

/** Between two lines of one cell. */
const BREAK = "<br>";

/** The page from its heading down: one table to a screen, and the sentence under it where there is one. */
function pageBody(entries: readonly WordsEntry[]): string {
  const screens = [...new Set(entries.map((entry) => entry.screen))];
  const tables = screens.map((screen) => {
    const rows = entries.filter((entry) => entry.screen === screen).map((entry) => `| ${entry.place} | ${entry.lines.join(BREAK)} |`);
    const under = UNDER[screen];
    return [`### ${screen}`, "", "| Where it shows | What it says |", "|---|---|", ...rows, ...(under === undefined ? [] : ["", under])].join("\n");
  });
  return `${TABLES_HEADING}\n\n${tables.join("\n\n")}\n`;
}

/** The first line on which the page and the code differ, in one plain sentence, or null when there is none. */
function firstDifference(page: string, code: string): string | null {
  const [onPage, inCode] = [page.split("\n"), code.split("\n")];
  for (let at = 0; at < Math.max(onPage.length, inCode.length); at += 1) {
    if (onPage[at] === inCode[at]) continue;
    return `The page says "${onPage[at] ?? "(nothing)"}" where the code says "${inCode[at] ?? "(nothing)"}".`;
  }
  return null;
}

/**
 * The strings the hand-written "Words worth a second look" quotes, by the letter that opens the item. An item can be
 * taken off the page once the founder has settled it, and one that stays can never quote words the app no longer says.
 */
const SECOND_LOOK: Readonly<Record<string, readonly string[]>> = {
  // The free month's two buttons (plan 30-13, D-24).
  a: [keepWords("month"), keepWords("year"), PRICING_COPY.early.getPlanNow(EPIC)],
  b: [PRICING_COPY.orAYear(priceText(usual("low", "year")))],
  c: [BILLING_COPY.yourPlan.cardFailed(GOOD, RENEWS.after), BILLING_COPY.yourPlan.stopped(GOOD)],
  // The top plan's window in the free month: paid for today, and over a lower plan not yet charged, in its place.
  d: [EARLY_COPY.payTodayOpens(EPIC), EARLY_COPY.takesPlaceOf(GOOD)],
  // The words beside the box differ by plan in the free month.
  e: [EARLY_COPY.startOnDay(FIRST_PAYMENT_DAY), tickWords(START_NOW)],
  // The note while Stripe has not answered, changed for every buyer.
  f: [BILLING_COPY.stillChecking],
};

/** What is wrong with the items under "Words worth a second look": one nobody listed, or one that misquotes its words. */
function secondLookComplaints(page: string): string[] {
  const from = page.indexOf(SECOND_LOOK_HEADING);
  const section = from < 0 ? "" : page.slice(from + SECOND_LOOK_HEADING.length).split(/^## /m)[0];
  const items = [...section.matchAll(/^- \(([a-z])\)([\s\S]*?)(?=^- \([a-z]\)|(?![\s\S]))/gm)];
  return items.flatMap(([, letter, text]) => {
    if (!Object.hasOwn(SECOND_LOOK, letter)) return [`Item (${letter}) is on the page and not in SECOND_LOOK.`];
    return SECOND_LOOK[letter].filter((words) => !text.includes(`"${words}"`)).map((words) => `Item (${letter}) does not quote "${words}".`);
  });
}

const WORDS = phase30Words();
const BODY = pageBody(WORDS);

if (WRITE) {
  const above = existsSync(PAGE_PATH) ? readFileSync(PAGE_PATH, "utf8").split(TABLES_HEADING)[0] : "# Phase 30: every new word, for you to mark up\n\n";
  writeFileSync(PAGE_PATH, `${above}${BODY}`);
}

const PAGE = existsSync(PAGE_PATH) ? readFileSync(PAGE_PATH, "utf8") : "";

describe("30-WORDS.md is the code's own words, line for line", () => {
  it("the page is there, with its hand-written part above the tables, each heading once", () => {
    expect(PAGE.length, `${PAGE_NAME} is missing: write it with WRITE_PHASE30_WORDS=1`).toBeGreaterThan(0);
    for (const heading of [SECOND_LOOK_HEADING, TABLES_HEADING]) expect(PAGE.split(`${heading}\n`), heading).toHaveLength(2);
    expect(PAGE.indexOf(SECOND_LOOK_HEADING)).toBeLessThan(PAGE.indexOf(TABLES_HEADING));
  });

  it("the page below its heading is what the code builds today", () => {
    const below = PAGE.slice(PAGE.indexOf(TABLES_HEADING));
    expect(firstDifference(below, BODY)).toBeNull();
    expect(below).toBe(BODY);
  });

  it("the comparison names the line that differs, either way round", () => {
    const [first] = WORDS;
    const other = pageBody([{ ...first, lines: ["Something else"] }]);
    expect(firstDifference(other, pageBody([first]))).toContain(first.lines[0]);
    expect(firstDifference(other, pageBody([first]))).toContain("Something else");
    expect(firstDifference("one\ntwo", "one")).toContain("two");
    expect(firstDifference("one", "one\ntwo")).toContain("two");
    expect(firstDifference(BODY, BODY)).toBeNull();
  });

  it("every item under Words worth a second look quotes the words as the app builds them", () => {
    expect(secondLookComplaints(PAGE)).toEqual([]);
    // The check can see: an item that misquotes, and one nobody listed, are each named.
    expect(secondLookComplaints(`${SECOND_LOOK_HEADING}\n\n- (b) "Something else"\n- (z) one more\n\n## Next\n`)).toHaveLength(2);
  });

  it("the page has no em dash anywhere", () => {
    expect(PAGE).not.toContain("\u2014");
  });
});

describe("the list leaves nothing out", () => {
  const said = WORDS.flatMap((entry) => entry.lines);
  const shown = (words: string) => said.some((line) => line.includes(words));

  it("holds all ten tables, and no row with nothing in it", () => {
    expect([...new Set(WORDS.map((entry) => entry.screen))]).toEqual(Object.values(SCREENS));
    for (const { screen, place, lines } of WORDS) {
      expect(lines.length, place).toBeGreaterThan(0);
      for (const text of [screen, place, ...lines]) {
        expect(text.trim(), place).not.toBe("");
        expect(text, place).not.toMatch(/\||\n|<br>|undefined|null|NaN/);
      }
    }
    const places = WORDS.map((entry) => `${entry.screen} / ${entry.place}`);
    expect(places.filter((place, at) => places.indexOf(place) !== at)).toEqual([]);
  });

  /** What each sentence with a gap is filled with to find its row. A new one with no line here fails by its name. */
  const FILLED: Record<string, readonly unknown[]> = {
    "PRICING_COPY.early.aboveStart": [HALF_DAY],
    "PRICING_COPY.early.aboveMoveUp": [EPIC, HALF_DAY],
    "PRICING_COPY.early.freeThrough": [FREE_DAY],
    "PRICING_COPY.early.halfPrice": [`${priceText(usual("low", "month"))} ${PRICING_COPY.aMonth}`],
    "PRICING_COPY.early.keepPlan": [GOOD, priceText(early("low", "month")), "month"],
    "PRICING_COPY.early.getPlanNow": [EPIC],
    "EARLY_COPY.halfTheUsual": [priceText(usual("low", "month"))],
    "EARLY_COPY.halfPriceEnded": [HALF_DAY],
    "EARLY_COPY.priceChanged": [HALF_DAY],
    "EARLY_COPY.payNothingToday": [FIRST_PAYMENT_DAY],
    "EARLY_COPY.payTodayOpens": [EPIC],
    "EARLY_COPY.takesPlaceOf": [GOOD],
    "EARLY_COPY.startOnDay": [FIRST_PAYMENT_DAY],
    "EARLY_USER_COPY.yourPlan.freeThrough": [FREE_DAY],
    "EARLY_USER_COPY.yourPlan.startBy": [HALF_DAY],
    "EARLY_USER_COPY.yourPlan.freeMonthEnded": [planDayText(DATES.freeUntil, ZONE)],
    "EARLY_USER_COPY.yourPlan.firstPayment": [FIRST_PAYMENT_DAY],
    "EARLY_USER_COPY.yourPlan.moveUpPaysToday": [EPIC],
    "EARLY_USER_COPY.yourPlan.cancelledNotCharged": [FREE_DAY],
    "EARLY_USER_COPY.note.startsOn": [GOOD, FIRST_PAYMENT_DAY],
    "EARLY_USER_COPY.strip.sentence": [FREE_DAY, early("low", "month")],
  };

  /** Every entry of a words object that no row shows, by name. */
  const missingFrom = (at: string, value: unknown): string[] => {
    if (typeof value === "string") return shown(value) ? [] : [at];
    if (typeof value === "function") {
      if (!Object.hasOwn(FILLED, at)) return [at];
      return shown((value as (...args: unknown[]) => string)(...FILLED[at])) ? [] : [at];
    }
    return Object.entries(value as object).flatMap(([key, inner]) => missingFrom(`${at}.${key}`, inner));
  };

  it("every entry of the three words objects this phase wrote is on a row", () => {
    expect(missingFrom("PRICING_COPY.early", PRICING_COPY.early)).toEqual([]);
    expect(missingFrom("EARLY_COPY", EARLY_COPY)).toEqual([]);
    expect(missingFrom("EARLY_USER_COPY", EARLY_USER_COPY)).toEqual([]);
  });

  it("and a new entry with no row is named, a sentence with a gap too", () => {
    expect(missingFrom("EARLY_COPY", { ...EARLY_COPY, brandNew: "A line nobody put on the page.", withGap: (day: string) => day })).toEqual(["EARLY_COPY.brandNew", "EARLY_COPY.withGap"]);
  });

  it("each window is there for both plans, by the month and by the year, and each says when it is paid for only where that is so", () => {
    // A window is a row of many lines; the one line said under its button is a row of its own.
    const first = WORDS.filter((entry) => entry.screen === SCREENS.firstEarly && entry.lines.length > 1);
    // Twelve, and (plan 30-12) the top plan's two windows for a shaper whose lower plan was bought and not yet charged.
    expect(first).toHaveLength(12 + 2);
    // The lower plan bought in the free month: nothing is paid today, and the day is named (D-24). It is the one the
    // free month already gives, so it starts that day and is asked to. The top plan is paid for today, opens right
    // away, names no day and is asked to start now (32-CONTEXT D-14). In the month's last two hours: paid today, as
    // before. After it: none of these.
    const startsNow = tickWords(START_NOW);
    for (const entry of first) {
      const replaces = entry.place.endsWith(IN_PLACE_OF);
      const inFreeMonth = entry.place.endsWith("in the free month") || replaces;
      const top = entry.place.startsWith(`${EPIC} plan`);
      // That it takes the lower plan's place is said only in those two windows, straight after the line that they pay today.
      expect(entry.lines.includes(EARLY_COPY.takesPlaceOf(GOOD)), entry.place).toBe(replaces);
      if (replaces) expect(entry.lines.indexOf(EARLY_COPY.takesPlaceOf(GOOD)), entry.place).toBe(entry.lines.indexOf(EARLY_COPY.payTodayOpens(EPIC)) + 1);
      expect(top || entry.place.startsWith(`${GOOD} plan`), entry.place).toBe(true);
      expect(entry.lines.includes(EARLY_COPY.payNothingToday(FIRST_PAYMENT_DAY)), entry.place).toBe(inFreeMonth && !top);
      expect(entry.lines.includes(EARLY_COPY.startOnDay(FIRST_PAYMENT_DAY)), entry.place).toBe(inFreeMonth && !top);
      expect(entry.lines.includes(EARLY_COPY.payTodayOpens(EPIC)), entry.place).toBe(inFreeMonth && top);
      // No window of the top plan says nothing is paid today, or names a day for a first payment.
      if (top) expect(entry.lines.join(" "), entry.place).not.toMatch(/nothing today|first payment is/i);
      expect(entry.lines.includes(startsNow), entry.place).toBe(!(inFreeMonth && !top));
      expect(entry.lines.includes(EARLY_COPY.chargedToday), entry.place).toBe(entry.place.endsWith("last two hours"));
    }
    // The line for a date Stripe would refuse is on the page, once, beside the windows it can be said in.
    expect(WORDS.filter((entry) => entry.lines.includes(BILLING_COPY.refusals.notYet)).map((entry) => entry.screen)).toEqual([SCREENS.firstEarly]);
    const moves = WORDS.filter((entry) => entry.screen === SCREENS.moveUp && entry.lines.length > 1);
    expect(moves).toHaveLength(6);
    expect(moves.filter((entry) => entry.lines.includes(EARLY_COPY.halfPriceEnded(HALF_DAY)))).toHaveLength(2);
    // Counted by the Terms line itself, never by its day alone: the Terms' day may one day be a day this page already
    // writes for something else (the made-up launch gives Jan 5, Feb 5 and Mar 6, 2027).
    const everyone = agreementWords(OFFERED_PLANS[0].lookupKey, TERMS_DAY)!;
    const termsLine = termsLineText(everyone.terms);
    expect(WORDS.filter((entry) => entry.lines.includes(termsLine))).toHaveLength(12 + 2 + 4 + 1 + 6);
    // Every window carries how to get a copy by email, once, straight under the Terms line (D-25).
    const windows = WORDS.filter((entry) => entry.lines.includes(termsLine) && entry.lines.length > 1);
    expect(windows).toHaveLength(12 + 2 + 4 + 6);
    for (const entry of windows) {
      expect(entry.lines.filter((line) => line === everyone.copyByEmail), entry.place).toHaveLength(1);
      expect(entry.lines.indexOf(everyone.copyByEmail), entry.place).toBe(entry.lines.indexOf(termsLine) + 1);
    }
  });
});

describe("every sentence of the founder's rulings on a plan bought in the free month is on the page (D-24, and 32-CONTEXT D-14 for the top plan)", () => {
  const said = WORDS.flatMap((entry) => entry.lines);
  /** The fifteen sentences of the ruling's table, each as the app builds it for the page's made-up shaper. */
  const RULING: readonly (readonly [string, string])[] = [
    ["W1", EARLY_COPY.payNothingToday(FIRST_PAYMENT_DAY)],
    // Changed by 32-CONTEXT D-14: the top plan is paid for today.
    ["W2", EARLY_COPY.payTodayOpens(EPIC)],
    ["W3", EARLY_COPY.startOnDay(FIRST_PAYMENT_DAY)],
    ["W4", tickWords(START_NOW)],
    ["W5", EARLY_COPY.chargedToday],
    ["W6", EARLY_COPY.takesPlaceOf(GOOD)],
    ["W7", BILLING_COPY.refusals.notYet],
    ["W8", EARLY_USER_COPY.note.startsOn(GOOD, FIRST_PAYMENT_DAY)],
    // Changed by 32-CONTEXT D-14: the top plan has no note of its own, and reads the one every buyer reads.
    ["W9", BILLING_COPY.onPlan(EPIC)],
    ["W10", BILLING_COPY.stillChecking],
    ["W11", EARLY_USER_COPY.yourPlan.firstPayment(FIRST_PAYMENT_DAY)],
    // Changed by 32-CONTEXT D-14: moving up from a lower plan not yet charged is paid for today.
    ["W12", EARLY_USER_COPY.yourPlan.moveUpPaysToday(EPIC)],
    ["W13", EARLY_USER_COPY.yourPlan.cancelledNotCharged(FREE_DAY)],
    ["W14", keepWords("month")],
    ["W15", PRICING_COPY.early.getPlanNow(EPIC)],
  ];

  it("each of the fifteen is a line of some row, whole", () => {
    expect(RULING).toHaveLength(15);
    expect(RULING.filter(([, words]) => !said.includes(words)).map(([name]) => name)).toEqual([]);
    expect(new Set(RULING.map(([, words]) => words)).size).toBe(15);
  });

  it("and each is on the page itself", () => {
    expect(RULING.filter(([, words]) => !PAGE.includes(words)).map(([name]) => name)).toEqual([]);
  });

  it("neither button of the free month says anything is paid", () => {
    for (const [name, words] of RULING.filter(([name]) => name === "W14" || name === "W15")) expect(words, name).not.toMatch(/\bpa(?:y|id)/i);
    expect(keepWords("year")).not.toMatch(/\bpa(?:y|id)/i);
  });
});

describe("what the page may say", () => {
  it("no row says who is selling, and the page's hand-written part no longer says a name or an address is on it (D-25)", () => {
    const old = ["Sold", "by"].join(" ");
    for (const { lines, place } of WORDS) for (const line of lines) expect(line, place).not.toContain(old);
    expect(PAGE).not.toContain(old);
    expect(PAGE).not.toMatch(/Example (?:Street|Town)|made-up name/);
  });

  it("no day and no price is typed in this file: each is worked out", () => {
    const typed = readFileSync(fileURLToPath(import.meta.url), "utf8")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(typed).not.toMatch(/\$\d/);
    expect(typed).not.toMatch(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d/);
    // The one moment everything is counted from.
    expect(typed.match(/\b20\d\d-\d\d/g)).toHaveLength(1);
  });

  const toShapers = WORDS.filter((entry) => entry.screen !== SCREENS.notes && entry.screen !== SCREENS.scripts);

  it("a shaper is an early user, never a founder, and a plan's name is followed by the word plan", () => {
    for (const { lines, place } of toShapers) {
      for (const line of lines) {
        expect(line, place).not.toMatch(/founder/i);
        // "Start the X or Y plan" names two, and the word follows the second.
        for (const name of Object.values(TIER_NAMES)) expect(line.replace(`${GOOD} or ${EPIC} plan`, ""), place).not.toMatch(new RegExp(`\\b${name}\\b(?! [Pp]lan\\b)`));
      }
    }
  });

  it("no sentence to a shaper promises that a price never changes, or hints at more money back than was paid", () => {
    for (const { lines, place } of toShapers) for (const line of lines) expect(line, place).not.toMatch(/never (?:changes|goes up)|forever|or more|gives you more/i);
  });
});
