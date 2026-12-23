---
phase: 26-pro-files-built-on-the-server
reviewed: 2026-12-23T21:31:03Z
depth: standard
files_reviewed: 41
files_reviewed_list:
  - app/api/pro-files/route.ts
  - lib/pro-files/protocol.ts
  - lib/pro-files/request.ts
  - lib/pro-files/serve.ts
  - lib/pro-files/headers.ts
  - lib/pro-files/cap.ts
  - lib/pro-files/cap-store.ts
  - lib/pro-files/visitor-cap.ts
  - lib/pro-files/long-sheet.ts
  - lib/pro-files/brd-file.ts
  - lib/pro-files/cad-files.ts
  - lib/rate-limit/visitor-window.ts
  - lib/entitlements-server.ts
  - lib/entitlements/reader.ts
  - lib/clerk-webhook.ts
  - lib/db/account-deletion.ts
  - lib/db/schema.ts
  - drizzle/0022_pro_file_events.sql
  - drizzle/meta/_journal.json
  - lib/export/brd.ts
  - lib/export/brd-notes.ts
  - lib/export/brd-preview.ts
  - lib/export/brd-read.ts
  - lib/export/brd-read-client.ts
  - lib/export/brd-write-preview.ts
  - lib/export/cad-files.ts
  - lib/export/design-surface.ts
  - lib/shop/shop-wire.ts
  - components/pro-files/pro-file-delivery.ts
  - components/pro-files/pro-file-copy.ts
  - components/3d/export-cnc.ts
  - components/3d/three-d-controls.tsx
  - components/3d/three-d-copy.ts
  - components/3d/three-d-screen.tsx
  - components/template/export-preview-dialog.tsx
  - components/tier-picker.tsx
  - components/app-settings-dialog.tsx
  - components/entitlements-provider.tsx
  - scripts/check-preference-columns.ts
  - scripts/check-pro-file-cap.ts
  - scripts/extract-phase26-file-digests.ts
findings:
  critical: 1
  warning: 4
  info: 6
  total: 11
status: issues_found
---

# Phase 26: Code Review Report

**Reviewed:** 2026-12-23T21:31:03Z
**Depth:** standard
**Files Reviewed:** 41
**Status:** issues_found

## Summary

Phase 26 moves the STEP file, the 3D .dxf, the One Long Sheet and the .brd export from the browser to the server
(`POST /api/pro-files`), checks the shaper's tier there, and caps files at 25 an hour.

**One thing must be fixed before this goes live.** A very small request, sent by anyone with no account and no
browser, makes the server's .brd writer run for minutes without finishing (CR-01). I ran it: it is not a theory.

Four more things should be fixed: a second file asked for while the first is being made reads as a failure (WR-01);
a signed-in Pro shaper whose sign-in has just gone stale is told the files are a premium feature (WR-02); a long sheet
can leave without the shaper's logo (WR-03, not fully proven, see its note); and once charging starts the .brd button's
refusal reads "try again" forever (WR-04).

**What I checked and found sound:**

- **Who gets which file.** Read from `lib/entitlements/reader.ts` and `lib/pro-files/serve.ts`, switch state by switch
  state:

  | `SHAPER_TIERS_LIVE` | Signed out | Signed in, no grant | Signed in, high grant |
  |---|---|---|---|
  | unset, `0`, anything else, or any Preview | .brd only | .brd only | all four |
  | `interim` | .brd only | all four | all four |
  | `1` | none (told to sign in) | none (low grant: .brd only) | all four |

  An account whose tier cannot be read gets nothing in every state. Nothing in the request is read as a tier, an
  account or a logo. The dev picker and the test stand-in are dead in a production build.
- **The body limit.** 128 KB, refused before it is read or the moment it is passed. The largest real blank in the
  catalogue adds about 7.7 KB to a request, so no real board comes near it.
- **The result cookie.** Its name comes from a token held to 16 hex characters and its value from a fixed list, so
  nothing a caller sends can be written into a header. It carries a code or counts only.
- **Error paths.** No refusal carries a file, a stack, an account id or a caught error.
- **The cap's two database statements.** The text is correct, and `scripts/check-pro-file-cap.ts` proves it on a real
  database. A refusal, a failure and a cap hit use nothing up, as D-08 rules.
- **Nothing that builds a Pro file ships to the browser.** No page, component or browser module imports a writer, and
  the source test and the production-build spec both hold that line.

The phase's unit suites pass (27 files, 1,176 tests) and the changed files lint clean.

**What I did not check.** Nothing was run in a browser or against a database. The saves on a real iPhone and from the
Home Screen app (D-14) and the Preview look (D-18) are still the founder's. Five long files were read through this
phase's changes rather than line by line: `components/3d/three-d-screen.tsx`, `lib/export/brd.ts`,
`lib/export/brd-preview.ts`, `scripts/check-preference-columns.ts` and `scripts/extract-phase26-file-digests.ts`
(of the last, the header and the first 120 lines only).

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A tiny request from anyone makes the server's .brd writer run for minutes (BLOCKER)

**File:** `lib/pro-files/serve.ts:148-180`, with `lib/models/design-snapshot.ts:320` and `:335-340`,
`lib/pro-files/request.ts:48`, `app/api/pro-files/route.ts:38`

**Issue:** The route checks the board "exactly as a save checks it", and the save's check puts no upper limit on
several numbers. A board whose **Width** (`outline.widePointWidth`) or any of the four hand-set **rocker heights**
(`rocker.noseTip`, `nose12`, `tail12`, `tailTip`) is an absurdly large number passes the check, and the .brd writer
(`brdFile`, `lib/export/brd.ts:763`) then never finishes.

What I ran, against the route's own check and builders (a shortboard fixture, one number changed at a time, 396 cases):

| The one changed number | What the .brd writer did |
|---|---|
| Width `1e12` | made the file in 1.4 s (a normal board takes about 0.3 s) |
| Width `1e20` | still running after more than 3 minutes of processor time, when I stopped it |
| Width `1e300` | still running after 45 s, when I stopped it |
| any rocker height `1e300` | still running after 25 s, when I stopped it |

The request that does it is about 2.4 KB.

Why this is serious:

- **No account is needed.** The .brd is the one file a signed-out visitor may ask for, with the switch unset, `0` or
  `interim`.
- **No browser is needed.** A request with neither a `Sec-Fetch-Site` nor an `Origin` header is let through
  (`request.ts:48`), so one `curl` line is enough.
- **The cap never sees it.** Only a made file is counted, and this one is never made. The "one file at a time" lock is
  per server copy and per address, so many addresses or many copies are not held back.
- **It holds the server for up to two minutes each time.** The writer is one unbroken calculation, so nothing else on
  that server copy runs until Vercel cuts it off at the route's 120 seconds (`route.ts:38`). If the project runs
  several requests on one server copy at a time (Vercel's Fluid compute), other shapers' pages and saves on that copy
  wait too. Every such request is paid processor time.

The STEP, the 3D .dxf and the long sheet did not hang in any of the 396 cases. The STEP writer threw on three of them
(Width `1e-9`, Nose Angle `1e9`, a rocker height `1e300`), which the route answers as "could not be made".

The probe changed one number at a time on one board with no blank, no wings and an opening bottom, so it is a floor,
not a full map: other combinations may hang too.

**Fix:** Three layers, the first of which closes what I found:

1. Before any builder runs, refuse a board whose numbers are outside what the app can draw. Do it at the route, not in
   the shared save check, so no saved board is ever refused on reopening:

```ts
// lib/pro-files/drawable.ts — pure; called in serve.ts between step (h) and step (i)
import { widePointWidthRangeIn } from "@/lib/geometry/board-size";
import { inchesToMm } from "@/lib/geometry/units";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";

/** No design value, in millimetres, degrees or percent, is ever this large. A backstop behind the named ranges. */
const ANY_VALUE_MAX = 100_000;

function everyNumberSane(value: unknown): boolean {
  if (typeof value === "number") return Number.isFinite(value) && Math.abs(value) <= ANY_VALUE_MAX;
  if (Array.isArray(value)) return value.every(everyNumberSane);
  if (value && typeof value === "object") return Object.values(value).every(everyNumberSane);
  return true;
}

/** True when every number is one the builders can draw from. Generous: the page never sends a board outside it. */
export function isDrawableBoard(fields: DesignSnapshotFields): boolean {
  const { outline, rocker } = fields;
  // The app's own widest width for this length (the page already holds every board it sends to it), plus an inch.
  const widthMax = inchesToMm(widePointWidthRangeIn(outline.length).max + 1);
  const rockerMax = inchesToMm(24);
  return (
    everyNumberSane(fields) &&
    outline.widePointWidth > 0 &&
    outline.widePointWidth <= widthMax &&
    [rocker.noseTip, rocker.nose12, rocker.tail12, rocker.tailTip].every((lift) => Math.abs(lift) <= rockerMax)
  );
}
```

```ts
// lib/pro-files/serve.ts, after the board is parsed
if (!isDrawableBoard(fields)) return refusal("bad", token, secure);
```

2. Give every build a hard time limit, so the next number nobody thought of cannot hold the server: run the builder in
   a `worker_threads` worker and stop it after about 15 seconds, answering `fail`. Until then, lower `maxDuration`
   from 120 to what a real file needs.
3. Count builds that fail or are stopped against a small limit of their own (for example five an hour per account or
   address), so trying costs something. This does not touch D-08: a failed file still uses up none of a shaper's 25.

The numbers in this sketch (100,000, an inch of slack, 24 inches of rocker) are mine and untested: hold the new check
to all 151 fixture boards and the catalogue's blanks before trusting them, so no real board is refused.

Add the five cases above to `lib/pro-files/serve.test.ts` as refused with 400 and no builder called.

## Warnings

### WR-01: Asking for a second file while the first is being made reads as a failure (WARNING)

**File:** `lib/pro-files/serve.ts:134-139`, `components/3d/three-d-screen.tsx:680-681`,
`components/pro-files/pro-file-copy.ts:51-54`

**Issue:** The server makes one file at a time per shaper and answers a second request with `busy`. The 3D page keeps
its other buttons live while one file is being made ("the pressed button alone reads Preparing… and waits, the other
stays as it was"), and `proFileLine` turns `busy` into the failed words.

So a shaper who wants both CAD files and presses Export STEP File, then Export 3D .dxf File a second later, sees
"Couldn't make the file — try again." under the second button although nothing went wrong. A 12'0" board takes about
a second and a half to make, plus two database reads, so the window is easy to hit. The same happens with Export .brd
File followed by a CAD button.

The lock lives in one server copy's memory. On a single server (the dev server, `next start`, or Vercel running
several requests on one copy) the second press is refused; where each request gets its own copy the lock does nothing
and both are made. Either way the page and the server disagree about what is allowed.

No browser test presses two buttons in a row.

**Fix:** Make the page hold the rule the server holds: while any Pro file on the 3D page is being made, the other two
export buttons wait too.

```tsx
// components/3d/three-d-screen.tsx
const makingAFile =
  step.state.kind === "preparing" || dxf.state.kind === "preparing" || exportResult.kind === "working";
const onExportStep = () => {
  if (!built.ok || makingAFile) return;
  step.press();
};
// the same guard in onExportDxf and onExport; pass `makingAFile` to ThreeDControls so the three buttons are dimmed
```

And give `busy` its own line in `pro-file-copy.ts` ("One file at a time, try again in a moment.") instead of the
failed words, for the case the page cannot see (two tabs).

### WR-02: A signed-in Pro shaper whose sign-in has just gone stale is told the files are a premium feature (WARNING)

**File:** `components/3d/three-d-screen.tsx:416`, `components/template/export-preview-dialog.tsx:524`,
`components/pro-files/pro-file-copy.ts:53`, `lib/pro-files/serve.ts:128`

**Issue:** Clerk's sign-in cookie lasts 60 seconds and the page renews it in the background. When a request arrives
with an expired one, Clerk repairs it only for a page being opened (a GET). For a POST it answers "signed out": the
installed code says so in two places (`node_modules/@clerk/backend/dist/chunk-RTBRJPLB.mjs:6785`,
`if (method !== "GET") return false`, and `:7095`, the renewal's own `request.method === "GET"`).

Every Pro file is asked for with a POST. So a shaper who comes back to a tab or to the Home Screen app after it has
slept, and presses Export STEP File before the page has renewed the cookie, is answered `signin`. The page shows its
locked line: "CAD files are a premium feature." on the 3D page, and the long sheet's locked caption in TEMPLATE's
window. To a paying shaper that reads as "your plan is gone".

For the .brd the same moment makes the file as a signed-out visitor's: it is counted against the connection, not the
account, and once the switch is `1` it is refused (WR-04).

How often the window opens is not something I measured: it needs a press within the fraction of a second the renewal
takes after the page wakes. What happens when it does is certain from the code.

**Fix:** The page knows whether it is signed in. When it is and the server says `signin`, that is a stale sign-in, not
a locked plan: show the failed "try again" words (the retry works, the cookie has been renewed by then) and ask Clerk
for a fresh token at once.

```ts
// components/pro-files/pro-file-copy.ts
export interface ProFileLineWords {
  failed: string;
  locked: string;
  /** True when the page itself is signed in: a `signin` answer is then a stale sign-in, not a locked plan. */
  signedIn: boolean;
}
// in proFileLine:
if (outcome.code === "signin") return words.signedIn ? words.failed : words.locked;
if (outcome.code === "tier") return words.locked;
```

```ts
// at the two call sites, after a `signin` answer for a signed-in page
void clerk.session?.getToken({ skipCache: true });
```

### WR-03: A long sheet can leave without the shaper's logo when the second tier read disagrees with the first (WARNING)

**File:** `lib/pro-files/serve.ts:159-171`, `lib/brand-server.ts:70-88`, `lib/entitlements-server.ts:139`

**Issue:** `serve.ts` promises "never a sheet without the logo for a shaper who has one". It asks the tier once (step
c), then for a long sheet calls `resolveBrandHandoff`, which asks the tier again on its own
(`brand-server.ts:73`). If that second read fails, the tier comes back as "could not be read", `has("branding")` is
false with the switch unset or `1`, and the brand answers `locked`. `serve.ts` refuses only `unreadable`; `locked`
falls through, the sheet is drawn with the Shaper Assistant wordmark, handed over, and counted.

With the switch unset or `1`, a caller who has the long sheet always has branding too (both are high-tier), so a
`locked` brand at this step can only be the two reads disagreeing.

**Not fully proven.** This rests on `resolveEntitlements` really running twice. It is wrapped in React's `cache`,
which React documents as remembering only inside a page being drawn, not in a route handler. I did not run the route
to confirm it; if Next remembers it there after all, there is one read and no gap. The fix is cheap either way and
makes the promise true without depending on that.

**Fix:**

```ts
// lib/pro-files/serve.ts, step (i)
if (brand.kind === "unreadable") return refusal("unreadable", token, secure);
// The tier this request was answered with includes the brand, yet the brand says locked: the two reads disagree.
if (brand.kind === "locked" && tier.entitlements.has("branding")) return refusal("unreadable", token, secure);
```

Better still, hand the already-read tier to the brand read so the tier is asked once. The comment at
`lib/entitlements-server.ts:11` ("read once per request however many checks ask") should then say where that holds.

### WR-04: Once charging starts, a refused .brd reads "try again" forever (WARNING)

**File:** `components/3d/three-d-screen.tsx:640-641`, `components/3d/three-d-screen.tsx:555`

**Issue:** The .brd button is never locked on the page: `proFiles` reads only `step-export` and `dxf-export`, and
nothing reads `brd-export`. A refusal for it is mapped to the failed words on purpose (`locked:
THREE_D_COPY.exportFailed`, with the comment "A .brd is locked for nobody until charging starts").

That is true for the switch unset and for `interim`. With the switch at `1`, which this phase's own tier matrix
covers, the server refuses the .brd for a signed-out visitor (`signin`) and for a free account (`tier`). Both then
press a live button and read "Couldn't make the file — try again.", and trying again never works.

Nothing breaks at this go-live, which is `interim`. It breaks the day `SHAPER_TIERS_LIVE` becomes `1`, and nothing in
the code or the tests will say so.

**Fix:** Either lock the button now, the way the two CAD buttons are locked:

```tsx
const brdAllowed = entitlements.has("brd-export");
// greyed with its own line when !brdAllowed; onExport returns early; and
proFileLine(result, { failed: THREE_D_COPY.exportFailed, locked: THREE_D_COPY.exportBrdLocked });
```

or, if that belongs to Phase 27 or 28, add a browser test under `SHAPER_TIERS_LIVE: "1"` that fails until the button
is locked, so the switch cannot be turned on with this left as it is.

## Info

### IN-01: When a file cannot be made, the log says nothing about which file or why

**File:** `lib/pro-files/serve.ts:177-180`, `app/api/pro-files/route.ts:54`

**Issue:** A builder that throws is logged as "Shaper: a Pro file could not be made" and nothing else. The STEP writer
does throw on some boards (three of the 396 probe cases). When it throws on a real shaper's board, the founder will
see the line and have nothing to go on.

**Fix:** Log the kind and the error's class, which name no account and no board:
`` deps.log("error", `${PRO_FILE_LOG_LINES.buildFailed} (${kind}, ${error instanceof Error ? error.name : "unknown"})`) ``.

### IN-02: An answer with no cookie leaves the button on "Preparing…" for 45 seconds

**File:** `components/pro-files/pro-file-delivery.ts:247-269`

**Issue:** The one-tap way learns its answer only from the cookie. An answer that carries none (Vercel's own error
page, a timeout such as CR-01's, a body over the limit) leaves the button waiting the full 45 seconds before the
failed line shows.

**Fix:** A refusal is a page that loads in the hidden frame, and a file being saved is not. Listen for the frame's
`load` event: if it fires and no cookie is there a moment later, end the wait as `failed` at once.

### IN-03: The cap check script's "stops on production" guard sees less than it says

**File:** `scripts/check-pro-file-cap.ts:44-48`

**Issue:** The header says the script "stops at once, changing nothing, if it is run against production". The guard
only looks for `VERCEL_ENV === "production"`. A shell that holds production's database address without that setting
(the founder's hand-written file sets only the address) would not be stopped, and the script would write and delete
25 rows there under an invented account id. Nothing real is touched, but the claim is wider than the check.

**Fix:** Say what the guard really checks in the header, and require an explicit `--development` flag (or compare the
address's host with the development branch's) before writing.

### IN-04: Save PDF's second tap is not guarded the way the 3D page's is

**File:** `components/template/export-preview-dialog.tsx:530-535`

**Issue:** In the two-tap fallback, `longSheet.save()` is called bare. If the save throws, the window stays open with
no line. The 3D page wraps the same call in `try`/`catch` and shows the failed line
(`components/3d/three-d-screen.tsx:392-398`).

**Fix:** Wrap it the same way: on a throw, `setError(LONG_SHEET_FAILED)` and keep the window open.

### IN-05: The Privacy page does not say what this phase now sends and keeps

**File:** `content/legal/privacy.md` (not changed by this phase)

**Issue:** Three things are new and none is on the Privacy page:

- A board on screen, unsaved changes included, is now sent to the server when one of these files is made. That holds
  for a signed-out visitor's board too, which until now never left the browser for an export.
- The server keeps, for up to a day, a row for each file made for an account: which account, which kind of file, when.
- A signed-out visitor's address is held in the server's memory for up to an hour to count their files.

**Fix:** The founder's call, as with earlier Privacy sentences: one sentence under "Your designs" before go-live.

### IN-06: The hidden frame is removed 60 seconds after the answer; the route allows a 120-second download

**File:** `components/pro-files/pro-file-delivery.ts:109`, `app/api/pro-files/route.ts:38`

**Issue:** The page removes the hidden frame a minute after the answer's cookie appears, on the comment that "the save
is still running through the frame". The route allows two minutes so a slow phone can finish a 26 MB download. If a
browser ties a download to the frame that started it, a download slower than a minute is cut short. Chrome hands a
download to its own manager, so it is probably safe there; I could not check Safari on an iPhone.

**Fix:** Add it to the founder's real-iPhone check (D-14): save a 12'0" board's STEP on a slow connection and see that
it completes. Or simply keep the frame for as long as the route's own limit.

---

_Reviewed: 2026-12-23T21:31:03Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
