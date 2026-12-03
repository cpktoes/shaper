# Quick Task 261202-v6c: SUMMARY's order form prints as a PDF and shows its own pages on screen - Context

**Gathered:** 2026-12-02
**Status:** Ready for planning

<domain>
## Task Boundary

The founder, 2026-12-02: "The order form print button wasn't working (nothing happens) on my home screen app today.
But the template printing and overviews work." Then: "Let's do the proper fix. But I am going to need to alter the
sheets layout at some point."

**Why it fails (already diagnosed, `.planning/debug/resolved/phone-print-button-does-nothing.md`):** iOS 26 opens a
site added to the Home Screen as a web app by default, and a web app silently ignores `window.print()`. SUMMARY's
Print Order Form calls `window.print()` on the page (`components/summary/use-print-fit.ts:242`), so nothing happens.
The template, Paper Saver and Overview Sheet work because they are built as PDFs in the browser with jsPDF and handed
to `components/template/print-pdf.ts` (`openPrintTab` inside the tap, then `printPdf`): an invisible frame that prints
itself on a mouse, a new tab on an iPhone/iPad (Share → Print), a download on Android.

**The job:**
1. Every sheet SUMMARY prints — page 1 the order form, page 2 the shaper's reference, and the optional sheets (the
   Rail Band Instructions when "Include Rail Band Instructions in Print" is ticked, and the bottom contours / bottom
   tables sheets when they print today) — is built as ONE PDF and printed through `print-pdf.ts`, so Print Order Form
   works in an iOS Home Screen app, in Safari, on Android and on a computer.
2. SUMMARY shows those same pages on screen instead of today's separately drawn HTML sheets.
3. RAILS' View Full Sized dialog's Print button (`components/rails/view-full-sized-dialog.tsx:329`, also
   `window.print()`) gets the same fix: the full-sized rail prints from a PDF, ruler-true (1:1).

</domain>

<decisions>
## Implementation Decisions

### The pages match TODAY'S sheets
- The PDF reproduces today's printed sheets as they are — same pages, same boxes, same tables, same drawings, same
  numbers, same type sizes, Letter and A4 both. Not a redesign. The founder will change the layout later ("I am going
  to need to alter the sheets layout at some point"), so the layout must be EASY TO CHANGE: one place to edit, in
  readable named measurements, not numbers scattered through drawing code.

### One layout, shown and printed
- SUMMARY shows the PDF's own pages — what is on screen is what prints. There is ONE layout to keep right; today's
  HTML sheets (`order-form.tsx`, `rail-instructions-sheet.tsx`, `bottom-contours-sheet.tsx`, the `@media print`
  rules in `app/design/summary/order-form.css`, `use-print-fit.ts`) stop being the printed form. Whatever remains of
  them must not be a second copy of the layout.

### Pages shown stacked
- Every page one under the other, each the width of the screen, scrolling down — as SUMMARY shows the sheets today.

### Fin box system: blank for hand filling
- The fin box system drop-down drawn on the sheet today (`order-form.tsx` ~line 673) is NOT carried into the PDF and
  does not move elsewhere: its cell prints BLANK, for writing in by hand. The founder: "Let's keep it blank for hand
  filling for now. Address drop downs and fin systems at the reformat." The stored `finSystem` on a saved board is
  left alone (not deleted, not migrated) — it simply isn't shown on the sheet for now.

### Font: the site's own
- The PDF uses the site's own font (Inter, `app/fonts.ts`; plus Geist Mono wherever today's sheets use it), embedded
  in the PDF so the pages look like today's sheets. A slightly larger file is accepted.

### RAILS' View Full Sized Print is in this job
- Same Home Screen failure, fixed in the same job: the full-sized rail prints from a PDF at true size (1:1), on
  Letter/A4 as today, through `print-pdf.ts`.

### Claude's Discretion
- How "one layout" is achieved technically. One sound route: a pure page description (boxes, text runs, lines, paths
  in millimetres per page) built from the board, drawn by jsPDF for printing AND drawn on screen from the very same
  description (SVG), so the two can never disagree. Drawing the real PDF bytes on screen (e.g. a PDF renderer
  library) is the other; either is acceptable if it meets the constraints below. Note: an iPhone's Safari shows only
  the first page of a PDF in a frame, so a plain `<iframe src=pdf>` does not meet "stacked pages".
- How the work is split into plans; where the founder looks between plans.
- How the Print button behaves while the PDF builds (a short busy state is fine).

</decisions>

<specifics>
## Specific Ideas

- Constraints that stay true (CLAUDE.md): the printed scale-check square stays exactly 2 inches in both systems,
  captioned `50.8 mm` in Metric; Imperial/Metric follow the shaper's chosen system; every board number goes through
  `lib/geometry/units.ts` / `lib/geometry/measure-display.ts` (cm dims, mm marks, the blank's rocker note always in
  inches, BOTTOM depths to 1/64" / 0.1 mm); the unit is carried once per line of running text and a value in its own
  box carries its own; Letter and A4; the print options that exist today ("Include Rail Band Instructions in Print",
  shared with the Template screen via `usePrintRailInstructions`) keep working. `use-print-fit.ts`'s paper constants
  and the `order-form.css` `@media print` figures are tested to agree today — whatever replaces them keeps one source.
- Locked boards: today a locked board's sheet prints in full ink while the screen greys controls; keep the print full
  ink.
- The phone: SUMMARY's stacked pages must fit an upright phone's width (no sideways page scroll), and the print
  buttons keep their 44-dot touch boxes on a coarse pointer.
- Existing tests that pin the printed sheets (`components/summary/order-form-print.test.ts`, `dimension-fit.test.ts`,
  `bottom-sheet-fit.test.ts`, `rail-instructions-sheet.test.ts`, `e2e/summary-rail-instructions-fit.spec.ts` and any
  other SUMMARY/print spec) describe what the sheets must say; carry their promises over to the PDF rather than
  dropping them.
- Before today's HTML sheets are removed, the founder must be able to compare the PDF pages with today's sheets side
  by side (rendered pictures of both, Letter and A4, Imperial and Metric, a board with the optional sheets).

</specifics>

<canonical_refs>
## Canonical References

- `.planning/debug/resolved/phone-print-button-does-nothing.md` — the confirmed Home Screen diagnosis
- `components/template/print-pdf.ts` — the print path every PDF uses (frame / tab / Android download)
- `components/template/build-overview-pdf.ts`, `build-template-pdf.ts`, `build-strip-pdf.ts` — jsPDF builders already
  in the app (Helvetica today; text wrapping helper `wrapTextToWidth`)
- `components/summary/order-form.tsx`, `order-form-primitives.tsx`, `rail-instructions-sheet.tsx`,
  `bottom-contours-sheet.tsx`, `bottom-sheet-fit.ts`, `dimension-fit.ts`, `use-print-fit.ts`, `use-preview-scale.ts`,
  `app/design/summary/order-form.css`, `app/design/summary/page.tsx` — today's sheets
- `components/rails/view-full-sized-dialog.tsx` — RAILS' full-sized rail and its Print button
- CLAUDE.md "Rule 2" — the units rules and the three printed-page specifics

</canonical_refs>
</content>
</invoke>
