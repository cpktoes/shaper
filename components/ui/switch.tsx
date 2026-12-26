"use client"

/**
 * An on/off switch (Phase 23, 23-04: the Trace a Photo menu's Show Photo and Crop to This Board): Base UI's Switch in the house
 * wrapper style of `checkbox.tsx` and `popover.tsx`, in the page's own colours — a 34 × 20 track in the canvas colour with
 * a muted knob when off, the accent with the accent ink's knob when on (sketch 028's `.sw`).
 *
 * The switch's root is the whole control. Anything handed in as `children` is drawn inside it, before the track, so a
 * menu row's icon and words can BE the switch: the row is one control that reads its own words as its name, takes the
 * whole row as its press, and needs no label wired to it. Without children the root is the track alone, and on a coarse
 * pointer it grows an invisible 44-dot touch box around it (D-21).
 */

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"

import { cn } from "@/lib/utils"

function Switch({ className, children, ...props }: SwitchPrimitive.Root.Props & { children?: React.ReactNode }) {
  const bare = children === undefined || children === null
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "group/switch cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-surf-accent-ink data-disabled:cursor-default data-disabled:opacity-50",
        bare
          ? "relative inline-flex rounded-full coarse:after:absolute coarse:after:-inset-x-[5px] coarse:after:-inset-y-3 coarse:after:content-['']"
          : null,
        className
      )}
      {...props}
    >
      {children}
      <span
        data-slot="switch-track"
        aria-hidden
        className="relative ml-auto inline-flex h-5 w-[34px] flex-none items-center rounded-full border border-surf-line bg-surf-canvas transition-colors group-data-checked/switch:bg-surf-accent"
      >
        <SwitchPrimitive.Thumb
          data-slot="switch-thumb"
          className="block size-3.5 translate-x-[2px] rounded-full bg-surf-ink-muted transition-transform data-checked:translate-x-[16px] data-checked:bg-surf-accent-ink"
        />
      </span>
    </SwitchPrimitive.Root>
  )
}

export { Switch }
