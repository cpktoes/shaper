"use client";

/**
 * How many private boards the shaper has, for the save box's line (Phase 27, D-31). Asked for when the box opens, and only
 * for a plan whose private boards are counted (`allowance`, from `countedPrivateAllowance`); nobody else's box asks
 * anything, and no page does as it loads. Null until the answer is in, and for good if it is slow, refused or not a
 * number: the line then stops short, and nothing is shown as an error. Closing the box drops the question.
 *
 * A plain read of `/api/private-boards`, never a Server Action, so Save is never kept waiting behind it (the route says why).
 */

import { useEffect, useState } from "react";

export const PRIVATE_BOARDS_URL = "/api/private-boards";

/** The count out of the route's answer, or null when it holds no whole number of boards. */
export function privateCountOf(body: unknown): number | null {
  const used = typeof body === "object" && body !== null ? (body as { used?: unknown }).used : null;
  return typeof used === "number" && Number.isInteger(used) && used >= 0 ? used : null;
}

export function usePrivateCount(open: boolean, allowance: number | null): number | null {
  const [used, setUsed] = useState<number | null>(null);
  // Forgotten each time the box opens (React's "adjust state while rendering", as the box's own fields do): the rack may
  // have changed since. Not as it closes, so the line never changes under the closing fade.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setUsed(null);
  }

  const asking = open && allowance !== null;
  useEffect(() => {
    if (!asking) return;
    const question = new AbortController();
    fetch(PRIVATE_BOARDS_URL, { signal: question.signal, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        if (!question.signal.aborted) setUsed(privateCountOf(body));
      })
      .catch(() => {
        // Refused, cut off or unreadable: the line stops after "from your rack."
      });
    return () => question.abort();
  }, [asking]);

  return allowance === null ? null : used;
}
