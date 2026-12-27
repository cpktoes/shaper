/**
 * The digests of a board's files, for the sixteen boards of `SYMMETRICAL_LIFT_FILE_LABELS` (quick 261226-skr): the .brd,
 * the STEP and the 3D .dxf from the server's own builders, and the order form's pages in both systems. Shared by the
 * script that wrote the record (`scripts/extract-symmetrical-lift-before.ts`) and the test that holds the app to it
 * (`lib/pro-files/symmetrical-lift-files.test.ts`), so both make the files the same way. TEST SUPPORT ONLY.
 */
import { buildOrderFormSheets } from "@/components/print-sheets/order-form-sheets";
import { orderFormInput } from "@/components/print-sheets/__fixtures__/order-form-inputs";
import { orderFormOptionsOf, sha256, type SymmetricalLiftBoard } from "@/lib/geometry/__fixtures__/symmetrical-lift-boards";
import { buildSnapshot, parseSnapshot, type DesignSnapshotFields } from "@/lib/models/design-snapshot";
import { brdProFile } from "../brd-file";
import { dxfFile, stepFile } from "../cad-files";

/** The one time written into every recorded STEP, so the same board is always the same bytes. */
const STEP_STAMP = "2026-12-26T00:00:00";

/** One board's five digests, by file. */
export type SymmetricalLiftFileDigests = Record<"brd" | "step" | "dxf" | "orderFormImperial" | "orderFormMetric", string>;

export function symmetricalLiftFileDigests(board: SymmetricalLiftBoard): SymmetricalLiftFileDigests {
  // The board as the route hands it to a builder: read through the save's own reader, named after its label.
  const sent = parseSnapshot(buildSnapshot({ ...board.fields, boardName: board.label } as DesignSnapshotFields));
  const pages = (system: "imperial" | "metric") =>
    sha256(JSON.stringify(buildOrderFormSheets(orderFormInput({ ...orderFormOptionsOf(board), system }))));
  return {
    brd: sha256(brdProFile(sent).bytes),
    step: sha256(stepFile(sent, STEP_STAMP).bytes),
    dxf: sha256(dxfFile(sent).bytes),
    orderFormImperial: pages("imperial"),
    orderFormMetric: pages("metric"),
  };
}
