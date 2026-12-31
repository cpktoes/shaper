import { describe, expect, it, vi } from "vitest";
import { holdPlanChoice, planChoiceHeld, subscribeToPlanChoice } from "./plan-choice-visit";

/** The choose-a-plan window waits while a board is being named (32-REVIEW-SCREENS WR-01). */
describe("holding the choose-a-plan window back", () => {
  it("holds until every box that held it has let go, tells the window each time, and letting go twice counts once", () => {
    const heard = vi.fn();
    const stop = subscribeToPlanChoice(heard);
    expect(planChoiceHeld()).toBe(false);
    const [first, second] = [holdPlanChoice(), holdPlanChoice()];
    expect(planChoiceHeld()).toBe(true);
    first();
    first();
    expect(planChoiceHeld()).toBe(true);
    second();
    expect(planChoiceHeld()).toBe(false);
    expect(heard).toHaveBeenCalledTimes(4);
    stop();
    holdPlanChoice()();
    expect(heard).toHaveBeenCalledTimes(4);
  });
});
