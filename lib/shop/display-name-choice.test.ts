import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DISPLAY_NAME_KEY_INDEX,
  displayNameKey,
  emailDomainAllowed,
  FOUNDER_EMAIL_DOMAIN,
  isDisplayNameTaken,
  isReservedName,
  RESERVED_NAME_KEY,
  reservedNameKey,
  shouldAskDisplayName,
  standInNameIsTaken,
} from "./display-name-choice";
import {
  COMMUNITY_STAND_IN_DEFAULT_NAME,
  SHOP_STAND_IN_COUNT,
  SHOP_STAND_IN_DISPLAY_NAMES,
  SHOP_STAND_IN_LONG_DISPLAY_NAME,
  standInShopRows,
} from "./shop-stand-in";

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** A file's text with its comments taken out, so a wiring check reads code, never a sentence about it. */
function codeOf(path: string): string {
  return readFileSync(join(REPO_ROOT, path), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1")
    .replace(/^\s*--.*$/gm, "");
}

describe("displayNameKey (D-38): the value Postgres's lower(regexp_replace(btrim(x), '\\s+', ' ', 'g')) returns", () => {
  it("folds capitals and runs of spaces, and trims", () => {
    for (const name of ["Salt Line", "salt line", "SALT LINE", "  Salt   Line  ", "Salt Line "]) {
      expect(displayNameKey(name), name).toBe("salt line");
    }
  });

  it("keeps everything else as typed", () => {
    expect(displayNameKey("Salt Line Surfboards")).toBe("salt line surfboards");
    expect(displayNameKey("O'Neill")).toBe("o'neill");
    expect(displayNameKey("Kelly")).toBe("kelly");
  });
});

describe("shouldAskDisplayName (D-36)", () => {
  it("never asks a signed-out visitor", () => {
    expect(shouldAskDisplayName({ kind: "signed-out" })).toBe(false);
  });

  it("asks a signed-in shaper whose name was read and is not there", () => {
    expect(shouldAskDisplayName({ kind: "signed-in", nameRead: true, displayName: null })).toBe(true);
  });

  it("never asks a shaper who has a name", () => {
    expect(shouldAskDisplayName({ kind: "signed-in", nameRead: true, displayName: "Salt Line" })).toBe(false);
  });

  it("never asks on a failed read", () => {
    expect(shouldAskDisplayName({ kind: "signed-in", nameRead: false, displayName: null })).toBe(false);
  });
});

describe("isDisplayNameTaken (D-38): the index's unique violation, read by code and constraint", () => {
  const taken = { code: "23505", constraint: DISPLAY_NAME_KEY_INDEX };

  it("reads the index's 23505 as taken, at the top or down the cause chain", () => {
    expect(isDisplayNameTaken(taken)).toBe(true);
    expect(isDisplayNameTaken(Object.assign(new Error("Failed query: insert"), { cause: taken }))).toBe(true);
    const twoDeep = Object.assign(new Error("outer"), {
      cause: Object.assign(new Error("Failed query: insert"), { cause: taken }),
    });
    expect(isDisplayNameTaken(twoDeep)).toBe(true);
  });

  it("reads a 23505 that names no constraint as taken", () => {
    expect(isDisplayNameTaken({ code: "23505" })).toBe(true);
  });

  it("never reads another constraint, another code or the message text as taken", () => {
    expect(isDisplayNameTaken({ code: "23505", constraint: "user_preferences_pkey" })).toBe(false);
    expect(isDisplayNameTaken({ code: "23503", constraint: DISPLAY_NAME_KEY_INDEX })).toBe(false);
    expect(isDisplayNameTaken(new Error(`duplicate key 23505 violates ${DISPLAY_NAME_KEY_INDEX}`))).toBe(false);
  });

  it("answers false for nothing, for text and for a cause that is itself", () => {
    expect(isDisplayNameTaken(null)).toBe(false);
    expect(isDisplayNameTaken(undefined)).toBe(false);
    expect(isDisplayNameTaken("23505")).toBe(false);
    const loop: { cause?: unknown } = {};
    loop.cause = loop;
    expect(isDisplayNameTaken(loop)).toBe(false);
  });
});

describe("standInNameIsTaken (the stand-in's index)", () => {
  const fixedKeys = new Set(["salt line"]);

  it("never refuses the session its own name", () => {
    expect(standInNameIsTaken({ key: "salt line", ownKey: "salt line", fixedKeys, holder: "other", session: "me" })).toBe(false);
  });

  it("refuses a fixed stand-in name", () => {
    expect(standInNameIsTaken({ key: "salt line", ownKey: null, fixedKeys, holder: undefined, session: "me" })).toBe(true);
  });

  it("refuses a name another session holds, and allows one this session holds", () => {
    expect(standInNameIsTaken({ key: "twin fin", ownKey: null, fixedKeys, holder: "other", session: "me" })).toBe(true);
    expect(standInNameIsTaken({ key: "twin fin", ownKey: null, fixedKeys, holder: "me", session: "me" })).toBe(false);
  });

  it("allows a name nobody has", () => {
    expect(standInNameIsTaken({ key: "twin fin", ownKey: null, fixedKeys, holder: undefined, session: "me" })).toBe(false);
  });
});

describe("the reserved name (D-40)", () => {
  it("is shaperassistant, folded without spaces, dots, hyphens or underscores", () => {
    expect(RESERVED_NAME_KEY).toBe("shaperassistant");
    expect(reservedNameKey("The_Shaper.Assistant - Team")).toBe("theshaperassistantteam");
  });

  it("catches every spelling of Shaper Assistant", () => {
    for (const name of ["Shaper Assistant", "ShaperAssistant", "shaper-assistant", "Shaper Assistant Team", "the_shaper.assistant", "SHAPER  ASSISTANT"]) {
      expect(isReservedName(name), name).toBe(true);
    }
  });

  it("leaves other names alone", () => {
    for (const name of ["Shaper", "Assistant", "Shapers Assistant", "Salt Line"]) {
      expect(isReservedName(name), name).toBe(false);
    }
  });
});

describe("emailDomainAllowed (D-40): exactly shaperassistant.com", () => {
  it("allows the domain in any capitals", () => {
    expect(FOUNDER_EMAIL_DOMAIN).toBe("shaperassistant.com");
    expect(emailDomainAllowed("x@ShaperAssistant.com")).toBe(true);
    expect(emailDomainAllowed("x@shaperassistant.com")).toBe(true);
  });

  it("refuses a look-alike, a subdomain, another ending and no address at all", () => {
    for (const email of ["x@shapersassistant.com", "x@mail.shaperassistant.com", "x@shaperassistant.co", "shaperassistant.com", ""]) {
      expect(emailDomainAllowed(email), email).toBe(false);
    }
  });
});

describe("wiring: the key rule and migration 0018 agree", () => {
  const migration = "drizzle/0018_display_name_unique.sql";

  it("the schema and the migration both name the index", () => {
    expect(codeOf("lib/db/schema.ts")).toContain(DISPLAY_NAME_KEY_INDEX);
    expect(codeOf(migration)).toContain(DISPLAY_NAME_KEY_INDEX);
  });

  it("the migration runs the expression these cases document, verbatim", () => {
    expect(codeOf(migration)).toContain("lower(regexp_replace(btrim(display_name), '\\s+', ' ', 'g'))");
  });

  it("the rules file imports nothing", () => {
    expect(codeOf("lib/shop/display-name-choice.ts")).not.toMatch(/^\s*import\s/m);
  });
});

describe("the stand-in's names (21-11)", () => {
  it("SHOP_STAND_IN_DISPLAY_NAMES is the stand-in boards' distinct display names, read from the boards", () => {
    const fromRows = [...new Set(standInShopRows(SHOP_STAND_IN_COUNT).flatMap((row) => (row.displayName === null ? [] : [row.displayName])))];
    expect([...SHOP_STAND_IN_DISPLAY_NAMES].sort()).toEqual(fromRows.sort());
    expect(SHOP_STAND_IN_DISPLAY_NAMES).toContain(SHOP_STAND_IN_LONG_DISPLAY_NAME);
  });

  it("the default name is nobody else's and is not reserved", () => {
    const keys = SHOP_STAND_IN_DISPLAY_NAMES.map(displayNameKey);
    expect(keys).not.toContain(displayNameKey(COMMUNITY_STAND_IN_DEFAULT_NAME));
    expect(isReservedName(COMMUNITY_STAND_IN_DEFAULT_NAME)).toBe(false);
  });
});

describe("wiring: the dialog is mounted once and cannot be dismissed (D-36)", () => {
  it("app/layout.tsx imports DisplayNameDialog and renders it exactly once", () => {
    const layout = codeOf("app/layout.tsx");
    expect(layout).toMatch(/import\s*\{\s*DisplayNameDialog\s*\}\s*from\s*"@\/components\/community\/display-name-dialog"/);
    expect(layout.split("<DisplayNameDialog").length - 1).toBe(1);
  });

  it("the dialog turns off the outside tap and the close button", () => {
    const dialog = codeOf("components/community/display-name-dialog.tsx");
    expect(dialog).toContain("disablePointerDismissal");
    expect(dialog).toContain("showCloseButton={false}");
  });
});
