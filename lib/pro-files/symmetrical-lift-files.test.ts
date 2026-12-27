import { describe, expect, it } from "vitest";
import before from "@/lib/geometry/__fixtures__/symmetrical-lift-before.json";
import {
  boardInReach,
  SYMMETRICAL_LIFT_FILE_LABELS,
  symmetricalLiftBoards,
} from "@/lib/geometry/__fixtures__/symmetrical-lift-boards";
import { symmetricalLiftFileDigests, type SymmetricalLiftFileDigests } from "./__fixtures__/symmetrical-lift-file-digests";

/**
 * Quick 261226-skr: the files a board is made into, and its order form, for sixteen boards, held to the digests written
 * down before a lift on a Symmetrical rail counted once (`scripts/extract-symmetrical-lift-before.ts`).
 */

const FILES = (before as unknown as { files: ({ label: string } & SymmetricalLiftFileDigests)[] }).files;
const BOARDS = symmetricalLiftBoards().filter((board) => SYMMETRICAL_LIFT_FILE_LABELS.includes(board.label));

describe("sixteen boards' files as they were made before", () => {
  it("are recorded for exactly the sixteen, some in the change's reach and some out of it", () => {
    expect(FILES.map((row) => row.label)).toEqual([...SYMMETRICAL_LIFT_FILE_LABELS]);
    expect(BOARDS).toHaveLength(16);
    const inReach = BOARDS.filter((board) => boardInReach(board.fields)).length;
    expect(inReach).toBeGreaterThan(5);
    expect(BOARDS.length - inReach).toBeGreaterThan(5);
  });

  for (const row of FILES) {
    it(`${row.label}: the .brd, the STEP, the 3D .dxf and the order form in both systems`, () => {
      const digests = symmetricalLiftFileDigests(BOARDS.find((board) => board.label === row.label)!);
      expect({ label: row.label, ...digests }).toEqual(row);
    }, 120_000);
  }
});
