/**
 * 참조 (shadcn.io) 와 같게 — 선 · 원형 갈래 (2026-12-28): stream · bump · slope · sparkline · radialColumn · radialArea ·
 * radial · radar · pie. 가리킨 대상마다 무엇이 남고 흐려지는지, 정지 모양의 요점, 강조를 끈 차트의 대상은 그대로.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  completeChartCreationPropsSync,
  createChartInitialProps,
  getChartPresetId,
} from "../authoring";
import { CHART_DEFAULT_METRICS, computeChartScene } from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  ChartType,
  Mark,
  PathMark,
  TextMark,
} from "../types";

const SIZE = { width: 640, height: 360 };
/** 팔레트로 새로 놓은 차트. */
function created(
  type: ChartType,
  patch: Partial<ChartProps> = {},
  paletteId?: string,
): { props: ChartProps; scene: ChartScene } {
  const { data, ...props } = completeChartCreationPropsSync(
    createChartInitialProps(type, paletteId),
  ) as unknown as ChartProps & { data: ChartRow[] };
  const own = { ...props, ...patch } as ChartProps;
  return {
    props: own,
    scene: computeChartScene(own, data, SIZE, CHART_DEFAULT_METRICS),
  };
}
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const texts = (s: ChartScene) =>
  s.marks.filter((m): m is TextMark => m.kind === "text");
const staysOf = (m: Mark) => m.stay ?? m.focus;

beforeAll(async () => {
  await Promise.all([loadChartFamily("category"), loadChartFamily("art")]);
});

describe("새 차트의 시작 값", () => {
  it("기존 프리셋으로 읽힌다 (「Custom」 이 아니다)", () => {
    const id = (type: ChartType) => getChartPresetId(type, created(type).props);
    expect(
      ["stream", "sparkline", "radialColumn", "radialArea", "radial"].map((t) =>
        id(t as ChartType),
      ),
    ).toEqual(["plain", "plain", "dots", "default", "total"]);
  });
  it("pie · donut 은 이름표를 끄고 범례를 켠다 — donut 은 가운데 값이 바뀐다", () => {
    expect(created("pie").props).toMatchObject({
      showValueLabels: false,
      showLegend: true,
    });
    expect(created("pie", {}, "chart-donut").props).toMatchObject({
      showValueLabels: false,
      showLegend: true,
      showTotal: true,
      centerValue: "active",
    });
  });
  it("radar 는 동심선의 값을 보인다", () => {
    const labels = texts(created("radar").scene).map((m) => m.text);
    expect(labels.length).toBeGreaterThanOrEqual(5);
  });
});

describe("stream", () => {
  it("이름이 띠 안에 있고 (칠 위 대비 색 · 굵게), 띠와 같은 열쇠로 묶인다", () => {
    const { scene } = created("stream");
    expect(scene.legend).toBeNull();
    const bands = paths(scene);
    const names = texts(scene);
    expect(names.length).toBeGreaterThanOrEqual(4);
    for (const band of bands) expect(band.strokePaint).toBe("surface");
    for (const name of names) {
      const band = bands.find((m) => m.legendKey === name.legendKey)!;
      expect(name.inkOn).toBe(band.fillSeries);
      expect(name.weight).toBe(600);
    }
    expect(new Set(bands.map((m) => m.legendKey)).size).toBe(bands.length);
  });
  it("대상은 날짜 열 그대로다 — 안내선과 모든 계열", () => {
    const { scene } = created("stream");
    expect(scene.targets![3]).toMatchObject({ id: "col-3" });
    expect(scene.targets![3]!.guide).toBeTruthy();
    expect(scene.targets![3]!.entries).toHaveLength(6);
  });
});

describe("bump", () => {
  it("가리킨 선 하나 — 선 · 점 · 이름이 같이 남는다", () => {
    const { scene } = created("bump");
    expect(scene.targets!.map((t) => t.id)).toEqual(
      [0, 1, 2, 3, 4, 5].map((i) => `item-${i}`),
    );
    const stayed = [...paths(scene), ...texts(scene)].filter((m) =>
      staysOf(m)?.includes("item-0"),
    );
    // 선 1 · 점 7 · 시작 순위 · 이름.
    expect(stayed).toHaveLength(10);
    for (const m of [...paths(scene), ...texts(scene)])
      expect(staysOf(m)).toHaveLength(1);
    expect(scene.targets![0]!.entries.map((e) => e.text)).toEqual(
      [5, 4, 4, 3, 2, 2, 1].map((r) => `#${r}`),
    );
    expect(scene.targets![0]!.rows).toHaveLength(7);
  });
  it("항목마다 제 계열 색 — 고른 항목이 있을 때만 나머지가 neutral", () => {
    const lines = (s: ChartScene) =>
      paths(s).filter(
        (m) => m.fillPaint === undefined && !m.fillSeries && m.d.includes("C"),
      );
    expect(
      new Set(lines(created("bump").scene).map((m) => m.strokeSeries)).size,
    ).toBe(6);
    expect(
      lines(created("bump", { highlight: ["App A"] }).scene).map(
        (m) => m.strokePaint,
      ),
    ).toEqual([...Array(5).fill("neutral"), "accent"]);
  });
  it("히트 꺾은선이 그린 곡선 위에 있다 — 시점 사이의 가운데도", () => {
    const { scene } = created("bump");
    const target = scene.targets![0]!;
    const drawn = paths(scene).find(
      (m) => m.stay?.[0] === "item-0" && m.d.includes("C"),
    )!;
    const nums = (d: string) =>
      [...d.matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]));
    const [x0, y0, , c1, , c2, x1, y1] = nums(drawn.d);
    const mid = { x: (x0! + x1!) / 2, y: (y0! + 3 * c1! + 3 * c2! + y1!) / 8 };
    const hit = nums(target.path!);
    expect(hit[8]!).toBeCloseTo(mid.x, 0);
    expect(hit[9]!).toBeCloseTo(mid.y, 0);
  });
  it("선택 key 는 대상이 갖는다 ([항목])", () => {
    const { scene } = created("bump", { selectionMode: "multiple" });
    expect(scene.targets![0]!.selectKey).toBe(JSON.stringify(["Our app"]));
  });
  it("강조를 끄면 시점의 열 그대로", () => {
    const { scene } = created("bump", { hoverStyle: "default" });
    expect(scene.targets!.map((t) => t.id)).toEqual(
      [0, 1, 2, 3, 4, 5, 6].map((i) => `col-${i}`),
    );
    expect(scene.marks.some((m) => m.stay)).toBe(false);
  });
});

describe("slope", () => {
  it("굵기는 모두 2, 저절로 강조하는 항목 없이 오름 positive · 내림 negative", () => {
    const { scene } = created("slope");
    expect(scene.targets!.map((t) => t.strokeWidth)).toEqual([2, 2, 2, 2, 2]);
    expect(
      scene.targets!.map((t) => t.entries[1]!.series ?? t.entries[1]!.paint),
    ).toEqual(["positive", "negative", "negative", "negative", "negative"]);
  });
  it("양쪽 글자도 항목과 같이 남는다 · 시점 이름은 굵게", () => {
    const labels = texts(created("slope").scene);
    expect(labels.filter((m) => m.stay?.[0] === "item-2")).toHaveLength(2);
    expect(labels.filter((m) => m.weight === 700)).toHaveLength(2);
    expect(
      texts(created("slope", { hoverStyle: "default" }).scene).some(
        (m) => m.stay,
      ),
    ).toBe(false);
  });
});

describe("sparkline", () => {
  it("계열 색의 가는 선과 면만 — 끝 값 · 끝 점이 없다", () => {
    const { scene } = created("sparkline");
    expect(texts(scene)).toHaveLength(0);
    expect(
      paths(scene).map((m) => [m.fillSeries, m.strokeSeries, m.strokeWidth]),
    ).toEqual([
      [0, undefined, undefined],
      [undefined, 0, 1.5],
    ]);
    expect(scene.hoverLines![0]!.mark).toMatchObject({ strokeSeries: 0 });
  });
  it("막대도 모두 계열 색", () => {
    const { scene } = created("sparkline", { shape: "bar" });
    expect(new Set(paths(scene).map((m) => m.fillSeries))).toEqual(
      new Set([0]),
    );
  });
});

describe("radialColumn · radialArea — 바늘과 가운데 값", () => {
  it("점열은 흐리지 않는다 — 바늘이 가리킨 각도로, 선택은 그대로", () => {
    const { scene } = created("radialColumn", { selectionMode: "multiple" });
    const bars = paths(scene).filter((m) => m.fillSeries !== undefined);
    expect(bars.length).toBeGreaterThan(0);
    for (const m of bars) {
      expect(m.brighten ?? staysOf(m)).toBeUndefined();
      expect(m.selectTargets).toHaveLength(1);
    }
    for (const t of scene.targets!) {
      expect(t.lift).toHaveLength(2);
      expect(t.guideBar).toBeUndefined();
    }
  });
  it("막대 모양은 가리킨 칸만 남는다", () => {
    const { scene } = created("radialColumn", { shape: "bar" });
    const bars = paths(scene).filter((m) => m.fillSeries !== undefined);
    expect(bars.every((m) => m.brighten?.length === 1)).toBe(true);
    expect(scene.targets!.some((t) => t.lift)).toBe(false);
  });
  it("radialArea — 바늘 + 계열마다의 점, 선 1.5", () => {
    const { scene } = created("radialArea");
    const t = scene.targets![6]!;
    expect(t.lift).toHaveLength(2);
    expect(t.points!.map((p) => p.series)).toEqual([0, 1]);
    expect(
      new Set(
        paths(scene)
          .filter((m) => m.strokeSeries !== undefined)
          .map((m) => m.strokeWidth),
      ),
    ).toEqual(new Set([1.5]));
  });
  it.each(["radialColumn", "radialArea"] as const)(
    "%s — 가운데 합계는 가리키는 동안 물러나고, 대상이 구멍과 원래 값을 싣는다",
    (type) => {
      const { scene } = created(type);
      const total = texts(scene).filter((m) => m.focus);
      expect(total.map((m) => m.focus)).toEqual([[], []]);
      for (const t of scene.targets!) {
        expect(t.arc!.r0).toBeGreaterThan(40);
        expect(t.entries.every((e) => typeof e.raw === "number")).toBe(true);
      }
      // 가운데 값을 끄면 대상은 원 전체 · 서식 전 값 없음 · 합계 글자는 표시 없음.
      const off = created(type, { centerValue: "total" }).scene;
      expect(off.targets![0]!.arc!.r0).toBe(0);
      expect(off.targets![0]!.entries[0]!.raw).toBeUndefined();
      expect(texts(off).some((m) => m.focus)).toBe(false);
    },
  );
  it("합계를 끄면 가운데를 비우지 않는다 — 막대로 바꾼 새 차트의 안 반지름은 저장된 막대 차트와 같다", () => {
    const fills = (type: ChartType, own: Partial<ChartProps>) =>
      paths(created(type, own).scene)
        .filter((m) => m.fillSeries !== undefined)
        .map((m) => m.d);
    const bar = { shape: "bar", showTotal: false } as const;
    expect(fills("radialColumn", bar)).toEqual(
      fills("radialColumn", { ...bar, centerValue: undefined }),
    );
    expect(fills("radialArea", { showTotal: false })).toEqual(
      fills("radialArea", { showTotal: false, centerValue: undefined }),
    );
    expect(created("radialColumn", bar).scene.targets![0]!.arc!.r0).toBe(0);
  });
  it.each([
    ["pie", { fillPattern: "dots" }, "chart-donut"],
    ["radial", { angleTicks: true }, undefined],
  ] as const)(
    "%s — 모양을 켜 scene host 가 그려도 가운데 합계가 물러난다",
    (type, own, palette) => {
      const center = texts(
        created(type, own as Partial<ChartProps>, palette).scene,
      ).filter((m) => m.focus);
      expect(center.map((m) => m.focus)).toEqual([[], []]);
    },
  );
  it("강조를 끄면 바늘 · 점이 없다", () => {
    for (const type of ["radialColumn", "radialArea"] as const)
      expect(
        created(type, { hoverStyle: "default" }).scene.targets!.some(
          (t) => t.lift || t.points,
        ),
      ).toBe(false);
  });
});
