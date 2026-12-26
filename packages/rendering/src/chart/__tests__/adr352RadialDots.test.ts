/**
 * ADR-352 — radial column 의 점열 (`shape: "dots"`) 과 중앙 합계 (`showTotal`). shadcn `radial-default`.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_PROPS,
  computeChartScene,
  getChartDescriptor,
  getChartPresetId,
} from "..";
import { categoryFamily } from "../families/category";
import { loadChartFamily } from "../families/registry";
import type { ChartProps, ChartRow, PathMark, TextMark } from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
});

const base = {
  ...CHART_DEFAULT_PROPS,
  ...getChartDescriptor("radialColumn").defaults,
  chartType: "radialColumn",
  ...categoryFamily.sampleProps("radialColumn"),
  showTooltip: true,
} as ChartProps;
const DOTS = { shape: "dots", showTotal: true } as const;
const sample = categoryFamily.sample("radialColumn");
const scene = (
  props: Partial<ChartProps> = {},
  rows: ChartRow[] = sample,
  size = { width: 640, height: 360 },
) => computeChartScene({ ...base, ...props }, rows, size);
type Scene = ReturnType<typeof scene>;
const bars = (s: Scene) =>
  s.marks.filter(
    (m): m is PathMark => m.kind === "path" && m.fillSeries !== undefined,
  );
const dotCount = (m: PathMark) => m.d.split("M ").length - 1;
const values = (s: Scene) =>
  s.marks
    .filter((m): m is TextMark => m.kind === "text" && m.role === "value")
    .map((m) => m.text);
const rings = (s: Scene) =>
  s.marks
    .filter((m): m is PathMark => m.kind === "path" && m.role === "grid")
    .map((m) => m.bbox.w / 2);

describe("radialColumn 점열", () => {
  it("막대 하나 = path 하나, 값이 클수록 점이 많다", () => {
    const drawn = bars(scene(DOTS));
    expect(drawn).toHaveLength(sample.length);
    const counts = drawn.map(dotCount);
    // Phishing 42 · Spyware 12.
    expect(counts[0]).toBeGreaterThan(counts[6]! * 2);
    expect(counts[6]).toBeGreaterThan(1);
    expect(drawn[0]!.fillGradient?.shape).toBe("radial");
    expect(
      bars(scene({ ...DOTS, shapeGradient: false }))[0]!.fillGradient,
    ).toBeUndefined();
  });

  it("모양만 바뀐다 — 대상 · 부위 · 안내 막대는 같은 안 반지름의 막대와 같다", () => {
    const at = { showTotal: true, innerRadius: 45 };
    expect(scene({ ...at, shape: "dots" }).targets).toEqual(
      // 안내 막대는 부채꼴 (Curved 와 같은 칸).
      scene({ ...at, shape: "bar", curvedBars: true }).targets,
    );
  });

  it("0 · 결측은 점이 없고, 아주 작은 값도 한 줄은 있다", () => {
    const rows = [
      { threat: "A", alerts: 100 },
      { threat: "B", alerts: 0 },
      { threat: "C", alerts: null },
      { threat: "D", alerts: 0.5 },
    ] as ChartRow[];
    expect(bars(scene(DOTS, rows))).toHaveLength(2);
  });

  it("범주가 많아도 점 수가 화면 크기 안에 머문다", () => {
    const rows = Array.from({ length: 3000 }, (_, i) => ({
      threat: `t${i}`,
      alerts: 50 + (i % 50),
    }));
    const total = bars(scene(DOTS, rows)).reduce((n, m) => n + dotCount(m), 0);
    expect(total).toBeLessThan(4000);
  });

  it("축 고리는 안 고리 하나 — 막대 + 합계는 가운데 안쪽 고리만 뺀다", () => {
    expect(rings(scene(DOTS))).toHaveLength(1);
    const plain = rings(scene());
    const total = rings(scene({ showTotal: true }));
    expect(plain[0]).toBe(10);
    expect(total.length).toBeLessThan(plain.length);
    expect(Math.min(...total)).toBeGreaterThanOrEqual(
      Math.max(...plain) * 0.45 - 0.1,
    );
  });
});

describe("radialColumn 중앙 합계", () => {
  it("값의 합과 설명을 싣고, 끄면 없다", () => {
    expect(values(scene(DOTS))).toEqual(["212"]);
    expect(values(scene())).toEqual([]);
    const s = scene({ ...DOTS, centerLabel: "Alerts today" });
    expect(
      s.marks.some((m) => m.kind === "text" && m.text === "Alerts today"),
    ).toBe(true);
  });

  it("범주를 구간 평균으로 묶어도 합계는 원본 합 — 크기가 달라도 같다", () => {
    const rows = Array.from({ length: 3000 }, (_, i) => ({
      threat: `t${i}`,
      alerts: 1,
    }));
    const small = values(scene(DOTS, rows, { width: 320, height: 240 }));
    expect(small).toEqual(values(scene(DOTS, rows)));
    expect(small[0]!.replace(/\D/g, "")).toMatch(/^3/);
  });

  it("숨긴 시리즈는 합계에서 빠진다", () => {
    const rows = [
      { threat: "A", alerts: 10, s: "x" },
      { threat: "A", alerts: 5, s: "y" },
      { threat: "B", alerts: 20, s: "x" },
    ];
    const props = { ...DOTS, color: "s" };
    expect(values(scene(props, rows))).toEqual(["35"]);
    const id = scene({ ...props, showLegend: true }, rows).legend!.items.find(
      (i) => i.label === "y",
    )!.id!;
    expect(
      values(scene({ ...props, defaultHiddenSeries: [id] }, rows)),
    ).toEqual(["30"]);
  });

  it("숫자가 가운데 구멍보다 넓으면 그리지 않는다 (점열을 덮지 않게)", () => {
    const rows = [{ threat: "A", alerts: 123456789 }] as ChartRow[];
    const props = { ...DOTS, valueFormat: "decimal" } as Partial<ChartProps>;
    const at = (width: number, height: number) =>
      values(scene(props, rows, { width, height }));
    expect(at(200, 120)).toEqual([]);
    expect(at(1280, 960)).toHaveLength(1);
  });
});

describe("가운데 설명", () => {
  const captions = (
    props: Partial<ChartProps>,
    width: number,
    height: number,
  ) =>
    scene(props, sample, { width, height })
      .marks.filter((m): m is TextMark => m.kind === "text")
      .map((m) => m.text)
      .filter((t) => t.startsWith("Alert"));
  const label = { centerLabel: "Alerts today" };

  it("구멍보다 넓으면 줄인다 (점열을 덮지 않게)", () => {
    expect(captions({ ...DOTS, ...label }, 640, 360)).toEqual(["Alerts today"]);
    const [small] = captions({ ...DOTS, ...label }, 320, 180);
    expect(small).toMatch(/^Alert.*…$/);
  });

  it("합계를 꺼도 설명은 남는다 (도넛과 같다)", () => {
    expect(captions({ ...DOTS, ...label, showTotal: false }, 640, 360)).toEqual(
      ["Alerts today"],
    );
  });
});

describe("radialColumn 프리셋", () => {
  it("Dots → Default · Curved 로 돌아오면 점열과 합계가 남지 않는다", () => {
    const d = getChartDescriptor("radialColumn");
    const patch = (id: string) => d.presets.find((p) => p.id === id)!.patch;
    for (const id of ["default", "curved", "dots"])
      expect(
        getChartPresetId("radialColumn", {
          ...base,
          ...patch("dots"),
          ...patch(id),
        }),
      ).toBe(id);
  });
});
