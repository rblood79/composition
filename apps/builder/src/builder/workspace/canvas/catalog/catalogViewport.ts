import {
  PAGE_HEADER_GAP,
  PAGE_HEADER_HEIGHT,
} from "../overlay/pageHeader/pageHeaderGeometry";
import type { BoundingBox } from "../selection/types";
import { getViewportController } from "../viewport/ViewportController";
import {
  clampViewportZoom,
  computeCenteredViewport,
  computeFillViewport,
  computeFitViewport,
} from "../viewport/viewportActions";

/**
 * ADR-248 Phase 4e: fit a page frame (scene rect) into the Canvas container — the Canvas's first
 * view and ⌘0 (zoom to fit). The catalog page frames sit on the page grid (not at the origin).
 */
export function fitCatalogPageFrame(
  frame: { x: number; y: number; width: number; height: number },
  containerSize: { width: number; height: number },
  /** Largest zoom (a small component opens at its real size, not blown up to the screen). */
  maxZoom = Infinity,
): void {
  if (!containerSize.width || !containerSize.height) return;
  let fitted = computeFitViewport({ canvasSize: frame, containerSize });
  if (fitted.scale > maxZoom)
    fitted = computeCenteredViewport({
      canvasSize: frame,
      containerSize,
      zoom: maxZoom,
    });
  getViewportController().setPosition(
    fitted.x - frame.x * fitted.scale,
    fitted.y - frame.y * fitted.scale,
    fitted.scale,
    "discrete",
  );
}

/** The space kept around a frame fitted by width (px, each side). */
const WIDTH_FIT_MARGIN = 16;
// Start the title below the floating Canvas toolbar, as in the regular page fit.
const HEADER_TOP = 56;

export const componentPageTop = (hasCardHeaders: boolean) =>
  HEADER_TOP +
  (hasCardHeaders ? 2 : 1) * (PAGE_HEADER_HEIGHT + PAGE_HEADER_GAP);

/**
 * A frame's width fills the container (the Components page: a tall strip of cards, read by scrolling
 * down — fitting its height would shrink it to the zoom floor), and the view starts at its top.
 * A frame narrower than the container is shown at 100 % and centered.
 */
export function computeWidthFitViewport(
  frame: { x: number; y: number; width: number; height: number },
  containerSize: { width: number; height: number },
  hasCardHeaders = false,
  obstacles: readonly BoundingBox[] = [],
  fit: "width" | "grid" = "width",
): { x: number; y: number; scale: number } {
  // Keep both titles clear of the docked panels on entry. The camera still uses the full canvas.
  let left = 0;
  let right = containerSize.width;
  const center = containerSize.width / 2;
  for (const box of obstacles) {
    if (
      box.y + box.height <= HEADER_TOP ||
      box.y > HEADER_TOP + PAGE_HEADER_HEIGHT
    )
      continue;
    if (box.x + box.width <= center) left = Math.max(left, box.x + box.width);
    if (box.x >= center) right = Math.min(right, box.x);
  }
  // Layouts fits every row. The tall Library keeps its width fit and scrolls.
  const maxScale =
    fit === "grid"
      ? Math.min(
          1,
          computeFitViewport({ canvasSize: frame, containerSize }).scale,
        )
      : 1;
  const scale = clampViewportZoom(
    Math.min(maxScale, (right - left - 2 * WIDTH_FIT_MARGIN) / frame.width),
  );
  return {
    scale,
    x: (left + right - frame.width * scale) / 2 - frame.x * scale,
    // Local keeps the individual component headers below its own title.
    y: componentPageTop(hasCardHeaders) - frame.y * scale,
  };
}

/** A Layouts list click needs no pan if the frame and its header are already visible. */
export function catalogLayoutVisible(
  frame: BoundingBox,
  container: { width: number; height: number },
  view: { x: number; y: number; scale: number },
  obstacles: readonly BoundingBox[],
): boolean {
  const left = view.x + frame.x * view.scale;
  const right = left + frame.width * view.scale;
  const top =
    view.y + frame.y * view.scale - PAGE_HEADER_HEIGHT - PAGE_HEADER_GAP;
  const bottom = view.y + (frame.y + frame.height) * view.scale;
  return (
    left >= 0 &&
    right <= container.width &&
    top >= 0 &&
    bottom <= container.height &&
    !obstacles.some(
      (box) =>
        box.x < right &&
        box.x + box.width > left &&
        box.y < bottom &&
        box.y + box.height > top,
    )
  );
}

/** Fit a frame by width and show its top (see `computeWidthFitViewport`). */
export function fitCatalogPageWidth(
  frame: { x: number; y: number; width: number; height: number },
  containerSize: { width: number; height: number },
  hasCardHeaders = false,
  obstacles: readonly BoundingBox[] = [],
  fit: "width" | "grid" = "width",
): void {
  if (!containerSize.width || !containerSize.height) return;
  const view = computeWidthFitViewport(
    frame,
    containerSize,
    hasCardHeaders,
    obstacles,
    fit,
  );
  getViewportController().setPosition(view.x, view.y, view.scale, "discrete");
}

/** Fill the container with a page frame (the zoom menu's Fill — the frame may overflow). */
export function fillCatalogPageFrame(
  frame: { x: number; y: number; width: number; height: number },
  containerSize: { width: number; height: number },
): void {
  if (!containerSize.width || !containerSize.height) return;
  const filled = computeFillViewport({ canvasSize: frame, containerSize });
  getViewportController().setPosition(
    filled.x - frame.x * filled.scale,
    filled.y - frame.y * filled.scale,
    filled.scale,
    "discrete",
  );
}

/**
 * Zoom to selection (⇧2): the union of the selected elements' scene boxes — fitted like a page
 * frame (132px horizontal and 184px vertical space reserved, centered). `undefined` = nothing to fit
 * (no box, or an empty one).
 */
export function catalogUnionRect(
  boxes: readonly (BoundingBox | undefined)[],
): BoundingBox | undefined {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const box of boxes) {
    if (!box) continue;
    left = Math.min(left, box.x);
    top = Math.min(top, box.y);
    right = Math.max(right, box.x + box.width);
    bottom = Math.max(bottom, box.y + box.height);
  }
  if (!(right > left && bottom > top)) return undefined;
  return { x: left, y: top, width: right - left, height: bottom - top };
}
