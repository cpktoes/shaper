/**
 * The Community Board Shop's report limit (Phase 21, 21-03; T-21-09): at most five reports an hour from one account,
 * through the Contact form's own limiter (`lib/contact/rate-limit.ts`, `CONTACT_SEND_LIMIT`). A report sends an email, so
 * it costs the founder a Resend send; a shaper who reports a handful of boards in an hour never reaches the limit, and a
 * script does at once.
 *
 * The store is one map hung on `globalThis`, keyed by the account's id from the session (never from the browser), as
 * `lib/contact-server.ts` keys the Contact form's by address. The same limitation as Contact's holds, and is accepted:
 * Vercel may run several copies of the server, each with its own memory, so an account could send a few more than five
 * an hour if its reports land on different copies. The ids are held only in memory for at most an hour, and are never
 * logged, saved or sent anywhere.
 */

import { takeContactSendSlot, type ContactSendStore } from "./contact/rate-limit";

const REPORT_STORE_KEY = "__shaperShopReports";

/** Every account's recent reports, by account id — one map for the whole server copy. */
function shopReportStore(): ContactSendStore {
  const holder = globalThis as typeof globalThis & { [REPORT_STORE_KEY]?: ContactSendStore };
  holder[REPORT_STORE_KEY] ??= new Map();
  return holder[REPORT_STORE_KEY];
}

/** Asks for one report for this account: true when allowed (and counted), false when it has sent five within the hour. */
export function takeShopReportSlotForRequest(userId: string): boolean {
  const allowed = takeContactSendSlot({ store: shopReportStore(), key: userId, nowMs: Date.now() });
  // Names no account.
  if (!allowed) console.warn("Shaper: Shop report refused — one account reached the hourly limit");
  return allowed;
}
