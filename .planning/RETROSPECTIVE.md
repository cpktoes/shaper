# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

## Milestone: v1.2 — Rails Finished, Phone Ready

**Shipped:** 2026-09-12
**Phases:** 3 (8–10) | **Plans:** 29 | **Sessions:** ~12 across 2026-09-06 → 2026-09-12

### What Was Built
- The RAILS screen's missing third tab — INSTRUCTIONS with a named live example rail, Flat/Domed, View Full Sized at 1:1, a plan/side reference — and the sheet folded into the printed order form with byte-identical PDFs when unticked.
- One shared DesignScreenShell that stacks all five design screens on a phone, thumb-sized controls under a separate pointer switch, drag under a finger with measured hit zones, and Playwright proof on iPhone/Android/desktop.
- Everything around the design screens on a phone: dialogs, account controls and the home screen sized for a thumb; a floored board-card picture; sideways treated as a normal browser; the drawing column scrolling on a short screen — all walked on a real iPhone.

### What Worked
- **Real phones in the founder's hand found every defect that mattered** (the 844px sideways width, the zero-height cards, the unscrollable drawing column) — none of which an emulator could see.
- **Code review between the last code wave and the human checkpoint**, with fixes dispatched from exact per-finding designs, closed 1 critical + 6 warnings across three rounds in the same session they were found.
- **Compiled-CSS contract tests** proved what Playwright cannot emulate (iOS-only gating, `!important` cascade wins, the layout switch's boundary).
- **The post-merge full Playwright run on main** was, again, where the only cross-plan defects appeared; per-plan self-checks never caught one.

### What Was Inefficient
- A fix shipped on an emulator's number (750px sideways) and was reverted six hours later on the founder's verdict — a real-device check before the fix would have saved a wave.
- Two executors started background test runs and returned to "wait", despite explicit instructions; one orphaned run had to be killed to stop it flaking its sibling.
- A machine load spike (desktop apps, load 250–500) turned a six-minute suite into 1.7 hours and produced false failures that had to be re-proven individually.
- A same-wave gate dependency (the RAILS fix keyed on a variant the sibling plan was removing) reached code review before it was caught.
- The avatar's five-tap sweep question was mis-specified — a 2mm ring against an 8mm fingertip — and could not answer itself.

### Patterns Established
- Width picks the layout (820px), pointer picks control size, height (500px) picks whether a short screen scrolls and where the FINS key sits — three switches, never conflated, now written in CLAUDE.md.
- Every executor prompt carries `PW_PORT`, `IS_WEBPACK_TEST=1` for worktrees, the no-`--update-snapshots` rule, the no-`git stash` rule, and the "never wait on a background job" rule.
- A human checkpoint parks as `.continue-here.md`; the sweep sheet records every answer verbatim and marks unwalked cells explicitly; requirement rows carry any founder exception in the same commit that marks them complete.
- Sweep questions must be behaviours a thumb can resolve, with a distance the hardware can distinguish.

### Key Lessons
1. When a real phone contradicts a plan, re-derive which symptom belongs to which mechanism before changing the mechanism — two of three "layout switch" symptoms were separate bugs.
2. A plan in the same wave as a variant change must not gate its fix on that variant; serialise, or gate on the axis that survives.
3. Test failures during a load spike are not evidence: check whether the change can reach the failing screen, whether the failure is an assertion or a timeout, and whether the spec passes alone when load is sane.
4. A latent desktop-only bug (no overflow on the drawing column) surfaces the day a short screen enters the desktop layout — audit the desktop shell for height assumptions when phones can land in it.

### Cost Observations
- Model mix: planning on opus; execution, review and verification on sonnet; plan-checking and integration-checking on haiku.
- Sessions: ~12.
- Notable: the phase-10 gap rounds cost roughly as much as the phase's first pass; most of that was the machine, not the model — one 1.7-hour suite run and ~40 minutes of waiting on an overloaded desktop.

---

## Milestone: v1.3 — Rocker from Real Blanks

**Shipped:** 2026-09-26
**Phases:** 1 (11) | **Plans:** 13 | **Sessions:** ~3 across 2026-09-25 → 2026-09-26

### What Was Built
- The blank maths first — PCHIP with SciPy parity, a catalogue reader that never stores 0, levelling to exactly 0, the board on the blank, a fit check at every point, a foil scaled to the centre thickness with eased tips — with four named tests green before any UI.
- 162 real blanks seeded from three vendor CSVs behind a read that cannot break the page, and the ROCKER screen rebuilt around picking a blank and sliding the board along it, with every blank that won't fit named with why.
- Fit & Tip Defaults on the account; saved boards at version 4 with the blank travelling with the board; presets in provisional real blanks; production migrated and seeded before the deploy and checked live.

### What Worked
- **Opus executors in worktrees were fast and clean:** 12 code plans in 6 waves, every one inside its file list, 5–43 minutes each; the post-merge full Playwright run on main was again the real gate.
- **Founder rulings written back as decisions before planning** (D-17–D-20) meant no downstream agent had to guess at the foil, the tip ease, the ratio or the seed's tooling.
- **Code review before the human checkpoint caught a production-order bug** (CR-01) that would have broken every Imperial/Metric and print save on deploy — and the fix was a rule, not code.
- **A read-only proof around the production migration** turned drizzle's silent "applied successfully" into numbers: 6 migrations, 0 → 162 rows, before and after the seed.
- **The whole DONE WHEN walked first in UAT**, then the verifier's piece-checks; the founder's two "pass, but…" remarks became todos, not gaps.

### What Was Inefficient
- A hydration race in a new phone test surfaced only on main's Turbopack server, one wave after the test was written.
- The api-coverage gate blocked UAT on the words "Store API" in a plan; a one-line declaration cleared it, after a 200-character limit tripped once.
- Phones over Wi-Fi hit the dev server's cross-origin default on the first UAT attempt; ten minutes to diagnose from the server log, one config line to fix.
- The completion helper called the verification stale the moment the production step's summary landed; an addendum to the report was needed before the phase could close.

### Patterns Established
- Expand-first migrations: additive changes reach production before the deploy; removals after (CLAUDE.md Database, amended 2026-09-26).
- The production step runs in the founder's own terminal with proof before and after the seed; the assistant merges, pushes and watches the deploy for a marker the old build never served.
- Human UAT items come from the verifier's frontmatter with the phase's own DONE WHEN on top; ideas raised mid-UAT go to `## Deferred Follow-Ups` and then to todos.
- Never name a `.env*` path in a shell command; never wait on a prompt the assistant cannot answer — say what to press.

### Key Lessons
1. Check what the ORM sends on insert before choosing a migration order — "code first, then migrate" was wrong for every nullable column added to a table the live code already writes.
2. A keyword gate that can block a workflow needs its escape hatch known in advance (the COVERAGE.md declaration), or it costs the founder's time mid-UAT.
3. The verifier's human items are piece-checks; the whole flow, walked by the shaper it was built for, belongs at the top of the UAT.
4. A spec-locked, one-phase milestone still wants a requirements archive — write it from the spec's numbered list at close so the next audit has a matrix to read.

### Cost Observations
- Model mix: planning and execution on opus; verification, plan-checking and the fixer on sonnet; UI checker on haiku.
- Sessions: ~3 (one long session, compacted twice).
- Notable: 13 plans planned, executed, reviewed, verified, walked and shipped to production in about 36 hours of wall clock; the two production commands took under ten minutes with the founder present.

---

## Milestone: v1.4 — Foil the Way a Shaper Cuts It

**Shipped:** 2026-09-27
**Phases:** 1 (12) | **Plans:** 10 | **Sessions:** ~2 across 2026-09-26 → 2026-09-27

### What Was Built
- Phase 11's foil pinned in a golden fixture generated from tag `v1.3`, then replaced by the planer's cut — a constant deck skin, the bottom planed parallel to the blank's down to the centre thickness, the tips thinned last inside 12" with the deck or the bottom pinned — with six named geometry tests green on every seeded blank before any screen moved.
- The ROCKER screen's Deck Skin slider, OFF BOTTOM column and planer-pass count, Tip Style and Fine-tune off pills, and the DATASHEET's FOAM OFF Deck and Bottom rows; Fit & Tip Defaults grown to seven with Planer Max Depth in place of Extra Center Thickness; the fit check refusing a board under 1/8" or without a pass under its centre.
- Saved boards at version 5 with the cut on the blank, every Phase 11 board reopening with its five station numbers kept; production migrated before the merge and the live site walked the same night.

### What Worked
- **A golden from the last release tag before touching the maths:** the fixture made "nothing a shaper cut to may move" a named test over 39 boards rather than a promise, and the same read-only script proved it on production (10 of 10 open, 1 of 1 kept).
- **Expand-and-contract applied to types, not just columns:** optional cut fields with one fallback in 12-01, every caller migrated across three plans, then the fields made required and the fallback deleted in 12-09 — the compiler closed the loop.
- **Research measured before the founder ruled:** the 65% of Phase 11 boards that would open flagged, the 9–31% of blank × tip combinations where the tip is thicker than the parallel cut, the 1-in-1,953 one-pass failures — so D-14, D-15 and D-16 were rulings on counted numbers, not guesses.
- **The v1.3 shape ran again without friction:** discuss → plan → five waves → code review → verify → UAT with the DONE WHEN first → production migrated before the merge, in about 21 hours of wall clock.
- **The code review's two warnings were real:** a dead-end flag (WR-01) and copy that stopped being true once a Deck tweak was set (WR-02), both fixed before the founder saw the screen; the three notes it did not fix became founder questions rather than silent skips.

### What Was Inefficient
- 12-02's imperial read-back tripped over a pre-existing parser bug (a bare 11/16" read an inch high); the plan worked around it inside a test and the fix waited for a quick task the next morning — the sweep should have failed loudly and filed the bug in the same commit.
- 12-08 found a stall the earlier waves had introduced (a 12" fine-tune pushed past the Deck Skin froze the ROCKER page); its own test was steered around it and the fix landed as a separate orchestrator commit in the same wave (d1d96fc).
- One Android browser-test flake (Clerk's boot traffic inside a "no request" window) cost a full-suite run before the timing fix (df0fa10).
- `summary-extract` again returned each summary's first DEVIATION line as its one-liner and counted 0 tasks, so the MILESTONES entry, the task count and the archive header were written by hand.

### Patterns Established
- Replacing a calculator: pin the old numbers from the last release tag first, keep the old maths only inside the carry-over reader, and decide the carry-over by the saved value's shape, never its version stamp.
- A retired column stays declared until its own DROP after the deploy (D-19) — a DROP never rides in the same migrate run as an additive change.
- Review findings the orchestrator rules out are written into the UAT as founder questions, so the close can name them instead of losing them.

### Key Lessons
1. When a phase changes numbers a shaper already cut to, the carry-over is a requirement with its own named test, and the read-only proof script runs on production too.
2. A per-board setting a saved board should remember (Tip Style) needs its ROCKER control even when the founder first asked for an account default only — ask "should a saved board remember this?" at discussion, before planning.
3. A workaround inside a test is a bug report in disguise — file the todo in the same commit, not the next morning.

### Cost Observations
- Model mix: the quality profile, as in v1.3 — planning and execution on opus; verification, review and the fixer on sonnet; the UI checker on haiku.
- Sessions: ~2 (one long session compacted, then the founder's production and UAT session).
- Notable: opened the afternoon v1.3 shipped and closed the next morning — about 21 hours from the first commit to the last, with production migrated, deployed and walked inside that window.

---

## Milestone: v1.5 — Ready for the Shapers

**Shipped:** 2026-11-14
**Phases:** 6 (13–18) | **Plans:** 82 in Phases 14–18, plus Phase 13's thirteen items and about 85 quick tasks | **Sessions:** many, across 2026-09-27 → 2026-11-14

### What Was Built
- Phase 13: the app made safe, tidy and ready to listen for the founder's showing to a room of shapers on 2026-10-10 — the security patch, his open decisions, the order form's PLANING table, a contact page and domain email, account deletion, a privacy page, a friendly error screen, the phone's chrome minimised.
- Phases 14–18: curves and tips that flow like a real board; the Board Rack; the 3D board and its CNC files; BOTTOM, where contours are mapped, measured and printed; a GUIDE card for every control on five pages.
- Between and after the phases, as quick tasks with the founder's look between: Rails v2, wings, the blank picker with a fourth maker and custom rocker, board files both ways, the AkuShaper / Shape3D `.brd` export, and in the last two days opening a `.brd` as a board (outline, rocker, thickness, bottom, wings, rails, fins), the tail rail's new default and boards from 4'0" to 12'0".

### What Worked
- **One change per task, a look between.** The `.brd` import grew from "let's try importing one" to a seven-part fit in two days because each step was small, pictured and tried on a preview server before the next was planned.
- **Measure first, in scratch, before designing.** Every planner reproduced the problem and tabled the numbers before proposing a fix; two plans changed shape because of what the measuring found (fins must be fitted before the bottom; the bottom-tables overflow printed over the footer rather than off the page).
- **A record from the live commit before a calculator moves, and the old rule kept by name.** Phase 14's pin, the litres pins and the tail-rail default all let later changes prove "nothing else moved" to the last digit without re-recording anything.
- **The code review earned its place at the gate.** It found the home page loading the board-file fitting code for every visitor and a public address reading the database on every request — neither visible to any test.
- **Sketches before screens.** The rack, wings, the blank picker, custom rocker, BOTTOM and the GUIDE were each decided on a throwaway sketch the founder tried on his phone, so the built screen was rarely argued with.

### What Was Inefficient
- The go-live gate's long browser suite was started before the code review came back; the review's fixes forced a restart from the top. Review first, then the suite.
- Timing assertions and five-second limits on slow geometry tests failed on a busy machine at nearly every gate until they were removed or lengthened; a stopwatch does not belong in a unit test.
- Two browser tests had failed under one build tool for weeks ("known, not ours") because earlier gates ran under the other. A known failure carried from gate to gate is a defect in the test; fix it the first time.
- A planner's PDF comparison script compared nothing and reported "identical"; an executor caught it. A comparison has to be seen to fail before its "same" is trusted.
- I told the founder a file format "had no room" for a quad's fins from what a program showed for files I had altered; his own screenshot showed otherwise. What a format cannot hold is only known from a file the program itself saved.
- Phases 13 and 14 sat open on the books for six weeks after their work was live, and the roadmap and the project log disagreed about Phase 14 the whole time.

### Patterns Established
- A brief written first (the founder's words locked, what to measure, the house rules), a planner that measures in scratch, an executor in the same checkout, and the orchestrator checking types, tests and every picture before logging the task.
- A preview server started with the browser suite's own stand-in settings, so executors' specs reuse the server the founder is trying the feature on.
- Rulings that arrive mid-build go to the running executor as a message, as one extra commit, rather than waiting for a new task.
- The go-live gate as one detached script that writes each step's exit line to a status file; nothing is pushed in the same call that reads a log.
- Open items at a close are filed as dated to-dos with the measured facts in them, not left in a summary.

### Key Lessons
1. A founder's "as the new default" needs the question "for boards already saved, too?" answered with numbers before it is built — the tail rail's default moved one preset card by a tenth of a litre and 18 of 102 test boards by more.
2. Whatever every visitor downloads is part of the home page; a feature most never use loads when it is asked for, and a test watches for it.
3. A lock a program puts on its own unpaid saves is not ours to work around, however useful the file inside would be; ask for a real file instead.
4. Close a phase when its work is live. A phase left open for a rehearsal that has passed is a record nobody trusts.

### Cost Observations
- Model mix: planners and the gate's code review on opus; executors, the fixer and most verification on sonnet; the orchestrator reading every picture itself.
- Notable: the last two days ran twelve quick tasks, a full go-live gate with a review, and three closes (the work, two phases, the milestone) in one long session.

---

## Milestone: v1.6 — Premium: Your Brand and Pro Files

**Shipped:** 2026-12-15
**Phases:** 4 (19–22) | **Plans:** 32 (110 tasks), plus 37 quick tasks (one parked) and 18 fast tasks | **Sessions:** many, across 2026-11-15 → 2026-12-15

### What Was Built
- Phase 19: a Pro shaper's own logo, name, phone and address on the order form, in a layout chosen by the logo's shape, and their logo on the 3D shaping bay's four walls; a free shaper's sheet and room unchanged.
- Phase 20: the Full Sized Template as one long sheet for a 24" roll, Export STEP File and Export 3D .dxf File, all three Pro.
- Phase 21, added at the founder's choice: the Community Board Shop — public boards, stars, the twenty best on the home page, `/shop`, a preview with Open as a Copy, Report and Hide, and a display name for every signed-in shaper — then thirteen quick tasks from his live walk.
- Phase 22, added at his word before billing: the blank catalogue read from the makers' own Shape3D files, 142 of the 230 blanks, with Arctic's plug rockers in a chooser.
- In the three weeks before the milestone opened and around it: every slider speaking its name, the `.brd` import's bottom and nose-concave fits, a centre-to-nose rail blend, the order form as a PDF, the Board Rack's row rule, the app and tab icons, and the account panel following the theme.

### What Worked
- **A tracer plan first in every phase.** 19-01, 20-01, 21-01 and 22-01 each carried one thin slice end to end — a logo on the printed form, one STEP file, one shelf of cards, one maker's curves — so the founder judged a real thing on the first day and the later plans only widened it.
- **A Pro stand-in the tests can play and a production build cannot.** Premium was tested everywhere without a real paid account, and a production-build test proves the stand-in is dead there.
- **The founder's looks became numbered rulings.** What he said at each checkpoint went into CONTEXT as a new D-ID (D-26–D-28 on Phase 19, D-25–D-28 on Phase 20, D-30–D-40 on Phase 21, D-22–D-28 on Phase 22), and two of them became whole new plans (21-10, the logo in the Shop; 21-11, display names) without reopening the phase.
- **Every production step proven by reading it back.** Each migration was followed by the column check and the count of recorded migrations, and Phase 22's seed by its own `--check`; that is how the hidden database string below was caught rather than shipped past.
- **His own CAD program as the last check on files.** Fusion 360 on his machine found what no test could: the 3D `.dxf`'s mesh that Fusion does not import, and a channelled board's STEP volume read wrong — the second fixed the same day.

### What Was Inefficient
- **Fable paused twice** (2026-12-09 to 12-11, and again from 2026-12-15 to 12-18). Planning and review moved to Opus mid-phase, and the milestone's next step waits on its return.
- **Vercel began hiding the production database string** (2026-12-14). `npm run db:migrate:prod` then pulled the word `[SENSITIVE]` and quietly connected to nothing while printing success. The founder's first run of migration 0019 did nothing, and only its read-back showed it. The fix — a connection file he writes by hand, used for one command, deleted after — works, but the file must never linger, because a local production build reads it.
- **Clerk's development sign-in sits behind a human check.** No throwaway account can sign in for a test, so the Shop's four database behaviours (the order, a copy's count, Hide blanking a copy, a clashing display name) waited for the founder's own live walk with a second account.
- **The full browser suite runs about two and a half hours** (2.4 h to 2.8 h at each go-live) and still meets load flakes that pass alone; an iPhone `.brd` preview stall under one build tool was found to predate Phase 22 and is now a to-do rather than a mystery carried from gate to gate.
- **Phase 21 grew from nine plans to eleven during execution**, and the Shop needed thirteen quick tasks after its go-live. The preview's look in particular was settled on the live site, not in the sketch.

### Patterns Established
- Pro decided by one pure check on the server for every write, from a mark in the session token; the browser is only told the answer.
- A feature that cannot yet be locked on the server is locked on the page and recorded as a to-do with the date it must move (the Pro files before paid tiers).
- Private inputs (the makers' files) produce one committed, figures-only generated file and a review report; the inputs stay git-ignored and are never staged.
- Production reached through a short-lived file the founder writes, named for the one command that needs it, every command followed by its read-back.
- Scoped gates per wave (unit tests, the touched browser specs, the production-build specs) and the full browser suite once per phase before the push.

### Key Lessons
1. A tool's success line is not proof. Drizzle printed success while connected to nothing; only the read-back showed it.
2. Ask what "premium" must not do as well as what it does: "a free page never receives a way to make the file" could not be true while the files are made in the browser, and saying so at review time (D-26) put the real fix on the to-do list instead of in a false claim.
3. A public feature needs its names settled before launch. Anonymous boards were reversed within two days of the Shop's build ("Let's not allow anonymous actually.") and needed a mandatory display name, a unique index and a later spacing fix.
4. When the inputs are someone else's property, decide on day one what leaves the machine (D-01, D-02) and test that nothing else does.

### Cost Observations
- Model mix: Fable for Phase 21's planning and the code reviews while it was available; Opus for UI, print, 3D and geometry executors and for everything during the pauses; Sonnet for mechanical plans, checking and verification.
- Notable: four phases in nine days of phase work (2026-12-07 → 2026-12-15), each with its own go-live and the founder's own production steps.

---

## Milestone: v1.7 — Photo Tracing

**Shipped:** 2026-12-20
**Phases:** 1 (23) | **Plans:** 6 (18 tasks), plus 8 quick tasks and 1 fast task between v1.6's close and this one | **Sessions:** a handful, across 2026-12-18 → 2026-12-20

### What Was Built
- Phase 23: a Camera button on TEMPLATE; a full-screen Pick the Tips view with zoom, a level line through each tip and a ×6 loupe; the photo fitted behind the outline with its tips on the design's tips, under WINGS too, lined up through every view change; See-through, Crop to This Board, a chip, and Slate showing the photo as it is — the photo never leaving the device.
- After the founder's look on the live site: the arrow keys move the last tip touched, a Crop Width slider for a busy product shot, a quarter-bigger loupe and the arrow-keys tip ringed (quicks 261220-j91, 261220-k0m).
- Alongside on `main`: Millennium Foam's own Shape3D files for 58 of its 61 blanks, Arctic's default rockers, and Safari on a Mac printing every PDF through its own tab.

### What Worked
- **A sketch settled before the phase opened.** Sketch 028 put three variants in front of the founder the day he asked; he picked C with A's pick view and ruled on the level line, Slate and the tail wording before a plan was written, so CONTEXT carried 22 rulings and the phase ran in about a day of execution.
- **Privacy written as a test, not a promise.** A walk over the source fails, naming the file, if the photo can reach a save, a board file, the Shop, an export, a printout or the server; a browser test records every request body. The code review still found one leak no walk could see — a browser Print of TEMPLATE — and it was fixed before the look.
- **Rulings asked as a numbered list at the look.** Thirteen numbered questions came back as thirteen one-word answers and one real change (the crop never fading the board's rails), which was built, tested and re-pictured the same day.
- **Small quick tasks after go-live, each with his look between.** The arrow keys, then Crop Width and the loupe, each live within hours, and his "works great" closed the milestone.

### What Was Inefficient
- **Another session moved `main` twice while photo tracing waited to ship** — the Millennium blanks, then three Safari print fixes. Each needed a merge, and the second was only caught by a fetch just before the push.
- **The overnight full suite still carries known failures** (80 of 2,814: the iPhone `.brd` preview stall under one build tool, two slow or cold iPhone tests, load flakes), so every go-live re-explains the same list before it can trust the rest.
- **A crop band worked out from the template's width was planned and then set aside** at the look ("the photo could be of anything"); the slider he wanted was simpler than the rule.
- **The production-build browser tests could not run in a fresh worktree** until the main checkout's Vercel link was copied in and the development settings pulled; 23-05 left them unrun and the go-live gate ran them.

### Patterns Established
- A user's own file that the app only looks at is held outside the board's data, dropped with the board, and fenced by a source walk plus a browser request check.
- A slider the shaper sets beats a band the app works out when the input could be anything.
- Ship a branch on its own and merge whatever went live on `main` meanwhile — always fetch just before the push.
- Run the production-build browser tests in a worktree by copying the main checkout's `.vercel/project.json` and pulling the development settings, never production's.

### Key Lessons
1. In WebKit, a visible element's `boundingBox()` can come back null for about 200 ms after `setViewportSize`; poll it rather than read it once.
2. Always `git fetch` and merge just before a push: another session pushed Safari print fixes to `main` while this branch was mid-task.
3. WebKit's `blob.arrayBuffer()` in the photo test helper throws NotReadableError only against the founder's Turbopack dev server; run the photo specs against the suite's own server or a production build.
4. Ask what the shaper is looking at before deciding what a fade may touch: a crop that softened the board's own rails was doing see-through's job.

### Cost Observations
- Model mix: the balanced profile — Opus executors for the UI, geometry and pick-view plans, Sonnet for mechanical spec updates, checking and verification.
- Notable: one phase from the to-do to live in three days (2026-12-18 → 2026-12-20), and two follow-up quick tasks live the same evening.

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Sessions | Phases | Key Change |
|-----------|----------|--------|------------|
| v1.0 | — | 4 (1–4) | Prototype ported into a real app; geometry math isolated in `lib/geometry/` with golden fixtures |
| v1.1 | — | 3 (5–7) | Units as display-only preference; byte-identical PDF proofs; milestone audit before close |
| v1.2 | ~12 | 3 (8–10) | Real-device sweeps as the only proof for phone work; code review between last code wave and human checkpoint; Playwright projects + desktop baselines |
| v1.3 | ~3 | 1 (11) | Opus executors in worktrees; founder rulings as D-NN before planning; expand-first migrations; the production step run with the founder present; the DONE WHEN walked first in UAT |
| v1.4 | ~2 | 1 (12) | A golden from the last release tag before replacing a calculator; expand-and-contract on types; research counted the carry-over before the founder ruled; review notes ruled out become founder questions in the UAT |
| v1.5 | many | 6 (13–18) | One change per quick task with the founder's look between; planners that measure in scratch first; a preview server on the suite's own settings; the go-live gate as one script with a code review of the whole branch; old rules kept by name instead of re-recording pins |
| v1.6 | many | 4 (19–22) | A Pro mark checked on the server and a dev-only stand-in to test it; a tracer plan first in every phase; the founder's looks recorded as new D-IDs and new plans mid-phase; scoped gates per wave and one full suite per phase; production reached through a file the founder writes, every step read back |
| v1.7 | a handful | 1 (23) | A sketch settled before the phase opened; privacy fenced by a source walk and a request check; the founder's look asked as numbered rulings; fetch-and-merge before every push while other sessions move `main` |

### Cumulative Quality

| Milestone | Tests | Coverage | Zero-Dep Additions |
|-----------|-------|----------|-------------------|
| v1.0 | ~1,900 unit | — | — |
| v1.1 | ~2,240 unit | — | 0 new runtime deps |
| v1.2 | 2,463 unit + 225 browser | — | Playwright (dev-only) |
| v1.3 | 2,865 unit + 293 browser | — | 0 new deps (D-20) |
| v1.4 | 3,043 unit + 360 browser | — | 0 new deps (R11) |
| v1.5 | 13,687 unit + 1,989 browser (three devices) | — | `three`, `@vercel/analytics`, `react-markdown`, `remark-gfm` |
| v1.6 | 16,638 unit + 2,711 browser passed of 4,323 (three devices) + 54 production-build | — | 0 new deps |
| v1.7 | 16,915 unit + 2,734 browser passed of 2,814 (three devices; 61 of the 80 failures passed alone, the rest explained) + 58 production-build | — | 0 new deps |

### Top Lessons (Verified Across Milestones)
1. Proof that a machine can run (golden fixtures, byte-identical PDFs, compiled-CSS contracts) beats prose in a summary — every milestone found at least one "Self-Check: PASSED" that main's own run disproved.
2. The founder's hands are the final instrument for anything printed or held — v1.1's ruler-checked 1:1 templates and v1.2's real-phone sweeps both caught what tests could not.
3. Numbers a shaper already cut to are pinned before they are changed — v1.3's R16 and v1.4's R7 both put the named geometry tests before the first screen commit, v1.4 added a golden from the previous release tag, and both closes proved the order by git ancestry.
4. Every production step is proven by reading it back, never by the tool's own success line — v1.3's before-and-after proofs around the seed, and v1.6's migration that printed success while connected to nothing.
