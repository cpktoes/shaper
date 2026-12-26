"use client";

/**
 * The paid padlock (Phase 27, D-06; sketch 029, "padlock only"): the one small mark a locked control carries. The
 * control stays in its place, readable and pressable; the padlock is all that is added, so nothing on the screen moves
 * when it appears. The tier's name is not on the button: it is in the window a press opens, in the note a mouse gets
 * on hover (`LockedNote`) and in the name a screen reader hears.
 *
 * Two shapes, one meaning:
 * - `PadlockInline`: a 16-dot padlock before a text button's label.
 * - `PadlockBadge`: a 19-dot circle in the accent colour pinned five dots outside an icon button's bottom-right corner
 *   (the host button needs `relative`). A menu row passes a `className` to set it in the row's own flow instead.
 *
 * Both carry `data-padlock`, so a browser test can count the paid padlocks on a screen. Neither is ever the muted
 * padlock the board lock draws beside a locked board's name: that one means "this board can't be changed", this one
 * means "this comes with a plan", and the two must never read alike.
 */

import { LockIcon } from "lucide-react";
import type { ReactElement } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** How long the pointer rests on a locked control before its note shows, and how soon it goes: `NotedMark`'s own. */
const LOCKED_NOTE_OPEN_DELAY_MS = 150;
const LOCKED_NOTE_CLOSE_DELAY_MS = 0;

/** The padlock before a text button's label. */
export function PadlockInline({ className }: { className?: string }) {
  return <LockIcon data-padlock aria-hidden className={cn("size-4 flex-none", className)} />;
}

/** The padlock at an icon button's bottom-right corner: an accent circle, so it never reads as the board lock. */
export function PadlockBadge({ className }: { className?: string }) {
  return (
    <span
      data-padlock
      aria-hidden
      className={cn(
        "pointer-events-none absolute -right-[5px] -bottom-[5px] grid size-[19px] place-items-center rounded-full bg-surf-accent text-surf-on-accent",
        className,
      )}
    >
      <LockIcon className="size-[11px]" />
    </span>
  );
}

/**
 * The note a mouse gets on a locked control: resting the pointer on it shows which tier has it, drawn by the app the
 * way `components/noted-mark.tsx` draws a mark's note. Mouse only: a finger presses the control and reads the window.
 * The note is hidden from a screen reader, which hears the control's own name instead, and it never takes the pointer,
 * so a press always lands on the control under it. The control passes an empty `title`, so the browser's own slow note
 * never shows as well.
 *
 * The control also takes the focus when it is pressed, in Safari too, which gives it to a plain button only when that
 * button says it can have it (`tabIndex`; the shared `Button` says so already, TEMPLATE's Camera did not). The lock
 * window hands the focus back to whatever had it, so without this a Safari shaper who closed the window was left nowhere.
 *
 * `menuRow` is for a row of a menu: the note stands beside the row, never over the row under it, and the menu goes on
 * moving the focus between its own rows by itself.
 */
export function LockedNote({
  note,
  align = "center",
  menuRow = false,
  children,
}: {
  note: string;
  align?: "start" | "center" | "end";
  menuRow?: boolean;
  children: ReactElement;
}) {
  return (
    <Tooltip disableHoverablePopup>
      <TooltipTrigger render={children} {...(menuRow ? {} : { tabIndex: 0 })} delay={LOCKED_NOTE_OPEN_DELAY_MS} closeDelay={LOCKED_NOTE_CLOSE_DELAY_MS} />
      <TooltipContent side={menuRow ? "left" : "bottom"} sideOffset={8} align={align} aria-hidden data-locked-note className="pointer-events-none select-none">
        {note}
      </TooltipContent>
    </Tooltip>
  );
}
