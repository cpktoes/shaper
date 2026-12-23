import { describe, expect, it } from "vitest";
import { CONTACT_SEND_MAX_VISITORS } from "@/lib/contact/rate-limit";
import { VISITOR_WINDOW_MAX_VISITORS, peekVisitorWindow, recordVisitorHit, type VisitorWindowStore } from "./visitor-window";

/**
 * The per-visitor window in two halves (Phase 26, D-08, D-16), proved with a pretend clock: every `nowMs` is a plain
 * number and every test starts from its own empty store.
 */

const HOUR = 60 * 60 * 1000;
const LIMIT = 25;

const peek = (store: VisitorWindowStore, key: string, nowMs: number) => peekVisitorWindow({ store, key, nowMs, limit: LIMIT, windowMs: HOUR });
const record = (store: VisitorWindowStore, key: string, nowMs: number) => recordVisitorHit({ store, key, nowMs, windowMs: HOUR });

describe("peekVisitorWindow and recordVisitorHit", () => {
  it("the 25th passes and the 26th is refused with the wait until the oldest leaves", () => {
    const store: VisitorWindowStore = new Map();
    for (let i = 0; i < 24; i += 1) {
      expect(peek(store, "a", i * 1000)).toEqual({ allowed: true });
      record(store, "a", i * 1000);
    }
    // 24 counted: the 25th is allowed.
    expect(peek(store, "a", 24_000)).toEqual({ allowed: true });
    record(store, "a", 24_000);
    // 25 counted: the 26th is refused. The oldest was made at 0, so it leaves at one hour.
    expect(peek(store, "a", 30_000)).toEqual({ allowed: false, waitMs: HOUR - 30_000 });
  });

  it("a peek records nothing, however many times it is asked", () => {
    const store: VisitorWindowStore = new Map();
    for (let i = 0; i < 100; i += 1) expect(peek(store, "a", i)).toEqual({ allowed: true });
    expect(store.size).toBe(0);
    record(store, "a", 0);
    const before = JSON.stringify([...store]);
    for (let i = 0; i < 100; i += 1) peek(store, "a", i);
    expect(JSON.stringify([...store])).toBe(before);
  });

  it("asking again while refused never pushes the wait further out", () => {
    const store: VisitorWindowStore = new Map();
    for (let i = 0; i < LIMIT; i += 1) record(store, "a", i);
    expect(peek(store, "a", 1000)).toEqual({ allowed: false, waitMs: HOUR - 1000 });
    expect(peek(store, "a", 2000)).toEqual({ allowed: false, waitMs: HOUR - 2000 });
    expect(store.get("a")).toHaveLength(LIMIT);
  });

  it("a visit leaves exactly one window after it was made", () => {
    const store: VisitorWindowStore = new Map();
    for (let i = 0; i < LIMIT; i += 1) record(store, "a", i * 10);
    // One millisecond before the oldest (made at 0) leaves: still refused, 1 ms to wait.
    expect(peek(store, "a", HOUR - 1)).toEqual({ allowed: false, waitMs: 1 });
    // At exactly one window, it no longer counts.
    expect(peek(store, "a", HOUR)).toEqual({ allowed: true });
    record(store, "a", HOUR);
    // Now the oldest counted is the one made at 10.
    expect(peek(store, "a", HOUR + 1)).toEqual({ allowed: false, waitMs: 9 });
  });

  it("two keys never share a count", () => {
    const store: VisitorWindowStore = new Map();
    for (let i = 0; i < LIMIT; i += 1) record(store, "a", i);
    expect(peek(store, "a", 100).allowed).toBe(false);
    expect(peek(store, "b", 100)).toEqual({ allowed: true });
    record(store, "b", 100);
    expect(store.get("b")).toEqual([100]);
    expect(store.get("a")).toHaveLength(LIMIT);
  });

  it("with more than the limit counted (two requests raced), the wait is until enough have left", () => {
    const store: VisitorWindowStore = new Map();
    for (let i = 0; i < LIMIT + 1; i += 1) record(store, "a", i * 100);
    // 26 counted: the first two (made at 0 and 100) must both leave before one more is allowed.
    expect(peek(store, "a", 5000)).toEqual({ allowed: false, waitMs: HOUR + 100 - 5000 });
  });

  it("recording forgets visits older than the window and visitors left with none", () => {
    const store: VisitorWindowStore = new Map();
    record(store, "old", 0);
    record(store, "a", 10);
    record(store, "a", HOUR + 5);
    expect(store.has("old")).toBe(false);
    record(store, "a", HOUR + 20);
    // The visit at 10 has left; the two recent ones stay.
    expect(store.get("a")).toEqual([HOUR + 5, HOUR + 20]);
  });

  it("the store never holds more than the ceiling: the one longest without a visit is forgotten first", () => {
    const store: VisitorWindowStore = new Map();
    for (let i = 0; i < 5; i += 1) recordVisitorHit({ store, key: `v${i}`, nowMs: i, windowMs: HOUR, maxVisitors: 3 });
    expect([...store.keys()]).toEqual(["v2", "v3", "v4"]);
    // A visitor who comes back moves to the young end, so they are not the next one forgotten.
    recordVisitorHit({ store, key: "v2", nowMs: 10, windowMs: HOUR, maxVisitors: 3 });
    recordVisitorHit({ store, key: "v5", nowMs: 11, windowMs: HOUR, maxVisitors: 3 });
    expect([...store.keys()]).toEqual(["v4", "v2", "v5"]);
  });

  it("the ceiling is the Contact limiter's own", () => {
    expect(VISITOR_WINDOW_MAX_VISITORS).toBe(CONTACT_SEND_MAX_VISITORS);
  });

  it("only the store handed in is changed", () => {
    const one: VisitorWindowStore = new Map();
    const other: VisitorWindowStore = new Map();
    record(one, "a", 0);
    expect(other.size).toBe(0);
  });
});
