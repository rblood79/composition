/**
 * ADR-306 판독 MEDIUM — Value Columns 모드의 Chart 를 family 종류로 바꾸면 Value 칸 (`metric`, group
 * 모드에서만 보임) 을 고를 길이 없었다 (family 는 모드 전환 컨트롤을 내지 않는다). 전환이 group 으로
 * 되돌린다.
 */
import { describe, expect, it } from "vitest";
import { chartTypeChangePatch } from "../ChartAuthoringControls";

describe("ADR-306 — 종류 변경 patch", () => {
  it("columns 모드에서 family 종류로 바꾸면 group 으로", () => {
    expect(chartTypeChangePatch({ dataMode: "columns" }, "gauge")).toEqual({
      chartType: "gauge",
      dataMode: "group",
    });
  });
  it("시리즈 종류끼리 · group 모드는 종류만", () => {
    expect(chartTypeChangePatch({ dataMode: "columns" }, "line")).toEqual({
      chartType: "line",
    });
    expect(chartTypeChangePatch({ dataMode: "group" }, "bullet")).toEqual({
      chartType: "bullet",
    });
  });
  it("값 필드 목록을 읽는 family (stream · skyline) 는 columns 를 그대로 둔다 · 형태에 없는 모드는 첫 형태로 (ADR-312)", () => {
    expect(chartTypeChangePatch({ dataMode: "columns" }, "slope")).toEqual({
      chartType: "slope",
      dataMode: "group",
    });
    expect(chartTypeChangePatch({ dataMode: "pair" }, "bar")).toEqual({
      chartType: "bar",
      dataMode: "group",
    });
    expect(chartTypeChangePatch({ dataMode: "binned" }, "bump")).toEqual({
      chartType: "bump",
      dataMode: "ranked",
    });
    for (const chartType of ["stream", "skyline"])
      expect(chartTypeChangePatch({ dataMode: "columns" }, chartType)).toEqual({
        chartType,
      });
    expect(chartTypeChangePatch({ dataMode: "columns" }, "funnel")).toEqual({
      chartType: "funnel",
      dataMode: "group",
    });
  });
});

describe("ADR-352 — 종류 변경 patch 의 X 스케일", () => {
  const rows = [{ category: "2026-05-04", value: 12, series: "A" }];

  it("시간 스케일의 Scatter 를 Bar 로 바꾸면 스케일을 끄고, 돌아오면 다시 세운다", () => {
    const away = chartTypeChangePatch(
      { chartType: "scatter", dimensionScale: "time" },
      "bar",
      rows,
    );
    // 지우지 않고 적는다 — 지우면 컴포넌트의 instance 가 원본의 `time` 을 물려받아 빈 차트가 된다.
    expect(away).toEqual({ chartType: "bar", dimensionScale: "category" });
    expect(chartTypeChangePatch({ chartType: "bar" }, "scatter", rows)).toEqual(
      { chartType: "scatter", dimensionScale: "time" },
    );
  });
});
