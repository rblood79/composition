// ADR-352 Phase 7-B — 분포 종류의 방향 · 묶음 · 항목 색 (box · beeswarm · histogram · ridgeline).
import { beforeAll, describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import { CHART_DEFAULT_METRICS, CHART_DEFAULT_PROPS } from "../metrics";
import { seriesIdentity } from "../presentation";
import { CHART_OTHERS_COLOR_INDEX } from "../budget";
import { approxTextWidth } from "../scales";
import { SKIA_PRIMITIVES } from "../../renderers/skiaPrimitives";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  Mark,
  PathMark,
  TextMark,
} from "../types";

beforeAll(async () => {
  await loadChartFamily("distribution");
  await loadChartFamily("layers");
});

const SIZE = { width: 640, height: 340 };
const REGIONS = ["US East", "EU West", "Asia"];
const DEVICES = ["Desktop", "Mobile"];
const rows: ChartRow[] = REGIONS.flatMap((region, r) =>
  DEVICES.flatMap((device, d) =>
    Array.from({ length: 24 }, (_, i) => ({
      region,
      device,
      // (기본 이름의 열이 있어도 `color` 를 적지 않으면 읽지 않는다.)
      series: device,
      ms: 100 + r * 60 + d * 90 + ((i * 37) % 80) + (i === 23 ? 300 : 0),
    })),
  ),
);
const draw = (
  props: Partial<ChartProps>,
  data: readonly ChartRow[] = rows,
  size = SIZE,
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      dimension: "region",
      metric: "ms",
      showTooltip: true,
      gridLine: "dashed",
      ...props,
    } as ChartProps,
    data,
    size,
    CHART_DEFAULT_METRICS,
  );
const paths = (scene: ChartScene, id?: string) =>
  scene.marks.filter(
    (m): m is PathMark =>
      m.kind === "path" && (id === undefined || !!m.brighten?.includes(id)),
  );
const fillsOf = (marks: readonly PathMark[]) =>
  marks.flatMap((m) => (m.fillSeries === undefined ? [] : [m.fillSeries]));
const looks = (name: string, look: object) => ({
  seriesConfig: [{ key: seriesIdentity("group", name), ...look }],
});
/** 표식이 차트 상자 안에 있다. */
function expectInside(scene: ChartScene) {
  const spot = (m: Mark): number[] => {
    if (m.kind === "line") return [m.x1, m.y1, m.x2, m.y2];
    if (m.kind === "text") {
      const w = approxTextWidth(m.text, CHART_DEFAULT_METRICS.fontSize);
      const x =
        m.anchor === "end"
          ? m.x - w
          : m.anchor === "middle"
            ? m.x - w / 2
            : m.x;
      return [x, m.y, x + w, m.y];
    }
    const b = m.kind === "path" ? m.bbox : m;
    return [b.x, b.y, b.x + b.w, b.y + b.h];
  };
  for (const m of [
    ...scene.marks,
    ...scene.axes.flatMap((a) => [...a.ticks, ...a.grid]),
  ]) {
    const [x0, y0, x1, y1] = spot(m as Mark) as [
      number,
      number,
      number,
      number,
    ];
    expect(Math.min(x0, x1)).toBeGreaterThanOrEqual(-0.5);
    expect(Math.min(y0, y1)).toBeGreaterThanOrEqual(-0.5);
    expect(Math.max(x0, x1)).toBeLessThanOrEqual(scene.size.width + 0.5);
    expect(Math.max(y0, y1)).toBeLessThanOrEqual(scene.size.height + 0.5);
  }
}

describe("새 키를 적지 않은 차트는 그대로", () => {
  it.each([
    ["box", { orientation: "vertical" }],
    ["beeswarm", { itemLayout: "rows" }],
    ["histogram", { stackType: "dodged", color: "device" }],
    ["histogram", { stackType: "stacked", color: "" }],
    ["histogram", { stackType: "stacked", color: "device", shape: "step" }],
    ["ridgeline", { colorBy: "series" }],
  ] as const)("%s %o", (chartType, props) => {
    const { orientation: _o, itemLayout: _i, ...rest } = props as ChartProps;
    const plain = { ...rest, stackType: "dodged" } as Partial<ChartProps>;
    expect(draw({ chartType, ...props } as Partial<ChartProps>)).toEqual(
      draw({ chartType, ...plain }),
    );
  });

  it("box · beeswarm — `series` 열이 있어도 `color` 를 적지 않으면 한 색이다", () => {
    for (const chartType of ["box", "beeswarm"] as const)
      expect([...new Set(fillsOf(paths(draw({ chartType }))))]).toEqual([0]);
  });
});

describe("box — 방향", () => {
  it.each(["box", "violin", "both"] as const)(
    "%s — 가로는 값이 x, 범주가 위에서 아래로",
    (shape) => {
      const scene = draw({
        chartType: "box",
        shape,
        orientation: "horizontal",
      });
      const targets = scene.targets!;
      expect(targets.map((t) => t.title)).toEqual(REGIONS);
      expect(targets.map((t) => t.y)).toEqual(
        [...targets.map((t) => t.y)].sort((a, b) => a - b),
      );
      for (const [k, t] of targets.entries()) {
        const shapeMark = paths(scene, `group-${k}`)[0]!;
        // 모양은 자기 줄 안에 있고 값 방향으로 길다.
        expect(shapeMark.bbox.w).toBeGreaterThan(shapeMark.bbox.h);
        expect(shapeMark.bbox.y).toBeGreaterThanOrEqual(t.rect!.y - 0.1);
      }
      expect(scene.axes.map((a) => a.axis)).toEqual(["x"]);
      const names = scene.marks.filter((m): m is TextMark => m.kind === "text");
      expect(names.map((m) => m.text)).toEqual(REGIONS);
      expectInside(scene);
    },
  );

  it("가로 상자의 폭은 세로 상자와 같은 사분위 값이다", () => {
    const horizontal = draw({ chartType: "box", orientation: "horizontal" });
    const box = paths(horizontal, "group-0").find(
      (m) => m.fillSeries !== undefined,
    )!;
    const median = horizontal.marks.filter(
      (m) => m.kind === "line" && m.paint === "surface",
    );
    expect(median).toHaveLength(3);
    for (const m of median) if (m.kind === "line") expect(m.x1).toBe(m.x2);
    const m0 = median[0]!;
    if (m0.kind === "line") {
      expect(m0.x1).toBeGreaterThan(box.bbox.x);
      expect(m0.x1).toBeLessThan(box.bbox.x + box.bbox.w);
    }
  });

  it("레이어 — 가로에서도 선이 묶음의 값 자리를 지난다", () => {
    const scene = draw({
      chartType: "box",
      orientation: "horizontal",
      layers: [{ id: "avg", type: "line", value: "ms" }],
    } as Partial<ChartProps>);
    expect(scene.targets).toHaveLength(3);
    expect(scene.targets![0]!.entries.at(-1)!.label).toBe("ms");
    const line = paths(scene).find((m) => m.brighten === undefined)!;
    expect(line.bbox.h).toBeGreaterThan(100);
  });
});

describe("box — 묶음", () => {
  it.each(["box", "both"] as const)(
    "%s — 범주마다 묶음이 나란히, 묶음마다 팔레트 색",
    (shape) => {
      const scene = draw({ chartType: "box", shape, color: "device" });
      for (const k of REGIONS.keys()) {
        const own = paths(scene, `group-${k}`).filter(
          (m) => m.fillSeries !== undefined && m.fillOpacity === 1,
        );
        expect(fillsOf(own)).toEqual([0, 1]);
        expect(own[0]!.bbox.x + own[0]!.bbox.w).toBeLessThan(own[1]!.bbox.x);
        const { rect } = scene.targets![k]!;
        expect(own[0]!.bbox.x).toBeGreaterThan(rect!.x);
        expect(own[1]!.bbox.x + own[1]!.bbox.w).toBeLessThan(rect!.x + rect!.w);
      }
      expectInside(scene);
    },
  );

  it("툴팁은 범주 하나에 묶음마다 중앙값, 이름과 순서는 시리즈 표", () => {
    const scene = draw({
      chartType: "box",
      color: "device",
      seriesConfig: [
        { key: seriesIdentity("group", "Mobile"), label: "Phone" },
      ],
    });
    expect(scene.targets).toHaveLength(3);
    const [first] = scene.targets!;
    expect(first!.entries.map((e) => e.label)).toEqual([
      "Phone median",
      "Desktop median",
    ]);
    expect(first!.entries.map((e) => e.series)).toHaveLength(2);
    expect(first!.rows).toHaveLength(48);
  });

  it("수염 · 끝선 · 이상값도 묶음 색이다", () => {
    const scene = draw({ chartType: "box", color: "device" });
    const strokes = paths(scene, "group-0").flatMap(
      (m) => m.strokeSeries ?? [],
    );
    expect(strokes).toEqual([0, 0, 0, 0, 1, 1, 1, 1]);
    expect(
      paths(scene).some((m) => m.strokePaint !== undefined || m.fillPaint),
    ).toBe(false);
  });

  it("없는 묶음은 자리를 비우지 않는다 — 있는 것만 범주 가운데로", () => {
    const scene = draw(
      { chartType: "box", color: "device" },
      rows.filter((r) => !(r.region === "Asia" && r.device === "Desktop")),
    );
    const [only] = paths(scene, "group-2").filter(
      (m) => m.fillSeries !== undefined,
    );
    expect(only!.fillSeries).toBe(1);
    expect(only!.bbox.x + only!.bbox.w / 2).toBeCloseTo(
      scene.targets![2]!.x,
      0,
    );
  });

  it("적은 강조 — 나머지 범주가 흐려지고 고른 범주는 묶음 색 그대로", () => {
    const scene = draw({
      chartType: "box",
      color: "device",
      highlight: ["EU West"],
    });
    const of = (k: number) => [...new Set(fillsOf(paths(scene, `group-${k}`)))];
    expect(of(0)).toEqual([CHART_OTHERS_COLOR_INDEX]);
    expect(of(1)).toEqual([0, 1]);
  });

  it("무늬 · 이어지는 색", () => {
    const scene = draw({
      chartType: "box",
      color: "device",
      ...looks("Mobile", {
        pattern: "stripes",
        colorToken2: "--chart-series-4",
      }),
    });
    const styled = paths(scene).filter((m) => m.fillPattern === "stripes");
    expect(styled).toHaveLength(3);
    expect(styled[0]!.fillGradient!.stops.map((s) => s.series)).toEqual([1, 3]);
  });

  it("범례는 묶음 이름, 표식은 색 번호로 이어진다", () => {
    const scene = draw({
      chartType: "box",
      shape: "both",
      color: "device",
      showLegend: true,
    });
    expect(scene.legend!.items.map((i) => i.label)).toEqual(DEVICES);
    // 상자 (칠 위 대비색) 도 자기 묶음을 안다.
    expect(
      paths(scene, "group-0").filter((m) => m.fillPaint === "surface")[1]!
        .colorKey,
    ).toBe(1);
  });

  it("작은 상자 · 긴 이름 · 음수에서도 상자 안", () => {
    const long = rows.map((r) => ({
      ...r,
      region: `${String(r.region)} 정비 대대 엔진 교환반 기록`,
      ms: Number(r.ms) - 250,
    }));
    for (const orientation of ["vertical", "horizontal"] as const)
      for (const shape of ["box", "violin", "both"] as const)
        expectInside(
          draw(
            { chartType: "box", shape, orientation, color: "device" },
            long,
            { width: 320, height: 180 },
          ),
        );
  });
});

it("왼쪽 범례에서도 이름이 줄지 않는다", () => {
  for (const props of [
    { chartType: "box", orientation: "horizontal" },
    { chartType: "beeswarm" },
  ] as const) {
    const scene = draw({
      ...props,
      color: "device",
      showLegend: true,
      legendPosition: "left",
    });
    expect(
      scene.marks.flatMap((m) =>
        m.kind === "text" && m.role === "tick" ? [m.text] : [],
      ),
    ).toEqual(REGIONS);
  }
});

it("Canvas — 새 키가 scene 까지 닿고 묶음 색 선도 크기가 있는 path 다", () => {
  const shapes = (props: Partial<ChartProps>) =>
    SKIA_PRIMITIVES.chart_scene!({
      props: {
        ...CHART_DEFAULT_PROPS,
        dimension: "region",
        metric: "ms",
        ...props,
        data: rows,
        _containerWidth: 640,
        _containerHeight: 340,
        _chartRule: { series: ["{s.1}", "{s.2}", "{s.3}"], axis: "", grid: "" },
      },
      size: { height: 340 } as never,
      visual: undefined,
      paint: {} as never,
      style: undefined,
    }) as unknown as Record<string, unknown>[];
  const segments = shapes({
    chartType: "box",
    color: "device",
    orientation: "horizontal",
  }).filter(
    (s) => s.type === "path" && [1.5, 2].includes(Number(s.strokeWidth)),
  );
  expect(segments).toHaveLength(24);
  for (const s of segments) {
    expect(Number(s.width)).toBeGreaterThan(0);
    expect(Number(s.height)).toBeGreaterThan(0);
  }
  expect(new Set(segments.map((s) => s.stroke)).size).toBe(2);
  const differs = (props: Partial<ChartProps>, off: Partial<ChartProps>) =>
    expect(shapes(props)).not.toEqual(shapes({ ...props, ...off }));
  differs(
    { chartType: "beeswarm", itemLayout: "columns" },
    { itemLayout: undefined },
  );
  differs(
    { chartType: "histogram", color: "device", stackType: "stacked" },
    { stackType: "dodged" },
  );
  differs(
    { chartType: "ridgeline", colorBy: "category" },
    { colorBy: "series" },
  );
});

describe("beeswarm", () => {
  it("columns — 값이 세로, 무리가 가로로 놓인다", () => {
    const scene = draw({ chartType: "beeswarm", itemLayout: "columns" });
    expect(scene.axes.map((a) => a.axis)).toEqual(["y", "x"]);
    expect(scene.axes[1]!.ticks.map((t) => t.text)).toEqual(REGIONS);
    const xs = REGIONS.map((_, g) =>
      scene
        .targets!.filter((t) => rows[t.rows[0]!]!.region === REGIONS[g])
        .map((t) => t.x),
    );
    expect(Math.max(...xs[0]!)).toBeLessThan(Math.min(...xs[1]!));
    expect(Math.max(...xs[1]!)).toBeLessThan(Math.min(...xs[2]!));
    // 값이 클수록 위.
    const top = scene.targets!.reduce((a, b) => (a.y < b.y ? a : b));
    expect(rows[top.rows[0]!]!.ms).toBe(Math.max(...rows.map((r) => +r.ms!)));
    // 중앙값은 무리를 가로지르는 선이고 글자는 겹치지 않는 윗줄에.
    const medians = scene.marks.filter(
      (m) => m.kind === "line" && m.role === "axis",
    );
    expect(medians).toHaveLength(3);
    for (const m of medians) if (m.kind === "line") expect(m.y1).toBe(m.y2);
    const notes = scene.marks.filter((m): m is TextMark => m.kind === "text");
    expect(notes.map((m) => m.text.startsWith("Median"))).toEqual([
      true,
      true,
      true,
    ]);
    expect(new Set(notes.map((m) => m.y)).size).toBe(1);
    const dotTop = Math.min(...scene.targets!.map((t) => t.y - t.dotR!));
    expect(notes[0]!.y + CHART_DEFAULT_METRICS.fontSize / 2).toBeLessThan(
      dotTop,
    );
    expectInside(scene);
  });

  it("color — 한 무리 안의 점마다 묶음 색, 자리는 그대로", () => {
    const plain = draw({ chartType: "beeswarm", dimension: "" });
    const scene = draw({
      chartType: "beeswarm",
      dimension: "",
      color: "device",
    });
    expect(paths(scene).map((m) => m.d)).toEqual(paths(plain).map((m) => m.d));
    expect(paths(scene).map((m) => m.fillSeries)).toEqual(
      rows.map((r) => DEVICES.indexOf(String(r.device))),
    );
    const entry = scene.targets![0]!.entries.at(-1)!;
    expect([entry.label, entry.series]).toEqual(["Desktop", 0]);
  });

  it("color — 범례 · 적은 강조", () => {
    const scene = draw({
      chartType: "beeswarm",
      color: "device",
      showLegend: true,
      highlight: ["Asia"],
    });
    expect(scene.legend!.items.map((i) => i.label)).toEqual(DEVICES);
    const at = (region: string) => [
      ...new Set(
        paths(scene)
          .filter((_, i) => rows[i]!.region === region)
          .map((m) => m.fillSeries),
      ),
    ];
    expect(at("US East")).toEqual([CHART_OTHERS_COLOR_INDEX]);
    expect(at("Asia")).toEqual([0, 1]);
  });

  it("작은 상자 · 긴 이름", () => {
    const long = rows.map((r) => ({
      ...r,
      region: `${String(r.region)} 정비 대대 엔진 교환반 기록`,
    }));
    for (const itemLayout of ["rows", "columns"] as const)
      expectInside(
        draw({ chartType: "beeswarm", itemLayout, color: "device" }, long, {
          width: 320,
          height: 180,
        }),
      );
  });
});

describe("histogram — 누적", () => {
  const stacked = {
    chartType: "histogram",
    color: "device",
    stackType: "stacked",
    percentiles: [],
    binWidth: 50,
  } as const;
  const bars = (scene: ChartScene, i: number) =>
    paths(scene, `bin-${i}`).filter((m) => m.fillSeries !== undefined);

  it("묶음을 같은 구간 안에 쌓고 축이 합을 담는다", () => {
    const scene = draw(stacked);
    let both = 0;
    scene.targets!.forEach((t, i) => {
      const own = bars(scene, i);
      if (own.length < 2) return;
      both++;
      expect(fillsOf(own)).toEqual([0, 1]);
      expect(own[0]!.bbox.x).toBe(own[1]!.bbox.x);
      // 둘째 칸의 바닥 = 첫 칸의 위.
      expect(own[1]!.bbox.y + own[1]!.bbox.h).toBeCloseTo(own[0]!.bbox.y, 1);
      expect(t.y).toBeCloseTo(own[1]!.bbox.y, 1);
      expect(own[1]!.bbox.y).toBeGreaterThanOrEqual(t.rect!.y - 0.1);
    });
    expect(both).toBeGreaterThan(2);
    // 겹치는 윤곽선이 없다.
    expect(paths(scene).some((m) => m.brighten === undefined)).toBe(false);
    expectInside(scene);
  });

  it("툴팁은 묶음마다 한 줄, 범례도 같은 색", () => {
    const scene = draw({ ...stacked, showLegend: true });
    expect(scene.targets![2]!.entries.map((e) => [e.label, e.series])).toEqual([
      ["Desktop", 0],
      ["Mobile", 1],
    ]);
    expect(
      scene.legend!.items.map((i) => [i.label, i.swatch.fillPaint]),
    ).toEqual([
      ["Desktop", undefined],
      ["Mobile", undefined],
    ]);
  });

  it("색을 바꾼 묶음도 가리킨 구간이 자기 범례 항목을 안다", () => {
    const scene = draw({
      ...stacked,
      showLegend: true,
      ...looks("Desktop", { colorToken: "--chart-series-4" }),
    });
    expect(scene.targets![0]!.entries.map((e) => e.series)).toEqual([3, 1]);
    expect(scene.targets![0]!.legendKeys).toEqual(
      scene.legend!.items.map((i) => i.focusKey),
    );
  });

  it("묶음 셋도 모두 쌓는다 — 빼면 구간의 높이가 사실과 다르다", () => {
    const scene = draw({ ...stacked, color: "region" });
    expect(scene.diagnostics ?? []).toEqual([]);
    expect(scene.targets![0]!.entries).toHaveLength(3);
  });

  it("미리 센 구간", () => {
    const scene = draw(
      {
        ...stacked,
        dataMode: "binned",
        binStartField: "a",
        binEndField: "b",
        countField: "n",
        binWidth: undefined,
      },
      [
        { a: 0, b: 10, n: 3, device: "Desktop" },
        { a: 0, b: 10, n: 1, device: "Mobile" },
        { a: 10, b: 20, n: 2, device: "Mobile" },
      ],
    );
    const [low, high] = bars(scene, 0);
    expect(low!.bbox.h / high!.bbox.h).toBeCloseTo(3, 1);
    // 빈 칸은 그리지 않는다 — 있는 묶음이 바닥에서 시작한다.
    const [only, ...rest] = bars(scene, 1);
    expect(rest).toEqual([]);
    expect(only!.fillSeries).toBe(1);
    expect(only!.bbox.y + only!.bbox.h).toBeCloseTo(
      low!.bbox.y + low!.bbox.h,
      1,
    );
  });

  it("둥근 모서리는 쌓은 막대의 바깥만", () => {
    const own = bars(draw({ ...stacked, barRadius: 6 }), 2);
    // 아래 칸은 위 모서리가 곧고, 위 칸은 아래 모서리가 곧다.
    expect(own.map((m) => (m.d.match(/A/g) ?? []).length)).toEqual([2, 2]);
  });
});

describe("ridgeline — 행마다의 색", () => {
  const swatches = (scene: ChartScene) =>
    scene.targets!.map((t) => t.entries[0]!.series ?? t.entries[0]!.paint);

  it("colorBy category — 행마다 팔레트 차례, 기본 강조는 물러난다", () => {
    const scene = draw({ chartType: "ridgeline", colorBy: "category" });
    expect(swatches(scene)).toEqual([0, 1, 2]);
    expect(fillsOf(paths(scene))).toEqual([0, 1, 2]);
    expect(paths(scene).flatMap((m) => m.strokeSeries ?? [])).toEqual([
      0, 1, 2,
    ]);
  });

  it("적은 강조가 이긴다", () => {
    const scene = draw({
      chartType: "ridgeline",
      colorBy: "category",
      highlight: ["EU West"],
    });
    expect(swatches(scene)).toEqual([0, "accent", 2]);
  });

  it("정렬해도 행의 색은 그대로", () => {
    const scene = draw({
      chartType: "ridgeline",
      colorBy: "category",
      sort: "descending",
    });
    expect(scene.targets!.map((t) => t.title)).toEqual([...REGIONS].reverse());
    expect(swatches(scene)).toEqual([2, 1, 0]);
  });

  it("한 행만 색 · 무늬를 정한다", () => {
    const scene = draw({
      chartType: "ridgeline",
      ...looks("Asia", { colorToken: "--chart-series-3", pattern: "dots" }),
    });
    expect(swatches(scene)).toEqual([0, 0, 2]);
    expect(
      paths(scene)
        .map((m) => m.fillPattern)
        .filter(Boolean),
    ).toEqual(["dots"]);
  });
});
