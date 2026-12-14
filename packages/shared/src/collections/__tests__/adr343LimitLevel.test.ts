import { describe, expect, it } from "vitest";
import {
  LIMIT_TARGET_GONE,
  limitLevelOptions,
  limitOutcome,
} from "../limitLevel";

/**
 * ADR-343 Phase 5 (G5) — §3.2's table, both directions. The expected values are written by hand from
 * the table: up (accumulating) — over at the ceiling, remaining = ceiling − value, ratio = (value −
 * floor) / (ceiling − floor); down (what is left) — mirrored.
 */
const UP = { max: 100, min: 0, warn: 70, action: 90 };
const level = (
  value: unknown,
  reading: Record<string, unknown> = UP,
  shape: Parameters<typeof limitOutcome>[1] = {},
) => limitOutcome({ value, max: undefined, ...reading }, shape);

describe("ADR-343 Phase 5 — the grade, accumulating toward the ceiling (up)", () => {
  it.each([
    [50, "normal", 50, 0.5],
    [69.99, "normal", 30.01, 0.6999],
    [70, "warn", 30, 0.7],
    [89, "warn", 11, 0.89],
    [90, "action", 10, 0.9],
    [99, "action", 1, 0.99],
    [100, "over", 0, 1],
    [120, "over", -20, 1.2],
  ])("value %s → %s · remaining %s · ratio %s", (value, grade, left, ratio) => {
    const outcome = level(value);
    expect(outcome.level).toBe(grade);
    expect(outcome.remaining).toBeCloseTo(left as number, 9);
    expect(outcome.ratio).toBeCloseTo(ratio as number, 9);
  });
  it("a floor shifts the span: floor 20 ~ ceiling 120, value 70 is half used", () => {
    expect(level(70, { max: 120, min: 20 } as never).ratio).toBe(0.5);
  });
});

describe("ADR-343 Phase 5 — the grade, what is left (down)", () => {
  const DOWN = { max: 100, min: 10, warn: 40, action: 20 };
  it.each([
    [90, "normal", 80, 10 / 90],
    [40, "warn", 30, 60 / 90],
    [20, "action", 10, 80 / 90],
    [10, "over", 0, 1],
    [5, "over", -5, 95 / 90],
  ])("value %s → %s · remaining %s · ratio %s", (value, grade, left, ratio) => {
    const outcome = level(value, DOWN, { direction: "down" });
    expect(outcome.level).toBe(grade);
    expect(outcome.remaining).toBeCloseTo(left as number, 9);
    expect(outcome.ratio).toBeCloseTo(ratio as number, 9);
  });
});

describe("ADR-343 Phase 5 — a step as a share of the span", () => {
  it("up: 80 % of 0 ~ 200 is 160", () => {
    const reading = { max: 200, warn: 80 };
    expect(level(159, reading, { warnAs: "percent" }).level).toBe("normal");
    expect(level(160, reading, { warnAs: "percent" }).level).toBe("warn");
  });
  it("down: 80 % used of 0 ~ 100 is when 20 is left", () => {
    const reading = { max: 100, min: 0, warn: 80 };
    const shape = { direction: "down", warnAs: "percent" } as const;
    expect(level(21, reading, shape).level).toBe("normal");
    expect(level(20, reading, shape).level).toBe("warn");
  });
});

describe("ADR-343 Phase 5 — nothing to say · not readable (§3.2 orders 1 and 2)", () => {
  const nothing = { level: null, remaining: null, ratio: null };
  it("a value that is empty gives nothing", () => {
    for (const value of [undefined, null, ""])
      expect(level(value)).toEqual(nothing);
  });
  it("a ceiling that is empty gives nothing (a part with no limit)", () => {
    expect(level(5, { max: "" } as never)).toEqual(nothing);
    expect(level(5, { max: null } as never)).toEqual(nothing);
  });
  it("an empty floor is 0, an empty step is no step", () => {
    const outcome = level(50, { max: 100, min: "", warn: null } as never);
    expect(outcome).toEqual({ level: "normal", remaining: 50, ratio: 0.5 });
  });
  it("a value present · a ceiling whose row is gone is 「unknown」, not nothing", () => {
    expect(level(5, { max: LIMIT_TARGET_GONE } as never)).toMatchObject({
      level: "unknown",
      remaining: null,
      ratio: null,
      reason: "unreadable",
    });
    // (the value is empty: nothing to judge, whatever the limit)
    expect(level("", { max: LIMIT_TARGET_GONE } as never).level).toBeNull();
  });
  it("a ceiling 0 with a floor 0 and a value 0 — 0/0 — is unknown with empty remaining · ratio, never NaN", () => {
    const outcome = level(0, { max: 0, min: 0 } as never);
    expect(outcome).toMatchObject({
      level: "unknown",
      remaining: null,
      ratio: null,
    });
  });
  it.each([
    ["a ceiling not above the floor", 5, { max: 10, min: 10 }],
    ["a ceiling below the floor", 5, { max: 3, min: 10 }],
    ["a value that is not a number", "abc", { max: 10 }],
    ["a ceiling that is not a number", 5, { max: "lots" }],
    ["a step that is not a number", 5, { max: 10, warn: "soon" }],
    ["a step whose row is gone", 5, { max: 10, warn: LIMIT_TARGET_GONE }],
  ])("%s → unknown", (_name, value, reading) => {
    const outcome = level(value, reading as never);
    expect(outcome.level).toBe("unknown");
    expect(outcome.remaining).toBeNull();
    expect(outcome.ratio).toBeNull();
  });
  it("numbers written as text read as numbers", () => {
    expect(level("50", { max: "100" } as never).level).toBe("normal");
  });
});

describe("ADR-343 Phase 5 — the grade's choices", () => {
  it("five, in the order of urgency, as ADR-341's choice shape", () => {
    const options = limitLevelOptions({ normal: "정상", over: "초과" });
    expect(options.map((option) => option.value)).toEqual([
      "normal",
      "warn",
      "action",
      "unknown",
      "over",
    ]);
    expect(options.map((option) => option.tone)).toEqual([
      "positive",
      "notice",
      "negative",
      "notice",
      "negative",
    ]);
    expect(options[0]!.label).toBe("정상");
    expect(options[1]!.label).toBeUndefined();
  });
});
