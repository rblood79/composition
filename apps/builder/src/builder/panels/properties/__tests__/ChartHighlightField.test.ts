import { describe, expect, it } from "vitest";
import {
  CHART_HIGHLIGHT_DEFAULT_KEY as DEFAULT,
  nextChartHighlight,
} from "../ChartHighlightField";
import { chartHighlightInput } from "../useChartPropertyExtras";

describe("nextChartHighlight — 고른 key → 저장 값", () => {
  it("기본을 고르면 비운다", () => {
    expect(
      nextChartHighlight(["max"], ["max", DEFAULT], false),
    ).toBeUndefined();
  });
  it("없음은 혼자만 남는다", () => {
    expect(
      nextChartHighlight(["Mon", "Tue"], ["Mon", "Tue", "none"], false),
    ).toEqual(["none"]);
  });
  it("다른 것을 고르면 없음 · 기본이 빠진다", () => {
    expect(nextChartHighlight(["none"], ["none", "Mon"], false)).toEqual([
      "Mon",
    ]);
    expect(nextChartHighlight([DEFAULT], [DEFAULT, "max"], false)).toEqual([
      "max",
    ]);
    expect(nextChartHighlight([DEFAULT], [], false)).toBeUndefined();
  });
  it("여러 항목을 함께 고른다", () => {
    expect(nextChartHighlight(["Mon"], ["Mon", "Wed"], false)).toEqual([
      "Mon",
      "Wed",
    ]);
  });
  it("하나만 쓰는 종류는 새로 고른 것으로 바꾼다", () => {
    expect(nextChartHighlight(["Mon"], ["Mon", "Wed"], true)).toEqual(["Wed"]);
  });
  it("마지막 항목을 빼면 비운다 (기본)", () => {
    expect(nextChartHighlight(["Mon"], [], false)).toBeUndefined();
  });
});

describe("chartHighlightInput — 강조 항목을 재는 입력", () => {
  const authored = [{ category: "Raw" }];
  const contract = { chartType: "bar", data: authored };
  const workspace = {
    root: {
      domInputs: new Map([
        [
          "chart-1",
          { props: { chartType: "pie", data: [{ category: "Shown" }] } },
        ],
        ["chart-empty", { props: { chartType: "bar" } }],
      ]),
    },
  };
  it("Canvas record 의 props · 행 (보기를 지난 행 · instance 의 값)", () => {
    expect(
      chartHighlightInput(workspace, "chart-1", contract, authored),
    ).toEqual({
      props: { chartType: "pie", data: [{ category: "Shown" }] },
      rows: [{ category: "Shown" }],
    });
  });
  it("record 에 행이 없으면 빈 행 (Canvas 가 그리는 것과 같다)", () => {
    expect(
      chartHighlightInput(workspace, "chart-empty", contract, authored).rows,
    ).toEqual([]);
  });
  it("record 가 없으면 계약 값", () => {
    const got = chartHighlightInput(workspace, "none", contract, authored);
    expect(got.props).toBe(contract);
    expect(got.rows).toBe(authored);
  });
});
