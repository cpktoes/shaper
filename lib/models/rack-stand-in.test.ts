import { readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { inchesToMm } from "@/lib/geometry/units";
import { BOARD_PRESETS } from "@/lib/geometry/presets";
import { rackModelsFromRows, rackShopState } from "./rack-models";
import {
  RACK_STAND_IN_COPY_ID,
  RACK_STAND_IN_COPY_ORIGIN,
  RACK_STAND_IN_DEFAULT_COUNT,
  RACK_STAND_IN_ENV,
  RACK_STAND_IN_HIDDEN_ID,
  RACK_STAND_IN_MAX_COUNT,
  RACK_STAND_IN_ROUTE,
  RACK_STAND_IN_SAVE_COOKIE,
  RACK_STAND_IN_SESSION_COOKIE,
  RACK_STAND_IN_SHARED_SESSION,
  RACK_STAND_IN_SLOW_SAVE_MS,
  STAND_IN_LONG_NAME,
  rackStandInRouteEnabled,
  rackStandInSession,
  resolveRackStandInSave,
  standInBoardCount,
  standInRackRows,
  standInRowsWithLocks,
  standInRowsWithNames,
  standInRowsWithPublic,
  standInRowsWithStartedFrom,
  standInRowsWithUnhidden,
} from "./rack-stand-in";

/**
 * Phase 15's practice rack (RESEARCH Pattern 8): the stand-in boards the browser suite sees at
 * `/test-rack`, and the switch that keeps that page off the live site — pinned exactly like
 * `forcedErrorRouteEnabled`'s own truth table.
 */

describe("RACK_STAND_IN_ROUTE / RACK_STAND_IN_ENV / counts", () => {
  it("names the route, the flag and the counts", () => {
    expect(RACK_STAND_IN_ROUTE).toBe("/test-rack");
    expect(RACK_STAND_IN_ENV).toBe("SHAPER_RACK_STAND_IN");
    expect(RACK_STAND_IN_DEFAULT_COUNT).toBe(15);
    expect(RACK_STAND_IN_MAX_COUNT).toBe(100);
  });
});

describe("rackStandInRouteEnabled", () => {
  it("is true in development with the flag on", () => {
    expect(rackStandInRouteEnabled({ nodeEnv: "development", flag: "1" })).toBe(true);
  });

  it("is false in production even with the flag on", () => {
    expect(rackStandInRouteEnabled({ nodeEnv: "production", flag: "1" })).toBe(false);
  });

  it("is false in production with no flag", () => {
    expect(rackStandInRouteEnabled({ nodeEnv: "production", flag: undefined })).toBe(false);
  });

  it("is false in development with no flag", () => {
    expect(rackStandInRouteEnabled({ nodeEnv: "development", flag: undefined })).toBe(false);
  });

  it("is false in development with flag 'true' (not the exact string '1')", () => {
    expect(rackStandInRouteEnabled({ nodeEnv: "development", flag: "true" })).toBe(false);
  });

  it("is false in development with flag ' 1' (not exactly '1')", () => {
    expect(rackStandInRouteEnabled({ nodeEnv: "development", flag: " 1" })).toBe(false);
  });
});

describe("standInBoardCount", () => {
  it("is 15 with no ?boards= at all", () => {
    expect(standInBoardCount(undefined)).toBe(15);
  });

  it("reads a plain number", () => {
    expect(standInBoardCount("30")).toBe(30);
    expect(standInBoardCount("1")).toBe(1);
  });

  it("clamps to 1 to 100", () => {
    expect(standInBoardCount("0")).toBe(1);
    expect(standInBoardCount("-4")).toBe(1);
    expect(standInBoardCount("500")).toBe(100);
  });

  it("is 15 for anything unreadable", () => {
    expect(standInBoardCount("abc")).toBe(15);
    expect(standInBoardCount("")).toBe(15);
    expect(standInBoardCount("12abc")).toBe(15);
    expect(standInBoardCount([])).toBe(15);
  });

  it("reads the first of a repeated ?boards=", () => {
    expect(standInBoardCount(["4", "9"])).toBe(4);
  });
});

describe("standInRackRows", () => {
  it("gives 100 rows with unique ids that all pass the rack's own validation, nothing logged", () => {
    const rows = standInRackRows(100);
    expect(rows).toHaveLength(100);
    expect(new Set(rows.map((row) => row.id)).size).toBe(100);
    expect(rows[0].id).toBe("stand-in-01");
    const log = vi.fn();
    const models = rackModelsFromRows(rows, log);
    expect(models).toHaveLength(100);
    expect(log).not.toHaveBeenCalled();
  });

  // 5,050 boards through the full validation, which since 15-01 also works out each board's turn and
  // since Phase 16 counts every litre the 3D board draws: about 20 s alone, past a minute with the rest
  // of the suite and a browser run beside it — so it carries its own limit, the way blank-fit.test.ts's
  // whole-catalogue checks do.
  it("every count from 1 to 100 survives the rack's validation with that many boards", () => {
    for (let count = 1; count <= 100; count++) {
      const log = vi.fn();
      expect(rackModelsFromRows(standInRackRows(count), log)).toHaveLength(count);
      expect(log).not.toHaveBeenCalled();
    }
  }, 180_000);

  it("is deterministic", () => {
    expect(standInRackRows(30)).toEqual(standInRackRows(30));
  });

  it("starts with the four presets in their own blanks, the Fish a swallow", () => {
    const models = rackModelsFromRows(standInRackRows(4));
    expect(models.map((model) => model.name)).toEqual(BOARD_PRESETS.map((preset) => preset.name));
    for (const model of models) expect(model.snapshot.blank).not.toBeNull();
    expect(models[1].snapshot.outline.tail.kind).toBe("swallow");
  });

  it("holds hand-set boards from 5'2\" to 9'4\"", () => {
    const models = rackModelsFromRows(standInRackRows(100));
    expect(models.some((model) => model.snapshot.blank === null)).toBe(true);
    const lengths = models.map((model) => model.snapshot.outline.length);
    expect(Math.min(...lengths)).toBeCloseTo(inchesToMm(62), 6);
    expect(Math.max(...lengths)).toBeCloseTo(inchesToMm(112), 6);
  });

  it("holds one board with a long name, and every board's own name matches its row", () => {
    const rows = standInRackRows(100);
    expect(STAND_IN_LONG_NAME.length).toBeGreaterThan(40);
    expect(rows.filter((row) => row.name === STAND_IN_LONG_NAME)).toHaveLength(1);
    expect(rows[5].name).toBe(STAND_IN_LONG_NAME);
    for (const model of rackModelsFromRows(rows)) expect(model.snapshot.boardName).toBe(model.name);
  });

  it("steps each board one hour further back, so the automatic order is the list order", () => {
    const rows = standInRackRows(100);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].updatedAt.getTime()).toBe(rows[i - 1].updatedAt.getTime() - 3_600_000);
    }
  });
});

describe("standInRowsWithLocks (quick 261008-lsy)", () => {
  it("marks exactly the named boards locked and leaves every other field alone", () => {
    const rows = standInRackRows(3);
    const result = standInRowsWithLocks(rows, new Set(["stand-in-02"]));
    expect(result.map((row) => row.locked)).toEqual([false, true, false]);
    expect(result.map((row) => ({ ...row, locked: undefined }))).toEqual(rows.map((row) => ({ ...row, locked: undefined })));
  });

  it("an empty set locks nothing", () => {
    expect(standInRowsWithLocks(standInRackRows(2), new Set()).every((row) => row.locked === false)).toBe(true);
  });

  it("a locked row comes out of rackModelsFromRows as a locked rack card", () => {
    const [first, second] = rackModelsFromRows(standInRowsWithLocks(standInRackRows(2), new Set(["stand-in-01"])), vi.fn());
    expect([first.locked, second.locked]).toEqual([true, false]);
  });
});

describe("the practice rack's saves (WR-04)", () => {
  const on = { nodeEnv: "development", flag: "1", signedIn: false, session: "abc-123" };

  it("names its two cookies and the slow save's wait", () => {
    expect(RACK_STAND_IN_SAVE_COOKIE).toBe("shaper-rack-stand-in-save");
    expect(RACK_STAND_IN_SESSION_COOKIE).toBe("shaper-rack-stand-in-session");
    expect(RACK_STAND_IN_SLOW_SAVE_MS).toBe(1500);
  });

  it("stores at once with no save cookie, or any word but fail and slow", () => {
    for (const choice of [undefined, "", "ok", "FAIL", "Slow"]) {
      expect(resolveRackStandInSave({ ...on, choice })).toEqual({ kind: "store", session: "abc-123", delayMs: 0 });
    }
  });

  it("fails for fail, and stores after the wait for slow", () => {
    expect(resolveRackStandInSave({ ...on, choice: "fail" })).toEqual({ kind: "fail" });
    expect(resolveRackStandInSave({ ...on, choice: "slow" })).toEqual({
      kind: "store",
      session: "abc-123",
      delayMs: RACK_STAND_IN_SLOW_SAVE_MS,
    });
  });

  it("is off for a signed-in shaper, whatever the cookies say", () => {
    expect(resolveRackStandInSave({ ...on, signedIn: true, choice: "fail" })).toEqual({ kind: "off" });
    expect(resolveRackStandInSave({ ...on, signedIn: true, choice: undefined })).toEqual({ kind: "off" });
  });

  it("is off wherever the practice rack is: never in production, never without the flag exactly '1'", () => {
    for (const env of [
      { nodeEnv: "production", flag: "1" },
      { nodeEnv: "production", flag: undefined },
      { nodeEnv: "development", flag: undefined },
      { nodeEnv: "development", flag: "true" },
      { nodeEnv: "development", flag: " 1" },
    ]) {
      expect(resolveRackStandInSave({ ...on, ...env, choice: "fail" })).toEqual({ kind: "off" });
      expect(resolveRackStandInSave({ ...on, ...env, choice: undefined })).toEqual({ kind: "off" });
    }
  });

  it("keeps a plain session id, and puts everyone else on the shared rack", () => {
    expect(rackStandInSession("abc-123_XYZ")).toBe("abc-123_XYZ");
    expect(rackStandInSession("a".repeat(64))).toBe("a".repeat(64));
    for (const raw of [undefined, "", "a".repeat(65), "has space", "../etc", "a;b"]) {
      expect(rackStandInSession(raw)).toBe(RACK_STAND_IN_SHARED_SESSION);
    }
    expect(resolveRackStandInSave({ ...on, session: undefined, choice: undefined })).toEqual({
      kind: "store",
      session: RACK_STAND_IN_SHARED_SESSION,
      delayMs: 0,
    });
  });
});

describe("standInRowsWithNames (quick 261008-raw)", () => {
  it("renames exactly the named boards, in the row and in the snapshot's own boardName, and leaves the rest deep-equal", () => {
    const rows = standInRackRows(3);
    const result = standInRowsWithNames(rows, new Map([["stand-in-02", "Renamed Fish"]]));
    expect(result[1].name).toBe("Renamed Fish");
    expect((result[1].snapshot as { design: { boardName: string } }).design.boardName).toBe("Renamed Fish");
    expect(result[0]).toEqual(rows[0]);
    expect(result[2]).toEqual(rows[2]);
    // Nothing else about the renamed board moved.
    expect({ ...result[1], name: undefined, snapshot: undefined }).toEqual({ ...rows[1], name: undefined, snapshot: undefined });
  });

  it("an empty map renames nothing", () => {
    const rows = standInRackRows(2);
    expect(standInRowsWithNames(rows, new Map())).toEqual(rows);
  });

  it("a renamed row still comes out of rackModelsFromRows as a rack card with the new name", () => {
    const [first] = rackModelsFromRows(standInRowsWithNames(standInRackRows(1), new Map([["stand-in-01", "Tracer Fish"]])), vi.fn());
    expect(first.name).toBe("Tracer Fish");
  });
});

describe("standInRowsWithStartedFrom: the practice rack names the copy's original (quick 261214-kh4)", () => {
  const rows = standInRackRows(16);

  it("no value leaves every row exactly as it was", () => {
    expect(standInRowsWithStartedFrom(rows, undefined)).toEqual(rows);
  });

  it("a name changes only the copy fixture's startedFromName, every other row the very same object", () => {
    const result = standInRowsWithStartedFrom(rows, "Pacific Swallow Twin");
    for (const [i, row] of result.entries()) {
      if (row.id === RACK_STAND_IN_COPY_ID) {
        expect(row).toEqual({ ...rows[i], startedFromName: "Pacific Swallow Twin" });
      } else {
        expect(row).toBe(rows[i]);
      }
    }
  });

  it("a rack under sixteen boards has no copy, so nothing changes", () => {
    const fifteen = standInRackRows(15);
    expect(standInRowsWithStartedFrom(fifteen, "Pacific Swallow Twin")).toEqual(fifteen);
  });

  it("a repeated value reads the first; a blank or whitespace-only value changes nothing", () => {
    const copyOf = (out: ReturnType<typeof standInRowsWithStartedFrom>) =>
      out.find((row) => row.id === RACK_STAND_IN_COPY_ID)?.startedFromName;
    expect(copyOf(standInRowsWithStartedFrom(rows, ["A", "B"]))).toBe("A");
    expect(copyOf(standInRowsWithStartedFrom(rows, ""))).toBe(RACK_STAND_IN_COPY_ORIGIN);
    expect(copyOf(standInRowsWithStartedFrom(rows, "   "))).toBe(RACK_STAND_IN_COPY_ORIGIN);
    expect(copyOf(standInRowsWithStartedFrom(rows, "  Fish Twin  "))).toBe("Fish Twin");
  });

  it("the value is clamped to 200 characters by code point, never splitting an emoji", () => {
    const copyOf = (out: ReturnType<typeof standInRowsWithStartedFrom>) =>
      out.find((row) => row.id === RACK_STAND_IN_COPY_ID)?.startedFromName ?? "";
    const long = copyOf(standInRowsWithStartedFrom(rows, "🌊".repeat(250)));
    expect(Array.from(long)).toHaveLength(200);
    expect(long).toBe("🌊".repeat(200));
  });

  it("every row still comes out of rackModelsFromRows as a rack card", () => {
    const models = rackModelsFromRows(standInRowsWithStartedFrom(rows, "Pacific Swallow Twin"), vi.fn());
    expect(models).toHaveLength(16);
    expect(models.find((model) => model.id === RACK_STAND_IN_COPY_ID)?.startedFromName).toBe("Pacific Swallow Twin");
  });
});

describe("the Community Board Shop's practice boards (Phase 21, 21-04)", () => {
  it("on a rack of sixteen, board 15 is hidden from the Shop and board 16 a copy started from Fish", () => {
    const rows = standInRackRows(16);
    expect(RACK_STAND_IN_HIDDEN_ID).toBe("stand-in-15");
    expect(RACK_STAND_IN_COPY_ID).toBe("stand-in-16");
    expect(rows[14].id).toBe(RACK_STAND_IN_HIDDEN_ID);
    expect(rows[14].hiddenAt).toBeInstanceOf(Date);
    expect(rows[15].id).toBe(RACK_STAND_IN_COPY_ID);
    expect(rows[15].startedFromName).toBe("Fish");
    expect(RACK_STAND_IN_COPY_ORIGIN).toBe("Fish");
    for (const row of rows.slice(0, 14)) {
      expect(row.hiddenAt ?? null).toBeNull();
      expect(row.startedFromName ?? null).toBeNull();
      expect(row.isPublic ?? false).toBe(false);
    }
    const models = rackModelsFromRows(rows, vi.fn());
    expect(models[14].shop).toBe("hidden");
    expect(models[15].shop).toBe("private");
    expect(models[15].startedFromName).toBe("Fish");
  });

  it("racks of fifteen or fewer carry neither fixture", () => {
    for (const count of [1, 4, 15]) {
      for (const row of standInRackRows(count)) {
        expect(row.hiddenAt ?? null).toBeNull();
        expect(row.startedFromName ?? null).toBeNull();
      }
    }
  });

  it("standInRowsWithPublic flips only the named boards, either way, and leaves every other row as it was", () => {
    const rows = standInRackRows(16);
    const result = standInRowsWithPublic(rows, { "stand-in-02": true, [RACK_STAND_IN_HIDDEN_ID]: false });
    expect(result[1].isPublic).toBe(true);
    expect(result[14].isPublic).toBe(false);
    result.forEach((row, i) => {
      if (i === 1 || i === 14) return;
      expect(row).toBe(rows[i]);
    });
    const models = rackModelsFromRows(result, vi.fn());
    expect(models[1].shop).toBe("public");
    // A board the founder hid stays hidden, whatever its public flag says.
    expect(models[14].shop).toBe("hidden");
  });

  it("an empty set of flags changes nothing", () => {
    const rows = standInRackRows(3);
    expect(standInRowsWithPublic(rows, {})).toEqual(rows);
  });

  it("standInRowsWithUnhidden empties the hidden mark on exactly the named boards, and the unhidden board reads public (quick 261213-363)", () => {
    const rows = standInRackRows(16);
    const result = standInRowsWithUnhidden(rows, new Set([RACK_STAND_IN_HIDDEN_ID]));
    expect(result[14].hiddenAt).toBeNull();
    // Nothing else on the board changes: the hide never cleared its public setting, and the Unhide never writes it.
    expect({ ...result[14], hiddenAt: rows[14].hiddenAt }).toEqual(rows[14]);
    expect(rackShopState(result[14])).toBe("public");
    result.forEach((row, i) => {
      if (i === 14) return;
      expect(row).toBe(rows[i]);
    });
    expect(standInRowsWithUnhidden(rows, new Set())).toEqual(rows);
    expect(rackModelsFromRows(result, vi.fn())[14].shop).toBe("public");
  });
});

describe("boundary: the practice rack's saves stay on the server and off the live site", () => {
  const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

  function sourceFiles(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) return sourceFiles(full);
      return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
    });
  }

  it("lib/rack-stand-in-server.ts reads the literal process.env.NODE_ENV, the form Next inlines in a real build", () => {
    const source = readFileSync(join(REPO_ROOT, "lib/rack-stand-in-server.ts"), "utf8");
    expect(source).toContain("nodeEnv: process.env.NODE_ENV");
    expect(source).not.toMatch(/const\s+\w+\s*=\s*process\.env\.NODE_ENV/);
  });

  it("nothing under components/ imports lib/rack-stand-in-server.ts", () => {
    const offenders = sourceFiles(join(REPO_ROOT, "components")).filter((file) =>
      /from\s+["'][^"']*rack-stand-in-server["']/.test(readFileSync(file, "utf8")),
    );
    expect(offenders).toEqual([]);
  });

  it("only the rack-order action, the board actions, the Shop's actions (the founder's Unhide, quick 261213-363), the save box's private count (Phase 27, D-31) and the practice rack's page import it", () => {
    const importers = [...sourceFiles(join(REPO_ROOT, "app")), ...sourceFiles(join(REPO_ROOT, "lib"))]
      .filter((file) => /from\s+["'][^"']*rack-stand-in-server["']/.test(readFileSync(file, "utf8")))
      .map((file) => relative(REPO_ROOT, file).split(sep).join("/"))
      .sort();
    expect(importers).toEqual([
      "app/actions/rack-order.ts",
      "app/actions/shop.ts",
      "app/api/private-boards/route.ts",
      "app/design/actions.ts",
      "app/test-rack/page.tsx",
    ]);
  });
});
