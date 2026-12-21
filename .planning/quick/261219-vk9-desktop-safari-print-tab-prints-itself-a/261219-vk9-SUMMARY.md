---
phase: quick-261219-vk9
plan: 01
subsystem: printing
status: complete
tags: [print, pdf, safari, webkit, playwright]
requires:
  - "quick 261218-vwe: desktop Safari prints through a new tab (on this branch, not pushed)"
provides:
  - "printTabWhenLoaded(tab, url): looks at desktop Safari's PDF tab every 250 ms (up to 60 looks), and once it holds the PDF fully loaded waits 1,000 ms, then focuses the tab and asks it to print, once, every step guarded"
  - "printPdf's tab branch starts it only for desktop Safari with a fine pointer"
  - "a real-WebKit spec that counts the tab's print through a wrapped window.open"
affects:
  - "every print button in desktop Safari: Print Template, Print Order Form, RAILS' View Full Sized Print, Print Overview on an opened board file"
tech-stack:
  added: []
  patterns:
    - "look at a tab from the opener's side (counted looks) rather than listen on it, because Safari can replace the empty tab's window"
    - "unit tests step through recorded window.setTimeout calls by delay, with no fake timers"
    - "Playwright: a Proxy around the real popup, returned from a wrapped window.open in the opener's init script, counts one method and forwards the rest"
key-files:
  created: []
  modified:
    - components/template/print-pdf.ts
    - e2e/desktop-safari-print.spec.ts
    - components/template/print-pdf.test.ts
    - components/print-sheets/print-paths.test.ts
decisions:
  - "Approach A built: the PDF's own tab is asked to print once the PDF has loaded. B (a visible Print button) not built: Safari's PDF viewer has no button, a page wrapped around the PDF prints a grey box, and a button in the app's tab sits behind the PDF and would make the same call. Injecting a button into Safari's own PDF page also rejected: it alters Safari's viewer, cannot be checked by any agent, and could break the printout"
  - "Only desktop Safari with a fine pointer prints its tab by itself; an iPad asking for the desktop site matches the Mac Safari identity but is a finger, so it keeps its tab with no automatic print"
  - "Timing constants TAB_LOAD_LOOK_MS 250, TAB_LOAD_MAX_LOOKS 60, TAB_PRINT_SETTLE_MS 1,000 are named so they are easy to tune; a longer settle pause is the first thing to try if the founder sees a blank print"
metrics:
  duration: "about 70 min (mostly the busy machine's unit-suite runs)"
  completed: 2026-12-20
actuals:
  tokens: 6400
  tasks: 3
  commits: 3
---

# Quick 261219-vk9: Safari on a Mac opens the print window by itself

**In desktop Safari, once the PDF has loaded in its new tab and a one-second pause has passed, the app asks that tab to
print, so Safari's print window comes up without Cmd-P; if Safari ignores or refuses it, the PDF stays in the tab for
Cmd-P exactly as after quick 261218-vwe.**

## What a shaper sees

Pressing any Print button in Safari on a Mac opens the PDF in a new tab in front, as before. A second or two later
Safari's print window opens by itself, probably after Safari's own "This webpage is trying to print" question. Chrome,
Firefox, Edge, the iPhone, the iPad and Android print exactly as before.

## Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 (tracer) | Safari's PDF tab asked to print once loaded, proven in real WebKit | dcfe5381 | components/template/print-pdf.ts, e2e/desktop-safari-print.spec.ts |
| 2 | Unit proof, the two-print-call pin, every other browser unchanged | 7a83f9b4 | components/template/print-pdf.test.ts, components/print-sheets/print-paths.test.ts |
| 3 | Dev-server recipe proven, founder's note rewritten | (note is outside the repository) | side-session-notes/.../safari-print.md |

## Options weighed

- **(A) Automatic print on the tab once its PDF has loaded: built.** It needs no new screen, lands where the shaper is
  already looking, and can be proven up to the moment the call is made.
- **(B) A visible Print / Print again button: not built.** Safari's PDF viewer has no print button and a page wrapped
  around the PDF prints a grey box, so a button could only live in the app's own tab, which sits behind the PDF tab; it
  would make the same call as (A) and add no second chance. Pressing the app's Print again already opens a fresh tab
  that prints by itself. A follow-up if the founder still wants one after his test.
- **Injecting a button into Safari's own PDF page: rejected.** It alters Safari's viewer, cannot be checked by any
  agent (the test browser has no PDF viewer), and could break the printout it is meant to start.
- **(C) A rendered-pages HTML print view: out of scope.**

## Verification

- `e2e/desktop-safari-print.spec.ts` on desktop-safari, `--repeat-each=3`: **9 passed** (3 tests × 3). Headless WebKit
  does report the blob PDF's tab as `complete`, so no assertion had to be dropped: the tab's print is called exactly
  once, after the PDF loaded (href `blob:`, readyState `complete`), still once 3 s later; a refusing tab throws no page
  error and stays open; a tab closed at once is never printed and throws nothing.
- `print-pdf.test.ts` and `print-paths.test.ts`: 44 + the pin, all green (77 tests with finished-rail run alone).
- Whole unit suite: two full runs on a heavily loaded machine (another checkout's Playwright suite running beside it,
  each run 19 to 25 minutes) showed 43 then 27 failures, every recorded error a timeout, in geometry and export files
  that never import the print code (blank-fit, finished-rail, shaping-bay, cad-files and others). The 12 failing files
  re-run alone: 11 green, finished-rail with 2 five-second timeouts; finished-rail run alone: green. No real failure.
- Lint on the four touched files: clean. `tsc --noEmit` on the whole project: clean.
- desktop (Chromium frame), iphone (tab) and android (download) on `e2e/summary-print-pdf.spec.ts` and
  `e2e/rails-full-size-print.spec.ts`: **17 passed**, 19 skipped by design (device-only tests), exit 0.
- Trial dev server: the exact command in the founder's note answered 200 on `/design/outline` on port **3120**, then was
  stopped with every process it started; port 3120 confirmed free. Ports 3112 (Playwright) also free afterwards.

## Deviations from Plan

- **Task 2's RED gate was not a failing run.** The plan puts the implementation in Task 1 (the tracer) and the unit
  tests in Task 2 (`tdd="true"`), so the new unit tests passed on first run against code already committed. One `test(...)`
  commit was made after the `fix(...)` commit, as the plan's commit list specifies.
- **Worktree commit guard.** The executor's per-agent-branch allow-list (agent-*/worktree-agent-*) would refuse the
  branch `quick-safari-print`; the orchestrator explicitly named that branch for commits, so commits went there.
- Otherwise none: the plan executed as written.

## TDD Gate Compliance

`test(quick-261219-vk9)` (7a83f9b4) follows `fix(quick-261219-vk9)` (dcfe5381) rather than preceding it, by the plan's own
task order (tracer first). The behaviour list was fully covered and green.

## Known Stubs

None.

## What the founder does next

Read the rewritten note (side-session-notes `safari-print.md`), run the one Terminal line on port 3120, try Print
Template and Print Order Form in his own Safari, then stop the server with Control-C. If the print window shows a blank
page, lengthen `TAB_PRINT_SETTLE_MS` first. Nothing was pushed; the branch carries both 261218-vwe and this change and
ships on his word.

## Self-Check: PASSED

- components/template/print-pdf.ts contains `export function printTabWhenLoaded`: FOUND
- e2e/desktop-safari-print.spec.ts, print-pdf.test.ts, print-paths.test.ts: FOUND
- dcfe5381, 7a83f9b4: FOUND in git log
- The founder's note: FOUND, passes Task 3's grep checks
