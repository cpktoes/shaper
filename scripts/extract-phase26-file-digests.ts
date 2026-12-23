/**
 * GENERATED FILE PRODUCER — writes lib/pro-files/__fixtures__/browser-file-digests.json: what the browser's own way of
 * making each Pro file produced, recorded before Phase 26 moves the making to the server, so the server's files can be
 * held to them (`lib/pro-files/long-sheet.test.ts`).
 *
 *   npx --no-install tsx scripts/extract-phase26-file-digests.ts
 *
 * run from the repository root. Running it twice writes the same bytes. Nothing in the fixture is typed by hand.
 *
 * The JSON is keyed by kind. This plan (26-01) records the One Long Sheet; plan 26-02 adds the other three kinds to the
 * same file, and the script keeps whatever kinds it does not itself record.
 *
 * THE LONG SHEET, THE BROWSER'S WAY. Until Phase 26 the sheet was drawn in the page: TEMPLATE's print window
 * (`components/template/export-preview-dialog.tsx`) read the open board's worked-out values from the design store
 * (`components/design/design-store.tsx`) and called `buildLongSheetPdf`. `browserLongSheet` below is that road written
 * out line for line: each of the store's own memos in the store's own order, then the dialog's own lines. It calls
 * `buildLongSheetPdf` directly and never the server's `longSheetFile`, and it never goes through `summarizeDesign`:
 * the two roads are written separately on purpose, so that the test which compares them means something.
 *
 * What is recorded, per sheet: the SHA-256 of the PDF's bytes with its creation date and its id removed (the idiom of
 * `components/template/build-brd-overview-pdf.test.ts`; those two lines differ on every run and nothing else does), and
 * the length of what was hashed. The boards: every one of the 151 of `phase16SurfaceBoards()` and
 * `phase17ChannelBoards()`, named after its label, in Imperial with no logo; and the first twelve again in Metric with
 * the brand stand-in's `wide` fixture logo.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildLongSheetPdf, longSheetFileName } from "@/components/template/build-long-sheet-pdf";
import { brandFixtureLogo } from "@/lib/brand/__fixtures__/brand-fixture-logos";
import type { BrandLogo } from "@/lib/brand-preference";
import { thinningStartsOf } from "@/lib/geometry/blank-fit";
import { buildBoardProfile } from "@/lib/geometry/board-profile";
import { holdOutlineToLength } from "@/lib/geometry/board-size";
import { DEFAULT_BOTTOM } from "@/lib/geometry/bottom";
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

/**
 * The long sheet as the browser made it: the design store's memos, then the print window's lines. `state` is the board
 * as the store holds it once opened.
 */
function browserLongSheet(state: DesignSnapshotFields, system: UnitsSystem, brandLogo: BrandLogo | null): Uint8Array {
  // ---- components/design/design-store.tsx, memo by memo, in the store's order ----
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
  const crossSectionInput = designCrossSectionInput(outlineGeometry, sideProfile, effectiveRails, state.outline.length, {
    bottom: stateBottom,
    board: bottomBoard,
  });
  const crossSectionVolume = computeCrossSectionVolume(crossSectionInput);
  const quotedVolumeLitres = deriveQuotedVolumeLitres(volumeResult, crossSectionVolume, volumeResult.importingTemplate);

  // What the store hands the print window (`useDesign()`): `outline` is the resolved outline.
  const outline = resolvedOutline;
  const boardName = state.boardName;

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

const boards = [...phase16SurfaceBoards(), ...phase17ChannelBoards()];
if (boards.length !== 151) throw new Error(`expected 151 fixture boards, found ${boards.length}`);

const longSheet: LongSheetDigest[] = [];
boards.forEach(({ label, fields }, index) => {
  // The board as the store holds it once opened: read through the save's own reader, named after its label.
  const state = parseSnapshot(buildSnapshot({ ...fields, boardName: label } as DesignSnapshotFields));
  longSheet.push(digestOf(label, state, "imperial", "none"));
  if (index < WITH_LOGO_AND_METRIC) longSheet.push(digestOf(label, state, "metric", "wide"));
});

// Kinds this script does not record (plan 26-02's) are kept as they are.
const existing: Record<string, unknown> = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : {};
const fixture = {
  ...existing,
  _generatedBy: "scripts/extract-phase26-file-digests.ts",
  _note: "What the browser's own way made, before Phase 26 moved it to the server. A PDF is hashed with its creation date and id removed. Never edit by hand: re-run the script.",
  "long-sheet": longSheet,
};

mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(fixture, null, 2)}\n`);
console.log(`wrote ${longSheet.length} long-sheet digests (${boards.length} boards) to ${path.relative(process.cwd(), OUT)}`);
