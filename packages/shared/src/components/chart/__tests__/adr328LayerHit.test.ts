/**
 * ADR-328 §6.1 — 레이어 조합 scene 의 hit 규칙 (`hitLayerMark` → `hitChartTarget`).
 * - 포인터가 덮은 표식 (점 · 그리기 순서를 실은 부분) 중 `z` 가 가장 큰 것, 없으면 범주 대상 (부채꼴).
 * - HC1 대조: 레이어 없는 scene (44 종류 표본) 은 8 px 격자 어디서도 새 규칙이 맞지 않는다 — 기존 규칙 그대로.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  CHART_FAMILY_OF,
  CHART_TYPES,
  chartFamilyOf,
  computeChartScene,
  createChartInitialProps,
  getChartDescriptor,
  getChartFamily,
  loadChartFamily,
  type ChartLayer,
  type ChartProps,
  type ChartRow,
  type ChartScene,
  type ChartType,
} from "@composition/rendering";
import { hitChartPart, hitChartTarget, hitLayerMark } from "../chartTargets";

beforeAll(async () => {
  for (const id of new Set(Object.values(CHART_FAMILY_OF)))
    await loadChartFamily(id);
  await loadChartFamily("layers");
});

const SIZE = { width: 400, height: 400 };
// 같은 세 행 — base 와 레이어가 같이 읽는다.
const ROWS: ChartRow[] = [
  { id: "r0", month: "A", value: 4, target: 5 },
  { id: "r1", month: "B", value: 8, target: 3 },
  { id: "r2", month: "C", value: 6, target: 9 },
];

const scene = (
  chartType: "radialArea" | "radialColumn" | "radialScatter",
  layers: ChartLayer[],
  patch: Partial<ChartProps> = {},
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor(chartType).defaults,
      chartType,
      dimension: "month",
      metric: "value",
      showLegend: false,
      showTooltip: true,
      layers,
      ...patch,
    } as ChartProps,
    ROWS,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
const idAt = (s: ChartScene, x: number, y: number) =>
  s.targets![hitChartTarget(s.targets!, x, y)]?.id;

describe("ADR-328 §6.1 — 덮은 표식이 범주 대상보다 먼저", () => {
  it("radialArea base + radialScatter 레이어 — 점 중심 → `<레이어 id>:pt-0`, 점 밖 부채꼴 안 → `cat-0`", () => {
    const s = scene("radialArea", [
      { id: "L1", type: "radialScatter", value: "target" },
    ]);
    const dot = s.targets!.find((t) => t.id === "L1:pt-0")!;
    const sector = s.targets!.find((t) => t.id === "cat-0")!;
    // 점은 부채꼴 (범주 대상) 안에 있다 — 기존 규칙이면 부채꼴이 맞는다.
    expect(
      Math.hypot(dot.x - sector.arc!.cx, dot.y - sector.arc!.cy),
    ).toBeLessThan(sector.arc!.r1);
    expect(idAt(s, dot.x, dot.y)).toBe("L1:pt-0");
    expect(idAt(s, dot.x + dot.dotR! - 0.5, dot.y)).toBe("L1:pt-0");
    // 점 밖 (반지름 + 4 px) · 같은 부채꼴 안.
    expect(idAt(s, dot.x, dot.y + dot.dotR! + 4)).toBe("cat-0");
  });

  it("radialScatter base + radialColumn 레이어 (선택 켬) — 막대가 덮은 base 점은 막대 (위에 그린 것) 가 맞는다", () => {
    const s = scene(
      "radialScatter",
      [{ id: "L1", type: "radialColumn", value: "target" }],
      { selectionMode: "multiple", idKey: "id" },
    );
    // A: base 4 · 레이어 5 → base 점이 막대 안.
    const dot = s.targets!.find((t) => t.id === "pt-0")!;
    const hit = hitChartTarget(s.targets!, dot.x, dot.y);
    expect(s.targets![hit]!.id).toBe("L1:cat-0");
    const part = hitChartPart(s.targets![hit]!, dot.x, dot.y);
    expect(s.targets![hit]!.parts![part]!.selectKey).toBe(
      JSON.stringify(["A", ["layer", "L1"]]),
    );
    // B: base 8 · 레이어 3 → base 점이 막대 밖 (부채꼴 안) — 점이 맞는다.
    const out = s.targets!.find((t) => t.id === "pt-1")!;
    expect(idAt(s, out.x, out.y)).toBe("pt-1");
  });

  it("겹친 점 둘 (base 점 · 레이어 점) — 뒤에 그린 레이어 점", () => {
    const s = scene("radialScatter", [
      { id: "L1", type: "radialScatter", value: "value" },
    ]);
    const base = s.targets!.find((t) => t.id === "pt-2")!;
    const layer = s.targets!.find((t) => t.id === "L1:pt-2")!;
    expect([layer.x, layer.y]).toEqual([base.x, base.y]);
    expect(idAt(s, base.x, base.y)).toBe("L1:pt-2");
  });
});

const SERIES_ROWS: ChartRow[] = [
  { category: "Mon", series: "a", value: 12, x: 1, y: 12 },
  { category: "Mon", series: "b", value: 30, x: 4, y: 30 },
  { category: "Tue", series: "a", value: 25, x: 7, y: 25 },
  { category: "Tue", series: "b", value: 8, x: 10, y: 8 },
  { category: "Wed", series: "a", value: 41, x: 13, y: 41 },
  { category: "Wed", series: "b", value: 17, x: 16, y: 17 },
];

function sample(type: ChartType): [ChartProps, readonly ChartRow[]] {
  const familyId = chartFamilyOf(type);
  const initial = createChartInitialProps();
  if (!familyId)
    return [
      {
        ...CHART_DEFAULT_PROPS,
        ...initial,
        chartType: type,
        dimension: type === "scatter" ? "x" : "category",
        metric: type === "scatter" ? "y" : "value",
        color: "series",
        showTooltip: true,
        selectionMode: "multiple",
      } as ChartProps,
      SERIES_ROWS,
    ];
  const family = getChartFamily(familyId)!;
  return [
    {
      ...CHART_DEFAULT_PROPS,
      ...initial,
      ...family.sampleProps(type as never),
      chartType: type,
      showTooltip: true,
      selectionMode: "multiple",
    } as ChartProps,
    family.sample(type as never),
  ];
}

describe("ADR-328 §6.1 HC1 — 레이어 없는 scene 은 기존 hit 규칙 그대로", () => {
  for (const type of CHART_TYPES)
    it(`${type} — 8 px 격자 어디서도 새 규칙이 맞지 않는다`, () => {
      const [props, rows] = sample(type);
      const size = { width: 480, height: 320 };
      const s = computeChartScene(props, rows, size, CHART_DEFAULT_METRICS);
      const targets = s.targets ?? [];
      expect(targets.length).toBeGreaterThan(0);
      let hits = 0;
      for (let x = 0; x <= size.width; x += 8)
        for (let y = 0; y <= size.height; y += 8)
          if (hitLayerMark(targets, x, y) >= 0) hits++;
      expect(hits).toBe(0);
    });
});

describe("ADR-328 G3 판독 수리 (2026-12-03) — 부분 판정도 그리기 순서를 본다", () => {
  const cartesian = (layers: ChartLayer[], rows: ChartRow[]) =>
    computeChartScene(
      {
        ...CHART_DEFAULT_PROPS,
        ...getChartDescriptor("bar").defaults,
        chartType: "bar",
        dimension: "month",
        metric: "sales",
        showLegend: false,
        showTooltip: true,
        selectionMode: "single",
        layers,
      } as ChartProps,
      rows,
      { width: 400, height: 300 },
      CHART_DEFAULT_METRICS,
    );
  const rows: ChartRow[] = [
    { id: "r0", month: "A", sales: 40, plan: 10 },
    { id: "r1", month: "B", sales: 10, plan: 40 },
  ];

  it("막대 base + 선 레이어 — 막대 안에 놓인 선의 점을 누르면 그 점 (위에 그린 것), 점 밖 막대 안은 막대", () => {
    const s = cartesian([{ id: "L1", type: "line", value: "plan" }], rows);
    const band = s.targets!.find((t) => t.id === "band-0")!;
    const parts = band.parts!;
    const dot = parts.findIndex((p) => p.selectKey.includes('"layer"'));
    const bar = parts.findIndex((p) => p.rect !== undefined);
    const point = parts[dot]!;
    const rect = parts[bar]!.rect!;
    // 점은 막대 상자 안이다 (레이어 값 10 < 막대 값 40).
    expect(point.y!).toBeGreaterThan(rect.y);
    expect(point.y!).toBeLessThan(rect.y + rect.h);
    expect(hitChartPart(band, point.x!, point.y!, 12)).toBe(dot);
    expect(hitChartPart(band, point.x!, point.y!)).toBe(dot);
    // 점의 둘레는 그린 반지름 + 4 px 까지 — 그 밖의 막대 안은 막대다 (낮은 막대의 몸통이 점으로 넘어가지 않는다).
    const edge = (point.r ?? 0) + 4;
    expect(hitChartPart(band, point.x!, point.y! - edge + 0.5, 12)).toBe(dot);
    expect(hitChartPart(band, point.x!, point.y! - edge - 1, 12)).toBe(bar);
    // 점에서 먼 막대 안.
    const far = point.y! - (point.r ?? 0) - 40;
    expect(far).toBeGreaterThan(rect.y);
    expect(hitChartPart(band, point.x!, far, 12)).toBe(bar);
    expect(hitChartPart(band, point.x!, far)).toBe(bar);
  });

  it("그리기 순서가 없는 부분 (레이어 없는 Chart) 은 그대로 — 상자가 맞으면 상자", () => {
    const s = cartesian([{ id: "L1", type: "line", value: "plan" }], rows);
    const band = s.targets!.find((t) => t.id === "band-0")!;
    const plain = {
      ...band,
      parts: band.parts!.map(({ z: _z, ...part }) => part),
    };
    const dot = plain.parts.findIndex((p) => p.selectKey.includes('"layer"'));
    const bar = plain.parts.findIndex((p) => p.rect !== undefined);
    expect(
      hitChartPart(plain, plain.parts[dot]!.x!, plain.parts[dot]!.y!, 12),
    ).toBe(bar);
  });

  it("극좌표 — 레이어 조합의 점 대상도 원본 행 key 를 싣는다 (`selectedBy` — 칠 · 다시 누르기와 같은 판정)", () => {
    const s = scene(
      "radialScatter",
      [{ id: "L1", type: "radialScatter", value: "target" }],
      { selectionMode: "multiple", idKey: "id" },
    );
    const base = s.targets!.find((t) => t.id === "pt-1")!;
    const layer = s.targets!.find((t) => t.id === "L1:pt-1")!;
    expect(base.selectedBy).toEqual(["r1"]);
    expect(layer.selectedBy).toEqual(["r1"]);
    expect(layer.selectKey).toBe(JSON.stringify(["r1", ["layer", "L1"]]));
  });
});
