"use client";

/**
 * A full rack is said before any name is asked (Phase 28, D-14, the founder's ruling). The top bar's Save and the board's
 * name in the tab band both start a never-saved board's first save, and both run this check before they open the name
 * box: when the rack is full the limit window opens straight away, and nobody names a board that can't be saved.
 *
 * What the page already knows decides whether there is anything to check. With no limit in force, no count known, or room
 * on the rack, the answer is `false` on the spot, nothing is asked for and the press goes on exactly as it always has.
 * When the count looks full it is asked afresh, because a board may have been deleted on another device since, and only a
 * fresh count that is full too opens the window. A fresh count that can't be read, or that is slow, lets the press go on:
 * the server counts for itself, and its refusal opens the same window.
 *
 * The press is about the board that was on screen when it was made. If any other board, saved or not, has the screen when
 * the count arrives, the press is over: no window and no name box open over a board nobody pressed Save on.
 *
 * It chooses only which words come first. No count from here is ever sent to the server.
 */

import { useCallback, useEffect, useRef } from "react";
import { useDesign } from "@/components/design/design-store";
import { useEntitlements } from "@/components/entitlements-provider";
import { looksFull } from "@/components/limits/board-count";
import { useBoardLimit } from "@/components/limits/board-limit-provider";
import { limitsInForce, roomOf, type BoardCounts, type BoardLimits } from "@/lib/entitlements/board-limits";

/** How long a press waits for the fresh count before it goes on without it. */
export const FRESH_COUNT_WAIT_MS = 5_000;

export interface RackFullInput {
  /** The limits in force, or null when there are none. */
  limits: BoardLimits | null;
  /** The count the page already knew, or null. */
  known: BoardCounts | null;
  /** The count asked for at the press, or null when it could not be read. Not looked at unless the known one looks full. */
  fresh: BoardCounts | null;
}

/** D-14's rule: the window opens only when the known count looks full and the fresh one says so too. */
export function rackFullDecision({ limits, known, fresh }: RackFullInput): "window" | "proceed" {
  return looksFull(limits, known) && looksFull(limits, fresh) ? "window" : "proceed";
}

/** One check at a time on the page, whichever control was pressed, so quick presses never open two windows or two boxes. */
let checking = false;

/** The fresh count, or null once the wait is over. */
function withinTheWait(asked: Promise<BoardCounts | null>): Promise<BoardCounts | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), FRESH_COUNT_WAIT_MS);
    void asked.then((counts) => {
      clearTimeout(timer);
      resolve(counts);
    });
  });
}

/**
 * Answers `checkFull(name)`. `false`, at once, means go on: nothing looks full. Otherwise it is a promise: `true` means
 * stop (the window is open, an earlier press is still being checked, or another board has the screen), `false` means go
 * on. `name` is the board's present name, empty when it has none, and is what Save as a File calls the file.
 */
export function useRackFullCheck(): (name: string) => false | Promise<boolean> {
  const { tier, limits: planLimits, unreadable, signedIn } = useEntitlements();
  const { count, askCount, showLimit } = useBoardLimit();
  const { modelId, snapshotFields, boardOnScreenNow } = useDesign();
  // The board on screen as it is when the answer lands, not as it was at the press.
  const modelIdRef = useRef(modelId);
  useEffect(() => {
    modelIdRef.current = modelId;
  });

  return useCallback(
    (name: string) => {
      const limits = limitsInForce({ limits: planLimits, unreadable, signedIn });
      if (checking) return Promise.resolve(true);
      if (limits === null || !looksFull(limits, count)) return false;
      checking = true;
      const boardAtPress = boardOnScreenNow();
      return (async () => {
        try {
          const fresh = await withinTheWait(askCount());
          // Another board, saved or not, has taken the screen since the press: the press was about the last one.
          if (boardOnScreenNow() !== boardAtPress) return true;
          // The board on screen is a saved one by now: there is no first save left to stop or to start.
          if (modelIdRef.current !== null) return true;
          if (fresh === null || rackFullDecision({ limits, known: count, fresh }) === "proceed") return false;
          showLimit({
            kind: "save",
            reason: "board-limit",
            room: roomOf(tier, limits, fresh),
            name,
            fields: { ...snapshotFields(), boardName: name },
          });
          return true;
        } finally {
          checking = false;
        }
      })();
    },
    [planLimits, unreadable, signedIn, count, askCount, showLimit, snapshotFields, boardOnScreenNow, tier],
  );
}
