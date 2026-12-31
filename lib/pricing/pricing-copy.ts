/**
 * The pricing page's words (Phase 27, BILL-01; the founder's first drafts, 27-RESEARCH.md section R and the approved
 * mock-up, sketch 029). Every word a shaper reads on `/pricing` lives here, never inline in the page, so the founder
 * marks up one file.
 *
 * A tier's name, a price and a board count are never typed here. The names and prices are `TIER_NAMES` and
 * `TIER_PRICE_CENTS` in `lib/entitlements/tier-table.ts`, the prices written by `lib/pricing/price-text.ts`, and the
 * counts are that table's limits. These are only the words around them: a sentence that needs one is a function of it.
 * Which bullet or tick stands on which plan is not decided here either; `pricing-model.ts` works that out from the table.
 *
 * Two rules on what the words may say. Nothing promises that a price will stay the same (D-18): that waits for the
 * terms. And nothing suggests a board is ever taken away, because none is (Phase 28).
 *
 * No React, Next, browser API or network import in this file.
 */

import type { PricingBoards, PricingCell, PricingInterval, PricingWord } from "./pricing-model";

export const PRICING_COPY = Object.freeze({
  /** The browser tab's title. Set only when the page is shown at all. */
  pageTitle: "Shaper Assistant Pricing",
  /** The site footer's link to the page (D-05). */
  footerLink: "Pricing",
  /** The line under the sign-in card, wherever the card opens (D-30). */
  signInCardLink: "See plans and pricing",
  headline: "Design and Shape Your Next Board",
  lead: "Design any board for free. Paid plans add full-size templates and CNC files.",

  /** The Monthly and Yearly switch (D-04). A year is eight months' price, which is what "save a third" says. */
  interval: {
    label: "Billing",
    month: "Monthly",
    year: "Yearly",
    yearNote: "save a third",
  },
  /** Under the cards. */
  tax: "Prices in US dollars. Tax is added at checkout where it applies.",

  /** What the free tier's price reads. */
  free: "Free",
  noCard: "No card needed",
  /** After a monthly price: "{price} a month". */
  aMonth: "a month",
  /** After a yearly price: "{price} a year". */
  aYear: "a year",
  /** The yearly price beside the monthly one: "or {price} a year". */
  orAYear: (year: string): string => `or ${year} a year`,
  /** What a yearly price comes to each month, beside the yearly price. */
  aMonthPaidYearly: (month: string): string => `${month} a month, paid once a year`,

  /** Each card's one line. */
  cardLine: {
    free: "Design any board, start to finish.",
    low: "For the few boards a year you cut yourself.",
    high: "For shapers with customers, a plotter or a CNC cutter.",
  },
  /** Above a paid card's bullets. Each function here takes a plan's bare name and says "plan" after it (Phase 28, D-23). */
  everythingIn: (below: string): string => `Everything in the ${below} plan, plus`,
  /** The cards' bullets, by the model's keys. The three that say board counts are `boardsBullet` below. */
  bullets: {
    screens: "Every design screen, every GUIDE and the 3D view",
    makers: "Every maker's blanks and every fin model",
    prints: "Overview Sheet and order form",
    "full-size": "Full-Size Template and Paper Saver",
    photo: "Trace a template from a photo",
    brd: "Export .brd files, and open one as a board",
    cad: "STEP and 3D .dxf files",
    /** `roll` is the plotter roll's width, in the shaper's own system. */
    "long-sheet": (roll: string): string => `One Long Sheet for a ${roll} plotter`,
    logo: "Your logo on order forms, in the 3D bay and in the Shop",
  },

  /** The cards' buttons. */
  start: "Start Designing",
  choose: (name: string): string => `Choose ${name} Plan`,
  /** Under a Choose button once it is pressed, wherever payment is not switched on. */
  notOpen: "Payment isn't open yet.",
  /** Under a Choose button when the shaper's own plan could not be read just now (Phase 29). One line, as below. */
  cantCheck: "Try again in a moment.",
  /** Under a Choose button on a plan below the one the shaper holds (Phase 29). One line: the card leaves room for no more. */
  onHigherPlan: "You're on a higher plan.",
  /** The sign-in card's heading when Choose is pressed by someone who is signed out (Phase 29). */
  signInToChoose: "Sign in to choose a plan",
  /** On the card of the plan a signed-in shaper has. */
  yourPlan: "Your plan",

  /**
   * What an early user reads on the cards (Phase 30, D-06, D-11, D-12): a shaper who had an account before launch day.
   * On a screen they are an "early user", never a founder. Each sentence is a function of what it is handed: no day, no
   * price and no plan's name is typed here, and the early user's prices themselves arrive from the server, for that one
   * account's page alone.
   */
  early: {
    /**
     * Above the cards, with nothing paid for, while half price can still be started: one sentence in the free month and
     * after it (plan 30-10, the founder's "shorten"). In the free month the lower card says the rest: free, through
     * which day, and that no card is needed. `startBy` is the last whole day half price can be started.
     */
    aboveStart: (startBy: string): string => `You're an early user. Start either plan by ${startBy} for half price.`,
    /** Above the cards, on the lower paid plan at half price, while half price can still be started. */
    aboveMoveUp: (high: string, moveBy: string): string => `You're an early user. Move up to the ${high} plan by ${moveBy} for half price.`,
    /**
     * Under the price, while the free month is what the shaper is on. `day` is its last whole day, already written out.
     * Your plan says the free month in this very sentence (`lib/billing/early-user-copy.ts`).
     */
    freeThrough: (day: string): string => `Free through ${day}. No card needed.`,
    /** Under an early user's price. `usual` is the usual price with how often it is paid, as the card writes a price. */
    halfPrice: (usual: string): string => `Half price. Usually ${usual}.`,
    /**
     * The button under Your plan on the free month's own card (D-24, in place of the label that said paying starts
     * now): nothing is paid that day, and the plan starts the day the free month ends. `name` is that plan's, and
     * `price` is the one the card shows for the period picked. The price is in it because the choose-a-plan window's
     * own button keeps the same plan free, and this one goes on to Stripe (the founder, 2026-12-31).
     */
    keepPlan: (name: string, price: string, interval: PricingInterval): string => `Keep ${name} Plan for ${price} a ${interval === "year" ? "Year" : "Month"}`,
    /**
     * The other paid card's button during the free month, in place of Choose (D-24): that plan is paid for the day it
     * is bought, and opens on that payment (plan 32-10, 32-CONTEXT D-14). `name` is that plan's.
     */
    getPlanNow: (name: string): string => `Get ${name} Plan Now`,
  },

  /** The three promises under the cards. */
  promises: {
    cancel: { title: "Cancel any time", body: "You keep your plan to the end of the time you've paid for." },
    boards: {
      title: "Your boards stay yours",
      body: "Drop a plan and every board stays as it is. You just can't add more past your limit.",
    },
    oneBoard: {
      title: "One board this year?",
      body: (free: string): string => `Take one month, print your template, then drop back to the ${free} plan.`,
    },
  },

  /** The full table. */
  table: {
    heading: "Everything, side by side",
    /** The first column's own heading, heard by a screen reader and not drawn. */
    whatColumn: "What you get",
    groups: {
      designing: "Designing",
      boards: "Saved boards",
      printing: "Printing",
      files: "Files",
      brand: "Your brand",
    },
    rows: {
      screens: "Every design screen and GUIDE",
      makers: "Every blank, fin model and Advanced menu",
      "board-files": "Save and open Shaper Assistant board files",
      "brd-preview": "Preview a .brd file",
      photo: "Trace a template from a photo",
      "saved-boards": "Boards you can save",
      "private-boards": "Of those, private",
      "new-boards": "New boards start",
      "overview-sheet": "Overview Sheet",
      "order-form": "Order form",
      "full-size": "Full-Size Template and Paper Saver",
      "full-size-rail": "Full-size rail",
      "long-sheet": (roll: string): string => `One Long Sheet, for a ${roll} plotter`,
      "brd-export": "Export .brd File",
      "brd-open": "Open a .brd as a board",
      cad: "STEP and 3D .dxf",
      // The two rows STEP and 3D .dxf become if they ever stand on different plans.
      step: "STEP",
      dxf: "3D .dxf",
      "logo-order-form": "Logo and contact on the order form",
      "logo-places": "Logo in the 3D bay and the Shop",
      // The two rows the logo's places become if they ever stand on different plans.
      "logo-bay": "Logo in the 3D bay",
      "logo-shop": "Logo in the Shop",
    },
    /** The short values a cell can read. */
    words: {
      public: "Public",
      private: "Private",
      /** The order form, on a plan that prints the shaper's own logo and lines on it (D-27, the founder's own words). */
      brand: "Your Brand",
    } satisfies Record<PricingWord, string>,
    noPrivate: "None",
    allPrivate: "All",
    /** What a screen reader hears for a tick and for the dash. */
    included: "Included",
    notIncluded: "Not included",
    /** Drawn where a plan does not have a row's feature. */
    notIncludedMark: "–",
  },
} as const);

/** A card's saved-board bullet, for that tier's own counts. */
export function boardsBullet({ saved, private: privateBoards, startPrivate }: PricingBoards): string {
  if (privateBoards === 0) return `Save up to ${saved} ${saved === 1 ? "board" : "boards"}, shown in the Shop`;
  if (privateBoards >= saved) return `${saved} saved boards, private ${startPrivate ? "from the start" : "if you like"}`;
  return `${saved} saved boards, ${privateBoards} of them private`;
}

/** How many of a tier's saved boards may be private: none, all, or the number. */
export function privateCountText(count: number, saved: number): string {
  if (count === 0) return PRICING_COPY.table.noPrivate;
  return count >= saved ? PRICING_COPY.table.allPrivate : String(count);
}

/** The text of a cell that reads a value. A tick and a dash are drawn, and are heard as `included` and `notIncluded`. */
export function cellText(cell: Exclude<PricingCell, { kind: "tick" } | { kind: "blank" }>): string {
  switch (cell.kind) {
    case "count":
      return String(cell.count);
    case "private-count":
      return privateCountText(cell.count, cell.saved);
    case "word":
      return PRICING_COPY.table.words[cell.word];
  }
}
