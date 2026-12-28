"use client";

/**
 * Every board on the Board Rack (Phase 15): its card numbers and its rack art, the board standing on
 * its tail and turning, from its OWN data through the same pipeline TEMPLATE and ROCKER draw from.
 *
 * A saved board's numbers come with it from the server, which works them out from the stored board on
 * every request (Phase 28, D-19); only its art is worked out here, from its own stored snapshot, once
 * per list change. Working the litres out again on the page was nearly all of the wait on a rack of a
 * hundred boards: about two seconds of a phone standing still. The unsaved board has no stored row, so
 * both its numbers and its art are worked out here, live from the design store's own fields. Nothing
 * here is a cached picture: the paths the rack draws are computed from these figures every time the
 * rack draws (R1, the SPEC's prohibition).
 *
 * A board whose figures can't be worked out is dropped (not drawn, not counted, not a gap) and
 * logged, never thrown during render — so one bad board can never take the home page down, the one
 * screen from which the shaper could delete it (WR-05; this is the third place it can be dropped,
 * after the server's `rackModelsAndDrops` and the old card's own summary).
 */

import { useMemo } from "react";
import { useDesign } from "@/components/design/design-store";
import { RACK_COPY } from "@/components/setup/rack-config";
import type { DesignSummary } from "@/lib/geometry/design";
import type { RackBoardArt } from "@/lib/geometry/rack-art";
import { rackBoardArtOf, rackBoardFigures, type RackModel } from "@/lib/models/rack-models";
import { IN_PROGRESS_KEY, type InProgressRackEntry, type SavedRackEntry } from "@/lib/models/rack-order";

/** One board as the rack draws it. */
export interface RackBoard {
  /** The saved board's id, or `IN_PROGRESS_KEY` for the unsaved board. */
  key: string;
  kind: "saved" | "in-progress";
  /** The name the rack shows: the saved name, or the store's name (`Untitled Board` when blank). */
  name: string;
  summary: DesignSummary;
  art: RackBoardArt;
  /** The stored board, or null for the unsaved board. */
  model: RackModel | null;
}

/** A rack entry as the rack receives it, already in the order it shows. */
export type RackBoardEntry = InProgressRackEntry | (SavedRackEntry & { model: RackModel });

/**
 * "Put the focus on this board" — after a delete, the next board along (UI E10). Every request is a
 * new object with its own count, so asking for the same board twice in a row still moves the focus
 * (code review WR-02: the board after a second delete is often the one the first delete chose).
 */
export interface RackFocusRequest {
  key: string;
  n: number;
}

/** What was worked out for a board, or null when it can't be: logged, never thrown. */
function workedOutOrNull<Worked>(label: string, workOut: () => Worked): Worked | null {
  try {
    return workOut();
  } catch (error) {
    console.error(`Shaper: dropped the rack board for ${label} — its numbers could not be worked out`, error);
    return null;
  }
}

/**
 * The rack's boards, in the order given, each with its numbers and art. A saved board's numbers are the
 * server's and its art is worked out once per list change; the unsaved board's numbers and art are
 * worked out whenever the design store's fields change.
 */
export function useRackBoards(entries: readonly RackBoardEntry[]): RackBoard[] {
  const { outline, rails, foil, rocker, blank, railsImportFoilThickness, volume, boardName } = useDesign();

  // Saved boards: the art from their own stored snapshots, once per list. Their numbers came with them.
  const savedArt = useMemo(() => {
    const arts = new Map<string, RackBoardArt | null>();
    for (const entry of entries) {
      if (entry.kind === "saved") {
        arts.set(entry.id, workedOutOrNull(`saved board ${entry.id}`, () => rackBoardArtOf(entry.model.snapshot)));
      }
    }
    return arts;
  }, [entries]);

  // The unsaved board: from the design store's own fields (there is no stored row to read yet).
  const hasInProgress = entries.some((entry) => entry.kind === "in-progress");
  const inProgressFigures = useMemo(
    () =>
      hasInProgress
        ? workedOutOrNull("the board in progress", () =>
            rackBoardFigures({ outline, rails, foil, rocker, blank, railsImportFoilThickness, volume }),
          )
        : null,
    [hasInProgress, outline, rails, foil, rocker, blank, railsImportFoilThickness, volume],
  );

  return useMemo(() => {
    const boards: RackBoard[] = [];
    for (const entry of entries) {
      if (entry.kind === "in-progress") {
        if (!inProgressFigures) continue;
        boards.push({
          key: IN_PROGRESS_KEY,
          kind: "in-progress",
          name: boardName.trim().length > 0 ? boardName : RACK_COPY.untitled,
          summary: inProgressFigures.summary,
          art: inProgressFigures.art,
          model: null,
        });
        continue;
      }
      const art = savedArt.get(entry.id);
      if (!art) continue;
      boards.push({
        key: entry.id,
        kind: "saved",
        name: entry.model.name,
        summary: entry.model.summary,
        art,
        model: entry.model,
      });
    }
    return boards;
  }, [entries, savedArt, inProgressFigures, boardName]);
}
