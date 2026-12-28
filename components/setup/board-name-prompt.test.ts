import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { PRIVATE_BOARDS_URL, privateCountOf } from "./use-private-count";

/**
 * The save box's Shop line and its refusal (Phase 21, 21-04; D-02, D-17, D-19, D-29; UI E13, E14), held as source
 * contracts in the idiom of `components/brand/brand-source.test.ts`. Since Phase 27 (D-31) `e2e/save-box-lines.spec.ts`
 * opens the box too, with a stand-in for Clerk, and reads each plan's line in it.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

const read = (path: string) => readFileSync(join(REPO_ROOT, path), "utf8");
const prompt = stripComments(read("components/setup/board-name-prompt.tsx"));

describe("the save box's Shop line (UI E13)", () => {
  it("reads the contract's words: the lead, then How the Shop works", () => {
    expect(SHOP_COPY.saveBox.lead).toBe("Saved boards join the Community Board Shop. Private boards are a premium feature. ");
    expect(SHOP_COPY.saveBox.link).toBe("How the Shop works");
    expect(prompt).toMatch(/import\s*\{\s*saveBoxLead,\s*SHOP_COPY\s*\}\s*from\s*["']@\/lib\/shop\/shop-copy["']/);
  });

  it("makes How the Shop works a plain link to the Privacy page, with no heading anchor (D-29)", () => {
    expect(prompt).toMatch(/import\s+Link\s+from\s*["']next\/link["']/);
    expect(prompt).toMatch(/<Link\s+href="\/privacy"\s+className=\{LINK\}>\s*\{SHOP_COPY\.saveBox\.link\}\s*<\/Link>/);
    expect(prompt).not.toMatch(/\/privacy#/);
  });

  it("draws the link in the legal pages' own link style", () => {
    const legalLink = read("components/legal/legal-document.tsx").match(/const LINK = "([^"]+)";/)?.[1];
    const promptLink = prompt.match(/const LINK = "([^"]+)";/)?.[1];
    expect(legalLink).toBeDefined();
    expect(promptLink).toBe(legalLink);
  });

  it("asks the server's hand-off who sees which line, never a claim read in the browser", () => {
    expect(prompt).toMatch(/const \{ tier, live, unreadable, signedIn, limits, has \} = useEntitlements\(\);/);
    expect(prompt).toMatch(/startsPrivate: has\("private-by-default"\)/);
    expect(prompt).not.toMatch(/useUser|sessionClaims|publicMetadata|isPremiumClaims/);
  });

  // Phase 27 (D-14, D-16, D-31, D-32): `saveBoxLead` picks every line, today's included, and is held word for word by
  // `lib/shop/save-box-lead.test.ts`.
  it("the one rule picks the line, and the box draws it, or no line at all when the rule says so", () => {
    expect(prompt.match(/\bsaveBoxLead\(/g) ?? []).toHaveLength(1);
    expect(prompt).toMatch(/locked: privateLock === "padlock"/);
    expect(prompt).toMatch(/const privateLock = useLock\("private-boards"\);/);
    expect(prompt).toMatch(/privateTierName: TIER_NAMES\[lockTierOf\("private-boards"\)\]/);
    expect(prompt).toMatch(/ownTierName: TIER_NAMES\[tier\]/);
    expect(prompt).toMatch(/\{lead !== null && \(/);
    expect(prompt).toMatch(/<p data-save-box-shop-line className="mt-1 text-xs text-surf-ink-muted">\s*\{lead\}\s*<Link/);
  });
});

describe("the save box's private count (Phase 27, D-31)", () => {
  const hook = stripComments(read("components/setup/use-private-count.ts"));

  it("which plan has a count is the rack's own rule, never a second one", () => {
    expect(prompt).toMatch(/import\s*\{\s*countedPrivateAllowance\s*\}\s*from\s*["']@\/components\/setup\/rack-config["']/);
    expect(prompt).toMatch(/countedPrivateAllowance\(\{ limits, signedIn, planUnread: unreadable \}\)/);
    expect(prompt).not.toMatch(/limits\.|savedBoards|privateBoards\b/);
  });

  it("is asked for only while the box is open, and only with an allowance to count against", () => {
    expect(prompt).toMatch(/usePrivateCount\(open, allowance\)/);
    expect(hook).toMatch(/const asking = open && allowance !== null;/);
    expect(hook).toMatch(/if \(!asking\) return;\s*const question = new AbortController\(\);\s*fetch\(/);
    expect(hook.match(/fetch\(/g) ?? []).toHaveLength(1);
  });

  it("is a plain read and never a Server Action: those go one at a time, and Save would wait behind it", () => {
    expect(PRIVATE_BOARDS_URL).toBe("/api/private-boards");
    expect(existsSync(join(REPO_ROOT, "app", PRIVATE_BOARDS_URL, "route.ts"))).toBe(true);
    expect(hook).not.toMatch(/app\/design\/actions|app\/actions|use server/);
    // Nothing about saving looks at the count.
    const submit = prompt.slice(prompt.indexOf("const handleSubmit"), prompt.indexOf("return (\n    <Dialog"));
    expect(submit).toContain("onSave(");
    expect(submit).not.toMatch(/\bused\b|allowance/);
    expect(prompt).toMatch(/disabled=\{saving\}/);
  });

  it("anything that is not a whole number of boards reads as not known", () => {
    expect(privateCountOf({ used: 0 })).toBe(0);
    expect(privateCountOf({ used: 7 })).toBe(7);
    for (const odd of [{ used: null }, { used: -1 }, { used: 1.5 }, { used: "2" }, { used: Number.NaN }, {}, null, undefined, "2", 2, []]) {
      expect(privateCountOf(odd), JSON.stringify(odd)).toBeNull();
    }
  });
});

describe("the save box says which board this will be (Phase 28, D-06)", () => {
  const provider = stripComments(read("components/limits/board-limit-provider.tsx"));
  const hook = provider.slice(provider.indexOf("export function useBoardNumberLine("));

  it("draws the hook's words on a line of their own, over an unseen copy that holds their room, above the Shop line", () => {
    expect(prompt.match(/\buseBoardNumberLine\(open\)/g)).toHaveLength(1);
    expect(prompt).toMatch(/<p data-save-box-board-number className="mt-1 text-xs text-surf-ink-muted">\s*\{boardNumber\.words\}\s*<\/p>/);
    expect(prompt).toMatch(/<p aria-hidden data-save-box-board-number-room className="invisible mt-1 text-xs">\s*\{boardNumber\.room\}\s*<\/p>/);
    expect(prompt.indexOf("data-save-box-board-number ")).toBeLessThan(prompt.indexOf("data-save-box-shop-line"));
  });

  it("neither the line nor its room exists where no limit applies", () => {
    expect(prompt).toMatch(/\{boardNumber !== null && \(\s*<div className="grid/);
    expect(hook).toMatch(/if \(savedLimit === null\) return null;/);
  });

  it("asks afresh each time the box opens, only with a limit in force, and never joins the strip's own ask", () => {
    expect(hook).toMatch(/const asking = open && savedLimit !== null;/);
    expect(hook).toMatch(/if \(!asking\) return;/);
    expect(hook.match(/askCount\(\)/g)).toHaveLength(1);
    expect(hook).toMatch(/\}, \[asking, askCount\]\);/);
    expect(hook).not.toMatch(/askCountOnLoad|\bcount\b/);
  });

  it("nothing about saving looks at it", () => {
    const submit = prompt.slice(prompt.indexOf("const handleSubmit"), prompt.indexOf("return (\n    <Dialog"));
    expect(submit).not.toMatch(/boardNumber/);
  });
});

describe("the save box's refusal (UI E14)", () => {
  it("maps BlockedNameError to the one refusal sentence, in the existing error slot", () => {
    expect(SHOP_COPY.blockedName).toBe("Pick another name — this one can't be shown in the Shop.");
    expect(prompt).toMatch(/import\s*\{\s*BlockedNameError(?:,\s*NoDisplayNameError)?\s*\}\s*from\s*["']@\/lib\/shop\/shop-refusal["']/);
    expect(prompt).toMatch(/instanceof BlockedNameError\s*\?\s*SHOP_COPY\.blockedName\s*:/);
    expect(prompt).toMatch(/<p className="text-sm text-destructive">\{error\}<\/p>/);
  });

  it("closes on NoDisplayNameError so the Pick a display name box is the only dialog open (quick 261215-s5k)", () => {
    expect(prompt).toMatch(/if \(caught instanceof NoDisplayNameError\) \{\s*handleOpenChange\(false\);\s*return;\s*\}/);
  });

  it("never imports the word list: the check is the server's", () => {
    expect(prompt).not.toMatch(/blocked-words/);
  });
});
