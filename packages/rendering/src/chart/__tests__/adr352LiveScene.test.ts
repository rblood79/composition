/**
 * ADR-352 Phase 4 — 두 화면이 같이 그리는 실시간의 모양: 마지막 값 · 증감 색 · 바탕 무늬 · 구간의 빗금 · 멈춤 버튼 자리.
 * 기대값은 손으로 계산했다.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  withChartPropMetrics,
} from "../computeChartScene";
import { chartRangeToolBoxes, withRangeControlMarks } from "../rangeTools";
import { chartLiveMode } from "../brushKinds";
import {
  __setChartFamilyLoaderForTest,
  loadChartFamily,
} from "../families/registry";
import type { ChartProps, ChartRow, LineMark, PathMark } from "../types";

const SIZE = { width: 640, height: 360 };
const rows = (...values: (number | null)[]): ChartRow[] =>
  values.map((value, i) => ({ category: `c${i}`, value }));
const props = (own: Partial<ChartProps>): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    chartType: "line",
    color: "",
    showLegend: false,
    ...own,
  }) as ChartProps;
const scene = (own: Partial<ChartProps>, data = rows(4, 9, 6)) =>
  computeChartScene(props(own), data, SIZE, CHART_DEFAULT_METRICS);
const seriesLine = (own: Partial<ChartProps>, data?: ChartRow[]) =>
  scene(own, data).marks.find(
    (m): m is PathMark =>
      m.kind === "path" && !!(m.strokeSeries !== undefined || m.strokePaint),
  )!;

beforeAll(async () => {
  await loadChartFamily("look");
});

describe("그림을 받기 전", () => {
  it("켠 차트만 받는 파일은 공용 모듈을 가져오지 않는다 (타입만)", () => {
    const code = readFileSync(resolve(__dirname, "../marks/live.ts"), "utf8");
    expect(code.match(/^import (?!type).*$/gm)).toBeNull();
  });

  it("켠 차트만 기다린다 — 자리를 바꾸는 그림이라 먼저 그리지 않는다", async () => {
    const restore = __setChartFamilyLoaderForTest("look", () =>
      import("../families/look").then((m) => m.lookFamily),
    );
    const plain = scene({});
    expect(plain.marks.length).toBeGreaterThan(0);
    for (const on of [
      { currentValue: true },
      { trendColor: true },
      { plotPattern: "dots" },
      { annotations: [{ type: "yBand", y0: 1, y1: 2, pattern: "lines" }] },
    ] as Partial<ChartProps>[])
      expect(scene(on).marks).toEqual([]);
    await loadChartFamily("look");
    expect(scene({ currentValue: true }).marks.length).toBeGreaterThan(
      plain.marks.length,
    );
    restore();
    await loadChartFamily("look");
  });
});

describe("게이지 구간색", () => {
  const paintOf = async (
    value: number,
    bandColors: ChartProps["bandColors"],
    shape?: "ticks",
  ) => {
    await loadChartFamily("kpi");
    const own = scene(
      {
        chartType: "gauge",
        metric: "value",
        bands: [50, 80],
        bandColors,
        shape,
        showTooltip: true,
      },
      rows(value),
    );
    return own.targets?.[0]?.entries[0]?.paint;
  };
  it("경계 값은 위 구간이고, 나쁜 쪽을 뒤집을 수 있다", async () => {
    expect(await paintOf(49, "rising")).toBe("positive");
    expect(await paintOf(50, "rising")).toBe("accent");
    expect(await paintOf(80, "rising")).toBe("negative");
    expect(await paintOf(49, "falling")).toBe("negative");
    expect(await paintOf(80, "falling")).toBe("positive");
    expect(await paintOf(92, "none")).toBe("accent");
    expect(await paintOf(92, undefined)).toBe("accent");
  });
  it("호 · 눈금도 툴팁과 같은 색이다", () => {
    const marks = (shape?: "ticks") =>
      scene(
        {
          chartType: "gauge",
          metric: "value",
          bands: [50],
          bandColors: "rising",
          shape,
        },
        rows(92),
      ).marks;
    expect(
      marks().some((m) => m.kind === "path" && m.fillPaint === "negative"),
    ).toBe(true);
    const lit = marks("ticks").filter((m) => m.kind === "line" && m.paint);
    expect(lit.length).toBeGreaterThan(10);
    expect(lit.every((m) => m.kind === "line" && m.paint === "negative")).toBe(
      true,
    );
  });
});

describe("마지막 값", () => {
  it("끝 점의 높이에 가로선 · 점 · 숫자를 두고, 숫자의 자리를 그림 오른쪽에서 비운다", () => {
    const plain = scene({});
    const own = scene({ currentValue: true });
    expect(own.plot.w).toBeLessThan(plain.plot.w);
    const text = own.marks.find((m) => m.kind === "text" && m.text === "6");
    expect(text).toMatchObject({ role: "value", anchor: "start" });
    const level = own.marks.find(
      (m): m is LineMark => m.kind === "line" && m.role === "grid" && !!m.dash,
    )!;
    expect(level.y1).toBe(level.y2);
    expect((text as { y: number }).y).toBeCloseTo(level.y1, 1);
    expect((text as { x: number }).x).toBeGreaterThan(own.plot.x + own.plot.w);
  });

  it("끝이 결측이면 마지막으로 있는 값이다", () => {
    const own = scene({ currentValue: true }, rows(4, 9, null));
    expect(own.marks.some((m) => m.kind === "text" && m.text === "9")).toBe(
      true,
    );
  });

  it("켜지 않으면 · 읽지 않는 종류면 그림이 그대로다", () => {
    expect(scene({ currentValue: false })).toEqual(scene({}));
    expect(scene({ chartType: "bar", currentValue: true })).toEqual(
      scene({ chartType: "bar" }),
    );
  });
});

describe("증감 색", () => {
  it.each([
    ["오름", rows(4, 6, 9), "positive"],
    ["내림", rows(4, 9, 6), "negative"],
    ["보합", rows(4, 6, 6), "neutral"],
    ["하나뿐", rows(4), "neutral"],
    ["끝 결측은 건너뛴다", rows(4, 9, null), "positive"],
  ])("%s", (_name, data, paint) => {
    expect(seriesLine({ trendColor: true }, data)).toMatchObject({
      strokePaint: paint,
    });
  });

  it("가리킨 점 · 툴팁 줄도 그린 선의 색이다", () => {
    const own = scene({ trendColor: true, showTooltip: true });
    for (const target of own.targets!) {
      expect(target.points!.map((p) => p.paint)).toEqual(["negative"]);
      expect(target.entries.map((e) => e.paint)).toEqual(["negative"]);
    }
  });

  it("면은 채움도 같은 색이고, 누적은 바꾸지 않는다", () => {
    const area = scene({ chartType: "area", trendColor: true });
    expect(
      area.marks.filter((m) => m.kind === "path" && m.fillPaint === "negative")
        .length,
    ).toBeGreaterThan(0);
    const stacked = {
      chartType: "area",
      stackType: "stacked",
      color: "series",
    } as const;
    const two = ["u", "v"].flatMap((series) =>
      rows(4, 9, 6).map((row) => ({ ...row, series })),
    );
    expect(scene({ ...stacked, trendColor: true }, two)).toEqual(
      scene(stacked, two),
    );
  });
});

describe("바탕 무늬", () => {
  it.each(["lines", "dots"] as const)(
    "%s — 안쪽으로 짙어지고 그림 영역을 벗어나지 않는다",
    (plotPattern) => {
      const own = scene({ plotPattern });
      const plain = scene({});
      const ground = own.marks.slice(0, own.marks.length - plain.marks.length);
      expect(own.marks.slice(ground.length)).toEqual(plain.marks);
      const opacity = ground.map((m) => (m as PathMark).fillOpacity!);
      expect(opacity.length).toBeGreaterThan(3);
      expect([...opacity].sort((a, b) => a - b)).toEqual(opacity);
      for (const m of ground) {
        const { bbox } = m as PathMark;
        expect(bbox.x).toBeGreaterThanOrEqual(own.plot.x);
        expect(bbox.x + bbox.w).toBeLessThanOrEqual(
          own.plot.x + own.plot.w + 0.01,
        );
      }
    },
  );
  it("없음은 미지정과 같다", () =>
    expect(scene({ plotPattern: "none" })).toEqual(scene({})));
});

it("값 구간의 빗금 — 같은 상자를 빗금으로, 경계선은 그대로", () => {
  const band = { type: "band", y: 5, yEnd: 7 } as const;
  const solid = scene({ annotations: [band] });
  const lined = scene({ annotations: [{ ...band, pattern: "lines" }] });
  const box = solid.marks.find((m) => m.kind === "rect")!;
  const area = lined.marks.find(
    (m): m is PathMark => m.kind === "path" && m.fillPattern === "stripes",
  )!;
  expect(area.bbox).toEqual({
    x: (box as { x: number }).x,
    y: (box as { y: number }).y,
    w: (box as { w: number }).w,
    h: (box as { h: number }).h,
  });
  const lines = (s: typeof solid) =>
    s.marks.filter((m) => m.kind === "line").length;
  expect(lines(lined)).toBe(lines(solid));
});

describe("멈춤 버튼의 자리", () => {
  const live = { liveMode: "latest", livePause: true } as const;
  it("실시간을 켠 차트만 한 칸 — 구간 도구가 없으면 그것만", () => {
    const boxes = (own: Partial<ChartProps>) =>
      chartRangeToolBoxes(
        props(own),
        SIZE,
        withChartPropMetrics(CHART_DEFAULT_METRICS, props(own)),
      ).map((b) => b.tool);
    expect(boxes(live)).toEqual(["hold"]);
    expect(boxes({ livePause: true })).toEqual([]);
    expect(boxes({ ...live, zoomControls: true }).at(-1)).toBe("hold");
  });
  it("Canvas 는 그 자리에 멈춘 모양을 그리고, 그림은 한 줄 내려간다", () => {
    const own = scene(live);
    expect(own.plot.y).toBeGreaterThan(scene({}).plot.y);
    const drawn = withRangeControlMarks(
      own,
      props(live),
      withChartPropMetrics(CHART_DEFAULT_METRICS, props(live)),
    );
    expect(drawn.marks.length).toBe(own.marks.length + 2);
  });
  it("이력은 진행축이 있는 종류만 — 게이지는 최신 결과로 읽는다", () => {
    expect(chartLiveMode({ chartType: "gauge", liveMode: "history" })).toBe(
      "latest",
    );
    expect(chartLiveMode({ chartType: "pie", liveMode: "latest" })).toBeNull();
    expect(chartLiveMode({ chartType: "line" })).toBeNull();
  });
});
