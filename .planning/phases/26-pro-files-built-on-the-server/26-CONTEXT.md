# Phase 26: Pro Files Built on the Server - Context

**Gathered:** 2026-12-22
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 26 moves the four Pro files from the browser to the server:
- the STEP file;
- the 3D `.dxf`;
- the One Long Sheet;
- the `.brd` export, with its Board file preview.

The server makes each file and hands it only to a shaper whose tier includes it. The free app stops carrying the code that builds them, so none of them can be taken with developer tools (SRV-01; the founder's 2026-12-10 to-do from the Phase 20 review's WR-01).

The full-size template and the order-form PDFs stay built in the browser; they are Phase 28's browser locks. The app's own board file stays free for everyone.

Phase 25 (the tier table, the reader and the account record) is merged on `turn-on-pro` but not live. Phases 25 and 26 go live together (25-CONTEXT D-14). This phase's go-live is the first time either reaches production, by the steps in `25-GO-LIVE-CHECKLIST.md`, extended by this phase.

</domain>

<decisions>
## Implementation Decisions

### How a tap gets the file
- **D-01: STEP and 3D `.dxf` on the 3D page save in one tap.** The button reads "Preparing…" while the server makes the file, then the file saves. This replaces today's background build, which made both files ahead of the tap.
  - The research's recommended route: a native form POST started inside the tap, saving through a hidden frame, with a cookie-poll driving "Preparing…" and a timeout giving the failed line.
  - **Fallback, set by the founder:** if the one-tap way fails on his real iPhone in Safari or from the Home Screen app, switch to two taps, the way Export .brd already works: a "Make" tap fetches the file into the page, then "Save" saves it from memory.
  - Neither way may make the files ahead of the tap. That costs about 44 MB of phone data per board change and server time for files nobody saves.
  - — **Reversibility:** reversible — the two-tap fallback is the same pattern Export .brd already uses.
- **D-02: The One Long Sheet in TEMPLATE's export window works exactly like the CAD files**, one tap or the fallback, so every Pro file behaves alike.
- **D-03: Export .brd File keeps its two steps, as today.** Export makes the file and opens the Board file preview, now from the server's bytes; the preview's Save saves from memory.
- **D-04: With no connection, these files can't be made, and that is fine.**
  - The button's line says so plainly, for example "Needs a connection, try again when you're online", instead of a vague failure.
  - Everything else keeps working offline: every other print, the app's own board file, and the Home Screen app.

### Which board, and who
- **D-05: The server makes the file from the board on screen, unsaved changes included.** This is how export works today.
  - The page sends the board's settings with the tap.
  - The server checks them as strictly as a save does: the same validator `saveModel` uses, and never trusts the body.
  - A saved board's id is NOT required, so no save-before-export.
- **D-06: The long sheet's logo and contact lines are read on the server** from the shaper's own brand, never sent by the page.
- **D-07: A signed-out visitor keeps Export .brd File and its preview until charging starts**, the same as today.
  - STEP, `.dxf` and the long sheet need a signed-in shaper, which is also what lets the cap count their files.

### A cap against abuse
- **D-08: 25 Pro files an hour per signed-in shaper.** That is the founder's own number; the recommended 60 was too many for him.
  - Signed-out `.brd` exports share a cap per connection, the same way the Contact form's limit counts visitors (`lib/contact/rate-limit.ts`).
  - Only a file that was actually made and handed over counts. A refusal, a failure or a cap hit does not.
- **D-09: A shaper who hits the cap sees a plain line with the wait**, for example "You've made a lot of files in the last hour, try again in 12 minutes." Nothing else changes, and the board is untouched.

### Going live, and the time before charging
- **D-10: Phases 25 and 26 go live together, as soon as Phase 26 is done.** Billing is not waited for. The founder runs the production steps first: `25-GO-LIVE-CHECKLIST.md`'s migrate, read back, move and read back. Phase 26's plan extends that checklist.
- **D-11: From that go-live until charging starts, every signed-in shaper gets the high tier's features, with one exception, new boards still start public.**
  - In the founder's words: "between 26 and when charging people starts, allow everyone to use the high tier, rather than the 'pro' people missing features for a little while".
  - He then confirmed: "keep all new boards start public".
  - So during this time every signed-in shaper can:
    - make the STEP, `.dxf`, long sheet and `.brd`;
    - make any board private, as a choice per board;
    - put their own logo and contact lines on prints;
    - have their logo shown in the Shop.
  - What does NOT change is that new boards start public. `private-by-default` stays off for everyone except accounts whose record grants the high tier: the founder's own account and the hand-marked Pro accounts the move script carried.
  - Signed-out visitors keep exactly what they have today, plus Export .brd (D-07).
  - This is a third state of the go-live switch, alongside "off" (today's site, Phase 25 D-04) and "on" (the tier table enforced, from charging).
  - The research and planning steps decide how it is spelled, for example a second value of `SHAPER_TIERS_LIVE` or a separate server setting. Either way: on only when set exactly; forced off on Preview, as Phase 25's D-17 rules; never set from the browser.
  - The dev picker gains a matching view, for example "As the live site will be until charging starts".
  - — **Reversibility:** reversible — a server setting changed in Vercel and redeployed.
- **D-12: When charging starts, a shaper who doesn't pay drops to the free tier under Phase 27's rule.**
  - They keep every board, and boards they made private stay private.
  - Only new private boards and the Pro files lock.
  - The hand-marked Pro accounts stay high tier for free as the founders' reward (decided in Phase 30).
  - A heads-up before that day is Phase 29's job (noted there, not built here).
  - The founder confirmed all of this on 2026-12-22.
- **D-13: The 17 iPhone-only browser tests that fail on this machine must be fixed or explained before 25 + 26 go live.**
  - Fourteen are in `e2e/brd-fit-preview.spec.ts`, which this phase rebuilds. The others are `e2e/shop-logo.spec.ts:119` (l5), `e2e/tip-below-center.spec.ts:35`, and one more named in `25-08-SUMMARY.md`.
  - Each must either pass, or carry a written reason that the cause is this machine's test browser and not the app, checked against the founder's real iPhone.
- **D-14: SRV-01's real-device check is the founder's own.** The files must save:
  - from Chrome and Safari on a computer;
  - from Safari on his real iPhone;
  - from the Home Screen app;
  - with "Preparing…" and the failed line working.

  An emulated phone does not count (PROJECT.md Key Decisions). This is a human checkpoint at the end of the phase.

### Research rulings (the founder, 2026-12-22, after 26-RESEARCH.md)
- **D-15: The belly + Symmetrical (50/50) fix is NOT in Phase 26.** Research measured real double-counting on the log sample (S4): belly alone or Symmetrical alone reach the centre section to 1.48 mm, both together no better than 3.98 mm, the miss about 54 mm in from the rail. The fix changes RAILS' drawing and saved boards' litres, so it becomes its own quick task after the 25 + 26 go-live, with a before/after litres list for every saved board that has both, for the founder to approve. Phase 26 changes nothing in `lib/geometry/`; the to-do records the measurement.
- **D-16: Signed-out `.brd` exports are capped at 25 an hour per connection** (the same number as a signed-in shaper's Pro files).
- **D-17: If the cap's own database count cannot be read, the file is made anyway (fail open).** The entitlement check still fails closed on an unreadable tier.
- **D-18: The go-live checklist gains a Vercel Preview look before go-live.** The founder pushes the branch, opens the private Preview link, and saves a 12'0" board's STEP and 3D `.dxf` (about 25 MB, streamed past Vercel's 4.5 MB cap) on his computer and real iPhone with his own account, then goes live. Pushing is his step.

### Corrections from research
- D-13's count: `e2e/brd-fit-preview.spec.ts` carries 15 of the 17 failures (not 14 plus "one more"); with `shop-logo.spec.ts:119` (l5) and `tip-below-center.spec.ts:35` that makes 17.
- D-06: the long sheet draws only the shaper's paper logo; it has no contact lines. The server reads the logo; the page never sends it.

### Claude's Discretion
- **How the 25-an-hour cap is held: research decides.**
  - The Contact form's in-memory limit lets a visitor slip a few over when Vercel runs several server copies.
  - A database count is exact but costs a read per file.
  - Either way the shaper sees D-09's line. Say which was picked and why.
- **The route's shape is the planner's.** That covers the route itself, streaming past Vercel's 4.5 MB response cap, `maxDuration`, the cookie-poll timeout, and whether `jspdf` needs `serverExternalPackages`. Research flagged a jsPDF-in-the-Next-server-bundle spike.
- **The shared surface pipeline is the planner's**, but there is only one: the first lines of `shopWireModel` (`lib/shop/shop-wire.ts`) are extracted into a pure `lib/export/design-surface.ts` that the route and the Shop both call (Rule 1).

### Folded Todos
- **`2026-12-10-build-pro-files-on-the-server-before-paid-tiers.md`** (major). This phase IS that to-do.
  - The Phase 20 lock was a lock on the buttons. The worker, the dynamic chunks and the long sheet's builder could be reached from a free page.
  - Done means the code is gone from every client bundle, not merely behind a flag. `lib/export/pro-files-source.test.ts` flips from "a free page never imports X" to "no client file imports X".
- **`2026-12-15-iphone-board-file-preview-tests-stall-before-phase-22.md`.** On this machine's webpack test server, the iPhone Board file preview tests stall at "Reading the file…". These are 14 of D-13's 17, and this phase rebuilds that preview, so they are settled here.
  - The founder was offered a separate session for the 17 on 2026-12-22. If it has already run, its result is the starting point.
- **`2026-11-16-belly-bottoms-and-symmetrical-rails-in-the-brd-import.md`** (minor) — measured in research; the fix is deferred by D-15. A log with a belly bottom should open from a `.brd` with RAILS' Symmetrical (50/50) switch on, and rarely does.
  - The to-do's steps 1 and 3 are measurement:
    - confirm or rule out the belly lift and the Symmetrical tuck double-counting the foam under the rail;
    - re-measure the twelve sample files.
  - Step 2 changes what RAILS draws and the litres for saved boards, so it is the founder's call. If research finds double-counting, it comes back to him as a question before any plan changes the geometry.
  - His sample files live in `~/Downloads` and are never committed, copied into the repo or named in a test.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase scope and prior rulings
- `.planning/ROADMAP.md` § "Phase 26: Pro Files Built on the Server" — goal and four success criteria
- `.planning/REQUIREMENTS.md` — SRV-01; the tier rulings in its header (`.brd` export is the low tier; the long sheet, STEP and 3D `.dxf` are the high tier)
- `.planning/phases/25-one-tier-table-behind-every-check/25-CONTEXT.md` — D-01..D-18: the switch, the picker, Preview forced off (D-17), the go-live order (D-12, D-14)
- `.planning/phases/25-one-tier-table-behind-every-check/25-GO-LIVE-CHECKLIST.md` — the founder's production steps; Phase 26 extends it
- `.planning/phases/25-one-tier-table-behind-every-check/25-SECURITY.md` and `25-REVIEW.md` — carried notes: the unreadable-tier scan covers Server Action files only, and Phase 26 adds a route handler that must be covered (WR-04 remainder)
- `.planning/phases/25-one-tier-table-behind-every-check/25-08-SUMMARY.md` — the 17 iPhone failures (D-13)

### Research already done
- `.planning/research/ARCHITECTURE.md` §6 (6.1–6.5) — which builders are pure, Vercel limits, the route design, the three ways to keep the save inside Safari's tap (form POST recommended), and what stays in the browser
- `.planning/research/STACK.md` — Vercel function limits (4.5 MB response cap, streaming), the jsPDF server-bundle question
- `.planning/research/PITFALLS.md` — around line 148, rate limiting server-built files
- `.planning/research/SUMMARY.md` § "Phase 26: Server-built Pro files"

### Folded to-dos
- `.planning/todos/pending/2026-12-10-build-pro-files-on-the-server-before-paid-tiers.md`
- `.planning/todos/pending/2026-12-15-iphone-board-file-preview-tests-stall-before-phase-22.md`
- `.planning/todos/pending/2026-11-16-belly-bottoms-and-symmetrical-rails-in-the-brd-import.md`

### Project rules
- `CLAUDE.md` — Rule 1 (geometry pure in `lib/geometry/`), Rule 2 (units), the Database section (production steps are the founder's), the three screen switches
- `AGENTS.md` — read `node_modules/next/dist/docs/` before writing route handlers (`01-app/03-api-reference/03-file-conventions/route.md`, `02-route-segment-config/maxDuration.md`)

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **The pure writers:** `lib/export/step.ts`, `lib/export/dxf.ts`, `lib/export/cad-files.ts`, `lib/export/brd.ts` and `lib/export/brd-preview.ts`. None needs a browser.
- **The long sheet:** `components/template/build-long-sheet-pdf.ts` (jsPDF, built-in Helvetica, no DOM). It already runs in Vitest's node environment.
- **The surface from saved fields:** `lib/shop/shop-wire.ts:25-41` already builds a `BoardSurface` from saved fields. Extract it (see Discretion).
- **The tier on the server:**
  - `lib/entitlements-server.ts`: `resolveEntitlements`, and `requireEntitlements`, which throws on an unreadable record (the Phase 25 review fix).
  - Features `step-export`, `dxf-export`, `long-sheet`, `brd-export` in `lib/entitlements/tier-table.ts`.
- **A limiter to copy:** `lib/contact/rate-limit.ts`, a pure per-visitor limit with the clock and memory handed in.
- **Safari's save-in-the-tap helper:** `components/download.ts`.
- **The two-step `.brd` flow** in `components/3d/three-d-screen.tsx` (around lines 486-529): Export, preview, then Save.

### Established Patterns
- Today the 3D page's CAD files are built ahead of the tap by `components/3d/use-cad-files.ts` and `components/3d/cad-files.worker.ts`, with "Preparing…", the failed line, and retry on the next tap (Phase 20 D-19, WR-04). The states and lines in `components/3d/three-d-controls.tsx` are what the shaper must keep seeing.
- `lib/export/pro-files-source.test.ts` pins which files may import the builders. It flips with this phase.
- The design store already produces `designSnapshotFields` (`components/design/design-store.tsx`), which is what the tap sends.
- Playwright: `IS_WEBPACK_TEST=1` in worktrees, a `PW_PORT` per executor, the production-build specs under `e2e/prod/`. Both configs pin `SHAPER_TIERS_LIVE: "0"`, so the interim state (D-11) needs its own pin and spec.

### Integration Points
- A new route under `app/api/` (today only `webhooks/` and `blank-catalog/` exist), signed in through Clerk's proxy.
- The 3D page's two CAD buttons, TEMPLATE's export window (`components/template/export-preview-dialog.tsx`, which today lazily imports the long sheet's builder) and the `.brd` export / Board file preview.
- The reader (`lib/entitlements/reader.ts`) and the switch (`lib/entitlements-server.ts` `tiersLive`) gain D-11's interim state. The dev picker (`components/tier-picker.tsx`) gains its view.

</code_context>

<specifics>
## Specific Ideas

- The cap number is the founder's own: 25 an hour, not 60.
- The interim "everyone high" time is meant so that nobody, and above all the hand-marked Pro shapers, sees features missing between go-live and charging.
- "Preparing…" and the failed line must read the way they do today. A shaper should not notice the move, except that a 12'0" board takes a few seconds longer on a phone.

</specifics>

<deferred>
## Deferred Ideas

- **Quad and five-fin setups in a `.brd`** (`2026-11-14-read-and-write-quad-and-five-fin-setups-in-a-brd.md`). This needs a real quad and five-fin `.brd` saved from a licensed AkuShaper, and the founder has none now ("Not now, leave quads out"). It stays a to-do.
- **A heads-up to shapers before charging starts**, so they know the high-tier time ends: Phase 29.
- **Moving the full-size template and the order form to the server.** Not in scope (ARCHITECTURE §6.5); Phase 28 locks them in the browser.

</deferred>

---

*Phase: 26-pro-files-built-on-the-server*
*Context gathered: 2026-12-22*
