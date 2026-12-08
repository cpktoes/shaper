import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BrandPatch } from "@/lib/brand-preference";
import { PREFERENCE_WRITE_RETRY_DELAYS_MS } from "@/lib/preference-handoff";
import { BRAND_SAVED, brandRefused, type BrandSaveResult } from "./brand-save-result";
import { createBrandLinesSaves } from "./lines-saves";

/**
 * The typed lines and the layout save apart from the logos (Phase 19 code review, WR-01 and WR-02): each save a per-field
 * patch gathered while one is in flight, a server refusal is terminal (no retry ladder, nothing deleted from what is still
 * unsaved), and a failure that outlasts the ladder is told to `onGiveUp` — which now shows the lines' own save-failed line.
 */

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 4; i++) await Promise.resolve();
}

function createFakeScheduler() {
  interface Handle {
    cb: () => void;
    delay: number;
  }
  const scheduled: Handle[] = [];
  const setTimer = vi.fn((cb: () => void, delay: number): Handle => {
    const handle: Handle = { cb, delay };
    scheduled.push(handle);
    return handle;
  });
  const clearTimer = vi.fn((handle: unknown) => {
    const index = scheduled.indexOf(handle as Handle);
    if (index !== -1) scheduled.splice(index, 1);
  });
  async function runNext(): Promise<void> {
    const handle = scheduled.shift();
    if (!handle) throw new Error("no timer was scheduled");
    handle.cb();
    await flushMicrotasks();
  }
  return { setTimer, clearTimer, scheduled, runNext };
}

type SaveFn = (sent: BrandPatch) => Promise<BrandSaveResult>;

let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  consoleErrorSpy.mockRestore();
});

function setup(save: SaveFn = async () => BRAND_SAVED) {
  const scheduler = createFakeScheduler();
  const onGiveUp = vi.fn();
  const saveFn = vi.fn<SaveFn>(save);
  const saves = createBrandLinesSaves({
    save: saveFn,
    setTimer: scheduler.setTimer,
    clearTimer: scheduler.clearTimer,
    onGiveUp,
  });
  return { saves, save: saveFn, onGiveUp, ...scheduler };
}

describe("createBrandLinesSaves — what a save keeps and what it forgets", () => {
  it("a save that lands sends the patch once and forgets exactly the lines it carried", async () => {
    const { saves, save, onGiveUp } = setup();
    saves.request({ name: "Salt Line" });
    await flushMicrotasks();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ name: "Salt Line" });
    expect(saves.unsaved()).toEqual({});
    expect(onGiveUp).not.toHaveBeenCalled();
  });

  it("a line changed while a save is in flight is sent next, as one patch of everything wanted", async () => {
    const answers: Array<(result: BrandSaveResult) => void> = [];
    const { saves, save } = setup(
      () =>
        new Promise<BrandSaveResult>((resolve) => {
          answers.push(resolve);
        }),
    );
    saves.request({ name: "Salt" });
    saves.request({ phone: "555" });
    expect(save).toHaveBeenCalledTimes(1);
    answers.shift()!(BRAND_SAVED);
    await flushMicrotasks();
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith({ name: "Salt", phone: "555" });
    answers.shift()!(BRAND_SAVED);
    await flushMicrotasks();
    expect(saves.unsaved()).toEqual({});
  });

  it("a line retyped while its older value was in flight is not forgotten by the older value landing", async () => {
    const answers: Array<(result: BrandSaveResult) => void> = [];
    const { saves, save } = setup(
      () =>
        new Promise<BrandSaveResult>((resolve) => {
          answers.push(resolve);
        }),
    );
    saves.request({ name: "Salt" });
    saves.request({ name: "Salt Line" });
    answers.shift()!(BRAND_SAVED);
    await flushMicrotasks();
    expect(saves.unsaved()).toEqual({ name: "Salt Line" });
    expect(save).toHaveBeenLastCalledWith({ name: "Salt Line" });
  });
});

describe("createBrandLinesSaves — a refused save is terminal (WR-01)", () => {
  it("is told to onGiveUp at once, schedules no retry, and keeps what it could not save", async () => {
    const { saves, save, onGiveUp, scheduled } = setup(async () => brandRefused("locked"));
    saves.request({ address1: "120 Harbor Way" });
    await flushMicrotasks();
    expect(save).toHaveBeenCalledTimes(1);
    expect(scheduled).toHaveLength(0);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
    expect(saves.unsaved()).toEqual({ address1: "120 Harbor Way" });
  });

  it("every reason is terminal, none retried", async () => {
    for (const reason of ["signed-out", "locked", "refused"] as const) {
      const { saves, save, onGiveUp, scheduled } = setup(async () => brandRefused(reason));
      saves.request({ layout: "left" });
      await flushMicrotasks();
      expect(save, reason).toHaveBeenCalledTimes(1);
      expect(scheduled, reason).toHaveLength(0);
      expect(onGiveUp, reason).toHaveBeenCalledTimes(1);
    }
  });

  it("the next change sends the kept lines along with the new one", async () => {
    const results: BrandSaveResult[] = [brandRefused("locked"), BRAND_SAVED];
    const { saves, save } = setup(async () => results.shift()!);
    saves.request({ name: "Salt Line" });
    await flushMicrotasks();
    saves.request({ phone: "555" });
    await flushMicrotasks();
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith({ name: "Salt Line", phone: "555" });
    expect(saves.unsaved()).toEqual({});
  });
});

describe("createBrandLinesSaves — a thrown failure still climbs the ladder, then gives up (WR-02)", () => {
  it("retries at 1 s, 4 s and 15 s, then calls onGiveUp once and keeps the lines", async () => {
    const { saves, save, onGiveUp, scheduled, runNext } = setup(async () => {
      throw new Error("offline");
    });
    saves.request({ contact: "orders@saltline.example" });
    await flushMicrotasks();
    expect(scheduled.map((handle) => handle.delay)).toEqual([PREFERENCE_WRITE_RETRY_DELAYS_MS[0]]);
    await runNext();
    expect(scheduled[0].delay).toBe(PREFERENCE_WRITE_RETRY_DELAYS_MS[1]);
    await runNext();
    expect(scheduled[0].delay).toBe(PREFERENCE_WRITE_RETRY_DELAYS_MS[2]);
    expect(onGiveUp).not.toHaveBeenCalled();
    await runNext();
    expect(save).toHaveBeenCalledTimes(4);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
    expect(saves.unsaved()).toEqual({ contact: "orders@saltline.example" });
  });

  it("dispose cancels a pending retry", async () => {
    const { saves, scheduled, clearTimer } = setup(async () => {
      throw new Error("offline");
    });
    saves.request({ name: "Salt" });
    await flushMicrotasks();
    expect(scheduled).toHaveLength(1);
    saves.dispose();
    expect(clearTimer).toHaveBeenCalledTimes(1);
    expect(scheduled).toHaveLength(0);
  });
});
