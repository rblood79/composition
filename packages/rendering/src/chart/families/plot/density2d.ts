/**
 * ADR-352 Phase 6 — 2D Density: 두 수의 관계를 정규 커널 밀도의 등고면으로. 묶음마다 자기 유효 표본 수로 나누고, 모든 묶음이
 * 같은 단계 (가장 높은 밀도 기준) 를 쓴다. 등고면은 추정값이고 고를 수 있는 것은 원래 표본의 점뿐이다.
 */
import { chartColorStepsMax } from "../../chartKinds";
import { circlePath } from "../../marks/dots";
import { chartSelecting } from "../../selection";
import { markSelectTargets } from "../../selectionPaint";
import { r2 } from "../../scales";
import type { ChartRow, ChartTarget, Mark, Rect } from "../../types";
import {
  hiddenEmptyScene,
  invalidScene,
  sceneOf,
  seriesLegend,
  type CategoryContext,
} from "../category/common";
import {
  fieldKey,
  numberOption,
  readLabel,
  readNumber,
  requireField,
} from "../fields";
import {
  contourRings,
  defaultBandwidth,
  densityGrid,
  type Point,
} from "./contour";
import {
  axisName,
  excluded,
  extent,
  plainNumber,
  planeGroups,
  planeOf,
  nearTo,
  thinned,
  type Span,
} from "./plane";

const LEVELS = 6;
/** 대역폭 하나를 나누는 격자 칸 수 — 상한에 닿으면 칸이 커진다. */
const CELLS_PER_BANDWIDTH = 5;
const MAX_CELLS = 160;
/** 대역폭보다 칸이 크면 거칠다고 알린다. */
const COARSE = 1.5;
/** 가운데 (모든 단계가 겹친 곳) 의 진하기. */
const TOP_OPACITY = 0.62;
const DOT_RADIUS = 2;
/** 점의 불투명도 (참조 `density-default`). */
const DOT_OPACITY = 0.7;

interface Sample {
  row: number;
  x: number;
  y: number;
}
interface Estimate {
  spans: [Span, Span];
  coarse: boolean;
  /** 묶음마다 — 단계별 고리, 가장 높은 자리. */
  groups: { rings: Point[][][]; peak: Point }[];
}

const cache = new WeakMap<readonly ChartRow[], Map<string, Estimate>>();

function estimate(
  sets: readonly (readonly Sample[])[],
  bandwidth: Point,
  levels: number,
): Estimate {
  const axis = (of: (s: Sample) => number, h: number) => {
    const [lo, hi] = extent(sets.flatMap((set) => set.map(of)));
    // 커널이 0 에 가까워지는 데까지 — 등고선이 격자 끝에서 잘리지 않는다.
    const from = lo - 4 * h;
    const reach = hi - lo + 8 * h;
    const cells = Math.min(
      MAX_CELLS,
      Math.ceil((reach / h) * CELLS_PER_BANDWIDTH),
    );
    const step = reach / cells;
    // 축은 표본 + 대역폭 1.5 배, 음수가 없는 값은 0 에서 멈춘다.
    const start = lo >= 0 ? Math.max(0, lo - 1.5 * h) : lo - 1.5 * h;
    return {
      from,
      step,
      n: cells + 1,
      span: [start, hi + 1.5 * h] as Span,
      coarse: step > h / COARSE,
    };
  };
  const x = axis((s) => s.x, bandwidth[0]);
  const y = axis((s) => s.y, bandwidth[1]);
  const frame = {
    x0: x.from,
    y0: y.from,
    dx: x.step,
    dy: y.step,
    nx: x.n,
    ny: y.n,
  };
  const grids = sets.map((set) =>
    densityGrid(
      // (더하는 순서를 값으로 정한다 — 행을 섞어도 등고선이 같다.)
      set
        .map((s): Point => [s.x, s.y])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1]),
      bandwidth,
      frame,
    ),
  );
  let top = 0;
  const peaks = grids.map(({ values }) => {
    let at = 0;
    values.forEach((v, k) => {
      if (v > values[at]!) at = k;
    });
    top = Math.max(top, values[at]!);
    return [
      x.from + (at % x.n) * x.step,
      y.from + Math.floor(at / x.n) * y.step,
    ] as Point;
  });
  return {
    spans: [x.span, y.span],
    coarse: x.coarse || y.coarse,
    groups: grids.map((grid, g) => ({
      peak: peaks[g]!,
      rings: Array.from({ length: levels }, (_, i) =>
        contourRings(grid, (top * (i + 0.5)) / levels),
      ),
    })),
  };
}

/** 두 상자가 겹치는 곳. */
const overlap = (a: Rect, b: Rect): Rect => {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    w: r2(Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x)),
    h: r2(Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y)),
  };
};

export function density2dScene(given: CategoryContext) {
  let ctx = given;
  const { props, rows, input } = ctx;
  const xKey = requireField(input, "X", props.dimension);
  const yKey = requireField(input, "Y", props.metric);
  for (const [name, own] of [
    ["bandwidth", props.bandwidth],
    ["bandwidthY", props.bandwidthY],
  ] as const)
    if (own !== undefined && !(Number.isFinite(own) && own > 0))
      input.error(
        "bandwidth.invalid",
        `${name} must be greater than 0`,
        String(own),
      );
  if (!input.ok || xKey === null || yKey === null) return invalidScene(ctx);
  const { groups, legend: items, groupOf } = planeGroups(ctx, rows);
  const samples = new Map<string, Sample[]>();
  const all: Sample[] = [];
  let missing = 0;
  rows.forEach((own, row) => {
    const x = readNumber(own, xKey);
    const y = readNumber(own, yKey);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      missing++;
      return;
    }
    const key = groupOf(own);
    const set = samples.get(key);
    const sample = { row, x, y };
    if (set) set.push(sample);
    else samples.set(key, [sample]);
    all.push(sample);
  });
  excluded(ctx, missing, "have no position");
  const drawn = groups.flatMap((group) => {
    const set = samples.get(group.key);
    return set ? [{ ...group, set }] : [];
  });
  if (drawn.length === 0 || ctx.frame.outer.w <= 0 || ctx.frame.outer.h <= 0)
    return hiddenEmptyScene(ctx, items);

  const levels = Math.round(
    numberOption(props.colorSteps, LEVELS, 2, chartColorStepsMax("density2d")),
  );
  // 대역폭은 숨긴 묶음까지 든 전체 표본에서 — 숨겨도 남은 묶음의 모양이 바뀌지 않는다. 묶음이 여럿이면 묶음 안의 퍼짐.
  const wide = (of: (s: Sample) => number) => {
    let sum = 0;
    for (const set of samples.values())
      sum += defaultBandwidth(set.map(of)) * set.length;
    return sum / all.length;
  };
  const bandwidth: Point = [
    props.bandwidth ?? wide((s) => s.x),
    props.bandwidthY ?? wide((s) => s.y),
  ];
  const key = JSON.stringify([
    xKey,
    yKey,
    fieldKey(props.color),
    drawn.map((group) => group.key),
    bandwidth,
    levels,
  ]);
  let known = cache.get(rows);
  if (!known) cache.set(rows, (known = new Map()));
  let model = known.get(key);
  if (!model) {
    if (known.size > 8) known.clear();
    model = estimate(
      drawn.map((group) => group.set),
      bandwidth,
      levels,
    );
    known.set(key, model);
  }
  if (model.coarse)
    input.warning(
      "budget.gridCoarse",
      "the bandwidth is too small for the grid: contours are coarse",
      `${MAX_CELLS}`,
    );

  const placed = seriesLegend(ctx, items);
  ctx = placed.ctx;
  const { plot, x, y, axes } = planeOf(ctx, {
    x: model.spans[0],
    y: model.spans[1],
    formatX: plainNumber,
    formatY: input.formatValue,
    legend: placed.legend?.position,
  });
  const marks: Mark[] = [];
  const targets: ChartTarget[] = [];
  const opacity = 1 - (1 - TOP_OPACITY) ** (1 / levels);
  const dots = props.showDots === true;
  const inside = (box: Rect) =>
    box.x >= plot.x &&
    box.y >= plot.y &&
    box.x + box.w <= plot.x + plot.w &&
    box.y + box.h <= plot.y + plot.h;
  const nameX = axisName(props.dimension, "category", "X");
  const nameY = axisName(props.metric, "value", "Y");
  drawn.forEach((group, g) => {
    const { rings, peak } = model.groups[g]!;
    const id = `density-${JSON.stringify(group.key)}`;
    // 고른 점이 이 묶음에 없으면 등고면도 옅어진다.
    const unit = markSelectTargets(
      props,
      dots ? group.set.map((s) => `point-${s.row}`) : [id],
    );
    let outline = "";
    for (const own of rings) {
      if (own.length === 0) continue;
      let [left, top, right, bottom] = [
        Infinity,
        Infinity,
        -Infinity,
        -Infinity,
      ];
      const d = own
        .map(
          (ring) =>
            `M${ring
              .map(([vx, vy]) => {
                const px = r2(x(vx));
                const py = r2(y(vy));
                left = Math.min(left, px);
                right = Math.max(right, px);
                top = Math.min(top, py);
                bottom = Math.max(bottom, py);
                return `${px},${py}`;
              })
              .join("L")}Z`,
        )
        .join("");
      outline ||= d;
      const whole = {
        x: left,
        y: top,
        w: r2(right - left),
        h: r2(bottom - top),
      };
      const cut = !inside(whole);
      const bbox = cut ? overlap(whole, plot) : whole;
      marks.push({
        kind: "path",
        d,
        bbox,
        fillRule: "evenodd",
        fillSeries: group.series,
        fillOpacity: r2(opacity),
        strokeSeries: group.series,
        strokeWidth: 1,
        strokeOpacity: 0.4,
        ...(cut ? { clip: plot } : {}),
        // (점을 가리키면 등고면은 물러난다.)
        focus: dots ? [] : [id],
        rest: "restContour",
        ...unit,
      });
    }
    if (dots) return;
    // 점을 끄면 가리키는 것은 묶음 하나다.
    targets.push({
      id,
      x: r2(x(peak[0])),
      y: r2(y(peak[1])),
      ...(outline ? { path: outline } : {}),
      rows: group.set.map((s) => s.row),
      title: group.name || "Density",
      entries: [
        {
          label: "Points",
          text: plainNumber(group.set.length),
          series: group.series,
        },
        {
          label: `Densest ${nameX}`,
          text: plainNumber(nearTo(peak[0], (x.domain[1] - x.domain[0]) / 100)),
        },
        {
          label: `Densest ${nameY}`,
          text: input.formatValue(
            nearTo(peak[1], (y.domain[1] - y.domain[0]) / 100),
          ),
        },
      ],
    });
  });
  if (dots) {
    const radius = numberOption(props.dotRadius, DOT_RADIUS, 1, 20);
    const label = fieldKey(props.labelField);
    const shown = thinned(
      ctx,
      drawn.flatMap((group) => group.set.map((s) => ({ ...s, group }))),
    );
    // 점마다 표식을 두는 것은 고르거나 가리켜 밝힐 만큼 적을 때 — 많으면 묶음마다 하나로 잇는다.
    const each =
      chartSelecting(props) || shown.length <= ctx.metrics.markBudget;
    const union = new Map<number, string[]>();
    for (const { row, x: vx, y: vy, group } of shown) {
      const cx = r2(x(vx));
      const cy = r2(y(vy));
      const id = `point-${row}`;
      const d = circlePath(cx, cy, radius);
      if (each)
        marks.push({
          kind: "path",
          brighten: [id],
          focus: [id],
          d,
          bbox: {
            x: r2(cx - radius),
            y: r2(cy - radius),
            w: radius * 2,
            h: radius * 2,
          },
          fillSeries: group.series,
          fillOpacity: DOT_OPACITY,
        });
      else union.set(group.series, [...(union.get(group.series) ?? []), d]);
      const name = label === null ? "" : readLabel(rows[row]!, label);
      targets.push({
        id,
        x: cx,
        y: cy,
        dotR: radius,
        points: [{ x: cx, y: cy, series: group.series, si: 0 }],
        rows: [row],
        title:
          name || group.name || `${plainNumber(vx)}, ${input.formatValue(vy)}`,
        entries: [
          { label: nameX, text: plainNumber(vx), series: group.series },
          { label: nameY, text: input.formatValue(vy) },
        ],
      });
    }
    for (const [series, paths] of union)
      marks.push({
        kind: "path",
        d: paths.join(""),
        bbox: plot,
        focus: [],
        fillSeries: series,
        fillOpacity: DOT_OPACITY,
      });
  }
  return sceneOf(ctx, { marks, axes, legend: placed.legend, targets });
}
