import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The Camera's padlock (Phase 27, TIER-04, D-06), pinned on the source: comments stripped, a structural property checked.
 *
 * The promise it holds is that a lock never takes a photo away. A shaper whose plan ends in the middle of a visit keeps
 * the photo on the drawing, so the Camera's locked branch may read the photo (to draw the dot) and may open the lock
 * window, and nothing else. The chip and the editor know nothing of locks: the chip's words open whatever the Camera
 * opens, and its eye and its remove always work.
 */

function code(path: string): string {
  return readFileSync(new URL(path, import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/(^|\s)\/\/.*$/, "$1"))
    .join("\n");
}

const button = code("./photo-guide-button.tsx");

/** The Camera's locked branch: from its own check to the first line of today's Camera, which follows it. */
function padlockBranch(): string {
  const start = button.indexOf('if (photoLock === "padlock") {');
  const end = button.indexOf("<Popover open={host.menuOpen}", start);
  expect(start, "the padlock check").toBeGreaterThan(0);
  expect(end, "today's Camera, after the padlock branch").toBeGreaterThan(start);
  return button.slice(start, end);
}

/** Every function the photo's store exports that changes the photo. Read from the store, so a new one is held the same day. */
const PHOTO_SETTERS = [...code("./photo-guide-store.ts").matchAll(/export function (\w+)/g)]
  .map((match) => match[1])
  .filter((name) => !/^use/.test(name));

describe("the Camera's padlock (TIER-04)", () => {
  it("asks the one lock rule about tracing from a photo, once", () => {
    expect(button.match(/useLock\("photo-trace"\)/g)).toHaveLength(1);
  });

  it("the locked branch calls no photo setter: a photo already on the drawing stays", () => {
    expect(PHOTO_SETTERS).toEqual(expect.arrayContaining(["dropTemplatePhoto", "setPhotoShown", "commitTemplatePhoto"]));
    const branch = padlockBranch();
    for (const setter of PHOTO_SETTERS) expect(branch, setter).not.toContain(setter);
    // Nor through the host, whose other calls remove, replace or re-pick the photo or open the file window.
    const hostCalls = [...branch.matchAll(/\bhost\.(\w+)/g)].map((match) => match[1]);
    expect(new Set(hostCalls)).toEqual(new Set(["setMenuOpen", "menuOpen"]));
  });

  it("the locked button works on a locked board, and is never greyed or blocked", () => {
    const branch = padlockBranch();
    const tag = branch.slice(branch.indexOf("<ViewerToolbarButton"), branch.indexOf("<CameraIcon"));
    expect(tag).toContain("data-lock-exempt");
    expect(tag).toContain("data-photo-guide-button");
    expect(tag).toContain('label={lockedName(PHOTO_GUIDE_COPY.button, "photo-trace")}');
    expect(branch).not.toMatch(/\bdisabled\b|aria-disabled|opacity-|pointer-events/);
    expect(branch).toContain("<PadlockBadge />");
    expect(branch).toContain('<PlanLockDialog subject="photo-trace"');
    expect(branch).not.toMatch(/<Popover\b|data-photo-menu/);
  });

  it("a change of tier closes whatever is open, so neither the menu nor the window opens on its own", () => {
    expect(button).toMatch(/if \(wasPadlocked\.current === padlocked\) return;\s*wasPadlocked\.current = padlocked;\s*host\.setMenuOpen\(false\);/);
  });

  it("the chip and the editor know nothing of locks", () => {
    for (const file of ["./photo-chip.tsx", "./outline-editor.tsx"]) {
      expect(code(file), file).not.toMatch(/components\/locks|\.\.\/locks/);
    }
  });
});
