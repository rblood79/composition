import { describe, expect, it } from "vitest";
import { catalogBoundRows } from "../dataBinding";
import {
  LIMIT_TARGET_PENDING,
  limitLevelOptions,
  limitOutcome,
} from "../../../collections/limitLevel";

/**
 * ADR-343 Decision 8 — a step read through a reference whose target has not come yet is not a step
 * that is absent: the grade waits (empty) unless it is settled without it — over the ceiling, or past
 * a step that was read. A target that came only in part gives the rows it has; a row it does not have
 * is 「unknown」. Store A holds 90 of 100; its caution is the policy row P's (80). Values by hand.
 */
describe("ADR-343 Decision 8 — limitOutcome with a step not read yet", () => {
  const pending = LIMIT_TARGET_PENDING;
  it("the grade is empty, the remaining · ratio stand (they do not read the steps)", () => {
    expect(limitOutcome({ value: 90, max: 100, warn: pending })).toEqual({
      level: null,
      remaining: 10,
      ratio: 0.9,
    });
  });
  it("over the ceiling is over whatever the steps are", () => {
    expect(limitOutcome({ value: 120, max: 100, warn: pending })).toMatchObject(
      { level: "over" },
    );
  });
  it("past an action step that was read is action, though the caution step is not here", () => {
    expect(
      limitOutcome({ value: 96, max: 100, warn: pending, action: 95 }),
    ).toMatchObject({ level: "action" });
    expect(
      limitOutcome({ value: 90, max: 100, warn: pending, action: 95 }),
    ).toMatchObject({ level: null });
    // A caution reached says nothing while the action step is not here — it may be action.
    expect(
      limitOutcome({ value: 96, max: 100, warn: 80, action: pending }),
    ).toMatchObject({ level: null, remaining: 4 });
  });
  it("a ceiling · a floor not read yet leave every part empty", () => {
    for (const reading of [
      { value: 90, max: pending },
      { value: 90, max: 100, min: pending },
    ])
      expect(limitOutcome(reading)).toEqual({
        level: null,
        remaining: null,
        ratio: null,
      });
  });
});

const policies = [{ id: "P", warn: 80 }];
function gradeOf(
  answer: Record<string, unknown>,
  row: Record<string, unknown> = {},
) {
  const store = {
    id: "store",
    name: "Store",
    keyField: "id",
    useMockData: true,
    schema: [
      { id: "id", key: "id", type: "string" },
      {
        id: "policy",
        key: "policy",
        type: "reference",
        reference: { collectionId: "policies", keyField: "id" },
      },
      {
        id: "qty",
        key: "qty",
        type: "number",
        limit: { max: 100, warn: { at: ["policy", "warn"] } },
      },
      {
        id: "level",
        key: "level",
        type: "string",
        limitPart: { of: "qty", part: "level" },
        options: limitLevelOptions(),
      },
      {
        id: "left",
        key: "left",
        type: "number",
        limitPart: { of: "qty", part: "remaining" },
      },
    ],
    mockData: [{ id: "A", qty: 90, policy: "P", ...row }],
  };
  const api = {
    id: "policies",
    name: "Policies",
    keyField: "id",
    useMockData: false,
    schema: [
      { id: "id", key: "id", type: "string" },
      { id: "warn", key: "warn", type: "number" },
    ],
    mockData: [],
    ...answer,
  };
  const { level, left } = catalogBoundRows(
    { collectionId: "store", fieldMap: {} } as never,
    [store, api] as never,
  )![0]!.values;
  return { level, left };
}

describe("ADR-343 Decision 8 — a step read from a target that is loading · came in part", () => {
  it("whole: the policy's caution is read (warn)", () => {
    expect(gradeOf({ status: "success", runtimeData: policies })).toEqual({
      level: "warn",
      left: 10,
    });
  });
  it("loading: the grade waits — not 「normal」", () => {
    expect(gradeOf({ status: "loading" })).toEqual({ level: null, left: 10 });
  });
  it("loading, over the ceiling: over", () => {
    expect(gradeOf({ status: "loading" }, { qty: 130 })).toMatchObject({
      level: "over",
    });
  });
  it("in part, with the row: its caution is read (warn)", () => {
    expect(
      gradeOf({
        status: "success",
        runtimeData: [],
        referenceRows: { rows: policies, partial: true },
      }),
    ).toEqual({ level: "warn", left: 10 });
  });
  it("in part, without the row: unknown — not 「normal」, not gone", () => {
    expect(
      gradeOf({
        status: "success",
        runtimeData: [],
        referenceRows: { rows: [{ id: "Q", warn: 50 }], partial: true },
      }),
    ).toEqual({ level: "unknown", left: null });
  });
  it("whole, without the row: unknown (the target is gone — as before)", () => {
    expect(gradeOf({ status: "success", runtimeData: [] })).toEqual({
      level: "unknown",
      left: null,
    });
  });
});
