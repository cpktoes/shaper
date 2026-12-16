# Phase 20: Pro Files — One Long Sheet and 3D CAD Files - Pattern Map

**Mapped:** 2026-12-09
**Files analyzed:** 17 new or modified
**Analogs found:** 16 / 17 (the STEP writer's surface fitting has no analog; its file shell does)

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `lib/export/step.ts` (writeStep + readStep) | utility (file writer + reader) | transform | `lib/export/stl.ts`, `lib/export/brd.ts` | role-match (fit maths: none) |
| `lib/export/step.test.ts` | test | transform | `lib/export/formats.test.ts`, `lib/export/cnc-files.test.ts` | exact |
| `lib/export/dxf.ts` (add `faces`, `DxfFace`, reader) | utility | transform | itself (lines 41-86 writer, 105-146 reader) | exact |
| `lib/export/cnc-files.ts` (`CNC_LAYERS.mesh`) | config | transform | itself (line 39) | exact |
| `lib/export/cad-files.ts` (cadDxf, cadStep) | service | transform | `lib/export/cnc-files.ts` (`cncFiles`, `cncZip`) | exact |
| `lib/geometry/template.ts` (long-sheet layout, captions, shop lines) | utility (pure layout) | transform | `computeStripLayout` and siblings in the same file | exact |
| `components/template/template-drawing.ts` (shared helpers lifted) | utility | transform | helpers in `build-strip-pdf.ts` and `build-template-pdf.ts` | role-match |
| `components/template/build-long-sheet-pdf.ts` | service (jsPDF builder) | file-I/O | `components/template/build-strip-pdf.ts` | exact |
| `components/download.ts` (one shared `download()`) | utility | file-I/O | `download()` in `components/3d/export-cnc.ts` 14-25 | exact (lift) |
| `components/3d/export-cnc.ts` (two new savers) | service | file-I/O | `saveBrdExport` / `exportForCnc` | exact |
| `components/3d/three-d-controls.tsx` (two buttons, done lines, locked pair) | component | request-response | `ExportSection` 306-345 | exact |
| `components/3d/three-d-copy.ts` (new words) | config | n/a | existing `THREE_D_COPY` | exact |
| `components/template/export-preview-dialog.tsx` (fourth card) | component | request-response | `artifactCards` 78-103 | exact |
| `components/brand-provider.tsx` (derived pro flag) | provider | request-response | `storedOf` / `useBrand` | role-match |
| worker for the CAD bytes (`*.worker.ts`; ruled in, D-19: built ahead, the tap saves the cached bytes) | utility | event-driven | `components/setup/brd-look.worker.ts` | exact |
| source test (new pins) | test | n/a | `components/brand/brand-source.test.ts` | exact |
| e2e: free/premium CAD buttons + long-sheet download | test | request-response | `e2e/three-d-export.spec.ts`, `e2e/helpers/brand.ts` | exact |

## Pattern Assignments

### `lib/export/step.ts` (utility, transform)

**Analog:** `lib/export/stl.ts`. The shape to copy is a long header comment (what, why, layout, "readX is this writer's own reader, for the tests", "Pure: no React, browser or database import"), then named constants, a header/name sanitiser, `writeX`, an interface for the read-back, and `readX` that throws on a bad file.

**Imports** (stl.ts lines 14-15): `import type { Vec3 } from "../geometry/board-surface";` — relative, no `@/` in `lib/export`. The prototype is at `/private/tmp/claude-501/s/901488334674/scratchpad/research20/proto/step.ts` and is the source for the fit.

**Name sanitiser pattern** (stl.ts 29-33): map every character outside the safe set to `?`, then cut. For STEP the research says `[A-Za-z0-9 .\-_]`, 80 characters, only inside quoted STEP strings.
```typescript
export function stlHeader(stem: string): string {
  const ascii = Array.from(stem, (ch) => (/^[\x20-\x7e]$/.test(ch) ? ch : "?")).join("");
  const room = HEADER_BYTES - HEADER_PREFIX.length - HEADER_SUFFIX.length;
  return `${HEADER_PREFIX}${ascii.slice(0, room)}${HEADER_SUFFIX}`;
}
```
**Reader contract** (stl.ts 87-107): a `StlRead` interface and `readStl` that throws when the file does not match what it states. `readStep` should return the counts it finds (solids, shells, faces, closed) plus the bounding box and volume by its own integration, so tests compare against `computeCrossSectionVolume(sections).volumeLitres` and the board's own length and width. Never a typed number.

**CRLF/number text:** `import { CRLF, formatMm } from "./xyz"` as `dxf.ts` does (line 18). STEP lines can use plain `\n`, but numbers must still be the surface's own millimetres with no conversion (D-17).

---

### `lib/export/step.test.ts` (test, transform)

**Analog:** `lib/export/formats.test.ts` (header comment lines 10-14 are the rule: expected values are the sample read back or an independent implementation) and `lib/export/cnc-files.test.ts` (board-level files built through the app's own functions). Build the surface the way `components/3d/three-d-screen.tsx:333-340` does, with the Phase 16 fixtures named in the research (`phase16Boards`, `phase17ChannelBoards`, `phase16WingBoards`). Imports in tests: `vitest`, `node:fs` where needed, relative paths.

---

### `lib/export/dxf.ts` (utility, transform) — 3DFACE addition

**Analog:** itself. Keep the wireframe prefix byte for byte. Add `export interface DxfFace { layer: string; corners: readonly Vec3[] }` beside `DxfPolyline` (lines 22-26) and `writeDxf(polylines, faces = [])`, writing faces after the loop and before `ENDSEC` with the same `group()` helper.

**Writer idiom** (lines 46-48, 76-79):
```typescript
const group = (code: number, value: string | number) => { out.push(String(code), String(value)); };
...
group(0, "ENDSEC");
group(0, "EOF");
return out.join(CRLF) + CRLF;
```
**Reader idiom** (lines 105-146): pairs array, a `code === 0` branch that switches entity, then a per-entity branch for codes 8 / 10 / 20 / 30. Add a `3DFACE` entity reading codes 10-13, 20-23 and 30-33, and add `faces` to `DxfRead` (the `{ header, polylines }` return at 145).

---

### `lib/export/cnc-files.ts` and `lib/export/cad-files.ts` (config + service)

**Analog:** `cnc-files.ts` lines 39 and 58-69. `CNC_LAYERS` is the one list of layer names; add the mesh layer there so the name is "named beside the others" (D-05).
```typescript
export function cncFiles(surface: BoardSurface, boardName: string): { files: CncFile[]; sliceCount: number } {
  ...
    { layer: CNC_LAYERS.outline, points: outline, closed: true },
    { layer: CNC_LAYERS.deck, points: profile.deck, closed: false },
```
`cadDxf(surface, name)` reuses the same polyline list builder (extract it, do not copy) and passes the screen's triangles as `faces`. It returns `{ name, data, ...counts }` like `cncZip` (`export-cnc.ts` line 72-73 reads `.name`, `.data`, `.sliceCount`). The file name goes through `boardFileStem` (`lib/models/board-file`).

---

### `lib/geometry/template.ts` (pure layout) and `components/template/build-long-sheet-pdf.ts`

**Analog:** `computeStripLayout`, `stripFurniture`, `stripMarkSegments`, `tailClosureSegments`, and the builder in `components/template/build-strip-pdf.ts`.

**Builder skeleton** (build-strip-pdf.ts 368-406): `new jsPDF({ unit: "mm", format, orientation })`, `doc.setDrawColor(0); doc.setTextColor(0);`, compute lines/segments/rows/tail closure from the layout, then draw with the private `drawOutlineCurve`, `drawStringer`, `drawMarkTicks`, `drawTailClosure`, `drawLabelRows`, `drawScaleSquare`, `drawNameBlock`. For a long sheet use `format: [inchesToMm(23), height]`, one page, no `addPage`. Return the `jsPDF` doc.

**Imports to copy** (lines 17-47): `jsPDF from "jspdf"`, `@/lib/geometry/template` placement functions, `inchesToMm`/`UnitsSystem` from `@/lib/geometry/units`, `formatCalibrationMark` from `@/lib/geometry/measure-display`, and from `build-template-pdf` the exported `drawScaleSquareCaption`, `nameBlockContent`, `templateNameBlockText`. The private helpers in the strip builder (lines 124-340) are what `template-drawing.ts` lifts.

**File name and print line** (lines 492-504): `stripFileName` is a lowercase slug plus `-paper-saver.pdf`. The long sheet must instead go through `boardFileStem` (D-10), with a `-long-sheet.pdf` suffix; it downloads, it does not call `printPdf`. No raw 25.4 and no `PAPER_MM` copy; paper size comes from `inchesToMm(23)` (D-09, D-17). The scale square caption follows the system: `scaleSquareCaptionText(system)` (line 98) already gives `2"` and `50.8 mm`.

---

### `components/download.ts` and `components/3d/export-cnc.ts`

**Analog:** `export-cnc.ts` lines 14-25. Lift this function exactly and export it, then have `saveBrdExport`, `board-file-download.ts` and the new savers call it.
```typescript
function download(name: string, data: Uint8Array, type: string): void {
  const blob = new Blob([data as Uint8Array<ArrayBuffer>], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = name; link.hidden = true;
  document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
```
**Saver shape** (lines 61-64): `export function saveBrdExport(file) { download(...); return { fileName: file.name, sliceCount: file.sectionCount }; }`. Mirror it for the STEP and `.dxf` with the counts the writers return, so the done line quotes only what was counted (D-14). Keep the "synchronous, inside the tap, nothing awaited" comment (Safari rule). D-19 settles the worker: the bytes are built AHEAD in a Worker and cached; the tap then calls `download` on them synchronously, so the inside-the-tap rule holds.

---

### `components/3d/three-d-controls.tsx` and `three-d-copy.ts`

**Analog:** `ExportSection` (lines 306-345). Copy the structure: `ThreeDSectionHeading`, a full-width `Button` with `data-lock-exempt`, `disabled={state.kind === "cant-build"}`, the accent classes, a muted `mt-2 text-xs text-surf-ink-muted font-normal` note, and the `role="status"` done line. All words come from `THREE_D_COPY` (use the product's own names: Export .brd File, Export STEP File, Export 3D .dxf File). The two new buttons sit under Export .brd File (D-13); the free locked pair uses `aria-disabled` plus one line, in the idiom of `data-brand-locked` in `your-brand.tsx` line 53. Props follow the existing style: state and callbacks handed in by `three-d-screen.tsx` (lines 468-520 hold `makeBrdExport`/`saveBrdExport` use).

---

### `components/template/export-preview-dialog.tsx` (fourth card)

**Analog:** lines 78-103 (`ExportArtifact` union and `artifactCards`). Add `"long"` to `type ExportArtifact = "overview" | "full" | "strip"` and a fourth object `{ value, title, description }`; keep `"full"` the default. Card class `ARTIFACT_CARD_CLASS` (line 111) uses `aria-pressed`; the locked state for a free shaper adds `aria-disabled` and the one premium line. With this card picked the accent Print button's label becomes the download wording (D-12) and calls the builder, then `download()`, instead of `printPdf`. Update the file's header comment, which already narrates each card.

---

### Premium flag and dynamic import

**Analog:** `components/brand/your-brand.tsx` lines 22-38 and `components/brand-provider.tsx` (`storedOf`, line ~82: `handoff.kind === "premium" ? handoff.brand : null`). The server decides (`isPremiumClaims`); the browser reads `useBrand().handoff.kind === "premium"`. Add a derived flag (the research says `premium` is already a name inside the provider, so pick another, for example `proFiles`).
```typescript
const { handoff } = useBrand();
const premium = handoff.kind === "premium";
useEffect(() => { if (premium) void import("./your-brand-section"); }, [premium]);
```
Here, the effect imports `@/lib/export/cad-files` (and `build-long-sheet-pdf`) only when premium, holding the module in a `useRef` so the tap can call it synchronously. A free page never receives the way to make the file (D-15): nothing may import these modules statically from a free path.

---

### Worker (ruled in by D-19 — build ahead; the tap downloads cached bytes synchronously, so Safari's inside-the-tap rule still holds)

**Analog:** `components/setup/brd-look.worker.ts` 1-30 and `open-board-file.tsx` 104 and 150-153.
```typescript
const scope = self as unknown as { onmessage: ((event: MessageEvent<{ id: number; ... }>) => void) | null; postMessage: (m: { id: number; result: ... }) => void };
scope.onmessage = (event) => { const { id } = event.data; let result; try { result = work(...); } catch { result = { ok: false, ... }; } scope.postMessage({ id, result }); };
```
Created as `new Worker(new URL("./x.worker.ts", import.meta.url), { type: "module" })`, held in `workerRef = useRef<Worker | null>(null)`, with a fall-back on the page when construction fails (`lookOnPage`).

---

### Source test

**Analog:** `components/brand/brand-source.test.ts` lines 1-45 (`REPO_ROOT` from `import.meta.url`, `stripComments`, `read`, `sourceFiles(...folders)`). Pin: no static import of `cad-files`, `step` or `build-long-sheet-pdf` from any module a free page loads; `lib/export/` has no `25.4`; the new sheet is in `lib/units-isolation.test.ts`'s walk (D-17).

---

### e2e

**Analog:** `e2e/three-d-export.spec.ts` (download wait: `Promise.all([page.waitForEvent("download"), button.click()])`, then `download.path()` and `readFileSync` to read bytes, lines 150-153 and 196-200; copy from `THREE_D_COPY` rather than retyping labels, line 3) and `e2e/helpers/brand.ts` (`await brandStandIn(page, choice)` before the first `goto`; with no call the visitor is free). Free test: locked buttons present, no download. Premium test: bytes read back with `readStep` / `readDxf` / a PDF page count. The iPhone project is WebKit, so keep the "download inside the tap" case.

## Shared Patterns

### Units isolation (D-17, Rule 2)
**Apply to:** `step.ts`, `dxf.ts`, `cad-files.ts`, `build-long-sheet-pdf.ts`. No `25.4`, no `/10`; paper from `inchesToMm`, captions via `formatCalibrationMark` / `scaleSquareCaptionText`. `lib/units-isolation.test.ts` walks the print surfaces.

### Pure writers
**Apply to:** everything in `lib/export` and `lib/geometry`. Header comment states "Pure: no React, browser or database import"; every exported function tested; each writer has its own reader for the tests.

### File naming
**Apply to:** all three downloads. `boardFileStem` from `lib/models/board-file` (as `e2e/three-d-export.spec.ts` imports it), with the suffix fixed in the copy.

### Download inside the tap
**Apply to:** the three new buttons. Synchronous hidden-link `download()`; no await before it (Safari).

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| surface fitting inside `step.ts` (pchip strips, B-spline entities, topology cuts) | utility | transform | No spline or B-rep code exists; use the research prototype and its Pattern 1 and 2, with the tip-row fix built in |

## Metadata

**Analog search scope:** `lib/export`, `lib/brand`, `components/3d`, `components/template`, `components/brand`, `components/setup`, `e2e`
**Files scanned:** about 25
**Pattern extraction date:** 2026-12-09
