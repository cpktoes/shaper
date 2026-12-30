import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PRICING_ROUTE } from "@/lib/pricing/pricing-route";
import {
  HOME_PATH,
  LIVE_ORIGIN,
  PLAN_MARK,
  PLAN_MARK_CHANGED,
  PLAN_MARK_WELCOME,
  RETURN_PATHS,
  allowedOrigin,
  localSittingOpen,
  planMarkOf,
  safeReturnPath,
  withPlanMark,
} from "./return-path";
import { LOCAL_SITTING_ENV } from "./dev-forward";
import { keyPlace } from "./stripe-client";

/**
 * Where a shaper lands after Stripe's page (Phase 29, threat T-29-03): only ever one of the app's own pages on the
 * app's own site, whatever a browser sends.
 */

describe("safeReturnPath: the page a shaper is sent back to", () => {
  it.each(RETURN_PATHS.map((path) => [path]))("%s is one of the app's pages and is answered as it is", (path) => {
    expect(safeReturnPath(path)).toBe(path);
  });

  it("the list holds the home page, the pricing page, the Shop and every design screen there is", () => {
    const screens = readdirSync(resolve(process.cwd(), "app/design"), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `/design/${entry.name}`);
    expect(screens).toHaveLength(8);
    expect([...RETURN_PATHS].sort()).toEqual(["/", PRICING_ROUTE, "/shop", ...screens].sort());
    expect(HOME_PATH).toBe("/");
  });

  it("anything after a ? or a # is dropped: nothing typed into an address rides along", () => {
    expect(safeReturnPath("/pricing?plan=welcome")).toBe("/pricing");
    expect(safeReturnPath("/pricing?next=https://evil.example")).toBe("/pricing");
    expect(safeReturnPath("/design/rails#top")).toBe("/design/rails");
    expect(safeReturnPath("/?a=1#b")).toBe("/");
    expect(safeReturnPath("/shop#?x")).toBe("/shop");
  });

  it.each([
    ["another site, two slashes", "//evil.example"],
    ["another site, two slashes and a page of ours", "//evil.example/pricing"],
    ["a backslash", "/\\evil.example"],
    ["a backslash after a slash-dot", "/.\\evil.example"],
    ["a full address", "https://evil.example/pricing"],
    ["a full address on our own name", "https://www.shaperassistant.com/pricing"],
    ["a full address with our site as a user name", "https://www.shaperassistant.com@evil.example/"],
    ["a scheme alone", "javascript:alert(1)"],
    ["a data address", "data:text/html,hello"],
    ["an encoded slash", "/%2Fevil.example"],
    ["an encoded slash, twice", "/%2F%2Fevil.example"],
    ["an encoded backslash", "/%5Cevil.example"],
    ["a doubly encoded slash", "/%252Fevil.example"],
    ["an encoded page of ours", "/%70ricing"],
    ["dots that climb", "/design/../../evil"],
    ["dots that land on a page of ours", "/design/../pricing"],
    ["a page of ours with a trailing slash", "/pricing/"],
    ["a page of ours in capitals", "/Pricing"],
    ["a page of ours with a space before it", " /pricing"],
    ["a page of ours with a tab in it", "/pri\tcing"],
    ["a page of ours with a line break after it", "/pricing\n"],
    ["a page of ours with a null byte after it", "/pricing\u0000"],
    ["a page that does not exist", "/admin"],
    ["a page under one of ours", "/pricing/extra"],
    ["a design screen that does not exist", "/design/secret"],
    ["the design folder alone", "/design"],
    ["an API route", "/api/webhooks/stripe"],
    ["a page with no slash", "pricing"],
    ["an empty text", ""],
    ["a question mark alone", "?plan=welcome"],
  ])("%s is answered with the home page", (_name, value) => {
    expect(safeReturnPath(value)).toBe("/");
  });

  it.each([[null], [undefined], [7], [true], [{}], [["/pricing"]], [{ toString: () => "/pricing" }]])(
    "a value that is not text (%s) is answered with the home page, and nothing is thrown",
    (value) => {
      expect(safeReturnPath(value)).toBe("/");
    },
  );
});

describe("allowedOrigin: the site a shaper is sent back to", () => {
  it("the live site is answered as the list spells it", () => {
    expect(LIVE_ORIGIN).toBe("https://www.shaperassistant.com");
    expect(allowedOrigin("https://www.shaperassistant.com")).toBe(LIVE_ORIGIN);
  });

  it.each([["http://localhost:3000"], ["http://localhost:3100"], ["http://localhost:3291"], ["http://localhost:1"], ["http://localhost:65535"]])(
    "%s, a dev server on this machine, is answered as it is",
    (origin) => {
      expect(allowedOrigin(origin)).toBe(origin);
    },
  );

  // 29-REVIEW IN-03: a dev server's address is a return site only outside a production build.
  it.each([["http://localhost:3000"], ["http://localhost:3100"], ["http://localhost:3107"], ["http://localhost:65535"]])(
    "in a production build %s is no site at all, and the live site still is",
    (origin) => {
      expect(allowedOrigin(origin, true)).toBeNull();
      expect(allowedOrigin(origin, false)).toBe(origin);
      expect(allowedOrigin(LIVE_ORIGIN, true)).toBe(LIVE_ORIGIN);
    },
  );

  it("left to itself it asks the build: a production build refuses localhost, anything else allows it", () => {
    const before = process.env.NODE_ENV;
    try {
      vi.stubEnv("NODE_ENV", "production");
      expect(allowedOrigin("http://localhost:3000")).toBeNull();
      expect(allowedOrigin(LIVE_ORIGIN)).toBe(LIVE_ORIGIN);
      for (const build of ["development", "test"]) {
        vi.stubEnv("NODE_ENV", build);
        expect(allowedOrigin("http://localhost:3000"), build).toBe("http://localhost:3000");
      }
    } finally {
      vi.unstubAllEnvs();
      expect(process.env.NODE_ENV).toBe(before);
    }
  });

  // Phase 32 (plan 32-05): the two other settings are read here too, each once and by its whole name. Next writes in
  // only NODE_ENV when it builds; these two are looked up in the server's own settings on every press.
  it("the build is read in the literal form Next writes in when it builds, and only the sitting's two settings beside it", () => {
    const source = readFileSync(resolve(process.cwd(), "lib/billing/return-path.ts"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(source).toMatch(/productionBuild: boolean = process\.env\.NODE_ENV === "production"/);
    expect(source).toContain(`localSitting: boolean = localSittingOpen(process.env.${LOCAL_SITTING_ENV}, process.env.VERCEL_ENV)`);
    expect(source.match(/process\.env/g)).toHaveLength(3);
  });

  describe("a sitting with test money on the built app (Phase 32, plan 32-05): closed unless everything is right", () => {
    const LOCAL = "http://localhost:3000";
    afterEach(() => void vi.unstubAllEnvs());

    it.each([[undefined], [""], ["development"]])("open with the setting exactly 1 and Vercel's word for the place %j", (place) => {
      expect(localSittingOpen("1", place)).toBe(true);
    });

    it.each([["production"], ["preview"], ["Production"], ["development "], ["staging"], ["1"]])(
      "closed on Vercel and anywhere it can't name (%j), whatever the setting says",
      (place) => {
        expect(localSittingOpen("1", place)).toBe(false);
      },
    );

    it.each([[undefined], [""], ["0"], ["true"], ["TRUE"], ["yes"], ["01"], ["1 "], [" 1"], ["1\n"], ["11"]])("closed with the setting %j", (setting) => {
      for (const place of [undefined, "", "development"]) expect(localSittingOpen(setting, place)).toBe(false);
    });

    it("a production build takes this Mac's address only in a sitting, and still only that one form of it", () => {
      expect(allowedOrigin(LOCAL, true, true)).toBe(LOCAL);
      expect(allowedOrigin(LOCAL, true, false)).toBeNull();
      expect(allowedOrigin(LIVE_ORIGIN, true, true)).toBe(LIVE_ORIGIN);
      for (const wrong of ["https://localhost:3000", "http://localhost", "http://127.0.0.1:3000", "http://localhost.evil.example:3000", "http://localhost:3000/pricing", "https://evil.example"]) {
        expect(allowedOrigin(wrong, true, true), wrong).toBeNull();
      }
    });

    it("left to itself in a production build, it reads the two settings at each press, and any one wrong means the live site only", () => {
      vi.stubEnv("NODE_ENV", "production");
      const at = (setting: string | undefined, place: string | undefined) => {
        vi.stubEnv(LOCAL_SITTING_ENV, setting);
        vi.stubEnv("VERCEL_ENV", place);
        expect(allowedOrigin(LIVE_ORIGIN)).toBe(LIVE_ORIGIN);
        return allowedOrigin(LOCAL);
      };
      expect(at(undefined, undefined)).toBeNull();
      expect(at("1", undefined)).toBe(LOCAL);
      expect(at("1", "development")).toBe(LOCAL);
      expect(at("1", "production")).toBeNull();
      expect(at("1", "preview")).toBeNull();
      expect(at("0", "development")).toBeNull();
      expect(at(undefined, "development")).toBeNull();
    });

    it("wherever a sitting can be open, the app uses no live key: only a test key is ever taken there", () => {
      for (const place of [undefined, "", "development", "preview", "production"]) {
        if (localSittingOpen("1", place)) expect(keyPlace("live", place), String(place)).toBe(false);
      }
      expect(keyPlace("test", "development")).toBe(true);
    });
  });

  it.each([
    ["another site", "https://evil.example"],
    ["the live site over plain http", "http://www.shaperassistant.com"],
    ["the live site without www", "https://shaperassistant.com"],
    ["the look-alike with an extra s", "https://www.shapersassistant.com"],
    ["the live site with a port", "https://www.shaperassistant.com:444"],
    ["the live site with a path", "https://www.shaperassistant.com/pricing"],
    ["the live site with a trailing slash", "https://www.shaperassistant.com/"],
    ["the live site as a user name", "https://www.shaperassistant.com@evil.example"],
    ["the live site as a subdomain of another", "https://www.shaperassistant.com.evil.example"],
    ["the live site in capitals", "HTTPS://WWW.SHAPERASSISTANT.COM"],
    ["a preview address", "https://shaper-abc123.vercel.app"],
    ["localhost with no port", "http://localhost"],
    ["localhost over https", "https://localhost:3000"],
    ["localhost as a subdomain", "http://localhost.evil.example:3000"],
    ["localhost as a user name", "http://localhost:3000@evil.example"],
    ["localhost with a path", "http://localhost:3000/pricing"],
    ["localhost with a port too big", "http://localhost:65536"],
    ["localhost with port zero", "http://localhost:0"],
    ["localhost with a port that starts with zero", "http://localhost:03000"],
    ["localhost with letters for a port", "http://localhost:abc"],
    ["localhost with a line break after it", "http://localhost:3000\n"],
    ["this machine by number", "http://127.0.0.1:3000"],
    ["the word null, which a browser sends from a sandboxed page", "null"],
    ["an empty text", ""],
  ])("%s is no site at all", (_name, origin) => {
    expect(allowedOrigin(origin)).toBeNull();
  });

  it.each([[null], [undefined], [3000], [{}], [["https://www.shaperassistant.com"]]])("a value that is not text (%s) is no site at all", (origin) => {
    expect(allowedOrigin(origin)).toBeNull();
  });
});

describe("the mark an address carries on the way back", () => {
  it("is ?plan=welcome after paying and ?plan=changed after a change", () => {
    expect(PLAN_MARK).toBe("plan");
    expect(withPlanMark("/pricing", PLAN_MARK_WELCOME)).toBe("/pricing?plan=welcome");
    expect(withPlanMark("/", PLAN_MARK_CHANGED)).toBe("/?plan=changed");
  });

  it("only those two values are a mark: a tier typed into the address is nothing", () => {
    expect(planMarkOf("welcome")).toBe("welcome");
    expect(planMarkOf("changed")).toBe("changed");
    for (const value of ["high", "low", "epic", "paid", "Welcome", "welcome ", "", null, undefined, 1, ["welcome"]]) {
      expect(planMarkOf(value), String(value)).toBeNull();
    }
  });
});
