/**
 * ADR-352 Phase 6 — ECDF (누적 분포): 값 x 이하인 표본의 비율. 묶음마다 자기 유효 표본 수가 분모이고, 같은 값은 한 번에 오르는
 * 오른쪽 연속 계단이다. 표식 하나 = 같은 값의 묶음 하나.
 */
import { markSelectTargets } from "../../selectionPaint";
import { r2 } from "../../scales";
import type { ChartProps, ChartRow, ChartTarget, Mark } from "../../types";
import {
  hiddenEmptyScene,
  invalidScene,
  sceneOf,
  seriesLegend,
  type CategoryContext,
} from "../category/common";
import { numberList, numberOption, readNumber, requireField } from "../fields";
import {
  excluded,
  extent,
  percentText,
  planeGroups,
  planeOf,
  type PlaneGroup,
} from "./plane";

const LINE_WIDTH = 2;
const FILL_OPACITY = 0.1;
/** 여러 선에서 점 하나가 잡히는 거리. */
const REACH = 32;

export interface EcdfStep {
  value: number;
  /** 이 값 이하의 표본 수. */
  count: number;
  /** 이 값인 행. */
  rows: number[];
}

/** 표본 → 계단 (값 오름차순). 숫자가 아닌 값은 표본이 아니다. */
export function ecdfSteps(
  values: readonly (readonly [value: number, row: number])[],
): EcdfStep[] {
  const steps: EcdfStep[] = [];
  let count = 0;
  for (const [value, row] of values
    .filter(([v]) => Number.isFinite(v))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    count++;
    const last = steps.at(-1);
    if (last?.value === value) {
      last.count = count;
      last.rows.push(row);
    } else steps.push({ value, count, rows: [row] });
  }
  return steps;
}

/** 목표 비율 (0 ~ 100) 에 처음 닿는 계단. */
export function ecdfQuantile(
  steps: readonly EcdfStep[],
  percent: number,
): EcdfStep | undefined {
  const total = steps.at(-1)?.count ?? 0;
  return steps.find((step) => step.count * 100 >= percent * total - 1e-9);
}

const percentilesOf = (props: ChartProps) =>
  [...new Set(numberList(props.percentiles))]
    .filter((p) => p > 0 && p <= 100)
    .sort((a, b) => b - a);

export function ecdfScene(given: CategoryContext) {
  let ctx = given;
  const { props, rows, input } = ctx;
  const metric = requireField(input, "Value", props.metric);
  if (!input.ok || metric === null) return invalidScene(ctx);
  const { groups, legend: items, groupOf } = planeGroups(ctx, rows);
  const samples = new Map<string, [number, number][]>();
  let missing = 0;
  rows.forEach((row: ChartRow, i) => {
    const value = readNumber(row, metric);
    if (!Number.isFinite(value)) {
      missing++;
      return;
    }
    const key = groupOf(row);
    const own = samples.get(key);
    if (own) own.push([value, i]);
    else samples.set(key, [[value, i]]);
  });
  excluded(ctx, missing, "have no value");
  const lines: (PlaneGroup & { steps: EcdfStep[]; total: number })[] =
    groups.flatMap((group) => {
      const steps = ecdfSteps(samples.get(group.key) ?? []);
      return steps.length
        ? [{ ...group, steps, total: steps.at(-1)!.count }]
        : [];
    });
  if (lines.length === 0 || ctx.frame.outer.w <= 0 || ctx.frame.outer.h <= 0)
    return hiddenEmptyScene(ctx, items);

  const placed = seriesLegend(ctx, items);
  ctx = placed.ctx;
  const { plot, x, y, axes } = planeOf(ctx, {
    x: extent(
      lines.flatMap(({ steps }) => [steps[0]!.value, steps.at(-1)!.value]),
    ),
    y: [0, 1],
    formatX: input.formatValue,
    formatY: percentText,
    inset: 0,
    legend: placed.legend?.position,
  });
  const { fontSize } = ctx.frame;
  const [x0, x1] = [plot.x, plot.x + plot.w];
  const [y0, y1] = [plot.y, plot.y + plot.h];
  const percentiles = percentilesOf(props);
  const marks: Mark[] = [];
  const labels: Mark[] = [];
  let used = -Infinity;
  for (const p of percentiles) {
    const at = r2(y(p / 100));
    labels.push({
      kind: "line",
      x1: x0,
      y1: at,
      x2: x1,
      y2: at,
      role: "reference",
      dash: [3, 3],
    });
    // 이름은 선 위 오른쪽 끝 — 위쪽 자리가 모자라면 선 아래, 앞 이름과 겹치면 적지 않는다.
    const above = at - fontSize * 0.7;
    const middle = above - fontSize / 2 < y0 ? at + fontSize * 0.7 : above;
    if (middle - used < fontSize || plot.w < fontSize * 6) continue;
    used = middle;
    labels.push({
      kind: "text",
      x: r2(x1 - 2),
      y: r2(middle),
      text: `p${p}`,
      anchor: "end",
      baseline: "middle",
      role: "tick",
    });
  }

  const single = lines.length === 1;
  const most = props.everyTarget
    ? Infinity
    : Math.max(24, Math.floor(plot.w / (single ? 2 : 4)));
  const targets: ChartTarget[] = [];
  const width = numberOption(props.lineWidth, LINE_WIDTH, 0.5, 12);
  for (const line of lines) {
    const { steps, total, series } = line;
    // 계단 path — 같은 화면 칸 (0.5px) 의 계단은 마지막 높이 하나로 잇는다.
    let d = `M${r2(x0)},${r2(y1)}`;
    let from = -Infinity;
    steps.forEach((step, i) => {
      const next = steps[i + 1];
      if (next && x(next.value) - from < 0.5) return;
      from = x(step.value);
      d += `H${r2(from)}V${r2(y(step.count / total))}`;
    });
    d += `H${r2(x1)}`;
    const reached = new Map<EcdfStep, string[]>();
    for (const p of [...percentiles].reverse()) {
      const step = ecdfQuantile(steps, p);
      if (step) reached.set(step, [...(reached.get(step) ?? []), `p${p}`]);
    }
    const every = Math.max(1, Math.ceil(steps.length / most));
    const kept = steps.filter(
      (step, i) =>
        i % every === 0 || i === steps.length - 1 || reached.has(step),
    );
    const ids = kept.map(
      (step) => `step-${JSON.stringify([line.key, step.value])}`,
    );
    kept.forEach((step, i) => {
      const px = r2(x(step.value));
      const share = step.count / total;
      const right = i + 1 < kept.length ? x(kept[i + 1]!.value) : x1;
      const left = i === 0 ? x0 : px;
      targets.push({
        id: ids[i]!,
        x: px,
        y: r2(y(share)),
        // 선이 하나면 그 값부터 다음 값까지가 이 계단이다.
        ...(single
          ? { rect: { x: left, y: y0, w: r2(right - left), h: plot.h } }
          : { reach: REACH }),
        guide: { y0, y1, solid: true },
        points: [{ x: px, y: r2(y(share)), series, si: 0 }],
        rows: step.rows,
        title: `≤ ${input.formatValue(step.value)}`,
        entries: [
          {
            label: line.name || "Share",
            text: percentText(share),
            series,
          },
          { label: "At or below", text: `${step.count} / ${total}` },
          ...(reached.has(step)
            ? [{ label: "Percentile", text: reached.get(step)!.join(", ") }]
            : []),
        ],
        item: {
          ...(line.name ? { group: line.key } : {}),
          value: step.value,
          share,
          count: step.count,
          total,
        },
      });
    });
    const bbox = { x: x0, y: y0, w: plot.w, h: plot.h };
    const area = single && props.fillArea !== false;
    marks.push({
      kind: "path",
      d: area ? `${d}V${r2(y1)}H${r2(x0)}Z` : d,
      bbox,
      ...(area
        ? { fillSeries: series, fillOpacity: FILL_OPACITY, strokeD: d }
        : {}),
      strokeSeries: series,
      strokeWidth: width,
      ...(single ? {} : { focus: ids }),
      ...markSelectTargets(props, ids),
    });
  }
  return sceneOf(ctx, {
    marks: [
      ...labels.filter((m) => m.kind === "line"),
      ...marks,
      ...labels.filter((m) => m.kind === "text"),
    ],
    axes,
    legend: placed.legend,
    targets,
  });
}
