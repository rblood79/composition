/**
 * ADR-352 Phase 7 — 한 필드로 나눈 작은 차트 여럿 (`facetField` — 선 · 면 · 막대). 패널마다 그 종류의 장면을 제 자리에 그대로
 * 계산하고, 값 축은 모든 패널이 같은 범위를 쓴다. 가리킨 범주의 점은 모든 패널에 선다.
 *
 * `layers` 처럼 종류가 아닌 묶음이다 — 나눈 차트만 받는다. 장면 계산은 부르는 쪽이 준다 (import 하면 순환한다).
 */
import { chartToneOfColor, defaultBudgetMode } from "../budget";
import { chartCategoryColorItems } from "../categoryColors";
import { chartFrame } from "../frame";
import { resolveChartModel } from "../model";
import { isChartShapeIdentity, seriesTokenName } from "../presentation";
import { resolveChartRoleDefaults } from "../roles";
import { approxTextWidth, r2 } from "../scales";
import { chartSeriesItems } from "../seriesItems";
import { readField } from "../series";
import { CHART_NO_DATA_TEXT, chartEmptyScene } from "../sceneStates";
import type {
  ChartDiagnostic,
  ChartMetrics,
  ChartProps,
  ChartRow,
  ChartScene,
  ChartSeriesConfig,
  ChartSize,
  ChartTarget,
  LegendScene,
  Rect,
  TextMark,
} from "../types";
import { chartArt } from "./registry";
import { fitText } from "./shapes";
import type { ChartFamily, ChartSceneOf } from "./types";

/** 패널 상한 — 넘으면 앞의 것만 그리고 알린다. */
const FACETS_MAX = 24;
/** 자동 열 수를 정하는 패널의 최소 폭 (글자 크기의 배수). */
const FACET_MIN_WIDTH = 13;
const FACET_GAP = 1.4;
const TITLE_HEIGHT = 1.7;

const legendRoom = (legend: LegendScene, outer: Rect, gap: number): Rect => {
  const hits = [
    ...legend.items.map((item) => item.hit),
    ...(legend.overflow ? [legend.overflow.hit] : []),
  ];
  const at = (read: (hit: Rect) => number, pick: "min" | "max") =>
    Math[pick](...hits.map(read));
  const right = outer.x + outer.w;
  const bottom = outer.y + outer.h;
  if (legend.position === "top") {
    const y = at((h) => h.y + h.h, "max") + gap;
    return { ...outer, y, h: bottom - y };
  }
  if (legend.position === "left") {
    const x = at((h) => h.x + h.w, "max") + gap;
    return { ...outer, x, w: right - x };
  }
  if (legend.position === "right")
    return { ...outer, w: at((h) => h.x, "min") - gap - outer.x };
  return { ...outer, h: at((h) => h.y, "min") - gap - outer.y };
};

function facetScene(
  compute: ChartSceneOf,
  given: ChartProps,
  rows: readonly ChartRow[],
  size: ChartSize,
  metrics: ChartMetrics,
): ChartScene {
  const { facetField, facetColumns, ...plain } = given;
  // (패널에는 창 트랙이 없다 — 넘친 범주는 잘라 내지 않고 순서 축처럼 묶는다 · 극값을 고른다.)
  const { stackMode } = resolveChartModel(rows, plain as ChartProps, {
    size,
    metrics,
  }).layout;
  const props = {
    ...plain,
    budgetOverflow: defaultBudgetMode(
      given.chartType,
      "ordinal",
      stackMode !== "none",
    ),
  } as ChartProps;
  const { outer, fontSize } = chartFrame(size, metrics);
  const groups = new Map<string, number[]>();
  rows.forEach((row, i) => {
    const value = readField(row, facetField);
    const name = value === null || value === undefined ? "" : String(value);
    const own = groups.get(name);
    if (own) own.push(i);
    else groups.set(name, [i]);
  });
  // (범례 · 설정 오류는 나누기 전의 차트의 것이다 — 계열의 색도 모든 패널이 같은 순서를 쓴다.)
  const whole = compute(props, rows, size, metrics);
  if (whole.empty || groups.size === 0) return whole;
  const diagnostics: ChartDiagnostic[] = [...(whole.diagnostics ?? [])];
  const names = [...groups.keys()].slice(0, FACETS_MAX);
  if (names.length < groups.size)
    diagnostics.push({
      code: "budget.groupsTruncated",
      severity: "warning",
      message: `${names.length} of ${groups.size} panels drawn`,
      value: `${names.length}/${groups.size}`,
    });
  const room = whole.legend
    ? legendRoom(whole.legend, outer, fontSize)
    : { ...outer };
  const gap = fontSize * FACET_GAP;
  const n = names.length;
  const asked = Math.round(Number(facetColumns));
  const fits = Math.max(
    1,
    Math.floor((room.w + gap) / (fontSize * FACET_MIN_WIDTH + gap)),
  );
  const cols = Math.min(
    n,
    asked >= 1
      ? asked
      : Math.min(
          fits,
          Math.max(1, Math.ceil(Math.sqrt((n * room.w) / (room.h * 1.6)))),
        ),
  );
  const lines = Math.ceil(n / cols);
  const w = (room.w - gap * (cols - 1)) / cols;
  const h = (room.h - gap * (lines - 1)) / lines;
  const title = fontSize * TITLE_HEIGHT;
  if (w < fontSize * 4 || h < title + fontSize * 3)
    return chartEmptyScene(whole.size, outer, CHART_NO_DATA_TEXT, [
      ...diagnostics,
      {
        code: "budget.plotTooSmall",
        severity: "warning",
        message: "the panels do not fit",
      },
    ]);
  // 계열 (범주색이면 범주) 의 색 자리는 전체 행에서 한 번 정한다 — 패널에 없는 계열이 있어도 범례와 같은 색이다.
  const written = new Map(
    (Array.isArray(props.seriesConfig) ? props.seriesConfig : []).map(
      (entry: ChartSeriesConfig) => [entry?.key, entry],
    ),
  );
  const seriesConfig = [
    ...(
      chartCategoryColorItems(props, rows, metrics.seriesCount) ??
      chartSeriesItems(props, rows, metrics.seriesCount)
    ).map((item): ChartSeriesConfig => {
      const tone = chartToneOfColor(item.seriesIndex);
      return {
        ...written.get(item.id),
        key: item.id,
        colorToken: tone
          ? `--chart-${tone}`
          : seriesTokenName(item.seriesIndex),
      };
    }),
    // (부호처럼 계열이 아닌 항목 — 모든 패널이 같이 읽는다.)
    ...[...written.values()].filter((entry) =>
      isChartShapeIdentity(entry?.key),
    ),
  ];
  const panels = names.map((name, k) => {
    const at = groups.get(name)!;
    const x = room.x + (k % cols) * (w + gap);
    const y = room.y + Math.floor(k / cols) * (h + gap);
    return {
      name,
      at,
      x,
      y,
      rows: at.map((i) => rows[i]!),
      metrics: {
        ...metrics,
        padding: {
          left: r2(x),
          right: r2(size.width - x - w),
          top: r2(y + title),
          bottom: r2(size.height - y - h),
        },
      },
      props: {
        ...props,
        seriesConfig,
        showLegend: false,
        ...(props.dataKeys
          ? { dataKeys: at.map((i) => props.dataKeys![i]!) }
          : {}),
      } as ChartProps,
    };
  });
  // 같은 값 축 — 패널마다의 범위 (작성한 최솟값 · 최댓값을 받아들인 결과다) 를 모두 덮는 하나.
  let lo = Infinity;
  let hi = -Infinity;
  const lasts: string[] = [];
  for (const panel of panels) {
    // (앞으로 이은 끝 값도 같은 축에 — 패널의 장면이 읽는 행과 같은 행.)
    const own = resolveChartRoleDefaults(panel.props, panel.rows);
    const rows = chartArt()?.artRows(own, panel.rows) ?? panel.rows;
    const model = resolveChartModel(rows, panel.props, {
      size,
      metrics: panel.metrics,
    });
    const [a, b] = model.ticks.domain;
    lo = Math.min(lo, a);
    hi = Math.max(hi, b);
    // (계열이 하나면 제목 옆에 마지막 값.)
    const { series, categories } = model.transformed;
    let last: number | undefined;
    for (let ci = categories.length - 1; ci >= 0 && last === undefined; ci--)
      last = series[0]?.values.get(ci);
    lasts.push(
      series.length === 1 && last !== undefined
        ? model.layout.formatValue(last)
        : "",
    );
  }
  const shared = Number.isFinite(lo) && hi > lo;
  const drawn = panels.map((panel) =>
    compute(
      shared ? { ...panel.props, valueDomain: [lo, hi] } : panel.props,
      panel.rows,
      size,
      panel.metrics,
    ),
  );
  // 패널의 진단도 차트의 것이다 (좁은 패널에서만 넘친다) — 같은 것은 한 번.
  const told = new Set(diagnostics.map((d) => `${d.code}\u0000${d.value}`));
  for (const scene of drawn)
    for (const d of scene.diagnostics ?? []) {
      const key = `${d.code}\u0000${d.value}`;
      if (!told.has(key)) diagnostics.push(d);
      told.add(key);
    }
  const titles = panels.flatMap((panel, k): TextMark[] => {
    const value = lasts[k]!;
    const valueW = value ? approxTextWidth(value, fontSize) : 0;
    const at = (
      text: string,
      x: number,
      anchor: "start" | "end",
      role: "legend" | "tick",
    ): TextMark => ({
      kind: "text",
      x: r2(x),
      y: r2(panel.y + fontSize / 2),
      text,
      anchor,
      baseline: "middle",
      role,
    });
    const name = fitText(panel.name, w - valueW - fontSize, fontSize);
    return [
      {
        ...at(name, panel.x, "start", "legend"),
        ...(name !== panel.name ? { title: panel.name } : {}),
      },
      ...(value ? [at(value, panel.x + w, "end", "tick")] : []),
    ];
  });
  // 가리킨 범주의 점은 모든 패널에 (같은 이름의 대상끼리).
  const pointsOf = new Map<string, NonNullable<ChartTarget["points"]>>();
  for (const scene of drawn)
    for (const target of scene.targets ?? [])
      if (target.points)
        pointsOf.set(target.title, [
          ...(pointsOf.get(target.title) ?? []),
          ...target.points,
        ]);
  const targets = drawn.flatMap((scene, k) =>
    (scene.targets ?? []).map(({ key: _key, ...target }): ChartTarget => ({
      ...target,
      id: `${k}:${target.id}`,
      title: panels[k]!.name
        ? `${panels[k]!.name} · ${target.title}`
        : target.title,
      ...(target.rows
        ? { rows: target.rows.map((row) => panels[k]!.at[row]!) }
        : {}),
      ...(target.points ? { points: pointsOf.get(target.title) } : {}),
    })),
  );
  return {
    size: whole.size,
    plot: room,
    marks: [...drawn.flatMap((scene) => scene.marks), ...titles],
    axes: drawn.flatMap((scene) => scene.axes),
    legend: whole.legend,
    tooltip: null,
    empty: false,
    ...(targets.length > 0 ? { targets } : {}),
    ...(diagnostics.length > 0 ? { diagnostics } : {}),
  };
}

export const facetsFamily: ChartFamily = {
  id: "facets",
  facets: facetScene,
  buildScene: () => {
    throw new Error("CHART_FACETS_DRAWS_NO_TYPE");
  },
  sample: () => [],
  sampleProps: () => ({}),
};
