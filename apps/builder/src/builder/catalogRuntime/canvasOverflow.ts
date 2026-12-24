import type { BoundingBox } from "../workspace/canvas/selection/types";
import { renderCounters } from "../workspace/canvas/skia/renderCounters";
import type {
  ChildOverflowContext,
  OverflowContentInfo,
} from "../workspace/canvas/skia/overlayTypes";

/**
 * ADR-248 Phase 4e: `overflow` on the catalog Canvas — what clips, the scroll range of a
 * scroll/auto box, and the overflow overlay (Figma's: hovering a clipping box shows the children
 * outside it; a selected child of a scroll/auto box is hatched where it leaves the box). The rules
 * are the old Canvas's (`buildBoxNodeData` clip, `computeScrollExtent` / `computeMaxScroll` — kept here so the
 * catalog Canvas does not reach the old layout engine — and `buildOverflowInfoMap`).
 */

type OverflowType = OverflowContentInfo["overflowType"];

export interface CatalogOverflowTree {
  overflowOf(id: string): unknown;
  childrenOf(id: string): readonly string[];
  parentOf(id: string): string | undefined;
}

/** Hidden, clip, scroll and auto all clip the children (CSS: anything but `visible`). */
export function catalogOverflowClips(
  overflow: unknown,
): overflow is OverflowType {
  return (
    overflow === "hidden" ||
    overflow === "clip" ||
    overflow === "scroll" ||
    overflow === "auto"
  );
}

export const catalogOverflowScrolls = (overflow: unknown): boolean =>
  overflow === "scroll" || overflow === "auto";

/** The same depth limit as the old descent (cycles and abnormal depth). */
const MAX_DEPTH = 32;
/** A changed subtree this close to the far edge may have been the one reaching it. */
const EXTENT_TOLERANCE = 1e-3;
/** Sub-pixel layout noise is not overflow. */
const EPSILON = 0.5;

/**
 * How far a scroll/auto box scrolls: its descendants' extent (parent-local rects, the descent
 * stopping at a box that clips its own) plus the end padding and border, past its own size.
 */
export function catalogScrollRange(
  id: string,
  tree: CatalogOverflowTree,
  rectOf: (id: string) => BoundingBox | undefined,
  end: { right: number; bottom: number },
  /** The box's descendant extent when the caller holds it (`catalogScrollExtent`). */
  extent?: CatalogScrollExtent,
): { maxScrollTop: number; maxScrollLeft: number } {
  const box = rectOf(id);
  if (!box) return { maxScrollTop: 0, maxScrollLeft: 0 };
  const { right, bottom } = extent ?? catalogScrollExtent(id, tree, rectOf);
  // Fractional grid tracks can sum just past the edge after f32 layout. Normalize
  // here so wheel scrolling and scrollbar geometry share the overflow threshold.
  const overflowY = bottom + end.bottom - box.height;
  const overflowX = right + end.right - box.width;
  return {
    maxScrollTop: overflowY > EPSILON ? overflowY : 0,
    maxScrollLeft: overflowX > EPSILON ? overflowX : 0,
  };
}

/** The far edges a scroll/auto box's descendants reach, in its own coordinates (floor 0). */
export interface CatalogScrollExtent {
  readonly right: number;
  readonly bottom: number;
}

/** Descends from `start` (box-local offset · depth) the way the scroll range does. */
function descendExtent(
  start: { id: string; x: number; y: number; depth: number }[],
  tree: CatalogOverflowTree,
  rectOf: (id: string) => BoundingBox | undefined,
  subtree = false,
): CatalogScrollExtent {
  let maxRight = 0;
  let maxBottom = 0;
  const stack = start;
  const seen = new Set<string>();
  while (stack.length) {
    const { id: child, x, y, depth } = stack.pop()!;
    if (seen.has(child)) continue;
    seen.add(child);
    if (process.env.NODE_ENV === "development") {
      if (subtree) renderCounters.scrollSubtreeVisits += 1;
      else renderCounters.scrollRangeVisits += 1;
    }
    const rect = rectOf(child);
    if (!rect) continue;
    const left = x + rect.x;
    const top = y + rect.y;
    maxRight = Math.max(maxRight, left + rect.width);
    maxBottom = Math.max(maxBottom, top + rect.height);
    if (depth >= MAX_DEPTH || catalogOverflowClips(tree.overflowOf(child)))
      continue;
    for (const next of tree.childrenOf(child))
      stack.push({ id: next, x: left, y: top, depth: depth + 1 });
  }
  return { right: maxRight, bottom: maxBottom };
}

/** A scroll/auto box's descendant extent — every descendant the range reads (full descent). */
export function catalogScrollExtent(
  id: string,
  tree: CatalogOverflowTree,
  rectOf: (id: string) => BoundingBox | undefined,
): CatalogScrollExtent {
  if (process.env.NODE_ENV === "development")
    renderCounters.scrollRangeCalls += 1;
  return descendExtent(
    tree.childrenOf(id).map((child) => ({ id: child, x: 0, y: 0, depth: 0 })),
    tree,
    rectOf,
  );
}

/**
 * ADR-263 Phase 4: what one descendant's subtree adds to `ownerId`'s extent (owner coordinates) —
 * the full descent restricted to that subtree. `ownerId` is the descendant's nearest clipping
 * ancestor. Null = the descent does not reach it (a missing rect on the way, past the depth limit).
 */
export function catalogSubtreeScrollExtent(
  ownerId: string,
  nodeId: string,
  tree: CatalogOverflowTree,
  rectOf: (id: string) => BoundingBox | undefined,
): CatalogScrollExtent | null {
  let x = 0;
  let y = 0;
  let depth = 0;
  for (
    let cursor = tree.parentOf(nodeId);
    cursor !== ownerId;
    cursor = tree.parentOf(cursor)
  ) {
    if (cursor === undefined || depth > MAX_DEPTH) return null;
    const rect = rectOf(cursor);
    if (!rect) return null;
    x += rect.x;
    y += rect.y;
    depth += 1;
  }
  if (depth > MAX_DEPTH || !rectOf(nodeId)) return null;
  return descendExtent([{ id: nodeId, x, y, depth }], tree, rectOf, true);
}

/**
 * ADR-263 Phase 4: a scroll/auto box's extent after some descendant subtrees changed, from the
 * extent before and what those subtrees contributed before and after — without the full descent.
 * Null = recompute: a changed subtree reached the old far edge on an axis and nothing reaches it
 * any more (the edge may come back in).
 */
export function catalogUpdatedScrollExtent(
  previous: CatalogScrollExtent,
  before: readonly (CatalogScrollExtent | null)[],
  after: readonly (CatalogScrollExtent | null)[],
): CatalogScrollExtent | null {
  const axis = (key: "right" | "bottom"): number | null => {
    const reached = Math.max(0, ...after.map((e) => e?.[key] ?? 0));
    // The tolerance counts a subtree summed in another order (float rounding) as reaching it.
    const touched = before.some(
      (e) => !!e && e[key] >= previous[key] - EXTENT_TOLERANCE,
    );
    if (touched && reached < previous[key]) return null;
    return Math.max(previous[key], reached);
  };
  const right = axis("right");
  const bottom = axis("bottom");
  return right === null || bottom === null ? null : { right, bottom };
}

const outside = (b: BoundingBox, c: BoundingBox) =>
  b.x < c.x - EPSILON ||
  b.y < c.y - EPSILON ||
  b.x + b.width > c.x + c.width + EPSILON ||
  b.y + b.height > c.y + c.height + EPSILON;

/**
 * A clipping box's descendants that leave it (scene boxes). The descent stops at a descendant
 * that already leaves it and at one that clips its own.
 */
export function catalogOverflowContent(
  id: string,
  tree: CatalogOverflowTree,
  bounds: ReadonlyMap<string, BoundingBox>,
): OverflowContentInfo | null {
  const overflowType = tree.overflowOf(id);
  const container = bounds.get(id);
  if (!catalogOverflowClips(overflowType) || !container) return null;
  const overflowChildren: OverflowContentInfo["overflowChildren"] = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const stack = tree.childrenOf(id).map((child) => ({ id: child, depth: 0 }));
  const seen = new Set<string>();
  while (stack.length) {
    const { id: child, depth } = stack.pop()!;
    if (seen.has(child)) continue;
    seen.add(child);
    const box = bounds.get(child);
    if (!box) continue;
    minX = Math.min(minX, box.x);
    minY = Math.min(minY, box.y);
    maxX = Math.max(maxX, box.x + box.width);
    maxY = Math.max(maxY, box.y + box.height);
    if (outside(box, container)) {
      overflowChildren.push({ id: child, bounds: box });
      continue;
    }
    if (depth >= MAX_DEPTH || catalogOverflowClips(tree.overflowOf(child)))
      continue;
    for (const next of tree.childrenOf(child))
      stack.push({ id: next, depth: depth + 1 });
  }
  if (!overflowChildren.length) return null;
  return {
    containerBounds: container,
    contentBounds: {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    },
    overflowChildren,
    overflowType,
  };
}

/**
 * A selected box that leaves its nearest clipping ancestor, when that ancestor scrolls (the part
 * outside is hatched). A box inside an ancestor that already leaves the container is not reached
 * by the container's descent, as in the old map.
 */
export function catalogOverflowHatch(
  id: string,
  tree: CatalogOverflowTree,
  bounds: ReadonlyMap<string, BoundingBox>,
): ChildOverflowContext | null {
  const childBounds = bounds.get(id);
  if (!childBounds) return null;
  const between: string[] = [];
  let container = tree.parentOf(id);
  for (let depth = 0; container && depth <= MAX_DEPTH; depth += 1) {
    if (catalogOverflowClips(tree.overflowOf(container))) break;
    between.push(container);
    container = tree.parentOf(container);
  }
  const overflowType = container ? tree.overflowOf(container) : undefined;
  const containerBounds = container ? bounds.get(container) : undefined;
  if (
    !containerBounds ||
    !catalogOverflowScrolls(overflowType) ||
    !outside(childBounds, containerBounds) ||
    between.some((ancestor) => {
      const box = bounds.get(ancestor);
      return !!box && outside(box, containerBounds);
    })
  )
    return null;
  return {
    containerBounds,
    childBounds,
    overflowType: overflowType as OverflowType,
  };
}

/**
 * Chrome's overlay scrollbar thumb on macOS, in CSS px — measured 2026-12-24 on the DOM right
 * after a scroll, at device scale 1 and 2 (97 thumbs, each within a device px:
 * `.agent/runs/2026-12-24-remaining-parity-2/artifacts/scrollbar/impl/thumb-measure*`). The
 * Preview · Publish DOM has no scrollbar style of its own, so this is what it shows.
 */
const THUMB = {
  /** Painted thickness, and the gap between the thumb and the box's far padding edge. */
  girth: 7,
  inset: 2,
  /** The thumb's least length along its track (painted `inset` shorter at each end). */
  minLength: 26,
  /** On a track shorter than that, the end insets give way before the paint gets shorter. */
  minPainted: 18,
  /** Each track ends this far before the far edge when both axes scroll (the scroll corner). */
  corner: 16,
  /** A track shorter than this has no thumb — device px, whatever the scale. */
  minTrackDevicePx: 28,
} as const;

/**
 * A thumb along one axis, from the padding edge (CSS px). Blink sizes it in device px: the track
 * is the padding-box side (less the corner), the thumb its visible share of it (rounded, at least
 * the minimum, at most the track), placed by the scroll position (truncated), painted inset.
 */
function thumbAlong(
  side: number,
  range: number,
  position: number,
  otherAxisScrolls: boolean,
  scale: number,
): { start: number; length: number } | undefined {
  const px = (value: number) => Math.round(value * scale);
  const visible = px(side);
  const total = Math.max(visible, px(side + range));
  const track = visible - (otherAxisScrolls ? px(THUMB.corner) : 0);
  if (track < THUMB.minTrackDevicePx) return undefined;
  const length = Math.min(
    track,
    Math.max(px(THUMB.minLength), Math.round((track * visible) / total)),
  );
  const travel = total - visible;
  const at =
    travel > 0
      ? Math.trunc((Math.max(position, 0) * scale * (track - length)) / travel)
      : 0;
  const inset = Math.min(
    px(THUMB.inset),
    Math.max(0, Math.floor((length - px(THUMB.minPainted)) / 2)),
  );
  return { start: (at + inset) / scale, length: (length - inset * 2) / scale };
}

/**
 * The scrollbar thumbs of a scroll/auto box, as the browser paints the DOM's overlay scrollbar
 * (`THUMB`) — rects in the box's coordinates; none when nothing overflows. `border`: the box's
 * border widths (one, or T · R · B · L) — the track is its padding box. `deviceScale`: device px
 * per CSS px of the window (the browser rounds the thumb to them). `axes`: the axes whose thumb
 * shows (default both) — the browser shows the bar of the axis that scrolled, and a bar not shown
 * still keeps its corner. Drawn only while the box's scroll lingers
 * (`createCatalogScrollbarLinger`).
 */
export function catalogScrollbar(
  width: number,
  height: number,
  range: { maxScrollTop: number; maxScrollLeft: number },
  offset: { scrollTop: number; scrollLeft: number } = {
    scrollTop: 0,
    scrollLeft: 0,
  },
  frame: {
    border?: number | readonly [number, number, number, number];
    deviceScale?: number;
    axes?: { readonly x: boolean; readonly y: boolean };
  } = {},
): CatalogScrollbar | undefined {
  const border = frame.border ?? 0;
  const [top, right, bottom, left] =
    typeof border === "number" ? [border, border, border, border] : border;
  const scale =
    frame.deviceScale && frame.deviceScale > 0 ? frame.deviceScale : 1;
  const scrollsY = range.maxScrollTop > 0;
  const scrollsX = range.maxScrollLeft > 0;
  const shown = frame.axes ?? { x: true, y: true };
  const bar: CatalogScrollbar = {};
  const vertical =
    scrollsY &&
    shown.y &&
    thumbAlong(
      height - top - bottom,
      range.maxScrollTop,
      offset.scrollTop,
      scrollsX,
      scale,
    );
  if (vertical)
    bar.vertical = {
      x: width - right - THUMB.inset - THUMB.girth,
      y: top + vertical.start,
      width: THUMB.girth,
      height: vertical.length,
    };
  const horizontal =
    scrollsX &&
    shown.x &&
    thumbAlong(
      width - left - right,
      range.maxScrollLeft,
      offset.scrollLeft,
      scrollsY,
      scale,
    );
  if (horizontal)
    bar.horizontal = {
      x: left + horizontal.start,
      y: height - bottom - THUMB.inset - THUMB.girth,
      width: horizontal.length,
      height: THUMB.girth,
    };
  return bar.vertical || bar.horizontal ? bar : undefined;
}

/** A scroll/auto box's painted thumbs, in the box's coordinates. */
export interface CatalogScrollbar {
  vertical?: { x: number; y: number; width: number; height: number };
  horizontal?: { x: number; y: number; width: number; height: number };
}

/**
 * A box's scrollbar thumb after its last scroll, as the browser's overlay scrollbar the DOM shows
 * (measured 2026-12-24, macOS Chrome — not a theme value, the platform's): whole for `hold`, then
 * fading out over `fade`.
 */
export const CATALOG_SCROLLBAR_TIMING = { hold: 500, fade: 240 } as const;
/** How long the thumb is there after its last scroll: the hold and the fade. */
export const CATALOG_SCROLLBAR_LINGER_MS =
  CATALOG_SCROLLBAR_TIMING.hold + CATALOG_SCROLLBAR_TIMING.fade;
/** One step of the fade: a frame of a 60 Hz screen (the fade is over in a quarter second). */
const FADE_STEP_MS = 1000 / 60;

/**
 * Which scroll/auto boxes show their scrollbar, and how strongly: a box that scrolled — whole until
 * the hold after its last scroll ends, then fading (`opacity`) until it is gone. One timer a box, a
 * scroll starts it again (the binding keeps one of these an axis). `onChange` asks for a redraw of
 * the box: once a fade step, and once when the thumb is gone. Nothing draws while the thumb holds.
 * The owner disposes it with its scene (a pending timer must not reach a scene that is gone).
 */
export function createCatalogScrollbarLinger(
  onChange: (id: string) => void,
  timing: {
    readonly hold: number;
    readonly fade: number;
  } = CATALOG_SCROLLBAR_TIMING,
) {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  /** Boxes whose thumb is fading: how far (0 just begun … 1 gone). */
  const faded = new Map<string, number>();
  const forget = (id: string) => {
    faded.delete(id);
    const timer = timers.get(id);
    if (timer === undefined) return;
    clearTimeout(timer);
    timers.delete(id);
  };
  const step = (id: string, elapsed: number) => {
    const progress = timing.fade > 0 ? elapsed / timing.fade : 1;
    if (progress >= 1) {
      timers.delete(id);
      faded.delete(id);
    } else {
      faded.set(id, progress);
      timers.set(
        id,
        setTimeout(() => step(id, elapsed + FADE_STEP_MS), FADE_STEP_MS),
      );
    }
    onChange(id);
  };
  return {
    shown: (id: string): boolean => timers.has(id),
    /** 1 while the thumb holds, down to 0 as it fades; 0 for a box not shown. */
    opacity: (id: string): number =>
      timers.has(id) ? 1 - (faded.get(id) ?? 0) : 0,
    /** The box scrolled: whole from now until the hold ends. */
    show(id: string): void {
      forget(id);
      timers.set(
        id,
        setTimeout(() => step(id, FADE_STEP_MS), timing.hold),
      );
    },
    /** The box is gone or scrolls no more: not shown, and its end is not reported. */
    forget,
    dispose(): void {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      faded.clear();
    },
  };
}
