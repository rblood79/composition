import type {
  SceneColor,
  SceneMatrix,
  ScenePaint,
  SceneStop,
} from "@composition/rendering/illustrations/scene";
import type { FillStyle } from "../workspace/canvas/skia/types";
import { maybeAmplifyOklab } from "../workspace/canvas/skia/oklabInterpolation";

export const sceneColor = (color: ArrayLike<number>): SceneColor => [
  color[0]!,
  color[1]!,
  color[2]!,
  color[3]!,
];
export const solid = (color: ArrayLike<number>): ScenePaint => ({
  kind: "solid",
  color: sceneColor(color),
});

/** A 3×3 row-major matrix (CanvasKit) as SVG's six. */
export const sceneMatrix = (m: ArrayLike<number>): SceneMatrix => {
  if (m[6] || m[7]) throw new Error("ILLUSTRATION_PERSPECTIVE_UNSUPPORTED");
  return [m[0]!, m[3]!, m[1]!, m[4]!, m[2]!, m[5]!];
};

/** Stops of a flat `colors` (four a stop) or a list of colors. */
export const sceneStops = (
  colors: ArrayLike<number> | readonly ArrayLike<number>[],
  positions: readonly number[],
): SceneStop[] =>
  positions.map((at, index) => ({
    at,
    color:
      typeof colors[0] === "number"
        ? sceneColor(
            Array.from(colors as ArrayLike<number>).slice(
              index * 4,
              index * 4 + 4,
            ),
          )
        : sceneColor((colors as readonly ArrayLike<number>[])[index]!),
  }));

/** Degrees a matrix turns by. */
const turnOf = (matrix: ArrayLike<number> | undefined): number =>
  matrix ? (Math.atan2(matrix[3]!, matrix[0]!) * 180) / Math.PI : 0;

/**
 * A node's fill. An image has no color of its own to keep: undefined — the caller draws its place.
 * A mesh has no vector form here.
 */
export function scenePaint(fill: FillStyle): ScenePaint | undefined {
  if (fill.type === "color") return solid(fill.rgba);
  if (fill.type === "image") return undefined;
  if (fill.type === "mesh-gradient")
    throw new Error("ILLUSTRATION_FILL_UNSUPPORTED:mesh-gradient");
  const { colors, positions } = maybeAmplifyOklab(
    fill.colors,
    fill.positions,
    fill.interpolation,
  );
  const stops = sceneStops(colors, positions);
  const shared = {
    stops,
    premultiplied: true,
    ...(fill.repeating ? { repeat: true } : {}),
  };
  switch (fill.type) {
    case "linear-gradient":
      return { kind: "linear", from: fill.start, to: fill.end, ...shared };
    case "radial-gradient":
      return {
        kind: "radial",
        center: fill.center,
        radius: fill.endRadius,
        innerRadius: fill.startRadius,
        ...(fill.matrix ? { matrix: sceneMatrix(fill.matrix) } : {}),
        ...shared,
      };
    case "angular-gradient":
      if (fill.repeating)
        throw new Error("ILLUSTRATION_FILL_UNSUPPORTED:repeating-conic");
      return {
        kind: "conic",
        center: [fill.cx, fill.cy],
        // (A sweep starts at 3 o'clock; the scene's turn is from 12.)
        turn: turnOf(fill.rotationMatrix) + 90,
        stops,
        premultiplied: true,
      };
  }
}
