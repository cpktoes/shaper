---
phase: quick-261218-vwe
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - components/template/print-pdf.ts
  - components/template/print-pdf.test.ts
  - components/print-sheets/print-paths.test.ts
  - playwright.config.ts
  - e2e/desktop-safari-print.spec.ts
  - CLAUDE.md
autonomous: true
requirements:
  - VWE-01-desktop-safari-prints-through-a-tab
  - VWE-02-chrome-firefox-edge-keep-the-frame
  - VWE-03-finger-and-android-paths-unchanged
  - VWE-04-blocked-tab-falls-back-to-a-download
  - VWE-05-detector-and-path-choice-unit-tested
  - VWE-06-real-webkit-proof-of-the-route
  - VWE-07-founder-hand-over-note

estimate:
  tokens: 35000
  raw_tokens: 35000
  tasks: 3
  confidence: low

must_haves:
  truths:
    - "In desktop Safari on a Mac (mouse or trackpad), pressing any print button (Print Template, Print Order Form, RAILS' View Full Sized Print, Print Overview on an imported board file) opens a new tab holding the PDF; the shaper prints it from Safari's own PDF viewer (File > Print or Cmd-P). No hidden print frame is created and no print preview of a grey box and a blank page appears."
    - "In Chrome, Firefox and Edge on a computer, pressing a print button still loads the PDF into the invisible frame and the browser's print window opens, exactly as before."
    - "On an iPhone or iPad (a finger) the PDF still opens in a new tab, and on Android it still downloads."
    - "If desktop Safari blocks the new tab (pop-up blocker) or the shaper closed it, the PDF downloads instead, so a shaper never ends up with nothing."
    - "isDesktopSafari tells a Mac Safari user-agent from Chrome, Firefox, Edge, Opera, the iPhone's and the iPad's, Android's and Linux WebKit browsers' — proven on real user-agent strings."
    - "A real desktop WebKit (Playwright's Desktop Safari profile, a fine pointer) pressing TEMPLATE's Print opens a popup that holds a blob PDF and leaves no iframe[data-print-pdf] on the page — or, if that proof cannot be made reliable, the plan's summary says so and no flaky test is kept."
  artifacts:
    - path: components/template/print-pdf.ts
      provides: "isDesktopSafari(userAgent) exported pure helper; printsInTab() true for a finger OR desktop Safari; header comment describing four paths"
      contains: "export function isDesktopSafari"
    - path: components/template/print-pdf.test.ts
      provides: "vitest cases: real user-agent strings for isDesktopSafari; openPrintTab and printPdf path selection with window/navigator/document stubbed"
    - path: playwright.config.ts
      provides: "a desktop-safari project (devices Desktop Safari) that runs only the desktop-safari-print spec"
    - path: e2e/desktop-safari-print.spec.ts
      provides: "real-WebKit proof on TEMPLATE's Print button: popup with a blob PDF, no print frame"
    - path: "/Users/kontoes/Library/Application Support/Claude/side-session-notes/local_03ca4def-ceb4-4e87-a7fc-e19444fa0abf/safari-print.md"
      provides: "plain-English hand-over note for the founder: cause, fix, how to confirm in his Safari, what the pop-up message means"
  key_links:
    - from: components/template/print-pdf.ts openPrintTab and printPdf
      to: components/template/print-pdf.ts printsInTab
      via: "both read the same printsInTab(), so the tab opened inside the click is the tab printPdf fills; no caller changes"
    - from: components/template/print-pdf.ts printsInTab
      to: components/template/print-pdf.ts isDesktopSafari
      via: "printsInTab() is the coarse-pointer test OR isDesktopSafari(navigator.userAgent)"
    - from: e2e/desktop-safari-print.spec.ts
      to: playwright.config.ts desktop-safari project
      via: "the spec skips on every project whose name is not desktop-safari"
---

<objective>
The founder pressed print on TEMPLATE in desktop Safari. Safari said "This webpage is trying to print", then showed a
macOS print preview of "Page 1 of 2": a solid grey box and a blank page. Chrome, Firefox and the Home Screen app print
fine. Cause: `printPdf()` in `components/template/print-pdf.ts`, on a mouse or trackpad, loads the PDF into an invisible
frame and asks that frame to print itself, and desktop Safari cannot print a PDF from inside a frame. The file's own
header already says Safari cannot print a PDF from inside a page; the iPhone path opens a new tab for that reason.

Fix: desktop Safari takes the same new-tab path a finger on an iPhone or iPad takes. `openPrintTab()` (already called
inside the click by every print button) opens the empty tab when the browser is desktop Safari, `printPdf()` fills it with
the PDF, and the shaper prints from Safari's own PDF viewer (File > Print, or Cmd-P). If the tab is blocked or closed the
PDF downloads. Chrome, Firefox and Edge keep the frame; Android keeps its download; a finger keeps its tab.

Purpose: a Safari shaper can print a template, order form, full-sized rail or board-file overview at all.
Output: the fixed print path, tests for it (unit and real-WebKit), and a plain-English hand-over note.

Source coverage audit (quick task, no CONTEXT.md or RESEARCH.md): GOAL "desktop Safari prints the PDF through a tab, not a
hidden frame" is Task 1; requirements VWE-01..07 each name the task that delivers them below; nothing deferred, nothing
dropped. No locked decisions exist for this task (no `D-NN`); the choices below are Claude's discretion and are written into
the task actions.
</objective>

<execution_context>
@$HOME/.claude/gsd-core/workflows/execute-plan.md
@$HOME/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@components/template/print-pdf.ts
@components/print-sheets/print-paths.test.ts
@e2e/summary-print-pdf.spec.ts
@e2e/rails-full-size-print.spec.ts
@playwright.config.ts

Work ONLY in the worktree `/Users/kontoes/Code/shaper/.claude/worktrees/safari-print` (branch `quick-safari-print`, from main
5b518e79). Never `cd`; use absolute paths, `git -C <worktree>` and `npm --prefix <worktree>`. Do not touch
`/Users/kontoes/Code/shaper` (the main checkout is on another branch with unrelated uncommitted files). Do not push.

Callers, none of which change: `openPrintTab()` is called inside the click by `components/template/export-preview-dialog.tsx`
(TEMPLATE's Print Template window: Overview Sheet, Full Sized Template, Paper Saver), `components/summary/order-form-pages.tsx`
(Print Order Form), `components/rails/view-full-sized-dialog.tsx` (RAILS Print) and `components/setup/brd-fit-dialog.tsx`
(Print Overview). The builders (`build-template-pdf.ts`, `build-overview-pdf.ts`, `build-strip-pdf.ts`,
`build-brd-overview-pdf.ts`, `print-order-form.ts`, `print-rail-full-size.ts`) already pass that tab to `printPdf(doc, fileName, tab)`.
Their comments say "a tab for a finger"; leave those comments alone (the authoritative description is `print-pdf.ts`'s header)
and list it as a follow-up in the SUMMARY.

Facts verified while planning: Playwright 1.63 ships `devices["Desktop Safari"]` (real WebKit engine, user agent
`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6 Safari/605.1.15`,
`hasTouch: false`, so its pointer is fine, not coarse). The WebKit browser is already installed (`~/Library/Caches/ms-playwright/webkit-2359`);
do not download anything. The existing iPhone project already proves WebKit popups with blob PDFs
(`e2e/summary-print-pdf.spec.ts` "Print Order Form goes down this device's own path"). The worktree has NO `node_modules`.
vitest runs `lib/**/*.test.ts` and `components/**/*.test.ts` in a node environment (no `window`, `document`; Node 24 has a
read-only-looking `navigator` that `vi.stubGlobal` can still replace).
</context>

<tasks>

<task type="tracer">
  <name>Task 1: Desktop Safari prints through a tab — the fix, proven end to end in real WebKit on TEMPLATE's Print button</name>
  <files>components/template/print-pdf.ts, playwright.config.ts, e2e/desktop-safari-print.spec.ts, CLAUDE.md</files>
  <read_first>
    - components/template/print-pdf.ts (the whole file: header comment, printsInTab, isAndroid, openPrintTab, printPdf)
    - e2e/long-sheet.spec.ts lines 95-130 (dialogOf, waitForReactOwned, openPrintTemplate: how a spec reaches TEMPLATE's Print Template window)
    - e2e/summary-print-pdf.spec.ts lines 33-48 and 145-176 (recordPrints, the iPhone popup-with-a-blob assertions to mirror)
    - e2e/helpers/sheet-pages.ts (`dismissChrome`)
    - playwright.config.ts (the three projects)
  </read_first>
  <action>
    Setup first, in this order, because the worktree has no node_modules. (1) Give the worktree a real, writable copy of the
    main checkout's modules with an APFS clone: `cp -Rc /Users/kontoes/Code/shaper/node_modules /Users/kontoes/Code/shaper/.claude/worktrees/safari-print/node_modules`.
    Never symlink it (Turbopack refuses a symlinked node_modules); it is git-ignored. (2) Generate Next's route types: `node
    /Users/kontoes/Code/shaper/.claude/worktrees/safari-print/node_modules/next/dist/bin/next typegen /Users/kontoes/Code/shaper/.claude/worktrees/safari-print`
    (writes only the ignored `.next/types`). Read the relevant guide under `node_modules/next/dist/docs/` only if something
    Next-specific surprises you; this task touches no Next API.

    Then the fix in `components/template/print-pdf.ts`, in the Claude's-discretion shape below (no caller changes):
    - Add and export a pure helper `isDesktopSafari(userAgent: string): boolean`. It is true only when the string contains
      `Macintosh`, `Version/` and `Safari/`, and contains none of `Chrome`, `Chromium`, `CriOS`, `FxiOS`, `Edg`, `OPR`,
      `Android`. Requiring `Macintosh` is deliberate: desktop Safari exists only on macOS, so the Mac user-agent is the one
      thing that makes the name true, and it keeps Linux WebKit browsers (whose PDF handling is unknown) and an iPhone's or
      iPad's own user-agent (no `Macintosh`; a finger covers them through the pointer test) on their existing paths.
      iPadOS in desktop mode claims `Macintosh` and Safari, so it is covered by both tests; that is intended. Put a one-line
      doc comment saying exactly that. Do not use `navigator.userAgentData` (Safari does not ship it).
    - Change `printsInTab()` to return true when the pointer is coarse (the existing test, unchanged) OR
      `isDesktopSafari(navigator.userAgent)`. Keep the name, update its doc comment to "a finger, or desktop Safari".
      `openPrintTab()` keeps `if (!printsInTab() || isAndroid()) return null; return window.open("", "_blank");`
      and `printPdf()` keeps both branches as they are: the tab branch (tab null or closed means `doc.save(fileName)`, else
      `URL.createObjectURL(doc.output("blob"))`, `tab.location.href = url`, revoke after `TAB_URL_LIFETIME_MS`) and the frame
      branch with its `frame.contentWindow?.print()` call, untouched byte for byte (`components/print-sheets/print-paths.test.ts`
      pins that exact call and forbids a page-level print call).
    - Rewrite the header comment to describe four paths chosen by the device and browser in hand, never by the layout:
      a mouse or trackpad in Chrome, Firefox or Edge gets the invisible frame that prints itself; desktop Safari gets the PDF
      in a new tab because it cannot print a PDF from a frame (it showed "This webpage is trying to print", then a print preview
      of a grey box and a blank page, the founder, 2026-12-18) and the shaper prints from Safari's own viewer with File > Print or
      Cmd-P; a finger on an iPhone or iPad gets the tab as before (Share, then Print); Android downloads as before. Keep the
      sentences about opening the tab inside the click (`openPrintTab` before the PDF is built, `printPdf` fills it) and about the
      download fallback. Do not write the page-level print call's name with a trailing parenthesis anywhere in comments.
      Write the header in plain English a shaper-minded maintainer can read.

    Then the real-engine proof (tracer: click, tab, PDF, no frame):
    - `playwright.config.ts`: add a fourth project `{ name: "desktop-safari", testMatch: /desktop-safari-print\.spec\.ts/, use: { ...devices["Desktop Safari"] } }`
      after `desktop`. The `testMatch` keeps WebKit desktop from running the rest of the suite. Add a one-line comment saying why
      it exists (desktop Safari prints through a tab; this project is the only place the real WebKit desktop user-agent is
      driven). Touch nothing else in the file.
    - `e2e/desktop-safari-print.spec.ts` (new): header comment in plain words, then one test, skipped unless
      `testInfo.project.name === "desktop-safari"` (the repo's own idiom, since the other three projects also load every spec).
      The test: `dismissChrome(page)` from `./helpers/sheet-pages`; an init script that records every `Blob` handed to
      `URL.createObjectURL` into `window.__blobs` and counts calls to the page's own print into `window.__printCalls` (copy the
      shape of `recordPrints` in `e2e/summary-print-pdf.spec.ts`); `page.goto("/design/outline")`; assert the browser is what the
      test claims: `navigator.userAgent` matches `/Macintosh.*Version\/[\d.]+ Safari/` and
      `matchMedia("(pointer: coarse)").matches` is false (so the tab path is chosen by the Safari rule, not the finger rule);
      open the window like `openPrintTemplate` in `e2e/long-sheet.spec.ts` (the `Print Template` button, `.filter({ visible: true }).first()`,
      wait until React owns it by polling for an `__reactFiber` key, click, the `Print Template` dialog visible); then
      `const [tab] = await Promise.all([page.waitForEvent("popup"), dialog.getByRole("button", { name: "Print", exact: true }).click()])`;
      `expect.poll(() => tab.url(), { timeout: 60_000 })` matches `/^blob:/`; the recorded blobs include one with type
      `application/pdf` whose first five bytes read `%PDF-`; `page.locator("iframe[data-print-pdf]")` has count 0; the page's own
      print was called 0 times; close the tab; the dialog's Print button label is back to `Print` (it reads `Preparing…` while the
      PDF is built).
    - CLAUDE.md: change only the `npm run test:e2e` comment in the Commands block to say it also runs one desktop-Safari
      spec (project `desktop-safari`, real WebKit) for the print path. One line, plain English. If the real-WebKit proof is
      removed below, do not make this edit.

    Reliability rule (the founder's brief: skip rather than force it). Run the new spec with `--repeat-each=3`. If any run
    fails, diagnose once (is it the dev server compile time, a PDF the WebKit build navigates as a download so `tab.url()` never
    shows `blob:`, a hydration race on the Print Template button?) and fix the cause. If it is still not green three times in a
    row, remove the `desktop-safari` project, the new spec and the CLAUDE.md line, keep the `print-pdf.ts` fix, and record in the
    SUMMARY that the real-WebKit proof was dropped, why, and that the unit tests in Task 2 plus the founder's own Safari are the
    proof. Never leave an unreliable test in the tree.

    Commit when green (git -C the worktree, add only the files above): subject `fix(quick-261218-vwe): desktop Safari now prints a PDF in a new tab instead of a blank grey preview`,
    body in plain English (what the shaper sees, what changed, Chrome and the phones untouched), ending with the line
    `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
  </action>
  <verify>
    <automated>PW_PORT=3112 npm --prefix /Users/kontoes/Code/shaper/.claude/worktrees/safari-print run test:e2e -- --project=desktop-safari e2e/desktop-safari-print.spec.ts --repeat-each=3</automated>
  </verify>
  <done>
    Pressing Print on TEMPLATE under Playwright's real desktop WebKit (Safari user-agent, fine pointer) opens a popup whose address
    becomes a `blob:` PDF, creates no `iframe[data-print-pdf]`, and never calls the page's own print; it is green three runs in a
    row. `isDesktopSafari` is exported and `printsInTab()` uses it. The header comment describes four paths. The change is
    committed. (Or, if the real-WebKit proof could not be made reliable: the project, spec and CLAUDE.md line are absent, the fix
    is committed, and the reason is written down for the SUMMARY.) Port 3112 is free afterwards (the Playwright run owns and stops
    its own dev server; check `lsof -i :3112` first and pick another port if something answers).
  </done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: Prove which way each browser prints, and keep every other print path exactly as it was</name>
  <files>components/template/print-pdf.test.ts, components/print-sheets/print-paths.test.ts</files>
  <read_first>
    - components/template/print-pdf.ts (as changed by Task 1)
    - components/print-sheets/print-paths.test.ts (its header comment and the `print-pdf.ts calls print on its own frame's window` test)
    - components/template/build-template-pdf.test.ts (how a sibling test in this folder is written, its imports and vitest idiom)
  </read_first>
  <behavior>
    - isDesktopSafari is true for: Safari 17, 18 and 26 on a Mac (`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15`, the same with `Version/18.5`, `Version/26.0`), and Playwright's own `Version/26.6` string.
    - isDesktopSafari is false for: Chrome on a Mac (`... AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36`), Firefox on a Mac (`Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0`), Edge on a Mac (the Chrome string plus ` Edg/131.0.0.0`), Opera (plus ` OPR/115.0.0.0`), Chrome on Windows, iPhone Safari (`Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1`), iPad Safari in its phone-style string, Chrome on iOS (`... CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1`), Firefox on iOS (`... FxiOS/133.0 Mobile/15E148 Safari/605.1.15`), Android Chrome (`Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36`), a Linux WebKit browser (`Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15 Epiphany/605.1.15`), and an empty string.
    - openPrintTab: Chrome user-agent with a fine pointer returns null and never calls `window.open`; desktop Safari user-agent with a fine pointer calls `window.open("", "_blank")` once and returns what it returned; desktop Safari whose `window.open` returns null returns null; a coarse pointer on an iPhone user-agent opens a tab; a coarse pointer on an Android user-agent returns null without opening anything.
    - printPdf: with a Chrome user-agent and a fine pointer it sets the document's title (the file name without `.pdf`), appends one iframe carrying the `data-print-pdf` attribute whose `src` is the blob address, saves nothing and touches no tab; with desktop Safari and a live tab it sets `tab.location.href` to the blob address, creates no frame, saves nothing, and schedules the address's release 60,000 ms later (running the scheduled function calls `URL.revokeObjectURL` with that address); with desktop Safari and a null tab, or a tab whose `closed` is true, it calls `doc.save(fileName)` and creates no frame and no blob address; with a coarse pointer on Android and a null tab it saves (the download path unchanged); with a coarse pointer on an iPhone and a live tab it fills the tab.
  </behavior>
  <action>
    Create `components/template/print-pdf.test.ts` (vitest, node environment; the repo's vitest include already matches
    `components/**/*.test.ts`). Write the tests from the behavior list above, titles in plain English a shaper-minded
    reader could follow ("desktop Safari gets a tab, Chrome keeps the frame").

    How to run print-pdf.ts in a node environment, which has no `window`, `document` or browser: before each test, use
    `vi.stubGlobal` to install (a) `navigator` as an object holding only `userAgent` for the case at hand, (b) `window` as a
    plain object with `matchMedia` (returns `{ matches }` true only for the query `(pointer: coarse)` when the case is a finger),
    an `open` mock returning the case's tab (or null), and a `setTimeout` mock that records its callback and delay, (c) `document` with
    `querySelectorAll` returning an empty list, `createElement` returning a small fake frame object (`setAttribute`,
    `addEventListener` mocks, a `style` object, `src`, `tabIndex`, `title`) and a `body.appendChild` mock. Use
    `vi.spyOn(URL, "createObjectURL")` returning a fixed `blob:` address and `vi.spyOn(URL, "revokeObjectURL")`. Build the PDF
    stand-in as a plain object with `setDocumentProperties`, `output` (returns a tiny Blob) and `save` mocks, cast through
    `unknown` to the type-only `jsPDF` import (`import type jsPDF from "jspdf"`, erased at run time, so the PDF library is
    never loaded). Call `vi.unstubAllGlobals()` and `vi.restoreAllMocks()` after each test so no case leaks into the next.
    Quote each user-agent string as a named constant at the top of the file with a one-line label of which browser it is.

    Update only the comment at the top of `components/print-sheets/print-paths.test.ts`: its sentence listing the app's one
    print path ("an invisible frame that prints itself on a computer, a new tab on an iPhone, a download on Android") must name
    all four paths (the frame in Chrome, Firefox and Edge; a new tab in desktop Safari and on an iPhone or iPad; a download on
    Android). Change no assertion and no list in that file: `components/template/print-pdf.ts` stays its only allowed caller,
    and the frame-only call and the no-page-level-print checks must still pass.

    Then run the whole gate for the touched area, in this order, fixing any failure at its cause: the two vitest files, lint on
    the touched source and test files, a type check of the whole project (`node .../node_modules/typescript/bin/tsc --noEmit -p .../tsconfig.json`
    with the worktree's absolute paths; typegen was run in Task 1), and the existing print specs on the engines whose paths
    must not have moved: the desktop (Chromium frame path), iphone (tab path) and android (download path) projects on
    `e2e/summary-print-pdf.spec.ts` and `e2e/rails-full-size-print.spec.ts`. Those two run for a few minutes on a dev server;
    run them in the background if one call would pass ten minutes, and read the exit line of the run in its own call.

    Commit when green (git -C the worktree, add only the two test files): subject `test(quick-261218-vwe): prove desktop Safari gets a tab and every other browser keeps its own print path`,
    plain-English body, ending with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
  </action>
  <verify>
    <automated>npm --prefix /Users/kontoes/Code/shaper/.claude/worktrees/safari-print test -- components/template/print-pdf.test.ts components/print-sheets/print-paths.test.ts && npm --prefix /Users/kontoes/Code/shaper/.claude/worktrees/safari-print run lint -- components/template/print-pdf.ts components/template/print-pdf.test.ts components/print-sheets/print-paths.test.ts e2e/desktop-safari-print.spec.ts playwright.config.ts && node /Users/kontoes/Code/shaper/.claude/worktrees/safari-print/node_modules/typescript/bin/tsc --noEmit -p /Users/kontoes/Code/shaper/.claude/worktrees/safari-print/tsconfig.json && PW_PORT=3112 npm --prefix /Users/kontoes/Code/shaper/.claude/worktrees/safari-print run test:e2e -- --project=desktop --project=iphone --project=android e2e/summary-print-pdf.spec.ts e2e/rails-full-size-print.spec.ts</automated>
  </verify>
  <done>
    `print-pdf.test.ts` passes with every listed user-agent and path case; `print-paths.test.ts` is green with only its header
    comment changed; lint, the type check and the Chromium, iPhone and Android print specs are green (the frame path for Chrome,
    the tab path for iPhone and the download path for Android are unchanged). Both test files are committed.
  </done>
</task>

<task type="auto">
  <name>Task 3: Write the founder's plain-English hand-over note and close out the worktree</name>
  <files>/Users/kontoes/Library/Application Support/Claude/side-session-notes/local_03ca4def-ceb4-4e87-a7fc-e19444fa0abf/safari-print.md</files>
  <read_first>
    - components/template/print-pdf.ts (as committed; the note describes what it now does)
  </read_first>
  <action>
    Write the note with the Write tool to the absolute path in `<files>` (outside the repository: it is not committed and not
    part of the PR). Short, in plain English for a shaper who is not a developer: say what happens to the board and the screen,
    never which function runs. Sections, in this order:
    1. What was wrong: in desktop Safari the print button showed "This webpage is trying to print" and then a macOS preview of
       Page 1 of 2, a solid grey box and a blank page. Cause in one sentence: the app handed the PDF to a hidden window to print
       itself, and desktop Safari cannot print a PDF from inside a page. Chrome, Firefox and the Home Screen app were never affected.
    2. What changed: desktop Safari now opens the PDF in its own new tab, the way the iPhone already did, and the shaper prints
       from Safari's own PDF viewer. Chrome, Firefox, Edge, the iPhone and Android behave exactly as before. It covers every print
       button: Print Template (Overview Sheet, Full Sized Template, Paper Saver), Print Order Form, RAILS' View Full Sized Print
       and Print Overview on an opened board file.
    3. How to confirm it in his Safari once it is live: reload shaperassistant.com after the deploy (a hard reload, Cmd-Shift-R,
       in case Safari kept the old page), open TEMPLATE, press the print button in the viewer's toolbar (Print Template), press
       Print in the window. Expect a new tab holding the PDF (pages, not a grey box), then press Cmd-P (or File > Print) in that tab.
       Mention that the tab opens in front, and closing it returns to the board.
    4. If Safari shows a pop-up-blocked message: allow pop-ups for the site (Safari > Settings > Websites > Pop-up Windows >
       shaperassistant.com > Allow). Until then the PDF downloads instead, so nothing is lost; print the downloaded file from
       Preview.
    5. What was and was not checked: say honestly which of these happened — unit tests on real browser identity strings for
       Safari, Chrome, Firefox, Edge, iPhone and Android; the Chrome, iPhone and Android print tests still pass; and the
       real-WebKit test of the Print Template button (state "passed three times in a row" or "was dropped as unreliable, and why",
       taken from Task 1's outcome). State plainly that no agent can drive Safari's own print preview, so the final confirmation is
       the founder's own Cmd-P.
    6. Where the work sits: branch `quick-safari-print` in the worktree `/Users/kontoes/Code/shaper/.claude/worktrees/safari-print`,
       committed, not pushed, not deployed; it ships on his word.

    Then close out the repository side: confirm `git -C` the worktree shows a clean status (the `node_modules` clone and `.next` are
    git-ignored), list its commits since 5b518e79, and put in the SUMMARY the follow-ups: other builders' comments still say "a tab for a finger" (accurate
    enough, left on purpose), and the worktree's `node_modules` is an APFS clone that is removed with the worktree.
  </action>
  <verify>
    <automated>test -s "/Users/kontoes/Library/Application Support/Claude/side-session-notes/local_03ca4def-ceb4-4e87-a7fc-e19444fa0abf/safari-print.md" && grep -q "Cmd-P" "/Users/kontoes/Library/Application Support/Claude/side-session-notes/local_03ca4def-ceb4-4e87-a7fc-e19444fa0abf/safari-print.md" && grep -qi "pop-up" "/Users/kontoes/Library/Application Support/Claude/side-session-notes/local_03ca4def-ceb4-4e87-a7fc-e19444fa0abf/safari-print.md" && grep -q "quick-safari-print" "/Users/kontoes/Library/Application Support/Claude/side-session-notes/local_03ca4def-ceb4-4e87-a7fc-e19444fa0abf/safari-print.md" && test -z "$(git -C /Users/kontoes/Code/shaper/.claude/worktrees/safari-print status --short)" && git -C /Users/kontoes/Code/shaper/.claude/worktrees/safari-print log --oneline 5b518e79..HEAD</automated>
  </verify>
  <done>
    The note exists at the given path, is in plain English, names the cause, the fix, the confirm steps (reload, TEMPLATE, print
    button, new tab, Cmd-P) and the pop-up-blocked advice, and states honestly what was tested. The worktree has no uncommitted
    changes and nothing was pushed.
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| browser user-agent string -> print route | A client-supplied string chooses between a hidden frame and a new tab; it never reaches a server or a database |
| app origin -> opened tab | `window.open("", "_blank")` returns a same-origin blank tab the app then points at a `blob:` address of its own PDF |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-vwe-01 | Spoofing | `isDesktopSafari(navigator.userAgent)` | low | accept | A forged user-agent only changes which of two print routes the forger's own browser takes; nothing is authorised or stored on it, and a mistaken route still ends in a tab or a download, never nothing |
| T-vwe-02 | Information Disclosure | opened tab and `blob:` address | low | mitigate | The tab is opened by the app itself and holds only the shaper's own PDF; the address is released after `TAB_URL_LIFETIME_MS` (60 s) as on the iPhone path today, and the unit test pins that release |
| T-vwe-03 | Denial of Service | pop-up blocked or tab closed before the PDF is ready | low | mitigate | `printPdf` falls back to `doc.save(fileName)` when the tab is null or closed; covered by a unit test for both cases |
</threat_model>

<verification>
- `npm --prefix /Users/kontoes/Code/shaper/.claude/worktrees/safari-print test -- components/template/print-pdf.test.ts components/print-sheets/print-paths.test.ts` passes.
- `PW_PORT=3112 npm --prefix /Users/kontoes/Code/shaper/.claude/worktrees/safari-print run test:e2e -- --project=desktop-safari e2e/desktop-safari-print.spec.ts --repeat-each=3` passes (or the spec is documented as dropped).
- The desktop, iphone and android runs of `e2e/summary-print-pdf.spec.ts` and `e2e/rails-full-size-print.spec.ts` pass.
- Lint and a whole-project `tsc --noEmit` pass; `git -C` the worktree is clean; nothing pushed.
</verification>

<success_criteria>
A shaper in desktop Safari presses any print button and gets the PDF in a new tab to print from Safari's own viewer, with a
download if the tab is blocked; Chrome, Firefox, Edge, iPhone, iPad and Android print exactly as they did; the route is covered by
unit tests on real user-agent strings and, if reliable, by a real-WebKit browser test; the founder has a plain-English note saying
how to confirm it in his own Safari.
</success_criteria>

<output>
Create `.planning/quick/261218-vwe-desktop-safari-prints-pdf-through-a-tab-/261218-vwe-SUMMARY.md` when done
</output>
