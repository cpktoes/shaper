"use client";

/**
 * Holds what the server said about the shaper's own brand (Phase 19, D-05), and is the one hook the order form (and,
 * later, App Default Settings and the 3D bay) read it through.
 *
 * The handoff is the truth (research Pattern 3): the server decided premium and handed down `locked`, `unreadable` or the
 * stored brand (`lib/brand-server.ts`). Nothing is kept in the browser — no storage and no mirror of any kind — so a
 * shared computer that signs out keeps nothing. `activeBrand` is the brand the order form prints: set only when the
 * server said premium AND a logo is stored (D-23), else `null` and today's sheet prints.
 */

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { activeBrandOf, type BrandHandoff, type SheetBrand } from "@/lib/brand-preference";

interface BrandContextValue {
  handoff: BrandHandoff;
  activeBrand: SheetBrand | null;
}

const BrandContext = createContext<BrandContextValue | null>(null);

export function BrandProvider({ handoff, children }: { handoff: BrandHandoff; children: ReactNode }) {
  const activeBrand = useMemo(() => activeBrandOf(handoff), [handoff]);
  const value = useMemo(() => ({ handoff, activeBrand }), [handoff, activeBrand]);
  return <BrandContext.Provider value={value}>{children}</BrandContext.Provider>;
}

export function useBrand(): BrandContextValue {
  const value = useContext(BrandContext);
  if (!value) throw new Error("useBrand must be used inside BrandProvider");
  return value;
}
