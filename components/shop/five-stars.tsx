"use client";

import { useId } from "react";
import { starFills } from "@/lib/shop/rating";
import { cn } from "@/lib/utils";

/** One five-pointed star in a 24-unit box (sketch 024's own). */
const STAR_PATH = "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z";

interface FiveStarsProps {
  average: number | null;
  count: number;
  /** Each star's size (`size-2.5` on a card). The stars take the text colour round them. */
  starClassName: string;
  className?: string;
}

/**
 * A board's rating as five drawn stars (sketch 024, round eight): each an outline, with the filled star over it cut to how
 * full it is — 4.8 fills four and four-fifths of the fifth — and five empty outlines for a board nobody has rated. Drawn,
 * not typed, so they line up on every screen; hidden from screen readers, which hear the rating in words.
 */
export function FiveStars({ average, count, starClassName, className }: FiveStarsProps) {
  // A clip's id is read inside `url(#…)`: kept to letters, digits and dashes.
  const id = `shop-star-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const fills = starFills(average, count);
  return (
    <span aria-hidden="true" data-shop-five-stars className={cn("inline-flex flex-none items-center gap-px", className)}>
      {fills.map((fill, i) => (
        <svg key={i} viewBox="0 0 24 24" data-shop-star-fill={fill} className={cn("block flex-none", starClassName)}>
          <path d={STAR_PATH} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" />
          {fill > 0 && (
            <>
              <clipPath id={`${id}-${i}`}>
                <rect x={0} y={0} width={24 * fill} height={24} />
              </clipPath>
              <path d={STAR_PATH} fill="currentColor" clipPath={`url(#${id}-${i})`} />
            </>
          )}
        </svg>
      ))}
    </span>
  );
}
