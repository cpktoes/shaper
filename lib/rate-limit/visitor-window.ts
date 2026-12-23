/**
 * A per-visitor limit over a sliding window, in two halves (Phase 26, D-08, D-16): ask whether one more is allowed,
 * and, separately, count one. Modelled on the Contact form's limiter (`lib/contact/rate-limit.ts`, which is unchanged
 * and still its own file), and pure in the same way: no imports, the time and the memory both handed in.
 *
 * Why two halves. The Contact form counts a message the moment it is allowed. A Pro file is counted only once it has
 * really been made: a refusal, a failure or a hit on the limit must never use up one of a shaper's 25 an hour (D-08).
 * So the server first peeks (nothing recorded), makes the file, and only then records the visit.
 *
 * What it does not protect, exactly as the Contact limiter says of itself: Vercel may run several copies of the server
 * at once and each keeps its own memory, so a visitor whose requests land on different copies can get a few more than
 * the limit; and visitors behind one shared address share one count. That is accepted for a signed-out visitor, whose
 * only file is the small .brd. A signed-in shaper's files are counted in the database instead (`lib/pro-files/cap.ts`).
 */

/** Each visitor's counted visits still inside the window, as epoch milliseconds, oldest first. */
export type VisitorWindowStore = Map<string, number[]>;

/** The most visitors one store remembers, the Contact limiter's own ceiling; past it the longest-quiet one is forgotten. */
export const VISITOR_WINDOW_MAX_VISITORS = 10_000;

/** Allowed, or not, with how long until one more would be: the wait for the oldest counted visit to leave the window. */
export type VisitorWindowAnswer = { allowed: true } | { allowed: false; waitMs: number };

/**
 * Asks whether this visitor may have one more, and records nothing. Refused when the visitor already has `limit` visits
 * inside the window; the wait is until the oldest of those stops counting, exactly one window after it was made.
 */
export function peekVisitorWindow(input: {
  store: VisitorWindowStore;
  key: string;
  nowMs: number;
  limit: number;
  windowMs: number;
}): VisitorWindowAnswer {
  const { store, key, nowMs, limit, windowMs } = input;
  const oldestCounted = nowMs - windowMs;
  const counted = (store.get(key) ?? []).filter((t) => t > oldestCounted);
  if (counted.length < limit) return { allowed: true };
  // With more than `limit` counted (two requests raced), the one that must leave is the limit-th most recent.
  const leaves = counted[counted.length - limit];
  return { allowed: false, waitMs: Math.max(1, leaves + windowMs - nowMs) };
}

/**
 * Counts one visit for this visitor. Every call forgets visits older than the window and visitors left with none, and
 * the store never holds more than `maxVisitors` (the one longest without a visit is forgotten first). Only the store
 * handed in is changed.
 */
export function recordVisitorHit(input: {
  store: VisitorWindowStore;
  key: string;
  nowMs: number;
  windowMs: number;
  maxVisitors?: number;
}): void {
  const { store, key, nowMs, windowMs } = input;
  const maxVisitors = input.maxVisitors ?? VISITOR_WINDOW_MAX_VISITORS;
  const oldestCounted = nowMs - windowMs;

  for (const [visitor, times] of store) {
    const kept = times.filter((t) => t > oldestCounted);
    if (kept.length === 0) store.delete(visitor);
    else if (kept.length !== times.length) store.set(visitor, kept);
  }

  const times = store.get(key) ?? [];
  store.delete(key);
  store.set(key, [...times, nowMs]);

  while (store.size > maxVisitors) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}
