/**
 * The Board Rack's practice rack for the browser suite (Phase 15, RESEARCH Pattern 8). The suite
 * runs signed out with no database, so it can never see a saved board; this builds stand-in boards
 * from the app's own presets and gates a test-only route, `/test-rack`, that shows the real home
 * screen holding them — one, fifteen or thirty boards, a swallow, hand-set boards and a long name.
 *
 * The route is honoured only outside a production build AND with `SHAPER_RACK_STAND_IN` exactly
 * "1". That flag is set only in `playwright.config.ts`'s `webServer.env`, which
 * `playwright.prod.config.ts` strips, and never in Vercel or any `.env` file. `app/test-rack/page.tsx`
 * passes the literal `process.env.NODE_ENV` (never through a variable), because that literal
 * property access is what Next inlines as the string `"production"` at build time — which is what
 * makes this route provably dead in a real build (T-15-13), proven by `e2e/prod/test-rack.spec.ts`.
 *
 * Pure: no React, browser or database import, and never the blank catalogue's disk reader — the
 * presets' own blanks ship with the app in `preset-blanks`, which is all this reads.
 */
import { PRESET_BLANKS, presetDesignFields } from "@/lib/blanks/preset-blanks";
import type { BoardBlank } from "@/lib/geometry/blank";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { inchesToMm, mm, type Mm } from "@/lib/geometry/units";
import { DEFAULT_VOLUME_SPEC } from "@/lib/geometry/volume";
import { buildSnapshot, type DesignSnapshotFields } from "./design-snapshot";
import type { RackRow } from "./rack-models";

export const RACK_STAND_IN_ROUTE = "/test-rack";

export const RACK_STAND_IN_ENV = "SHAPER_RACK_STAND_IN";

/** How many boards `/test-rack` holds with no `?boards=` (or an unreadable one). */
export const RACK_STAND_IN_DEFAULT_COUNT = 15;

/** The most boards `/test-rack` will ever hold, however large `?boards=` is (T-15-14). */
export const RACK_STAND_IN_MAX_COUNT = 100;

/** The one board on the practice rack with a name long enough to test how a long name wraps. */
export const STAND_IN_LONG_NAME = "Uncle Bob's Overhead Point Break Rhino Chaser";

/**
 * True only when BOTH are true: `nodeEnv` is not the literal `"production"` string, and `flag` is
 * exactly `"1"` (not `"true"`, not a padded `" 1"`, not anything else). Every other combination —
 * including a real production build with the flag somehow set — is false.
 */
export function rackStandInRouteEnabled(input: { nodeEnv: string | undefined; flag: string | undefined }): boolean {
  return input.nodeEnv !== "production" && input.flag === "1";
}

/**
 * How many boards `?boards=` asks for: a whole number, clamped to 1-100. A repeated `?boards=` reads
 * the first; anything that isn't a plain whole number (missing, empty, "abc", "12abc") is 15.
 */
export function standInBoardCount(param: string | string[] | undefined): number {
  const value = Array.isArray(param) ? param[0] : param;
  if (value === undefined || !/^-?\d+$/.test(value.trim())) return RACK_STAND_IN_DEFAULT_COUNT;
  const count = Number.parseInt(value.trim(), 10);
  return Math.min(RACK_STAND_IN_MAX_COUNT, Math.max(1, count));
}

/**
 * The hand-set boards after the four presets, cycled in this order: which preset each one is a
 * copy of, its length in inches, and its name. `outline.length` is the only thing changed from the
 * preset, and the blank is removed (`blank: null`), so every one is a board the app itself draws.
 * The second slot is the long-named board on the first pass (row 5) and plainly named after that.
 */
const HAND_SET_RECIPES: readonly { preset: number; inches: number; name: string }[] = [
  { preset: 0, inches: 62, name: `Grom Stick 5'2"` },
  { preset: 2, inches: 92, name: `Point Break Mid 7'8"` },
  { preset: 1, inches: 64, name: "Groveler Fish" },
  { preset: 0, inches: 70, name: "Daily Driver" },
  { preset: 0, inches: 78, name: `Step-Up 6'6"` },
  { preset: 2, inches: 84, name: `Weekend Mid 7'0"` },
  { preset: 3, inches: 112, name: `Log 9'4"` },
  { preset: 1, inches: 68, name: `Twin Fish 5'8"` },
  { preset: 2, inches: 96, name: `Egg 8'0"` },
  { preset: 3, inches: 104, name: `Noserider 8'8"` },
  { preset: 0, inches: 74, name: `Summer Board 6'2"` },
  { preset: 3, inches: 100, name: `Cruiser 8'4"` },
];

/** The row index that carries `STAND_IN_LONG_NAME`. */
const LONG_NAME_ROW = 5;

/**
 * The Community Board Shop's two fixture boards (Phase 21, 21-04): on a rack of sixteen boards or more, board 15 is one
 * the founder hid from the Shop and board 16 is a copy opened from the Shop board `Fish`. Racks of fifteen or fewer —
 * the default and every older test's — are untouched.
 */
export const RACK_STAND_IN_HIDDEN_ID = "stand-in-15";
export const RACK_STAND_IN_COPY_ID = "stand-in-16";
/** The Shop board the copy fixture was opened from. */
export const RACK_STAND_IN_COPY_ORIGIN = "Fish";
/** The fewest boards a practice rack holds for the two Shop fixtures to stand on it. */
const SHOP_FIXTURE_COUNT = 16;

/** The newest stand-in board's save time; each later row is one hour older. */
const NEWEST_SAVE_MS = Date.UTC(2026, 9, 4, 12);

const HOUR_MS = 3_600_000;

/** One stand-in board's design: the preset's own fields plus the defaults a saved board carries. */
function presetFields(presetIndex: number, name: string): DesignSnapshotFields {
  return {
    ...presetDesignFields(BOARD_PRESETS[presetIndex]),
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
    boardName: name,
    finSystem: "fcs2",
  };
}

/**
 * The maker's blank a hand-set practice board sits in when the rack is asked to be heavy (Phase 28, D-19): of the
 * catalogue blanks that ship with the app (the presets' own, so nothing is read from disk or the database), the shortest
 * one at least as long as the board, or the longest of them when none is. The board sits centred on it. It is there for
 * its weight, not to be shaped: a saved board carries its blank's own rows, which about doubles what travels to the page.
 */
function heavyBlank(fields: DesignSnapshotFields, boardLength: Mm): BoardBlank | null {
  if (fields.blank === null) return null;
  const byLength = [...PRESET_BLANKS.blanks].sort((a, b) => a.lengthMm - b.lengthMm);
  const copy = byLength.find((blank) => blank.lengthMm >= boardLength) ?? byLength[byLength.length - 1];
  return { ...fields.blank, copy, placement: mm(0) };
}

/** What a practice rack may be asked for beyond its number of boards. */
export interface StandInRackOptions {
  /** Phase 28 (D-19): every board carries a maker's blank, as a real shaper's boards do. Left out, today's rack. */
  heavy?: boolean;
}

/** Row `i`'s name and design: the four presets first, then the hand-set recipes cycled. */
function standInBoard(i: number, heavy: boolean): { name: string; fields: DesignSnapshotFields } {
  if (i < BOARD_PRESETS.length) {
    const name = BOARD_PRESETS[i].name;
    return { name, fields: presetFields(i, name) };
  }
  const handSetIndex = i - BOARD_PRESETS.length;
  const recipe = HAND_SET_RECIPES[handSetIndex % HAND_SET_RECIPES.length];
  const pass = Math.floor(handSetIndex / HAND_SET_RECIPES.length);
  const name = i === LONG_NAME_ROW ? STAND_IN_LONG_NAME : pass === 0 ? recipe.name : `${recipe.name} #${pass + 1}`;
  const fields = presetFields(recipe.preset, name);
  const length = inchesToMm(recipe.inches);
  return {
    name,
    fields: { ...fields, outline: { ...fields.outline, length }, blank: heavy ? heavyBlank(fields, length) : null },
  };
}

/**
 * `count` stand-in saved boards, the newest first: ids `stand-in-01`, `stand-in-02`..., each saved
 * one hour before the last, so the rack's automatic order is the list order. Deterministic — the
 * same count always gives the same boards. Every row passes `rackModelsFromRows` (the same check a
 * real saved board passes), proven for every count from 1 to 100 by `rack-stand-in.test.ts`.
 *
 * `heavy` puts a maker's blank on every board, the hand-set ones included, so `scripts/measure-rack.ts` can measure the
 * heaviest rack a shaper could hold. Without it the rows are exactly what every browser test has always seen.
 */
export function standInRackRows(count: number, options: StandInRackOptions = {}): RackRow[] {
  const heavy = options.heavy === true;
  return Array.from({ length: count }, (_, i) => {
    const { name, fields } = standInBoard(i, heavy);
    const id = `stand-in-${String(i + 1).padStart(2, "0")}`;
    const updatedAt = new Date(NEWEST_SAVE_MS - i * HOUR_MS);
    const row: RackRow = { id, name, snapshot: JSON.parse(JSON.stringify(buildSnapshot(fields))), updatedAt };
    if (count >= SHOP_FIXTURE_COUNT && id === RACK_STAND_IN_HIDDEN_ID) return { ...row, isPublic: true, hiddenAt: updatedAt };
    if (count >= SHOP_FIXTURE_COUNT && id === RACK_STAND_IN_COPY_ID) return { ...row, startedFromName: RACK_STAND_IN_COPY_ORIGIN };
    return row;
  });
}

/** The longest original's name `?startedFrom=` takes, in characters (code points). */
const STAND_IN_STARTED_FROM_MAX = 200;

/**
 * The practice rack's rows with the copy fixture's original renamed from `?startedFrom=` (quick 261214-kh4), so the
 * browser can test how a copy's own Started from line shows a short and a long original's name. A repeated value reads
 * the first; it is trimmed, a blank one changes nothing, and it is clamped to 200 characters by code point so an emoji is
 * never split. Only the copy fixture's row (`RACK_STAND_IN_COPY_ID`, on racks of sixteen boards or more) changes; every
 * other row comes out as the very same object. Test-only, like the whole practice rack.
 */
export function standInRowsWithStartedFrom(rows: readonly RackRow[], param: string | string[] | undefined): RackRow[] {
  const raw = Array.isArray(param) ? param[0] : param;
  const value = Array.from((raw ?? "").trim()).slice(0, STAND_IN_STARTED_FROM_MAX).join("");
  if (value === "") return [...rows];
  return rows.map((row) => (row.id === RACK_STAND_IN_COPY_ID ? { ...row, startedFromName: value } : row));
}

/**
 * The practice rack's rows with each board's lock applied (quick 261008-lsy): a row is locked when
 * its id is in `lockedIds`. The locks themselves are kept per session by `lib/rack-stand-in-server.ts`.
 */
export function standInRowsWithLocks(rows: readonly RackRow[], lockedIds: ReadonlySet<string>): RackRow[] {
  return rows.map((row) => ({ ...row, locked: lockedIds.has(row.id) }));
}

/**
 * The practice rack's rows with each renamed board's new name applied (quick 261008-raw): a row whose
 * id is in `names` takes that name, in its `name` AND in the snapshot's own `design.boardName` — the
 * two a real rename writes together (`renameModel`), so opening the board from the rack reads the new
 * name back. Every other row comes out deep-equal. The names themselves are kept per session by
 * `lib/rack-stand-in-server.ts`.
 */
export function standInRowsWithNames(rows: readonly RackRow[], names: ReadonlyMap<string, string>): RackRow[] {
  return rows.map((row) => {
    const name = names.get(row.id);
    if (name === undefined) return row;
    const snapshot = row.snapshot as { design?: Record<string, unknown> } | null;
    return {
      ...row,
      name,
      snapshot: snapshot && typeof snapshot === "object" && snapshot.design
        ? { ...snapshot, design: { ...snapshot.design, boardName: name } }
        : row.snapshot,
    };
  });
}

/**
 * The practice rack's rows with each board's Shop visibility applied (Phase 21, 21-04): a row whose id is in `flags`
 * takes that visibility, every other row comes out exactly as it went in. The flags themselves are kept per session by
 * `lib/rack-stand-in-server.ts`, the way the locks are.
 */
export function standInRowsWithPublic(rows: readonly RackRow[], flags: Readonly<Record<string, boolean>>): RackRow[] {
  return rows.map((row) => (Object.hasOwn(flags, row.id) ? { ...row, isPublic: flags[row.id] } : row));
}

/**
 * The practice rack's rows with the founder's Unhide applied (quick 261213-363): a row whose id is in `unhiddenIds` loses
 * its hidden mark and nothing else, as the real Unhide writes; every other row comes out exactly as it went in. The ids are
 * kept per session by `lib/rack-stand-in-server.ts`, the way the public flags are.
 */
export function standInRowsWithUnhidden(rows: readonly RackRow[], unhiddenIds: ReadonlySet<string>): RackRow[] {
  return rows.map((row) => (unhiddenIds.has(row.id) ? { ...row, hiddenAt: null } : row));
}

/*
 * The practice rack's saves (WR-04): a stand-in for the account a signed-in shaper's order is kept
 * on, so the browser suite — signed out, with no database — can prove the order survives Back, that
 * a failed save puts the board back and says so, and that a slow save never snaps a later move back.
 *
 * Honoured exactly where the practice rack itself is (`rackStandInRouteEnabled`: never in a
 * production build, only with `SHAPER_RACK_STAND_IN` exactly "1"), and only for a signed-out caller
 * — a signed-in shaper's save always goes to their account. Each browser test picks how its saves
 * behave with the `shaper-rack-stand-in-save` cookie: `fail` (the save throws), `slow` (it lands
 * after `RACK_STAND_IN_SLOW_SAVE_MS`), anything else or none at all (it lands at once — so the specs
 * that only move boards need no cookie). The order is kept per `shaper-rack-stand-in-session`
 * cookie, a random id each test sets so no test sees another's order; without one, every visitor
 * shares one fixed rack (a person trying the practice rack on a phone, whose order still holds
 * across Back).
 */

export const RACK_STAND_IN_SAVE_COOKIE = "shaper-rack-stand-in-save";

export const RACK_STAND_IN_SESSION_COOKIE = "shaper-rack-stand-in-session";

/**
 * The practice counts (Phase 28): how many saved and private boards a signed-out test visitor is played as having, so
 * the browser suite (which has no database) can walk a full rack. Opt-in: without this cookie no practice count exists
 * and nothing about the practice rack changes. Read on the server only, and never in a production build
 * (`lib/rack-stand-in-server.ts`).
 */
export const RACK_STAND_IN_COUNTS_COOKIE = "shaper-rack-stand-in-counts";

/** The most boards a practice count may claim: twice the largest plan, so "over the number" can be played on any plan. */
export const RACK_STAND_IN_COUNTS_MAX = 200;

/** What the practice counts cookie says: the saved and private boards, and whether the practice account has a display name. */
export interface StandInCounts {
  saved: number;
  private: number;
  named: boolean;
}

/**
 * Reads the practice counts cookie: `<saved>.<private>`, with `.unnamed` on the end for an account that has no display
 * name yet. `3.0` is 3 saved boards and none private; `25.5.unnamed` is 25 saved, 5 private and no display name.
 * Anything else is null: no cookie, an empty one, words, a minus sign, a number over the maximum, or more private boards
 * than saved ones.
 */
export function parseStandInCounts(value: string | undefined): StandInCounts | null {
  if (value === undefined) return null;
  const match = /^(\d{1,3})\.(\d{1,3})(\.unnamed)?$/.exec(value);
  if (!match) return null;
  const saved = Number(match[1]);
  const privateBoards = Number(match[2]);
  if (saved > RACK_STAND_IN_COUNTS_MAX || privateBoards > saved) return null;
  return { saved, private: privateBoards, named: match[3] === undefined };
}

/** The session a visitor with no (or an unreadable) session cookie shares. */
export const RACK_STAND_IN_SHARED_SESSION = "shared";

/** How long a `slow` stand-in save takes to land. */
export const RACK_STAND_IN_SLOW_SAVE_MS = 1500;

export type RackStandInSave =
  /** Not the practice rack's save: nothing is stored, and the caller reports that. */
  | { kind: "off" }
  /** The save fails (the client puts the board back and says so). */
  | { kind: "fail" }
  /** The order is kept for `session`, after `delayMs`. */
  | { kind: "store"; session: string; delayMs: number };

/** A session cookie's value when it is a plain id of 1 to 64 letters, digits, `-` or `_`; anything
 * else (or no cookie) is the shared session. */
export function rackStandInSession(raw: string | undefined): string {
  return raw !== undefined && /^[A-Za-z0-9_-]{1,64}$/.test(raw) ? raw : RACK_STAND_IN_SHARED_SESSION;
}

/**
 * What a rack-order save does on the practice rack: `off` unless the practice rack is switched on
 * (`rackStandInRouteEnabled`) AND the caller is signed out; then `fail` for the `fail` cookie, a
 * store after `RACK_STAND_IN_SLOW_SAVE_MS` for `slow`, and a store at once for anything else.
 */
export function resolveRackStandInSave(input: {
  nodeEnv: string | undefined;
  flag: string | undefined;
  signedIn: boolean;
  choice: string | undefined;
  session: string | undefined;
}): RackStandInSave {
  if (input.signedIn || !rackStandInRouteEnabled({ nodeEnv: input.nodeEnv, flag: input.flag })) return { kind: "off" };
  if (input.choice === "fail") return { kind: "fail" };
  return {
    kind: "store",
    session: rackStandInSession(input.session),
    delayMs: input.choice === "slow" ? RACK_STAND_IN_SLOW_SAVE_MS : 0,
  };
}
