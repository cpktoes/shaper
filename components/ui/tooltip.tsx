"use client"

/**
 * The small note the app draws under a mark when the pointer rests on it (quick 261213-nt3): a plate in the page's own
 * colours — the panel's ground, a 1-dot faint line, 6-dot corners, 12px medium type in the ink — as sketch 025 drew it
 * for the Shop's globe and the padlock. It replaces the browser's own slow note, which waits about a second for a still
 * pointer and which the founder never saw on his Mac. No arrow and no fade: it appears and goes at once.
 *
 * shadcn's tooltip on Base UI, in `select.tsx`'s idiom: one function per part, the popup in a portal at the popup tier.
 */

import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"

import { cn } from "@/lib/utils"

function TooltipProvider(props: TooltipPrimitive.Provider.Props) {
  return <TooltipPrimitive.Provider {...props} />
}

function Tooltip(props: TooltipPrimitive.Root.Props) {
  return <TooltipPrimitive.Root {...props} />
}

function TooltipTrigger(props: TooltipPrimitive.Trigger.Props) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

function TooltipContent({
  className,
  side = "bottom",
  sideOffset = 8,
  align = "center",
  alignOffset = 0,
  ...props
}: TooltipPrimitive.Popup.Props &
  Pick<TooltipPrimitive.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset">) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        className="isolate z-50"
      >
        <TooltipPrimitive.Popup
          data-slot="tooltip-content"
          className={cn(
            "w-max max-w-[230px] rounded-sm border border-surf-line-faint bg-surf-panel px-[9px] py-1.5 text-left text-xs leading-[1.4] font-medium text-surf-ink shadow-md",
            className
          )}
          {...props}
        />
      </TooltipPrimitive.Positioner>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
