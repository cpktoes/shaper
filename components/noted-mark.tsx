"use client";

/**
 * A small mark with a note (quick 261213-nt3): the Shop's globe or crossed eye and the padlock, on the Board Rack's card,
 * beside Save and after the name in the tab band.
 *
 * What a shaper sees: on a computer, resting the pointer on the mark shows its note at once (a 150 ms rest), drawn by
 * the app in a small plate under the mark (`components/ui/tooltip.tsx`, sketch 025's look), and the note goes the moment
 * the pointer leaves. Neighbouring marks share the root's provider, so moving from the padlock to the globe hands the
 * note over with no wait. On a phone the mark is a picture with a screen-reader name and a tap opens nothing: Base UI
 * opens a note for a mouse or a pen only, and the mark never takes focus.
 *
 * Why it is drawn the way it is:
 * - A span, never a button: the band's mark lives inside the rename button, and a button may not hold another.
 * - An empty native title: the browser's own slow note never shows as well, and inside the band the rename button's own
 *   note (the board's full name) never shows over the mark — the browser shows the title of the nearest element that has
 *   one, and an empty one means "no note". The words reach a screen reader through the mark's own name, as before.
 * - The note never takes the pointer: React carries a portal's events up the component tree, so a click or a move on the
 *   note would reach the rename button and the hover rack's own handlers. It can be neither hovered nor clicked.
 * - Not a stop on the keyboard's Tab path: the mark stays a picture; the rack's ⋯ menu says Board is public in words.
 */

import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** How long the pointer rests on a mark before its note shows (the browser's own waits about a second). */
const MARK_NOTE_OPEN_DELAY_MS = 150;
/** The note goes the moment the pointer leaves. */
const MARK_NOTE_CLOSE_DELAY_MS = 0;

type DataAttributes = { [key: `data-${string}`]: string | boolean | undefined };

export function NotedMark({
  note,
  align,
  className,
  children,
  ...dataAttributes
}: {
  /** The mark's words: its screen-reader name and its drawn note. */
  note: string;
  /** Where the note sits under the mark: centred (the rack card) or right-aligned (the top row and the band). */
  align: "center" | "end";
  className?: string;
  /** The mark itself — a lucide icon, `aria-hidden`. */
  children: ReactNode;
} & DataAttributes) {
  return (
    <Tooltip disableHoverablePopup>
      <TooltipTrigger
        render={<span />}
        delay={MARK_NOTE_OPEN_DELAY_MS}
        closeDelay={MARK_NOTE_CLOSE_DELAY_MS}
        role="img"
        aria-label={note}
        title=""
        className={className}
        {...dataAttributes}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent
        side="bottom"
        sideOffset={8}
        align={align}
        aria-hidden
        data-mark-note
        className="pointer-events-none select-none"
      >
        {note}
      </TooltipContent>
    </Tooltip>
  );
}
