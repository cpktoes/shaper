/**
 * The Pro files cap for a signed-out visitor (Phase 26, D-16): 25 files an hour per connection, counted in this server
 * copy's memory the way the Contact form counts its sends (`lib/contact-server.ts`).
 *
 * Every visitor's made files live in ONE map hung on `globalThis`, so it is shared by every copy of this module and
 * survives a hot reload on the dev server. The visitor is the first address in the request's `x-forwarded-for` header,
 * else `x-real-ip`, else one shared "unknown" key: the Contact form's own rule (`contactVisitorKey`). The address is
 * held in memory for at most an hour after the visitor's last file, and is never logged, saved or sent to the browser.
 *
 * What this does and does not protect is said in `lib/rate-limit/visitor-window.ts`.
 */

import { contactVisitorKey } from "@/lib/contact/rate-limit";
import { peekVisitorWindow, recordVisitorHit, type VisitorWindowStore } from "@/lib/rate-limit/visitor-window";
import { waitMinutes, type ProFileVisitorCap } from "./cap";
import { PRO_FILE_CAP_PER_HOUR } from "./protocol";

const STORE_KEY = "__shaperProFileVisitors";

/** One hour: the same window a signed-in shaper's 25 are counted over. */
const WINDOW_MS = 60 * 60 * 1000;

/** Every signed-out visitor's recently made files, by address: one map for the whole server copy. */
function visitorStore(): VisitorWindowStore {
  const holder = globalThis as typeof globalThis & { [STORE_KEY]?: VisitorWindowStore };
  holder[STORE_KEY] ??= new Map();
  return holder[STORE_KEY];
}

/** The visitor making this request, from its address headers. */
export function proFileVisitorKey(headers: Headers): string {
  return contactVisitorKey({ forwardedFor: headers.get("x-forwarded-for"), realIp: headers.get("x-real-ip") });
}

/** The signed-out cap the route uses: 25 an hour per connection. */
export const proFileVisitorCap: ProFileVisitorCap = {
  key: proFileVisitorKey,
  peek(key, nowMs) {
    const answer = peekVisitorWindow({ store: visitorStore(), key, nowMs, limit: PRO_FILE_CAP_PER_HOUR, windowMs: WINDOW_MS });
    return answer.allowed ? { allowed: true } : { allowed: false, minutes: waitMinutes(nowMs + answer.waitMs, nowMs) };
  },
  record(key, nowMs) {
    recordVisitorHit({ store: visitorStore(), key, nowMs, windowMs: WINDOW_MS });
  },
};
