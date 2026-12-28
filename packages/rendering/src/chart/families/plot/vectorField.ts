/**
 * ADR-352 Phase 6 — Vector Field: 자리마다의 방향과 크기를 화살표로. 입력은 두 형태다 — 동쪽 · 북쪽 성분 (`group`) 또는 향하는
 * 방위와 속력 (`bearing` — 북쪽 0°, 시계 방향). 화살표의 가운데가 그 자리이고 길이 ∝ 크기, 색은 크기의 단계다.
 */
import { chartEmphasisOn } from "../../hoverKinds";
import { circleShape } from "../../marks/dots";
import { approxTextWidth, r2 } from "../../scales";
import type {
  ChartProps,
  ChartTarget,
  Mark,
  PathMark,
  Rect,
} from "../../types";
import {
  invalidScene,
  noDataScene,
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
import { stepScale } from "../steps";
import {
  axisName,
  excluded,
  extent,
  plainNumber,
  planeOf,
  rounded,
  thinned,
} from "./plane";

const RAD = Math.PI / 180;
const LINE_WIDTH = 1.5;
/** 화살촉 — 길이의 40 %, 많아야 5px, 벌린 각 30°. */
const HEAD = 5;
const HEAD_SHARE = 0.4;

/** 방위 (북쪽 0° · 시계 방향) 와 크기 → [동쪽, 북쪽]. */
export const bearingVector = (
  degrees: number,
  size: number,
): [number, number] => [
  size * Math.sin(degrees * RAD),
  size * Math.cos(degrees * RAD),
];

/** [동쪽, 북쪽] → 향하는 방위 0 ~ 360°. 영벡터는 방향이 없다. */
export function vectorBearing(east: number, north: number): number | null {
  if (east === 0 && north === 0) return null;
  return (Math.atan2(east, north) / RAD + 360) % 360;
}

const degrees = (value: number, plus: string, minus: string) => {
  const size = Number(Math.abs(value).toFixed(4));
  return `${size}°${size === 0 || size === 180 ? "" : value > 0 ? plus : minus}`;
};
export const longitudeText = (value: number) => degrees(value, "E", "W");
export const latitudeText = (value: number) => degrees(value, "N", "S");

interface Vector {
  row: number;
  x: number;
  y: number;
  east: number;
  north: number;
  size: number;
}

function vectorsOf(ctx: CategoryContext): Vector[] | null {
  const { props, rows, input } = ctx;
  const bearing = props.dataMode === "bearing";
  const xKey = requireField(input, "X", props.dimension);
  const yKey = requireField(input, "Y", props.metric);
  const first = bearing
    ? requireField(input, "Direction", props.directionField)
    : requireField(input, "Eastward", props.uField);
  const second = bearing
    ? requireField(input, "Speed", props.sizeField)
    : requireField(input, "Northward", props.vField);
  if (!input.ok) return null;
  const geographic = props.coordinates === "geographic";
  const out: Vector[] = [];
  let missing = 0;
  let outside = 0;
  let negative = 0;
  rows.forEach((own, row) => {
    const [x, y, a, b] = [xKey, yKey, first, second].map((key) =>
      readNumber(own, key),
    ) as [number, number, number, number];
    if (![x, y, a, b].every(Number.isFinite)) {
      missing++;
      return;
    }
    if (geographic && (Math.abs(x) > 180 || Math.abs(y) > 90)) {
      outside++;
      return;
    }
    if (bearing && b < 0) {
      negative++;
      return;
    }
    const [east, north] = bearing ? bearingVector(a, b) : [a, b];
    out.push({
      row,
      x,
      y,
      east,
      north,
      size: bearing ? b : Math.hypot(east, north),
    });
  });
  excluded(ctx, missing, "have no position or vector");
  excluded(ctx, outside, "are outside the longitude and latitude range");
  excluded(ctx, negative, "have a negative speed");
  return out;
}

/** 이웃과 닿지 않을 길이 — 자리마다 차지하는 넓이의 한 변. */
const roomFor = (box: Rect, count: number) =>
  Math.min(28, Math.max(10, 0.62 * Math.sqrt((box.w * box.h) / count)));

/** 여덟 방위. */
const compass = (degree: number) =>
  ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(degree / 45) % 8]!;

export function vectorFieldScene(given: CategoryContext) {
  let ctx = given;
  const { props, rows, input } = ctx;
  const all = vectorsOf(ctx);
  if (all === null) return invalidScene(ctx);
  if (all.length === 0 || ctx.frame.outer.w <= 0 || ctx.frame.outer.h <= 0)
    return noDataScene(ctx);
  const vectors = thinned(ctx, all);
  const scale = stepScale(
    props,
    all.map((v) => v.size),
  );
  const text = (value: number) => input.formatValue(rounded(value, 3));
  const placed = seriesLegend(ctx, scale.legend(text));
  ctx = placed.ctx;
  const { fontSize } = ctx.frame;
  const longest = numberOption(
    props.arrowLength,
    roomFor(ctx.frame.outer, vectors.length),
    4,
    80,
  );
  const geographic = props.coordinates === "geographic";
  const formatX = geographic ? longitudeText : plainNumber;
  const formatY = geographic ? latitudeText : plainNumber;
  const { plot, x, y, axes } = planeOf(ctx, {
    x: extent(all.map((v) => v.x)),
    y: extent(all.map((v) => v.y)),
    formatX,
    formatY,
    inset: longest / 2 + 2,
    nice: false,
    legend: placed.legend?.position,
  });
  const most = extent(all.map((v) => v.size))[1];
  const marks: PathMark[] = [];
  const names: Mark[] = [];
  const targets: ChartTarget[] = [];
  const label = fieldKey(props.labelField);
  const nameX = geographic
    ? "Longitude"
    : axisName(props.dimension, "category", "X");
  const nameY = geographic ? "Latitude" : axisName(props.metric, "value", "Y");
  const bearing = (props as ChartProps).dataMode === "bearing";
  const labels: {
    name: string;
    cx: number;
    cy: number;
    half: number;
    arrow: PathMark;
  }[] = [];
  for (const own of vectors) {
    const cx = x(own.x);
    const cy = y(own.y);
    const id = `vector-${own.row}`;
    const step = scale.stepOf(own.size);
    const paint = scale.paint(step);
    const length = most > 0 ? (own.size / most) * longest : 0;
    const turn = vectorBearing(own.east, own.north);
    let half = 2;
    if (turn === null || length < 0.5) {
      marks.push({
        kind: "path",
        brighten: [id],
        focus: [id],
        ...circleShape(cx, cy, LINE_WIDTH),
        fillPaint: paint,
        legendKey: step,
      });
    } else {
      // 화면은 아래가 + 라 북쪽 성분의 부호가 바뀐다.
      const at = (degree: number, by: number): [number, number] => [
        by * Math.sin(degree * RAD),
        -by * Math.cos(degree * RAD),
      ];
      const [hx, hy] = at(turn, length / 2);
      const head = Math.min(HEAD, length * HEAD_SHARE);
      const tip = [cx + hx, cy + hy] as const;
      const wing = (side: number) => {
        const [wx, wy] = at(turn + 180 + side, head);
        return `${r2(tip[0] + wx)},${r2(tip[1] + wy)}`;
      };
      half = Math.abs(hy) + 2;
      marks.push({
        kind: "path",
        brighten: [id],
        focus: [id],
        d: `M${r2(cx - hx)},${r2(cy - hy)}L${r2(tip[0])},${r2(tip[1])}M${wing(-30)}L${r2(tip[0])},${r2(tip[1])}L${wing(30)}`,
        bbox: {
          x: r2(cx - Math.abs(hx) - head),
          y: r2(cy - Math.abs(hy) - head),
          w: r2(2 * (Math.abs(hx) + head)),
          h: r2(2 * (Math.abs(hy) + head)),
        },
        strokePaint: paint,
        strokeWidth: LINE_WIDTH,
        legendKey: step,
      });
    }
    const arrow = marks.at(-1)!;
    const name = label === null ? "" : readLabel(rows[own.row]!, label);
    if (props.showValueLabels && name)
      labels.push({ name, cx, cy, half, arrow });
    targets.push({
      id,
      x: r2(cx),
      y: r2(cy),
      reach: Math.max(12, longest * 0.7),
      // (가리킨 화살표 — 바탕색을 깔고 굵게 다시 긋는다.)
      ...(chartEmphasisOn(props) && arrow.strokePaint
        ? {
            lift: [
              { ...arrow, strokePaint: "surface" as const, strokeWidth: 5.5 },
              { ...arrow, strokeWidth: 3 },
            ],
          }
        : {}),
      rows: [own.row],
      title: name || `${formatX(own.x)}, ${formatY(own.y)}`,
      entries: [
        {
          label: bearing ? "Speed" : "Magnitude",
          text: input.formatValue(own.size),
          paint,
        },
        {
          label: "Direction",
          text: turn === null ? "–" : `${compass(turn)} ${rounded(turn, 3)}°`,
        },
        ...(name
          ? [
              { label: nameX, text: formatX(own.x) },
              { label: nameY, text: formatY(own.y) },
            ]
          : []),
      ],
    });
  }
  // 이름은 화살표 아래에 — 다른 화살표 · 앞 이름과 겹치거나 그림 밖으로 나가면 툴팁에만 있다.
  const taken: Rect[] = [];
  for (const { name, cx, cy, half, arrow } of labels) {
    const w = approxTextWidth(name, fontSize);
    const box = { x: cx - w / 2, y: cy + half, w, h: fontSize * 1.2 };
    const clear = (t: Rect) =>
      t.x + t.w < box.x ||
      box.x + box.w < t.x ||
      t.y + t.h < box.y ||
      box.y + box.h < t.y;
    if (
      box.x < plot.x ||
      box.x + box.w > plot.x + plot.w ||
      box.y + box.h > plot.y + plot.h ||
      !taken.every(clear) ||
      !marks.every((mark) => mark === arrow || clear(mark.bbox))
    )
      continue;
    taken.push(box);
    names.push({
      kind: "text",
      x: r2(cx),
      y: r2(box.y + box.h / 2),
      text: name,
      anchor: "middle",
      baseline: "middle",
      role: "value",
    });
  }
  return sceneOf(ctx, {
    marks: [...marks, ...names],
    axes,
    legend: placed.legend,
    targets,
  });
}
