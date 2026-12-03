import { compile } from "@tailwindcss/node";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Compiled-CSS proof for the phone-only parts of the "View Full Sized" dialog (gap-closure WR-01's idea, kept after quick
 * 261202-v6c plan 09 removed the dialog's print rules and its Home-Screen note).
 *
 * The dialog hides the caveat sentence and the check bar on a phone (`max-shell:hidden`) and shows the one phone line there
 * (`hidden max-shell:block`). A source-contract test can only prove those class NAMES are on the elements; it cannot prove
 * Tailwind turns the custom `max-shell` variant into a real width rule — a typo or a changed variant would compile to NOTHING, no
 * rule and no warning, and the true-size claims would then show on a phone, where the drawing is shrunk. This runs the dialog's
 * real class strings through the app's own Tailwind pipeline (the same `app/globals.css` entry point the build uses) and asserts
 * on the emitted CSS text.
 */

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const GLOBALS_CSS_PATH = path.join(REPO_ROOT, "app/globals.css");
const GLOBALS_CSS_SOURCE = readFileSync(GLOBALS_CSS_PATH, "utf8");
const GLOBALS_CSS_BASE = path.dirname(GLOBALS_CSS_PATH);

/** Compiles `app/globals.css` fresh and builds exactly the given candidate class names, returning the emitted CSS text. */
async function compileCandidates(candidates: string[]): Promise<string> {
  const compiler = await compile(GLOBALS_CSS_SOURCE, { base: GLOBALS_CSS_BASE, onDependency: () => {} });
  return compiler.build(candidates);
}

describe("view-full-sized-dialog.tsx: compiled CSS proof of its phone-only rules", () => {
  it("compiles max-shell:hidden and max-shell:block to a width < 820px rule (the phone layout line, width alone)", async () => {
    const css = await compileCandidates(["max-shell:hidden", "max-shell:block"]);
    // The `max-shell` custom variant in app/globals.css is a single width test (D-10, 10-SWEEP-2.md). Tailwind v4 emits a range
    // media feature (`width < 820px`); tolerant of whitespace so a formatting change alone does not break this.
    expect(css, "no width<820px media condition found for max-shell:").toMatch(/@media\s*\(width\s*<\s*820px\)/);
    expect(css, "no display: none declaration found").toMatch(/display:\s*none/);
    expect(css, "no display: block declaration found").toMatch(/display:\s*block/);
  });
});
