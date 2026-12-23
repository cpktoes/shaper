/**
 * The STEP file and the 3D .dxf, made on the server (Phase 26, SRV-01, D-05): the same two files the 3D page's
 * background worker used to make in the browser, built from the board's settings alone.
 *
 * Each is written by the very writer the browser used (`cadStep` and `cadDxf` in `lib/export/cad-files.ts`, which stay
 * as they are), from the surface the one shared chain gives (`designSurface`, `lib/export/design-surface.ts`): the board
 * the screen draws, the notch, the wings and every BOTTOM cut included.
 *
 * - `<board name>.step`: the board as one closed, smooth solid of the bare foam, in millimetres. Its one count is the
 *   number of cross-sections the solid passes through.
 * - `<board name>-3d.dxf`: the wireframe, then every triangle the screen draws as a face. Its two counts are the
 *   wireframe's slices, then the mesh's faces.
 *
 * The counts are the writers' own, so the line the page shows when a save is done quotes the file's own figures.
 *
 * `lib/pro-files/bytes-identity.test.ts` holds both files to the browser's: for 19 boards each hashes to the digest
 * recorded from the page's own road (`scripts/extract-phase26-file-digests.ts`).
 *
 * A STEP's header carries the time it was written. The browser wrote one fixed time into every file; the server writes
 * the time of the request. Nothing else in the file depends on when it was made.
 *
 * Server only: the route is its one caller. Everything from `lib/geometry/` is read, never changed (D-15).
 */

import { DXF_MIME, STEP_MIME } from "@/components/download";
import { cadDxf, cadStep } from "@/lib/export/cad-files";
import { designSurface } from "@/lib/export/design-surface";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";
import type { ProFile } from "./protocol";

/** A STEP header's time: a date and a time of day to the second, with no zone (`2026-12-23T10:09:34`). */
const STEP_STAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;

/** The time a STEP's header is stamped with, for a moment given in milliseconds: UTC, to the second. */
export function stepStamp(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 19);
}

/**
 * The board's STEP file, its header stamped with `stamp` (`stepStamp` of the request's time). The stamp is written
 * inside a quoted string of the file, so anything that is not a plain date and time is refused rather than written.
 */
export function stepFile(fields: DesignSnapshotFields, stamp: string): ProFile {
  if (!STEP_STAMP_PATTERN.test(stamp)) throw new Error("a STEP file's time is a date and a time of day to the second");
  const file = cadStep(designSurface(fields).surface, fields.boardName, stamp);
  return { fileName: file.name, mime: STEP_MIME, bytes: file.data, counts: [file.sectionCount] };
}

/** The board's 3D .dxf. */
export function dxfFile(fields: DesignSnapshotFields): ProFile {
  const file = cadDxf(designSurface(fields).surface, fields.boardName);
  return { fileName: file.name, mime: DXF_MIME, bytes: file.data, counts: [file.sliceCount, file.faceCount] };
}
