import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PREFERENCE_WRITE_RETRY_DELAYS_MS } from "@/lib/preference-handoff";
import { BRAND_SAVED, brandRefused, type BrandSaveResult } from "./brand-save-result";
import { brandFixtureLogo } from "./__fixtures__/brand-fixture-logos";
import { createBrandLogoSaves, logoUploadFrom, type LogoUpload } from "./logo-saves";

/**
 * The paper logo and the wall logo save apart (Phase 19, plan 19-09, D-26): a wall-logo save never sends the paper logo
 * again and the other way round, and each has its own retry ladder (19-04's, `PREFERENCE_WRITE_RETRY_DELAYS_MS`).
 */

/** As many microtask turns as the queue's `.then` chains need to settle (lib/preference-handoff.test.ts's helper). */
async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 4; i++) await Promise.resolve();
}

/** A fake `setTimer`/`clearTimer` pair that records callbacks instead of waiting (lib/preference-handoff.test.ts's). */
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

/** A logo save, as the provider passes one in. */
type SaveFn = (sent: LogoUpload) => Promise<BrandSaveResult>;

const PAPER = brandFixtureLogo("wide");
const WALL = brandFixtureLogo("wallWhite");

let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  consoleErrorSpy.mockRestore();
});

describe("logoUploadFrom — a logo as a save sends it", () => {
  it("is null for a removal", () => {
    expect(logoUploadFrom(null)).toBeNull();
  });

  it("is the PNG data URL and its size", () => {
    expect(logoUploadFrom(WALL)).toEqual({ dataUrl: WALL.src, width: WALL.width, height: WALL.height });
    expect(Object.keys(logoUploadFrom(WALL) ?? {}).sort()).toEqual(["dataUrl", "height", "width"]);
  });
});

describe("createBrandLogoSaves — the paper logo and the wall logo never cross (D-26)", () => {
  function setup(
    savePaper = vi.fn<SaveFn>(async () => BRAND_SAVED),
    saveWall = vi.fn<SaveFn>(async () => BRAND_SAVED),
  ) {
    const scheduler = createFakeScheduler();
    const onGiveUp = vi.fn();
    const saves = createBrandLogoSaves({
      savePaper,
      saveWall,
      setTimer: scheduler.setTimer,
      clearTimer: scheduler.clearTimer,
      onGiveUp,
    });
    return { saves, savePaper, saveWall, onGiveUp, ...scheduler };
  }

  it("a wall request saves the wall logo once and never the paper logo", async () => {
    const { saves, savePaper, saveWall } = setup();
    saves.request("wall", WALL);
    await flushMicrotasks();
    expect(saveWall).toHaveBeenCalledTimes(1);
    expect(saveWall).toHaveBeenCalledWith({ dataUrl: WALL.src, width: WALL.width, height: WALL.height });
    expect(savePaper).not.toHaveBeenCalled();
  });

  it("a paper removal saves null to the paper logo once and never touches the wall logo", async () => {
    const { saves, savePaper, saveWall } = setup();
    saves.request("paper", null);
    await flushMicrotasks();
    expect(savePaper).toHaveBeenCalledTimes(1);
    expect(savePaper).toHaveBeenCalledWith(null);
    expect(saveWall).not.toHaveBeenCalled();
  });

  it("a paper request then a wall request: each saved once with its own logo", async () => {
    const { saves, savePaper, saveWall } = setup();
    saves.request("paper", PAPER);
    saves.request("wall", WALL);
    await flushMicrotasks();
    expect(savePaper).toHaveBeenCalledTimes(1);
    expect(savePaper).toHaveBeenCalledWith({ dataUrl: PAPER.src, width: PAPER.width, height: PAPER.height });
    expect(saveWall).toHaveBeenCalledTimes(1);
    expect(saveWall).toHaveBeenCalledWith({ dataUrl: WALL.src, width: WALL.width, height: WALL.height });
  });

  it("a wall save that keeps failing gives up once for the wall alone, while a paper save meanwhile lands", async () => {
    const saveWall = vi.fn<SaveFn>(async () => {
      throw new Error("down");
    });
    const { saves, savePaper, onGiveUp, scheduled, runNext } = setup(undefined, saveWall);
    saves.request("wall", WALL);
    await flushMicrotasks();
    expect(scheduled.map((handle) => handle.delay)).toEqual([PREFERENCE_WRITE_RETRY_DELAYS_MS[0]]);

    saves.request("paper", PAPER);
    await flushMicrotasks();
    expect(savePaper).toHaveBeenCalledTimes(1);

    await runNext(); // 1 s
    expect(scheduled[0].delay).toBe(PREFERENCE_WRITE_RETRY_DELAYS_MS[1]);
    await runNext(); // 4 s
    expect(scheduled[0].delay).toBe(PREFERENCE_WRITE_RETRY_DELAYS_MS[2]);
    expect(onGiveUp).not.toHaveBeenCalled();
    await runNext(); // 15 s

    expect(saveWall).toHaveBeenCalledTimes(4);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
    expect(onGiveUp).toHaveBeenCalledWith("wall");
    expect(onGiveUp).not.toHaveBeenCalledWith("paper");
    expect(savePaper).toHaveBeenCalledTimes(1);
    expect(scheduled).toHaveLength(0);
  });

  it("a paper save that keeps failing gives up for the paper alone", async () => {
    const savePaper = vi.fn<SaveFn>(async () => {
      throw new Error("down");
    });
    const { saves, saveWall, onGiveUp, runNext } = setup(savePaper);
    saves.request("paper", PAPER);
    await flushMicrotasks();
    await runNext();
    await runNext();
    await runNext();
    expect(onGiveUp).toHaveBeenCalledTimes(1);
    expect(onGiveUp).toHaveBeenCalledWith("paper");
    expect(saveWall).not.toHaveBeenCalled();
  });

  it("two quick wall requests while the first is in flight: the newest lands, and the paper logo is never sent", async () => {
    const resolvers: Array<() => void> = [];
    const saveWall = vi.fn<SaveFn>(
      () =>
        new Promise<BrandSaveResult>((resolve) => {
          resolvers.push(() => resolve(BRAND_SAVED));
        }),
    );
    const { saves, savePaper } = setup(undefined, saveWall);
    const second = { ...WALL, src: brandFixtureLogo("square").src, width: 600, height: 600 };
    saves.request("wall", WALL);
    saves.request("wall", null);
    saves.request("wall", second);
    expect(saveWall).toHaveBeenCalledTimes(1);
    resolvers.shift()!();
    await flushMicrotasks();
    expect(saveWall).toHaveBeenCalledTimes(2);
    expect(saveWall).toHaveBeenLastCalledWith({ dataUrl: second.src, width: 600, height: 600 });
    resolvers.shift()!();
    await flushMicrotasks();
    expect(saveWall).toHaveBeenCalledTimes(2);
    expect(savePaper).not.toHaveBeenCalled();
  });

  it("a refused wall save is terminal: no retry is scheduled, and onGiveUp names the wall at once (WR-01)", async () => {
    const saveWall = vi.fn<SaveFn>(async () => brandRefused("locked"));
    const { saves, savePaper, onGiveUp, scheduled } = setup(undefined, saveWall);
    saves.request("wall", WALL);
    await flushMicrotasks();
    expect(saveWall).toHaveBeenCalledTimes(1);
    expect(scheduled).toHaveLength(0);
    expect(onGiveUp).toHaveBeenCalledTimes(1);
    expect(onGiveUp).toHaveBeenCalledWith("wall");
    expect(savePaper).not.toHaveBeenCalled();
  });

  it("a refused paper save is terminal too, for every reason, and a refused removal says so as well", async () => {
    for (const reason of ["signed-out", "locked", "refused"] as const) {
      const savePaper = vi.fn<SaveFn>(async () => brandRefused(reason));
      const { saves, saveWall, onGiveUp, scheduled } = setup(savePaper);
      saves.request("paper", null);
      await flushMicrotasks();
      expect(savePaper, reason).toHaveBeenCalledTimes(1);
      expect(scheduled, reason).toHaveLength(0);
      expect(onGiveUp, reason).toHaveBeenCalledTimes(1);
      expect(onGiveUp, reason).toHaveBeenCalledWith("paper");
      expect(saveWall, reason).not.toHaveBeenCalled();
    }
  });

  it("a save that lands says nothing, and a refusal of a pick already replaced by a newer one is not reported", async () => {
    const answers: Array<(result: BrandSaveResult) => void> = [];
    const savePaper = vi.fn<SaveFn>(
      () =>
        new Promise<BrandSaveResult>((resolve) => {
          answers.push(resolve);
        }),
    );
    const { saves, onGiveUp } = setup(savePaper);
    saves.request("paper", PAPER);
    saves.request("paper", null); // newer, waiting behind the one in flight
    answers.shift()!(brandRefused("locked"));
    await flushMicrotasks();
    expect(onGiveUp).not.toHaveBeenCalled(); // the refused pick is no longer the wanted one
    expect(savePaper).toHaveBeenCalledTimes(2);
    answers.shift()!(BRAND_SAVED);
    await flushMicrotasks();
    expect(onGiveUp).not.toHaveBeenCalled();
  });

  it("dispose clears both queues' timers, and nothing is sent after it", async () => {
    const savePaper = vi.fn<SaveFn>(async () => {
      throw new Error("down");
    });
    const saveWall = vi.fn<SaveFn>(async () => {
      throw new Error("down");
    });
    const { saves, scheduled, clearTimer } = setup(savePaper, saveWall);
    saves.request("paper", PAPER);
    saves.request("wall", WALL);
    await flushMicrotasks();
    expect(scheduled).toHaveLength(2);
    saves.dispose();
    expect(clearTimer).toHaveBeenCalledTimes(2);
    expect(scheduled).toHaveLength(0);
    await flushMicrotasks();
    expect(savePaper).toHaveBeenCalledTimes(1);
    expect(saveWall).toHaveBeenCalledTimes(1);
  });
});
