import { describe, expect, it } from "vitest";
import {
  CHECK_OWNER_PREFIX,
  CHECK_ROUNDS,
  CHECK_TOGETHER,
  CheckSurprise,
  describeCheckFailure,
  inventedOwner,
  raceVerdict,
} from "./board-limit-check";

/**
 * The pure parts of the saved-board limit's proof (Phase 28, D-18): the account it invents, what it says about a race,
 * and what it says about a failure. The script itself (`scripts/check-board-limits.ts`) needs a real database; its
 * text is held by `board-limit-check-source.test.ts`.
 *
 * Every host, address and account id here is made up for the test.
 */

describe("the account the check invents", () => {
  it("is the prefix and the random letters", () => {
    expect(CHECK_OWNER_PREFIX).toBe("check-board-limits-");
    expect(inventedOwner("abc123")).toBe("check-board-limits-abc123");
  });

  it("can never start the way a real account id starts, whatever the letters", () => {
    for (const random of ["abc123", "user_abc", "", "0000"]) {
      const owner = inventedOwner(random);
      expect(owner.startsWith(CHECK_OWNER_PREFIX), random).toBe(true);
      expect(owner.startsWith("user_"), random).toBe(false);
    }
  });
});

describe("how hard the race is run", () => {
  it("is eight saves together, five rounds in a row", () => {
    expect(CHECK_TOGETHER).toBe(8);
    expect(CHECK_ROUNDS).toBe(5);
  });
});

describe("the verdict on a race", () => {
  it("passes when exactly the limit landed", () => {
    expect(raceVerdict(3, 3)).toEqual({ passed: true, line: "3 landed and the limit was 3" });
    expect(raceVerdict(5, 5).passed).toBe(true);
  });

  it("fails when one too many landed, and says how many and what the limit was", () => {
    const verdict = raceVerdict(4, 3);
    expect(verdict.passed).toBe(false);
    expect(verdict.line).toBe("4 landed and the limit was 3: more got in than the limit allows");
  });

  it("fails when too few landed: a save that should have landed did not", () => {
    const verdict = raceVerdict(2, 3);
    expect(verdict.passed).toBe(false);
    expect(verdict.line).toBe("2 landed and the limit was 3: a write that should have landed did not");
  });
});

/** A driver's error as Neon throws it: a message that names the database's host, and a code. */
function driverError(code: unknown): Error {
  const error = new Error("getaddrinfo ENOTFOUND ep-made-up-host.neon.invalid while connecting");
  error.name = "NeonDbError";
  return Object.assign(error, { code });
}

describe("a failure in words that never quote the database", () => {
  it("answers a driver error's kind and code only, never its message", () => {
    const line = describeCheckFailure(driverError("42883"));
    expect(line).toBe("a NeonDbError, code 42883");
    expect(line).not.toContain("made-up-host");
    expect(line).not.toContain("getaddrinfo");
  });

  it("answers the kind alone when there is no code", () => {
    expect(describeCheckFailure(driverError(undefined))).toBe("a NeonDbError");
    expect(describeCheckFailure(driverError(null))).toBe("a NeonDbError");
    expect(describeCheckFailure(new TypeError("made-up-host.neon.invalid"))).toBe("a TypeError");
    expect(describeCheckFailure("made-up-host.neon.invalid")).toBe("a string");
  });

  it("reads the driver's kind and code from inside the query builder's wrapper, whose own message holds the statement", () => {
    // Drizzle wraps a single statement's failure: its message quotes the SQL and the parameters, the code is inside.
    const wrapped = new Error("Failed query: select made-up-host.neon.invalid\nparams: check-board-limits-abc", {
      cause: driverError("42883"),
    });
    expect(describeCheckFailure(wrapped)).toBe("an Error (from a NeonDbError, code 42883)");
  });

  it("drops a code or a name that is not a plain short word, since it could hold the host", () => {
    expect(describeCheckFailure(driverError("ep-made-up-host.neon.invalid"))).toBe("a NeonDbError");
    const odd = driverError("42883");
    odd.name = "ep-made-up-host.neon.invalid";
    expect(describeCheckFailure(odd)).toBe("an error, code 42883");
  });

  it("answers the check's own surprise in the check's own words", () => {
    const surprise = new CheckSurprise("4 landed and the limit was 3");
    expect(describeCheckFailure(surprise)).toBe("4 landed and the limit was 3");
  });
});
