import { compile } from "@tailwindcss/node";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Source-and-compiled-stylesheet contract for the account controls Phase 10 makes finger-sized
 * (D-05/D-06) — the same idiom `components/rails/view-full-sized-dialog.test.ts`/`.css.test.ts`
 * already use for a control this project cannot render in a browser.
 *
 * This is the ONLY automated proof for the Sign-in row's growth and Clerk's avatar prop — not an
 * addition to `e2e/phone-account.spec.ts`'s own coverage, a replacement for it. Empirically
 * confirmed at execution time (2026-09-10): under this suite's deliberately fake Clerk keys
 * (`playwright.config.ts`'s own header comment), `useUser().isLoaded` never settles `true` —
 * confirmed by polling the account slot's DOM for over 20 seconds, well past this suite's own
 * assertion timeouts. That gates BOTH of these out of the browser suite at once:
 *   - `NavAuthControl`'s signed-out "Sign in" row (D-06) — never renders; the component is stuck
 *     on its loading-placeholder branch the whole run.
 *   - Clerk's `<UserButton />` avatar (D-05) — never renders, for the same reason, and never
 *     would even if it did (no real Clerk instance is reachable from this test's fake key).
 * `e2e/phone-account.spec.ts` measures the one state that IS reachable in a browser — the loading
 * placeholder, which renders unconditionally while `isLoaded` is false — and defers the rest to
 * this file, plus the founder's real-device pass in the end-of-phase sweep.
 *
 * PHON-07's sign-in banner (`SignInBanner`) is gated behind the exact same `if (!isLoaded) return
 * null;` line, so it never appears on a `/design/*` route in this suite either — confirmed by
 * navigating there with no dismissal at all and polling for its copy for over 20 seconds. Its
 * dismiss-button contract lives here too, in the one Vitest file this plan is allowed to create,
 * rather than in a second new file — the reason is identical to the two components above.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const NAV_PATH = "components/auth/nav-auth-control.tsx";
const BANNER_PATH = "components/auth/sign-in-banner.tsx";
const GLOBALS_CSS_PATH = path.join(REPO_ROOT, "app/globals.css");
const GLOBALS_CSS_SOURCE = readFileSync(GLOBALS_CSS_PATH, "utf8");
const GLOBALS_CSS_BASE = path.dirname(GLOBALS_CSS_PATH);

/** Strips `//` line comments and `/* *\/` block comments — the same helper
 * `components/rails/view-full-sized-dialog.test.ts` copies from `lib/units-isolation.test.ts`. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

function readStripped(relativePath: string): string {
  return stripComments(readFileSync(path.join(REPO_ROOT, relativePath), "utf8"));
}

/** Slices from the nearest `<tagName` before `anchor` to the following `>`, so a case can assert
 * one element's own className without the whole file's text as a search space. */
function tagAround(source: string, anchor: string, tagName: string): string {
  const anchorIndex = source.indexOf(anchor);
  expect(anchorIndex, `anchor "${anchor}" not found in source`).toBeGreaterThanOrEqual(0);
  const tagStart = source.lastIndexOf(`<${tagName}`, anchorIndex);
  expect(tagStart, `no <${tagName} found before "${anchor}"`).toBeGreaterThanOrEqual(0);
  const tagEnd = source.indexOf(">", anchorIndex);
  return source.slice(tagStart, tagEnd + 1);
}

/** Compiles `app/globals.css` fresh (no candidates carried over between cases) and builds exactly
 * the given candidate class names, returning the emitted CSS text. */
async function compileCandidates(candidates: string[]): Promise<string> {
  const compiler = await compile(GLOBALS_CSS_SOURCE, { base: GLOBALS_CSS_BASE, onDependency: () => {} });
  return compiler.build(candidates);
}

describe("nav-auth-control.tsx — source contract", () => {
  it("D-06: the signed-out Sign in button carries all three coarse row-growth tokens and keeps text-sm", () => {
    const source = readStripped(NAV_PATH);
    const buttonTag = tagAround(source, "setDialogOpen(true)", "button");
    expect(buttonTag, "missing coarse:flex").toContain("coarse:flex");
    expect(buttonTag, "missing coarse:min-h-11").toContain("coarse:min-h-11");
    expect(buttonTag, "missing coarse:items-center").toContain("coarse:items-center");
    expect(buttonTag, "the word's own text-sm size was changed").toContain("text-sm");
  });

  it("the loading placeholder claims the same footprint as the grown row/avatar under a coarse pointer", () => {
    const source = readStripped(NAV_PATH);
    const placeholderTag = tagAround(source, 'aria-hidden className="block', "span");
    expect(placeholderTag, "missing the resting size-7").toContain("size-7");
    expect(placeholderTag, "missing coarse:size-11").toContain("coarse:size-11");
  });

  it("D-05: the signed-in branch returns Clerk's button directly, with no wrapper, carrying the important-flagged coarse padding class", () => {
    const source = readStripped(NAV_PATH);
    // No element (a <div>, a <span>, anything) may sit between `return` and `<UserButton` — a
    // wrapper would insert its own opening tag there and this regex would stop matching.
    expect(
      source,
      "the signed-in branch does not return <UserButton /> directly — a wrapper may have been introduced",
    ).toMatch(/if\s*\(isSignedIn\)\s*\{\s*[\s\S]{0,400}?return\s*<UserButton\b/);
    // The pre-authorised D-05 fallback: the sweep came back "unsure, looks the same to me" for
    // the plain coarse:p-2 class, so the class now carries Tailwind's trailing `!` important
    // marker, so it outranks whatever Clerk's own runtime stylesheet declares.
    expect(source, "missing appearance.elements.userButtonTrigger with the important flag").toMatch(
      /appearance=\{\{\s*elements:\s*\{\s*userButtonTrigger:\s*["']coarse:p-2!["']/,
    );
  });

  it("carries no credential handling of its own — the only value handed to Clerk is a class name", () => {
    const source = readStripped(NAV_PATH);
    // Built from parts so this assertion's own text can never match itself.
    const tokenNeedle = ["sess", "ionToken"].join("");
    const emailNeedle = ["ema", "il"].join("");
    const useridNeedle = ["user", "Id"].join("");
    expect(source, `names ${tokenNeedle}`).not.toContain(tokenNeedle);
    expect(source, `names ${emailNeedle}`).not.toContain(emailNeedle);
    expect(source, `reads a raw ${useridNeedle}`).not.toContain(useridNeedle);
    // The only string literal reaching the `elements` prop is the padding class.
    expect(source, "appearance prop carries something other than the padding class").toMatch(
      /userButtonTrigger:\s*"coarse:p-2!"\s*\}\s*\}\}/,
    );
  });
});

describe("nav-auth-control.tsx — the account window's own pages (quick 261006-g4u; Phase 29, plan 29-05)", () => {
  // Clerk finds a menu row or a page only when it is a DIRECT child of the avatar button (a row, of its menu). Inside
  // a fragment or a component of its own it vanishes silently, and Clerk never draws its window in the browser suite,
  // so the source is where this can be held.
  const source = readStripped(NAV_PATH);
  const lines = (text: string) =>
    text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "");
  const menuStart = source.indexOf("<UserButton.MenuItems>");
  const menuEnd = source.indexOf("</UserButton.MenuItems>");
  const buttonEnd = source.indexOf("</UserButton>");
  const rows = lines(source.slice(menuStart + "<UserButton.MenuItems>".length, menuEnd));
  const pages = lines(source.slice(menuEnd + "</UserButton.MenuItems>".length, buttonEnd));

  const YOUR_DATA_ROW = '<UserButton.Action label={YOUR_DATA_COPY.pageLabel} labelIcon={<FolderOpen className="size-4" />} open="your-data" />';
  const YOUR_DATA_PAGE = [
    '<UserButton.UserProfilePage label={YOUR_DATA_COPY.pageLabel} url="your-data" labelIcon={<FolderOpen className="size-4" />}>',
    "<YourDataPage />",
    "</UserButton.UserProfilePage>",
  ];
  const YOUR_PLAN_ROW = '{live && <UserButton.Action label={BILLING_COPY.yourPlan.label} labelIcon={<CreditCard className="size-4" />} open="your-plan" />}';
  const YOUR_PLAN_PAGE = [
    '{live && <UserButton.UserProfilePage label={BILLING_COPY.yourPlan.label} url="your-plan" labelIcon={<CreditCard className="size-4" />}>',
    "<YourPlanPage />",
    "</UserButton.UserProfilePage>}",
  ];

  it("the avatar button's opening keeps its one line and its exact padding class", () => {
    expect(menuStart).toBeGreaterThan(0);
    expect(menuEnd).toBeGreaterThan(menuStart);
    expect(buttonEnd).toBeGreaterThan(menuEnd);
    expect(source.split("\n").map((line) => line.trim())).toContain('return <UserButton appearance={{ elements: { userButtonTrigger: "coarse:p-2!" } }}>');
    // And the menu is the first thing inside it: nothing stands between the button and its children.
    const opening = 'return <UserButton appearance={{ elements: { userButtonTrigger: "coarse:p-2!" } }}>';
    expect(source.slice(source.indexOf(opening) + opening.length, menuStart).trim()).toBe("");
  });

  it("the menu's rows are direct children, in order: Manage account, Your plan, Your data, Sign out", () => {
    expect(rows).toEqual(['<UserButton.Action label="manageAccount" />', YOUR_PLAN_ROW, YOUR_DATA_ROW, '<UserButton.Action label="signOut" />']);
  });

  it("the two pages are direct children of the avatar button, Your plan first, each holding its own page and nothing else", () => {
    expect(pages).toEqual([...YOUR_PLAN_PAGE, ...YOUR_DATA_PAGE]);
  });

  it("no fragment, wrapper or component of the app's own stands between the avatar button and a row or a page", () => {
    const block = source.slice(menuStart, buttonEnd);
    expect(block).not.toMatch(/<>|<\/>|Fragment|<div|<span/);
    const tags = [...block.matchAll(/<([A-Z][\w.]*)/g)].map((found) => found[1]);
    expect([...new Set(tags)].sort()).toEqual(["CreditCard", "FolderOpen", "UserButton.Action", "UserButton.MenuItems", "UserButton.UserProfilePage", "YourDataPage", "YourPlanPage"]);
  });

  it("Your plan's row and page are there only once charging has started, by the one answer the whole app reads", () => {
    expect(source).toMatch(/const \{ live \} = useEntitlements\(\);/);
    expect(source.match(/\{live && /g)).toHaveLength(2);
    // Each is the element itself behind the switch, so it is a direct child or nothing at all.
    expect(YOUR_PLAN_ROW).toMatch(/^\{live && <UserButton\.Action [^<]*(<CreditCard [^>]*\/>)[^<]*\/>\}$/);
    expect(YOUR_PLAN_PAGE[0]).toMatch(/^\{live && <UserButton\.UserProfilePage /);
  });

  it("with the switch off or at interim the children are exactly what they were before Your plan", () => {
    expect(rows.filter((row) => !row.includes("live &&"))).toEqual(['<UserButton.Action label="manageAccount" />', YOUR_DATA_ROW, '<UserButton.Action label="signOut" />']);
    expect(pages.slice(YOUR_PLAN_PAGE.length)).toEqual(YOUR_DATA_PAGE);
  });

  it("Your plan's name comes from the billing words, the same in the row and on the page", () => {
    expect(source.match(/BILLING_COPY\.yourPlan\.label/g)).toHaveLength(2);
    expect(source).toMatch(/open="your-plan"/);
    expect(source).toMatch(/url="your-plan"/);
    expect(source.match(/open="your-plan"/g)).toHaveLength(1);
  });
});

describe("nav-auth-control.tsx — compiled-CSS proof the important flag outranks an ordinary rule (D-05 fallback)", () => {
  it("coarse:p-2! compiles to a padding declaration carrying !important, inside a coarse-pointer media rule", async () => {
    const css = await compileCandidates(["coarse:p-2!"]);
    expect(css, "no pointer: coarse media condition found").toMatch(/@media\s*\(pointer:\s*coarse\)/);
    // Verified against this checkout on 2026-09-11 with the app's own Tailwind (v4.3.3):
    // `padding: calc(var(--spacing) * 2) !important;` — 0.25rem * 2 = 0.5rem = 8px a side.
    expect(css, "no !important padding declaration found for coarse:p-2!").toMatch(
      /padding:\s*calc\(var\(--spacing\)\s*\*\s*2\)\s*!important/,
    );
  });

  it("the same utility WITHOUT the flag compiles to the identical padding, but with no !important — proving the flag is what changed", async () => {
    const css = await compileCandidates(["coarse:p-2"]);
    expect(css, "no pointer: coarse media condition found").toMatch(/@media\s*\(pointer:\s*coarse\)/);
    expect(css, "expected the unflagged declaration to carry no !important").not.toMatch(
      /padding:\s*calc\(var\(--spacing\)\s*\*\s*2\)\s*!important/,
    );
    expect(css, "no plain padding declaration found for coarse:p-2").toMatch(
      /padding:\s*calc\(var\(--spacing\)\s*\*\s*2\)\s*;/,
    );
  });
});

describe("sign-in-banner.tsx — source contract (PHON-07)", () => {
  it("the dismiss button is a fixed square that grows under a coarse pointer, overflowing the row instead of stretching it", () => {
    const source = readStripped(BANNER_PATH);
    const dismissTag = tagAround(source, 'aria-label="Dismiss"', "button");
    for (const token of ["flex", "size-8", "coarse:size-11", "shrink-0", "items-center", "justify-center"]) {
      expect(dismissTag, `missing ${token}`).toContain(token);
    }
    // The overflow margins that keep the banner at 36px regardless of the square's own size.
    expect(dismissTag, "missing the resting -my-1.5 overflow margin").toContain("-my-1.5");
    expect(dismissTag, "missing the coarse:-my-3 overflow margin").toContain("coarse:-my-3");
  });

  it("the XIcon inside the dismiss button keeps its 16px size-4 — the icon stays put, the square grows", () => {
    const source = readStripped(BANNER_PATH);
    const dismissIndex = source.indexOf('aria-label="Dismiss"');
    const iconIndex = source.indexOf("<XIcon", dismissIndex);
    const iconTagEnd = source.indexOf(">", iconIndex);
    const iconTag = source.slice(iconIndex, iconTagEnd + 1);
    expect(iconTag, "XIcon lost its size-4").toContain("size-4");
  });
});

describe("compiled-CSS proof — every coarse: candidate above actually compiles (not silently dropped)", () => {
  it("D-05/D-06: the avatar padding, placeholder square and Sign-in row-growth candidates all emit a pointer:coarse rule with a real declaration", async () => {
    const css = await compileCandidates([
      "coarse:p-2",
      "coarse:size-11",
      "coarse:min-h-11",
      "coarse:flex",
      "coarse:items-center",
    ]);
    expect(css, "no pointer: coarse media condition found").toMatch(/@media\s*\(pointer:\s*coarse\)/);
    expect(css, "no padding declaration found for coarse:p-2").toMatch(/padding:/);
    // Tailwind's spacing-variable form (`calc(var(--spacing) * 11)`) or a plain rem value — either
    // is acceptable proof that size-11/min-h-11 emitted a real height, not nothing.
    expect(css, "no height/min-height declaration found for coarse:size-11 / coarse:min-h-11").toMatch(
      /(min-)?height:\s*(calc\(var\(--spacing\)[^;]*\)|[\d.]+rem)/,
    );
  });

  it("PHON-07: the banner's coarse square and overflow-margin candidates all emit a pointer:coarse rule with a real declaration", async () => {
    const css = await compileCandidates(["size-8", "coarse:size-11", "-my-1.5", "coarse:-my-3"]);
    expect(css, "no pointer: coarse media condition found").toMatch(/@media\s*\(pointer:\s*coarse\)/);
    expect(css, "no width/height declaration found for size-8/coarse:size-11").toMatch(
      /(min-)?(width|height):\s*(calc\(var\(--spacing\)[^;]*\)|-?[\d.]+rem)/,
    );
    // Tailwind emits negative -my-N as margin-block (or margin-top+margin-bottom) with a negative
    // calc() — tolerant of either form, per the same house rule the CSS-compile pattern uses.
    expect(css, "no margin declaration found for -my-1.5 / coarse:-my-3").toMatch(
      /margin(-block|-top|-bottom)?:\s*calc\(var\(--spacing\)[^;]*-[^;]*\)/,
    );
  });
});
