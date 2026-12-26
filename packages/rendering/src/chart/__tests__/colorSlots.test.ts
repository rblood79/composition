/**
 * 색 겹침 방지 (사용자 지적 2026-12-10) — 시리즈 · 범주 · 레이어가 한 규칙 (`colorSlots.ts`).
 *
 * 1. 정한 색은 그대로, 그 색이 기본값이던 항목만 빈 번호로 비켜난다. 겹치지 않으면 아무것도 바뀌지 않는다.
 * 2. 데이터가 늘어 새 항목의 기본색이 이미 정한 색이면 새 항목이 비켜난다.
 * 3. 숨겨도 비켜난 색이 그대로다.
 * 4. 레이어가 정한 색은 base 가, base 의 색은 색을 정하지 않은 레이어가 피한다.
 * 5. 목록에서 막는 색 = 다른 항목이 쓰는 색. 남는 색이 없으면 막지 않고, 고르면 맞바뀐다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import {
  assignColorSlots,
  chartColorUsers,
  defaultColorSlots,
  layerColorSlots,
  releaseChartColor,
  usedColorTokens,
} from "../colorSlots";
import { loadChartFamily } from "../families/registry";
import { chartCategoryIdentity, seriesIdentity } from "../presentation";
import type { ChartProps, ChartRow, ChartType } from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("layers");
});
const N = undefined;
const token = (n: number) => `--chart-series-${n}`;
const S = (name: string) => seriesIdentity("group", name);
const C = chartCategoryIdentity;

const rowsOf = (names: string[]): ChartRow[] =>
  ["x", "y"].flatMap((category, i) =>
    names.map((series, k) => ({ category, series, value: 3 + i + k })),
  );
const legend = (
  patch: Partial<ChartProps>,
  rows: readonly ChartRow[],
): Record<string, number> =>
  Object.fromEntries(
    (
      computeChartScene(
        {
          ...CHART_DEFAULT_PROPS,
          color: "series",
          showLegend: true,
          ...patch,
        } as ChartProps,
        rows,
        { width: 600, height: 400 },
        CHART_DEFAULT_METRICS,
      ).legend?.items ?? []
    ).map((item) => [item.label, item.seriesIndex]),
  );

describe("assignColorSlots", () => {
  it.each([
    ["nothing set", [0, 1, 2], [N, N, N], [0, 1, 2]],
    ["a free color — others stay", [0, 1, 2], [N, 5, N], [0, 5, 2]],
    ["B takes A's — A gets B's", [0, 1, 2], [N, 0, N], [1, 0, 2]],
    ["two set, two move", [0, 1, 2, 3], [N, N, 0, 1], [2, 3, 0, 1]],
    ["both set the same — kept", [0, 1], [4, 4], [4, 4]],
  ] as const)("1 · %s", (_name, defaults, fixed, want) => {
    expect(assignColorSlots(defaults, fixed, 8)).toEqual(want);
  });
  it("more items than colors — no free slot, the default stays", () => {
    const defaults = Array.from({ length: 16 }, (_, i) => i % 8);
    const fixed = defaults.map((_, i) => (i === 1 ? 0 : N));
    expect(assignColorSlots(defaults, fixed, 8)[0]).toBe(0);
  });
  it("Default of a set item = what it gets once unset", () => {
    expect(defaultColorSlots([0, 1, 2], [N, 0, N], 8)).toEqual([1, 1, 2]);
    expect(defaultColorSlots([0, 1, 2], [1, 5, N], 8)).toEqual([0, 0, 2]);
  });
  it("layers skip the base's colors and each other", () => {
    expect(layerColorSlots([N, N], 2, [0, 1], 8)).toEqual([2, 3]);
    expect(layerColorSlots([N, 2], 2, [0, 3], 8)).toEqual([4, 2]);
  });
});

describe("drawn colors", () => {
  const TABLE: ChartType[] = [
    "bar",
    "line",
    "area",
    "radar",
    "radial",
    "stream",
    "marimekko",
    "radialArea",
    "radialColumn",
  ];
  it.each(TABLE)("1 · %s — series b takes a's color, a moves", (chartType) => {
    expect(
      legend(
        {
          chartType,
          seriesConfig: [
            { key: S("a") },
            { key: S("b"), colorToken: token(1) },
          ],
        },
        rowsOf(["a", "b", "c"]),
      ),
    ).toEqual({ a: 1, b: 0, c: 2 });
  });

  it("2 · a new series never lands on a color already set", () => {
    const seriesConfig = [{ key: S("a"), colorToken: token(3) }];
    const props = { chartType: "bar", seriesConfig } as const;
    expect(legend(props, rowsOf(["a", "b"]))).toEqual({ a: 2, b: 1 });
    expect(legend(props, rowsOf(["a", "b", "c"]))).toEqual({
      a: 2,
      b: 1,
      c: 0,
    });
  });

  it("3 · hiding the one that took the color leaves the rest", () => {
    const rows = ["A", "B", "C"].map((category, i) => ({
      category,
      value: 3 + i,
    }));
    const props = {
      chartType: "pie",
      color: undefined,
      seriesConfig: [{ key: C("B"), colorToken: token(1) }],
    } as const;
    expect(legend(props, rows)).toEqual({ A: 1, B: 0, C: 2 });
    expect(legend({ ...props, defaultHiddenSeries: [C("B")] }, rows)).toEqual({
      A: 1,
      B: 0,
      C: 2,
    });
    expect(
      legend(
        { ...props, sort: "descending", defaultHiddenSeries: [C("B")] },
        rows,
      ),
    ).toMatchObject({ C: 1, A: 2 });
  });

  it("4 · base and layers keep apart", () => {
    const rows = rowsOf(["a", "b"]).map((row) => ({ ...row, plan: 2 }));
    const layer = { id: "L1", type: "line", value: "plan" } as const;
    const own = legend({ chartType: "bar", layers: [layer] }, rows);
    expect(own).toEqual({ a: 0, b: 1, plan: 2 });
    expect(
      legend(
        {
          chartType: "bar",
          layers: [layer],
          seriesConfig: [{ key: S("a"), colorToken: token(3) }],
        },
        rows,
      ),
    ).toEqual({ a: 2, b: 1, plan: 3 });
    expect(
      legend(
        { chartType: "bar", layers: [{ ...layer, colorToken: token(1) }] },
        rows,
      ),
    ).toEqual({ a: 2, b: 1, plan: 0 });
  });
});

describe("5 · the list", () => {
  const users = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `i${i}`, seriesIndex: i % 8 }));
  it("blocks the colors others use, never its own; with none left it blocks nothing", () => {
    expect(usedColorTokens(users(3), "i1", 8)).toEqual([token(1), token(3)]);
    expect(usedColorTokens(users(7), "i1", 8)).toHaveLength(6);
    expect(usedColorTokens(users(8), "i1", 8)).toEqual([]);
    expect(usedColorTokens(users(12), "i1", 8)).toEqual([]);
  });
  it("counts the layers' colors", () => {
    const all = chartColorUsers(
      {
        chartType: "bar",
        layers: [{ id: "L1" }, { id: "L2", colorToken: token(7) }],
      },
      users(2),
      8,
    );
    expect(all.slice(2)).toEqual([
      { id: "L1", seriesIndex: 2 },
      { id: "L2", seriesIndex: 6 },
    ]);
  });
  it("releases the one that set the color — only while every item can have its own", () => {
    const seriesConfig = [
      { key: S("a"), label: "A", colorToken: token(5) },
      { key: C("X"), colorToken: token(5) },
      { key: S("gone"), colorToken: token(5) },
    ];
    expect(
      releaseChartColor(
        { seriesConfig },
        token(5),
        S("b"),
        new Set([S("a"), S("b"), C("X")]),
        8,
      ),
    ).toEqual({
      seriesConfig: [{ key: S("a"), label: "A" }, seriesConfig[2]],
    });
    const many = new Set([
      S("a"),
      ...Array.from({ length: 8 }, (_, i) => S(`${i}`)),
    ]);
    expect(
      releaseChartColor({ seriesConfig }, token(5), S("b"), many, 8),
    ).toEqual({});
  });
});
