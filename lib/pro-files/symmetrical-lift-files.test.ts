import { describe, expect, it } from "vitest";
import after from "@/lib/geometry/__fixtures__/symmetrical-lift-after.json";
import before from "@/lib/geometry/__fixtures__/symmetrical-lift-before.json";
import {
  boardInReach,
  SYMMETRICAL_LIFT_FILE_LABELS,
  symmetricalLiftBoards,
} from "@/lib/geometry/__fixtures__/symmetrical-lift-boards";
import { symmetricalLiftFileDigests, type SymmetricalLiftFileDigests } from "./__fixtures__/symmetrical-lift-file-digests";

/**
 * Quick 261226-skr: the files a board is made into, and its order form, for sixteen boards, held to the digests written
 * down before a lift on a Symmetrical rail counted once (`scripts/extract-symmetrical-lift-before.ts`). A board with no
 * lift, or no Symmetrical rail, must still make every file byte for byte. The others' files must follow the new shape: one
 * that still matched would be a file reading the old rule. They and their order forms are also held, byte for byte, to
 * the digests written after the change (`scripts/extract-symmetrical-lift-after.ts`).
 */

const FILES = (before as unknown as { files: ({ label: string } & SymmetricalLiftFileDigests)[] }).files;
const FILES_AFTER = (after as unknown as { files: ({ label: string } & SymmetricalLiftFileDigests)[] }).files;
const BOARDS = symmetricalLiftBoards().filter((board) => SYMMETRICAL_LIFT_FILE_LABELS.includes(board.label));

describe("sixteen boards' files against the ones made before", () => {
  it("are recorded for exactly the sixteen, some in the change's reach and some out of it", () => {
    expect(FILES.map((row) => row.label)).toEqual([...SYMMETRICAL_LIFT_FILE_LABELS]);
    expect(BOARDS).toHaveLength(16);
    const inReach = BOARDS.filter((board) => boardInReach(board.fields)).length;
    expect(inReach).toBeGreaterThan(5);
    expect(BOARDS.length - inReach).toBeGreaterThan(5);
    const reached = SYMMETRICAL_LIFT_FILE_LABELS.filter((label) => boardInReach(BOARDS.find((one) => one.label === label)!.fields));
    expect(FILES_AFTER.map((row) => row.label)).toEqual(reached);
  });

  for (const row of FILES) {
    const board = BOARDS.find((one) => one.label === row.label)!;
    if (boardInReach(board.fields)) {
      it(`${row.label}: the .brd, the STEP and the 3D .dxf follow the new shape, they and the order form as written down`, () => {
        const digests = symmetricalLiftFileDigests(board);
        for (const file of ["brd", "step", "dxf"] as const) expect(digests[file], file).not.toBe(row[file]);
        expect({ label: row.label, ...digests }).toEqual(FILES_AFTER.find((one) => one.label === row.label));
      }, 120_000);
    } else {
      it(`${row.label}: the .brd, the STEP, the 3D .dxf and the order form in both systems, byte for byte`, () => {
        expect({ label: row.label, ...symmetricalLiftFileDigests(board) }).toEqual(row);
      }, 120_000);
    }
  }

  it("the Longboard's Tri-Plane, which takes no foam under its Symmetrical rails, makes the flat Longboard's own .dxf", () => {
    const [flat, triPlane] = ["flat", "Tri-Plane Hull Center"].map((name) => BOARDS.find((one) => one.label === `sweep|longboard|all|${name}`)!);
    const named = (board: typeof flat) => symmetricalLiftFileDigests({ ...board, label: "sweep|longboard|all|flat" }).dxf;
    expect(named(triPlane)).toBe(named(flat));
  }, 120_000);
});
