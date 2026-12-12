"use client";

/**
 * `Show my logo in the Shop` (Phase 21, plan 21-10, D-31; UI-SPEC § S): the tick box under Display name in App Default
 * Settings' COMMUNITY group. Ticked, a premium shaper's order-form logo shows small on the preview of each of their public
 * boards; unticked, it doesn't. On by default.
 *
 * Shown only to a signed-in shaper whose brand hand-off carries a paper logo — `useBrand().stored` is null unless the
 * server found the account premium, so `stored?.logo` is set exactly for a Pro with a logo. It saves on the press through
 * the community provider's write queue; a save that gives up says so in the brand section's warning line.
 *
 * The house's labelled tick box (`fin-controls.tsx`, `wing-controls.tsx`), not a sliding switch.
 */

import { BLOCK_LABEL_CLASS } from "@/components/app-settings-styles";
import { useBrand } from "@/components/brand-provider";
import { useCommunity } from "@/components/community-provider";
import { Checkbox } from "@/components/ui/checkbox";
import { SHOP_COPY } from "@/lib/shop/shop-copy";

const COPY = SHOP_COPY.logo;

export function BrandInShopField() {
  const { handoff, brandInShop, setBrandInShop, brandInShopStatus } = useCommunity();
  const { stored } = useBrand();

  if (handoff.kind !== "signed-in" || !stored?.logo) return null;

  return (
    <div className="mt-3 flex flex-col gap-1">
      <label data-brand-in-shop-field={brandInShopStatus} className={`flex cursor-pointer items-center gap-1.5 coarse:min-h-11 ${BLOCK_LABEL_CLASS}`}>
        <Checkbox
          checked={brandInShop}
          onCheckedChange={(value) => setBrandInShop(value === true)}
          aria-describedby="brand-in-shop-help"
        />
        {COPY.settingsLabel}
      </label>
      <p id="brand-in-shop-help" className="mt-1 text-xs text-surf-ink-muted">
        {COPY.settingsHelp}
      </p>
      {brandInShopStatus === "failed" && (
        <p role="status" aria-live="polite" data-brand-in-shop-status className="text-xs text-surf-warning-ink">
          {COPY.saveFailed}
        </p>
      )}
    </div>
  );
}
