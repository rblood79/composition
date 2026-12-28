/**
 * ADR-328 Phase 1 — 극좌표 묶음의 레이어 조립 (radialColumn · radialArea · radialScatter 가 서로의 레이어가 된다).
 *
 * base scene 이 좌표 (원 · 범주 각도 · 칸 · 값 척도) 를 정하고 이 모듈이 레이어의 표식 · 대상 · 범례 항목을 낸다
 * (breakdown §5 · §6). 세 단계다:
 * 1. `planRadialLayers` — `layers` 검증 (진단은 scene 진단으로) · 숨김 · 예산 한도.
 * 2. `bind` — base 의 범주 격자에 레이어 값을 맞춘다 (범주 표식 = 범주마다 합 · 묶은 구간은 평균, 점 표식 = 행마다 점) ·
 *    점 예산 솎기 · 범례 항목 · 값 범위에 합칠 값.
 * 3. `draw` — base 의 좌표로 표식을 그리고 대상을 잇는다 (범주 표식은 base 의 범주 대상에 얹고, 점 표식은 점마다 대상).
 *
 * 레이어가 없으면 `planRadialLayers` 가 null 이고 base scene 은 이 모듈을 지나지 않는다 (HC1).
 */
import { chartHiddenSet } from "../../hiddenSeries";
import {
  resolveChartLayers,
  layerColorTokens,
  type ResolvedChartLayer,
} from "../../layers";
import { polarPoint } from "../../polar";
import { layerColorSlots } from "../../colorSlots";
import { r2 } from "../../scales";
import { chartRowKeys, chartSelecting } from "../../selection";
import { markSelectKeys } from "../../selectionPaint";
import type {
  ChartProps,
  ChartTarget,
  ChartTargetPart,
  Mark,
} from "../../types";
import { fieldKey, readLabel, readNumber } from "../fields";
import type { CategoryContext, FamilyLegendItem } from "./common";
import {
  RADIAL_POINT_RADIUS,
  RADIAL_COLUMN_INNER,
  radialAreaMarks,
  radialBandMark,
  radialColumnBarMark,
  radialDomain,
  radialPointMark,
  radialValueScale,
} from "./radialMarks";
import type { SeriesTableLimit } from "./lines";
import { thinEvenly } from "./layerValues";

const DEG = Math.PI / 180;

/** base 가 레이어에 알리는 범주 격자 · 예산 몫. */
export interface RadialLayerGrid {
  /** 그리는 범주 (묶었으면 구간의 첫 범주 이름). */
  categories: readonly string[];
  /** 원본 범주 이름 → 격자 자리. */
  indexOf: (category: string) => number | undefined;
  /** 묶은 구간 `[첫 범주, 끝 범주]` (묶지 않았으면 없음). */
  spans?: readonly (readonly [string, string])[];
  /** base 가 쓴 색 자리 수 — 색을 정하지 않은 레이어의 색이 그 뒤부터다. */
  colorsUsed: number;
  /** base 가 쓴 번호 (숨긴 시리즈 포함) — 레이어의 기본색이 피한다. */
  baseColors: readonly number[];
  /** base 의 범주 표식 수 (그린 시리즈 × 범주) — 점 예산에서 먼저 뺀다. */
  categoryMarks: number;
  /** base 가 점 표식인가 (radialScatter) — 점 몫을 같이 나눈다. */
  pointBase: boolean;
}

/** base 가 레이어에 넘기는 좌표. */
export interface RadialLayerCoords {
  cx: number;
  cy: number;
  outer: number;
  /** base 의 값 척도 (합집합 값 범위) · 안 반지름 — `radius` 가 없는 레이어가 같이 쓴다. */
  y: (v: number) => number;
  inner: number;
  /** 가운데 글자의 자리 — 면이 비우는 원 (`radialAreaMarks` `hole`). */
  hole?: number;
  /** 범주 k 의 점 각도 (도) — 칸 base 면 칸 가운데. */
  angleOf: (k: number) => number;
  /** 범주 k 의 칸 [a0, a1] (도) — 점 base 면 범주 각도 앞뒤 반 칸. */
  windowOf: (k: number) => readonly [number, number];
  /** base 의 대상 (범주 대상 `cat-k` 또는 점 대상). */
  targets: readonly ChartTarget[];
  /** base 대상이 범주 대상인가 (radialArea · radialColumn). */
  categoryTargets: boolean;
}

export interface BoundRadialLayers {
  /** 범례 항목 — base 항목 뒤에 붙는다 (숨긴 레이어는 흐리게 남는다). */
  legend: FamilyLegendItem[];
  /** base 의 값 범위에 합칠 값 (`radius` 가 없는 레이어). */
  values: number[];
  /** 그릴 레이어에 유한한 값이 있는가 (base 가 비어도 그린다). */
  hasValues: boolean;
  /** 점 표식 하나의 몫 (base 의 점 포함) — base 가 자기 점을 이 수로 솎는다. */
  pointShare: number;
  /** `under` 는 base 표식보다 먼저 그릴 것 (범위 띠 — 바탕 선이 그 위로 지난다). */
  draw(coords: RadialLayerCoords): {
    under: Mark[];
    marks: Mark[];
    targets: ChartTarget[];
  };
}

export interface RadialLayerPlan {
  /** 레이어의 값 열 (숨긴 것 포함) — 점 base 가 범주를 만들 때 「레이어에만 값이 있는 행」 을 남긴다 (§5.1). */
  valueKeys: readonly string[];
  /** 범주 레이어 몫을 남긴 base 의 시리즈 표 한도. */
  limit(box: { w: number; h: number }): SeriesTableLimit;
  bind(grid: RadialLayerGrid): BoundRadialLayers;
}

const isCategoryType = (type: string) =>
  type === "radialArea" || type === "radialColumn";

interface CategoryData {
  kind: "category";
  layer: ResolvedChartLayer;
  color: number;
  /** 격자 자리마다 값 (없으면 NaN). */
  values: number[];
  /** 범위 띠의 아래 값 (`valueLow`). */
  low?: number[];
  rows: number[][];
}
interface PointData {
  kind: "point";
  layer: ResolvedChartLayer;
  color: number;
  points: { row: number; k: number; value: number }[];
}

export function planRadialLayers(ctx: CategoryContext): RadialLayerPlan | null {
  if (ctx.props.layers === undefined) return null;
  const resolved = resolveChartLayers(ctx.props, ctx.rows);
  ctx.input.diagnostics.push(...resolved.diagnostics);
  if (resolved.layers.length === 0) return null;
  const { props, rows, input, metrics } = ctx;
  const hidden = chartHiddenSet(props);
  const shown = resolved.layers.filter((l) => !hidden?.has(l.identity));
  const categoryLayers = shown.filter((l) => isCategoryType(l.type)).length;
  const palette = Math.max(1, metrics.seriesCount);
  const selecting = chartSelecting(props);
  // (범주 열 — base 가 이미 검증했다.)
  const dimension = fieldKey(props.dimension) ?? "";

  return {
    // (숨긴 레이어도 범주는 남긴다 — base 의 숨긴 시리즈와 같다.)
    valueKeys: resolved.layers.flatMap((l) =>
      l.valueLow ? [l.value, l.valueLow] : l.value,
    ),
    limit(box) {
      const size = Math.max(24, Math.round(Math.min(box.w, box.h)));
      // 범주 레이어 하나 = 범주 수만큼의 점. base 시리즈 하나의 자리를 남기도록 범주 수를 먼저 줄인다.
      const categoryBudget = Math.max(
        1,
        Math.min(size, Math.floor(metrics.pointBudget / (categoryLayers + 1))),
      );
      return {
        categoryBudget,
        pointBudget: metrics.pointBudget - categoryLayers * categoryBudget,
      };
    },
    bind(grid) {
      const n = grid.categories.length;
      const slots = layerColorSlots(
        layerColorTokens(resolved.layers, palette),
        grid.colorsUsed,
        grid.baseColors,
        palette,
      );
      const legend: FamilyLegendItem[] = resolved.layers.map((layer, at) => ({
        label: layer.name,
        seriesIndex: slots[at]!,
        id: layer.identity,
        ...(hidden?.has(layer.identity) ? { hidden: true } : {}),
      }));
      // 범주 표식의 몫 — 예산을 넘는 범주 레이어는 그리지 않는다 (시리즈 표의 「앞 시리즈만」 과 같은 규칙).
      let budget = metrics.pointBudget - grid.categoryMarks;
      const data: (CategoryData | PointData)[] = [];
      let dropped = 0;
      for (const layer of shown) {
        const color = slots[resolved.layers.indexOf(layer)]!;
        if (!isCategoryType(layer.type)) {
          const points: PointData["points"] = [];
          rows.forEach((row, i) => {
            const value = readNumber(row, layer.value);
            if (!Number.isFinite(value)) return;
            const k = grid.indexOf(readLabel(row, dimension));
            if (k !== undefined) points.push({ row: i, k, value });
          });
          data.push({ kind: "point", layer, color, points });
          continue;
        }
        if (n > budget) {
          dropped++;
          continue;
        }
        budget -= n;
        // 범주마다 합 (base 의 격자와 같은 규칙), 묶은 구간은 유한한 범주 합의 평균.
        const read = (key: string) => {
          const sums = new Map<string, number>();
          const rowsAt: number[][] = Array.from({ length: n }, () => []);
          rows.forEach((row, i) => {
            const value = readNumber(row, key);
            if (!Number.isFinite(value)) return;
            const label = readLabel(row, dimension);
            const k = grid.indexOf(label);
            if (k === undefined) return;
            sums.set(label, (sums.get(label) ?? 0) + value);
            rowsAt[k]!.push(i);
          });
          const total = new Array<number>(n).fill(0);
          const count = new Array<number>(n).fill(0);
          for (const [label, sum] of sums) {
            const k = grid.indexOf(label)!;
            total[k]! += sum;
            count[k]!++;
          }
          return {
            values: total.map((v, k) => (count[k]! > 0 ? v / count[k]! : NaN)),
            rows: rowsAt,
          };
        };
        data.push({
          kind: "category",
          layer,
          color,
          ...read(layer.value),
          ...(layer.valueLow ? { low: read(layer.valueLow).values } : {}),
        });
      }
      if (dropped > 0)
        input.warning(
          "budget.tooManySeries",
          `${dropped} layers are not drawn (point budget)`,
          String(dropped),
        );
      // 점 표식의 몫 — 범주 표식 몫을 뺀 나머지를 점 표식 수로 나눈다. 넘는 표식은 행 순서에서 고르게 솎는다.
      const pointMarks =
        data.filter((d) => d.kind === "point").length +
        (grid.pointBase ? 1 : 0);
      const pointShare = Math.max(
        1,
        Math.floor(Math.max(0, budget) / Math.max(1, pointMarks)),
      );
      for (const d of data) {
        if (d.kind !== "point" || d.points.length <= pointShare) continue;
        const all = d.points.length;
        d.points = thinEvenly(d.points, pointShare);
        input.warning(
          "budget.pointsThinned",
          `layer "${d.layer.id}" draws ${d.points.length} of ${all} points`,
          `${d.points.length}/${all}`,
        );
      }
      const valuesOf = (d: CategoryData | PointData) =>
        d.kind === "category"
          ? [...d.values, ...(d.low ?? [])].filter(Number.isFinite)
          : d.points.map((p) => p.value);
      const hasValues = data.some((d) => valuesOf(d).length > 0);

      return {
        legend,
        values: data.flatMap((d) => (d.layer.radius ? [] : valuesOf(d))),
        hasValues,
        pointShare,
        draw(coords) {
          const { cx, cy, outer } = coords;
          const marks: Mark[] = [];
          const under: Mark[] = [];
          // base 대상 — 범주 대상은 레이어 항목을 얹으므로 복사해 둔다.
          const targets: ChartTarget[] = coords.targets.map((t) => ({ ...t }));
          const categoryAt = new Map<number, ChartTarget>();
          if (coords.categoryTargets)
            targets.forEach((t, k) => categoryAt.set(k, t));
          const pointTargets: { k: number; target: ChartTarget }[] = [];
          const rowKeys = selecting ? chartRowKeys(props, rows) : [];
          const title = (k: number) => {
            const span = grid.spans?.[k];
            return span && span[0] !== span[1]
              ? `${span[0]} – ${span[1]} (avg)`
              : grid.categories[k]!;
          };
          // 그리기 순서 — base 뒤 (base 점의 `z` 는 그 점의 자리), 레이어는 배열 순서.
          let z = coords.targets.length;
          for (const d of data) {
            const { layer, color } = d;
            const band = layer.radius;
            const floor = band ? (outer * band[0]) / 100 : coords.inner;
            // 막대는 바닥 반지름의 칸 호가 폭이다 — 점 · 면 base 의 안 반지름 (0.1) 이나 0 % 띠에서 시작하면 폭이
            //   0 이 된다. 막대 종류의 최소 안 반지름에서 시작한다 (값의 반지름은 그대로 — 그 안쪽 값은 막대가 없다).
            const inner =
              layer.type === "radialColumn"
                ? Math.max(floor, RADIAL_COLUMN_INNER)
                : floor;
            const y = band
              ? radialValueScale(
                  radialDomain(valuesOf(d)),
                  inner,
                  (outer * band[1]) / 100,
                )
              : coords.y;
            const options: ChartProps = { ...props, ...layer.options };
            if (d.kind === "point") {
              const dotR =
                typeof options.dotRadius === "number" &&
                Number.isFinite(options.dotRadius) &&
                options.dotRadius > 0
                  ? options.dotRadius
                  : RADIAL_POINT_RADIUS;
              d.points.forEach((p, i) => {
                const at = polarPoint(cx, cy, y(p.value), coords.angleOf(p.k));
                const id = `${layer.id}:pt-${i}`;
                const rowKey = rowKeys[p.row];
                const key =
                  rowKey === undefined
                    ? undefined
                    : JSON.stringify([rowKey, ["layer", layer.id]]);
                marks.push({
                  ...radialPointMark(at, dotR, id, color),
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
                    dotR,
                    z: z++,
                    rows: [p.row],
                    ...(key !== undefined
                      ? { selectKey: key, selectedBy: [rowKey!] }
                      : {}),
                    title: title(p.k),
                    entries: [
                      {
                        label: layer.name,
                        text: input.formatValue(p.value),
                        series: color,
                      },
                    ],
                  },
                });
              });
              continue;
            }
            // 범주 표식 — base 의 범주 대상에 얹는다. base 가 점 종류면 첫 범주 레이어가 범주 대상을 낸다.
            if (categoryAt.size === 0)
              for (let k = 0; k < n; k++) {
                const [a0, a1] = coords.windowOf(k);
                const tip = polarPoint(cx, cy, outer, coords.angleOf(k));
                const target: ChartTarget = {
                  id: `${layer.id}:cat-${k}`,
                  layer: layer.id,
                  x: tip.x,
                  y: tip.y,
                  arc: {
                    cx: r2(cx),
                    cy: r2(cy),
                    r0: 0,
                    r1: r2(outer),
                    a0: a0 * DEG,
                    a1: a1 * DEG,
                  },
                  rows: d.rows[k]!,
                  title: title(k),
                  entries: [],
                };
                categoryAt.set(k, target);
                targets.push(target);
              }
            const span = (k: number) => grid.spans?.[k];
            const keyOf = (k: number) =>
              !selecting || (span(k) && span(k)![0] !== span(k)![1])
                ? undefined
                : JSON.stringify([grid.categories[k], ["layer", layer.id]]);
            const order = z++;
            let shapeOf: (
              k: number,
            ) => Omit<ChartTargetPart, "selectKey" | "series"> | null;
            const low = d.low;
            if (low) {
              const band = radialBandMark(
                options,
                { cx, cy, y },
                coords.angleOf,
                Math.abs(coords.windowOf(0)[1] - coords.windowOf(0)[0]),
                low,
                d.values,
                color,
              );
              if (band)
                under.push({
                  ...band,
                  ...markSelectKeys(
                    props,
                    d.values.map((_, k) => keyOf(k)),
                  ),
                });
              shapeOf = (k) => {
                const [a, b] = [low[k]!, d.values[k]!];
                if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
                const [a0, a1] = coords.windowOf(k);
                return {
                  arc: {
                    cx: r2(cx),
                    cy: r2(cy),
                    r0: r2(y(Math.min(a, b))),
                    r1: r2(y(Math.max(a, b))),
                    a0: a0 * DEG,
                    a1: a1 * DEG,
                  },
                };
              };
            } else if (layer.type === "radialArea") {
              // 값이 하나도 없으면 면이 없다 (빈 값을 0 자리에 놓은 원을 그리지 않는다 — base 의 「No data」 와 같다).
              const drawn = !d.values.some(Number.isFinite)
                ? { areas: [], dots: [] }
                : radialAreaMarks(
                    options,
                    {
                      cx,
                      cy,
                      outer,
                      y,
                      ...(coords.hole ? { hole: inner } : {}),
                    },
                    coords.angleOf,
                    [{ values: d.values, color, keyOf }],
                  );
              marks.push(...drawn.areas, ...drawn.dots);
              shapeOf = (k) => {
                const v = d.values[k]!;
                if (!Number.isFinite(v)) return null;
                const at = polarPoint(cx, cy, y(v), coords.angleOf(k));
                return { x: r2(at.x), y: r2(at.y) };
              };
            } else {
              const gradient = options.shapeGradient !== false;
              const curved = options.curvedBars === true;
              const drawn = (v: number) => Number.isFinite(v) && y(v) > inner;
              d.values.forEach((v, k) => {
                if (!drawn(v)) return;
                const [a0, a1] = coords.windowOf(k);
                const key = keyOf(k);
                marks.push({
                  ...radialColumnBarMark(
                    { cx, cy },
                    inner,
                    y(v),
                    a0,
                    a1,
                    curved,
                    gradient,
                    color,
                    categoryAt.get(k)!.id,
                  ),
                  ...(key !== undefined ? { selectKeys: [key] } : {}),
                });
              });
              shapeOf = (k) => {
                const v = d.values[k]!;
                if (!drawn(v)) return null;
                const [a0, a1] = coords.windowOf(k);
                return {
                  arc: {
                    cx: r2(cx),
                    cy: r2(cy),
                    r0: r2(inner),
                    r1: r2(y(v)),
                    a0: a0 * DEG,
                    a1: a1 * DEG,
                  },
                };
              };
            }
            for (let k = 0; k < n; k++) {
              const target = categoryAt.get(k)!;
              const v = d.values[k]!;
              const span = low ? [low[k]!, v] : [v];
              const entries = [
                ...(target.entries ?? []),
                {
                  label: layer.name,
                  text: span.every(Number.isFinite)
                    ? span.map((x) => input.formatValue(x)).join(" – ")
                    : "–",
                  series: color,
                },
              ];
              target.entries = entries;
              const key = keyOf(k);
              const shape = key === undefined ? null : shapeOf(k);
              if (key !== undefined && shape)
                target.parts = [
                  ...(target.parts ?? []),
                  {
                    selectKey: key,
                    series: entries.length - 1,
                    z: order,
                    ...shape,
                  },
                ];
            }
          }
          // 방향키 순서 — 범주 대상 뒤에 그 범주의 점 레이어 대상 (breakdown §6.1). 범주 대상이 없으면 base 뒤에 차례로.
          if (categoryAt.size === 0)
            return {
              under,
              marks,
              targets: [...targets, ...pointTargets.map((p) => p.target)],
            };
          const ordered: ChartTarget[] = [];
          const categoryOf = new Map<ChartTarget, number>();
          for (const [k, t] of categoryAt) categoryOf.set(t, k);
          for (const t of targets) {
            ordered.push(t);
            const k = categoryOf.get(t);
            if (k !== undefined)
              for (const p of pointTargets)
                if (p.k === k) ordered.push(p.target);
          }
          return { under, marks, targets: ordered };
        },
      };
    },
  };
}
