/**
 * ADR-328 Phase 4 (G4) — 직교 family base (lollipop · waterfall · box · candlestick) 위의 레이어 (선 · 점).
 *
 * base 가 자기 좌표 (칸 × 값 척도) 를 넘기고 `families/category/familyLayers.ts` 가 그린다. 기대 자리는 base 가 그린 것과
 * 대조한다 — 레이어 값 열을 base 가 그리는 값과 같게 두면 선의 꼭짓점이 base 표식의 그 자리에 놓여야 한다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { getChartDescriptor } from "../authoring";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { loadChartFamily } from "../families/registry";
import type { ChartLayer } from "../layers";
import { chartOptions } from "../options";
import { chartItemsOf, chartRowKeys } from "../selection";
import { CHART_FAMILY_OF } from "../types";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  ChartTarget,
  PathMark,
} from "../types";

beforeAll(async () => {
  for (const id of new Set(Object.values(CHART_FAMILY_OF)))
    await loadChartFamily(id);
  await loadChartFamily("layers");
});

const SIZE = { width: 420, height: 320 };
type Base = "lollipop" | "waterfall" | "box" | "candlestick";

interface Fixture {
  props: Partial<ChartProps>;
  rows: ChartRow[];
  /** base 가 그리는 값과 같은 레이어 값 열 — 선의 꼭짓점이 `at(대상)` 자리에 놓인다. */
  same: string;
  at: (target: ChartTarget) => number;
}

const FIXTURES: Record<Base, Fixture> = {
  // 점의 가운데 = 대상 y + 점 반지름 4.
  lollipop: {
    props: { dimension: "name", metric: "v", orientation: "vertical" },
    rows: [
      { id: "a", name: "A", v: 10, plan: 25 },
      { id: "b", name: "B", v: 30, plan: 5 },
      { id: "c", name: "C", v: 20, plan: 40 },
    ],
    same: "v",
    at: (t) => t.y + 4,
  },
  // 증가 단계의 막대 위 끝 = 누적 값.
  waterfall: {
    props: { dimension: "name", metric: "v" },
    rows: [
      { id: "a", name: "A", v: 10, cum: 10, plan: 25 },
      { id: "b", name: "B", v: 30, cum: 40, plan: 5 },
      { id: "c", name: "C", v: 20, cum: 60, plan: 40 },
    ],
    same: "cum",
    at: (t) => t.y,
  },
  // 수염 위 끝 = 묶음의 최댓값 (이상값 없음) — 그 값을 행마다 실은 열의 평균.
  box: {
    props: { dimension: "g", metric: "v" },
    rows: [
      ...[1, 2, 3, 4, 5].map((v, i) => ({
        id: `a${i}`,
        g: "A",
        v,
        top: 5,
        plan: 2,
      })),
      ...[4, 6, 8, 10, 12].map((v, i) => ({
        id: `b${i}`,
        g: "B",
        v,
        top: 12,
        plan: 9,
      })),
    ],
    same: "top",
    at: (t) => t.y,
  },
  // 봉의 위 끝 = 고가.
  candlestick: {
    props: {
      dimension: "d",
      metric: "c",
      openField: "o",
      highField: "h",
      lowField: "l",
    },
    rows: [
      { id: "a", d: "2026-01-01", o: 10, h: 14, l: 9, c: 12, plan: 11 },
      { id: "b", d: "2026-01-02", o: 12, h: 18, l: 11, c: 17, plan: 13 },
      { id: "c", d: "2026-01-03", o: 17, h: 19, l: 13, c: 14, plan: 16 },
    ],
    same: "h",
    at: (t) => t.y,
  },
};
const BASES = Object.keys(FIXTURES) as Base[];

const propsOf = (
  type: Base,
  layers: readonly ChartLayer[] | undefined,
  patch: Partial<ChartProps> = {},
): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    ...getChartDescriptor(type).defaults,
    chartType: type,
    showLegend: false,
    showTooltip: true,
    ...FIXTURES[type].props,
    ...(layers !== undefined ? { layers } : {}),
    ...patch,
  }) as ChartProps;
const scene = (
  type: Base,
  layers: readonly ChartLayer[] | undefined,
  patch: Partial<ChartProps> = {},
  view?: Parameters<typeof computeChartScene>[4],
): ChartScene =>
  computeChartScene(
    propsOf(type, layers, patch),
    FIXTURES[type].rows,
    SIZE,
    CHART_DEFAULT_METRICS,
    view,
  );
const near = (actual: number, expected: number, tolerance = 0.05) =>
  expect(Math.abs(actual - expected)).toBeLessThan(tolerance);
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const vertices = (d: string) =>
  [...d.matchAll(/[ML] ?(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => ({
    x: Number(m[1]),
    y: Number(m[2]),
  }));
const baseTargets = (s: ChartScene) =>
  s.targets!.filter((t) => t.layer === undefined);
/** 레이어 선 — base 표식 (팔레트 색일 수 있다) 은 자기 대상을 싣는다. */
const lineOf = (s: ChartScene, color?: number) =>
  paths(s).find(
    (m) =>
      !m.brighten &&
      (color === undefined
        ? (m.strokeSeries ?? -1) >= 0
        : m.strokeSeries === color),
  );
/** base 가 제 색을 범례에 싣고 레이어가 그 뒤의 색을 받는 종류 (한 계열 base). */
const OWN_COLOR: ReadonlySet<Base> = new Set(["lollipop", "waterfall"]);
const dotsOf = (s: ChartScene, id: string) =>
  paths(s).filter((m) => m.brighten?.[0]?.startsWith(`${id}:pt-`));
const codes = (s: ChartScene) => (s.diagnostics ?? []).map((d) => d.code);
const LINE = (value: string, patch: Partial<ChartLayer> = {}): ChartLayer =>
  ({ id: "L1", type: "line", value, curve: "linear", ...patch }) as ChartLayer;
const DOTS = (value: string, patch: Partial<ChartLayer> = {}): ChartLayer =>
  ({ id: "P1", type: "scatter", value, ...patch }) as ChartLayer;

describe.each(BASES)("ADR-328 G4 — %s base 의 레이어", (type) => {
  const fx = FIXTURES[type];
  const own = OWN_COLOR.has(type) ? 1 : 0;

  it("레이어가 없으면 (없음 · 빈 배열) scene 이 같다 — 진단도 없다 (HC1)", () => {
    const none = scene(type, undefined);
    expect(JSON.stringify(scene(type, []))).toBe(JSON.stringify(none));
    expect(codes(none)).toEqual([]);
  });

  it("선 — 꼭짓점이 base 가 그린 자리의 가운데 · 같은 값 척도에 놓인다", () => {
    const base = scene(type, undefined);
    const s = scene(type, [LINE(fx.same)]);
    // 값 축이 그대로다 (레이어 값이 base 범위 안) — base 표식 · 대상 자리도 그대로.
    expect(s.plot).toEqual(base.plot);
    const targets = baseTargets(s).filter((t) => t.rows!.length > 0);
    const points = vertices(lineOf(s)!.d);
    expect(points).toHaveLength(targets.length);
    targets.forEach((t, k) => {
      near(points[k]!.x, t.x);
      near(points[k]!.y, fx.at(t));
    });
    // 선은 base 표식 위에 그린다 (base 의 path 뒤).
    const order = s.marks.indexOf(lineOf(s)!);
    const lastBase = Math.max(
      ...s.marks.map((m, i) =>
        m.kind === "path" && m.brighten && !m.selectKeys ? i : -1,
      ),
    );
    expect(order).toBeGreaterThan(lastBase);
  });

  it("툴팁 — base 대상에 레이어 줄이 붙는다 (레이어 이름 · 값)", () => {
    const s = scene(type, [LINE("plan", { label: "Plan" })]);
    const base = scene(type, undefined);
    baseTargets(s).forEach((t, k) => {
      const own = baseTargets(base)[k]!.entries!.length;
      expect(t.entries!).toHaveLength(own + 1);
      expect(t.entries!.at(-1)!.label).toBe("Plan");
    });
    const first = baseTargets(s).find((t) => t.rows!.length > 0)!;
    const row = fx.rows[first.rows![0]!]!;
    expect(first.entries!.at(-1)!.text).toBe(String(row.plan));
  });

  it("값 축은 레이어 값도 담는다 — base 범위 밖의 값이면 축이 늘어 base 표식이 움직인다", () => {
    const rows = fx.rows.map((row) => ({ ...row, far: 500 }));
    const base = scene(type, undefined);
    const s = computeChartScene(
      propsOf(type, [LINE("far")]),
      rows,
      SIZE,
      CHART_DEFAULT_METRICS,
    );
    const line = vertices(lineOf(s)!.d);
    for (const p of line) {
      expect(p.y).toBeGreaterThanOrEqual(s.plot.y - 0.5);
      expect(p.y).toBeLessThanOrEqual(s.plot.y + s.plot.h + 0.5);
    }
    // base 의 첫 대상 자리 (값 축 위 자리) 가 달라졌다.
    expect(baseTargets(s)[0]!.y).not.toBe(baseTargets(base)[0]!.y);
  });

  it('점 — 행마다 하나, 대상은 그 자리의 base 대상 바로 뒤 · key 는 [행 key, ["layer", id]]', () => {
    const props = propsOf(type, [DOTS("plan")], { selectionMode: "single" });
    const s = computeChartScene(props, fx.rows, SIZE, CHART_DEFAULT_METRICS);
    const rowKeys = chartRowKeys(props, fx.rows);
    const points = s.targets!.filter((t) => t.layer === "P1");
    // (box 는 유한한 base 값이 있는 행 전부, 그 밖은 행 = 자리.)
    expect(points).toHaveLength(fx.rows.length);
    for (const p of points) {
      const row = p.rows![0]!;
      expect(p.selectKey).toBe(JSON.stringify([rowKeys[row], ["layer", "P1"]]));
      expect(p.selectedBy).toEqual([rowKeys[row]]);
      // 그 행을 그린 base 대상 뒤 (다음 base 대상 앞).
      const at = s.targets!.indexOf(p);
      const before = s
        .targets!.slice(0, at)
        .reverse()
        .find((t) => t.layer === undefined)!;
      expect(before.rows).toContain(row);
      near(p.x, before.x);
    }
    expect(dotsOf(s, "P1")).toHaveLength(points.length);
    // 고른 점만 제 색 — 나머지 점 · base 표식은 neutral.
    const picked = computeChartScene(
      props,
      fx.rows,
      SIZE,
      CHART_DEFAULT_METRICS,
      { selectedKeys: [points[1]!.selectKey!] },
    );
    expect(dotsOf(picked, "P1").map((m) => m.fillSeries)).toEqual(
      points.map((_, i) => (i === 1 ? own : -1)),
    );
    // 원본 행 key 로 고르면 그 행의 점이 제 색.
    const byRow = computeChartScene(
      props,
      fx.rows,
      SIZE,
      CHART_DEFAULT_METRICS,
      { selectedKeys: [rowKeys[points[2]!.rows![0]!]!] },
    );
    expect(dotsOf(byRow, "P1")[2]!.fillSeries).toBe(own);
    expect(dotsOf(byRow, "P1")[0]!.fillSeries).toBe(-1);
  });

  it('선택 — 선의 부분 key 는 [범주 값, ["layer", id]], base 대상은 부분 하나로 남는다', () => {
    const props = propsOf(type, [LINE("plan")], { selectionMode: "single" });
    const s = computeChartScene(props, fx.rows, SIZE, CHART_DEFAULT_METRICS);
    const alone = computeChartScene(
      propsOf(type, undefined, { selectionMode: "single" }),
      fx.rows,
      SIZE,
      CHART_DEFAULT_METRICS,
    );
    const dimension = fx.props.dimension as string;
    baseTargets(s).forEach((t, k) => {
      if (t.rows!.length === 0) return;
      const label = String(fx.rows[t.rows![0]!]![dimension]);
      const baseKey = baseTargets(alone)[k]!.selectKey;
      expect(t.selectKey).toBe(baseKey);
      expect(t.parts!.map((p) => p.selectKey)).toEqual([
        ...(baseKey !== undefined ? [baseKey] : []),
        JSON.stringify([label, ["layer", "L1"]]),
      ]);
      if (baseKey !== undefined) expect(t.parts![0]!.rect).toEqual(t.rect);
    });
    // option 은 부분 단위 — base 의 key 도 고를 수 있게 남는다.
    const keys = chartOptions(s.targets!, true).map((o) => o.key);
    for (const t of baseTargets(alone))
      if (t.selectKey !== undefined) expect(keys).toContain(t.selectKey);
    // 선의 key 하나를 고르면 선이 제 색, 그 밖 (base 표식) 은 neutral.
    const first = baseTargets(s).find((t) => t.parts)!;
    const picked = computeChartScene(
      props,
      fx.rows,
      SIZE,
      CHART_DEFAULT_METRICS,
      { selectedKeys: [first.parts!.at(-1)!.selectKey] },
    );
    expect(lineOf(picked)).toBeDefined();
    const baseKey = first.parts![0]!.selectKey;
    const other = computeChartScene(
      props,
      fx.rows,
      SIZE,
      CHART_DEFAULT_METRICS,
      { selectedKeys: [baseKey] },
    );
    expect(lineOf(other)).toBeUndefined();
    expect(paths(other).some((m) => m.strokeSeries === -1)).toBe(true);
  });

  it("범례 — 레이어 항목 (한 계열 base 는 제 항목이 앞에 선다) · 숨기면 표식이 빠지고 항목은 흐리게 남는다", () => {
    const layers = [LINE("plan", { label: "Plan" }), DOTS("plan")];
    const s = scene(type, layers, { showLegend: true });
    expect(s.legend!.items.slice(own).map((e) => e.label)).toEqual([
      "Plan",
      "plan",
    ]);
    // (겹치는 색이 없다.)
    expect(s.legend!.items.map((e) => e.seriesIndex)).toEqual(
      s.legend!.items.map((_, k) => k),
    );
    const id = s.legend!.items[own]!.id!;
    const hidden = scene(
      type,
      layers,
      { showLegend: true },
      { hiddenSeries: [id] },
    );
    expect(lineOf(hidden)).toBeUndefined();
    expect(dotsOf(hidden, "P1").length).toBeGreaterThan(0);
    expect(hidden.legend!.items[own]!.hidden).toBe(true);
    expect(hidden.plot).toEqual(s.plot);
  });

  it("받지 않는 레이어 종류 (막대 · 면) 는 진단하고 뺀다", () => {
    const s = scene(type, [
      { id: "B", type: "bar", value: "plan" },
      { id: "A", type: "area", value: "plan" },
      LINE("plan"),
    ]);
    expect(codes(s)).toEqual(["layers.typeMismatch", "layers.typeMismatch"]);
    expect(lineOf(s)).toBeDefined();
  });
});

describe("ADR-328 G4 — family base 의 방향 · 값 규칙", () => {
  it("lollipop 가로 — 선의 꼭짓점은 (값 자리, 줄 가운데)", () => {
    const s = scene("lollipop", [LINE("v")], { orientation: "horizontal" });
    const targets = baseTargets(s);
    const points = vertices(lineOf(s)!.d);
    expect(points).toHaveLength(3);
    targets.forEach((t, k) => {
      near(points[k]!.x, t.x);
      near(points[k]!.y, t.rect!.y + t.rect!.h / 2);
    });
  });

  it("waterfall 가로 — 선의 꼭짓점은 (누적 값 자리, 줄 가운데) · 합계 칸은 선이 없다", () => {
    const s = scene("waterfall", [LINE("cum")], { orientation: "horizontal" });
    const steps = baseTargets(s);
    const drawn = steps.filter((t) => t.rows!.length > 0);
    const points = vertices(lineOf(s)!.d);
    expect(points).toHaveLength(drawn.length);
    drawn.forEach((t, k) => near(points[k]!.y, t.rect!.y + t.rect!.h / 2));
    // 값이 커지는 쪽으로 (오른쪽).
    expect(points[2]!.x).toBeGreaterThan(points[0]!.x);
    for (const t of steps.filter((t) => t.rows!.length === 0))
      expect(t.entries!.at(-1)!.text).toBe("–");
  });

  it("box — 선은 묶음의 평균 (합이 아니다), 점은 행마다", () => {
    const s = scene("box", [LINE("plan", { label: "Plan" }), DOTS("v")]);
    const [a, b] = baseTargets(s);
    expect(a!.entries!.at(-1)!.text).toBe("2");
    expect(b!.entries!.at(-1)!.text).toBe("9");
    const points = s.targets!.filter((t) => t.layer === "P1");
    expect(points).toHaveLength(10);
    // 같은 묶음의 점은 같은 x (묶음 가운데), 값이 클수록 위.
    expect(new Set(points.slice(0, 5).map((p) => p.x)).size).toBe(1);
    expect(points[4]!.y).toBeLessThan(points[0]!.y);
  });

  it("계산 선 (추세) — 직선이고 선택 대상이 아니다", () => {
    const s = scene(
      "lollipop",
      [LINE("v", { derive: { kind: "trend" }, curve: "monotone" })],
      { selectionMode: "single" },
    );
    const points = vertices(lineOf(s)!.d);
    expect(points).toHaveLength(3);
    // 세 점이 한 직선 위 (등간격 x — 가운데 y 가 양 끝의 평균).
    near(points[1]!.y, (points[0]!.y + points[2]!.y) / 2, 0.1);
    expect(lineOf(s)!.d).not.toMatch(/[CQS]/);
    expect(baseTargets(s).every((t) => t.parts === undefined)).toBe(true);
    expect(lineOf(s)!.selectKeys).toBeUndefined();
  });

  it("`!item` — 선의 key 는 범주 열 + 값 (box 는 그린 값과 같은 평균), 점의 key 는 그 행", () => {
    const boxProps = propsOf("box", [LINE("plan"), DOTS("v")], {
      selectionMode: "multiple",
    });
    const rows = FIXTURES.box.rows;
    expect(
      chartItemsOf(boxProps, rows, [JSON.stringify(["B", ["layer", "L1"]])]),
    ).toEqual([{ g: "B", plan: 9 }]);
    const rowKey = chartRowKeys(boxProps, rows)[7]!;
    expect(
      chartItemsOf(boxProps, rows, [JSON.stringify([rowKey, ["layer", "P1"]])]),
    ).toEqual([rows[7]]);
    const candle = propsOf("candlestick", [LINE("plan")], {
      selectionMode: "single",
    });
    expect(
      chartItemsOf(candle, FIXTURES.candlestick.rows, [
        JSON.stringify(["2026-01-02", ["layer", "L1"]]),
      ]),
    ).toEqual([{ d: "2026-01-02", plan: 13 }]);
  });

  // 판독 H1 (2026-12-03) — 행 정책 (`sum`) 이 같은 범주의 행을 합치면 레이어 값 열은 첫 행 값만 남았다.
  describe("lollipop — 같은 범주의 행이 여럿 (행 정책이 합친다)", () => {
    const rows: ChartRow[] = [
      { name: "A", v: 10, goal: 5 },
      { name: "A", v: 20, goal: 7 },
      { name: "B", v: 15, goal: 9 },
      { name: "C", v: 5, goal: 4 },
    ];
    const props = propsOf("lollipop", [LINE("goal"), DOTS("goal")], {
      sort: "none",
      selectionMode: "single",
    } as Partial<ChartProps>);
    const build = () =>
      computeChartScene(props, rows, SIZE, CHART_DEFAULT_METRICS);

    it("선 — 범주의 합 (그린 값 = `!item` 의 값)", () => {
      const s = build();
      const a = baseTargets(s).find((t) => t.title === "A")!;
      expect(a.rows).toEqual([0, 1]);
      expect(a.entries!.find((e) => e.label === "goal")!.text).toBe("12");
      expect(
        chartItemsOf(props, rows, [JSON.stringify(["A", ["layer", "L1"]])]),
      ).toEqual([{ name: "A", goal: 12 }]);
    });

    it("점 — 원본 행마다 하나 · key 가 그 행을 가리킨다", () => {
      const s = build();
      const points = s.targets!.filter((t) => t.layer === "P1");
      expect(points.map((t) => t.rows)).toEqual([[0], [1], [2], [3]]);
      const keys = chartRowKeys(props, rows);
      for (const t of points) {
        const row = t.rows![0]!;
        expect(t.selectKey).toBe(JSON.stringify([keys[row], ["layer", "P1"]]));
        expect(t.selectedBy).toEqual([keys[row]]);
        expect(chartItemsOf(props, rows, [t.selectKey!])).toEqual([rows[row]]);
        expect(t.entries!.at(-1)!.text).toBe(String(rows[row]!.goal));
      }
      // 같은 범주의 두 점은 같은 줄, 값이 다른 자리.
      expect(points[0]!.x).toBe(points[1]!.x);
      expect(points[0]!.y).not.toBe(points[1]!.y);
    });

    it("base 대상 — 원본 행 · 부분 key 가 레이어 없는 scene 과 같다", () => {
      const none = { ...props, layers: undefined } as ChartProps;
      const base = computeChartScene(none, rows, SIZE, CHART_DEFAULT_METRICS);
      expect(baseTargets(build()).map((t) => t.rows)).toEqual(
        base.targets!.map((t) => t.rows),
      );
      // base 대상의 부분 key = 레이어 없는 scene 의 그 대상 key (합친 행의 key 가 아니다).
      baseTargets(build()).forEach((t, k) => {
        expect(t.parts![0]!.selectKey).toBe(base.targets![k]!.selectKey);
      });
    });
  });

  // 판독 M1 (2026-12-03) — 추세의 계산 값은 원래 값 범위를 넘는다: 값 축이 그 값을 담지 않아 선이 축 밖으로 나갔다.
  it.each(["lollipop", "waterfall"] as const)(
    "%s — 추세 선은 값 축 안에 놓인다 (계산한 값을 그대로 준 선과 같은 자리)",
    (type) => {
      const goal = [0, 0, 10];
      const trend = [-5 / 3, 10 / 3, 25 / 3];
      const rows = FIXTURES[type].rows.map((row, k) => ({
        ...row,
        v: 1,
        cum: k + 1,
        goal: goal[k],
        t: trend[k],
      }));
      const patch = { sort: "none" } as Partial<ChartProps>;
      const build = (layer: ChartLayer) =>
        computeChartScene(
          propsOf(type, [layer], patch),
          rows,
          SIZE,
          CHART_DEFAULT_METRICS,
        );
      const derived = build(LINE("goal", { derive: { kind: "trend" } }));
      const direct = build(LINE("t"));
      const a = vertices(lineOf(derived)!.d);
      const b = vertices(lineOf(direct)!.d);
      expect(a).toHaveLength(3);
      a.forEach((p, k) => {
        near(p.x, b[k]!.x, 0.02);
        near(p.y, b[k]!.y, 0.02);
        expect(p.y).toBeLessThanOrEqual(SIZE.height);
      });
    },
  );

  // 수리 검증 N2 (2026-12-03) — 자리가 잘리면 (들어가는 수만 그린다) 범위는 전체 자리의 추세, 그림은 앞 자리만의
  //   추세라 선이 값 축과 scene 밖으로 나갔다. 전체 자리에서 계산하고 앞 자리만 보인다 (직교 묶음의 창과 같다).
  it.each([
    ["lollipop", "vertical"],
    ["lollipop", "horizontal"],
    ["waterfall", "horizontal"],
  ] as const)(
    "%s %s — 잘린 자리의 추세 선은 전체 자리에서 계산한 값이다 (scene 안)",
    (type, orientation) => {
      const n = 60;
      const goal = (k: number) =>
        k < 24 ? k * 100 : Math.max(0, 2300 - (k - 24) * 100);
      const mx = (n - 1) / 2;
      const my =
        Array.from({ length: n }, (_, k) => goal(k)).reduce(
          (a, b) => a + b,
          0,
        ) / n;
      let sxx = 0;
      let sxy = 0;
      for (let k = 0; k < n; k++) {
        sxx += (k - mx) ** 2;
        sxy += (k - mx) * (goal(k) - my);
      }
      const rows: ChartRow[] = Array.from({ length: n }, (_, k) => ({
        id: `r${k}`,
        name: `c${String(k).padStart(2, "0")}`,
        v: 1,
        goal: goal(k),
        t: my + (sxy / sxx) * (k - mx),
      }));
      const patch = { sort: "none", orientation } as Partial<ChartProps>;
      const build = (layer: ChartLayer) =>
        computeChartScene(
          propsOf(type, [layer], patch),
          rows,
          SIZE,
          CHART_DEFAULT_METRICS,
        );
      const a = vertices(
        lineOf(build(LINE("goal", { derive: { kind: "trend" } })))!.d,
      );
      const b = vertices(lineOf(build(LINE("t")))!.d);
      // (자리가 잘린다 — 60 범주가 다 들어가지 않는다.)
      expect(a.length).toBeGreaterThan(2);
      expect(a.length).toBeLessThan(n);
      expect(a).toHaveLength(b.length);
      a.forEach((p, k) => {
        near(p.x, b[k]!.x, 0.02);
        near(p.y, b[k]!.y, 0.02);
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(SIZE.width);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThanOrEqual(SIZE.height);
      });
    },
  );

  it("pareto · dumbbell 은 레이어를 받지 않는다 (`layers.unsupportedBase`)", () => {
    for (const chartType of ["pareto", "dumbbell"] as const) {
      const s = computeChartScene(
        {
          ...CHART_DEFAULT_PROPS,
          ...getChartDescriptor(chartType).defaults,
          chartType,
          dimension: "name",
          metric: "v",
          layers: [LINE("plan")],
        } as ChartProps,
        FIXTURES.lollipop.rows,
        SIZE,
        CHART_DEFAULT_METRICS,
      );
      expect(codes(s)).toContain("layers.unsupportedBase");
    }
  });
});

describe("ADR-328 — 원본 행을 쓰는 family 레이어", () => {
  it("Lollipop의 2만 행과 점 레이어 8개가 예산 안에서 그려진다", () => {
    const rows = Array.from({ length: 20_000 }, (_, i) => ({
      name: "A",
      v: 1,
      goal: i,
    }));
    const layers = Array.from({ length: 8 }, (_, i) =>
      DOTS("goal", { id: String(i) }),
    );
    const scene = computeChartScene(
      propsOf("lollipop", layers),
      rows,
      SIZE,
      CHART_DEFAULT_METRICS,
    );
    const dots = scene.targets!.filter((t) => t.layer !== undefined);
    expect(dots).toHaveLength(CHART_DEFAULT_METRICS.pointBudget);
    for (const layer of layers)
      expect(dots.filter((t) => t.layer === layer.id)).toHaveLength(625);
  });

  it("Lollipop의 열 판정은 행 상한 안의 묶음이 대표하는 원본 행을 쓴다", () => {
    const a = { name: "A", v: 1 },
      b = { name: "A", v: 2, goal: 42 };
    const omitted = { name: "B", v: 1, outside: 99 };
    for (const rows of [
      [a, b, omitted],
      [b, a, omitted],
    ]) {
      const props = propsOf("lollipop", [DOTS("goal"), LINE("outside")]);
      const scene = computeChartScene(props, rows, SIZE, {
        ...CHART_DEFAULT_METRICS,
        rowCap: 1,
      });
      expect(
        scene
          .targets!.filter((t) => t.layer === "P1")
          .map((t) => rows[t.rows[0]!]),
      ).toEqual([b]);
      expect(
        scene.diagnostics
          ?.filter((d) => d.code === "layers.valueMissing")
          .map((d) => d.value),
      ).toEqual(["L1:value"]);
    }
  });

  it("Box의 레이어는 기본값이 빈 행과 범주를 보존하고 상자 통계는 유효한 표본만 센다", () => {
    const rows = [
      { g: "B", v: null, goal: 55 },
      { g: "A", v: 1, goal: 20 },
      { g: "A", v: null, goal: 42 },
      { g: "C", v: null, goal: null },
    ];
    const props = propsOf("box", [DOTS("goal"), LINE("goal")], {
      selectionMode: "single",
    });
    const scene = computeChartScene(props, rows, SIZE, CHART_DEFAULT_METRICS);
    const dots = scene.targets!.filter((t) => t.layer === "P1");
    expect(dots.map((t) => t.rows[0])).toEqual([0, 1, 2]);
    const groups = baseTargets(scene);
    expect(groups.map((t) => t.title)).toEqual(["B", "A"]);
    expect(groups[0]!.rows).toEqual([]);
    expect(groups[0]!.entries!.map((e) => [e.label, e.text])).toEqual([
      ["goal", "55"],
    ]);
    expect(groups[1]!.rows).toEqual([1]);
    expect(groups[1]!.entries).toEqual(
      expect.arrayContaining([
        { label: "Samples", text: "1" },
        expect.objectContaining({ label: "goal", text: "31" }),
      ]),
    );
    expect(
      scene.marks.filter(
        (m) => "brighten" in m && m.brighten?.includes("group-0"),
      ),
    ).toHaveLength(0);
  });
});
