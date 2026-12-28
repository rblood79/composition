/**
 * ADR-306 Phase 3 — 항목마다 조건이 있는 enum (Chart `shape` — chartType 마다 값 집합이 다르다) 은
 * 조건에 맞는 항목만 패널에 낸다. 조건 없는 필드는 같은 객체 (memo 유지).
 */
import { describe, expect, it } from "vitest";
import { getCatalogEntry, type ResolvedField } from "@composition/shared";
import { shownOptionValue, withVisibleOptions } from "./GenericFieldRenderer";

const shapeField = (): ResolvedField => {
  const entry = getCatalogEntry("Chart");
  if (entry?.kind !== "primitive") throw new Error("Chart binding 없음");
  const contract = entry.binding.props.accepts.shape!;
  return {
    key: "shape",
    kind: "enum",
    label: "Shape",
    section: "appearance",
    origin: "semantic",
    isOverridden: false,
    baseValue: undefined,
    currentValue: undefined,
    options: contract.options,
  };
};

describe("withVisibleOptions — Chart shape 의 종류별 값", () => {
  it.each([
    ["gauge", ["arc", "semi", "ring", "ticks", "custom", "none"]],
    ["segmented", ["tall", "thin"]],
    ["sparkline", ["area", "line", "bar"]],
  ])("%s", (chartType, values) => {
    expect(
      withVisibleOptions(shapeField(), { chartType }).options?.map(
        (o) => o.value,
      ),
    ).toEqual(values);
  });
  it("조건 없는 필드는 그대로", () => {
    const field: ResolvedField = {
      ...shapeField(),
      options: [{ value: "a", label: "A" }],
    };
    expect(withVisibleOptions(field, { chartType: "gauge" })).toBe(field);
  });
});

// ADR-352 (사용자 결정 2026-12-26) — 여러 계열 radial 은 `dodged` 와 `stacked` 가 같은 그림이다.
describe("Chart stackType — radial 은 Dodged 를 고를 수 없다", () => {
  const stackField = (): ResolvedField => {
    const entry = getCatalogEntry("Chart");
    if (entry?.kind !== "primitive") throw new Error("Chart binding 없음");
    return {
      ...shapeField(),
      key: "stackType",
      options: entry.binding.props.accepts.stackType!.options,
    };
  };
  const shownFor = (chartType: string, stored: string) => {
    const options = withVisibleOptions(stackField(), { chartType }).options!;
    return [options.map((o) => o.value), shownOptionValue(stored, options)];
  };
  it("radial 의 저장값 dodged 는 Stacked 로 보인다", () => {
    expect(shownFor("radial", "dodged")).toEqual([
      ["stacked", "expand"],
      "stacked",
    ]);
    expect(shownFor("radial", "expand")).toEqual([
      ["stacked", "expand"],
      "expand",
    ]);
  });
  // 가운데 맞춤 100% 는 막대만 (ADR-352 Phase 7-B).
  it("bar 는 가운데 맞춤까지 넷", () => {
    expect(shownFor("bar", "dodged")).toEqual([
      ["dodged", "stacked", "expand", "centered"],
      "dodged",
    ]);
  });
  it.each(["area", "pie"])("%s 는 그대로", (chartType) => {
    expect(shownFor(chartType, "dodged")).toEqual([
      ["dodged", "stacked", "expand"],
      "dodged",
    ]);
  });
});
