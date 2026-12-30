"use client";

/**
 * Whether the pricing page and the FAQ can be opened right now (Phase 31, D-10), for the links to them at the foot of
 * every page and on Your plan. Both pages open together: while a launch notice is showing, or once plans are on.
 *
 * The server decides. The root layout asks for the notice beside its other reads and hands down one yes or no, whether
 * a notice is showing: never the day, nor which kind of notice it is. Whether plans are on is the entitlements
 * handoff's own word, asked here and not copied.
 *
 * It draws or leaves out a link and nothing else. A yes here never means plans are on, so nothing that locks, unlocks or
 * sells may ask it. Outside a provider no notice is showing.
 */

import { createContext, useContext, type ReactNode } from "react";
import { useEntitlements } from "@/components/entitlements-provider";

const NoticeShowingContext = createContext(false);

export function PlansOpenProvider({ noticeShowing, children }: { noticeShowing: boolean; children: ReactNode }) {
  return <NoticeShowingContext.Provider value={noticeShowing}>{children}</NoticeShowingContext.Provider>;
}

/** Can the pricing page and the FAQ be opened? */
export function usePlansPagesOpen(): boolean {
  const { live } = useEntitlements();
  const noticeShowing = useContext(NoticeShowingContext);
  return live || noticeShowing;
}
