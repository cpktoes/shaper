# Quick task 261208-ssq — the Phase 19 code review's six notes, fixed or closed

**The founder, 2026-12-08:** "finish the phase 19 code-review, then wrap up this phase."

Phase 19 (a premium shaper's brand on the order form and in the 3D bay) is complete and live. Its deep code review
(`.planning/phases/19-your-brand-on-the-order-form-and-in-the-shaping-bay/19-REVIEW.md`, findings IN-03, IN-04, IN-05,
IN-07, IN-08, IN-09 at lines 230–320) left six Info notes filed as a to-do rather than fixed before go-live:
`.planning/todos/pending/2026-12-08-phase-19-code-review-notes.md`. This task fixes them. None affects a free shaper; none
changes how anything looks except the words of one note under the YOUR BRAND preview.

## The six, with the orchestrator's rulings

1. **IN-03 — the circular import.** `components/brand/your-brand.tsx` imports `GROUP_LABEL_CLASS` from
   `components/app-settings-dialog.tsx`, which imports `YourBrand`. Move the class name to a small shared file (for example
   `components/app-settings-styles.ts`) and import it in both; a test or a lint-level check is not needed, but
   `npx tsc --noEmit` and the settings browser specs must stay green.
2. **IN-04 — invisible characters in the "can't be printed" note.** In `components/print-sheets/order-form-brand.ts`'s
   `printedLines`, fold any run of whitespace to one space before measuring (`/\s+/g` → `" "`), so a pasted tab is never a
   missing glyph; and in `components/brand/brand-preview.ts`'s `brandPreviewNotes` drop any whitespace-only entry, so the
   note never names nothing visible. Unit tests for both (a name with a tab prints as one word-space and is not named).
3. **IN-05 — a stored PNG whose body will not decode fails every print.** Take the backstop route, not a server-side PNG
   decode: a logo picture the browser cannot decode must cost the shaper the logo on paper, never the printout. The order
   form (`components/print-sheets/sheet-images.ts` / `sheet-pdf.ts`, where `SHEET_PICTURES_FAILED` is raised) should treat
   a brand logo that fails to load as "no brand" for that print — the free sheet's wordmark and no brand lines, or the
   lines without the picture; the planner picks and says which, matching what YOUR BRAND's own `brokenSrc` backstop
   shows. A unit test with a PNG whose header is valid and whose body is garbage.
4. **IN-07 — Firefox and an SVG with a `viewBox` but no `width`/`height`.** No Firefox project (Firefox is not installed for
   Playwright and `npx playwright install` is forbidden). Fix it at the source in `components/brand/logo-picture.ts`: before
   drawing an SVG, set explicit `width` and `height` attributes on the root `<svg>` from the intrinsic size already read,
   and refuse (with the existing refusal path and reason) an encoded PNG that is fully transparent. Unit tests for the
   attribute rewrite; the upload browser spec stays green on Chromium and WebKit.
5. **IN-08 — `setBrandLine` does not trim.** In `lib/brand-preference.ts`, trim inside `setBrandLine` so the provider's
   state is always what the server holds. Unit test.
6. **IN-09 — the logo's data URL decoded twice per hanging.** In `components/3d/board-scene.ts`, load the texture once and
   share it between the side and end materials; `onLogos` still fires when the one load lands; the fall-back rule in
   `bay-logo-fallback.ts` is unchanged. The 3D and brand-bay browser specs stay green.

## Constraints

- One executor on **sonnet**, one plan, in a worktree forked from `premium-branding` (equal to `main`). Commits signed
  `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.
- No visual change the founder needs to look at; no pictures. The IN-04 note's words, if any change, go in the SUMMARY.
- Stay inside the files named here plus their tests; the free shaper's sheet must still hash against
  `components/print-sheets/__fixtures__/phase19-free-sheet-golden.json` (`phase19-free-sheet-golden.test.ts`).
- Never read, print or name an environment file; never stage `marketing/`; the Google client-secret JSON at the project
  root and `board-exports/` are private.
- Gate in the worktree: `npx tsc --noEmit`, `npm run lint`, `npx vitest run` over the brand, print-sheets, 3D and
  brand-preference suites, and the touched browser specs on the desktop profile with `PW_PORT=3112 IS_WEBPACK_TEST=1`.
  The orchestrator runs the full gate after the merge.

## Done when

Each note is fixed with a test, or closed in the SUMMARY with a one-line reason; the SUMMARY lists the six with what
changed for a shaper in plain English; the orchestrator moves the to-do to `.planning/todos/done/`.
