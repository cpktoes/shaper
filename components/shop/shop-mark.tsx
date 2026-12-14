"use client";

/**
 * The Shop's mark (quick 261213-fah, sketch 025, the founder's choice of 2026-12-13): a small muted globe that tells a
 * shaper a board stands in the Community Board Shop, or a crossed-out eye for a board the founder hid from it. A private
 * board shows nothing.
 *
 * Where it draws: on the Board Rack's caption, right after the board's name (after the padlock when the board is locked
 * too); and on the eight design screens, beside Save in the top bar and after the name in the tab band — a little
 * reminder that saving this board changes what the Shop shows too. On a computer its note is drawn by the app the moment
 * the pointer rests on the mark (quick 261213-nt3, `NotedMark` — the founder never saw the browser's own); a screen
 * reader reads the same words as the mark's name; on a phone, which has no hover, it is a picture with that name. It is
 * not a button and opens nothing.
 *
 * Muted ink, like the padlock — the mark is information, never the accent or the warning colour.
 */

import { EyeOffIcon, GlobeIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useDesign } from "@/components/design/design-store";
import { NotedMark } from "@/components/noted-mark";
import { pageShopMark, type ShopMarkFace } from "@/lib/shop/shop-mark";
import { cn } from "@/lib/utils";

export function ShopMark({
  face,
  iconClassName,
  className,
  noteAlign = "end",
}: {
  face: ShopMarkFace | null;
  iconClassName?: string;
  className?: string;
  /** Where the drawn note sits under the mark: right-aligned in the top row, the phone's bar and the band; centred on
   * the rack card (sketch 025). */
  noteAlign?: "center" | "end";
}) {
  if (face === null) return null;
  const Icon = face.icon === "globe" ? GlobeIcon : EyeOffIcon;
  return (
    <NotedMark
      note={face.note}
      align={noteAlign}
      data-shop-mark={face.state}
      className={cn("flex shrink-0 items-center text-surf-ink-muted", className)}
    >
      <Icon aria-hidden className={iconClassName} />
    </NotedMark>
  );
}

/** The design pages' mark for the board open now, on the page shown now — or null (see `pageShopMark`). */
export function usePageShopMark(): ShopMarkFace | null {
  const { modelId, shop } = useDesign();
  const pathname = usePathname();
  return pageShopMark({ modelId, shop, pathname });
}
