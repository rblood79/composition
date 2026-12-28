/**
 * ADR-352 — 막대 · 칸 갈래 9 종의 정지 모양과 가리킴 강조가 참조 (shadcn.io 실측 2026-12-28) 와 같은 뜻인지. 새 차트의 값
 * 그대로 (프리셋 · 표본) 그린다 — 가리킨 대상마다 남는 표식은 DOM 과 같은 규칙 (`stay` ?? `focus` ?? `brighten`) 으로 읽는다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  completeChartCreationPropsSync,
  createChartInitialProps,
  getChartPresetId,
} from "../authoring";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  ChartType,
  Mark,
  PathMark,
  RectMark,
  TextMark,
} from "../types";

beforeAll(async () => {
  await Promise.all([loadChartFamily("category"), loadChartFamily("kpi")]);
});

const SIZE = { width: 640, height: 360 };
const fresh = (type: ChartType, patch: Partial<ChartProps> = {}) => ({
  ...completeChartCreationPropsSync(createChartInitialProps(type)),
  ...patch,
});
// (막대 모서리는 rule 값 — 기본 수치에는 없다.)
const METRICS = { ...CHART_DEFAULT_METRICS, barRadius: 4 };
const sceneOf = (type: ChartType, patch: Partial<ChartProps> = {}) => {
  const { data, ...props } = fresh(type, patch) as Record<string, unknown>;
  return computeChartScene(
    { ...CHART_DEFAULT_PROPS, ...props } as ChartProps,
    data as ChartRow[],
    SIZE,
    METRICS,
  );
};
const rects = (s: ChartScene) =>
  s.marks.filter((m): m is RectMark => m.kind === "rect");
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const texts = (s: ChartScene) =>
  s.marks.filter((m): m is TextMark => m.kind === "text");
/** DOM 이 읽는 남는 대상 — 없으면 흐리지 않는 표식. */
const stays = (m: Mark) =>
  m.stay ??
  (m.kind === "line" ? undefined : m.focus) ??
  (m.kind === "text" ? undefined : m.brighten);
const bright = (s: ChartScene, id: string) =>
  s.marks.filter((m) => stays(m)?.includes(id));
const EMPHASIS_KEYS = ["stay", "activeScale", "pill", "points", "lift"];
/** 강조를 끈 scene 에는 강조 필드가 없고, 정지 그림 (표식의 나머지) 은 켠 것과 같다 — Canvas 는 늘 끈 쪽이다. */
const sameStill = (type: ChartType, patch: Partial<ChartProps> = {}) => {
  const strip = (m: Mark) =>
    Object.fromEntries(
      Object.entries(m).filter(([k]) => !EMPHASIS_KEYS.includes(k)),
    );
  const off = sceneOf(type, { ...patch, hoverStyle: undefined });
  expect(off.marks.map(strip)).toEqual(off.marks);
  expect(
    off.targets!.flatMap((t) =>
      Object.keys(t).filter((k) => EMPHASIS_KEYS.includes(k)),
    ),
  ).toEqual([]);
  expect(sceneOf(type, patch).marks.map(strip)).toEqual(off.marks);
};

describe("lollipop", () => {
  it("막대선 = 계열 색 0.45, 점 = 계열 색 — 기본 강조가 없고 선은 점 앞에서 끝난다", () => {
    const s = sceneOf("lollipop");
    expect(rects(s)).toHaveLength(7);
    for (const m of rects(s))
      expect(m).toMatchObject({ seriesIndex: 0, fillOpacity: 0.45, h: 2 });
    for (const m of paths(s))
      expect(m).toMatchObject({
        fillSeries: 0,
        fillOpacity: 1,
        strokePaint: "surface",
      });
    rects(s).forEach((m, k) =>
      expect(m.x + m.w).toBeLessThanOrEqual(paths(s)[k]!.bbox.x + 0.01),
    );
    sameStill("lollipop");
    sameStill("lollipop", { orientation: "vertical" });
  });
  it("highlight 를 정하면 고른 것만 색", () => {
    const s = sceneOf("lollipop", { highlight: ["Cart"] });
    expect(paths(s).map((m) => m.fillSeries)).toEqual([
      -1, 0, -1, -1, -1, -1, -1,
    ]);
  });
  it("가리키면 선 · 점 · 값 글자가 함께 남고, 세로만 배지 · 안내선 · 점", () => {
    const s = sceneOf("lollipop");
    const t = s.targets![2]!;
    expect(bright(s, t.id).map((m) => m.kind)).toEqual([
      "rect",
      "path",
      "text",
    ]);
    expect(t.pill).toBeUndefined();
    const v = sceneOf("lollipop", { orientation: "vertical" });
    const own = v.targets![2]!;
    expect(bright(v, own.id)).toHaveLength(3);
    expect(own.pill).toBe(v.axes.find((a) => a.axis === "x")!.ticks[0]!.y);
    expect(own.guide).toBeDefined();
    expect(own.points).toEqual([
      expect.objectContaining({ x: own.x, series: 0 }),
    ]);
  });
});

describe("dumbbell", () => {
  it("연결선 = 계열 색 0.3, 시작 점은 옅은 중립, 끝 점은 계열 색 · 격자 점선 · 값 글자 없음", () => {
    const s = sceneOf("dumbbell");
    expect(rects(s)[0]).toMatchObject({
      seriesIndex: 0,
      fillOpacity: 0.3,
      h: 6,
    });
    const [a, b] = paths(s);
    expect(a).toMatchObject({ fillPaint: "neutral", fillOpacity: 0.35 });
    expect(b).toMatchObject({ fillSeries: 0, fillOpacity: 1 });
    // 점의 테두리는 차트 바탕색 (다크 테마도 따른다).
    for (const m of [a, b])
      expect(m).toMatchObject({ strokePaint: "surface", strokeWidth: 2 });
    expect(s.axes[0]!.grid.every((g) => g.dash?.join() === "4,4")).toBe(true);
    expect(texts(s)).toHaveLength(7);
    sameStill("dumbbell");
    sameStill("dumbbell", { showValueLabels: true, itemLayout: "columns" });
  });
  it("가리킨 줄의 선 · 두 점 · 값 글자만 남는다", () => {
    const s = sceneOf("dumbbell", { showValueLabels: true });
    expect(bright(s, s.targets![1]!.id).map((m) => m.kind)).toEqual([
      "rect",
      "path",
      "path",
      "text",
    ]);
  });
});

describe("waterfall", () => {
  for (const orientation of ["vertical", "horizontal"] as const)
    it(`${orientation} — 단색, 총계는 강조색 · 증감은 positive · negative`, () => {
      const s = sceneOf("waterfall", { orientation });
      const bars = paths(s);
      expect(bars.some((m) => m.fillGradient)).toBe(false);
      expect(bars.map((m) => m.fillPaint ?? m.fillSeries)).toEqual([
        "accent",
        "positive",
        "positive",
        "negative",
        "negative",
        "accent",
      ]);
      sameStill("waterfall", { orientation });
      const t = s.targets![1]!;
      expect(bright(s, t.id).map((m) => m.kind)).toEqual(["path", "text"]);
      // 연결선은 무엇을 가리켜도 흐려진다.
      const links = s.marks.filter((m) => m.kind === "line");
      expect(links.length).toBeGreaterThan(0);
      expect(links.every((m) => m.stay?.length === 0)).toBe(true);
      expect(t.pill !== undefined).toBe(orientation === "vertical");
    });
  it("활성점은 값 끝 — 줄어드는 막대는 아래 끝", () => {
    const s = sceneOf("waterfall");
    const down = s.targets![3]!;
    const bar = paths(s)[3]!.bbox;
    expect(down.points![0]).toMatchObject({ paint: "negative" });
    expect(down.points![0]!.y).toBeCloseTo(bar.y + bar.h, 0);
  });
});

describe("funnel", () => {
  it("새 차트는 layered — 한 색의 겹, 단계 사이는 선이 아니라 틈", () => {
    expect(getChartPresetId("funnel", fresh("funnel"))).toBe("layered");
    const s = sceneOf("funnel");
    const pieces = paths(s);
    expect(pieces).toHaveLength(12);
    expect(new Set(pieces.map((m) => m.fillSeries))).toEqual(new Set([0]));
    expect(pieces[0]!.fillOpacity).toBeLessThan(pieces[4]!.fillOpacity!);
    expect(s.marks.some((m) => m.kind === "line" && m.role === "grid")).toBe(
      false,
    );
    const [a, b] = pieces;
    expect(b!.bbox.x - (a!.bbox.x + a!.bbox.w)).toBeGreaterThan(2);
    sameStill("funnel");
    sameStill("funnel", { funnelOrientation: "vertical" });
  });
  it("점선 경계는 선으로 남는다", () => {
    const s = sceneOf("funnel", { gridLine: "dashed" });
    expect(
      s.marks.filter((m) => m.kind === "line" && m.role === "grid"),
    ).toHaveLength(3);
  });
  for (const [funnelOrientation, scale] of [
    ["horizontal", (n: number) => [1, n]],
    ["vertical", (n: number) => [n, 1]],
  ] as const)
    for (const stageLabelPosition of ["split", "center", "middle"] as const)
      it(`${funnelOrientation} · ${stageLabelPosition} — 가리킨 단계의 겹 · 글자 · 알약만 남고 안쪽 겹이 커진다`, () => {
        const s = sceneOf("funnel", { funnelOrientation, stageLabelPosition });
        const t = s.targets![1]!;
        const own = bright(s, t.id);
        expect(
          own.flatMap((m) => (m.kind === "path" ? [m.activeScale] : [])),
        ).toEqual([undefined, scale(1.06), scale(1.12)]);
        expect(own.some((m) => m.kind === "text")).toBe(true);
        expect(texts(s).every((m) => m.stay?.length === 1)).toBe(true);
      });
  it("값 글자는 굵고 알약은 전경색 바탕", () => {
    const s = sceneOf("funnel");
    expect(texts(s).find((m) => m.text === "10,000")!.weight).toBe(600);
    const pills = s.marks.filter(
      (m) => m.kind === "line" && m.role === "reference",
    );
    expect(pills).toHaveLength(3);
    expect(texts(s).find((m) => m.text === "62%")).toMatchObject({
      paint: "on-fill",
      weight: 700,
    });
  });
});

describe("pareto", () => {
  it("막대 단색 · 한 색, 누적 선은 다른 계열 색", () => {
    const s = sceneOf("pareto");
    const bars = paths(s).filter((m) => m.brighten);
    expect(bars).toHaveLength(10);
    expect(new Set(bars.map((m) => m.fillSeries))).toEqual(new Set([0]));
    expect(bars.some((m) => m.fillGradient)).toBe(false);
    const line = paths(s).find((m) => m.strokeSeries !== undefined)!;
    expect(line.strokeSeries).toBe(1);
    expect(line.role).toBeUndefined();
    sameStill("pareto");
  });
  it("가리키면 막대만 흐려지고 배지 · 안내선 · 두 점", () => {
    const s = sceneOf("pareto");
    const t = s.targets![2]!;
    expect(bright(s, t.id)).toHaveLength(1);
    expect(t.points!.map((p) => p.series)).toEqual([0, 1]);
    expect(t.pill).toBeDefined();
    expect(t.guide).toBeDefined();
  });
});

describe("barList", () => {
  it("새 차트는 이름이 왼쪽 · 한 색의 두꺼운 둥근 막대", () => {
    expect(getChartPresetId("barList", fresh("barList"))).toBe("inline");
    const s = sceneOf("barList");
    expect(new Set(rects(s).map((m) => m.seriesIndex))).toEqual(new Set([0]));
    expect(rects(s)[0]!.h).toBeGreaterThan(25);
    expect(rects(s)[0]!.radius).toBeGreaterThan(0);
    sameStill("barList");
    expect(bright(s, s.targets![0]!.id).map((m) => m.kind)).toEqual([
      "rect",
      "text",
    ]);
  });
  it("항목이 많아도 들어가는 수는 그전과 같다 (줄 높이의 바닥)", () => {
    const data = Array.from({ length: 40 }, (_, i) => ({
      category: `p${i}`,
      value: 100 - i,
    }));
    const s = sceneOf("barList", { data } as never);
    expect(rects(s).length).toBeGreaterThan(14);
  });
});

describe("skyline", () => {
  it("가리킨 기간의 앞 · 뒤 기둥만 남고 배지가 날짜 글자 위에 선다", () => {
    const s = sceneOf("skyline");
    sameStill("skyline");
    sameStill("skyline", { frontRate: "strip" });
    const date = s.axes.find((a) => a.axis === "x")!.ticks[2]!;
    const t = s.targets!.find((own) => own.title === date.text)!;
    expect(t.x).toBeCloseTo(date.x, 1);
    expect(t.pill).toBe(date.y);
    expect(t.points).toHaveLength(1);
    expect(t.guide).toBeUndefined();
    expect(bright(s, t.id).length).toBeGreaterThan(4);
  });
  it("비율 띠의 막대도 같이 흐려진다", () => {
    const s = sceneOf("skyline", { frontRate: "strip" });
    const bars = rects(s);
    expect(bars.length).toBeGreaterThan(0);
    expect(bars.every((m) => stays(m)?.length === 1)).toBe(true);
    // 띠도 저절로 강조하는 막대가 없다 — 앞줄 첫 계열 색 하나.
    expect(new Set(bars.map((m) => m.fillPaint ?? m.seriesIndex)).size).toBe(1);
  });
});

describe("marimekko", () => {
  it("칸은 단색 + 같은 색 테두리, 굵은 윗선 · 명암이 없고 글자가 굵다", () => {
    const s = sceneOf("marimekko");
    expect(paths(s)).toHaveLength(9);
    for (const m of paths(s)) {
      expect(m.fillGradient).toBeUndefined();
      expect(m.strokeSeries).toBe(m.fillSeries);
      expect(m.strokeWidth).toBe(1);
    }
    const share = texts(s).find((m) => m.inkOn !== undefined)!;
    expect(share).toMatchObject({ weight: 600, colorKey: share.inkOn });
  });
});

describe("marimekko 얇은 칸", () => {
  it("1 % 칸도 작은 상자에서 보이고 가리킬 수 있다", () => {
    const rows = [
      { category: "A", series: "x", value: 98 },
      { category: "A", series: "y", value: 1 },
      { category: "A", series: "z", value: 1 },
    ];
    const s = computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        chartType: "marimekko",
        color: "series",
        showTooltip: true,
      } as ChartProps,
      rows,
      { width: 320, height: 180 },
      METRICS,
    );
    const cells = paths(s).filter((m) => m.brighten);
    expect(cells).toHaveLength(3);
    for (const m of cells) {
      expect(m.bbox.h).toBeGreaterThan(0.5);
      expect(m.d).not.toBe("");
    }
    expect(s.targets!.every((t) => t.path)).toBe(true);
  });
});

describe("waffle", () => {
  it("새 차트는 오른쪽 값 목록 범례만 — 큰 백분율이 없다", () => {
    expect(getChartPresetId("waffle", fresh("waffle"))).toBe("grid-only");
    const s = sceneOf("waffle");
    expect(s.legend!.position).toBe("right");
    expect(s.legend!.items.map((i) => i.value?.text)).toEqual(["38", "62"]);
    expect(texts(s)).toHaveLength(0);
  });
});
