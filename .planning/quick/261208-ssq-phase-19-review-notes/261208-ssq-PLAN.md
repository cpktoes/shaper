---
phase: quick-261208-ssq
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - components/print-sheets/order-form-brand.ts
  - components/print-sheets/order-form-brand.test.ts
  - components/brand/brand-preview.ts
  - components/brand/brand-preview.test.ts
  - components/print-sheets/sheet-pdf.ts
  - components/print-sheets/sheet-pdf.test.ts
  - components/app-settings-styles.ts
  - components/app-settings-dialog.tsx
  - components/brand/your-brand.tsx
  - components/brand/brand-source.test.ts
  - lib/brand/logo-size.ts
  - lib/brand/logo-size.test.ts
  - components/brand/logo-picture.ts
  - lib/brand-preference.ts
  - lib/brand-preference.test.ts
  - components/brand-provider.tsx
  - components/3d/board-scene.ts
  - components/3d/bay-logo-fallback.test.ts
  - e2e/brand-bay.spec.ts
  - .planning/quick/261208-ssq-phase-19-review-notes/261208-ssq-SUMMARY.md
autonomous: true
requirements: [todo-2026-12-08-phase-19-code-review-notes, IN-03, IN-04, IN-05, IN-07, IN-08, IN-09]

estimate:
  tokens: 120000
  raw_tokens: 120000
  tasks: 3
  confidence: low
  # estimate-calibration: factor 1, 0 samples. Task 1 (about 40k): two small print-sheet edits, three test files, the
  # print-sheet suites are slow. Task 2 (about 35k): a one-constant file move, two pure helpers with tests, two call
  # sites. Task 3 (about 45k): one loader restructure, a source pin, the browser gate on two profiles, the SUMMARY.

must_haves:
  truths:
    - "IN-04: a brand line carrying a pasted tab, a no-break space or any run of whitespace prints on the order form with one plain space in its place, and YOUR BRAND's 'These characters can't be printed and are left off:' note never appears for, or lists, a character you cannot see"
    - "IN-05: a premium shaper whose stored logo passes the PNG header check but whose body will not decode can still print the order form — every page prints, the brand lines in their usual place with nothing where the picture would be (exactly what SUMMARY's on-screen copy already shows), never the 'pictures could not be loaded' line; a picture FILE the PDF cannot read (the Rail Band Instructions plan view) still stops the print as before"
    - "IN-03: YOUR BRAND and the App Default Settings dialog no longer import each other; the group-label class lives in components/app-settings-styles.ts and both import it from there"
    - "IN-07: an SVG logo is drawn from a copy of its text whose root <svg> carries explicit width and height (its own size, already read), and a drawn rung that is fully transparent is refused with the existing 'couldn't be opened' reason, never stored as an invisible logo"
    - "IN-08: the brand provider keeps a line trimmed and capped exactly as the server stores it (one shared rule, keptBrandLine, in lib/brand-preference.ts)"
    - "IN-09: the 3D bay loads a shaper's logo picture once per hanging and shares it between the side and end walls; the founder's two pictures still load one each; data-bay-logos still turns ready, and a picture that fails still falls back by the unchanged rule in bay-logo-fallback.ts"
    - "A free shaper's order form is byte-for-byte unchanged: phase19-free-sheet-golden.test.ts passes untouched"
  artifacts:
    - path: "components/app-settings-styles.ts"
      provides: "GROUP_LABEL_CLASS, imported by the dialog and YOUR BRAND"
      contains: "GROUP_LABEL_CLASS"
    - path: "lib/brand/logo-size.ts"
      provides: "svgWithSize (root width/height rewrite) and isFullyTransparent (every alpha byte zero)"
      contains: "svgWithSize"
    - path: "lib/brand-preference.ts"
      provides: "keptBrandLine — the one trim-and-cap rule for a brand line, used by brandFromRow and the provider"
      contains: "keptBrandLine"
    - path: "components/print-sheets/sheet-pdf.ts"
      provides: "the image case leaves off an inline (logo) picture the PDF cannot read instead of failing the print"
      contains: "IN-05"
    - path: "components/3d/board-scene.ts"
      provides: "hangLogos with one loader.load per distinct picture"
      contains: "IN-09"
    - path: ".planning/quick/261208-ssq-phase-19-review-notes/261208-ssq-SUMMARY.md"
      provides: "the six notes, each with what changed for a shaper in plain English, and the gate lines"
  key_links:
    - from: "components/brand/your-brand.tsx"
      to: "components/app-settings-styles.ts"
      via: "import { GROUP_LABEL_CLASS }"
      pattern: "app-settings-styles"
    - from: "components/brand/logo-picture.ts"
      to: "lib/brand/logo-size.ts"
      via: "svgWithSize in prepareSvg, isFullyTransparent in encodeRung"
      pattern: "svgWithSize|isFullyTransparent"
    - from: "components/brand-provider.tsx"
      to: "lib/brand-preference.ts"
      via: "setBrandLine keeps keptBrandLine(key, value)"
      pattern: "keptBrandLine"
---

<objective>
Close the six Info notes the Phase 19 code review filed (19-REVIEW.md IN-03, IN-04, IN-05, IN-07, IN-08, IN-09; the
to-do `.planning/todos/pending/2026-12-08-phase-19-code-review-notes.md`), each fixed with a test, following the
brief's rulings (`261208-ssq-BRIEF.md`, binding) note by note.

Purpose: a premium shaper's brand should never fail in a way nobody designed — an invisible character named in a note,
a logo picture that stops the whole printout, an SVG that a browser draws as nothing, a typed line the screen and the
server disagree on — and the code should carry no import loop or double decode for the next change to trip on. None of
this touches a free shaper; nothing visible changes except that the "can't be printed" note stops naming invisible
characters.

**The one call the brief left to the planner (IN-05): when a stored logo's picture will not decode, the printout keeps
the brand lines and leaves the picture off** — because SUMMARY's on-screen order form already draws exactly that (a
browser draws nothing for a picture it cannot decode), so the paper matching the screen keeps "what you see is what
prints", and the shaper's name and address still earn their place on paper. D-23's rule (the brand is active only
when a logo is stored) is untouched: the logo is stored; only its picture cannot be drawn. The orchestrator's lean
was the same.

Tracer-first does not apply: these are six independent repairs inside proven, tested paths, grouped by surface as
the orchestrator asked (print sheet, settings, 3D bay); a thin end-to-end slice would add no information.

Output: the fixes and their tests in three commits, then `261208-ssq-SUMMARY.md` in a fourth.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@/Users/kontoes/Code/shaper/CLAUDE.md
@/Users/kontoes/Code/shaper/.planning/quick/261208-ssq-phase-19-review-notes/261208-ssq-BRIEF.md
@/Users/kontoes/Code/shaper/.planning/todos/pending/2026-12-08-phase-19-code-review-notes.md

The six findings with the reviewer's file:line references: `.planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/19-REVIEW.md`
lines 230–312. Read them once; the rulings below and in the brief decide how each is fixed.

House rules for this executor (the orchestrator restates them in the dispatch):
- Work only in the worktree the orchestrator gives you (call it WT), forked from `premium-branding`. Record the start
  first: `BASE=$(git -C "$WT" rev-parse HEAD)`. Link the main checkout's packages with
  `ln -s /Users/kontoes/Code/shaper/node_modules "$WT/node_modules"` and run `npx next typegen` once in WT. Never `cd`
  the session itself: run each command as `( cd "$WT" && ... )` in a subshell, or with `git -C "$WT"` and absolute paths.
- Every Playwright run uses `PW_PORT=3112 IS_WEBPACK_TEST=1` and its own dev server (the config starts it); never start
  a dev server yourself and never run two Playwright commands at once. Never pass `--update-snapshots`.
- One commit per task, then the SUMMARY alone. Each message in plain English for a shaper — what it does to the board,
  the printout or the screen, never which component re-renders — written to a temporary file outside the repository and
  committed with `git -C "$WT" commit -F <that file>`, the last line exactly
  `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`. Stage files by name with `git -C "$WT" add <paths>`;
  never `git add -A` or `git add .`.
- Never read, print or name an environment file. Never stage or touch `marketing/`, `drizzle/`, `board-exports/` or
  any JSON at the project root (the Google client-secret file is private). If `AGENTS.md` shows as changed after a
  Playwright run, leave it unstaged and mention it in the SUMMARY.
- Do not move the to-do file; the orchestrator moves it to `.planning/todos/done/` after the merge.

Interfaces the executor uses (already in the codebase; read only these spans, no exploration needed):

From `components/print-sheets/order-form-brand.ts` (lines 109–130): the private `printedLines(lines: BrandLines)` walks
the five keys in `BRAND_LINE_PARTS` order; for each it calls `missingGlyphs(typed, weight)` on the raw typed line, adds
each lacking character to `missing` once, filters the lacking characters out, then `kept.replace(/ {2,}/g, " ").trim()`;
an empty result is left out. `fitBrandBlock(brand, box, options)` (line 224) returns `{ items, factor, widthBound, missing }`.

From `components/brand/brand-preview.ts` (lines 82–98): `brandPreviewNotes(fit: BrandBlockFit, hasLogo: boolean,
hasWallLogo = false): BrandPreviewNote[]`; line 96 pushes the `missing` note when `fit.missing.length > 0`, its text
`${words.missingPrefix}${fit.missing.join(" ")}`. The words live in `your-brand-copy.ts` and do not change.

From `components/print-sheets/sheet-pdf.ts`: `SHEET_PICTURES_FAILED` (line 26, its doc comment lines 22–25);
`drawItem`'s `"image"` case (lines 135–150): `inline = item.src.startsWith("data:")`; a missing file throws
(`SHEET_PICTURES_FAILED` for inline, a named message for a file); `pdf.addImage(...)` inside a try whose catch throws
`SHEET_PICTURES_FAILED` for inline and rethrows otherwise. `renderSheetDoc(doc, fonts, images)` (doc comment lines
175–179). Only a premium shaper's logo is ever inline (`sheet-images.ts` header); `sheet-images.ts` itself never
decodes a data URL and needs no change.

From `components/app-settings-dialog.tsx` (lines 65–66): `/** The menus' old group-label type, kept for every group
heading in the pop-up (YOUR BRAND's too). */ export const GROUP_LABEL_CLASS = "text-[10px] font-bold
tracking-architectural text-surf-ink-muted uppercase";` used at lines 219, 252, 263, 303, 307. `your-brand.tsx` line 20
imports it from `@/components/app-settings-dialog` and uses it at line 49. No other file imports it (the blank picker's
`GROUP_LABEL_CLASS` is its own private constant; leave it alone).

From `components/brand/logo-picture.ts`: `encodeRung(source, size)` (lines 40–60) draws with `context.drawImage` then
`canvas.toDataURL("image/png")` inside a try, returning null on any failure; `climbLadder` turns a null into
`{ ok: false, problem: "cannot-open" }`. `prepareSvg(file)` (lines 78–101) reads `text = await file.text()`, `own =
svgIntrinsicSize(text)`, then `URL.createObjectURL(file)` into an `Image`, `image.decode()`, and
`climbLadder(image, logoRungSizes(own.width, own.height, true))`.

From `lib/brand/logo-size.ts`: `svgIntrinsicSize(text): LogoPixelSize | null` (lines 114–136) matches the root with
`/<svg\b([^>]*)>/i` on the text with `<!-- -->` comments removed; the private `attribute(attributes, name)` (lines
101–105) matches a name only at a word start, so `stroke-width` is never `width`. `LogoPixelSize` is `{ width, height }`.

From `lib/brand-preference.ts`: the private `lineFrom(value: unknown, key)` (lines 157–160) returns `""` for non-text,
else `value.trim().slice(0, BRAND_LINE_MAX[key]).trimEnd()`; `parseBrandPatch` (lines 278–298) trims and refuses a line
over its cap. From `components/brand-provider.tsx` (lines 159–169): `setBrandLine(key, value)` keeps
`const kept = value.slice(0, BRAND_LINE_MAX[key])`, applies it with `applyBrandEdit` and sends `saveLinesPatch({ [key]:
kept })`. Its only caller is `your-brand-section.tsx` (commit at lines 135–153, which already trims); leave
`applyBrandEdit` as it is.

From `components/3d/board-scene.ts` (lines 682–756, inside `buildBay`): `hangLogos(brand, onLogos, onFellBack)` takes
the old logos down, bumps `generation`, sets `let logosToCome = 2`, and its inner `logo(url, width, height, places)`
makes one `MeshBasicMaterial` (hidden), one mesh per place, and calls `loader.load(url, onLoad, undefined, onError)`.
The brand branch calls `logo(brand.src, …side…)` and `logo(brand.src, …end…)` — two decodes of the same data URL; the
founder's branch calls it with `CIRCLE_LOGO_URL` and `LINE_LOGO_URL`. The error callback asks `logoLoadFailure`
(`bay-logo-fallback.ts`, unchanged). Doc comments that say "both pictures": `DrawnBay.setBrandLogo` (line ~583) and the
host's `hangLogos` in `mountBoardScene` (line ~850).

Test helpers already there: `pngBytes(width, height, pixel)` in `lib/brand/__fixtures__/png-bytes.ts` (RGBA PNG:
8-byte signature, then the 25-byte IHDR chunk, so its first 33 bytes are a real header); `sheetFontsFromDisk()`,
`sheetImagesFromDisk(doc)` and `orderFormInput({ boardName, brand, printRailInstructions, bottomPicks })` under
`components/print-sheets/__fixtures__/`; `SALT_LINE_LINES` (name "Salt Line Surfboards", phone "(805) 555-0123") in
`lib/brand/brand-stand-in.ts`; `brandFixtureLogo(key)`; and in `components/brand/brand-source.test.ts` the helpers
`read`, `stripComments`, `importsOf` and `sourceFiles`.
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: The order form — a pasted tab prints as a space and is never named (IN-04); a logo picture that will not decode is left off, never the printout (IN-05)</name>
  <files>components/print-sheets/order-form-brand.ts, components/print-sheets/order-form-brand.test.ts, components/brand/brand-preview.ts, components/brand/brand-preview.test.ts, components/print-sheets/sheet-pdf.ts, components/print-sheets/sheet-pdf.test.ts</files>
  <behavior>
    - order-form-brand.test.ts, inside describe "fitBrandBlock — any line a shaper types fits the box (D-25)", new
      it "a pasted tab or run of whitespace prints as one word-space and is never named as missing (code review IN-04)":
      for both layouts, fitBrandBlock(brandOf("square", layout, { ...SALT_LINE_LINES, name: "Salt\tLine Surfboards\t",
      phone: "(805)  555\t\t0123" }), box) gives missing [], the brand-name text "Salt Line Surfboards" and the
      brand-phone text "(805) 555 0123". RED today: missing contains "\t" (and the name prints "SaltLine Surfboards").
    - brand-preview.test.ts, inside describe "brandPreviewNotes: the notes under the preview say what the box had to do",
      new it "never names a character you can't see: a tab prints as a space, and a whitespace entry is dropped (code
      review IN-04)": notesFor({ ...wideTop(), lines: { ...SALT_LINE_LINES, name: "Salt\tLine Surfboards" } }) is [];
      brandPreviewNotes({ items: [], factor: 1, widthBound: false, missing: ["\t", "☎", " "] }, true) is exactly
      [{ kind: "missing", text: `${NOTES.missingPrefix}☎` }]; with missing ["\t", "\n"] it is []. RED today.
    - sheet-pdf.test.ts, in describe "renderSheetDoc: a premium shaper's logo on page 1 (Phase 19)": the existing it "a
      logo the PDF cannot read stops the print with the same plain line" is REPLACED by it "a logo the PDF cannot read is
      left off and the page still prints (code review IN-05)": renderSheetDoc(doc, fonts, { [logo.src]: "bm90IGEgcG5n" })
      does not throw and its output carries no /Subtype /Image. The neighbouring it "a logo the PDF was not handed stops
      the print with the plain line, never the data URL" stays exactly as it is.
    - sheet-pdf.test.ts, new describe "renderSheetDoc: a stored logo whose picture will not decode (code review IN-05)",
      its logo built in the test as: real = pngBytes(64, 32, () => [12, 84, 92, 255]); bytes = Buffer.concat([
      real.subarray(0, 33), Buffer.from("not a picture, only words. ".repeat(40), "latin1")]); logo = { src:
      BRAND_LOGO_PREFIX + bytes.toString("base64"), width: 64, height: 32 }. Its tests:
      it "passes the server's check: its signature and header are a real PNG's" — parseStoredLogo(logo.src, 64, 32)
      equals logo;
      it "prints every page with the brand lines and no picture, never the pictures-failed line" — for the doc
      buildOrderFormSheets(orderFormInput({ boardName: "Daily Driver", brand: { logo, layout: "top", lines:
      SALT_LINE_LINES } })): renderSheetDoc(doc, fonts, sheetImagesFromDisk(doc)) does not throw; the PDF has
      doc.pages.length pages (/Type /Page not followed by s), one /Subtype /Link per page and no /Subtype /Image; and the
      description itself (what the screen draws) still has a brand-name text item and a brand-logo image item on page 1
      (flattenItems(doc.pages[0].items));
      it "with the instructions and Bottom Contours pages too, only the logo is left off" — the doc built with
      printRailInstructions: true and bottomPicks { nose: "Teardrop Nose Concave", center: "Early Double Concave", tail:
      "Spiral Vee", channels: 8 } renders without throwing and carries exactly as many /Subtype /Image as the same doc
      built with no brand (the plan view's picture and its mask still print);
      it "a picture file the PDF cannot read still stops the print" — the instructions doc built with no brand and
      images { "/rail-bands-plan-bg.png": "bm90IGEgcG5n" } still throws.
      RED today for the two print tests (the print throws SHEET_PICTURES_FAILED); the server-check and file-picture tests
      pass today and must keep passing.
    - phase19-free-sheet-golden.test.ts passes untouched (no free page changes).
  </behavior>
  <action>
    Write the tests in the behavior block first and run them once to see them fail for the reasons given (record the
    RED lines for the SUMMARY). Then:

    IN-04, per the brief's ruling 2. In order-form-brand.ts's printedLines, fold whitespace before anything is
    measured: take `folded` as the typed line with every run of whitespace (the regex \s+ with the g flag) replaced by
    one plain space, and use `folded` everywhere the raw `typed` is used today (the missingGlyphs call and the character
    filter); keep the existing ` {2,}` collapse and trim after the filter, because removing a lacking character between
    two spaces still leaves two. Extend printedLines' doc comment with one sentence: any run of whitespace — a pasted
    tab, a no-break space — first folds to one plain space, so it is never measured as a missing character (code review
    IN-04). In brand-preview.ts's brandPreviewNotes, build the named list as fit.missing with every whitespace-only
    entry (the regex ^\s+$) dropped, and push the missing note only when that list is not empty, joining that list.
    Add one clause to the function's doc comment: an invisible entry is never named (code review IN-04). The note's
    words in your-brand-copy.ts do not change.

    IN-05, per the brief's ruling 3 and this plan's call (the lines without the picture). In sheet-pdf.ts's image case,
    change only the catch around pdf.addImage: for an inline picture, return without drawing (the logo's room stays
    empty, the rest of the page draws as built); for a file picture, rethrow as today. Leave the missing-file branch
    (file === undefined) throwing exactly as it does. Put a short comment on that return: a shaper's logo whose picture
    will not decode is left off and the brand lines still print, exactly as SUMMARY's screen draws nothing for a picture
    the browser cannot read (code review IN-05); a file picture still stops the print. Update SHEET_PICTURES_FAILED's
    doc comment so it no longer says a logo the PDF cannot carry raises it (it is now a file that will not load, or a
    picture that never reached the PDF), and add one sentence to renderSheetDoc's doc comment: a premium shaper's logo
    the PDF cannot read is left off rather than failing the print. Do not touch sheet-images.ts, order-form-sheets.ts,
    the page builders or sheet-page-svg.tsx.

    Then run the verify command; it must be green, the golden test included. Commit as one commit, its message in plain
    English, for example: "The order form: a pasted tab in your brand lines prints as a space and is never listed as a
    character that can't be printed; and a logo picture that won't open is left off the printout — your name and
    address still print — instead of stopping the whole print." with the Co-Authored-By trailer.
  </action>
  <verify>
    <automated>( cd "$WT" && npx vitest run components/print-sheets components/brand )</automated>
  </verify>
  <done>The new and replaced tests pass along with every other test under components/print-sheets and components/brand,
  phase19-free-sheet-golden.test.ts included and unedited; one commit made with the trailer.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: YOUR BRAND — no import loop (IN-03), an SVG gets its own size before it is drawn and an invisible logo is refused (IN-07), a line kept trimmed as the server keeps it (IN-08)</name>
  <files>components/app-settings-styles.ts, components/app-settings-dialog.tsx, components/brand/your-brand.tsx, components/brand/brand-source.test.ts, lib/brand/logo-size.ts, lib/brand/logo-size.test.ts, components/brand/logo-picture.ts, lib/brand-preference.ts, lib/brand-preference.test.ts, components/brand-provider.tsx</files>
  <behavior>
    - brand-source.test.ts, inside describe "App Default Settings stays light: the premium section loads on demand (P16,
      research Pitfall 5)", new it "YOUR BRAND and the settings dialog never import each other: the group-label type
      lives in its own file (code review IN-03)": no file in sourceFiles("components/brand") has an import (importsOf)
      matching (?:^|\/)app-settings-dialog$; importsOf(read("components/app-settings-styles.ts")) is []; and both
      components/app-settings-dialog.tsx and components/brand/your-brand.tsx import "@/components/app-settings-styles".
      RED today (your-brand.tsx imports the dialog; the file does not exist).
    - lib/brand/logo-size.test.ts, new describe "svgWithSize: an SVG given its own width and height before it is drawn
      (code review IN-07)", with its:
      "writes the size on a viewBox-only root and keeps everything else" — for '<svg xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 400 100"><ellipse cx="200" cy="50" rx="180" ry="40"/></svg>' and size { width: 400, height: 100 }:
      the result's root tag carries width="400" and height="100", still carries the viewBox,
      the text after the root tag is unchanged, and svgIntrinsicSize(result) equals { width: 400, height: 100 };
      "replaces a percentage width and height rather than adding a second" — a root with width="100%" height="100%" and
      a viewBox ends with exactly one width and one height attribute on the root, the numbers given;
      "leaves stroke-width on the root and every nested width alone" — a root with stroke-width="2" keeps it, and an
      inner rect's width="10" is unchanged;
      "rewrites the real root, never an svg inside a comment" — '<!-- <svg width="1"> -->' before the root leaves the
      written size on the real root;
      "keeps a self-closing root well-formed" — '<svg viewBox="0 0 4 2"/>' becomes a self-closing root carrying the size,
      still ending '/>';
      "gives nothing for text with no svg root" — null.
      New describe "isFullyTransparent: a drawn rung with nothing to see is refused (code review IN-07)": all-zero RGBA
      bytes, and colour with every alpha 0 (e.g. [255, 0, 0, 0, 0, 255, 0, 0]), are fully transparent; one pixel with
      alpha 1 anywhere (first, middle, last) is not. RED today (neither function exists).
    - lib/brand-preference.test.ts, new describe "keptBrandLine — the provider keeps a line exactly as the server will
      store it (code review IN-08)": "trims both ends" (keptBrandLine("name", "  Salt Line Surfboards  ") is "Salt Line
      Surfboards"); "cuts to the cap and trims what the cut leaves at the end" (keptBrandLine("name", "A".repeat(59) +
      " B") is "A".repeat(59)); "agrees with parseBrandPatch for every line" (for each key in BRAND_LINE_KEYS and each of
      "  x  ", "   ", "", and "y".repeat(BRAND_LINE_MAX[key]) + "  z": parseBrandPatch({ [key]: kept }) is not null and
      its column is kept, or null when kept is ""). RED today (not exported).
    - brand-source.test.ts, new it (in the describe "the brand keeps nothing in the browser (R1, T-19-04)" or a new
      describe "the provider keeps what the server keeps (code review IN-08)") "the provider keeps a typed line through
      keptBrandLine before applying or sending it": stripComments(read("components/brand-provider.tsx")) matches
      /const setBrandLine = useCallback\([\s\S]*?keptBrandLine\(key, value\)/. RED today.
  </behavior>
  <action>
    Write the tests in the behavior block first and run them once to see them fail (record the RED lines). Then:

    IN-03, per the brief's ruling 1. Create components/app-settings-styles.ts holding only GROUP_LABEL_CLASS, the same
    string, with the dialog's doc comment moved onto it plus one sentence: it has its own file so the dialog and YOUR
    BRAND never import each other (code review IN-03). It imports nothing. In app-settings-dialog.tsx delete the
    constant and its comment and import GROUP_LABEL_CLASS from "@/components/app-settings-styles" (do not re-export
    it). In your-brand.tsx change line 20's import to the new file.

    IN-07, per the brief's ruling 4. In lib/brand/logo-size.ts add two exported pure functions beside
    svgIntrinsicSize, each with a doc comment naming code review IN-07:
    svgWithSize(text: string, size: LogoPixelSize): string | null — the text with every comment removed (the same
    comment regex svgIntrinsicSize uses), its first root tag matched as <svg, a word boundary, its attributes lazily, an
    optional closing slash, then >; null when there is none; in the root's attributes remove any width or height
    attribute matched at a word start (the same rule as the private attribute helper, so stroke-width survives, in
    single or double quotes), then write width="W" height="H" from String(size.width) and String(size.height) before the
    optional slash; every other character is unchanged.
    isFullyTransparent(rgba: ArrayLike<number>): boolean — true when every fourth byte from index 3 (each pixel's alpha)
    is 0, false at the first that is not.
    In components/brand/logo-picture.ts: in prepareSvg, after own is read, take sized = svgWithSize(text, own) (null
    gives the cannot-open refusal), and draw from URL.createObjectURL(new Blob([sized], { type: "image/svg+xml" }))
    instead of the file itself — still an img from a blob URL, so it runs no script and loads nothing from outside
    (T-19-31 unchanged); revoke it in the same finally. In encodeRung, after drawImage and before toDataURL, return null
    when isFullyTransparent(context.getImageData(0, 0, size.width, size.height).data), so climbLadder refuses with the
    existing "cannot-open" reason (inside the existing try, so a read the browser forbids is also a null). Add one line
    to the file's header list: an SVG is drawn with its own width and height written on its root, and a rung with
    nothing to see is refused (code review IN-07). No Firefox project and no `npx playwright install` (forbidden).

    IN-08, per the brief's ruling 5 (setBrandLine itself lives in components/brand-provider.tsx; the rule goes in
    lib/brand-preference.ts so it is tested in isolation). Export keptBrandLine(key: BrandLineKey, value: string): string
    returning value.trim().slice(0, BRAND_LINE_MAX[key]).trimEnd(), doc comment: the one rule for a line as kept — the
    provider's state and what the server stores (code review IN-08). Make lineFrom call it for text. In
    brand-provider.tsx's setBrandLine replace the slice with const kept = keptBrandLine(key, value) (import it with the
    other names from "@/lib/brand-preference") and update its comment: trimmed and kept within its cap here exactly as
    the server stores it. applyBrandEdit and your-brand-section.tsx stay as they are.

    Then run the verify command; it must be green. Commit as one commit, for example: "YOUR BRAND: an SVG logo is drawn
    at its own size so every browser draws it, a logo that would come out invisible is turned away with the usual
    'couldn't be opened' line instead of being kept, and a line you type is kept trimmed exactly as your account keeps
    it. Behind the scenes, the settings pop-up and YOUR BRAND no longer lean on each other." with the trailer.
  </action>
  <verify>
    <automated>( cd "$WT" && npx tsc --noEmit && npx vitest run components/brand lib/brand lib/brand-preference.test.ts )</automated>
  </verify>
  <done>tsc is clean; the new tests pass with every other test under components/brand, lib/brand and
  lib/brand-preference.test.ts; your-brand.tsx and app-settings-dialog.tsx both import GROUP_LABEL_CLASS from
  components/app-settings-styles.ts; one commit made with the trailer.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 3: The 3D bay opens a shaper's logo picture once (IN-09); then the gate and the SUMMARY</name>
  <files>components/3d/board-scene.ts, components/3d/bay-logo-fallback.test.ts, e2e/brand-bay.spec.ts, .planning/quick/261208-ssq-phase-19-review-notes/261208-ssq-SUMMARY.md</files>
  <behavior>
    - bay-logo-fallback.test.ts, new describe "one load per picture (code review IN-09)", it "the scene loads each
      picture once: one loader.load, and a shaper's logo named once for all four places": read board-scene.ts, strip
      block and line comments (the same two replaces brand-source.test.ts's stripComments uses, copied into this file as
      a small local function), then the count of loader.load( is exactly 1 and the count of brand.src is exactly 1.
      RED today (brand.src appears twice). The existing four tests, the IN-06 source pin included, stay as they are.
  </behavior>
  <action>
    Write the test first and see it fail (record the RED line). Then, per the brief's ruling 6, in board-scene.ts's
    hangLogos inside buildBay:
    Replace the inner helper logo(url, width, height, places) with picture(url, fits), where fits is a readonly list of
    { widthMm, heightMm, places } (places as today: { at, turn, parent? }). For each fit, make one MeshBasicMaterial with
    today's options (transparent, depthWrite false, toneMapped false, visible false), push it to record.owned, and make
    its meshes for its places exactly as today; collect the fit materials. Then make ONE loader.load(url, ...) for the
    picture: the success callback keeps today's guard (gone or a newer generation disposes the texture and returns),
    sets colorSpace and anisotropy once, pushes the texture to record.owned once, and for every collected material sets
    map, visible true and needsUpdate true; then counts the picture down and calls onLogos when none are left. The error
    callback is today's, word for word, but counting pictures. Replace let logosToCome = 2 with a picture count set
    before any load: let picturesToCome = brand ? 1 : 2, commented: one load per picture — the shaper's one logo shared
    by the side and end walls, or the founder's two (code review IN-09).
    The brand branch becomes one call: picture(brand.src, [the side fit from bayBrandSideLogo with sidePlaces(side
    .centreYMm), the end fit from bayBrandEndLogo with endPlaces(end.centreYMm)]). The founder's branch becomes two calls,
    picture(CIRCLE_LOGO_URL, [the side fit]) and picture(LINE_LOGO_URL, [the end fit]), sizes as today.
    Update the two doc comments that say "both pictures" (DrawnBay.setBrandLogo, and the host's hangLogos in
    mountBoardScene) to say every picture of the hanging (one for a shaper's logo, two for the founder's). In
    e2e/brand-bay.spec.ts change only words: the header comment's "when both of a hanging's pictures have come" to
    "when every picture of a hanging has come", and the test title "a ${choice} logo hangs too, both of its pictures
    come" to "a ${choice} logo hangs too, and its picture comes". bay-logo-fallback.ts does not change.

    Run the unit gate, then commit, for example: "The 3D bay: your logo's picture is opened once and hung on all four
    walls from that one copy, instead of being opened twice — a little less work for a phone. Nothing looks different."
    with the trailer.

    Then the gate, in WT, each in its own call, reading each exit before the next:
    npx tsc --noEmit; npm run lint; npx vitest run components/print-sheets components/brand lib/brand
    lib/brand-preference.test.ts components/3d; then the browser specs on the computer:
    PW_PORT=3112 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-settings.spec.ts e2e/brand-upload.spec.ts
    e2e/brand-summary.spec.ts e2e/brand-bay.spec.ts e2e/brand-wall-logo.spec.ts e2e/three-d-bay.spec.ts --project=desktop;
    and the upload spec on WebKit (the brief: green on Chromium and WebKit):
    PW_PORT=3112 IS_WEBPACK_TEST=1 npx playwright test e2e/brand-upload.spec.ts --project=iphone.
    A browser test that fails is re-run alone once; if it passes alone, record it as a load flake with both runs' lines;
    if it fails alone, stop and report it, do not edit the spec to pass. Then check
    git -C "$WT" diff --name-only "$BASE" -- . ':!.planning' names exactly the nineteen source and test files in this
    plan's files_modified (the SUMMARY aside).

    Last, write .planning/quick/261208-ssq-phase-19-review-notes/261208-ssq-SUMMARY.md (the summary template's
    frontmatter) and commit it alone ("docs(261208-ssq): summary — the Phase 19 code review's six notes" plus the
    trailer). It lists the six notes in order IN-03, IN-04, IN-05, IN-07, IN-08, IN-09, each with: fixed (all six are),
    what changed for a shaper in plain English (for example IN-05: "If your stored logo's picture ever can't be opened,
    the order form still prints — your name and address in their usual place with an empty space where the logo goes,
    the same as SUMMARY shows on screen — instead of refusing to print"; IN-04: "the 'can't be printed' note's words stay
    the same; it simply never appears for a tab or a space"), the files and the tests by name, and the RED line each new
    test showed first. Then IN-05's call and its reason in one sentence (the lines without the picture, because the
    SUMMARY screen already shows that and the name and address still have value on paper), every gate line with its
    pass count and exit, any load flake, whether AGENTS.md moved, and the commit hashes.
  </action>
  <verify>
    <automated>( cd "$WT" && npx vitest run components/3d && npx tsc --noEmit && npm run lint )</automated>
  </verify>
  <done>The IN-09 test and every 3D unit test pass; the whole gate above is green (each exit 0, load flakes recorded);
  the diff names exactly the nineteen files; the SUMMARY is committed alone with the trailer.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| stored brand → browser | A premium shaper's own stored logo (a PNG data URL that passed `parseStoredLogo`) and lines are drawn by the PDF writer, the screen's SVG and the 3D bay; only that shaper's own account can store them |
| picked file → browser canvas | An SVG or raster the shaper picks is drawn on a canvas and re-encoded before anything is sent |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-ssq-01 | Denial of service | `sheet-pdf.ts` image case | low | mitigate | A crafted logo body (IN-05) now costs only the picture on paper: an inline picture `pdf.addImage` cannot read is left off; a file picture and a picture never handed over still stop the print with the plain line; the data URL is never in a message |
| T-ssq-02 | Elevation of privilege | `logo-picture.ts` SVG path | low | mitigate | The rewritten SVG text is still only an `<img>` source from a blob URL of type image/svg+xml — no script runs and nothing outside loads (T-19-31 unchanged); `svgWithSize` edits only the root's width and height attributes |
| T-ssq-03 | Tampering | `logo-picture.ts` encodeRung | low | mitigate | A rung with no visible pixel is refused (`cannot-open`), so an invisible logo can never be stored from a browser that draws an SVG as nothing |
| T-ssq-04 | Tampering | brand lines (`printedLines`, `keptBrandLine`) | low | mitigate | Whitespace folds to one space before measuring; the provider and `brandFromRow` share one trim-and-cap rule that agrees with `parseBrandPatch`, which still refuses an over-cap line on the server |
| T-ssq-05 | Information disclosure | brand privacy contract | low | accept | No new storage, network, metadata or premium read: `brand-source.test.ts`'s existing checks stay green and now also pin the import loop and the provider's trim |
</threat_model>

<verification>
- RED then GREEN recorded for each new test: IN-04 (two files), IN-05 (the replaced test and the new describe), IN-03,
  IN-07 (two describes), IN-08 (two), IN-09.
- `npx tsc --noEmit`, `npm run lint` and `npx vitest run components/print-sheets components/brand lib/brand
  lib/brand-preference.test.ts components/3d` green in WT; `phase19-free-sheet-golden.test.ts` passes unedited.
- Browser specs green on the computer: brand-settings, brand-upload, brand-summary, brand-bay, brand-wall-logo,
  three-d-bay (`--project=desktop`); brand-upload on WebKit (`--project=iphone`); load flakes, if any, passed alone.
- `git -C "$WT" diff --name-only "$BASE" -- . ':!.planning'` names exactly the nineteen files in files_modified.
- Nothing under `marketing/`, no environment file, no root JSON, no `drizzle/` or `board-exports/` change staged.
</verification>

<success_criteria>
Each of the six notes is fixed with a test: a pasted tab prints as a space and is never named; a stored logo whose
picture will not decode leaves the printout with the brand lines and no picture instead of stopping it; YOUR BRAND and
the settings pop-up no longer import each other; an SVG logo is drawn at its own written size and an invisible result
is refused; the provider keeps a line exactly as the server stores it; the bay opens a shaper's picture once. A free
shaper's order form hashes exactly as before, nothing else on any screen or page moves, and the SUMMARY says what
changed for a shaper, note by note, in plain English.
</success_criteria>

<output>
Create `.planning/quick/261208-ssq-phase-19-review-notes/261208-ssq-SUMMARY.md` when done (Task 3's last step) and
commit it alone. The orchestrator merges the worktree, runs the full gate on the merged branch and moves the to-do to
`.planning/todos/done/`.
</output>
