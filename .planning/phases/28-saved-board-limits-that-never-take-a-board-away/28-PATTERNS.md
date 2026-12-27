# Phase 28: Saved-Board Limits That Never Take a Board Away - Pattern Map

**Mapped:** 2026-12-27
**Files analyzed:** 45 new or modified (tests counted where they are new or must change)
**Analogs found:** 44 of 45 (one with no close analog: `scripts/measure-rack.ts`)

Rulings D-13 to D-21 and the RESEARCH "Open Questions (RESOLVED)" table override anything earlier in RESEARCH that disagrees. In particular D-14: a rack known to be full shows the full-rack window **at once**, with no name asked first.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `lib/entitlements/board-limits.ts` (new) | utility (pure rule) | transform | `lib/entitlements/tier-table.ts` (`tierHas`) | role |
| `lib/entitlements/board-limits.test.ts` (new) | test | transform | `lib/entitlements/tier-table.test.ts` | role |
| `lib/entitlements/purity.test.ts` | test | source scan | itself | exact |
| `lib/db/board-writes.ts` (new) | store | CRUD (batch) | `lib/pro-files/cap-store.ts` | exact |
| `lib/db/board-writes.test.ts` (new) | test | exact SQL | `lib/pro-files/cap.test.ts` lines 154-177 | exact |
| `lib/db/copy-count.ts` | store | CRUD | itself | exact |
| `scripts/check-board-limits.ts` (new) | script | batch | `scripts/check-pro-file-cap.ts` | exact |
| `scripts/measure-rack.ts` (new) | script | batch | none | none |
| `app/design/actions.ts` | server action | CRUD | itself (`blocked-name` path) | exact |
| `app/actions/account.ts` | server action | batch | itself (`importMyDesigns`) | exact |
| `lib/db/board-limit-actions.test.ts` (new) | test | fake db | `lib/db/import-designs-action.test.ts` | exact |
| `lib/db/import-designs-action.test.ts`, `lib/db/ownership.test.ts` | test | fake db / source scan | themselves | exact |
| `lib/shop/shop-refusal.ts` | model (refusal + error class) | request-response | itself | exact |
| `lib/db/queries.ts` (`countPrivateBoards`) | store | read | itself | exact |
| `app/api/private-boards/route.ts` | route | request-response | itself | exact |
| `lib/private-boards-route.test.ts`, `e2e/prod/test-rack.spec.ts` | test | request-response | themselves | exact |
| `components/setup/use-private-count.ts` (or a sibling hook) | hook | request-response | itself | exact |
| `components/design/design-store.tsx` | store | event-driven | itself (`saveForFirstTime`, `setOpenBoardLocked`) | exact |
| `components/design/design-store.test.ts` | test | source scan | itself | exact |
| `components/design/save-button.tsx` | component | event-driven | itself | exact |
| `components/design/board-name-tab.tsx` | component | event-driven | itself | exact |
| `components/setup/board-name-prompt.tsx` | component | request-response | itself (Shop line with reserved room) | exact |
| `components/setup/board-rack.tsx` | component | CRUD | itself | exact |
| `components/setup/rack-config.ts` (+ test) | utility (words and rules) | transform | `rackPrivateCountText` | exact |
| `app/page.tsx`, `components/setup/setup-screen.tsx`, `app/test-rack/page.tsx` | route/page | request-response | themselves | exact |
| `components/limits/limit-copy.ts` (new) + test | config (words) | transform | `components/locks/lock-copy.ts` + test | exact |
| `components/limits/board-limit-provider.tsx` (new) | provider | event-driven | `components/community-provider.tsx` | role |
| `components/limits/board-limit-window.tsx` + body view (new) | component | request-response | `components/locks/plan-lock-dialog.tsx` | exact |
| Ask-first boxes: make public (D-08), duplicate private (D-13) | component | request-response | `components/setup/make-public-dialog.tsx` | exact |
| `components/limits/rack-full-strip.tsx` (new), `app/design/layout.tsx` | component | event-driven | `components/auth/sign-in-banner.tsx` | exact |
| `lib/models/banner-dismissal.ts` (or a sibling) | utility | storage | itself | exact |
| `app/layout.tsx` | config | mount | `DisplayNameDialog` mount | exact |
| `lib/account/import-designs.ts` (+ test) | utility | transform/batch | `planImport` | exact |
| `components/account/import-designs-section.tsx`, `import-designs-view.tsx` | component | file I/O | themselves | exact |
| `components/account/your-data-copy.ts` (+ test) | config (words) | transform | itself | exact |
| Name field on the import section (D-21) | component | request-response | `components/community/display-name-field.tsx` | role |
| `lib/models/rack-models.ts`, `components/setup/use-rack-boards.ts` | model / hook | transform | themselves | exact |
| `lib/entitlements/reader.ts`, `lib/entitlements-server.ts`, `components/tier-picker.tsx` (+ `reader.test.ts`, `tier-picker-labels.test.ts`, `e2e/tier-picker.spec.ts`, `e2e/prod/tier-picker.spec.ts`) | utility / component | request-response | the five existing views | exact |
| `lib/rack-stand-in-server.ts`, `lib/models/rack-stand-in.ts` | utility (stand-in) | request-response | `saveStandInPublic`, `standInPublicContext` | exact |
| `e2e/board-limits.spec.ts`, `e2e/unreadable.spec.ts` (new) | test | e2e | `e2e/save-box-lines.spec.ts` | exact |

## Pattern Assignments

### `lib/entitlements/board-limits.ts` (pure rule)

**Analog:** `lib/entitlements/tier-table.ts`. Import only `./tier-table`; no numbers of its own. `LIMITS` is the one home:

```ts
export const LIMITS = {
  free: { savedBoards: 3, privateBoards: 0 },
  low: { savedBoards: 25, privateBoards: 5 },
  high: { savedBoards: 100, privateBoards: 100 },
} as const satisfies Record<TierId, { savedBoards: number; privateBoards: number }>;
```

Guard style (`tierHas`): an index over `TIER_IDS`, total on bad input. `nextTierOf` uses the same `TIER_IDS.indexOf`. Names come from `TIER_NAMES`, never typed.

The off/interim trap, `lib/entitlements/reader.ts` `todayAnswer`:
```ts
limits: { savedBoards: null, privateBoards: pro ? null : 0 },
```
So `limitsInForce` gates on `savedBoards !== null`, plus `signedIn` and `!unreadable`. The same shape of gate is already in `countedPrivateAllowance` (`components/setup/rack-config.ts`):
```ts
const { savedBoards, privateBoards } = limits;
if (!signedIn || planUnread || savedBoards === null || privateBoards === null) return null;
return privateBoards === 0 || privateBoards === savedBoards ? null : privateBoards;
```
Add the new file to `lib/entitlements/purity.test.ts`.

### `lib/db/board-writes.ts` (lock + guarded write)

**Analog:** `lib/pro-files/cap-store.ts`. It takes the database as a parameter, never imports `../db/client`, and hands back unrun statements.

```ts
import { and, desc, eq, gt, lt, sql } from "drizzle-orm";
import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "@/lib/db/schema";
type Database = NeonHttpDatabase<typeof schema>;

export function capRecordStatements(database: Database, userId: string, kind: ProFileKind) {
  return [
    database.insert(proFileEvents).values({ clerkUserId: userId, kind }),
    database.delete(proFileEvents).where(and(eq(proFileEvents.clerkUserId, userId), lt(proFileEvents.madeAt, sql`now() - interval '1 day'`))),
  ] as const;
}
```
The SQL to build is in RESEARCH finding B (advisory xact lock, conditional insert via `database.execute(sql...)`, guarded `copy_count`, guarded `update ... set is_public = false`). Put the "saved" and "private" predicates in one function here, shared with the count read (Phase 30 changes it there). Hidden boards count; private means `is_public = false`.

**Test** (`lib/pro-files/cap.test.ts` lines 154-175): builds a real Drizzle over a dead address and pins `.toSQL()`.
```ts
const testDb = drizzle(neon("postgresql://nobody:nothing@localhost/none"), { schema });
const { sql, params } = capReadQuery(testDb, USER).toSQL();
expect(sql).toBe('select count(*)::int, ... where ("pro_file_events"."clerk_user_id" = $4 and ...)');
```
`lib/db/ownership.test.ts` does not scan `db.execute`, so this exact-SQL test is what holds the owner in every statement.

**Copy-count bump** (`lib/db/copy-count.ts`), add an optional "only if the new row exists" condition; keep the existing three:
```ts
return db.update(models)
  .set({ copyCount: sql`${models.copyCount} + 1` })
  .where(and(eq(models.id, originalId), eq(models.isPublic, true), isNull(models.hiddenAt)));
```

### `scripts/check-board-limits.ts`

**Analog:** `scripts/check-pro-file-cap.ts`. Copy all of:
- Header naming the one run command: `npx --no-install vercel env run -- npx --no-install tsx scripts/check-board-limits.ts`.
- Guard before any connection: `capCheckRefusal({ VERCEL_ENV, DATABASE_URL, CLERK_SECRET_KEY }, process.argv.slice(2), HOW_TO_RUN)` from `@/lib/pro-files/cap-check-guard`, then dynamic `await import("@/lib/db/client")` only after it passes.
- `class Surprise`, `expectThat(condition, line)`, `describeFailure` (kind and code only, never the driver's message).
- Invented owner id `check-board-limits-${randomBytes(8).toString("hex")}`; always delete its rows and read back 0.

Add: print `show transaction_isolation`, and a control run without the lock (RESEARCH B).

### `app/design/actions.ts`

**Refusal is a value** (lines 116-118):
```ts
export type SaveModelResult =
  | { ok: true; id: string; locked?: true; isPublic?: boolean; shop?: RackShopState }
  | { ok: false; reason: "blocked-name" | "no-display-name" };
```
**Unreadable stops first** (lines 186-192): `requireEntitlements()`, then the refusals, all before any statement. The early count goes right after `requireEntitlements()` and before the blocked-name and display-name checks.
```ts
const entitlements = await requireEntitlements();
const isPublic = !entitlements.has("private-by-default");
if (isPublic && isBlockedName(trimmed)) return { ok: false, reason: "blocked-name" };
if (isPublic && (await readDisplayNamePreference(userId)) === null) return { ok: false, reason: "no-display-name" };
```
**Today's insert, kept untouched for the no-limit branch** (lines 215-218):
```ts
const insert = db.insert(models)
  .values({ clerkUserId: userId, name: trimmed, snapshot: envelope, isPublic, startedFromId, startedFromName })
  .returning({ id: models.id });
const [row] = startedFromId === null ? await insert : (await db.batch([insert, copyCountIncrement(startedFromId)]))[0];
```
Keep the literal `db.batch(` in the action body: `lib/entitlements/server-trust.test.ts` line 362 recognises a write only as `db.(insert|update|delete|batch|execute)(` in the action file.

- `duplicateModel` (lines 359-406): same shape, insert at line 388; refusal type `DuplicateModelResult` is `{ saved: false, reason }`. D-13 (ask when the source is private and the copy would be public) is asked by the page; the action's own visibility rule is unchanged.
- `setModelPublic` (lines 519-542): put the limited private branch **above** the existing `db.update(`; `ownership.test.ts` lines 580-586 pin that update's `.set({ isPublic })` and two-part `where`.
```ts
if (!isPublic) {
  const entitlements = await requireEntitlements();
  if (!entitlements.has("private-boards")) return { ok: false, reason: "not-premium" };
}
```
- **Stand-in branches** for `saveModel` first save and `duplicateModel` follow `setModelPublic`'s signed-out branch (lines ~505-514), gated through `lib/rack-stand-in-server.ts`.

### `lib/shop/shop-refusal.ts` (value + class)

Add `"private-limit"` to `ShopRefusalReason`, and a class beside these two:
```ts
export class NoDisplayNameError extends Error {
  constructor(message = "no-display-name") { super(message); this.name = "NoDisplayNameError"; }
}
```

### `components/design/design-store.tsx`

`saveForFirstTime` (lines 2109-2137). **Trap:** every other refusal falls through to `BlockedNameError`:
```ts
if (!result.ok) {
  if (result.reason === "no-display-name") { askForDisplayName(); throw new NoDisplayNameError(); }
  throw new BlockedNameError();
}
```
Use an exhaustive switch with a `never` check. Keep the `boardOnScreenRef.current !== board` drop (lines 2119, 2130). `boardOnScreenRef` is a ref; the remembered-name and "Saving..." fixes need it exposed as state.

**Late Delete and Rename:** copy the board-naming guard (lines 1354-1358):
```ts
const setOpenBoardLocked = (modelId: string, next: boolean) => {
  if (openModelIdRef.current !== modelId) return;
  lockedRef.current = next;
  setState((prev) => ({ ...prev, locked: next }));
};
```
New handlers go in the `exempt` set at `design-store.test.ts` line 553 and follow its guard assertions (lines 783-790).

### `components/design/save-button.tsx` and `board-name-tab.tsx`

- `startSave` is where D-14 goes: after the signed-out and `modelId !== null` branches and **before** `if (!trimmed) setNamePromptOpen(true)`. A count that looks full is asked afresh at the press.
- `settleFirstSaveFailure` treats `BoardLimitError` like `NoDisplayNameError` (stay quiet; the window is open):
```ts
if (error instanceof BlockedNameError) { setRefusedName(name); setNamePromptOpen(true); return; }
if (error instanceof NoDisplayNameError) return;
console.error("Shaper: first save failed", error);
```
- Late answers: `resumeSaveAfterName = useRef<string | null>` holds only the name; `firstSaveInFlight` and `firstSaveError` are unkeyed. Model the fix on `unlockState`, which is already keyed to its board:
```ts
const [unlockState, setUnlockState] = useState<{ modelId: string; kind: "busy" | "failed" } | null>(null);
const mine = unlockState?.modelId === modelId ? unlockState : null;
```
- `board-name-tab.tsx` passes `saveForFirstTime` straight to `BoardNamePrompt` (lines 151-156); it needs the same at-once window on a full rack.

### `components/setup/board-name-prompt.tsx` (D-06 line)

Catch block: add `BoardLimitError` beside the `NoDisplayNameError` close.
```ts
if (caught instanceof NoDisplayNameError) { handleOpenChange(false); return; }
setError(caught instanceof BlockedNameError ? SHOP_COPY.blockedName : SAVE_FAILED);
```
No-jump idiom (copy it for "This will be board 2 of 3"):
```tsx
<div className="grid *:[grid-area:1/1]">
  <p data-save-box-shop-line className="mt-1 text-xs text-surf-ink-muted">{lead}...</p>
  {allowance !== null && (
    <p aria-hidden data-save-box-room className="invisible mt-1 text-xs">...</p>
  )}
</div>
```
`board-name-prompt.test.ts` pins the `useEntitlements()` destructuring line and the `saveBoxLead, SHOP_COPY` import with regexes; edit them together.

### Count route and hook (D-05, D-06, D-14, strip)

**`app/api/private-boards/route.ts`** (keep: `dynamic = "force-dynamic"`, id from the session only, stand-in for signed out, error logged without id, `no-store`):
```ts
const { userId } = await auth();
used = userId ? await countPrivateBoards(userId) : await standInPrivateCountForRequest();
...
return Response.json({ used }, { headers: { "Cache-Control": "private, no-store" } });
```
It answers `{ used, saved }`. It is a route, not a Server Action, so Save is never queued behind it.

**Consequences to plan:**
- `lib/db/queries.ts` `countPrivateBoards` skips a hidden private board (`rackShopState(row) === "private"`); the discretion ruling counts it.
- `lib/private-boards-route.test.ts` (line 75) asserts that skip, and `e2e/prod/test-rack.spec.ts` asserts `toEqual({ used: null })`. Both change.
- The rack's heading counts private boards from `shopOf(...) === "private"` (`board-rack.tsx` lines 436-441), which also skips hidden ones. Make it agree with the server's rule.

**Hook:** `components/setup/use-private-count.ts`: reset during render on reopen, `AbortController`, null on any failure, validate the number:
```ts
export function privateCountOf(body: unknown): number | null {
  const used = typeof body === "object" && body !== null ? (body as { used?: unknown }).used : null;
  return typeof used === "number" && Number.isInteger(used) && used >= 0 ? used : null;
}
```
Ask only when limits are in force (no request off or interim). D-14 also needs an awaitable one-off read at the press.

### `components/setup/board-rack.tsx`

- `handleDuplicate` (lines 345-367) has the same blocked-name fall-through:
```ts
if (result.reason === "no-display-name") { askForDisplayName(); return; }
setDuplicateErrors((prev) => ({ ...prev, [model.id]: SHOP_COPY.blockedName }));
```
- `handleTogglePublic` (lines 457-478): add `private-limit` before the final `else announce(SHOP_COPY.rack.toggleFailed)`; the existing `chooseShop(model, null)` and `setOpenBoardShop(model.id, model.shop)` already undo the optimistic change.
- D-08 and D-13 boxes are state like `makingPublic` (lines 505-541). Each new open window joins `frozen` (line 291):
```ts
const frozen = renamingModel !== null || deletingModel !== null || makingPublic !== null || privateLockOpen || menuOpen;
```
- Dialogs mount beside the rack, never inside a `Menu.Popup` (lines 758-788).
- D-02 "Save as a File" and the rack's own: `handleSaveAsFile` (lines 377-384) calls `downloadBoardFile(name, fields)` synchronously inside the tap.
- Delete and Rename (lines 313-343) switch to the new board-naming store handlers.
- Heading (lines 693-701): `rackHeadingLine(boards.length, kind)` includes the never-saved board. With limits in force use the server's `savedCount` (D-16); otherwise unchanged. The over-the-number line (D-15) is a further `<p>` in the same wrapping flex row.

### `components/setup/rack-config.ts` (heading words)

Follow `rackPrivateCountText`: a pure function over `{ count, limits, signedIn, planUnread }`, words in `RACK_COPY`:
```ts
privateUsed: (used: number, allowance: number) => `${used} of ${allowance} private ${allowance === 1 ? "board" : "boards"} used`,
```
Keep `rackHeadingLine(count, kind, viaMenu)` and `rackCountText` as they are for "no limit"; tests and specs pin them.

### `app/page.tsx` / `app/test-rack/page.tsx`

`BoardRackData` already holds `rows = await listModels(userId)`; pass `savedCount={rows.length}` to `SetupScreen`. Note the failed-read path sets `rows = []`; that must not read as "0 of 3". On the practice page make `savedCount` opt-in (query or cookie, like `?startedFrom=`), so existing FAIR walks do not change.

### `components/limits/limit-copy.ts`

**Analog:** `components/locks/lock-copy.ts`: one `Object.freeze` object, functions for sentences with figures, names and prices from the table.
```ts
function priceLine(tier: TierId): string | null {
  if (tier === "free") return null;
  const price = TIER_PRICE_CENTS[tier];
  return `${TIER_NAMES[tier]} is ${priceText(price.month)} a month or ${priceText(price.year)} a year.`;
}
export const LOCK_COPY = Object.freeze({ seePlans: "See Plans", notNow: "Not Now", ... } as const);
```
Words quoted by the founder: D-01 "Your rack is full: 3 of 3 boards saved.", D-06 "This will be board 2 of 3.", D-07 "All 5 private boards are used", D-13 "This board is private. The copy will be in the Shop." with Duplicate and Cancel, D-15 the over-the-number line. Figures come from `LIMITS`, never typed. D-20: a test holds that no function yields "12 of 3" or "board 4 of 3".
**Test analog:** `components/locks/lock-copy.test.ts` (expected names and prices are read from the table; an `everyWord()` walk).

### `components/limits/board-limit-window.tsx` (D-02, D-07, D-17)

**Analog:** `components/locks/plan-lock-dialog.tsx`. Reuse `LOCK_OVERLAY` and `LOCK_EDGE`.
```tsx
<DialogContent showCloseButton={false} overlay={LOCK_OVERLAY} initialFocus={notNowRef}
  className={cn("max-h-[85dvh] overflow-y-auto bg-surf-panel text-surf-ink sm:max-w-sm", LOCK_EDGE)}>
  ...
  <DialogClose render={<Button ref={notNowRef} type="button" variant="outline" />}>{LOCK_COPY.notNow}</DialogClose>
  <Link href={PRICING_ROUTE} onClick={() => onOpenChange(false)} className={cn(buttonVariants(), SEE_PLANS_CLASS)}>See Plans</Link>
```
`SEE_PLANS_CLASS` is module-private there; copy or export it. Buttons per case: Save: See Plans, Go to My Boards, Save as a File, Not Now (EPIC: no See Plans). Refused copy: See Plans, Not Now. Keep the body a plain view component so Vitest can render each variant. The `data-lock-exempt` attribute on the buttons keeps them working on a locked board.

### `components/limits/board-limit-provider.tsx` and `app/layout.tsx`

**Analog:** `components/community-provider.tsx` (context, a `useMemo` value, a hook that throws outside the provider) with its `askForDisplayName` as the "open the window from anywhere" call.
```ts
export function useCommunity(): CommunityContextValue {
  const value = useContext(CommunityContext);
  if (!value) throw new Error("useCommunity must be used inside CommunityProvider");
  return value;
}
```
Mount the provider above the design store's `<Provider>` if the store calls it (as `CommunityProvider` is), and the window beside `<DisplayNameDialog />`.

### Ask-first boxes (D-08, D-13)

**Analog:** `components/setup/make-public-dialog.tsx`: `AlertDialog` shell, `busy` state around `await onConfirm()`, an `error` slot, `PRIMARY_CLASS` on the action, Cancel first.
D-08 asks only when privates exceed the plan's private number (GOOD); at or under it switches at once. FAIR keeps its existing one-way box.

### `components/limits/rack-full-strip.tsx` (D-01)

**Analog:** `components/auth/sign-in-banner.tsx`, mounted in `app/design/layout.tsx` directly after `<SignInBanner />`.
```tsx
const dismissed = useSyncExternalStore(subscribeToDismissal, readBannerDismissal, getServerDismissed);
...
<div data-print-hide className="flex flex-none items-center justify-center gap-4 bg-surf-canvas px-6 py-2 text-center">
  <p className="text-balance text-sm text-surf-ink">...</p>
  <button type="button" aria-label="Dismiss" onClick={handleDismiss}
    className="flex size-8 coarse:size-11 shrink-0 -my-1.5 coarse:-my-3 items-center justify-center rounded-md text-surf-ink-muted ...">
    <XIcon className="size-4" />
  </button>
```
Dismissal (`lib/models/banner-dismissal.ts`): pure `shouldShow...` plus `try`/`catch` `sessionStorage` helpers with their own exported key. Show only when the fetch has answered full **and** `modelId === null`. It is never up with the sign-in strip (one needs signed out, one signed in). Check one line at 360 and 390 dots.

### `lib/account/import-designs.ts` (D-09, D-10, D-21)

**Analog:** `planImport`, pure and shared by preview and server. The "first ones that fit" function walks `plan.add` then `plan.copies` with two budgets (total, private); already-there boards cost nothing. Extend the result types at the foot of the file:
```ts
export type ListMyBoardIdsResult = { signedIn: true; ids: string[] } | { signedIn: false };
export type ImportMyDesignsResult =
  | { imported: true; added: number; alreadyThere: number; copies: number; failed: string[] }
  | { imported: false; reason: "signed-out" | "invalid" };
```
Grow `ImportTotals` and `addImportTotals` with the left-out list; include it only when limits are in force.

### `app/actions/account.ts`

`listMyBoardIds` stays **one select** (`ownership.test.ts` lines 509-513). `importMyDesigns`: the loop keeps its two `db.insert` calls for no-limit; the limited branch uses the guarded batch per row.
```ts
const isPublic = premium ? false : named && !isBlockedName(write.name);
try {
  if (write.kind === "new" && write.keepId !== null) {
    const [kept] = await db.insert(models).values({ id: write.keepId, ... }).onConflictDoNothing({ target: models.id }).returning({ id: models.id });
```
An empty answer from the guarded keep-id insert falls through to the fresh insert; empty again means no room. With limits in force, a board that would be private for its name or a missing display name is left out when there is no private room (D-10), never made public. The rename on the row needs no server change (`write.name` already feeds row and design).

### Import section and view

**Analog:** the two files themselves. `import-designs-section.tsx` holds steps and state (`Phase`, `LoadedFile`, `importBatches(loaded.boards)`; send only ticked entries). `import-designs-view.tsx` is markup only (no action, no Clerk), so tests can draw each step; extend `ImportPreview`. Everything stays in the page, never a pop-up. Words in `your-data-copy.ts`, held by `your-data-copy.test.ts`:
```ts
expect(IMPORT.willAdd(3, ["Fish", "Log", "Egg"])).toBe("3 boards will be added: Fish, Log and Egg.");
```
These files must not import anything from `components/locks/*`, `lib/entitlements/lock`, `lockOf` or `useLock` (`lib/entitlements/enforcement.test.ts`). `importWritesNothing` and the Import button's state must count ticks.

**Inline display-name field (D-21):** copy the refusal map and `save` call from `components/community/display-name-field.tsx` / `display-name-dialog.tsx`; do not open the dialog from this page.
```ts
const { handoff, displayName, save } = useCommunity();
const result = await save(draft);   // { ok } or reason: blocked-name | taken | empty | reserved | failed
```

### `lib/models/rack-models.ts` / `use-rack-boards.ts` (D-19)

`rackBoardFigures` (lines 82-95) does `holdOutlineToLength`, then `summarizeDesign`, then art. Split it in two halves, add `summary` to `RackModel` (filled where `rackModelsAndDrops` already calls it, line 118), and in the hook compute only the art for saved boards:
```ts
for (const entry of entries) {
  if (entry.kind === "saved") figures.set(entry.id, figuresOrNull(`saved board ${entry.id}`, entry.model.snapshot));
}
```
The unsaved board stays live. Keep the try/catch-and-drop behaviour. Add a source pin that the hook never summarizes a saved board.

### `scripts/measure-rack.ts`

No analog. Method and numbers in RESEARCH finding H; the bar is D-19 (100 boards no more than 2.0 s after 3, longest freeze under 1.0 s).

### The "plan could not be read" view

`reader.ts`: add `"unreadable"` to `TIER_VIEWS`; `entitlementsFor` answers `tieredAnswer("free")`. `entitlements-server.ts`: when the view is `unreadable` and the caller is signed in (session or brand stand-in), skip the record read and set `unreadable = true`; do not use `PRETEND_HIGH_RECORD`.
```ts
if (!namesATier(view)) {
  try { record = await readAccountEntitlement(userId); }
  catch { unreadable = true; console.error("Shaper: an account's tier could not be read"); }
}
```
`tier-picker.tsx`: one more entry in `CHOICES` (`{ value, label, wide? }`). Tests listing the views: `reader.test.ts` lines 392-414, `tier-picker-labels.test.ts`, `e2e/tier-picker.spec.ts`; add the cookie case to `e2e/prod/tier-picker.spec.ts`.

### Stand-ins and e2e helpers

- `lib/rack-stand-in-server.ts`: every function opens with the literal-env guard; add stand-in saved count and refusals this way, **opt-in by cookie** (absent answers nothing).
```ts
if (!rackStandInRouteEnabled({ nodeEnv: process.env.NODE_ENV, flag: process.env.SHAPER_RACK_STAND_IN })) return null;
```
Cookie names and pure deciders live in `lib/models/rack-stand-in.ts`. No file under `components/` imports the server file.
- Walks: `standInClerk(page, { signedIn: true })` + `freshPracticeRack(page)` + `asShaper(page, tier)`, as in `e2e/save-box-lines.spec.ts` lines 61-63. `tierView(page, "live-interim" | "live-today")` proves nothing changes. Helpers: `e2e/helpers/{clerk,practice-rack,plan,tier}.ts`. No new env setting is needed; `playwright.config.ts` already sets `SHAPER_RACK_STAND_IN`, `SHAPER_TIER_PICKER` and `SHAPER_TIERS_LIVE: "0"`.
- `e2e/save-box-lines.spec.ts` sb4 checks the box does not change size; the D-06 line must pass it.
- Fake db (`import-designs-action.test.ts`): a recording Proxy chain offering `select`, `insert`, `update`, `delete`; the limited path needs `batch` and `execute` added.

## Shared Patterns

| Pattern | Source | Apply to |
|---|---|---|
| `await auth()` first; never a client-supplied owner, count, cap or tier | `app/design/actions.ts` lines 152-153; `server-trust.test.ts` | all actions and the route |
| `requireEntitlements()` before any statement on a write | `lib/entitlements-server.ts` | every limited branch |
| No limit means today's statement, unchanged | RESEARCH Pattern 1 | save, duplicate, make private, import |
| Every statement scoped to the owner | `lib/db/ownership.test.ts`; exact-SQL test for `db.execute` | `board-writes.ts` |
| Errors logged without the account id or driver message | `app/api/private-boards/route.ts`, `entitlements-server.ts` | route, actions, scripts |
| Tier names and prices only from the tier table | `lib/entitlements/names-source.test.ts` scans `app/`, `components/`, `lib/`, `scripts/` | all copy and code, comments aside |
| Words in `*-copy.ts` held by tests | `lock-copy.ts`, `your-data-copy.ts`, `rack-config.ts` | all new words |
| Stand-ins dead in production: literal `process.env.NODE_ENV` | `rack-stand-in-server.ts` | every stand-in |
| A late answer never touches another board | `design-store.tsx` lines 1354-1358, 2119 | store, save button, limit window |
| A new file in `components/setup/` with "rack" in its name must join `RACK_FILES` | `components/setup/rack-source.test.ts` lines 90-96 | only if placed there |

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `scripts/measure-rack.ts` | script | batch | No measuring script was identified; use RESEARCH finding H |

The import tick list (scrolling checkbox rows) has no existing list to copy; keep it inside `import-designs-view.tsx` with `coarse:min-h-11` rows.

## Metadata

**Analog search scope:** `app/`, `components/`, `lib/`, `scripts/`, `e2e/`, `playwright.config.ts`
**Pattern extraction date:** 2026-12-27
