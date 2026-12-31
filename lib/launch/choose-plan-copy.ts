/**
 * The words of the choose-a-plan window and of the email question (Phase 32, plan 32-03; D-11, D-12, D-14). The window
 * asks every signed-in shaper once from launch day which plan they want, thanks an early user, and asks everyone whether
 * we may email them news and offers. The key beside each entry is its key on the founder's words page, `32-WORDS.md`,
 * and `words-page-32.test.ts` holds each to it letter for letter: change the page first. The window, the switch in App
 * Default Settings and the Your data page read this file and type no word of their own.
 *
 * - **A day** is handed in already written out, from the account's own record.
 * - **A plan's name** comes from the tier table.
 * - **A price, and a paid plan's button,** are not here. The window takes both from the pricing page's own parts.
 * - The choice decides nothing by itself, so no line says it is final.
 */

import { TIER_NAMES } from "@/lib/entitlements/tier-table";

const { free: FREE, low: LOW, high: HIGH } = TIER_NAMES;

export const CHOOSE_PLAN_COPY = Object.freeze({
  /** For an early user in the free month. The thank-you's lines are the founder's own, from his approved email. */
  early: Object.freeze({
    /** C1: the title. */
    title: "Thanks for being an early user",
    /** C2: the free month. */
    freeMonth: (lastFreeDay: string): string => `You get the ${LOW} plan free through ${lastFreeDay}. You don't need a card, and you're never charged for it.`,
    /** C3: half price. */
    halfPrice: (halfPriceDay: string): string => `You get half off the ${LOW} plan or the ${HIGH} plan, for as long as you keep your plan current. Start by ${halfPriceDay}.`,
    /** C4: the boards. */
    boards: "You keep every board you've saved, on any plan.",
    /** C5: the free choice's button. */
    keepFree: `Keep ${LOW} Plan Free`,
    /** C6: under that button, what comes after the free month. */
    afterFree: (lastFreeDay: string): string => `After ${lastFreeDay} you're on the ${FREE} plan, which is free, unless you choose another.`,
    /** C7: over the other paid plan's button. */
    high: `Want the ${HIGH} plan? The first payment is today, at half price, and it opens right away.`,
  }),

  /** For everyone else. */
  everyone: Object.freeze({
    /** C8: the title. */
    title: "Choose a plan",
    /** C9: under it. */
    designing: "Designing stays free, whichever you choose.",
    /** C10: the free choice's button. */
    startFree: `Start on the ${FREE} Plan`,
    /** C11: over the two paid plans, as the pricing page says it. */
    paid: "Paid plans add full-size templates and CNC files.",
  }),

  /** C12: the link to the pricing page, in both forms. */
  compare: "Compare the Plans",

  /** The email question. Its box in the window, and its switch in App Default Settings, have one label. */
  email: Object.freeze({
    /** Q1: the label. */
    label: "Email me news and offers from Shaper Assistant",
    /** Q2: under the box, in the window. */
    line: "Now and then. You can change this any time in App Default Settings.",
    /** Q3: under the switch, which is already in App Default Settings. */
    settingsLine: "Now and then. You can turn this off any time.",
    /** Q4: when a change to the switch could not be saved. */
    notSaved: "Couldn't save that. Try again in a moment.",
  }),

  /** What the Your data page shows. */
  yourData: Object.freeze({
    /** Q5: the last answer was yes. `day` is the day it was given. */
    emailYes: (day: string): string => `You said yes to news and offers by email on ${day}.`,
    /** Q6: the last answer was no. */
    emailNo: "You said no to news and offers by email, so we don't send you any.",
    /** Q7: the plan chosen in the window. `name` is the plan's, from the tier table. */
    plan: (name: string, day: string): string => `You chose the ${name} plan on ${day}.`,
    /** Q8: neither is kept. */
    nothing: "You haven't answered our questions about plans and email, so no answers are kept here.",
  }),
} as const);

/**
 * The name of the window's own wording (C1 to C12), kept with every plan chosen in it. It changes as the email
 * question's does, below: a changed line is a new version, and the new wording joins the list in the same test.
 */
export const PLAN_CHOICE_VERSION = "choose-a-plan-1";

/**
 * The name of the email question's wording, kept with every answer beside the words themselves. When the label or a line
 * under it changes, this changes with it, and the new wording joins the list in `words-page-32.test.ts`, which fails
 * until both are done.
 */
export const EMAIL_QUESTION_VERSION = "email-question-1";

/**
 * Whether the box in the window starts ticked. It starts unticked: the founder's ruling of 2026-12-30. A box ticked for
 * the shaper is not consent in the EU, the UK or Canada, where the site sells, and Resend asks that people "clearly and
 * specifically agreed".
 */
export const EMAIL_BOX_STARTS_TICKED = false;
