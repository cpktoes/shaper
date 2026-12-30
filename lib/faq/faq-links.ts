/**
 * The FAQ page's address, its heading and top line, and the words of every link to it (Phase 31, LEGAL-03, D-10).
 *
 * Kept apart from the twelve answers (`faq-copy.ts`) because the pricing page and the site's foot import this file:
 * nothing here reaches the billing code. Every line is held to the founder's words page, `31-WORDS.md`, by the key
 * beside it (`faq-copy.test.ts`).
 *
 * No React, Next, browser API or network import in this file.
 */

import type { LaunchNotice } from "@/lib/launch/launch-day";

export const FAQ_ROUTE = "/faq";

export const FAQ_LINKS = Object.freeze({
  /** F0: the page's heading. */
  heading: "Plan Questions and Answers",
  /** F0-TAB: the browser tab. */
  pageTitle: "Shaper Assistant — Plan Questions and Answers",
  /** PR4: the link on the pricing page and on Your plan. */
  link: "Plan questions and answers",
  /** PR5: the link in the foot of every page. */
  footerLink: "FAQ",
  /** F-END: under the last answer, to the pricing page. */
  toPricing: "Compare the plans",
} as const);

/** The line under the heading until plans start: F-TOP with the day, F-TOP-LATE once it has passed, or null for none. */
export function faqTopLine(notice: LaunchNotice): string | null {
  switch (notice.kind) {
    case "dated":
      return `Plans start on ${notice.dates.launchDay}. Create a free account before then and you're an early user.`;
    case "soon":
      return "Plans start soon. Create a free account before they do and you're an early user.";
    case "none":
      return null;
  }
}
