/**
 * The Community Board Shop's report email (Phase 21, 21-03; D-17, D-28): when a signed-in shaper presses Report Board, one
 * short plain-text email goes to support@ saying which board — its name, its id, who shaped it (their display name) and
 * where the Shop is — and when, in Pacific time, as the sign-up note reads its time.
 *
 * When the board showed its maker's logo on its preview (a Pro owner's, 21-10, D-34), one more line says so, after
 * `Shaped by: …`, so the founder can judge the picture as well as the name. The server works that out afresh at report
 * time; nothing from the browser decides it.
 *
 * It never says who reported it: `buildReportNotice` takes no reporter at all, so no Clerk user id, no email address and
 * no reply-to can reach it (the founder, D-28 — "the report never names you"). `report-notice.test.ts` pins that.
 *
 * Pure: no React, Next, Clerk or network import. The Server Action (`app/actions/shop.ts`) hands the body to the Contact
 * form's own Resend call.
 */

import { formatSignUpTime } from "@/lib/contact/sign-up-notice";
import { CONTACT_LIMITS, CONTACT_RECIPIENT, CONTACT_SENDER, oneLine } from "@/lib/contact/message";

/** Where a report's reader finds the Shop. */
export const SHOP_REPORT_LINK = "https://www.shaperassistant.com/shop";

export const SHOP_REPORT_COPY = {
  subjectLead: "Shop report:",
  intro: "A board in the Community Board Shop was reported.",
  noDisplayName: "(no display name)",
  signOff: "Sent automatically by shaperassistant.com when a shaper reports a board.",
} as const;

/** The line a report carries when the board showed its maker's logo on its preview (21-10, D-34). */
export const SHOP_REPORT_LOGO_LINE = "This board showed its maker's logo.";

/** The report's Resend request: text only, from and to support@, and no reply-to. */
export type ShopReportBody = {
  from: string;
  to: string[];
  subject: string;
  text: string;
};

/** One report email: the board's name, its id, who shaped it, the Shop's link and the time — and nothing about who sent it. */
export function buildReportNotice({
  boardId,
  boardName,
  displayName,
  link,
  now,
  showedLogo,
}: {
  boardId: string;
  boardName: string;
  displayName: string | null;
  link: string;
  now: Date;
  /** Whether the board's preview showed its maker's logo, worked out on the server at report time. */
  showedLogo: boolean;
}): ShopReportBody {
  const name = oneLine(boardName);
  const shapedBy = displayName === null || oneLine(displayName) === "" ? SHOP_REPORT_COPY.noDisplayName : oneLine(displayName);
  const subject = `${SHOP_REPORT_COPY.subjectLead} ${name}`.slice(0, CONTACT_LIMITS.subjectMax);
  const text = [
    SHOP_REPORT_COPY.intro,
    "",
    `Board: ${name}`,
    `Board id: ${oneLine(boardId)}`,
    `Shaped by: ${shapedBy}`,
    ...(showedLogo ? [SHOP_REPORT_LOGO_LINE] : []),
    `Link: ${link}`,
    `Reported: ${formatSignUpTime(now.getTime())}`,
    "",
    "--",
    SHOP_REPORT_COPY.signOff,
  ].join("\n");
  return { from: CONTACT_SENDER, to: [CONTACT_RECIPIENT], subject, text };
}
