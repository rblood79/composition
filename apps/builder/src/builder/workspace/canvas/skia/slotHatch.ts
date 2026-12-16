import type { Canvas, CanvasKit, Shader } from "canvaskit-wasm";
import type { EditingSemanticsRole } from "../../../utils/editingSemanticsRole";
import type { BoundingBox } from "../selection/types";
import { SkiaDisposable, registerSkiaCacheDestroy } from "./disposable";
import {
  drawDiagonalHatch,
  hatchStep,
  HATCH_ALPHA,
  HATCH_STROKE_PX,
} from "./hatchPattern";
import { acquireScopedPaint } from "./paints";
import { getSemanticOverlayColor } from "./semanticOverlayColors";

// A compatible tile uses the target's raster or GPU antialiasing. Never share a
// GPU resource across canvases. Bound the cache for zooms beyond the line cap.
const tiles = new Map<string, Shader>();
const MAX_TILES = 16;
const MAX_TILE_SIZE = 256;
let owner: Canvas | undefined;
function clearTiles() {
  for (const shader of tiles.values()) shader.delete();
  tiles.clear();
  owner = undefined;
}
registerSkiaCacheDestroy("slotHatch", clearTiles);

function tileShader(
  ck: CanvasKit,
  canvas: Canvas,
  size: number,
  repeats: number,
  stroke: number,
  role: EditingSemanticsRole,
) {
  if (owner !== canvas) {
    clearTiles();
    owner = canvas;
  }
  const key = `${role}:${size}:${repeats}:${stroke}`;
  const existing = tiles.get(key);
  if (existing) return existing;
  const surface = canvas.makeSurface({
    width: size,
    height: size,
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Premul,
    colorSpace: ck.ColorSpace.SRGB,
  });
  if (!surface) return null;
  const scope = new SkiaDisposable();
  try {
    const tile = surface.getCanvas();
    tile.clear(ck.TRANSPARENT);
    const paint = acquireScopedPaint(scope, ck);
    paint.setAntiAlias(true);
    paint.setStyle(ck.PaintStyle.Stroke);
    paint.setStrokeWidth(stroke);
    paint.setColor(getSemanticOverlayColor(ck, role, HATCH_ALPHA));
    // Continue both neighboring stripes through the corners for a seamless repeat.
    for (let i = -repeats; i <= repeats; i++) {
      const x = (i * size) / repeats;
      tile.drawLine(x - size, -size, x + 2 * size, 2 * size, paint);
    }
    const image = scope.track(surface.makeImageSnapshot());
    const shader = image.makeShaderOptions(
      ck.TileMode.Repeat,
      ck.TileMode.Repeat,
      ck.FilterMode.Linear,
      ck.MipmapMode.None,
    );
    if (tiles.size >= MAX_TILES) {
      const oldest = tiles.keys().next().value!;
      tiles.get(oldest)!.delete();
      tiles.delete(oldest);
    }
    tiles.set(key, shader);
    return shader;
  } finally {
    scope.dispose();
    surface.delete();
  }
}

export function drawSlotHatch(
  ck: CanvasKit,
  canvas: Canvas,
  box: BoundingBox,
  zoom: number,
  role: EditingSemanticsRole | null,
) {
  const step = hatchStep(box, zoom);
  // The Canvas camera scales by DPR × zoom. Prefer an integer number of
  // device pixels, including fractional pitches when the line cap applies.
  const pitch = step * canvas.getTotalMatrix()[0]!;
  let repeats = 1;
  while (
    repeats < 8 &&
    pitch * repeats * 2 <= MAX_TILE_SIZE &&
    Math.abs(Math.round(pitch * repeats) - pitch * repeats) > 0.001
  )
    repeats *= 2;
  const size = Math.min(
    MAX_TILE_SIZE,
    Math.max(1, Math.round(pitch * repeats)),
  );
  const scale = (step * repeats) / size;
  // Quantize the raster stroke only, keeping the scene pitch exact across zooms.
  const stroke = Math.round((64 * HATCH_STROKE_PX) / (scale * zoom)) / 64;
  // A null role is the collection remainder marker, not an empty slot.
  const shader =
    role &&
    pitch <= MAX_TILE_SIZE &&
    tileShader(ck, canvas, size, repeats, stroke, role);
  if (!shader) {
    drawDiagonalHatch(
      ck,
      canvas,
      box,
      getSemanticOverlayColor(ck, role, HATCH_ALPHA),
      zoom,
    );
    return;
  }
  const scope = new SkiaDisposable();
  canvas.save();
  try {
    canvas.clipRect(
      ck.XYWHRect(box.x, box.y, box.width, box.height),
      ck.ClipOp.Intersect,
      true,
    );
    // The original first diagonal starts one box height to the left of its top edge.
    canvas.translate(box.x, box.y + box.height);
    canvas.scale(scale, scale);
    const paint = acquireScopedPaint(scope, ck);
    paint.setShader(shader);
    canvas.drawPaint(paint);
  } finally {
    canvas.restore();
    scope.dispose();
  }
}
