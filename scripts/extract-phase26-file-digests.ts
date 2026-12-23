/**
 * GENERATED FILE PRODUCER — writes lib/pro-files/__fixtures__/browser-file-digests.json: what the browser's own way of
 * making each Pro file produced, recorded before Phase 26 moves the making to the server, so the server's files can be
 * held to them (`lib/pro-files/long-sheet.test.ts`).
 *
 *   npx --no-install tsx scripts/extract-phase26-file-digests.ts
 *
 * run from the repository root. Running it twice writes the same bytes. Nothing in the fixture is typed by hand.
 *
 * The JSON is keyed by kind: the One Long Sheet (plan 26-01), and the STEP file, the 3D .dxf and the .brd (plan 26-02).
 * The script keeps whatever kinds it does not itself record.
 *
 * THE OPEN BOARD, THE BROWSER'S WAY. Every file the browser made was made from the open board's worked-out values in
 * the design store (`components/design/design-store.tsx`). `storeBoard` below is that store written out line for line:
 * each of its own memos, in its own order. It never calls `designSurface`, `summarizeDesign` or any builder under
 * `lib/pro-files/`: the browser's road and the server's are written separately on purpose, so that the tests which
 * compare them mean something.
 *
 * THE LONG SHEET, THE BROWSER'S WAY. Until Phase 26 the sheet was drawn in the page: TEMPLATE's print window
 * (`components/template/export-preview-dialog.tsx`) read the open board's worked-out values from the design store and
 * called `buildLongSheetPdf`. `browserLongSheet` below is the dialog's own lines over `storeBoard`. It calls
 * `buildLongSheetPdf` directly and never the server's `longSheetFile`.
 *
 * What is recorded, per sheet: the SHA-256 of the PDF's bytes with its creation date and its id removed (the idiom of
 * `components/template/build-brd-overview-pdf.test.ts`; those two lines differ on every run and nothing else does), and
 * the length of what was hashed. The boards: every one of the 151 of `phase16SurfaceBoards()` and
 * `phase17ChannelBoards()`, named after its label, in Imperial with no logo; and the first twelve again in Metric with
 * the brand stand-in's `wide` fixture logo.
 *
 * THE STEP FILE AND THE 3D .DXF, THE BROWSER'S WAY. The 3D page (`components/3d/three-d-screen.tsx`) built the board's
 * surface from the store's values (`built.surface`) and handed it, with the board's name, to a background worker
 * (`components/3d/cad-files.worker.ts`), which called the two writers in `lib/export/cad-files.ts`. `browserSurface`
 * is the page's own lines; `cadStep` and `cadDxf` are called here as the worker called them. The STEP's header carries
 * a time: the browser wrote a fixed one, and the server writes the time of the request, so the STEP is recorded with
 * one fixed time of this script's own (`DIGEST_STEP_STAMP`, written beside each digest), which the test hands the
 * server's builder. Nothing else in a STEP depends on when it was made.
 *
 * What is recorded, per file: the writer's own file name, the SHA-256 of its bytes, their length, and the writer's
 * counts (a STEP's cross-sections; a .dxf's slices and faces). The boards: every eighth of the 151, in fixture order
 * (19 boards), named after their labels.
 *
 * THE .BRD, THE BROWSER'S WAY. The 3D page's Export .brd File (`onExport` in `components/3d/three-d-screen.tsx`) took
 * the channels out of the bottom, built the surface again when that changed it, stood the file's sections where the
 * bottom changes, read FINS' own fins, and called `makeBrdExport` (`components/3d/export-cnc.ts`), the page's own
 * function. `browserBrd` is `onExport` line for line. Until plan 26-07 it called that same function; the page no longer
 * carries it (the server makes the file now), so `browserBrd` calls what it called, `brdFileWithPreview`
 * (`lib/export/brd-write-preview.ts`), with the very arguments it passed on. Run again after that change, this script
 * wrote the same digests. It never calls the server's `brdProFile`.
 *
 * What is recorded, per file: the file's name, the SHA-256 of its bytes, their length, its count of cross-sections, and
 * the three notes the page worked out beside it (a swallow written square, channels left out, a quad's fins not
 * written). The boards: the same 19, plus every board among the 151 with a swallow tail or a quad fin setup.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildLongSheetPdf, longSheetFileName } from "@/components/template/build-long-sheet-pdf";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import type { BrandLogo } from "@/lib/brand-preference";
import { brdBottomStations, brdFileBottom, brdLeavesChannelsOut, brdTailWrittenSquare } from "@/lib/export/brd";
import { brdFileWithPreview } from "@/lib/export/brd-write-preview";
import { cadDxf, cadStep } from "@/lib/export/cad-files";
import { thinningStartsOf } from "@/lib/geometry/blank-fit";
import { buildBoardProfile } from "@/lib/geometry/board-profile";
import { holdOutlineToLength } from "@/lib/geometry/board-size";
import { buildBoardSurface, type BoardSurface } from "@/lib/geometry/board-surface";
import { DEFAULT_BOTTOM, resolveBottom } from "@/lib/geometry/bottom";
import { brdFinFields } from "@/lib/geometry/brd-fins";
import { prepareBoardBlank } from "@/lib/geometry/custom-rocker";
import {
  designBottomBoard,
  designCrossSectionInput,
  deriveEffectiveFins,
  deriveEffectiveRails,
  deriveEffectiveVolume,
  deriveQuotedVolumeLitres,
  deriveRailValues,
  deriveTemplateValues,
} from "@/lib/geometry/design";
import { computeFinPlacement, importedFinTailFromOutline } from "@/lib/geometry/fins";
import { buildOutline } from "@/lib/geometry/outline";
import { computeRailBands } from "@/lib/geometry/rail-bands";
import { computeTemplateMarks } from "@/lib/geometry/template";
import type { UnitsSystem } from "@/lib/geometry/units";
import { computeCrossSectionVolume, computeVolume } from "@/lib/geometry/volume";
import { wingFigures } from "@/lib/geometry/wing-figures";
import { resolveWingStations, wingFinEdges as wingFinEdgesOf } from "@/lib/geometry/wing-lock";
import { outlineForFins, placedWings } from "@/lib/geometry/wings";
import { phase16SurfaceBoards } from "@/lib/geometry/__fixtures__/phase16-boards";
import { phase17ChannelBoards } from "@/lib/geometry/__fixtures__/phase17-channel-boards";
import { buildSnapshot, parseSnapshot, type DesignSnapshotFields } from "@/lib/models/design-snapshot";

const OUT = path.resolve(process.cwd(), "lib/pro-files/__fixtures__/browser-file-digests.json");

/** How many of the boards are also recorded in Metric with a logo. */
const WITH_LOGO_AND_METRIC = 12;

/** The time written into every recorded STEP's header. Fixed, so the same board is always the same bytes. */
export const DIGEST_STEP_STAMP = "2026-12-23T00:00:00";

/** One board in every this-many is recorded as a STEP and a 3D .dxf: 19 of the 151. */
const CAD_EVERY = 8;

/**
 * The open board as the design store works it out: `components/design/design-store.tsx`, memo by memo, in the store's
 * own order. `state` is the board as the store holds it once opened.
 */
function storeBoard(state: DesignSnapshotFields) {
  const stateBottom = state.bottom ?? DEFAULT_BOTTOM;
  const foil = state.foil;
  const resolvedOutline = resolveWingStations(holdOutlineToLength(state.outline), state.fins, state.finsImportTemplate).outline;
  const outlineGeometry = buildOutline(resolvedOutline);
  const finOutline = outlineForFins(resolvedOutline);
  const finGeometry = finOutline === resolvedOutline ? outlineGeometry : buildOutline(finOutline);

  const blankCopy = state.blank?.copy ?? null;
  const blankRocker = state.blank?.rocker;
  const preparedBlank = blankCopy ? prepareBoardBlank({ copy: blankCopy, rocker: blankRocker }) : null;
  const sideProfile = buildBoardProfile({
    length: state.outline.length,
    rocker: state.rocker,
    foil,
    blank:
      preparedBlank && state.blank
        ? {
            prepared: preparedBlank,
            placement: state.blank.placement,
            nose12Offset: state.blank.nose12Offset,
            tail12Offset: state.blank.tail12Offset,
            deckSkin: state.blank.deckSkin,
            tipStyle: state.blank.tipStyle,
            fineTuneSurface: state.blank.fineTuneSurface,
            ...thinningStartsOf(state.blank),
          }
        : null,
  });

  const effectiveRails = deriveEffectiveRails(state.rails, sideProfile.effectiveFoil, state.railsImportFoilThickness);
  const templateValues = deriveTemplateValues(resolvedOutline, outlineGeometry);
  const estimatorRailBands = computeRailBands(effectiveRails, "exact");
  const railValues = deriveRailValues(estimatorRailBands);

  const effectiveFins = deriveEffectiveFins(state.fins, state.finsImportTemplate, finOutline, finGeometry);
  const finImportedTail = state.finsImportTemplate ? importedFinTailFromOutline(finGeometry) : null;
  const finPlacement = computeFinPlacement(effectiveFins, finImportedTail);
  const wingFinEdges = wingFinEdgesOf(finPlacement.marks);

  const effectiveVolume = deriveEffectiveVolume(state.volume, templateValues, railValues);
  const volumeResult = computeVolume(effectiveVolume, templateValues, railValues);
  const bottomBoard = designBottomBoard(resolvedOutline, outlineGeometry, sideProfile, finPlacement);
  const resolvedBottom = resolveBottom(stateBottom, bottomBoard);
  const crossSectionInput = designCrossSectionInput(outlineGeometry, sideProfile, effectiveRails, state.outline.length, {
    bottom: stateBottom,
    board: bottomBoard,
  });
  const crossSectionVolume = computeCrossSectionVolume(crossSectionInput);
  const quotedVolumeLitres = deriveQuotedVolumeLitres(volumeResult, crossSectionVolume, volumeResult.importingTemplate);

  // What the store hands a page (`useDesign()`): `outline` is the resolved outline, `bottom` the board's own.
  return {
    outline: resolvedOutline,
    boardName: state.boardName,
    finSystem: state.finSystem,
    bottom: stateBottom,
    outlineGeometry,
    sideProfile,
    effectiveRails,
    templateValues,
    railValues,
    effectiveFins,
    finPlacement,
    wingFinEdges,
    bottomBoard,
    resolvedBottom,
    quotedVolumeLitres,
  };
}

/** The long sheet as the browser made it: the print window's own lines over the open board. */
function browserLongSheet(state: DesignSnapshotFields, system: UnitsSystem, brandLogo: BrandLogo | null): Uint8Array {
  const { outline, boardName, outlineGeometry, templateValues, railValues, wingFinEdges, quotedVolumeLitres } = storeBoard(state);

  // ---- components/template/export-preview-dialog.tsx, as Download PDF built it ----
  const placed = placedWings(outline.wings ?? [], outlineGeometry);
  const wings = wingFigures(placed, wingFinEdges, system);
  const marks = computeTemplateMarks(outlineGeometry, placed);
  const dims = {
    length: templateValues.length,
    widePointWidth: templateValues.widePointWidth,
    centerThickness: railValues.centerThickness,
    noseWidth12in: outlineGeometry.noseWidthAt12in,
    tailWidth12in: outlineGeometry.tailWidthAt12in,
    widePointOffset: outline.widePointOffset,
    volumeLitres: quotedVolumeLitres,
    wings,
  };
  const doc = buildLongSheetPdf({ geometry: outlineGeometry, marks, boardName, system, dims, brandLogo });
  const fileName = longSheetFileName(boardName);
  doc.setDocumentProperties({ title: fileName.replace(/\.pdf$/i, "") });
  return new Uint8Array(doc.output("arraybuffer"));
}

/** The surface the 3D page drew and made its files from: `built.surface` in `components/3d/three-d-screen.tsx`. */
function browserSurface(state: DesignSnapshotFields): { surface: BoardSurface; boardName: string } {
  const { outlineGeometry, sideProfile, effectiveRails, outline, boardName, bottom, bottomBoard } = storeBoard(state);
  const surface = buildBoardSurface({
    sections: designCrossSectionInput(outlineGeometry, sideProfile, effectiveRails, outline.length, { bottom, board: bottomBoard }),
    geometry: outlineGeometry,
    rockerAt: sideProfile.rockerAt,
  });
  return { surface, boardName };
}

/**
 * The .brd as the browser made it: `onExport` in `components/3d/three-d-screen.tsx`, line for line, over the open
 * board, with the three notes the page set beside the file.
 */
function browserBrd(state: DesignSnapshotFields) {
  const {
    outlineGeometry,
    sideProfile,
    effectiveRails,
    outline,
    boardName,
    finPlacement,
    finSystem,
    effectiveFins,
    bottom,
    bottomBoard,
    resolvedBottom,
  } = storeBoard(state);
  const built = { surface: browserSurface(state).surface };

  // ---- onExport ----
  const fileBottom = brdFileBottom(bottom, bottomBoard);
  let surface = built.surface;
  let fileResolved = resolvedBottom;
  if (fileBottom !== bottom) {
    surface = buildBoardSurface({
      sections: designCrossSectionInput(outlineGeometry, sideProfile, effectiveRails, outline.length, { bottom: fileBottom, board: bottomBoard }),
      geometry: outlineGeometry,
      rockerAt: sideProfile.rockerAt,
    });
    fileResolved = resolveBottom(fileBottom, bottomBoard);
  }
  // What the page's own `makeBrdExport` did, written out: it passed these very arguments straight on.
  const file = brdFileWithPreview(
    surface,
    boardName,
    { bottomStations: brdBottomStations(fileResolved), fins: brdFinFields(finPlacement, finSystem) },
    { resolved: fileResolved, board: bottomBoard, profile: sideProfile },
  );
  return {
    file,
    swallowNote: brdTailWrittenSquare(built.surface),
    channelsNote: brdLeavesChannelsOut(bottom),
    quadNote: effectiveFins.finSetup === "quad",
  };
}

/** A PDF's bytes as text with its creation date and id removed: everything that is drawn and written. */
function pdfContent(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("latin1")
    .replace(/\/CreationDate \(D:[^)]*\)/, "")
    .replace(/\/ID \[[^\]]*\]/, "");
}

interface LongSheetDigest {
  label: string;
  system: UnitsSystem;
  logo: "none" | "wide";
  bytes: number;
  sha256: string;
}

function digestOf(label: string, state: DesignSnapshotFields, system: UnitsSystem, logo: "none" | "wide"): LongSheetDigest {
  const content = pdfContent(browserLongSheet(state, system, logo === "wide" ? brandFixtureLogo("wide") : null));
  return { label, system, logo, bytes: content.length, sha256: createHash("sha256").update(content, "latin1").digest("hex") };
}

interface StepDigest {
  label: string;
  name: string;
  stamp: string;
  bytes: number;
  sha256: string;
  sections: number;
}

interface DxfDigest {
  label: string;
  name: string;
  bytes: number;
  sha256: string;
  slices: number;
  faces: number;
}

interface BrdDigest {
  label: string;
  name: string;
  bytes: number;
  sha256: string;
  sections: number;
  /** The page's own three notes for this board. */
  swallowNote: boolean;
  channelsNote: boolean;
  quadNote: boolean;
}

const sha256Of = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

const boards = [...phase16SurfaceBoards(), ...phase17ChannelBoards()];
if (boards.length !== 151) throw new Error(`expected 151 fixture boards, found ${boards.length}`);

const longSheet: LongSheetDigest[] = [];
const step: StepDigest[] = [];
const dxf: DxfDigest[] = [];
const brd: BrdDigest[] = [];
boards.forEach(({ label, fields }, index) => {
  // The board as the store holds it once opened: read through the save's own reader, named after its label.
  const state = parseSnapshot(buildSnapshot({ ...fields, boardName: label } as DesignSnapshotFields));
  longSheet.push(digestOf(label, state, "imperial", "none"));
  if (index < WITH_LOGO_AND_METRIC) longSheet.push(digestOf(label, state, "metric", "wide"));

  if (index % CAD_EVERY === 0) {
    // ---- components/3d/cad-files.worker.ts: the two writers, on the page's own surface and the board's name ----
    const { surface, boardName } = browserSurface(state);
    const stepFile = cadStep(surface, boardName, DIGEST_STEP_STAMP);
    step.push({
      label,
      name: stepFile.name,
      stamp: DIGEST_STEP_STAMP,
      bytes: stepFile.data.byteLength,
      sha256: sha256Of(stepFile.data),
      sections: stepFile.sectionCount,
    });
    const dxfFile = cadDxf(surface, boardName);
    dxf.push({
      label,
      name: dxfFile.name,
      bytes: dxfFile.data.byteLength,
      sha256: sha256Of(dxfFile.data),
      slices: dxfFile.sliceCount,
      faces: dxfFile.faceCount,
    });
  }

  // The .brd: the same 19 boards, and every board with a swallow tail or a quad fin setup.
  if (index % CAD_EVERY === 0 || state.outline.tail.kind === "swallow" || state.fins.finSetup === "quad") {
    const { file, swallowNote, channelsNote, quadNote } = browserBrd(state);
    brd.push({
      label,
      name: file.name,
      bytes: file.data.byteLength,
      sha256: sha256Of(file.data),
      sections: file.sectionCount,
      swallowNote,
      channelsNote,
      quadNote,
    });
  }
});

// Kinds this script does not record (plan 26-02's) are kept as they are.
const existing: Record<string, unknown> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
const fixture = {
  ...existing,
  _generatedBy: "scripts/extract-phase26-file-digests.ts",
  _note:
    "What the browser's own way made, before Phase 26 moved it to the server. A PDF is hashed with its creation date and id removed; every other file is hashed whole. Never edit by hand: re-run the script.",
  "long-sheet": longSheet,
  step,
  dxf,
  brd,
};

mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(fixture, null, 2)}\n`);
console.log(
  `wrote ${longSheet.length} long-sheet, ${step.length} step, ${dxf.length} dxf and ${brd.length} brd digests (${boards.length} boards) to ${path.relative(process.cwd(), OUT)}`,
);
