/**
 * ADR-352 Phase 6 — Hexbin: 점을 육각 칸에 모아 건수 · 합 · 평균을 색 단계로 보인다. 격자는 두 축을 푼 화면 좌표의 정육각형이고
 * 원점은 두 축의 시작점이다. 점 하나는 가장 가까운 중심 하나에만 든다 (거리가 같으면 격자 좌표의 사전순).
 */
import { chartEmphasisOn } from "../../hoverKinds";
import { r2 } from "../../scales";
import { chartSelecting } from "../../selection";
import type {
  ChartLegendPosition,
  ChartTarget,
  Mark,
  PathMark,
} from "../../types";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  seriesLegend,
  type CategoryContext,
} from "../category/common";
import { fieldKey, numberOption, readNumber, requireField } from "../fields";
import { stepScale } from "../steps";
import {
  axisName,
  excluded,
  extent,
  nearTo,
  percentText,
  plainNumber,
  planeOf,
  rounded,
  type Span,
} from "./plane";

const ROOT3 = Math.sqrt(3);
/** 거리가 같다고 보는 차이 (px²) — 좌표 계산의 끝자리. */
const TIE = 1e-7;
/** 칸 사이의 틈. */
const GAP = 1.2;

export type HexCell = readonly [column: number, row: number];

/** 가장 가까운 육각 중심 — 중심 (col, row) = ((col + (홀수 줄이면 ½)) · √3 · r, row · 1.5 · r). */
export function nearestHex(px: number, py: number, radius: number): HexCell {
  const dx = ROOT3 * radius;
  const dy = 1.5 * radius;
  let best: HexCell = [0, 0];
  let least = Infinity;
  const line = Math.floor(py / dy);
  for (let row = line; row <= line + 1; row++) {
    const shift = row % 2 ? 0.5 : 0;
    const first = Math.floor(px / dx - shift);
    for (let col = first; col <= first + 1; col++) {
      const far = (px - (col + shift) * dx) ** 2 + (py - row * dy) ** 2;
      const same = Math.abs(far - least) <= TIE;
      const before = col < best[0] || (col === best[0] && row < best[1]);
      if (same ? !before : far > least) continue;
      best = [col, row];
      least = Math.min(least, far);
    }
  }
  return best;
}

export interface HexStat {
  /** 위치가 있는 행. */
  rows: number[];
  /** 측정값이 있는 행의 수 · 합. */
  measured: number;
  sum: number;
}

/** 칸마다의 행 · 분모 · 합. `measure` 가 NaN 이면 건수에만 든다. */
export function binHexes(
  points: readonly {
    row: number;
    px: number;
    py: number;
    measure: number;
  }[],
  radius: number,
): Map<string, HexStat & { cell: HexCell }> {
  const cells = new Map<string, HexStat & { cell: HexCell }>();
  for (const { row, px, py, measure } of points) {
    const cell = nearestHex(px, py, radius);
    const id = cell.join(",");
    let own = cells.get(id);
    if (!own) cells.set(id, (own = { cell, rows: [], measured: 0, sum: 0 }));
    own.rows.push(row);
    if (Number.isFinite(measure)) {
      own.measured++;
      own.sum += measure;
    }
  }
  return cells;
}

const hexPath = (cx: number, cy: number, radius: number) => {
  const w = (radius * ROOT3) / 2;
  const h = radius / 2;
  const at = (x: number, y: number) => `${r2(cx + x)},${r2(cy + y)}`;
  return `M${at(0, -radius)}L${at(w, -h)}L${at(w, h)}L${at(0, radius)}L${at(-w, h)}L${at(-w, -h)}Z`;
};

export function hexbinScene(given: CategoryContext) {
  let ctx = given;
  const { props, rows, input } = ctx;
  const xKey = requireField(input, "X", props.dimension);
  const yKey = requireField(input, "Y", props.metric);
  const stat =
    props.cellStat === "sum" || props.cellStat === "mean"
      ? props.cellStat
      : "count";
  const measureKey =
    stat === "count"
      ? fieldKey(props.sizeField)
      : requireField(input, "Measure", props.sizeField);
  if (!input.ok || xKey === null || yKey === null) return invalidScene(ctx);
  const points: { row: number; x: number; y: number; measure: number }[] = [];
  rows.forEach((own, row) => {
    const x = readNumber(own, xKey);
    const y = readNumber(own, yKey);
    if (Number.isFinite(x) && Number.isFinite(y))
      points.push({ row, x, y, measure: readNumber(own, measureKey) });
  });
  excluded(ctx, rows.length - points.length, "have no position");
  const { outer } = ctx.frame;
  if (points.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);

  const radius = numberOption(
    props.hexSize,
    Math.min(14, Math.max(5, Math.round(Math.sqrt(outer.w * outer.h) / 38))),
    4,
    60,
  );
  // 값 형식은 색이 나타내는 수치에 — 건수를 세면 세로 값에 건다.
  const valued = stat === "count" ? plainNumber : input.formatValue;
  const stats = (cells: ReturnType<typeof binHexes>) =>
    [...cells.values()].map((own) => ({
      ...own,
      mean: own.measured ? own.sum / own.measured : NaN,
      value:
        stat === "count"
          ? own.rows.length
          : own.measured
            ? stat === "sum"
              ? own.sum
              : own.sum / own.measured
            : NaN,
    }));
  const spanX = extent(points.map((p) => p.x));
  const spanY = extent(points.map((p) => p.y));
  const planeIn = (side?: ChartLegendPosition) =>
    planeOf(ctx, {
      x: spanX,
      y: spanY,
      formatX: plainNumber,
      formatY: stat === "count" ? input.formatValue : plainNumber,
      inset: radius,
      legend: side,
    });
  const binned = (plane: ReturnType<typeof planeOf>) =>
    stats(
      binHexes(
        points.map((p) => ({
          row: p.row,
          px: plane.x(p.x) - plane.x.range[0],
          py: plane.y.range[0] - plane.y(p.y),
          measure: p.measure,
        })),
        radius,
      ),
    );
  const scaleOf = (cells: ReturnType<typeof stats>) =>
    stepScale(
      props,
      cells.map((own) => own.value),
      stat === "count",
    );
  // (범례의 경계만 짧게 적는다 — 툴팁 · 표의 값은 형식 설정이 정한다.)
  const text = (value: number) => valued(rounded(value));
  let plane = planeIn();
  let cells = binned(plane);
  let scale = scaleOf(cells);
  let legend = null;
  // 범례의 글자는 칸의 값에서 나오고 칸은 범례를 뗀 자리에서 나온다 — 자리가 더 바뀌지 않을 때까지 (많아야 세 번).
  if (props.showLegend)
    for (let turn = 0; turn < 3; turn++) {
      const placed = seriesLegend(given, scale.legend(text));
      legend = placed.legend;
      const [was, now] = [ctx.frame.outer, placed.ctx.frame.outer];
      if (turn > 0 && was.w === now.w && was.h === now.h) break;
      ctx = placed.ctx;
      plane = planeIn(legend?.position);
      cells = binned(plane);
      scale = scaleOf(cells);
    }
  const marks: Mark[] = [];
  const targets: ChartTarget[] = [];
  const nameX = axisName(props.dimension, "category", "X");
  const nameY = axisName(props.metric, "value", "Y");
  const drawn = radius - GAP / 2;
  const half = (drawn * ROOT3) / 2;
  const [ox] = plane.x.range;
  const [oy] = plane.y.range;
  const back = (px: number, axis: typeof plane.x) => {
    const [r0, r1] = axis.range;
    const [d0, d1] = axis.domain;
    return d0 + ((px - r0) / (r1 - r0)) * (d1 - d0);
  };
  /** 칸 가운데의 값 — 가장자리 칸의 가운데는 데이터 밖일 수 있어 범위 안으로. */
  const middle = (
    px: number,
    axis: typeof plane.x,
    [lo, hi]: Span,
    each: number,
  ) =>
    nearTo(
      Math.min(hi, Math.max(lo, back(px, axis))),
      Math.abs(back(px + each, axis) - back(px, axis)),
    );
  cells.sort((a, b) => b.cell[1] - a.cell[1] || a.cell[0] - b.cell[0]);
  for (const own of cells) {
    const [col, row] = own.cell;
    const cx = ox + (col + (row % 2 ? 0.5 : 0)) * ROOT3 * radius;
    const cy = oy - row * 1.5 * radius;
    // 칸의 이름은 자리가 아니라 든 표본이다 — 크기가 바뀌어 격자가 달라져도 그 표본이 든 칸을 가리킨다.
    const first = own.rows.reduce((a, b) => Math.min(a, b));
    const id = `hex-${first}`;
    const known = Number.isFinite(own.value);
    const step = known ? scale.stepOf(own.value) : -1;
    const mark: PathMark = {
      kind: "path",
      brighten: [id],
      focus: [id],
      d: hexPath(cx, cy, drawn),
      bbox: {
        x: r2(cx - half),
        y: r2(cy - drawn),
        w: r2(half * 2),
        h: r2(drawn * 2),
      },
      // (측정값이 없는 칸 — 빈 칸 색.)
      fillPaint: known ? scale.paint(step) : "step-0",
      ...(known ? { legendKey: step } : {}),
    };
    marks.push(mark);
    const x = middle(cx, plane.x, spanX, ROOT3 * radius);
    const y = middle(cy, plane.y, spanY, 1.5 * radius);
    const share = own.rows.length / points.length;
    targets.push({
      id,
      x: r2(cx),
      y: r2(cy),
      path: hexPath(cx, cy, radius),
      // (가리킨 칸에 축 색 테두리 — 참조 `hexbin-default`.)
      ...(chartEmphasisOn(props)
        ? { lift: [{ ...mark, role: "axis" as const, strokeWidth: 1.5 }] }
        : {}),
      ...(chartSelecting(props)
        ? { selectedBy: own.rows.map((r) => `hex-${r}`) }
        : {}),
      rows: own.rows,
      title: `${nameX} ${plainNumber(x)}, ${nameY} ${plainNumber(y)}`,
      entries: [
        {
          label: "Count",
          text: plainNumber(own.rows.length),
          paint: known ? scale.paint(step) : "step-0",
        },
        { label: "Share", text: percentText(share) },
        ...(measureKey !== null
          ? [
              { label: "Sum", text: own.measured ? valued(own.sum) : "–" },
              { label: "Mean", text: own.measured ? valued(own.mean) : "–" },
              { label: "Measured", text: plainNumber(own.measured) },
            ]
          : []),
      ],
      item: {
        x,
        y,
        count: own.rows.length,
        share,
        ...(measureKey !== null
          ? {
              measured: own.measured,
              sum: own.measured ? own.sum : null,
              mean: own.measured ? own.mean : null,
            }
          : {}),
      },
    });
  }
  return sceneOf(ctx, { marks, axes: plane.axes, legend, targets });
}
