/**
 * ADR-194 Phase 2 G2 — scene 결정적 스냅샷 + 불변식.
 *
 * 스냅샷만으로는 "값이 안 바뀌었다" 밖에 못 본다. 그래서 **불변식** 을 같이 건다:
 * 좌표가 전부 유한한가 · 마크가 plot 안에 있는가 · 같은 입력이 두 번 호출에서
 * 같은가 · orientation/stackType 이 실제로 좌표를 바꾸는가.
 */
import { describe, it, expect } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  resolveChartMetrics,
} from "../computeChartScene";
import { resolveAreaStack } from "../marks/area";
import { approxTextWidth, labelWidthUpper, r2 } from "../scales";
import { resolveChartData } from "../runtimeData";
import { chartValueTicks } from "../layout";
import { buildSeriesGrid, stackedAreaExtent, stackedAreaRuns } from "../series";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../types";

const SIZE = { width: 320, height: 240 };

describe("차트 스타일 padding", () => {
  it.each([
    [
      { padding: "8px 16px 24px 32px", paddingLeft: 0 },
      { x: 0, y: 8, w: 304, h: 208 },
    ],
    [{ paddingTop: 0 }, { x: 12, y: 0, w: 296, h: 228 }],
    [{ padding: 200 }, { x: 200, y: 200, w: 0, h: 0 }],
  ])(
    "longhand 우선·미지정 방향 기본값·과대 여백을 해석한다 (%j)",
    (style, plot) => {
      const scene = computeChartScene(
        { ...CHART_DEFAULT_PROPS, showAxis: false, showLegend: false },
        [{ category: "A", value: 1 }],
        SIZE,
        resolveChartMetrics(undefined, style),
      );
      expect(scene.plot).toEqual(plot);
    },
  );
});

const ROWS: ChartRow[] = [
  { category: "Mon", value: 12, series: "A" },
  { category: "Tue", value: 30, series: "A" },
  { category: "Wed", value: 18, series: "A" },
  { category: "Mon", value: 20, series: "B" },
  { category: "Tue", value: 8, series: "B" },
  { category: "Wed", value: 25, series: "B" },
];

function props(overrides: Partial<ChartProps> = {}): ChartProps {
  return { ...CHART_DEFAULT_PROPS, color: "series", ...overrides };
}

/** scene 안의 모든 숫자 좌표를 훑는다. */
function forEachNumber(scene: ChartScene, visit: (n: number) => void): void {
  const walk = (value: unknown): void => {
    if (typeof value === "number") return visit(value);
    if (Array.isArray(value)) return value.forEach(walk);
    if (value && typeof value === "object") {
      for (const v of Object.values(value)) walk(v);
    }
  };
  walk(scene);
}

function markBounds(mark: Mark): [number, number, number, number] | null {
  if (mark.kind === "rect") {
    return [mark.x, mark.y, mark.x + mark.w, mark.y + mark.h];
  }
  if (mark.kind === "path") {
    const b = mark.bbox;
    return [b.x, b.y, b.x + b.w, b.y + b.h];
  }
  return null;
}

describe("computeChartScene — 결정성 · 유한성", () => {
  it("같은 입력은 같은 scene 을 낸다 (순수 함수)", () => {
    const a = computeChartScene(props(), ROWS, SIZE);
    const b = computeChartScene(props(), ROWS, SIZE);
    expect(a).toEqual(b);
  });

  it("모든 좌표가 유한하다 — 차트 4종 × orientation 2 × stackType 2", () => {
    for (const chartType of ["bar", "line", "area", "pie"] as const) {
      for (const orientation of ["vertical", "horizontal"] as const) {
        for (const stackType of ["stacked", "dodged"] as const) {
          const scene = computeChartScene(
            props({ chartType, orientation, stackType, gridLine: "dashed" }),
            ROWS,
            SIZE,
          );
          forEachNumber(scene, (n) => {
            expect(Number.isFinite(n)).toBe(true);
          });
          expect(scene.empty).toBe(false);
          expect(scene.marks.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it("path `d` 에 NaN/undefined 문자열이 절대 실리지 않는다", () => {
    for (const chartType of ["line", "area", "pie"] as const) {
      const scene = computeChartScene(props({ chartType }), ROWS, SIZE);
      for (const mark of scene.marks) {
        if (mark.kind !== "path") continue;
        expect(mark.d).not.toMatch(/NaN|undefined|Infinity/);
        expect(mark.d.length).toBeGreaterThan(0);
      }
    }
  });

  it("마크는 plot 영역 안에 있다 (bar/line/area)", () => {
    for (const chartType of ["bar", "line", "area"] as const) {
      const scene = computeChartScene(props({ chartType }), ROWS, SIZE);
      const p = scene.plot;
      for (const mark of scene.marks) {
        const bounds = markBounds(mark);
        if (!bounds) continue;
        const [left, top, right, bottom] = bounds;
        expect(left).toBeGreaterThanOrEqual(p.x - 0.5);
        expect(top).toBeGreaterThanOrEqual(p.y - 0.5);
        expect(right).toBeLessThanOrEqual(p.x + p.w + 0.5);
        expect(bottom).toBeLessThanOrEqual(p.y + p.h + 0.5);
      }
    }
  });
});

describe("computeChartScene — 축이 실제로 좌표를 바꾼다", () => {
  it("orientation 전환은 bar 좌표를 바꾼다", () => {
    const v = computeChartScene(props({ orientation: "vertical" }), ROWS, SIZE);
    const h = computeChartScene(
      props({ orientation: "horizontal" }),
      ROWS,
      SIZE,
    );
    expect(v.marks).not.toEqual(h.marks);
  });

  it("stacked 는 dodged 보다 막대가 두껍고 개수가 같다", () => {
    const dodged = computeChartScene(
      props({ stackType: "dodged" }),
      ROWS,
      SIZE,
    );
    const stacked = computeChartScene(
      props({ stackType: "stacked" }),
      ROWS,
      SIZE,
    );
    const widthOf = (s: ChartScene) =>
      s.marks.filter(
        (m): m is Extract<Mark, { kind: "rect" }> => m.kind === "rect",
      )[0].w;
    // 누적은 칸마다 값 끝 선이 기본이라 (reaviz 누적 막대 — 2026-12-01) 막대 개수로 센다.
    const rects = (s: ChartScene) => s.marks.filter((m) => m.kind === "rect");
    expect(rects(stacked).length).toBe(rects(dodged).length);
    expect(widthOf(stacked)).toBeGreaterThan(widthOf(dodged));
  });

  it("stacked 값 축은 시리즈 합까지 늘어난다 (막대가 plot 밖으로 안 나간다)", () => {
    const stacked = computeChartScene(
      props({ stackType: "stacked" }),
      ROWS,
      SIZE,
    );
    const p = stacked.plot;
    for (const mark of stacked.marks) {
      if (mark.kind !== "rect") continue;
      expect(mark.y).toBeGreaterThanOrEqual(p.y - 0.5);
      expect(mark.y + mark.h).toBeLessThanOrEqual(p.y + p.h + 0.5);
    }
  });

  it("gridLine 은 grid line 을, showAxis 는 축선·tick 을 켠다", () => {
    const off = computeChartScene(
      props({ showAxis: false, gridLine: "none" }),
      ROWS,
      SIZE,
    );
    const on = computeChartScene(
      props({ showAxis: true, gridLine: "dashed" }),
      ROWS,
      SIZE,
    );
    expect(off.axes.every((a) => a.grid.length === 0)).toBe(true);
    expect(off.axes.every((a) => a.line === null)).toBe(true);
    expect(off.axes.every((a) => a.ticks.length === 0)).toBe(true);
    expect(on.axes.some((a) => a.grid.length > 0)).toBe(true);
    expect(on.axes.some((a) => a.line !== null)).toBe(true);
    expect(on.axes.some((a) => a.ticks.length > 0)).toBe(true);
  });

  it("showLegend 는 시리즈마다 swatch+text 를 만들고 plot 을 줄인다", () => {
    const off = computeChartScene(props({ showLegend: false }), ROWS, SIZE);
    const on = computeChartScene(props({ showLegend: true }), ROWS, SIZE);
    expect(off.legend).toBeNull();
    expect(on.legend?.items).toHaveLength(2);
    expect(on.legend?.items.map((i) => i.label)).toEqual(["A", "B"]);
    expect(on.plot.h).toBeLessThan(off.plot.h);
  });

  it("legendPosition left 는 폭을, top 은 높이를 줄인다", () => {
    const base = computeChartScene(props({ showLegend: false }), ROWS, SIZE);
    const left = computeChartScene(
      props({ showLegend: true, legendPosition: "left" }),
      ROWS,
      SIZE,
    );
    const top = computeChartScene(
      props({ showLegend: true, legendPosition: "top" }),
      ROWS,
      SIZE,
    );
    expect(left.plot.w).toBeLessThan(base.plot.w);
    expect(top.plot.y).toBeGreaterThan(base.plot.y);
  });
});

describe("computeChartScene — empty 상태 (G2 대안)", () => {
  const cases: Array<[string, ChartRow[], { width: number; height: number }]> =
    [
      ["행 0", [], SIZE],
      ["값이 전부 비수치", [{ category: "A", value: "n/a" }], SIZE],
      ["크기 0", ROWS, { width: 0, height: 0 }],
      ["padding 보다 작은 크기", ROWS, { width: 4, height: 4 }],
      ["NaN 크기", ROWS, { width: NaN, height: NaN }],
    ];

  for (const [name, rows, size] of cases) {
    it(`${name} → empty scene (예외 없이 안내 텍스트 1개)`, () => {
      const scene = computeChartScene(props(), rows, size);
      expect(scene.empty).toBe(true);
      expect(scene.marks).toHaveLength(1);
      expect(scene.marks[0].kind).toBe("text");
      expect(scene.axes).toEqual([]);
      expect(scene.legend).toBeNull();
      forEachNumber(scene, (n) => expect(Number.isFinite(n)).toBe(true));
    });
  }

  it("값이 0 뿐인 파이도 empty (0 조각은 각도를 못 만든다)", () => {
    const scene = computeChartScene(
      props({ chartType: "pie" }),
      [{ category: "A", value: 0 }],
      SIZE,
    );
    expect(scene.empty).toBe(true);
  });
});

describe("computeChartScene — 데이터 해석", () => {
  it("같은 (범주,시리즈) 중복 행은 합산한다", () => {
    const doubled = computeChartScene(
      props({ color: undefined, showAxis: false }),
      [
        { category: "A", value: 10 },
        { category: "A", value: 5 },
      ],
      SIZE,
    );
    const single = computeChartScene(
      props({ color: undefined, showAxis: false }),
      [{ category: "A", value: 15 }],
      SIZE,
    );
    expect(doubled.marks).toEqual(single.marks);
  });

  it("비수치 값은 0 이 아니라 '없음' — 막대가 안 생긴다", () => {
    const scene = computeChartScene(
      props({ color: undefined, showAxis: true }),
      [
        { category: "A", value: 10 },
        { category: "B", value: "oops" },
      ],
      SIZE,
    );
    const rects = scene.marks.filter((m) => m.kind === "rect");
    expect(rects).toHaveLength(1);
    // 범주 B 는 축에는 남는다 (사용자가 준 범주를 지우지 않는다)
    expect(scene.axes[0].ticks.map((t) => t.text)).toContain("B");
  });

  it("line — 값이 끊긴 구간에서 subpath 를 나눈다 (없는 추세 금지)", () => {
    const scene = computeChartScene(
      props({ chartType: "line", color: undefined, showAxis: false }),
      [
        { category: "A", value: 10 },
        { category: "B", value: "gap" },
        { category: "C", value: 20 },
      ],
      SIZE,
    );
    const path = scene.marks.find((m) => m.kind === "path");
    expect(path?.kind).toBe("path");
    // M 이 2개 = subpath 2개
    expect((path as { d: string }).d.match(/M /g)).toHaveLength(2);
  });

  it("파이는 범주가 색을 가른다 (조각마다 다른 seriesIndex)", () => {
    const scene = computeChartScene(
      props({ chartType: "pie", color: undefined }),
      [
        { category: "A", value: 1 },
        { category: "B", value: 2 },
        { category: "C", value: 3 },
      ],
      SIZE,
    );
    const indices = scene.marks
      .filter((m) => m.kind === "path")
      .map((m) => (m as { fillSeries?: number }).fillSeries);
    expect(indices).toEqual([0, 1, 2]);
  });

  it("파이 조각 하나뿐이면 전체 원 (A 명령 2개로 360°)", () => {
    const scene = computeChartScene(
      props({ chartType: "pie", color: undefined }),
      [{ category: "A", value: 5 }],
      SIZE,
    );
    const d = (scene.marks[0] as { d: string }).d;
    expect(d.match(/A /g)).toHaveLength(2);
  });

  it("팔레트 길이를 넘는 시리즈는 색을 순환한다", () => {
    const rows: ChartRow[] = [];
    for (let i = 0; i < 10; i++) {
      rows.push({ category: "A", value: i + 1, series: `S${i}` });
    }
    const scene = computeChartScene(props(), rows, SIZE, {
      ...CHART_DEFAULT_METRICS,
      seriesCount: 4,
    });
    const indices = scene.marks
      .filter((m) => m.kind === "rect")
      .map((m) => (m as { seriesIndex: number }).seriesIndex);
    expect(Math.max(...indices)).toBeLessThan(4);
    expect(indices.slice(0, 5)).toEqual([0, 1, 2, 3, 0]);
  });
});

// 표본을 뜬 때의 축 글자 · 점선 (기본값은 ADR-352 에서 12 · 4 4).
const SNAP = {
  ...CHART_DEFAULT_METRICS,
  fontSize: 11,
  gridDash: [2, 5] as const,
};
describe("computeChartScene — 스냅샷 (좌표 회귀 감시)", () => {
  it("bar / vertical / dodged", () => {
    expect(
      computeChartScene(props(), ROWS.slice(0, 3), SIZE, SNAP),
    ).toMatchSnapshot();
  });

  it("line / horizontal / grid+legend", () => {
    expect(
      computeChartScene(
        props({
          chartType: "line",
          orientation: "horizontal",
          gridLine: "dashed",
          showLegend: true,
        }),
        ROWS,
        SIZE,
        SNAP,
      ),
    ).toMatchSnapshot();
  });

  it("area / vertical / stacked", () => {
    expect(
      computeChartScene(
        props({ chartType: "area", stackType: "stacked" }),
        ROWS,
        SIZE,
        SNAP,
      ),
    ).toMatchSnapshot();
  });

  it("pie / legend right", () => {
    expect(
      computeChartScene(
        props({
          chartType: "pie",
          showLegend: true,
          legendPosition: "right",
        }),
        ROWS,
        SIZE,
        SNAP,
      ),
    ).toMatchSnapshot();
  });
});

describe("막대 · 격자의 그리기 값 (reaviz 대조 — 사용자 결정 2026-11-29)", () => {
  const rectsOf = (scene: ChartScene) =>
    scene.marks.filter(
      (m): m is Extract<Mark, { kind: "rect" }> => m.kind === "rect",
    );
  const MIXED: ChartRow[] = [
    { category: "Mon", value: 12, series: "A" },
    { category: "Tue", value: -8, series: "A" },
    { category: "Wed", value: 18, series: "A" },
  ];

  it("막대는 gradient 로 채운다 — 바닥선 쪽 0.3, 바닥선에서 80 % 지점부터 1", () => {
    const scene = computeChartScene(props({ chartType: "bar" }), MIXED, SIZE);
    const rects = rectsOf(scene);
    expect(rects).toHaveLength(3);
    const [mon, tue] = rects;
    // 양수 막대 — 아래 (바닥선) 가 옅다.
    expect(mon.fillGradient).toEqual({
      x1: mon.x,
      y1: r2(mon.y + mon.h),
      x2: mon.x,
      y2: mon.y,
      stops: [
        { offset: 0, opacity: 0.3 },
        { offset: 0.8, opacity: 1 },
      ],
    });
    // 음수 막대 — 위 (바닥선) 가 옅다.
    expect(tue.fillGradient?.stops.at(-1)).toEqual({ offset: 1, opacity: 0.3 });
    expect(tue.fillGradient?.stops[0]).toEqual({ offset: 0, opacity: 1 });
  });

  it("누적 막대의 칸마다 gradient — reaviz 누적 막대 (바닥선 쪽 끝 5 % 0.1 → 90 % 0.7) · 값 끝 선 3px 기본", () => {
    const scene = computeChartScene(
      props({ chartType: "bar", stackType: "stacked" }),
      ROWS,
      SIZE,
    );
    const rects = rectsOf(scene);
    for (const r of rects) {
      expect(r.fillGradient?.stops).toEqual([
        { offset: 0.05, opacity: 0.1 },
        { offset: 0.9, opacity: 0.7 },
      ]);
      // 세로 양수 칸 — 아래 끝 (바닥선 쪽) 에서 위로.
      expect(r.fillGradient?.y1).toBe(r2(r.y + r.h));
      expect(r.fillGradient?.y2).toBe(r.y);
    }
    const ranges = scene.marks.filter(
      (m) => m.kind === "path" && m.strokeSeries !== undefined,
    );
    expect(ranges).toHaveLength(rects.length);
    expect(ranges.every((m) => m.kind === "path" && m.strokeWidth === 3)).toBe(
      true,
    );
    // 끄면 없다 · 나란히 막대는 그전 그림 (끝 선 없음 · 면 gradient).
    const off = computeChartScene(
      props({ chartType: "bar", stackType: "stacked", rangeLines: false }),
      ROWS,
      SIZE,
    );
    expect(
      off.marks.some((m) => m.kind === "path" && m.strokeSeries !== undefined),
    ).toBe(false);
    const dodged = computeChartScene(props({ chartType: "bar" }), ROWS, SIZE);
    expect(
      dodged.marks.some(
        (m) => m.kind === "path" && m.strokeSeries !== undefined,
      ),
    ).toBe(false);
    for (const r of rectsOf(dodged))
      expect(r.fillGradient?.stops[0]).toEqual({ offset: 0, opacity: 0.3 });
  });

  it("가로 막대의 gradient 는 값 축 (가로) 방향", () => {
    const scene = computeChartScene(
      props({ chartType: "bar", orientation: "horizontal" }),
      ROWS,
      SIZE,
    );
    for (const r of rectsOf(scene)) {
      expect(r.fillGradient?.y1).toBe(r.fillGradient?.y2);
      expect(r.fillGradient?.x1).toBe(r.x);
      expect(r.fillGradient?.x2).toBe(r2(r.x + r.w));
    }
  });

  it("범주 사이 간격은 칸의 10 % (막대 = 칸의 90 %)", () => {
    const scene = computeChartScene(
      props({ chartType: "bar", color: undefined }),
      MIXED,
      SIZE,
    );
    const step = scene.plot.w / 3;
    for (const r of rectsOf(scene)) expect(r.w).toBeCloseTo(step * 0.9, 1);
  });

  // 값 라벨 (2026-11-29 판독 — 맨 위 막대 · 점의 라벨이 차트 상자 위에서 잘리고, 선 · 면 끝 점 라벨이 축 글자와
  //   겹쳤다). 라벨이 놓일 쪽에 모자란 자리만 그림 영역에서 뗀다 · 선 · 면 라벨은 그림 영역 안으로 민다.
  it.each([
    ["bar", "vertical"],
    ["line", "vertical"],
    ["area", "vertical"],
    ["bar", "horizontal"],
  ] as const)(
    "%s %s — 값 라벨이 차트 상자 안에 있다",
    (chartType, orientation) => {
      const scene = computeChartScene(
        props({
          chartType,
          orientation,
          showValueLabels: true,
          showDots: true,
        }),
        ROWS,
        SIZE,
      );
      const fontSize = CHART_DEFAULT_METRICS.fontSize;
      const values = scene.marks.filter(
        (m): m is Extract<Mark, { kind: "text" }> =>
          m.kind === "text" && m.role === "value",
      );
      expect(values.length).toBeGreaterThan(0);
      for (const t of values) {
        const w = approxTextWidth(t.text, fontSize);
        const left =
          t.anchor === "middle"
            ? t.x - w / 2
            : t.anchor === "end"
              ? t.x - w
              : t.x;
        const top =
          t.baseline === "bottom"
            ? t.y - fontSize
            : t.baseline === "middle"
              ? t.y - fontSize / 2
              : t.y;
        expect(top, `${t.text} top`).toBeGreaterThanOrEqual(0);
        // 상자 끝은 실제 숫자 글리프 폭 (Pretendard 0.61em, live 2026-11-29) 으로 본다 — 평균 근사보다 넓다.
        const glyph = t.text.length * fontSize * 0.61;
        const glyphLeft =
          t.anchor === "middle"
            ? t.x - glyph / 2
            : t.anchor === "end"
              ? t.x - glyph
              : t.x;
        expect(glyphLeft + glyph, `${t.text} box right`).toBeLessThanOrEqual(
          SIZE.width,
        );
        // 선 · 면 라벨은 그림 영역 가로 안 (축 글자 · 상자 끝과 겹치지 않게).
        if (chartType !== "bar") {
          expect(left, `${t.text} left`).toBeGreaterThanOrEqual(
            scene.plot.x - 0.01,
          );
          expect(left + w, `${t.text} right`).toBeLessThanOrEqual(
            scene.plot.x + scene.plot.w + 0.01,
          );
        }
      }
    },
  );

  // 판독 2026-11-30 — 라벨 자리를 그림 영역에서 미리 떼면 (1) 가로 막대가 가장 넓은 라벨만큼 늘 좁아지고 (2) 음수
  //   막대 라벨 (3) 집계 라벨 (접미 · 합) 은 자리를 몰라 밖으로 나갔다. 그림 영역은 그대로, 나가는 라벨만 뒤집는다.
  const glyphBox = (t: Extract<Mark, { kind: "text" }>, fontSize: number) => {
    const w = t.text.length * fontSize * 0.61;
    const left =
      t.anchor === "middle" ? t.x - w / 2 : t.anchor === "end" ? t.x - w : t.x;
    const top =
      t.baseline === "bottom"
        ? t.y - fontSize
        : t.baseline === "middle"
          ? t.y - fontSize / 2
          : t.y;
    return { left, right: left + w, top, bottom: top + fontSize };
  };
  const valueTexts = (scene: ChartScene) =>
    scene.marks.filter(
      (m): m is Extract<Mark, { kind: "text" }> =>
        m.kind === "text" && m.role === "value",
    );

  it.each([
    ["bar", "vertical"],
    ["bar", "horizontal"],
    ["line", "vertical"],
    ["area", "horizontal"],
  ] as const)(
    "%s %s — 값 라벨이 그림 영역을 줄이지 않는다",
    (chartType, orientation) => {
      const on = computeChartScene(
        props({ chartType, orientation, showValueLabels: true }),
        ROWS,
        SIZE,
      );
      const off = computeChartScene(
        props({ chartType, orientation, showValueLabels: false }),
        ROWS,
        SIZE,
      );
      expect(on.plot).toEqual(off.plot);
    },
  );

  it.each(["vertical", "horizontal"] as const)(
    "음수 막대 (%s) 의 값 라벨이 그림 영역 밖 (축 글자 쪽) 으로 나가지 않는다",
    (orientation) => {
      const rows: ChartRow[] = [
        { category: "Mon", value: -30, series: "A" },
        { category: "Tue", value: 12, series: "A" },
        { category: "Wed", value: -5, series: "A" },
      ];
      const scene = computeChartScene(
        props({ chartType: "bar", orientation, showValueLabels: true }),
        rows,
        SIZE,
      );
      const fontSize = CHART_DEFAULT_METRICS.fontSize;
      const texts = valueTexts(scene);
      expect(texts).toHaveLength(3);
      for (const t of texts) {
        const box = glyphBox(t, fontSize);
        if (orientation === "vertical")
          expect(box.bottom, t.text).toBeLessThanOrEqual(
            scene.plot.y + scene.plot.h + 0.01,
          );
        else
          expect(box.left, t.text).toBeGreaterThanOrEqual(scene.plot.x - 0.01);
      }
    },
  );

  // 판독 2026-11-30 (2) — 안 · 밖 어디에도 안 들어가는 라벨 (짧은 막대 · 긴 범주명 라벨) 이 상자를 넘었다.
  //   무작위 막대 · 선 · 산점도 (양 · 음 · 큰 수 · 범주명 라벨 × 방향 × 폭) 의 모든 값 라벨이 영역 안.
  it("무작위 — 값 라벨의 글리프가 라벨 영역 (위 0 · 오른쪽 상자 · 왼쪽 · 아래 그림 영역) 안", () => {
    let seed = 5;
    const rnd = () =>
      (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const fontSize = CHART_DEFAULT_METRICS.fontSize;
    const found: string[] = [];
    for (let trial = 0; trial < 300 && found.length < 5; trial++) {
      const nC = 2 + Math.floor(rnd() * 6);
      const scale = rnd() < 0.5 ? 1 : 100000;
      const rows: ChartRow[] = Array.from({ length: nC }, (_, ci) => ({
        category: rnd() < 0.3 ? `category-name-${ci}` : `c${ci}`,
        value: Math.round((rnd() * 140 - 40) * scale),
        series: "A",
      }));
      for (const chartType of ["bar", "line", "scatter"] as const)
        for (const orientation of ["vertical", "horizontal"] as const)
          for (const width of [180, 360]) {
            const size = { width, height: 160 };
            const scene = computeChartScene(
              props({
                chartType,
                orientation,
                showValueLabels: true,
                labelKey: rnd() < 0.3 ? "category" : "value",
              }),
              rows,
              size,
            );
            const p = scene.plot;
            for (const t of valueTexts(scene)) {
              const g = glyphBox(t, fontSize);
              const ok =
                g.top >= -0.01 &&
                g.bottom <= p.y + p.h + 0.01 &&
                g.left >= p.x - 0.01 &&
                g.right <= size.width + 0.01;
              if (!ok)
                found.push(
                  `${chartType} ${orientation} w${width} "${t.text}" ${JSON.stringify(g)} plot ${JSON.stringify(p)}`,
                );
            }
          }
    }
    expect(found).toEqual([]);
  });

  it("집계 (bucket 합 · 접미) 된 가로 막대의 값 라벨도 차트 상자 안", () => {
    const rows: ChartRow[] = Array.from({ length: 40 }, (_, i) => ({
      category: `c${i}`,
      value: 50 + ((i * 37) % 50),
      series: "A",
    }));
    const scene = computeChartScene(
      props({
        chartType: "bar",
        orientation: "horizontal",
        showValueLabels: true,
        budgetOverflow: "aggregate",
      }),
      rows,
      SIZE,
      { ...CHART_DEFAULT_METRICS, minSlot: 40 },
    );
    const fontSize = CHART_DEFAULT_METRICS.fontSize;
    const texts = valueTexts(scene);
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.some((t) => /\D/.test(t.text))).toBe(true);
    for (const t of texts)
      expect(glyphBox(t, fontSize).right, t.text).toBeLessThanOrEqual(
        SIZE.width,
      );
  });

  it.each(["bar", "line", "area"] as const)(
    "%s 의 격자선은 점선 (4 4)",
    (chartType) => {
      const scene = computeChartScene(
        props({ chartType, gridLine: "dashed" }),
        ROWS,
        SIZE,
      );
      const grid = scene.axes.flatMap((a) => a.grid);
      expect(grid.length).toBeGreaterThan(0);
      for (const line of grid) expect(line.dash).toEqual([4, 4]);
    },
  );
});

describe("누적 (shadcn stacked / stacked-expand 대조)", () => {
  const areaOf = (stackType: ChartProps["stackType"]) =>
    computeChartScene(
      props({ chartType: "area", stackType }),
      ROWS,
      SIZE,
    ).marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> => m.kind === "path",
    );

  it("area 는 누적 여부로 좌표가 갈린다 (겹쳐 그리기 ≠ 쌓기)", () => {
    const dodged = areaOf("dodged");
    const stacked = areaOf("stacked");
    expect(stacked).toHaveLength(dodged.length);
    expect(stacked.map((m) => m.d)).not.toEqual(dodged.map((m) => m.d));
  });

  it("누적 area 는 두 번째 시리즈가 첫 시리즈 위에서 시작한다", () => {
    const [first, second] = areaOf("stacked");
    // 아래 경계(뒤로 돌아오는 절반)의 y 가 첫 시리즈의 위 경계와 같은 값이어야 한다.
    const ys = (d: string) =>
      d
        .split(/[ML]\s*/)
        .filter(Boolean)
        .map((pair) => Number(pair.trim().split(/\s+/)[1]));
    const firstUpper = ys(first.d).slice(0, ROWS.length / 2);
    const secondLower = ys(second.d)
      .slice(ROWS.length / 2)
      .slice(0, 3)
      .reverse();
    expect(secondLower).toEqual(firstUpper);
  });

  it("expand 는 모든 범주 막대가 같은 길이가 된다 (비중 100%)", () => {
    const scene = computeChartScene(
      props({ chartType: "bar", stackType: "expand" }),
      ROWS,
      SIZE,
    );
    const totals = new Map<number, number>();
    for (const mark of scene.marks) {
      if (mark.kind !== "rect") continue;
      totals.set(mark.x, (totals.get(mark.x) ?? 0) + mark.h);
    }
    const values = [...totals.values()];
    expect(values.length).toBeGreaterThan(1);
    for (const v of values) expect(v).toBeCloseTo(values[0], 1);
  });

  it("expand 값 축 눈금은 0~100 이다", () => {
    const scene = computeChartScene(
      props({ chartType: "bar", stackType: "expand" }),
      ROWS,
      SIZE,
    );
    const valueAxis = scene.axes.find((a) => a.axis === "y");
    const labels = valueAxis?.ticks.map((t) => t.text) ?? [];
    expect(labels[0]).toBe("0");
    expect(labels[labels.length - 1]).toBe("100");
  });

  // line 은 값을 쌓지 않는다 (Recharts `Line` 에 stackId 없음) — 축만 누적 범위가 되면 선이 plot 밖에 놓인다
  //   (expand: 원래 값 1,235 가 0~100 축 위). radar (R8) 와 같이 `stackType` 을 읽지 않는다.
  it.each(["stacked", "expand"] as const)(
    "line 은 stackType=%s 을 읽지 않는다 — scene 이 dodged 와 같다",
    (stackType) => {
      const line = (type: ChartProps["stackType"]) =>
        computeChartScene(
          props({ chartType: "line", stackType: type, showValueLabels: true }),
          ROWS,
          SIZE,
        );
      expect(line(stackType)).toEqual(line("dodged"));
    },
  );

  // 사용자 결정 2026-11-29 — 선 · 면은 범주 축 끝에서 끝까지 (칸 가운데면 양옆에 반 칸씩 빈 띠가 남는다),
  //   선 3px, 면은 gradient 채우기 + 위 경계선.
  describe("선 · 면의 그리기 값", () => {
    const pathsOf = (scene: ChartScene) =>
      scene.marks.filter(
        (m): m is Extract<Mark, { kind: "path" }> => m.kind === "path",
      );
    const startX = (d: string) => Number(d.split(" ")[1]);

    it.each(["line", "area"] as const)(
      "%s 의 첫 점은 축 시작, 마지막 점은 축 끝이다",
      (chartType) => {
        const scene = computeChartScene(props({ chartType }), ROWS, SIZE);
        const { plot } = scene;
        for (const mark of pathsOf(scene)) {
          expect(mark.bbox.x).toBeCloseTo(plot.x, 1);
          expect(mark.bbox.x + mark.bbox.w).toBeCloseTo(plot.x + plot.w, 1);
        }
        // 눈금 글자는 축 안쪽으로 붙는다 — 첫 글자의 왼쪽 · 마지막 글자의 오른쪽이 축을 넘지 않는다.
        const ticks = scene.axes.find((a) => a.axis === "x")!.ticks;
        expect(ticks[0].x).toBeGreaterThan(plot.x);
        expect(ticks[ticks.length - 1].x).toBeLessThan(plot.x + plot.w);
        expect(ticks[1].x).toBeCloseTo(plot.x + plot.w / 2, 1);
      },
    );

    it("가로 선은 세로 축 끝에서 끝까지", () => {
      const scene = computeChartScene(
        props({ chartType: "line", orientation: "horizontal" }),
        ROWS,
        SIZE,
      );
      for (const mark of pathsOf(scene)) {
        expect(mark.bbox.y).toBeCloseTo(scene.plot.y, 1);
        expect(mark.bbox.y + mark.bbox.h).toBeCloseTo(
          scene.plot.y + scene.plot.h,
          1,
        );
      }
    });

    it("막대는 칸 가운데 그대로다 (첫 막대가 축 시작에 붙지 않는다)", () => {
      const scene = computeChartScene(props({ chartType: "bar" }), ROWS, SIZE);
      const rects = scene.marks.filter(
        (m): m is Extract<Mark, { kind: "rect" }> => m.kind === "rect",
      );
      expect(Math.min(...rects.map((r) => r.x))).toBeGreaterThan(scene.plot.x);
    });

    it("점이 하나인 선은 축 가운데에 놓인다", () => {
      const scene = computeChartScene(
        props({ chartType: "line" }),
        ROWS.filter((r) => r.category === "Mon"),
        SIZE,
      );
      for (const mark of pathsOf(scene))
        expect(startX(mark.d)).toBeCloseTo(scene.plot.x + scene.plot.w / 2, 1);
    });

    it("선 두께는 3 이고 (기본 metric), 다각형 · 점이 읽는 두께는 2 그대로다", () => {
      expect(CHART_DEFAULT_METRICS.lineWidth).toBe(3);
      expect(CHART_DEFAULT_METRICS.strokeWidth).toBe(2);
      for (const chartType of ["line", "area"] as const)
        for (const mark of pathsOf(
          computeChartScene(props({ chartType }), ROWS, SIZE),
        ))
          expect(mark.strokeWidth).toBe(3);
      expect(
        resolveChartMetrics({
          series: [],
          axis: "",
          grid: "",
          strokeWidth: 2,
          lineWidth: 5,
        }).lineWidth,
      ).toBe(5);
    });

    // (ADR-352, 사용자 결정 2026-12-25 — 면의 명암은 rule `chart.areaFill`: 값 쪽 끝 0.3 → 바닥선 0. 참조 area 처럼
    //  아래로 흐려진다. 그전은 reaviz 값 — 바닥 0.3 → 80 % 지점 1.)
    it("면은 gradient 로 채우고 (바닥선 0 → 값 쪽 끝 0.3) 선은 위 경계에만 긋는다", () => {
      const scene = computeChartScene(props({ chartType: "area" }), ROWS, SIZE);
      const areas = pathsOf(scene);
      expect(areas).toHaveLength(2);
      for (const mark of areas) {
        const { bbox } = mark;
        // 바닥 = bbox 아래끝 (부동소수 합이라 근사로 — 그림 영역 높이에 따라 마지막 자리가 흔들린다).
        expect(mark.fillGradient!.y1).toBeCloseTo(bbox.y + bbox.h, 6);
        expect(mark.fillGradient).toEqual({
          x1: bbox.x,
          y1: mark.fillGradient!.y1,
          x2: bbox.x,
          y2: bbox.y,
          stops: [
            { offset: 0, opacity: 0 },
            { offset: 1, opacity: 0.3 },
          ],
        });
        // 닫힌 면 path 의 앞부분 = 위 경계선 — 선 path 는 닫히지 않는다.
        expect(mark.d.endsWith(" Z")).toBe(true);
        expect(mark.strokeD).toBeDefined();
        expect(mark.d.startsWith(mark.strokeD!)).toBe(true);
        expect(mark.strokeD).not.toContain("Z");
      }
    });

    it("가로 면의 gradient 는 값 축 (가로) 방향이다", () => {
      const scene = computeChartScene(
        props({ chartType: "area", orientation: "horizontal" }),
        ROWS,
        SIZE,
      );
      for (const mark of pathsOf(scene)) {
        const g = mark.fillGradient!;
        expect(g.y1).toBe(g.y2);
        expect(g.x1).toBeCloseTo(mark.bbox.x, 1);
        expect(g.x2).toBeCloseTo(mark.bbox.x + mark.bbox.w, 1);
      }
    });

    // gradient 는 늘 값이 작은 쪽 끝 → 큰 쪽 끝이고, 불투명도는 바닥선 (0) 기준이다: 바닥선 0 →
    //   바닥선에서 가장 먼 끝 0.3. 바닥선 아래 (음수) 부분도 바닥선 쪽이 옅다.
    it("값이 모두 음수인 면은 바닥선 (위쪽 끝) 이 옅다", () => {
      const scene = computeChartScene(
        props({ chartType: "area" }),
        ROWS.map((r) => ({ ...r, value: -(r.value as number) })),
        SIZE,
      );
      for (const mark of pathsOf(scene)) {
        const g = mark.fillGradient!;
        expect(g.y1).toBeCloseTo(mark.bbox.y + mark.bbox.h, 1);
        expect(g.y2).toBeCloseTo(mark.bbox.y, 1);
        expect(g.stops).toEqual([
          { offset: 0, opacity: 0.3 },
          { offset: 1, opacity: 0 },
        ]);
      }
    });

    it("0 이 섞인 음수 면도 같다 (0 인 점 때문에 방향이 바뀌지 않는다)", () => {
      const scene = computeChartScene(
        props({ chartType: "area" }),
        ROWS.map((r) => ({
          ...r,
          value: r.category === "Tue" ? 0 : -(r.value as number),
        })),
        SIZE,
      );
      for (const mark of pathsOf(scene))
        expect(mark.fillGradient!.stops).toEqual([
          { offset: 0, opacity: 0.3 },
          { offset: 1, opacity: 0 },
        ]);
    });

    it("양 · 음이 섞인 면은 바닥선에서 양쪽으로 짙어진다", () => {
      const scene = computeChartScene(
        props({ chartType: "area" }),
        // A: 12 · −30 · 18, B: 20 · −8 · 25
        ROWS.map((r) => ({
          ...r,
          value: r.category === "Tue" ? -(r.value as number) : r.value,
        })),
        SIZE,
      );
      const ticks = scene.axes.find((a) => a.axis === "y")!.ticks;
      const lo = Number(ticks[0].text);
      const hi = Number(ticks[ticks.length - 1].text);
      const zeroY =
        scene.plot.y + scene.plot.h - ((0 - lo) / (hi - lo)) * scene.plot.h;
      for (const mark of pathsOf(scene)) {
        const { bbox } = mark;
        const g = mark.fillGradient!;
        expect(g.y1).toBeCloseTo(bbox.y + bbox.h, 1);
        expect(g.y2).toBeCloseTo(bbox.y, 1);
        const below = bbox.y + bbox.h - zeroY;
        const above = zeroY - bbox.y;
        expect(below).toBeGreaterThan(0);
        expect(above).toBeGreaterThan(0);
        const total = below + above;
        // 아래 끝 0.3 → 바닥선 0 → 위 끝 0.3.
        expect(g.stops.map((stop) => stop.opacity)).toEqual([0.3, 0, 0.3]);
        const offsets = g.stops.map((stop) => stop.offset);
        expect(offsets[0]).toBe(0);
        expect(offsets[1]).toBeCloseTo(below / total, 3);
        expect(offsets[2]).toBe(1);
      }
    });

    // 음수 누적 띠는 [0 에서 먼 쪽, 0 쪽] 이다 — 선 · 점 · 값 글자는 값이 바뀌는 쪽 (0 에서 먼 경계) 에
    //   놓는다. 0 쪽 경계에 그으면 첫 시리즈의 선이 0 선 위에 놓여 값의 변화가 보이지 않는다.
    it("음수 누적 면의 선은 0 에서 먼 경계를 따른다 (0 선이 아니다)", () => {
      const scene = computeChartScene(
        props({
          chartType: "area",
          stackType: "stacked",
          curve: "linear",
          showDots: true,
          showValueLabels: true,
        }),
        ROWS.map((r) => ({ ...r, value: -(r.value as number) })),
        SIZE,
      );
      const ticks = scene.axes.find((a) => a.axis === "y")!.ticks;
      const lo = Number(ticks[0].text);
      const hi = Number(ticks[ticks.length - 1].text);
      const yOf = (v: number) =>
        scene.plot.y + scene.plot.h - ((v - lo) / (hi - lo)) * scene.plot.h;
      const areas = pathsOf(scene).filter((m) => m.fillGradient);
      expect(areas).toHaveLength(2);
      const lineYs = (d: string) =>
        d
          .split(/[ML]/)
          .filter((part) => part.trim() !== "")
          .map((part) => Number(part.trim().split(/\s+/)[1]));
      // A = −12 · −30 · −18 (첫 시리즈 — 0 쪽 경계는 0 선), B 는 그 아래 (−32 · −38 · −43).
      expect(lineYs(areas[0].strokeD!).map((y) => Math.round(y))).toEqual(
        [-12, -30, -18].map((v) => Math.round(yOf(v))),
      );
      expect(lineYs(areas[1].strokeD!).map((y) => Math.round(y))).toEqual(
        [-32, -38, -43].map((v) => Math.round(yOf(v))),
      );
      // 옅은 쪽은 0 쪽 (위쪽 끝) 이다.
      for (const mark of areas)
        expect(mark.fillGradient!.stops).toEqual([
          { offset: 0, opacity: 0.3 },
          { offset: 1, opacity: 0 },
        ]);
      // 값 글자는 선 (0 에서 먼 경계) 위에 놓인다 — 첫 시리즈의 첫 글자.
      const labels = scene.marks.filter(
        (m): m is Extract<Mark, { kind: "text" }> => m.kind === "text",
      );
      expect(labels[0].y).toBeCloseTo(yOf(-12) - 6, 0);
    });

    // 부호가 바뀌는 누적 면 — 한 시리즈의 쌓이는 기준이 양수 더미 ↔ 음수 더미로 넘어가는 구간에서 다른
    //   시리즈의 띠와 겹치면 안 된다 (0 을 지나는 자리에 점을 끼워 그 앞 · 뒤를 각자의 부호로 쌓는다).
    describe("부호가 바뀌는 누적 면은 겹치지 않는다", () => {
      /** 닫힌 면 path (linear) → run 마다 위 · 아래 경계 꺾은선 (화면 좌표). */
      const runsOf = (d: string) =>
        d
          .split("M")
          .filter((part) => part.trim() !== "")
          .map((part) => {
            const nums = part
              .replace(/[LZ]/g, " ")
              .trim()
              .split(/\s+/)
              .map(Number);
            const pts: { x: number; y: number }[] = [];
            for (let i = 0; i + 1 < nums.length; i += 2)
              pts.push({ x: nums[i], y: nums[i + 1] });
            const half = pts.length / 2;
            return {
              upper: pts.slice(0, half),
              lower: pts.slice(half).reverse(),
            };
          });
      const yAt = (line: { x: number; y: number }[], x: number) => {
        for (let i = 0; i + 1 < line.length; i++) {
          const a = line[i],
            b = line[i + 1];
          if (x >= Math.min(a.x, b.x) - 1e-6 && x <= Math.max(a.x, b.x) + 1e-6)
            return b.x === a.x
              ? a.y
              : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
        }
        return null;
      };
      /** 시리즈 띠끼리 겹치는 최대 두께 (px). */
      const worstOverlap = (scene: ChartScene) => {
        const bands = pathsOf(scene)
          .filter((m) => m.fillGradient)
          .map((m) => runsOf(m.d));
        let worst = 0;
        for (let x = scene.plot.x; x <= scene.plot.x + scene.plot.w; x += 1) {
          const spans = bands.map((runs) => {
            for (const run of runs) {
              const u = yAt(run.upper, x),
                l = yAt(run.lower, x);
              if (u !== null && l !== null)
                return [Math.min(u, l), Math.max(u, l)];
            }
            return null;
          });
          for (let i = 0; i < spans.length; i++)
            for (let j = i + 1; j < spans.length; j++) {
              const a = spans[i],
                b = spans[j];
              if (!a || !b) continue;
              worst = Math.max(
                worst,
                Math.min(a[1], b[1]) - Math.max(a[0], b[0]),
              );
            }
        }
        return worst;
      };
      const rowsOf = (a: number[], b: number[], c?: number[]): ChartRow[] =>
        [a, b, c].flatMap((vals, si) =>
          vals
            ? vals.map((value, ci) => ({
                category:
                  ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][ci] ??
                  `c${ci}`,
                value,
                series: ["A", "B", "C"][si],
              }))
            : [],
        );
      it.each([
        ["A 양수 · B 가 + → −", rowsOf([10, 10, 10], [5, -5, 5])],
        ["A 가 + → − · B 양수", rowsOf([10, -10, 10], [5, 5, 5])],
        ["둘 다 부호가 바뀜", rowsOf([10, -10, 6], [-4, 8, -12])],
        ["세 시리즈", rowsOf([6, -6, 6], [-3, 9, -9], [4, 4, -4])],
        [
          "0 을 지나 음수로 (값 0 인 범주)",
          rowsOf([-10, -10, -10], [0, -5, 5]),
        ],
        ["0 에서 양수로", rowsOf([10, 10, 10], [-5, 0, 5])],
      ])(
        "%s — 띠끼리 겹치지 않는다 (stacked · expand × linear · monotone)",
        (_name, rows) => {
          for (const stackType of ["stacked", "expand"] as const)
            for (const curve of ["linear", "monotone"] as const) {
              const scene = computeChartScene(
                props({ chartType: "area", stackType, curve }),
                rows,
                SIZE,
              );
              // monotone 은 부호가 바뀌면 촘촘한 꺾은선이라 (`C` 없음) 같은 판정으로 잰다.
              for (const mark of pathsOf(scene).filter((m) => m.fillGradient))
                expect(mark.d, `${stackType} ${curve}`).not.toContain("C");
              expect(
                worstOverlap(scene),
                `${stackType} ${curve}`,
              ).toBeLessThanOrEqual(0.5);
            }
        },
      );

      it("부호가 안 바뀌는 monotone 누적 면은 곡선 그대로다", () => {
        const scene = computeChartScene(
          props({ chartType: "area", stackType: "stacked", curve: "monotone" }),
          ROWS,
          SIZE,
        );
        for (const mark of pathsOf(scene).filter((m) => m.fillGradient))
          expect(mark.d).toContain("C");
      });

      // 무작위 (결측 · 값 0 포함) — expand + monotone 은 0 지점 근사의 잔여가 합이 작은 점에서 불어나 띠가
      //   뒤집혔다 (판독 2026-11-29). 고정 seed 라 결정적이다.
      it("무작위 데이터 400 묶음 — stacked · expand × linear · monotone · step 모두 겹치지 않는다", () => {
        let seed = 7;
        const rnd = () =>
          (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
        const found: string[] = [];
        for (let trial = 0; trial < 400; trial++) {
          const nS = 2 + Math.floor(rnd() * 3);
          const nC = 3 + Math.floor(rnd() * 4);
          const rows: ChartRow[] = [];
          for (let si = 0; si < nS; si++)
            for (let ci = 0; ci < nC; ci++) {
              const r = rnd();
              if (r < 0.08) continue;
              const value = r < 0.16 ? 0 : Math.round(rnd() * 40 - 20);
              rows.push({ category: `c${ci}`, value, series: `s${si}` });
            }
          for (const stackType of ["stacked", "expand"] as const)
            for (const curve of ["linear", "monotone", "step"] as const) {
              const scene = computeChartScene(
                props({ chartType: "area", stackType, curve }),
                rows,
                SIZE,
              );
              // 곡선 (C) · 계단은 꺾은선 판정으로 잴 수 없다 — 부호가 바뀌는 monotone 은 꺾은선이다.
              if (pathsOf(scene).some((m) => /[C]/.test(m.d))) continue;
              if (curve === "step") continue;
              const w = worstOverlap(scene);
              if (w > 0.5)
                found.push(`${trial} ${stackType} ${curve} ${w.toFixed(1)}`);
            }
        }
        expect(found).toEqual([]);
      });

      // 두 시리즈가 같은 자리에서 0 을 지나면 (비례하는 값) 그 점의 합이 0 이다. 비율은 앞 · 뒤에서 일정하므로
      //   (B = k·A → A 1/(1+k), B k/(1+k)) expand 의 띠 두께도 어디서나 일정해야 한다 — 그 점에서 0 으로 접히거나
      //   (판독 2026-11-29: 108px), 각자 찾은 0 지점의 부동소수 어긋남으로 한 시리즈만 100 % 로 튀면 안 된다.
      it.each([
        ["linear", 1],
        ["linear", 3],
        ["linear", 11],
        ["monotone", 1],
        ["monotone", 3],
        ["monotone", 11],
        ["monotone", 7],
      ] as const)(
        "expand + %s — 비례하는 두 시리즈 (k = %s) 의 띠 두께가 0 을 지나는 자리에서도 일정하다",
        (curve, k) => {
          const base = [-17, 5, 12, -6, 13];
          const scene = computeChartScene(
            props({ chartType: "area", stackType: "expand", curve }),
            rowsOf(
              base,
              base.map((v) => v * k),
            ),
            SIZE,
          );
          const areas = pathsOf(scene).filter((m) => m.fillGradient);
          expect(areas).toHaveLength(2);
          // 100 % 의 픽셀 — 양 · 음이 섞인 expand 축은 −100 ~ 100 이다.
          const ticks = scene.axes.find((a) => a.axis === "y")!.ticks;
          const span =
            Number(ticks[ticks.length - 1].text) - Number(ticks[0].text);
          const px100 = (100 * scene.plot.h) / span;
          const want = [1 / (1 + k), k / (1 + k)].map((f) => f * px100);
          areas.forEach((mark, si) => {
            for (const run of runsOf(mark.d))
              run.upper.forEach((u, i) =>
                expect(
                  Math.abs(u.y - run.lower[i].y),
                  `s${si} x ${u.x}`,
                ).toBeCloseTo(want[si], -0.5),
              );
          });
        },
      );

      // 0 근처 잔여 보정은 그 시리즈 자신의 크기 기준이다 — 큰 시리즈와 같이 있어도 작은 시리즈의 실제 값을
      //   지우지 않는다 (판독 2026-11-29: 구간 최대값 기준이라 B 5e-5 가 A 1000 옆에서 0 이 되어 띠가 사라졌다).
      it("expand — 큰 시리즈가 0 을 지나는 자리에서 작은 시리즈가 100 % 다 (작은 값을 지우지 않는다)", () => {
        const scene = computeChartScene(
          props({ chartType: "area", stackType: "expand", curve: "linear" }),
          rowsOf([1000, -1000, 1000], [5e-5, 5e-5, 5e-5]),
          SIZE,
        );
        const ticks = scene.axes.find((a) => a.axis === "y")!.ticks;
        const span =
          Number(ticks[ticks.length - 1].text) - Number(ticks[0].text);
        const px100 = (100 * scene.plot.h) / span;
        const b = pathsOf(scene).filter((m) => m.fillGradient)[1];
        // A 가 0 을 지나는 자리 (Mon · Tue 사이 가운데) 의 B 띠 두께 = 100 %.
        const crossX = scene.plot.x + scene.plot.w / 4;
        const thickness = runsOf(b.d)
          .flatMap((run) =>
            run.upper.map((u, i) => ({
              x: u.x,
              t: Math.abs(u.y - run.lower[i].y),
            })),
          )
          .filter((p) => Math.abs(p.x - crossX) < 0.5)
          .map((p) => p.t);
        expect(thickness.length).toBeGreaterThan(0);
        expect(Math.max(...thickness)).toBeCloseTo(px100, 0);
      });

      // 0 지점이 표본 자리 (곡선 구간의 1/16 칸) 에 부동소수만큼 붙으면 그 표본 자리를 0 지점으로 본다 — 따로 두면
      //   폭 1e-13 의 구간이 생기고, 거기서 두 비례 시리즈의 값이 부동소수 잡음이라 한쪽이 0 % · 100 % 로 튄다.
      it.each([7, 11])(
        "expand monotone — 0 지점이 표본 자리에 붙어도 (k = %s) 띠 두께가 일정하다",
        (k) => {
          // Tue → Wed 구간이 거의 대칭이라 0 지점이 가운데 표본 자리 (t = 0.5) 에서 1e-13 쯤 떨어진다.
          const base = [-10, -5, 5.000000000001, 10];
          const scene = computeChartScene(
            props({
              chartType: "area",
              stackType: "expand",
              curve: "monotone",
            }),
            rowsOf(
              base,
              base.map((v) => v * k),
            ),
            SIZE,
          );
          const ticks = scene.axes.find((x) => x.axis === "y")!.ticks;
          const span =
            Number(ticks[ticks.length - 1].text) - Number(ticks[0].text);
          const px100 = (100 * scene.plot.h) / span;
          const want = [1 / (1 + k), k / (1 + k)].map((f) => f * px100);
          pathsOf(scene)
            .filter((m) => m.fillGradient)
            .forEach((mark, si) => {
              for (const run of runsOf(mark.d))
                run.upper.forEach((u, i) =>
                  expect(
                    Math.abs(u.y - run.lower[i].y),
                    `s${si} x ${u.x}`,
                  ).toBeCloseTo(want[si], -0.5),
                );
            });
        },
      );

      // 무작위 비례 시리즈 (B = k·A, 정수 · 소수, 값 0 인 범주 포함) × 세 크기 × linear · monotone — expand 띠 두께가
      //   어디서나 일정하다. 0 지점이 표본 자리에 붙거나 (폭 0 구간), 두 0 지점이 부동소수만큼 어긋나거나, 값이 모두
      //   0 인 범주에서 비율이 0 % · 100 % 로 튀면 안 된다 (판독 2026-11-29). 고정 seed.
      it("무작위 비례 시리즈 2,000 묶음 — expand 띠 두께가 어디서나 일정하다", () => {
        let seed = 101;
        const rnd = () =>
          (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
        const found: string[] = [];
        for (let trial = 0; trial < 2000 && found.length < 4; trial++) {
          const nC = 3 + Math.floor(rnd() * 6);
          const decimals = rnd() < 0.5;
          const base = Array.from({ length: nC }, () => {
            const v = rnd() * 40 - 20;
            return decimals ? Math.round(v * 100) / 100 : Math.round(v) || 3;
          });
          const k = rnd() < 0.5 ? 11 : 1 + Math.floor(rnd() * 15);
          const rows: ChartRow[] = base.flatMap((v, ci) => [
            { category: `c${ci}`, value: v, series: "A" },
            { category: `c${ci}`, value: v * k, series: "B" },
          ]);
          for (const size of [
            SIZE,
            { width: 640, height: 360 },
            { width: 1200, height: 600 },
          ])
            for (const curve of ["linear", "monotone"] as const) {
              const scene = computeChartScene(
                props({ chartType: "area", stackType: "expand", curve }),
                rows,
                size,
              );
              const areas = pathsOf(scene).filter((m) => m.fillGradient);
              // 부호가 안 바뀌면 곡선 (C) — 그 경우는 이 판정 밖이다.
              if (areas.some((m) => m.d.includes("C"))) continue;
              const ticks = scene.axes.find((x) => x.axis === "y")!.ticks;
              const span =
                Number(ticks[ticks.length - 1].text) - Number(ticks[0].text);
              const px100 = (100 * scene.plot.h) / span;
              const want = [1 / (1 + k), k / (1 + k)].map((f) => f * px100);
              areas.forEach((mark, si) => {
                for (const run of runsOf(mark.d))
                  run.upper.forEach((u, i) => {
                    const t = Math.abs(u.y - run.lower[i].y);
                    if (Math.abs(t - want[si]) > 1.5)
                      found.push(
                        `${trial} ${size.width} ${curve} k${k} s${si} x${u.x} ${t.toFixed(1)}≠${want[si].toFixed(1)} base ${base}`,
                      );
                  });
              });
            }
        }
        expect(found).toEqual([]);
      });

      // 축은 누적 면이 실제로 그리는 값 (0 지점 · 곡선 표본 · 합 0 인 점의 비율) 을 모두 담는다 — 범주 점 누적만으로
      //   잡으면 면이 플롯 밖으로 나갔다 (판독 2026-11-29: 181px). 값 0 범주 · 결측이 많은 무작위 3,000 묶음, 고정 seed.
      it("무작위 3,000 묶음 — 축 범위가 누적 면의 모든 점을 담는다 (stacked · expand × linear · monotone)", () => {
        let seed = 5;
        const rnd = () =>
          (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
        const found: string[] = [];
        for (let trial = 0; trial < 3000 && found.length < 4; trial++) {
          const nS = 1 + Math.floor(rnd() * 3);
          const nC = 3 + Math.floor(rnd() * 5);
          const zero = new Set(
            Array.from({ length: nC }, (_, ci) => ci).filter(() => rnd() < 0.3),
          );
          const rows: ChartRow[] = [];
          for (let si = 0; si < nS; si++)
            for (let ci = 0; ci < nC; ci++) {
              if (rnd() < 0.08) continue;
              rows.push({
                category: `c${ci}`,
                value: zero.has(ci) ? 0 : Math.round(rnd() * 40 - 20),
                series: `s${si}`,
              });
            }
          for (const stackType of ["stacked", "expand"] as const)
            for (const curve of ["linear", "monotone"] as const) {
              const p = props({ chartType: "area", stackType, curve });
              const grid = buildSeriesGrid(rows, p, 8);
              if (grid.series.length < 2) continue;
              const [lo, hi] = chartValueTicks(p, grid, stackType).domain;
              const ext = stackedAreaExtent(grid, stackType, curve);
              if (ext.length && (ext[0] < lo - 1e-9 || ext[1] > hi + 1e-9))
                found.push(
                  `${trial} ${stackType} ${curve} [${ext}] ⊄ [${lo}, ${hi}]`,
                );
            }
        }
        expect(found).toEqual([]);
      });

      // 축에 넣는 값은 실제로 그리는 것만 — 부호가 안 바뀌는 monotone 누적 면은 촘촘한 표본을 그리지 않으므로 (곡선
      //   그대로) 그 표본의 합 (100 을 넘을 수 있다) 이 `valueMax` 를 무효화하면 안 된다 (판독 2026-11-29: 축 120).
      it("부호가 안 바뀌는 monotone 누적 면 — valueMax 100 이 그대로다", () => {
        const a = [20, 20, 33, 51, 27];
        const b = [18, 1, 24, 49, 51];
        const scene = computeChartScene(
          props({
            chartType: "area",
            stackType: "stacked",
            curve: "monotone",
            valueMax: 100,
          }),
          rowsOf(a, b),
          SIZE,
        );
        const ticks = scene.axes.find((x) => x.axis === "y")!.ticks;
        expect(Number(ticks[ticks.length - 1].text)).toBe(100);
      });

      // 부호가 바뀌는 monotone 누적 면 — 축은 그리는 표본만 잰다 (표본 수 = 범주 수로만, 그리기와 같다). 그린 값이
      //   100 이하면 `valueMax: 100` 이 그대로다 (판독 2026-11-29: 좁은 폭에서 그리지 않는 표본이 축을 120 으로).
      //   무작위 4,000 묶음 × 네 폭, 고정 seed.
      it("부호가 바뀌는 monotone 누적 면 — 그린 값이 100 이하면 valueMax 100 이 그대로다", () => {
        let seed = 13;
        const rnd = () =>
          (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
        const found: string[] = [];
        for (let trial = 0; trial < 4000 && found.length < 3; trial++) {
          const nC = 3 + Math.floor(rnd() * 5);
          const a = Array.from({ length: nC }, () =>
            Math.min(100, Math.round(rnd() * 140 - 40)),
          );
          const b = a.map((v) => {
            const r = Math.round(rnd() * 140 - 40);
            return Math.max(0, v) + Math.max(0, r) > 100
              ? Math.min(r, 100 - Math.max(0, v))
              : r;
          });
          const rows: ChartRow[] = a.flatMap((v, ci) => [
            { category: `c${ci}`, value: v, series: "A" },
            { category: `c${ci}`, value: b[ci], series: "B" },
          ]);
          for (const width of [160, 200, 320, 640]) {
            const scene = computeChartScene(
              props({
                chartType: "area",
                stackType: "stacked",
                curve: "monotone",
                valueMax: 100,
              }),
              rows,
              { width, height: 240 },
            );
            const ticks = scene.axes.find((x) => x.axis === "y")!.ticks;
            const lo = Number(ticks[0].text);
            const hi = Number(ticks[ticks.length - 1].text);
            if (hi === 100) continue;
            const ys = pathsOf(scene)
              .filter((m) => m.fillGradient)
              .flatMap((m) =>
                (m.d.match(/-?\d+(\.\d+)?/g) ?? [])
                  .map(Number)
                  .filter((_, i) => i % 2 === 1),
              );
            const drawnMax =
              lo +
              ((scene.plot.y + scene.plot.h - Math.min(...ys)) / scene.plot.h) *
                (hi - lo);
            if (drawnMax <= 100 + 1e-6)
              found.push(
                `w${width} hi ${hi} drawn ${drawnMax.toFixed(2)} A ${a} B ${b}`,
              );
          }
        }
        expect(found).toEqual([]);
      });

      // 시간 축 — 그리기와 축 범위가 같은 곡선을 쓴다. 화면 x 는 0.01px 로 반올림돼 (`positionBand`) 그 자리로
      //   곡선을 구하면 epoch 로 구한 축 범위와 값이 갈렸다 (판독 2026-11-29: `valueMax: 100` 이 120 으로).
      //   보간 자리는 두 쪽 모두 epoch (`stackedAreaDense`) — 그린 표본의 최대 · 최소 = 축 범위.
      it("시간 축 monotone 누적 면 — 그린 표본의 범위 = 축 범위 (반올림한 화면 x 로 곡선을 구하지 않는다)", () => {
        let seed = 21;
        const rnd = () =>
          (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
        const found: string[] = [];
        for (let trial = 0; trial < 300 && found.length < 3; trial++) {
          const nC = 3 + Math.floor(rnd() * 8);
          let day = 0;
          const days = Array.from(
            { length: nC },
            () => (day += 1 + Math.floor(rnd() * 5)),
          );
          const rows: ChartRow[] = days.flatMap((d) => {
            const date = new Date(Date.UTC(2026, 0, d))
              .toISOString()
              .slice(0, 10);
            return [
              { date, value: Math.round(rnd() * 140 - 40), series: "A" },
              { date, value: Math.round(rnd() * 140 - 40), series: "B" },
            ];
          });
          const p = props({
            chartType: "area",
            dimension: "date",
            metric: "value",
            dimensionScale: "time",
            stackType: "stacked",
            curve: "monotone",
          });
          for (const width of [160, 333, 640]) {
            const size = { width, height: 240 };
            const dom = resolveChartData(
              rows,
              p,
              CHART_DEFAULT_METRICS.seriesCount,
              {
                size,
                metrics: CHART_DEFAULT_METRICS,
                windowStart: 0,
              },
            );
            const extent = stackedAreaExtent(dom.grid, "stacked", "monotone");
            if (extent.length === 0) continue;
            const runs = resolveAreaStack(
              dom.grid,
              "stacked",
              "monotone",
            )!.runs!;
            const ends = runs
              .flat(2)
              .flatMap((n) => [n.range.from, n.range.to]);
            const drawn = [Math.min(...ends), Math.max(...ends)];
            if (
              Math.abs(drawn[0] - extent[0]) > 1e-9 ||
              Math.abs(drawn[1] - extent[1]) > 1e-9
            )
              found.push(
                `w${width} drawn ${drawn} extent ${extent} days ${days}`,
              );
          }
        }
        expect(found).toEqual([]);
      });

      // 그리는 값으로 축을 넓힐 때 부동소수 (100.0000000001 %) 가 눈금을 한 칸 늘리면 안 된다 — expand 는 ±100 을
      //   넘지 않는다 (판독 수리 중 live 2026-11-29: 축이 ±150 으로 넓어져 띠가 30 → 20 px).
      it.each(["linear", "monotone"] as const)(
        "expand + %s — 양 · 음이 섞인 비례 데이터의 축은 −100 ~ 100 이다",
        (curve) => {
          const base = [-3.58, -12.98, 11.92, -8.05, 0, 1.4, -1.22];
          const scene = computeChartScene(
            props({ chartType: "area", stackType: "expand", curve }),
            rowsOf(
              base,
              base.map((v) => v * 11),
            ),
            SIZE,
          );
          const ticks = scene.axes.find((x) => x.axis === "y")!.ticks;
          expect(Number(ticks[0].text)).toBe(-100);
          expect(Number(ticks[ticks.length - 1].text)).toBe(100);
        },
      );

      // 값이 모두 0 인 범주의 비율 (expand) = 이 구간의 이웃 범주 비율 — 곡선의 극한은 범주 비율과 무관한 값이
      //   된다 (판독 2026-11-29: 비율이 틀림).
      it.each(["linear", "monotone"] as const)(
        "expand + %s — 값이 모두 0 인 범주는 왼쪽 · 오른쪽 이웃 범주의 비율이다",
        (curve) => {
          const rows: ChartRow[] = [
            { category: "c0", value: 11, series: "s0" },
            { category: "c1", value: 0, series: "s0" },
            { category: "c2", value: 16, series: "s0" },
            { category: "c0", value: -8, series: "s1" },
            { category: "c1", value: 0, series: "s1" },
            { category: "c2", value: -9, series: "s1" },
            { category: "c0", value: -2, series: "s2" },
            { category: "c1", value: 0, series: "s2" },
          ];
          const grid = buildSeriesGrid(
            rows,
            props({ chartType: "area", stackType: "expand", curve }),
            8,
          );
          const runs = stackedAreaRuns(
            grid,
            "expand",
            curve === "monotone"
              ? { along: (ci) => ci, samples: () => 16 }
              : undefined,
          );
          const at = (si: number, side: "left" | "right") => {
            const nodes = runs[si].flat().filter((n) => n.categoryIndex === 1);
            const n = side === "left" ? nodes[0] : nodes[nodes.length - 1];
            return Math.round((n.range.to - n.range.from) * 10) / 10;
          };
          // 왼쪽 = c0 비율 (11 · −8 · −2 → 52.4 · 38.1 · 9.5 %), 오른쪽 = c2 비율 (16 · −9 → 64 · 36 %, s2 는 c2 없음).
          expect([at(0, "left"), at(1, "left"), at(2, "left")]).toEqual([
            52.4, 38.1, 9.5,
          ]);
          expect([at(0, "right"), at(1, "right")]).toEqual([64, 36]);
        },
      );

      // 0 으로 보는 것은 그 자리를 0 지점으로 가진 시리즈뿐이다 — 크기 기준으로 「0 근처」 를 지우면 실제 값이
      //   같은 두 시리즈 중 끝값이 큰 쪽만 지워진다 (판독 2026-11-29: 0 % · 100 %).
      it("expand — C 가 0 을 지나는 자리에서 값이 같은 A · B 는 50 % 씩이다", () => {
        // A 1000 → −1000 (그 자리 값 1e-4), B 1e-4 고정, C 가 그 자리 (t = 0.49999995) 에서 0 을 지난다.
        const scene = computeChartScene(
          props({ chartType: "area", stackType: "expand", curve: "linear" }),
          [
            { category: "Mon", value: 1000, series: "A" },
            { category: "Tue", value: -1000, series: "A" },
            { category: "Mon", value: 1e-4, series: "B" },
            { category: "Tue", value: 1e-4, series: "B" },
            { category: "Mon", value: 0.49999995, series: "C" },
            { category: "Tue", value: -0.50000005, series: "C" },
          ],
          SIZE,
        );
        const crossX = scene.plot.x + scene.plot.w * 0.49999995;
        const thicknessAt = (mark: Extract<Mark, { kind: "path" }>) =>
          runsOf(mark.d)
            .flatMap((run) =>
              run.upper.map((u, i) => ({
                x: u.x,
                t: Math.abs(u.y - run.lower[i].y),
              })),
            )
            .filter((p) => Math.abs(p.x - crossX) < 0.01)
            .map((p) => p.t);
        const [a, b] = pathsOf(scene).filter((m) => m.fillGradient);
        const ta = thicknessAt(a);
        const tb = thicknessAt(b);
        expect(ta.length).toBeGreaterThan(0);
        expect(tb.length).toBeGreaterThan(0);
        // 창 안의 첫 점 = C 의 0 지점 (바로 뒤 1e-5 px 옆이 A 의 0 지점 — 거기서는 B 가 100 % 가 맞다).
        //   C 의 0 지점에서 A · B 는 같은 값이라 50 % 씩.
        expect(ta[0]).toBeCloseTo(tb[0], 0);
        expect(ta[0]).toBeGreaterThan(1);
      });

      // 범주 점은 그 범주의 실제 부호로 쌓인다 — 0 지점이 범주에 아주 가까워도 (1e-9 안) 그 범주의 값을 지우지
      //   않는다 (판독 2026-11-29: 마지막 범주의 50 % · 50 % 가 0 % · 100 %).
      it("expand — 0 지점이 마지막 범주에 아주 가까워도 그 범주는 실제 비율이다", () => {
        const scene = computeChartScene(
          props({ chartType: "area", stackType: "expand", curve: "linear" }),
          [
            { category: "Mon", value: 1, series: "A" },
            { category: "Tue", value: -1e-10, series: "A" },
            { category: "Mon", value: 1, series: "B" },
            { category: "Tue", value: 1e-10, series: "B" },
          ],
          SIZE,
        );
        const ticks = scene.axes.find((a) => a.axis === "y")!.ticks;
        const span =
          Number(ticks[ticks.length - 1].text) - Number(ticks[0].text);
        const px100 = (100 * scene.plot.h) / span;
        const endX = scene.plot.x + scene.plot.w;
        // 마지막 범주 (Tue) — A −50 %, B +50 % (두 띠 모두 50 % 두께).
        for (const mark of pathsOf(scene).filter((m) => m.fillGradient)) {
          const at = runsOf(mark.d)
            .flatMap((run) =>
              run.upper.map((u, i) => ({
                x: u.x,
                t: Math.abs(u.y - run.lower[i].y),
              })),
            )
            .filter((p) => Math.abs(p.x - endX) < 0.01);
          expect(at.length).toBeGreaterThan(0);
          expect(at[at.length - 1].t).toBeCloseTo(px100 / 2, 0);
        }
      });

      // 값 0 인 범주는 이웃 부호로 쌓인다 — 점 · 값 글자도 그 자리 (면 위) 에 놓인다.
      it("값 0 인 범주의 점 · 값 글자는 면 위에 있다 (0 선이 아니다)", () => {
        const scene = computeChartScene(
          props({
            chartType: "area",
            stackType: "stacked",
            curve: "linear",
            showDots: true,
            showValueLabels: true,
          }),
          // A −6 · −6 · −6, B −4 · 0 · −4 — B 의 0 은 음수 더미 (A 아래, −6) 에 쌓인다.
          rowsOf([-6, -6, -6], [-4, 0, -4]),
          SIZE,
        );
        const ticks = scene.axes.find((a) => a.axis === "y")!.ticks;
        const lo = Number(ticks[0].text);
        const hi = Number(ticks[ticks.length - 1].text);
        const yOf = (v: number) =>
          scene.plot.y + scene.plot.h - ((v - lo) / (hi - lo)) * scene.plot.h;
        const b = pathsOf(scene).filter((m) => m.fillGradient)[1];
        const tue = scene.plot.x + scene.plot.w / 2;
        // B 의 Tue 점 (두께 0) 은 −6 자리.
        const dots = pathsOf(scene).filter(
          (m) => m.d.includes(" A ") && m.fillSeries === 1,
        );
        expect(dots).toHaveLength(1);
        const centers = [...dots[0].d.matchAll(/M ([\d.]+) ([\d.]+)/g)].map(
          (m) => ({ x: Number(m[1]) + 3.2, y: Number(m[2]) }),
        );
        const tueDot = centers.find((c) => Math.abs(c.x - tue) < 1)!;
        expect(tueDot.y).toBeCloseTo(yOf(-6), 0);
        expect(b.strokeD).toContain(` ${Math.round(yOf(-6) * 100) / 100}`);
        const label = scene.marks.find(
          (m): m is Extract<Mark, { kind: "text" }> =>
            m.kind === "text" && m.text === "0",
        );
        expect(label?.y).toBeCloseTo(yOf(-6) - 6, 0);
      });

      it("끼운 점은 값 글자 · 점이 되지 않는다 (범주 수만큼)", () => {
        const scene = computeChartScene(
          props({
            chartType: "area",
            stackType: "stacked",
            showValueLabels: true,
            showDots: true,
          }),
          rowsOf([10, 10, 10], [5, -5, 5]),
          SIZE,
        );
        const labels = scene.marks.filter(
          (m): m is Extract<Mark, { kind: "text" }> => m.kind === "text",
        );
        expect(labels).toHaveLength(6);
      });

      it("부호가 안 바뀌는 누적 면은 그대로다 (끼운 점 없음)", () => {
        const scene = computeChartScene(
          props({ chartType: "area", stackType: "stacked", curve: "linear" }),
          ROWS,
          SIZE,
        );
        for (const mark of pathsOf(scene).filter((m) => m.fillGradient))
          expect(runsOf(mark.d)[0].upper).toHaveLength(3);
      });
    });

    it("누적 면은 띠마다 아래 끝이 옅다 (띠의 아래 경계는 다른 시리즈라 바닥선이 없다)", () => {
      const scene = computeChartScene(
        props({ chartType: "area", stackType: "stacked" }),
        ROWS,
        SIZE,
      );
      for (const mark of pathsOf(scene))
        expect(mark.fillGradient!.stops).toEqual([
          { offset: 0, opacity: 0 },
          { offset: 1, opacity: 0.3 },
        ]);
    });
  });

  it("line 의 runtime 모델도 누적 없이 같은 눈금을 낸다 (DOM 이 읽는 값)", () => {
    const model = (type: ChartProps["stackType"]) =>
      resolveChartData(ROWS, props({ chartType: "line", stackType: type }), 8);
    for (const stackType of ["stacked", "expand"] as const) {
      expect(model(stackType).stackMode).toBe("none");
      expect(model(stackType).ticks).toEqual(model("dodged").ticks);
    }
  });

  it("시리즈가 1개면 expand 도 원래 값 축을 쓴다 (전부 100% 로 접히지 않는다)", () => {
    const single: ChartRow[] = [
      { category: "Mon", value: 12 },
      { category: "Tue", value: 30 },
    ];
    const scene = computeChartScene(
      { ...CHART_DEFAULT_PROPS, stackType: "expand" },
      single,
      SIZE,
    );
    const heights = scene.marks
      .filter((m): m is Extract<Mark, { kind: "rect" }> => m.kind === "rect")
      .map((m) => m.h);
    expect(heights[0]).not.toBeCloseTo(heights[1], 1);
  });
});

describe("격자 · 축 (reaviz 대조 — 사용자 결정 2026-11-30)", () => {
  const TICK = CHART_DEFAULT_METRICS.tickSize;
  const lineScene = (overrides: Partial<ChartProps> = {}) =>
    computeChartScene(
      props({
        chartType: "line",
        gridLine: "dashed",
        showAxis: true,
        ...overrides,
      }),
      ROWS,
      SIZE,
    );

  it("범주 축에도 격자선 — 글자가 놓인 범주마다 그림 영역을 가로지르는 점선", () => {
    const scene = lineScene();
    const [category] = scene.axes;
    const { plot } = scene;
    expect(category.grid.length).toBe(category.ticks.length);
    expect(category.grid.length).toBeGreaterThan(0);
    for (const line of category.grid) {
      if (line.kind !== "line") throw new Error("직교 격자는 선");
      expect(line.x1).toBe(line.x2);
      expect(line.y1).toBe(r2(plot.y));
      expect(line.y2).toBe(r2(plot.y + plot.h));
      expect(line.dash).toEqual([...CHART_DEFAULT_METRICS.gridDash]);
    }
    // 격자를 끄면 두 방향 모두 없다.
    for (const axis of lineScene({ gridLine: "none" }).axes)
      expect(axis.grid).toEqual([]);
  });

  it("눈금마다 축선 바깥으로 눈금 표시 — 축 글자는 그만큼 더 바깥, 축선 · 표시는 반투명", () => {
    const scene = lineScene();
    const { plot } = scene;
    const fontSize = CHART_DEFAULT_METRICS.fontSize;
    const [category, value] = scene.axes;
    // 아래 범주 축 — 세로 표시가 plot 아래끝에서 TICK 만큼 아래로.
    expect(category.tickMarks).toHaveLength(category.ticks.length);
    for (const mark of category.tickMarks!) {
      expect(mark.y1).toBe(r2(plot.y + plot.h));
      expect(mark.y2).toBe(r2(plot.y + plot.h + TICK));
      expect(mark.opacity).toBe(CHART_DEFAULT_METRICS.axisOpacity);
    }
    for (const tick of category.ticks)
      expect(tick.y).toBe(r2(plot.y + plot.h + TICK + fontSize * 0.4));
    // 왼쪽 값 축 — 가로 표시가 plot 왼끝에서 TICK 만큼 왼쪽으로.
    expect(value.tickMarks).toHaveLength(value.ticks.length);
    for (const mark of value.tickMarks!) {
      expect(mark.x1).toBe(r2(plot.x - TICK));
      expect(mark.x2).toBe(r2(plot.x));
    }
    for (const tick of value.ticks)
      expect(tick.x).toBe(r2(plot.x - TICK - fontSize * 0.4));
    expect(category.line!.opacity).toBe(CHART_DEFAULT_METRICS.axisOpacity);
    expect(value.line!.opacity).toBe(CHART_DEFAULT_METRICS.axisOpacity);
    // 축을 끄면 표시도 없다 (격자선은 남는다).
    const hidden = lineScene({ showAxis: false });
    for (const axis of hidden.axes) expect(axis.tickMarks ?? []).toEqual([]);
    expect(hidden.axes[0].grid.length).toBeGreaterThan(0);
  });

  it("눈금 표시 길이만큼 축 여백이 늘어 글자가 상자 안에 남는다", () => {
    const scene = lineScene();
    const plain = computeChartScene(
      props({ chartType: "line", gridLine: "dashed", showAxis: true }),
      ROWS,
      SIZE,
      { ...CHART_DEFAULT_METRICS, tickSize: 0 },
    );
    expect(scene.plot.x).toBeCloseTo(plain.plot.x + TICK, 6);
    expect(scene.plot.y + scene.plot.h).toBeCloseTo(
      plain.plot.y + plain.plot.h - TICK,
      6,
    );
  });
});

describe("값 축 눈금 수 = 축 길이 ÷ 간격 (reaviz `getMaxTicks` — 사용자 결정 2026-12-01)", () => {
  const HUNDRED: ChartRow[] = [
    { category: "A", value: 100, series: "S" },
    { category: "B", value: 40, series: "S" },
  ];
  const valueTicks = (
    overrides: Partial<ChartProps>,
    size: { width: number; height: number },
  ) => {
    const horizontal = overrides.orientation === "horizontal";
    return computeChartScene(
      props({ showAxis: true, showLegend: false, ...overrides }),
      HUNDRED,
      size,
    )
      .axes.find((a) => a.axis === (horizontal ? "x" : "y"))!
      .ticks.filter((t) => t.role === "tick")
      .map((t) => t.text);
  };

  it("세로 값 축 — 30px 마다 하나: 낮은 차트는 눈금이 줄고 높은 차트는 는다", () => {
    expect(valueTicks({}, { width: 320, height: 120 })).toEqual([
      "0",
      "50",
      "100",
    ]);
    expect(valueTicks({}, { width: 320, height: 240 })).toEqual([
      "0",
      "20",
      "40",
      "60",
      "80",
      "100",
    ]);
    expect(valueTicks({}, { width: 320, height: 600 })).toHaveLength(21);
  });

  it("가로 값 축 — 75px 마다 하나", () => {
    const narrow = valueTicks(
      { orientation: "horizontal" },
      { width: 320, height: 240 },
    );
    expect(narrow).toEqual(["0", "50", "100"]);
    expect(
      valueTicks({ orientation: "horizontal" }, { width: 900, height: 240 }),
    ).toEqual([
      "0",
      "10",
      "20",
      "30",
      "40",
      "50",
      "60",
      "70",
      "80",
      "90",
      "100",
    ]);
  });

  // Codex 판독 2026-12-01 — 눈금이 많아져 단계가 0.01 보다 잘게 나뉘면 상한이 둘째 자리 반올림에 깎였다 (0.054 →
  //   0.05): 0.053 막대가 그림 위로 44.6px 나갔다.
  it("소수 값 · 높은 차트 — 막대가 그림 영역을 넘지 않는다", () => {
    const scene = computeChartScene(
      props({ showAxis: true, showLegend: false }),
      [
        { category: "A", value: 0.02, series: "S" },
        { category: "B", value: 0.053, series: "S" },
      ],
      { width: 320, height: 790 },
    );
    const bars = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "rect" }> => m.kind === "rect",
    );
    expect(bars.length).toBeGreaterThan(0);
    for (const bar of bars)
      expect(bar.y).toBeGreaterThanOrEqual(scene.plot.y - 0.01);
    const ticks = scene.axes
      .find((a) => a.axis === "y")!
      .ticks.filter((t) => t.role === "tick")
      .map((t) => t.text);
    // 축 글자는 단계의 자리 (0.002 → 3 자리) — 서로 다른 글자, 맨 위는 0.054.
    expect(ticks.at(-1)).toBe("0.054");
    expect(new Set(ticks).size).toBe(ticks.length);
  });

  // Codex 수리 검증 2026-12-01 — 값이 0.005 아래면 축 범위가 [0, 0] 이 돼 막대 높이가 0 이었다 (크기와 무관한
  //   기존 결함 — 눈금 수 5 고정이던 때도 같다).
  it.each([
    { width: 320, height: 790 },
    { width: 320, height: 240 },
  ])("아주 작은 소수 값 — 막대가 보인다 (%j)", (size) => {
    const scene = computeChartScene(
      props({ showAxis: true, showLegend: false }),
      [
        { category: "A", value: 0.0015, series: "S" },
        { category: "B", value: 0.003, series: "S" },
      ],
      size,
    );
    const bars = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "rect" }> => m.kind === "rect",
    );
    expect(bars).toHaveLength(2);
    for (const bar of bars) {
      expect(bar.h).toBeGreaterThan(1);
      expect(bar.y).toBeGreaterThanOrEqual(scene.plot.y - 0.01);
    }
    // 값 비 2 : 1 이 높이에 남는다.
    expect(bars[1].h / bars[0].h).toBeCloseTo(2, 1);
  });

  // Codex 판독 셋째 — 5e-8 · 1e-7 도 같은 뿌리 (늘 소수 둘째 자리 반올림).
  it("값 5e-8 · 1e-7 — 막대가 보이고 축 글자가 서로 다르다 · 값 글자도 0 이 아니다", () => {
    const scene = computeChartScene(
      props({ showAxis: true, showLegend: false, showValueLabels: true }),
      [
        { category: "A", value: 5e-8, series: "S" },
        { category: "B", value: 1e-7, series: "S" },
      ],
      { width: 320, height: 240 },
    );
    const bars = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "rect" }> => m.kind === "rect",
    );
    expect(bars).toHaveLength(2);
    for (const bar of bars) expect(bar.h).toBeGreaterThan(1);
    expect(bars[1].h / bars[0].h).toBeCloseTo(2, 1);
    const ticks = scene.axes
      .find((a) => a.axis === "y")!
      .ticks.filter((t) => t.role === "tick")
      .map((t) => t.text);
    expect(new Set(ticks).size).toBe(ticks.length);
    expect(ticks.at(-1)).toBe("0.0000001");
    const values = scene.marks
      .filter((m): m is Extract<Mark, { kind: "text" }> => m.kind === "text")
      .map((t) => t.text);
    expect(values).toContain("0.0000001");
    expect(values).not.toContain("0");
  });

  // Codex 판독 넷째 — 소수 자리 수 (15) 로 자르면 그보다 작은 값에서 같은 일이 난다: 축 범위는 글자 자리와 무관.
  it("값 5e-17 · 1e-16 — 막대가 보이고 축 글자가 서로 다르다", () => {
    const scene = computeChartScene(
      props({ showAxis: true, showLegend: false }),
      [
        { category: "A", value: 5e-17, series: "S" },
        { category: "B", value: 1e-16, series: "S" },
      ],
      { width: 320, height: 240 },
    );
    const bars = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "rect" }> => m.kind === "rect",
    );
    expect(bars).toHaveLength(2);
    for (const bar of bars) expect(bar.h).toBeGreaterThan(1);
    expect(bars[1].h / bars[0].h).toBeCloseTo(2, 1);
    const ticks = scene.axes
      .find((a) => a.axis === "y")!
      .ticks.filter((t) => t.role === "tick")
      .map((t) => t.text);
    expect(new Set(ticks).size).toBe(ticks.length);
    expect(ticks.at(-1)).toBe("0.0000000000000001");
  });

  // Codex 판독 넷째 — 집계 뒤 눈금은 다시 내는데 글자 자리는 원본 축 (0 ~ 1 · 둘째 자리) 에서 가져와, 최솟값
  //   0.0001 로 묶인 축의 눈금 · 값 글자가 전부 「0」 이었다.
  it("집계 (최솟값) 로 값이 작아진 축 — 눈금 · 값 글자가 0 이 아니다", () => {
    const day = (i: number) =>
      new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10);
    const rows: ChartRow[] = Array.from({ length: 400 }, (_, i) => ({
      category: day(i),
      value: i % 2 ? 0.0001 : 1,
      series: "S",
    }));
    const scene = computeChartScene(
      props({
        showAxis: true,
        showLegend: false,
        showValueLabels: true,
        budgetOverflow: "aggregate",
        budgetAggregate: "min",
      }),
      rows,
      { width: 320, height: 240 },
    );
    const ticks = scene.axes
      .find((a) => a.axis === "y")!
      .ticks.filter((t) => t.role === "tick")
      .map((t) => t.text);
    expect(ticks.length).toBeGreaterThan(2);
    expect(new Set(ticks).size).toBe(ticks.length);
    expect(ticks.at(-1)).toBe("0.0001");
    const texts = scene.marks
      .filter((m): m is Extract<Mark, { kind: "text" }> => m.kind === "text")
      .map((t) => t.text);
    expect(texts.some((t) => t.startsWith("0.0001"))).toBe(true);
    expect(texts.some((t) => /^0( |$)/.test(t))).toBe(false);
    // 길어진 눈금 글자가 상자 왼쪽 밖으로 나가지 않는다 — 왼쪽 여백을 최종 눈금의 글자 폭으로 다시 잡는다
    //   (Codex 판독 다섯째: 「0.00002」 의 왼끝이 −7.8px 였다).
    const yTicks = scene.axes
      .find((a) => a.axis === "y")!
      .ticks.filter((t) => t.role === "tick");
    for (const t of yTicks) {
      expect(t.anchor).toBe("end");
      expect(t.x - approxTextWidth(t.text, 11)).toBeGreaterThanOrEqual(0);
    }
    // 막대는 줄어든 그림 영역 안에 있다.
    for (const m of scene.marks)
      if (m.kind === "rect") {
        expect(m.x).toBeGreaterThanOrEqual(scene.plot.x - 0.01);
        expect(m.x + m.w).toBeLessThanOrEqual(
          scene.plot.x + scene.plot.w + 0.01,
        );
      }
  });

  // Codex 판독 다섯째 — 유효 숫자 15 자리로 다듬으면 1e15 와 1e15 + 2 의 축 양 끝이 같은 수가 됐다.
  it("큰 수의 작은 차이 (1e15 · 1e15 + 2, includeZero false) — 선이 오르고 눈금이 서로 다른 자리", () => {
    const scene = computeChartScene(
      props({
        chartType: "line",
        includeZero: false,
        showAxis: true,
        showLegend: false,
        showDots: true,
      }),
      [
        { category: "A", value: 1e15, series: "S" },
        { category: "B", value: 1e15 + 2, series: "S" },
      ],
      { width: 320, height: 240 },
    );
    const yTicks = scene.axes
      .find((a) => a.axis === "y")!
      .ticks.filter((t) => t.role === "tick");
    expect(new Set(yTicks.map((t) => t.y)).size).toBe(yTicks.length);
    expect(yTicks.length).toBeGreaterThan(2);
    const line = scene.marks.find(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.strokeSeries !== undefined,
    )!;
    const ys = [...line.d.matchAll(/[ML] ?(-?[\d.]+)[ ,](-?[\d.]+)/g)].map(
      (m) => Number(m[2]),
    );
    expect(ys.length).toBeGreaterThanOrEqual(2);
    expect(ys[0] - ys.at(-1)!).toBeGreaterThan(50);
  });

  // Codex 판독 여섯째 — 눈금 배수 번호가 2⁵³ 을 넘으면 번호로 도는 반복이 끝나지 않았다 (렌더링 멈춤).
  it("1e15 · 1e15 + 0.5 (includeZero false) — 그려지고 선이 오른다", () => {
    const scene = computeChartScene(
      props({
        chartType: "line",
        includeZero: false,
        showAxis: true,
        showLegend: false,
      }),
      [
        { category: "A", value: 1e15, series: "S" },
        { category: "B", value: 1e15 + 0.5, series: "S" },
      ],
      { width: 320, height: 240 },
    );
    const yTicks = scene.axes
      .find((a) => a.axis === "y")!
      .ticks.filter((t) => t.role === "tick");
    expect(yTicks.length).toBeGreaterThanOrEqual(2);
    expect(new Set(yTicks.map((t) => t.y)).size).toBe(yTicks.length);
    const line = scene.marks.find(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.strokeSeries !== undefined,
    )!;
    const ys = [...line.d.matchAll(/[ML] ?(-?[\d.]+)[ ,](-?[\d.]+)/g)].map(
      (m) => Number(m[2]),
    );
    expect(ys[0] - ys.at(-1)!).toBeGreaterThan(50);
  });

  it("원형 (radar) 은 그전 눈금 수 그대로 — 크기를 키워도 같다", () => {
    const rings = (size: { width: number; height: number }) =>
      resolveChartData(HUNDRED, props({ chartType: "radar" }), 8, {
        size,
        metrics: CHART_DEFAULT_METRICS,
      }).ticks;
    expect(rings({ width: 900, height: 900 })).toEqual(
      rings({ width: 320, height: 240 }),
    );
  });

  it("DOM 모델과 scene 이 같은 눈금을 읽는다 (큰 차트)", () => {
    const size = { width: 640, height: 600 };
    const model = resolveChartData(HUNDRED, props({ showAxis: true }), 8, {
      size,
      metrics: CHART_DEFAULT_METRICS,
    });
    expect(model.ticks.ticks.map(String)).toEqual(
      valueTicks({ showLegend: true }, size),
    );
    expect(model.ticks.ticks.length).toBeGreaterThan(6);
  });
});

describe("원형 바깥 이름표 (reaviz `PieArcLabel` 대조 — 사용자 결정 2026-11-30)", () => {
  const PIE_ROWS: ChartRow[] = [
    { category: "North", value: 40 },
    { category: "South", value: 25 },
    { category: "East", value: 20 },
    { category: "West", value: 10 },
    { category: "Tiny", value: 1 },
  ];
  const pieScene = (overrides: Partial<ChartProps> = {}) =>
    computeChartScene(
      props({
        chartType: "pie",
        color: undefined,
        showValueLabels: true,
        showLegend: false,
        ...overrides,
      }),
      PIE_ROWS,
      { width: 480, height: 270 },
    );
  const texts = (scene: ChartScene) =>
    scene.marks.filter(
      (m): m is Extract<Mark, { kind: "text" }> =>
        m.kind === "text" && m.role === "value",
    );
  const leaders = (scene: ChartScene) =>
    scene.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.role === "grid",
    );

  it("값 라벨은 원 밖 — 선이 조각 가운데 호에서 나가 좌우 글자 줄에 닿고, 글자는 그림 영역 안", () => {
    const scene = pieScene();
    const slices = scene.marks.filter(
      (m) => m.kind === "path" && m.fillSeries !== undefined,
    );
    expect(slices).toHaveLength(5);
    const center = slices[0].kind === "path" ? slices[0].bbox : null;
    const cx = center!.x + center!.w / 2;
    const outer = center!.w / 2;
    const labels = texts(scene);
    // 6° 보다 작은 조각 (Tiny — 1 %) 은 이름표가 없다.
    expect(labels).toHaveLength(4);
    expect(leaders(scene)).toHaveLength(4);
    for (const label of labels) {
      const right = label.anchor === "start";
      expect(Math.abs(label.x - cx)).toBeGreaterThan(outer);
      expect(label.anchor).toBe(right ? "start" : "end");
      const w = labelWidthUpper(label.text, CHART_DEFAULT_METRICS.fontSize);
      const [l, r] = right ? [label.x, label.x + w] : [label.x - w, label.x];
      expect(l).toBeGreaterThanOrEqual(scene.plot.x - 0.01);
      expect(r).toBeLessThanOrEqual(scene.plot.x + scene.plot.w + 0.01);
    }
    // 같은 쪽 글자는 한 줄 (1.3 자) 이상 떨어진다.
    for (const anchor of ["start", "end"] as const) {
      const ys = labels
        .filter((l) => l.anchor === anchor)
        .map((l) => l.y)
        .sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i++)
        expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(
          CHART_DEFAULT_METRICS.fontSize * 1.3 - 0.02,
        );
    }
  });

  it("값 라벨이 있으면 원이 이름표 자리만큼 작고, 없으면 상자에 꽉 찬다", () => {
    const outerOf = (scene: ChartScene) => {
      const slice = scene.marks.find((m) => m.kind === "path");
      return slice && slice.kind === "path" ? slice.bbox.w / 2 : 0;
    };
    const labeled = pieScene();
    const plain = pieScene({ showValueLabels: false });
    expect(outerOf(plain)).toBeCloseTo(
      Math.min(plain.plot.w, plain.plot.h) / 2,
      1,
    );
    expect(outerOf(labeled)).toBeLessThan(outerOf(plain));
    expect(texts(plain)).toHaveLength(0);
    expect(leaders(plain)).toHaveLength(0);
  });

  it("조각이 많아 한쪽에 다 못 들어가면 넘치는 이름표는 뺀다 — 남은 글자는 겹치지 않는다", () => {
    const many: ChartRow[] = Array.from({ length: 16 }, (_, i) => ({
      category: `C${i}`,
      value: 10,
    }));
    const scene = computeChartScene(
      props({
        chartType: "pie",
        color: undefined,
        showValueLabels: true,
        showLegend: false,
      }),
      many,
      { width: 320, height: 120 },
    );
    const labels = texts(scene);
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.length).toBeLessThan(16);
    for (const label of labels) {
      expect(label.y).toBeGreaterThanOrEqual(scene.plot.y);
      expect(label.y).toBeLessThanOrEqual(scene.plot.y + scene.plot.h);
    }
  });
});

describe("산점도 · radial 그리기 값 (reaviz 대조 — 사용자 결정 2026-11-30)", () => {
  it("산점도 점 반지름 = chart.pointRadius (4) · 불투명", () => {
    const rows: ChartRow[] = [
      { category: "1", value: 3 },
      { category: "4", value: 8 },
      { category: "9", value: 5 },
    ];
    const scene = computeChartScene(
      props({ chartType: "scatter", color: undefined }),
      rows,
      SIZE,
    );
    const dots = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> => m.kind === "path",
    );
    expect(dots).toHaveLength(1);
    expect(CHART_DEFAULT_METRICS.pointRadius).toBe(4);
    // circlePath 의 호 반지름 = pointRadius.
    expect(dots[0].d).toContain(` A 4 4 `);
    expect(dots[0].fillOpacity).toBe(1);
  });

  it("radial — 링 사이 틈 = 링 칸의 15 %", () => {
    const scene = computeChartScene(
      props({ chartType: "radial", color: undefined, innerRadius: 60 }),
      ROWS.filter((r) => r.series === "A"),
      SIZE,
    );
    const tracks = scene.marks.filter(
      (m): m is Extract<Mark, { kind: "path" }> =>
        m.kind === "path" && m.fillRole === "grid",
    );
    expect(tracks.length).toBeGreaterThan(1);
    const outer = tracks.map((t) => t.bbox.w / 2);
    const step = outer[0] - outer[1];
    // 링 두께 = 칸 × 0.85 → 안쪽 반지름 = 바깥 − 칸 × 0.85 (트랙 path 의 둘째 호 반지름).
    const innerOf = (d: string) =>
      Number(/ A ([\d.]+) [\d.]+ 0 [01] 0 /.exec(d)?.[1]);
    expect(outer[0] - innerOf(tracks[0].d)).toBeCloseTo(step * 0.85, 1);
  });
});
