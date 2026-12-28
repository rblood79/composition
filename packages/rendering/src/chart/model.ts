/**
 * ADR-211 — 두 leg 가 같이 부르는 모델 층 (breakdown §2.5 · §3).
 *
 * 세 층: **input** (원본 범주·값, `series.ts` 합산 결과) → **transformed** (overflow 적용 후
 * 전체 — 창은 input 그대로, 집계/others/극값은 P2) → **visible** (창 모드만 `[start, start +
 * fitEff)` 로 자름). **domain (값 축 범위) 은 항상 transformed 전체** 에서 — 창을 옮겨도 축이
 * 흔들리지 않는다. 범례·시리즈 목록은 input 에서.
 *
 * 행 상한 `R` 도 여기서 두 leg 에 똑같이 자른다 (Canvas 전용 slice 를 두지 않는다 — round 1
 * m4). `layout` 은 input 격자로 푼다 — 축 여백 (가장 긴 범주 라벨) 이 창 위치에 따라 변하면
 * `plot` → `fit` → 창이 서로를 다시 정하는 순환이 생긴다.
 */
import { chartArt } from "./families/registry";
import { chartBudgetDiagnostics, chartFoldDiagnostics } from "./fieldRules";
import { valueIncludes } from "./marks/annotations";
import { applyGridHighlight, resolveGridHighlight } from "./highlightGrid";
import {
  applyBudget,
  budgetSweep,
  capRows,
  categoryColorIndex,
  markFactor,
  polarGeometry,
  resolveAxisKind,
  resolveDisplayBudget,
} from "./budget";
import type {
  ChartAxisKind,
  ChartBudgetGeometry,
  DisplayBudget,
} from "./budget";
import {
  chartNumberText,
  chartTickCount,
  chartValueTicks,
  limitTicks,
  legendColorsByCategory,
  resolveChartLayout,
  legendAmountsOf,
  legendWhole,
} from "./layout";
import type { ChartLayout } from "./layout";
import { approxTextWidth, niceTicks, r2 } from "./scales";
import type { TickResult } from "./scales";
import { legendExtent, withLegendValues } from "./legend";
import type { LegendEntry } from "./legend";
import {
  CHART_AGGREGATE_SUFFIX,
  chartCategoryIdentity,
  resolveChartPresentation,
  chartValueFormatter,
} from "./presentation";
import type { ResolvedChartPresentation } from "./presentation";
import { withRadialGoals } from "./marks/radial";
import { buildSeriesGrid, gridSeriesCount, referenceXValues } from "./series";
import {
  applyChartHidden,
  chartHiddenSet,
  withPreHideColors,
  withSeriesTotal,
} from "./hiddenSeries";
import { withChartArcHole } from "./arcWidth";
import { categoryColorizer, sortChartGrid } from "./categoryColors";
import { resolveChartRoleDefaults, validateChartRoles } from "./roles";
import type { SeriesGrid } from "./series";
import { resolveTimeAxisModel } from "./timeAxis";
import type { ChartTimeAxisModel } from "./timeAxis";
import type { ChartLayerModel } from "./layerModel";
import type {
  ChartDiagnostic,
  ChartMetrics,
  ChartProps,
  ChartRow,
  ChartSize,
  Rect,
} from "./types";

export interface ChartModelView {
  size: ChartSize;
  metrics: ChartMetrics;
  /** 창 시작 — Canvas 는 항상 0, DOM 은 뷰 상태. 미지정 0. */
  windowStart?: number;
  /** ADR-216 — 창 끝 (exclusive). 미지정 = `start + fitEff` (Canvas · 211 과 같은 창). */
  windowEnd?: number;
  /**
   * ADR-327 Phase 2-d — 숨긴 범례 항목 (DOM host 의 실행 값). 없으면 `defaultHiddenSeries` (Canvas). 숨긴 것은 layout
   * 전에 격자에서 빠진다 (`applyChartHidden`).
   */
  hiddenSeries?: readonly string[];
  /**
   * ADR-328 Phase 2 — 직교 레이어의 모델 입력 (scene 이 조립부의 것을 넘긴다): base 가 쓴 색 자리 수를 받아 값 범위 ·
   * 범례 · 범주 배치 · 둘째 값 축을 준다. 없으면 지금과 같은 경로.
   */
  layers?: (
    colorsUsed: number,
    baseColors: readonly number[],
  ) => ChartLayerModel;
}

export interface ChartModel {
  presentation: ResolvedChartPresentation;
  /** 원본 격자 (행 상한 적용 뒤) */
  input: SeriesGrid;
  /** overflow 적용 후 전체 — domain 의 원천 */
  transformed: SeriesGrid;
  /** 실제로 그리는 격자 (창 모드만 transformed 와 다르다) */
  visible: SeriesGrid;
  /**
   * 레이아웃 — input 격자로 푼 여백·범례·축 자리. `labelText` 는 **visible index** 를 받도록
   * 창 offset 으로 다시 묶여 있다 (원본 index 를 닫은 closure 를 그대로 두면 창 `start > 0`
   * 에서 두 leg 가 같이 틀린 라벨을 찍는다).
   */
  layout: ChartLayout;
  /** 값 축 눈금 — **transformed 전체** 에서 (두 leg 가 이것만 읽는다; `layout.ticks` 는 여백 계산용) */
  ticks: TickResult;
  budget: DisplayBudget;
  /** 행 상한 적용 전 원본 행 수 */
  sourceRowCount: number;
  /** 표시 설정 진단 + 예산 진단 (순서: presentation → 행 상한 → 예산) */
  diagnostics: ChartDiagnostic[];
  /**
   * ADR-216 — 시간 스케일 축 모델 (`dimensionScale:"time"` 일 때만). domain · 눈금 · 2단 라벨은
   * **transformed 전체** 에서 (값 축 `ticks` 와 같은 자리) — 창을 옮겨도 x 축이 흔들리지 않는다.
   */
  time?: ChartTimeAxisModel;
  /**
   * ADR-217 — 산점도 linear x (`dimension.scale === "linear"`): transformed 전체 `positions` 의
   * `niceTicks` domain · 눈금 (값 축과 같은 규칙 · 같은 자리). 창을 옮겨도 x 축이 흔들리지 않는다.
   */
  linear?: TickResult;
}

/**
 * 범주색 범례가 줄어들면 (others) input 으로 예약한 상자 안에서 필요한 만큼만 차지한다 —
 * bottom/right 는 바깥쪽에 붙고 top/left 는 그대로. plot 은 바꾸지 않는다 (plot → fit →
 * others 수 → 범례 크기의 순환을 끊는다; 남는 자리는 빈 여백).
 */
function shrinkLegendBox(
  box: Rect | null,
  position: ChartProps["legendPosition"],
  entries: readonly LegendEntry[],
  fontSize: number,
): Rect | null {
  if (!box) return null;
  const vertical = position === "left" || position === "right";
  const needed = Math.min(
    vertical ? box.w : box.h,
    legendExtent(entries, position, box.w, fontSize),
  );
  if (needed <= 0) return null;
  if (position === "bottom")
    return { ...box, y: r2(box.y + box.h - needed), h: r2(needed) };
  if (position === "top") return { ...box, h: r2(needed) };
  if (position === "left") return { ...box, w: r2(needed) };
  return { ...box, x: r2(box.x + box.w - needed), w: r2(needed) };
}

/** budget 이 읽는 기하 — scene 이 쓰는 반지름 식 (`polarGeometry`) 그대로. */
function budgetGeometry(
  props: ChartProps,
  layout: ChartLayout,
): ChartBudgetGeometry {
  const kind = props.chartType;
  if (kind === "pie" || kind === "radar" || kind === "radial") {
    return {
      plot: layout.plot,
      horizontal: false,
      radius: polarGeometry(kind, layout.plot, layout.fontSize, props),
      sweep: budgetSweep(kind, props),
    };
  }
  return { plot: layout.plot, horizontal: layout.horizontal };
}

/** ADR-217 — linear x 축 모델: positions 의 [min, max] 를 `niceTicks` 로 (단일 값은 ±1). */
function linearAxisModel(
  positions: readonly number[],
  count: number,
  /** x 세로선 값 (5단계 D5a) — 선이 늘 plot 안에 오도록 범위에 넣는다. */
  includes: readonly number[] = [],
  limit?: number,
): TickResult | undefined {
  if (positions.length === 0) return undefined;
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const p of [...positions, ...includes]) {
    if (p < min) min = p;
    if (p > max) max = p;
  }
  if (min === max) {
    min -= 1;
    max += 1;
  }
  return limitTicks(count, limit, (n) => niceTicks(min, max, n));
}

/** ADR-217 P1 — 설정 오류 모델의 budget: 넘침 없음 · 변환 없음 (`resolveDisplayBudget` 을 거치지 않는다). */
function emptyBudget(
  input: SeriesGrid,
  axisKind: ChartAxisKind,
): DisplayBudget {
  const n = input.categories.length;
  return {
    fit: n,
    fitEff: n,
    k: 0,
    series: input.series.length,
    n,
    overflow: false,
    axisKind,
    mode: "window",
    applied: null,
    aggregate: "sum",
    window: null,
    windowReduced: null,
    B: null,
    extremaSteps: null,
    othersIndex: null,
    diagnostics: [],
  };
}

/**
 * rows + props + 크기 → 모델. 순수 함수 — 같은 입력이면 두 leg 가 같은 visible 에 이른다.
 * 두 leg 가 갈리는 입력은 `view.size` (Compare Mode 반폭) 와 `view.windowStart` 뿐이다.
 */
function withRoleDiagnostics<
  T extends { ok: boolean; diagnostics: readonly ChartDiagnostic[] },
>(presentation: T, roles: readonly ChartDiagnostic[]): T {
  if (roles.length === 0) return presentation;
  return {
    ...presentation,
    ok: presentation.ok && !roles.some((d) => d.severity === "error"),
    diagnostics: [...presentation.diagnostics, ...roles],
  };
}

export function resolveChartModel(
  rows: readonly ChartRow[],
  inputProps: ChartProps,
  view: ChartModelView,
): ChartModel {
  // ADR-312 Decision 8 — DOM leg 도 같은 기본 열 이름을 읽는다 (scene 경로와 같은 함수 — 여러 번 불러도 같다).
  const props = withChartArcHole(resolveChartRoleDefaults(inputProps, rows));
  const { metrics } = view;
  // ADR-312 — 공통 역할 검증 (`validateChartRoles`) 을 표시 설정 진단에 합친다: 오류면 설정 오류로 (두 leg 가
  //   `presentation.ok` 하나를 읽는다), 경고는 그대로 실린다.
  const rolePresentation = withRoleDiagnostics(
    resolveChartPresentation(props, metrics.seriesCount),
    validateChartRoles(props, rows),
  );
  const capped = capRows(rows, metrics.rowCap);
  const base = withRadialGoals(
    props,
    buildSeriesGrid(capped.rows, props, metrics.seriesCount, rolePresentation),
    capped.rows,
  );
  // ADR-352 Phase 7-B — 계산한 범위 띠 (이동평균 · 신뢰구간) 는 축을 정하기 전에 격자에 싣는다.
  const built = chartArt()?.artGrid(props, base) ?? base;
  // ADR-341 Phase 4 — a cell that folds rows its field refuses to fold: the settings error (not drawn).
  const folded = chartFoldDiagnostics(props, built, capped.rows);
  const checked = folded.length
    ? withRoleDiagnostics(rolePresentation, folded)
    : rolePresentation;
  // ADR-328 Phase 2 — 레이어 입력은 presentation 에 실어 layout · 값 눈금 (`valueIncludes`) 이 같이 읽는다.
  //   base 가 쓴 번호도 받아 색을 정하지 않은 레이어가 겹치지 않게 고른다.
  const seriesCount = Math.max(1, metrics.seriesCount);
  const colorize = categoryColorizer(
    props,
    built,
    rolePresentation.seriesConfig,
    seriesCount,
  );
  const baseColors = (): number[] => {
    if (!legendColorsByCategory(props, gridSeriesCount(built)))
      return built.series.map((series) => series.seriesIndex);
    const ordered = sortChartGrid(
      built,
      props,
      rolePresentation.dimension.scale,
    );
    const colored = colorize?.(ordered) ?? ordered;
    return colored.categories.map((_, ci) =>
      categoryColorIndex(ci, seriesCount, colored),
    );
  };
  const layerModel = view.layers
    ? view.layers(gridSeriesCount(built), baseColors())
    : undefined;
  const presentation = layerModel
    ? { ...checked, layers: layerModel }
    : checked;
  // ADR-306 Phase 5 — bar · pie 의 `sort` (범주 축이 시간 · 숫자면 그 순서가 뜻이라 정렬하지 않는다).
  const sortGrid = (grid: SeriesGrid): SeriesGrid =>
    sortChartGrid(grid, props, presentation.dimension.scale);
  const sorted = sortGrid(built);
  // ADR-306 Phase 6 — `highlight`: 원본 격자에서 한 번 고르고 (창 · 집계 뒤에도 같은 이름), 강조 밖은
  //   neutral 색 index. 지정이 없으면 같은 객체 (지금 그림 그대로).
  // ADR-327 Phase 2-d — 숨긴 범례 항목을 layout 전에 뺀다 (축 범위 · 비율이 남은 것에 맞는다). 숨김이 없으면 같은
  //   객체. 범례는 숨김 전 격자로 만들어 숨긴 항목을 흐리게 남긴다 (`legendOptions`).
  const hidden = chartHiddenSet(props, view.hiddenSeries);
  //   정렬은 숨긴 뒤 다시 — 보이는 값의 순서 (시리즈를 숨기면 범주 합계가 바뀐다; 범주를 숨기면 순서 그대로).
  //   정렬 전 격자에서 빼고 정렬한다 — 동률의 순서가 숨김 전 합계를 따르지 않는다 (a 만 입력한 것과 같다).
  const hiddenGrid = applyChartHidden(built, props, capped.rows, hidden);
  const shown = hiddenGrid === built ? sorted : sortGrid(hiddenGrid);
  // 범주를 뺐으면 그리는 격자 (input · transformed · visible) 의 범주색을 숨김 전 모델의 그린 격자에서 가져온다
  //   (input 은 숨김 전 visible — 숨김 전 창이 숨긴 뒤 사라져도 직전에 보이던 창의 색)
  //   (`withPreHideColors`) — 범주색은 그린 격자 안 자리라서 (창 · 집계 · 기타), 숨김 전 자리를 옮기면 숨김과
  //   무관한 범주의 색이 바뀐다. 숨김은 모델을 다시 푸는 입력이라 한 번 더 푼다 (HC3 밖).
  const preHide =
    shown.categories.length < sorted.categories.length
      ? resolveChartModel(rows, inputProps, { ...view, hiddenSeries: [] })
      : null;
  const highlight = resolveGridHighlight(props, shown);
  // 범주별 색 — 그리는 격자 (input · transformed · visible · 범례) 마다 이름으로, 숨김 전 색 자리를 정한 뒤에.
  const before = preHide ? [preHide.visible, preHide.transformed] : [];
  const withColors = (grid: SeriesGrid): SeriesGrid =>
    colorize ? colorize(grid, before) : grid;
  const input = withColors(
    preHide
      ? withPreHideColors(applyGridHighlight(shown, highlight), preHide.visible)
      : applyGridHighlight(shown, highlight),
  );
  const legendOptions =
    shown === sorted
      ? {}
      : {
          legendGrid: withColors(applyGridHighlight(sorted, highlight)),
          hidden,
        };
  const settings = presentation.budget;
  // ADR-216 — 시간 스케일은 정의상 기간 축 (인접 index = 인접 시각) 이라 `ordinal` 로 고정한다
  //   (`resolveAxisKind` 의 ISO 판정은 category 스케일의 예산 힌트 — breakdown §1 (3)).
  const axisKind =
    presentation.dimension.scale === "time"
      ? "ordinal"
      : resolveAxisKind(input.categories, settings.axis);
  const decide = (
    layout: ChartLayout,
  ): { layout: ChartLayout; decided: DisplayBudget; stacked: boolean } => {
    const stacked = layout.stackMode !== "none";
    return {
      layout,
      stacked,
      decided: resolveDisplayBudget({
        kind: props.chartType,
        geometry: budgetGeometry(props, layout),
        series: input.series.length,
        stacked,
        n: input.categories.length,
        k: markFactor(props.chartType, props),
        metrics,
        axisKind,
        overflow: settings.overflow,
        aggregate: settings.aggregate,
        windowStart: view.windowStart,
        windowEnd: view.windowEnd,
      }),
    };
  };
  const baseLayoutPass = resolveChartLayout(
    props,
    input,
    view.size,
    metrics,
    presentation,
    legendOptions,
  );
  // ADR-217 P1 — 설정 오류 (알 수 없는 chartType 포함) 면 예산 · 변환에 들어가지 않는다: `slotFit` 은
  //   알 수 없는 종류에서 throw 하고 (방어선 유지), 두 leg 는 어차피 설정 오류 scene 만 그린다.
  //   레이아웃은 그대로 (scene 이 `outer`/`plot` 을 읽는다), budget 은 빈 값.
  if (!presentation.ok) {
    return {
      presentation,
      input,
      transformed: input,
      visible: input,
      layout: baseLayoutPass,
      ticks: baseLayoutPass.ticks,
      budget: emptyBudget(input, axisKind),
      sourceRowCount: rows.length,
      diagnostics: [
        ...presentation.diagnostics,
        ...(capped.diagnostic ? [capped.diagnostic] : []),
      ],
    };
  }
  let pass = decide(baseLayoutPass);
  // 창 트랙 (§2.5): 창 모드에서 범주가 넘치면 트랙 높이를 예약하고 한 번 더 푼다 — 플롯이
  //   줄면 fit 은 같거나 작아지므로 (수평 bar 만) 창 판정은 뒤집히지 않는다 (순환 0, 최대 2회).
  if (
    pass.decided.mode === "window" &&
    input.categories.length > pass.decided.fitEff
  ) {
    pass = decide(
      resolveChartLayout(props, input, view.size, metrics, presentation, {
        ...legendOptions,
        windowTrack: true,
      }),
    );
  }
  const { layout: baseLayout, decided, stacked } = pass;
  // 변환 — 창 · bucket 집계 · 극값 선택 · others · pie 링 상한 (§2.4 · §2.5).
  const budgeted = applyBudget(input, decided, {
    kind: props.chartType,
    stacked,
    othersLabel: settings.othersLabel,
    metrics,
  });
  const { budget } = budgeted;
  // (ADR-341 Phase 4 · 사용자 결정 12 — a field default the budget cannot take refuses the aggregate it
  //  would apply: the Chart says so, it does not fold by another way.)
  const budgetRefused =
    budget.applied === "aggregate" ||
    budget.applied === "others" ||
    budget.windowReduced === "aggregate"
      ? chartBudgetDiagnostics(props, budgeted.visible, capped.rows)
      : [];
  if (budgetRefused.length) {
    return {
      presentation: withRoleDiagnostics(presentation, budgetRefused),
      input,
      transformed: input,
      visible: input,
      layout: baseLayout,
      ticks: baseLayout.ticks,
      budget: emptyBudget(input, axisKind),
      sourceRowCount: rows.length,
      diagnostics: [...presentation.diagnostics, ...budgetRefused],
    };
  }
  // 예산이 만든 새 격자 (창 · 집계 · others) 에 같은 강조를 다시 — 그대로 넘긴 격자는 이미 적용됐다.
  //   숨김 전 시리즈 수 (`seriesTotal` — 범례 종류 · 범주색 판정) 도 다시 싣는다 (변환이 옮기지 않는다).
  const recolor = (
    grid: SeriesGrid,
    ...sources: ReadonlyArray<SeriesGrid | undefined>
  ): SeriesGrid =>
    withColors(
      preHide
        ? withPreHideColors(
            grid,
            ...sources.filter((g): g is SeriesGrid => g !== undefined),
          )
        : grid,
    );
  const transformed =
    budgeted.transformed === input
      ? input
      : recolor(
          withSeriesTotal(
            applyGridHighlight(budgeted.transformed, highlight),
            input,
          ),
          preHide?.transformed,
        );
  const visible =
    budgeted.visible === budgeted.transformed
      ? transformed
      : budgeted.visible === input
        ? input
        : // 보이는 격자 (창) 는 transformed 의 색을 이름으로 — 범례 (transformed · input 에서 만든다) 와 막대가 같은 색.
          //   transformed 에 없는 이름 (창이 집계한 막대 `C2 ~ C3`) 은 숨김 전 창의 같은 막대 색.
          recolor(
            withSeriesTotal(
              applyGridHighlight(budgeted.visible, highlight),
              input,
            ),
            transformed,
            preHide?.visible,
          );
  const start = budget.window?.start ?? 0;
  // 실제 적용 (`applied`) 으로 판정한다 — 극값 fallback 은 요청 `mode` 가 extrema 여도 집계다.
  const suffix =
    budget.applied === "aggregate"
      ? ` ${CHART_AGGREGATE_SUFFIX[budget.aggregate]}`
      : "";
  // 값 문자열 — 집계면 접미 (`합계`/`평균`…) 로 통계를 밝힌다 (tooltip · 값 라벨 · 합계; 눈금은
  //   숫자 그대로). 라벨 텍스트는 visible 격자를 읽는다 (창 offset · 집계 라벨 `첫 ~ 끝` · others).
  // domain 은 transformed 전체 — 창은 input 과 같아 `layout.ticks` 와 값이 같고, 집계/others/
  //   극값은 여기서 갈린다 (여백 폭은 input 눈금 기준 그대로 — 두 leg 같은 값).
  const ticks =
    transformed === input
      ? baseLayout.ticks
      : limitTicks(baseLayout.tickCount, baseLayout.tickLimit, (count) =>
          chartValueTicks(
            props,
            transformed,
            baseLayout.stackMode,
            valueIncludes(
              presentation,
              props,
              baseLayout.stackMode,
              transformed,
            ),
            count,
          ),
        );
  // 숫자 글자의 소수 자리는 **최종 눈금**의 자리다 — 원본 축의 자리로 적으면 집계 뒤 작은 값 (1 과 0.0001 을
  //   최솟값으로 묶은 축) 의 눈금 · 툴팁이 전부 「0」 이 된다 (Codex 판독 2026-12-01).
  const numberText =
    transformed === input
      ? baseLayout
      : chartNumberText(
          presentation.numberFormat,
          baseLayout.stackMode,
          ticks.ticks,
        );
  const formatValue = suffix
    ? (raw: number) => `${numberText.formatValue(raw)}${suffix}`
    : numberText.formatValue;
  // 값 축 글자 자리 — 왼쪽 여백은 input 눈금의 글자 폭으로 잡혔다. 최종 눈금의 글자가 더 넓으면 (집계로 값이
  //   작아져 소수 자리가 늘어난 축 — 글자가 상자 왼쪽 밖으로 나갔다, Codex 판독 2026-12-01) 그 폭으로 여백만 한 번
  //   더 푼다. 예산 (`decided` · transformed) 은 다시 정하지 않는다 — 순환 0: 세로 값 축의 여백은 가로라 눈금 수
  //   (세로 길이) 와 눈금 값이 그대로다. 가로 값 축은 글자가 아래라 해당 없음.
  const tickWidth = (
    text: ChartLayout["tickText"],
    list: readonly number[],
  ): number =>
    list.reduce(
      (w, t) => Math.max(w, approxTextWidth(text(t), baseLayout.fontSize)),
      0,
    );
  const finalTickWidth =
    transformed === input || baseLayout.horizontal
      ? 0
      : tickWidth(numberText.tickText, ticks.ticks);
  const geometry =
    finalTickWidth > tickWidth(baseLayout.tickText, baseLayout.ticks.ticks)
      ? resolveChartLayout(props, input, view.size, metrics, presentation, {
          ...legendOptions,
          windowTrack: baseLayout.windowTrack !== null,
          valueTickWidth: finalTickWidth,
        })
      : baseLayout;
  const labelText =
    props.labelKey === "category"
      ? (ci: number) => visible.categories[ci] ?? ""
      : (_ci: number, raw: number) => formatValue(raw);
  // 범주색 범례 (pie · radial 단일 시리즈 · bar 범주색) 는 transformed 범주 — others 가 포함되고
  //   묶인 원본은 빠진다. 상자는 input 으로 예약한 자리 안에서 필요한 만큼만 (plot 불변 — 순환 0).
  //   숨긴 범주 (ADR-327 Phase 2-d) 는 transformed 에 없으니 흐린 항목으로 뒤에 남긴다 — 다시 보이게 할 자리.
  const hiddenEntries = baseLayout.legendEntries.filter(
    (entry) => entry.hidden,
  );
  const byCategoryLegend =
    baseLayout.legendEntries.length > 0 &&
    baseLayout.legendEntries.length - hiddenEntries.length ===
      input.categories.length &&
    legendColorsByCategory(props, gridSeriesCount(input));
  const palette = Math.max(1, metrics.seriesCount);
  const inputCategories = new Set(input.categories);
  // 숨김 전 모델로 색을 가져온 입력 그대로 그리면 (변환 없음) 범례는 layout 의 숨김 전 순서 그대로 두고 보이는
  //   항목의 색만 그린 조각 색으로 (숨김 전 「기타」 묶음이 풀린 경우 — 숨김 전 전체 목록의 자리가 아니다).
  let shownAt = 0;
  const legendEntries: readonly LegendEntry[] =
    byCategoryLegend && transformed === input && preHide
      ? baseLayout.legendEntries.map((entry) =>
          entry.hidden
            ? entry
            : {
                ...entry,
                colorIndex: categoryColorIndex(shownAt++, palette, input),
              },
        )
      : byCategoryLegend && transformed !== input
        ? [
            ...withLegendValues(
              transformed.categories.map((label, ci) => ({
                label: label || "category",
                colorIndex: categoryColorIndex(ci, palette, transformed),
                // (「기타」 묶음 · 입력에 없는 범주 (집계 bucket) 는 identity 가 없다 — 토글 대상 아님, R4.)
                ...(ci !== transformed.othersIndex && inputCategories.has(label)
                  ? { id: chartCategoryIdentity(label) }
                  : {}),
              })),
              legendAmountsOf(props, transformed),
              props,
              chartValueFormatter(presentation.numberFormat),
              legendWhole(props, transformed),
            ),
            ...hiddenEntries,
          ]
        : baseLayout.legendEntries;
  const legendBox =
    legendEntries === baseLayout.legendEntries ||
    (byCategoryLegend && transformed === input && preHide)
      ? baseLayout.legendBox
      : shrinkLegendBox(
          baseLayout.legendBox,
          props.legendPosition,
          layerModel ? [...legendEntries, ...layerModel.legend] : legendEntries,
          baseLayout.legendFontSize,
        );
  const baseFinal: ChartLayout =
    start === 0 &&
    !suffix &&
    legendEntries === baseLayout.legendEntries &&
    transformed === input
      ? baseLayout
      : {
          ...geometry,
          formatValue,
          tickText: numberText.tickText,
          labelText,
          legendEntries,
          legendBox,
        };
  // ADR-328 — 레이어 범례 항목은 base 항목 뒤 (상자는 layout 이 둘을 합쳐 잡았다).
  const layout: ChartLayout =
    layerModel && layerModel.legend.length > 0
      ? {
          ...baseFinal,
          legendEntries: [...baseFinal.legendEntries, ...layerModel.legend],
        }
      : baseFinal;
  // ADR-216 — 시간 축: transformed 의 epoch 범위 (집계는 `t1` 까지) → domain · 눈금 · 라벨. 축 픽셀은
  //   최종 plot (트랙 예약 뒤) — 두 leg 가 같은 plot 을 보므로 같은 눈금 수에 이른다.
  const time =
    presentation.dimension.scale === "time"
      ? (resolveTimeAxisModel(
          transformed,
          geometry.horizontal ? geometry.plot.h : geometry.plot.w,
          baseLayout.fontSize,
          presentation,
        ) ?? undefined)
      : undefined;
  // ADR-217 — 산점도 linear x: transformed `positions` 의 [min, max] → niceTicks (값 축과 같은 규칙).
  const linear =
    presentation.dimension.scale === "linear" && transformed.positions
      ? linearAxisModel(
          transformed.positions,
          // 범주 축 길이 — 값 축과 같은 식 (reaviz `LinearXAxis` 75 · 가로면 세로 축 30).
          chartTickCount(
            geometry.horizontal ? geometry.plot.h : geometry.plot.w,
            !baseLayout.horizontal,
          ),
          referenceXValues(presentation),
          baseLayout.tickLimit,
        )
      : undefined;
  const parseFailed = input.parseFailures ?? 0;
  return {
    presentation,
    input,
    transformed,
    visible,
    layout,
    ticks,
    budget,
    sourceRowCount: rows.length,
    diagnostics: [
      ...presentation.diagnostics,
      ...(capped.diagnostic ? [capped.diagnostic] : []),
      ...(parseFailed > 0
        ? [
            {
              code: "dimension.parse.failed" as const,
              severity: "warning" as const,
              message: `${parseFailed} row${parseFailed === 1 ? "" : "s"} skipped — dimension value did not parse as a date`,
              value: String(parseFailed),
            },
          ]
        : []),
      ...budget.diagnostics,
    ],
    ...(time ? { time } : {}),
    ...(linear ? { linear } : {}),
  };
}
