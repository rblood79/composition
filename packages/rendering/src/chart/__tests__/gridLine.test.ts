/**
 * 격자선 모양 `gridLine` (none · dashed · solid — 사용자 결정 2026-12-03). 그전에는 `showGrid` 스위치 하나였고 점선
 * (`ChartMetrics.gridDash`) 은 공용 축 (`axes.ts` — bar · line · area · scatter) 만 읽어, 자기 축을 그리는 종류
 * (범주 family 의 값 축 · radar 고리 · funnel 경계선) 는 늘 실선이었다. 모든 격자 경로가 같은 값을 따른다.
 */
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartFamily, loadChartFamily } from "../families/registry";
import {
  CHART_FAMILY_OF,
  chartFamilyOf,
  type ChartGridLine,
  type ChartProps,
  type ChartRow,
  type ChartType,
} from "../types";

beforeAll(async () => {
  for (const id of new Set(Object.values(CHART_FAMILY_OF)))
    await loadChartFamily(id);
});

const ROWS: ChartRow[] = [
  { category: "Visit", value: 40, series: "s" },
  { category: "Cart", value: 30, series: "s" },
  { category: "Pay", value: 20, series: "s" },
  { category: "Done", value: 10, series: "s" },
];
const DASH = CHART_DEFAULT_METRICS.gridDash;

/**
 * 격자 역할의 선 · 경로의 점선 배열 — 실선은 `null`. `from` = 축의 `grid` (값 축 · 고리) 또는 `marks` (funnel 은
 * 경계선을 marks 에 넣는다 — 다른 종류의 marks 에는 격자 색을 빌린 연결선 · 줄기가 있어 세지 않는다).
 */
function gridDashes(
  chartType: ChartType,
  gridLine: ChartGridLine,
  patch: Partial<ChartProps> = {},
  from: "axes" | "marks" = "axes",
): (readonly number[] | null)[] {
  // family 종류는 자기 표본 (필드 대응 · 행) 으로 그린다 — 시리즈 종류는 공용 행.
  const familyId = chartFamilyOf(chartType);
  const family = familyId ? getChartFamily(familyId)! : null;
  const scene = computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...family?.sampleProps(chartType),
      chartType,
      gridLine,
      ...patch,
    } as ChartProps,
    family ? family.sample(chartType) : ROWS,
    { width: 480, height: 300 },
    CHART_DEFAULT_METRICS,
  );
  const out: (readonly number[] | null)[] = [];
  const source =
    from === "axes" ? scene.axes.flatMap((a) => a.grid) : scene.marks;
  for (const mark of source) {
    if (mark.kind !== "line" && mark.kind !== "path") continue;
    if (mark.role !== "grid") continue;
    out.push(mark.dash ?? null);
  }
  return out;
}

// 격자선만 세려고 격자 역할을 같이 쓰는 다른 선 (축 스포크 · 눈금) 을 끈다.
const ONLY_GRID: Partial<ChartProps> = { showAxis: false, showSpokes: false };

describe("gridLine — 모든 격자 경로가 같은 모양을 따른다", () => {
  it.each<ChartType>(["bar", "line", "area", "waterfall", "lollipop", "radar"])(
    "%s: none = 없음 · dashed = 점선 · solid = 실선",
    (chartType) => {
      expect(gridDashes(chartType, "none", ONLY_GRID)).toEqual([]);

      const dashed = gridDashes(chartType, "dashed", ONLY_GRID);
      expect(dashed.length).toBeGreaterThan(0);
      for (const dash of dashed) expect(dash).toEqual(DASH);

      const solid = gridDashes(chartType, "solid", ONLY_GRID);
      expect(solid).toHaveLength(dashed.length);
      for (const dash of solid) expect(dash).toBeNull();
    },
  );

  it("funnel 단계 경계선도 같은 값을 읽는다", () => {
    const lines = (gridLine: ChartGridLine) =>
      gridDashes("funnel", gridLine, {}, "marks");
    expect(lines("none")).toEqual([]);
    const dashed = lines("dashed");
    expect(dashed.length).toBeGreaterThan(0);
    for (const dash of dashed) expect(dash).toEqual(DASH);
    const solid = lines("solid");
    expect(solid).toHaveLength(dashed.length);
    for (const dash of solid) expect(dash).toBeNull();
  });

  it("기본값은 none", () => {
    expect(CHART_DEFAULT_PROPS.gridLine).toBe("none");
    expect("showGrid" in CHART_DEFAULT_PROPS).toBe(false);
  });
});
