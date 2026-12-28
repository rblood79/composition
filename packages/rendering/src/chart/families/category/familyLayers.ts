/**
 * ADR-328 Phase 4 — 직교 family base (lollipop · waterfall · box · candlestick) 위의 레이어 (선 · 점).
 *
 * family 는 좌표를 자기 손으로 잡는다 (칸 배치 × 값 척도). base scene 이 그 좌표를 넘기고 이 모듈이 레이어의 표식 ·
 * 대상 · 범례를 낸다 — 극좌표 묶음 (`radialLayers.ts`) 과 같은 세 단계다:
 * 1. `planFamilyLayers` — `layers` 검증 (진단은 scene 진단으로) · 숨김 · 범례 (그림 영역에서 뗀다).
 * 2. `extent` — base 의 값 범위에 합칠 레이어 값.
 * 3. `draw` — base 의 자리 (`slots` — 자리마다 그 자리가 그린 원본 행 · 범주 축 위 가운데) 와 값 척도로 그린다.
 *
 * 값 규칙은 직교 묶음과 같다: 선은 자리의 범주마다 합 (범주가 여럿인 자리 — 합친 봉 — 는 그 평균), 점은 행마다 하나.
 * 값 축은 base 의 것 하나다 (`axis` 는 읽지 않는다 — family 는 둘째 값 축 자리를 잡지 않는다).
 * 레이어가 없으면 `planFamilyLayers` 가 null 이고 base scene 은 이 모듈을 지나지 않는다 (HC1).
 */
import { withChartPropMetrics } from "../../computeChartScene";
import { toScreen } from "../../curves";
import { chartHiddenSet } from "../../hiddenSeries";
import {
  resolveChartLayers,
  layerColorTokens,
  type ResolvedChartLayer,
} from "../../layers";
import {
  buildDotMarks,
  chartDotPosition,
  chartDotRing,
  dotsAt,
} from "../../marks/dots";
import { lineDash } from "../../marks/bandLook";
import { chartEdgeFade } from "../../marks/gradientStops";
import { buildLineMarks } from "../../marks/line";
import { layerColorSlots } from "../../colorSlots";
import type { BandScale, LinearScale } from "../../scales";
import {
  chartRowKeys,
  chartSelecting,
  withChartSelectKeys,
} from "../../selection";
import type { SeriesGrid } from "../../series";
import type {
  ChartOrientation,
  ChartProps,
  ChartRow,
  ChartScene,
  ChartTarget,
  LegendScene,
  Mark,
} from "../../types";
import { fieldKey, readLabel, readNumber } from "../fields";
import { deriveValues, thinEvenly } from "./layerValues";
import {
  seriesLegend,
  type CategoryContext,
  type FamilyLegendItem,
} from "./common";

/** base 가 그린 자리 하나. */
export interface FamilyLayerSlot {
  /** 그 자리가 그린 원본 행 (합계 같은 계산 칸은 빈 배열). */
  rows: readonly number[];
  /** 범주 축 위 가운데 (scene px). */
  center: number;
}

export interface FamilyLayerCoords {
  /** `vertical` = 범주가 가로로 놓이고 값이 세로 (`toScreen` 과 같은 뜻). */
  orientation: ChartOrientation;
  slots: readonly FamilyLayerSlot[];
  /** base 의 값 척도 (`extent` 를 합친 범위). */
  value: LinearScale;
  /** base 의 대상 — 자리 k 의 대상이 `targets[k]` 다. */
  targets: readonly ChartTarget[];
}

export interface FamilyLayerPlan {
  /** 레이어 범례를 뗀 context — base 는 이 frame 에 그린다. */
  ctx: CategoryContext;
  legend: LegendScene | null;
  hasLayerValue(row: ChartRow): boolean;
  /** base 의 값 범위에 합칠 `[최소, 최대]` (그릴 레이어 값이 없으면 null). */
  /** `slotRows` — base 가 그릴 자리마다 그 행들 (계산 선의 값은 자리 순서에서 나온다). */
  extent(
    slotRows?: readonly (readonly number[])[],
  ): readonly [number, number] | null;
  draw(coords: FamilyLayerCoords): { marks: Mark[]; targets: ChartTarget[] };
}

export function planFamilyLayers(
  input: CategoryContext,
  /**
   * 선이 한 범주의 여러 행을 줄이는 방법 — 기본은 합 (직교 묶음과 같다). 범주가 표본 묶음인 base (box) 는 평균이다:
   * 값 축이 행 하나의 값이라 합은 그 축에 놓이지 않는다.
   */
  reduce: "sum" | "mean" = "sum",
  /** base 가 이미 쓴 색의 범례 항목 — 레이어 항목 앞에 서고, 레이어는 그 뒤의 빈 색을 받는다. */
  own: readonly FamilyLegendItem[] = [],
): FamilyLayerPlan | null {
  if (
    input.props.layers == null ||
    (Array.isArray(input.props.layers) && input.props.layers.length === 0)
  )
    return null;
  const { props, rows, metrics, origin } = input;
  // 레이어가 읽는 행 — 행 정책이 합친 base (lollipop) 면 원본 행 (판독 H1: 합친 행에는 레이어 값 열의 첫 행 값만 남는다).
  const source = origin?.rows ?? rows;
  const sourcesOf = (g: number): readonly number[] =>
    origin ? (origin.sources[g] ?? []) : [g];
  const sourceRows: readonly ChartRow[] =
    origin && rows.length !== origin.sources.length
      ? rows.flatMap((_, g) =>
          sourcesOf(g).flatMap((i) => (source[i] ? [source[i]!] : [])),
        )
      : source;
  const resolved = resolveChartLayers(props, sourceRows);
  input.input.diagnostics.push(...resolved.diagnostics);
  if (resolved.layers.length === 0) return null;
  const hidden = chartHiddenSet(props);
  const shown = resolved.layers.filter((l) => !hidden?.has(l.identity));
  const palette = Math.max(1, metrics.seriesCount);
  // (family base 는 역할 색으로 칠한다 — 팔레트 자리는 레이어가 처음부터 쓴다.)
  const slots = layerColorSlots(
    layerColorTokens(resolved.layers, palette),
    own.length,
    own.map((item) => item.seriesIndex),
    palette,
  );
  const colorOf = (layer: ResolvedChartLayer) =>
    slots[resolved.layers.indexOf(layer)]!;
  const items: FamilyLegendItem[] = [
    ...own,
    ...resolved.layers.map((layer) => ({
      label: layer.name,
      seriesIndex: colorOf(layer),
      id: layer.identity,
      ...(hidden?.has(layer.identity) ? { hidden: true } : {}),
    })),
  ];
  const placed = seriesLegend(input, items);
  const ctx = placed.ctx;
  const dimension = fieldKey(props.dimension) ?? "";
  const selecting = chartSelecting(props);
  const isPoint = (layer: ResolvedChartLayer) => layer.type === "scatter";

  // 범주 값마다 레이어 값의 합 · 평균 (선 — base 가 그 범주를 몇 자리에 그리든 같은 값).
  const sums = new Map<string, Map<string, number>>();
  const sumOf = (layer: ResolvedChartLayer) => {
    let byLabel = sums.get(layer.id);
    if (!byLabel) {
      byLabel = new Map();
      const counts = new Map<string, number>();
      for (const row of sourceRows) {
        const v = readNumber(row, layer.value);
        if (!Number.isFinite(v)) continue;
        const label = readLabel(row, dimension);
        byLabel.set(label, (byLabel.get(label) ?? 0) + v);
        counts.set(label, (counts.get(label) ?? 0) + 1);
      }
      if (reduce === "mean")
        for (const [label, sum] of byLabel)
          byLabel.set(label, sum / counts.get(label)!);
      sums.set(layer.id, byLabel);
    }
    return byLabel;
  };
  /** 자리마다 선의 값 — 그 자리 행들의 범주 합, 범주가 여럿이면 평균. 계산 선이면 계산한 값. */
  const slotValues = (
    layer: ResolvedChartLayer,
    slotRows: readonly (readonly number[])[],
  ) => {
    const byLabel = sumOf(layer);
    const read = slotRows.map((at) => {
      const labels = new Set<string>();
      for (const i of at)
        if (rows[i]) labels.add(readLabel(rows[i]!, dimension));
      const values = [...labels].flatMap((label) =>
        byLabel.has(label) ? [byLabel.get(label)!] : [],
      );
      return values.length === 0
        ? NaN
        : values.reduce((a, b) => a + b, 0) / values.length;
    });
    return layer.derive ? deriveValues(read, layer.derive, undefined) : read;
  };

  // 범위를 잰 자리 (base 의 전체 자리) — 계산 선은 여기서 계산하고 그릴 때 앞 자리만 보인다 (수리 검증 N2: 자리가
  //   잘리면 범위는 전체 자리의 추세, 그림은 앞 자리만의 추세라 선이 값 축 밖으로 나갔다).
  let measured: readonly (readonly number[])[] | undefined;
  const sameRows = (a: readonly number[], b: readonly number[] | undefined) =>
    b !== undefined && a.length === b.length && a.every((v, i) => v === b[i]);

  return {
    ctx,
    legend: placed.legend,
    hasLayerValue: (row) =>
      resolved.layers.some((layer) =>
        Number.isFinite(readNumber(row, layer.value)),
      ),
    extent(slotRows) {
      measured = slotRows;
      let min = Infinity;
      let max = -Infinity;
      const include = (v: number) => {
        if (!Number.isFinite(v)) return;
        min = Math.min(min, v);
        max = Math.max(max, v);
      };
      for (const layer of shown) {
        if (isPoint(layer)) {
          for (const row of sourceRows) include(readNumber(row, layer.value));
        } else {
          const values =
            layer.derive && slotRows
              ? slotValues(layer, slotRows)
              : sumOf(layer).values();
          for (const v of values) include(v);
        }
      }
      return min <= max ? [min, max] : null;
    },
    draw({ orientation, slots, value, targets: baseTargets }) {
      const marks: Mark[] = [];
      const n = slots.length;
      const fx = ctx.input.formatValue;
      const rowKeys = selecting ? chartRowKeys(props, source) : [];
      // base 대상의 key — 범주 레이어의 부분을 얹으면 option 이 부분 단위가 되므로 base 도 부분 하나로 싣는다.
      //   (합친 base 의 대상은 원본 행 번호로 읽는다 — scene 이 끝에 붙이는 key 와 같은 값.)
      const baseKeys = selecting
        ? (
            withChartSelectKeys(props, source, {
              targets: origin
                ? baseTargets.map((t) => ({
                    ...t,
                    rows: t.rows.flatMap(sourcesOf),
                  }))
                : baseTargets,
            } as ChartScene).targets ?? []
          ).map((t) => t.selectKey)
        : [];
      const targets: ChartTarget[] = baseTargets.map((t) => ({ ...t }));
      const pointTargets: { k: number; target: ChartTarget }[] = [];
      const centers = slots.map((s) => s.center);
      const step =
        n > 1
          ? Math.abs(centers[n - 1]! - centers[0]!) / (n - 1)
          : Math.max(1, ctx.frame.outer.w);
      const band: BandScale = {
        at: (k) => centers[k] ?? 0,
        bandwidth: 0,
        step,
        count: n,
      };
      const pointLayers = shown.filter(isPoint).length;
      const share = Math.max(
        1,
        Math.floor(
          Math.max(0, metrics.pointBudget - (shown.length - pointLayers) * n) /
            Math.max(1, pointLayers),
        ),
      );
      // 그리기 순서 — base 뒤, 레이어는 배열 순서.
      let z = baseTargets.length;
      for (const layer of shown) {
        const color = colorOf(layer);
        const options: ChartProps = { ...props, ...layer.options };
        if (isPoint(layer)) {
          const all = slots.flatMap((slot, k) =>
            slot.rows.flatMap(sourcesOf).flatMap((row) => {
              const v = source[row]
                ? readNumber(source[row]!, layer.value)
                : NaN;
              return Number.isFinite(v) ? [{ row, k, value: v }] : [];
            }),
          );
          const points = thinEvenly(all, share);
          if (points.length < all.length)
            ctx.input.warning(
              "budget.pointsThinned",
              `layer "${layer.id}" draws ${points.length} of ${all.length} points`,
              `${points.length}/${all.length}`,
            );
          const dotMetrics = withChartPropMetrics(metrics, {
            ...options,
            chartType: "scatter",
          });
          const radius = dotMetrics.pointRadius;
          // (산점도 점은 고리와 한 쌍이다 — base 의 scatter 와 같은 모양, ADR-352 Phase 1.)
          const ring = chartDotRing(dotMetrics);
          points.forEach((p, i) => {
            const at = toScreen(orientation, {
              along: centers[p.k]!,
              across: value(p.value),
            });
            const id = `${layer.id}:pt-${i}`;
            const rowKey = rowKeys[p.row];
            const key =
              rowKey === undefined
                ? undefined
                : JSON.stringify([rowKey, ["layer", layer.id]]);
            marks.push({
              ...buildDotMarks([at], color, radius, 1, ring)!,
              brighten: [id],
              ...(options.glow === true ? { glow: true } : {}),
              // (표식 key 는 이 점 하나, 원본 행 key 는 그 행에서 그린 점 전부 — breakdown §6.2.)
              ...(key !== undefined ? { selectKeys: [key, rowKey!] } : {}),
            });
            pointTargets.push({
              k: p.k,
              target: {
                id,
                layer: layer.id,
                x: at.x,
                y: at.y,
                dotR: radius,
                z: z++,
                rows: [p.row],
                ...(key !== undefined
                  ? { selectKey: key, selectedBy: [rowKey!] }
                  : {}),
                title: baseTargets[p.k]?.title ?? "",
                entries: [
                  { label: layer.name, text: fx(p.value), series: color },
                ],
              },
            });
          });
          continue;
        }
        const drawn =
          layer.derive &&
          measured &&
          measured.length > n &&
          slots.every((slot, k) => sameRows(slot.rows, measured![k]))
            ? slotValues(layer, measured).slice(0, n)
            : slotValues(
                layer,
                slots.map((slot) => slot.rows),
              );
        const values = new Map<number, number>();
        drawn.forEach((v, k) => {
          if (Number.isFinite(v)) values.set(k, v);
        });
        const order = z++;
        // 선의 key — 그 자리의 행이 한 범주일 때만. 계산 선은 선택 대상이 아니다.
        const keyOf = (k: number): string | undefined => {
          if (!selecting || layer.derive || !values.has(k)) return undefined;
          const labels = new Set<string>();
          for (const i of slots[k]!.rows)
            if (rows[i]) labels.add(readLabel(rows[i]!, dimension));
          return labels.size === 1
            ? JSON.stringify([[...labels][0], ["layer", layer.id]])
            : undefined;
        };
        const keys = slots.map((_, k) => keyOf(k));
        const radius = metrics.pointRadius;
        for (let k = 0; k < n; k++) {
          const target = targets[k];
          if (!target) continue;
          const v = drawn[k]!;
          const entries = [
            ...(target.entries ?? []),
            {
              label: layer.name,
              text: Number.isFinite(v) ? fx(v) : "–",
              series: color,
            },
          ];
          target.entries = entries;
          const key = keys[k];
          if (key === undefined || !target.rect) continue;
          const at = toScreen(orientation, {
            along: centers[k]!,
            across: value(v),
          });
          const baseKey = baseKeys[k];
          target.parts = [
            ...(target.parts ??
              (baseKey !== undefined
                ? [{ selectKey: baseKey, series: 0, rect: target.rect }]
                : [])),
            {
              selectKey: key,
              series: entries.length - 1,
              z: order,
              x: at.x,
              y: at.y,
              r: radius,
            },
          ];
        }
        if (values.size === 0) continue;
        const grid: SeriesGrid = {
          categories: slots.map((_, k) => baseTargets[k]?.title ?? ""),
          series: [
            {
              key: layer.value,
              id: layer.identity,
              label: layer.name,
              seriesIndex: color,
              values,
            },
          ],
          hasValues: true,
        };
        const line = buildLineMarks({
          grid,
          band,
          value,
          plot: ctx.frame.outer,
          orientation,
          strokeWidth: withChartPropMetrics(metrics, options).lineWidth,
          curve:
            layer.derive?.kind === "trend"
              ? "linear"
              : (options.curve ?? "linear"),
          showValueLabels: false,
          labelText: () => "",
          fontSize: ctx.frame.fontSize,
          connectNulls: options.connectNulls === true,
          showZeroStroke: options.showZeroStroke !== false,
          lineGradient: options.lineGradient === true,
        });
        const selectKeys = keys.filter((k): k is string => k !== undefined);
        // 끝 흐림 — 그림 영역은 자리들의 처음 ~ 끝 (family base 는 plot 을 넘기지 않는다, ADR-352 Phase 7-B).
        const [from, to] = [
          Math.min(...centers) - step / 2,
          Math.max(...centers) + step / 2,
        ];
        const { outer } = ctx.frame;
        const fade = chartEdgeFade({
          edgeFade: layer.options.edgeFade,
          plot:
            orientation === "horizontal"
              ? { ...outer, y: from, h: to - from }
              : { ...outer, x: from, w: to - from },
          orientation,
          points: n,
          span: metrics.edgeFade,
          minZone: metrics.minPointGap,
        });
        for (const mark of line.marks)
          marks.push({
            ...mark,
            ...(mark.kind === "path"
              ? { ...lineDash(layer.layer.lineType), ...(fade ? { fade } : {}) }
              : {}),
            ...(options.glow === true ? { glow: true } : {}),
            // (계산 선은 선택이 색을 바꾸지 않는다 — key 를 싣지 않는다.)
            ...(selecting && !layer.derive ? { selectKeys } : {}),
          });
        if (options.showDots) {
          // (점 자리 — 직교 base 의 선 레이어와 같은 값: 첫 · 끝 점만 · 모두.)
          const dots = buildDotMarks(
            dotsAt(
              [...values],
              chartDotPosition({ ...options, chartType: "line" }),
            ).map(([k, v]) =>
              toScreen(orientation, { along: centers[k]!, across: value(v) }),
            ),
            color,
            radius,
          );
          if (dots)
            marks.push({
              ...dots,
              ...(selecting && !layer.derive ? { selectKeys } : {}),
            });
        }
      }
      // 방향키 순서 — 자리의 base 대상 뒤에 그 자리의 점 레이어 대상 (breakdown §6.1).
      if (pointTargets.length === 0) return { marks, targets };
      return {
        marks,
        targets: targets.flatMap((t, k) => [
          t,
          ...pointTargets.filter((p) => p.k === k).map((p) => p.target),
        ]),
      };
    },
  };
}
