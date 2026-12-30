/**
 * Where the draw under way stands on its page — the device px grid Chrome snaps to.
 *
 * Blink rounds a box's edges and a text line's top at their place **on the page** (the paint offset,
 * in device px), not inside their own box: a label 6.25 into a button at 7.25 paints at 13.5, while
 * the two rounded apart give 14. A node's picture is recorded in the node's own coordinates
 * (`nodePictureCache.ts`), so the command executor hands the draw its origin's place in the page's
 * layout here (`renderCommands.ts` — the page root's origin, layout offsets only: a scroll · a drag ·
 * a page's place move by whole device px in the Preview), and the picture's key carries that
 * place's phase (`paintGridPhase`).
 *
 * Off (`clearPaintGrid`) = the draw is under a transform, or outside the executor: nothing is known
 * of the page, a box is drawn as given and a line snaps inside its own box.
 */
import { boxSnapRatio, snapBoxEdge, snapBoxRect } from "@composition/rendering";

let on = false;
let originX = 0;
let originY = 0;

export function setPaintGrid(x: number, y: number): void {
  on = true;
  originX = x;
  originY = y;
}

export function clearPaintGrid(): void {
  on = false;
  originX = 0;
  originY = 0;
}

/** The draw origin's y on its page (css px); 0 when off — a line snaps inside its own box. */
export function paintGridY(): number {
  return originY;
}

/** The device px of one css px the grid is in — the ratio boxes snap to, or the window's. */
export function gridRatio(): number {
  const ratio =
    boxSnapRatio() ??
    (typeof globalThis.devicePixelRatio === "number"
      ? globalThis.devicePixelRatio
      : 1);
  return ratio > 0 ? ratio : 1;
}

/** One axis' phase: where the place stands inside its device px, in 64ths (a `LayoutUnit` step). */
function phaseOf(css: number, ratio: number): number {
  const device = css * ratio;
  return Math.round((device - Math.floor(device)) * 64) % 64;
}

/** A picture recorded off the grid (`clearPaintGrid`) — its own key, never a place's. */
export const NO_PAINT_GRID_PHASE = -1;

/**
 * The phase of a place on the page — what a node's picture depends on of its place: two places a
 * whole device px apart draw the same picture. One number (x · y in 64ths of a device px).
 */
export function paintGridPhase(x: number, y: number): number {
  const ratio = gridRatio();
  return phaseOf(x, ratio) * 64 + phaseOf(y, ratio);
}

/**
 * How far a paint on the grid reaches past the box it was laid out in (scene px): an edge moves by
 * half a device px of the page at most. A partial redraw clears and repaints that much more around
 * its damage (`SkiaRenderer.renderDamagedContent`) — the hit bounds it is given are the layout's,
 * and at a zoom the edge is whole screen px outside them (a row of the old color stayed at 400%).
 */
export function paintGridReach(): number {
  const ratio = boxSnapRatio();
  return ratio ? 0.5 / ratio : 0;
}

/** An edge of the draw under way on the page's grid (`snapBoxEdge`); as given off the grid. */
export function gridEdgeX(px: number): number {
  return on ? snapBoxEdge(px, originX) : px;
}
export function gridEdgeY(px: number): number {
  return on ? snapBoxEdge(px, originY) : px;
}

/**
 * A place on the page rounded to a whole device px — where a layer of its own starts (`ownLayer`).
 * `slack`: the DOM rounds each text's width up to its layout unit (1/64 px), so a place after texts
 * is a hair past the engine's — 415.49 there is 415.5, a whole px on.
 */
export function layerOrigin(place: number, slack = 0): number {
  return place + snapBoxEdge(slack, place);
}
/** That hair, along a line of texts. */
export const LAYER_TEXT_SLACK = 1 / 64;

const AS_GIVEN = { x: 0, y: 0, width: 0, height: 0 };

/**
 * The box (0, 0, width, height) of the draw under way as Chrome paints it: each edge on the page's
 * device px grid (`snapBoxRect`). Off the grid, or with no ratio to snap to, the box as given.
 * The result is reused by the next call — read it before drawing another box.
 */
export function gridBox(
  width: number,
  height: number,
): { x: number; y: number; width: number; height: number } {
  AS_GIVEN.x = 0;
  AS_GIVEN.y = 0;
  AS_GIVEN.width = width;
  AS_GIVEN.height = height;
  if (!on || !(width > 0) || !(height > 0)) return AS_GIVEN;
  return snapBoxRect(AS_GIVEN, originX, originY);
}
