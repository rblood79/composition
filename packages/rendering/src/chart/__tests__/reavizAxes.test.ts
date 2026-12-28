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
import { beforeAll, describe, expect, it } from "vitest";
import { loadChartFamily } from "../families/registry";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  resolveCategoryBand,
} from "../computeChartScene";
import {
  buildAxes,
  CHART_TICK_ELLIPSIS_LENGTH,
  ellipsizeTick,
  resolveAxisOptions,
} from "../axes";
import { resolveChartModel } from "../model";
import { approxTextWidth, linearScale } from "../scales";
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

// (범위 띠 · 끝 이름표의 그림은 켠 차트만 받는 묶음이다.)
beforeAll(async () => {
  await loadChartFamily("look");
});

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
    const s = scene({ chartType: "bar", gridLine: "dashed" }, short);
    expect(lines(s).some(isVertical)).toBe(true);
    expect(lines(s).some(isHorizontal)).toBe(true);
  });

  it("x — 세로선만 (x 눈금 자리) · y — 가로선만", () => {
    for (const orientation of ["vertical", "horizontal"] as const) {
      const x = scene(
        {
          chartType: "bar",
          gridLine: "dashed",
          gridDirection: "x",
          orientation,
        },
        short,
      );
      expect(lines(x).length).toBeGreaterThan(0);
      expect(lines(x).every(isVertical)).toBe(true);
      const y = scene(
        {
          chartType: "bar",
          gridLine: "dashed",
          gridDirection: "y",
          orientation,
        },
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
    const off = scene({ chartType: "bar", gridLine: "none" }, short);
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
            // 회전 없는 길 (D2a) — 회전은 아래 「X 눈금 글자 회전」 훑기가 잰다.
            const s = scene(
              { chartType: "bar", orientation, tickRotation: "none", ...pos },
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

/**
 * 2단계 D2b — X 눈금 글자 회전 (reaviz `LinearAxisTickSeries` `angle`: 가장 넓은 글자가 칸 (`floor(축 길이 / 눈금 수)`,
 * 눈금 수 = X `tickSize` 75 px 당 하나로 줄인 수) 을 넘으면 -30° 씩, -90° 까지). 회전한 글자는 오른쪽 끝 · 가운데
 * 줄이 축 눈금 자리 (`anchor end` · `baseline middle`) 이고 `angle` 만큼 돈다 (아래 축은 아래 왼쪽으로, 위 축은
 * 위 왼쪽으로). 범주 X 축 (세로 방향) 만 — 시간 · 숫자 축은 눈금 수가 축 길이로 정해진다.
 */
describe("X 눈금 글자 회전 — reaviz `rotation` (2단계 D2b)", () => {
  const fs = CHART_DEFAULT_METRICS.fontSize;
  const names18 = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      `${String.fromCharCode(65 + (i % 26))}orthern territory`.slice(0, 18),
    );
  // 회전한 글자 상자의 네 꼭짓점 — 글자 방향 u (anchor end: [-w, 0], start: [0, w]) · 수직 v ([-fs/2, fs/2]).
  const corners = (t: TextMark): Array<[number, number]> => {
    const w = approxTextWidth(t.text, fs);
    const a = ((t.angle ?? 0) * Math.PI) / 180;
    const [u0, u1] =
      t.anchor === "end"
        ? [-w, 0]
        : t.anchor === "start"
          ? [0, w]
          : [-w / 2, w / 2];
    const [v0, v1] =
      t.baseline === "middle"
        ? [-fs / 2, fs / 2]
        : t.baseline === "top"
          ? [0, fs]
          : [-fs, 0];
    return [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ].map(([u, v]) => [
      t.x + u * Math.cos(a) - v * Math.sin(a),
      t.y + u * Math.sin(a) + v * Math.cos(a),
    ]);
  };
  const bounds = (t: TextMark) => {
    const c = corners(t);
    return {
      x0: Math.min(...c.map((p) => p[0])),
      x1: Math.max(...c.map((p) => p[0])),
      y0: Math.min(...c.map((p) => p[1])),
      y1: Math.max(...c.map((p) => p[1])),
    };
  };
  // 같은 각도의 두 글자 상자가 겹치는가 — 글자 방향 · 수직 두 축에 비춘 구간이 둘 다 겹치면 겹침 (분리축).
  const overlaps = (p: TextMark, q: TextMark): boolean => {
    const a = ((p.angle ?? 0) * Math.PI) / 180;
    const axes: Array<[number, number]> = [
      [Math.cos(a), Math.sin(a)],
      [-Math.sin(a), Math.cos(a)],
    ];
    return axes.every(([ax, ay]) => {
      const proj = (t: TextMark) => corners(t).map(([x, y]) => x * ax + y * ay);
      const pp = proj(p);
      const qq = proj(q);
      return (
        Math.min(...pp) < Math.max(...qq) - 0.5 &&
        Math.min(...qq) < Math.max(...pp) - 0.5
      );
    });
  };
  const xTicks = (s: ChartScene) => axisOf(s, "x").ticks;

  it("짧은 글자는 돌지 않는다 — 칸에 들어가면 D2a 그대로", () => {
    const s = scene({ chartType: "bar" }, short);
    expect(xTicks(s).length).toBe(5);
    for (const t of xTicks(s)) {
      expect(t.angle).toBeUndefined();
      expect(t.anchor).toBe("middle");
    }
    // 짧은 글자가 많아도 (30 개 · 7 자) reaviz 는 눈금 수를 줄일 뿐 돌리지 않는다 (칸 = 480 폭에서 86 px).
    const many = rowsOf(
      Array.from(
        { length: 30 },
        (_, i) => `Item ${String(i).padStart(2, "0")}`,
      ),
    );
    for (const t of xTicks(scene({ chartType: "bar" }, many)))
      expect(t.angle).toBeUndefined();
  });

  it("넓은 글자 — -30° 씩: 4 범주 18 자 = -30 · 6 범주 = -60 (480 × 300)", () => {
    const four = xTicks(scene({ chartType: "bar" }, rowsOf(names18(4))));
    expect(four.length).toBe(4);
    for (const t of four) {
      expect(t.angle).toBe(-30);
      expect(t.anchor).toBe("end");
      expect(t.baseline).toBe("middle");
    }
    const six = xTicks(scene({ chartType: "bar" }, rowsOf(names18(6))));
    expect(six.length).toBeGreaterThan(0);
    for (const t of six) expect(t.angle).toBe(-60);
  });

  it("회전한 글자 — 위 끝이 눈금선 아래 · 축 여백 안 · 그림 영역과 겹치지 않는다", () => {
    const s = scene({ chartType: "bar" }, rowsOf(names18(6)));
    const axisY = s.plot.y + s.plot.h;
    for (const t of xTicks(s)) {
      const b = bounds(t);
      expect(b.y0).toBeGreaterThanOrEqual(
        axisY + CHART_DEFAULT_METRICS.tickSize - 0.01,
      );
      expect(b.y1).toBeLessThanOrEqual(300 + 0.5);
      expect(b.x0).toBeGreaterThanOrEqual(-0.5);
    }
    // 위 축 — 위 왼쪽으로 돈다 (+각도), 아래 끝이 눈금선 위.
    const top = scene(
      { chartType: "bar", xAxisPosition: "start" },
      rowsOf(names18(6)),
    );
    for (const t of xTicks(top)) {
      expect(t.angle).toBe(60);
      const b = bounds(t);
      expect(b.y1).toBeLessThanOrEqual(
        top.plot.y - CHART_DEFAULT_METRICS.tickSize + 0.01,
      );
      expect(b.y0).toBeGreaterThanOrEqual(-0.5);
    }
  });

  it("tickRotation — none 이면 돌지 않고 (D2a 솎기) · 각도를 고르면 그 각도", () => {
    const rows = rowsOf(names18(6));
    for (const t of xTicks(
      scene({ chartType: "bar", tickRotation: "none" }, rows),
    ))
      expect(t.angle).toBeUndefined();
    for (const t of xTicks(
      scene({ chartType: "bar", tickRotation: "45" }, rows),
    ))
      expect(t.angle).toBe(-45);
    // 고른 각도는 짧은 글자도 돌린다 (reaviz `rotation={number}`).
    for (const t of xTicks(
      scene({ chartType: "bar", tickRotation: "90" }, short),
    ))
      expect(t.angle).toBe(-90);
  });

  it("범위 — 가로 막대 (X = 값 축) · 산점도 · 시간축 · Y 축은 돌지 않는다", () => {
    const rows = rowsOf(names18(6));
    const horizontal = scene(
      { chartType: "bar", orientation: "horizontal" },
      rows,
    );
    for (const a of horizontal.axes)
      for (const t of a.ticks) expect(t.angle).toBeUndefined();
    // 가로 막대는 돌린 글자 여백도 잡지 않는다 — none 과 그림 영역이 같다.
    expect(horizontal.plot).toEqual(
      scene(
        { chartType: "bar", orientation: "horizontal", tickRotation: "none" },
        rows,
      ).plot,
    );
    const vertical = scene({ chartType: "bar" }, rows);
    for (const t of axisOf(vertical, "y").ticks)
      expect(t.angle).toBeUndefined();
    // 산점도 · 시간축은 돌리지 않고 돌린 글자 여백도 잡지 않는다 — 고른 각도 (90) 와 none 의 그림 영역이 같다.
    const scatterRows = [1, 5, 9, 14].map((x, i) => ({
      category: `${x}`.padStart(24, "0"),
      value: i + 1,
      series: "s",
    }));
    const timeRows = [
      "2026-01-01",
      "2026-02-01",
      "2026-03-01",
      "2026-04-01",
    ].map((d, i) => ({ category: d, value: i + 3, series: "s" }));
    for (const [base, rowsOfCase] of [
      [{ chartType: "scatter" }, scatterRows],
      [{ chartType: "line", dimensionScale: "time" }, timeRows],
    ] as Array<[Partial<ChartProps>, ChartRow[]]>) {
      const turned = scene({ ...base, tickRotation: "90" }, rowsOfCase);
      expect(turned.axes[0].ticks.length).toBeGreaterThan(0);
      for (const a of turned.axes)
        for (const t of a.ticks) expect(t.angle).toBeUndefined();
      expect(turned.plot).toEqual(
        scene({ ...base, tickRotation: "none" }, rowsOfCase).plot,
      );
    }
  });

  it("창을 옮겨도 (Preview · Publish 의 창 트랙) 돌린 첫 글자가 차트 상자 안 — 뒤쪽 긴 이름이 첫 자리로 온다", () => {
    // 앞 60 개는 짧고 뒤 60 개는 길다 — Canvas 는 창 0 (짧은 글자) 이지만 DOM 은 창을 옮긴다 (`windowStart`).
    const rows = rowsOf(
      Array.from({ length: 120 }, (_, i) =>
        i < 60 ? `C${i}` : `Region number ${i} northern long name`,
      ),
    );
    const failures: string[] = [];
    for (const width of [320, 480, 800])
      for (const chartType of ["bar", "line"] as const)
        for (const windowStart of [0, 30, 60, 100]) {
          const props = { ...CHART_DEFAULT_PROPS, chartType } as ChartProps;
          const m = resolveChartModel(rows, props, {
            size: { width, height: 300 },
            metrics: CHART_DEFAULT_METRICS,
            windowStart,
          });
          const { plot } = m.layout;
          const { band } = resolveCategoryBand(
            undefined,
            m.visible,
            [plot.x, plot.x + plot.w],
            undefined,
            chartType === "line",
          );
          // DOM leg (`RechartsChart`) 와 같은 축 입력.
          const [axis] = buildAxes({
            categories: m.visible.categories,
            band,
            box: m.layout.outer,
            value: linearScale([0, 1], [plot.y + plot.h, plot.y]),
            ticks: m.layout.ticks,
            plot,
            orientation: "vertical",
            fontSize: fs,
            showAxis: true,
            gridLine: "none",
            tickSize: CHART_DEFAULT_METRICS.tickSize,
            options: resolveAxisOptions(props),
            tickAngle: m.layout.tickAngle,
          });
          for (const t of axis.ticks) {
            const b = bounds(t);
            if (b.x0 < -0.5 || b.x1 > width + 0.5 || b.y1 > 300.5)
              failures.push(
                `${width}/${chartType}/${windowStart} "${t.text}" ${JSON.stringify(b)}`,
              );
          }
        }
    expect(failures).toEqual([]);
  });

  describe("크기 훑기 — 폭 240 ~ 1400 · 범주 3 · 8 · 20 · 글자 3 ~ 40 자 · 자리 · 고른 각도", () => {
    const widths = [240, 360, 520, 800, 1100, 1400];
    const lengths = [3, 12, 18, 25, 40];
    const counts = [3, 8, 20];
    const variants: Array<Partial<ChartProps>> = [
      { chartType: "bar" },
      { chartType: "line" },
      { chartType: "bar", xAxisPosition: "start" },
      { chartType: "bar", xAxisPosition: "center" },
      { chartType: "bar", yAxisPosition: "end" },
      { chartType: "bar", tickLines: false },
      { chartType: "bar", tickRotation: "45" },
      { chartType: "line", tickRotation: "90" },
      { chartType: "bar", showLegend: true, legendPosition: "left" },
    ];
    it("X 글자가 차트 상자 안 · 서로 겹치지 않는다 · 축선 너머로 넘지 않는다", () => {
      const failures: string[] = [];
      for (const width of widths)
        for (const len of lengths)
          for (const n of counts)
            for (const v of variants) {
              const height = 320;
              const names = Array.from({ length: n }, (_, i) =>
                `${String.fromCharCode(65 + (i % 26))}${"long word ".repeat(8)}`.slice(
                  0,
                  len,
                ),
              );
              const s = scene(v, rowsOf(names), { width, height });
              const tag = `${width}/${len}/${n}/${JSON.stringify(v)}`;
              const ticks = xTicks(s);
              const top = v.xAxisPosition === "start";
              const axisY = top
                ? s.plot.y
                : v.xAxisPosition === "center"
                  ? s.plot.y + s.plot.h / 2
                  : s.plot.y + s.plot.h;
              for (const t of ticks) {
                const b = bounds(t);
                if (
                  b.x0 < -0.5 ||
                  b.x1 > width + 0.5 ||
                  b.y0 < -0.5 ||
                  b.y1 > height + 0.5
                )
                  failures.push(`${tag} out "${t.text}" ${JSON.stringify(b)}`);
                if (
                  t.angle !== undefined &&
                  (top ? b.y1 > axisY + 0.01 : b.y0 < axisY - 0.01)
                )
                  failures.push(`${tag} crosses axis "${t.text}"`);
              }
              for (let i = 1; i < ticks.length; i++)
                if (overlaps(ticks[i - 1], ticks[i]))
                  failures.push(`${tag} overlap ${i}`);
            }
      expect(failures).toEqual([]);
    });
  });
});

/**
 * 2단계 D2c — 보조 축 (reaviz `BarChart` · `AreaChart` · `ScatterPlot` `secondaryAxis` — story 「Top + Bottom Axis」 ·
 * 「Left + Right Axis」). reaviz 는 따로 만든 scale 의 축을 하나 더 그리는 칸이다 — 여기서는 같은 scale 의 축을 반대쪽
 * 변에 하나 더 (격자 없이) 그린다. 축 자리가 center 면 반대쪽이 없어 그리지 않는다.
 */
describe("보조 축 — reaviz `secondaryAxis` (2단계 D2c)", () => {
  const fs = CHART_DEFAULT_METRICS.fontSize;
  const tick = CHART_DEFAULT_METRICS.tickSize;
  const xs = (s: ChartScene) => s.axes.filter((a) => a.axis === "x");
  const ys = (s: ChartScene) => s.axes.filter((a) => a.axis === "y");

  it("기본 none — 축은 둘 (그전 그대로)", () => {
    const s = scene({ chartType: "bar" }, short);
    expect(s.axes.length).toBe(2);
    expect(s.axes.some((a) => a.secondary)).toBe(false);
  });

  it("x — 같은 눈금의 X 축이 위에 하나 더 · 격자 없음 · 글자는 축선 위", () => {
    const s = scene(
      { chartType: "bar", gridLine: "dashed", secondaryAxis: "x" },
      short,
    );
    const [primary, mirror] = xs(s);
    expect(mirror?.secondary).toBe(true);
    expect(primary.secondary).toBeUndefined();
    expect(mirror.grid).toEqual([]);
    expect(primary.grid.length).toBeGreaterThan(0);
    expect(mirror.ticks.map((t) => t.text)).toEqual(
      primary.ticks.map((t) => t.text),
    );
    expect(mirror.ticks.map((t) => t.x)).toEqual(primary.ticks.map((t) => t.x));
    expect(mirror.line?.y1).toBeCloseTo(s.plot.y, 1);
    expect(primary.line?.y1).toBeCloseTo(s.plot.y + s.plot.h, 1);
    for (const t of mirror.ticks) {
      expect(t.baseline).toBe("bottom");
      expect(t.y).toBeLessThan(s.plot.y - tick);
      expect(t.y - fs).toBeGreaterThanOrEqual(-0.5);
    }
    // 위 · 아래 여백이 같다 — 같은 글자를 같은 간격으로.
    const topGap = s.plot.y - 12;
    const bottomGap = 300 - 12 - (s.plot.y + s.plot.h);
    expect(Math.abs(topGap - bottomGap)).toBeLessThan(0.02);
  });

  it("y — 같은 눈금의 Y 축이 오른쪽에 하나 더 · 글자는 시작 정렬", () => {
    const s = scene({ chartType: "bar", secondaryAxis: "y" }, short);
    const [primary, mirror] = ys(s);
    expect(mirror?.secondary).toBe(true);
    expect(mirror.ticks.map((t) => t.text)).toEqual(
      primary.ticks.map((t) => t.text),
    );
    expect(mirror.line?.x1).toBeCloseTo(s.plot.x + s.plot.w, 1);
    for (const t of mirror.ticks) {
      expect(t.anchor).toBe("start");
      expect(t.x).toBeGreaterThan(s.plot.x + s.plot.w + tick);
      expect(t.x + approxTextWidth(t.text, fs)).toBeLessThanOrEqual(480 + 0.5);
    }
  });

  it("both + 위 X · 오른쪽 Y — 보조 축은 아래 · 왼쪽 (주 축의 반대쪽)", () => {
    const s = scene(
      {
        chartType: "bar",
        secondaryAxis: "both",
        xAxisPosition: "start",
        yAxisPosition: "end",
      },
      short,
    );
    const mx = xs(s).find((a) => a.secondary)!;
    const my = ys(s).find((a) => a.secondary)!;
    expect(mx.line?.y1).toBeCloseTo(s.plot.y + s.plot.h, 1);
    expect(my.line?.x1).toBeCloseTo(s.plot.x, 1);
    for (const t of my.ticks) expect(t.anchor).toBe("end");
  });

  it("center 자리는 반대쪽이 없다 — 보조 축을 그리지 않는다", () => {
    const s = scene(
      {
        chartType: "bar",
        secondaryAxis: "both",
        xAxisPosition: "center",
        yAxisPosition: "center",
      },
      short,
    );
    expect(s.axes.length).toBe(2);
  });

  it("축을 끄면 보조 축도 없다 · 글자를 끄면 보조 축 글자도 없다", () => {
    expect(
      scene({ chartType: "bar", showAxis: false, secondaryAxis: "both" }, short)
        .axes.filter((a) => a.secondary)
        .every((a) => a.line === null && a.ticks.length === 0),
    ).toBe(true);
    const off = scene(
      { chartType: "bar", tickLabels: false, secondaryAxis: "both" },
      short,
    );
    for (const a of off.axes) expect(a.ticks).toEqual([]);
  });

  it("위 보조 X 축 — 값 라벨이 그림 위끝 아래 (위 축 글자 자리로 나가지 않는다)", () => {
    const rows: ChartRow[] = [
      { category: "A", value: 100, series: "s" },
      { category: "B", value: 40, series: "s" },
    ];
    const s = scene(
      { chartType: "bar", secondaryAxis: "x", showValueLabels: true },
      rows,
    );
    const labels = s.marks.filter(
      (m): m is TextMark => m.kind === "text" && m.role === "value",
    );
    expect(labels.length).toBe(2);
    for (const l of labels) {
      const y0 =
        l.baseline === "top"
          ? l.y
          : l.baseline === "bottom"
            ? l.y - fs
            : l.y - fs / 2;
      expect(y0).toBeGreaterThanOrEqual(s.plot.y - 0.5);
    }
  });

  it("돌린 범주 글자 (D2b) — 위 보조 X 축 글자는 위 왼쪽으로 돈다 · 상자 안", () => {
    const names = Array.from(
      { length: 6 },
      (_, i) => `${String.fromCharCode(65 + i)}orthern territory`,
    );
    const s = scene({ chartType: "bar", secondaryAxis: "x" }, rowsOf(names));
    const [primary, mirror] = xs(s);
    expect(primary.ticks[0].angle).toBe(-60);
    for (const t of mirror.ticks) {
      expect(t.angle).toBe(60);
      expect(t.y).toBeLessThan(s.plot.y);
    }
    // 위로 돈 글자의 위끝 = 축선 − (눈금 + 0.4 자 + 줄 × cos + 폭 × sin) — 상자 안.
    for (const t of mirror.ticks) {
      const w = approxTextWidth(t.text, fs);
      const top =
        t.y - w * Math.sin(Math.PI / 3) - (fs / 2) * Math.cos(Math.PI / 3);
      expect(top).toBeGreaterThanOrEqual(-0.5);
    }
  });

  it("크기 훑기 — 보조 축 both · 방향 · 축 자리 · 글자 길이 · 폭: 모든 눈금 글자가 상자 안 · 그림이 상자 안", () => {
    const failures: string[] = [];
    for (const width of [240, 360, 520, 800, 1400])
      for (const len of [3, 12, 18, 40])
        for (const orientation of ["vertical", "horizontal"] as const)
          for (const pos of [
            {},
            { xAxisPosition: "start" },
            { yAxisPosition: "end" },
            { tickRotation: "90" },
          ] as Array<Partial<ChartProps>>) {
            const names = Array.from({ length: 8 }, (_, i) =>
              `${String.fromCharCode(65 + i)}${"long word ".repeat(8)}`.slice(
                0,
                len,
              ),
            );
            const s = scene(
              { chartType: "bar", orientation, secondaryAxis: "both", ...pos },
              rowsOf(names),
              { width, height: 320 },
            );
            const tag = `${width}/${len}/${orientation}/${JSON.stringify(pos)}`;
            if (
              s.plot.x < 0 ||
              s.plot.y < 0 ||
              s.plot.x + s.plot.w > width + 0.5 ||
              s.plot.y + s.plot.h > 320.5
            )
              failures.push(`${tag} plot`);
            for (const a of s.axes)
              for (const t of a.ticks) {
                const w = approxTextWidth(t.text, fs);
                const r = ((t.angle ?? 0) * Math.PI) / 180;
                const [u0, u1] =
                  t.anchor === "end"
                    ? [-w, 0]
                    : t.anchor === "start"
                      ? [0, w]
                      : [-w / 2, w / 2];
                const [v0, v1] =
                  t.baseline === "middle"
                    ? [-fs / 2, fs / 2]
                    : t.baseline === "top"
                      ? [0, fs]
                      : [-fs, 0];
                const c = [
                  [u0, v0],
                  [u1, v0],
                  [u1, v1],
                  [u0, v1],
                ].map(([u, v]) => [
                  t.x + u * Math.cos(r) - v * Math.sin(r),
                  t.y + u * Math.sin(r) + v * Math.cos(r),
                ]);
                const x0 = Math.min(...c.map((p) => p[0]));
                const x1 = Math.max(...c.map((p) => p[0]));
                const y0 = Math.min(...c.map((p) => p[1]));
                const y1 = Math.max(...c.map((p) => p[1]));
                if (x0 < -0.5 || x1 > width + 0.5 || y0 < -0.5 || y1 > 320.5)
                  failures.push(
                    `${tag} out ${a.axis}${a.secondary ? "'" : ""} "${t.text}"`,
                  );
              }
          }
    expect(failures).toEqual([]);
  });
});
