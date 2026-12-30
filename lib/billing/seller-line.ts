/**
 * The words around the seller's name and address in the two payment windows (Phase 30, D-19).
 *
 * California asks a seller to show its legal name and full street address before payment, on the screen where the
 * order is placed, no smaller than the offer, with a line on how to get it by email. So each window draws one block
 * above its box: who is selling and from where, then how to get that and the refund policy by email. The email line is
 * short on purpose (the founder, 2026-12-29: the windows were to be about half as long): it does not say how soon the
 * copy is sent. The rule gives five days, and that promise is kept by hand, as the go-live page says.
 *
 * **This file holds no name and no address.** The seller's own two are the founder's, kept in two server settings and
 * read in one server file (`lib/seller-server.ts`); they reach a browser only as the answer to an open payment window.
 * What is here is the sentence they are put into, the line about email, and the one line a development copy draws when
 * the settings are not there. Each sentence is a function of what it is handed and nothing else.
 *
 * **Outside the words that are stored.** These lines are not part of what a shaper's yes is stored with, and not part
 * of any version (`lib/billing/billing-copy.ts`, `lib/billing/early-copy.ts`). So a changed address changes no version
 * and asks nobody to agree again. No words file imports this one (`lib/billing/seller-source.test.ts`).
 *
 * Loaded by the browser (the window draws from it), so it imports nothing but the support address.
 */

import { CONTACT_ADDRESS } from "@/lib/contact/message";

export const SELLER_COPY = Object.freeze({
  /** Who is selling, and the street address the business is run from, as one sentence. */
  soldBy: (name: string, address: string): string => `Sold by ${name}, ${address}.`,
  /** How to get the seller's name and address and the refund policy by email. */
  byEmail: (emailAddress: string): string => `Email ${emailAddress} for a copy of this and our refund policy.`,
  /** What a development copy draws in the block when the two settings are not there. Never drawn by a built site. */
  notSet: "The seller's name and address are not set on this copy of the site.",
});

/** The email line as both windows draw it: with the support address the rest of the app already uses. */
export const SELLER_BY_EMAIL: string = SELLER_COPY.byEmail(CONTACT_ADDRESS);
