import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { capCheckRefusal, type CapCheckSettings } from "./cap-check-guard";

/**
 * The cap check's guard (Phase 26, code review IN-03): the check writes rows, so it runs with the Development settings
 * and nowhere else. Every key and address here is made up for the test and shaped like no real one.
 */

const HOW = "npx --no-install vercel env run -- npx --no-install tsx scripts/check-pro-file-cap.ts";
const ADDRESS = "postgresql://nobody:nothing@db.invalid/shaper";
const DEV_KEY = "sk_test_made-up-not-a-key";
const PROD_KEY = "sk_live_made-up-not-a-key";

const development: CapCheckSettings = { DATABASE_URL: ADDRESS, CLERK_SECRET_KEY: DEV_KEY };

describe("where the cap check may run", () => {
  it("runs with the Development settings: the development Clerk key beside a database address, and nothing typed", () => {
    expect(capCheckRefusal(development, [], HOW)).toBeNull();
    expect(capCheckRefusal({ ...development, VERCEL_ENV: "development" }, [], HOW)).toBeNull();
    expect(capCheckRefusal({ ...development, VERCEL_ENV: "" }, [], HOW)).toBeNull();
  });

  it("is stopped when Vercel says the environment is Production, or Preview, which reads the production database too", () => {
    for (const env of ["production", "preview", "Production", "staging"]) {
      const refusal = capCheckRefusal({ ...development, VERCEL_ENV: env }, [], HOW);
      expect(refusal, env).toMatch(/^Stopped: .*not the development environment\. Nothing was read or changed\.$/);
    }
  });

  it("is stopped with only a database address in the process: the founder's hand-written production file holds no development key", () => {
    const refusal = capCheckRefusal({ DATABASE_URL: ADDRESS }, [], HOW);
    expect(refusal).toMatch(/^Stopped: .*runs only with the Development settings/);
    expect(refusal).toContain("Nothing was read or changed.");
  });

  it("is stopped with the production Clerk key, and with anything that is not a Clerk secret key at all", () => {
    expect(capCheckRefusal({ DATABASE_URL: ADDRESS, CLERK_SECRET_KEY: PROD_KEY }, [], HOW)).toMatch(/production instance's/);
    for (const key of ["", "pk_test_made-up-not-a-key", "[SENSITIVE]", "sk_test_", " sk_test_made-up", "sk_test_made up"]) {
      expect(capCheckRefusal({ DATABASE_URL: ADDRESS, CLERK_SECRET_KEY: key }, [], HOW), key).toMatch(/runs only with the Development settings/);
    }
  });

  it("is stopped with no database address", () => {
    expect(capCheckRefusal({ CLERK_SECRET_KEY: DEV_KEY }, [], HOW)).toMatch(/^Stopped: no database address in this process\./);
    expect(capCheckRefusal({ DATABASE_URL: "", CLERK_SECRET_KEY: DEV_KEY }, [], HOW)).toMatch(/no database address/);
  });

  it("takes no options: anything typed is refused by its name, before any setting is looked at", () => {
    expect(capCheckRefusal(development, ["--production"], HOW)).toMatch(/takes no options, and it was given "--production"/);
    expect(capCheckRefusal({}, ["--force"], HOW)).toMatch(/takes no options/);
    // Only the option's name, cut short: a pasted address never reaches the line.
    const pasted = capCheckRefusal(development, [`--database=${ADDRESS}`], HOW);
    expect(pasted).toContain('"--database"');
    expect(pasted).not.toContain("db.invalid");
  });

  it("no refusal ever quotes a key or an address", () => {
    const cases: [CapCheckSettings, string[]][] = [
      [{ DATABASE_URL: ADDRESS, CLERK_SECRET_KEY: PROD_KEY }, []],
      [{ DATABASE_URL: ADDRESS, CLERK_SECRET_KEY: DEV_KEY, VERCEL_ENV: "production" }, []],
      [{ DATABASE_URL: ADDRESS }, []],
      [{ DATABASE_URL: ADDRESS, CLERK_SECRET_KEY: "something-else-entirely" }, []],
      [development, [ADDRESS]],
    ];
    for (const [settings, typed] of cases) {
      const refusal = capCheckRefusal(settings, typed, HOW) ?? "";
      expect(refusal).not.toBe("");
      expect(refusal).not.toContain("made-up-not-a-key");
      expect(refusal).not.toContain("db.invalid");
      expect(refusal).not.toContain("something-else-entirely");
    }
  });
});

describe("the script asks the guard before it loads anything that connects", () => {
  const script = readFileSync(fileURLToPath(new URL("../../scripts/check-pro-file-cap.ts", import.meta.url)), "utf8");

  it("the guard is called, and the database client is imported only after it", () => {
    const guard = script.indexOf("capCheckRefusal(");
    const client = script.indexOf('import("@/lib/db/client")');
    expect(guard).toBeGreaterThan(-1);
    expect(client).toBeGreaterThan(guard);
    // The client is never imported at the top of the file, where it would connect before the guard ran.
    expect(script).not.toMatch(/^import[^\n]*from\s*"@\/lib\/db\/client"/m);
  });

  it("the script reads no settings file of any kind", () => {
    expect(script).not.toMatch(/loadEnvFile|dotenv|readFileSync|_ENV_FILE/);
  });
});
