/**
 * The lines' and layout's account saves (Phase 19; code review WR-01 and WR-02), lifted out of the brand provider so the
 * rules can be tested without React.
 *
 * Each save is a per-field patch of only what changed, so a phone changing its phone line can't wipe an address another
 * device just typed; the patches gather while one is in flight, exactly as `fit-defaults-provider.tsx` gathers, on the
 * house's write queue and its ladder (1 s, 4 s, 15 s; `lib/preference-handoff.ts`). What has not landed is kept in
 * `unsaved` and re-sent with the next change.
 *
 * Two ways a save can fail, told apart:
 *
 * - the network threw (WR-02): the queue climbs its ladder, and when the ladder runs out `onGiveUp` is called once —
 *   the screen shows the lines' own save-failed line;
 * - the server declined (`{ saved: false }`, WR-01): terminal for that write — `onGiveUp` is called at once, with no
 *   retries, because a session that has lapsed does not recover by trying again. The patch is NOT deleted from `unsaved`.
 *
 * Pure: no React, no browser API and no database. The provider passes the Server Action in as `save`, and
 * `setTimeout` / `clearTimeout` as the timers.
 */
import type { BrandPatch } from "@/lib/brand-preference";
import type { BrandSaveResult } from "@/lib/brand/brand-save-result";
import { createPreferenceWriteQueue, type PreferenceWriteQueueDeps } from "@/lib/preference-handoff";

export interface BrandLinesSaves {
  /** Records a change to one or more lines or the layout and saves behind. Never throws, never blocks. */
  request(patch: BrandPatch): void;
  /** A copy of what has been changed here and not yet landed on the account. */
  unsaved(): BrandPatch;
  /** Cancels a pending retry: nothing fires after the provider is gone. */
  dispose(): void;
}

export interface BrandLinesSavesDeps {
  /** Resolves `{ saved: false }` when the server declined the write; throws only when the network failed. */
  save(sent: BrandPatch): Promise<BrandSaveResult>;
  setTimer: PreferenceWriteQueueDeps<BrandPatch>["setTimer"];
  clearTimer: PreferenceWriteQueueDeps<BrandPatch>["clearTimer"];
  /** Called once when the retries run out, or at once when the server declined the save. */
  onGiveUp(): void;
}

export function createBrandLinesSaves(deps: BrandLinesSavesDeps): BrandLinesSaves {
  let unsaved: BrandPatch = {};
  // The patch the queue was last asked to send: a refusal of an older one is not reported, the newer one speaks for it.
  let wanted: BrandPatch | null = null;

  const queue = createPreferenceWriteQueue<BrandPatch>({
    save: async (sent) => {
      const result = await deps.save(sent);
      if (!result.saved) {
        if (sent !== wanted) return;
        // Terminal: resolving lets the queue settle this write with no retry; what was sent stays in `unsaved`.
        deps.onGiveUp();
        return;
      }
      const stillUnsaved = unsaved as Record<string, unknown>;
      const landed = sent as Record<string, unknown>;
      for (const key of Object.keys(landed)) {
        if (Object.prototype.hasOwnProperty.call(stillUnsaved, key) && stillUnsaved[key] === landed[key]) {
          delete stillUnsaved[key];
        }
      }
    },
    setTimer: deps.setTimer,
    clearTimer: deps.clearTimer,
    onGiveUp: () => deps.onGiveUp(),
  });

  return {
    request(patch) {
      unsaved = { ...unsaved, ...patch };
      wanted = { ...unsaved };
      queue.request(wanted);
    },
    unsaved() {
      return { ...unsaved };
    },
    dispose() {
      queue.dispose();
    },
  };
}
