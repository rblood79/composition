/**
 * ADR-327 Phase 3 — listbox option 순서 (사용자 결정 4 = 한 줄 순서). 불변식 (종류 목록 = 기존 7 종류 + `CHART_FAMILY_OF`):
 * 1. 선택 · 실행을 켜지 않으면 대상 하나가 option 하나 (지금 방향키 단위 — HC1).
 * 2. 켜면 대상 순서 → 부분 순서. 부분이 있는 대상은 부분마다 option, 없는 대상은 자신.
 * 3. 한 대상 안 option 의 key 는 서로 다르다. 대상을 건너 같은 key 는 그 key 의 선택 단위가 여러 대상에 걸친 형태뿐이다 —
 *    bump 의 항목 (key = [항목], 시점마다 점 — 2-b) 은 고르면 모든 시점의 점이 「선택됨」 으로 읽힌다 (그린 칠과 같다).
 * 4. 대상 안 부분은 시리즈 순서다 (화살표 → = 다음 시리즈).
 */
import { describe, expect, it } from "vitest";
import { CHART_DEFAULT_PROPS, computeChartScene } from "../computeChartScene";
import { getChartFamily, loadChartFamily } from "../families/registry";
import { chartOptionIndex, chartOptions } from "../options";
import {
  CHART_FAMILY_OF,
  type ChartProps,
  type ChartRow,
  type FamilyChartType,
} from "../types";

const SIZE = { width: 640, height: 400 };
const ROWS: ChartRow[] = [
  { category: "Mon", series: "a", value: 1 },
  { category: "Mon", series: "b", value: 3 },
  { category: "Tue", series: "a", value: 5 },
  { category: "Tue", series: "b", value: 2 },
  { category: "Wed", series: "a", value: 4 },
  { category: "Wed", series: "b", value: 6 },
];
const XY: ChartRow[] = [
  { x: 1, y: 2, id: "p" },
  { x: 3, y: 1, id: "q" },
  { x: 2, y: 5, id: "r" },
];

// (family 표본은 표 만들기 전에 로드 — `it.each` 표가 모듈을 읽을 때 만들어진다.)
for (const id of new Set(Object.values(CHART_FAMILY_OF)))
  await loadChartFamily(id);

type Case = [string, ChartProps, readonly ChartRow[]];
const BASE = (patch: Partial<ChartProps>): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    dimension: "category",
    metric: "value",
    color: "series",
    showTooltip: true,
    ...patch,
  }) as ChartProps;
const CASES: Case[] = [
  ...(["bar", "line", "area", "radar", "radial"] as const).map(
    (chartType): Case => [chartType, BASE({ chartType }), ROWS],
  ),
  ["pie", BASE({ chartType: "pie", color: undefined }), ROWS],
  [
    "scatter",
    BASE({
      chartType: "scatter",
      dimension: "x",
      metric: "y",
      color: undefined,
      idKey: "id",
    }),
    XY,
  ],
  ...(Object.keys(CHART_FAMILY_OF) as FamilyChartType[]).map((type): Case => {
    const family = getChartFamily(CHART_FAMILY_OF[type])!;
    return [
      type,
      {
        chartType: type,
        ...family.sampleProps(type),
        showTooltip: true,
      } as ChartProps,
      family.sample(type),
    ];
  }),
];

describe("ADR-327 Phase 3 — listbox option 순서", () => {
  it.each(CASES)("%s", (_type, props, rows) => {
    const off = computeChartScene(props, rows, SIZE).targets ?? [];
    // 1. 꺼짐 — 대상 하나 = option 하나.
    expect(chartOptions(off, false).map((o) => o.target)).toEqual(
      off.map((_, i) => i),
    );
    const targets =
      computeChartScene({ ...props, selectionMode: "multiple" }, rows, SIZE)
        .targets ?? [];
    const options = chartOptions(targets, true);
    // 2. 대상 → 부분 순서, 수 = 부분 수 합 (부분 없는 대상은 1).
    expect(options).toHaveLength(
      targets.reduce((n, t) => n + (t.parts?.length || 1), 0),
    );
    for (let i = 1; i < options.length; i++) {
      const [a, b] = [options[i - 1]!, options[i]!];
      expect(
        b.target > a.target || (b.target === a.target && b.part! > a.part!),
      ).toBe(true);
    }
    // 3. 한 대상 안 key 는 서로 다르다 · 대상을 건너 겹치는 key 는 bump 뿐.
    const byTarget = new Map<number, string[]>();
    for (const o of options)
      if (o.key !== undefined)
        byTarget.set(o.target, [...(byTarget.get(o.target) ?? []), o.key]);
    for (const keys of byTarget.values())
      expect(new Set(keys).size).toBe(keys.length);
    const keys = options.flatMap((o) => (o.key === undefined ? [] : [o.key]));
    if (_type !== "bump") expect(new Set(keys).size).toBe(keys.length);
    // 4. 부분은 시리즈 순서.
    for (const target of targets) {
      const series = (target.parts ?? []).map((p) => p.series);
      expect(series).toEqual([...series].sort((x, y) => x - y));
    }
    // (자리 → 순번 → 자리 왕복.)
    options.forEach((o, i) =>
      expect(chartOptionIndex(options, o.target, o.part)).toBe(i),
    );
  });

  it("두 시리즈 bar — Mon·a → Mon·b → Tue·a … (하드코딩)", () => {
    const targets =
      computeChartScene(
        BASE({ chartType: "bar", selectionMode: "single" }),
        ROWS,
        SIZE,
      ).targets ?? [];
    expect(chartOptions(targets, true).map((o) => o.key)).toEqual(
      ["Mon", "Tue", "Wed"].flatMap((c) => [
        JSON.stringify([c, "a"]),
        JSON.stringify([c, "b"]),
      ]),
    );
  });
});
