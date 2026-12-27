"use client";

/**
 * Where the saved-board limit's window is asked for (Phase 28, D-02). A save, a copy or a Make Private that the server
 * refused for room calls `showLimit` with what the server answered; the one window, mounted once in the root layout
 * (`BoardLimitWindow`), reads `shown` and closes itself with `close`.
 *
 * It holds one thing, what to show, and nothing about any board. Everything the window needs arrives in `LimitShown`,
 * including the fields of a never-saved board that Save as a File writes, so nothing under `components/limits/` ever
 * reaches into the design or calls the server (`components/limits/limits-source.test.ts`).
 *
 * Mounted above the design's own provider, the way the display name's provider is, so the Save button's path can ask
 * for the window from inside the store.
 */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { BoardRefusal, BoardRoom } from "@/lib/entitlements/board-limits";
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
}

const BoardLimitContext = createContext<BoardLimitValue | null>(null);

export function BoardLimitProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<LimitShown | null>(null);
  const showLimit = useCallback((limit: LimitShown) => setShown(limit), []);
  const close = useCallback(() => setShown(null), []);
  const value = useMemo(() => ({ showLimit, shown, close }), [showLimit, shown, close]);
  return <BoardLimitContext.Provider value={value}>{children}</BoardLimitContext.Provider>;
}

export function useBoardLimit(): BoardLimitValue {
  const value = useContext(BoardLimitContext);
  if (!value) throw new Error("useBoardLimit must be used inside a BoardLimitProvider");
  return value;
}
