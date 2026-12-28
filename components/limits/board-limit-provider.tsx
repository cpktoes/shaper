"use client";

/**
 * Where the saved-board limit's window is asked for (Phase 28, D-02). A save, a copy or a Make Private that the server
 * refused for room calls `showLimit` with what the server answered; the one window, mounted once in the root layout
 * (`BoardLimitWindow`), reads `shown` and closes itself with `close`.
 *
 * It holds what to show and the page's one known count, and nothing about any board. Everything the window needs arrives
 * in `LimitShown`, including the fields of a never-saved board that Save as a File writes, so nothing under
 * `components/limits/` ever reaches into the design or a Server Action (`components/limits/limits-source.test.ts`).
 *
 * The known count (plan 28-08) is how many boards the shaper has, as the count route last answered it. It only chooses
 * which words come first: the strip on the design pages, whether Save opens the window before asking for a name, and
 * "This will be board 2 of 3." in the name box. The server counts for itself on every save and is never handed this
 * number; when it refuses, its own numbers become the known count here. The provider asks nothing by itself. Each asker
 * starts a request of its own (`askCount`), except the strip, whose one ask as a page loads is shared with its own
 * second effect run in development (`askCountOnLoad`).
 *
 * Mounted above the design's own provider, the way the display name's provider is, so the Save button's path can ask
 * for the window from inside the store.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useEntitlements } from "@/components/entitlements-provider";
import { boardCountOf } from "@/components/limits/board-count";
import { nameBoxLineWords } from "@/components/limits/limit-copy";
import { PRIVATE_BOARDS_URL } from "@/components/setup/use-private-count";
import { limitsInForce, type BoardCounts, type BoardRefusal, type BoardRoom } from "@/lib/entitlements/board-limits";
import type { DesignSnapshotFields } from "@/lib/models/design-snapshot";

/**
 * What the window shows, by what was refused:
 *
 * - `save`: a new board's first save. Carries the name that was typed and the board's fields as they were sent, so the
 *   window can keep the work as a file.
 * - `copy`: a duplicate of a saved board, named for the sentence.
 * - `private`: a saved board going private when the private boards are used up.
 *
 * `room` is the server's own count beside the plan's numbers.
 */
export type LimitShown =
  | { kind: "save"; reason: BoardRefusal; room: BoardRoom; name: string; fields: DesignSnapshotFields }
  | { kind: "copy"; reason: BoardRefusal; room: BoardRoom; name: string }
  | { kind: "private"; reason?: BoardRefusal; room: BoardRoom; name?: string };

interface BoardLimitValue {
  /** Opens the window with this refusal. A second call replaces what is shown. */
  showLimit: (limit: LimitShown) => void;
  /** What the window is showing, or null when it is closed. */
  shown: LimitShown | null;
  close: () => void;
  /** How many boards the shaper has, as last answered; null while it isn't known or no limit is in force. Words only. */
  count: BoardCounts | null;
  /**
   * Asks the count route afresh, always with a request of its own, and answers what it says. A failed or unknown answer
   * is null and leaves the known count as it was.
   */
  askCount: () => Promise<BoardCounts | null>;
  /** The strip's one ask as a page loads: a second call while the first is on its way is handed the same answer. */
  askCountOnLoad: () => Promise<BoardCounts | null>;
}

const BoardLimitContext = createContext<BoardLimitValue | null>(null);

export function BoardLimitProvider({ children }: { children: ReactNode }) {
  const counted = limitsInForce(useEntitlements()) !== null;
  const [shown, setShown] = useState<LimitShown | null>(null);
  const [known, setKnown] = useState<BoardCounts | null>(null);
  // Forgotten when the limits stop applying (signing out, above all), so one shaper's number never waits for another.
  const [wasCounted, setWasCounted] = useState(counted);
  if (counted !== wasCounted) {
    setWasCounted(counted);
    if (!counted) setKnown(null);
  }

  // Every request is numbered as it starts, and the known count keeps the answer of the latest-started one that has
  // landed, so a slow older answer never replaces a newer one.
  const startedRef = useRef(0);
  const landedRef = useRef(0);
  const land = useCallback((order: number, counts: BoardCounts) => {
    if (order < landedRef.current) return;
    landedRef.current = order;
    setKnown(counts);
  }, []);

  const askCount = useCallback(async (): Promise<BoardCounts | null> => {
    const order = (startedRef.current += 1);
    try {
      const response = await fetch(PRIVATE_BOARDS_URL, { cache: "no-store" });
      const counts = response.ok ? boardCountOf(await response.json()) : null;
      if (counts !== null) land(order, counts);
      return counts;
    } catch {
      // Refused, cut off or unreadable: not known, and nothing is shown as an error.
      return null;
    }
  }, [land]);

  const onLoadRef = useRef<Promise<BoardCounts | null> | null>(null);
  const askCountOnLoad = useCallback((): Promise<BoardCounts | null> => {
    onLoadRef.current ??= askCount().finally(() => {
      onLoadRef.current = null;
    });
    return onLoadRef.current;
  }, [askCount]);

  // A refusal carries the server's own count, which is newer than any answer still on its way.
  const showLimit = useCallback(
    (limit: LimitShown) => {
      setShown(limit);
      land((startedRef.current += 1), { saved: limit.room.saved, private: limit.room.private });
    },
    [land],
  );
  const close = useCallback(() => setShown(null), []);

  const count = counted ? known : null;
  const value = useMemo(
    () => ({ showLimit, shown, close, count, askCount, askCountOnLoad }),
    [showLimit, shown, close, count, askCount, askCountOnLoad],
  );
  return <BoardLimitContext.Provider value={value}>{children}</BoardLimitContext.Provider>;
}

export function useBoardLimit(): BoardLimitValue {
  const value = useContext(BoardLimitContext);
  if (!value) throw new Error("useBoardLimit must be used inside a BoardLimitProvider");
  return value;
}

/** The name box's board-number line: its words, or null while there are none to say, and the longest it can ever read. */
export interface BoardNumberLine {
  words: string | null;
  /** Drawn unseen to hold the line's room from the moment the box opens, so nothing moves when the words arrive. */
  room: string;
}

/**
 * "This will be board 2 of 3." for the box that names a new board (D-06). It asks for the count afresh each time the box
 * opens and reads that answer alone, never an older known count: while the answer is out, when it can't be read, and when
 * it leaves no room for another board, the line says nothing rather than guess. Null when no limit is in force: the line
 * and its room do not exist then, and nothing is asked for.
 *
 * The box stays mounted while it is closed, so its opening is one change of `open` and one request, in development too.
 */
export function useBoardNumberLine(open: boolean): BoardNumberLine | null {
  const { askCount } = useBoardLimit();
  const savedLimit = limitsInForce(useEntitlements())?.savedBoards ?? null;
  const [answer, setAnswer] = useState<BoardCounts | null>(null);
  // Forgotten as the box opens and not as it closes, so the line never changes under the closing fade (the box's own
  // Shop line does the same, `components/setup/use-private-count.ts`).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setAnswer(null);
  }

  const asking = open && savedLimit !== null;
  useEffect(() => {
    if (!asking) return;
    let stillOpen = true;
    void askCount().then((counts) => {
      if (stillOpen) setAnswer(counts);
    });
    return () => {
      stillOpen = false;
    };
  }, [asking, askCount]);

  if (savedLimit === null) return null;
  return {
    words: answer === null ? null : nameBoxLineWords(answer.saved, savedLimit),
    room: nameBoxLineWords(savedLimit - 1, savedLimit) ?? "",
  };
}
