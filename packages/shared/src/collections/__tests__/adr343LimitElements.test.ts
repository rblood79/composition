import { describe, expect, it } from "vitest";
import { limitPropsOf, limitTokenOf } from "../limitElements";
import { limitOutcome } from "../limitLevel";

/**
 * ADR-343 Phase 5 — what a reading gives a Meter · ProgressBar, hand-computed: ceiling 1000 over a
 * floor 0, steps at 80 % and 95 %.
 */
const reading = (value: unknown, max: unknown = 1000) => ({
  outcome: limitOutcome({ value, max, warn: 800, action: 950 }),
  ...(typeof max === "number" && max > 0 ? { min: 0, max } : {}),
});

describe("ADR-343 Phase 5 — limitPropsOf", () => {
  it.each([
    [500, "positive"],
    [800, "notice"],
    [960, "negative"],
    [1000, "negative"],
  ])("a Meter at %s is %s, with the bounds and its value", (value, variant) => {
    expect(limitPropsOf("Meter", reading(value), value)).toEqual({
      value,
      minValue: 0,
      maxValue: 1000,
      variant,
    });
  });
  it("a ProgressBar gets the bounds and no variant", () => {
    expect(limitPropsOf("ProgressBar", reading(800), 800)).toEqual({
      value: 800,
      minValue: 0,
      maxValue: 1000,
    });
  });
  it("nothing to say (value or ceiling empty) gives nothing", () => {
    expect(limitPropsOf("Meter", reading(null), null)).toBeUndefined();
    expect(limitPropsOf("Meter", reading(5, null), 5)).toBeUndefined();
  });
  it("a limit that cannot be read (ceiling 0) gives the value and no bounds · no variant", () => {
    const given = limitPropsOf("Meter", reading(5, 0), 5);
    expect(given).toEqual({ value: 5 });
  });
  it("one token only: `{hours}` · `{#f-hours}`; text around it or two tokens is not one", () => {
    expect(limitTokenOf("{hours}")).toEqual({ key: "hours" });
    expect(limitTokenOf("{#f-hours}")).toEqual({ id: "f-hours" });
    expect(limitTokenOf("{hours} h")).toBeUndefined();
    expect(limitTokenOf("{a}{b}")).toBeUndefined();
    expect(limitTokenOf(5)).toBeUndefined();
  });
});
