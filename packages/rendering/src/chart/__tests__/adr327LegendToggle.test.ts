/**
 * ADR-327 Phase 4 — 범례 토글 · family 숨김 (breakdown §5 「숨김」 · §10 Phase 4).
 *
 * 불변식:
 * 1. 토글하는 범례 항목은 숨김 identity (`LegendItem.id`) 를 싣는다 — 시리즈 범례 = `seriesIdentity`, 범주색 범례 =
 *    `chartCategoryIdentity`. 「기타」 묶음은 identity 가 없다 (토글 대상 아님).
 * 2. `chartLegendToggleItems` (Interactions 패널 · Design 칸의 선택지) = scene 범례의 identity 목록 그대로.
 * 3. 숨길 수 있는 범례를 그리는 family 6 종: 한 항목을 숨기면 범례는 그대로 (그 항목 `hidden`), 데이터 표식은 줄고,
 *    모두 숨기면 「No data」 와 흐린 범례. 실행 값 (`view.hiddenSeries`) = 작성 기본값 (`defaultHiddenSeries`) 의 그림.
 * 4. 범례 토글이 없는 종류 (값 열 범례 dumbbell) 는 선택지가 없다.
 * 5. 앞 블록 (front 열) 이 없는 skyline 에서 값 열을 모두 숨겨도 흐린 범례가 남는다 — 범례가 사라지면 토글로 다시
 *    켤 수 없다 (Codex 종료 판독 2026-12-02).
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartFamily, loadChartFamily } from "../families/registry";
import { chartLegendToggleItems } from "../hiddenSeries";
import { chartCategoryIdentity, seriesIdentity } from "../presentation";
import {
  CHART_FAMILY_OF,
  CHART_LEGEND_TOGGLE_FAMILY_TYPES,
  type ChartProps,
  type ChartRow,
  type ChartScene,
  type FamilyChartType,
} from "../types";

const SIZE = { width: 640, height: 400 };
const PALETTE = 8;

beforeAll(async () => {
  for (const id of new Set(Object.values(CHART_FAMILY_OF)))
    await loadChartFamily(id);
});

const P = (patch: Partial<ChartProps>): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    color: "series",
    showLegend: true,
    isAnimationActive: false,
    ...patch,
  }) as ChartProps;

const ROWS: ChartRow[] = [
  { category: "Mon", series: "a", value: 1 },
  { category: "Mon", series: "b", value: 3 },
  { category: "Tue", series: "a", value: 5 },
  { category: "Tue", series: "b", value: 2 },
];

function sample(type: FamilyChartType): {
  props: ChartProps;
  rows: readonly ChartRow[];
} {
  const family = getChartFamily(CHART_FAMILY_OF[type])!;
  const { highlight: _highlight, ...props } = family.sampleProps(type);
  // (표본에 묶음이 없는 종류 — 범례가 있으려면 있어야 한다.)
  const alone = type === "ecdf" || type === "density2d";
  return {
    props: {
      chartType: type,
      ...props,
      ...(alone ? { color: "squadron" } : {}),
      showLegend: true,
      isAnimationActive: false,
    } as ChartProps,
    rows: alone
      ? family
          .sample(type)
          .map((row, i) => ({ ...row, squadron: i % 2 ? "101" : "102" }))
      : family.sample(type),
  };
}

const draw = (
  props: ChartProps,
  rows: readonly ChartRow[],
  hiddenSeries?: readonly string[],
): ChartScene =>
  computeChartScene(
    props,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
    hiddenSeries ? { hiddenSeries } : undefined,
  );

const ids = (s: ChartScene) => s.legend?.items.map((item) => item.id) ?? [];
/** 토글하는 항목 (identity 가 있는 것) — skyline 의 앞 블록 (front 열) 은 값 열 범례라 없다. */
const toggleable = (s: ChartScene) =>
  ids(s).filter((id): id is string => id !== undefined);
const hidden = (s: ChartScene) =>
  s.legend?.items.map((item) => item.hidden === true) ?? [];
/** 색으로 그린 데이터 표식 수 (선택 단위가 있는 표식 — 축 · 글자 · 범례는 없다). */
const dataMarks = (s: ChartScene) =>
  s.marks.filter(
    (m) => "seriesIndex" in m || "fillSeries" in m || "strokeSeries" in m,
  ).length;
const noData = (s: ChartScene) =>
  s.marks.some((m) => m.kind === "text" && m.text === "No data");

describe("ADR-327 Phase 4 — legend toggle identities", () => {
  it("1 · a series legend carries series identities, a category legend category identities", () => {
    const series = draw(P({ chartType: "bar" }), ROWS);
    expect(ids(series)).toEqual([
      seriesIdentity("group", "a"),
      seriesIdentity("group", "b"),
    ]);
    const pie = draw(P({ chartType: "pie" }), ROWS);
    expect(ids(pie)).toEqual([
      chartCategoryIdentity("Mon"),
      chartCategoryIdentity("Tue"),
    ]);
  });

  it("1 · the 「others」 bucket has no identity", () => {
    // (범주 200 개 — 표시 예산을 넘어 「Other」 묶음이 생긴다, adr327HiddenSeries 3d 와 같은 입력.)
    const rows: ChartRow[] = Array.from({ length: 200 }, (_, i) => ({
      category: `P${i}`,
      value: i % 2 === 0 ? 10000 - i : 1,
    }));
    const s = draw(
      P({ chartType: "pie", color: undefined, budgetOverflow: "others" }),
      rows,
    );
    const items = [...s.legend!.items, ...(s.legend!.overflow?.entries ?? [])];
    const others = items.filter((item) => item.label === "Other");
    expect(others).toHaveLength(1);
    expect(others[0]!.id).toBeUndefined();
    expect(
      items
        .filter((item) => item.label !== "Other")
        .every((item) => item.id === chartCategoryIdentity(item.label)),
    ).toBe(true);
  });

  it("2 · the toggle choices are the scene legend's identities (series · pie)", () => {
    for (const props of [P({ chartType: "bar" }), P({ chartType: "pie" })])
      expect(
        chartLegendToggleItems(props, ROWS, PALETTE).map((item) => item.id),
      ).toEqual(ids(draw(props, ROWS)));
  });

  it("4 · a value-column legend (dumbbell) offers no toggle", () => {
    const { props, rows } = sample("dumbbell");
    expect(chartLegendToggleItems(props, rows, PALETTE)).toEqual([]);
  });
});

describe.each(CHART_LEGEND_TOGGLE_FAMILY_TYPES as FamilyChartType[])(
  "ADR-327 Phase 4 — family hide (%s)",
  (type) => {
    it("2 · choices = legend identities", () => {
      const { props, rows } = sample(type);
      const legendIds = toggleable(draw(props, rows));
      expect(legendIds.length).toBeGreaterThan(0);
      expect(
        chartLegendToggleItems(props, rows, PALETTE).map((item) => item.id),
      ).toEqual(legendIds);
    });

    it("3 · hiding one keeps the legend, marks it hidden, and draws fewer marks", () => {
      const { props, rows } = sample(type);
      const full = draw(props, rows);
      const first = toggleable(full)[0]!;
      const one = draw(props, rows, [first]);
      expect(ids(one)).toEqual(ids(full));
      expect(hidden(one)[0]).toBe(true);
      expect(
        hidden(one)
          .slice(1)
          .every((h) => !h),
      ).toBe(true);
      expect(dataMarks(one)).toBeLessThan(dataMarks(full));
    });

    it("3 · the runtime value draws as the authored default", () => {
      const { props, rows } = sample(type);
      const first = toggleable(draw(props, rows))[0]!;
      expect(draw(props, rows, [first]).marks).toEqual(
        draw({ ...props, defaultHiddenSeries: [first] }, rows).marks,
      );
    });

    it("3 · hiding every toggleable item dims them all (no other layer → 「No data」)", () => {
      const { props, rows } = sample(type);
      const full = draw(props, rows);
      const all = toggleable(full);
      const none = draw(props, rows, all);
      expect(ids(none)).toEqual(ids(full));
      const flags = hidden(none);
      ids(none).forEach((id, i) => expect(flags[i]).toBe(id !== undefined));
      // (skyline 의 앞 블록은 토글 대상이 아니라 남는다 — 데이터가 남아 「No data」 가 아니다.)
      expect(noData(none)).toBe(all.length === ids(full).length);
    });
  },
);

describe("ADR-327 Phase 4 — skyline without front fields (Codex 종료 판독)", () => {
  it("5 · hiding every value column keeps the dimmed legend (「No data」)", () => {
    const { props: sampleProps, rows } = sample("skyline");
    const props = { ...sampleProps, frontFields: [] } as ChartProps;
    const full = draw(props, rows);
    const all = toggleable(full);
    expect(all.length).toBeGreaterThan(1);
    expect(all).toHaveLength(ids(full).length);
    const none = draw(props, rows, all);
    expect(ids(none)).toEqual(ids(full));
    expect(hidden(none).every(Boolean)).toBe(true);
    expect(noData(none)).toBe(true);
    // (실행 값 = 작성 기본값.)
    expect(none.marks).toEqual(
      draw({ ...props, defaultHiddenSeries: all }, rows).marks,
    );
  });
});
