/**
 * ADR-328 Phase 1 (G1) — 극좌표 묶음의 레이어 조립. 기대값은 식으로 직접 계산한다 (조립 코드의 helper 를 쓰지 않는다):
 * - 각도 (도, 12 시 0 · 시계 방향) = 360 / n × k, 칸 base 위의 점 · 면은 + 반 칸.
 * - 반지름 = √(안쪽² + (바깥² − 안쪽²) × (값 − 최소) / (최대 − 최소)) — radial 종류의 넓이 비례 척도 (F4).
 * - 자리 = (cx + r·sin a, cy − r·cos a).
 */
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { clearFieldIdIndex, registerFieldIds } from "../../data/fieldIdIndex";
import { getChartDescriptor } from "../authoring";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import type { ChartLayer } from "../layers";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  ChartTarget,
  PathMark,
} from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("layers");
});

const SIZE = { width: 400, height: 400 };
const N = 12;
const ROWS: ChartRow[] = Array.from({ length: N }, (_, k) => ({
  id: `r${k}`,
  month: `M${k + 1}`,
  value: 10 + k * 5,
  target: 100 - k * 3,
}));
type Base = "radialColumn" | "radialArea" | "radialScatter";

const scene = (
  chartType: Base,
  layers: readonly ChartLayer[] | undefined,
  patch: Partial<ChartProps> = {},
  rows: readonly ChartRow[] = ROWS,
  view?: Parameters<typeof computeChartScene>[4],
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
      ...(layers ? { layers } : {}),
      ...patch,
    } as ChartProps,
    rows,
    SIZE,
    CHART_DEFAULT_METRICS,
    view,
  );

/** 원 (중심 · 바깥 반지름) — 레이어 없는 radialColumn 의 범주 대상에서 읽는다 (범례가 없으면 세 종류가 같다 — F4 프로브). */
function circle(rows: readonly ChartRow[] = ROWS) {
  const arc = scene("radialColumn", undefined, {}, rows).targets![0]!.arc!;
  return { cx: arc.cx, cy: arc.cy, outer: arc.r1 };
}
const RAD = Math.PI / 180;
const radius = (v: number, max: number, inner: number, outer: number) =>
  Math.sqrt(inner * inner + (outer * outer - inner * inner) * (v / max));
const at = (c: { cx: number; cy: number }, r: number, deg: number) => ({
  x: c.cx + r * Math.sin(deg * RAD),
  y: c.cy - r * Math.cos(deg * RAD),
});
const target = (s: ChartScene, id: string): ChartTarget => {
  const found = s.targets!.find((t) => t.id === id);
  if (!found) throw new Error(`no target ${id}`);
  return found;
};
/** 그림 2 자리 반올림 (`r2`) 두 번 (바깥 반지름 · 자리) 의 오차 안. */
const near = (actual: number, expected: number) =>
  expect(Math.abs(actual - expected)).toBeLessThan(0.03);

const L = (patch: Partial<ChartLayer> & Pick<ChartLayer, "type">): ChartLayer =>
  ({ id: "L1", value: "target", ...patch }) as ChartLayer;

describe("ADR-328 G1 — 각도 배치 통일 · 합집합 값 범위", () => {
  it("radialColumn base + radialScatter 레이어 — 점은 칸 가운데 (30k + 15°), 값 범위는 [0, 100] 하나", () => {
    const c = circle();
    const s = scene("radialColumn", [L({ type: "radialScatter" })], {
      selectionMode: "multiple",
    });
    for (const k of [0, 1, 5, 11]) {
      const p = at(c, radius(100 - k * 3, 100, 10, c.outer), 30 * k + 15);
      const t = target(s, `L1:pt-${k}`);
      near(t.x, p.x);
      near(t.y, p.y);
      expect(t.rows).toEqual([k]);
      expect(t.dotR).toBe(3);
    }
    // base 막대도 합집합 범위 — M12 (65) 의 끝 반지름이 바깥 (레이어 없는 scene) 에서 65 / 100 자리로.
    const bar = (sc: ChartScene) => target(sc, "cat-11").parts![0]!.arc!.r1;
    near(
      bar(scene("radialColumn", undefined, { selectionMode: "multiple" })),
      c.outer,
    );
    near(bar(s), radius(65, 100, 10, c.outer));
  });

  it("radialArea base + radialColumn 레이어 — 칸은 범주 각도 앞뒤 반 칸 (30k ± 15°), 막대 바닥 = 막대 종류의 최소 안 반지름 10", () => {
    const c = circle();
    const s = scene("radialArea", [L({ type: "radialColumn" })], {
      selectionMode: "multiple",
    });
    for (const k of [0, 3, 11]) {
      const part = target(s, `cat-${k}`).parts!.at(-1)!;
      expect(part.selectKey).toBe(
        JSON.stringify([`M${k + 1}`, ["layer", "L1"]]),
      );
      near(part.arc!.a0, (30 * k - 15) * RAD);
      near(part.arc!.a1, (30 * k + 15) * RAD);
      // 값의 반지름은 base 의 척도 (안 0.1) 그대로 — 막대만 반지름 10 에서 시작한다 (폭 = 그 반지름의 칸 호).
      near(part.arc!.r0, 10);
      near(part.arc!.r1, radius(100 - k * 3, 100, 0.1, c.outer));
    }
    // 막대 표식은 그 범주 대상을 밝힌다 (hover) — 범주마다 하나.
    const bars = s.marks.filter(
      (m): m is PathMark =>
        m.kind === "path" &&
        m.brighten !== undefined &&
        // 막대는 호로 시작한다 (면은 곡선만).
        m.d.includes(" A "),
    );
    expect(bars.map((m) => m.brighten![0])).toEqual(
      Array.from({ length: N }, (_, k) => `cat-${k}`),
    );
  });

  it("radialScatter base + radialArea 레이어 — 면의 점은 범주 각도 (30k°), 범주 대상은 `<레이어 id>:cat-k`", () => {
    const c = circle();
    const s = scene("radialScatter", [L({ type: "radialArea" })], {
      selectionMode: "multiple",
    });
    const ids = s.targets!.map((t) => t.id);
    expect(ids.slice(0, N)).toEqual(
      Array.from({ length: N }, (_, k) => `pt-${k}`),
    );
    expect(ids.slice(N)).toEqual(
      Array.from({ length: N }, (_, k) => `L1:cat-${k}`),
    );
    for (const k of [0, 4]) {
      const t = target(s, `L1:cat-${k}`);
      const p = at(c, radius(100 - k * 3, 100, 0.1, c.outer), 30 * k);
      near(t.parts![0]!.x!, p.x);
      near(t.parts![0]!.y!, p.y);
      expect(t.layer).toBe("L1");
      expect(t.title).toBe(`M${k + 1}`);
      expect(t.entries).toEqual([
        { label: "target", text: String(100 - k * 3), series: 1 },
      ]);
    }
  });
});

describe("ADR-328 G1 — 반지름 띠 (`radius`)", () => {
  it("띠가 있는 레이어 — 자기 값 범위를 그 띠에 쓰고 base 의 값 범위는 그대로", () => {
    const c = circle();
    const s = scene(
      "radialArea",
      [L({ type: "radialScatter", radius: [50, 80] })],
      {
        selectionMode: "multiple",
      },
    );
    for (const k of [0, 6, 11]) {
      const p = at(
        c,
        radius(100 - k * 3, 100, c.outer * 0.5, c.outer * 0.8),
        30 * k,
      );
      near(target(s, `L1:pt-${k}`).x, p.x);
      near(target(s, `L1:pt-${k}`).y, p.y);
    }
    // base — 자기 범위 [0, 65]: M12 (65) 의 점이 바깥 반지름.
    const m12 = target(s, "cat-11").parts![0]!;
    const p = at(c, c.outer, 330);
    near(m12.x!, p.x);
    near(m12.y!, p.y);
  });
});

describe("ADR-328 G1 — 대상 · 툴팁 · 범례 · 숨김", () => {
  const layers = [
    L({ type: "radialScatter", label: "Goal" }),
    L({ id: "L2", type: "radialColumn" }),
  ];

  it("대상 순서 = 범주 대상 → 그 범주의 점 레이어 대상, 범주 대상의 줄 = base → 범주 레이어", () => {
    const s = scene("radialArea", layers);
    expect(s.targets!.map((t) => t.id).slice(0, 4)).toEqual([
      "cat-0",
      "L1:pt-0",
      "cat-1",
      "L1:pt-1",
    ]);
    expect(target(s, "cat-0").entries).toEqual([
      { label: "Value", text: "10", series: 0 },
      { label: "target", text: "100", series: 2 },
    ]);
    expect(target(s, "L1:pt-0").entries).toEqual([
      { label: "Goal", text: "100", series: 1 },
    ]);
    // 선택을 끈 Chart — key · 부분이 없다.
    expect(s.targets!.every((t) => t.selectKey === undefined && !t.parts)).toBe(
      true,
    );
  });

  it('범례 = base 항목 → 레이어 항목 (identity `["layer", id]`), 색은 base 뒤의 다음 자리 · `colorToken`', () => {
    const s = scene(
      "radialArea",
      [layers[0]!, { ...layers[1]!, colorToken: "--chart-series-5" }],
      { showLegend: true },
    );
    expect(
      s.legend!.items.map((i) => [
        i.label,
        i.seriesIndex,
        i.id,
        i.hidden ?? false,
      ]),
    ).toEqual([
      ["Value", 0, '["group",""]', false],
      ["Goal", 1, '["layer","L1"]', false],
      ["target", 4, '["layer","L2"]', false],
    ]);
  });

  it("숨긴 레이어 — 그리지 않고 범례에 흐리게 남는다 · 값 범위에서도 빠진다", () => {
    const s = scene("radialColumn", layers, {
      showLegend: true,
      selectionMode: "multiple",
      defaultHiddenSeries: ['["layer","L1"]', '["layer","L2"]'],
    });
    expect(s.legend!.items.map((i) => i.hidden ?? false)).toEqual([
      false,
      true,
      true,
    ]);
    expect(s.targets!.map((t) => t.id)).toEqual(
      Array.from({ length: N }, (_, k) => `cat-${k}`),
    );
    expect(target(s, "cat-0").entries).toHaveLength(1);
    // M12 (65) 가 바깥 반지름 — 값 범위 [0, 65] (숨긴 레이어의 100 은 들지 않는다).
    near(target(s, "cat-11").parts![0]!.arc!.r1, target(s, "cat-11").arc!.r1);
  });

  it("진단은 scene 진단에 합친다 — 틀린 레이어만 빠진다", () => {
    const s = scene("radialArea", [
      { id: "x", type: "line", value: "target" } as ChartLayer,
      L({ type: "radialScatter" }),
    ]);
    expect(s.diagnostics?.map((d) => [d.code, d.value])).toEqual([
      ["layers.typeMismatch", "x"],
    ]);
    expect(s.targets!.some((t) => t.id === "L1:pt-0")).toBe(true);
  });
});

describe("ADR-328 §5.1 — base 결측 슬롯과 레이어 전용 범주", () => {
  const rows: ChartRow[] = [
    { month: "A", target: 4 },
    { month: "B", value: 2, target: 8 },
    { month: "C", value: 6 },
  ];
  const ticks = (s: ChartScene) =>
    s.marks.flatMap((m) =>
      m.kind === "text" && m.role === "tick" ? [m.text] : [],
    );

  it("radialScatter base — 레이어에만 값이 있는 행도 범주를 남긴다 (행 순서 A · B · C)", () => {
    expect(ticks(scene("radialScatter", undefined, {}, rows))).toEqual([
      "B",
      "C",
    ]);
    const c = circle(rows);
    const s = scene("radialScatter", [L({ type: "radialScatter" })], {}, rows);
    expect(ticks(s)).toEqual(["A", "B", "C"]);
    // base 점 = B (120°) · C (240°), 레이어 점 = A (0°) · B (120°). 값 범위 [0, 8].
    // B 의 레이어 값 8 = 범위의 끝 → 바깥 반지름.
    const r1 = radius(8, 8, 0.1, c.outer);
    const b = at(c, r1, 120);
    near(target(s, "L1:pt-1").x, b.x);
    near(target(s, "L1:pt-1").y, b.y);
    expect(target(s, "L1:pt-0").x).toBeCloseTo(c.cx, 1);
    expect(target(s, "L1:pt-0").title).toBe("A");
    expect(target(s, "pt-0").title).toBe("B");
    expect(target(s, "pt-1").title).toBe("C");
    expect(target(s, "pt-0").layer).toBe("");
  });

  it("radialArea base — 범주 격자는 base 의 것 (모든 행의 범주), base 값이 없는 범주는 「–」", () => {
    const s = scene("radialArea", [L({ type: "radialColumn" })], {}, rows);
    expect(ticks(s)).toEqual(["A", "B", "C"]);
    expect(s.targets!.map((t) => t.entries!.map((e) => e.text))).toEqual([
      ["–", "4"],
      ["2", "8"],
      ["6", "–"],
    ]);
  });
});

describe("ADR-328 §6 — 예산", () => {
  it("점 표식 — 한 범주 6,000 행 · radialScatter base + radialScatter 레이어 → 몫 2,500 씩 (그린 점 5,000)", () => {
    const rows = Array.from({ length: 6000 }, (_, i) => ({
      month: "A",
      value: i + 1,
      target: 6000 - i,
    }));
    const s = scene("radialScatter", [L({ type: "radialScatter" })], {}, rows);
    const base = s.targets!.filter((t) => t.id.startsWith("pt-"));
    const layer = s.targets!.filter((t) => t.id.startsWith("L1:pt-"));
    expect([base.length, layer.length]).toEqual([2500, 2500]);
    // 고른 간격 (행 순서) — i 번째 = floor(i × 6000 / 2500) 번 행. 남긴 점은 원본 행 하나.
    expect(layer.slice(0, 4).map((t) => t.rows)).toEqual([[0], [2], [4], [7]]);
    expect(base.at(-1)!.rows).toEqual([Math.floor((2499 * 6000) / 2500)]);
    expect(
      s.diagnostics
        ?.filter((d) => d.code === "budget.pointsThinned")
        .map((d) => d.value),
    ).toEqual(["2500/6000", "2500/6000"]);
    // 레이어가 없으면 그대로 (HC1 — 점 표식 단독의 예산은 바꾸지 않는다).
    expect(scene("radialScatter", undefined, {}, rows).targets).toHaveLength(
      6000,
    );
  });

  it("범주 표식 — 범주 900 · radialArea base + radialArea 레이어: 범주를 같이 묶고 레이어 값도 구간 평균", () => {
    const rows = Array.from({ length: 900 }, (_, i) => ({
      month: `c${i}`,
      value: i,
      target: 900 - i,
    }));
    const s = scene("radialArea", [L({ type: "radialArea" })], {}, rows);
    const groups = s.targets!.length;
    // (base 시리즈 1 + 범주 레이어 1) × 범주 ≤ 5,000 — 원 둘레 px 상한이 먼저 걸린다.
    expect(groups * 2).toBeLessThanOrEqual(CHART_DEFAULT_METRICS.pointBudget);
    const per = Math.ceil(900 / groups);
    expect(per).toBeGreaterThan(1);
    const first = s.targets![0]!;
    expect(first.title).toBe(`c0 – c${per - 1} (avg)`);
    // 구간 평균 — base 0 … per−1, 레이어 900 … 900 − (per − 1).
    const mean = (a: number, b: number) => (a + b) / 2;
    expect(first.entries!.map((e) => Number(e.text.replace(/,/g, "")))).toEqual(
      [mean(0, per - 1), mean(900, 900 - (per - 1))],
    );
  });
});

describe("ADR-328 §6.2 — 레이어 조합의 표식 key (scene 쪽)", () => {
  const select = {
    selectionMode: "single",
    idKey: "id",
  } as Partial<ChartProps>;
  const layers = [L({ type: "radialScatter" })];
  it('base 점 = [행 key, ["base"]] · 점 레이어 = [행 key, ["layer", id]]', () => {
    const s = scene("radialScatter", layers, select);
    expect(target(s, "pt-7").selectKey).toBe(JSON.stringify(["r7", ["base"]]));
    expect(target(s, "L1:pt-7").selectKey).toBe(
      JSON.stringify(["r7", ["layer", "L1"]]),
    );
    // 레이어가 없으면 327 의 행 key 그대로.
    expect(
      target(scene("radialScatter", undefined, select), "pt-7").selectKey,
    ).toBe("r7");
  });

  it("읽기 — 표식 key 는 그 표식 하나, 원본 행 key 는 그 행에서 그린 점 전부", () => {
    const baseKey = JSON.stringify(["r7", ["base"]]);
    const layerKey = JSON.stringify(["r7", ["layer", "L1"]]);
    const all = scene("radialScatter", layers, select);
    const neutral = (s: ChartScene) =>
      s.marks.filter(
        (m, i) => JSON.stringify(m) !== JSON.stringify(all.marks[i]),
      ).length;
    const dots = 2 * N;
    const view = (keys: string[]) =>
      scene("radialScatter", layers, select, ROWS, { selectedKeys: keys });
    // 선택 밖 점은 neutral 로 바뀐다 — 남은 (바뀌지 않은) 점 수.
    expect(dots - neutral(view([baseKey]))).toBe(1);
    expect(dots - neutral(view([layerKey]))).toBe(1);
    expect(dots - neutral(view(["r7"]))).toBe(2);
  });
});

describe("ADR-328 §3.1 — 필드 참조 (`#id`)", () => {
  afterEach(() => clearFieldIdIndex());

  it("필드 f1 의 key 를 target → goal 로 바꿔도 `#f1` 레이어가 같은 값 (42) 을 그린다 · 이름은 풀린 열의 지금 이름", () => {
    const layers = [L({ type: "radialScatter", value: "#f1" })];
    registerFieldIds([{ id: "f1", key: "target" }]);
    const before = scene("radialArea", layers, {}, [
      { month: "A", value: 10, target: 42 },
    ]);
    // rename — 같은 등록 지점을 다시 지난다 (행의 열 이름도 바뀐다).
    registerFieldIds([{ id: "f1", key: "goal" }]);
    const after = scene("radialArea", layers, {}, [
      { month: "A", value: 10, goal: 42 },
    ]);
    expect(target(before, "L1:pt-0").entries).toEqual([
      { label: "target", text: "42", series: 1 },
    ]);
    expect(target(after, "L1:pt-0").entries).toEqual([
      { label: "goal", text: "42", series: 1 },
    ]);
    const xy = (s: ChartScene) => [
      target(s, "L1:pt-0").x,
      target(s, "L1:pt-0").y,
    ];
    expect(xy(after)).toEqual(xy(before));
    expect(after.diagnostics ?? []).toEqual([]);
  });

  it("등록되지 않은 id — 그 레이어만 빠진다 (`layers.valueMissing`)", () => {
    const s = scene("radialArea", [
      L({ type: "radialScatter", value: "#gone" }),
    ]);
    expect(s.diagnostics?.map((d) => [d.code, d.value])).toEqual([
      ["layers.valueMissing", "L1:value"],
    ]);
    expect(s.targets!.map((t) => t.id)).toEqual(
      Array.from({ length: N }, (_, k) => `cat-${k}`),
    );
  });
});

describe("ADR-328 HC2 — Canvas 입력 scene = DOM 입력 scene (표식 · 범례)", () => {
  // Canvas (`chart_scene`) 는 `showTooltip: false` 로 scene 을 계산한다 (대상 없음) — 표식 · 범례는 같아야 한다.
  const cases: [Base, ChartLayer[]][] = [
    [
      "radialArea",
      [L({ type: "radialScatter" }), L({ id: "L2", type: "radialColumn" })],
    ],
    ["radialColumn", [L({ type: "radialArea", radius: [40, 70] })]],
    [
      "radialScatter",
      [L({ type: "radialColumn" }), L({ id: "L2", type: "radialScatter" })],
    ],
  ];
  for (const [base, layers] of cases)
    it(`${base} + ${layers.map((l) => l.type).join(" · ")}`, () => {
      const dom = scene(base, layers, { showLegend: true });
      const canvas = scene(base, layers, {
        showLegend: true,
        showTooltip: false,
      });
      expect(canvas.targets).toEqual([]);
      expect(canvas.marks).toEqual(dom.marks);
      expect(canvas.legend).toEqual(dom.legend);
      expect(canvas.plot).toEqual(dom.plot);
    });
});

describe("ADR-328 G1 판독 수리 (2026-12-03)", () => {
  const bars = (s: ChartScene) =>
    s.marks.filter(
      (m): m is PathMark =>
        m.kind === "path" &&
        m.brighten !== undefined &&
        // 막대 = 바닥 호 + 옆선 (점은 호만).
        m.d.includes(" L "),
    );
  /** 막대의 폭 — 바닥 반지름의 칸 호 (반지름 × 칸 각도). path 는 바닥 호 `A r r …` 로 시작한다. */
  const footRadius = (m: PathMark) => Number(/ A ([\d.]+) /.exec(m.d)![1]);

  it("H1 — 점 · 면 base 위의 radialColumn 막대는 막대 base 와 같은 폭 (바닥 반지름 10 × 칸 30° = 5.24)", () => {
    const own = bars(scene("radialColumn", undefined));
    expect(own).toHaveLength(N);
    for (const base of ["radialArea", "radialScatter"] as const) {
      const drawn = bars(scene(base, [L({ type: "radialColumn" })]));
      expect(drawn, base).toHaveLength(N);
      for (const m of drawn) expect(footRadius(m), base).toBe(10);
    }
    expect(footRadius(own[0]!)).toBe(10);
    // 띠가 0 % 에서 시작해도 같다.
    for (const m of bars(
      scene("radialArea", [L({ type: "radialColumn", radius: [0, 60] })]),
    ))
      expect(footRadius(m)).toBe(10);
  });

  it("H1 — 값의 반지름이 막대 바닥 안쪽이면 그 막대는 없다 (뒤집힌 막대를 그리지 않는다)", () => {
    // target 0.01 / 100 → 반지름 √(0.01 + (R² − 0.01) × 0.0001) ≈ 0.01 R < 10.
    const rows = ROWS.map((row, k) =>
      k === 0 ? { ...row, target: 0.01 } : row,
    );
    const s = scene(
      "radialArea",
      [L({ type: "radialColumn" })],
      {
        selectionMode: "multiple",
      },
      rows,
    );
    expect(bars(s)).toHaveLength(N - 1);
    expect(
      target(s, "cat-0").parts!.filter((p) => p.arc !== undefined),
    ).toEqual([]);
  });

  it("M1 — 값이 하나도 없는 radialArea 레이어는 면을 그리지 않는다 (범례 항목은 남는다)", () => {
    const rows = ROWS.map((row) => ({ ...row, target: null }));
    const with_ = scene(
      "radialArea",
      [L({ type: "radialArea", radius: [40, 70], label: "Band" })],
      { showLegend: true },
      rows,
    );
    const without = scene("radialArea", undefined, { showLegend: true }, rows);
    expect(with_.legend!.items.map((i) => i.label)).toEqual(["Value", "Band"]);
    const fills = (s: ChartScene) =>
      s.marks.filter(
        (m) => m.kind === "path" && m.fillGradient?.shape === "radial",
      ).length;
    expect(fills(with_)).toBe(fills(without));
  });

  it("M2 — 색 필드 없는 radialScatter base 도 범례에 base 항목이 먼저 온다 · 숨길 수 있다", () => {
    const layers = [L({ type: "radialScatter", label: "Goal" })];
    const s = scene("radialScatter", layers, { showLegend: true });
    expect(s.legend!.items.map((i) => [i.label, i.seriesIndex])).toEqual([
      ["Value", 0],
      ["Goal", 1],
    ]);
    const baseId = s.legend!.items[0]!.id!;
    const hidden = scene("radialScatter", layers, {
      showLegend: true,
      defaultHiddenSeries: [baseId],
    });
    expect(hidden.legend!.items[0]!.hidden).toBe(true);
    expect(hidden.targets!.filter((t) => t.layer === "")).toEqual([]);
    expect(hidden.targets!.filter((t) => t.layer === "L1")).toHaveLength(N);
    // 레이어가 없으면 범례는 예전 그대로다 (HC1 — 항목 없음).
    expect(
      scene("radialScatter", undefined, { showLegend: true }).legend ?? null,
    ).toBeNull();
  });

  it("L1 · L6 — 빈 label 은 값 필드 이름 · 값 필드가 없는 레이어는 id 를 차지하지 않는다", () => {
    const s = scene(
      "radialArea",
      [
        { id: "a", type: "radialScatter", value: "" } as ChartLayer,
        { id: "a", type: "radialScatter", value: "target", label: "" },
      ],
      { showLegend: true },
    );
    expect(s.legend!.items.map((i) => i.label)).toEqual(["Value", "target"]);
    expect(s.diagnostics!.map((d) => d.code)).toEqual(["layers.valueMissing"]);
  });
});
