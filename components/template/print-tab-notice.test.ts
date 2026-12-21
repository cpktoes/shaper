import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PRINT_TAB_NOTICE_WORDS, PrintTabNotice, PrintTabNoticeBar } from "./print-tab-notice";

/**
 * The Print strip in the app's own tab (quick 261219-x69), rendered on the server: its words, its three buttons and its
 * palette colours, and that the root layout mounts it once, straight under the top bar. When it shows is pinned in
 * print-pdf.test.ts with stand-in tabs, and the real-WebKit browser test proves it in a real page.
 */

const REPO_ROOT = join(__dirname, "..", "..");

/** Strips `/* *\/` block comments, JSX `{/* *\/}` comments and `//` line comments, so a comment never counts as code. */
function codeOf(file: string): string {
  return readFileSync(join(REPO_ROOT, file), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, " "))
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

const noop = () => {};

describe("the Print strip's look and words", () => {
  const markup = renderToStaticMarkup(
    createElement(PrintTabNoticeBar, { onPrint: noop, onShow: noop, onDismiss: noop }),
  );

  it("is nothing at all on the server, where no printout's tab can be open", () => {
    expect(renderToStaticMarkup(createElement(PrintTabNotice))).toBe("");
  });

  it("reads the founder's words once, on a line screen readers announce", () => {
    expect(PRINT_TAB_NOTICE_WORDS.message).toBe("Your printout is open in another tab.");
    expect(markup.split(PRINT_TAB_NOTICE_WORDS.message).length - 1).toBe(1);
    expect(markup).toMatch(/<p [^>]*role="status"[^>]*>Your printout is open in another tab\.<\/p>/);
    expect(markup).toMatch(/<p [^>]*aria-live="polite"/);
  });

  it("has a Print button, a Show Tab button and a Dismiss cross, each marked for the browser test", () => {
    expect(markup.match(/<button /g) ?? []).toHaveLength(3);
    expect(markup).toMatch(/<button [^>]*data-print-tab-notice-print="true"[^>]*>Print<\/button>/);
    expect(markup).toMatch(/<button [^>]*data-print-tab-notice-show="true"[^>]*>Show Tab<\/button>/);
    expect(markup).toMatch(/<button [^>]*aria-label="Dismiss"[^>]*data-print-tab-notice-dismiss="true"/);
    expect(markup).toMatch(/<button [^>]*type="button"[^>]*data-print-tab-notice-dismiss/);
  });

  it("uses the palette alone: the page's colour behind it, the accent on Print, hidden on paper, and no colour written in", () => {
    expect(markup).toMatch(/^<div [^>]*data-print-tab-notice="true"/);
    expect(markup).toMatch(/^<div [^>]*data-print-hide="true"/);
    expect(markup).toMatch(/^<div [^>]*class="[^"]*\bbg-surf-canvas\b/);
    expect(markup).toMatch(/^<div [^>]*class="[^"]*\bprint:hidden\b/);
    const printButton = markup.match(/<button [^>]*data-print-tab-notice-print="true"[^>]*>/)?.[0] ?? "";
    expect(printButton).toContain("border-surf-on-accent bg-surf-accent text-surf-on-accent hover:bg-surf-accent/85");
    expect(markup).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(markup).not.toMatch(/style="/);
  });
});

describe("wiring: the root layout mounts the strip once, under the top bar", () => {
  it("app/layout.tsx imports PrintTabNotice and renders it exactly once, after the top bar and before the page", () => {
    const layout = codeOf("app/layout.tsx");
    expect(layout).toMatch(/import\s*\{\s*PrintTabNotice\s*\}\s*from\s*"@\/components\/template\/print-tab-notice"/);
    expect(layout.split("<PrintTabNotice").length - 1).toBe(1);
    const strip = layout.indexOf("<PrintTabNotice");
    expect(strip).toBeGreaterThan(layout.indexOf("<SiteNav"));
    expect(strip).toBeLessThan(layout.indexOf("{children}"));
  });
});
