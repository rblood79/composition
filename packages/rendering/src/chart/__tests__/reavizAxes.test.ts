/**
 * reaviz 축 · 격자 옵션 (2단계 D2a — 사용자 「기본값과 옵션까지 둘다」 2026-12-01). 원본 reaviz 16.2.2:
 * - 눈금 글자 말줄임 — `LinearAxisTickSeries` `ellipsisLength` 18 + `ellipsize` 0.7.0 (공백 · `-` 에서 끊고 `…`).
 * - 축선 · 눈금선 · 눈금 글자 따로 — `axisLine={null}` · `tickSeries line={null}` · `label={null}`.
 * - 격자 방향 — `GridlineSeries` `line={<Gridline direction="all" | "x" | "y" />}`.
 * - 격자 줄무늬 — `GridStripe` (band 칸 하나 걸러 칠).
 * - 축 위치 — `LinearAxis` `position` (X 기본 end = 아래, Y 기본 start = 왼쪽, center = 그림 가운데).
 * - 눈금 간격 — `LinearAxisTickSeries` `tickSize` (px 당 눈금 하나, Y 30 · X 75).
 * 직교 축 4 종 (bar · line · area · scatter) 이 쓰는 공용 축 (`axes.ts` · `layout.ts`) 이 대상이다.
 */
import { describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { CHART_TICK_ELLIPSIS_LENGTH, ellipsizeTick } from "../axes";
import { approxTextWidth } from "../scales";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  LineMark,
  Mark,
  TextMark,
} from "../types";

type RectMark = Extract<Mark, { kind: "rect" }>;

const scene = (
  patch: Partial<ChartProps>,
  rows: ChartRow[],
  size = { width: 480, height: 300 },
): ChartScene =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, ...patch } as ChartProps,
    rows,
    size,
    CHART_DEFAULT_METRICS,
  );

const rowsOf = (names: readonly string[]): ChartRow[] =>
  names.map((category, i) => ({
    category,
    value: 10 + ((i * 37) % 90),
    series: "s",
  }));
const short = rowsOf(["A", "B", "C", "D", "E"]);
const LONG = "Quarterly revenue for the northern region";

const axisOf = (s: ChartScene, kind: "x" | "y") =>
  s.axes.find((a) => a.axis === kind)!;
const isVertical = (l: LineMark) => l.x1 === l.x2;
const isHorizontal = (l: LineMark) => l.y1 === l.y2;

describe("눈금 글자 말줄임 — reaviz `ellipsize` 0.7.0 · 18 자", () => {
  it("ellipsize 원본과 같은 결과", () => {
    expect(CHART_TICK_ELLIPSIS_LENGTH).toBe(18);
    // 18 자 이하는 그대로.
    expect(ellipsizeTick("exactly eighteen!!", 18)).toBe("exactly eighteen!!");
    // 17 자 안의 마지막 공백에서 끊는다.
    expect(ellipsizeTick(LONG, 18)).toBe("Quarterly revenue…");
    // `-` 도 끊는 자리.
    expect(ellipsizeTick("north-east-southern-area", 18)).toBe("north-east…");
    // 끊을 자리가 없으면 17 자에서 자른다.
    expect(ellipsizeTick("abcdefghijklmnopqrstuvwxyz", 18)).toBe(
      "abcdefghijklmnopq…",
    );
    // 17 번째 (index 17) 가 공백이면 그 앞까지 (원본 `i <= maxLen`).
    expect(ellipsizeTick("abcdefghijklmnopq rest", 18)).toBe(
      "abcdefghijklmnopq…",
    );
    // 0 = 줄이지 않음 (우리 칸의 「끔」).
    expect(ellipsizeTick(LONG, 0)).toBe(LONG);
    // 보이는 글자로 센다 — 이모지를 반으로 자르지 않는다 (Codex 판독 2026-12-01).
    expect(ellipsizeTick("1234567890123456🚀Q4", 18)).toBe(
      "1234567890123456🚀…",
    );
    expect(ellipsizeTick("1234567890123456🚀Q", 18)).toBe(
      "1234567890123456🚀Q",
    );
    expect(ellipsizeTick("👨‍👩‍👧‍👦".repeat(20), 18)).toBe(`${"👨‍👩‍👧‍👦".repeat(17)}…`);
  });

  it("범주 축 글자가 줄고 전체 글자는 `title` 에 남는다", () => {
    const s = scene(
      { chartType: "bar" },
      rowsOf([LONG, "Short", "Another very long category name"]),
      { width: 1200, height: 300 },
    );
    const ticks = axisOf(s, "x").ticks;
    expect(ticks.map((t) => t.text)).toEqual([
      "Quarterly revenue…",
      "Short",
      "Another very long…",
    ]);
    expect(ticks[0].title).toBe(LONG);
    expect(ticks[1].title).toBeUndefined();
  });

  it("가로 막대의 왼쪽 여백은 줄인 글자 폭으로 잡는다", () => {
    const s = scene(
      { chartType: "bar", orientation: "horizontal" },
      rowsOf([LONG, "B"]),
    );
    const fs = CHART_DEFAULT_METRICS.fontSize;
    // 줄인 글자 18 자 + 눈금 · 간격 여유 안쪽 (원문 41 자 폭이면 이보다 훨씬 크다).
    expect(s.plot.x).toBeLessThan(
      approxTextWidth("Quarterly revenue…", fs) + fs * 3,
    );
  });

  it("ellipsisLength 0 = 줄이지 않음 · 값을 바꾸면 그 길이", () => {
    const off = scene({ chartType: "bar", ellipsisLength: 0 }, rowsOf([LONG]), {
      width: 1200,
      height: 300,
    });
    expect(axisOf(off, "x").ticks[0].text).toBe(LONG);
    const ten = scene({ chartType: "bar", ellipsisLength: 10 }, rowsOf([LONG]));
    expect(axisOf(ten, "x").ticks[0].text).toBe("Quarterly…");
  });
});

describe("축선 · 눈금선 · 눈금 글자 따로 끄기", () => {
  const base = scene({ chartType: "bar" }, short);

  it("기본 = 셋 다", () => {
    for (const a of base.axes) {
      expect(a.line).not.toBeNull();
      expect(a.tickMarks?.length).toBeGreaterThan(0);
      expect(a.ticks.length).toBeGreaterThan(0);
    }
  });

  it("axisLine false — 축선만 없다", () => {
    const s = scene({ chartType: "bar", axisLine: false }, short);
    for (const a of s.axes) {
      expect(a.line).toBeNull();
      expect(a.tickMarks?.length).toBeGreaterThan(0);
      expect(a.ticks.length).toBeGreaterThan(0);
    }
    expect(s.plot).toEqual(base.plot);
  });

  it("tickLines false — 눈금선이 없고 글자가 눈금 길이만큼 축에 붙는다", () => {
    const s = scene({ chartType: "bar", tickLines: false }, short);
    for (const a of s.axes) expect(a.tickMarks ?? []).toEqual([]);
    const size = CHART_DEFAULT_METRICS.tickSize;
    const label = axisOf(s, "y").ticks[0];
    const baseLabel = axisOf(base, "y").ticks[0];
    // 왼쪽 축 글자 오른끝 ↔ 그림 왼쪽 거리가 눈금 길이만큼 줄었다.
    expect(r(s.plot.x - label.x)).toBe(r(base.plot.x - baseLabel.x - size));
  });

  it("tickLabels false — 글자가 없고 그 여백도 없다", () => {
    const s = scene({ chartType: "bar", tickLabels: false }, short);
    for (const a of s.axes) {
      expect(a.ticks).toEqual([]);
      expect(a.line).not.toBeNull();
    }
    expect(s.plot.x).toBeLessThan(base.plot.x);
    expect(s.plot.h).toBeGreaterThan(base.plot.h);
  });

  it("showAxis false 면 셋 다 꺼진다 (그전 그대로)", () => {
    const s = scene({ chartType: "bar", showAxis: false }, short);
    for (const a of s.axes) {
      expect(a.line).toBeNull();
      expect(a.ticks).toEqual([]);
      expect(a.tickMarks ?? []).toEqual([]);
    }
  });
});

const r = (n: number) => Math.round(n * 100) / 100;

describe("격자 방향 · 줄무늬", () => {
  const lines = (s: ChartScene) =>
    s.axes.flatMap((a) =>
      a.grid.filter((g): g is LineMark => g.kind === "line"),
    );

  it("기본 all — 가로선과 세로선", () => {
    const s = scene({ chartType: "bar", showGrid: true }, short);
    expect(lines(s).some(isVertical)).toBe(true);
    expect(lines(s).some(isHorizontal)).toBe(true);
  });

  it("x — 세로선만 (x 눈금 자리) · y — 가로선만", () => {
    for (const orientation of ["vertical", "horizontal"] as const) {
      const x = scene(
        { chartType: "bar", showGrid: true, gridDirection: "x", orientation },
        short,
      );
      expect(lines(x).length).toBeGreaterThan(0);
      expect(lines(x).every(isVertical)).toBe(true);
      const y = scene(
        { chartType: "bar", showGrid: true, gridDirection: "y", orientation },
        short,
      );
      expect(lines(y).length).toBeGreaterThan(0);
      expect(lines(y).every(isHorizontal)).toBe(true);
    }
  });

  it("줄무늬 — 범주 칸 하나 걸러 (짝수 칸) 막대 칸 폭의 띠, 격자 층에", () => {
    const s = scene({ chartType: "bar", gridStripes: true }, short);
    const stripes = s.axes.flatMap((a) =>
      a.grid.filter((g): g is RectMark => g.kind === "rect"),
    );
    // 범주 5 → 0 · 2 · 4.
    expect(stripes).toHaveLength(3);
    for (const st of stripes) {
      expect(st.y).toBe(s.plot.y);
      expect(st.h).toBe(s.plot.h);
      expect(st.fillPaint).toBe("neutral");
      expect(st.fillOpacity).toBeGreaterThan(0);
      expect(st.fillOpacity).toBeLessThan(0.2);
    }
    // 막대 칸과 같은 폭 · 자리 — 막대 (첫 시리즈) 가 띠 안.
    const bars = s.marks.filter((m): m is RectMark => m.kind === "rect");
    expect(bars[0].x).toBeGreaterThanOrEqual(stripes[0].x - 0.01);
    expect(bars[0].x + bars[0].w).toBeLessThanOrEqual(
      stripes[0].x + stripes[0].w + 0.01,
    );
    // 가로 막대면 가로 띠.
    const h = scene(
      { chartType: "bar", gridStripes: true, orientation: "horizontal" },
      short,
    );
    const hs = h.axes.flatMap((a) =>
      a.grid.filter((g): g is RectMark => g.kind === "rect"),
    );
    expect(hs).toHaveLength(3);
    for (const st of hs) expect(st.w).toBe(h.plot.w);
  });

  it("줄무늬는 격자선 켬과 따로 · 끄면 없다", () => {
    const off = scene({ chartType: "bar", showGrid: false }, short);
    expect(off.axes.flatMap((a) => a.grid)).toEqual([]);
  });
});

describe("축 위치 — reaviz `LinearAxis` `position`", () => {
  const base = scene({ chartType: "bar" }, short);

  it("X start — 축선이 그림 위, 글자는 그 위 · 아래 여백이 위로 옮겨 간다", () => {
    const s = scene({ chartType: "bar", xAxisPosition: "start" }, short);
    const x = axisOf(s, "x");
    expect(x.line!.y1).toBe(s.plot.y);
    for (const t of x.ticks) {
      expect(t.y).toBeLessThan(s.plot.y);
      expect(t.baseline).toBe("bottom");
    }
    for (const m of x.tickMarks ?? [])
      expect(Math.max(m.y1, m.y2)).toBe(s.plot.y);
    expect(r(s.plot.y + s.plot.h)).toBeGreaterThan(
      r(base.plot.y + base.plot.h),
    );
    expect(s.plot.h).toBe(base.plot.h);
  });

  it("Y end — 축선이 그림 오른쪽, 글자는 그 오른쪽 시작 정렬", () => {
    const s = scene({ chartType: "bar", yAxisPosition: "end" }, short);
    const y = axisOf(s, "y");
    const right = r(s.plot.x + s.plot.w);
    expect(y.line!.x1).toBe(right);
    for (const t of y.ticks) {
      expect(t.x).toBeGreaterThan(right);
      expect(t.anchor).toBe("start");
    }
    expect(s.plot.x).toBeLessThan(base.plot.x);
    expect(r(s.plot.w)).toBe(r(base.plot.w));
  });

  it("center — 축이 그림 가운데, 여백을 잡지 않는다", () => {
    const s = scene(
      { chartType: "bar", xAxisPosition: "center", yAxisPosition: "center" },
      short,
    );
    expect(axisOf(s, "x").line!.y1).toBe(r(s.plot.y + s.plot.h / 2));
    expect(axisOf(s, "y").line!.x1).toBe(r(s.plot.x + s.plot.w / 2));
    expect(s.plot.w).toBeGreaterThan(base.plot.w);
    expect(s.plot.h).toBeGreaterThan(base.plot.h);
  });

  it("가로 막대 — X 축 (값) 위치 · Y 축 (범주) 위치도 같은 뜻", () => {
    const s = scene(
      {
        chartType: "bar",
        orientation: "horizontal",
        xAxisPosition: "start",
        yAxisPosition: "end",
      },
      short,
    );
    expect(axisOf(s, "x").line!.y1).toBe(s.plot.y);
    expect(axisOf(s, "y").line!.x1).toBe(r(s.plot.x + s.plot.w));
  });

  it("오른쪽 Y 축 + 선 끝 이름표 — 이름표가 축 글자 바깥", () => {
    const s = scene(
      { chartType: "line", yAxisPosition: "end", endLabels: true },
      short,
    );
    const ticks = axisOf(s, "y").ticks;
    const ends = s.marks.filter(
      (m): m is TextMark => m.kind === "text" && m.text === "s",
    );
    expect(ends.length).toBe(1);
    const fs = CHART_DEFAULT_METRICS.fontSize;
    const tickRight = Math.max(
      ...ticks.map((t) => t.x + approxTextWidth(t.text, fs)),
    );
    expect(ends[0].x).toBeGreaterThanOrEqual(tickRight);
    expect(ends[0].x + approxTextWidth("s", fs)).toBeLessThanOrEqual(480);
  });
});

describe("값 라벨 ↔ 위 · 오른쪽 축 글자 (Codex 판독 2026-12-01)", () => {
  const fs = CHART_DEFAULT_METRICS.fontSize;
  const valueLabels = (sc: ChartScene) =>
    sc.marks.filter(
      (m): m is TextMark => m.kind === "text" && m.role === "value",
    );

  it("가로 막대 + 오른쪽 Y 축 — 막대 끝 값 라벨이 그림 영역 안 (축 글자 자리 밖)", () => {
    const s = scene(
      {
        chartType: "bar",
        orientation: "horizontal",
        yAxisPosition: "end",
        showValueLabels: true,
      },
      [
        { category: "Sales", value: 100, series: "s" },
        { category: "Cost", value: 40, series: "s" },
      ],
    );
    const right = s.plot.x + s.plot.w;
    const labels = valueLabels(s);
    expect(labels.length).toBe(2);
    for (const t of labels) {
      const w = approxTextWidth(t.text, fs);
      const x1 =
        t.anchor === "end"
          ? t.x
          : t.anchor === "middle"
            ? t.x + w / 2
            : t.x + w;
      expect(x1).toBeLessThanOrEqual(right + 0.5);
    }
  });

  it("좁아서 축 여백을 못 잡은 가로 막대 + 오른쪽 Y 축 — 값 라벨이 그래도 축선 안 (수리 검증 판독)", () => {
    const s = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "bar",
        orientation: "horizontal",
        yAxisPosition: "end",
        showValueLabels: true,
      } as ChartProps,
      [
        { category: "Sales", value: 100, series: "s" },
        { category: "🚀".repeat(20), value: 40, series: "s" },
      ],
      { width: 240, height: 220 },
      {
        ...CHART_DEFAULT_METRICS,
        padding: { top: 12, right: 48, bottom: 12, left: 12 },
      },
    );
    const axisX = axisOf(s, "y").line!.x1;
    const labels = valueLabels(s);
    expect(labels.length).toBe(2);
    for (const t of labels) {
      const w = approxTextWidth(t.text, fs);
      const x1 =
        t.anchor === "end"
          ? t.x
          : t.anchor === "middle"
            ? t.x + w / 2
            : t.x + w;
      expect(x1).toBeLessThanOrEqual(axisX + 0.5);
    }
  });

  it("세로 막대 + 위 X 축 — 값 라벨이 그림 위끝 아래", () => {
    // 가장 큰 막대가 값 축 끝 (100) 에 닿는다 — 막대 위 라벨이 위 축 글자 자리로 나갈 수 있는 경우.
    const s = scene(
      { chartType: "bar", xAxisPosition: "start", showValueLabels: true },
      [
        { category: "A", value: 100, series: "s" },
        { category: "B", value: 40, series: "s" },
      ],
    );
    const labels = valueLabels(s);
    expect(labels.length).toBe(2);
    for (const t of labels) {
      const y0 =
        t.baseline === "top"
          ? t.y
          : t.baseline === "bottom"
            ? t.y - fs
            : t.y - fs / 2;
      expect(y0).toBeGreaterThanOrEqual(s.plot.y - 0.5);
    }
  });
});

describe("값 축 눈금 간격 — reaviz `tickSize`", () => {
  it("0 = 기본 (세로 30 · 가로 75) · 값을 넣으면 px 당 눈금 하나", () => {
    const tall = { width: 480, height: 600 };
    const auto = scene({ chartType: "bar" }, short, tall);
    const wide = scene({ chartType: "bar", tickSpacing: 120 }, short, tall);
    const n = (s: ChartScene) => axisOf(s, "y").ticks.length;
    expect(n(wide)).toBeLessThan(n(auto));
    expect(n(wide)).toBeLessThanOrEqual(Math.floor(600 / 120) + 2);
  });
});

describe("크기 훑기 — 폭 240 ~ 1400 · 글자 3 ~ 40 자 · 위치 조합", () => {
  const widths = [240, 360, 520, 800, 1100, 1400];
  const lengths = [3, 12, 18, 25, 40];
  const positions: Array<Partial<ChartProps>> = [
    {},
    { xAxisPosition: "start" },
    { yAxisPosition: "end" },
    { xAxisPosition: "start", yAxisPosition: "end" },
    { tickLines: false },
  ];
  const fs = CHART_DEFAULT_METRICS.fontSize;
  const extent = (t: TextMark) => {
    const w = approxTextWidth(t.text, fs);
    const x0 =
      t.anchor === "end" ? t.x - w : t.anchor === "middle" ? t.x - w / 2 : t.x;
    const y0 =
      t.baseline === "top"
        ? t.y
        : t.baseline === "bottom"
          ? t.y - fs
          : t.y - fs / 2;
    return { x0, x1: x0 + w, y0, y1: y0 + fs };
  };

  it("눈금 글자가 차트 상자 안 · 가로 축 글자끼리 겹치지 않는다 · 그림이 상자 안", () => {
    const failures: string[] = [];
    for (const width of widths)
      for (const len of lengths)
        for (const pos of positions)
          for (const orientation of ["vertical", "horizontal"] as const) {
            const names = Array.from({ length: 8 }, (_, i) =>
              `${String.fromCharCode(65 + i)}${"long word ".repeat(8)}`.slice(
                0,
                len,
              ),
            );
            const size = { width, height: 320 };
            const s = scene(
              { chartType: "bar", orientation, ...pos },
              rowsOf(names),
              size,
            );
            const tag = `${width}/${len}/${orientation}/${JSON.stringify(pos)}`;
            if (
              s.plot.x < 0 ||
              s.plot.y < 0 ||
              s.plot.x + s.plot.w > width + 0.5 ||
              s.plot.y + s.plot.h > 320 + 0.5
            )
              failures.push(`${tag} plot`);
            for (const a of s.axes)
              for (const t of a.ticks) {
                const e = extent(t);
                if (
                  e.x0 < -0.5 ||
                  e.x1 > width + 0.5 ||
                  e.y0 < -0.5 ||
                  e.y1 > 320.5
                )
                  failures.push(`${tag} out ${a.axis} "${t.text}"`);
              }
            const xs = axisOf(s, "x")
              .ticks.map(extent)
              .sort((a, b) => a.x0 - b.x0);
            for (let i = 1; i < xs.length; i++)
              if (xs[i].x0 < xs[i - 1].x1 - 0.5)
                failures.push(`${tag} overlap x ${i}`);
          }
    expect(failures).toEqual([]);
  });
});
