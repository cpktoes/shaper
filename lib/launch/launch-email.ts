/**
 * The thank-you email of Phase 31 (D-04, D-06, D-09; LAUNCH-03), finished: its subject, its preview line, who it is from,
 * and its message as plain text and as plain HTML. The founder sends it himself from his own Resend page (D-14). Nothing
 * in the app sends it, and no page imports this file.
 *
 * **The words are the founder's.** They are held line for line to part 6 of his words page (`31-WORDS.md`), so a line he
 * changes there fails a test until it is changed here. The plan names, the board number, the two addresses and the days
 * are never typed: they come from the tier table, the site's own routes and the days handed in.
 *
 * **One message, written twice.** The body is one short list of blocks, and both the text and the HTML are written from
 * it, so the two can't say different things. The HTML is as plain as a page gets: one narrow column in the mail app's
 * own font and colours, no picture, no script and nothing loaded from anywhere.
 *
 * **When it may be made** is `launchEmailRefusal`: the days in the email must be days the site keeps.
 *
 * Pure: it reads no file, no setting and no clock, and reaches no service.
 */

import { CONTACT_ADDRESS, CONTACT_SENDER } from "@/lib/contact/message";
import { LIMITS, TIER_NAMES } from "@/lib/entitlements/tier-table";
import { TERMS_ROUTE } from "@/lib/legal/documents";
import { NEW_TERMS_NOTICE_DAYS, PAGES_LIVE_BEFORE_EMAIL_DAYS } from "@/lib/legal/fill-days";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import { SITE_NAME, SITE_URL } from "@/lib/site/metadata";
import { addDays, parseCalendarDay, shortDayText } from "./calendar-day";
import type { LaunchDates } from "./launch-day";

/**
 * The address at the email's foot (D-09), the town and ZIP and nothing more. This is the one place a PO box goes if the
 * founder gets one: change this line and the words page's, and make the email again.
 */
export const LAUNCH_EMAIL_ADDRESS_LINE = "Oceanside, CA 92054 USA";

/** What Resend swaps for each reader's own unsubscribe address when it sends a broadcast. */
export const LAUNCH_EMAIL_UNSUBSCRIBE = "{{{RESEND_UNSUBSCRIBE_URL}}}";

/** The four days the email names, each already written out in the short form. */
export interface LaunchEmailDays extends LaunchDates {
  /** The day the new terms reach an account that already exists. */
  newTermsDay: string;
}

export interface LaunchEmail {
  subject: string;
  preview: string;
  from: string;
  replyTo: string;
  text: string;
  html: string;
}

type Block =
  | { kind: "paragraph"; text: string }
  | { kind: "list"; points: readonly string[] }
  /** A line with a link under it. */
  | { kind: "link"; text: string; href: string }
  /** The signature and the address, a line each, and the unsubscribe line last. */
  | { kind: "foot"; lines: readonly string[]; unsubscribe: string; href: string };

function blocksOf(days: LaunchEmailDays, unsubscribeLink: string): readonly Block[] {
  const { free, low, high } = TIER_NAMES;
  return [
    { kind: "paragraph", text: "Hi," },
    { kind: "paragraph", text: "Thanks for being an early user of ShaperAssistant.com." },
    { kind: "paragraph", text: `On ${days.launchDay} we're starting three plans: ${free}, ${low} and ${high}. The ${free} plan is free.` },
    { kind: "paragraph", text: "To thank you for your early support, you get:" },
    {
      kind: "list",
      points: [
        `A free month of the ${low} plan. It starts by itself on ${days.launchDay}, and you don't need a card.`,
        `Half off the ${low} plan or the ${high} plan, for as long as you keep your plan current. Start by ${days.halfPriceDay}.`,
        "Every board you've saved, on any plan.",
      ],
    },
    { kind: "paragraph", text: "What's changing:" },
    {
      kind: "list",
      points: [
        `${high} plan, from ${days.launchDay}: STEP and 3D .dxf files, the One Long Sheet, and your logo and contact details.`,
        `${low} plan, after your free month: full-size templates, photo tracing, .brd files, private boards, and saving more than ${LIMITS.free.savedBoards} boards.`,
        "Everything else stays free.",
      ],
    },
    { kind: "link", text: "Compare the plans side by side, with how many boards each one saves:", href: `${SITE_URL}${PRICING_ROUTE}` },
    {
      kind: "paragraph",
      text: `Your free month runs through ${days.lastFreeDay}. After that you're on the ${free} plan, unless you choose another. You're never charged unless you do.`,
    },
    {
      kind: "link",
      text: `Our new terms cover paid plans and public boards. They apply to you from ${days.newTermsDay}, or from the day you buy a plan if that comes first:`,
      href: `${SITE_URL}${TERMS_ROUTE}`,
    },
    { kind: "paragraph", text: "Questions? Just reply." },
    {
      kind: "foot",
      lines: ["Thanks again,", SITE_NAME, LAUNCH_EMAIL_ADDRESS_LINE],
      unsubscribe: "Unsubscribe from news and offers:",
      href: unsubscribeLink,
    },
  ];
}

function blockText(block: Block): string {
  switch (block.kind) {
    case "paragraph":
      return block.text;
    case "list":
      return block.points.map((point) => `- ${point}`).join("\n");
    case "link":
      return `${block.text}\n${block.href}`;
    case "foot":
      return [...block.lines, `${block.unsubscribe} ${block.href}`].join("\n");
  }
}

const escapeHtml = (text: string): string =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** A link that shows its own address, as the plain text does. Mail apps underline a link; this says so as well. */
const linkHtml = (href: string): string => `<a href="${escapeHtml(href)}" style="text-decoration: underline; overflow-wrap: anywhere;">${escapeHtml(href)}</a>`;

function blockHtml(block: Block): string {
  switch (block.kind) {
    case "paragraph":
      return `<p>${escapeHtml(block.text)}</p>`;
    case "list":
      return `<ul>\n${block.points.map((point) => `<li>${escapeHtml(point)}</li>`).join("\n")}\n</ul>`;
    case "link":
      return `<p>${escapeHtml(block.text)}<br>\n${linkHtml(block.href)}</p>`;
    case "foot":
      return `<p>${[...block.lines.map(escapeHtml), `${escapeHtml(block.unsubscribe)} ${linkHtml(block.href)}`].join("<br>\n")}</p>`;
  }
}

const pageHtml = (body: string): string =>
  [
    "<!doctype html>",
    '<html lang="en">',
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>',
    "<body>",
    '<div style="max-width: 480px; margin: 0 auto; line-height: 1.5;">',
    body,
    "</div>",
    "</body>",
    "</html>",
  ].join("\n");

/**
 * The whole email for four written days. It throws for a day that is empty rather than leave a gap in a sentence. The
 * unsubscribe link is Resend's own marker; only the test that reads the words page hands in another.
 */
export function launchEmail(days: LaunchEmailDays, unsubscribeLink: string = LAUNCH_EMAIL_UNSUBSCRIBE): LaunchEmail {
  for (const day of ["launchDay", "lastFreeDay", "halfPriceDay", "newTermsDay"] as const) {
    if (typeof days[day] !== "string" || days[day].trim() === "") throw new RangeError(`The email needs every day written out, and ${day} is empty.`);
  }
  const blocks = blocksOf(days, unsubscribeLink);
  return {
    subject: `Thank you from ${SITE_NAME}`,
    preview: `Plans start on ${days.launchDay}, and you get a free month of the ${TIER_NAMES.low} plan.`,
    from: CONTACT_SENDER,
    replyTo: CONTACT_ADDRESS,
    text: blocks.map(blockText).join("\n\n"),
    html: pageHtml(blocks.map(blockHtml).join("\n")),
  };
}

/** The four days the rule is asked about, each as `YYYY-MM-DD`. The last two are the live terms page's own; null when it has none. */
export interface LaunchEmailTiming {
  launchDay: string;
  /** The day the founder sends the email. */
  sendDay: string;
  /** The day the new terms and privacy page went live. */
  noticeDay: string | null;
  newTermsDay: string | null;
}

/**
 * The last day of a month plans may start on. The free month ends on the same day number a month on, and a day the next
 * month does not have becomes its last. After the 27th, plans switched on late in the day in California could then end the
 * free month a day before the one the email names, and the email can't be taken back.
 */
export const LAST_LAUNCH_DAY_OF_MONTH = 27;

/** Why the email may not go on a day, as one plain sentence, or null when it may. `today` is the day in California. */
export function sendDayRefusal(sendDay: string, today: string): string | null {
  // Days are written so that they compare as texts. A send day that is not a day is refused by `launchEmailRefusal`.
  return parseCalendarDay(sendDay) !== null && sendDay < today ? `The send day (${shortDayText(sendDay)}) has already passed in California, so it has to be today, ${shortDayText(today)}, or later.` : null;
}

const inDays = (count: number): string => `${count} ${count === 1 ? "day" : "days"}`;

/**
 * Why the email may not be made for these days, as one plain sentence, or null when it may. It reads the same two counts
 * as the command that fills in the terms (`lib/legal/fill-days.ts`), so the two can't disagree about a day.
 */
export function launchEmailRefusal({ launchDay, sendDay, noticeDay, newTermsDay }: LaunchEmailTiming): string | null {
  const real = (name: string, day: string) =>
    parseCalendarDay(day) === null ? `The ${name} ${JSON.stringify(day)} is not a real day written YYYY-MM-DD.` : null;
  if (noticeDay === null) return "The terms page doesn't say which day it went live, so the email can't be made.";
  if (newTermsDay === null) return "The terms page has no new-terms day yet: the new terms are not live, so the email can't be made.";
  const unreal = real("launch day", launchDay) ?? real("send day", sendDay) ?? real("notice day", noticeDay) ?? real("new-terms day", newTermsDay);
  if (unreal !== null) return unreal;

  if (Number(launchDay.slice(-2)) > LAST_LAUNCH_DAY_OF_MONTH) {
    return `The launch day (${shortDayText(launchDay)}) has to be on the 1st to the ${LAST_LAUNCH_DAY_OF_MONTH}th of a month, or some shapers could get a day less than the email says.`;
  }
  // Days are written so that they compare as texts.
  if (launchDay <= sendDay) return `The launch day (${shortDayText(launchDay)}) has to come after the day you send (${shortDayText(sendDay)}).`;
  const lastSendDay = addDays(newTermsDay, -NEW_TERMS_NOTICE_DAYS);
  if (sendDay > lastSendDay) {
    return `The email gives ${inDays(NEW_TERMS_NOTICE_DAYS)}' notice of the new terms, which start on ${shortDayText(newTermsDay)}, so the last day to send it is ${shortDayText(lastSendDay)}.`;
  }
  const firstSendDay = addDays(noticeDay, PAGES_LIVE_BEFORE_EMAIL_DAYS);
  if (sendDay < firstSendDay) {
    return `The new pages have to be live for ${inDays(PAGES_LIVE_BEFORE_EMAIL_DAYS)} before the email, so the first day to send it is ${shortDayText(firstSendDay)}.`;
  }
  return null;
}
