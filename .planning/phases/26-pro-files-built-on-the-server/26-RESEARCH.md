# Phase 26: Pro Files Built on the Server - Research

**Researched:** 2026-12-22
**Domain:** Next.js 16.3.6 route handler that builds four files (STEP, 3D .dxf, One Long Sheet, .brd) from the shaper's on-screen board, entitlement-checked, rate-limited, streamed past Vercel's 4.5 MB response cap; moving the builders out of every client bundle.
**Confidence:** MEDIUM-HIGH. Everything measurable was measured on this machine (tsx, node). Three things cannot be proven from here and are flagged: (1) whether a form POST into a hidden frame saves on the founder's real iPhone, (2) whether jsPDF's node build bundles under Turbopack `next build`, (3) the Vercel 4.5 MB / streaming behaviour on the live platform (the docs are cited, the platform was not run).

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### How a tap gets the file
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

#### Which board, and who
- **D-05: The server makes the file from the board on screen, unsaved changes included.** This is how export works today.
  - The page sends the board's settings with the tap.
  - The server checks them as strictly as a save does: the same validator `saveModel` uses, and never trusts the body.
  - A saved board's id is NOT required, so no save-before-export.
- **D-06: The long sheet's logo and contact lines are read on the server** from the shaper's own brand, never sent by the page.
- **D-07: A signed-out visitor keeps Export .brd File and its preview until charging starts**, the same as today.
  - STEP, `.dxf` and the long sheet need a signed-in shaper, which is also what lets the cap count their files.

#### A cap against abuse
- **D-08: 25 Pro files an hour per signed-in shaper.** That is the founder's own number; the recommended 60 was too many for him.
  - Signed-out `.brd` exports share a cap per connection, the same way the Contact form's limit counts visitors (`lib/contact/rate-limit.ts`).
  - Only a file that was actually made and handed over counts. A refusal, a failure or a cap hit does not.
- **D-09: A shaper who hits the cap sees a plain line with the wait**, for example "You've made a lot of files in the last hour, try again in 12 minutes." Nothing else changes, and the board is untouched.

#### Going live, and the time before charging
- **D-10: Phases 25 and 26 go live together, as soon as Phase 26 is done.** Billing is not waited for. The founder runs the production steps first: `25-GO-LIVE-CHECKLIST.md`'s migrate, read back, move and read back. Phase 26's plan extends that checklist.
- **D-11: From that go-live until charging starts, every signed-in shaper gets the high tier's features, with one exception: new boards still start public.**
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
- **`2026-11-16-belly-bottoms-and-symmetrical-rails-in-the-brd-import.md`** (minor). A log with a belly bottom should open from a `.brd` with RAILS' Symmetrical (50/50) switch on, and rarely does.
  - The to-do's steps 1 and 3 are measurement:
    - confirm or rule out the belly lift and the Symmetrical tuck double-counting the foam under the rail;
    - re-measure the twelve sample files.
  - Step 2 changes what RAILS draws and the litres for saved boards, so it is the founder's call. If research finds double-counting, it comes back to him as a question before any plan changes the geometry.
  - His sample files live in `~/Downloads` and are never committed, copied into the repo or named in a test.

### Deferred Ideas (OUT OF SCOPE)
- **Quad and five-fin setups in a `.brd`** (`2026-11-14-read-and-write-quad-and-five-fin-setups-in-a-brd.md`). This needs a real quad and five-fin `.brd` saved from a licensed AkuShaper, and the founder has none now ("Not now, leave quads out"). It stays a to-do.
- **A heads-up to shapers before charging starts**, so they know the high-tier time ends: Phase 29.
- **Moving the full-size template and the order form to the server.** Not in scope (ARCHITECTURE §6.5); Phase 28 locks them in the browser.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SRV-01 | The four Pro files (STEP, 3D .dxf, One Long Sheet, .brd + preview) are built on the server, handed only to a tier that includes them; the free app carries no builder code. | A (client closure and the split), B (route), C (one tap), D (interim state), E (cap), F (shared surface, byte identity), G (jsPDF), L (threats), M (tests) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- GSD workflow only: no direct edits outside a GSD command. Explain every change in plain English (users are shapers, not developers).
- **Rule 1:** geometry math lives in pure `lib/geometry/` (no React, browser or DB); every exported function gets tests; expected numbers come from golden fixtures, never hand-typed. The extracted `lib/export/design-surface.ts` must stay pure (no React, browser, DB, Clerk).
- **Rule 2:** every conversion of a design value goes through `lib/geometry/units.ts`; no raw `25.4` or `10` elsewhere (`lib/units-isolation.test.ts` walks print surfaces). The long sheet's `system` input must therefore be sent as `"imperial" | "metric"` and passed straight to the builder.
- **Database order:** additive table (migration 0022 if the cap is a table) goes to **production BEFORE** the code that uses it ships; development branch migrated during the work. Agents never type production commands, never read or name the founder's connection file, never push. Production's connection string comes from a founder-written file; `.env.production*` is read by local production builds (trap).
- Three switches never conflated: width = layout, pointer = control size, height = short screen. New UI lines (the wait line, the offline line) must not read any of them for a layout.
- `npm run build` from the main checkout only (Turbopack will not resolve `next` in a worktree). In this worktree webpack is used (`IS_WEBPACK_TEST=1`).
- Read `node_modules/next/dist/docs/` before writing route handlers (AGENTS.md). Done for this research: route.md, route segment config (maxDuration), proxy.
- Never `cd` into a subfolder; absolute paths and `git -C`. Never bare `git stash`.
- Playwright suite's own server is port 3100 (`PW_PORT=`); never touch the founder's dev server on 3000. `e2e/prod` specs use a production build on 3107.
- Money phase rule (memory): a Pro file handed to a tier that lacks it is a free back door; a paying shaper refused is a broken promise.

## Summary

The route is one POST handler, `app/api/pro-files/route.ts`, that takes `kind` (`step | dxf | long-sheet | brd`), the board's snapshot fields as JSON, and the display system; it checks the tier through the existing reader, validates the body with the same Zod validator a save uses, builds the surface through a new pure `lib/export/design-surface.ts`, runs the existing pure builders unchanged, and streams the bytes back. Every builder already runs in plain node: I measured all four on this machine (largest file: a 12'0" board with every cut and eight channels, 3D .dxf = **26.32 MB**, built in 950 ms). STEP and .dxf are over Vercel's 4.5 MB response cap and **must be streamed**; the .brd (at most 50 KB) and the long sheet (about 1.1 MB with a logo) are not.

The server's surface is **byte-identical** to the 3D page's: I compared the 3D page's whole store chain against the server pipeline (the first lines of `shopWireModel` applied to the snapshot) on 151 fixture boards and zero surfaces differed (positions and indices compared exactly). So extracting `lib/export/design-surface.ts` is safe, and a permanent test should keep that proof. Removing the builders from the client is the larger job: today `lib/export/brd.ts` and `brd-preview.ts` reach the home page through the .brd import chain, and `step`, `dxf`, `cad-files`, `cnc-files`, `stl`, `xyz`, `zip` reach the 3D page. The .brd reader, the unscramble and the preview's drawing code are needed in the browser and must be split out from the writer.

Two honest limits. The one-tap (form POST into a hidden frame) cannot be proven from here, and the WebKit evidence says Home Screen downloads on iOS are fragile, so **build both delivery ways behind one code constant from the start** and let the founder's iPhone decide. And the belly question (H) came back **yes, the belly's rail lift and the Symmetrical tuck double-count on the log file (S4)**; the geometry change is the founder's call and must not slip into a plan unasked.

**Primary recommendation:** One streaming POST route behind the Phase 25 reader (fail closed on an unreadable tier), cap held in a new Postgres table (migration 0022, additive, production first), all four builders moved to server-only modules with an import-graph test that proves no client file or worker reaches them, and both delivery ways (hidden-frame form POST, and fetch to Blob then save) built and e2e-tested behind one constant.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Deciding who may have a Pro file | API / Backend (route + reader) | Browser (draws locked buttons from the handoff only) | The browser must never decide; the route calls the same reader every other check uses. |
| Building STEP / .dxf / long sheet / .brd bytes | API / Backend | none | Moving the builders off the client is the whole point of SRV-01. |
| Turning the on-screen board into a surface | Shared pure module (`lib/export/design-surface.ts`) | Route and Shop both call it | One pipeline (Rule 1); proven byte-identical to the 3D page. |
| Reading the shaper's logo for the long sheet | API / Backend (`resolveBrandHandoff`) | none | D-06: never sent by the page. |
| The 25-an-hour cap | Database (new table) | Route (reads and writes it) | Exact across Vercel instances; one indexed read per file. |
| Starting the save inside the tap (Safari) | Browser | none | WebKit requires the download to start inside the gesture. |
| Reading a picked .brd and drawing the preview | Browser | none | Import and preview stay client-side (D-07); only the *writer* leaves. |
| Interim state ("everyone high except private-by-default") | Pure reader + server wrapper | Dev picker view | Spelled once in `lib/entitlements/reader.ts`. |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js route handlers | 16.3.6 [VERIFIED: node_modules/next/dist/docs route.md; package in repo] | the POST route, `request.formData()`, streamed `Response` | Already the framework; `route.md` documents POST, `formData()`, and that POST is not cached. |
| jspdf | 4.2.1 (already installed) | the long sheet builder, now run in node | Its `exports` field maps `node` to `dist/jspdf.node.min.js` [VERIFIED: package.json exports of jspdf in node_modules]. |
| zod | already installed | the validator inside `parseSnapshot` (D-05) | Same validator `saveModel` uses (`app/design/actions.ts:141`). |
| drizzle-orm + @neondatabase/serverless | already installed | the cap table | `db.batch` is the only multi-statement atomicity on this driver (`lib/db/client.ts`). |

No new package is recommended. **Package Legitimacy Audit: no external packages are installed by this phase** (nothing to run `package-legitimacy check` on). `server-only` is **not installed** and is not recommended as a dependency; Next aliases it internally and Vitest cannot resolve it, so the repo's idiom (a source-scan test) is used instead.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| DB table for the cap | In-memory limiter like Contact's | Memory limiter leaks a few over per extra Vercel instance; for a founder-chosen number (25) and a paid feature, the exact count is worth one ~10-30 ms read against a 0.5-1.5 s build. |
| Hidden-iframe form POST only | fetch to Blob then `download()` only | The Blob way is proven in the repo (Export .brd) but needs the whole 26 MB in phone memory and a second tap; the form way is one tap but unproven on iOS Home Screen. Build both. |

**Installation:** none.

## Architecture Patterns

### System Architecture Diagram

```
 3D page tap (STEP / DXF)        TEMPLATE export window         3D page Export .brd
        |                              |                               |
        v  one-tap: <form POST> into hidden <iframe> (inside the tap)  |
           two-tap: fetch(FormData) -> Blob -> download() (second tap) |
        +------------------------------+-------------------------------+
                                       v
                      POST /api/pro-files  (form fields: kind, system, token, payload=JSON snapshot)
                                       |
   [1 body cap 128 KB, kind enum] --413/400--> error code (cookie + status)
                                       |
   [2 resolveEntitlements()]  unreadable --> 503 "try again" (fail CLOSED, nothing built)
        |-- has(feature for kind)? no --> 403 (signed out: 401 for step/dxf/long-sheet)
                                       |
   [3 cap check] signed in: DB count in last hour >= 25 --> 429 + wait minutes
                 signed out .brd: in-memory per-connection limiter
                                       |
   [4 parseSnapshot(buildSnapshot(payload))]  invalid --> 400
                                       |
   [5 designSurface(fields)]  (pure, lib/export/design-surface.ts)
                                       |
   [6 builder]  cadStep | cadDxf | buildLongSheetPdf(+ resolveBrandHandoff logo) | brdFile(+ channel-less surface)
                                       |
   [7 record 1 cap slot (only now: the file exists)]  then stream 64 KiB chunks
        Content-Disposition (RFC 5987 + ASCII fallback), Set-Cookie pro-file-<token>=ok:<counts>
                                       v
              browser saves (iframe navigation download | Blob -> download())
```

### Recommended Project Structure
```
app/api/pro-files/route.ts          # the one POST handler (nodejs runtime, maxDuration)
lib/pro-files/                      # server-only: request parsing, errors, cap, headers, streaming
lib/export/design-surface.ts        # PURE: snapshot fields -> {geometry, profile, placement, board, surface} (also used by lib/shop/shop-wire.ts)
lib/export/brd-read-client.ts       # NEW client-safe: readBrdText, BrdRead, BrdReadKnot (moved out of brd.ts)
lib/export/brd-notes.ts             # NEW client-safe: brdBottomStations, brdFileBottom, brdLeavesChannelsOut, brdTailWrittenSquare
lib/export/{step,dxf,cad-files,brd,brd-write-preview}.ts  # server-only builders
components/pro-files/               # client: the one-tap and two-tap deliveries, the wait/failed/offline/cap lines
```

### Pattern 1: tier check that fails closed
`resolveEntitlements()` returns `{userId, unreadable, entitlements}`; `entitlementsOrThrow` throws on `unreadable`. The route uses the same pair and answers 503 with a "try again" code. [VERIFIED: lib/entitlements-server.ts:95-139] The route must never read `entitlements` when `unreadable` is true, because the free answer that travels beside it is for drawing only.

### Pattern 2: streamed bytes
```typescript
// Source: Next.js route handler docs (route.md) + Vercel limits (https://vercel.com/docs/functions/limitations)
function streamOf(bytes: Uint8Array): ReadableStream<Uint8Array> {
  const CHUNK = 64 * 1024; // measured: the 26 MB .dxf is 402 chunks of 64 KiB
  let offset = 0;
  return new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) return controller.close();
      controller.enqueue(bytes.subarray(offset, (offset += CHUNK)));
    },
  });
}
```

### Anti-Patterns to Avoid
- **Reading the tier from the request body, a header or a cookie other than the reader's:** the reader is the one place (SRV-02).
- **Building the files ahead of the tap** (D-01): no prefetch, no background build on board change.
- **Putting the long sheet's logo in the request** (D-06).
- **Counting before the file exists** (D-08): record the slot only after the builder returned.
- **Importing a builder from any `"use client"` module or worker**, including type-only paths that pull a value import.

## A. Builder inventory (where each lives today, and how the guard flips)

**Method:** I walked the import graph from every one of the 188 `"use client"` files plus the three worker entries (`components/3d/cad-files.worker.ts`, `components/setup/brd-look.worker.ts`, `components/shop/shop-wire.worker.ts`) following static imports, dynamic `import()` and `new URL(..., import.meta.url)` worker edges (scratch script, not committed). Builders reachable from the client today:

| Builder | Reached by (file:line) | Note |
|---------|------------------------|------|
| `lib/export/step.ts`, `dxf.ts`, `cad-files.ts` | `components/3d/use-cad-files.ts:39` (`typeof import("@/lib/export/cad-files")`) and `:89` (`await import("@/lib/export/cad-files")`), and the worker `cad-files.worker.ts` (static) | the Phase 20 build-ahead path; deleted with the hook |
| `lib/export/cnc-files.ts`, `stl.ts`, `xyz.ts`, `zip.ts` | `components/3d/export-cnc.ts` imported statically by `components/3d/three-d-screen.tsx:107` (`import { makeBrdExport, saveBrdExport } from "./export-cnc";`) | `exportForCnc`/`cncZip` is dead code ("no longer offered"); delete it |
| `lib/export/brd.ts` (writer) | `three-d-screen.tsx` (brd helpers), and via `brd-preview.ts` | the writer must leave; see the split below |
| `lib/export/brd-preview.ts` | `components/3d/brd-preview-dialog.tsx:23`, `export-cnc.ts`, `components/setup/brd-fit-dialog.tsx`, `lib/export/brd-fit-preview.ts:111` (`import { BRD_PREVIEW_PAD_X, BRD_PREVIEW_PAD_Y, sampleKnots } from "./brd-preview";`), `lib/export/brd-read.ts:33` (`import { BRD_PREVIEW_CURVE_STEPS, BRD_PREVIEW_SECTION_STEPS, sampleKnots } from "./brd-preview";`) | mixes the preview's drawing (client) with `brdFileWithPreview` (writer); split |
| `components/template/build-long-sheet-pdf.ts` | `components/template/export-preview-dialog.tsx:103` (`type LongSheetModule = typeof import("./build-long-sheet-pdf");`) and `:328` (`import("./build-long-sheet-pdf").then(`) | dynamic, but still a client chunk any free page can request |
| the .brd import chain | `components/setup/open-board-file.tsx:140` (`const { brdLookFromBytes } = await import("@/lib/export/brd-look");`) -> `brd-look.ts` -> `brd-read.ts:32` (`import type { BrdReadKnot } from "./brd";`) -> `brd-preview.ts` -> `brd.ts` | the writer reaches the *home page* chunk through the importer and the worker `brd-look.worker.ts` |

**The split the plan needs (so import and preview stay in the browser, the writer does not):**
1. Move `readBrdText`, `BrdRead`, `BrdReadKnot` (brd.ts about lines 798-880) to a client-safe module; `brd-read.ts` imports them from there.
2. Keep `brdPreview`, its frames, words and constants (`BRD_PREVIEW_*`, `sampleKnots`) client-side; the preview is fed the server's bytes: `brdPreview(readBrdText(unscrambleBrd(bytes)))`. `brdPreviewProfile(preview, sides)` needs the store's functions (`sides.board`), so the client keeps computing `sides` and re-reads the server bytes.
3. Move `brdFileWithPreview` (`brd-preview.ts:242`) to the server-only side.
4. Move the four pure helpers `brdBottomStations`, `brdFileBottom`, `brdLeavesChannelsOut`, `brdTailWrittenSquare` to a client-safe module (the page still needs the swallow and channel notes, which come from the *board*, not the file). The server returns the notes as response data (cookie/JSON) or the client recomputes them from the board; recompute (no new payload).
5. `brd-scramble.ts` (DES + md5) is needed by both sides (the reader unscrambles; the writer scrambles). Keep it where it is; it is not the writer's logic, but note it is shared.
6. `lib/geometry/__fixtures__/nose-blend-boards.ts:18` imports `brdFile`: fixture only, never bundled.

**How `lib/export/pro-files-source.test.ts` flips** [VERIFIED: file read this session]: today `BUILDERS = ["lib/export/step","lib/export/cad-files","components/template/build-long-sheet-pdf"]` and it scans `sourceFiles("components","app")` (excluding `WORKER = "components/3d/cad-files.worker.ts"`) with `staticImportsOf` / `moduleAsPath` / `stripComments`, asserting "a free page never loads a premium builder (D-15)". Keep the D-17 "no conversion" regexes on `step.ts`/`cad-files.ts`/`dxf.ts` and the "STEP writer has exactly one import (`../geometry/board-surface`)" test unchanged. Delete the WR-03 dialog guards (`longSheetPicked = artifact === "long-sheet" && proFiles`, the `handleDownloadLongSheet` guard, the reset to `"full"`) and the WR-04 `use-cad-files.ts` worker-handler tests (the hook goes). Replace the central test with: **a graph walk from every `"use client"` file and every worker entry (static, dynamic `import()`, and `new URL(…, import.meta.url)` edges) must not reach the server-only builder set** (`step, dxf, cad-files, cnc-files, stl, xyz, zip, brd, brd-write-preview, build-long-sheet-pdf, design-surface?`). Sanity-check the test with an "invented violation" case the way `server-trust.test.ts` does for its scans. `design-surface.ts` is pure and shared; it is *not* in the forbidden set. Optional belt: `import "server-only"` at the head of server-only modules, which needs a Vitest alias because the package is not installed [VERIFIED: next/dist/build/create-compiler-aliases.js aliases it; package absent from node_modules].

Also add a **production-build proof**: after `next build`, grep the client chunks (`.next/static`) for a builder's distinctive string (`MANIFOLD_SOLID_BREP`, `3DFACE`, `%BRD-1.02s00`'s writer constants) and fail if present. This is the "gone from every client bundle" criterion made literal. [ASSUMED] that Turbopack chunk filenames/contents are greppable this way; the planner should confirm in the spike.

## B. The route

**Shape (two lines):** `POST /api/pro-files`, form fields `kind` (`step|dxf|long-sheet|brd`), `system` (`imperial|metric`), `token` (16 hex, for the cookie), `payload` (the snapshot JSON) -> streamed attachment, with `Set-Cookie: pro-file-<token>=ok:<counts>` or `=err:<code>[:<minutes>]` and a matching HTTP status.
**Why a form body, not JSON:** a native form POST (one-tap) cannot send JSON; `application/x-www-form-urlencoded` or multipart both work with `request.formData()` [CITED: node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route.md]. The two-tap fallback uses `fetch` with `FormData` against the same route, so there is one parser.

**Runtime and duration.** `export const runtime = "nodejs"`; `export const maxDuration = 60` (a route segment config) [CITED: route segment config docs, maxDuration.md]. Vercel Hobby default and maximum 300 s, 2 GB / 1 vCPU; Pro 800 s max, 4 GB [CITED: https://vercel.com/docs/functions/limitations, updated 2026-12-11]. Max duration includes streaming time, so 60 s covers a build (about 1.5 s native) plus a slow phone's download of 26 MB; if a slow connection needs longer than 60 s the response is cut. [ASSUMED] 60 s is enough on cellular; the founder's real-iPhone check on a 12'0" board is the proof, and 120 s costs nothing.

**Auth.** `proxy.ts` is `export default clerkMiddleware();` and its matcher includes `"/(api|trpc)(.*)"`, so `auth()` works in the handler [VERIFIED: proxy.ts]. `lib/auth/open-access.test.ts` forbids `.protect()`, so the route answers 401/403 itself; it must not use `protect`.

**Entitlement mapping (the one check):**

| kind | feature (must `has`) | tier on |
|------|----------------------|---------|
| step | `step-export` | high |
| dxf | `dxf-export` | high |
| long-sheet | `long-sheet` | high |
| brd | `brd-export` | low (signed out is free, so refused when the switch is on) |

[VERIFIED: lib/entitlements/tier-table.ts:40,44,46,48 — `"brd-export": "low",` `"long-sheet": "high",` `"step-export": "high",` `"dxf-export": "high",`]. A STEP/dxf/long-sheet request that is signed out is 401 (D-07: they need a signed-in shaper). Interim (D) and off (today) both go through the same `has()` call.

**Validator.** `saveModel` does `buildSnapshot(snapshot as DesignSnapshotFields)` then `parseSnapshot(incoming, {tipStyle: ...})` [VERIFIED: app/design/actions.ts:141]; `buildSnapshot` is at `lib/models/design-snapshot.ts:748`, `parseSnapshot` at `:846`; `DesignSnapshotFields` interface at `:718`; `DESIGN_SNAPSHOT_VERSION = 5`. Measured: `parseSnapshot` **accepted a 5,000,000-character `boardName`** (`boardName: z.string()` is unbounded). So the route needs its own **body cap** and must reduce the name with `boardFileStem` before any use.

**Body-size cap.** Real bodies: the snapshot field JSON is 6,159 B (shortboard), 6,841 B (fish), 6,828 B (midlength), 7,661 B (longboard); the largest shipped blank record is 19,281 B JSON (it includes `rockers`, which the blank-copy schema omits). So **128 KB** is more than 6x the worst real case. Next route handlers have no body-size config (the 1 MB cap is Server Actions only); the route reads `request.body` through a counting reader and aborts at 128 KB (413), and also checks `content-length` first. Vercel's own request cap is 4.5 MB [CITED: vercel limits page] as a backstop only. The `payload` is JSON.parsed only after the cap passes; `kind` and `system` are checked against exact allow-lists before the payload is read.

**Brand read (long sheet only).** Call `resolveBrandHandoff()` (`lib/brand-server.ts:70`): it asks the one reader for `branding`, reads the shaper's own brand with the session's id, and answers `locked | premium {brand} | unreadable`. [VERIFIED: lib/brand-server.ts:70-100]. The long sheet draws **only the paper logo** (`brandLogo`, a PNG data URL via `doc.addImage(brandLogo.src,"PNG",…)` in `draw-mark-block.ts`, wrapped in a try/catch); it draws **no contact lines**, so D-06's "and contact lines" overstates what the long sheet uses today (see Findings). `unreadable` brand: recommend **refuse with the failed line** rather than hand a logo-less sheet to a shaper who has a logo. Logo limits already exist: `BRAND_LOGO_MAX_CHARS = 500_000`, `BRAND_LOGO_MAX_PX = 1024` (`lib/brand-preference.ts`). A maximum-size logo (500,000 base64 characters, about 375 KB PNG) was **not measured** (the 1.10 MB figure is the `wide` fixture); a max logo adds at most about that much and the sheet stays under 4.5 MB [ASSUMED].

**Measured sizes and times (pure builders, tsx, this Mac, load about 4; each figure is one run):**

| Board | STEP | 3D .dxf | .brd |
|---|---|---|---|
| Shortboard preset 6'2" with blank | 12.46 MB, 514 ms | 15.32 MB, 541 ms | 20 KB, 259 ms |
| Longboard preset 9'4" with blank | 16.61 MB, 504 ms | 20.24 MB, 746 ms | 30 KB, 540 ms |
| 12'0" x 31" hand-set, flat bottom | 20.95 MB, 602 ms | 25.34 MB, 960 ms | 40 KB, 987 ms |
| 12'0" x 31", Teardrop Nose Concave + Early Double Concave + Spiral Vee + 8 channels | 24.86 MB, 728 ms (350 sections) | **26.32 MB**, 950 ms (146,506 faces) | 50 KB, 1,455 ms (+128 ms for the channel-less surface; 43 sections) |

Long sheet: 0.11 MB without a logo, 1.10 MB with the `wide` fixture logo, 6-48 ms. Surface build: 86-178 ms. **Largest file measured: 26.32 MB** (the 12'0" every-cut 3D .dxf). Memory: RSS 147 MB before, 468 MB after STEP, 735 MB after the dxf in one process (each file's string plus its bytes live at once). Hobby gives 2 GB [CITED], so one build fits; **do not let two builds run at once per instance** (Vercel Fluid compute shares instances): an in-memory one-in-flight guard per account is advisable and cheap (best-effort; the DB cap is the real limit).

**4.5 MB cap.** "Function responses are limited to 4.5 MB, except for streamed responses." [CITED: https://vercel.com/docs/functions/limitations]. STEP and .dxf (12-26 MB) therefore need a `ReadableStream` body and **no `Content-Length`** [ASSUMED: whether an explicit Content-Length on a stream still counts as streamed is not stated]. This cannot be proven locally (`next start` has no cap). Proof is a deployed route: add to the go-live checklist a look with the founder's own account on a 12'0" board.

**Content-Disposition.** `boardFileStem` (`lib/models/board-file.ts:104`) replaces `/\\:*?"<>|` and control characters with spaces, trims dots, cuts to 80 characters via `Array.from`; the constant is `UNSAFE_FILE_NAME_CHARACTERS` (`:93`). It keeps `'`, non-ASCII letters and emoji. A raw non-ASCII name in a header makes `Headers` throw (ByteString), so send both: `attachment; filename="<ascii fallback>"; filename*=UTF-8''<percent-encoded>`, where the percent-encoder also encodes `'()*` (which `encodeURIComponent` leaves). Filenames: `${stem}.step`, `${stem}-3d.dxf`, `${stem}.brd`, `${stem}-long-sheet.pdf` (`longSheetFileName`). MIME: `PDF_MIME`, `STEP_MIME="application/step"`, `DXF_MIME="application/dxf"`. Also `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`.

## C. One tap in Safari

**Verdict: one tap is plausible, not proven. Build both ways behind one constant.**

What I could establish [CITED: WebKit bugzilla pages fetched this session]:
- Bug 290847 (iOS 18.4): in an installed Home Screen app, an `<a download>` or an attachment response produces an "Open in..." splash that blocks further navigation; status NEW; the only recovery is force-quit; no workaround; macOS is fine.
- Bug 275288 (iOS 17): in an installed app the blob + `download` attribute download fails silently or shows a preview; closed as MOVED to Apple's tracker, described as expected iOS UI.
- Bugs 209407 (download attribute fails silently after Add to Home Screen) and 236943 (the user is stranded in an installed PWA).
- I found **no iOS-specific confirmation** that a form POST into a hidden iframe with an attachment response works; one Apple forum report says `target=_blank` arrived as GET on iPadOS 18.2.
- In-repo: printouts on iPhone open a PDF tab (Share, Print), not a download (quick 261202-v6c), so **there is no in-repo proof that a file download works from the Home Screen app**; `components/download.ts`'s header documents the rule: the save must start inside the tap (blob, hidden `<a download>`, click, revoke after 60 s).

**Design (both built, the `PRO_FILE_DELIVERY` constant picks):**
- *One-tap:* inside the click handler, create a hidden `<iframe name=pf-<token>>` and a `<form method="post" target="pf-<token>" action="/api/pro-files">` with hidden fields, `form.submit()` synchronously (inside the gesture). "Preparing..." is driven by polling `document.cookie` for `pro-file-<token>` every ~250 ms; a **45 s timeout** [ASSUMED] gives the failed line (and "Needs a connection..." when `navigator.onLine === false`, checked at the tap and at the timeout). The response sets the cookie at headers time, which is after the build finished (the route builds fully before streaming), so "done" means the file exists and is starting to arrive.
- *Errors in one-tap:* a non-attachment error response is same-origin in the iframe, so the page can also read the cookie code; the cookie is the contract (`err:cap:<minutes>`, `err:signin`, `err:tier`, `err:busy`, `err:bad`, `err:unreadable`, `err:fail`).
- *Counts for the done lines:* `exportStepDone(file, sections)` and `exportDxfDone(file, slices, faces)` need the writer's counts. A frame POST cannot read the body, so counts travel in the cookie value (`ok:350`, `ok:146506:...`) or the done line drops them. **Plan consequence:** keep counts in the cookie value; the long sheet and .brd need none.
- *Two-tap fallback:* "Make" = `fetch` + `FormData`, response `blob()` held in a ref (the .brd flow's pattern), a second "Save" tap calls `download(...)` from memory. It needs the whole file in phone memory (26 MB worst case) [ASSUMED fine on a current iPhone].
- Neither way may make a file ahead of the tap (D-01).

**Test strategy:** Playwright can prove both paths on WebKit emulation (the form and cookie logic, the lines) but **an emulated phone does not count (D-14)**: the founder's real iPhone (Safari and Home Screen app) decides which constant ships.

## D. The interim switch state (D-11)

**Finding that makes it small:** the reader's switch is one boolean, and the "off" answer already has the right shape. [VERIFIED: lib/entitlements/reader.ts:85-94]
```ts
function todayAnswer(grant: TierId | null): Entitlements {
  const pro = grant === "high";
  const todayPro: readonly FeatureId[] = TODAY_PRO_FEATURES;
  return {
    tier: pro ? "high" : "free",
    live: false,
    has: (feature) => Object.hasOwn(FEATURES, feature) && (todayPro.includes(feature) ? pro : true),
    limits: { savedBoards: null, privateBoards: pro ? null : 0 },
  };
}
```
and the switch [VERIFIED: reader.ts:121-123]: `export function switchIsOn(flag: string | undefined, vercelEnv: string | undefined): boolean { return flag === "1" && vercelEnv !== "preview"; }` wrapped at `lib/entitlements-server.ts:64-66` (`function tiersLive(): boolean { return switchIsOn(process.env.SHAPER_TIERS_LIVE, process.env.VERCEL_ENV); }`). `TODAY_PRO_FEATURES` is `private-boards, private-by-default, branding, long-sheet, step-export, dxf-export, shop-logo` [VERIFIED: lib/entitlements/tier-table.ts:75-83, `export const TODAY_PRO_FEATURES = [ "private-boards", "private-by-default", "branding", "long-sheet", "step-export", "dxf-export", "shop-logo", ] as const`]. Every other feature (including `brd-export`, `brd-open`, `photo-trace`) is open to everyone today, signed out included.

**The interim answer** = `todayAnswer` with "pro" meaning *signed in*, except `private-by-default`, which needs the record's high grant:
- signed in: every `TODAY_PRO_FEATURES` entry true except `private-by-default` (true only if `grant === "high"`); `limits.privateBoards: null`.
- signed out: `todayAnswer(null)` exactly (so `brd-export` and `brd-open` stay open, D-07).
- the reader needs one new input, `signedIn: boolean` (the wrapper knows `userId`).
- **Anywhere a different account's tier is read** (the Shop's logo via `ownerEntitlements(record)`, `lib/db/shop-logo-queries.ts`'s left join) the board's owner is by definition a signed-in account, so the owner call must pass `signedIn: true` or non-marked owners' logos would silently not show in the Shop during the interim (D-11 says "have their logo shown in the Shop").

**Recommended spelling:** one variable, three exact values: `SHAPER_TIERS_LIVE=1` -> on; `SHAPER_TIERS_LIVE=interim` -> interim; anything else (unset, empty, `0`, `true`) -> off. Preview is forced off for *every* value (`vercelEnv !== "preview"`, D-17). Replace `switchIsOn(): boolean` with `switchMode(): "off" | "interim" | "on"` and change `entitlementsFor({switchOn})` to `{mode, signedIn}`; `ownerEntitlements` passes `signedIn: true`. Reasons: one place to read, one value in the Vercel settings table (`25-GO-LIVE-CHECKLIST.md`), no way to set two variables inconsistently, and an unrecognised value fails safe to off. A second variable (`SHAPER_TIERS_INTERIM=1`) would allow "on + interim" combinations that mean nothing.

**Dev picker view:** add a fifth choice to `TIER_VIEWS` named e.g. `"live-interim"` ("As the live site will be until charging starts"), parallel to the existing `live-today` (which "answers from the real record as if the switch were off", reader.ts rule 3). Its handling in `entitlementsFor` is one more branch; `components/tier-picker.tsx` gains a row. A view is cookie-only and enabled only when `NODE_ENV !== "production"` and `SHAPER_TIER_PICKER === "1"`.

**Pins.** Both Playwright configs pin `SHAPER_TIERS_LIVE: "0"` (and `SHAPER_TIER_PICKER: "1"` in the dev one); the prod config drops the dev block and pins only `"0"` (read this session). Keep both pinned to `"0"`. An interim e2e spec drives the new picker view (signed out, so it proves the *view*, not the signed-in rule); the real-env spelling (`interim` -> mode) and the signed-in/out/owner answers are proven by unit tests of the pure functions and of a source-scan test that the only readers of `SHAPER_TIERS_LIVE` are `lib/entitlements-server.ts` and `reader.ts`.

**Consumers needing a grep before the plan is final:** `.live`/`.tier` consumers outside the reader and the handoff: my grep over `app`, `components`, `lib` (non-test) found only `components/entitlements-provider.tsx:60` (limits) and `lib/billing/founders-guard.ts:88`. `live: false` in the interim answer is acceptable for the handoff, but the tier-locked UI copy that reads `live` (if any) should be re-checked when planning [ASSUMED none].

## E. The 25-an-hour cap

**Recommendation: a Postgres table (migration 0022), signed-in cap exact to within the in-flight window; the Contact-style in-memory limiter for the signed-out .brd per connection.**

Why not in-memory for signed-in: `lib/contact/rate-limit.ts` states it itself: "Vercel may run several copies of the server at once, and each keeps its own memory, so a visitor could get a few more than five if their sends land on different copies" [VERIFIED: lib/contact/rate-limit.ts header]. For a founder-chosen 25 on a paid feature that overshoot is a visible inconsistency, while a database read costs one HTTP round trip (about 10-30 ms [ASSUMED]) against a 0.5-1.5 s build.

**Table (additive, nullable-free, production migrated first per CLAUDE.md):**
```sql
CREATE TABLE "pro_file_events" (
  "id" bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  "clerk_user_id" text NOT NULL,
  "kind" text NOT NULL,
  "made_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "pro_file_events_user_time_idx" ON "pro_file_events" ("clerk_user_id","made_at" DESC);
```
Allow-list for `kind` lives in code, never a CHECK (the `account_entitlements` convention, schema.ts header). Migration 0022 follows `0021_account_entitlements.sql` (`ls drizzle`: last is `0021_account_entitlements.sql`); `npm run db:generate` writes it.

**The check (one read before building) and the record (one write after the file exists):**
```sql
-- before building: how many in the last hour, and when the 25th-most-recent one drops out
SELECT count(*)::int AS n,
       (SELECT made_at FROM pro_file_events
         WHERE clerk_user_id = $1 AND made_at > now() - interval '1 hour'
         ORDER BY made_at DESC OFFSET 24 LIMIT 1) AS frees_at
FROM pro_file_events WHERE clerk_user_id = $1 AND made_at > now() - interval '1 hour';
-- wait minutes = ceil(extract(epoch FROM (frees_at + interval '1 hour' - now())) / 60)  (computed in SQL: uses the database's clock)

-- after the builder returned (D-08: only a made file counts), in one db.batch:
INSERT INTO pro_file_events (clerk_user_id, kind) VALUES ($1, $2);
DELETE FROM pro_file_events WHERE clerk_user_id = $1 AND made_at < now() - interval '1 day';
```
`db.batch` is Neon HTTP's only atomic multi-statement path (`lib/db/client.ts`: `drizzle(sql, { schema })`; no `db.transaction`). The check-then-insert pair is not atomic, so under N truly concurrent requests the count can overshoot by up to N-1; the per-account one-in-flight guard and the 25 limit make that at most a couple of files, which is inside D-08's tolerance ("a few over" was the complaint about *memory*). A fully race-free single statement (`INSERT ... SELECT ... WHERE count < 25`) cannot work here because the row must only be written *after* the build, so the plan states the tolerance instead of pretending.

**Failure policy:** the entitlement check fails **closed** (unreadable -> 503). The cap read failing is abuse protection, not entitlement, so it fails **open** (build the file, log nothing identifying) [ASSUMED policy; flagged as an open question for the founder]. A failed cap *write* after a built file hands the file anyway.

**Account deletion:** `accountDeletionStatements` (lib/db/account-deletion.ts) lists every owner-scoped delete and `lib/db/account-deletion.test.ts` has a schema scan that fails when a table with `clerk_user_id` is missing from it [VERIFIED: account-deletion.ts header "Every table in lib/db/schema.ts with a clerk_user_id column belongs here"]. So 0022's table **must** be added to `accountDeletionStatements` (and the `AccountDataDeleted` shape), or that test fails; this is a task, not a surprise.

**Signed-out .brd per connection:** reuse the pure limiter's shape. [VERIFIED: lib/contact/rate-limit.ts] `takeContactSendSlot({store, key, nowMs, limit, windowMs, maxVisitors})`, `contactVisitorKey({forwardedFor, realIp})`, constants `CONTACT_SEND_LIMIT = 5`, `CONTACT_SEND_WINDOW_MS = 60 * 60 * 1000`, `CONTACT_SEND_MAX_VISITORS = 10_000`, `CONTACT_VISITOR_KEY_MAX = 64`, `CONTACT_VISITOR_UNKNOWN = "unknown"`. Generalise it (rename to a neutral `lib/rate-limit/visitor-window.ts`, keeping the Contact exports as wrappers so its tests stay green) and use 25 an hour for `.brd` per connection (the founder gave no separate number: open question O1). Signed-out files are tiny (20-50 KB) so the in-memory leak is harmless. Headers: the Contact form reads `x-forwarded-for` then `x-real-ip` (`lib/contact-server.ts:54-55`); [ASSUMED] Vercel overwrites `x-forwarded-for` so it cannot be spoofed by the client. Callers behind one shared address share a key (documented limit). The brand stand-in's pretend-high signed-out visitor gets a fixed cap key (dead in production).

**D-09's line:** `You've made a lot of files in the last hour, try again in ${m} minute${m===1?"":"s"}.` computed from `frees_at` (never from a client clock); minutes are rounded **up**, minimum 1.

## F. The shared surface (`lib/export/design-surface.ts`) and byte identity

The pipeline to extract is the first lines of `shopWireModel` [VERIFIED: lib/shop/shop-wire.ts:25-41]:
```ts
const geometry = buildOutline(fields.outline);
const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
const placement = designFinPlacement(fields);
const board = designBottomBoard(fields.outline, geometry, profile, placement);
const rails = deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness);
const sections = designCrossSectionInput(geometry, profile, rails, fields.outline.length, { bottom: fields.bottom ?? DEFAULT_BOTTOM, board });
const surface = buildBoardSurface({ sections, geometry, rockerAt: profile.rockerAt });
```
**Byte-identity proof (measured).** I transcribed the 3D page's store chain memo by memo from `components/design/design-store.tsx` (`resolveWingStations(holdOutlineToLength(...))`, `outlineForFins`, `prepareBoardBlank`, `buildBoardProfile`, `deriveEffectiveFins`, `computeFinPlacement`, `designBottomBoard`, `designCrossSectionInput`) and compared its `BoardSurface` against the server pipeline applied to the snapshot on **151 fixture boards** (`phase16SurfaceBoards()` 102 + `phase17ChannelBoards()` 49). Result: **0 surfaces differ** (`positions` and `indices` compared with `Object.is`). Reasons it holds: the snapshot's `outline` is the page's already-resolved outline (`designSnapshotFields` stores `outline: resolvedOutline`), and a snapshot carries the blank's rows by value, so the server needs **no database read** for the high-resolution blank data. A permanent test should keep that proof (fixtures: the two named above).

Facts the planner must carry:
- `system` (units) is **not** in the snapshot: the page sends it (validated against `"imperial" | "metric"`) or the server reads it from preferences; recommend the page sends it, because it is what the shaper is looking at, and only the long sheet and the file names use it.
- The .brd needs the **channel-less surface** (`brdFileBottom`) plus `bottomStations` and `brdFinFields(finPlacement, finSystem)`: all derivable from the snapshot fields. Measured cost: +128 ms for the second surface on the 8-channel board.
- Long-sheet `wings` need `wingFinEdges(designFinPlacement(fields).marks)`; `dims` = `{length, widePointWidth, centerThickness, noseWidth12in, tailWidth12in, widePointOffset, volumeLitres, wings}` from `summarizeDesign`/the geometry as `export-preview-dialog.tsx` computes them (`marks = computeTemplateMarks(outlineGeometry, placedWings(outline.wings ?? [], outlineGeometry))`).
- `lib/export/cad-files.test.ts` already has a `surfaceOf(fields)` identical to this chain; the extraction replaces it.

## G. jsPDF on the server, and the wave-1 spike

Facts: jspdf's `package.json` `exports` maps `node` to `dist/jspdf.node.min.js` and `browser`/`default` to `dist/jspdf.es.min.js`; the node build requires canvg, dompurify, fast-png, fflate, fs, html2canvas, path (canvg, html2canvas, dompurify are installed) [VERIFIED: node_modules/jspdf/package.json]. jspdf is **not** in Next's auto-externalised list (`server-external-packages.jsonc`) and `next.config.ts` has no `serverExternalPackages`. I ran `buildLongSheetPdf` (with a PNG logo through `addImage`) under tsx: it works (6-48 ms). Whether the **bundled** server build (Turbopack `next build`, and webpack dev in a worktree) resolves the node entry and its optional requires is **not proven**.

**Spike task shape (wave 1, first task, two outcomes):**
1. Add a throwaway route that imports `buildLongSheetPdf` and returns a PDF; run under `IS_WEBPACK_TEST=1 npm run dev` (worktree) and `npm run build` from the **main checkout** (Turbopack). Confirm the PDF opens and contains the logo.
2. If either bundler fails, add `serverExternalPackages: ["jspdf"]` to `next.config.ts` and re-run both. Keep that line only if needed.
3. Record the answer in the plan's SUMMARY; the route task depends on it. Nothing else in the phase needs the spike, so it must not block the surface/validator/cap tasks.

## H. Belly bottoms and Symmetrical (50/50) rails (measurement only)

**Method.** Scratch scripts (not committed) read the sample files **read-only** from `~/Downloads` (never copied, never named here), ran the app's own `brdLookFromBytes`, and rebuilt the rail comparison with `brdRailBoard`, `brdRailsSpec`, `brdOurRailHalf`, `brdRailLineGap` (`lib/geometry/brd-rails.ts`). There are **13** distinct scrambled sample files (six more are decrypted twins, dropped), not twelve; S11 and S12 are curve-test files, not boards (their 55.49 mm miss is a test shape, not a rail).

Table 1: what the import chooses today (the fit's own answer; machine time 1.5-9.5 s each).

| File | Length | Opens with Symmetrical | Fit's widest rail miss (mm) | Centre section best miss, belly or fitted bottom, Sym off / on (mm) |
|---|---|---|---|---|
| S1 | 6'10" | no | 1.67 | not run |
| S2 | 6'2" | no | 2.08 | 1.68 / 2.15 |
| S3 | 6'4" | no | 1.20 | not run |
| S4 (the log) | 9'1.6" | no | 1.64 | **1.48 / 3.98** |
| S5 | 5'7" | no | 0.93 | not run |
| S6 | 6'4" | no | 1.42 | not run |
| S7 | 6'2" | no | 2.52 | not run |
| S8 | 6'2" | no | 2.52 | not run |
| S9 | 9'2" | no | 2.20 | 2.48 / 2.58 |
| S10 | 7'2" | no | 1.76 | 0.72 / 2.72 |
| S11, S12 | curve tests | no | 55.49 (not boards) | n/a |
| S13 | 9'0" | **yes, all three rails** | 4.98 | 8.51 / **0.83** |

Table 2: the diagnostic the to-do asked for. For the centre section, the **best** each combination can do after a grid over Family (1-5), Ratio (20-80 by 5), Deck Profile (75-100 by 12.5) and both tuck boxes, with the same bottom: belly (the fit's bottom) or flat, Symmetrical off or on.

| File | belly, Sym off | belly, Sym ON | flat, Sym off | flat, Sym on |
|---|---|---|---|---|
| S4 (the log) | 1.48 | **3.98** (miss at the bottom, 54 mm in) | 9.66 | **1.48** (identical settings to belly + off) |
| S9 | 2.48 | 2.58 | 5.11 | 2.56 |
| S2 | 1.68 | 2.15 | 3.77 | 4.39 |
| S10 | 0.72 | 2.72 | 0.72 (no bottom cut here) | 2.72 |
| S13 | 8.51 | 0.83 | 8.51 (no bottom cut here) | 0.83 |

**Verdict: YES, double-counting, on the log file (S4).** On S4 a flat bottom with Symmetrical rails and a belly with ordinary rails each reach the file's centre section to **1.48 mm** (with the very same Family/Ratio/Deck settings), while a belly **and** a Symmetrical rail together can do no better than **3.98 mm**, with the miss sitting on the underside 54 mm (about 2 1/8") in from the rail. That is the to-do's own 4.0 mm. The belly's rail lift and the Symmetrical tuck each take the foam off the same spot; the file shows one rise, the model draws two. **Widest miss: 3.98 mm (S4), 2.5 mm worse than either alone.** S9 shows no extra (2.58 against 2.48); S2 and S10 are mild (0.5 and 2.0 mm). S13 (a board that really is Symmetrical, with no bottom cut) opens Symmetrical correctly.
Round trip on the app's own longboard: with Symmetrical rails on a flat bottom the export re-imports as a **belly with ordinary rails** (centre miss 0.50 mm), i.e. the log's 50/50 rail is claimed by the bottom first, exactly the order effect `brd-rails.ts`'s header describes ("a bottom read first takes a soft 50/50 rail for a belly"). With a belly **and** Symmetrical rails the import recovers Symmetrical (rails-first order, 1.08 mm), but that is the same code on both sides, so it proves the fit finds it, not that the foam is right.

**This comes back to the founder before any plan touches geometry** (CONTEXT, Folded Todos). Phase 26 must not change `lib/geometry/*` here. See Open Questions O3.

## I. The 17 iPhone-only failures

**Count.** The named ids in `25-08-SUMMARY.md` and the to-do are b1, b6, b7, b9, b10, b13, b14, b15, b18, b31, b23, b24, b38, b32, b33 = **15** in `e2e/brd-fit-preview.spec.ts`, plus `e2e/shop-logo.spec.ts:119` (l5) and `e2e/tip-below-center.spec.ts:35` = **17**. CONTEXT.md's "fourteen... and one more named in 25-08-SUMMARY" is a miscount of the same list: there is no extra test beyond the 15 (25-08's summary line also says "14 x" and then lists 15 ids). `viewer-toolbar.spec.ts:233` (iPhone) and `open-board-reload.spec.ts:168` (computer) are load flakes that pass alone, not among the 17.

**Facts.** The iPhone project is `devices["iPhone 14"]` (WebKit) and the Android one `devices["Pixel 7"]` (Chromium) [VERIFIED: playwright.config.ts:122-123]. The 15 fail only on the iPhone project and only under the webpack dev server (the executor-worktree setup, `IS_WEBPACK_TEST=1`); on the main checkout under Turbopack two of them passed in 35 s (to-do, 2026-12-15); they fail identically at the base commit `fe7d608d` (25-08) and at Phase 22's base `da305a1a` (to-do). The failures: `expect(dialog).toBeVisible()` not satisfied in the default wait (the `expect` block in `playwright.config.ts:115-120` sets only `toHaveScreenshot`, so the default `expect` timeout applies [ASSUMED: Playwright default 5 s]) with the page parked at "Reading the file..."; l5: `page.goto("/shop")` "is interrupted by another navigation to /"; tip-below-center: the 30 s test timeout with the Pick a Blank dialog never reading hidden.

**Likely cause (ranked; none proven because Playwright was not run):**
1. **The fit is CPU-bound and slower than the 5 s wait on WebKit under the unoptimised webpack dev bundle.** Measured here: the full import fit takes 1.5-9.5 s *natively in node* on this machine for these files (9 ft boards 8.7-9.5 s); JavaScriptCore under dev builds with source maps is plausibly 2x or more slower, and Chromium (V8) on Android is faster, which matches "iPhone only". The symptom "still at Reading the file..." means neither `onmessage` nor `onerror` had fired yet, i.e. slow, not hung [ASSUMED]. tip-below-center near a 30 s limit (memory note) fits the same story for the 230-blank picker.
2. **WebKit module-worker start under webpack dev** (hang, not slow). Cannot be told apart from (1) without a trace.
3. l5 is a different mechanism: a dev-server navigation race (a redirect or HMR reload to `/` interrupting `goto("/shop")`), webpack-only [ASSUMED].

**Task order (the diagnosis is cheap and decides the rest):**
1. Wave 0: run b1 on the iPhone project alone with `--trace on`, with the worker's `performance.now()` bracket around `brdLookFromBytes` logged, and the dialog wait raised to 60 s once. Read the trace: slow (a number above 5 s) or never.
2. If slow: raise the dialog waits in the spec's own helper (`dialogOf`/`pickFile` flow, spec lines 157-168) to a named constant (e.g. 60 s) and give tip-below-center and l5 their own explicit waits/retries; then rerun on all three projects. The unit-level answer is unchanged. This is a test-only change and "a written reason that the cause is this machine's test browser" (D-13) is the fallback for any that still fail, **checked on the founder's real iPhone**.
3. If never: debug the worker on webpack (the `new Worker(new URL("./brd-look.worker.ts", import.meta.url), { type: "module" })` path at `open-board-file.tsx` about line 160) after this phase's split has removed the writer from the worker's graph (it shrinks the bundle but will not fix a CPU-bound fit).
4. Sequence this **after** the writer split (the spec file is being rewritten anyway for the server-made .brd) and **before** go-live.

## J. What stays green and what changes

**Stays green (not to be edited except for a deleted import):** every `lib/geometry/*` and golden-fixture suite; `lib/export/step.test.ts`, `dxf.test.ts`, `cad-files.test.ts` (the builders are unchanged), `brd.test.ts` and the .brd import suites (`brd-fit-preview.test.ts`, `brd-nose-roll.test.ts`, etc.: they import `brd.ts` writer helpers directly from tests, which is fine in node); `lib/contact/rate-limit.test.ts` (if the limiter is generalised, keep the Contact exports and the test untouched).
**Changes:**
- `lib/export/pro-files-source.test.ts`: flips (section A).
- `lib/entitlements/*.test.ts` (reader, tier table, purity): new `signedIn`/mode cases; `purity.test.ts` must still show `reader.ts` importing only the tier table.
- `lib/entitlements/server-trust.test.ts`: its "unreadable tier" scan covers **Server Action files only** (`file.path.startsWith("app/actions/")` / `actions.ts`, line 482). Phase 25's WR-04 remainder: extend it (or add a sibling scan) to cover `app/api/**/route.ts` files that call `resolveEntitlements`: each must check `unreadable`/use `entitlementsOrThrow` before reading `entitlements`, with an "invented violation" fixture like the existing ones (`app/actions/invented.ts` pattern).
- `lib/db/account-deletion.test.ts`: the new table.
- `lib/shop/shop-wire.ts` tests: the extraction must leave the Shop's wire output unchanged (an existing test; add the identity test of F).
- E2E rewrites (the worker is gone, the build-ahead states change): `e2e/pro-files.spec.ts` (uses `brandStandIn(page,"wide")` and asserts on worker/builder requests via `isBuilderRequest`, `waitForStep`, `page.waitForEvent("download")`, `readStep`/`readDxf`), `e2e/long-sheet.spec.ts` (378 lines), `e2e/three-d-export.spec.ts` (801 lines), `e2e/prod/long-sheet-locked.spec.ts` (53), `e2e/brd-fit-preview.spec.ts` (1,705 lines; the .brd is now server-made), `e2e/board-lock-screens.spec.ts`, `e2e/tier-picker.spec.ts`, `e2e/prod/tier-picker.spec.ts`, `e2e/prod/brand-stand-in.spec.ts`. The Playwright suite is **signed out** under fake Clerk keys, so a Pro route test needs the stand-in's pretend-high identity (dev/test builds only, dead in production) or the picker's "high" view; signed-in behaviour (the DB cap) is covered by unit tests with the store passed in plus a dev-database read-back script at go-live (like `scripts/check-preference-columns.ts`).

## K. Go-live checklist extension (`25-GO-LIVE-CHECKLIST.md`)

Add, in order, following the file's existing steps (check columns, `MIGRATE_ENV_FILE=<file> npx --no-install drizzle-kit migrate`, check again, the hand-mark move and `--check`, repeat the move right before the push, delete the file, push on the founder's word, live look):
1. Migration **0022** (`pro_file_events`) joins the migrate step; the column check script (`scripts/check-preference-columns.ts`) learns the new table's four columns; the `drizzle migrations recorded:` count rises by one more.
2. Vercel settings table: `SHAPER_TIERS_LIVE=interim` set in **Production** for the day 25 + 26 go live; Preview stays unset (forced off anyway); Development `1` unchanged; `SHAPER_TIER_PICKER` stays unset in Production and Preview. Note the rollback: setting it back to unset (off) restores today's site, and the 25 rollback story still holds.
3. Before setting `interim`: a **Preview deploy look** with the founder's own Pro account, a 12'0" board, all four files, to prove the streaming past 4.5 MB on the real platform (the one thing local runs cannot show). [ASSUMED feasible: Preview is forced off, so the founder's own hand-marked/owner account has Pro under "off".]
4. Live look (after deploy) adds: STEP, .dxf, long sheet and .brd save from Chrome and Safari on a computer, Safari on his iPhone and the Home Screen app (D-14), "Preparing..." and the failed line, the cap line (temporarily by a low test number is not possible in production; instead by reading the table), and the offline line.
5. Delete the founder's file; the `.env.production*` trap note repeats.
6. Reminder that charging is a later, separate flip from `interim` to `1`.

## L. Security domain (ASVS L1)

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | Clerk session via `auth()` in the route; no custom auth. |
| V3 Session Management | yes | Clerk's; the route sets only a non-sensitive result cookie (counts and a code). |
| V4 Access Control | yes | The one reader (`resolveEntitlements`), fail closed on unreadable; owner id from the session only. |
| V5 Input Validation | yes | Allow-listed `kind` and `system`, 128 KB body cap, `parseSnapshot` (Zod), `boardFileStem` for the name. |
| V8/V12 Files | yes | Server-generated bytes only; sanitized filename; `nosniff`; no user file is ever stored. |
| V11 Business logic | yes | The 25-an-hour cap; one build in flight per account. |
| V13 API | yes | POST only; JSON/forms only; no CORS headers added (same-origin form). |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| T1 A free account POSTs `kind=step` directly | Elevation | route calls `resolveEntitlements().has(feature)`; refuse 403; test for each kind x tier x mode |
| T2 Tier unreadable (database hiccup) treated as free-or-pro | Elevation/DoS | unreadable -> 503, nothing built, never the free answer; scan test covers route handlers |
| T3 Interim mode leaks to Preview or the browser | Elevation | Preview forced off for every value; the setting is server-only, never `NEXT_PUBLIC_`; unit test of the spelling |
| T4 A client bundle still carries a builder (developer tools lift it) | Elevation | import-graph test + a built-chunk grep; worker entries included |
| T5 Oversized or hostile body (5,000,000-char name, deep JSON) | DoS | 128 KB counting reader, 413; `parseSnapshot`; name cut by `boardFileStem` |
| T6 Header injection / ByteString throw via the board name | Tampering | sanitized stem, RFC 5987 encoding with ASCII fallback, no raw name in a header |
| T7 Cap bypass by parallel requests | DoS | DB count + one-in-flight guard; documented N-1 tolerance |
| T8 Cap bypass signed-out via spoofed `x-forwarded-for` | DoS | [ASSUMED] Vercel overwrites the header; .brd is 20-50 KB; same assumption as Contact |
| T9 Memory exhaustion by many concurrent 26 MB builds | DoS | one-in-flight per account (best effort), Vercel instance memory limits, 25 an hour |
| T10 A logo the shaper never uploaded appears on a file | Info disclosure | brand read with the session's own id only (`readBrandPreference(userId)`); payload never carries a logo |
| T11 The result cookie leaks something | Info disclosure | value is counts or a short code only; `SameSite=Lax`, path-scoped, 60 s |
| T12 CSRF: another site auto-POSTs a form that makes the signed-in shaper spend cap slots | Tampering/DoS | `SameSite=Lax` Clerk cookie does not accompany cross-site POSTs [ASSUMED]; additionally check `Origin`/`Sec-Fetch-Site: same-origin` and refuse otherwise |
| T13 Free back door through the interim spelling being left on | Elevation | the checklist step and a loud line in the settings table; the interim answer never grants `private-by-default` |

## M. Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (node env, `lib/**/*.test.ts` and `components/**/*.test.ts`) and Playwright (`e2e/`, signed out under fake Clerk keys) |
| Config file | `vitest.config.ts`, `playwright.config.ts`, `playwright.prod.config.ts` |
| Quick run command | `npx vitest run lib/export lib/entitlements lib/pro-files lib/db` |
| Full suite command | `npm test` (unit), then `npm run test:e2e` (browser; one full run per phase before the push, scoped gates per wave) |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SRV-01 | no client file or worker reaches a builder | unit (graph walk) | `npx vitest run lib/export/pro-files-source.test.ts` | exists, rewritten |
| SRV-01 | built client chunks contain no builder strings | build proof | custom script after `next build` (main checkout) | Wave 0 |
| SRV-01 | each kind x tier x mode answer (free/low/high, off/interim/on, signed in/out, unreadable) | unit | `npx vitest run lib/pro-files/*.test.ts` | Wave 0 |
| SRV-01 | server surface == page surface on 151 boards | unit | `npx vitest run lib/export/design-surface.test.ts` | Wave 0 |
| SRV-01 | file bytes equal the earlier browser builders' output | unit | `npx vitest run lib/pro-files/bytes-identity.test.ts` | Wave 0 |
| SRV-01 | cap: 25th passes, 26th refused with the right minutes; refusals do not count; wait is rounded up | unit (store passed in) | `npx vitest run lib/pro-files/cap.test.ts` | Wave 0 |
| SRV-01 | Content-Disposition for apostrophes, non-ASCII, emoji, 80+ chars | unit | `npx vitest run lib/pro-files/headers.test.ts` | Wave 0 |
| SRV-01 | the route, one-tap and two-tap, the lines, the offline line | e2e | `PW_PORT=<n> npx playwright test e2e/pro-files.spec.ts` | rewritten |
| SRV-01 | a production build serves a 12'0" STEP whole (> 4.5 MB) | e2e prod | `npm run test:e2e:prod` | Wave 0 |
| SRV-01 | real iPhone Safari + Home Screen app | human | the founder (D-14) | human checkpoint |

### Sampling Rate
- **Per task commit:** the quick command above plus the touched spec.
- **Per wave merge:** `npm test` and the phone projects of the touched specs.
- **Phase gate:** full `npm test`, `npm run test:e2e:prod`, the full browser suite once (read its EXIT line in its own call), then the founder's device check.

### Wave 0 Gaps
- [ ] `lib/export/design-surface.ts` + its identity test (reuses `phase16SurfaceBoards`, `phase17ChannelBoards`)
- [ ] `lib/pro-files/*` (parse, headers, cap, errors) and their tests; a fake cap store
- [ ] the jsPDF spike (section G)
- [ ] migration 0022 + schema + `accountDeletionStatements` entry
- [ ] the route-handler scan extension of `server-trust.test.ts`
- [ ] a built-chunk grep script for the production build
- [ ] decision on `server-only` alias for Vitest (not required if the graph-walk test is kept)

## Edge Coverage (for the SPEC)

| Category | Requirement | Status | Resolution / Reason |
|---|---|---|---|
| Authorization | A free or signed-out caller cannot obtain any Pro file by calling the route directly | resolved | The reader's `has(feature)` per kind, section B; tests per kind x tier x mode |
| Authorization | An account whose tier could not be read is refused, never served as free or pro | resolved | 503 + scan-test extension (section J) |
| Authorization | Interim state: signed-in gets the four files, `private-by-default` only with a high grant, signed-out keeps .brd only | resolved | Section D, one `switchMode` |
| Authorization | A board owner's tier read for the Shop logo follows the interim rule | resolved | `ownerEntitlements` passes `signedIn: true` |
| Input | Body over 128 KB, unknown `kind`, bad `system`, malformed JSON, invalid snapshot, huge board name | resolved | Counting reader, allow-lists, `parseSnapshot`, `boardFileStem` |
| Input | A 12'0" board with every cut and 8 channels arrives whole | resolved | Measured 26.32 MB .dxf, streamed |
| Input | Board name with apostrophe, accents, emoji, over 80 characters | resolved | RFC 5987 + ASCII fallback |
| Volume | The 26th file in an hour is refused with the wait in minutes; refusals and failures do not count | resolved | Section E |
| Volume | Two builds at once for one account | resolved | one-in-flight guard, N-1 tolerance documented |
| Failure | The tier read, the cap read, the brand read or the builder fails | resolved | tier/brand: refuse (fail closed); cap read: fail open (flagged O2); builder: 500 with `err:fail`, nothing counted |
| Failure | No connection | resolved | "Needs a connection..." line at the tap and at the timeout (D-04) |
| Failure | A very slow connection exceeds `maxDuration` mid-download | unresolved | 60 s is [ASSUMED] enough; the founder's real-iPhone check on a 12'0" board decides (maybe 120 s) |
| Platform | One tap saves on iPhone Safari and the Home Screen app | unresolved | Cannot be proven here; both ways built behind `PRO_FILE_DELIVERY`; the founder decides (D-01, D-14) |
| Platform | Vercel streams past 4.5 MB | unresolved | Docs cited; proven only by the Preview/live look (section K) |
| Platform | jsPDF bundles under Turbopack and webpack | unresolved | Wave-1 spike (section G) |
| Consistency | Server file equals what the browser used to build | resolved | 0 of 151 surfaces differ; add a bytes-identity test per kind |
| Privacy | The long sheet's logo comes only from the caller's own brand | resolved | `resolveBrandHandoff`, never the body |
| Compatibility | The app's own board file and every other print stay free and in the browser | resolved | out of scope by CONTEXT; the graph test must not forbid their modules |
| Teardown | Deleting an account removes its cap rows | resolved | `accountDeletionStatements` entry |

## Prohibitions (for the SPEC)

| Prohibition (must-NOT statement) | Requirement | Status | Verification / Reason |
|---|---|---|---|
| The route must NOT read the tier from the request (body, header or cookie other than the reader's) | SRV-01 | resolved | source-scan test: the route imports only `resolveEntitlements`/`entitlementsOrThrow` for the tier |
| The route must NOT serve any file when the tier was unreadable | SRV-01 | resolved | extended server-trust scan + unit test |
| The route must NOT use `auth().protect()` | SRV-01 | resolved | existing `lib/auth/open-access.test.ts` |
| No `"use client"` file or worker may import (directly, dynamically or by `new URL`) a server-only builder | SRV-01 | resolved | graph-walk test + built-chunk grep |
| No file may be built before the tap, nor on a board change | SRV-01 | resolved | e2e: network log shows no `/api/pro-files` request until the tap |
| The page must NOT send the logo or contact lines | SRV-01 | resolved | route parses an allow-list of fields; test that extra fields are ignored |
| A refused request, a failure or a cap hit must NOT use up a cap slot | SRV-01 | resolved | cap unit test |
| The interim state must NOT make `private-by-default` true for a non-high account, and must NOT apply on Preview | SRV-01 | resolved | reader unit tests incl. `vercelEnv: "preview"` |
| The setting must NOT be a `NEXT_PUBLIC_` variable or reach the browser | SRV-01 | resolved | source-scan like the existing switch scan |
| The phase must NOT change `lib/geometry` rail or bottom maths (belly/Symmetrical) without the founder's ruling | SRV-01 | resolved | plan review; O3 |
| The phase must NOT add a package | SRV-01 | resolved | `package.json` diff empty |
| Agents must NOT run the production migration, name the founder's connection file or push | SRV-01 | resolved | CLAUDE.md Database section; checklist is the founder's |

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Who may have a file | a tier lookup in the route | `resolveEntitlements` + `entitlementsOrThrow` | the one reader; fail-closed semantics already built |
| Snapshot validation | a second schema | `buildSnapshot` + `parseSnapshot` | identical strictness to a save (D-05) |
| Per-visitor limiter | a new algorithm | the pure Contact limiter's shape | proved with a pretend clock |
| Safe file names | a regex | `boardFileStem` + RFC 5987 encoder | one rule for the whole app |
| Brand/logo read | a new query | `resolveBrandHandoff()` | already tier-gated |
| Streaming | a custom chunk protocol | `ReadableStream` over the bytes | platform exemption from 4.5 MB |
| The save in a tap | new Safari tricks | `components/download.ts`, the form POST | documented rule |

## Common Pitfalls

### Pitfall 1: Handing out a file when the tier read failed
**What goes wrong:** a database blip answers free (or worse, pro). **How to avoid:** use `unreadable`; scan test over route handlers. **Warning signs:** a route that reads `.entitlements` without `unreadable` in sight.

### Pitfall 2: A builder still in a client chunk through a type or shared helper
**What goes wrong:** the import chain from `brd-read.ts` -> `brd-preview.ts` -> `brd.ts` quietly keeps the writer on the home page. **How to avoid:** the split in A and the graph test including `new URL` worker edges.

### Pitfall 3: Counts lost in the one-tap path
**What goes wrong:** the done lines (`exportStepDone`, `exportDxfDone`) need counts a frame POST cannot read. **How to avoid:** counts in the result cookie value.

### Pitfall 4: A non-ASCII name breaks the response
**What goes wrong:** `Headers` throws on a non-ByteString filename. **How to avoid:** `filename*` + ASCII fallback; test emoji and apostrophes.

### Pitfall 5: The cap table not migrated before the deploy
**What goes wrong:** the live route reads a table that is not there. **How to avoid:** CLAUDE.md's order (additive: production first, founder runs it); the cap read failing open protects shapers in the gap, but the checklist must not skip it.

### Pitfall 6: `account-deletion` scan fails
**What goes wrong:** the new table is not in `accountDeletionStatements`. **How to avoid:** add it with the migration.

### Pitfall 7: Interim read as "everyone is high" for private-by-default
**What goes wrong:** every new board would start private. **How to avoid:** the explicit exception; unit tests.

### Pitfall 8: iPhone tests treated as flaky and ignored
**How to avoid:** the section I order: trace first, then a measured fix, then the real device.

## Code Examples

### Sending the result cookie with the response
```typescript
// Source: Web standards (Response, Headers); counts here are the writer's own (STEP sections, dxf slices and faces).
headers.append("Set-Cookie", `pro-file-${token}=ok:${sections}; Path=/api/pro-files; Max-Age=60; SameSite=Lax`);
```

### The interim answer (shape only; the reader stays pure)
```typescript
// Source: modelled on the VERIFIED todayAnswer at lib/entitlements/reader.ts:85-94
function interimAnswer(grant: TierId | null, signedIn: boolean): Entitlements {
  if (!signedIn) return todayAnswer(null);
  const high = grant === "high";
  return {
    tier: "high",
    live: false,
    has: (feature) => Object.hasOwn(FEATURES, feature) && (feature === "private-by-default" ? high : true),
    limits: { savedBoards: null, privateBoards: null },
  };
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Build STEP/.dxf in a worker ahead of the tap (Phase 20) | Build on the server inside the tap | this phase | no 44 MB of phone data per change; builders leave the client |
| One boolean go-live switch (Phase 25) | off / interim / on | this phase | Pro shapers lose nothing before charging |
| Form POST + hidden iframe as the "reliable" iOS download | Fragile in the Home Screen app (WebKit 290847, 275288) | iOS 17-18.4 | build both ways; real device decides |

**Deprecated:** `components/3d/use-cad-files.ts`, `cad-files.worker.ts`, `export-cnc.ts`'s dead CNC zip path, WR-03/WR-04 tests.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A form POST into a hidden iframe starts a save inside Safari's tap on iPhone Safari and the Home Screen app | C | One tap fails on the device; the two-tap fallback is built so the cost is a constant flip |
| A2 | An explicit `Content-Length` on a stream still counts as "streamed" on Vercel; the route omits it | B | Larger files cut at 4.5 MB; caught by the Preview look |
| A3 | 60 s `maxDuration` and a 45 s "Preparing..." timeout are enough on cellular | B, C | A slow phone sees the failed line; raise both |
| A4 | Vercel overwrites `x-forwarded-for` | E, L | Signed-out .brd cap can be dodged; harmless at 20-50 KB |
| A5 | The cap read failing should fail open | E | Unlimited files for a short DB outage; or a refused paying shaper if closed |
| A6 | A max-size (500,000-char) logo keeps the long sheet under 4.5 MB | B | The long sheet would need streaming too (cheap to do for all kinds) |
| A7 | Playwright's default `expect` timeout (5 s) is what the iPhone tests hit; the fit is CPU-slow on WebKit dev | I | The cause is a hang; trace-first order handles it |
| A8 | Turbopack chunks are greppable for builder strings | A | The built-chunk proof needs another form |
| A9 | SameSite=Lax Clerk cookies are not sent on cross-site POST | L | CSRF could spend a shaper's cap; the Origin check covers it |
| A10 | `.live` has no UI consumer needing the interim answer to say `true` | D | A locked-looking line; fixed with a flag |
| A11 | A Vercel Preview with the founder's Pro account can exercise the streaming | K | Another way to prove >4.5 MB on the platform is needed |

## Open Questions

1. **O1 - Signed-out .brd cap.** D-08 gives no number for the per-connection cap. Recommendation: the same 25 an hour (files are 20-50 KB).
2. **O2 - What happens when the cap's own database read fails?** Recommendation: build the file anyway (fail open); the tier check still fails closed.
3. **O3 - Belly + Symmetrical double-counting is real (S4: 3.98 mm against 1.48 mm).** How should a belly and a Symmetrical rail share the foam under the rail? This changes RAILS' drawing and the litres of any saved board with both, so it is the founder's ruling, not a plan task. Recommendation: do not change it in Phase 26; schedule it as its own small phase or quick task, with a before/after litres list for his saved boards.
4. **O4 - Which delivery ships?** Decided by the founder's real iPhone (D-14); recommendation: ship whichever constant value passes on both Safari and the Home Screen app; if Home Screen fails for one-tap but works for two-tap, ship two-tap.
5. **O5 - `maxDuration`.** 60 s vs 120 s; recommendation 120 (free, protects slow connections).
6. **O6 - A Preview look before turning `interim` on** (section K step 3): recommended, needs the founder's push.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node + npx tsx | scratch measurements, Vitest | yes | v-current | none needed |
| `jspdf` node entry | long sheet on the server | yes (under tsx) | 4.2.1 | `serverExternalPackages: ["jspdf"]` |
| Neon development branch | cap table dev migration | yes (founder's `.env.local`, not read here) | n/a | none |
| Neon production | migration 0022 | founder only | n/a | none; blocks go-live, not the work |
| A real iPhone | D-14 | founder | n/a | none (emulated does not count) |
| Playwright WebKit/Chromium | e2e | installed per CLAUDE.md | n/a | none |

**Missing with no fallback:** the real-iPhone check (human), production migration (founder).

## Security Domain

See section L (ASVS L1) above; `security_enforcement` is not disabled.

## Sources

### Primary (HIGH confidence)
- Repo files read this session: `lib/entitlements/reader.ts`, `lib/entitlements-server.ts`, `lib/entitlements/tier-table.ts`, `lib/brand-server.ts`, `lib/contact/rate-limit.ts`, `lib/db/account-deletion.ts`, `lib/db/schema.ts`, `lib/shop/shop-wire.ts`, `lib/export/pro-files-source.test.ts`, `components/setup/open-board-file.tsx`, `playwright.config.ts`, `.planning/phases/26-*/26-CONTEXT.md`, `25-GO-LIVE-CHECKLIST.md`, `25-08-SUMMARY.md`, the three folded to-dos.
- `node_modules/next/dist/docs/` (route.md, maxDuration, proxy) and `node_modules/jspdf/package.json`.
- Scratch measurements (not committed): builders' size/time/memory, 151-board identity, body sizes, H's rail measurements.

### Secondary (MEDIUM confidence)
- https://vercel.com/docs/functions/limitations (4.5 MB responses except streamed; Hobby/Pro limits; updated 2026-12-11).

### Tertiary (LOW confidence)
- WebKit bugzilla 290847, 275288, 209407, 236943 (behaviour on iOS, not retested here); an Apple forum report on `target=_blank` POST.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH (nothing new).
- Architecture: HIGH for the route, surface identity and cap; MEDIUM for streaming (platform) and jsPDF bundling (spike).
- One-tap delivery: LOW (device-dependent, flagged).
- Pitfalls: MEDIUM-HIGH.

**Research date:** 2026-12-22
**Valid until:** 2027-01-21 (30 days; the WebKit behaviour and Vercel limits can change sooner)
