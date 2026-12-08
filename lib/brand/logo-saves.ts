/**
 * The two logo saves, kept apart (Phase 19, plan 19-09, D-26): the paper logo the order form prints and the wall logo
 * the 3D bay hangs each save on their own write queue, so a wall-logo save never sends the paper logo again, and the
 * other way round — each logo is up to 500,000 characters, and a shaper changing one has no reason to send the other.
 *
 * Each queue is the house's own (`createPreferenceWriteQueue`, 19-04's ladder: one save in flight, the newest pick lands
 * last, retries at 1 s, 4 s and 15 s). When a queue's ladder gives up, `onGiveUp` is told which logo, so the screen shows
 * that row's own save-failed line and leaves the other row's alone.
 *
 * Pure: no React, no browser API and no database. The provider passes the two Server Actions in as `savePaper` and
 * `saveWall`, and `setTimeout` / `clearTimeout` as the timers.
 */
import type { BrandLogo, BrandLogoKind } from "@/lib/brand-preference";
import { createPreferenceWriteQueue, type PreferenceWriteQueueDeps } from "@/lib/preference-handoff";

/** A logo as a save sends it: the PNG data URL and its size, or `null` to remove it. */
export type LogoUpload = { dataUrl: string; width: number; height: number } | null;

/** A logo (or none) as a save sends it. */
export function logoUploadFrom(logo: BrandLogo | null): LogoUpload {
  return logo ? { dataUrl: logo.src, width: logo.width, height: logo.height } : null;
}

export interface BrandLogoSaves {
  /** Saves this logo (or its removal) behind, on that kind's own queue only. Never throws, never blocks. */
  request(kind: BrandLogoKind, logo: BrandLogo | null): void;
  /** Cancels both queues' pending retries: nothing fires after the provider is gone. */
  dispose(): void;
}

export interface BrandLogoSavesDeps {
  savePaper(sent: LogoUpload): Promise<void>;
  saveWall(sent: LogoUpload): Promise<void>;
  setTimer: PreferenceWriteQueueDeps<LogoUpload>["setTimer"];
  clearTimer: PreferenceWriteQueueDeps<LogoUpload>["clearTimer"];
  /** Called once when a logo's retries run out, naming which logo could not be saved. */
  onGiveUp(kind: BrandLogoKind): void;
}

export function createBrandLogoSaves(deps: BrandLogoSavesDeps): BrandLogoSaves {
  const { setTimer, clearTimer, onGiveUp } = deps;
  const queues = {
    paper: createPreferenceWriteQueue<LogoUpload>({
      save: (sent) => deps.savePaper(sent),
      setTimer,
      clearTimer,
      onGiveUp: () => onGiveUp("paper"),
    }),
    wall: createPreferenceWriteQueue<LogoUpload>({
      save: (sent) => deps.saveWall(sent),
      setTimer,
      clearTimer,
      onGiveUp: () => onGiveUp("wall"),
    }),
  };
  return {
    request(kind, logo) {
      queues[kind].request(logoUploadFrom(logo));
    },
    dispose() {
      queues.paper.dispose();
      queues.wall.dispose();
    },
  };
}
