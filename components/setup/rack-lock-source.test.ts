import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The Board Rack's padlocked Make private (Phase 27, D-13, D-16): what the source must keep true whatever is drawn. The
 * window is mounted beside the rack, never inside the ⋯ menu's popup, where a dialog loses its focus and its keys; the
 * row only opens that window, so no board is ever changed by it; and it is offered only to somebody signed in whose plan
 * is known to lack private boards.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

const code = (path: string) => stripComments(readFileSync(join(REPO_ROOT, path), "utf8"));

const rack = code("components/setup/board-rack.tsx");
const menu = code("components/setup/rack-card-menu.tsx");
const caption = code("components/setup/rack-caption.tsx");

/** The names a file takes from any module whose path matches. */
function namesImportedFrom(source: string, from: RegExp): string[] {
  return [...source.matchAll(/import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g)]
    .filter((match) => from.test(match[2]))
    .flatMap((match) => match[1].split(","))
    .map((name) => name.trim().split(/\s+as\s+/).pop()!.trim())
    .filter((name) => name !== "");
}

describe("who is offered the padlocked Make private", () => {
  it("the rack still asks the tier about private boards, and asks the lock beside it", () => {
    expect(rack).toMatch(/const premium = useEntitlements\(\)\.has\("private-boards"\);/);
    expect(rack.match(/useLock\("private-boards"\)/g) ?? []).toHaveLength(1);
  });

  it("only somebody signed in, and only on a padlock (an unreadable record answers open)", () => {
    expect(rack).toMatch(/const privateLock = useLock\("private-boards"\);/);
    expect(rack).toMatch(/const \{ signedIn, unreadable: planUnread \} = useEntitlements\(\);/);
    expect(rack).toMatch(/const privateLocked = privateLock === "padlock" && signedIn;/);
  });

  it("the caption hands both props to the menu, and the menu's one rule decides the row", () => {
    expect(caption).toMatch(/privateLocked=\{privateLocked\}/);
    expect(caption).toMatch(/onLockedPrivate=\{onLockedPrivate\}/);
    expect(menu).toMatch(/rackShopRowOf\(\{ shop, premium, canUnhide, privateLocked, planUnread \}\)/);
  });
});

describe("a plan that can't be read offers nothing to press (D-24)", () => {
  it("the rack's reading reaches the menu's one rule, whichever state the switch is in", () => {
    expect(rack).toMatch(/planUnread=\{planUnread\}/);
    expect(caption).toMatch(/planUnread=\{planUnread\}/);
    expect(rack).not.toMatch(/live && (?:unreadable|planUnread)/);
  });
});

describe("the Shop row is a command or plain words, never a tick (quick 261226-svh, D-01)", () => {
  it("the lock row is the menu's one tick-box, written once", () => {
    expect(menu.match(/<Menu\.CheckboxItem\b/g) ?? []).toHaveLength(1);
    expect(menu).toMatch(/<Menu\.CheckboxItem\s+checked=\{locked\}/);
  });

  it("the words with nothing to press name the lock row's group, and carry no handler", () => {
    expect(menu.match(/data-rack-shop-state/g) ?? []).toHaveLength(1);
    const label = menu.match(/<Menu\.GroupLabel\s+data-rack-shop-state[\s\S]*?<\/Menu\.GroupLabel>/)?.[0];
    expect(label).toBeDefined();
    expect(label).not.toMatch(/\bon[A-Z]\w*=/);
  });

  it("every row's words come from the one rule", () => {
    expect(menu).toMatch(/rackShopRowWords\(\{ row: shopRow, shop \}\)/);
    expect(menu).not.toMatch(/SHOP_COPY/);
  });
});

describe("the private count is worked out once and drawn twice (quick 261226-svh, D-02)", () => {
  it("the rack works it out once and hands the heading's own value down to the menu", () => {
    expect(rack.match(/rackPrivateCountText\(/g) ?? []).toHaveLength(1);
    expect(rack).toMatch(/privateCount=\{privateCount\}/);
    expect(caption).toMatch(/privateCount=\{privateCount\}/);
    for (const [name, source] of [["rack-card-menu.tsx", menu], ["rack-caption.tsx", caption]] as const) {
      expect(source, name).not.toMatch(/rackPrivateCountText|privateUsed/);
    }
  });
});

describe("the lock window stands beside the rack, never inside the menu", () => {
  it("board-rack.tsx renders it once; the menu and the caption never do", () => {
    expect(rack.match(/<PlanLockDialog\b/g) ?? []).toHaveLength(1);
    expect(rack).toMatch(/<PlanLockDialog\s+subject="private-boards"/);
    for (const [name, source] of [["rack-card-menu.tsx", menu], ["rack-caption.tsx", caption]] as const) {
      expect(source, name).not.toMatch(/PlanLockDialog|plan-lock-dialog/);
    }
  });

  it("the rack itself holds no menu, so the window cannot be inside one", () => {
    expect(rack).not.toMatch(/<Menu\.|@base-ui\/react\/menu/);
  });
});

describe("the row explains and never writes", () => {
  const actions = namesImportedFrom(rack, /^@\/app\/(?:design\/actions|actions\/)/);

  it("the check below knows the rack's Server Actions by name", () => {
    expect(actions).toEqual(expect.arrayContaining(["setModelPublic", "setModelLocked", "deleteModel", "unhideModel"]));
  });

  it("the handler given as onLockedPrivate only opens the window: it awaits nothing and names no Server Action", () => {
    const handler = rack.match(/onLockedPrivate=\{([^}]*)\}/)?.[1];
    expect(handler).toBe("() => setPrivateLockOpen(true)");
    expect(handler).not.toMatch(/\bawait\b|\basync\b/);
    for (const action of actions) expect(handler, action).not.toContain(action);
  });

  it("the row calls that handler and is never greyed or blocked", () => {
    const row = menu.match(/<Menu\.Item\s+data-rack-make-private[\s\S]*?<\/Menu\.Item>/)?.[0];
    expect(row).toBeDefined();
    expect(row).toMatch(/onClick=\{onLockedPrivate\}/);
    expect(row).toMatch(/aria-label=\{lockedName\(shopWords, "private-boards"\)\}/);
    expect(row).toMatch(/<PadlockBadge\b/);
    expect(row).not.toMatch(/\bdisabled\b|DISABLED_CLASS|opacity/);
  });
});
