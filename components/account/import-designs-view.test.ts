import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BOARD_FILE_ACCEPT } from "@/lib/models/board-file";
import { YOUR_DATA_CLASSES } from "./your-data-classes";
import { YOUR_DATA_COPY } from "./your-data-copy";
import { ImportDesignsView, doneLineTotals, type ImportDesignsViewProps, type ImportPreview } from "./import-designs-view";

/**
 * Import my designs' section on the Your data page (quick 261103-k8o, plan 02, R3, PC22), rendered on
 * the server. Clerk never settles under the browser suite's fake keys, so the page can't be opened in
 * a browser test (`e2e/phone-account.spec.ts`'s header); this render and the source contract below are
 * the proof, and the founder tries the real page signed in on his own review server.
 */

const IMPORT = YOUR_DATA_COPY.import;
const NOOP = () => {};
const THREE = ["Grom Stick 5'2\"", "Daily Driver", "Log 9'4\""];

function render(props: Partial<ImportDesignsViewProps>): string {
  return renderToStaticMarkup(
    createElement(ImportDesignsView, {
      step: { kind: "idle" },
      status: null,
      onChoose: NOOP,
      onFileChosen: NOOP,
      onToggleCopies: NOOP,
      onImport: NOOP,
      onCancel: NOOP,
      ...props,
    }),
  );
}

/** Markup's text with its tags taken out and its entities read. */
function text(markup: string): string {
  return markup
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

/** Every `<tag …>` opening tag in the markup. */
function tags(markup: string, tag: string): string[] {
  return [...markup.matchAll(new RegExp(`<${tag}\\b[^>]*>`, "g"))].map((m) => m[0]);
}

const PREVIEW: ImportPreview = {
  fileName: "shaper-assistant-designs-2026-11-03.json",
  addNames: THREE,
  alreadyThere: 9,
  unreadable: [],
  includeCopies: false,
};

describe("ImportDesignsView — idle", () => {
  const markup = render({});

  it("Choose a file… is filled with the accent, the same color as Export my designs (Phase 27 D-25)", () => {
    const button = tags(render({}), "button")[0];
    expect(button).toContain(YOUR_DATA_CLASSES.accentButton);
    expect(button).not.toContain(YOUR_DATA_CLASSES.outlinedButton);
  });

  it("shows the title, the body and Choose a file…", () => {
    expect(text(markup)).toContain(IMPORT.title);
    expect(text(markup)).toContain(IMPORT.body);
    expect(text(markup)).toContain(IMPORT.button);
  });

  it("holds a hidden file input that takes a board file or a download file", () => {
    const [input] = tags(markup, "input");
    expect(input).toMatch(/type="file"/);
    expect(input).toContain(`accept="${BOARD_FILE_ACCEPT}"`);
    expect(input).toMatch(/\shidden(=""|\s|>)/);
  });

  it("is a section labelled by its own title", () => {
    const [section] = tags(markup, "section");
    const labelledBy = /aria-labelledby="([^"]+)"/.exec(section)![1];
    expect(markup).toContain(`<h2 id="${labelledBy}"`);
  });
});

describe("ImportDesignsView — the preview, before anything is written", () => {
  it("says what will be added by name, what is already there, and offers the copies box unticked", () => {
    const markup = render({ step: { kind: "preview", preview: PREVIEW } });
    const words = text(markup);
    expect(words).toContain(IMPORT.fromFile(PREVIEW.fileName));
    expect(words).toContain(IMPORT.willAdd(3, THREE));
    expect(words).toContain(IMPORT.alreadyThere(9));
    const [box] = tags(markup, "input").filter((tag) => tag.includes('type="checkbox"'));
    expect(box).toBeDefined();
    expect(box).not.toMatch(/checked/);
    expect(words).toContain(IMPORT.copiesBox(9));
    expect(buttonNamed(markup, IMPORT.importButton)).not.toMatch(/\sdisabled=""/);
    expect(buttonNamed(markup, IMPORT.cancel)).not.toMatch(/\sdisabled=""/);
    expect(text(markup)).not.toContain(IMPORT.nothingToAdd);
  });

  it("ticks the box when the shaper has", () => {
    const markup = render({ step: { kind: "preview", preview: { ...PREVIEW, includeCopies: true } } });
    const [box] = tags(markup, "input").filter((tag) => tag.includes('type="checkbox"'));
    expect(box).toMatch(/checked/);
  });

  it("with nothing to add and the box off, says so and Import can't be pressed", () => {
    const markup = render({ step: { kind: "preview", preview: { ...PREVIEW, addNames: [], alreadyThere: 12 } } });
    expect(text(markup)).toContain(IMPORT.nothingToAdd);
    expect(buttonNamed(markup, IMPORT.importButton)).toMatch(/\sdisabled=""/);
  });

  it("with nothing to add but the box ticked, Import can be pressed", () => {
    const markup = render({
      step: { kind: "preview", preview: { ...PREVIEW, addNames: [], alreadyThere: 12, includeCopies: true } },
    });
    expect(buttonNamed(markup, IMPORT.importButton)).not.toMatch(/\sdisabled=""/);
  });

  it("draws no copies box when nothing in the file is already on the account, and names what couldn't be read", () => {
    const markup = render({
      step: { kind: "preview", preview: { ...PREVIEW, alreadyThere: 0, unreadable: ["board 4"] } },
    });
    expect(tags(markup, "input").filter((tag) => tag.includes('type="checkbox"'))).toEqual([]);
    expect(text(markup)).toContain(IMPORT.unreadable(1, ["board 4"]));
  });
});

describe("ImportDesignsView — importing and the status line", () => {
  it("shows the progress, and neither button can be pressed", () => {
    const markup = render({ step: { kind: "importing", preview: PREVIEW, done: 25, total: 40 } });
    expect(text(markup)).toContain(IMPORT.importing(25, 40));
    expect(buttonNamed(markup, IMPORT.importing(25, 40))).toMatch(/\sdisabled=""/);
    expect(buttonNamed(markup, IMPORT.cancel)).toMatch(/\sdisabled=""/);
  });

  it("draws a warning in the theme's warning ink, and a plain line in its muted ink", () => {
    const warning = render({ status: { text: IMPORT.notOurs, tone: "warning" } });
    const [line] = tags(warning, "p").filter((tag) => tag.includes('role="status"'));
    expect(line).toContain("text-surf-warning-ink");
    expect(line).toContain('aria-live="polite"');
    expect(text(warning)).toContain(IMPORT.notOurs);
    const plain = render({ status: { text: "Added 3 boards", tone: "plain" } });
    const [plainLine] = tags(plain, "p").filter((tag) => tag.includes('role="status"'));
    expect(plainLine).toContain("text-surf-ink-muted");
  });

  it("every button and the tick box's row are finger-sized under a touch pointer", () => {
    for (const markup of [
      render({}),
      render({ step: { kind: "preview", preview: PREVIEW } }),
      render({ step: { kind: "importing", preview: PREVIEW, done: 1, total: 2 } }),
    ]) {
      for (const button of tags(markup, "button")) expect(button).toContain("coarse:min-h-11");
      for (const label of tags(markup, "label")) expect(label).toContain("coarse:min-h-11");
    }
  });
});

/** The opening tag of the button whose text includes `name`. */
function buttonNamed(markup: string, name: string): string {
  const found = [...markup.matchAll(/(<button\b[^>]*>)([\s\S]*?)<\/button>/g)].find((m) => text(m[2]).includes(name));
  expect(found, `no button reading ${name}`).toBeDefined();
  return found![1];
}

const REPO_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** Strips `//` line comments and block comments — the helper `nav-auth-control.test.ts` uses. */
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

/**
 * Phase 28 (plan 28-05): with a saved-board limit in force an import can leave boards out. Until plan 28-09 draws its
 * own list of them, their names stand in the done line where boards that could not be added are already listed. The
 * line is compared with the copy's own answer, so no sentence is typed here.
 */
describe("the done line when a limit left boards out (Phase 28, until plan 28-09 draws its own list)", () => {
  const LEFT_OUT = [
    { name: "Daily Driver", reason: "room" as const },
    { name: "Log 9'4\"", reason: "name" as const },
  ];

  it("still says how many were added, and names the two left-out boards where boards that couldn't be added are listed", () => {
    const totals = { added: 2, alreadyThere: 1, copies: 0, failed: [], leftOut: LEFT_OUT };
    const line = IMPORT.done(doneLineTotals(totals));
    // The same line the copy writes for two boards that could not be added, so nothing about its layout is new.
    expect(line).toBe(IMPORT.done({ added: 2, alreadyThere: 1, copies: 0, failed: ["Daily Driver", "Log 9'4\""] }));
    expect(line.startsWith(IMPORT.done({ added: 2, alreadyThere: 1, copies: 0, failed: [] }))).toBe(true);
    expect(line).toContain("Daily Driver");
    expect(line).toContain("Log 9'4\"");
    // Drawn as the status line, in the warning ink a line with boards that could not be added already takes.
    const markup = render({ status: { text: line, tone: "warning" } });
    expect(text(markup)).toContain(line);
    expect(tags(markup, "p").find((tag) => tag.includes('role="status"'))).toContain("text-surf-warning-ink");
  });

  it("boards that couldn't be read come first, then the ones left out, each once", () => {
    const totals = { added: 0, alreadyThere: 0, copies: 0, failed: ["board 3"], leftOut: LEFT_OUT };
    expect(doneLineTotals(totals).failed).toEqual(["board 3", "Daily Driver", "Log 9'4\""]);
    // The totals handed in are not changed.
    expect(totals.failed).toEqual(["board 3"]);
  });

  it("with nothing left out, or no limit in force, the line is exactly today's", () => {
    for (const totals of [
      { added: 3, alreadyThere: 9, copies: 9, failed: ["Fish"] },
      { added: 3, alreadyThere: 9, copies: 9, failed: ["Fish"], leftOut: [] },
    ]) {
      expect(IMPORT.done(doneLineTotals(totals))).toBe(IMPORT.done({ added: 3, alreadyThere: 9, copies: 9, failed: ["Fish"] }));
    }
  });

  it("the section hands its totals to the done line through it, and the view gains no control for it", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const section = readFileSync(path.join(here, "import-designs-section.tsx"), "utf8");
    expect(section).toMatch(/COPY\.done\(doneLineTotals\(totals\)\)/);
    // A call that fails for any reason but a signed-out one ends in the failure line the section already has; the
    // display-name stop is one of those until plan 28-09 draws its field.
    expect(section).not.toMatch(/no-display-name/);
  });
});

describe("the section's source contract", () => {
  const view = readStripped("components/account/import-designs-view.tsx");
  const section = readStripped("components/account/import-designs-section.tsx");

  // Quick 261215-qip retired D-05 (Daylight colours only) on the founder's ruling of 2026-12-15: the page follows the app's theme.
  it("follows the app's theme: every colour the Your data page names is a live surf- colour", () => {
    const files = [
      "components/account/your-data-classes.ts",
      "components/account/your-data-page.tsx",
      "components/account/import-designs-view.tsx",
      "components/account/import-designs-section.tsx",
    ];
    for (const file of files) {
      const source = readStripped(file);
      // No ramp variable, and no CSS variable named at all: a colour is a Tailwind surf- utility or nothing.
      expect(source, file).not.toMatch(/--ramp-/);
      expect([...source.matchAll(/--[a-z][a-z0-9-]*/g)].map((m) => m[0]), file).toEqual([]);
      // No literal white or black, no hex or rgb colour, and no Tailwind palette colour.
      expect(source, file).not.toMatch(/\b(?:text|bg|border|ring|ring-offset|accent|outline|fill|stroke)-(?:white|black)\b/);
      expect(source, file).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\(/);
      expect(source, file).not.toMatch(
        /\b(?:text|bg|border|ring|ring-offset|accent)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d/,
      );
    }
    // The three files that draw colour draw it in surf- utilities.
    for (const file of files.slice(0, 3)) expect(readStripped(file), file).toMatch(/\b(?:text|bg|border)-surf-/);
  });

  it("app/globals.css hands Clerk exactly eight live surf colours on the page root, and none in @theme", () => {
    const css = readFileSync(path.join(REPO_ROOT, "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const declarations = [...css.matchAll(/(--clerk-color-[a-z-]+)\s*:\s*([^;]+);/g)];
    expect(declarations.map((m) => m[1]).sort()).toEqual(
      [
        "--clerk-color-background",
        "--clerk-color-foreground",
        "--clerk-color-input",
        "--clerk-color-input-foreground",
        "--clerk-color-muted-foreground",
        "--clerk-color-neutral",
        "--clerk-color-primary",
        "--clerk-color-primary-foreground",
      ].sort(),
    );
    for (const [, name, value] of declarations) expect(value.trim(), name).toMatch(/^var\(--surf-[a-z-]+\)$/);
    expect(css).not.toMatch(/--clerk-color-(?:danger|success|warning)/);

    // Each sits directly inside a plain `:root { … }` block.
    for (const match of declarations) {
      let depth = 0;
      let open = -1;
      for (let i = match.index - 1; i >= 0; i--) {
        if (css[i] === "}") depth++;
        else if (css[i] === "{") {
          if (depth === 0) {
            open = i;
            break;
          }
          depth--;
        }
      }
      const selector = css.slice(css.lastIndexOf("}", open) + 1, open).trim();
      expect(selector, match[1]).toBe(":root");
    }

    // And none inside the static bridge.
    const start = css.indexOf("@theme static {");
    expect(start).toBeGreaterThan(-1);
    let depth = 0;
    let end = start;
    for (let i = css.indexOf("{", start); i < css.length; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}" && --depth === 0) {
        end = i;
        break;
      }
    }
    expect(css.slice(start, end)).not.toMatch(/--clerk/);
  });

  it("no colour is passed to Clerk from JavaScript, so nothing can override the CSS", () => {
    for (const file of ["app/layout.tsx", "components/auth/nav-auth-control.tsx"]) {
      expect(readStripped(file), file).not.toMatch(/\bvariables\s*:/);
    }
  });

  it("never opens a pop-up: no dialog, no confirm, no alert", () => {
    for (const source of [view, section]) {
      expect(source).not.toMatch(/dialog/i);
      expect(source).not.toMatch(/\b(window\.)?(confirm|alert)\s*\(/);
    }
  });

  it("the view reads no action and nothing of Clerk's, so it can be drawn anywhere", () => {
    expect(view).not.toMatch(/@\/app\/actions/);
    expect(view).not.toMatch(/@clerk/);
  });

  it("the file input lives inside the section's own markup, never on the page body", () => {
    expect(view).toMatch(/<input[\s\S]*?type="file"/);
    expect(section).not.toMatch(/<input/);
    expect(section).not.toMatch(/document\.(body|createElement)/);
    expect(section).toMatch(/listMyBoardIds\(/);
    expect(section).toMatch(/importMyDesigns\(/);
    expect(section).toMatch(/planImport\(/);
  });
});
