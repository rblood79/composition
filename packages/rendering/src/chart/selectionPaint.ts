/**
 * ADR-327 Phase 2 — 선택 밖 neutral 칠 (breakdown §5 칠 규칙, 사용자 결정 3 = neutral).
 *
 * 칠은 표식이 아니라 격자 변환이다 — 모델 (layout · 예산) 뒤 격자에 「선택 밖 칸」 을 얹고 색 자리
 * (`markColorIndex` 의 시리즈 자리 인자) 가 읽는다. 기존 7 종류의 Recharts host 는 scene 표식을 그리지 않아, 두
 * consumer 가 이 한 함수를 부른다 (HC2). 축 · 눈금 · 표식 자리는 다시 풀지 않는다 (HC3).
 *
 * - 칸의 key 는 부분 key 와 같은 함수 · 같은 행 (`chartCellKeys` · `seriesCellRows`) — 고른 부분이 곧 칠한 칸이다.
 * - 고른 칸이 하나도 없는 시리즈는 `seriesIndex` 를 neutral 로 (선 · 면 · radar 의 선 · 채우기 — 규칙 1).
 * - key 가 없는 칸 (집계 bucket · 기타 · 표기가 섞인 시간 범주) 은 선택 밖이다 (규칙 2).
 * - 선택이 비어 있지 않으면 작성한 `highlight` 는 꺼진다 (규칙 3 — `withoutGridHighlight`).
 * - 선택이 비었거나 선택을 켜지 않았으면 같은 격자 객체 (HC1).
 */
import { CHART_OTHERS_COLOR_INDEX } from "./budget";
import { withoutGridHighlight } from "./highlightGrid";
import { chartCellKeys, chartSelecting } from "./selection";
import { seriesCellRows } from "./series";
import type { SeriesGrid } from "./series";
import type {
  ChartPaintRole,
  ChartProps,
  ChartRow,
  ChartScene,
  Mark,
  MarkSelection,
  PathFillGradient,
} from "./types";

/** 칠에 쓸 선택 — 선택을 켠 Chart 의 비어 있지 않은 key 집합만 (아니면 null — 칠하지 않는다). */
export function chartPaintSelection(
  props: Pick<ChartProps, "selectionMode" | "defaultSelectedKeys">,
  /** 실행 값 (DOM host). 없으면 기본값 (`defaultSelectedKeys` — Canvas). */
  selectedKeys?: readonly string[],
): ReadonlySet<string> | null {
  if (!chartSelecting(props)) return null;
  const keys = selectedKeys ?? props.defaultSelectedKeys;
  return keys && keys.length > 0 ? new Set(keys) : null;
}

export function applyChartSelection(
  grid: SeriesGrid,
  props: ChartProps,
  rows: readonly ChartRow[],
  selected: ReadonlySet<string> | null,
): SeriesGrid {
  if (!selected) return grid;
  const keyOf = chartCellKeys(props, rows);
  if (!keyOf) return grid;
  const base = withoutGridHighlight(grid);
  const unselected = base.series.map((series, si) => {
    const out = new Set<number>();
    for (const ci of series.values.keys()) {
      const key = keyOf(seriesCellRows(base, rows, props, ci, si), series.key);
      if (key === undefined || !selected.has(key)) out.add(ci);
    }
    return out;
  });
  return {
    ...base,
    unselected,
    series: base.series.map((series, si) =>
      unselected[si]!.size === series.values.size
        ? { ...series, seriesIndex: CHART_OTHERS_COLOR_INDEX }
        : series,
    ),
  };
}

// ── family scene 칠 (Phase 2-e) ──────────────────────────────────────────────────

/** 선택이 있을 때 family 를 그리는 props — 작성한 강조를 끈다 (칠 규칙 3). 강조가 없으면 같은 객체. */
export function withoutChartHighlight<P extends Pick<ChartProps, "highlight">>(
  props: P,
): P {
  if (props.highlight === undefined) return props;
  const { highlight: _highlight, ...rest } = props;
  return rest as P;
}

/** family builder 가 표식에 싣는 대상 id (선택을 켠 Chart 만 — HC1). */
export function markSelectTargets(
  props: Pick<ChartProps, "selectionMode">,
  ids: readonly string[],
): MarkSelection {
  return chartSelecting(props) ? { selectTargets: ids } : {};
}

/** family builder 가 표식에 싣는 부분 key (선택을 켠 Chart 만 — HC1). key 가 없는 칸은 뺀다. */
export function markSelectKeys(
  props: Pick<ChartProps, "selectionMode">,
  keys: readonly (string | undefined)[],
): MarkSelection {
  return chartSelecting(props)
    ? { selectKeys: keys.filter((k): k is string => k !== undefined) }
    : {};
}

/** 데이터 색인 칠 역할 — 선택 밖이면 neutral. 바탕 · 대비 글자 · halo 는 그대로. */
const DATA_PAINT: ReadonlySet<ChartPaintRole> = new Set([
  "accent",
  "positive",
  "negative",
  "step-0",
  "step-1",
  "step-2",
  "step-3",
  "step-4",
]);
const dataPaint = (role: ChartPaintRole | undefined) =>
  role !== undefined && DATA_PAINT.has(role);

function neutralGradient(
  gradient: PathFillGradient | undefined,
): PathFillGradient | undefined {
  if (!gradient) return gradient;
  return {
    ...gradient,
    stops: gradient.stops.map(({ paint, ...stop }) =>
      stop.series !== undefined || dataPaint(paint)
        ? { ...stop, series: CHART_OTHERS_COLOR_INDEX }
        : paint !== undefined
          ? { ...stop, paint }
          : stop,
    ),
  };
}

/** 표식 하나를 neutral 로 — 시리즈 칠은 others 자리 (−1), 데이터 역할 칠은 지운다 (같은 `{color.neutral-subdued}`). */
function neutralMark(mark: Mark): Mark {
  switch (mark.kind) {
    case "rect": {
      const { fillPaint, ...rest } = mark;
      return {
        ...rest,
        ...(fillPaint !== undefined && !dataPaint(fillPaint)
          ? { fillPaint }
          : {}),
        seriesIndex: CHART_OTHERS_COLOR_INDEX,
        ...(mark.fillGradient
          ? { fillGradient: neutralGradient(mark.fillGradient) }
          : {}),
        ...(mark.colorKey !== undefined
          ? { colorKey: CHART_OTHERS_COLOR_INDEX }
          : {}),
      };
    }
    case "path": {
      const { fillPaint, strokePaint, ...rest } = mark;
      const fill = mark.fillSeries !== undefined || dataPaint(fillPaint);
      const stroke = mark.strokeSeries !== undefined || dataPaint(strokePaint);
      return {
        ...rest,
        ...(fill
          ? { fillSeries: CHART_OTHERS_COLOR_INDEX }
          : fillPaint !== undefined
            ? { fillPaint }
            : {}),
        ...(stroke
          ? { strokeSeries: CHART_OTHERS_COLOR_INDEX }
          : strokePaint !== undefined
            ? { strokePaint }
            : {}),
        ...(mark.fillGradient
          ? { fillGradient: neutralGradient(mark.fillGradient) }
          : {}),
        ...(mark.strokeGradient
          ? { strokeGradient: neutralGradient(mark.strokeGradient) }
          : {}),
        ...(mark.colorKey !== undefined
          ? { colorKey: CHART_OTHERS_COLOR_INDEX }
          : {}),
      };
    }
    case "text": {
      // (시리즈 색 글자 — word cloud 의 낱말 — 는 그 family 가 강조 밖에 쓰는 neutral 글자 칠로.)
      if (mark.fillSeries === undefined && !dataPaint(mark.paint)) return mark;
      const { fillSeries: _fillSeries, ...rest } = mark;
      return {
        ...rest,
        paint: "neutral",
        ...(mark.colorKey !== undefined
          ? { colorKey: CHART_OTHERS_COLOR_INDEX }
          : {}),
      };
    }
    case "line":
      return dataPaint(mark.paint) ? { ...mark, paint: "neutral" } : mark;
  }
}

/**
 * family scene 의 선택 칠 — 선택 밖 표식을 neutral 로 (사용자 결정 3). 표식의 선택 단위는 `selectKeys` → `selectTargets` →
 * `brighten` (대상 id) 차례로 읽는다 — 대상 key 는 `withChartSelectKeys` 가 실은 것 (부분 key 와 같은 함수 · 같은 행). 단위가
 * 없는 표식 (축 · 글자 · 범례) 은 그대로. 선택이 없으면 같은 scene (HC1). layout 은 다시 풀지 않는다 (HC3).
 */
export function applySceneSelection(
  scene: ChartScene,
  selected: ReadonlySet<string> | null,
): ChartScene {
  if (!selected) return scene;
  const keyOf = new Map(
    (scene.targets ?? []).map((target) => [
      target.id,
      // (칸 하나에 든 표본 가운데 하나로 고른 것도 그 칸이다 — hexbin.)
      target.selectedBy?.find((key) => selected.has(key)) ?? target.selectKey,
    ]),
  );
  let changed = false;
  /** `own` = 표식에 단위가 없을 때의 대상 (`lift` — 그 대상의 표식이다). */
  const painted = (mark: Mark, own?: string): Mark => {
    const ids =
      mark.selectTargets ?? (mark.kind === "text" ? undefined : mark.brighten);
    const keys =
      mark.selectKeys ??
      (ids ?? (own === undefined ? undefined : [own]))?.map((id) =>
        keyOf.get(id),
      );
    if (!keys || (own !== undefined && keys.every((key) => key === undefined)))
      return mark;
    if (keys.some((key) => key !== undefined && selected.has(key))) return mark;
    changed = true;
    return neutralMark(mark);
  };
  const marks = scene.marks.map((mark) => painted(mark));
  // 가리킨 대상 위에 다시 그리는 표식 (`lift`) 도 선택 밖이면 neutral — 가리킬 때만 제 색이 되지 않는다.
  const targets = scene.targets?.map((target) =>
    target.lift
      ? { ...target, lift: target.lift.map((mark) => painted(mark, target.id)) }
      : target,
  );
  return changed ? { ...scene, marks, ...(targets ? { targets } : {}) } : scene;
}
