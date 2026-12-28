/**
 * ADR-328 Phase 2 (G2) — 직교 묶음 (bar · line · area · scatter base) 의 레이어 조립. core 의 연결점
 * (`layerModel.ts` — 모델 입력 · 범주 축 range · draw) 을 채운다. 이 파일은 category family chunk 에만 실린다 (HC4).
 *
 * 규칙 (breakdown §5 · §6):
 * - 범주 · 창 · 집계는 base 의 격자 하나다. 레이어 값은 그 격자의 범주에 든 원본 행 (`rowsAt`) 에서 읽는다 —
 *   한 범주의 여러 행은 합 (base 격자와 같다), 여러 범주를 묶은 칸 (집계 · 창 집계) 은 base 의 집계 방식
 *   (`budgetAggregate`), 「기타」 는 합.
 * - 값 축: `axis: "primary"` (기본) 레이어의 값은 base 값과 합쳐 첫째 눈금 (`include`), `secondary` 끼리는 둘째 눈금.
 *   막대 · 면 레이어가 있는 축은 0 을 포함한다. 둘째 축은 늘 0 을 포함한다.
 * - 범주 배치: 막대 레이어가 있으면 칸 배치 (선 · 면 · 점은 칸 가운데). 연속 축 (시간) 은 중심이 scale 의 위치 그대로고
 *   막대 폭 `w = W·k / (1 + k)`, `k = (1 − p)·g / D` (p 0.1 · g 최소 간격 · D domain 길이) 만큼 range 를 양끝에서 `w / 2` 줄인다.
 * - 표식은 base 와 같은 builder (`buildBarMarks` · `buildLineMarks` · `buildAreaMarks` · 점 path) 에 시리즈 하나짜리
 *   격자를 넘겨 만든다 — 모양 옵션은 Chart 의 값에 레이어가 적은 값을 덮은 것.
 * - 범주 레이어는 범주 대상 (띠) 의 줄, 점 레이어는 점마다 자기 대상 (`<id>:pt-<i>`).
 */
import { buildAxes } from "../../axes";
import { CHART_OTHERS_COLOR_INDEX, medianOfNumbers } from "../../budget";
import { curveCommands, toScreen } from "../../curves";
import { boundsOfPoints } from "../../geometry";
import { withChartPropMetrics } from "../../computeChartScene";
import { chartHiddenSet } from "../../hiddenSeries";
import type { CartesianLayerHook, ChartLayerModel } from "../../layerModel";
import {
  resolveChartLayers,
  layerColorTokens,
  type ResolvedChartLayer,
} from "../../layers";
import { chartNumberText, chartTickLimit, limitTicks } from "../../layout";
import type { LegendEntry } from "../../legend";
import { buildAreaMarks } from "../../marks/area";
import { bandFillLook, lineDash } from "../../marks/bandLook";
import { buildBarMarks, chartBarStyle } from "../../marks/bar";
import {
  buildSelectionDotMarks,
  chartDotPosition,
  chartDotRing,
  dotsAt,
  withDotHalo,
} from "../../marks/dots";
import { withChartEffects } from "../../marks/effects";
import { chartEdgeFade } from "../../marks/gradientStops";
import { withoutStroke } from "../../marks/seriesStyle";
import {
  bandCenter,
  buildLineMarks,
  seriesAxialPoints,
  splitRuns,
} from "../../marks/line";
import { layerColorSlots } from "../../colorSlots";
import {
  chartValueFormatter,
  resolveChartPresentation,
} from "../../presentation";
import { polarPoint } from "../../polar";
import { resolveChartRoleDefaults } from "../../roles";
import { chartCellKeys, chartRowKeys, chartSelecting } from "../../selection";
import {
  approxTextWidth,
  linearScale,
  niceTicks,
  r2,
  type BandScale,
  type TickResult,
} from "../../scales";
import { seriesCellRows } from "../../series";
import type { SeriesData, SeriesGrid } from "../../series";
import { buildBandTooltip, chartTooltipTargets } from "../../tooltip";
import type {
  AxisScene,
  ChartDiagnostic,
  ChartProps,
  ChartTarget,
  ChartTargetPart,
  Mark,
} from "../../types";
import { fieldKey, readLabel, readNumber } from "../fields";
import { readLayerKey } from "./layerItems";
import {
  RADIAL_POINT_RADIUS,
  radialAreaMarks,
  radialDomain,
  radialValueScale,
} from "./radialMarks";
import { deriveValues, thinEvenly } from "./layerValues";

/** 연속 축 위 막대 레이어의 틈 비율 (칸 배치의 기본 `paddingInner` 와 같다). */
const BAR_GAP = 0.1;

const isPoint = (layer: ResolvedChartLayer) =>
  layer.type === "scatter" || layer.type === "radialScatter";
/** 0 을 축에 넣는 표식 (바닥선에서 자란다) — 범위 띠 (`valueLow`) 는 아래 값에서 자라 0 을 넣지 않는다. */
const fromZero = (layer: ResolvedChartLayer) =>
  layer.type === "bar" ||
  (layer.type === "area" && layer.valueLow === undefined);
/** 범위 띠의 채우기 불투명도 (시리즈의 범위 띠 — `seriesExtras` — 와 같은 값). */
const RANGE_BAND_OPACITY = 0.18;

function reduce(values: readonly number[], aggregate: string): number {
  if (values.length === 0) return NaN;
  if (values.length === 1) return values[0]!;
  if (aggregate === "max") return Math.max(...values);
  if (aggregate === "min") return Math.min(...values);
  if (aggregate === "median") return medianOfNumbers(values);
  const sum = values.reduce((a, b) => a + b, 0);
  return aggregate === "mean" ? sum / values.length : sum;
}

/** 둘째 축의 끝을 정한 값으로 — 데이터 안쪽 끝은 무시한다. 끝과 반 칸보다 가까운 눈금은 뺀다. */
function withFixedEnds(
  nice: TickResult,
  lo: number | undefined,
  hi: number | undefined,
  values: readonly number[],
): TickResult {
  const own = values.filter((v) => v !== 0);
  const d0 =
    lo !== undefined && own.every((v) => v >= lo) ? lo : nice.domain[0];
  const d1 =
    hi !== undefined && own.every((v) => v <= hi) ? hi : nice.domain[1];
  if ((d0 === nice.domain[0] && d1 === nice.domain[1]) || d0 >= d1) return nice;
  const count = Math.max(2, nice.ticks.length);
  const step = (d1 - d0) / (count - 1);
  const again = niceTicks(d0, d1, count).ticks.filter(
    (t) => t > d0 + step / 2 && t < d1 - step / 2,
  );
  return { domain: [d0, d1], ticks: [d0, ...again, d1] };
}

export const cartesianLayers: CartesianLayerHook = (
  props,
  allRows,
  metrics,
  hiddenSeries,
  ahead,
) => {
  // 레이어는 모델이 읽는 행만 본다 (`capRows` — 행 상한 밖의 행은 그리지 않는다): 레이어 판정 (값 열이 있는가) ·
  //   값 · key 가 모두 그 범위다. 극좌표 묶음 (`radialLayers` — `ctx.rows`) · 항목 (`cappedLayerItems`) 과 같은 범위.
  //   종료 리뷰 5 (2026-12-03): 직교만 전체 행으로 판정해 상한 밖 행에만 있는 열의 레이어를 그리고 항목은 비었다.
  const rows =
    allRows.length > metrics.rowCap
      ? allRows.slice(0, metrics.rowCap)
      : allRows;
  const resolved = resolveChartLayers(props, rows);
  const hidden = chartHiddenSet(props, hiddenSeries);
  const shown = resolved.layers.filter((l) => !hidden?.has(l.identity));
  const palette = Math.max(1, metrics.seriesCount);
  const dimension = fieldKey(props.dimension) ?? "";
  const numberFormat = resolveChartPresentation(
    props,
    metrics.seriesCount,
  ).numberFormat;
  // (레이어의 형식 — 통화 · 퍼센트 단위는 차트의 것. 차트가 정하지 않았으면 USD · 값 그대로의 퍼센트.)
  const formatOf = (
    layer: ResolvedChartLayer | undefined,
  ): typeof numberFormat =>
    layer?.layer.format
      ? {
          ...numberFormat,
          fieldFormat: undefined,
          format: layer.layer.format,
          currency: numberFormat.currency ?? "USD",
          percentUnit: numberFormat.percentUnit ?? "percentagePoints",
        }
      : numberFormat;
  const sayOf = (
    layer: ResolvedChartLayer | undefined,
    own: (value: number) => string,
  ) => (layer?.layer.format ? chartValueFormatter(formatOf(layer)) : own);
  const colors = new Map<string, number>();
  // ADR-327 선택 — 레이어 표식의 key (breakdown §6.2). 선택을 켠 Chart 만.
  const selecting = chartSelecting(props);
  const rowKeys = selecting ? chartRowKeys(props, rows) : [];
  /** 연속 축 위 막대 레이어의 폭 (`range` 가 정한다 — 등간격 칸이면 0). */
  let barWidth = 0;
  /**
   * 100 % 누적 base (`stackType: expand` — 막대 · 면, 시리즈 둘 이상) 의 첫째 값 축은 비중 (0 ~ 100) 이다. 원래 값인
   * 레이어는 그 축에 놓을 수 없어 모두 둘째 값 축에 그린다 (판독 M2 2026-12-03 — 축이 0 ~ 300 으로 늘거나 선이
   * 「80 %」 자리에 놓였다). `model` 이 시리즈 수를 받아 정한다.
   */
  let expand = false;
  const isSecondary = (layer: ResolvedChartLayer) =>
    expand || layer.layer.axis === "secondary";

  /**
   * 그 범주의 행 — 레이어는 색 필드로 나누지 않는 표식이라 base 시리즈를 숨겨도 그 범주의 모든 행에서 값을 읽는다
   * (판독 M1 2026-12-03 — 숨기면 레이어 값이 줄었다). 격자의 `rowsAt` 은 숨긴 시리즈의 행을 뺀 것이라 (base 대상 ·
   * `!item` 이 읽는다 — 그대로 둔다) 그 행들의 범주 값으로 원천 행을 다시 모은다. 숨김이 없으면 격자 그대로.
   */
  let byLabel: Map<string, number[]> | undefined;
  const widened = new WeakMap<SeriesGrid, (readonly number[])[]>();
  const layerRows = (grid: SeriesGrid, ci: number): readonly number[] => {
    const at = grid.rowsAt?.[ci] ?? [];
    if (!hidden || props.dataMode === "columns") return at;
    if (!byLabel) {
      byLabel = new Map();
      // (`rows` 는 모델이 읽는 행 — 위. 종료 리뷰 2026-12-03: 전체를 모아 숨기면 상한 밖 행의 값이 더해졌다.)
      for (let i = 0; i < rows.length; i += 1) {
        const label = readLabel(rows[i]!, dimension);
        const list = byLabel.get(label);
        if (list) list.push(i);
        else byLabel.set(label, [i]);
      }
    }
    let all = widened.get(grid);
    if (!all) widened.set(grid, (all = []));
    const cached = all[ci];
    if (cached) return cached;
    // 칸의 범주 값마다 한 번 — 행마다 그 범주의 목록을 이어 붙이면 행 수의 제곱이다 (한 범주 1 만 행에서
    //   배열 길이 한도를 넘어 scene 이 던졌다 — 종료 리뷰 재현 테스트 2026-12-03).
    const labels = new Set<string>();
    for (const i of at) if (rows[i]) labels.add(readLabel(rows[i]!, dimension));
    const out: number[] = [];
    for (const label of labels)
      for (const i of byLabel.get(label) ?? []) out.push(i);
    return (all[ci] = out.sort((x, y) => x - y));
  };

  // 격자 × 레이어 → 범주마다 값. 같은 격자를 layout · 모델 · scene 이 차례로 묻는다.
  const cache = new WeakMap<SeriesGrid, Map<string, number[]>>();
  const categoryValues = (
    grid: SeriesGrid,
    layer: ResolvedChartLayer,
    aggregate: string,
    /** 읽을 열 — 값 (계산 선이면 계산한 값) 또는 범위 띠의 아래 값. */
    field: string = layer.value,
  ): number[] => {
    let byLayer = cache.get(grid);
    if (!byLayer) cache.set(grid, (byLayer = new Map()));
    const key = `${layer.id}\u0000${aggregate}\u0000${field}`;
    const hit = byLayer.get(key);
    if (hit) return hit;
    const read = grid.categories.map((_, ci) => {
      const sums = new Map<string, number>();
      for (const i of layerRows(grid, ci)) {
        const row = rows[i];
        const v = row ? readNumber(row, field) : NaN;
        if (!Number.isFinite(v)) continue;
        const label = readLabel(row!, dimension);
        sums.set(label, (sums.get(label) ?? 0) + v);
      }
      return reduce(
        [...sums.values()],
        ci === grid.othersIndex ? "sum" : aggregate,
      );
    });
    // 계산 선 — 기타 묶음은 계산에 넣지 않고 값도 없다 (범주가 아니다 — 판독 L1: 추세가 그 칸에 값을 냈다). 앞으로
    //   이으려고 붙인 빈 칸 (`projection` — 원본 행이 없다) 도 같다: 표 · 가리킬 대상에 없는 날짜가 생기지 않게.
    const outside = (ci: number) =>
      ci === grid.othersIndex || ahead?.has(grid.categories[ci]!) === true;
    const values =
      layer.derive && field === layer.value
        ? deriveValues(
            read.map((v, ci) => (outside(ci) ? NaN : v)),
            layer.derive,
            grid.positions,
          ).map((v, ci) => (outside(ci) ? NaN : v))
        : read;
    byLayer.set(key, values);
    return values;
  };
  const pointsOf = (grid: SeriesGrid, layer: ResolvedChartLayer) => {
    const points: { row: number; ci: number; value: number }[] = [];
    grid.categories.forEach((_, ci) => {
      for (const i of layerRows(grid, ci)) {
        const row = rows[i];
        const value = row ? readNumber(row, layer.value) : NaN;
        if (Number.isFinite(value)) points.push({ row: i, ci, value });
      }
    });
    // (행 순서 — 솎기 · 대상 id 의 기준.)
    return points.sort((a, b) => a.row - b.row);
  };
  /**
   * 쌓는 막대 레이어 (`stack`) 의 바닥 — base 막대 (시리즈 하나 또는 누적) 와 앞의 쌓는 레이어의 합. 쌓을 수 없으면
   * undefined (나란히 막대 · 다른 종류 · 둘째 축). 음수가 섞인 칸도 양수끼리만 잇는다 (ADR-352 Phase 7-B).
   */
  const stackBase = (
    grid: SeriesGrid,
    layer: ResolvedChartLayer,
    aggregate: string,
  ): number[] | undefined => {
    if (
      layer.type !== "bar" ||
      layer.layer.stack !== true ||
      isSecondary(layer) ||
      props.chartType !== "bar" ||
      (grid.series.length > 1 && props.stackType !== "stacked")
    )
      return undefined;
    const before = shown
      .slice(0, shown.indexOf(layer))
      .filter((own) => stackBase(grid, own, aggregate));
    return grid.categories.map((_, ci) =>
      [
        ...grid.series.map((series) => series.values.get(ci) ?? 0),
        ...before.map((own) => categoryValues(grid, own, aggregate)[ci]!),
      ].reduce((sum, v) => sum + (v > 0 ? v : 0), 0),
    );
  };
  /** 그 축 (첫째 · 둘째) 의 레이어 값 전부. */
  const axisValues = (
    grid: SeriesGrid,
    aggregate: string,
    secondary: boolean,
  ): number[] => {
    const out: number[] = [];
    for (const layer of shown) {
      // (반지름 띠 레이어 — radar base — 는 자기 값 범위를 쓴다.)
      if (isSecondary(layer) !== secondary || layer.radius) continue;
      const values = isPoint(layer)
        ? pointsOf(grid, layer).map((p) => p.value)
        : ((own, floor) => own.map((v, ci) => v + (floor?.[ci] ?? 0)))(
            categoryValues(grid, layer, aggregate),
            stackBase(grid, layer, aggregate),
          ).filter(Number.isFinite);
      if (values.length === 0) continue;
      out.push(Math.min(...values), Math.max(...values));
      if (layer.valueLow !== undefined) {
        const low = categoryValues(
          grid,
          layer,
          aggregate,
          layer.valueLow,
        ).filter(Number.isFinite);
        if (low.length > 0) out.push(Math.min(...low), Math.max(...low));
      }
      if (fromZero(layer)) out.push(0);
    }
    return out;
  };
  const secondTicks = (
    grid: SeriesGrid,
    aggregate: string,
    tickCount: number,
  ): TickResult => {
    const values = axisValues(grid, aggregate, true);
    const min = Math.min(0, ...values);
    const max = Math.max(0, ...values);
    // 값 눈금 상한 (`tickDensity`) 은 첫째 축과 같이 지킨다.
    return limitTicks(tickCount, chartTickLimit(props, metrics), (count) =>
      // (끝을 정했으면 첫째 축과 같은 규칙 — 데이터를 자르는 끝은 읽지 않는다.)
      withFixedEnds(
        niceTicks(min, max === min ? min + 1 : max, count),
        props.secondaryMin,
        props.secondaryMax,
        values,
      ),
    );
  };
  const secondText = (ticks: TickResult) =>
    chartNumberText(
      // (둘째 축은 첫 레이어의 형식 — 숨겨도 눈금 글자가 바뀌지 않는다.)
      formatOf(resolved.layers.find(isSecondary)),
      "none",
      ticks.ticks,
    ).tickText;
  // (숨긴 레이어의 둘째 축도 자리를 지킨다 — 숨겨도 그림 영역이 움직이지 않게, 판독 L3.)
  const hasSecond = () => resolved.layers.some(isSecondary);

  /** 점 표식의 몫 — 범주 표식 (base 시리즈 + 범주 레이어) 몫을 뺀 나머지를 점 표식 수로 나눈다 (breakdown §6). */
  const pointShare = (grid: SeriesGrid): number => {
    const n = grid.categories.length;
    const categoryLayers = shown.filter((l) => !isPoint(l)).length;
    const pointMarks =
      shown.length - categoryLayers + (props.chartType === "scatter" ? 1 : 0);
    const basePoints =
      props.chartType === "scatter" ? 0 : grid.series.length * n;
    return Math.max(
      1,
      Math.floor(
        Math.max(0, metrics.pointBudget - basePoints - categoryLayers * n) /
          Math.max(1, pointMarks),
      ),
    );
  };
  /** 점 레이어가 그릴 점 (몫만큼 솎은 것) · 점마다 선택 key · 선택 밖 자리. */
  const pointsToDraw = (
    grid: SeriesGrid,
    layer: ResolvedChartLayer,
    share: number,
    selected: ReadonlySet<string> | null,
    diagnostics: ChartDiagnostic[],
  ) => {
    const all = pointsOf(grid, layer);
    const points = thinEvenly(all, share);
    if (points.length < all.length)
      diagnostics.push({
        code: "budget.pointsThinned",
        severity: "warning",
        message: `layer "${layer.id}" draws ${points.length} of ${all.length} points`,
        value: `${points.length}/${all.length}`,
      });
    // (표식 key 는 이 점 하나, 원본 행 key 는 그 행에서 그린 점 전부 — breakdown §6.2.)
    const keys = points.map((p) => {
      const rowKey = rowKeys[p.row];
      return rowKey === undefined
        ? undefined
        : JSON.stringify([rowKey, ["layer", layer.id]]);
    });
    const out = selected
      ? new Set(
          points.flatMap((p, i) =>
            keys[i] !== undefined &&
            (selected.has(keys[i]!) || selected.has(rowKeys[p.row]!))
              ? []
              : [i],
          ),
        )
      : undefined;
    return { points, keys, out };
  };
  /** 점 레이어의 대상 하나 (`<id>:pt-<i>`). */
  const pointTarget = (
    layer: ResolvedChartLayer,
    i: number,
    p: { row: number; ci: number },
    at: { x: number; y: number },
    dotR: number,
    z: number,
    key: string | undefined,
    title: string,
    text: string,
  ): ChartTarget => ({
    id: `${layer.id}:pt-${i}`,
    layer: layer.id,
    x: r2(at.x),
    y: r2(at.y),
    dotR,
    z,
    rows: [p.row],
    ...(key !== undefined
      ? { selectKey: key, selectedBy: [rowKeys[p.row]!] }
      : {}),
    title,
    entries: [{ label: layer.name, text, series: colors.get(layer.id) ?? 0 }],
  });
  /**
   * 범주 레이어의 key — 그 칸의 행이 한 범주일 때만 (묶은 칸 · 기타는 key 가 없다 — ADR-327 칠 규칙 2). 계산 선은 행의
   * 값이 아니라 선택 대상이 아니다 — key 가 없고 선택이 색을 바꾸지 않는다.
   */
  const categoryKeyOf =
    (grid: SeriesGrid, layer: ResolvedChartLayer) =>
    (ci: number): string | undefined => {
      if (!selecting || layer.derive !== undefined || ci === grid.othersIndex)
        return undefined;
      const labels = new Set<string>();
      for (const i of grid.rowsAt?.[ci] ?? [])
        if (rows[i]) labels.add(readLabel(rows[i]!, dimension));
      return labels.size === 1
        ? JSON.stringify([[...labels][0], ["layer", layer.id]])
        : undefined;
    };
  /** 범주 대상에 레이어의 선택 부분을 얹고, 그 범주의 점 레이어 대상을 뒤에 잇는다 (방향키 순서 — breakdown §6.1). */
  const joinTargets = (
    given: readonly ChartTarget[],
    layerParts: ReadonlyMap<number, ChartTargetPart[]>,
    pointTargets: readonly { ci: number; target: ChartTarget }[],
  ): ChartTarget[] => {
    let targets = [...given];
    // (base 부분은 `withChartSelectKeys` 가 앞에 둔다.)
    if (layerParts.size > 0)
      targets = targets.map((t) => {
        const found = /(?:^|:)band-(\d+)$/.exec(t.id);
        const own = found ? layerParts.get(Number(found[1])) : undefined;
        return own ? { ...t, parts: [...(t.parts ?? []), ...own] } : t;
      });
    if (pointTargets.length === 0) return targets;
    // 범주 대상이 없으면 뒤에 차례로.
    const rest = new Set(pointTargets);
    targets = targets.flatMap((t) => {
      const found = /(?:^|:)band-(\d+)$/.exec(t.id);
      if (!found) return [t];
      const own = pointTargets.filter((p) => p.ci === Number(found[1]));
      own.forEach((p) => rest.delete(p));
      return [t, ...own.map((p) => p.target)];
    });
    return [...targets, ...[...rest].map((p) => p.target)];
  };

  return {
    diagnostics: resolved.diagnostics,
    model(colorsUsed, baseColors): ChartLayerModel {
      expand =
        props.stackType === "expand" &&
        (props.chartType === "bar" || props.chartType === "area") &&
        colorsUsed > 1;
      const slots = layerColorSlots(
        layerColorTokens(resolved.layers, palette),
        colorsUsed,
        baseColors,
        palette,
      );
      const legend: LegendEntry[] = resolved.layers.map((layer, at) => {
        const colorIndex = slots[at]!;
        colors.set(layer.id, colorIndex);
        return {
          label: layer.name,
          colorIndex,
          id: layer.identity,
          ...(hidden?.has(layer.identity) ? { hidden: true } : {}),
        };
      });
      return {
        legend,
        // (숨긴 막대 레이어도 칸 배치를 지킨다 — 숨겨도 표식이 움직이지 않게.)
        band: resolved.layers.some((l) => l.type === "bar"),
        hasValues: shown.some((layer) =>
          rows.some((row) => Number.isFinite(readNumber(row, layer.value))),
        ),
        include: (grid, aggregate) => axisValues(grid, aggregate, false),
        ...(hasSecond()
          ? {
              second: (grid, aggregate, tickCount) => {
                const ticks = secondTicks(grid, aggregate, tickCount);
                const text = secondText(ticks);
                return ticks.ticks.reduce(
                  (w, t) =>
                    Math.max(w, approxTextWidth(text(t), metrics.fontSize)),
                  0,
                );
              },
            }
          : {}),
      };
    },
    range(model, range) {
      barWidth = 0;
      const positions = model.transformed.positions;
      if (
        !model.time ||
        !positions ||
        !resolved.layers.some((l) => l.type === "bar")
      )
        return range;
      const [d0, d1] = model.time.domain;
      const span = d1 - d0;
      const length = Math.abs(range[1] - range[0]);
      if (!(span > 0) || !(length > 0)) return range;
      // 서로 다른 시각 사이의 최소 간격 (전체 격자 — 창을 옮겨도 폭이 그대로다). 시각이 하나면 domain 전체.
      const sorted = [...new Set(positions)].sort((a, b) => a - b);
      let gap = span;
      for (let i = 1; i < sorted.length; i++)
        gap = Math.min(gap, sorted[i]! - sorted[i - 1]!);
      const k = ((1 - BAR_GAP) * gap) / span;
      barWidth = (length * k) / (1 + k);
      const inset = (barWidth / 2) * Math.sign(range[1] - range[0]);
      return [range[0] + inset, range[1] - inset];
    },
    selection(selected, grid) {
      if (props.chartType !== "scatter") return selected;
      // base 점: `[표식 key, ["base"]]` 는 그 점, 원본 행 key 는 그 행의 점 전부 (columns 형태는 값 열마다).
      const out = new Set(selected);
      for (const key of selected) {
        const read = readLayerKey(key);
        if (read && "base" in read) out.add(read.base);
        else if (!read)
          for (const series of grid.series)
            out.add(JSON.stringify([key, series.key]));
      }
      return out;
    },
    draw({ model, grid, band, value, plot, labelBox, axes, selected }) {
      const { layout } = model;
      const { orientation } = axes;
      const aggregate = model.presentation.budget.aggregate;
      const diagnostics: ChartDiagnostic[] = [];
      const front: Mark[] = [];
      const under: Mark[] = [];
      // 선 · 면 레이어의 끝 흐림 (ADR-352) — 끝 흐림을 읽는 base (line · area) 에서만, base 와 같은 stop.
      const fadeOf = (own: ChartProps["edgeFade"]) =>
        own !== undefined ||
        props.chartType === "line" ||
        props.chartType === "area"
          ? chartEdgeFade({
              edgeFade: own ?? props.edgeFade,
              plot,
              orientation,
              points: grid.categories.length,
              span: metrics.edgeFade,
              minZone: metrics.minPointGap,
            })
          : undefined;
      const lineSeries: SeriesData[] = [];
      const pointTargets: { ci: number; target: ChartTarget }[] = [];
      /** 범주 대상에 얹을 선택 부분 (범주 레이어 — 범주마다 하나). */
      const layerParts = new Map<number, ChartTargetPart[]>();
      // 둘째 눈금 — 전체 격자 (transformed) 에서: 창을 옮겨도 축이 흔들리지 않는다 (첫째 눈금과 같은 자리).
      const second = hasSecond()
        ? secondTicks(model.transformed, aggregate, layout.tickCount)
        : null;
      const secondScale = second
        ? linearScale(second.domain, value.range)
        : null;
      // 막대의 칸 — 등간격이면 base 의 칸, 연속 축이면 중심 ± 반 폭.
      const width = barWidth > 0 ? barWidth : band.step * (1 - BAR_GAP);
      const barBand: BandScale =
        band.bandwidth > 0
          ? band
          : {
              at: (i) => r2(band.at(i) - width / 2),
              bandwidth: r2(width),
              step: band.step,
              count: band.count,
            };
      const n = grid.categories.length;
      const share = pointShare(grid);
      // (그리기 순서 — base 표식 (범주 · 산점도의 점) 뒤.)
      let z = n * Math.max(1, grid.series.length);
      for (const layer of shown) {
        const color = colors.get(layer.id) ?? 0;
        const marks = layer.layer.behind === true ? under : front;
        const edgeFade = fadeOf(layer.options.edgeFade);
        const options: ChartProps = {
          ...props,
          // (base 의 모양 설정은 레이어가 물려받지 않는다 — 적은 것만.)
          fillPattern: layer.layer.pattern ?? props.fillPattern,
          ...layer.options,
        };
        const scale = isSecondary(layer) && secondScale ? secondScale : value;
        if (isPoint(layer)) {
          const { points, keys, out } = pointsToDraw(
            grid,
            layer,
            share,
            selected,
            diagnostics,
          );
          const dotMetrics = withChartPropMetrics(metrics, {
            ...options,
            chartType: "scatter",
          });
          const radius = dotMetrics.pointRadius;
          const at = points.map((p) =>
            toScreen(orientation, {
              along: band.at(p.ci) + band.bandwidth / 2,
              across: scale(p.value),
            }),
          );
          for (const dot of buildSelectionDotMarks(
            at,
            points.map((_, i) => i),
            color,
            out,
            radius,
            1,
            // (산점도 점은 고리와 한 쌍이다 — base 의 scatter 와 같은 모양, ADR-352 Phase 1.)
            chartDotRing(dotMetrics),
          ))
            marks.push(options.glow === true ? { ...dot, glow: true } : dot);
          points.forEach((p, i) =>
            pointTargets.push({
              ci: p.ci,
              target: pointTarget(
                layer,
                i,
                p,
                at[i]!,
                radius,
                z++,
                keys[i],
                grid.categories[p.ci] ?? "",
                sayOf(layer, layout.formatValue)(p.value),
              ),
            }),
          );
          continue;
        }
        const values = new Map<number, number>();
        const computed = layer.derive !== undefined;
        // 계산 선은 전체 격자에서 계산하고 창은 그 구간을 보인다 — 값 눈금 (전체 격자) 과 같은 값이고, 창을 옮겨도
        //   선이 그대로다 (판독 M2 2026-12-03: 창 안에서 다시 계산한 추세가 눈금 범위를 넘었다).
        //   창이 들어가는 수보다 넓어 다시 줄인 격자 (극값 · 집계) 는 칸이 범주 하나가 아니다 — 보이는 격자에서 계산한다
        //   (수리 검증 N1: 전체 격자의 값을 잘라 칸 k 에 범주 k 의 값을 그렸다).
        const windowStart = model.budget.window?.start;
        (computed &&
        windowStart !== undefined &&
        model.budget.windowReduced === null &&
        model.transformed !== grid
          ? categoryValues(model.transformed, layer, aggregate).slice(
              windowStart,
              windowStart + n,
            )
          : categoryValues(grid, layer, aggregate)
        ).forEach((v, ci) => {
          if (Number.isFinite(v)) values.set(ci, v);
        });
        const keyOf = categoryKeyOf(grid, layer);
        const out =
          selected && !computed
            ? new Set(
                [...values.keys()].filter((ci) => {
                  const key = keyOf(ci);
                  return key === undefined || !selected.has(key);
                }),
              )
            : undefined;
        const paint =
          out && out.size === values.size ? CHART_OTHERS_COLOR_INDEX : color;
        const series: SeriesData = {
          key: layer.value,
          id: layer.identity,
          label: layer.name,
          seriesIndex: paint,
          values,
        };
        const order = z++;
        const at = lineSeries.push(series) - 1;
        // 범위 띠의 아래 값 — 툴팁에 한 줄 더 (아래 필드 이름).
        const low = new Map<number, number>();
        if (layer.valueLow !== undefined) {
          categoryValues(grid, layer, aggregate, layer.valueLow).forEach(
            (v, ci) => {
              if (Number.isFinite(v)) low.set(ci, v);
            },
          );
          lineSeries.push({
            key: layer.valueLow,
            id: `${layer.identity}:low`,
            seriesIndex: paint,
            values: low,
          });
        }
        if (values.size === 0) continue;
        const one: SeriesGrid = {
          categories: grid.categories,
          series: [series],
          hasValues: true,
          ...(grid.positions ? { positions: grid.positions } : {}),
          ...(out ? { unselected: [out] } : {}),
        };
        if (selecting)
          for (const [ci, v] of values) {
            const key = keyOf(ci);
            if (key === undefined) continue;
            const across = scale(v);
            const shape =
              layer.type === "bar"
                ? (() => {
                    const zero = scale(0);
                    const a = toScreen(orientation, {
                      along: barBand.at(ci),
                      across: Math.min(zero, across),
                    });
                    const b = toScreen(orientation, {
                      along: barBand.at(ci) + barBand.bandwidth,
                      across: Math.max(zero, across),
                    });
                    return {
                      rect: {
                        x: r2(Math.min(a.x, b.x)),
                        y: r2(Math.min(a.y, b.y)),
                        w: r2(Math.abs(b.x - a.x)),
                        h: r2(Math.abs(b.y - a.y)),
                      },
                    };
                  })()
                : (() => {
                    const p = toScreen(orientation, {
                      along: band.at(ci) + band.bandwidth / 2,
                      across,
                    });
                    return { x: r2(p.x), y: r2(p.y), r: metrics.pointRadius };
                  })();
            layerParts.set(ci, [
              ...(layerParts.get(ci) ?? []),
              {
                selectKey: key,
                series:
                  (props.chartType === "scatter" ? 0 : grid.series.length) + at,
                z: order,
                ...shape,
              },
            ]);
          }
        const shared = {
          grid: one,
          value: scale,
          plot,
          orientation,
          showValueLabels: false,
          labelText: layout.labelText,
          labelBox,
          fontSize: layout.fontSize,
        };
        const strokeWidth = withChartPropMetrics(metrics, options).lineWidth;
        const lineOptions = {
          strokeWidth,
          // (추세는 늘 직선이다 — 곡선 옵션을 읽지 않는다.)
          curve: layer.derive?.kind === "trend" ? "linear" : options.curve,
          connectNulls: options.connectNulls === true,
          showZeroStroke: options.showZeroStroke !== false,
          lineGradient: options.lineGradient === true,
        };
        const floor = stackBase(grid, layer, aggregate);
        if (layer.type === "bar") {
          const bar = buildBarMarks({
            ...shared,
            ...(floor
              ? {
                  grid: {
                    ...one,
                    series: [
                      {
                        ...series,
                        id: "",
                        values: new Map(
                          [...values.keys()].map((ci) => [ci, floor[ci]!]),
                        ),
                      },
                      series,
                    ],
                    ...(out ? { unselected: [out, out] } : {}),
                  },
                }
              : {}),
            band: barBand,
            stackMode: floor ? "stacked" : "none",
            colorBy: "series",
            seriesCount: metrics.seriesCount,
            style: chartBarStyle({ ...options, stackType: "dodged" }, metrics),
          });
          // (쌓은 막대는 바닥 칸 없이 자기 칸만 그린다.)
          marks.push(
            ...withChartEffects(
              floor
                ? bar.marks.filter((_, i) => bar.cells[i]!.si === 1)
                : bar.marks,
              options,
            ),
            ...(floor ? [] : bar.ranges),
          );
        } else if (layer.type === "area" && layer.valueLow !== undefined) {
          // 범위 띠 — 아래 값 → 위 값 사이만 채운다 (선 없음). 둘 중 하나라도 빈 범주에서 끊는다.
          const points = [...values.keys()]
            .filter((ci) => low.has(ci))
            .sort((a, b) => a - b)
            .map((ci) => {
              const along = bandCenter(band, ci);
              const [a, b] = [low.get(ci)!, values.get(ci)!];
              return {
                categoryIndex: ci,
                lo: { along, across: scale(Math.min(a, b)) },
                hi: { along, across: scale(Math.max(a, b)) },
              };
            });
          const runs = (
            options.connectNulls === true ? [points] : splitRuns(points)
          ).filter((run) => run.length > 1);
          const lines = (
            type: ChartProps["bandUpperLine"],
            end: "hi" | "lo",
          ) => {
            if (!type || type === "none" || runs.length === 0) return;
            marks.push({
              kind: "path",
              d: runs
                .map((run) =>
                  curveCommands(
                    run.map((p) => p[end]),
                    lineOptions.curve,
                    orientation,
                    true,
                  ),
                )
                .join(" "),
              bbox: { ...plot },
              strokeSeries: paint,
              strokeWidth: 1,
              ...lineDash(type),
              ...(edgeFade ? { fade: edgeFade } : {}),
            });
          };
          const across = runs.flatMap((run) =>
            run.flatMap((p) => [p.lo.across, p.hi.across]),
          );
          const [near, far] = [Math.min(...across), Math.max(...across)];
          if (runs.length > 0)
            marks.push(
              ...withChartEffects(
                [
                  {
                    kind: "path",
                    d: runs
                      .map(
                        (run) =>
                          `${curveCommands(
                            run.map((p) => p.hi),
                            lineOptions.curve,
                            orientation,
                            true,
                          )}${curveCommands(
                            run.map((p) => p.lo).reverse(),
                            lineOptions.curve,
                            orientation,
                            false,
                          )} Z`,
                      )
                      .join(" "),
                    bbox: boundsOfPoints(
                      runs.flatMap((run) =>
                        run.flatMap((p) => [
                          toScreen(orientation, p.hi),
                          toScreen(orientation, p.lo),
                        ]),
                      ),
                    ),
                    fillSeries: paint,
                    fillOpacity: RANGE_BAND_OPACITY,
                    ...(layer.options.bandFill
                      ? orientation === "horizontal"
                        ? bandFillLook(options.bandFill, near, far, true, plot)
                        : bandFillLook(options.bandFill, far, near, false, plot)
                      : {}),
                    ...(edgeFade ? { fade: edgeFade } : {}),
                  },
                ],
                options,
              ),
            );
          lines(layer.options.bandUpperLine, "hi");
          lines(layer.options.bandLowerLine, "lo");
        } else if (layer.type === "area") {
          const area = buildAreaMarks({
            ...shared,
            ...lineOptions,
            band,
            stackMode: "none",
            fill: metrics.areaFill,
            uniformFill: options.shapeGradient === false,
            fade: edgeFade,
          });
          marks.push(
            ...withChartEffects(
              layer.options.showLine === false
                ? area.marks.map(withoutStroke)
                : area.marks,
              options,
            ),
          );
        } else {
          const line = buildLineMarks({
            ...shared,
            ...lineOptions,
            band,
            fade: edgeFade,
          });
          marks.push(
            ...withChartEffects(
              line.marks.map((mark) => ({
                ...mark,
                ...lineDash(layer.layer.lineType),
              })),
              options,
            ),
          );
        }
        if (layer.type !== "bar" && options.showDots) {
          const points = seriesAxialPoints(one, 0, band, scale);
          // (점 자리는 레이어의 종류로 읽는다 — `options.chartType` 은 base 의 것이다.)
          const shownAt = dotsAt(
            points.map((_, i) => i),
            chartDotPosition({ ...options, chartType: layer.type }),
          );
          const ring = chartDotRing(metrics);
          for (const dot of buildSelectionDotMarks(
            shownAt.map((i) => toScreen(orientation, points[i]!)),
            shownAt.map((i) => points[i]!.categoryIndex),
            paint,
            out,
            metrics.pointRadius,
            undefined,
            ring,
          ))
            marks.push(ring ? dot : withDotHalo(dot));
        }
      }
      // 둘째 값 축 — 값 축 반대 변 (center 면 끝 변) 에 자기 눈금, 격자선 없음.
      const layerAxes: AxisScene[] = [];
      if (second && secondScale && layout.secondAxis) {
        const position =
          orientation === "horizontal" ? "xPosition" : "yPosition";
        const axis = buildAxes({
          ...axes,
          value: secondScale,
          ticks: second,
          tickText: secondText(second),
          gridLine: "none",
          options: {
            ...axes.options,
            gridStripes: false,
            secondary: { x: false, y: false },
            [position]: axes.options[position] === "end" ? "start" : "end",
          },
        })[1]!;
        layerAxes.push({ ...axis, grid: [], secondary: true });
      }
      const tipGrid: SeriesGrid =
        lineSeries.length > 0
          ? { ...grid, series: [...grid.series, ...lineSeries] }
          : grid;
      return {
        marks: front,
        ...(under.length > 0 ? { under } : {}),
        axes: layerAxes,
        tipGrid,
        diagnostics,
        hover(base) {
          let targets = [...(base.targets ?? [])];
          // 레이어 조합의 base 점 (산점도) — 덮은 점이 띠보다 먼저 맞게 그린 반지름 · 순서를 싣고, 선택 key 는
          //   `[표식 key, ["base"]]` (breakdown §6.1 · §6.2).
          if (props.chartType === "scatter") {
            const resolvedProps = resolveChartRoleDefaults(props, rows);
            const cellKey = selecting
              ? chartCellKeys(resolvedProps, rows)
              : null;
            const dotR = withChartPropMetrics(metrics, props).pointRadius;
            targets = targets.map((t, i) => {
              const found = /^point-(\d+)-(\d+)$/.exec(t.id);
              if (!found) return t;
              const si = Number(found[1]);
              const key = cellKey?.(
                seriesCellRows(grid, rows, resolvedProps, Number(found[2]), si),
                grid.series[si]?.key ?? "",
              );
              return {
                ...t,
                layer: "",
                dotR,
                z: i,
                ...(key !== undefined
                  ? {
                      selectKey: JSON.stringify([key, ["base"]]),
                      selectedBy: [
                        ...new Set([
                          key,
                          ...(t.rows ?? []).flatMap((row) =>
                            rowKeys[row] === undefined ? [] : [rowKeys[row]!],
                          ),
                        ]),
                      ],
                    }
                  : {}),
              };
            });
          }
          // 점 base (산점도) 는 범주 대상이 없다 — 범주 레이어가 자기 띠 대상을 낸다 (`<첫 레이어 id>:band-<ci>`).
          if (props.chartType === "scatter" && lineSeries.length > 0) {
            const first = shown.find((l) => !isPoint(l))!;
            const hover = buildBandTooltip({
              grid: { ...grid, series: lineSeries },
              stackMode: "none",
              band: barBand,
              plot,
              orientation,
              seriesCount: metrics.seriesCount,
              formatValue: layout.formatValue,
            });
            if (hover) {
              // 띠는 이웃 점과의 가운데까지 — 연속 x 축의 점은 등간격이 아니라 고정 폭 띠는 서로 덮고 그림 영역을
              //   넘는다 (판독 M4). 그림 영역 안으로 자른다.
              const along = (ci: number) => band.at(ci) + band.bandwidth / 2;
              const order = grid.categories
                .map((_, ci) => ci)
                .sort((a, b) => along(a) - along(b));
              const [lo, hi] =
                orientation === "horizontal"
                  ? [plot.y, plot.y + plot.h]
                  : [plot.x, plot.x + plot.w];
              const edges = new Map<number, [number, number]>();
              order.forEach((ci, k) => {
                const prev = order[k - 1];
                const next = order[k + 1];
                edges.set(ci, [
                  prev === undefined ? lo : (along(prev) + along(ci)) / 2,
                  next === undefined ? hi : (along(ci) + along(next)) / 2,
                ]);
              });
              targets.push(
                ...chartTooltipTargets(
                  hover,
                  (ci) => grid.rowsAt?.[ci] ?? [],
                ).map((t) => {
                  const [from, to] = edges.get(Number(t.id.slice(5))) ?? [
                    lo,
                    hi,
                  ];
                  const a = Math.max(lo, Math.min(hi, from));
                  const b = Math.max(lo, Math.min(hi, to));
                  return {
                    ...t,
                    id: `${first.id}:${t.id}`,
                    layer: first.id,
                    rect:
                      orientation === "horizontal"
                        ? { x: plot.x, y: r2(a), w: plot.w, h: r2(b - a) }
                        : { x: r2(a), y: plot.y, w: r2(b - a), h: plot.h },
                  };
                }),
              );
            }
          }
          // (자기 형식을 적은 레이어의 줄 — 같은 범주의 값으로 다시 적는다. 레이어의 줄은 base 의 줄 뒤에 값이 있는 것만 차례로
          //   선다: 이름이 같은 base 의 줄은 그대로다.)
          const told = new Map(
            shown.flatMap((l) =>
              l.layer.format && !isPoint(l)
                ? // (범위의 아래 값도 그 레이어의 값이다.)
                  [l.identity, `${l.identity}:low`].map(
                    (id) => [id, sayOf(l, layout.formatValue)] as const,
                  )
                : [],
            ),
          );
          if (told.size > 0)
            targets = targets.map((target) => {
              const ci = Number(/band-(\d+)$/.exec(target.id)?.[1] ?? NaN);
              const lines = lineSeries.filter((s) => s.values.has(ci));
              const first = target.entries.length - lines.length;
              return {
                ...target,
                entries: target.entries.map((entry, at) => {
                  const line = lines[at - first];
                  const say = line && told.get(line.id);
                  return say
                    ? { ...entry, text: say(line.values.get(ci)!) }
                    : entry;
                }),
              };
            });
          return {
            tooltip: base.tooltip,
            targets: joinTargets(targets, layerParts, pointTargets),
          };
        },
      };
    },
    polar({ model, grid, angle, value, center, selected }) {
      const aggregate = model.presentation.budget.aggregate;
      const diagnostics: ChartDiagnostic[] = [];
      const marks: Mark[] = [];
      const lineSeries: SeriesData[] = [];
      const pointTargets: { ci: number; target: ChartTarget }[] = [];
      const layerParts = new Map<number, ChartTargetPart[]>();
      const share = pointShare(grid);
      const { x: cx, y: cy, outer } = center;
      const spot = (y: (v: number) => number, v: number, ci: number) =>
        polarPoint(cx, cy, y(v), angle(ci));
      /** 반지름 띠 (`radius`) 가 있으면 그 띠 안에 자기 값 범위, 없으면 base 의 값 반지름. */
      const scaleOf = (layer: ResolvedChartLayer, own: readonly number[]) =>
        layer.radius
          ? radialValueScale(
              radialDomain(own),
              (outer * layer.radius[0]) / 100,
              (outer * layer.radius[1]) / 100,
            )
          : value;
      let z = grid.categories.length * Math.max(1, grid.series.length);
      for (const layer of shown) {
        const color = colors.get(layer.id) ?? 0;
        // radar 의 곡선은 Monotone 일 때만이다 (그 밖은 다각형) — 레이어가 정하지 않으면 base 를 따른다.
        const options: ChartProps = {
          ...props,
          curve: props.curve === "monotone" ? "monotone" : "linear",
          ...layer.options,
        };
        if (isPoint(layer)) {
          const { points, keys, out } = pointsToDraw(
            grid,
            layer,
            share,
            selected,
            diagnostics,
          );
          const y = scaleOf(
            layer,
            points.map((p) => p.value),
          );
          const dotR =
            typeof options.dotRadius === "number" &&
            Number.isFinite(options.dotRadius) &&
            options.dotRadius > 0
              ? options.dotRadius
              : RADIAL_POINT_RADIUS;
          const at = points.map((p) => spot(y, p.value, p.ci));
          marks.push(
            ...buildSelectionDotMarks(
              at,
              points.map((_, i) => i),
              color,
              out,
              dotR,
              1,
            ),
          );
          points.forEach((p, i) =>
            pointTargets.push({
              ci: p.ci,
              target: pointTarget(
                layer,
                i,
                p,
                at[i]!,
                dotR,
                z++,
                keys[i],
                grid.categories[p.ci] ?? "",
                sayOf(layer, model.layout.formatValue)(p.value),
              ),
            }),
          );
          continue;
        }
        const read = categoryValues(grid, layer, aggregate);
        const values = new Map<number, number>();
        read.forEach((v, ci) => {
          if (Number.isFinite(v)) values.set(ci, v);
        });
        const keyOf = categoryKeyOf(grid, layer);
        const out = selected
          ? new Set(
              [...values.keys()].filter((ci) => {
                const key = keyOf(ci);
                return key === undefined || !selected.has(key);
              }),
            )
          : undefined;
        const paint =
          out && out.size === values.size ? CHART_OTHERS_COLOR_INDEX : color;
        const order = z++;
        const at =
          lineSeries.push({
            key: layer.value,
            id: layer.identity,
            label: layer.name,
            seriesIndex: paint,
            values,
          }) - 1;
        if (values.size === 0) continue;
        const y = scaleOf(layer, [...values.values()]);
        // (선택 칠은 격자 방식 — 면 · 선은 레이어 전체 색, 점은 범주마다. 표식에 key 를 싣지 않는다.)
        marks.push(
          ...radialAreaMarks(
            { ...options, showDots: false, selectionMode: "none" },
            { cx, cy, outer, y },
            angle,
            [{ values: read, color: paint, keyOf: () => undefined }],
          ).areas,
        );
        const cis = [...values.keys()].sort((a, b) => a - b);
        if (options.showDots === true) {
          // (radial 면의 점 자리 — `radialAreaMarks` 와 같은 값: 첫 · 끝 점만.)
          const shownAt = dotsAt(
            cis.map((_, i) => i),
            options.dotPosition === "first" ||
              options.dotPosition === "last" ||
              options.dotPosition === "ends"
              ? options.dotPosition
              : "all",
          );
          marks.push(
            ...buildSelectionDotMarks(
              shownAt.map((i) => spot(y, values.get(cis[i]!)!, cis[i]!)),
              shownAt.map((i) => cis[i]!),
              paint,
              out,
              RADIAL_POINT_RADIUS,
            ),
          );
        }
        for (const ci of cis) {
          const key = keyOf(ci);
          if (key === undefined) continue;
          const p = spot(y, values.get(ci)!, ci);
          layerParts.set(ci, [
            ...(layerParts.get(ci) ?? []),
            {
              selectKey: key,
              series: grid.series.length + at,
              z: order,
              x: r2(p.x),
              y: r2(p.y),
              r: metrics.pointRadius,
            },
          ]);
        }
      }
      return {
        marks,
        axes: [],
        tipGrid:
          lineSeries.length > 0
            ? { ...grid, series: [...grid.series, ...lineSeries] }
            : grid,
        diagnostics,
        hover: (base) => ({
          tooltip: base.tooltip,
          targets: joinTargets(base.targets ?? [], layerParts, pointTargets),
        }),
      };
    },
  };
};
