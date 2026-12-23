import { describe, expect, it } from "vitest";
import { presetDesignFields } from "@/lib/blanks/preset-blanks";
import { EMPTY_BRAND_LINES } from "@/lib/brand-preference";
import { entitlementsFor, SWITCH_MODES, type AccountRecord, type SwitchMode } from "@/lib/entitlements/reader";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { DEFAULT_VOLUME_SPEC } from "@/lib/geometry/volume";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { PRO_FILE_STATUS } from "./headers";
import { PRO_FILE_FEATURE, PRO_FILE_KINDS, type ProFile, type ProFileErrorCode, type ProFileKind } from "./protocol";
import { serveProFile, type ProFileDeps } from "./serve";

/**
 * Who gets which of the four Pro files (Phase 26, SRV-01; D-07, D-11), written down row by row so a person can read it
 * against the phase's Acceptance list: the STEP, the 3D .dxf, the One Long Sheet and the .brd, for an account with no
 * record, a low grant, a high grant and a high grant that ended yesterday, in each of the go-live switch's three
 * states, signed in and signed out. Ninety-six rows, each with its yes or no.
 *
 * Every yes and no below was typed by hand from the founder's rulings, never worked out from the tier table inside this
 * file. That is the point: the table says what the rulings are, and the real reader (`entitlementsFor`) and the real
 * map from a file to its feature (`PRO_FILE_FEATURE`) are asked whether they agree. Moving a feature between tiers in
 * `lib/entitlements/tier-table.ts` is still a one-word edit there, and it fails here on purpose, because who gets a
 * Pro file is a decision about money and a person should look at it.
 *
 * The three states in a sentence each:
 *
 * - **Off** is today's site: the STEP, the 3D .dxf and the long sheet only for an account whose record grants the high
 *   tier (the hand-marked Pro accounts), and the .brd for everyone, signed out included.
 * - **Interim** is from go-live until charging starts (D-11): all four for every signed-in shaper whatever the record
 *   says, and for a signed-out visitor the .brd only (D-07).
 * - **On** is the tier table: the .brd from the low tier up, the other three on the high tier, and nothing signed out.
 *
 * A signed-out caller is always given no record, whatever the row's record column says: the server never reads a
 * record for a visitor with no account (`lib/entitlements-server.ts`). Those rows are kept so the table is complete.
 * Every row is asked with no dev view, so this is the live site's own answer; the picker's views are proven in
 * `lib/entitlements/reader.test.ts`.
 *
 * `lib/pro-files/serve.test.ts` builds its tier answers by hand and proves the route's steps; this file proves what the
 * one reader answers for the four files. The short table at the foot joins the two: the real route, handed the real
 * reader's answer, tells a refused caller to sign in when signed out and that the file is not in their tier when
 * signed in.
 */

const NOW = new Date("2026-12-23T12:00:00Z");
const YESTERDAY = new Date("2026-12-22T12:00:00Z");

/** The four accounts of the table, by the word its record column uses. */
const RECORDS = {
  none: null,
  low: { grantTier: "low", grantEndsAt: null },
  high: { grantTier: "high", grantEndsAt: null },
  ended: { grantTier: "high", grantEndsAt: YESTERDAY },
} as const satisfies Record<string, AccountRecord | null>;

type RecordName = keyof typeof RECORDS;
type Who = "signed in" | "signed out";
type Gets = "yes" | "no";
type Row = readonly [kind: ProFileKind, record: RecordName, state: SwitchMode, who: Who, gets: Gets];

const RECORD_NAMES = ["none", "low", "high", "ended"] as const satisfies readonly RecordName[];
const WHO = ["signed in", "signed out"] as const satisfies readonly Who[];

// kind, the account's record, the switch's state, signed in or out, and whether the file is theirs.
const TABLE: readonly Row[] = [
  // Off: today's site. The STEP, the 3D .dxf and the long sheet are a hand-marked Pro account's; the .brd is everyone's.
  // signed in, no record
  ["step",       "none",  "off",     "signed in",  "no"],
  ["dxf",        "none",  "off",     "signed in",  "no"],
  ["long-sheet", "none",  "off",     "signed in",  "no"],
  ["brd",        "none",  "off",     "signed in",  "yes"],
  // signed in, a low grant
  ["step",       "low",   "off",     "signed in",  "no"],
  ["dxf",        "low",   "off",     "signed in",  "no"],
  ["long-sheet", "low",   "off",     "signed in",  "no"],
  ["brd",        "low",   "off",     "signed in",  "yes"],
  // signed in, a high grant
  ["step",       "high",  "off",     "signed in",  "yes"],
  ["dxf",        "high",  "off",     "signed in",  "yes"],
  ["long-sheet", "high",  "off",     "signed in",  "yes"],
  ["brd",        "high",  "off",     "signed in",  "yes"],
  // signed in, a high grant that ended yesterday
  ["step",       "ended", "off",     "signed in",  "no"],
  ["dxf",        "ended", "off",     "signed in",  "no"],
  ["long-sheet", "ended", "off",     "signed in",  "no"],
  ["brd",        "ended", "off",     "signed in",  "yes"],
  // signed out, no record
  ["step",       "none",  "off",     "signed out", "no"],
  ["dxf",        "none",  "off",     "signed out", "no"],
  ["long-sheet", "none",  "off",     "signed out", "no"],
  ["brd",        "none",  "off",     "signed out", "yes"],
  // signed out, a low grant (a signed-out caller is never given a record)
  ["step",       "low",   "off",     "signed out", "no"],
  ["dxf",        "low",   "off",     "signed out", "no"],
  ["long-sheet", "low",   "off",     "signed out", "no"],
  ["brd",        "low",   "off",     "signed out", "yes"],
  // signed out, a high grant (a signed-out caller is never given a record)
  ["step",       "high",  "off",     "signed out", "no"],
  ["dxf",        "high",  "off",     "signed out", "no"],
  ["long-sheet", "high",  "off",     "signed out", "no"],
  ["brd",        "high",  "off",     "signed out", "yes"],
  // signed out, a high grant that ended yesterday (a signed-out caller is never given a record)
  ["step",       "ended", "off",     "signed out", "no"],
  ["dxf",        "ended", "off",     "signed out", "no"],
  ["long-sheet", "ended", "off",     "signed out", "no"],
  ["brd",        "ended", "off",     "signed out", "yes"],

  // Interim (D-11): from go-live until charging starts. All four for every signed-in shaper; signed out, the .brd only (D-07).
  // signed in, no record
  ["step",       "none",  "interim", "signed in",  "yes"],
  ["dxf",        "none",  "interim", "signed in",  "yes"],
  ["long-sheet", "none",  "interim", "signed in",  "yes"],
  ["brd",        "none",  "interim", "signed in",  "yes"],
  // signed in, a low grant
  ["step",       "low",   "interim", "signed in",  "yes"],
  ["dxf",        "low",   "interim", "signed in",  "yes"],
  ["long-sheet", "low",   "interim", "signed in",  "yes"],
  ["brd",        "low",   "interim", "signed in",  "yes"],
  // signed in, a high grant
  ["step",       "high",  "interim", "signed in",  "yes"],
  ["dxf",        "high",  "interim", "signed in",  "yes"],
  ["long-sheet", "high",  "interim", "signed in",  "yes"],
  ["brd",        "high",  "interim", "signed in",  "yes"],
  // signed in, a high grant that ended yesterday
  ["step",       "ended", "interim", "signed in",  "yes"],
  ["dxf",        "ended", "interim", "signed in",  "yes"],
  ["long-sheet", "ended", "interim", "signed in",  "yes"],
  ["brd",        "ended", "interim", "signed in",  "yes"],
  // signed out, no record
  ["step",       "none",  "interim", "signed out", "no"],
  ["dxf",        "none",  "interim", "signed out", "no"],
  ["long-sheet", "none",  "interim", "signed out", "no"],
  ["brd",        "none",  "interim", "signed out", "yes"],
  // signed out, a low grant (a signed-out caller is never given a record)
  ["step",       "low",   "interim", "signed out", "no"],
  ["dxf",        "low",   "interim", "signed out", "no"],
  ["long-sheet", "low",   "interim", "signed out", "no"],
  ["brd",        "low",   "interim", "signed out", "yes"],
  // signed out, a high grant (a signed-out caller is never given a record)
  ["step",       "high",  "interim", "signed out", "no"],
  ["dxf",        "high",  "interim", "signed out", "no"],
  ["long-sheet", "high",  "interim", "signed out", "no"],
  ["brd",        "high",  "interim", "signed out", "yes"],
  // signed out, a high grant that ended yesterday (a signed-out caller is never given a record)
  ["step",       "ended", "interim", "signed out", "no"],
  ["dxf",        "ended", "interim", "signed out", "no"],
  ["long-sheet", "ended", "interim", "signed out", "no"],
  ["brd",        "ended", "interim", "signed out", "yes"],

  // On: the tier table. The .brd from the low tier up; the STEP, the 3D .dxf and the long sheet on the high tier; signed out, nothing.
  // signed in, no record
  ["step",       "none",  "on",      "signed in",  "no"],
  ["dxf",        "none",  "on",      "signed in",  "no"],
  ["long-sheet", "none",  "on",      "signed in",  "no"],
  ["brd",        "none",  "on",      "signed in",  "no"],
  // signed in, a low grant
  ["step",       "low",   "on",      "signed in",  "no"],
  ["dxf",        "low",   "on",      "signed in",  "no"],
  ["long-sheet", "low",   "on",      "signed in",  "no"],
  ["brd",        "low",   "on",      "signed in",  "yes"],
  // signed in, a high grant
  ["step",       "high",  "on",      "signed in",  "yes"],
  ["dxf",        "high",  "on",      "signed in",  "yes"],
  ["long-sheet", "high",  "on",      "signed in",  "yes"],
  ["brd",        "high",  "on",      "signed in",  "yes"],
  // signed in, a high grant that ended yesterday
  ["step",       "ended", "on",      "signed in",  "no"],
  ["dxf",        "ended", "on",      "signed in",  "no"],
  ["long-sheet", "ended", "on",      "signed in",  "no"],
  ["brd",        "ended", "on",      "signed in",  "no"],
  // signed out, no record
  ["step",       "none",  "on",      "signed out", "no"],
  ["dxf",        "none",  "on",      "signed out", "no"],
  ["long-sheet", "none",  "on",      "signed out", "no"],
  ["brd",        "none",  "on",      "signed out", "no"],
  // signed out, a low grant (a signed-out caller is never given a record)
  ["step",       "low",   "on",      "signed out", "no"],
  ["dxf",        "low",   "on",      "signed out", "no"],
  ["long-sheet", "low",   "on",      "signed out", "no"],
  ["brd",        "low",   "on",      "signed out", "no"],
  // signed out, a high grant (a signed-out caller is never given a record)
  ["step",       "high",  "on",      "signed out", "no"],
  ["dxf",        "high",  "on",      "signed out", "no"],
  ["long-sheet", "high",  "on",      "signed out", "no"],
  ["brd",        "high",  "on",      "signed out", "no"],
  // signed out, a high grant that ended yesterday (a signed-out caller is never given a record)
  ["step",       "ended", "on",      "signed out", "no"],
  ["dxf",        "ended", "on",      "signed out", "no"],
  ["long-sheet", "ended", "on",      "signed out", "no"],
  ["brd",        "ended", "on",      "signed out", "no"],
];

/** What the one reader says for a row: a signed-out caller is given no record, as on the server. */
function readerSays([kind, record, state, who]: Row): boolean {
  const signedIn = who === "signed in";
  const answer = entitlementsFor({ record: signedIn ? RECORDS[record] : null, mode: state, signedIn, view: null, now: NOW });
  return answer.has(PRO_FILE_FEATURE[kind]);
}

const key = ([kind, record, state, who]: Row) => `${kind} | ${record} | ${state} | ${who}`;
const yesCount = (rows: readonly Row[]) => rows.filter((row) => row[4] === "yes").length;

describe("the table is whole", () => {
  it("has 96 rows: four files by four records by three states by signed in or out", () => {
    expect(PRO_FILE_KINDS).toEqual(["step", "dxf", "long-sheet", "brd"]);
    expect(SWITCH_MODES).toEqual(["off", "interim", "on"]);
    expect(PRO_FILE_KINDS.length * RECORD_NAMES.length * SWITCH_MODES.length * WHO.length).toBe(96);
    expect(TABLE).toHaveLength(96);
  });

  it("holds every combination exactly once", () => {
    const wanted: string[] = [];
    for (const state of SWITCH_MODES) {
      for (const who of WHO) {
        for (const record of RECORD_NAMES) {
          for (const kind of PRO_FILE_KINDS) wanted.push(key([kind, record, state, who, "no"]));
        }
      }
    }
    expect(TABLE.map(key)).toEqual(wanted);
    expect(new Set(TABLE.map(key)).size).toBe(96);
  });

  it("each file needs the feature the founder's table names for it", () => {
    expect(PRO_FILE_FEATURE).toEqual({ step: "step-export", dxf: "dxf-export", "long-sheet": "long-sheet", brd: "brd-export" });
  });

  it("the yes column adds up as the rulings say: 11 with the switch off, 20 in the interim state, 5 with it on", () => {
    // Off: the .brd for all eight callers, and the other three for the one signed-in high account. 8 + 3.
    expect(yesCount(TABLE.filter((row) => row[2] === "off"))).toBe(11);
    // Interim: all four for the four signed-in accounts, and the .brd for the four signed-out rows. 16 + 4.
    expect(yesCount(TABLE.filter((row) => row[2] === "interim"))).toBe(20);
    // On: the .brd for the low account, and all four for the high one. 1 + 4.
    expect(yesCount(TABLE.filter((row) => row[2] === "on"))).toBe(5);
  });

  it("a signed-out row answers the same whatever its record column says: a visitor has no record", () => {
    for (const state of SWITCH_MODES) {
      for (const kind of PRO_FILE_KINDS) {
        const answers = TABLE.filter((row) => row[0] === kind && row[2] === state && row[3] === "signed out").map((row) => row[4]);
        expect(answers, `${kind}, ${state}`).toHaveLength(4);
        expect(new Set(answers).size, `${kind}, ${state}`).toBe(1);
      }
    }
  });

  it("no signed-out row gets the STEP, the 3D .dxf or the long sheet, in any state (D-07)", () => {
    const given = TABLE.filter((row) => row[3] === "signed out" && row[0] !== "brd" && row[4] === "yes");
    expect(given).toEqual([]);
  });
});

describe("the one reader agrees with every row", () => {
  it.each(TABLE.map((row) => ({ row, name: `${row[2]}, ${row[3]}, ${row[1] === "none" ? "no record" : row[1]}: the ${row[0]} is ${row[4] === "yes" ? "theirs" : "refused"}` })))(
    "$name",
    ({ row }) => {
      expect(readerSays(row)).toBe(row[4] === "yes");
    },
  );

  it("a signed-out caller handed a record anyway still answers as a visitor in the interim state", () => {
    for (const kind of PRO_FILE_KINDS) {
      const answer = entitlementsFor({ record: RECORDS.high, mode: "interim", signedIn: false, view: null, now: NOW });
      expect(answer.has(PRO_FILE_FEATURE[kind]), kind).toBe(kind === "brd");
    }
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */

const HERE = "https://www.shaperassistant.com/api/pro-files";
const TOKEN = "fedcba9876543210";
const SHAPER = "user_tier_matrix_test";

/** A real board, as the page sends it. */
function board(): DesignSnapshotFields {
  return {
    ...presetDesignFields(BOARD_PRESETS[0]),
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
    boardName: "Shortboard",
    finSystem: "fcs2",
  };
}

function ask(kind: ProFileKind, visitor: string): Request {
  const body = new URLSearchParams({ kind, system: "imperial", token: TOKEN, payload: JSON.stringify(board()) }).toString();
  return new Request(HERE, {
    method: "POST",
    body,
    headers: { "content-type": "application/x-www-form-urlencoded", "sec-fetch-site": "same-origin", "x-forwarded-for": visitor },
  });
}

const PRETEND_FILE: ProFile = {
  fileName: "Shortboard.pretend",
  mime: "application/octet-stream",
  bytes: new TextEncoder().encode("a pretend file"),
  counts: [],
};

/**
 * The real route's steps over the real reader's answer for one caller. Everything else outside is the plainest fake: a
 * cap with room, a brand that agrees with the tier, and one pretend builder for every kind, which says when it ran.
 */
function routeFor(record: RecordName, state: SwitchMode, who: Who) {
  const signedIn = who === "signed in";
  const built: ProFileKind[] = [];
  const builderFor = (kind: ProFileKind) => () => {
    built.push(kind);
    return PRETEND_FILE;
  };
  const entitlements = entitlementsFor({ record: signedIn ? RECORDS[record] : null, mode: state, signedIn, view: null, now: NOW });
  const deps: ProFileDeps = {
    resolveEntitlements: async () => ({ userId: signedIn ? SHAPER : null, unreadable: false, entitlements }),
    // The brand read agrees with the tier, as the real one (it asks the same reader): a caller with branding has a brand.
    resolveBrand: async () =>
      entitlements.has("branding")
        ? { kind: "premium", brand: { logo: null, wallLogo: null, layout: null, lines: EMPTY_BRAND_LINES } }
        : { kind: "locked" },
    carryOverTipStyle: async () => "bottom",
    capStore: { read: async () => ({ used: 0, waitMinutes: null }), record: async () => {} },
    visitorCap: { key: (headers) => headers.get("x-forwarded-for") ?? "unknown", peek: () => ({ allowed: true }), record: () => {} },
    failedBuilds: { allowed: () => true, record: () => {} },
    builders: { step: builderFor("step"), dxf: builderFor("dxf"), "long-sheet": builderFor("long-sheet"), brd: builderFor("brd") },
    nowMs: () => NOW.getTime(),
    log: () => {},
  };
  return { deps, built };
}

const resultCookie = (value: string) => `pro-file-${TOKEN}=${value}; Path=/; Max-Age=60; SameSite=Lax; Secure`;

type Told = Extract<ProFileErrorCode, "signin" | "tier">;

// kind, record, state, signed in or out, and what the route tells the caller it refuses.
const REFUSED: readonly (readonly [ProFileKind, RecordName, SwitchMode, Who, Told])[] = [
  // Signed out: sign in.
  ["step",       "none",  "off",     "signed out", "signin"],
  ["long-sheet", "none",  "off",     "signed out", "signin"],
  ["step",       "none",  "interim", "signed out", "signin"],
  ["dxf",        "none",  "interim", "signed out", "signin"],
  ["long-sheet", "none",  "interim", "signed out", "signin"],
  ["brd",        "none",  "on",      "signed out", "signin"],
  ["step",       "none",  "on",      "signed out", "signin"],
  // Signed in: not in your tier.
  ["step",       "none",  "off",     "signed in",  "tier"],
  ["dxf",        "low",   "off",     "signed in",  "tier"],
  ["long-sheet", "ended", "off",     "signed in",  "tier"],
  ["brd",        "none",  "on",      "signed in",  "tier"],
  ["step",       "low",   "on",      "signed in",  "tier"],
  ["long-sheet", "ended", "on",      "signed in",  "tier"],
];

// The same callers one step to the side, where the file is theirs: the route goes on to make it.
const GIVEN: readonly (readonly [ProFileKind, RecordName, SwitchMode, Who])[] = [
  ["brd",        "none",  "off",     "signed out"],
  ["brd",        "none",  "interim", "signed out"],
  ["step",       "none",  "interim", "signed in"],
  ["dxf",        "low",   "interim", "signed in"],
  ["long-sheet", "ended", "interim", "signed in"],
  ["step",       "high",  "off",     "signed in"],
  ["brd",        "low",   "on",      "signed in"],
  ["long-sheet", "high",  "on",      "signed in"],
];

describe("what the route tells a refused caller: signed out is sign in, signed in is not in your tier", () => {
  it("the two answers are 401 and 403", () => {
    expect(PRO_FILE_STATUS.signin).toBe(401);
    expect(PRO_FILE_STATUS.tier).toBe(403);
  });

  it.each(REFUSED.map((row) => ({ row, name: `${row[2]}, ${row[3]}, ${row[1] === "none" ? "no record" : row[1]}, the ${row[0]}: ${row[4] === "signin" ? "sign in" : "not in your tier"}` })))(
    "$name",
    async ({ row }) => {
      const [kind, record, state, who, told] = row;
      // The table above says this caller does not get the file; the route's words are only pinned where that is so.
      expect(TABLE.find((line) => key(line) === key([kind, record, state, who, "no"]))?.[4]).toBe("no");
      const { deps, built } = routeFor(record, state, who);
      const response = await serveProFile(ask(kind, `refused-${kind}-${record}-${state}`), deps);
      expect(response.status).toBe(PRO_FILE_STATUS[told]);
      expect(response.headers.getSetCookie()).toEqual([resultCookie(`err:${told}`)]);
      expect(built).toEqual([]);
    },
  );

  it.each(GIVEN.map((row) => ({ row, name: `${row[2]}, ${row[3]}, ${row[1] === "none" ? "no record" : row[1]}, the ${row[0]}: made` })))(
    "$name",
    async ({ row }) => {
      const [kind, record, state, who] = row;
      expect(TABLE.find((line) => key(line) === key([kind, record, state, who, "yes"]))?.[4]).toBe("yes");
      const { deps, built } = routeFor(record, state, who);
      const response = await serveProFile(ask(kind, `given-${kind}-${record}-${state}`), deps);
      expect(response.status).toBe(200);
      expect(built).toEqual([kind]);
      expect(response.headers.getSetCookie()).toEqual([resultCookie("ok")]);
    },
  );

  it("every refused row is told one of the two, by whether the caller is signed in and by nothing else", () => {
    for (const [, , , who, told] of REFUSED) expect(told).toBe(who === "signed out" ? "signin" : "tier");
  });
});
