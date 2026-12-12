"use client";

/**
 * App Default Settings' COMMUNITY group (Phase 21, D-04; UI-SPEC § K, E14, E15): one field, `Display name`, the name a
 * shaper's public boards are credited with in the Shop's preview as `Shaped by …`. Empty by default and allowed empty —
 * an empty field shows no credit anywhere.
 *
 * The field is YOUR BRAND's line grammar (`your-brand-section.tsx`): a label over an `Input`, a draft while typing,
 * committed when the field is left or on Enter (focus kept), and only when the trimmed value differs from the stored one.
 * No Save button, no toast. The server checks the name (`app/actions/display-name.ts`); a blocked word is refused in the
 * house's one sentence under the field, which keeps the typed text for fixing, and the next keystroke clears the line.
 * A save that fails on the network shows the brand section's warning line while the write queue retries.
 *
 * A premium shaper whose brand has a name, with the field empty, is offered `Use my brand name` (the footer's text-button
 * grammar): one press fills the field with it and saves.
 *
 * Under the field, a Pro shaper with a logo also gets `Show my logo in the Shop` (21-10, `brand-in-shop-field.tsx`).
 *
 * Renders nothing for a signed-out visitor. Imports neither the word list nor anything server-side; the 32 is read from
 * `display-name-limit.ts`, which brings nothing in.
 */

import { useState } from "react";
import { GROUP_LABEL_CLASS, BLOCK_LABEL_CLASS } from "@/components/app-settings-styles";
import { useBrand } from "@/components/brand-provider";
import { useCommunity } from "@/components/community-provider";
import { BrandInShopField } from "@/components/community/brand-in-shop-field";
import { Input } from "@/components/ui/input";
import { DISPLAY_NAME_MAX } from "@/lib/shop/display-name-limit";
import { SHOP_COPY } from "@/lib/shop/shop-copy";

const COPY = SHOP_COPY.settings;

/** The contract gives the field no failed-save sentence of its own; the Shop's own short one is used. */
const SAVE_FAILED = SHOP_COPY.rack.toggleFailed;

export function DisplayNameField() {
  const { handoff, displayName, save, status } = useCommunity();
  const { stored: brand } = useBrand();
  const [draft, setDraft] = useState<string | null>(null);
  const [refused, setRefused] = useState(false);

  if (handoff.kind === "signed-out") return null;

  const shown = draft ?? displayName ?? "";
  // The brand's name line exists only for a premium shaper (the brand provider holds nothing otherwise); the community
  // hand-off's own premium flag is the server's word on this account.
  const brandName = handoff.premium ? (brand?.lines.name.trim() ?? "") : "";
  const offerBrandName = brandName !== "" && shown === "" && displayName === null;

  function commit(value: string) {
    const next = value.trim();
    if (next === (displayName ?? "")) {
      // Only a real change counts; a refused draft that is put back to the stored name clears its line.
      setDraft(null);
      setRefused(false);
      return;
    }
    void save(next).then((result) => {
      if (result.ok) {
        setRefused(false);
        // The field now shows the stored name, unless the shaper has typed on since.
        setDraft((current) => (current === null || current.trim() === next ? null : current));
      } else if (result.reason === "blocked-name") {
        setRefused(true);
      }
    });
  }

  return (
    <section className="flex flex-col gap-4" aria-label={COPY.group} data-display-name-group>
      <h3 className={GROUP_LABEL_CLASS}>{COPY.group}</h3>
      <div className="flex flex-col gap-1">
        <label className="flex flex-col gap-1">
          <span className={BLOCK_LABEL_CLASS}>{COPY.label}</span>
          <Input
            type="text"
            data-display-name-field
            maxLength={DISPLAY_NAME_MAX}
            autoComplete="nickname"
            autoCapitalize="words"
            spellCheck={false}
            value={shown}
            aria-invalid={refused || undefined}
            aria-describedby="display-name-help"
            onChange={(event) => {
              setDraft(event.target.value);
              setRefused(false);
            }}
            onBlur={() => {
              if (draft !== null) commit(draft);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                if (draft !== null) commit(draft);
              }
            }}
            className="bg-surf-ground text-surf-ink"
          />
        </label>
        {refused && (
          <p role="alert" data-display-name-error className="text-sm text-destructive">
            {SHOP_COPY.blockedName}
          </p>
        )}
        <p id="display-name-help" className="mt-1 text-xs text-surf-ink-muted">
          {COPY.help}
        </p>
        {/* Always in the page so a screen reader hears it; empty (and gives back its room) until a save fails on the
            network, cleared when a later save lands. Warning ink, as YOUR BRAND's lines. */}
        <p
          role="status"
          aria-live="polite"
          data-display-name-status={status === "failed" ? "save-failed" : status === "saving" ? "saving" : ""}
          className="text-xs text-surf-warning-ink empty:hidden"
        >
          {status === "failed" ? SAVE_FAILED : null}
        </p>
        {offerBrandName && (
          <button
            type="button"
            data-display-name-use-brand
            onClick={() => {
              setDraft(brandName);
              setRefused(false);
              commit(brandName);
            }}
            className="focus-ring-accent mt-1 cursor-pointer self-start text-left text-[11px] font-bold text-surf-accent-ink coarse:flex coarse:min-h-11 coarse:items-center"
          >
            {COPY.useBrandName}
          </button>
        )}
        <BrandInShopField />
      </div>
    </section>
  );
}
