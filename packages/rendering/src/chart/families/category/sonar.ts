/**
 * Sonar — 가운데 선에서 위 · 아래로 갈라지는 얇은 막대 (reaviz `SonarChart` — 사용자 「새 종류 추가」 2026-12-01).
 *
 * reaviz 그대로 옮긴 것: `StackedBarChart` `type="stackedDiverging"` — 첫 시리즈는 위, 둘째 시리즈는 아래 (값의 크기만 —
 * 툴팁도 `Math.abs`), 막대 폭 1px (`Bar` `width={1}` — 칸 가운데), 최소 길이 1px (`minHeight={1}`), 끝 선 없음, 축 ·
 * 격자 · 여백 없음, 한 색 (첫 팔레트 색). 칠 gradient — 위 막대 5 % 0.7 → 90 % 1 (아래 → 위), 아래 막대 5 % 1 → 90 %
 * 0.7 (아래 → 위) 라 둘 다 가운데 선 쪽이 옅다.
 *
 * 값 범위 = [−가장 큰 아래 값, 가장 큰 위 값] (d3 `stackOffsetDiverging`), 칸 = 범주 band (안쪽 틈 10 %). 셋째 이후
 * 시리즈는 읽지 않는다 (진단).
 */
import { linearScale, r2 } from "../../scales";
import type {
  ChartTarget,
  ChartTargetPart,
  Mark,
  PathFillGradient,
} from "../../types";
import { requireField } from "../fields";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  type CategoryContext,
} from "./common";
import { columnsMode, partsOf, seriesTable, type SeriesTable } from "./lines";
import { markSelectKeys } from "../../selectionPaint";

/** 막대 폭 px (reaviz `SonarChart` `Bar width={1}`) · 최소 길이 (`minHeight={1}`). */
export const SONAR_BAR_WIDTH = 1;
export const SONAR_MIN_LENGTH = 1;

const UP_STOPS: PathFillGradient["stops"] = [
  { offset: 0.05, opacity: 0.7 },
  { offset: 0.9, opacity: 1 },
];
const DOWN_STOPS: PathFillGradient["stops"] = [
  { offset: 0.05, opacity: 1 },
  { offset: 0.9, opacity: 0.7 },
];

export interface SonarModel {
  categories: string[];
  /** 위 · 아래 시리즈 이름 */
  names: [string, string];
  up: number[];
  down: number[];
  /** 두 시리즈에 유한한 값이 하나라도 있는가 (전부 결측이면 No data — 0 막대로 그리지 않는다) */
  hasValues: boolean;
  /** ADR-327 Phase 2 — 범주 `k` 의 위 (0) · 아래 (1) 막대의 선택 key (선택을 켠 Chart 만). */
  keyOf?: SeriesTable["keyOf"];
  /** ADR-327 Phase 2 — 범주 `k` 의 원본 행 (`SeriesTable.rowsOf`). */
  rowsOf: SeriesTable["rowsOf"];
}

export function sonarModel(ctx: CategoryContext): SonarModel | null {
  const { props, input } = ctx;
  requireField(input, "Category", props.dimension);
  if (!columnsMode(ctx)) requireField(input, "Value", props.metric);
  if (!input.ok) return null;
  // 두 시리즈만 그린다 — 펼치기 전에 자른다 (희소 격자가 N × N 이 되지 않게).
  const table = seriesTable(ctx, ctx.props.metric, { maxSeries: 2 });
  if (table.total > 2)
    input.warning(
      "budget.tooManySeries",
      `only the first two series are drawn (${table.total})`,
      String(table.total),
    );
  const nk = table.categories.length;
  const at = (s: number) =>
    Array.from({ length: nk }, (_, k) => {
      const v = table.values[s]?.[k];
      return Number.isFinite(v) ? Math.abs(v as number) : NaN;
    });
  return {
    categories: table.categories.map(String),
    names: [table.names[0] ?? "", table.names[1] ?? ""],
    up: at(0),
    down: at(1),
    hasValues: table.hasValues,
    ...(table.keyOf ? { keyOf: table.keyOf } : {}),
    rowsOf: table.rowsOf,
  };
}

export function sonarScene(ctx: CategoryContext) {
  const model = sonarModel(ctx);
  if (model === null) return invalidScene(ctx);
  const { outer } = ctx.frame;
  const n = model.categories.length;
  if (n === 0 || outer.w <= 0 || outer.h <= 0 || !model.hasValues)
    return noDataScene(ctx);
  const { input } = ctx;
  let top = 0;
  let bottom = 0;
  for (const v of model.up) if (Number.isFinite(v) && v > top) top = v;
  for (const v of model.down) if (Number.isFinite(v) && v > bottom) bottom = v;
  // 실제 범위 — 한쪽만 0 이면 그쪽은 0 에서 끝 (없는 범위를 만들지 않는다), 둘 다 0 일 때만 가운데 선 (± 1).
  const domain: [number, number] =
    top === 0 && bottom === 0 ? [-1, 1] : [-bottom, top];
  const y = linearScale(domain, [outer.y + outer.h, outer.y]);
  const zero = y(0);
  // band — 안쪽 틈 10 % (reaviz `BarSeries` `padding` 기본), 막대는 칸 가운데 1px.
  const step = outer.w / n;
  // 0 기준선 — 위 · 아래 두 값의 출발점.
  const marks: Mark[] = [
    {
      kind: "line",
      x1: r2(outer.x),
      y1: r2(zero),
      x2: r2(outer.x + outer.w),
      y2: r2(zero),
      role: "axis",
    },
  ];
  const targets: ChartTarget[] = [];
  for (let k = 0; k < n; k++) {
    const cx = outer.x + step * k + step / 2;
    const x = r2(cx - SONAR_BAR_WIDTH / 2);
    const id = `col-${k}`;
    const parts: ChartTargetPart[] = [];
    const bar = (value: number, up: boolean) => {
      if (!Number.isFinite(value)) return;
      const len = Math.max(
        SONAR_MIN_LENGTH,
        Math.abs(y(up ? value : -value) - zero),
      );
      const y0 = up ? zero - len : zero;
      const box = { x, y: r2(y0), w: SONAR_BAR_WIDTH, h: r2(len) };
      const key = model.keyOf?.(k, up ? 0 : 1);
      if (key !== undefined)
        parts.push({ selectKey: key, series: up ? 0 : 1, rect: box });
      marks.push({
        kind: "rect",
        brighten: [id],
        // (ADR-327 Phase 2-e — 막대 = 칸 하나: 부분 key 와 같은 값.)
        ...markSelectKeys(ctx.props, [key]),
        ...box,
        seriesIndex: 0,
        // 아래 → 위 방향 gradient (reaviz `Gradient` vertical — y1 100 % → y2 0 %).
        fillGradient: {
          x1: box.x,
          y1: r2(box.y + box.h),
          x2: box.x,
          y2: box.y,
          stops: up ? UP_STOPS : DOWN_STOPS,
        },
      });
    };
    bar(model.up[k], true);
    bar(model.down[k], false);
    const entries = [
      ...(Number.isFinite(model.up[k])
        ? [
            {
              label: model.names[0] || "Up",
              text: input.formatValue(model.up[k]),
              series: 0,
            },
          ]
        : []),
      ...(Number.isFinite(model.down[k])
        ? [
            {
              label: model.names[1] || "Down",
              text: input.formatValue(model.down[k]),
              series: 0,
            },
          ]
        : []),
    ];
    targets.push({
      id,
      x: r2(cx),
      y: r2(zero),
      // 히트 = 칸 전체 높이 (1px 막대만으로는 가리키기 어렵다 — reaviz `TooltipArea` 도 칸 단위).
      rect: {
        x: r2(outer.x + step * k),
        y: r2(outer.y),
        w: r2(step),
        h: r2(outer.h),
      },
      rows: model.rowsOf(k),
      ...partsOf(parts),
      title: model.categories[k],
      entries,
    });
  }
  return sceneOf(ctx, { marks, targets });
}
