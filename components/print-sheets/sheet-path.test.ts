import { describe, expect, it } from "vitest";
import { WORDMARK_PATH } from "@/components/wordmark-path";
import { parsePath } from "./sheet-path";

describe("parsePath", () => {
  it("reads a square drawn with absolute commands", () => {
    expect(parsePath("M0 0 L10 0 L10 10 L0 10 Z")).toEqual([
      { op: "M", x: 0, y: 0 },
      { op: "L", x: 10, y: 0 },
      { op: "L", x: 10, y: 10 },
      { op: "L", x: 0, y: 10 },
      { op: "Z" },
    ]);
  });

  it("reads the same square drawn with relative commands, and H and V", () => {
    expect(parsePath("M1 2 h10 v10 h-10 z")).toEqual([
      { op: "M", x: 1, y: 2 },
      { op: "L", x: 11, y: 2 },
      { op: "L", x: 11, y: 12 },
      { op: "L", x: 1, y: 12 },
      { op: "Z" },
    ]);
  });

  it("turns a quadratic into the cubic that draws the same curve: control points two-thirds of the way in", () => {
    const [, curve] = parsePath("M0 0 Q6 12 12 0");
    expect(curve).toEqual({ op: "C", x1: 4, y1: 8, x2: 8, y2: 8, x: 12, y: 0 });
  });

  it("a number run after a command repeats it, and extra pairs after a move are lines", () => {
    expect(parsePath("M0 0 5 5 L6 6 7 7")).toEqual([
      { op: "M", x: 0, y: 0 },
      { op: "L", x: 5, y: 5 },
      { op: "L", x: 6, y: 6 },
      { op: "L", x: 7, y: 7 },
    ]);
  });

  it("a close brings the pen back, so a relative move after it starts from the shape's first point", () => {
    const commands = parsePath("M10 10 l5 0 l0 5 z m2 2 l1 0");
    expect(commands[commands.length - 2]).toEqual({ op: "M", x: 12, y: 12 });
    expect(commands[commands.length - 1]).toEqual({ op: "L", x: 13, y: 12 });
  });

  it("places the path: scaled, then offset", () => {
    expect(parsePath("M1 1 L2 3", { scaleX: 10, scaleY: 100, offsetX: 5, offsetY: -1 })).toEqual([
      { op: "M", x: 15, y: 99 },
      { op: "L", x: 25, y: 299 },
    ]);
  });

  it("refuses a command it does not draw, rather than drawing it wrong", () => {
    expect(() => parsePath("M0 0 A5 5 0 0 1 10 10")).toThrow(/does not draw/);
    expect(() => parsePath("L5 5 !")).toThrow();
  });

  it("reads the whole wordmark with no command left over", () => {
    const commands = parsePath(WORDMARK_PATH);
    const letters = WORDMARK_PATH.match(/[a-zA-Z]/g) ?? [];
    // Every M, L, H, V and Z is one command; every Q is one cubic.
    expect(commands.length).toBe(letters.length);
    expect(commands.filter((c) => c.op === "M")).toHaveLength(letters.filter((c) => c === "M").length);
    expect(commands.filter((c) => c.op === "Z")).toHaveLength(letters.filter((c) => c === "Z").length);
    expect(commands.filter((c) => c.op === "C")).toHaveLength(letters.filter((c) => c === "Q").length);
  });
});
