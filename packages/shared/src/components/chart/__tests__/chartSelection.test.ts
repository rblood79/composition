/**
 * ADR-327 Phase 3 — Chart 선택 · 실행 규칙 = 설치본 RAC (`SelectionManager` · `useSelectableItem`, toggle 방식). 기대값은
 * RAC 소스의 분기를 그대로 적은 표다 (하드코딩).
 */
import { describe, expect, it } from "vitest";
import {
  chartClearSelection,
  chartPress,
  type ChartSelectionState,
} from "../chartSelection";

const S = (
  mode: ChartSelectionState["mode"],
  selected: readonly string[] | "all" = [],
  disallowEmptySelection = false,
): ChartSelectionState => ({
  mode,
  selected: selected === "all" ? "all" : new Set(selected),
  disallowEmptySelection,
  allKeys: ["a", "b", "c"],
});
const keys = (out: ReturnType<typeof chartPress>) =>
  out?.kind === "select" ? [...out.keys].sort() : out;

describe("ADR-327 Phase 3 — 선택 · 실행 규칙 (RAC toggle 방식)", () => {
  it.each([
    // [상태, key, 입력, 실행 있음, 결과]
    [
      "multiple 빈 선택 · 누름 = 추가",
      S("multiple"),
      "a",
      "pointer",
      false,
      ["a"],
    ],
    [
      "multiple · 누름 = 토글 (추가)",
      S("multiple", ["a"]),
      "b",
      "pointer",
      false,
      ["a", "b"],
    ],
    [
      "multiple · 누름 = 토글 (빼기)",
      S("multiple", ["a", "b"]),
      "a",
      "pointer",
      false,
      ["b"],
    ],
    [
      "multiple · 마지막 빼기 + disallowEmpty = 그대로",
      S("multiple", ["a"], true),
      "a",
      "pointer",
      false,
      null,
    ],
    [
      "multiple · all 에서 빼기 = 나머지",
      S("multiple", "all"),
      "b",
      "pointer",
      false,
      ["a", "c"],
    ],
    [
      "single · 다른 것 = 바꿈",
      S("single", ["a"]),
      "b",
      "pointer",
      false,
      ["b"],
    ],
    ["single · 같은 것 = 비움", S("single", ["a"]), "a", "pointer", false, []],
    [
      "single · 같은 것 + disallowEmpty = 그대로 (replace)",
      S("single", ["a"], true),
      "a",
      "pointer",
      false,
      ["a"],
    ],
    ["none · 누름 = 없음", S("none"), "a", "pointer", false, null],
    ["Space = 선택", S("multiple"), "a", " ", false, ["a"]],
    ["Enter (실행 없음) = 선택", S("multiple"), "a", "Enter", false, ["a"]],
    ["key 없는 표식 = 없음", S("multiple"), undefined, "pointer", false, null],
  ] as const)("%s", (_name, state, key, input, action, want) => {
    expect(keys(chartPress(state, key, input, action))).toEqual(want);
  });

  it.each([
    // (hasPrimaryAction = 실행 있음 && (고를 수 없음 || 선택 비었음))
    [
      "none + 실행 · 누름 = 실행",
      S("none"),
      "pointer",
      { kind: "action", key: "a" },
    ],
    [
      "none + 실행 · Enter = 실행",
      S("none"),
      "Enter",
      { kind: "action", key: "a" },
    ],
    ["none + 실행 · Space = 없음", S("none"), " ", null],
    [
      "선택 빔 + 실행 · 누름 = 실행",
      S("multiple"),
      "pointer",
      { kind: "action", key: "a" },
    ],
    ["선택 빔 + 실행 · Space = 선택", S("multiple"), " ", ["a"]],
    [
      "선택 있음 + 실행 · 누름 = 선택 토글",
      S("multiple", ["b"]),
      "pointer",
      ["a", "b"],
    ],
    ["선택 있음 + 실행 · Enter = 없음", S("multiple", ["b"]), "Enter", null],
  ] as const)("%s", (_name, state, input, want) => {
    expect(keys(chartPress(state, "a", input, true))).toEqual(want);
  });

  it("고를 수 없는 표식 (대상 하나 형태 — 실행 key 만) = RAC canSelectItem false: 누름 · Enter = 실행, Space = 없음", () => {
    for (const state of [S("none"), S("single", ["x"]), S("multiple")]) {
      expect(chartPress(state, undefined, "pointer", true, "")).toEqual({
        kind: "action",
        key: "",
      });
      expect(chartPress(state, undefined, "Enter", true, "")).toEqual({
        kind: "action",
        key: "",
      });
      expect(chartPress(state, undefined, " ", true, "")).toBeNull();
      // (실행이 없으면 · key 가 없는 묶음이면 아무것도 아니다.)
      expect(chartPress(state, undefined, "pointer", false, "")).toBeNull();
      expect(chartPress(state, undefined, "pointer", true)).toBeNull();
    }
  });

  it("Esc = 지우기 (disallowEmpty · 빈 선택이면 그대로)", () => {
    expect(chartClearSelection(S("multiple", ["a"]))).toEqual(new Set());
    expect(chartClearSelection(S("multiple", "all"))).toEqual(new Set());
    expect(chartClearSelection(S("multiple", ["a"], true))).toBeNull();
    expect(chartClearSelection(S("multiple"))).toBeNull();
  });
});
