---
phase: quick-261218-vwe
plan: 01
subsystem: printing
status: complete
tags: [print, pdf, safari, webkit, playwright]
requires: []
provides:
  - "isDesktopSafari(userAgent) — Safari on a Mac told apart from every other browser"
  - "desktop Safari prints through a new tab (the iPhone's path), with a download when the tab is blocked or closed"
  - "a desktop-safari Playwright project (real WebKit, fine pointer) running one print spec"
affects:
  - "every print button: Print Template, Print Order Form, RAILS' View Full Sized Print, Print Overview on an opened board file"
tech-stack:
  added: []
  patterns:
    - "print route chosen by device and browser (pointer, Safari on a Mac, Android), never by layout"
    - "node-environment unit test of a browser module through vi.stubGlobal stand-ins for window, navigator and document"
key-files:
  created:
    - components/template/print-pdf.test.ts
    - e2e/desktop-safari-print.spec.ts
  modified:
    - components/template/print-pdf.ts
    - components/print-sheets/print-paths.test.ts
    - playwright.config.ts
    - CLAUDE.md
decisions:
  - "Desktop Safari is recognised by its user-agent (Macintosh + Version/ + Safari/, none of Chrome, Chromium, CriOS, FxiOS, Edg, OPR, Android); an iPad in desktop mode matches too and takes the same tab it would take as a finger"
  - "The fix lives inside printsInTab(), so openPrintTab() and printPdf() agree on the route and no print button changed"
  - "The real-WebKit spec ends by checking the Print Template window closes (it closes itself after a successful print), not that the Print label returns"
metrics:
  duration: "11 min"
  completed: 2026-12-20
actuals:
  tokens: 6400
  tasks: 3
  commits: 3
---

# Quick 261218-vwe: Desktop Safari prints the PDF through a tab Summary

Safari on a Mac now opens every printout's PDF in its own new tab (the iPhone's route) instead of a hidden print frame it
cannot print from, so the shaper prints from Safari's own viewer with Cmd-P; a blocked tab downloads the PDF; Chrome,
Firefox, Edge, iPhone, iPad and Android are unchanged.

## What the shaper sees

- **Safari on a Mac:** pressing Print (Print Template, Print Order Form, RAILS' full-sized print, Print Overview) opens a
  new tab in front holding the PDF. Cmd-P or File > Print prints it. Before, Safari showed "This webpage is trying to
  print" and a preview of a grey box and a blank page.
- **Pop-up blocked or tab closed:** the PDF downloads instead.
- **Chrome, Firefox, Edge:** the print window opens straight away, as before.
- **iPhone / iPad:** the PDF opens in a tab (Share, then Print), as before. **Android:** it downloads, as before.

## Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | Desktop Safari prints through a tab, proven in real WebKit | fd159cc9 | components/template/print-pdf.ts, playwright.config.ts, e2e/desktop-safari-print.spec.ts, CLAUDE.md |
| 2 | Prove which way each browser prints | 25490482 | components/template/print-pdf.test.ts, components/print-sheets/print-paths.test.ts |
| 3 | Founder's hand-over note | (outside the repo) | side-session-notes/.../safari-print.md |

## Verification

- `e2e/desktop-safari-print.spec.ts` on the `desktop-safari` project (real WebKit, Mac Safari user-agent, fine pointer),
  `--repeat-each=3`: **3 passed** (41 s). A popup opens whose address becomes `blob:`, a recorded `application/pdf` blob
  starts `%PDF-`, there is no `iframe[data-print-pdf]`, the page's own print is called 0 times, and the window closes.
- **The test catches the bug:** with the old `print-pdf.ts` put back temporarily, the WebKit spec failed (no popup ever
  opened, timed out at 180 s) and 21 of the 27 unit tests failed; the fix was restored byte for byte (`cmp` checked).
- `print-pdf.test.ts` + `print-paths.test.ts`: **32 passed**.
- Lint on the five touched source and test files: clean. Whole-project `tsc --noEmit`: exit 0.
- `e2e/summary-print-pdf.spec.ts` and `e2e/rails-full-size-print.spec.ts` on desktop (Chromium frame path), iphone (tab
  path) and android (download path): **17 passed, 19 skipped** (skips are each spec's own per-device skips), exit 0.
- Not run: the full browser suite (the scoped gate was what the plan called for), and Safari's own print preview, which no
  agent can drive; the founder's own Cmd-P is the final proof.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug in the plan's test] The spec's last check expected the wrong ending**
- **Found during:** Task 1, first `--repeat-each=3` run (3 failed, only on the final line).
- **Issue:** the plan said the dialog's Print label comes back to `Print` after the PDF is handed over. In fact
  `export-preview-dialog.tsx`'s `handlePrint` closes the Print Template window on success (`setOpen(false)`), so the
  button was gone. Every route assertion before it (popup, blob PDF, no frame, no page print) had passed all three times.
- **Fix:** the spec now ends with `await expect(dialog).toBeHidden()` — success closes the window, a failure keeps it open
  with an error. Then 3 of 3 passed.
- **Files modified:** e2e/desktop-safari-print.spec.ts
- **Commit:** fd159cc9

**2. [Path] Worktree location** — the plan named `/Users/kontoes/Code/shaper/.claude/worktrees/safari-print`; the
orchestrator ran it in `/Users/kontoes/Code/shaper-safari-print` (same branch `quick-safari-print`). Every command used
that path instead; the hand-over note names it.

**3. Doc comments of `openPrintTab` and `printPdf`** were also brought in line with the new route (they said "a finger"
only). Comment-only, in the file the plan already changes.

## TDD Gate Compliance

Task 2 is marked `tdd="true"`, but the plan orders the fix (Task 1) before its tests (Task 2), so there is no separate
RED commit. RED was proven by running the new tests against the old `print-pdf.ts` (21 of 27 unit tests and the WebKit spec
failed), then GREEN with the fix (all pass).

## Follow-ups

- The PDF builders (`build-template-pdf.ts`, `build-overview-pdf.ts`, `build-strip-pdf.ts`, `build-brd-overview-pdf.ts`,
  `print-order-form.ts`, `print-rail-full-size.ts`) and `export-preview-dialog.tsx` still say the tab is "for a finger" in
  their comments. Accurate enough and left on purpose; `print-pdf.ts`'s header is the description that counts.
- The worktree's `node_modules` is an APFS clone of the main checkout's (git-ignored); it goes away with the worktree.
- Nothing pushed or deployed. It ships on the founder's word.

## Threat Flags

None. The threat model's two mitigations are in place and pinned by unit tests: the PDF address is released 60 s after the
tab gets it (T-vwe-02), and a blocked or closed tab downloads the PDF (T-vwe-03).

## Self-Check: PASSED

All created files exist, commits fd159cc9 and 25490482 are on the branch, `isDesktopSafari` is exported, and the hand-over note passes the plan's checks (Cmd-P, pop-up, branch name).
