---
phase: 19-your-brand-on-the-order-form-and-in-the-shaping-bay
reviewed: 2026-12-08T18:30:00Z
depth: deep
files_reviewed: 80
files_reviewed_list:
  - app/actions/brand.ts
  - app/layout.tsx
  - components/3d/board-scene.ts
  - components/3d/three-d-screen.tsx
  - components/account/your-data-copy.ts
  - components/app-settings-dialog.tsx
  - components/brand-provider.tsx
  - components/brand/brand-logo-row.tsx
  - components/brand/brand-preview.test.ts
  - components/brand/brand-preview.ts
  - components/brand/brand-source.test.ts
  - components/brand/logo-picture.ts
  - components/brand/your-brand-copy.test.ts
  - components/brand/your-brand-copy.ts
  - components/brand/your-brand-section.tsx
  - components/brand/your-brand.tsx
  - components/design/phone-menu.tsx
  - components/print-sheets/__fixtures__/order-form-inputs.ts
  - components/print-sheets/__fixtures__/sheet-images-from-disk.ts
  - components/print-sheets/order-form-bottom-pages.ts
  - components/print-sheets/order-form-brand.test.ts
  - components/print-sheets/order-form-brand.ts
  - components/print-sheets/order-form-branded-sheet.test.ts
  - components/print-sheets/order-form-input.ts
  - components/print-sheets/order-form-layout.ts
  - components/print-sheets/order-form-page-1.ts
  - components/print-sheets/order-form-page-2.ts
  - components/print-sheets/order-form-rail-instructions.ts
  - components/print-sheets/order-form-words.ts
  - components/print-sheets/phase19-free-sheet-golden.test.ts
  - components/print-sheets/sheet-images.ts
  - components/print-sheets/sheet-page.ts
  - components/print-sheets/sheet-pdf.test.ts
  - components/print-sheets/sheet-pdf.ts
  - components/settings-menu.tsx
  - components/summary/use-order-form-sheet-input.ts
  - components/ui/input.css.test.ts
  - drizzle/0014_brand_preferences.sql
  - drizzle/0015_brand_wall_logo.sql
  - drizzle/meta/_journal.json
  - e2e/app-settings.spec.ts
  - e2e/brand-bay.spec.ts
  - e2e/brand-settings.spec.ts
  - e2e/brand-summary.spec.ts
  - e2e/brand-upload.spec.ts
  - e2e/brand-wall-logo.spec.ts
  - e2e/fit-defaults.spec.ts
  - e2e/helpers/brand-pictures.ts
  - e2e/helpers/brand.ts
  - e2e/phone-sideways-top-bar.spec.ts
  - e2e/prod/brand-stand-in.spec.ts
  - lib/account/account-data.test.ts
  - lib/account/account-data.ts
  - lib/brand-preference.test.ts
  - lib/brand-preference.ts
  - lib/brand-server.ts
  - lib/brand/__fixtures__/brand-fixture-logos.ts
  - lib/brand/__fixtures__/png-bytes.ts
  - lib/brand/brand-stand-in.test.ts
  - lib/brand/brand-stand-in.ts
  - lib/brand/brand-write.test.ts
  - lib/brand/brand-write.ts
  - lib/brand/logo-saves.test.ts
  - lib/brand/logo-saves.ts
  - lib/brand/logo-size.test.ts
  - lib/brand/logo-size.ts
  - lib/db/ownership.test.ts
  - lib/db/queries.ts
  - lib/db/schema.ts
  - lib/geometry/shaping-bay.test.ts
  - lib/geometry/shaping-bay.ts
  - lib/preference-handoff.test.ts
  - lib/preference-handoff.ts
  - lib/premium.test.ts
  - lib/premium.ts
  - scripts/check-preference-columns.ts
  - scripts/extract-phase19-free-sheet-golden.ts
  - scripts/make-brand-fixture-logos.ts
findings:
  critical: 0
  warning: 2
  info: 9
  total: 11
status: issues_found
---

# Phase 19: Code Review Report

**Reviewed:** 2026-12-08T18:30:00Z
**Depth:** deep
**Files Reviewed:** 80
**Status:** issues_found

## Summary

Phase 19 puts a premium shaper's logo and five contact lines on the printed order form and on the 3D bay's walls, with a
second optional wall logo. The review traced the six cross-file questions the orchestrator posed, with scratch
measurements where a reading alone could not settle the point (`npx tsx` against the real `order-form-brand.ts`).

**What holds up, and how it was checked:**

1. **The premium gate.** Every one of the three Server Actions (`app/actions/brand.ts:53-113`) runs `await auth()`, then
   returns quietly for a signed-out caller, then asks `brandWriteAllowed` (signed in AND `isPremiumClaims(sessionClaims)`)
   before any database statement; `lib/db/ownership.test.ts:256-275` pins that order and that no action takes an owner id.
   Reads go only through `resolveBrandHandoff` (`lib/brand-server.ts:49-60`), which never reads a free account's columns
   and reads a premium account's with the session's own `userId`. `isPremiumClaims` is pure, imports nothing, and fails
   closed on any claim shape but `metadata.plan === "pro"`. The dev stand-in is reachable only for a signed-out caller
   AND `process.env.NODE_ENV !== "production"` AND the flag exactly `"1"` — the flag lives only in
   `playwright.config.ts`'s `webServer.env`, which `playwright.prod.config.ts:31-35` strips; `e2e/prod/brand-stand-in.spec.ts`
   proves the cookie is inert against `next start`. No path was found by which a free, signed-out or lapsed account reads or
   writes another account's brand.
2. **The uploaded picture.** The browser only ever emits `canvas.toDataURL("image/png")` (`logo-picture.ts:51-52`,
   prefix-checked) and an SVG is rasterised through an `<img>` from a blob URL, so no SVG text is ever stored. On the server
   `parseStoredLogo` (`lib/brand-preference.ts:124-147`) requires the exact `data:image/png;base64,` prefix, a pure base64
   body, at most 500,000 characters, the eight-byte PNG signature, an `IHDR` chunk, and that the header's width and height
   equal the stored ones, each 1..1024. `uploadedLogo` additionally requires exactly the three keys. The five text lines
   reach the screen through React text nodes and attributes, the SVG page through `<text>` children, and the PDF through
   `pdf.text` — no markup path. `missingGlyphs` strips anything Inter lacks before printing.
3. **The saves.** Lines and layout go as per-field patches that `parseBrandPatch` accepts whole or refuses whole, and
   `brandUpdateSet` names only the columns given (plus `updatedAt`); the two logos sit on two separate
   `createPreferenceWriteQueue` instances (`lib/brand/logo-saves.ts`) writing three columns each, never the other's.
   Two devices editing different lines cannot wipe each other.
4. **Schema and migrations.** 0014 (nine columns) and 0015 (three) are purely additive and nullable; `drizzle/meta/`
   carries `0014_snapshot.json` and `0015_snapshot.json`; `scripts/check-preference-columns.ts` lists all 18 columns with
   matching Postgres types. Because Drizzle names every column on an insert, **both** migrations must reach production
   before this code deploys — the script's header already says so ("two more migrations recorded").
5. **Printing.** `fitLines` shrinks by one factor to the 5 pt floor and cuts with "…" only below it (`order-form-brand.ts:139-156`).
   Measured: five lines at full size stand 15.6 mm in the 26.2 mm room, so neither layout can overflow the box
   vertically. For a free shaper `headerItems` takes the old `wordmarkItem` branch and `pageMarkItems(..., credit=false)`
   emits exactly the pre-phase items; `phase19-free-sheet-golden.test.ts` hashes every page of eight boards against a
   fixture recorded before the brand existed.
6. **The bay.** `bayLogoOf` prefers the wall logo, then the paper logo, then `null` for the founder's two
   (`lib/brand-preference.ts:242-248`). `buildBay.hangLogos` (`board-scene.ts:687-744`) takes down the previous meshes,
   geometries, materials and textures before hanging new planes, and a texture that arrives after a newer hanging began
   is disposed, not hung (the `generation` guard). The fits in `lib/geometry/shaping-bay.ts:504-521` are pure and tested.

**What does not hold up** is below: two Warnings, both about the brand *claiming* to be saved when it was not, and nine
Info items. The unit suites named in `files_reviewed_list` were run at review time (see the note at the end).

## Warnings

### WR-01: A save the server quietly refuses is treated as a success — typed lines and a picked logo can vanish on reload with no notice

**Status: fixed in `f8cce320`.** The three actions answer `{ saved: true }` or `{ saved: false, reason: "signed-out" | "locked" | "refused" }`
(`lib/brand/brand-save-result.ts`); a refusal is terminal (no retry ladder, the unsent patch is kept) and shows the row's
save-failed line at once. Thrown errors keep the ladder and `onGiveUp`. The stand-in's save cookie also takes `refuse`.

**File:** `app/actions/brand.ts:55-56`, `:79-80`, `:101-102`, `:105`; `components/brand-provider.tsx:104-110`, `:171-179`, `:184-193`
**Issue:** Each action returns a resolved promise, writing nothing, when the caller is signed out, when `brandWriteAllowed`
says the session is no longer premium, or when the parser refuses the payload. The provider's line queue treats any
resolved promise as "landed" and deletes the sent keys from `unsavedPatchRef` (lines 106-110); the logo queues treat it as
landed and never set `logoSaveFailed` / `wallLogoSaveFailed`. The screen keeps showing the change, the preview and the
bay follow it, and the row's save-failed line never shows.

This is reachable. D-03 lets the founder remove `plan: "pro"` at any time; Clerk refreshes the session token within about
a minute, so a shaper with App Default Settings open keeps typing into a dialog the page handoff said was premium while
every save from then on is silently dropped. On the next load the account is locked and everything typed after the
lapse is gone. The same happens if a session's claims are ever missing `metadata` (a Clerk template change) between page
load and the save. The copied pattern (`app/actions/units.ts`) carries one small value that can only be re-picked; here it
is a 500,000-character picture and five lines a shaper typed.
**Fix:** Let the actions say what happened, and let the queue hear it:
```ts
// app/actions/brand.ts
export type BrandSaveResult = { saved: true } | { saved: false; reason: "signed-out" | "not-premium" | "refused" };
export async function saveBrandLogo(logo: ...): Promise<BrandSaveResult> {
  const { userId, sessionClaims } = await auth();
  if (!userId) { await signedOutBrandSave(); return { saved: false, reason: "signed-out" }; }
  if (!brandWriteAllowed({ userId, sessionClaims })) return { saved: false, reason: "not-premium" };
  const columns = parseBrandLogoUpload(logo);
  if (columns === null) return { saved: false, reason: "refused" };
  await db.insert(...);
  return { saved: true };
}
// components/brand-provider.tsx — in each queue's `save`:
save: async (sent) => {
  const result = await saveBrandLogo(sent);
  if (!result.saved) throw new BrandSaveRefused(result.reason); // the ladder runs out and onGiveUp shows the row's line
},
```
`ownership.test.ts` still passes (the gate order is unchanged). For a `not-premium` refusal the provider could also flip
the handoff to `locked` so the dialog locks at once instead of after reload.

### WR-02: The lines' queue gives up in silence — a shaper offline for twenty seconds loses what they typed with no line to say so

**Status: fixed in `61cd9d06`.** `linesSaveFailed` / `clearLinesSaveFailed` in the brand provider; one status line under the
five fields (`data-brand-lines-status`, warning ink) reading "Your lines couldn't be saved. Check your connection and try
again."; written into 19-UI-SPEC.md as item 34 ("Added at the code review (2026-12-08)"). The optional `online` retry was not added.

**File:** `components/brand-provider.tsx:101-115`
**Issue:** The lines-and-layout queue is built without `onGiveUp`, so after the 1 s / 4 s / 15 s ladder a failed save of
the name, phone, address or contact line is abandoned (`lib/preference-handoff.ts:167-174` logs for an operator only).
The unsaved patch stays in `unsavedPatchRef` and is re-sent only if the shaper happens to make another change; if they
close the dialog and later reload, the typed lines are gone and nothing ever told them. UI-SPEC Amended 5 added the
save-failed line for the logo because "a logo that silently failed to save would vanish on the next load" — exactly the
same is true of a typed address. The retry ladder was sized for a one-tap units pick, not for free text.
**Fix:** Pass an `onGiveUp` on the lines queue that sets a `linesSaveFailed` flag, and show one muted line under the five
fields (beside the D-27 note) reading, say, "Your lines couldn't be saved. Check your connection and try again."; clear it
on the next successful save. Optionally let the queue retry once more when the browser comes back online
(`window.addEventListener("online", ...)` in the provider, calling `request({ ...unsavedPatchRef.current })`).

## Info

### IN-01: `handlePick` awaits `prepareLogo` with no catch — an unexpected throw leaves "Getting your logo ready…" on screen forever

**Status: fixed in `2dfd437d`.**

**File:** `components/brand/brand-logo-row.tsx:113-115`
**Issue:** `prepareLogo` wraps the known throwers (`createImageBitmap`, `file.text()`, `image.decode()`, `toDataURL`), but
not `URL.createObjectURL`, `new Image()` in a hostile environment, or any future exception. If it rejects, `setStatus`
stays at `"reading"`, the rejection is unhandled, and the row never recovers until another pick.
**Fix:** Wrap the await: `const prepared = await prepareLogo(file).catch((): PreparedLogo => ({ ok: false, problem: "cannot-open" }));`.

### IN-02: A production server bundle imports a test fixture module that reads PNGs from disk

**Status: fixed in `72dc1462`.** Lazy `await import(...)` inside `standInHandoff()`; a source test forbids any static value import of a `__fixtures__` module.

**File:** `lib/brand-server.ts:26`, `lib/brand/__fixtures__/brand-fixture-logos.ts:9-30`
**Issue:** `app/layout.tsx` → `brand-server.ts` statically imports `brandFixtureLogo`, so `node:fs`, `node:path` and the
fixture table ship in every page's server bundle and sit in production's import graph (dead there, since the stand-in is
off). `brand-source.test.ts` skips `__fixtures__` and cannot see it. If anyone later calls it on a hot path, it would read
`lib/brand/__fixtures__/*.png` from `process.cwd()` on Vercel, where those files are not traced into the deployment.
**Fix:** Load it lazily inside the stand-in branch only: `const { brandFixtureLogo } = await import("./brand/__fixtures__/brand-fixture-logos");` in `standInHandoff()`.

### IN-03: Circular import between the dialog and its last section

**Status: filed as to-do.**

**File:** `components/brand/your-brand.tsx:20`, `components/app-settings-dialog.tsx:42`
**Issue:** `your-brand.tsx` imports `GROUP_LABEL_CLASS` from `app-settings-dialog.tsx`, which imports `YourBrand` from
`your-brand.tsx`. It works today because the constant is read inside render, not at module evaluation, but a future
module-level use on either side would be `undefined` at load with no error.
**Fix:** Move `GROUP_LABEL_CLASS` to a small `components/app-settings-styles.ts` (or `components/brand/your-brand-copy.ts`'s
neighbour) and import it in both.

### IN-04: The "can't be printed" note can name invisible characters

**Status: filed as to-do.**

**File:** `components/print-sheets/order-form-brand.ts:120-122`; `components/brand/brand-preview.ts:96`
**Issue:** An `<input type="text">` strips line breaks but keeps a pasted tab (U+0009), which Inter has no glyph for.
Measured: a name with `\t` yields `missing: ["\t"]`, so the note prints "These characters can't be printed and are left
off: " followed by nothing visible. (A newline, reachable only by a crafted call, is the same.)
**Fix:** In `printedLines`, treat whitespace-class characters as space before measuring: `typed.replace(/\s+/g, " ")`, and
in `brandPreviewNotes` drop entries matching `/^\s$/` (or show a visible name such as `tab`).

### IN-05: The server validates only a PNG's first 24 bytes — a crafted body breaks every print for that account until replaced

**Status: filed as to-do.**

**File:** `lib/brand-preference.ts:124-147`; `components/print-sheets/sheet-pdf.ts:143-148`
**Issue:** A valid signature and IHDR with a corrupt IDAT passes `parseStoredLogo`. The `<img onError>` backstop hides it
in the settings section, but `activeBrandOf` still hands it to the order form, where `pdf.addImage` throws and the shaper
sees `SHEET_PICTURES_FAILED` on every print. Only reachable by a crafted Server Action call against one's own account
(the browser's `toDataURL` cannot produce it), so no cross-account effect.
**Fix:** Either decode the PNG on the server (one `zlib.inflateSync` of the IDAT data, or a tiny chunk-CRC walk) before
accepting, or make `activeBrandOf`/the section share the `brokenSrc` backstop so a broken logo prints as "no brand"
instead of failing the print.

### IN-06: `loader.load` has no error callback — a picture that fails to decode leaves the walls bare and `data-bay-logos` never "ready"

**Status: fixed in `8def2141`.** `components/3d/bay-logo-fallback.ts` holds the pure rule (ignore a stale failure, fall back to
the founder's two for a shaper's picture, settle a founder's own so the bay still reports ready); `e2e/brand-bay.spec.ts` breaks the picture on purpose.

**File:** `components/3d/board-scene.ts:706-720`
**Issue:** On a failed load the hanging never completes, `onLogos` never fires, the four planes stay invisible and there
is no fall-back to the founder's logos. Same reachability as IN-05 (a stored logo always passed the PNG header check);
noted because the spec at `three-d-screen.tsx:433-435` promises "a shaper's bay never shows the founder's logos first",
and a bare wall is the third state nobody designed.
**Fix:** Pass an `onError` that disposes the record for that picture and, for a brand hanging, re-hangs `null`
(the founder's two) through the same `generation` guard.

### IN-07: SVG drawing through `drawImage` is verified in Chromium and WebKit only

**Status: filed as to-do.**

**File:** `components/brand/logo-picture.ts:88-100`
**Issue:** An SVG with a `viewBox` but no `width`/`height` is drawn by `context.drawImage(img, 0, 0, w, h)` at the rung
size. Research proved this in Chromium and WebKit; Firefox has historically drawn nothing (or thrown) for an SVG `<img>`
with no intrinsic size, which `encodeRung` would hand back as a blank PNG rather than a refusal — a stored logo of
transparent pixels. Unverified here; a desktop Firefox shaper is plausible.
**Fix:** Before drawing an SVG, set explicit `width`/`height` attributes on the root `<svg>` from `svgIntrinsicSize` in the
blob (one string replace on the text already read), or at least check the encoded PNG is not fully transparent before
keeping it.

### IN-08: The lines a shaper types are kept untrimmed on the client until blur, trimmed on the server — one visible difference after reload

**Status: filed as to-do.**

**File:** `lib/brand-preference.ts:370-373`; `components/brand/your-brand-section.tsx:131-141`
**Issue:** `applyBrandEdit` keeps a line "as typed, spaces and all", and `commit` sends `draft.trim()`, so the normal path is
consistent. But the unmount path (`your-brand-section.tsx:143-153`) and `setBrandLine` itself accept any string; a caller
that passes an untrimmed value stores leading spaces in the provider while the server stores the trimmed line, so the
preview and the printed sheet differ until reload. Not reachable from the current UI; a trap for the next caller.
**Fix:** Trim inside `setBrandLine` (`const kept = value.trim().slice(0, …)`) so the provider's state is always what the
server will hold.

### IN-09: Two decodes of the same 500 KB data URL per hanging

**Status: filed as to-do.**

**File:** `components/3d/board-scene.ts:731-736`
**Issue:** The side and end logos each call `loader.load(brand.src, …)`, so the same picture is decoded twice and uploaded
to the GPU twice on every hanging; `onLogos` waits for both. Harmless for correctness; noted because a later change
that gives the two places different fits could reasonably assume one texture.
**Fix:** Load once and share the `Texture` between the two materials (one `loader.load`, two `MeshBasicMaterial`s), or
accept and document the duplication.

---

**Test run at review time.** `npx vitest run` over the brand suites, the golden free-sheet test, `sheet-pdf.test.ts`,
`ownership.test.ts`, `shaping-bay.test.ts`, `account-data.test.ts` and `units-isolation.test.ts`: **18 files, 627 tests,
all passed** (exit 0, 669 s). No finding above depends on a failing test; the free shaper's sheet hashes byte for byte
against the pre-phase golden.

_Reviewed: 2026-12-08T18:30:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
