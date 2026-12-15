"use client";

/**
 * The maker's-curve offer on ROCKER (Phase 22, D-08; 22-UI-SPEC §D — the founder approved the words and
 * the style from the mock-up, 2026-12-14).
 *
 * A board keeps its blank by value, so a board saved before its blank's maker's file arrived still
 * carries the printed-catalog curve, and nothing moves under it. This is the one way such a board takes
 * the maker's curve: one muted sentence under Customize Rocker and a `Use It` button in the BLANK
 * button's tracked-caps call-to-action idiom (`GO_CLASS`, drawn `USE IT`). The board changes only on
 * that tap — one Undo step — keeping its placement, cut and any bend; the line is gone once taken, when
 * the blank is swapped or removed, and absent when the catalogue did not load. Never in the drawing.
 *
 * `Use It` changes the board, so it is tied to the lock (`disabled={locked}`, the lock's 40% look). On a
 * finger its row is 44 dots tall; the pointer sizes it and never decides the layout — the sentence and
 * the button wrap to the column they are given (beneath the sentence in a computer's sidebar, beside it
 * on a phone).
 */

import type { BlankRecord } from "@/lib/geometry/blank";
import { CURVE_OFFER_WORDS } from "@/lib/geometry/blank-card-text";

export interface BlankCurveOfferProps {
  /** The catalogue's default entry for the board's blank, now carrying the maker's curve (`curveOfferFor`). */
  offer: Pick<BlankRecord, "vendor" | "name">;
  onUse: () => void;
  locked: boolean;
}

export function BlankCurveOffer({ offer, onUse, locked }: BlankCurveOfferProps) {
  return (
    <div data-blank-curve-offer className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <p className="text-xs text-surf-ink-muted">{CURVE_OFFER_WORDS.line}</p>
      <button
        type="button"
        data-blank-curve-offer-use
        disabled={locked}
        aria-label={CURVE_OFFER_WORDS.useLabel(offer.vendor, offer.name)}
        onClick={onUse}
        className="focus-ring-accent cursor-pointer text-left text-[11px] font-bold tracking-architectural text-surf-accent-ink uppercase disabled:cursor-default disabled:opacity-40 coarse:flex coarse:min-h-11 coarse:items-center"
      >
        {CURVE_OFFER_WORDS.use}
      </button>
    </div>
  );
}
