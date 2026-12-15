"use client";

/**
 * The rocker chooser on a Pick a Blank card (Phase 22, D-09, D-11, D-18; 22-UI-SPEC §A — the founder
 * ruled the form from the mock-up, 2026-12-14: a row of buttons, no caption, Natural filled first).
 *
 * Some blanks come from their maker in more than one rocker: the Natural and plug rockers sold under
 * the maker's own names (`MO6`, `HG9`, `R-Fish` …). This is a row of small pills, one per rocker, the
 * checked one wearing the maker chips' accent fill (`CHIP_ON`). Tapping one only browses: the card
 * redraws for that rocker and the board does not change until the card itself is picked.
 *
 * A sibling band laid ABOVE the card's stretched pick button (`relative z-10`), as the star and a saved
 * card's Remove are — so a tap on a pill, or in the gap between two, never picks the card — and
 * outside the lock's faded wrapper: choosing a rocker only browses, so it stays live on a locked board
 * (every control here `data-lock-exempt`).
 *
 * A `role="radiogroup"` named `Rocker for {maker} {name}` with a roving tab stop (the checked pill
 * takes Tab, the rest −1, as `rating-row.tsx`): the arrow keys move focus AND check, wrapping at the
 * ends (a rocker is not a scale, so unlike the stars they wrap), Home and End go to the ends, Space
 * checks, and Enter is kept from ever reaching the card.
 *
 * Size and touch (§A): drawn 28 dots tall on every pointer; on a finger each pill keeps its 28 drawn
 * dots, grows to at least 44 wide and gains a 44-dot touch box (the `::after` pattern of
 * `tabbed-panel.tsx`), widened 4 dots each side so neighbouring boxes meet across the 8-dot gap, and
 * wrapped rows sit 16 apart so their boxes meet without overlapping. The pointer sizes; it never
 * decides the layout (CLAUDE.md "Layout") — the row wraps to the width it is given.
 */

import { useRef, type KeyboardEvent } from "react";
import type { BlankRockerEntry } from "@/lib/geometry/blank-rockers";
import { rockerChooserLabel, rockerOptionLabel } from "@/lib/geometry/blank-card-text";
import { cn } from "@/lib/utils";
import { CHIP_OFF, CHIP_ON } from "./blank-filter-bar";

/** One pill: 11px/700 on a 28-dot pill, grown to a 44-dot box on a finger (§A). */
const PILL_CLASS = cn(
  "focus-ring-accent relative inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full border px-2 text-[11px] leading-none font-bold whitespace-nowrap",
  "coarse:min-w-11 coarse:justify-center",
  "coarse:after:absolute coarse:after:top-1/2 coarse:after:-inset-x-1 coarse:after:h-11 coarse:after:-translate-y-1/2 coarse:after:content-['']",
);

export interface BlankRockerChooserProps {
  vendor: string;
  /** The blank's plain name — the group's accessible name carries it. */
  name: string;
  /** The blank's rockers in the chooser's order, the record's own first (`rockerEntries`). */
  entries: readonly BlankRockerEntry[];
  /** The checked entry's index. */
  chosen: number;
  onChoose: (index: number) => void;
}

export function BlankRockerChooser({ vendor, name, entries, chosen, onChoose }: BlankRockerChooserProps) {
  const groupRef = useRef<HTMLDivElement>(null);
  const count = entries.length;

  const move = (to: number) => {
    onChoose(to);
    groupRef.current?.querySelector<HTMLButtonElement>(`[data-rocker-index="${to}"]`)?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // A keydown on the group itself carries no index (`Number(null)` would read as pill 0), so it moves
    // from the checked pill.
    const raw = (event.target as HTMLElement).getAttribute("data-rocker-index");
    const from = raw === null ? Number.NaN : Number(raw);
    const at = Number.isInteger(from) ? from : chosen;
    let to: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") to = (at + 1) % count;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") to = (at - 1 + count) % count;
    else if (event.key === "Home") to = 0;
    else if (event.key === "End") to = count - 1;
    else if (event.key === "Enter") {
      // A radio is checked by Space or the arrows; Enter must never reach the card beneath.
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (to === null) return;
    event.preventDefault();
    event.stopPropagation();
    move(to);
  };

  return (
    // Absorbs a near-miss between two pills, so it never falls through to the card's pick button.
    <div
      data-rocker-chooser
      data-lock-exempt
      className="relative z-10 mt-2"
      onClick={(event) => event.stopPropagation()}
    >
      <div
        ref={groupRef}
        role="radiogroup"
        aria-label={rockerChooserLabel(vendor, name)}
        className="flex flex-wrap gap-x-2 gap-y-1 coarse:gap-y-4"
        onKeyDown={handleKeyDown}
      >
        {entries.map((entry, i) => {
          const checked = i === chosen;
          const label = rockerOptionLabel(entry);
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              data-rocker-option={label}
              data-rocker-index={i}
              data-lock-exempt
              onClick={() => onChoose(i)}
              className={cn(PILL_CLASS, checked ? CHIP_ON : CHIP_OFF)}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
