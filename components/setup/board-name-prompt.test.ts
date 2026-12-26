import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SHOP_COPY } from "@/lib/shop/shop-copy";

/**
 * The save box's Shop line and its refusal (Phase 21, 21-04; D-02, D-17, D-19, D-29; UI E13, E14). Saving is for a
 * signed-in shaper only and the browser suite has no account, so the line has no browser proof: these source contracts,
 * in the idiom of `components/brand/brand-source.test.ts`, are its proof, with the founder's own look on the live site.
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
    expect(prompt).toMatch(/\{SHOP_COPY\.saveBox\.lead\}/);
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

  it("shows only when the server's hand-off says the shaper has no premium mark", () => {
    expect(prompt).toMatch(/const\s+premium\s*=\s*useEntitlements\(\)\.has\("private-by-default"\)/);
    expect(prompt).toMatch(/\{!premium\s*&&\s*\(\s*<p\s+data-save-box-shop-line\s+className="mt-1 text-xs text-surf-ink-muted"/);
    // Never a claim read in the browser.
    expect(prompt).not.toMatch(/useUser|sessionClaims|publicMetadata|isPremiumClaims/);
  });

  // Phase 27 (D-14, D-16): once charging has started the line reads by plan; until then it is today's, held above.
  it("once charging has started, the one rule picks the line, from the lock and the server's own two facts", () => {
    expect(prompt).toMatch(/const privateLock = useLock\("private-boards"\);/);
    expect(prompt).toMatch(/const \{ live, unreadable \} = useEntitlements\(\);/);
    expect(prompt).toMatch(
      /\{live &&\s*saveBoxLead\(\{\s*live,\s*unreadable,\s*locked: privateLock === "padlock",\s*tierName: TIER_NAMES\[lockTierOf\("private-boards"\)\],?\s*\}\)\}/,
    );
    expect(prompt.match(/\bsaveBoxLead\(/g) ?? []).toHaveLength(1);
  });

  it("until then today's line is drawn, by the same held expression, for the same shapers", () => {
    expect(prompt).toMatch(/\{!live && <>\{SHOP_COPY\.saveBox\.lead\}<\/>\}/);
    expect(prompt).toContain('const premium = useEntitlements().has("private-by-default");');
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
