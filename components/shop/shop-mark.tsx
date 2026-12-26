"use client";

/**
 * The Shop's mark (quick 261213-fah, sketch 025, the founder's choice of 2026-12-13): a small muted globe that tells a
 * shaper a board stands in the Community Board Shop, or a crossed-out eye for a board the founder hid from it. A private
 * board shows a crossed-out globe (Phase 27, D-28, the founder 2026-12-26), as an outlined tag with the word PRIVATE on
 * the Board Rack and, from 1120 dots wide, in the computer's top row; everywhere else the crossed-out globe alone.
 *
 * Where it draws: on the Board Rack's caption, right after the board's name (after the padlock when the board is locked
 * too); and on the eight design screens, beside Save in the top bar and after the name in the tab band — a little
 * reminder that saving this board changes what the Shop shows too. On a computer its note is drawn by the app the moment
 * the pointer rests on the mark (quick 261213-nt3, `NotedMark` — the founder never saw the browser's own); a screen
 * reader reads the same words as the mark's name; on a phone, which has no hover, it is a picture with that name. It is
 * not a button and opens nothing.
 *
 * The globe and the crossed eye are in muted ink, like the padlock; a private board's mark is in the main ink, so it can be
 * told at a glance. The mark is information, never the accent or the warning colour.
 */

import { EyeOffIcon, GlobeIcon, GlobeOffIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useDesign } from "@/components/design/design-store";
import { NotedMark } from "@/components/noted-mark";
import { SHOP_COPY } from "@/lib/shop/shop-copy";
import { pageShopMark, type ShopMarkFace, type ShopMarkIcon } from "@/lib/shop/shop-mark";
import { cn } from "@/lib/utils";

const ICONS: Record<ShopMarkIcon, typeof GlobeIcon> = { globe: GlobeIcon, "eye-off": EyeOffIcon, "globe-off": GlobeOffIcon };

/**
 * A private board's tag: a 1-dot outline round the crossed-out globe and the word PRIVATE. The capitals' tracking leaves
 * 1.65 dots after the last letter, so the right side is padded 2 dots less than the left and the word sits centred.
 * `always` is the rack's. `wide` is the computer's top row, where the word needs room the row has only from 1120 dots wide
 * (measured, see `site-nav.tsx`); below that it is the crossed-out globe alone, at the globe's own size. Width alone picks.
 */
const TAG: Record<"always" | "wide", { box: string; icon: string; word: string }> = {
  always: { box: "gap-1 rounded-sm border border-surf-ink py-0.5 pr-1 pl-1.5", icon: "size-3.5", word: "" },
  wide: {
    box: "min-[1120px]:gap-1 min-[1120px]:rounded-sm min-[1120px]:border min-[1120px]:border-surf-ink min-[1120px]:py-0.5 min-[1120px]:pr-1 min-[1120px]:pl-1.5",
    icon: "min-[1120px]:size-3.5",
    word: "hidden min-[1120px]:inline",
  },
};

export function ShopMark({
  face,
  iconClassName,
  className,
  noteAlign = "end",
  tag,
}: {
  face: ShopMarkFace | null;
  iconClassName?: string;
  className?: string;
  /** Where the drawn note sits under the mark: right-aligned in the top row, the phone's bar and the band; centred on
   * the rack card (sketch 025). */
  noteAlign?: "center" | "end";
  /** Where a private board's mark is drawn as a tag with its word: `always` (the rack card) or `wide` (the computer's top
   * row, from the width that has the room). Left out, it is the crossed-out globe alone. The other marks ignore it. */
  tag?: "always" | "wide";
}) {
  if (face === null) return null;
  const Icon = ICONS[face.icon];
  const isPrivate = face.state === "private";
  const worded = isPrivate && tag ? TAG[tag] : null;
  return (
    <NotedMark
      note={face.note}
      align={noteAlign}
      data-shop-mark={face.state}
      className={cn("flex shrink-0 items-center", isPrivate ? "text-surf-ink" : "text-surf-ink-muted", worded?.box, className)}
    >
      <Icon aria-hidden className={cn(iconClassName, worded?.icon)} />
      {worded && (
        <span
          aria-hidden
          data-shop-mark-word
          className={cn("text-[11px] leading-[1.4] font-bold tracking-architectural uppercase", worded.word)}
        >
          {SHOP_COPY.mark.privateWord}
        </span>
      )}
    </NotedMark>
  );
}

/** The design pages' mark for the board open now, on the page shown now — or null (see `pageShopMark`). */
export function usePageShopMark(): ShopMarkFace | null {
  const { modelId, shop } = useDesign();
  const pathname = usePathname();
  return pageShopMark({ modelId, shop, pathname });
}
