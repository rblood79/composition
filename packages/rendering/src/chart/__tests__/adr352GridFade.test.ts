/**
 * ADR-352 Phase 1-C — 격자 끝 흐림 (`gridFade`).
 *
 * 가로로 그은 격자선의 좌우 끝이 투명으로 풀린다 (참조 `.ts-chart__grid` 의 mask: 0 / 10 / 90 / 100 % — 세로 격자선은
 * 그대로). scene 은 그 선에 `fade` (그림 영역 좌우 두 점 + stop) 를 싣고 Canvas 는 선 shader 에 곱하며 DOM 은 같은
 * stop 의 선 gradient 로 긋는다 — 그래서 값은 여기 (scene) 에서 고정한다. 미지정은 지금 그림이다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createChartInitialProps } from "../authoring";
import { chartTypesReading } from "../chartKinds";
import { CHART_GRID_FADE_FAMILY } from "../gridFadeKinds";
import { getChartFamily, loadChartFamily } from "../families/registry";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { SKIA_PRIMITIVES } from "../../renderers/skiaPrimitives";
import type { LineShape } from "../../types/shape.types";
import { chartFamilyOf } from "../types";
import type { ChartProps, ChartRow, ChartScene, LineMark } from "../types";

const SIZE = { width: 480, height: 280 };
const ROWS: ChartRow[] = ["A", "B", "C", "D", "E", "F"].flatMap(
  (category, i) => [
    { category, value: 10 + i * 4, series: "u" },
    { category, value: 30 - i * 3, series: "v" },
  ],
);
/** 산점도는 x 가 숫자다 — 같은 값에 범주만 1 ~ 6 으로. */
const XY_ROWS: ChartRow[] = ROWS.map((row) => ({
  ...row,
  category: "ABCDEF".indexOf(String(row.category)) + 1,
}));
const SPAN = CHART_DEFAULT_METRICS.gridFade;

const scene = (props: Partial<ChartProps>): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      color: "series",
      gridLine: "dashed",
      ...props,
    },
    props.chartType === "scatter" ? XY_ROWS : ROWS,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const gridLines = (drawn: ChartScene): LineMark[] =>
  drawn.axes.flatMap((axis) =>
    axis.grid.filter((mark): mark is LineMark => mark.kind === "line"),
  );
const flat = (line: LineMark) => line.y1 === line.y2;

describe("ADR-352 격자 끝 흐림 — scene", () => {
  it("켜면 가로 격자선마다 그림 영역 좌우 두 끝의 fade 를 싣는다 — 세로 격자선 · 축선 · 눈금 표시는 그대로다", () => {
    const lit = scene({ chartType: "line", gridFade: true });
    const lines = gridLines(lit);
    const rows = lines.filter(flat);
    const columns = lines.filter((line) => !flat(line));
    expect(rows.length).toBeGreaterThan(1);
    expect(columns.length).toBeGreaterThan(1);
    expect(SPAN).toBe(0.1);
    for (const line of rows)
      expect(line.fade).toEqual({
        x1: lit.plot.x,
        y1: line.y1,
        x2: lit.plot.x + lit.plot.w,
        y2: line.y1,
        stops: [
          { offset: 0, opacity: 0 },
          { offset: SPAN, opacity: 1 },
          { offset: 1 - SPAN, opacity: 1 },
          { offset: 1, opacity: 0 },
        ],
      });
    for (const line of columns) expect("fade" in line).toBe(false);
    for (const axis of lit.axes) {
      if (axis.line) expect("fade" in axis.line).toBe(false);
      for (const tick of axis.tickMarks ?? [])
        expect("fade" in tick).toBe(false);
    }
  });

  it("미지정 · false 면 키가 없다 — 지금 그림 그대로", () => {
    for (const gridFade of [undefined, false] as const)
      for (const line of gridLines(scene({ chartType: "line", gridFade })))
        expect("fade" in line).toBe(false);
    // 켠 scene 은 fade 말고는 같다.
    const strip = (drawn: ChartScene) =>
      gridLines(drawn).map(({ fade: _fade, ...rest }) => rest);
    expect(strip(scene({ chartType: "line", gridFade: true }))).toEqual(
      strip(scene({ chartType: "line" })),
    );
  });

  it("bar · area · scatter 도 읽는다 — 격자선을 끄면 실을 선이 없다", () => {
    for (const chartType of ["bar", "area", "scatter"] as const) {
      const rows = gridLines(scene({ chartType, gridFade: true })).filter(flat);
      expect(rows.length).toBeGreaterThan(0);
      for (const line of rows) expect(line.fade).toBeDefined();
    }
    expect(
      gridLines(scene({ chartType: "line", gridFade: true, gridLine: "none" })),
    ).toHaveLength(0);
  });

  it("가로 방향 차트 — 값 눈금의 격자선은 세로라 그대로이고, 범주의 가로선만 흐려진다", () => {
    const lit = scene({
      chartType: "bar",
      orientation: "horizontal",
      gridFade: true,
    });
    const lines = gridLines(lit);
    expect(lines.some((line) => !flat(line))).toBe(true);
    for (const line of lines) expect(line.fade !== undefined).toBe(flat(line));
  });

  it("직교 4 종과 가로 격자 family 가 읽고, 새 차트는 켜고 시작한다 (저장 키의 미지정은 흐림 없음)", () => {
    expect([...chartTypesReading("gridFade")].sort()).toEqual(
      [...chartTypesReading("gridDirection"), ...CHART_GRID_FADE_FAMILY].sort(),
    );
    for (const chartType of CHART_GRID_FADE_FAMILY)
      expect(createChartInitialProps(chartType).gridFade).toBe(true);
    for (const chartType of ["line", "area", "bar", "scatter"] as const)
      expect(createChartInitialProps(chartType).gridFade).toBe(true);
    expect(createChartInitialProps("pie").gridFade).toBeUndefined();
    expect(CHART_DEFAULT_PROPS.gridFade).toBeUndefined();
  });
});

// Canvas 는 scene 을 도형으로 옮겨 그린다 (`chart_scene`) — 가로 격자선의 `fade` 가 선 도형까지 같은 두 점 · 같은
//   stop 으로 닿아야 편집 화면과 게시 화면의 격자가 같다.
describe("ADR-352 격자 끝 흐림 — Canvas 도형", () => {
  const shapes = (props: Partial<ChartProps>) =>
    SKIA_PRIMITIVES.chart_scene!({
      props: {
        ...CHART_DEFAULT_PROPS,
        color: "series",
        gridLine: "dashed",
        chartType: "line",
        ...props,
        data: ROWS,
        _containerWidth: SIZE.width,
        _containerHeight: SIZE.height,
      },
      size: { height: SIZE.height } as never,
      visual: undefined,
      paint: {} as never,
      style: undefined,
    })!;
  const lines = (props: Partial<ChartProps>) =>
    shapes(props).filter((shape): shape is LineShape => shape.type === "line");

  it("켜면 가로 격자선 도형마다 fade 가 실리고 (파선은 그대로), 끄면 어느 선에도 없다", () => {
    const faded = lines({ gridFade: true }).filter((line) => line.fade);
    expect(faded.length).toBeGreaterThan(1);
    for (const line of faded) {
      expect(line.y1).toBe(line.y2);
      expect(line.fade).toEqual({
        x1: line.x1,
        y1: line.y1,
        x2: line.x2,
        y2: line.y2,
        stops: [
          { offset: 0, alpha: 0 },
          { offset: SPAN, alpha: 1 },
          { offset: 1 - SPAN, alpha: 1 },
          { offset: 1, alpha: 0 },
        ],
      });
      expect(line.strokeDasharray?.length).toBeGreaterThan(0);
    }
    expect(lines({}).some((line) => line.fade)).toBe(false);
    // 흐림 말고는 같은 도형이다.
    const strip = (list: LineShape[]) =>
      list.map(({ fade: _fade, ...rest }) => rest);
    expect(strip(lines({ gridFade: true }))).toEqual(strip(lines({})));
  });
});

describe("ADR-352 격자 끝 흐림 — 가로 격자 family", () => {
  beforeAll(async () => {
    for (const chartType of CHART_GRID_FADE_FAMILY)
      await loadChartFamily(chartFamilyOf(chartType)!);
  });

  it.each([...CHART_GRID_FADE_FAMILY])(
    "%s — 켜면 가로 격자선만 자기 두 끝에서 풀리고, 미지정은 그대로다",
    (chartType) => {
      const family = getChartFamily(chartFamilyOf(chartType)!)!;
      const draw = (gridFade?: true): ChartScene =>
        computeChartScene(
          {
            ...CHART_DEFAULT_PROPS,
            ...family.sampleProps(chartType),
            chartType,
            gridLine: "dashed",
            ...(gridFade ? { gridFade } : {}),
          },
          family.sample(chartType),
          SIZE,
          CHART_DEFAULT_METRICS,
        );
      const rows = gridLines(draw(true)).filter(flat);
      expect(rows.length).toBeGreaterThan(1);
      for (const line of rows) {
        expect([line.fade?.x1, line.fade?.x2]).toEqual([line.x1, line.x2]);
        expect(line.fade?.stops.map((stop) => stop.opacity)).toEqual([
          0, 1, 1, 0,
        ]);
      }
      const plain = draw();
      for (const line of gridLines(plain)) expect("fade" in line).toBe(false);
      // 흐림을 빼면 같은 그림이다.
      const lit = draw(true);
      expect({
        ...lit,
        axes: lit.axes.map((axis) => ({
          ...axis,
          grid: axis.grid.map((mark) => {
            const { fade: _fade, ...rest } = mark as LineMark;
            return rest;
          }),
        })),
      }).toEqual(plain);
    },
  );
});
