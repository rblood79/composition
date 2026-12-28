/**
 * ADR-327 Phase 2-e — family 종류의 선택 칠 (breakdown §5 칠 규칙, 사용자 결정 3 = neutral).
 *
 * family 는 두 consumer (FamilySceneHost · Skia) 가 같은 scene 표식을 그린다 — 칠은 scene 단계 하나
 * (`applySceneSelection`). 표식의 선택 단위 = `selectKeys` (부분 key) → `selectTargets` → `brighten` (대상 id).
 *
 * 불변식 (종류 목록 = `CHART_FAMILY_OF` — 종류를 더하면 이 표도 돈다):
 * 1. 선택을 켜지 않으면 표식에 선택 단위가 없다 (HC1).
 * 2. 색으로 그린 데이터 표식은 모두 선택 단위가 있다 (없으면 선택 밖에서도 제 색으로 남는다).
 * 3. 선택이 비면 scene 그대로.
 * 4. 고른 key 의 표식은 그대로, 다른 단위의 표식은 neutral, 단위가 없는 표식 (축 · 글자 · 범례) 은 그대로.
 * 5. 선택이 있으면 작성한 `highlight` 는 꺼진다 (규칙 3).
 * 6. DOM host 의 칠 (선택 없이 푼 scene 에 `applySceneSelection`) = Canvas 의 scene (HC2 · HC3 — layout 을 다시 풀지 않는다).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { getChartFamily, loadChartFamily } from "../families/registry";
import { applySceneSelection } from "../selectionPaint";
import { SKIA_PRIMITIVES } from "../../renderers/skiaPrimitives";
import {
  CHART_FAMILY_OF,
  type ChartProps,
  type ChartRow,
  type ChartScene,
  type FamilyChartType,
  type Mark,
} from "../types";

const SIZE = { width: 640, height: 400 };
const KINDS = Object.keys(CHART_FAMILY_OF) as FamilyChartType[];

beforeAll(async () => {
  for (const id of new Set(Object.values(CHART_FAMILY_OF)))
    await loadChartFamily(id);
});

function sample(type: FamilyChartType): {
  props: ChartProps;
  rows: readonly ChartRow[];
} {
  const family = getChartFamily(CHART_FAMILY_OF[type])!;
  const { highlight: _highlight, ...props } = family.sampleProps(type);
  return {
    props: {
      chartType: type,
      ...props,
      // (고르는 것은 원표본의 점이다 — 점을 끄면 묶음을 가리키기만 한다.)
      ...(type === "density2d" ? { showDots: true } : {}),
    } as ChartProps,
    rows: family.sample(type),
  };
}

const draw = (
  props: ChartProps,
  rows: readonly ChartRow[],
  selectedKeys?: readonly string[],
): ChartScene =>
  computeChartScene(
    props,
    rows,
    SIZE,
    undefined,
    selectedKeys ? { selectedKeys } : undefined,
  );

const NEUTRAL_PAINT = new Set([
  undefined,
  "neutral",
  "on-fill",
  "halo",
  "surface",
]);
/** gradient stop 의 시리즈 · 데이터 역할 색 (sankey 흐름 — 양 끝 노드 색). */
const stopColored = (mark: Mark) =>
  "fillGradient" in mark &&
  (mark.fillGradient?.stops.some(
    (stop) => (stop.series ?? -1) >= 0 || !NEUTRAL_PAINT.has(stop.paint),
  ) ??
    false);

/** 시리즈 · 데이터 역할 색으로 그린 데이터 표식 (축 · 격자 역할 · neutral 칠 제외). */
function colored(mark: Mark): boolean {
  if (stopColored(mark) && !("role" in mark && mark.role)) return true;
  switch (mark.kind) {
    case "rect":
      return mark.fillPaint === undefined
        ? mark.seriesIndex >= 0
        : !NEUTRAL_PAINT.has(mark.fillPaint);
    case "path":
      if (mark.role || mark.fillRole) return false;
      return (
        (mark.fillSeries ?? -1) >= 0 ||
        (mark.strokeSeries ?? -1) >= 0 ||
        !NEUTRAL_PAINT.has(mark.fillPaint) ||
        !NEUTRAL_PAINT.has(mark.strokePaint)
      );
    case "text":
      return (mark.fillSeries ?? -1) >= 0 || !NEUTRAL_PAINT.has(mark.paint);
    case "line":
      // (선 표식은 기준 · 분위선 (axis · reference 역할) — 데이터 선은 대상을 밝히는 것 (candlestick 심지) 뿐이다.)
      return mark.brighten !== undefined && !NEUTRAL_PAINT.has(mark.paint);
  }
}

/** 표식이 그리는 key (없으면 null — 선택 단위가 없는 표식). */
function keysOf(mark: Mark, scene: ChartScene): (string | undefined)[] | null {
  if (mark.selectKeys) return [...mark.selectKeys];
  const ids =
    mark.selectTargets ?? (mark.kind === "text" ? undefined : mark.brighten);
  if (!ids) return null;
  return ids.map(
    (id) => scene.targets?.find((target) => target.id === id)?.selectKey,
  );
}

/** 색 표식이 있는 key 하나 (없으면 undefined). */
function drawnKey(scene: ChartScene): string | undefined {
  for (const mark of scene.marks) {
    if (!colored(mark)) continue;
    const key = keysOf(mark, scene)?.find((k) => k !== undefined);
    if (key !== undefined) return key;
  }
  return undefined;
}

/**
 * 선택 단위가 없어도 되는 색 표식 — 범례 · 축 쪽 표식 (칠 규칙: 범례는 입력 그대로). 종류마다 이유를 적는다.
 */
const UNITLESS: Partial<Record<FamilyChartType, (mark: Mark) => boolean>> = {
  // 색 단계 범례 띠 (`legendGradient`) — 그림 밖, 범례.
  heatmap: (mark) => mark.kind === "path" && mark.fillGradient !== undefined,
  // 육지 — 데이터가 아닌 바탕 (옅은 계열 색).
  map: (mark) => mark.kind === "path" && mark.fillOpacity !== 1,
  bubbleMap: (mark) => mark.kind === "path" && mark.fillPaint === "step-0",
  routeMap: (mark) => mark.kind === "path" && mark.fillPaint === "step-0",
  globe: (mark) =>
    mark.kind === "path" && !mark.brighten && (mark.fillOpacity ?? 1) < 1,
};

/** 기본 sample 이 끈 표식 (옵션으로만 그린다) — 같은 불변식. */
const VARIANTS: [FamilyChartType, Partial<ChartProps>][] = [
  ["radialArea", { showDots: true }],
  ["sparkline", { shape: "line" }],
  ["sparkline", { shape: "bar" }],
];

describe("ADR-327 2-e — family 선택 칠 (종류 전부)", () => {
  it.each([
    ...KINDS.map((type): [FamilyChartType, Partial<ChartProps>] => [type, {}]),
    ...VARIANTS,
  ])("%s %o", (type, extra) => {
    const sampled = sample(type);
    const rows = sampled.rows;
    const props = { ...sampled.props, ...extra } as ChartProps;
    // 1. HC1 — 선택을 켜지 않으면 선택 단위가 없다.
    const off = draw(props, rows);
    expect(off.marks.filter((m) => m.selectKeys || m.selectTargets)).toEqual(
      [],
    );
    const on = { ...props, selectionMode: "multiple" } as ChartProps;
    const base = draw(on, rows);
    // 2. 색 데이터 표식은 모두 선택 단위가 있다.
    const unitless = base.marks.filter(
      (m) => colored(m) && keysOf(m, base) === null && !UNITLESS[type]?.(m),
    );
    expect(unitless).toEqual([]);
    // 3. 선택이 비면 scene 그대로.
    expect(draw(on, rows, [])).toEqual(base);
    const key = drawnKey(base);
    if (type === "meter") {
      // (선택 단위가 없는 형태 — 대상에 key 가 없다. 어떤 key 를 골라도 그린 표식에 없다 → 모두 neutral, 2-c (l).)
      expect(key).toBeUndefined();
      expect(draw(on, rows, ["x"]).marks.some(colored)).toBe(false);
      return;
    }
    expect(key).toBeDefined();
    // 4. 고른 key 의 표식은 그대로, 다른 단위의 표식은 neutral, 단위가 없는 표식은 그대로.
    const painted = draw(on, rows, [key!]);
    expect(painted.marks).toHaveLength(base.marks.length);
    // (연결과 독립인 기준 — 고른 key 의 부분 (2-b 의 `parts`) 마다 색 표식이 남는다: 선 종류의 점 · 칸 막대.)
    const parts = (base.targets ?? [])
      .flatMap((target) => target.parts ?? [])
      .filter((part) => part.selectKey === key).length;
    expect(painted.marks.filter(colored).length).toBeGreaterThanOrEqual(
      Math.max(1, parts),
    );
    base.marks.forEach((mark, i) => {
      const keys = keysOf(mark, base);
      const got = painted.marks[i]!;
      if (keys === null || keys.includes(key)) expect(got).toEqual(mark);
      else expect(colored(got)).toBe(false);
    });
    // 6. DOM host 의 칠 = Canvas 의 scene (선택 없이 푼 scene 뒤 칠).
    expect(applySceneSelection(base, new Set([key!]))).toEqual(painted);
    // (Canvas 기본값 = 실행 값.)
    expect(
      draw({ ...on, defaultSelectedKeys: [key!] } as ChartProps, rows),
    ).toEqual(painted);
  });
});

describe("ADR-327 2-e — 규칙 · Skia", () => {
  it("선택이 있으면 작성한 강조를 끄고 그린다 (규칙 3)", () => {
    const { props, rows } = sample("barList");
    const on = { ...props, selectionMode: "multiple" } as ChartProps;
    const base = draw(on, rows);
    const key = drawnKey(base)!;
    const label = base.targets![0]!.title;
    // (강조가 고른 것과 다른 항목을 흐렸다 — 선택이 있으면 강조 없이 그린 scene 에 칠한 것과 같다.)
    const highlighted = { ...on, highlight: [base.targets![1]!.title] };
    expect(draw(highlighted, rows).marks).not.toEqual(base.marks);
    expect(draw(highlighted, rows, [key])).toEqual(draw(on, rows, [key]));
    expect(label).toBeDefined();
  });

  it("skyline — 칸 하나를 고르면 그 블록의 앞면 · 옆면 둘만 제 색", () => {
    const { props, rows } = sample("skyline");
    const on = { ...props, selectionMode: "multiple" } as ChartProps;
    const base = draw(on, rows);
    const key = base.targets!.flatMap((t) => t.parts ?? [])[0]!.selectKey;
    expect(draw(on, rows, [key]).marks.filter(colored)).toHaveLength(2);
  });

  it("Skia primitive — family 의 기본값 선택이 선택 밖 표식을 others 토큰으로", () => {
    const { props, rows } = sample("barList");
    const on = { ...props, selectionMode: "multiple" } as ChartProps;
    const key = drawnKey(draw(on, rows))!;
    const shapes = (extra: Partial<ChartProps>) =>
      (
        SKIA_PRIMITIVES.chart_scene!({
          props: {
            ...on,
            ...extra,
            data: rows,
            _containerWidth: SIZE.width,
            _containerHeight: SIZE.height,
            _chartRule: {
              series: ["{color.a}", "{color.b}", "{color.c}", "{color.d}"],
              others: "{color.others}",
              axis: "{color.axis}",
              grid: "{color.grid}",
              metrics: { padding: 12, fontSize: 11 },
            },
          },
          size: { height: SIZE.height } as never,
          visual: undefined,
          paint: {
            backgroundColor: "{color.layer-1}",
            color: "{color.neutral}",
          } as never,
          style: undefined,
        }) as Array<Record<string, unknown>>
      ).filter((shape) => shape.fill === "{color.others}").length;
    // (barList 6 항목 — 고른 하나 밖 5 막대가 others.)
    expect(shapes({})).toBe(0);
    expect(shapes({ defaultSelectedKeys: [key] })).toBe(5);
  });
});
