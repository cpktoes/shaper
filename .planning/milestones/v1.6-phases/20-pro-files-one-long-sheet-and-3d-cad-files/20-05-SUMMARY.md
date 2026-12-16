---
phase: 20-pro-files-one-long-sheet-and-3d-cad-files
plan: 20-05
status: in-progress
started: 2026-12-09
summary: "Go-live, Task 1 only: the gate run on the merged branch at 9dd14877. Unit, type, lint, build and the production-build browser specs are green; the marker is on the local production build and not on the live site; privacy and the database are untouched. The full browser suite has one open item: the 3D screen's desktop baseline picture now shows the two new CAD buttons (an expected change, held for a decision). Code review and the founder's checks follow."
requirements: [R1, R2, R3, R4]
---

# Plan 20-05 — Go live: the gate, the founder's checks, the push

## Task 1 — the gate on the merged branch (2026-12-09, main checkout, `premium-branding` at 9dd14877)

**In plain English:** every automatic check was run on the finished Phase 20 branch, the way it will be served to shapers.
Everything passed except two things that are explained below: a long-standing Room-button test that fails the same way on the
live site's code, and the 3D screen's saved desktop picture, which now (rightly) shows the two new CAD buttons and needs a
decision before the push.

### Where the branch stands

- `git fetch origin`: `origin/main` is 33583f11, an ancestor of `premium-branding` (nothing to merge in). The branch carries
  61 commits over it; the whole phase's diff is 136 files, 12,795 additions, 201 deletions.
- Merged since the plan was written: **quick 261209-keo**, the Shaper Assistant mark (the QR code, the wordmark and
  "Designed and printed with www.ShaperAssistant.com") on every printed template and on the rail page, merged as 52a8e24e.
  It ships in this push and was part of everything proven below. Its SUMMARY records "Founder's look: Approved" (and a
  second look, 2026-12-09, "approved", every sheet at the Overview corner's size).
- Picture approvals: 20-01, 20-02, 20-03 and 20-04 each carry `## Founder's look: Approved` in their SUMMARY.

### The commands, each EXIT read in its own call

| Step | Result |
|---|---|
| `npm test` (first run, machine under heavy load) | **EXIT 1**: 15,670 passed, 2 skipped, 1 failed of 15,673 (282 files). The one failure, `lib/geometry/finished-rail.test.ts` "drops that corner's blend for a straight run down the last tuck band…", was a 5,000 ms load timeout. Re-run alone with `--testTimeout=180000`: **EXIT 0, 28 of 28 passed**. |
| `npx next typegen` | EXIT 0 |
| `npx tsc --noEmit` | EXIT 0 |
| `npm run lint` | EXIT 0 (0 errors; the one old warning, an unused `_calls` in `lib/db/import-designs-action.test.ts`, is a file this phase did not touch) |
| `npm run build` | EXIT 0 |
| `npm run test:e2e:prod` (builds again, then port 3107) | **EXIT 0**: 36 passed, 3 skipped. This includes `brand-stand-in.spec.ts` (the premium stand-in changes nothing in a production build, now also for the 3D page's two CAD buttons), `long-sheet-locked.spec.ts` (the One Long Sheet card stays locked) and `phone-controls-clear-undo.spec.ts`, on iPhone, Android and the computer. |
| Full browser suite `PW_PORT=3120 npx playwright test` (Turbopack, no `IS_WEBPACK_TEST` needed; one worker) | **EXIT 1** after 2.4 h: **2,344 passed, 1,527 skipped, 5 failed** (3,876 tests). The five are listed next. |

### The five full-suite failures, by name

1. **`e2e/board-lock-screens.spec.ts:967` "x-3d" — three failures (iPhone, Android, computer). KNOWN FAILURE, ALREADY LIVE.**
   When a locked board's Room switch is tapped twice, it does not switch back off (line 1027: expected `aria-pressed`
   "true", received "false" on the 5th lock-exempt toolbar button, the Room switch). It is **not Phase 20's doing**: the
   orchestrator ran the same test alone on a copy of `main` (33583f11, the code the live site is running) and it fails the
   same way, same line, same button. Recorded, not chased; it should go on the to-do list as its own fix.
2. **`e2e/fins-contour.spec.ts:401` "a fin move past the tail cut's Start shows Start pushed to Deepest At…" (computer)** —
   a load flake: Start read 292.1 instead of 584.2 after a slider move while the machine was busy. Re-run alone:
   `PW_PORT=3120 npx playwright test e2e/fins-contour.spec.ts:401 --project=desktop` — **EXIT 0, 1 passed**.
3. **`e2e/desktop-baseline.spec.ts:476` "3D (/design/3d)" (computer) — a CHANGED DESKTOP BASELINE, open.** 2,021 pixels
   (ratio 0.01) differ, and it fails the same way run alone (EXIT 1, 2,021 pixels), so it is real, not load. The picture was
   viewed: the **only** difference is in the bottom-left of the 3D page's side panel. Under Export .brd File the saved
   picture shows the Summary button; the board now shows **Export STEP File** and **Export 3D .dxf File** (both greyed,
   because the test is signed out) pushing the Summary button below the 800-dot window. Nothing else in the picture moved.
   That is precisely what 20-01 and 20-02 added to the 3D page and what the founder approved in their pictures, but neither
   plan re-recorded this saved picture (no commit on the branch touches `e2e/desktop-baseline.spec.ts-snapshots`), and the
   plan's rule says a changed baseline stops the gate unless its picture shows only what an approved picture shows. The
   evidence says it does, so the fix is to re-record it (`PW_PORT=3120 npx playwright test e2e/desktop-baseline.spec.ts:476
   --project=desktop --update-snapshots`, then commit the one PNG). I did **not** re-record it: it is a decision for the
   orchestrator. The `three-d-desktop-diff.png` I read is kept in the session scratchpad at
   `/private/tmp/claude-501/s/624570773938/scratchpad/base/`.

`outline-ghost` (e), the load flake the orchestrator named in advance, did not fire this run. No other flake appeared and no
other desktop baseline changed.

### The deploy marker

`npx next start -p 3121` on the freshly built checkout, then the marker walk (every `src="…/_next/static/….js"` the
`/design/outline` page references, each fetched and searched for `Full Sized Template - One Long Sheet`):

- `http://localhost:3121`: 35 scripts, **marker present** (count 1, in `/_next/static/chunks/2wyvnj808j9e2.js`).
- `https://www.shaperassistant.com`: 33 scripts, **marker absent (0)** — the live site does not have it yet.
- The server on 3121 was stopped (only the process I started); 3120 and 3121 are free.

### Privacy and the database (D-18, no migration)

- `git diff --stat 33583f11..HEAD -- content/legal/privacy.md app/privacy` printed nothing (0 lines).
- `grep -c "Export your designs" content/legal/privacy.md` printed **1**. The line (59) reads: "**Export your designs:** from
  the Service, where export is available, or email us. You can put a downloaded file back onto your account with Import my
  designs." The new files are made in the browser from the shaper's own board and sent nowhere, so that existing sentence
  already covers them; no new sentence is needed (the founder may still ask for one; it would be a to-do).
- `git diff --stat 33583f11..HEAD -- lib/db drizzle app/api` printed nothing (0 lines): no database change, no migration, no
  step before the push.

### What the gate proved, in one breath

The One Long Sheet, the STEP file and the 3D .dxf file, and the Shaper Assistant mark on every printed template, all build
for production, the premium stand-in is dead there (a free shaper stays locked), the new card's title is in the TEMPLATE
page's scripts only on the new build, and the privacy page and the database are untouched.

### The 3D baseline, settled by the orchestrator

`desktop-baseline.spec.ts:476` "3D (/design/3d)": the orchestrator read the diff, and the only change is the Export STEP File
and Export 3D .dxf File pair under Export .brd File, greyed for a signed-out visitor. That is exactly what the founder
approved in 20-01 and 20-02. The picture was re-recorded with `--update-snapshots` (the one PNG changed), the test
re-run alone passed (EXIT 0, 1 passed), and it is committed as 2a800ded. With that and the known, already-live x-3d failure,
the gate is green.

## Code review: Done

The orchestrator's code review ran on Opus (Fable paused) over the 27 changed source files, including quick 261209-keo's
mark: no blockers, 4 warnings, 6 notes (20-REVIEW.md, 068f1e18).
- WR-03 (the long sheet's Download PDF didn't re-check premium): fixed in 4215f20a, with a browser proof in 4d3ffacc.
- WR-04 (a failed background worker rebuilt both files on the page's thread): fixed in 331c4b60.
- Their gates: tsc 0, lint 0, vitest (lib/export, components/3d, components/template) 1,221 passed, and pro-files,
  long-sheet and three-d-export on three profiles 85 passed with no flakes.
- WR-01 (the lock is on the buttons): the founder chose "Ship as is, fix before M5" (D-26, plus a to-do).
- WR-02 (square-wing knots): the founder added a square-wing Fish to his Fusion check (D-27).
- The IN-* notes are left for later.

## Founder's checks (Task 2): Done — "Go live now, fix after" (2026-12-10)

Run on the development server from the main checkout, after the founder marked his Development Clerk account
`{"plan": "pro"}`. The Phase 19 record was wrong on this point: until then his development user was not premium.

1. **STEP in Fusion 360.** Every file opened as one body. The Fusion and OpenCascade 8.0 volumes:

   | Board (founder's file) | Fusion | OpenCascade | App VOLUME |
   |---|---|---|---|
   | Shortboard (`sb test`) | 30.28 L | 30.27 L | — |
   | Fish (`fish test`) | 30.61 L | 30.61 L | — |
   | Longboard 12'0", made wider (`12ft LB test`) | 186.9 L | 186.9 L | — |
   | Fish, square wings (`fish w wings`, D-27) | 33.73 L | 33.86 L | 33.75 L (−0.06% Fusion, +0.33% OpenCascade) |
   | Fish with channels, try 1 (`fish w channels`) | 19.46 L | 29.23 L | — |
   | Fish with channels, try 2 from the base Fish (`fish w channels2`) | 34.98 L | 33.27 L | — |
   | 20-01 sample `Shortboard-4-channels` | 27.93 L | 29.22 L | 29.217 L (research) |

   On every board without channels, Fusion and OpenCascade agree within 0.2%, and the square-wing board passes D-21.
   Fusion misreads the volume of every channelled board by 4–33%, while OpenCascade reads each as one valid closed solid
   that agrees with the app. The founder chose **"Go live now, fix after"** (D-28): only hand-marked premium accounts
   can export STEP. The fix is a to-do: 2026-12-10-channelled-step-reads-wrong-volume-in-fusion.
2. **3D .dxf (D-07):** the founder: "ok". Curves in Fusion, mesh in another viewer (recorded 2026-12-09).
3. **The long sheet at true size:** "all pass".
4. **His real devices** (iPhone Safari, Home Screen app, iPad, Android; Download PDF, Export STEP File, Export 3D .dxf
   File): "all work".
5. **Signed out:** not walked by hand. It is proven by the browser suite on three profiles and by `e2e/prod`.
6. **His word:** "Go live now, fix after", chosen on the card that put the push today.

## Task 3 — live (2026-12-10)

`main` fetched at 33583f11, unchanged since the gate. `git push origin premium-branding:main` was a fast-forward,
33583f11..263eb37f, at 10:58:50. The live TEMPLATE page's scripts carried `Full Sized Template - One Long Sheet` at
11:00:10, 80 seconds later, so Vercel's deploy of 263eb37f is live on www.shaperassistant.com.

## Founder's live look (Task 4): Done

2026-12-10. The founder walked the live site signed in and signed out (the long sheet's Download PDF, Export STEP File,
Export 3D .dxf File, and the locked look) and said: **"looks good."** Phase 20 is live.

Follow-ups, each its own task:
- the channelled-board STEP volume in Fusion (D-28 and its to-do)
- the pro files built on the server before M5 (D-26 and its to-do)
- the Room switch on a locked board's 3D page (x-3d, already live before this phase)
