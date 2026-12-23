# Phase 26: Pro Files Built on the Server - Pattern Map

**Mapped:** 2026-12-22
**Files analyzed:** 22 new/modified (plus deletions)
**Analogs found:** 20 / 22 (two have only a partial analog: the one-tap hidden-frame delivery, and the built-chunk grep script)

Line numbers below were read this session from the worktree. Where a number is marked "(research)" it comes from 26-RESEARCH.md and was not re-read.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `app/api/pro-files/route.ts` (new) | route handler | request-response + streaming | `app/api/webhooks/clerk/route.ts` (shape) + `app/api/blank-catalog/route.ts` (Response style) | role-match |
| `lib/pro-files/*.ts` (new: parse, errors, headers, cap, stream) | service (server-only) | request-response | `lib/contact-server.ts` + `lib/clerk-webhook.ts` (thin route, logic in lib, deps handed in) | role-match |
| `lib/pro-files/cap.ts` (new, DB count) | service | CRUD (count + insert + prune) | `lib/db/account-deletion.ts` (db handed in, `batch`) + `lib/db/shop-logo-queries.ts` | role-match |
| `lib/rate-limit/visitor-window.ts` (new, generalised) | utility (pure) | transform | `lib/contact/rate-limit.ts` | exact (generalise it) |
| `lib/export/design-surface.ts` (new, extracted) | utility (pure) | transform | `lib/shop/shop-wire.ts:25-41` | exact (cut and move) |
| `lib/shop/shop-wire.ts` (modify) | utility (pure) | transform | itself | exact |
| `lib/export/brd-read-client.ts`, `lib/export/brd-notes.ts` (new, split from `brd.ts` / `brd-preview.ts`) | utility (pure) | transform | `lib/export/brd-read.ts` (client-safe reader) | role-match |
| `lib/db/schema.ts` (modify: `proFileEvents`) | model | CRUD | `accountEntitlements` / `userBlanks` in the same file (lines 272-292) | exact |
| `drizzle/0022_pro_file_events.sql` (new, generated) | migration | batch | `drizzle/0021_account_entitlements.sql` | exact |
| `lib/db/account-deletion.ts` + its test (modify) | service | CRUD | itself (lines 40-70) | exact |
| `lib/entitlements/reader.ts` (modify: `switchMode`, interim answer) | utility (pure) | transform | `todayAnswer` and `switchIsOn` (lines 85-123) | exact |
| `lib/entitlements-server.ts` (modify) | service | request-response | `tiersLive`, `resolveEntitlementsNow` (lines 64-66, 100-125) | exact |
| `components/tier-picker.tsx` (modify: fifth choice) | component | event-driven | `CHOICES` (lines 38-44) | exact |
| `components/pro-files/*` (new: one-tap and two-tap deliveries, lines) | hook + component | request-response (user-gesture download) | `components/download.ts` + `components/3d/use-cad-files.ts` (state shape) | partial |
| `components/3d/three-d-screen.tsx` (modify: STEP, dxf, .brd handlers) | component | request-response | itself, `onExport`/`onSaveBrd`/`onExportStep` (lines ~486-590) | exact |
| `components/3d/three-d-controls.tsx` + `three-d-copy.ts` (modify: lines) | component | event-driven | `CadExportSection` (lines 425-536), copy at 141-157 | exact |
| `components/template/export-preview-dialog.tsx` (modify: long sheet) | component | request-response | `handleDownloadLongSheet` (lines 477-495) | exact |
| `components/3d/use-cad-files.ts`, `cad-files.worker.ts`, `export-cnc.ts` cnc-zip path (delete) | hook | n/a | n/a | delete |
| `lib/export/pro-files-source.test.ts` (rewrite) | test (source scan) | transform | itself | exact |
| `lib/entitlements/server-trust.test.ts` (extend) | test (source scan) | transform | its Rule 2 scan (lines 354-398, 640-745) | exact |
| `lib/pro-files/*.test.ts`, `lib/export/design-surface.test.ts` (new) | test | transform | `lib/contact/rate-limit.test.ts`, `lib/export/cad-files.test.ts` `surfaceOf` | role-match |
| `scripts/check-preference-columns.ts` (modify: new table) + production-build chunk grep (new) | script | batch | existing script; `e2e/prod/tier-picker.spec.ts` (built-file scan for `data-tier-picker`) | role-match |
| `.planning/phases/25-.../25-GO-LIVE-CHECKLIST.md` (extend) | doc | n/a | itself | exact |

## Pattern Assignments

### `app/api/pro-files/route.ts` (route handler, request-response + streaming)

**Analogs:** `app/api/webhooks/clerk/route.ts` (a thin POST that hands to a lib function with dependencies passed in) and `app/api/blank-catalog/route.ts` (returns a standard `Response` with explicit headers). There is no route in the repo that streams, so the stream itself comes from RESEARCH Pattern 2.

**Route shape** (`webhooks/clerk/route.ts:34-40`):
```typescript
export async function POST(request: Request): Promise<Response> {
  return handleClerkWebhook(request, {
    signingSecretSet: Boolean(process.env.CLERK_WEBHOOK_SIGNING_SECRET?.trim()),
    verify: (r) => verifyWebhook(r as unknown as ClerkVerifyRequest),
    deleteAccountData: (id) => deleteAccountData(db, id),
```
Copy: the route file stays tiny and imports `db` and the real clock itself; every decision lives in `lib/pro-files/` taking its dependencies as parameters so it unit-tests without Neon.

**Response + headers style** (`blank-catalog/route.ts:19-26`): `return Response.json(answer, { headers: { "Cache-Control": ... } })`. For this route use `new Response(stream, { headers })` with `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, no `Content-Length`.

**Rules for this file (from `lib/auth/open-access.test.ts`, quoted in the webhook route header):** POST only, no `.protect()`, no redirect, no other HTTP-method export. The route answers 401/403/429/503 itself.

**Tier check (copy the pair, never read `entitlements` before `unreadable`)** from `lib/entitlements-server.ts:100-139`:
```typescript
export const resolveEntitlements = cache(resolveEntitlementsNow);
export function entitlementsOrThrow(resolved: Pick<ResolvedEntitlements, "unreadable" | "entitlements">): Entitlements {
  if (resolved.unreadable) throw new Error(TIER_UNREADABLE_MESSAGE);
  return resolved.entitlements;
}
```
Route usage: `const tier = await resolveEntitlements(); if (tier.unreadable) return err503; tier.entitlements.has(featureFor(kind))`. The scan in `server-trust.test.ts` accepts `if (x.unreadable) { throw|return }` (regex line 358) as a stop.

**Feature per kind** (research, `tier-table.ts:40-48`): step -> `step-export`, dxf -> `dxf-export`, long-sheet -> `long-sheet`, brd -> `brd-export`.

**Validator** (copy from `app/design/actions.ts:141` per research): `buildSnapshot(snapshot as DesignSnapshotFields)` then `parseSnapshot(incoming, { tipStyle: ... })` from `lib/models/design-snapshot.ts` (`buildSnapshot` at :748, `parseSnapshot` at :846). Add a 128 KB body cap and cut the name with `boardFileStem` (`lib/models/board-file.ts:104`) first, because `boardName: z.string()` is unbounded.

**Brand for the long sheet** (`lib/brand-server.ts:70-100`): `resolveBrandHandoff()` returns `locked | premium {brand} | unreadable`; call it with no arguments (it reads the session's own id). Treat `unreadable` as the failed line, not a logo-less sheet.

---

### `lib/pro-files/cap.ts` (service, CRUD) and the signed-out .brd limiter

**Analog 1, signed-in cap:** `lib/db/account-deletion.ts` — takes `database: ShaperDatabase` as a parameter and never imports `./client` (header lines 15-18), uses `database.batch([...])` for atomic multi-statement (the only way on neon-http):
```typescript
export type ShaperDatabase = NeonHttpDatabase<typeof schema>;
...
const [deletedModels, ...] = await database.batch(accountDeletionStatements(database, clerkUserId));
```
Copy: `cap.ts` takes `database` and `clerkUserId` as arguments; the route passes the real `db`. The INSERT + prune-older-than-a-day pair runs in one `database.batch`. Count the last hour with one read (SQL in RESEARCH section E); compute wait minutes in SQL using the database clock, rounded up, minimum 1. Record a slot only after the builder returned (D-08). Cap read failing = build anyway (D-17, wrap in try/catch, log nothing identifying; mirror the "Never the id and never the caught error" comment at `entitlements-server.ts:114-116`).

**Analog 2, signed-out per-connection cap:** `lib/contact/rate-limit.ts` (pure, store and clock handed in). Excerpts to generalise into `lib/rate-limit/visitor-window.ts` (keep the Contact exports as thin wrappers so `rate-limit.test.ts` stays green):
```typescript
export type ContactSendStore = Map<string, number[]>;
export function contactVisitorKey(input: { forwardedFor: string | null; realIp: string | null }): string {
  const key = firstEntry(input.forwardedFor) || firstEntry(input.realIp) || CONTACT_VISITOR_UNKNOWN;
  return key.slice(0, CONTACT_VISITOR_KEY_MAX);
}
export function takeContactSendSlot(input: { store; key; nowMs; limit?; windowMs?; maxVisitors? }): boolean {
  ... if (times.length >= limit) return false;   // refused: nothing recorded
  store.delete(key); store.set(key, [...times, nowMs]);
  while (store.size > maxVisitors) { ... }
  return true;
}
```
Real-request side (`lib/contact-server.ts:40-60`): store on `globalThis` via a symbol holder (`holder[SEND_STORE_KEY] ??= new Map()`), headers read as `x-forwarded-for` then `x-real-ip`, header read wrapped in try/catch falling back to the "unknown" key. Copy that for the signed-out `.brd` (25 an hour, D-16). Note the takes-then-refuses semantics: Contact's `take` records on allow; for D-08 ("only a file actually made counts") either call `take` after the build or split "peek" from "record". The planner must decide; the Contact function records at call time.

---

### `lib/export/design-surface.ts` (utility, transform) — extracted

**Analog:** `lib/shop/shop-wire.ts:25-41` (exact; move the first lines, leave the wire part).

**Imports for the extracted file** (shop-wire.ts:10-23, keep only what these lines use):
```typescript
import { DEFAULT_BOTTOM } from "@/lib/geometry/bottom";
import { buildBoardSurface } from "@/lib/geometry/board-surface";
import { designBottomBoard, designCrossSectionInput, designFinPlacement, designSideProfile, deriveEffectiveRails, LIVE_DESIGN_RULES } from "@/lib/geometry/design";
import { buildOutline } from "@/lib/geometry/outline";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
```
**Core to extract (verbatim, lines 26-37):**
```typescript
const geometry = buildOutline(fields.outline);
const profile = designSideProfile(fields, LIVE_DESIGN_RULES);
const placement = designFinPlacement(fields);
const board = designBottomBoard(fields.outline, geometry, profile, placement);
const rails = deriveEffectiveRails(fields.rails, profile.effectiveFoil, fields.railsImportFoilThickness);
const sections = designCrossSectionInput(geometry, profile, rails, fields.outline.length, { bottom: fields.bottom ?? DEFAULT_BOTTOM, board });
const surface = buildBoardSurface({ sections, geometry, rockerAt: profile.rockerAt });
```
Return `{ geometry, profile, placement, board, surface, rails }` so the route (fin fields, wing edges, bottom stations) and `shopWireModel` reuse it. Header rule to keep: "Pure: no React, browser or database import" (shop-wire.ts:7-8, Rule 1). Test: reuse `phase16SurfaceBoards()` / `phase17ChannelBoards()` fixtures and the `surfaceOf(fields)` helper already in `lib/export/cad-files.test.ts` (research).

---

### `lib/db/schema.ts` + `drizzle/0022_*.sql` + `lib/db/account-deletion.ts` (model / migration)

**Analog:** `userBlanks` (schema.ts:272-284, owner column + index) and `accountEntitlements` (lines 289-298).
```typescript
export const userBlanks = pgTable(
  "user_blanks",
  { ..., clerkUserId: text("clerk_user_id").notNull(), ... createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull() },
  (table) => [index("user_blanks_clerk_user_id_idx").on(table.clerkUserId)],
);
```
New table `pro_file_events`: `id` bigint identity PK, `clerk_user_id` text not null, `kind` text not null (no CHECK; allow-list lives in code, the `account_entitlements` convention), `made_at` timestamptz default now not null, composite index on (`clerk_user_id`, `made_at`). Generate with `npm run db:generate`; follows `drizzle/0021_account_entitlements.sql` (last file in `drizzle/` is 0021).

**Account deletion (mandatory, or `account-deletion.test.ts`'s schema scan fails):** add a sixth statement to the array at `account-deletion.ts:41-59` in the same form as the entitlements one, and extend the destructure/return at lines 62-71 and the `AccountDataDeleted` type in `lib/clerk-webhook.ts`:
```typescript
database
  .delete(accountEntitlements)
  .where(eq(accountEntitlements.clerkUserId, clerkUserId))
  .returning({ clerkUserId: accountEntitlements.clerkUserId }),
```
The test (`account-deletion.test.ts:24-45`) pins the exact SQL string per statement with `testDb = drizzle(neon("postgresql://nobody:nothing@localhost/none"), { schema })`; add one for the new table and update the "five pinned" count wording.

**Order rule (CLAUDE.md):** additive table, so production migrates BEFORE the deploy. Founder-run; agents never type it.

---

### `lib/entitlements/reader.ts` and `lib/entitlements-server.ts` (interim state)

**Analog:** `todayAnswer` (reader.ts:85-94) and `switchIsOn` (:121-123), wrapped by `tiersLive()` (entitlements-server.ts:64-66).
```typescript
function todayAnswer(grant: TierId | null): Entitlements {
  const pro = grant === "high";
  const todayPro: readonly FeatureId[] = TODAY_PRO_FEATURES;
  return { tier: pro ? "high" : "free", live: false,
    has: (feature) => Object.hasOwn(FEATURES, feature) && (todayPro.includes(feature) ? pro : true),
    limits: { savedBoards: null, privateBoards: pro ? null : 0 } };
}
export function switchIsOn(flag: string | undefined, vercelEnv: string | undefined): boolean {
  return flag === "1" && vercelEnv !== "preview";
}
```
Copy for the interim: a sibling `interimAnswer(grant, signedIn)` in the same style (RESEARCH "Code Examples"): signed out returns `todayAnswer(null)`; signed in has every `TODAY_PRO_FEATURES` entry true except `private-by-default`, true only for a high grant. Replace `switchIsOn` with `switchMode(flag, vercelEnv): "off" | "interim" | "on"` (exact strings, Preview forced off for every value); `entitlementsFor` input changes from `switchOn: boolean` to `{ mode, signedIn }`, and view `"live-today"` stays as the rule-3 branch with a new `"live-interim"` branch beside it. The rules list in the doc comment above `entitlementsFor` (reader.ts ~108-117) must be updated in step.

**Constraints that tests already hold:** `lib/entitlements/purity.test.ts` (reader.ts imports only the tier table; no db, no React); `server-trust.test.ts` Rule 3 (only `entitlements-server.ts` calls `entitlementsFor`, line ~443). The Shop's `ownerEntitlements` (and `lib/db/shop-logo-queries.ts`) must pass `signedIn: true` (research D). Keep `process.env.X` literal property reads in `entitlements-server.ts` (header comment lines 28-30).

---

### `components/tier-picker.tsx` (component, event-driven)

**Analog:** itself, `CHOICES` at lines 38-44:
```typescript
const CHOICES: { value: TierChoice; label: string }[] = [
  { value: "own", label: "My own account" },
  { value: "free", label: "Free" }, { value: "low", label: "Low tier" }, { value: "high", label: "High tier" },
  { value: "live-today", label: "As the live site is today" },
];
```
Add `{ value: "live-interim", label: "As the live site will be until charging starts" }`. `TierView` is exported from `reader.ts`, so the new view name goes in `TIER_VIEWS` there (`tierViewChoice` accepts exactly the listed views). Buttons are in a `grid grid-cols-2` with `data-tier-choice={option.value}`; e2e specs `e2e/tier-picker.spec.ts` and `e2e/prod/tier-picker.spec.ts` select on `data-tier-choice` and the prod one scans built files for `data-tier-picker`.

---

### `components/pro-files/*` (hook + component, user-gesture download) — partial analog

**Analogs:** `components/download.ts` (the one shared download, the Safari rule) and `components/3d/use-cad-files.ts` (the state-union idiom and its failed/retry semantics). No existing code does a hidden-iframe form POST or cookie poll; use RESEARCH section C.

**Safari rule header to preserve** (`download.ts:1-8`): the save must start inside the tap, plain and synchronous, nothing awaited first. The two-tap fallback ("Make" then "Save") calls this unchanged:
```typescript
export function download(name: string, data: Uint8Array | string, type: string): void {
  const blob = new Blob([typeof data === "string" ? data : (data as Uint8Array<ArrayBuffer>)], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = name; link.hidden = true;
  document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
```
`PDF_MIME`, `STEP_MIME`, `DXF_MIME` already live in this file (lines 24-30) so a page can name them without a builder; keep them there.

**State union to reuse for the hook** (`use-cad-files.ts:41-45`, adapt: no `ready` holding bytes in one-tap):
```typescript
export type CadFilesState = { kind: "off" } | { kind: "preparing" } | { kind: "ready"; step: ...; dxf: ... } | { kind: "failed" };
```
New states needed: idle, preparing, done (with counts from the cookie), failed, offline, cap (with minutes). Keep the d-19 properties: each file has its own outcome; a failed file's next tap retries. One constant `PRO_FILE_DELIVERY` (`"form" | "blob"`) picks the way; both are built and e2e-tested.

**Do not copy:** the worker, `afterPaint`, the build-ahead `useEffect` — D-01 forbids making files before the tap. A network test in e2e should assert no `/api/pro-files` request before the tap.

---

### `components/3d/three-d-screen.tsx` (component, request-response) — modify

**Analog: itself.** Lines to keep in shape:

**.brd two-step (D-03), lines ~486-529:** `onExport` builds (now: asks the server), `setPrepared({ file, swallowNote, channelsNote, quadNote })`; `onSaveBrd` calls `saveBrdExport(prepared.file)` inside its own tap, sets `exportResult` to `{ kind: "done", fileName, sliceCount }` or `{ kind: "failed" }`, then `setPrepared(null)`. Keep the notes computed on the client from the board (`brdTailWrittenSquare(built.surface)`, `brdLeavesChannelsOut(bottom)`, `effectiveFins.finSetup === "quad"`); only the writer calls (`brdFileBottom` surface rebuild, `makeBrdExport`, `brdFinFields`) move to the server. The pure helpers go to a client-safe `brd-notes.ts` (RESEARCH A.4).

**CAD handlers, lines ~540-590:** the per-file result state and the done-line data must survive:
```typescript
const [stepResult, setStepResult] = useState<CadLineState>({ kind: "idle" });
...
download(step.name, step.data, STEP_MIME);
setStepResult({ kind: "done", fileName: step.name, sections: step.sectionCount });
```
and the dxf equivalent `{ kind: "done", fileName, slices, faces }`. In the new flow the counts arrive in the result cookie (`ok:350`, `ok:146506:...`), not from bytes. Keep `cadAvailability` (`"locked" | "cant-build" | "ready" | "preparing"`, three-d-screen ~542-548) but the "preparing" meaning changes from "worker building" to "request in flight".

---

### `components/3d/three-d-controls.tsx` + `components/3d/three-d-copy.ts` (the lines a shaper sees)

**Analog: itself**, `CadExportSection` (controls lines 425-536) and copy at `three-d-copy.ts:141-157`. These must read the same ("a shaper should not notice the move").

**Existing lines to keep verbatim:**
```typescript
exportPreparing: "Preparing…",
exportFailed: "Couldn't make the file — try again.",
exportStepDone: (file: string, sections: number) =>
  `Downloaded ${file}. One solid from ${sections.toLocaleString("en-US")} cross-sections, in millimetres.`,
exportDxfDone: (file: string, slices: number, faces: number) =>
  `Downloaded ${file}. The curves, ${slices.toLocaleString("en-US")} slices and ${faces.toLocaleString("en-US")} faces, in millimetres.`,
exportCadLocked: "CAD files are a premium feature.",
```
**Button/label pattern** (controls:449-452): `const label = (text) => locked ? <span className="opacity-50">{text}</span> : availability === "preparing" ? THREE_D_COPY.exportPreparing : text;` with `disabled = availability === "cant-build" || availability === "preparing"` and `aria-disabled` (not `disabled`) when locked. **Status line pattern** (controls:470-478): `<div role="status" aria-live="polite" data-three-d-step-status={stepLine.kind} className={cadLineClass(stepLine.kind)}>` with `kind === "failed"` using `text-surf-warning-ink`. New lines to add as `THREE_D_COPY` entries in the same plain-English style: the offline line ("Needs a connection, try again when you're online", D-04) and the cap line (D-09: `You've made a lot of files in the last hour, try again in ${m} minute${m===1?"":"s"}.`); extend `CadLineState`/`CadDxfLineState` (controls:134-140) with `offline` and `cap` kinds and widen `cadLineClass`'s kind union (controls:522). Do not read width, pointer or height for these lines (three-switch rule).

---

### `components/template/export-preview-dialog.tsx` (long sheet, D-02)

**Analog: itself**, `handleDownloadLongSheet` (lines 477-495) is the code that moves to the server:
```typescript
function handleDownloadLongSheet() {
  if (!proFiles) return;
  const mod = longSheetModule.current;
  if (!mod) { retryLongSheet(); return; }
  try {
    const doc = mod.buildLongSheetPdf({ geometry: outlineGeometry, marks, boardName, system, dims, brandLogo });
    const fileName = mod.longSheetFileName(boardName);
    doc.setDocumentProperties({ title: fileName.replace(/\.pdf$/i, "") });
    download(fileName, new Uint8Array(doc.output("arraybuffer")), PDF_MIME);
    setOpen(false);
  } catch (failure) { console.error(...); setError(LONG_SHEET_FAILED); }
}
```
Remove: the `LongSheetModule` type and `import("./build-long-sheet-pdf")` fetch (lines 103, 325-352), `longSheetStatus` state and `retryLongSheet`, and the `brandLogo` prop pathway into the builder (D-06; the logo is read on the server). Keep: `proFiles = useEntitlements().has("long-sheet")` (line 279), the existing `LONG_SHEET_FAILED` error line, `setOpen(false)` on success, `longSheetFileName` (it moves server-side; for the client's own expected file name use the response's Content-Disposition or the shared stem helper). The server needs `system`, `dims`, `marks`, `wings` computed from the snapshot (RESEARCH F); `computeTemplateMarks(outlineGeometry, placedWings(...))` and `summarizeDesign` are what the dialog uses today.

---

### `lib/export/pro-files-source.test.ts` (rewrite) and `lib/entitlements/server-trust.test.ts` (extend)

**Analog: itself.** Reusable helpers already in the file: `stripComments`, `read`, `sourceFiles(...folders)`, `staticImportsOf(source)` (lines 22-66), `moduleAsPath(module, file)` and `BUILDERS` (lines 69-84). Keep unchanged: the "no conversion" regexes on `step.ts`/`cad-files.ts`/`dxf.ts` (`FORBIDDEN` list) and "the STEP writer has exactly one import". Delete: the WR-03 dialog guards and the WR-04 `use-cad-files.ts` handler tests (hook gone), and the `WORKER` constant/test.

Replace the central test with a graph walk: start from every file whose first line is `"use client"` plus the three worker entries (`components/3d/cad-files.worker.ts` leaves; `components/setup/brd-look.worker.ts`, `components/shop/shop-wire.worker.ts` stay), follow static imports, dynamic `import()` and `new URL("…", import.meta.url)`, fail when any reaches the server-only set. Needs an "invented violation" case, in the style of `server-trust.test.ts` (e.g. `invented("app/actions/invented.ts", source)` at line ~633).

**server-trust extension (WR-04 remainder):** that scan's file selector (`isActionFile`, line ~485: `startsWithDirective(file.source, "use server") || /^app\/(?:.*\/)?actions\.tsx?$/ || file.path.startsWith("app/actions/")`) misses `app/api/**/route.ts`. Add a sibling scan: every `app/api/**/route.ts` that names `resolveEntitlements` must stop on `.unreadable` (`STOPS_WHEN_UNREADABLE`, line 358) or call `requireEntitlements`/`entitlementsOrThrow` before it reads `.entitlements`; give it an invented-violation fixture like those at lines 689-713 (note a bare `if (tier.unreadable) console.error(...)` is the case it must catch).

---

## Shared Patterns

### Fail closed on an unreadable tier, fail open on the cap
**Source:** `lib/entitlements-server.ts:47-49, 94-125` (`TIER_UNREADABLE_MESSAGE`, `unreadable` flag, `console.error("Shaper: an account's tier could not be read")` with no id and no caught error).
**Apply to:** the route, the cap module, the brand read. Entitlement read fails -> 503 and nothing built (D-17 keeps this closed). Cap read fails -> build anyway (D-17). Brand read `unreadable` -> failed line, not a logo-less sheet.

### Dependencies handed in so tests never touch Neon or the real clock
**Source:** `lib/db/account-deletion.ts:15-18` header and `lib/contact/rate-limit.ts` (store and `nowMs` as parameters).
**Apply to:** `lib/pro-files/*` (database, store, `nowMs`, `headers` all parameters); only `app/api/pro-files/route.ts` imports `@/lib/db/client` and reads `Date.now()`.

### Open access: no `.protect()`, route answers its own refusals
**Source:** `app/api/webhooks/clerk/route.ts:28-32` (doc), enforced by `lib/auth/open-access.test.ts`. `proxy.ts` is `export default clerkMiddleware();` with matcher `/(api|trpc)(.*)` (research), so `auth()` works in the handler.

### Safe file names in headers
**Source:** `lib/models/board-file.ts:93,104` (`UNSAFE_FILE_NAME_CHARACTERS`, `boardFileStem`). RFC 5987: `attachment; filename="<ascii>"; filename*=UTF-8''<pct-encoded incl. '()*>`. Never put the raw name in a header (Headers throws on non-ByteString).

### Rule 1 and Rule 2
`design-surface.ts` pure; no raw `25.4`/`10` outside `lib/geometry/units.ts` (`lib/units-isolation.test.ts`). The page sends `system` as `"imperial" | "metric"` and the long sheet's builder takes it as given.

### Plain-English copy beside the existing lines
**Source:** `components/3d/three-d-copy.ts:141-157`. New lines (offline, cap) are written there, in the same voice as `exportFailed`.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| hidden-frame form POST with cookie-poll (`components/pro-files/*` one-tap) | hook | request-response | No existing code POSTs a form into a frame or polls `document.cookie`; use RESEARCH section C. The Blob way (two-tap) has the `.brd` flow and `download()` as analogs. |
| Streaming `ReadableStream` body | route handler | streaming | No route streams; use RESEARCH Pattern 2 (64 KiB chunks, no Content-Length). Proof is on Vercel only (Preview look, D-18). |
| Built-chunk grep after `next build` | script | batch | Nearest is `e2e/prod/tier-picker.spec.ts` (scans built files for `data-tier-picker`); copy that scan idiom for builder strings. Whether Turbopack chunks are greppable is assumption A8. |
| jsPDF on the server | route dependency | transform | Spike first (RESEARCH G); if bundling fails add `serverExternalPackages: ["jspdf"]` in `next.config.ts`. |

## Metadata

**Analog search scope:** `app/api/`, `lib/contact/`, `lib/entitlements*`, `lib/db/`, `lib/shop/`, `lib/export/`, `components/3d/`, `components/template/`, `components/download.ts`, `components/tier-picker.tsx`, `drizzle/`.
**Files read this session:** about 16 (several in part).
**Not re-read, taken from RESEARCH (marked above):** `lib/models/design-snapshot.ts` function lines, `tier-table.ts` line numbers, `lib/brand-preference.ts` logo limits, `lib/export/brd.ts`/`brd-preview.ts` split line numbers.
**Pattern extraction date:** 2026-12-22
