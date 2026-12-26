/**
 * ADR-352 Phase 2 — 상세 툴팁의 값 (`targetDetail.ts`) · 독립 가리킴 설정 (`hoverKinds.ts` · `chartHoverGuide`). 기대값은
 * 손으로 계산한 것이다. 상세 설정을 켜지 않은 scene 에는 아무것도 더해지지 않는다 (HC1).
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { chartHoverGuide } from "../hoverGeometry";
import {
  chartAxisBadgeOf,
  chartDetailOn,
  chartHoverPointOf,
} from "../hoverKinds";
import { chartFieldRefs } from "../roles";
import { chartChangeRatio, chartTargetDetails } from "../targetDetail";
import type { ChartProps, ChartRow } from "../types";

const SIZE = { width: 480, height: 240 };
const props = (own: Partial<ChartProps>): ChartProps => ({
  ...CHART_DEFAULT_PROPS,
  chartType: "line",
  color: "series",
  showTooltip: true,
  ...own,
});
const sceneOf = (p: ChartProps, rows: ChartRow[]) =>
  computeChartScene(p, rows, SIZE, CHART_DEFAULT_METRICS);
function detail(own: Partial<ChartProps>, rows: ChartRow[]) {
  const p = props(own);
  const targets = sceneOf(p, rows).targets!;
  const of = chartTargetDetails(p, rows, targets);
  return targets.map(of);
}

const TWO: ChartRow[] = [
  { category: "A", value: 100, series: "u", cost: 40, note: "x" },
  { category: "A", value: 300, series: "v", cost: 60, note: "x" },
  { category: "B", value: 150, series: "u", cost: 30, note: "y" },
  // v 는 B 에 값이 없다.
  { category: "C", value: 0, series: "u", cost: 10, note: "z" },
  { category: "C", value: 600, series: "v", cost: 20, note: "w" },
  { category: "D", value: 50, series: "u", cost: 0, note: "z" },
];

describe("ADR-352 P2 — 비교", () => {
  it("증감률 = 차이 ÷ |이전 값| · 이전 값 0 · 결측은 계산하지 않는다", () => {
    expect(chartChangeRatio(150, 100)).toBe(0.5);
    expect(chartChangeRatio(-50, -100)).toBe(0.5);
    expect(chartChangeRatio(5, 0)).toBeNull();
    expect(chartChangeRatio(5, undefined)).toBeNull();
  });

  it("직전값 = 같은 계열의 바로 앞 관측 — 빈 범주는 건너뛴다", () => {
    const rows = detail({ tooltipCompare: "previous" }, TWO);
    const change = (i: number) => rows[i]!.rows.map((r) => r.change);
    expect(change(0)).toEqual([null, null]);
    expect(change(1)).toEqual([0.5]);
    // u: 150 → 0, v: A 의 300 → 600 (B 에는 v 가 없다).
    expect(change(2)).toEqual([-1, 1]);
    // u: 0 → 50 — 0 으로는 나누지 않는다.
    expect(change(3)).toEqual([null]);
  });

  it("전일값 = 하루 앞 날짜의 관측 하나 — 빠진 날 · 같은 날 둘이면 계산하지 않는다", () => {
    const day = (d: string, value: number): ChartRow => ({
      category: d,
      value,
      series: "u",
    });
    const rows = [
      day("2026-03-01", 10),
      day("2026-03-02", 20),
      day("2026-03-04", 40),
      day("2026-03-05T06:00", 50),
      day("2026-03-05T18:00", 60),
      day("2026-03-06", 90),
    ];
    const found = detail(
      { tooltipCompare: "previousDay", dimensionScale: "time" },
      rows,
    ).map((d) => d.rows[0]!.change);
    // 3-04 는 3-03 이 없다 (3-02 로 대신하지 않는다). 3-06 은 앞 날에 관측이 둘이다.
    expect(found).toEqual([null, 1, null, 0.25, 0.5, null]);
  });
});

describe("ADR-352 P2 — 점유율", () => {
  it("같은 범주의 보이는 계열 합 대비 · 합이 0 이거나 음수가 섞이면 계산하지 않는다", () => {
    const rows = detail({ tooltipShare: true }, [
      ...TWO,
      { category: "E", value: -5, series: "u" },
      { category: "E", value: 10, series: "v" },
      { category: "F", value: 0, series: "u" },
    ]);
    expect(rows.map((d) => d.rows.map((r) => r.share))).toEqual([
      [0.25, 0.75],
      [1],
      [0, 1],
      [1],
      [null, null],
      [null],
    ]);
  });

  it("원형은 조각 전체 대비", () => {
    const rows = detail({ chartType: "pie", color: "", tooltipShare: true }, [
      { category: "A", value: 1 },
      { category: "B", value: 3 },
    ]);
    expect(rows.map((d) => d.rows[0]!.share)).toEqual([0.25, 0.75]);
  });
});

describe("ADR-352 P2 — 상세 행", () => {
  const fieldsOf = (tooltipFields: ChartProps["tooltipFields"]) =>
    detail({ tooltipFields }, TWO).map((d) => d.fields.map((f) => f.text));

  it("값이 같으면 그대로, 다르면 고른 집계 — 집계가 없으면 계산하지 않는다", () => {
    expect(fieldsOf([{ field: "note" }])).toEqual([
      ["x"],
      ["y"],
      [null],
      ["z"],
    ]);
    expect(fieldsOf([{ field: "cost", aggregate: "sum" }])).toEqual([
      ["100"],
      ["30"],
      ["30"],
      ["0"],
    ]);
    expect(fieldsOf([{ field: "cost", aggregate: "max" }])[0]).toEqual(["60"]);
  });

  it("비율은 집계한 뒤 나눈다 · 분모 0 · 없는 필드는 계산하지 않는다", () => {
    const [a, , , d] = fieldsOf([
      { field: "value", divideBy: "cost", aggregate: "sum" },
      { field: "missing" },
    ]);
    expect(a).toEqual(["4", null]);
    expect(d).toEqual([null, null]);
  });

  it("백분율 — 나눈 값은 늘 비율이고, 필드 값은 차트의 단위 (없으면 비율) 를 따른다", () => {
    const line = {
      field: "cost",
      divideBy: "value",
      aggregate: "sum",
      format: "percent",
    } as const;
    // 100 ÷ 400 — 차트의 백분율 단위가 달라도 나눈 값의 단위는 비율이다.
    expect(fieldsOf([line])[0]).toEqual(["25%"]);
    const pp = (tooltipFields: ChartProps["tooltipFields"]) =>
      detail({ tooltipFields, valuePercentUnit: "percentagePoints" }, TWO)[1]!
        .fields[0]!.text;
    expect(pp([line])).toBe("20%");
    expect(pp([{ field: "cost", format: "percent" }])).toBe("30%");
  });

  it("이름 — 적은 이름, 없으면 필드 이름", () => {
    const [first] = detail(
      { tooltipFields: [{ field: "note", label: "메모" }, { field: "cost" }] },
      TWO,
    );
    expect(first!.fields.map((f) => f.label)).toEqual(["메모", "cost"]);
  });

  it("필드 참조 수집 — 필드 · 나누는 필드", () => {
    expect(
      chartFieldRefs({ tooltipFields: [{ field: "#f1", divideBy: "#f2" }] }),
    ).toEqual(["#f1", "#f2"]);
  });
});

describe("ADR-352 P2 — 켜지 않은 차트는 그대로", () => {
  it("상세 설정이 없으면 대상에 서식 전 값 · 시각이 없다", () => {
    const text = JSON.stringify(sceneOf(props({}), TWO).targets);
    expect(text).not.toContain('"raw"');
    expect(text).not.toContain('"time"');
  });

  it("읽지 않는 종류 · 툴팁을 끈 차트는 상세 chunk 를 받지 않는다", () => {
    expect(chartDetailOn(props({ tooltipCompare: "previous" }))).toBe(true);
    expect(
      chartDetailOn(props({ tooltipCompare: "previous", showTooltip: false })),
    ).toBe(false);
    expect(
      chartDetailOn(props({ chartType: "pie", tooltipCompare: "previous" })),
    ).toBe(false);
    expect(chartDetailOn(props({ centerValue: "active" }))).toBe(false);
    expect(chartDetailOn(props({ tooltipMotion: "instant" }))).toBe(false);
    expect(chartDetailOn(props({ axisBadge: "category" }))).toBe(false);
    expect(chartDetailOn(props({ axisBadge: "both" }))).toBe(true);
  });
});

describe("ADR-352 P2 — 안내선 · 점 · 배지의 독립 설정", () => {
  const p = (own: Partial<ChartProps>) => {
    const given = props({ hoverStyle: "spotlight", ...own });
    const scene = sceneOf(given, TWO);
    return { given, scene, target: scene.targets![0]! };
  };

  it("미지정은 가리킴 표시 방식을 따른다 · 고른 값이 이긴다", () => {
    const { given, scene, target } = p({});
    expect(chartHoverGuide(given, target, true, scene.plot)?.kind).toBe(
      "solid",
    );
    expect(chartHoverGuide(given, target, false, scene.plot)?.kind).toBe(
      "dashed",
    );
    const none = { ...given, guideLine: "none" as const };
    expect(chartHoverGuide(none, target, true, scene.plot)).toBeNull();
    expect(chartAxisBadgeOf(given, true)).toEqual({
      category: true,
      value: false,
    });
    expect(chartAxisBadgeOf({ ...given, axisBadge: "value" }, true)).toEqual({
      category: false,
      value: true,
    });
    expect(chartHoverPointOf({ ...given, hoverPoint: "none" }, true)).toBe(
      "none",
    );
  });

  it("점까지 — 바닥선에서 가장 먼 점에서 끝난다 · 두께는 1 ~ 40", () => {
    const { given, scene, target } = p({ guideLine: "point", guideWidth: 99 });
    const guide = chartHoverGuide(given, target, true, scene.plot)!;
    const top = Math.min(...target.points!.map((q) => q.y));
    expect(guide.plot.y).toBe(top);
    expect(guide.plot.y + guide.plot.h).toBeCloseTo(
      scene.plot.y + scene.plot.h,
    );
    expect(guide.width).toBe(40);
  });

  it("막대는 점을 고르면 가리킴 강조 없이도 점 자리를 싣는다", () => {
    const bar = (own: Partial<ChartProps>) =>
      sceneOf(props({ chartType: "bar", ...own }), TWO).targets![0]!.points;
    expect(bar({})).toBeUndefined();
    expect(bar({ hoverPoint: "ring" })).toHaveLength(2);
    expect(bar({ axisBadge: "value" })).toHaveLength(2);
  });
});
