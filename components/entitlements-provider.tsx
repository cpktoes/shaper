"use client";

/**
 * What the signed-in shaper's tier includes, for drawing (Phase 25, TIER-07, SRV-02). Every screen that shows or hides a
 * Pro feature asks one question here — `useEntitlements().has(<feature id>)` — so moving a feature between tiers in
 * `lib/entitlements/tier-table.ts` moves it on every screen that reads that id, with no other edit.
 *
 * The server decides everything: the root layout hands down `resolveEntitlementsHandoff()`, the one reader's answer as
 * plain JSON (a list of feature ids, numbers or null for the two limits; research Pitfall 6), and `has` is rebuilt from
 * that list here. The browser never reads a session claim, Clerk's metadata, a cookie or web storage to learn the tier,
 * and nothing is kept in the browser, so a shared computer that signs out keeps nothing.
 *
 * Drawing only. A handoff on the page can be stale after a client navigation, or edited by whoever holds the browser;
 * either way it can show a button but never grant what the button does, because every Server Action decides again on
 * the server through `resolveEntitlements` and takes no word from the page about the tier.
 *
 * Outside a provider (a screen drawn alone in a test) the hook answers the free account on today's site — no Pro
 * feature, no dev picker — rather than throwing.
 */

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { EntitlementsHandoff, SwitchMode, TierView } from "@/lib/entitlements/reader";
import type { FeatureId, TierId } from "@/lib/entitlements/tier-table";

export interface EntitlementsValue {
  /** The tier whose contents apply (`free` for a free account on today's site). */
  tier: TierId;
  /** True when the new tier rules apply; false for today's site (the go-live switch off) and for its interim state. */
  live: boolean;
  /** True when the account's record could not be read; the rest is then what an account with no record has, drawn but never trusted. */
  unreadable: boolean;
  /**
   * True for a signed-in shaper, false for a visitor (Phase 27, D-11), as the server worked it out from the session.
   * The tier cannot say: a visitor and a signed-in shaper on the free tier are answered alike.
   */
  signedIn: boolean;
  /** Does this account's tier include `feature`? Draws a button or a lock; the server decides the write again. */
  has: (feature: FeatureId) => boolean;
  /** How many boards may be saved and how many of them private; null means no limit. */
  limits: { savedBoards: number | null; privateBoards: number | null };
  /**
   * The founder's "See the app as" picker, or null wherever it is not shown (every production build). `mode` is the
   * state the real go-live switch is in on the server: off, interim or on.
   */
  picker: { choice: TierView | null; mode: SwitchMode } | null;
}

/** Today's free account: what a screen drawn with no provider above it is told. */
const FREE_TODAY: EntitlementsValue = {
  tier: "free",
  live: false,
  unreadable: false,
  signedIn: false,
  has: () => false,
  limits: { savedBoards: null, privateBoards: 0 },
  picker: null,
};

const EntitlementsContext = createContext<EntitlementsValue | null>(null);

export function EntitlementsProvider({ handoff, children }: { handoff: EntitlementsHandoff; children: ReactNode }) {
  const value = useMemo<EntitlementsValue>(() => {
    const features = new Set<FeatureId>(handoff.features);
    return {
      tier: handoff.tier,
      live: handoff.live,
      unreadable: handoff.unreadable,
      signedIn: handoff.signedIn,
      has: (feature) => features.has(feature),
      limits: { savedBoards: handoff.limits.savedBoards, privateBoards: handoff.limits.privateBoards },
      picker: handoff.picker,
    };
  }, [handoff]);
  return <EntitlementsContext.Provider value={value}>{children}</EntitlementsContext.Provider>;
}

/** What the shaper's tier includes, as the server handed it down. */
export function useEntitlements(): EntitlementsValue {
  return useContext(EntitlementsContext) ?? FREE_TODAY;
}
