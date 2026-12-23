import { describe, expect, it, vi } from "vitest";
import { presetDesignFields } from "@/lib/blanks/preset-blanks";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import { EMPTY_BRAND_LINES, type BrandHandoff, type BrandLogo } from "@/lib/brand-preference";
import type { FeatureId } from "@/lib/entitlements/tier-table";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { DEFAULT_VOLUME_SPEC } from "@/lib/geometry/volume";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { peekVisitorWindow, recordVisitorHit, type VisitorWindowStore } from "@/lib/rate-limit/visitor-window";
import { CAP_READ_FAILED_LINE, CAP_WRITE_FAILED_LINE, waitMinutes, type ProFileCapStore, type ProFileVisitorCap } from "./cap";
import { ProFileBuildFailed, ProFileBuildStopped } from "./build-limit";
import { failedBuildsOver, type ProFileFailedBuilds } from "./failed-builds";
import { contentDisposition } from "./headers";
import { longSheetFile } from "./long-sheet";
import { PRO_FILE_BODY_MAX_BYTES, PRO_FILE_CAP_PER_HOUR, PRO_FILE_FAILED_BUILDS_PER_HOUR, type ProFile } from "./protocol";
import {
  buildFailedLine,
  PRO_FILE_LOG_LINES,
  serveProFile,
  type ProFileBuildInput,
  type ProFileBuilders,
  type ProFileDeps,
  type ProFileTierAnswer,
} from "./serve";

/**
 * The ordered steps of making a Pro file (Phase 26, SRV-01), each refusal and the order they come in, with every
 * outside thing written here: the tier's answer is a plain object with a `has` over a set of features (no reader is
 * called, so a change to how the reader decides never touches this file), the cap's store counts in an array, the
 * builder is a function that says it ran.
 */

const HERE = "https://www.shaperassistant.com/api/pro-files";
const TOKEN = "0123456789abcdef";
const USER = "user_serve_test";
const HOUR = 60 * 60 * 1000;

/** A real board, as the page sends it. */
function board(name = "Shortboard"): DesignSnapshotFields {
  return {
    ...presetDesignFields(BOARD_PRESETS[0]),
    volume: DEFAULT_VOLUME_SPEC,
    finsImportTemplate: true,
    railsImportFoilThickness: true,
    boardName: name,
    finSystem: "fcs2",
  };
}

interface Ask {
  kind?: string;
  system?: string;
  token?: string;
  payload?: string;
  extra?: Record<string, string>;
  headers?: Record<string, string>;
  url?: string;
}

function ask(input: Ask = {}): Request {
  const body = new URLSearchParams({
    kind: input.kind ?? "long-sheet",
    system: input.system ?? "imperial",
    token: input.token ?? TOKEN,
    payload: input.payload ?? JSON.stringify(board()),
    ...(input.extra ?? {}),
  }).toString();
  return new Request(input.url ?? HERE, {
    method: "POST",
    body,
    headers: { "content-type": "application/x-www-form-urlencoded", "sec-fetch-site": "same-origin", ...(input.headers ?? {}) },
  });
}

/** The one reader's answer, written by hand: who, whether they could be checked, and which features they have. */
function tier(features: readonly FeatureId[], userId: string | null = USER, unreadable = false) {
  const has = vi.fn((feature: FeatureId) => features.includes(feature));
  const answer: ProFileTierAnswer = { userId, unreadable, entitlements: { has } };
  return { answer, has };
}

const PRETEND_FILE: ProFile = {
  fileName: "Shortboard-long-sheet.pdf",
  mime: "application/pdf",
  bytes: new TextEncoder().encode("%PDF-1.3 a pretend long sheet"),
  counts: [],
};

/** A signed-out visitor's cap over a store of the test's own: the real window, the real minutes. */
function visitorCapOver(store: VisitorWindowStore, events: string[]): ProFileVisitorCap {
  return {
    key: (headers) => headers.get("x-forwarded-for") ?? "unknown",
    peek(key, nowMs) {
      events.push("visitor-peek");
      const answer = peekVisitorWindow({ store, key, nowMs, limit: PRO_FILE_CAP_PER_HOUR, windowMs: HOUR });
      return answer.allowed ? { allowed: true } : { allowed: false, minutes: waitMinutes(nowMs + answer.waitMs, nowMs) };
    },
    record(key, nowMs) {
      events.push("visitor-count");
      recordVisitorHit({ store, key, nowMs, windowMs: HOUR });
    },
  };
}

interface Rig {
  deps: ProFileDeps;
  /** What ran, in the order it ran. */
  events: string[];
  logs: { level: string; line: string }[];
  counted: [string, string][];
  built: ProFileBuildInput[];
  visitors: VisitorWindowStore;
  /** Each caller's failed builds, as the limit on them counts them. */
  failures: VisitorWindowStore;
  clock: { nowMs: number };
}

function rig(
  answer: ProFileTierAnswer,
  options: {
    used?: number;
    wait?: number | null;
    capStore?: Partial<ProFileCapStore>;
    brand?: () => Promise<BrandHandoff>;
    builders?: ProFileBuilders;
    build?: (input: ProFileBuildInput) => ProFile | Promise<ProFile>;
    failedBuilds?: ProFileFailedBuilds;
  } = {},
): Rig {
  const events: string[] = [];
  const logs: { level: string; line: string }[] = [];
  const counted: [string, string][] = [];
  const built: ProFileBuildInput[] = [];
  const visitors: VisitorWindowStore = new Map();
  const failures: VisitorWindowStore = new Map();
  const clock = { nowMs: 1_800_000_000_000 };
  const capStore: ProFileCapStore = {
    read: async () => {
      events.push("cap-read");
      return { used: options.used ?? 0, waitMinutes: options.wait ?? null };
    },
    record: async (userId, kind) => {
      events.push("count");
      counted.push([userId, kind]);
    },
    ...options.capStore,
  };
  const build = async (input: ProFileBuildInput) => {
    events.push("build");
    built.push(input);
    return options.build ? options.build(input) : PRETEND_FILE;
  };
  const deps: ProFileDeps = {
    resolveEntitlements: async () => {
      events.push("tier");
      return answer;
    },
    resolveBrand: async () => {
      events.push("brand");
      return options.brand ? options.brand() : { kind: "locked" };
    },
    carryOverTipStyle: async () => {
      events.push("tip-style");
      return "bottom";
    },
    capStore,
    visitorCap: visitorCapOver(visitors, events),
    failedBuilds: options.failedBuilds ?? failedBuildsOver(failures),
    builders: options.builders ?? { "long-sheet": build },
    nowMs: () => clock.nowMs,
    log: (level, line) => logs.push({ level, line }),
  };
  return { deps, events, logs, counted, built, visitors, failures, clock };
}

const cookiesOf = (response: Response) => response.headers.getSetCookie();
const cookie = (value: string) => `pro-file-${TOKEN}=${value}; Path=/; Max-Age=60; SameSite=Lax; Secure`;

/** A PDF's bytes as text with its date and id lines removed: everything that is drawn and written. */
function pdfContent(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("latin1")
    .replace(/\/CreationDate \(D:[^)]*\)/, "")
    .replace(/\/ID \[[^\]]*\]/, "");
}

describe("who gets a file", () => {
  it("a tier that could not be read: 503, and the cap is not read, nothing is built, nothing is counted, and what the tier includes is never looked at", async () => {
    const { answer, has } = tier(["long-sheet"], USER, true);
    const r = rig(answer);
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(503);
    expect(cookiesOf(response)).toEqual([cookie("err:unreadable")]);
    expect(r.events).toEqual(["tier"]);
    expect(has).not.toHaveBeenCalled();
    expect(r.counted).toEqual([]);
  });

  it("a reader that throws is the same refusal: 503, nothing built", async () => {
    const r = rig(tier(["long-sheet"]).answer);
    r.deps.resolveEntitlements = async () => {
      throw new Error(`Failed query ... params: ["${USER}"]`);
    };
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(503);
    expect(cookiesOf(response)).toEqual([cookie("err:unreadable")]);
    expect(r.events).toEqual([]);
    expect(r.logs).toEqual([{ level: "error", line: PRO_FILE_LOG_LINES.tierThrew }]);
    expect(JSON.stringify(r.logs)).not.toContain(USER);
  });

  it("signed out, without the feature: 401 with err:signin, and no builder runs", async () => {
    const r = rig(tier([], null).answer);
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(401);
    expect(cookiesOf(response)).toEqual([cookie("err:signin")]);
    expect(r.events).toEqual(["tier"]);
  });

  it("signed in, without the feature: 403 with err:tier, and no builder runs", async () => {
    const r = rig(tier(["brd-export", "private-boards"]).answer);
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(403);
    expect(cookiesOf(response)).toEqual([cookie("err:tier")]);
    expect(r.events).toEqual(["tier"]);
    expect(r.counted).toEqual([]);
  });

  it("the feature asked for is the kind's own, and nothing else is asked", async () => {
    const { answer, has } = tier(["long-sheet"]);
    await serveProFile(ask(), rig(answer).deps);
    // The kind's own feature decides who gets the file. Branding is asked once more, only after that, and only to check the
    // long sheet's brand read against the same answer (WR-03); it never lets anyone in.
    expect(has.mock.calls).toEqual([["long-sheet"], ["branding"]]);

    // Having the long sheet does not give a STEP file.
    const step = tier(["long-sheet"]);
    const refused = await serveProFile(ask({ kind: "step" }), rig(step.answer).deps);
    expect(refused.status).toBe(403);
    expect(step.has.mock.calls).toEqual([["step-export"]]);
  });

  it("allowed and signed in: the cap is read before the builder, and the file is counted after it, with its kind", async () => {
    const r = rig(tier(["long-sheet"]).answer);
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(200);
    expect(r.events).toEqual(["tier", "cap-read", "brand", "build", "count"]);
    expect(r.counted).toEqual([[USER, "long-sheet"]]);
  });

  it("a kind the server has no builder for yet is refused 400, after the tier said yes, and nothing is counted", async () => {
    const r = rig(tier(["step-export"]).answer);
    const response = await serveProFile(ask({ kind: "step" }), r.deps);
    expect(response.status).toBe(400);
    expect(cookiesOf(response)).toEqual([cookie("err:bad")]);
    expect(r.events).toEqual(["tier"]);
  });
});

describe("the request itself", () => {
  it("a request from another site is refused 403 before the tier is asked, with no cookie", async () => {
    const r = rig(tier(["long-sheet"]).answer);
    const response = await serveProFile(ask({ headers: { "sec-fetch-site": "cross-site" } }), r.deps);
    expect(response.status).toBe(403);
    expect(cookiesOf(response)).toEqual([]);
    expect(r.events).toEqual([]);
  });

  it("a body over the limit is refused 413 before the tier is asked", async () => {
    const r = rig(tier(["long-sheet"]).answer);
    const response = await serveProFile(ask({ payload: JSON.stringify({ boardName: "x".repeat(PRO_FILE_BODY_MAX_BYTES) }) }), r.deps);
    expect(response.status).toBe(413);
    expect(r.events).toEqual([]);
  });

  it.each([
    ["an unknown kind", { kind: "zip" }],
    ["a bad system", { system: "furlongs" }],
    ["settings that are not JSON", { payload: "{nope" }],
  ])("%s is refused 400 with err:bad before the tier is asked", async (_name, input) => {
    const r = rig(tier(["long-sheet"]).answer);
    const response = await serveProFile(ask(input), r.deps);
    expect(response.status).toBe(400);
    expect(cookiesOf(response)).toEqual([cookie("err:bad")]);
    expect(r.events).toEqual([]);
  });

  it("a bad token is refused 400 with no cookie at all", async () => {
    const r = rig(tier(["long-sheet"]).answer);
    const response = await serveProFile(ask({ token: "0123456789abcde;" }), r.deps);
    expect(response.status).toBe(400);
    expect(cookiesOf(response)).toEqual([]);
    expect(r.events).toEqual([]);
  });

  it.each([
    ["a board whose outline is not one", JSON.stringify({ ...board(), outline: "square" })],
    ["a board far too long", JSON.stringify({ ...board(), outline: { ...board().outline, length: 1_000_000 } })],
    ["a board that is a number", "7"],
    ["a board that is a list", "[1,2,3]"],
    ["a board that is nothing", "null"],
  ])("%s, which a save would refuse, is refused 400 here: nothing is built and nothing is counted", async (_name, payload) => {
    const r = rig(tier(["long-sheet"]).answer);
    const response = await serveProFile(ask({ payload }), r.deps);
    expect(response.status).toBe(400);
    expect(cookiesOf(response)).toEqual([cookie("err:bad")]);
    expect(r.events).toEqual(["tier", "cap-read"]);
    expect(r.counted).toEqual([]);
  });

  // CR-01: a board the save would take, whose numbers no file can be drawn from. The .brd writer ran for minutes on the first
  // five of these. The answer is the plain "could not be made", and nothing is built or counted.
  it.each([
    ["a Width of 1e12", { outline: { ...board().outline, widePointWidth: 1e12 } }],
    ["a Width of 1e20", { outline: { ...board().outline, widePointWidth: 1e20 } }],
    ["a Width of 1e300", { outline: { ...board().outline, widePointWidth: 1e300 } }],
    ["a nose-tip rocker height of 1e300", { rocker: { ...board().rocker, noseTip: 1e300 } }],
    ["a tail-12 rocker height of 1e300", { rocker: { ...board().rocker, tail12: 1e300 } }],
  ])("%s is refused 400 here, before any builder runs, for the .brd a signed-out visitor may ask for", async (_name, change) => {
    const r = rig(tier(["brd-export"], null).answer, { builders: { brd: async () => PRETEND_FILE } });
    const response = await serveProFile(ask({ kind: "brd", payload: JSON.stringify({ ...board(), ...change }) }), r.deps);
    expect(response.status).toBe(400);
    expect(cookiesOf(response)).toEqual([cookie("err:bad")]);
    expect(r.events).not.toContain("build");
    expect(r.counted).toEqual([]);
    expect(r.visitors.size).toBe(0);
  });

  it("the builder is handed the checked board, the system asked for, and the time", async () => {
    const r = rig(tier(["long-sheet"]).answer);
    await serveProFile(ask({ system: "metric", payload: JSON.stringify(board("Fish 5'10\"")) }), r.deps);
    expect(r.built).toHaveLength(1);
    expect(r.built[0].system).toBe("metric");
    expect(r.built[0].fields.boardName).toBe("Fish 5'10\"");
    expect(r.built[0].fields.outline.length).toBe(board().outline.length);
    expect(r.built[0].nowMs).toBe(r.clock.nowMs);
  });

  it("an ordinary board costs no Tip Style lookup; an older blank with no cut of its own does, exactly as a save", async () => {
    const plain = rig(tier(["long-sheet"]).answer);
    await serveProFile(ask(), plain.deps);
    expect(plain.events).not.toContain("tip-style");

    const older = rig(tier(["long-sheet"]).answer);
    // A blank saved before a board's cut lived on it carries none of the three: skin, Tip Style, fine-tune surface.
    const blank = { ...board().blank } as Record<string, unknown>;
    delete blank.deckSkin;
    delete blank.tipStyle;
    delete blank.fineTuneSurface;
    const response = await serveProFile(ask({ payload: JSON.stringify({ ...board(), blank }) }), older.deps);
    expect(response.status).toBe(200);
    expect(older.events).toEqual(["tier", "cap-read", "tip-style", "brand", "build", "count"]);
    // The board that is built carries the Tip Style the lookup gave.
    expect(older.built[0].fields.blank?.tipStyle).toBe("bottom");
  });
});

describe("the cap", () => {
  it("25 used: 429 with err:cap and the minutes; nothing is built and nothing is counted", async () => {
    const r = rig(tier(["long-sheet"]).answer, { used: 25, wait: 12 });
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(429);
    expect(cookiesOf(response)).toEqual([cookie("err:cap:12")]);
    expect(r.events).toEqual(["tier", "cap-read"]);
    expect(r.counted).toEqual([]);
  });

  it("24 used: the 25th file is made and counted", async () => {
    const r = rig(tier(["long-sheet"]).answer, { used: 24 });
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(200);
    expect(r.counted).toEqual([[USER, "long-sheet"]]);
  });

  it("a cap read that throws: the file is built and handed over anyway (D-17), and one fixed line is logged", async () => {
    const r = rig(tier(["long-sheet"]).answer, {
      capStore: {
        read: async () => {
          throw new Error(`relation "pro_file_events" does not exist, params: ["${USER}"]`);
        },
      },
    });
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PRETEND_FILE.bytes);
    expect(r.events).toEqual(["tier", "brand", "build", "count"]);
    expect(r.logs).toEqual([{ level: "warn", line: CAP_READ_FAILED_LINE }]);
    expect(JSON.stringify(r.logs)).not.toContain(USER);
  });

  it("a count that cannot be written: the file is still handed over", async () => {
    const r = rig(tier(["long-sheet"]).answer, {
      capStore: {
        record: async () => {
          throw new Error(`insert failed, params: ["${USER}"]`);
        },
      },
    });
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(200);
    expect(cookiesOf(response)).toEqual([cookie("ok")]);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PRETEND_FILE.bytes);
    expect(r.logs).toEqual([{ level: "warn", line: CAP_WRITE_FAILED_LINE }]);
    expect(JSON.stringify(r.logs)).not.toContain(USER);
  });

  it("a builder that throws: 500 with err:fail, nothing is counted, and the log names the kind and the error's class, never the board or the error's words", async () => {
    const r = rig(tier(["long-sheet"]).answer, {
      build: () => {
        throw new Error("jsPDF fell over drawing Secret Board Name");
      },
    });
    const response = await serveProFile(ask({ payload: JSON.stringify(board("Secret Board Name")) }), r.deps);
    expect(response.status).toBe(500);
    expect(cookiesOf(response)).toEqual([cookie("err:fail")]);
    expect(r.events).toEqual(["tier", "cap-read", "brand", "build"]);
    expect(r.counted).toEqual([]);
    expect(r.logs).toEqual([{ level: "error", line: "Shaper: a Pro file could not be made (long-sheet, Error)" }]);
    expect(JSON.stringify(r.logs)).not.toContain("Secret");
    expect(JSON.stringify(r.logs)).not.toContain("jsPDF");
    expect(JSON.stringify(r.logs)).not.toContain(USER);
  });

  // IN-01: the founder reads which file and why, and nothing else.
  it("the failed line says which kind and why: the time limit, what the writer threw, or what went wrong with the worker", () => {
    expect(buildFailedLine("brd", new ProFileBuildStopped())).toBe("Shaper: a Pro file could not be made (brd, stopped at the time limit)");
    expect(buildFailedLine("step", new ProFileBuildFailed("RangeError"))).toBe("Shaper: a Pro file could not be made (step, RangeError)");
    expect(buildFailedLine("dxf", new ProFileBuildFailed("worker ended early"))).toBe("Shaper: a Pro file could not be made (dxf, worker ended early)");
    expect(buildFailedLine("long-sheet", new TypeError("Width 1e20 of Secret Board Name"))).toBe("Shaper: a Pro file could not be made (long-sheet, TypeError)");
    expect(buildFailedLine("brd", "a thrown string naming Secret Board Name")).toBe("Shaper: a Pro file could not be made (brd, unknown)");
  });

  it("a board no file can be drawn from is logged with its kind alone", async () => {
    const r = rig(tier(["brd-export"], null).answer, { builders: { brd: async () => PRETEND_FILE } });
    const payload = JSON.stringify({ ...board("Secret Board Name"), outline: { ...board().outline, widePointWidth: 1e20 } });
    await serveProFile(ask({ kind: "brd", payload, headers: { "x-forwarded-for": "2001:db8::5ec" } }), r.deps);
    expect(r.logs).toEqual([{ level: "warn", line: `${PRO_FILE_LOG_LINES.undrawable} (brd)` }]);
    expect(JSON.stringify(r.logs)).not.toContain("Secret");
    expect(JSON.stringify(r.logs)).not.toContain("2001:db8");
  });

  it("an allowed signed-out caller is counted per connection: 25 pass, the 26th is refused with the minutes, and another connection is untouched", async () => {
    const r = rig(tier(["long-sheet"], null).answer);
    const from = (address: string) => ask({ headers: { "x-forwarded-for": address } });
    for (let i = 0; i < PRO_FILE_CAP_PER_HOUR; i += 1) {
      r.clock.nowMs += 1000;
      const response = await serveProFile(from("2001:db8::a"), r.deps);
      expect(response.status, `file ${i + 1}`).toBe(200);
    }
    expect(r.visitors.get("2001:db8::a")).toHaveLength(PRO_FILE_CAP_PER_HOUR);
    // The account's store is never touched for a signed-out caller.
    expect(r.events).not.toContain("cap-read");
    expect(r.counted).toEqual([]);

    r.clock.nowMs += 60_000;
    const built = r.built.length;
    const refused = await serveProFile(from("2001:db8::a"), r.deps);
    expect(refused.status).toBe(429);
    // The first was made 61 s + 24 s ago, so it leaves in 58 minutes and 36 seconds: 59 whole minutes.
    expect(cookiesOf(refused)).toEqual([cookie("err:cap:59")]);
    expect(r.built.length).toBe(built);
    // The refusal used no slot.
    expect(r.visitors.get("2001:db8::a")).toHaveLength(PRO_FILE_CAP_PER_HOUR);

    const other = await serveProFile(from("2001:db8::b"), r.deps);
    expect(other.status).toBe(200);
  });

  it("a refusal, a failure and a bad board use no slot of a signed-out caller's 25", async () => {
    const failing = rig(tier(["long-sheet"], null).answer, {
      build: () => {
        throw new Error("no");
      },
    });
    await serveProFile(ask({ headers: { "x-forwarded-for": "2001:db8::c" } }), failing.deps);
    await serveProFile(ask({ payload: "7", headers: { "x-forwarded-for": "2001:db8::c" } }), failing.deps);
    expect(failing.visitors.size).toBe(0);
    expect(failing.events).not.toContain("visitor-count");
  });
});

describe("one file at a time", () => {
  it("a second request from the same account while the first is being made is 429 with err:busy; once it is made, the next passes", async () => {
    let release: (file: ProFile) => void = () => undefined;
    const held = new Promise<ProFile>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const r = rig(tier(["long-sheet"]).answer, { build: () => ((calls += 1) === 1 ? held : PRETEND_FILE) });

    const first = serveProFile(ask(), r.deps);
    await vi.waitFor(() => expect(r.events).toContain("build"));
    const second = await serveProFile(ask({ token: "fedcba9876543210" }), r.deps);
    expect(second.status).toBe(429);
    expect(cookiesOf(second)).toEqual(["pro-file-fedcba9876543210=err:busy; Path=/; Max-Age=60; SameSite=Lax; Secure"]);
    // The busy answer read no cap, built nothing and counted nothing.
    expect(r.events.filter((event) => event === "build")).toHaveLength(1);
    expect(r.counted).toEqual([]);

    release(PRETEND_FILE);
    expect((await first).status).toBe(200);
    expect(r.counted).toEqual([[USER, "long-sheet"]]);

    const third = await serveProFile(ask(), r.deps);
    expect(third.status).toBe(200);
  });

  it("another account is not held up by the first", async () => {
    let release: (file: ProFile) => void = () => undefined;
    const held = new Promise<ProFile>((resolve) => {
      release = resolve;
    });
    const one = rig(tier(["long-sheet"], "user_one").answer, { build: () => held });
    const two = rig(tier(["long-sheet"], "user_two").answer);
    const first = serveProFile(ask(), one.deps);
    await vi.waitFor(() => expect(one.events).toContain("build"));
    expect((await serveProFile(ask(), two.deps)).status).toBe(200);
    release(PRETEND_FILE);
    await first;
  });

  it("two signed-out callers on one connection are held to one at a time; on two connections they are not", async () => {
    let release: (file: ProFile) => void = () => undefined;
    const held = new Promise<ProFile>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const r = rig(tier(["long-sheet"], null).answer, { build: () => ((calls += 1) === 1 ? held : PRETEND_FILE) });
    const first = serveProFile(ask({ headers: { "x-forwarded-for": "2001:db8::d" } }), r.deps);
    await vi.waitFor(() => expect(r.events).toContain("build"));
    expect((await serveProFile(ask({ headers: { "x-forwarded-for": "2001:db8::d" } }), r.deps)).status).toBe(429);
    expect((await serveProFile(ask({ headers: { "x-forwarded-for": "2001:db8::e" } }), r.deps)).status).toBe(200);
    release(PRETEND_FILE);
    await first;
  });

  it("a request that failed or was refused frees its place", async () => {
    const r = rig(tier(["long-sheet"]).answer, {
      build: () => {
        throw new Error("no");
      },
    });
    expect((await serveProFile(ask(), r.deps)).status).toBe(500);
    expect((await serveProFile(ask(), r.deps)).status).toBe(500);
    expect((await serveProFile(ask({ payload: "7" }), r.deps)).status).toBe(400);
    expect((await serveProFile(ask(), r.deps)).status).toBe(500);
  });
});

describe("the long sheet's logo is the server's own (D-06)", () => {
  const logo: BrandLogo = brandFixtureLogo("wide");
  const premium = async (): Promise<BrandHandoff> => ({
    kind: "premium",
    brand: { logo, wallLogo: null, layout: null, lines: EMPTY_BRAND_LINES },
  });
  const real: ProFileBuilders = { "long-sheet": ({ fields, system, brandLogo }) => longSheetFile(fields, system, brandLogo) };

  it("an unreadable brand: 503, and nothing is built or counted", async () => {
    const r = rig(tier(["long-sheet"]).answer, { brand: async () => ({ kind: "unreadable" }) });
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(503);
    expect(cookiesOf(response)).toEqual([cookie("err:unreadable")]);
    expect(r.events).toEqual(["tier", "cap-read", "brand"]);
    expect(r.counted).toEqual([]);
  });

  it("a brand that reads locked for a caller whose tier includes branding is the same refusal: the two reads disagree (WR-03)", async () => {
    const r = rig(tier(["long-sheet", "branding"]).answer, { brand: async () => ({ kind: "locked" }) });
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(503);
    expect(cookiesOf(response)).toEqual([cookie("err:unreadable")]);
    expect(r.events).toEqual(["tier", "cap-read", "brand"]);
    expect(r.counted).toEqual([]);
  });

  it("a brand read that throws is the same refusal", async () => {
    const r = rig(tier(["long-sheet"]).answer, {
      brand: async () => {
        throw new Error("no");
      },
    });
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(503);
    expect(r.events).toEqual(["tier", "cap-read", "brand"]);
    expect(r.logs).toEqual([{ level: "error", line: PRO_FILE_LOG_LINES.brandThrew }]);
  });

  it("a premium brand gives its paper logo; a locked one, or a premium one with no logo, gives none", async () => {
    const withLogo = rig(tier(["long-sheet"]).answer, { brand: premium });
    await serveProFile(ask(), withLogo.deps);
    expect(withLogo.built[0].brandLogo).toEqual(logo);

    const locked = rig(tier(["long-sheet"]).answer);
    await serveProFile(ask(), locked.deps);
    expect(locked.built[0].brandLogo).toBeNull();

    const noLogo = rig(tier(["long-sheet"]).answer, {
      brand: async () => ({ kind: "premium", brand: { logo: null, wallLogo: logo, layout: null, lines: EMPTY_BRAND_LINES } }),
    });
    await serveProFile(ask(), noLogo.deps);
    expect(noLogo.built[0].brandLogo).toBeNull();
  });

  it("a logo in the body changes nothing: the sheet is the same with it and without it, and carries the server's logo", async () => {
    const other = brandFixtureLogo("square");
    const plain = await serveProFile(ask(), rig(tier(["long-sheet"]).answer, { brand: premium, builders: real }).deps);
    const loaded = await serveProFile(
      ask({ extra: { logo: other.src, brandLogo: other.src, brand: JSON.stringify({ logo: other }), tier: "high" } }),
      rig(tier(["long-sheet"]).answer, { brand: premium, builders: real }).deps,
    );
    expect(plain.status).toBe(200);
    expect(loaded.status).toBe(200);
    const plainPdf = pdfContent(new Uint8Array(await plain.arrayBuffer()));
    const loadedPdf = pdfContent(new Uint8Array(await loaded.arrayBuffer()));
    expect(loadedPdf).toBe(plainPdf);
    // The server's own logo is on it: the very sheet the builder makes with that logo, and a picture in it.
    expect(plainPdf).toBe(pdfContent(longSheetFile(board(), "imperial", logo).bytes));
    expect(plainPdf).toMatch(/\/Subtype\s*\/Image/);
    // And with no brand at all, no picture: the body's logo never got in.
    const none = await serveProFile(ask({ extra: { logo: other.src, brandLogo: other.src } }), rig(tier(["long-sheet"]).answer, { builders: real }).deps);
    expect(pdfContent(new Uint8Array(await none.arrayBuffer()))).not.toMatch(/\/Subtype\s*\/Image/);
  });

  it("the brand is read for the long sheet only", async () => {
    const pretend = () => ({ ...PRETEND_FILE, fileName: "Shortboard.brd" });
    const r = rig(tier(["brd-export"]).answer, { builders: { brd: pretend } });
    const response = await serveProFile(ask({ kind: "brd" }), r.deps);
    expect(response.status).toBe(200);
    expect(r.events).not.toContain("brand");
    expect(r.counted).toEqual([[USER, "brd"]]);
  });
});

describe("the answer", () => {
  it("is 200 with the file's type, its name as an attachment, the ok cookie, no length, and the builder's own bytes", async () => {
    const bytes = new Uint8Array(200_000);
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = (i * 17 + 3) % 253;
    const file: ProFile = { fileName: "Éric's 🏄 fish-long-sheet.pdf", mime: "application/pdf", bytes, counts: [] };
    const r = rig(tier(["long-sheet"]).answer, { build: () => file });
    const response = await serveProFile(ask(), r.deps);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toBe(contentDisposition(file.fileName));
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(cookiesOf(response)).toEqual([cookie("ok")]);
    expect(response.headers.has("Content-Length")).toBe(false);
    const body = new Uint8Array(await response.arrayBuffer());
    expect(body.byteLength).toBe(bytes.byteLength);
    expect(Buffer.from(body).equals(Buffer.from(bytes))).toBe(true);
  });

  it("carries the writer's counts in the cookie", async () => {
    const r = rig(tier(["dxf-export"]).answer, { builders: { dxf: () => ({ ...PRETEND_FILE, counts: [120, 146506] }) } });
    const response = await serveProFile(ask({ kind: "dxf" }), r.deps);
    expect(cookiesOf(response)).toEqual([cookie("ok:120:146506")]);
  });

  it("over plain http the cookie is not marked Secure; behind a proxy that says https it is", async () => {
    const plain = await serveProFile(ask({ url: "http://localhost:3141/api/pro-files" }), rig(tier(["long-sheet"]).answer).deps);
    expect(cookiesOf(plain)).toEqual([`pro-file-${TOKEN}=ok; Path=/; Max-Age=60; SameSite=Lax`]);
    const proxied = await serveProFile(
      ask({ url: "http://internal:3000/api/pro-files", headers: { "x-forwarded-proto": "https" } }),
      rig(tier(["long-sheet"]).answer).deps,
    );
    expect(cookiesOf(proxied)).toEqual([cookie("ok")]);
  });

  it("the real long sheet comes back whole, as a PDF named for the board", async () => {
    const r = rig(tier(["long-sheet"]).answer, {
      builders: { "long-sheet": ({ fields, system, brandLogo }) => longSheetFile(fields, system, brandLogo) },
    });
    const response = await serveProFile(ask({ payload: JSON.stringify(board(`Fish 5'10"`)) }), r.deps);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Disposition")).toBe(contentDisposition("Fish 5'10-long-sheet.pdf"));
    const pdf = Buffer.from(await response.arrayBuffer()).toString("latin1");
    expect(pdf.startsWith("%PDF-")).toBe(true);
    expect(pdf).toContain("/Count 1");
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
  });
});

// CR-01, step 3: builds that keep failing cost the caller something. 20 in an hour, then refused for a while.
describe("a caller whose builds keep failing is refused for a while", () => {
  const VISITOR = "2001:db8::bad";
  const fromVisitor = (payload?: string, kind = "brd") => ask({ kind, payload, headers: { "x-forwarded-for": VISITOR } });
  const undrawable = JSON.stringify({ ...board(), outline: { ...board().outline, widePointWidth: 1e20 } });
  const brdRig = (build: () => ProFile | Promise<ProFile> = () => PRETEND_FILE) =>
    rig(tier(["brd-export"], null).answer, { builders: { brd: async () => build() } });

  it("the number is 20, and it is not the 25-an-hour cap", () => {
    expect(PRO_FILE_FAILED_BUILDS_PER_HOUR).toBe(20);
    expect(PRO_FILE_FAILED_BUILDS_PER_HOUR).not.toBe(PRO_FILE_CAP_PER_HOUR);
  });

  it("a board no file can be drawn from counts one failed build for the connection, and nothing against the cap", async () => {
    const r = brdRig();
    const response = await serveProFile(fromVisitor(undrawable), r.deps);
    expect(response.status).toBe(400);
    expect([...r.failures.keys()]).toEqual([`visitor:${VISITOR}`]);
    expect(r.failures.get(`visitor:${VISITOR}`)).toHaveLength(1);
    expect(r.visitors.size).toBe(0);
    expect(r.counted).toEqual([]);
  });

  it("a build stopped at the time limit, and a builder that throws, each count one; the answer is still the plain 500", async () => {
    const stopped = brdRig(() => {
      throw new ProFileBuildStopped();
    });
    const first = await serveProFile(fromVisitor(), stopped.deps);
    expect(first.status).toBe(500);
    expect(cookiesOf(first)).toEqual([cookie("err:fail")]);
    expect(stopped.failures.get(`visitor:${VISITOR}`)).toHaveLength(1);
    expect(stopped.visitors.size).toBe(0);

    const threw = brdRig(() => {
      throw new RangeError("no such board");
    });
    const second = await serveProFile(fromVisitor(), threw.deps);
    expect(second.status).toBe(500);
    expect(threw.failures.get(`visitor:${VISITOR}`)).toHaveLength(1);
  });

  it("a signed-in shaper's failed builds are counted on the account, not on the connection", async () => {
    const r = rig(tier(["long-sheet"]).answer, {
      build: () => {
        throw new Error("no");
      },
    });
    await serveProFile(ask({ headers: { "x-forwarded-for": VISITOR } }), r.deps);
    expect([...r.failures.keys()]).toEqual([`account:${USER}`]);
    expect(r.counted).toEqual([]);
  });

  it("what is not a failed build: a made file, a board a save would refuse, a caller without the tier, a hit on the cap", async () => {
    const made = brdRig();
    expect((await serveProFile(fromVisitor(), made.deps)).status).toBe(200);
    expect(made.failures.size).toBe(0);

    const unsaveable = brdRig();
    expect((await serveProFile(fromVisitor("null"), unsaveable.deps)).status).toBe(400);
    expect(unsaveable.failures.size).toBe(0);

    const noTier = rig(tier([], null).answer);
    expect((await serveProFile(fromVisitor(), noTier.deps)).status).toBe(401);
    expect(noTier.failures.size).toBe(0);

    const capped = rig(tier(["long-sheet"]).answer, { used: PRO_FILE_CAP_PER_HOUR, wait: 12 });
    expect((await serveProFile(ask(), capped.deps)).status).toBe(429);
    expect(capped.failures.size).toBe(0);
  });

  it("20 failed builds in an hour: the next request is refused 429 before anything is read or built, even for a good board; an hour after the first, it is made again", async () => {
    const r = brdRig();
    const startedAt = r.clock.nowMs;
    for (let i = 0; i < PRO_FILE_FAILED_BUILDS_PER_HOUR; i += 1) {
      r.clock.nowMs += 1000;
      const response = await serveProFile(fromVisitor(undrawable), r.deps);
      expect(response.status, `failed build ${i + 1}`).toBe(400);
    }
    r.events.length = 0;

    // A perfectly good board, from the same connection.
    r.clock.nowMs += 1000;
    const refused = await serveProFile(fromVisitor(), r.deps);
    expect(refused.status).toBe(429);
    expect(cookiesOf(refused)).toEqual([cookie("err:fail")]);
    expect(await refused.text()).toBe("The file could not be made. Try again.");
    // The tier is asked (it says who is calling); the cap is not read, and nothing is built or counted anywhere.
    expect(r.events).toEqual(["tier"]);
    expect(r.visitors.size).toBe(0);
    // A refusal for this is not itself a failed build: the wait does not grow by asking again.
    expect(r.failures.get(`visitor:${VISITOR}`)).toHaveLength(PRO_FILE_FAILED_BUILDS_PER_HOUR);

    // Another connection is untouched.
    const other = await serveProFile(ask({ kind: "brd", headers: { "x-forwarded-for": "2001:db8::900d" } }), r.deps);
    expect(other.status).toBe(200);

    // One hour after the first failed build, that one no longer counts.
    r.clock.nowMs = startedAt + 1000 + HOUR;
    const again = await serveProFile(fromVisitor(), r.deps);
    expect(again.status).toBe(200);
  });

  it("if the count of failed builds cannot be read, the file is made anyway (D-17), and one fixed line is logged", async () => {
    const r = rig(tier(["brd-export"], null).answer, {
      builders: { brd: async () => PRETEND_FILE },
      failedBuilds: {
        allowed: () => {
          throw new Error(`no memory for ${VISITOR}`);
        },
        record: () => undefined,
      },
    });
    const response = await serveProFile(fromVisitor(), r.deps);
    expect(response.status).toBe(200);
    expect(r.logs).toEqual([{ level: "warn", line: PRO_FILE_LOG_LINES.failedBuildsUnread }]);
    expect(JSON.stringify(r.logs)).not.toContain(VISITOR);
  });

  it("if a failed build cannot be counted, the answer is the same refusal, and one fixed line is logged", async () => {
    const r = rig(tier(["brd-export"], null).answer, {
      builders: { brd: async () => PRETEND_FILE },
      failedBuilds: {
        allowed: () => true,
        record: () => {
          throw new Error(`no memory for ${VISITOR}`);
        },
      },
    });
    const response = await serveProFile(fromVisitor(undrawable), r.deps);
    expect(response.status).toBe(400);
    expect(cookiesOf(response)).toEqual([cookie("err:bad")]);
    expect(r.logs).toEqual([
      { level: "warn", line: `${PRO_FILE_LOG_LINES.undrawable} (brd)` },
      { level: "warn", line: PRO_FILE_LOG_LINES.failedBuildsUnwritten },
    ]);
    expect(JSON.stringify(r.logs)).not.toContain(VISITOR);
  });
});
