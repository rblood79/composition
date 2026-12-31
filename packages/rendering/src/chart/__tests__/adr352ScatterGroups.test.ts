/**
 * ADR-352 — 산점도의 가리킴 강조 (사용자 결정 2026-12-25 「scatter 도 shadcn 과 같게 날짜 묶음으로」).
 *
 * 시간축 산점도는 같은 시각의 점들이 한 대상이다 (`band-<ci>` — 안내선 · 날짜 배지 · 그 날짜의 계열 값), 숫자 x 축은 점
 * 하나 그대로 (가리킨 점의 표식 자리만 더 싣는다). 키가 없는 산점도의 scene 은 그대로다.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { createChartInitialProps } from "../authoring";
import { chartTypeScalePatch, reconcileChartRoles } from "../roles";
import { chartPointGroupsOn, chartTooltipOnTop } from "../hoverKinds";
import { activeDotGlyphPath, buildDotMarks, chartDotRing } from "../marks/dots";
import { timePointFormat } from "../timeAxis";
import type { ChartProps, ChartRow, ChartScene, ChartTarget } from "../types";

const SIZE = { width: 480, height: 280 };
const DAY = 86_400_000;
const AUG_3 = Date.UTC(2026, 7, 3);
// 세 날짜 × 두 계열 — 8월 10일에는 Referral 이 없다 (그 날짜의 줄은 Organic 하나).
const ROWS: ChartRow[] = [
  { date: "2026-08-03", value: 190, series: "Organic" },
  { date: "2026-08-03", value: 120, series: "Referral" },
  { date: "2026-08-10", value: 210, series: "Organic" },
  { date: "2026-08-17", value: 180, series: "Organic" },
  { date: "2026-08-17", value: 140, series: "Referral" },
];
const TIME: Partial<ChartProps> = {
  chartType: "scatter",
  dimension: "date",
  metric: "value",
  color: "series",
  dimensionScale: "time",
  showTooltip: true,
};
const SPOT: Partial<ChartProps> = { ...TIME, hoverStyle: "spotlight" };
const scene = (
  props: Partial<ChartProps>,
  rows: ChartRow[] = ROWS,
): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, ...props } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const targetsOf = (drawn: ChartScene): readonly ChartTarget[] =>
  drawn.targets ?? [];

describe("ADR-352 산점도 날짜 묶음 — 대상", () => {
  it("같은 시각의 점들이 한 대상이다 — 줄은 그 시각에 값이 있는 계열만", () => {
    const targets = targetsOf(scene(SPOT));
    expect(targets.map((t) => t.id)).toEqual(["band-0", "band-2", "band-3"]);
    expect(targets.map((t) => t.entries.map((e) => `${e.label}:${e.text}`)))
      .toMatchInlineSnapshot(`
        [
          [
            "Organic:190",
            "Referral:120",
          ],
          [
            "Organic:210",
          ],
          [
            "Organic:180",
            "Referral:140",
          ],
        ]
      `);
    // 그 시각의 원본 행 전부 (빠진 계열을 이웃 날짜의 행으로 채우지 않는다).
    expect(targets.map((t) => [...t.rows])).toEqual([[0, 1], [2], [3, 4]]);
    expect(targets.map((t) => t.points?.length)).toEqual([2, 1, 2]);
  });

  it("가리킨 점의 자리 = 그린 점의 자리, 대상의 기준점 = 그 시각의 x · 그림 영역 위", () => {
    const drawn = scene(SPOT);
    const [first] = targetsOf(drawn);
    const plain = targetsOf(scene(TIME));
    // 묶기 전의 점 대상 (계열 0 의 첫 점 · 계열 1 의 첫 점) 과 같은 자리.
    const organic = plain.find((t) => t.id === "point-0-0")!;
    const referral = plain.find((t) => t.id === "point-1-1")!;
    expect(first!.points).toEqual([
      { x: organic.x, y: organic.y, series: 0, si: 0, ci: 0 },
      { x: referral.x, y: referral.y, series: 1, si: 1, ci: 1 },
    ]);
    expect(first!.x).toBe(organic.x);
    expect(first!.y).toBe(drawn.plot.y);
  });

  it("히트 기둥이 그림 영역을 빈틈 없이 나눈다 — 이웃 시각과의 가운데가 경계", () => {
    const drawn = scene(SPOT);
    const { plot } = drawn;
    const rects = targetsOf(drawn).map((t) => t.rect!);
    const xs = targetsOf(drawn).map((t) => t.x);
    expect(rects[0]!.x).toBe(plot.x);
    expect(rects[2]!.x + rects[2]!.w).toBeCloseTo(plot.x + plot.w, 1);
    expect(rects[0]!.x + rects[0]!.w).toBeCloseTo((xs[0]! + xs[1]!) / 2, 1);
    expect(rects[1]!.x).toBeCloseTo((xs[0]! + xs[1]!) / 2, 1);
    expect(rects[1]!.x + rects[1]!.w).toBeCloseTo((xs[1]! + xs[2]!) / 2, 1);
    for (const rect of rects) {
      expect(rect.y).toBe(plot.y);
      expect(rect.h).toBe(plot.h);
    }
  });

  it("값 열 여럿 (columns) 의 한 행도 한 대상의 여러 점이다", () => {
    const targets = targetsOf(
      scene(
        {
          ...SPOT,
          color: undefined,
          dataMode: "columns",
          valueFields: ["organic", "referral"],
        },
        [
          { date: "2026-08-03", organic: 190, referral: 120 },
          { date: "2026-08-10", organic: 210, referral: 90 },
        ],
      ),
    );
    expect(targets.map((t) => t.id)).toEqual(["band-0", "band-1"]);
    expect(targets.map((t) => t.entries.map((e) => e.text))).toEqual([
      ["190", "120"],
      ["210", "90"],
    ]);
    expect(targets.map((t) => [...t.rows])).toEqual([[0], [1]]);
  });

  it("가로 방향 — 기둥이 가로로 눕고 기준점은 그 시각의 y", () => {
    const drawn = scene({ ...SPOT, orientation: "horizontal" });
    const [first] = targetsOf(drawn);
    expect(first!.rect!.x).toBe(drawn.plot.x);
    expect(first!.rect!.w).toBe(drawn.plot.w);
    expect(first!.y).toBe(first!.points![0]!.y);
  });

  it("배지 글자 = 관측 단위까지의 날짜 (원본 글자가 아니다), 제목은 원본 그대로", () => {
    const targets = targetsOf(scene(SPOT));
    expect(targets.map((t) => t.axisLabel)).toEqual([
      "Aug 3",
      "Aug 10",
      "Aug 17",
    ]);
    expect(targets.map((t) => t.title)).toEqual([
      "2026-08-03",
      "2026-08-10",
      "2026-08-17",
    ]);
  });

  it("대상이 범주 이름을 싣는다 — 데이터가 바뀌어 같은 자리에 다른 날짜가 오면 다른 대상이다", () => {
    const before = targetsOf(scene(SPOT));
    expect(before.map((t) => t.key)).toEqual([
      "2026-08-03",
      "2026-08-10",
      "2026-08-17",
    ]);
    // 첫 날짜의 행이 빠지면 같은 순번 (index 1) 의 대상은 다른 날짜다 — id 가 같아도 key 가 갈린다.
    const after = targetsOf(scene(SPOT, ROWS.slice(2)));
    expect(after[1]!.id).toBe("band-1");
    expect(before.find((t) => t.id === "band-1")).toBeUndefined();
    expect(after[1]!.key).toBe("2026-08-17");
    expect(after[0]!.key).toBe("2026-08-10");
  });

  it("집계된 구간의 선 차트는 배지 글자를 싣지 않는다 — 범주 이름이 구간이다", () => {
    const DAYS = Array.from({ length: 400 }, (_, i) => ({
      date: new Date(AUG_3 + i * DAY).toISOString().slice(0, 10),
      value: 10 + (i % 17),
    }));
    const line: Partial<ChartProps> = {
      ...SPOT,
      chartType: "line",
      color: undefined,
    };
    const plain = targetsOf(scene(line, DAYS));
    expect(plain.some((t) => t.axisLabel !== undefined)).toBe(true);
    const bucketed = targetsOf(
      scene({ ...line, budgetOverflow: "aggregate" }, DAYS),
    );
    expect(bucketed.length).toBeGreaterThan(0);
    expect(bucketed.length).toBeLessThan(DAYS.length);
    expect(bucketed.every((t) => t.axisLabel === undefined)).toBe(true);
  });

  it("흐릴 표식 = 점 path 전부 (`hoverDim` point), 표식 자체는 그대로", () => {
    const lit = scene(SPOT);
    const plain = scene(TIME);
    expect(lit.marks).toEqual(plain.marks);
    expect(lit.hoverDim?.map((dim) => dim.kind)).toEqual(["point", "point"]);
    expect(plain.hoverDim).toBeUndefined();
  });
});

describe("ADR-352 산점도 날짜 묶음 — 묶지 않는 경우", () => {
  it("키가 없으면 점 하나 그대로 — 대상에 더해지는 것이 없다", () => {
    const targets = targetsOf(scene(TIME));
    expect(targets).toHaveLength(ROWS.length);
    for (const target of targets) {
      expect(target.id.startsWith("point-")).toBe(true);
      expect(target.points).toBeUndefined();
      expect(target.rect).toBeUndefined();
      expect(target.axisLabel).toBeUndefined();
    }
  });

  it("숫자 x 축은 묶지 않는다 — 점 대상에 가리킨 점의 자리만 싣는다", () => {
    const rows: ChartRow[] = [
      { x: 1, y: 12, series: "A" },
      { x: 1, y: 20, series: "B" },
      { x: 2, y: 8, series: "A" },
    ];
    const numeric: Partial<ChartProps> = {
      chartType: "scatter",
      dimension: "x",
      metric: "y",
      color: "series",
      showTooltip: true,
      hoverStyle: "spotlight",
    };
    const targets = targetsOf(scene(numeric, rows));
    expect(targets).toHaveLength(3);
    for (const target of targets) {
      expect(target.id.startsWith("point-")).toBe(true);
      expect(target.rect).toBeUndefined();
      expect(target.points).toEqual([
        expect.objectContaining({ x: target.x, y: target.y }),
      ]);
      expect(target.axisLabel).toBeUndefined();
    }
    expect(chartPointGroupsOn(numeric as ChartProps)).toBe(false);
  });

  it("툴팁을 끄거나 Default 면 묶지 않는다 — 위쪽 툴팁도 묶을 때만", () => {
    const on = { ...CHART_DEFAULT_PROPS, ...SPOT } as ChartProps;
    expect(chartPointGroupsOn(on)).toBe(true);
    expect(chartPointGroupsOn({ ...on, showTooltip: false })).toBe(false);
    expect(chartPointGroupsOn({ ...on, hoverStyle: "default" })).toBe(false);
    expect(chartPointGroupsOn({ ...on, dimensionScale: "category" })).toBe(
      false,
    );
    // 레이어를 얹은 산점도는 묶지 않는다 (범주 레이어가 같은 자리에 자기 띠 대상을 낸다).
    expect(
      chartPointGroupsOn({
        ...on,
        layers: [{ id: "L1", type: "line", value: "plan" }],
      }),
    ).toBe(false);
    expect(chartPointGroupsOn({ ...on, layers: [] })).toBe(true);
    const top = { ...on, tooltipPlacement: "top" } as const;
    expect(chartTooltipOnTop(top)).toBe(true);
    expect(chartTooltipOnTop({ ...top, dimensionScale: undefined })).toBe(
      false,
    );
    expect(chartTooltipOnTop({ ...top, hoverStyle: "default" })).toBe(false);
    expect(chartTooltipOnTop({ ...top, orientation: "horizontal" })).toBe(
      false,
    );
  });
});

describe("ADR-352 산점도 날짜 묶음 — 선택", () => {
  const selecting: Partial<ChartProps> = { ...SPOT, selectionMode: "single" };

  it("여러 행의 날짜는 대상이 아니라 안의 점을 고른다", () => {
    const [first, second] = targetsOf(scene(selecting));
    expect(first!.selectKey).toBeUndefined();
    // (행 key 의 기본 열에 `value` 가 있다 — `chartRowKeys`.)
    expect(first!.parts?.map((part) => part.selectKey)).toEqual(["190", "120"]);
    expect(first!.parts?.map((part) => ({ x: part.x, y: part.y }))).toEqual(
      first!.points!.map((point) => ({ x: point.x, y: point.y })),
    );
    expect(first!.parts?.every((part) => part.r === 4)).toBe(true);
    // 부분은 제 툴팁 줄의 자리를 싣는다 (낭독 이름이 key 가 아니라 줄로 읽는다 — key 는 행이다).
    expect(first!.parts?.map((part) => part.entry)).toEqual([0, 1]);
    expect(
      first!.parts?.map((part) => first!.entries[part.entry!]!.label),
    ).toEqual(["Organic", "Referral"]);
    // 행이 하나뿐인 날짜는 대상의 key 가 그 행이다.
    expect(second!.selectKey).toBe("210");
  });

  it("선택 밖 점의 활성점은 neutral 이다 — 그린 점과 같은 칠 (점 단위)", () => {
    const drawn = computeChartScene(
      { ...CHART_DEFAULT_PROPS, ...selecting } as ChartProps,
      ROWS,
      SIZE,
      CHART_DEFAULT_METRICS,
      { selectedKeys: ["210"] },
    );
    const [first, second] = targetsOf(drawn);
    // 8월 3일의 두 점은 고르지 않았다 — neutral (−1). 8월 10일의 점 (고른 것) 은 계열색.
    expect(first!.points!.map((point) => point.series)).toEqual([-1, -1]);
    expect(second!.points!.map((point) => point.series)).toEqual([0]);
  });
});

describe("ADR-352 산점도 — 크기 점 (`sizeField`)", () => {
  const SIZED_ROWS: ChartRow[] = [
    { date: "2026-08-03", value: 190, series: "Organic", users: 10 },
    { date: "2026-08-10", value: 210, series: "Organic", users: 50 },
    { date: "2026-08-17", value: 180, series: "Organic", users: 100 },
  ];
  const sized: Partial<ChartProps> = { ...SPOT, sizeField: "users" };

  it("가리킨 점이 그린 반지름을 싣고, 표식은 그 원을 키운 것이다 (기본 점 · 고리가 아니다)", () => {
    const drawn = scene(sized, SIZED_ROWS);
    const radii = targetsOf(drawn).map((t) => t.points![0]!.r!);
    expect(radii[0]!).toBeLessThan(radii[1]!);
    expect(radii[1]!).toBeLessThan(radii[2]!);
    expect(radii[2]!).toBeGreaterThan(CHART_DEFAULT_METRICS.pointRadius * 2);
    const point = targetsOf(drawn)[2]!.points![0]!;
    const metrics = { ...CHART_DEFAULT_METRICS, pointRing: 2 };
    expect(activeDotGlyphPath(point, metrics, 1.35)).toBe(
      buildDotMarks([point], 0, point.r! * 1.35, 1)!.d,
    );
    // 크기 필드가 없으면 반지름을 싣지 않는다 (기본 점 + 고리의 표식).
    expect(targetsOf(scene(SPOT))[0]!.points![0]!.r).toBeUndefined();
  });

  it("크기 점도 흐릴 표식으로 표시된다 — 기본 점을 대신한 뒤에도", () => {
    const drawn = scene(sized, SIZED_ROWS);
    expect(drawn.hoverDim?.map((dim) => dim.kind)).toEqual(["point"]);
    const mark = drawn.marks[drawn.hoverDim![0]!.mark]!;
    expect(mark.kind).toBe("path");
    // 점 대상 (숫자 x) 도 같다.
    const numeric = scene(
      { ...sized, dimension: "x", dimensionScale: undefined },
      SIZED_ROWS.map((row, i) => ({ ...row, x: i + 1 })),
    );
    expect(numeric.hoverDim?.map((dim) => dim.kind)).toEqual(["point"]);
    expect(numeric.targets!.every((t) => t.points?.[0]?.r !== undefined)).toBe(
      true,
    );
  });

  it("누르기 둘레 = 그린 반지름 (부분의 `r`)", () => {
    const drawn = scene({ ...sized, selectionMode: "single", idKey: "users" }, [
      ...SIZED_ROWS,
      { date: "2026-08-17", value: 90, series: "Referral", users: 25 },
    ]);
    const last = targetsOf(drawn)[2]!;
    expect(last.parts!.map((part) => part.r)).toEqual(
      last.points!.map((point) => point.r),
    );
  });
});

describe("ADR-352 날짜 배지 글자 — 관측 단위", () => {
  const at = (...parts: number[]) =>
    Date.UTC(...(parts as [number, number, number]));

  it("관측 시각들이 갈리는 가장 작은 단위까지 적는다", () => {
    expect(timePointFormat([AUG_3, AUG_3 + 7 * DAY])).toBe("%b %-d");
    expect(timePointFormat([at(2026, 7, 1), at(2026, 8, 1)])).toBe("%b %Y");
    expect(timePointFormat([at(2025, 0, 1), at(2026, 0, 1)])).toBe("%Y");
    // 시각 단위 — 관측이 하루 안이면 시각만.
    expect(timePointFormat([AUG_3, AUG_3 + 3_600_000])).toBe("%-I %p");
    expect(timePointFormat([AUG_3, AUG_3 + 60_000])).toBe("%-I:%M %p");
    expect(timePointFormat([AUG_3, AUG_3 + 1000])).toBe("%-I:%M:%S %p");
    expect(timePointFormat([AUG_3, AUG_3 + 1])).toBe("%-I:%M:%S.%L %p");
  });

  it("시각 단위 관측이 여러 날 · 여러 해에 걸치면 날짜 · 해를 앞에 붙인다", () => {
    expect(timePointFormat([AUG_3, AUG_3 + DAY + 3_600_000])).toBe(
      "%b %-d %-I %p",
    );
    expect(timePointFormat([AUG_3, AUG_3 + DAY + 1000])).toBe(
      "%b %-d %-I:%M:%S %p",
    );
    expect(timePointFormat([at(2025, 11, 31), at(2026, 0, 1) + 60_000])).toBe(
      "%b %-d %Y %-I:%M %p",
    );
  });

  it("일 단위 관측이 여러 해에 걸치면 해를 붙인다", () => {
    expect(timePointFormat([at(2025, 11, 29), at(2026, 0, 5)])).toBe(
      "%b %-d %Y",
    );
  });

  it("시간축 선 차트의 범주 대상도 같은 글자를 싣는다 — 가리킴 강조일 때만", () => {
    const line: Partial<ChartProps> = { ...SPOT, chartType: "line" };
    expect(targetsOf(scene(line)).map((t) => t.axisLabel)).toEqual([
      "Aug 3",
      "Aug 10",
      "Aug 17",
    ]);
    expect(
      targetsOf(scene({ ...line, hoverStyle: undefined })).every(
        (t) => t.axisLabel === undefined,
      ),
    ).toBe(true);
  });

  it("작성한 눈금 서식이 있으면 그 서식 그대로", () => {
    const targets = targetsOf(
      scene({ ...SPOT, dimensionLabelFormat: "%m/%d" }),
    );
    expect(targets.map((t) => t.axisLabel)).toEqual([
      "08/03",
      "08/10",
      "08/17",
    ]);
  });
});

describe("ADR-352 가리킨 산점도 점의 표식", () => {
  // (고리는 rule `chart.pointRing` 이 준다 — 기본 metrics 에는 고리가 없다.)
  const metrics = { ...CHART_DEFAULT_METRICS, pointRing: 2 };
  const point = { x: 100, y: 60 };

  it("고리가 없는 metrics 면 점만 키운다", () => {
    expect(chartDotRing(CHART_DEFAULT_METRICS)).toBeUndefined();
    expect(activeDotGlyphPath(point, CHART_DEFAULT_METRICS, 2)).toBe(
      buildDotMarks([point], 0, CHART_DEFAULT_METRICS.pointRadius * 2, 1)!.d,
    );
  });

  it("배율 1 = 그린 표식 (점 + 고리) 그대로", () => {
    expect(activeDotGlyphPath(point, metrics, 1)).toBe(
      buildDotMarks([point], 0, metrics.pointRadius, 1, chartDotRing(metrics))!
        .d,
    );
  });

  it("배율만큼 점 · 고리 반지름 · 고리 두께가 같이 커진다", () => {
    const scale = metrics.spotlight.pointScale;
    const ring = chartDotRing(metrics)!;
    expect(scale).toBeGreaterThan(1);
    expect(activeDotGlyphPath(point, metrics, scale)).toBe(
      buildDotMarks([point], 0, metrics.pointRadius * scale, 1, {
        radius: ring.radius * scale,
        width: ring.width * scale,
      })!.d,
    );
  });
});

// 사용자 요청 2026-12-25 「새 Scatter 의 예시 데이터를 날짜로 바꿔줘」 — 놓자마자 날짜 묶음이 보인다.
describe("ADR-352 새 Scatter 의 표본 — 날짜", () => {
  const { data, ...initial } = createChartInitialProps("scatter");

  it("시간 스케일로 시작하고 행의 X 는 날짜다 — 두 계열이 같은 날짜를 갖는다", () => {
    expect(initial.dimensionScale).toBe("time");
    const dates = (series: string) =>
      data.filter((row) => row.series === series).map((row) => row.category);
    for (const date of dates("A"))
      expect(String(date)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(dates("B")).toEqual(dates("A"));
  });

  it("놓은 그대로 그리면 진단 없이 날짜마다 두 계열이 한 대상이다", () => {
    const scene = computeChartScene(initial as ChartProps, data, SIZE);
    expect(scene.diagnostics ?? []).toEqual([]);
    const targets = scene.targets ?? [];
    expect(targets.length).toBe(new Set(data.map((row) => row.category)).size);
    for (const target of targets) {
      expect(target.entries).toHaveLength(2);
      expect(target.axisLabel).toMatch(/^[A-Z][a-z]{2} \d{1,2}$/);
    }
  });
});

// 새 Scatter 가 시간 스케일로 시작하므로, 데이터를 연결 · 해제하면 X 의 스케일이 원천의 열을 따른다 — 숫자만 있는
//   원천이 「No data」 가 되지 않는다.
describe("ADR-352 산점도 — 원천을 바꾸면 X 스케일이 열을 따른다", () => {
  const scatter = { chartType: "scatter", dimensionScale: "time" } as const;
  const number = (key: string) => ({ key, type: "number" as const });
  const date = (key: string) => ({ key, type: "date" as const });

  it("날짜 열이 없는 원천 — 숫자 스케일로 바꾸고 X · Y 를 숫자 열로 잡는다", () => {
    const patch = reconcileChartRoles({
      props: scatter,
      columns: [number("price"), number("stock")],
    });
    expect(patch.dimensionScale).toBe("category");
    expect(patch.dimension).toBe("price");
    expect(patch.metric).toBe("stock");
  });

  // 사용자 결정 2026-12-25 「권장안 대로」 — 산점도는 두 수치의 관계다: 숫자 열이 둘 이상이면 날짜 열이 있어도 숫자,
  //   지금 스케일 (새 차트의 시간 · 앞 원천이 정한 숫자) 과 무관하다.
  it("숫자 열이 둘 이상이면 날짜 열이 있어도 숫자 스케일 — 지금 스케일과 무관하게 같다", () => {
    const columns = [number("sales"), date("day"), number("visits")];
    for (const props of [scatter, { chartType: "scatter" } as const]) {
      const patch = reconcileChartRoles({ props, columns });
      expect(patch.dimensionScale ?? "category").toBe("category");
      expect(patch.dimension).toBe("sales");
      expect(patch.metric).toBe("visits");
    }
  });

  it("행 식별 열 (`id` · 컬렉션의 키 필드) 은 숫자 열로 세지 않고 자동으로 고르지 않는다", () => {
    const measures = reconcileChartRoles({
      props: scatter,
      columns: [number("id"), number("price"), number("stock"), date("day")],
    });
    expect(measures.dimension).toBe("price");
    expect(measures.metric).toBe("stock");
    // 식별 열을 빼면 숫자가 하나 — 날짜가 X 다.
    const dated = reconcileChartRoles({
      props: { chartType: "scatter" },
      columns: [
        number("id"),
        { key: "partNo", type: "number" as const, auto: "avoid" as const },
        date("day"),
        number("hours"),
      ],
    });
    expect(dated.dimensionScale).toBe("time");
    expect(dated.dimension).toBe("day");
    expect(dated.metric).toBe("hours");
  });

  // (ADR-355 결정 12 · 사용자 결정 9 — 다른 숫자 열이 없어도 고르지 않는다: 「역할이 비었음」 이 번호를 그린 것보다 낫다.)
  it("막대도 식별 열을 값으로 고르지 않는다 — 다른 숫자 열이 없어도", () => {
    const columns = [
      number("id"),
      { key: "name", type: "string" as const },
      number("price"),
    ];
    expect(
      reconcileChartRoles({ props: { chartType: "bar" }, columns }).metric,
    ).toBe("price");
    expect(
      reconcileChartRoles({
        props: { chartType: "bar" },
        columns: columns.slice(0, 2),
      }).metric,
    ).toBeUndefined();
  });

  it("X 로 읽히는 열이 숫자면 숫자 스케일, 날짜면 시간 스케일 (해제해 표본으로 돌아갈 때 포함)", () => {
    const numeric = reconcileChartRoles({
      props: scatter,
      columns: [number("category"), number("value"), date("day")],
    });
    expect(numeric.dimensionScale).toBe("category");
    const dated = reconcileChartRoles({
      props: { chartType: "scatter" },
      columns: [date("category"), number("value")],
      sample: {},
    });
    expect(dated.dimensionScale).toBe("time");
  });

  // 독립 확인 (2026-12-25) — 숫자 표에 연결한 채로 날짜 표로 바꾸면 숫자 스케일에 남아 차트가 비었다.
  it("읽히던 X 열이 새 원천에 없고 숫자 열이 하나뿐이면 날짜 열이 X 다 — 지금 숫자 스케일이어도", () => {
    const patch = reconcileChartRoles({
      props: {
        chartType: "scatter",
        dimension: "flightHours",
        metric: "wear",
      },
      columns: [date("day"), number("hours")],
    });
    expect(patch.dimensionScale).toBe("time");
    expect(patch.dimension).toBe("day");
    expect(patch.metric).toBe("hours");
  });

  it("산점도가 아니면 스케일을 건드리지 않는다", () => {
    const patch = reconcileChartRoles({
      props: { chartType: "line", dimensionScale: "time" },
      columns: [{ key: "name", type: "string" }, number("price")],
    });
    expect("dimensionScale" in patch).toBe(false);
  });
});

// 판독 (2026-12-25) — 새 Scatter 의 시간 스케일이 종류를 바꿔도 남아 Bar · Pie · Radar 가 비었다.
describe("ADR-352 산점도 — 종류를 바꿀 때의 X 스케일", () => {
  const { data, ...initial } = createChartInitialProps("scatter");
  const props = initial as unknown as Record<string, unknown>;

  it("새 Scatter 를 시간 스케일을 못 읽는 종류로 바꾸면 지운다 — 그 종류가 그려진다", () => {
    for (const chartType of ["bar", "pie", "radar", "radial", "waffle"]) {
      const patch = chartTypeScalePatch(props, chartType, data);
      // (적은 값이다 — 지우면 instance 가 원본의 `time` 을 물려받는다.)
      expect(patch.dimensionScale).toBe("category");
    }
    for (const chartType of ["line", "area"])
      expect(chartTypeScalePatch(props, chartType, data)).toEqual({});
    const bar = computeChartScene(
      {
        ...initial,
        ...{ dimensionScale: undefined },
        chartType: "bar",
      } as never,
      data,
      SIZE,
    );
    expect(bar.empty).toBe(false);
  });

  it("Scatter 로 돌아오면 X 가 날짜일 때만 시간 스케일을 다시 세운다", () => {
    expect(chartTypeScalePatch({ chartType: "bar" }, "scatter", data)).toEqual({
      dimensionScale: "time",
    });
    expect(
      chartTypeScalePatch({ chartType: "bar" }, "scatter", [
        { category: "Mon", value: 1 },
      ]),
    ).toEqual({});
  });
});

// 판독 (2026-12-25) — `size` 열은 크기 역할이 가져가므로 X · Y 후보로 세지 않는다.
describe("ADR-352 산점도 — 크기 열 · 식별 열이 섞인 원천", () => {
  const number = (key: string) => ({ key, type: "number" as const });
  const props = { chartType: "scatter", dimensionScale: "time" } as const;

  it("id · size · price — price 가 X 이고 Y 는 빈다 (ADR-355 — 식별 열은 어느 축도 되지 않는다)", () => {
    const patch = reconcileChartRoles({
      props,
      columns: [number("id"), number("size"), number("price")],
    });
    expect(patch.dimension).toBe("price");
    expect(patch.metric).toBeUndefined();
  });

  it("날짜 열이 있으면 X = 날짜, Y = price", () => {
    const patch = reconcileChartRoles({
      props,
      columns: [
        number("id"),
        number("size"),
        number("price"),
        { key: "day", type: "date" as const },
      ],
    });
    expect(patch.dimension).toBe("day");
    expect(patch.metric).toBe("price");
  });
});
