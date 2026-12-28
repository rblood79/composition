/**
 * ADR-352 Phase 2 — 두 화면이 같이 읽는 scene 의 변화: 범례 값 · 점 분산 · Radial 의 비교 값과 쌓기. 기대값은 손으로 계산했다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { chartHint, chartHintOf } from "../hint";
import { chartHoverGuide } from "../hoverGeometry";
import { chartTargetDetails } from "../targetDetail";
import { loadChartFamily } from "../families/registry";
import { legendExtent, withLegendValues } from "../legend";
import type { ChartProps, ChartRow, LineMark, PathMark } from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("network");
  await loadChartFamily("matrix");
  await loadChartFamily("kpi");
  await loadChartFamily("layers");
  await loadChartFamily("look");
});

const SIZE = { width: 640, height: 360 };
const scene = (props: Partial<ChartProps>, rows: ChartRow[]) =>
  computeChartScene(
    { ...CHART_DEFAULT_PROPS, showTooltip: true, ...props } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
  );

const TWO: ChartRow[] = [
  { category: "A", value: 10, series: "u" },
  { category: "A", value: 30, series: "v" },
  { category: "B", value: 20, series: "u" },
  { category: "B", value: 40, series: "v" },
];

describe("ADR-352 P2 — 범례 값", () => {
  const values = (props: Partial<ChartProps>, rows = TWO) =>
    scene(
      { showLegend: true, legendPosition: "right", ...props },
      rows,
    ).legend!.items.map((item) => item.value?.text);

  it("계열 합 · 점유율 · 둘 다", () => {
    const bar = { chartType: "bar", color: "series" } as const;
    expect(values(bar)).toEqual([undefined, undefined]);
    expect(values({ ...bar, legendValues: "value" })).toEqual(["30", "70"]);
    expect(values({ ...bar, legendValues: "share" })).toEqual(["30%", "70%"]);
    expect(values({ ...bar, legendValues: "both" })).toEqual([
      "30 · 30%",
      "70 · 70%",
    ]);
  });

  it("radar 는 평균 · 원형은 조각 · waffle · marimekko 도 읽는다", () => {
    expect(
      values({ chartType: "radar", color: "series", legendValues: "value" }),
    ).toEqual(["15", "35"]);
    const slices = [
      { category: "A", value: 1 },
      { category: "B", value: 3 },
    ];
    expect(
      values({ chartType: "pie", color: "", legendValues: "share" }, slices),
    ).toEqual(["25%", "75%"]);
    expect(
      values({ chartType: "waffle", color: "", legendValues: "value" }, slices),
    ).toEqual(expect.arrayContaining(["1", "3"]));
    expect(
      values({
        chartType: "marimekko",
        color: "series",
        legendValues: "value",
      }),
    ).toEqual(["30", "70"]);
  });

  it("숨긴 항목은 분모에서 빠지고 음수가 섞이면 점유율은 줄표다", () => {
    const entry = (label: string, hidden?: true) => ({
      label,
      colorIndex: 0,
      ...(hidden ? { hidden } : {}),
    });
    const text = (entries: ReturnType<typeof entry>[], amounts: number[]) =>
      withLegendValues(entries, amounts, { legendValues: "share" }, String).map(
        (e) => e.value,
      );
    expect(
      text([entry("a"), entry("b", true), entry("c")], [1, 100, 3]),
    ).toEqual(["25%", "—", "75%"]);
    expect(text([entry("a"), entry("b")], [-1, 3])).toEqual(["—", "—"]);
  });

  it("세로 범례 — 값이 같은 오른쪽 끝에 서고 상자가 그만큼 넓어진다", () => {
    const props = {
      chartType: "bar",
      color: "series",
      showLegend: true,
      legendPosition: "right",
    } as const;
    const items = scene({ ...props, legendValues: "both" }, TWO).legend!.items;
    expect(new Set(items.map((i) => i.value!.x)).size).toBe(1);
    expect(items[0]!.value!.x).toBeLessThanOrEqual(SIZE.width);
    const plain = [{ label: "u", colorIndex: 0 }];
    expect(
      legendExtent([{ ...plain[0]!, value: "1,234" }], "right", 600, 12),
    ).toBeGreaterThan(legendExtent(plain, "right", 600, 12));
  });
});

describe("ADR-352 P2 — 점 분산", () => {
  const rows: ChartRow[] = [1, 1, 1, 1, 2].map((x, i) => ({
    x,
    value: i * 10,
  }));
  const xs = (jitter?: number) =>
    scene(
      { chartType: "scatter", dimension: "x", color: "", jitter },
      rows,
    ).targets!.map((t) => t.x);

  it("같은 x 의 점이 폭 안에서 갈리고, 값과 되풀이한 그림은 그대로다", () => {
    const plain = xs();
    expect(new Set(plain.slice(0, 4)).size).toBe(1);
    const spread = xs(20);
    expect(new Set(spread.slice(0, 4)).size).toBe(4);
    spread.forEach((x, i) =>
      expect(Math.abs(x - plain[i]!)).toBeLessThanOrEqual(20),
    );
    expect(xs(20)).toEqual(spread);
  });

  it("날짜 묶음 대신 가장 가까운 점 하나를 가리킨다", () => {
    const timed = ["2026-01-01", "2026-01-01", "2026-01-02"].map((d, i) => ({
      x: d,
      value: i,
    }));
    const ids = (jitter?: number) =>
      scene(
        {
          chartType: "scatter",
          dimension: "x",
          color: "",
          dimensionScale: "time",
          hoverStyle: "spotlight",
          jitter,
        },
        timed,
      ).targets!.map((t) => t.id.split("-")[0]);
    expect(ids()).toEqual(["band", "band"]);
    expect(ids(12)).toEqual(["point", "point", "point"]);
  });
});

describe("ADR-352 P2 — Radial 비교 값 · 쌓기", () => {
  // 네 시각 가운데 둘까지만 이번 값이 있다.
  const day: ChartRow[] = [
    { category: "00", value: 10, before: 8 },
    { category: "06", value: 20, before: 18 },
    { category: "12", value: null, before: 40 },
    { category: "18", value: null, before: 30 },
  ];
  const needle = (s: ReturnType<typeof scene>) =>
    s.marks.filter(
      (m): m is LineMark => m.kind === "line" && m.role === "reference",
    );
  const ghosts = (s: ReturnType<typeof scene>) =>
    s.marks.filter(
      (m): m is PathMark => m.kind === "path" && m.fillPaint === "neutral",
    );

  it.each(["radialColumn", "radialArea"] as const)(
    "%s — 이번 값이 없는 자리에만 흐린 모양 · 바늘 하나 · 툴팁에 두 값",
    (chartType) => {
      const off = scene({ chartType, color: "" }, day);
      expect(ghosts(off)).toHaveLength(0);
      expect(needle(off)).toHaveLength(0);
      const on = scene({ chartType, color: "", previousField: "before" }, day);
      expect(ghosts(on)).toHaveLength(chartType === "radialColumn" ? 2 : 1);
      expect(needle(on)).toHaveLength(1);
      expect(on.targets![2]!.entries.map((e) => [e.label, e.text])).toEqual([
        [expect.any(String), "–"],
        ["before", "40"],
      ]);
    },
  );

  it("모든 범주에 이번 값이 있으면 흐린 모양도 바늘도 없다", () => {
    const full = day.map((row) => ({ ...row, value: 5 }));
    const s = scene(
      { chartType: "radialColumn", color: "", previousField: "before" },
      full,
    );
    expect(ghosts(s)).toHaveLength(0);
    expect(needle(s)).toHaveLength(0);
  });

  it("쌓기 — 한 칸 안에서 바깥으로 이어진다 · 나란한 막대에는 비교 값을 그리지 않고 알린다", () => {
    const base = {
      chartType: "radialColumn",
      color: "series",
      selectionMode: "single",
    } as const;
    const stacked = scene({ ...base, stackType: "stacked" }, TWO);
    const [u, v] = stacked.targets![0]!.parts!.map((p) => p.arc!);
    expect(v!.r0).toBeCloseTo(u!.r1, 1);
    expect([v!.a0, v!.a1]).toEqual([u!.a0, u!.a1]);
    const side = scene({ ...base, previousField: "value" }, TWO);
    expect(side.diagnostics?.map((d) => d.code)).toContain(
      "previous.needsWhole",
    );
  });

  it("radial area 도 가운데 합계를 쓴다", () => {
    const s = scene(
      { chartType: "radialArea", color: "", showTotal: true },
      day,
    );
    expect(s.marks.some((m) => m.kind === "text" && m.text === "30")).toBe(
      true,
    );
  });
});

const STAGES: ChartRow[] = [
  { category: "방문", value: 200 },
  { category: "가입", value: 100 },
  { category: "결제", value: 20 },
];

describe("ADR-352 P2 — 항목으로 잇는 범례 · 진행 막대", () => {
  const keysOf = (s: ReturnType<typeof scene>) =>
    s.legend!.items.map((item) => item.focusKey);

  it("funnel — 단계 범례, 비율의 분모는 첫 단계, 표식 · 대상이 같은 번호를 싣는다", () => {
    const s = scene(
      {
        chartType: "funnel",
        showLegend: true,
        legendPosition: "right",
        legendValues: "both",
        legendBar: true,
      },
      STAGES,
    );
    expect(keysOf(s)).toEqual([0, 1, 2]);
    expect(s.legend!.items.map((i) => i.value!.text)).toEqual([
      "200 · 100%",
      "100 · 50%",
      "20 · 10%",
    ]);
    const [track, fill] = s.legend!.items[1]!.bar!;
    expect(fill.w / track.w).toBeCloseTo(0.5, 2);
    expect(track.y).toBeGreaterThan(s.legend!.items[1]!.text.y);
    expect(
      s.marks.flatMap((m) => (m.legendKey === undefined ? [] : [m.legendKey])),
    ).toEqual([0, 1, 2]);
    expect(s.targets!.map((t) => t.legendKeys)).toEqual([[0], [1], [2]]);
    // 항목이 서로 겹치지 않는다.
    const hits = s.legend!.items.map((i) => i.hit);
    for (let i = 1; i < hits.length; i++)
      expect(hits[i]!.y).toBeGreaterThanOrEqual(
        hits[i - 1]!.y + hits[i - 1]!.h,
      );
  });

  it("범례를 켜지 않은 funnel · sankey · calendar 는 번호도 없다", () => {
    for (const [chartType, rows] of [
      ["funnel", STAGES],
      ["sankey", [{ source: "a", target: "b", value: 3 }]],
      ["calendar", [{ category: "2026-10-01", value: 3 }]],
    ] as const) {
      const s = scene({ chartType, showLegend: false }, [...rows]);
      expect(s.legend, chartType).toBeNull();
      expect(s.marks.length, chartType).toBeGreaterThan(0);
      expect(JSON.stringify(s)).not.toContain("legendKey");
    }
  });

  it("sankey — 출발 노드만 항목이고, 중간 노드의 흐름은 어느 항목에도 속하지 않는다", () => {
    const s = scene({ chartType: "sankey", showLegend: true }, [
      { source: "광고", target: "요금", value: 4 },
      { source: "메일", target: "요금", value: 2 },
      { source: "요금", target: "구매", value: 6 },
    ]);
    expect(s.legend!.items.map((i) => i.label)).toEqual(["광고", "메일"]);
    const links = s.marks.filter((m): m is PathMark => m.kind === "path");
    expect(links.map((m) => m.legendKey).sort()).toEqual(
      [...keysOf(s), -1].sort(),
    );
  });

  it("dumbbell — 두 시점의 평균과 양 끝 값, 정하지 않으면 지금 그대로", () => {
    const rows = [
      { category: "가", before: 10, after: 30 },
      { category: "나", before: 20, after: 50 },
    ];
    const base = {
      chartType: "dumbbell",
      startField: "before",
      endField: "after",
      showLegend: true,
      showValueLabels: true,
    } as const;
    const plain = scene(base, rows);
    expect(JSON.stringify(plain)).not.toMatch(/legendKey|focusKey/);
    const s = scene(
      { ...base, legendValues: "value", valueLabelEnds: "both" },
      rows,
    );
    expect(s.legend!.items.map((i) => i.value!.text)).toEqual(["15", "40"]);
    const labels = s.marks.flatMap((m) =>
      m.kind === "text" && m.weight === 500 ? [m] : [],
    );
    expect(labels.map((m) => m.text).sort()).toEqual(["10", "20", "30", "50"]);
    for (const m of labels) {
      expect(m.x).toBeGreaterThan(0);
      expect(m.x).toBeLessThan(SIZE.width);
    }
  });

  it("calendar — 단계 범례와 칸이 같은 번호", () => {
    const rows = Array.from({ length: 20 }, (_, i) => ({
      category: `2026-10-${String(i + 1).padStart(2, "0")}`,
      value: i,
    }));
    const s = scene({ chartType: "calendar", showLegend: true }, rows);
    expect(keysOf(s)).toEqual([1, 2, 3, 4]);
    const day = s.targets!.find((t) => t.title === "2026-10-20")!;
    expect(day.legendKeys).toEqual([4]);
  });

  it("radial 의 비율은 값 축 끝에 대한 것이다", () => {
    const s = scene(
      {
        chartType: "radial",
        showLegend: true,
        legendValues: "share",
        valueMax: 200,
      },
      [
        { category: "A", value: 50 },
        { category: "B", value: 150 },
      ],
    );
    expect(s.legend!.items.map((i) => i.value!.text)).toEqual(["25%", "75%"]);
  });
});

describe("ADR-352 P2 — 손익 범례", () => {
  const rows = [
    { category: "a", value: 5 },
    { category: "b", value: -5 },
    { category: "c", value: 5 },
  ];
  const base = {
    chartType: "line",
    showLegend: true,
    signColors: true,
  } as const;
  it("이름을 적으면 계열 대신 두 항목이고 선 조각이 그 번호를 싣는다", () => {
    const s = scene({ ...base, gainLabel: "이익", lossLabel: "손실" }, rows);
    expect(s.legend!.items.map((i) => i.label)).toEqual(["이익", "손실"]);
    const keys = s.legend!.items.map((i) => i.focusKey);
    expect(
      [...new Set(s.marks.flatMap((m) => m.legendKey ?? []))].sort(),
    ).toEqual(keys);
    expect(s.legend!.items.every((i) => i.id === undefined)).toBe(true);
  });
  it("이름이 없거나 손익 색이 꺼졌으면 계열 범례 그대로", () => {
    expect(scene(base, rows).legend!.items).toHaveLength(1);
    expect(
      scene({ ...base, signColors: false, gainLabel: "이익" }, rows).legend!
        .items,
    ).toHaveLength(1);
  });
});

describe("ADR-352 P2 — 사건 묶기 · 안내선 · 반원 · 안내문", () => {
  it("같은 날의 사건은 「첫 이름 +N」 하나고 상세가 모두 편다", () => {
    const rows = [
      { category: "2026-09-01", value: 1 },
      { category: "2026-09-02", value: 2 },
      { category: "2026-09-03", value: 3 },
    ];
    const props = {
      chartType: "line",
      groupEvents: true,
      annotations: [
        { type: "event", x: "2026-09-02", label: "배포" },
        { type: "event", x: "2026-09-02", label: "장애" },
        { type: "event", x: "2026-09-03", label: "복구" },
        { type: "event", x: "2026-09-02", label: "점검" },
      ],
    } as Partial<ChartProps>;
    const texts = (s: ReturnType<typeof scene>) =>
      s.marks.flatMap((m) =>
        m.kind === "text" && m.role === "reference" ? [m.text] : [],
      );
    const s = scene(props, rows);
    expect(texts(s)).toEqual(["배포 +2", "복구"]);
    expect(texts(scene({ ...props, groupEvents: false }, rows))).toHaveLength(
      4,
    );
    const of = chartTargetDetails(
      { ...CHART_DEFAULT_PROPS, ...props } as ChartProps,
      rows,
      s.targets!,
    );
    expect(of(s.targets![1]!).events).toEqual(["배포", "장애", "점검"]);
    expect(of(s.targets![0]!).events).toEqual([]);
  });

  it("candlestick — 안내선이 그 봉의 방향 색이고 정하지 않으면 없다", () => {
    const rows = [
      { category: "2026-10-01", open: 10, high: 14, low: 9, close: 13 },
      { category: "2026-10-02", open: 13, high: 14, low: 8, close: 9 },
    ];
    const base = {
      chartType: "candlestick",
      metric: "close",
      openField: "open",
      highField: "high",
      lowField: "low",
    } as const;
    expect(scene(base, rows).targets!.every((t) => !t.guide)).toBe(true);
    const props = { ...base, guideLine: "point" } as const;
    const s = scene(props, rows);
    const full = {
      ...CHART_DEFAULT_PROPS,
      showTooltip: true,
      ...props,
    } as ChartProps;
    const guides = s.targets!.map((t) =>
      chartHoverGuide(full, t, false, s.plot),
    );
    expect(guides.map((g) => g!.paint)).toEqual(["positive", "negative"]);
    expect(guides[0]!.plot.y).toBe(s.targets![0]!.y);
  });

  it("sparkline 가리킴 강조 — 선 하나를 다시 긋고 점 자리를 싣는다", () => {
    const rows = [1, 4, 2, 5].map((value, i) => ({ category: `d${i}`, value }));
    const s = scene({ chartType: "sparkline", hoverStyle: "spotlight" }, rows);
    expect(s.hoverLines).toHaveLength(1);
    expect(s.hoverDim!.length).toBeGreaterThanOrEqual(1);
    expect(s.targets!.every((t) => t.points?.length === 1)).toBe(true);
    const plain = scene({ chartType: "sparkline" }, rows);
    expect(plain.hoverLines).toBeUndefined();
    expect(plain.targets!.some((t) => t.points)).toBe(false);
  });

  it("반원 pie — 조각이 −90° ~ 90° 이고 폭을 채운다", () => {
    const s = scene({ chartType: "pie", pieSpan: "half", showLegend: false }, [
      { category: "A", value: 1 },
      { category: "B", value: 1 },
    ]);
    const arcs = s.targets!.map((t) => t.arc!);
    expect(arcs[0]!.a0).toBeCloseTo(-Math.PI / 2);
    expect(arcs[1]!.a1).toBeCloseTo(Math.PI / 2);
    expect(arcs[0]!.r1).toBeCloseTo(Math.min(s.plot.w / 2, s.plot.h), 0);
    expect(arcs[0]!.cy).toBeLessThanOrEqual(s.plot.y + s.plot.h + 0.1);
    expect(arcs[0]!.cy - arcs[0]!.r1).toBeGreaterThanOrEqual(s.plot.y - 0.1);
  });

  it("안내문 — 빈 글 · 낮은 상자는 자리를 떼지 않는다", () => {
    const metrics = CHART_DEFAULT_METRICS;
    expect(chartHint({ hintText: "  " }, SIZE, metrics)).toBeNull();
    expect(
      chartHint({ hintText: "x" }, { width: 100, height: 40 }, metrics),
    ).toBeNull();
    const hint = chartHint({ hintText: "가리켜 보세요" }, SIZE, metrics)!;
    expect(hint.size.height).toBe(SIZE.height - metrics.fontSize * 2);
    const active = chartHintOf(hint, { title: "급여" }, [
      { label: "값", text: "66", note: "66%" },
    ]);
    expect(active.text).toBe("급여 · 값 66 (66%)");
    expect([active.x, active.y]).toEqual([hint.mark.x, hint.mark.y]);
  });

  it("점 분산은 산점도의 점만 벌린다 — 얹은 선 · 추세선 · 축은 제자리다", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      category: `2026-01-${String(i + 1).padStart(2, "0")}`,
      value: 10 + i * 3,
    }));
    const base: Partial<ChartProps> = {
      chartType: "scatter",
      dimensionScale: "time",
      showLegend: false,
      fit: "linear",
    };
    const lined: Partial<ChartProps> = {
      ...base,
      layers: [{ id: "L1", type: "line", value: "value" }] as never,
    };
    // (선 레이어 = `M` 하나로 이어진 획 — 점은 원마다 `M` 이다.)
    const lineOf = (props: Partial<ChartProps>) =>
      scene(props, rows)
        .marks.filter((m): m is PathMark => m.kind === "path")
        .map((m) => m.d)
        .filter((d) => d.split("M").length === 2 && !/[Aa]/.test(d));
    const trendOf = (props: Partial<ChartProps>) =>
      scene(props, rows).marks.filter(
        (m) => m.kind === "line" && m.role === "reference",
      );
    expect(lineOf(lined).length).toBeGreaterThan(0);
    expect(lineOf({ ...lined, jitter: 60 })).toEqual(lineOf(lined));
    expect(trendOf(base)).toHaveLength(1);
    expect(trendOf({ ...base, jitter: 60 })).toEqual(trendOf(base));
    // 점은 벌어진다.
    const dots = (props: Partial<ChartProps>) =>
      scene(props, rows).targets!.map((t) => t.x);
    expect(dots({ ...base, jitter: 60 })).not.toEqual(dots(base));
  });

  it("종류를 바꿔 방향 값이 남은 sparkline 의 안내선은 가리킨 점의 x 에 선다", () => {
    const props = {
      ...CHART_DEFAULT_PROPS,
      chartType: "sparkline",
      orientation: "horizontal",
      showTooltip: true,
    } as ChartProps;
    const s = scene(props, [
      { category: "a", value: 1 },
      { category: "b", value: 9 },
      { category: "c", value: 4 },
    ]);
    const target = s.targets![1]!;
    expect(chartHoverGuide(props, target, false, s.plot)!.at).toBe(target.x);
  });
});
