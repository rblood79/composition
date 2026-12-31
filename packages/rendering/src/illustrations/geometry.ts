import type {
  SceneBounds,
  SceneGeometry,
  SceneItem,
  SceneMatrix,
  SceneRadii,
  SceneShape,
} from "./scene";
import { SCRIM_PART } from "./scene";

/** A number as the SVG writes it: at most 4 decimals, no exponent, no `-0`. */
export function svgNumber(value: number): string {
  if (!Number.isFinite(value))
    throw new Error(`ILLUSTRATION_NUMBER_NOT_FINITE:${value}`);
  const text = value.toFixed(4).replace(/\.?0+$/, "");
  return text === "-0" ? "0" : text;
}
const n = svgNumber;

/** A rounded rect's outline, clockwise from the end of its top-left corner (`rx` · `ry` by corner). */
export function roundedRectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  rx: SceneRadii,
  ry: SceneRadii = rx,
): string {
  const right = x + width;
  const bottom = y + height;
  const corner = (index: number, toX: number, toY: number) =>
    rx[index]! > 0 && ry[index]! > 0
      ? `A${n(rx[index]!)} ${n(ry[index]!)} 0 0 1 ${n(toX)} ${n(toY)}`
      : "";
  const has = (index: number) => rx[index]! > 0 && ry[index]! > 0;
  const cx = (index: number) => (has(index) ? rx[index]! : 0);
  const cy = (index: number) => (has(index) ? ry[index]! : 0);
  return (
    `M${n(x + cx(0))} ${n(y)}H${n(right - cx(1))}` +
    corner(1, right, y + cy(1)) +
    `V${n(bottom - cy(2))}` +
    corner(2, right - cx(2), bottom) +
    `H${n(x + cx(3))}` +
    corner(3, x, bottom - cy(3)) +
    `V${n(y + cy(0))}` +
    corner(0, x + cx(0), y) +
    "Z"
  );
}

export const uniformRadius = (radii: SceneRadii): boolean =>
  radii.every((radius) => radius === radii[0]);

export function geometryBounds(geometry: SceneGeometry): SceneBounds {
  switch (geometry.kind) {
    case "rect":
      return [
        geometry.x,
        geometry.y,
        geometry.x + geometry.width,
        geometry.y + geometry.height,
      ];
    case "circle":
      return [
        geometry.cx - geometry.r,
        geometry.cy - geometry.r,
        geometry.cx + geometry.r,
        geometry.cy + geometry.r,
      ];
    case "line":
      return [
        Math.min(geometry.from[0], geometry.to[0]),
        Math.min(geometry.from[1], geometry.to[1]),
        Math.max(geometry.from[0], geometry.to[0]),
        Math.max(geometry.from[1], geometry.to[1]),
      ];
    case "path":
      return geometry.bounds;
  }
}

export const growBounds = (
  bounds: SceneBounds,
  x: number,
  y = x,
): SceneBounds => [bounds[0] - x, bounds[1] - y, bounds[2] + x, bounds[3] + y];

const union = (
  left: SceneBounds | undefined,
  right: SceneBounds | undefined,
): SceneBounds | undefined =>
  !left
    ? right
    : !right
      ? left
      : [
          Math.min(left[0], right[0]),
          Math.min(left[1], right[1]),
          Math.max(left[2], right[2]),
          Math.max(left[3], right[3]),
        ];

function intersect(
  left: SceneBounds,
  right: SceneBounds,
): SceneBounds | undefined {
  const out: SceneBounds = [
    Math.max(left[0], right[0]),
    Math.max(left[1], right[1]),
    Math.min(left[2], right[2]),
    Math.min(left[3], right[3]),
  ];
  return out[2] > out[0] && out[3] > out[1] ? out : undefined;
}

export function mapBounds(
  bounds: SceneBounds,
  [a, b, c, d, e, f]: SceneMatrix,
): SceneBounds {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const x of [bounds[0], bounds[2]])
    for (const y of [bounds[1], bounds[3]]) {
      xs.push(a * x + c * y + e);
      ys.push(b * x + d * y + f);
    }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** The place a shape paints in, its stroke, blur and glow included (3σ). */
export function shapeBounds(shape: SceneShape): SceneBounds {
  let bounds = geometryBounds(shape.geometry);
  if (shape.stroke) {
    // (A miter reaches farther than half the width: SVG's default limit is 4.)
    const reach =
      (shape.stroke.width / 2) *
      (shape.geometry.kind === "path" &&
      (shape.stroke.join ?? "miter") === "miter"
        ? 4
        : shape.stroke.cap === "square"
          ? Math.SQRT2
          : 1);
    bounds = growBounds(bounds, reach);
  }
  if (shape.blur)
    bounds = growBounds(bounds, shape.blur[0] * 3, shape.blur[1] * 3);
  const glow = shape.glow;
  if (glow && glow.sigma > 0)
    bounds = growBounds(
      bounds,
      glow.sigma * 3 + Math.abs(glow.dx),
      glow.sigma * 3 + Math.abs(glow.dy),
    );
  return bounds;
}

/** The place items paint in, in their parent's coordinates; undefined when nothing is painted. */
export function sceneBounds(
  items: readonly SceneItem[],
): SceneBounds | undefined {
  let out: SceneBounds | undefined;
  for (const item of items) {
    if (item.part === SCRIM_PART) continue;
    if (item.kind === "shape") out = union(out, shapeBounds(item));
    else if (item.kind === "text")
      for (const line of item.lines)
        out = union(out, [
          line.x,
          line.top,
          line.x + line.width,
          line.top + line.height,
        ]);
    else {
      let inner = sceneBounds(item.children);
      if (!inner) continue;
      for (const effect of item.effects ?? []) {
        if (effect.kind === "blur") inner = growBounds(inner, effect.sigma * 3);
        else if (effect.kind === "drop-shadow")
          inner = union(inner, [
            inner[0] - effect.spread - effect.sigma[0] * 3 + effect.dx,
            inner[1] - effect.spread - effect.sigma[1] * 3 + effect.dy,
            inner[2] + effect.spread + effect.sigma[0] * 3 + effect.dx,
            inner[3] + effect.spread + effect.sigma[1] * 3 + effect.dy,
          ])!;
      }
      if (item.clip) {
        const cut = intersect(inner, geometryBounds(item.clip));
        if (!cut) continue;
        inner = cut;
      }
      out = union(out, item.matrix ? mapBounds(inner, item.matrix) : inner);
    }
  }
  return out;
}
