/**
 * ADR-352 Phase 1-C — 가리킴 강조 (`hoverStyle: spotlight`) 가 scene 에 싣는 것.
 *
 * 가리킴은 DOM 만 그린다 (Canvas 에는 hover 가 없다). scene 은 DOM 이 읽을 자리만 싣는다 — 선 · 면의 계열 선
 * (`hoverLines`: 가리킨 구간을 다시 긋는 path) 과 막대의 값 끝 점 (`ChartTarget.points`). 표식 (`marks`) 은 그대로다.
 * 키가 없는 scene 에는 아무것도 더해지지 않는다 (기존 문서의 scene 불변).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { loadChartFamily } from "../families/registry";
import { createChartInitialProps } from "../authoring";
import { chartTypesReading } from "../chartKinds";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import {
  CHART_ALWAYS_EMPHASIS,
  CHART_CELL_GROW_TYPES,
  CHART_EMPHASIS,
  CHART_GROUP_FOCUS_TYPES,
  CHART_HOVER_STYLE_TYPES,
  CHART_PILL_FAMILY,
  CHART_TOOLTIP_PLACEMENT_TYPES,
  chartSpotlightOn,
  chartTooltipOnTop,
} from "../hoverKinds";
import { chartPillCenter, chartSpotlightClip } from "../hoverGeometry";
import {
  CHART_PILL_LENGTH_SPREAD,
  chartPillColumns,
  chartPillRows,
} from "../pillColumns";
import { resolveChartMetrics } from "../metrics";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  PathMark,
  RectMark,
} from "../types";

const SIZE = { width: 320, height: 200 };
const ROWS: ChartRow[] = [
  { category: "A", value: 10, series: "u" },
  { category: "B", value: 30, series: "u" },
  { category: "C", value: 20, series: "u" },
  { category: "A", value: 5, series: "v" },
  { category: "B", value: 15, series: "v" },
  { category: "C", value: 25, series: "v" },
];
const scene = (
  props: Partial<ChartProps>,
  rows: ChartRow[] = ROWS,
): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, color: "series", showTooltip: true, ...props },
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const paths = (drawn: ChartScene) =>
  drawn.marks.filter((mark): mark is PathMark => mark.kind === "path");
const bars = (drawn: ChartScene) =>
  drawn.marks.filter((mark): mark is RectMark => mark.kind === "rect");

// (주석의 그림은 주석을 단 차트만 받는 묶음이다.)
beforeAll(async () => {
  await loadChartFamily("look");
});

describe("ADR-352 가리킴 강조 — scene", () => {
  it("line: 계열마다 선 path 하나를 싣는다 — 그린 선과 같은 path · 굵기", () => {
    const lit = scene({ chartType: "line", hoverStyle: "spotlight" });
    const lines = paths(lit).filter((mark) => mark.strokeSeries !== undefined);
    expect(lit.hoverLines).toHaveLength(2);
    lit.hoverLines!.forEach((line, si) => {
      expect(line.mark.d).toBe(lines[si]!.d);
      expect(line.si).toBe(si);
      expect(line.mark.strokeSeries).toBe(lines[si]!.strokeSeries);
      expect(line.mark.strokeWidth).toBe(lines[si]!.strokeWidth);
    });
  });

  it("끝 흐림을 켠 선도 다시 긋는 선에는 흐림이 없다 — 가리킨 구간은 양끝에서도 선명하다", () => {
    const lit = scene({
      chartType: "line",
      hoverStyle: "spotlight",
      edgeFade: "both",
    });
    expect(paths(lit).some((mark) => mark.fade)).toBe(true);
    expect(lit.hoverLines!.every((line) => line.mark.fade === undefined)).toBe(
      true,
    );
  });

  it("area: 채움이 아니라 위 경계선을 싣는다", () => {
    const lit = scene({ chartType: "area", hoverStyle: "spotlight" });
    const areas = paths(lit).filter((mark) => mark.strokeD !== undefined);
    expect(lit.hoverLines).toHaveLength(2);
    lit.hoverLines!.forEach((line, si) => {
      expect(line.mark.d).toBe(areas[si]!.strokeD);
      expect(line.mark.d).not.toBe(areas[si]!.d);
      expect(line.mark.fillSeries).toBeUndefined();
      expect(line.mark.fillGradient).toBeUndefined();
    });
  });

  it("나눠 칠한 선은 조각을 그대로 싣는다 — 예측 구간은 파선, 기준값 아래는 neutral (다시 그어도 뜻이 남는다)", () => {
    const forecast = scene({
      chartType: "line",
      hoverStyle: "spotlight",
      annotations: [{ type: "forecast", x: "B" }],
    });
    const dashed = forecast.hoverLines!.filter((line) => line.mark.dash);
    expect(dashed.length).toBeGreaterThan(0);
    expect(dashed.every((line) => line.mark.clip !== undefined)).toBe(true);
    // (계열마다 앞 · 뒤 두 조각 — 계열 자리는 조각이 나온 계열이다.)
    expect(forecast.hoverLines!.map((line) => line.si)).toEqual([0, 0, 1, 1]);
    const signed = scene(
      { chartType: "line", hoverStyle: "spotlight", signColors: true },
      [
        { category: "A", value: 10, series: "u" },
        { category: "B", value: -6, series: "u" },
        { category: "C", value: 4, series: "u" },
      ],
    );
    expect(
      signed.hoverLines!.map(
        (line) => line.mark.strokePaint ?? line.mark.strokeSeries,
      ),
    ).toEqual([0, "neutral"]);
  });

  it("흐릴 표식은 scene 이 자리로 싣는다 — 선 · 면 · 나눠 칠한 조각 · 막대와 그 값 끝 선", () => {
    const kinds = (drawn: ChartScene) =>
      drawn.hoverDim!.map((dim) => [drawn.marks[dim.mark]!.kind, dim.kind]);
    const line = scene({ chartType: "line", hoverStyle: "spotlight" });
    expect(kinds(line)).toEqual([
      ["path", "line"],
      ["path", "line"],
    ]);
    // 면 + 손익 색: 채움 두 조각 · 윤곽 두 조각이 모두 「면」 이다 (윤곽만 선으로 읽히면 host 사이에 흐림이 갈린다).
    const area = scene(
      { chartType: "area", hoverStyle: "spotlight", signColors: true },
      [
        { category: "A", value: 10, series: "u" },
        { category: "B", value: -6, series: "u" },
        { category: "C", value: 4, series: "u" },
      ],
    );
    expect(area.hoverDim).toHaveLength(4);
    expect(area.hoverDim!.every((dim) => dim.kind === "area")).toBe(true);
    // 누적 막대: 값 끝 선 (기본 켬) 이 막대와 같은 범주로 실린다.
    const stacked = scene({
      chartType: "bar",
      hoverStyle: "spotlight",
      stackType: "stacked",
    });
    const rects = stacked.hoverDim!.filter(
      (dim) => stacked.marks[dim.mark]!.kind === "rect",
    );
    const ranges = stacked.hoverDim!.filter(
      (dim) => stacked.marks[dim.mark]!.kind === "path",
    );
    expect(rects.map((dim) => dim.ci)).toEqual([0, 1, 2, 0, 1, 2].sort());
    expect(ranges.length).toBe(rects.length);
    expect(ranges.map((dim) => dim.ci).sort()).toEqual(
      rects.map((dim) => dim.ci).sort(),
    );
    expect(stacked.hoverDim!.every((dim) => dim.kind === "bar")).toBe(true);
  });

  it("bar: 범주 대상이 막대마다 값 끝 (바닥선에서 먼 변의 가운데) 을 싣는다 — 세로 · 가로 · 음수", () => {
    const lit = scene({ chartType: "bar", hoverStyle: "spotlight" });
    const first = lit.targets!.find((t) => t.id === "band-0")!;
    const mine = bars(lit).slice(0, 2);
    expect(first.points).toHaveLength(2);
    first.points!.forEach((point, si) => {
      expect(point.x).toBeCloseTo(mine[si]!.x + mine[si]!.w / 2, 5);
      expect(point.y).toBeCloseTo(mine[si]!.y, 5);
      expect(point.si).toBe(si);
    });
    const flat = scene({
      chartType: "bar",
      hoverStyle: "spotlight",
      orientation: "horizontal",
    });
    const flatBar = bars(flat)[0]!;
    const flatPoint = flat.targets!.find((t) => t.id === "band-0")!.points![0]!;
    expect(flatPoint.x).toBeCloseTo(flatBar.x + flatBar.w, 5);
    expect(flatPoint.y).toBeCloseTo(flatBar.y + flatBar.h / 2, 5);
    const down = scene({ chartType: "bar", hoverStyle: "spotlight" }, [
      { category: "A", value: -8, series: "u" },
      { category: "B", value: 4, series: "u" },
    ]);
    const downBar = bars(down)[0]!;
    const downPoint = down.targets!.find((t) => t.id === "band-0")!.points![0]!;
    // 음수 막대의 값 끝은 아래 변이다.
    expect(downPoint.y).toBeCloseTo(downBar.y + downBar.h, 5);
  });

  it("bar: 점의 색 = 그린 막대의 색 — 범주색 · 강조 밖 neutral", () => {
    const single = ROWS.slice(0, 3);
    const colors = (drawn: ChartScene) =>
      [0, 1, 2].map(
        (ci) =>
          drawn.targets!.find((t) => t.id === `band-${ci}`)!.points![0]!.series,
      );
    const byCategory = scene(
      { chartType: "bar", hoverStyle: "spotlight", colorBy: "category" },
      single,
    );
    expect(colors(byCategory)).toEqual(
      bars(byCategory).map((bar) => bar.seriesIndex),
    );
    expect(new Set(colors(byCategory)).size).toBe(3);
    const lit = scene(
      { chartType: "bar", hoverStyle: "spotlight", highlight: ["B"] },
      single,
    );
    expect(colors(lit)).toEqual(bars(lit).map((bar) => bar.seriesIndex));
    expect(colors(lit)[0]).not.toBe(colors(lit)[1]);
  });

  it("키가 없거나 `default` 면 아무것도 싣지 않는다 — 표식은 켠 것과 같다", () => {
    for (const chartType of ["line", "area", "bar"] as const) {
      const plain = scene({ chartType });
      const off = scene({ chartType, hoverStyle: "default" });
      const lit = scene({ chartType, hoverStyle: "spotlight" });
      expect(plain.hoverLines).toBeUndefined();
      expect(off.hoverLines).toBeUndefined();
      expect(plain.hoverDim).toBeUndefined();
      expect(off.hoverDim).toBeUndefined();
      if (chartType === "bar")
        expect(plain.targets!.some((t) => t.points)).toBe(false);
      expect(lit.marks).toEqual(plain.marks);
      expect(lit.axes).toEqual(plain.axes);
    }
    // pie · 툴팁 자리는 scene 을 바꾸지 않는다 (DOM 의 표시 방식일 뿐이다).
    const pie = (props: Partial<ChartProps>) =>
      scene({ chartType: "pie", ...props }, ROWS.slice(0, 3));
    expect(pie({ hoverStyle: "spotlight" })).toEqual(pie({}));
    expect(scene({ chartType: "line", tooltipPlacement: "top" })).toEqual(
      scene({ chartType: "line" }),
    );
  });

  it("툴팁을 끈 차트는 강조를 싣지 않는다 — 선택만 켜 대상이 있어도 (흐림만 걸리는 것을 막는다)", () => {
    for (const chartType of ["line", "area", "bar"] as const) {
      const quiet = scene({
        chartType,
        hoverStyle: "spotlight",
        showTooltip: false,
        selectionMode: "single",
      });
      expect(quiet.targets!.length).toBeGreaterThan(0);
      expect(quiet.hoverLines).toBeUndefined();
      expect(quiet.hoverDim).toBeUndefined();
      if (chartType === "bar")
        expect(quiet.targets!.some((t) => t.points)).toBe(false);
    }
  });
});

describe("ADR-352 가리킴 강조 — 읽는 종류 · 구간", () => {
  it("읽는 종류는 한 목록이다 — 옵션 목록 (패널 칸) 과 판정 함수가 같은 종류를 본다", () => {
    expect([...chartTypesReading("hoverStyle")].sort()).toEqual(
      // (ADR-352 Phase 2 — 무리만 남기는 종류 · 칸이 커지는 종류가 더해졌다.)
      [
        ...CHART_HOVER_STYLE_TYPES,
        ...CHART_GROUP_FOCUS_TYPES,
        ...CHART_CELL_GROW_TYPES,
        // 나머지 종류의 강조 표 — 늘 강조하는 종류는 고를 것이 없다.
        ...Object.keys(CHART_EMPHASIS).filter(
          (type) => !CHART_ALWAYS_EMPHASIS.has(type as never),
        ),
      ]
        .filter((type, i, all) => all.indexOf(type) === i)
        .sort(),
    );
    expect([...chartTypesReading("tooltipPlacement")].sort()).toEqual(
      [...CHART_TOOLTIP_PLACEMENT_TYPES, ...CHART_PILL_FAMILY].sort(),
    );
  });

  it("종류를 바꿔 남은 키는 대상이 아닌 종류에 적용되지 않는다", () => {
    const left = {
      ...CHART_DEFAULT_PROPS,
      showTooltip: true,
      hoverStyle: "spotlight",
      tooltipPlacement: "top",
    } as const;
    for (const chartType of ["radial", "radar"] as const) {
      expect(chartSpotlightOn({ ...left, chartType })).toBe(false);
      expect(chartTooltipOnTop({ ...left, chartType })).toBe(false);
    }
    expect(chartSpotlightOn({ ...left, chartType: "pie" })).toBe(true);
    expect(chartTooltipOnTop({ ...left, chartType: "pie" })).toBe(false);
    expect(chartTooltipOnTop({ ...left, chartType: "bar" })).toBe(true);
    expect(
      chartTooltipOnTop({
        ...left,
        chartType: "bar",
        orientation: "horizontal",
      }),
    ).toBe(false);
    expect(
      chartSpotlightOn({ ...left, chartType: "line", showTooltip: false }),
    ).toBe(false);
    // scene 도 같은 판정이다 — 산점도에 남은 키는 아무것도 싣지 않는다.
    const scatter = scene({ chartType: "scatter", hoverStyle: "spotlight" });
    expect(scatter.hoverLines).toBeUndefined();
    expect(scatter.hoverDim).toBeUndefined();
  });

  it("다시 긋는 구간 = 앞 · 뒤 관측 사이 — 빈 범주를 건너뛰고, 끝은 한쪽만, 관측 하나면 없다", () => {
    const size = { width: 300, height: 200 };
    const at = (ci: number, x: number) => ({ id: `band-${ci}`, x, y: 50 });
    const all = [at(0, 10), at(1, 110), at(2, 210)];
    expect(chartSpotlightClip(all, 1, false, size)).toEqual({
      x: 10,
      y: 0,
      w: 200,
      h: 200,
    });
    expect(chartSpotlightClip(all, 0, false, size)).toMatchObject({
      x: 10,
      w: 100,
    });
    // 가운데 범주가 비어 대상이 없다 (`connectNulls` 로 이어진 선) — 옆 index 가 아니라 가장 가까운 관측까지.
    const gap = [at(0, 10), at(2, 210)];
    expect(chartSpotlightClip(gap, 2, false, size)).toMatchObject({
      x: 10,
      w: 200,
    });
    expect(chartSpotlightClip([at(0, 10)], 0, false, size)).toBeNull();
    expect(chartSpotlightClip(all, 5, false, size)).toBeNull();
    // 가로 방향은 진행축이 세로다.
    const flat = [
      { id: "band-0", x: 5, y: 20 },
      { id: "band-1", x: 5, y: 120 },
    ];
    expect(chartSpotlightClip(flat, 0, true, size)).toEqual({
      x: 0,
      y: 20,
      w: 300,
      h: 100,
    });
  });

  it("scene: 빈 범주가 낀 선은 그 범주의 대상을 내지 않는다 — 구간 계산의 전제", () => {
    const holed = scene(
      { chartType: "line", hoverStyle: "spotlight", connectNulls: true },
      [
        { category: "A", value: 10, series: "u" },
        { category: "B", value: null, series: "u" },
        { category: "C", value: 20, series: "u" },
      ] as ChartRow[],
    );
    const ids = holed.targets!.map((t) => t.id);
    expect(ids).toEqual(["band-0", "band-2"]);
    expect(chartSpotlightClip(holed.targets!, 2, false, SIZE)).not.toBeNull();
  });
});

describe("ADR-352 가리킴 강조 — rule 수치 · 새 차트", () => {
  it("rule 이 준 값만 덮고 나머지는 기본값이다", () => {
    const channel = { series: [], axis: "", grid: "" };
    const spot = resolveChartMetrics({
      ...channel,
      spotlight: { line: 0.5 },
    }).spotlight;
    expect(spot.line).toBe(0.5);
    expect(spot.area).toBe(CHART_DEFAULT_METRICS.spotlight.area);
    expect(resolveChartMetrics(channel).spotlight).toEqual(
      CHART_DEFAULT_METRICS.spotlight,
    );
  });

  it("새 line · area · bar · scatter 는 강조 + 위쪽 고정 툴팁, 새 pie 는 강조로 시작한다 — 읽지 않는 종류는 그대로", () => {
    for (const [type, palette] of [
      ["line", "chart-line"],
      ["area", "chart-area"],
      ["bar", "chart-bar"],
      ["scatter", "chart-scatter"],
    ] as const) {
      const initial = createChartInitialProps(type, palette);
      expect(initial.hoverStyle).toBe("spotlight");
      expect(initial.tooltipPlacement).toBe("top");
    }
    const pie = createChartInitialProps("pie", "chart-pie");
    expect(pie.hoverStyle).toBe("spotlight");
    expect(pie.tooltipPlacement).toBeUndefined();
    // 강조를 읽지 않는 종류는 칸 자체가 없다.
    const gauge = createChartInitialProps("gauge", "chart-gauge");
    expect(gauge.hoverStyle).toBeUndefined();
  });
});

// 사용자 결정 2026-12-25 「오버시 하단의 axis — shadcn 과 같게」: 배지는 가린 눈금 글자의 자리에 서고 (가운데가 같다),
//   이름의 조각마다 한 칸씩 세로로 굴러 바뀐다 (참조 `bkm-hov-pill-col` · `-stack` · `-row`).
describe("ADR-352 범주 배지 — 글자 칸 · 세로 자리", () => {
  it("이름을 공백으로 나눈 조각마다 한 칸 — 칸에는 그 자리의 값이 처음 나온 순서로 한 번씩", () => {
    const columns = chartPillColumns(
      ["Oct 30", "Oct 31", "Nov 1", "Nov 30"],
      60,
    )!;
    expect(columns).toEqual([
      ["Oct", "Nov"],
      ["30", "31", "1"],
    ]);
    expect(chartPillRows(columns, "Nov 30")).toEqual([1, 0]);
    expect(chartPillRows(columns, "Oct 31")).toEqual([0, 1]);
  });

  // 판독 M1 (2026-12-25) — 칸 구조는 날짜처럼 모양이 같은 이름에서만 성립한다. 칸의 폭은 그 칸의 가장 넓은 값이라,
  //   조각 수나 길이가 크게 다른 이름을 칸에 넣으면 짧은 이름 둘레가 넓게 비고 가리킨 자리에서 벗어난다
  //   (「Korea」 가 「United Arab Emirates」 폭의 배지 왼쪽 칸에 선다). 그런 이름은 굴리지 않고 글자만 낸다.
  it("모양이 같은 이름만 굴린다 — 조각 수가 다르거나 한 칸의 글자 수가 크게 다르면 칸을 만들지 않는다", () => {
    expect(chartPillColumns(["Jan", "Feb 2"], 60)).toBeNull();
    expect(
      chartPillColumns(["Korea", "Japan", "United Arab Emirates"], 60),
    ).toBeNull();
    expect(
      chartPillColumns(["1 Squadron", "International Team"], 60),
    ).toBeNull();
    expect(chartPillColumns(["A", "Internationalization"], 60)).toBeNull();
    // 한 단어 · 날짜 · 번호 — 칸마다 글자 수 차가 `CHART_PILL_LENGTH_SPREAD` 안이다.
    expect(CHART_PILL_LENGTH_SPREAD).toBe(2);
    expect(chartPillColumns(["Jan", "Feb", "Jan"], 60)).toEqual([
      ["Jan", "Feb"],
    ]);
    expect(chartPillColumns(["Mon", "Tue", "Wed", "Thu"], 60)).toHaveLength(1);
    expect(chartPillColumns(["Oct 2", "Oct 31", "Nov 1"], 60)).toEqual([
      ["Oct", "Nov"],
      ["2", "31", "1"],
    ]);
    expect(chartPillColumns(["D1", "D12", "D100"], 60)).toHaveLength(1);
    expect(chartPillColumns(["D1", "D1000"], 60)).toBeNull();
  });

  it("한 칸의 값이 상한을 넘거나 이름이 없으면 칸을 만들지 않는다 — 글자만 낸다", () => {
    const many = Array.from({ length: 61 }, (_, i) => `Item ${i}`);
    expect(chartPillColumns(many, 60)).toBeNull();
    expect(chartPillColumns(many.slice(0, 60), 60)).not.toBeNull();
    expect(chartPillColumns([], 60)).toBeNull();
  });

  it("세로 자리 = 가로 범주 축 눈금 글자 첫 줄의 가운데 — 글자를 끄거나 돌려 놓으면 null", () => {
    const fontSize = CHART_DEFAULT_METRICS.fontSize;
    const lit = scene({ chartType: "line", hoverStyle: "spotlight" });
    const ticks = lit.axes.find((axis) => axis.axis === "x")!.ticks;
    expect(ticks.length).toBeGreaterThan(0);
    expect(chartPillCenter(lit.axes, fontSize)).toBeCloseTo(
      ticks[0]!.y + fontSize / 2,
      5,
    );
    expect(
      chartPillCenter(
        scene({ chartType: "line", tickLabels: false }).axes,
        fontSize,
      ),
    ).toBeNull();
    const turned = scene({ chartType: "line", tickRotation: "45" });
    expect(
      turned.axes.find((axis) => axis.axis === "x")!.ticks[0]!.angle,
    ).toBeTruthy();
    expect(chartPillCenter(turned.axes, fontSize)).toBeNull();
  });
});
