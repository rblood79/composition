/**
 * Phase 3: Flat Render Command Stream
 *
 * scene node + layout map (`ComputedLayout`) + skiaNodeRegistry에서 직접
 * 렌더 커맨드 스트림(플랫 배열)을 구성하여 선형 렌더링한다.
 *
 * @see ADR-005 Phase 3
 * @since 2026-02-28
 */

import type {
  CanvasKit,
  Canvas,
  FontMgr,
  Image as SkImage,
} from "canvaskit-wasm";
import type { SkiaNodeData } from "./nodeRenderers";
import type { ClipPathShape } from "../styleConversion/styleConverter";
import {
  resolveCssCornerRadii,
  resolveInnerCornerRadii,
  type CornerRadii,
  type SideWidths,
} from "../styleConversion/borderGeometry";
import type { EffectStyle, MaskImageStyle } from "./types";
import type { ComputedLayout } from "../layout/engines/LayoutEngine";
import type { BoundingBox } from "../selection/types";
import { intersectBoxes } from "../selection/types";
import type { CanvasSceneNode } from "../scene/canvasSceneNodeTypes";
import {
  buildMaskGradientShader,
  determineMaskMode,
  applyMaskImage,
} from "./nodeRendererMask";
import { getSkImage, loadSkImage } from "./imageCache";
import { getSkiaNode } from "./useSkiaNode";
import { PageLocalMap, PageSpace, shiftClip, shiftRect } from "./pageSpace";
import {
  horizontalPanPaintFor,
  type HorizontalPanPaint,
} from "./horizontalPanPaint";
import { scrollNodeOf, scrollOffsetOf } from "./propertyNodes";
import { linkParagraphOwner } from "./retainedParagraph";
import {
  getDragVisualOffset,
  getSiblingOffset,
  hasDragSiblingOffsets,
} from "./nodeRendererTree";
import {
  renderBox,
  renderText,
  renderImage,
  renderLine,
  renderIconPath,
  renderPath,
  renderPartialBorder,
  renderScrollbar,
  buildClipPath,
  getEditingElementId,
  recordTextDrawOrigin,
} from "./nodeRenderers";
import {
  beginRenderEffects,
  endRenderEffects,
  countEffectLayers,
} from "./effects";
import { isTransparentBoxPaint } from "./nodeRendererBorders";
import { rrectFromRadii } from "./nodeRendererClip";
import { toSkiaBlendMode } from "./blendModes";
import { getCacheMetrics } from "./cacheMetrics";
import { addCommandCount, incrementDrawCall } from "./drawStats";
import { renderCounters, renderDebug, renderScope } from "./renderCounters";
import { acquirePooledPaint, releasePooledPaint } from "./paints";
import {
  ensureNodePictureFontGeneration,
  EMPTY_NODE_PICTURE,
  type CachedNodePicture,
  getCachedNodePicture,
  hasNodePicture,
  invalidateNodePicture,
  isNodePictureCacheEnabled,
  isVolatileNode,
  storeNodePicture,
  storeWarmNodePicture,
  takeWarmTextPaint,
} from "./nodePictureCache";
import { WASM_FLAGS } from "../wasm-bindings/featureFlags";
import * as spatialIndex from "../wasm-bindings/spatialIndex";
import { resolveStickyOffset } from "../layout/stickyResolver";
import {
  getPagePositionPresentationSnapshot,
  readPagePositionDelta,
  type PagePositionPresentationSnapshot,
} from "../interaction/pagePositionPresentation";
import { getCanvasFramePresentationSnapshot } from "../canvasFramePresentation";
import { resolveTextLineMetrics, resolveTextNodeDebug } from "./textDrawOrigin";
import {
  NO_PAINT_GRID_PHASE,
  clearPaintGrid,
  gridBox,
  gridEdgeX,
  gridEdgeY,
  paintGridPhase,
  paintGridReach,
  setPaintGrid,
  LAYER_TEXT_SLACK,
  layerOrigin,
} from "./paintGrid";
import {
  CMD_CHILDREN_BEGIN,
  CMD_CHILDREN_END,
  CMD_DRAW,
  CMD_ELEMENT_BEGIN,
  CMD_ELEMENT_END,
} from "./renderCommandKinds";

// ── Command 타입 ──────────────────────────────────────────────────────

export const DRAG_ELEMENT_ALPHA = 0.9;

/**
 * ADR-189 Phase 0/G0 read-only baseline metrics.
 *
 * This boundary is deliberately query-opt-in outside the dev server. It
 * counts the actual DFS visits and the SpatialIndex full-snapshot duration
 * without changing the render path or scheduling any work.
 */
const adr189MetricsEnabled =
  typeof window !== "undefined" &&
  (import.meta.env?.DEV ||
    new URLSearchParams(window.location.search).has("adr189Metrics"));

interface CommitLaneBuildMetric {
  readonly durationMs: number;
  readonly visits: number;
  readonly subtree: boolean;
}

const commitLaneBuildMetrics: CommitLaneBuildMetric[] = [];
const commitLaneSpatialIndexDurationsMs: number[] = [];
let commitLaneVisitCount = 0;
let commitLanePatchFallbackCount = 0;
let commitLanePatchWriteCount = 0;
let commitLaneQueueCount = 0;
let commitLanePatchSuccessCount = 0;
let commitLaneSyncCount = 0;
let commitLanePendingSyncCount = 0;
let commitLanePromotedSyncSkipCount = 0;
let commitLaneLastDamageBounds: BoundingBox | null = null;

function recordCommitLaneVisit(): void {
  if (adr189MetricsEnabled) commitLaneVisitCount += 1;
}

function recordCommitLaneBuild(
  startedAt: number,
  visitStart: number,
  subtree: boolean,
): void {
  if (!adr189MetricsEnabled) return;
  commitLaneBuildMetrics.push({
    durationMs: performance.now() - startedAt,
    visits: commitLaneVisitCount - visitStart,
    subtree,
  });
}

function recordCommitLaneSpatialIndex(startedAt: number): void {
  if (adr189MetricsEnabled) {
    commitLaneSpatialIndexDurationsMs.push(performance.now() - startedAt);
  }
}

function resetCommitLaneMetrics(): void {
  commitLaneBuildMetrics.length = 0;
  commitLaneSpatialIndexDurationsMs.length = 0;
  commitLaneVisitCount = 0;
  commitLanePatchFallbackCount = 0;
  commitLanePatchWriteCount = 0;
  commitLaneQueueCount = 0;
  commitLanePatchSuccessCount = 0;
  commitLaneSyncCount = 0;
  commitLanePendingSyncCount = 0;
  commitLanePromotedSyncSkipCount = 0;
  commitLaneLastDamageBounds = null;
}

export function recordCommitLanePatchFallback(): void {
  if (adr189MetricsEnabled) commitLanePatchFallbackCount += 1;
}

export function recordCommitLanePatchWrites(count: number): void {
  if (adr189MetricsEnabled) commitLanePatchWriteCount += count;
}

export function recordCommitLaneQueue(): void {
  if (adr189MetricsEnabled) commitLaneQueueCount += 1;
}

export function recordCommitLanePatchSuccess(): void {
  if (adr189MetricsEnabled) commitLanePatchSuccessCount += 1;
}

export function recordCommitLaneSync(hasPendingCommit: boolean): void {
  if (adr189MetricsEnabled) commitLaneSyncCount += 1;
  if (adr189MetricsEnabled && hasPendingCommit) commitLanePendingSyncCount += 1;
}

export function recordCommitLanePromotedSyncSkip(): void {
  if (adr189MetricsEnabled) commitLanePromotedSyncSkipCount += 1;
}

export function recordCommitLanePatchDamage(
  damageBounds: BoundingBox | undefined,
): void {
  if (!adr189MetricsEnabled) return;
  commitLaneLastDamageBounds = damageBounds ? { ...damageBounds } : null;
}

function getCommitLaneMetricsSnapshot() {
  return {
    buildCount: commitLaneBuildMetrics.length,
    buildMetrics: commitLaneBuildMetrics.map((metric) => ({ ...metric })),
    spatialIndexDurationsMs: [...commitLaneSpatialIndexDurationsMs],
    totalVisits: commitLaneVisitCount,
    patchFallbackCount: commitLanePatchFallbackCount,
    patchWriteCount: commitLanePatchWriteCount,
    queueCount: commitLaneQueueCount,
    patchSuccessCount: commitLanePatchSuccessCount,
    syncCount: commitLaneSyncCount,
    pendingSyncCount: commitLanePendingSyncCount,
    promotedSyncSkipCount: commitLanePromotedSyncSkipCount,
    lastDamageBounds: commitLaneLastDamageBounds
      ? { ...commitLaneLastDamageBounds }
      : null,
    enabled: adr189MetricsEnabled,
  };
}

declare global {
  interface Window {
    __composition_COMMIT_LANE_DEBUG__?: {
      reset: typeof resetCommitLaneMetrics;
      snapshot: typeof getCommitLaneMetricsSnapshot;
    };
  }
}

if (typeof window !== "undefined" && adr189MetricsEnabled) {
  window.__composition_COMMIT_LANE_DEBUG__ = {
    reset: resetCommitLaneMetrics,
    snapshot: getCommitLaneMetricsSnapshot,
  };
}

interface ElementBeginCmd {
  type: typeof CMD_ELEMENT_BEGIN;
  x: number;
  y: number;
  width: number;
  height: number;
  elementId: string;
  visible: boolean;
  transform?: Float32Array;
  clipPath?: ClipPathShape;
  blendMode?: string;
  effects?: EffectStyle[];
  /** position: fixed 요소 — executeRenderCommands에서 camera 역보정 대상 */
  isFixed?: boolean;
  /**
   * ADR-275 Phase 7: a fixed box drawn in its page's children scope — the executor adds back that
   * page's scroll (property node) so the box stays in the viewport while the page scrolls.
   */
  unscrollOwnerId?: string;
  /** CSS mask-image — 요소 전체를 offscreen에 렌더 후 mask 합성 */
  maskImage?: MaskImageStyle;
  /**
   * Where this box's origin stands on its page's device px grid, when `x` · `y` are not its layout
   * offset from its parent (`paintGrid.ts` — the executor adds layout offsets up from the page):
   * `root` = a page root (its `x` · `y` are the page's place in the scene — the grid starts here),
   * `scene` = a top-layer root drawn without its ancestors (`x` · `y` are its place in the scene).
   */
  grid?: "root" | "scene";
  /** The layout offset from the parent where `x` · `y` hold more (a sticky box's moved place). */
  layoutX?: number;
  layoutY?: number;
  /** A layer of its own: the grid starts again at its origin, rounded (`layerOrigin`). */
  ownLayer?: boolean;
  /** ADR-311: the part a group of shapes is of its node (`SkiaNodeData.part`); not read to draw. */
  part?: string;
}

interface DrawCmd {
  type: typeof CMD_DRAW;
  nodeType: SkiaNodeData["type"];
  skiaData: SkiaNodeData;
  width: number;
  height: number;
}

interface ChildrenBeginCmd {
  type: typeof CMD_CHILDREN_BEGIN;
  /**
   * ADR-269: the element whose children follow — the executor reads its scroll position from the
   * property node table (`propertyNodes.ts`), not from the command.
   */
  ownerId: string;
  clipChildren: boolean;
  width: number;
  height: number;
  /** CSS overflow clips descendants at the inner edge of the border (one width, or T · R · B · L). */
  clipBorderInset?: number | SideWidths;
  /**
   * CSS overflow clips descendants to the rounded padding box: the clip as CanvasKit's RRect
   * (LTRB + 8 radii, `childClipRRect`). Absent = square corners (`clipRect`).
   */
  clipRRect?: Float32Array;
}

/**
 * ADR-269 (r1 H1): closes what its `CHILDREN_BEGIN` opened — the executor's frame stack holds it
 * (clip · scroll), so the end never reads a state recorded or looked up apart from the begin.
 */
interface ChildrenEndCmd {
  type: typeof CMD_CHILDREN_END;
  /** The owner's scrollbar is drawn here from the property node table. */
  ownerId: string;
}

interface ElementEndCmd {
  type: typeof CMD_ELEMENT_END;
  hasBlend: boolean;
  effectLayerCount: number;
}

export type RenderCommand =
  ElementBeginCmd | DrawCmd | ChildrenBeginCmd | ChildrenEndCmd | ElementEndCmd;

/** retained drag picture 기록 등 command stream 부분 실행용 옵션. */
export interface RenderCommandExecutionOptions {
  /** 실행할 첫 command index. 기본값 0. */
  start?: number;
  /** 실행 종료 command index(exclusive). 기본값 commands.length. */
  end?: number;
  /**
   * drag target 판정은 유지하되 delta/alpha를 고정한다.
   * retained subtree picture는 origin 좌표/불투명 상태로 한 번 기록한 뒤,
   * 실제 translate/alpha를 picture 바깥 presentation layer에서 적용한다.
   */
  dragPresentationOverride?: {
    dx: number;
    dy: number;
    applyAlpha: boolean;
  };
  /**
   * ADR-263 Phase 2 — 컬링 · 숨김으로 건너뛰는 요소의 서브트리 끝 (stream 의 `subtreeSpans`).
   * 있으면 그 서브트리 안 명령을 하나씩 소비하지 않고 끝으로 점프한다. 판정은 그대로다.
   */
  subtreeSpans?: ReadonlyMap<string, SubtreeSpan>;
}

/**
 * 요소의 self-draw 블록 커맨드 구간 — [start, end).
 *
 * ELEMENT_BEGIN 직후부터 CHILDREN_BEGIN(또는 ELEMENT_END) 직전까지의
 * DRAW + 내부 자식(spec shapes) wrapper 커맨드만 포함한다. 자식 요소 재귀는
 * 구간 밖이므로, 이 구간은 해당 요소의 skiaData + width/height 만의 함수다 —
 * 노드 Picture 캐시(ADR-153 Phase 3)의 record 단위.
 */
export interface SelfSpan {
  start: number;
  end: number;
}

/** element의 ELEMENT_BEGIN부터 짝이 되는 ELEMENT_END 다음까지의 subtree 구간. */
export interface SubtreeSpan {
  start: number;
  end: number;
}

/**
 * ADR-189 commit lane의 piece-table command buffer.
 *
 * `Array` 호환 Proxy를 유지하므로 기존 실행기/디버거는 `commands[i]`와
 * `commands.length`를 그대로 사용한다. 실제 저장소는 immutable source segment
 * 목록이며, subtree 교체는 segment descriptor만 바꾼다. 따라서 tail의 명령을
 * O(N)으로 이동시키지 않고, 새로 기록한 span 길이와 segment 수에 비례한다.
 */
interface CommandSegment {
  readonly source: readonly RenderCommand[];
  readonly start: number;
  readonly end: number;
}

interface CommandCursor {
  readonly source: readonly RenderCommand[];
  readonly offset: number;
  readonly bias: "before" | "after";
}

interface CommandBufferState {
  segments: CommandSegment[];
  starts: number[];
  /**
   * source 배열 → 그 source 를 든 segment 의 index (segment 순서). cursor 해석이 segment 전체를
   * 훑지 않고 자기 source 의 조각만 이분 탐색한다 — 서로 다른 자리를 고칠 때마다 segment 가 둘씩
   * 늘어 (splice 는 합치지 않는다) 선형 해석은 편집한 자리 수에 비례해 느려졌다.
   */
  pieces: Map<readonly RenderCommand[], number[]>;
  /** 같은 source 의 조각이 segment 순서대로 겹치지 않고 offset 이 늘어나는가 (아니면 선형 해석). */
  piecesOrdered: boolean;
  length: number;
  spliceWriteCount: number;
}

const commandBufferStates = new WeakMap<RenderCommand[], CommandBufferState>();

function isArrayIndex(property: PropertyKey): boolean {
  return (
    typeof property === "string" &&
    property.length > 0 &&
    String(Number(property)) === property &&
    Number.isSafeInteger(Number(property)) &&
    Number(property) >= 0
  );
}

function rebuildCommandBufferStarts(state: CommandBufferState): void {
  state.starts = [];
  state.pieces = new Map();
  state.piecesOrdered = true;
  let cursor = 0;
  state.segments.forEach((segment, index) => {
    state.starts.push(cursor);
    cursor += segment.end - segment.start;
    const pieces = state.pieces.get(segment.source);
    if (!pieces) {
      state.pieces.set(segment.source, [index]);
      return;
    }
    if (state.segments[pieces[pieces.length - 1]!]!.end > segment.start)
      state.piecesOrdered = false;
    pieces.push(index);
  });
  state.length = cursor;
}

function commandAt(
  state: CommandBufferState,
  index: number,
): RenderCommand | undefined {
  if (index < 0 || index >= state.length) return undefined;
  let low = 0;
  let high = state.segments.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const start = state.starts[middle]!;
    const segment = state.segments[middle]!;
    const end = start + segment.end - segment.start;
    if (index < start) high = middle - 1;
    else if (index >= end) low = middle + 1;
    else return segment.source[segment.start + index - start];
  }
  return undefined;
}

function commandBufferToArray(state: CommandBufferState): RenderCommand[] {
  const result: RenderCommand[] = [];
  result.length = state.length;
  let cursor = 0;
  for (const segment of state.segments) {
    for (let index = segment.start; index < segment.end; index += 1) {
      result[cursor++] = segment.source[index]!;
    }
  }
  return result;
}

function commandCursorAt(
  state: CommandBufferState,
  index: number,
  bias: "before" | "after",
): CommandCursor {
  if (state.segments.length === 0) {
    return { source: [], offset: 0, bias };
  }
  const clamped = Math.max(0, Math.min(index, state.length));
  const last = state.segments.length - 1;
  // "after" = the segment holding command `clamped` (the buffer end goes to the last segment);
  // "before" = the segment whose end is `clamped` or holds command `clamped - 1` (0 goes to the
  // first). Segments are never empty past the initial one, so the last start below `clamped`
  // (≤ for "after") is that segment.
  let segmentIndex: number;
  if (bias === "after" ? clamped >= state.length : clamped === 0) {
    segmentIndex = bias === "after" ? last : 0;
  } else {
    let low = 0;
    let high = last;
    while (low < high) {
      if (process.env.NODE_ENV === "development")
        renderCounters.spanCursorSteps += 1;
      const middle = (low + high + 1) >> 1;
      const start = state.starts[middle]!;
      if (bias === "after" ? start <= clamped : start < clamped) low = middle;
      else high = middle - 1;
    }
    segmentIndex = low;
  }
  const segment = state.segments[segmentIndex]!;
  return {
    source: segment.source,
    offset: segment.start + clamped - state.starts[segmentIndex]!,
    bias,
  };
}

function commandCursorIndex(
  state: CommandBufferState,
  cursor: CommandCursor,
): number {
  if (!state.piecesOrdered) return commandCursorIndexLinear(state, cursor);
  const pieces = state.pieces.get(cursor.source);
  if (pieces) {
    // The pieces of one source are in segment order with growing, disjoint offsets. "before"
    // takes the first piece ending at or after the offset, "after" the last piece starting at or
    // before it — the same piece the linear scan meets first.
    const before = cursor.bias === "before";
    let low = 0;
    let high = pieces.length - 1;
    while (low < high) {
      if (process.env.NODE_ENV === "development")
        renderCounters.spanCursorSteps += 1;
      if (before) {
        const middle = (low + high) >> 1;
        if (state.segments[pieces[middle]!]!.end >= cursor.offset)
          high = middle;
        else low = middle + 1;
      } else {
        const middle = (low + high + 1) >> 1;
        if (state.segments[pieces[middle]!]!.start <= cursor.offset)
          low = middle;
        else high = middle - 1;
      }
    }
    const segmentIndex = pieces[low]!;
    const segment = state.segments[segmentIndex]!;
    if (
      cursor.offset >= segment.start &&
      (before ? cursor.offset <= segment.end : cursor.offset < segment.end)
    )
      return state.starts[segmentIndex]! + cursor.offset - segment.start;
  }
  // A cursor in a replaced segment is only queried for a stale map entry. Clamp
  // it to the nearest current boundary rather than returning an invalid offset.
  return cursor.bias === "before" ? 0 : state.length;
}

/** The scan `commandCursorIndex` stands for — used when one source's pieces overlap. */
function commandCursorIndexLinear(
  state: CommandBufferState,
  cursor: CommandCursor,
): number {
  let logicalStart = 0;
  for (const segment of state.segments) {
    if (process.env.NODE_ENV === "development")
      renderCounters.spanCursorSteps += 1;
    if (
      segment.source === cursor.source &&
      cursor.offset >= segment.start &&
      (cursor.bias === "before"
        ? cursor.offset <= segment.end
        : cursor.offset < segment.end)
    )
      return logicalStart + cursor.offset - segment.start;
    logicalStart += segment.end - segment.start;
  }
  return cursor.bias === "before" ? 0 : state.length;
}

export class CommandSpanMap<T extends SelfSpan | SubtreeSpan> extends Map<
  string,
  T
> {
  readonly #buffer: RenderCommand[];
  readonly #raw = new Map<
    string,
    { start: CommandCursor; end: CommandCursor }
  >();

  constructor(buffer: RenderCommand[], source: ReadonlyMap<string, T>) {
    super();
    this.#buffer = buffer;
    for (const [key, span] of source) this.set(key, span);
  }

  override get(key: string): T | undefined {
    const span = this.#raw.get(key);
    if (!span) return undefined;
    const state = commandBufferStates.get(this.#buffer);
    if (!state) return undefined;
    return {
      start: commandCursorIndex(state, span.start),
      end: commandCursorIndex(state, span.end),
    } as T;
  }

  override set(key: string, span: T): this {
    const state = commandBufferStates.get(this.#buffer);
    if (!state) return this;
    this.#raw.set(key, {
      start: commandCursorAt(state, span.start, "after"),
      end: commandCursorAt(state, span.end, "before"),
    });
    return this;
  }

  override delete(key: string): boolean {
    return this.#raw.delete(key);
  }

  override has(key: string): boolean {
    return this.#raw.has(key);
  }

  override clear(): void {
    this.#raw.clear();
  }

  override get size(): number {
    return this.#raw.size;
  }

  override entries(): MapIterator<[string, T]> {
    return (function* (owner: CommandSpanMap<T>) {
      for (const key of owner.#raw.keys()) {
        const value = owner.get(key);
        if (value) yield [key, value] as [string, T];
      }
    })(this) as unknown as MapIterator<[string, T]>;
  }

  override keys(): MapIterator<string> {
    return this.#raw.keys() as MapIterator<string>;
  }

  override values(): MapIterator<T> {
    return (function* (owner: CommandSpanMap<T>) {
      for (const key of owner.#raw.keys()) {
        const value = owner.get(key);
        if (value) yield value;
      }
    })(this) as unknown as MapIterator<T>;
  }

  override forEach(
    callbackfn: (value: T, key: string, map: Map<string, T>) => void,
    thisArg?: unknown,
  ): void {
    for (const [key, value] of this.entries()) {
      callbackfn.call(thisArg, value, key, this);
    }
  }

  override [Symbol.iterator](): MapIterator<[string, T]> {
    return this.entries();
  }
}

export function createSegmentedCommandBuffer(
  commands: RenderCommand[],
): RenderCommand[] {
  const state: CommandBufferState = {
    segments: [{ source: commands, start: 0, end: commands.length }],
    starts: [],
    pieces: new Map(),
    piecesOrdered: true,
    length: 0,
    spliceWriteCount: 0,
  };
  rebuildCommandBufferStarts(state);
  const buffer = new Proxy([] as RenderCommand[], {
    get(target, property, receiver) {
      if (property === "length") return state.length;
      if (isArrayIndex(property)) {
        if (process.env.NODE_ENV === "development")
          renderCounters.bufferProxyReads += 1;
        return commandAt(state, Number(property));
      }
      if (property === "slice") {
        return (start?: number, end?: number) =>
          commandBufferToArray(state).slice(start, end);
      }
      if (property === "at") {
        return (index: number) =>
          commandAt(state, index < 0 ? state.length + index : index);
      }
      if (
        property === "map" ||
        property === "filter" ||
        property === "forEach" ||
        property === "some" ||
        property === "every" ||
        property === "find" ||
        property === "findIndex" ||
        property === "reduce" ||
        property === "reduceRight" ||
        property === "includes" ||
        property === "indexOf" ||
        property === "join"
      ) {
        const materialized = commandBufferToArray(state) as unknown as Record<
          string,
          (...args: unknown[]) => unknown
        >;
        return (...args: unknown[]) => materialized[property](...args);
      }
      if (property === Symbol.iterator) {
        return function* iterator() {
          for (let index = 0; index < state.length; index += 1) {
            yield commandAt(state, index);
          }
        };
      }
      return Reflect.get(target, property, receiver);
    },
    ownKeys() {
      return [
        "length",
        ...Array.from({ length: state.length }, (_, i) => String(i)),
      ];
    },
    getOwnPropertyDescriptor(target, property) {
      if (isArrayIndex(property)) {
        const index = Number(property);
        if (index < state.length) {
          return {
            configurable: true,
            enumerable: true,
            value: commandAt(state, index),
            writable: true,
          };
        }
      }
      return Reflect.getOwnPropertyDescriptor(target, property);
    },
    set(_target, property, value) {
      if (isArrayIndex(property)) {
        const index = Number(property);
        if (index < 0 || index >= state.length) return false;
        const replacement = [value as RenderCommand];
        replaceCommandRange(buffer, index, index + 1, replacement);
        return true;
      }
      return false;
    },
  });
  commandBufferStates.set(buffer, state);
  return buffer;
}

/**
 * ADR-263 Phase 1 — Proxy 를 지나지 않는 명령 읽기.
 *
 * piece-table 버퍼의 `commands[i]` 는 Proxy `get` trap → index 문자열 판정 → segment 이분
 * 탐색을 명령마다 지난다. 실행 · 검증 루프는 거의 앞으로만 읽으므로, 지금 segment 의 범위를
 * 들고 있다가 벗어날 때만 다시 찾는다 (복사 0 — splice 의 write ≤ k 계약 그대로). 읽는 동안
 * 버퍼를 splice 하지 않는다는 전제다 (실행 · 검증 한 번 안에서만 쓴다). 평평한 배열은 그대로.
 */
export function createCommandReader(
  commands: RenderCommand[],
): (index: number) => RenderCommand | undefined {
  const state = commandBufferStates.get(commands);
  if (!state) return (index) => commands[index];
  const { segments, starts, length } = state;
  let segStart = 0;
  let segEnd = 0;
  let source: readonly RenderCommand[] = [];
  let offset = 0;
  return (index) => {
    if (index < segStart || index >= segEnd) {
      if (index < 0 || index >= length) return undefined;
      let low = 0;
      let high = segments.length - 1;
      while (low < high) {
        const middle = (low + high + 1) >> 1;
        if (starts[middle]! <= index) low = middle;
        else high = middle - 1;
      }
      const segment = segments[low]!;
      segStart = starts[low]!;
      segEnd = segStart + segment.end - segment.start;
      source = segment.source;
      offset = segment.start - segStart;
    }
    return source[offset + index];
  };
}

/**
 * ADR-307: join a patched command buffer's pieces into one. Every splice leaves up to two more
 * pieces and nothing joins them until a full bind — a document filled page by page ends in one
 * piece per page (66 pages: 68), and a drag over it made a third more calls than over a bound
 * stream. The commands and every span's logical position stay; only the cursors are made again.
 * False = already one piece (or a flat array).
 */
export function compactCommandStream(
  stream: Pick<
    RenderCommandStream,
    "commands" | "selfSpans" | "subtreeSpans" | "childrenSpans"
  >,
): boolean {
  const state = commandBufferStates.get(stream.commands);
  if (!state || state.segments.length <= 1) return false;
  const maps = [
    stream.selfSpans,
    stream.subtreeSpans,
    stream.childrenSpans,
  ].filter(
    (map): map is CommandSpanMap<SelfSpan | SubtreeSpan> =>
      map instanceof CommandSpanMap,
  );
  // (The spans' logical positions, read before the pieces change.)
  const kept = maps.map((map) => [...map.entries()]);
  const flat = commandBufferToArray(state);
  state.segments = [{ source: flat, start: 0, end: flat.length }];
  rebuildCommandBufferStarts(state);
  maps.forEach((map, index) => {
    for (const [key, span] of kept[index]!) map.set(key, span);
  });
  return true;
}

/** How many pieces a command buffer is in (1 = flat; every splice adds up to two). */
export function commandBufferSegmentCount(commands: RenderCommand[]): number {
  return commandBufferStates.get(commands)?.segments.length ?? 1;
}

/** 가변 길이 subtree splice. 반환값은 실제로 교체한 command 수(k)다. */
export function replaceCommandRange(
  commands: RenderCommand[],
  start: number,
  end: number,
  replacement: readonly RenderCommand[],
): number {
  const state = commandBufferStates.get(commands);
  if (!state) {
    commands.splice(start, end - start, ...replacement);
    return replacement.length;
  }
  if (
    start < 0 ||
    end < start ||
    end > state.length ||
    !Number.isInteger(start) ||
    !Number.isInteger(end)
  ) {
    throw new RangeError("Invalid command buffer splice range");
  }

  const next: CommandSegment[] = [];
  let logicalStart = 0;
  for (const segment of state.segments) {
    const segmentLength = segment.end - segment.start;
    const logicalEnd = logicalStart + segmentLength;
    if (logicalEnd <= start || logicalStart >= end) {
      next.push(segment);
    } else {
      if (logicalStart < start) {
        next.push({
          source: segment.source,
          start: segment.start,
          end: segment.start + start - logicalStart,
        });
      }
      if (logicalEnd > end) {
        next.push({
          source: segment.source,
          start: segment.end - (logicalEnd - end),
          end: segment.end,
        });
      }
    }
    logicalStart = logicalEnd;
  }

  if (replacement.length > 0) {
    let insertAt = 0;
    let cursor = 0;
    while (insertAt < next.length && cursor < start) {
      cursor += next[insertAt]!.end - next[insertAt]!.start;
      insertAt += 1;
    }
    const replacementSource = Array.isArray(replacement)
      ? replacement
      : [...replacement];
    next.splice(insertAt, 0, {
      source: replacementSource,
      start: 0,
      end: replacementSource.length,
    });
  }

  state.segments = next;
  state.spliceWriteCount += replacement.length;
  rebuildCommandBufferStarts(state);
  if (
    process.env.NODE_ENV === "development" &&
    next.length > renderCounters.bufferSegmentsPeak
  )
    renderCounters.bufferSegmentsPeak = next.length;
  return replacement.length;
}

/**
 * ADR-264 — 명령 하나를 같은 자리에서 바꾼다 (명령 수 · span 불변). piece-table 은 그 명령을 든
 * segment 의 source 칸에 쓴다 — splice 처럼 segment 를 나누지 않아 segment 수가 늘지 않는다
 * (cursor span map 의 해석 비용이 segment 수에 비례). source 배열은 그 버퍼만 소유한다.
 */
export function writeCommandAt(
  commands: RenderCommand[],
  index: number,
  command: RenderCommand,
): void {
  const state = commandBufferStates.get(commands);
  if (!state) {
    commands[index] = command;
    return;
  }
  if (!Number.isInteger(index) || index < 0 || index >= state.length)
    throw new RangeError("Invalid command buffer index");
  let low = 0;
  let high = state.segments.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (state.starts[middle]! <= index) low = middle;
    else high = middle - 1;
  }
  const segment = state.segments[low]!;
  (segment.source as RenderCommand[])[
    segment.start + index - state.starts[low]!
  ] = command;
}

export function getCommandBufferSpliceWriteCount(
  commands: RenderCommand[],
): number {
  return commandBufferStates.get(commands)?.spliceWriteCount ?? 0;
}

/** subtree만 다시 기록할 때 필요한 DFS parent/render context snapshot. */
export interface SubtreeBuildContext {
  parentAbsX: number;
  parentAbsY: number;
  clipRect: ClipRect;
  cmdOffsetX: number;
  cmdOffsetY: number;
  parentElementId: string | null;
  zOrderKey: string;
  scrollContextKey: string;
  topLayerSubtree: boolean;
}

export interface RenderCommandStream {
  commands: RenderCommand[];
  /** elementId → self-draw 커맨드 구간 (노드 Picture 캐시 record/replay 단위) */
  selfSpans: Map<string, SelfSpan>;
  /** elementId → 전체 subtree 커맨드 구간 ([start, end)) */
  subtreeSpans: Map<string, SubtreeSpan>;
  /** elementId → CHILDREN_BEGIN부터 CHILDREN_END 다음까지의 구간 ([start, end)) */
  childrenSpans: Map<string, SubtreeSpan>;
  /** hit bounds 밖 paint가 가능해 sparse damage 후보를 안전하게 한정할 수 없는 요소. */
  damageUnsafeElementIds: Set<string>;
  /** elementId → 해당 element에 적용된 조상 누적 clip rect snapshot */
  clipContextByElement: Map<string, ClipRect>;
  /** elementId → 형제 순서/z-index/top-layer를 포함한 순서 키 */
  zOrderKeyByElement: Map<string, string>;
  /** elementId → 해당 element가 의존하는 조상 scroll/sticky context 키 */
  scrollContextKeyByElement: Map<string, string>;
  /** elementId → local subtree 재기록에 필요한 parent/render context */
  subtreeBuildContextByElement: Map<string, SubtreeBuildContext>;
  /**
   * drag top layer · fixed 상자와 그 자손 — 부분 재기록 · 이동을 거부하는 집합. stream 최상위에 장면
   * 좌표로 기록됐다는 뜻이 아니다 (fixed 는 페이지 자식 안에 기록 — 그 판정은 context 의 `topLayerSubtree`).
   */
  topLayerElementIds: Set<string>;
  /**
   * ADR-269: elementId → 그 자리에 기록된 자식 요소 id (그린 순서). 명령을 훑지 않고 서브트리 요소를
   * 열거한다 (옮기기 검사 `checkTranslate`). 자식 없는 요소는 등재하지 않는다.
   */
  childElementIds: Map<string, readonly string[]>;
  boundsMap: Map<string, BoundingBox>;
  /**
   * 클립 인지 히트 영역 — `boundsMap` 을 조상 clip rect 로 교차한 결과.
   *
   * `boundsMap` 은 요소 원본 박스(오버레이/텍스트 편집/측정 기준)라 조상이
   * overflow hidden/clip/scroll/auto 로 잘라낸 영역까지 포함한다. 포인터 판정에
   * 그대로 쓰면 **화면에 없는 영역이 히트**된다 (ListBox maxHeight:300 + 내용 350
   * 에서 y=310 클릭 시 body 대신 ListBox 선택). 히트 계열 소비자는 본 맵을 쓴다.
   * 교차 결과가 비면 아예 등재하지 않는다 = 히트 불가.
   */
  hitBoundsMap: Map<string, BoundingBox>;
  /**
   * 2026-11-22: element → page and each page's origin offset — the four geometry maps above store
   * page-local values (`pageSpace.ts`), so moving a page frame changes one offset.
   */
  pages: PageSpace;
  /** draw/hit snapshot이 함께 소비하는 presentation revision */
  presentationRevision: number;
  /** rootKey별 targeted presentation revision */
  presentationRevisionByRootKey: Map<string, number>;
  /** presentation delta가 얹힌 canonical full publish revision */
  baseCanonicalRevision: number;
}

export interface SubtreeCommandBuildInput {
  readonly rootId: string;
  readonly childrenMap: Map<string, CanvasSceneNode[]>;
  readonly layoutMap: ReadonlyMap<string, ComputedLayout>;
  readonly context: SubtreeBuildContext;
  readonly revision: {
    presentationRevision: number;
    baseCanonicalRevision: number;
    presentationRevisionByRootKey?: ReadonlyMap<string, number>;
  };
}

/** 씬 절대 좌표 clip rect (조상 누적 교차 결과). null = 클립 없음 */
export type ClipRect = {
  x: number;
  y: number;
  width: number;
  height: number;
} | null;

/** 교차 영역 0 — 서브트리 전체가 잘림. 크기 0 이라 모든 교차가 null 이 된다. */
const EMPTY_CLIP: ClipRect = { x: 0, y: 0, width: 0, height: 0 };

/**
 * bounds 를 clip rect 로 교차한다. 교차 영역이 없으면 null.
 *
 * 렌더러(`executeRenderCommands` CMD_CHILDREN_BEGIN)가 적용하는 clip 과 동일 계약:
 * clip rect 는 클리핑 조상의 절대 박스이며, 요소 자신의 clipChildren 은 자식에만 적용된다.
 */
function intersectBounds(
  bounds: BoundingBox,
  clip: ClipRect,
): BoundingBox | null {
  if (!clip) return bounds;
  return intersectBoxes(bounds, clip);
}

function cloneClipRect(clip: ClipRect): ClipRect {
  return clip ? { ...clip } : null;
}

/** 요소의 hit bounds — 상자를 조상 누적 clip 으로 교차한 것 (비면 null = 미등재). */
export function hitBoundsOf(
  bounds: BoundingBox,
  clip: ClipRect,
): BoundingBox | null {
  return intersectBounds(bounds, clip);
}

const NO_INSET: SideWidths = [0, 0, 0, 0];

function clipInsetSides(inset: number | SideWidths | undefined): SideWidths {
  if (!inset) return NO_INSET;
  return typeof inset === "number" ? [inset, inset, inset, inset] : inset;
}

/**
 * 자식에게 넘기는 clip rect — 렌더러의 CMD_CHILDREN_BEGIN clipRect(0,0,width,height) 를 요소의
 * 절대 좌표 (`absX` · `absY`) 로 옮겨 조상 clip 과 교차한 것. scroll translate 는 clip 적용
 * **뒤** 라 clip 원점은 스크롤 미반영. `visitElement` 와 ADR-264 옮기기 (`subtreeTranslate.ts`)
 * 가 같은 식을 쓴다.
 */
export function childClipRectOf(
  absX: number,
  absY: number,
  children: {
    readonly clipChildren: boolean;
    readonly width: number;
    readonly height: number;
    readonly clipBorderInset?: number | SideWidths;
  },
  clipRect: ClipRect,
): ClipRect {
  // (A box squeezed to nothing — a Carousel's track in a 20px Carousel — cuts all of its content.)
  if (!children.clipChildren) return clipRect;
  const [top, right, bottom, left] = clipInsetSides(children.clipBorderInset);
  // 조상 clip 과 교차가 비면 EMPTY_CLIP — null(=클립 없음)로 되돌리면
  //   전부 잘린 서브트리가 오히려 무제한 히트 가능해진다.
  return (
    intersectBounds(
      {
        x: absX + left,
        y: absY + top,
        width: Math.max(0, children.width - left - right),
        height: Math.max(0, children.height - top - bottom),
      },
      clipRect,
    ) ?? EMPTY_CLIP
  );
}

/**
 * The rounded padding box `overflow` clips to (CSS Overflow 3 §3 — the box's corner radii less its
 * border), or undefined when every corner is square. Hit · culling bounds stay the rect
 * (`childClipRectOf`).
 */
function childClipRRect(
  borderRadius: number | CornerRadii | undefined,
  width: number,
  height: number,
  inset: number | SideWidths,
): Float32Array | undefined {
  if (!borderRadius || width <= 0 || height <= 0) return undefined;
  const outer = resolveCssCornerRadii(
    typeof borderRadius === "number"
      ? [borderRadius, borderRadius, borderRadius, borderRadius]
      : borderRadius,
    width,
    height,
  );
  const sides = clipInsetSides(inset);
  const [top, right, bottom, left] = sides;
  const { rx, ry } = resolveInnerCornerRadii(outer, sides);
  if (!rx.some((radius, corner) => radius > 0 && ry[corner]! > 0))
    return undefined;
  return rrectFromRadii(
    left,
    top,
    Math.max(0, width - left - right),
    Math.max(0, height - top - bottom),
    rx,
    ry,
  );
}

interface DeferredDragRootVisit {
  elementId: string;
  parentAbsX: number;
  parentAbsY: number;
  parentElementId: string | null;
}

interface VisitOptions {
  // ADR-178: 다중 선택 드래그 — 드래그 root 마다 top-layer 재방문을 유예한다.
  // 정규화(조상 포함 시 자손 제외)된 집합이라 유예 root 간 조상-자손 중복 없음.
  deferredDragRoots?: DeferredDragRootVisit[];
  dragRootIds?: ReadonlySet<string> | null;
  renderAsTopLayer?: boolean;
  /**
   * ADR-264: 자기 명령만 기록한다 — 자식은 방문하지 않고 자식에게 넘길 문맥만 여기에 남긴다
   * (`CHILDREN_BEGIN` · `CHILDREN_END` 는 그대로 낸다). root 호출에만 쓴다.
   */
  selfOnlyChildContexts?: Map<string, SubtreeBuildContext>;
  /** ADR-275 Phase 7: the page whose viewport the fixed boxes met below it are drawn in. */
  fixedLayer?: FixedLayer;
}

/**
 * ADR-275 Phase 7 — `position: fixed` boxes are drawn at their page's level: out of their ancestors'
 * clips and scrolls (CSS — the viewport is their containing block), right after the page child that
 * holds them (tree order), under the page's clip, with the page's scroll added back
 * (`unscrollOwnerId`). Their place is the engine's (viewport-placed) layout from the page origin.
 */
interface FixedLayer {
  readonly pageId: string;
  readonly pageAbsX: number;
  readonly pageAbsY: number;
  clip: ClipRect;
  readonly pending: Array<{ id: string; parentId: string }>;
  readonly overlays: Array<{ id: string; parentId: string }>;
}

/**
 * The parent of every drawn child, for `offsetInPage` — made once per stream build and shared by
 * every page's layer (it was made per page: pages × records, CANVAS_PERF_SCALING_2026-11 B5).
 * `buildRenderCommandStream` drops it at its start: the binding edits `childrenMap` in place
 * between builds.
 */
let streamParents:
  | {
      readonly childrenMap: Map<string, CanvasSceneNode[]>;
      readonly parents: Map<string, string>;
    }
  | undefined;

function parentsOf(
  childrenMap: Map<string, CanvasSceneNode[]>,
): Map<string, string> {
  if (streamParents?.childrenMap !== childrenMap) {
    const parents = new Map<string, string>();
    for (const [parent, kids] of childrenMap)
      for (const kid of kids) parents.set(kid.id, parent);
    streamParents = { childrenMap, parents };
  }
  return streamParents.parents;
}

/** A record's border-box origin from its page's, by the layout (unscrolled). */
function offsetInPage(
  layer: FixedLayer,
  id: string,
  childrenMap: Map<string, CanvasSceneNode[]>,
  layoutMap: ReadonlyMap<string, ComputedLayout>,
): { x: number; y: number } {
  const parents = parentsOf(childrenMap);
  let x = 0;
  let y = 0;
  for (
    let cursor: string | undefined = id;
    cursor && cursor !== layer.pageId;
    cursor = parents.get(cursor)
  ) {
    const layout = layoutMap.get(cursor);
    x += layout?.x ?? 0;
    y += layout?.y ?? 0;
  }
  return { x, y };
}

/** 최신 boundsMap 캐시 (씬 좌표 — 개발용 진단) */
let _lastBoundsMap: Map<string, BoundingBox> = new Map();

let stillNodeOf: ((id: string) => SkiaNodeData | undefined) | undefined;
/**
 * Build a stream from nodes of its own, at rest (ADR-311 — a still scene next to the live Canvas):
 * for the synchronous span of `run` the registry, the scroll table and a drag are not read.
 */
export function withStillNodes<T>(
  nodeOf: (id: string) => SkiaNodeData | undefined,
  run: () => T,
): T {
  const previous = stillNodeOf;
  stillNodeOf = nodeOf;
  try {
    return run();
  } finally {
    stillNodeOf = previous;
  }
}
function streamNodeOf(id: string): SkiaNodeData | undefined {
  return stillNodeOf ? stillNodeOf(id) : getSkiaNode(id);
}
const AT_REST = { scrollTop: 0, scrollLeft: 0 } as const;
function streamScrollOf(id: string): { scrollTop: number; scrollLeft: number } {
  return stillNodeOf ? AT_REST : scrollOffsetOf(id);
}

/** 씬 좌표 기반 요소 bounds 조회 (카메라 변환 미포함) */
export function getSceneBounds(elementId: string): BoundingBox | undefined {
  return _lastBoundsMap.get(elementId);
}

/**
 * Counts in-place stream writes (every patcher publishes once per atomic write): a writer that keeps
 * state between two writes of its own (the drag layer) sees whether anything else wrote between.
 */
let patchedStreamEpoch = 0;
export function getPatchedStreamEpoch(): number {
  return patchedStreamEpoch;
}

/** The context a drag root is recorded with on the stream's top layer (`deferredDragRoots`). */
export function topLayerSubtreeContext(
  id: string,
  parentAbsX: number,
  parentAbsY: number,
  parentElementId: string | null,
): SubtreeBuildContext {
  return {
    parentAbsX,
    parentAbsY,
    clipRect: null,
    cmdOffsetX: 0,
    cmdOffsetY: 0,
    parentElementId,
    zOrderKey: `top-layer:${id}`,
    scrollContextKey: "top-layer-scroll-context",
    topLayerSubtree: true,
  };
}

/** Publish the scene bounds for diagnostics after an atomic patch. Hit testing reads the stream directly. */
export function publishPatchedCommandStreamSnapshot(
  stream: Pick<RenderCommandStream, "boundsMap">,
): void {
  patchedStreamEpoch += 1;
  _lastBoundsMap = stream.boundsMap;
}

// ── updateTextChildren (SkiaOverlay.tsx:91-129에서 이동) ──────────────

export function updateTextChildren(
  children: SkiaNodeData[] | undefined,
  parentWidth: number,
  parentHeight: number,
): SkiaNodeData[] | undefined {
  return children?.map((child: SkiaNodeData) => {
    if (child.type === "text" && child.text) {
      if (child.text.autoCenter === false) {
        return child;
      }
      const fontSize = child.text.fontSize || 14;
      const lineHeight = child.text.lineHeight || fontSize * 1.2;
      return {
        ...child,
        width: parentWidth,
        height: parentHeight,
        text: {
          ...child.text,
          maxWidth: parentWidth,
          paddingTop: Math.max(0, (parentHeight - lineHeight) / 2),
        },
      };
    }
    // (A box that cuts its children at its own box — a shape's `clip` container — is that box:
    //  resized to the element it lost the pixel it reached into, and a Gantt row's weekend hatch
    //  stopped one px short of the row line under it, 2026-12-24.)
    if (child.type === "box" && child.clipPath) return child;
    if (child.type === "box" && child.children && child.children.length > 0) {
      const updatedChildren = updateTextChildren(
        child.children,
        parentWidth,
        parentHeight,
      );
      return {
        ...child,
        width: parentWidth,
        height: parentHeight,
        children: updatedChildren,
      };
    }
    return child;
  });
}

// ── buildRenderCommandStream ──────────────────────────────────────────

// 캐시
let _cachedStream: RenderCommandStream | null = null;
let _cacheRegVersion = -1;
let _cachePagePosVersion = -1;
let _cacheFramePosVersion = -1;
let _cacheLayoutVersion = -1;
let _cacheRootSignature = "";
// 자식 맵 identity — filtered children map (layout 의 접힘 결과) 이 layoutVersion 없이 바뀌는 경우
//   (2026-09-21 TagGroup maxRows: 접힘 재발행이 layoutVersion 을 안 올린다) 캐시가 옛 자식으로
//   그린 stream 을 돌려줬다. 같은 layoutVersion 이라도 childrenMap 객체가 다르면 다시 만든다.
let _cacheChildrenMap: Map<string, CanvasSceneNode[]> | null = null;
/** 직전 miss 가 명시적 invalidateCommandStreamCache() 호출로 인한 것인지 구분 */
let _explicitInvalidate = false;

/**
 * ADR-153 Phase 1-a: command stream 캐시 miss 사유 분류 (dev-only 호출).
 * 5중 키 중 어떤 성분이 어긋났는지 판정한다 — 복합 mismatch 는 "+" 로 연결.
 */
function classifyCommandStreamMiss(
  registryVersion: number,
  pagePosVersion: number,
  framePosVersion: number,
  layoutVersion: number,
  rootSignature: string,
): string {
  if (!_cachedStream) return _explicitInvalidate ? "forced" : "cold";
  const reasons: string[] = [];
  if (registryVersion !== _cacheRegVersion) reasons.push("registry");
  if (layoutVersion !== _cacheLayoutVersion) reasons.push("layout");
  if (pagePosVersion !== _cachePagePosVersion) reasons.push("page-pos");
  if (framePosVersion !== _cacheFramePosVersion) reasons.push("frame-pos");
  if (rootSignature !== _cacheRootSignature) reasons.push("root-signature");
  return reasons.length > 0 ? reasons.join("+") : "unknown";
}

/**
 * 캐시 기반 커맨드 스트림 획득.
 *
 * registryVersion + pagePositionsVersion + framePositionsVersion + sharedLayoutVersion 4중 키.
 * ADR-111 P3-δ: framePositionsVersion 추가 — frame 좌표 변경 시 invalidate (D3=A 단일 맵
 * 통합 후에도 frame 영역 카운터는 별도 추적, page-only 변경과 frame-only 변경을 구분 캐시).
 */
export function getCachedCommandStream(
  rootElementIds: string[],
  childrenMap: Map<string, CanvasSceneNode[]>,
  layoutMap: ReadonlyMap<string, ComputedLayout>,
  pagePositions: Record<string, { x: number; y: number }>,
  registryVersion: number,
  pagePosVersion: number,
  framePosVersion: number,
  layoutVersion: number,
  revision: {
    presentationRevision?: number;
    baseCanonicalRevision?: number;
    presentationRevisionByRootKey?: ReadonlyMap<string, number>;
  } = {},
): RenderCommandStream {
  const rootSignature = rootElementIds.join("|");
  if (
    _cachedStream &&
    registryVersion === _cacheRegVersion &&
    pagePosVersion === _cachePagePosVersion &&
    framePosVersion === _cacheFramePosVersion &&
    layoutVersion === _cacheLayoutVersion &&
    rootSignature === _cacheRootSignature &&
    childrenMap === _cacheChildrenMap
  ) {
    if (process.env.NODE_ENV === "development") {
      getCacheMetrics("commandStream").recordHit();
    }
    return _cachedStream;
  }

  if (process.env.NODE_ENV === "development") {
    getCacheMetrics("commandStream").recordMiss(
      classifyCommandStreamMiss(
        registryVersion,
        pagePosVersion,
        framePosVersion,
        layoutVersion,
        rootSignature,
      ),
    );
  }

  const stream = buildRenderCommandStream(
    rootElementIds,
    childrenMap,
    layoutMap,
    pagePositions,
    {
      presentationRevision: revision.presentationRevision ?? 0,
      baseCanonicalRevision: revision.baseCanonicalRevision ?? layoutVersion,
      presentationRevisionByRootKey: revision.presentationRevisionByRootKey,
    },
  );

  _cachedStream = stream;
  _cacheRegVersion = registryVersion;
  _cachePagePosVersion = pagePosVersion;
  _cacheFramePosVersion = framePosVersion;
  _cacheLayoutVersion = layoutVersion;
  _cacheRootSignature = rootSignature;
  _cacheChildrenMap = childrenMap;
  _explicitInvalidate = false;

  return stream;
}

/**
 * 커맨드 스트림 캐시 무효화 (pagePositions stale 프레임 등)
 */
export function invalidateCommandStreamCache(): void {
  _cachedStream = null;
  _cacheRootSignature = "";
  _explicitInvalidate = true;
}

/**
 * elementsMap + childrenMap + layoutMap + skiaNodeRegistry에서 직접
 * RenderCommand[] 플랫 배열을 구성한다.
 *
 * DFS pre-order: 각 페이지 body에서 시작.
 */
export function buildRenderCommandStream(
  rootElementIds: string[],
  childrenMap: Map<string, CanvasSceneNode[]>,
  layoutMap: ReadonlyMap<string, ComputedLayout>,
  pagePositions: Record<string, { x: number; y: number }>,
  revision: {
    presentationRevision: number;
    baseCanonicalRevision: number;
    presentationRevisionByRootKey?: ReadonlyMap<string, number>;
  } = { presentationRevision: 0, baseCanonicalRevision: 0 },
  options: {
    syncSpatialIndexSnapshot?: boolean;
    publishBoundsSnapshot?: boolean;
    subtreeContext?: SubtreeBuildContext;
    selfOnlyChildContexts?: Map<string, SubtreeBuildContext>;
  } = {},
): RenderCommandStream {
  streamParents = undefined;
  const metricsBuildStart = adr189MetricsEnabled ? performance.now() : 0;
  const metricsVisitStart = commitLaneVisitCount;
  const commands: RenderCommand[] = [];
  const selfSpans = new Map<string, SelfSpan>();
  const subtreeSpans = new Map<string, SubtreeSpan>();
  const childrenSpans = new Map<string, SubtreeSpan>();
  const damageUnsafeElementIds = new Set<string>();
  // Scene geometry is stored page-local (`pageSpace.ts`): a page frame moves by one offset.
  const pages = new PageSpace();
  const clipContextByElement = new PageLocalMap<ClipRect>(
    pages,
    shiftClip,
    true,
  );
  const zOrderKeyByElement = new Map<string, string>();
  const scrollContextKeyByElement = new Map<string, string>();
  const subtreeBuildContextByElement = new PageLocalMap<SubtreeBuildContext>(
    pages,
    shiftBuildContext,
    true,
  );
  const topLayerElementIds = new Set<string>();
  const childElementIds = new Map<string, readonly string[]>();
  const boundsMap = new PageLocalMap<BoundingBox>(pages, shiftRect, false);
  const hitBoundsMap = new PageLocalMap<BoundingBox>(pages, shiftRect, false);
  const presentationRevisionByRootKey = new Map(
    revision.presentationRevisionByRootKey ?? [],
  );
  const dragRootIds = stillNodeOf
    ? null
    : (getDragVisualOffset()?.elementIds ?? null);
  const deferredDragRoots: DeferredDragRootVisit[] = [];
  const visitOptions: VisitOptions = {
    deferredDragRoots,
    dragRootIds,
  };

  for (const bodyId of rootElementIds) {
    const pagePos = pagePositions[bodyId];
    const offsetX = pagePos?.x ?? 0;
    const offsetY = pagePos?.y ?? 0;

    const subtreeContext = options.subtreeContext;
    visitElement(
      bodyId,
      subtreeContext?.parentAbsX ?? offsetX,
      subtreeContext?.parentAbsY ?? offsetY,
      commands,
      selfSpans,
      subtreeSpans,
      childrenSpans,
      damageUnsafeElementIds,
      clipContextByElement,
      zOrderKeyByElement,
      scrollContextKeyByElement,
      subtreeBuildContextByElement,
      topLayerElementIds,
      childElementIds,
      boundsMap,
      hitBoundsMap,
      subtreeContext?.clipRect ?? null,
      childrenMap,
      layoutMap,
      subtreeContext?.cmdOffsetX ?? offsetX,
      subtreeContext?.cmdOffsetY ?? offsetY,
      subtreeContext?.parentElementId ?? null,
      subtreeContext
        ? {
            renderAsTopLayer: subtreeContext.topLayerSubtree,
            ...(options.selfOnlyChildContexts
              ? { selfOnlyChildContexts: options.selfOnlyChildContexts }
              : {}),
          }
        : visitOptions,
      subtreeContext?.zOrderKey ?? `${bodyId}:root`,
      subtreeContext?.scrollContextKey ?? "root-scroll-context",
      subtreeContext?.topLayerSubtree ?? false,
    );
  }

  // top-layer 재방문은 조상의 clip save/restore 밖에서 그려진다 → clip 미적용.
  // ADR-178: 유예 목록은 드래그 대상 수 비례 (정규화 집합 — G3 상한 축).
  for (const deferred of deferredDragRoots) {
    // (`topLayerSubtreeContext` — the drag layer splice records the same context.)
    const top = topLayerSubtreeContext(
      deferred.elementId,
      deferred.parentAbsX,
      deferred.parentAbsY,
      deferred.parentElementId,
    );
    visitElement(
      deferred.elementId,
      top.parentAbsX,
      top.parentAbsY,
      commands,
      selfSpans,
      subtreeSpans,
      childrenSpans,
      damageUnsafeElementIds,
      clipContextByElement,
      zOrderKeyByElement,
      scrollContextKeyByElement,
      subtreeBuildContextByElement,
      topLayerElementIds,
      childElementIds,
      boundsMap,
      hitBoundsMap,
      top.clipRect,
      childrenMap,
      layoutMap,
      top.cmdOffsetX,
      top.cmdOffsetY,
      top.parentElementId,
      { renderAsTopLayer: true },
      top.zOrderKey,
      top.scrollContextKey,
      top.topLayerSubtree,
    );
  }

  assignPages(pages, subtreeBuildContextByElement);

  // SpatialIndex 동기화: 클립 인지 히트 영역을 반영 (화면에 없는 영역은 히트 불가)
  if (options.syncSpatialIndexSnapshot !== false && WASM_FLAGS.SPATIAL_INDEX) {
    const spatialIndexStart = adr189MetricsEnabled ? performance.now() : 0;
    syncSpatialIndex(hitBoundsMap, pages);
    if (adr189MetricsEnabled) recordCommitLaneSpatialIndex(spatialIndexStart);
  }

  // 최신 boundsMap 캐시 (개발용 진단)
  if (options.publishBoundsSnapshot !== false) {
    _lastBoundsMap = boundsMap;
  }

  if (adr189MetricsEnabled) {
    recordCommitLaneBuild(
      metricsBuildStart,
      metricsVisitStart,
      options.subtreeContext !== undefined,
    );
  }

  // commit lane은 이후 subtree splice가 tail command를 이동시키지 않도록
  // piece-table buffer와 cursor 기반 span map으로 승격한다. build 중에는
  // 일반 배열/Map을 사용하므로 DFS hot path의 push 비용은 변하지 않는다.
  const commandBuffer = createSegmentedCommandBuffer(commands);

  return {
    commands: commandBuffer,
    selfSpans: new CommandSpanMap<SelfSpan>(commandBuffer, selfSpans),
    subtreeSpans: new CommandSpanMap<SubtreeSpan>(commandBuffer, subtreeSpans),
    childrenSpans: new CommandSpanMap<SubtreeSpan>(
      commandBuffer,
      childrenSpans,
    ),
    damageUnsafeElementIds,
    clipContextByElement,
    zOrderKeyByElement,
    scrollContextKeyByElement,
    subtreeBuildContextByElement,
    topLayerElementIds,
    childElementIds,
    boundsMap,
    hitBoundsMap,
    pages,
    presentationRevision: revision.presentationRevision,
    presentationRevisionByRootKey,
    baseCanonicalRevision: revision.baseCanonicalRevision,
  };
}

/**
 * 현재 stream의 parent/render context를 재사용해 단일 subtree만 기록한다.
 * 전체 scene root를 다시 순회하거나 SpatialIndex full snapshot을 덮어쓰지 않는다.
 */
export function buildSubtreeCommandStream(
  input: SubtreeCommandBuildInput,
): RenderCommandStream {
  return buildRenderCommandStream(
    [input.rootId],
    input.childrenMap,
    input.layoutMap,
    {},
    input.revision,
    {
      syncSpatialIndexSnapshot: false,
      publishBoundsSnapshot: false,
      subtreeContext: input.context,
    },
  );
}

/**
 * ADR-264 — 한 요소의 자기 명령만 기록한다 (`ELEMENT_BEGIN` · self draw · `CHILDREN_BEGIN` ·
 * `CHILDREN_END` · `ELEMENT_END`, 자식 방문 0). 자식에게 넘길 문맥을 같이 돌려준다 — 크기가 바뀐
 * 조상을 자식 재기록 없이 고치고 자식은 그 문맥으로 옮긴다.
 */
export function buildSelfCommandStream(input: SubtreeCommandBuildInput): {
  stream: RenderCommandStream;
  childContexts: Map<string, SubtreeBuildContext>;
} {
  const childContexts = new Map<string, SubtreeBuildContext>();
  const stream = buildRenderCommandStream(
    [input.rootId],
    input.childrenMap,
    input.layoutMap,
    {},
    input.revision,
    {
      syncSpatialIndexSnapshot: false,
      publishBoundsSnapshot: false,
      subtreeContext: input.context,
      selfOnlyChildContexts: childContexts,
    },
  );
  return { stream, childContexts };
}

export function getCachedCommandStreamSnapshot(): RenderCommandStream | null {
  return _cachedStream;
}

interface RenderCommandDebugNodeSnapshot {
  readonly available: boolean;
  readonly baseCanonicalRevision?: number;
  readonly bounds?: BoundingBox;
  readonly centerHitIds?: readonly string[];
  readonly commandCount?: number;
  readonly hitBounds?: BoundingBox;
  readonly boundsIdentity?: number;
  readonly hitBoundsIdentity?: number;
  readonly presentationRevision?: number;
  readonly subtreeSpan?: SubtreeSpan;
}

const renderCommandDebugIdentity = new WeakMap<object, number>();
let nextRenderCommandDebugIdentity = 1;

function readRenderCommandDebugIdentity(value: unknown): number | undefined {
  if (!value || typeof value !== "object") return undefined;
  const object = value as object;
  const existing = renderCommandDebugIdentity.get(object);
  if (existing !== undefined) return existing;
  const identity = nextRenderCommandDebugIdentity++;
  renderCommandDebugIdentity.set(object, identity);
  return identity;
}

declare global {
  interface Window {
    __composition_RENDER_COMMAND_DEBUG__?: {
      readCamera(): {
        readonly zoom: number;
        readonly panX: number;
        readonly panY: number;
      } | null;
      readNode(elementId: string): RenderCommandDebugNodeSnapshot;
    };
  }
}

// SkiaCanvas가 실제 소비하는 renderCommands module singleton을 live 검증에 노출한다.
// 직접 dynamic import한 module은 Vite HMR query 차이로 cold cache를 읽을 수 있다.
// dev parity와 opt-in production benchmark에서만 read-only summary를 제공한다.
if (
  typeof window !== "undefined" &&
  (import.meta.env?.DEV ||
    new URLSearchParams(window.location.search).has("adr187Metrics"))
) {
  window.__composition_RENDER_COMMAND_DEBUG__ = {
    readCamera: () => getCanvasFramePresentationSnapshot()?.cameraState ?? null,
    readNode: (elementId) => {
      const stream = getCachedCommandStreamSnapshot();
      if (!stream) return { available: false };
      const hitBounds = stream.hitBoundsMap.get(elementId);
      return {
        available: true,
        baseCanonicalRevision: stream.baseCanonicalRevision,
        bounds: stream.boundsMap.get(elementId),
        boundsIdentity: readRenderCommandDebugIdentity(
          stream.boundsMap.get(elementId),
        ),
        centerHitIds: hitBounds
          ? spatialIndex.hitTestPoint(
              hitBounds.x + hitBounds.width / 2,
              hitBounds.y + hitBounds.height / 2,
            )
          : [],
        commandCount: stream.commands.length,
        hitBounds,
        hitBoundsIdentity: readRenderCommandDebugIdentity(hitBounds),
        presentationRevision: stream.presentationRevision,
        subtreeSpan: stream.subtreeSpans.get(elementId),
      };
    },
  };
}

/**
 * boundsMap → SpatialIndex 동기화.
 *
 * renderCommands가 씬 좌표(페이지 오프셋 포함) 절대좌표로 boundsMap을 구성하므로,
 * 항상 최신 씬 좌표 기반 SpatialIndex를 유지한다.
 * elementRegistry.updateElementBounds()의 스크린 좌표 동기화를 대체.
 */
function syncSpatialIndex(
  boundsMap: Map<string, BoundingBox>,
  pages: PageSpace,
): void {
  const items: Array<{
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }> = [];
  for (const [id, bounds] of boundsMap) {
    if (bounds.width > 0 && bounds.height > 0) {
      items.push({
        id,
        x: bounds.x,
        y: bounds.y,
        w: bounds.width,
        h: bounds.height,
      });
    }
  }
  // batchUpdate는 full snapshot 계약이므로, 이전 frame에만 존재하던 clip-out/삭제
  // 요소도 wrapper가 diff를 계산해 SpatialIndex에서 제거한다.
  spatialIndex.batchUpdate(items, pages);
}

/** A build context moved with its page: the parent's place and clip (the command offset is local). */
export function shiftBuildContext(
  context: SubtreeBuildContext,
  dx: number,
  dy: number,
): SubtreeBuildContext {
  return {
    ...context,
    parentAbsX: context.parentAbsX + dx,
    parentAbsY: context.parentAbsY + dy,
    clipRect: shiftClip(context.clipRect, dx, dy),
  };
}

/**
 * Each recorded element's page — its scene root, up its recorded parents (a drag's top layer is
 * recorded under its page too). A subtree build's root has no parent in it: unassigned there (the
 * splice assigns the stream's page — `adoptSubtreeEntries`).
 */
function assignPages(
  pages: PageSpace,
  contexts: ReadonlyMap<string, SubtreeBuildContext>,
): void {
  const resolve = (id: string): string | undefined => {
    const known = pages.pageOf(id);
    if (known !== undefined) return known;
    const context = contexts.get(id);
    if (!context) return undefined;
    const page =
      context.parentElementId === null ? id : resolve(context.parentElementId);
    if (page !== undefined) pages.assign(id, page);
    return page;
  };
  for (const id of contexts.keys()) resolve(id);
}

/**
 * DFS pre-order 순회: 단일 element를 커맨드 스트림으로 변환.
 *
 * @param cmdOffsetX - 커맨드의 x에 추가할 오프셋 (페이지 오프셋용, 루트 호출에만 전달)
 * @param cmdOffsetY - 커맨드의 y에 추가할 오프셋 (페이지 오프셋용, 루트 호출에만 전달)
 * @param parentElementId - 부모 elementId (자식 문맥 기록용)
 */
/**
 * 요소의 BEGIN — 실행기가 요소를 그리기 전에 여는 것 (자리 · transform · clip-path · blend · 효과 · mask).
 * 장면의 요소 (`visitElement`) 와 장면 밖 그리기 (`drawDetachedNode`) 가 같은 명령을 낸다.
 */
function elementBeginOf(
  skiaData: SkiaNodeData,
  x: number,
  y: number,
  width: number,
  height: number,
  elementId: string,
  unscrollOwnerId?: string,
  grid?: Pick<ElementBeginCmd, "grid" | "layoutX" | "layoutY">,
): ElementBeginCmd {
  return {
    type: CMD_ELEMENT_BEGIN,
    x,
    y,
    width,
    height,
    elementId,
    visible: skiaData.visible,
    transform: skiaData.transform,
    clipPath: skiaData.clipPath,
    blendMode: skiaData.blendMode,
    effects: skiaData.effects,
    isFixed: skiaData.isFixed,
    ...(unscrollOwnerId ? { unscrollOwnerId } : {}),
    maskImage: skiaData.maskImage,
    ...(skiaData.ownLayer ? { ownLayer: true } : {}),
    ...grid,
  };
}

/**
 * 요소의 자식 구간을 여는 명령 — 자식 clip 의 상자 (네모 또는 둥근 안쪽 상자) 를 여기서 정한다.
 * `childClipRectOf` 가 같은 값 (`clipChildren` · `width` · `height` · `clipBorderInset`) 을 읽는다.
 */
function childrenBeginOf(
  skiaData: SkiaNodeData,
  ownerId: string,
  width: number,
  height: number,
): ChildrenBeginCmd {
  const clipChildren = skiaData.clipChildren ?? false;
  // ADR-050: clipChildren일 때 skiaData의 원본 크기 사용 (pageWidth/Height)
  // layoutMap의 height는 enrichment로 확장될 수 있어 clip이 무효화됨
  const clipWidth = clipChildren && skiaData.width > 0 ? skiaData.width : width;
  const clipHeight =
    clipChildren && skiaData.height > 0 ? skiaData.height : height;
  // Phase 3 catalog test binding opts in; product builders retain HEAD's
  // full-box child clip and hit boundary when this field is absent.
  const clipBorderInset = (clipChildren && skiaData.clipBorderInset) || 0;
  const clipRRect = clipChildren
    ? childClipRRect(
        skiaData.box?.borderRadius,
        clipWidth,
        clipHeight,
        clipBorderInset,
      )
    : undefined;
  return {
    type: CMD_CHILDREN_BEGIN,
    ownerId,
    clipChildren,
    width: clipWidth,
    height: clipHeight,
    ...(clipBorderInset ? { clipBorderInset } : {}),
    ...(clipRRect ? { clipRRect } : {}),
  };
}

/**
 * 요소의 END. 실제 saveLayer 를 여는 effect 수만 센다 (inner drop-shadow 제외) — `beginRenderEffects`
 * 와 같은 predicate. length 를 쓰면 inset 요소에서 over-restore → canvas 스택 붕괴.
 */
function elementEndOf(skiaData: SkiaNodeData): ElementEndCmd {
  return {
    type: CMD_ELEMENT_END,
    hasBlend: !!(skiaData.blendMode && skiaData.blendMode !== "normal"),
    effectLayerCount: skiaData.effects
      ? countEffectLayers(skiaData.effects)
      : 0,
  };
}

function visitElement(
  elementId: string,
  parentAbsX: number,
  parentAbsY: number,
  commands: RenderCommand[],
  selfSpans: Map<string, SelfSpan>,
  subtreeSpans: Map<string, SubtreeSpan>,
  childrenSpans: Map<string, SubtreeSpan>,
  damageUnsafeElementIds: Set<string>,
  clipContextByElement: Map<string, ClipRect>,
  zOrderKeyByElement: Map<string, string>,
  scrollContextKeyByElement: Map<string, string>,
  subtreeBuildContextByElement: Map<string, SubtreeBuildContext>,
  topLayerElementIds: Set<string>,
  childElementIds: Map<string, readonly string[]>,
  boundsMap: Map<string, BoundingBox>,
  hitBoundsMap: Map<string, BoundingBox>,
  clipRect: ClipRect,
  childrenMap: Map<string, CanvasSceneNode[]>,
  layoutMap: ReadonlyMap<string, ComputedLayout>,
  cmdOffsetX: number = 0,
  cmdOffsetY: number = 0,
  parentElementId: string | null = null,
  options: VisitOptions = {},
  zOrderKey = elementId,
  scrollContextKey = "root-scroll-context",
  topLayerSubtree = false,
): void {
  const skiaData = streamNodeOf(elementId);
  if (!skiaData) return;

  if (options.dragRootIds?.has(elementId) && options.deferredDragRoots) {
    options.deferredDragRoots.push({
      elementId,
      parentAbsX,
      parentAbsY,
      parentElementId,
    });
    return;
  }

  recordCommitLaneVisit();

  const isTopLayer = topLayerSubtree || options.renderAsTopLayer === true;
  if (isTopLayer || hasSparseDamageUnsafePaint(skiaData)) {
    damageUnsafeElementIds.add(elementId);
  }
  const subtreeStart = commands.length;
  subtreeBuildContextByElement.set(elementId, {
    parentAbsX,
    parentAbsY,
    clipRect: cloneClipRect(clipRect),
    cmdOffsetX,
    cmdOffsetY,
    parentElementId,
    zOrderKey,
    scrollContextKey,
    topLayerSubtree: isTopLayer,
  });
  clipContextByElement.set(elementId, cloneClipRect(clipRect));
  zOrderKeyByElement.set(
    elementId,
    isTopLayer ? `top-layer/${zOrderKey}` : zOrderKey,
  );
  const elementScrollContextKey = `${scrollContextKey}|self:${
    skiaData.isFixed ? "fixed" : skiaData.sticky ? "sticky" : "normal"
  }`;
  scrollContextKeyByElement.set(elementId, elementScrollContextKey);
  if (isTopLayer || skiaData.isFixed) topLayerElementIds.add(elementId);

  // layoutMap에서 부모 기준 상대 좌표 + 크기 조회
  const layout = layoutMap.get(elementId);
  const relX = layout?.x ?? skiaData.x;
  const relY = layout?.y ?? skiaData.y;
  const rawWidth = layout?.width ?? skiaData.width;
  const rawHeight = layout?.height ?? skiaData.height;

  // contentMinHeight 적용 (Card 등 auto-height)
  const width =
    rawWidth > 0 ? rawWidth : skiaData.width > 0 ? skiaData.width : 0;
  const baseHeight =
    rawHeight > 0 ? rawHeight : skiaData.height > 0 ? skiaData.height : 0;
  const height = skiaData.contentMinHeight
    ? Math.max(baseHeight, skiaData.contentMinHeight)
    : baseHeight;

  // ADR-267: a sticky box moves by its scroll container's position (Blink `ComputeStickyOffset`
  // on the engine's constraints). The moved place is the box's place for every spatial output —
  // the paint, its bounds and hit area, and its children's context (clip · parent position) — so
  // the header drawn stuck is the one hovered, selected and clicked, with its labels on it.
  // (ADR-269: the container's position is its property node — `propertyNodes.ts`.)
  const stickyDelta = skiaData.sticky
    ? resolveStickyOffset(
        skiaData.sticky,
        skiaData.sticky.owner
          ? streamScrollOf(skiaData.sticky.owner)
          : { scrollTop: 0, scrollLeft: 0 },
      )
    : undefined;
  const placedX = relX + (stickyDelta?.dx ?? 0);
  const placedY = relY + (stickyDelta?.dy ?? 0);

  // 절대 좌표
  const absX = parentAbsX + placedX;
  const absY = parentAbsY + placedY;

  // boundsMap에 절대 좌표 기록 (오버레이/측정 기준 — sticky 는 옮겨진 자리)
  const elementBounds = { x: absX, y: absY, width, height };
  boundsMap.set(elementId, elementBounds);

  // hitBoundsMap: 조상 clip rect 와 교차한 히트 영역. 전부 잘렸으면 미등재.
  const pointer = skiaData.pointerBounds;
  const hitBounds = intersectBounds(
    pointer
      ? { ...pointer, x: absX + pointer.x, y: absY + pointer.y }
      : elementBounds,
    clipRect,
  );
  if (hitBounds) {
    hitBoundsMap.set(elementId, hitBounds);
  }

  const topLayerOffsetX = options.renderAsTopLayer ? parentAbsX : cmdOffsetX;
  const topLayerOffsetY = options.renderAsTopLayer ? parentAbsY : cmdOffsetY;
  const renderRelX = placedX + topLayerOffsetX;
  const renderRelY = placedY + topLayerOffsetY;

  // ELEMENT_BEGIN
  // cmdOffsetX/Y: 페이지 오프셋 (루트 body 호출 시에만 non-zero)
  // canvas.translate()에 페이지 위치가 반영되어야 다중 페이지가 올바른 위치에 렌더링됨
  commands.push(
    elementBeginOf(
      skiaData,
      renderRelX,
      renderRelY,
      width,
      height,
      elementId,
      skiaData.isFixed && parentElementId && !options.renderAsTopLayer
        ? parentElementId
        : undefined,
      // (The page's device px grid — `paintGrid.ts`: a page root starts it, a top-layer root is
      //  drawn at its scene place, a sticky box's layout offset is without its stuck move.)
      options.renderAsTopLayer
        ? { grid: "scene" }
        : parentElementId === null
          ? { grid: "root" }
          : stickyDelta && (stickyDelta.dx !== 0 || stickyDelta.dy !== 0)
            ? { layoutX: relX + cmdOffsetX, layoutY: relY + cmdOffsetY }
            : undefined,
    ),
  );

  // 내부 자식 (text 등) → DRAW 커맨드
  const updatedInternalChildren = updateTextChildren(
    skiaData.children,
    width,
    height,
  );
  // self-draw 블록 구간 기록 — ELEMENT_BEGIN 직후 ~ CHILDREN_BEGIN 직전.
  // 이 구간은 skiaData + width/height 만의 함수라 노드 Picture record 단위가 된다.
  const selfSpanStart = commands.length;
  emitDrawCommands(skiaData, updatedInternalChildren, width, height, commands);
  if (commands.length > selfSpanStart) {
    selfSpans.set(elementId, { start: selfSpanStart, end: commands.length });
    // ADR-263: 넓이 0 상자가 그리는 것 (선 · 테두리 · 넘친 글자) 은 hit bounds 밖이고 SpatialIndex
    // 는 넓이 0 을 넣지 않는다 (`spatial_index.rs` upsert) — 공간 질의로 열거할 수 없는 paint 다.
    if (
      (width <= 0 || height <= 0) &&
      commands
        .slice(selfSpanStart)
        .some(
          (command) =>
            command.type === CMD_DRAW && command.nodeType !== "container",
        )
    ) {
      damageUnsafeElementIds.add(elementId);
    }
  }

  // 외부 자식 (element children) → CHILDREN_BEGIN/END + 재귀
  const childElements = childrenMap.get(elementId);
  if (childElements && childElements.length > 0) {
    const childrenStart = commands.length;
    const childrenBegin = childrenBeginOf(skiaData, elementId, width, height);
    commands.push(childrenBegin);

    // z-index 정렬: skiaNodeRegistry에서 각 자식의 zIndex 조회
    const sortedChildren = sortChildElementsByZIndex(childElements);

    // boundsMap에 scroll offset 반영: 자식의 절대 좌표에서 부모의 스크롤량 차감
    // (ADR-269: 스크롤 위치는 property node — 명령 · node data 에 굽지 않는다)
    const { scrollLeft: scrollX, scrollTop: scrollY } =
      streamScrollOf(elementId);
    // ADR-269: scroll 문맥 키는 구조만 (어느 조상이 스크롤 상자인가) — 위치를 넣으면 스크롤마다
    // 자손의 저장 문맥이 낡는다.
    const childScrollContextKey = `${elementScrollContextKey}|scroll:${elementId}`;
    const childVisitOptions = options.renderAsTopLayer ? {} : options;
    // ADR-275 Phase 7: a page opens the layer its fixed boxes are drawn in.
    const isPageRoot = parentElementId === null && !options.renderAsTopLayer;
    const fixedLayer: FixedLayer | undefined = isPageRoot
      ? {
          pageId: elementId,
          pageAbsX: absX,
          pageAbsY: absY,
          clip: null,
          pending: [],
          overlays: [],
        }
      : childVisitOptions.fixedLayer;
    const loopOptions: VisitOptions =
      isPageRoot && fixedLayer
        ? { ...childVisitOptions, fixedLayer }
        : childVisitOptions;

    const childClipRect = childClipRectOf(absX, absY, childrenBegin, clipRect);

    /** ADR-269: the children recorded here, in drawn order (the stream's child index). */
    const recorded: string[] = [];
    if (isPageRoot && fixedLayer)
      fixedLayer.clip = cloneClipRect(childClipRect);
    /** Draw the fixed boxes met so far at this page's level (ADR-275 Phase 7). */
    const flushFixed = (overlays = false) => {
      const layer = fixedLayer!;
      const pending = overlays ? layer.overlays : layer.pending;
      while (pending.length) {
        const { id, parentId } = pending.shift()!;
        const at = offsetInPage(layer, parentId, childrenMap, layoutMap);
        visitElement(
          id,
          layer.pageAbsX + at.x,
          layer.pageAbsY + at.y,
          commands,
          selfSpans,
          subtreeSpans,
          childrenSpans,
          damageUnsafeElementIds,
          clipContextByElement,
          zOrderKeyByElement,
          scrollContextKeyByElement,
          subtreeBuildContextByElement,
          topLayerElementIds,
          childElementIds,
          boundsMap,
          hitBoundsMap,
          cloneClipRect(layer.clip),
          childrenMap,
          layoutMap,
          at.x,
          at.y,
          layer.pageId,
          loopOptions,
          `${zOrderKey}/fixed:${id}`,
          `${childScrollContextKey}|fixed`,
          isTopLayer,
        );
        if (subtreeSpans.has(id)) recorded.push(id);
        if (overlays && layer.pending.length) flushFixed();
      }
    };
    for (const [childIndex, child] of sortedChildren.entries()) {
      // A build without this box's page (a subtree · self-only record) leaves it in place: a fixed
      // box is in the stream's top layer, so the splice is refused and the page is recorded again.
      const childFixed = streamNodeOf(child.id)?.isFixed === true;
      if (childFixed && fixedLayer && !options.selfOnlyChildContexts) {
        const pending = streamNodeOf(child.id)?.isOverlay
          ? fixedLayer.overlays
          : fixedLayer.pending;
        pending.push({ id: child.id, parentId: elementId });
        if (isPageRoot) flushFixed();
        continue;
      }
      if (options.selfOnlyChildContexts) {
        // 자식의 visitElement 가 저장할 문맥과 같은 값 (아래 호출 인자).
        options.selfOnlyChildContexts.set(child.id, {
          parentAbsX: absX - scrollX,
          parentAbsY: absY - scrollY,
          clipRect: cloneClipRect(childClipRect),
          cmdOffsetX: 0,
          cmdOffsetY: 0,
          parentElementId: elementId,
          zOrderKey: `${zOrderKey}/${childIndex}:${getChildZIndex(child)}`,
          scrollContextKey: childScrollContextKey,
          topLayerSubtree: isTopLayer,
        });
        continue;
      }
      visitElement(
        child.id,
        absX - scrollX,
        absY - scrollY,
        commands,
        selfSpans,
        subtreeSpans,
        childrenSpans,
        damageUnsafeElementIds,
        clipContextByElement,
        zOrderKeyByElement,
        scrollContextKeyByElement,
        subtreeBuildContextByElement,
        topLayerElementIds,
        childElementIds,
        boundsMap,
        hitBoundsMap,
        childClipRect,
        childrenMap,
        layoutMap,
        0,
        0,
        elementId,
        loopOptions,
        `${zOrderKey}/${childIndex}:${getChildZIndex(child)}`,
        childScrollContextKey,
        isTopLayer,
      );
      if (subtreeSpans.has(child.id)) recorded.push(child.id);
      if (isPageRoot && fixedLayer?.pending.length) flushFixed();
    }
    // Portal은 소유자의 문서 위치와 분리한다. 같은 순서로 hit span도 기록하므로
    // 뒤쪽 형제와 일반 fixed 요소가 overlay의 pointer를 가로채지 않는다.
    if (isPageRoot && fixedLayer?.overlays.length) flushFixed(true);
    // 자기 명령만 기록 (`selfOnlyChildContexts`) 이면 자식이 이 stream 에 없다 — 색인도 없다.
    if (recorded.length) childElementIds.set(elementId, recorded);

    commands.push({ type: CMD_CHILDREN_END, ownerId: elementId });
    childrenSpans.set(elementId, {
      start: childrenStart,
      end: commands.length,
    });
  }

  commands.push(elementEndOf(skiaData));
  subtreeSpans.set(elementId, { start: subtreeStart, end: commands.length });
}

/**
 * (ADR-267 user decision 3 (c): a sticky box is not here — its bounds and hit area are the place it
 * is drawn at, and its scroll container redraws its subtree when it scrolls.)
 *
 * SpatialIndex는 hit bounds를 인덱싱한다. 아래 paint는 그 bounds 밖 픽셀에 영향을
 * 줄 수 있으므로 별도 paint-bounds index가 생기기 전까지 sparse replay를 금지한다.
 * 장면 단위 Set으로 유지해 매 damage마다 전체 command stream을 검사하지 않는다.
 */
function hasSparseDamageUnsafePaint(node: SkiaNodeData): boolean {
  if (
    node.transform ||
    node.isFixed ||
    node.maskImage ||
    (node.blendMode !== undefined && node.blendMode !== "normal") ||
    (node.effects?.length ?? 0) > 0
  ) {
    return true;
  }

  if (
    node.box?.shadows?.some((shadow) => !shadow.inner) ||
    (node.box?.outlineWidth ?? 0) > 0 ||
    (node.text?.textShadows?.length ?? 0) > 0 ||
    (node.line?.strokeWidth ?? 0) > 2 ||
    (node.arc?.strokeWidth ?? 0) > 2 ||
    (node.iconPath?.strokeWidth ?? 0) > 2
  ) {
    return true;
  }

  return node.children?.some(hasSparseDamageUnsafePaint) ?? false;
}

function getChildZIndex(child: CanvasSceneNode): number {
  return streamNodeOf(child.id)?.zIndex ?? 0;
}

/**
 * A sticky box with no z-index paints in its stacking context's positioned layer — over its in-flow
 * siblings, wherever it is in the tree (CSS 2 Appendix E step 8 — a stuck header covers the items
 * scrolled under it). ADR-275 Phase 6.
 */
function paintsInPositionedLayer(child: CanvasSceneNode): boolean {
  const node = streamNodeOf(child.id);
  return (!!node?.sticky || !!node?.isFixed) && node.zIndex === undefined;
}

/**
 * 자식 elements를 z-index로 정렬.
 * skiaNodeRegistry에서 zIndex를 조회한다.
 */
function sortChildElementsByZIndex(
  children: CanvasSceneNode[],
): CanvasSceneNode[] {
  // z-index (또는 positioned layer 의 sticky) 가 있는 자식이 하나라도 있는지 확인
  let hasZIndex = false;
  for (const child of children) {
    const node = streamNodeOf(child.id);
    if (node?.zIndex !== undefined || node?.sticky) {
      hasZIndex = true;
      break;
    }
  }
  if (!hasZIndex) return children;

  const indexed = children.map((child, i) => ({
    child,
    originalIndex: i,
    zIndex: getChildZIndex(child),
    positioned: paintsInPositionedLayer(child) ? 1 : 0,
  }));
  indexed.sort((a, b) => {
    if (a.zIndex !== b.zIndex) return a.zIndex - b.zIndex;
    if (a.positioned !== b.positioned) return a.positioned - b.positioned;
    return a.originalIndex - b.originalIndex;
  });
  return indexed.map((item) => item.child);
}

/**
 * 단일 element의 Skia 렌더 데이터를 DRAW 커맨드로 변환.
 * 내부 자식 (SkiaNodeData.children)도 재귀적으로 DRAW로 변환.
 */
function emitDrawCommands(
  skiaData: SkiaNodeData,
  internalChildren: SkiaNodeData[] | undefined,
  width: number,
  height: number,
  commands: RenderCommand[],
): void {
  // 자체 렌더 (box, text, image 등)
  if (skiaData.type !== "container") {
    const painted = skiaData.paintHeight ?? height;
    const derived: SkiaNodeData = {
      ...skiaData,
      x: 0, // ELEMENT_BEGIN에서 이미 translate됨
      y: 0,
      width,
      height: painted,
      children: undefined, // 내부 자식은 별도 처리
    };
    // paragraph 소유자는 레지스트리의 원본 노드다 — 이 파생본은 커맨드 재빌드
    // 마다 새로 만들어지므로 소유자가 될 수 없다 (ADR-174 Phase 2).
    if (skiaData.type === "text") linkParagraphOwner(derived, skiaData);
    commands.push({
      type: CMD_DRAW,
      nodeType: skiaData.type,
      skiaData: derived,
      width,
      height: painted,
    });
  }

  // 내부 자식 DRAW (spec shapes 등)
  if (internalChildren) {
    for (const child of internalChildren) {
      emitInternalChildDraw(child, commands);
    }
  }
}

/**
 * 내부 자식 (SkiaNodeData.children)을 재귀적으로 DRAW로 변환.
 * 이들은 element가 아닌 spec shapes 등의 렌더 노드.
 */
function emitInternalChildDraw(
  node: SkiaNodeData,
  commands: RenderCommand[],
): void {
  // 내부 자식은 element가 아니므로 ELEMENT_BEGIN/END 없이
  // 부모의 save/restore 컨텍스트 안에서 DRAW만 발행.
  // 단, 이들이 독립적인 위치를 가질 수 있으므로 별도 ELEMENT_BEGIN/END로 감싸야 한다.
  commands.push({
    type: CMD_ELEMENT_BEGIN,
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
    elementId: "", // 내부 자식은 elementId 없음
    visible: node.visible ?? true,
    transform: node.transform,
    clipPath: node.clipPath,
    blendMode: node.blendMode,
    effects: node.effects,
    // (What holds other shapes draws nothing of its own to carry its name.)
    ...(node.part && node.children?.length ? { part: node.part } : {}),
  });

  if (node.type !== "container") {
    const derived: SkiaNodeData = {
      ...node,
      x: 0,
      y: 0,
      children: undefined,
    };
    if (node.type === "text") linkParagraphOwner(derived, node);
    commands.push({
      type: CMD_DRAW,
      nodeType: node.type,
      skiaData: derived,
      width: node.width,
      height: node.height,
    });
  }

  // 재귀: 내부 자식의 자식
  if (node.children) {
    for (const child of node.children) {
      emitInternalChildDraw(child, commands);
    }
  }

  commands.push(elementEndOf(node));
}

export interface DamageRenderCommandSequence {
  readonly commands: RenderCommand[];
  readonly candidateCount: number;
  readonly elementCount: number;
  /**
   * stream 의 self span 을 sequence index 로 옮겨 읽는 map (ADR-263 Phase 2). self-draw 구간이
   * 통째로 복사된 요소만 답한다 — 노드 picture 캐시가 sequence 실행에서도 재생된다.
   */
  readonly selfSpans: ReadonlyMap<string, SelfSpan>;
}

/** 복사한 구간 — stream index [sourceStart, sourceStart + length) → sequence index targetStart… */
interface CopiedCommandRange {
  readonly sourceStart: number;
  readonly targetStart: number;
  readonly length: number;
}

/** stream self span 을 복사 구간으로 옮긴다. 구간 밖이거나 걸치면 없음 (direct 실행). */
class SequenceSelfSpans extends Map<string, SelfSpan> {
  constructor(
    private readonly source: ReadonlyMap<string, SelfSpan>,
    private readonly ranges: readonly CopiedCommandRange[],
  ) {
    super();
  }

  override get(elementId: string): SelfSpan | undefined {
    const span = this.source.get(elementId);
    if (!span) return undefined;
    let low = 0;
    let high = this.ranges.length - 1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      const range = this.ranges[middle]!;
      if (span.start < range.sourceStart) high = middle - 1;
      else if (span.start >= range.sourceStart + range.length) low = middle + 1;
      else {
        if (span.end > range.sourceStart + range.length) return undefined;
        const shift = range.targetStart - range.sourceStart;
        return { start: span.start + shift, end: span.end + shift };
      }
    }
    return undefined;
  }

  override has(elementId: string): boolean {
    return this.get(elementId) !== undefined;
  }

  override get size(): number {
    return this.source.size;
  }
}

function appendCommandRange(
  source: RenderCommand[],
  target: RenderCommand[],
  start: number,
  end: number,
  ranges?: CopiedCommandRange[],
): boolean {
  const targetStart = target.length;
  const commandAtIndex = createCommandReader(source);
  for (let index = start; index < end; index += 1) {
    const command = commandAtIndex(index);
    if (!command) return false;
    target.push(command);
  }
  if (ranges && end > start) {
    const last = ranges.at(-1);
    if (
      last &&
      last.sourceStart + last.length === start &&
      last.targetStart + last.length === targetStart
    )
      ranges[ranges.length - 1] = {
        ...last,
        length: last.length + end - start,
      };
    else ranges.push({ sourceStart: start, targetStart, length: end - start });
  }
  return true;
}

/**
 * damage와 교차하는 요소 및 그 조상 context만 balanced command stream으로 압축한다.
 *
 * SpatialIndex 후보를 입력으로 받으므로 5,000 sibling 중 하나만 바뀐 경우에도
 * 나머지 sibling span을 한 번씩 방문하지 않는다. 조상 self draw/clip/scroll과
 * damage에 겹치는 형제는 원래 paint order로 포함되어 삭제·투명 fill 뒤의 배경도
 * full rebuild와 같은 순서로 복원된다.
 */
export function buildDamageRenderCommandSequence(
  stream: RenderCommandStream,
  candidateElementIds: readonly string[],
  /** ADR-266: the caller put every `damageUnsafeElementIds` member in the candidates (viewport). */
  unsafeIncluded = false,
): DamageRenderCommandSequence | null {
  // hit bounds 밖 paint contributor는 현재 SpatialIndex query로 완전 열거할 수 없다.
  // 정확성 우선: 별도 paint-bounds index가 생기기 전까지 full rebuild로 수렴한다.
  if (!unsafeIncluded && stream.damageUnsafeElementIds.size > 0) return null;

  const candidates = new Set(candidateElementIds);
  const relevant = new Set<string>();
  const roots = new Set<string>();
  const childrenByParent = new Map<string, Set<string>>();

  for (const candidateId of candidates) {
    if (!stream.subtreeSpans.has(candidateId)) return null;
    let elementId: string | null = candidateId;
    const pathGuard = new Set<string>();
    while (elementId !== null) {
      if (pathGuard.has(elementId)) return null;
      pathGuard.add(elementId);
      relevant.add(elementId);

      const context = stream.subtreeBuildContextByElement.get(elementId);
      if (!context) return null;
      const parentId = context.parentElementId;
      // Only a drag top layer is recorded at the stream's top level in scene coordinates
      // (`topLayerSubtreeContext`). A fixed box is in `topLayerElementIds` too (no splice) but is
      // recorded inside its page's children, relative to the page — copied without the page, it
      // draws at the scene origin (an open Sheet of Page 2 painted over Home).
      const isTopLayerRoot =
        context.topLayerSubtree &&
        (parentId === null ||
          !stream.subtreeBuildContextByElement.get(parentId)?.topLayerSubtree);
      if (parentId === null || isTopLayerRoot) {
        roots.add(elementId);
        break;
      }

      let children = childrenByParent.get(parentId);
      if (!children) {
        children = new Set<string>();
        childrenByParent.set(parentId, children);
      }
      children.add(elementId);
      // An earlier candidate already walked this parent's chain to its root.
      if (relevant.has(parentId)) break;
      elementId = parentId;
    }
  }

  // 원래 paint order (stream 안 시작 자리) 로 — 자리는 요소마다 한 번 찾는다. 비교마다 찾으면 span
  // 조회 (piece table 이진 탐색) 수가 정렬의 비교 수, 곧 후보의 입력 순서 (공간 색인 결과 순서) 를
  // 따라 흔들린다 (2026-11-22 ratchet sticky-lists edit `spanCursorSteps` 14,414 ↔ 14,424).
  const byStreamOrder = (ids: ReadonlySet<string> | undefined): string[] => {
    if (!ids || ids.size < 2) return ids ? [...ids] : [];
    const keyed: Array<{ id: string; start: number }> = [];
    for (const id of ids)
      keyed.push({
        id,
        start: stream.subtreeSpans.get(id)?.start ?? Number.MAX_SAFE_INTEGER,
      });
    keyed.sort((a, b) => a.start - b.start);
    return keyed.map((entry) => entry.id);
  };
  const commands: RenderCommand[] = [];
  const ranges: CopiedCommandRange[] = [];
  const appendElement = (elementId: string): boolean => {
    const subtreeSpan = stream.subtreeSpans.get(elementId);
    if (!subtreeSpan) return false;
    const childrenSpan = stream.childrenSpans.get(elementId);
    if (!childrenSpan) {
      return appendCommandRange(
        stream.commands,
        commands,
        subtreeSpan.start,
        subtreeSpan.end,
        ranges,
      );
    }
    if (
      childrenSpan.start < subtreeSpan.start ||
      childrenSpan.end > subtreeSpan.end ||
      childrenSpan.end - childrenSpan.start < 2
    ) {
      return false;
    }

    // ELEMENT_BEGIN + self draw + CHILDREN_BEGIN
    if (
      !appendCommandRange(
        stream.commands,
        commands,
        subtreeSpan.start,
        childrenSpan.start + 1,
        ranges,
      )
    ) {
      return false;
    }

    for (const childId of byStreamOrder(childrenByParent.get(elementId))) {
      if (!appendElement(childId)) return false;
    }

    // CHILDREN_END + ELEMENT_END. 건너뛴 sibling command는 복사하지 않는다.
    return appendCommandRange(
      stream.commands,
      commands,
      childrenSpan.end - 1,
      subtreeSpan.end,
      ranges,
    );
  };

  for (const rootId of byStreamOrder(roots)) {
    if (!appendElement(rootId)) return null;
  }

  return {
    commands,
    candidateCount: candidates.size,
    elementCount: relevant.size,
    selfSpans: new SequenceSelfSpans(stream.selfSpans, ranges),
  };
}

/** SpatialIndex 후보만 압축 실행한다. null은 안전한 부분 재기록 불가 → full fallback. */
/**
 * ADR-266 Phase 3 — hit bounds 밖으로 칠하는 요소 (`damageUnsafeElementIds`) 중 `rect` 에 칠할 수 있는 것.
 * 칠은 조상 clip 을 넘지 못한다 (`clipContextByElement` — 렌더러의 clip 과 1:1) — clip 이 없거나 `rect` 와
 * 겹치는 것만. SpatialIndex 는 hit bounds 만 알아 이것들을 못 찾을 수 있으므로 호출부가 후보에 더한다.
 */
function unsafeContributorsWithin(
  stream: RenderCommandStream,
  rect: { x: number; y: number; width: number; height: number },
): string[] {
  return [...stream.damageUnsafeElementIds].filter((id) => {
    const clip = stream.clipContextByElement.get(id);
    return (
      !clip ||
      (clip.width > 0 &&
        clip.height > 0 &&
        clip.x < rect.x + rect.width &&
        rect.x < clip.x + clip.width &&
        clip.y < rect.y + rect.height &&
        rect.y < clip.y + clip.height)
    );
  });
}

export function executeDamageRenderCommands(
  ck: CanvasKit,
  canvas: Canvas,
  stream: RenderCommandStream,
  damageBounds: DOMRect,
  fontMgr?: FontMgr,
  pageRootPageIds?: ReadonlyMap<string, string>,
  pagePositionSnapshot: PagePositionPresentationSnapshot = getPagePositionPresentationSnapshot(),
): number | null {
  if (!WASM_FLAGS.SPATIAL_INDEX || !spatialIndex.getSpatialIndex()) return null;
  // SpatialIndex 는 offset 전 상자만 안다 — drag · 형제 비킴 중에는 후보를 열거할 수 없다 (ADR-263 R2).
  if (getDragVisualOffset() !== null || hasDragSiblingOffsets()) return null;
  // A box is painted on the page's device px grid, up to `paintGridReach()` outside its hit bounds
  // (`paintGrid.ts`): a neighbour whose bounds end that short of the damage still has paint in it —
  // the damage cleared its last row and nothing drew it again (수리 검증 2026-12-24: zoom 300 %+).
  // The contributors are asked for that much wider; what is cleared stays the damage.
  const reach = paintGridReach();
  const reached = {
    x: damageBounds.x - reach,
    y: damageBounds.y - reach,
    width: damageBounds.width + 2 * reach,
    height: damageBounds.height + 2 * reach,
  };
  const candidateIds = spatialIndex.queryRect(
    reached.x,
    reached.y,
    reached.x + reached.width,
    reached.y + reached.height,
  );
  // ADR-266: damage rect 에 칠할 수 있는 unsafe 를 싣는다 — 하나라도 있으면 늘 full 이던 것 (renderer 가
  // damage rect 로 clip 하므로 밖으로 칠한 것은 남지 않는다).
  const sequence = buildDamageRenderCommandSequence(
    stream,
    [...candidateIds, ...unsafeContributorsWithin(stream, reached)],
    true,
  );
  if (!sequence) return null;
  executeRenderCommands(
    ck,
    canvas,
    sequence.commands,
    // 후보 선택은 SpatialIndex가 끝냈다. 여기서 ancestor AABB를 다시 적용하면
    // overflow:visible 자식만 damage와 교차하는 경우 조상에서 잘못 탈락한다.
    RECORD_BOUNDS,
    fontMgr,
    // ADR-263: 통째로 복사된 self-draw 구간은 노드 picture 로 재생한다.
    sequence.selfSpans,
    pageRootPageIds,
    pagePositionSnapshot,
  );
  return sequence.commands.length;
}

/**
 * ADR-263 Phase 2 — full 재기록을 viewport 의 SpatialIndex 후보 + 조상 closure 만으로 실행한다
 * (damage 경로와 같은 sequence 기계). 방문 수는 전체 명령 수가 아니라 화면에 걸친 요소 수에
 * 비례한다. 컬링 판정은 선형 실행과 같은 `cullingBounds` 로 한다 — 후보는 hit bounds 가 viewport
 * 와 겹친 요소라 선형 실행이 그리는 요소의 부분집합이고, 빠지는 것은 조상 clip 에 다 잘린 요소뿐이다.
 *
 * hit bounds 밖으로 칠하는 요소 (`damageUnsafeElementIds` — 바깥 그림자 · 두꺼운 선 · 넓이 0 상자 …) 는
 * index 가 못 찾을 수 있어 page root 처럼 싣는다 (ADR-266 Phase 3 — 전에는 하나만 있어도 문서 전체가
 * 선형으로 갔다: 22 페이지 문서의 CheckboxIndicator 8 개). 단 칠은 조상 clip 을 넘지 못하므로
 * (`clipContextByElement` — 렌더러의 clip 과 1:1) clip 이 화면과 겹치지 않는 것은 뺀다 — 화면 밖 page 의
 * unsafe 요소가 조상 closure 를 끌고 들어와 렌더마다 ~1,800 명령을 걷던 것. 컬링은 선형과 같은 실행기가
 * 하므로 그리는 것은 같다.
 *
 * false = 쓸 수 없음 → caller 가 선형 실행 (+ 서브트리 점프) 으로 그린다:
 * SpatialIndex 없음 · drag · 형제 비킴 offset (index 는 offset 전 상자만 안다) · 후보 (+ 늘 싣는 unsafe)
 * 가 절반을 넘음 (선형이 더 싸다) · sequence 불가.
 */
export function executeViewportRenderCommands(
  ck: CanvasKit,
  canvas: Canvas,
  stream: RenderCommandStream,
  cullingBounds: DOMRect,
  rootIds: readonly string[],
  fontMgr?: FontMgr,
  reportFullyCulled?: () => void,
): boolean {
  const fallback = (
    reason:
      | "viewportFallbackLinearOnly"
      | "viewportFallbackNoIndex"
      | "viewportFallbackUnsafePaint"
      | "viewportFallbackDragOffset"
      | "viewportFallbackHalfRule"
      | "viewportFallbackNoSequence",
  ) => {
    if (process.env.NODE_ENV === "development") {
      renderCounters.viewportFallbacks += 1;
      renderCounters[reason] += 1;
    }
    return false;
  };
  if (process.env.NODE_ENV === "development" && renderDebug.linearOnly)
    return fallback("viewportFallbackLinearOnly");
  if (!WASM_FLAGS.SPATIAL_INDEX || !spatialIndex.getSpatialIndex())
    return fallback("viewportFallbackNoIndex");
  // drag first: it falls back whatever the unsafe set holds, and that set grows with the document.
  if (getDragVisualOffset() !== null || hasDragSiblingOffsets())
    return fallback("viewportFallbackDragOffset");
  const unsafe = unsafeContributorsWithin(stream, cullingBounds);
  if (unsafe.length * 2 > stream.subtreeSpans.size)
    return fallback("viewportFallbackUnsafePaint");
  const candidateIds = spatialIndex.queryRect(
    cullingBounds.x,
    cullingBounds.y,
    cullingBounds.x + cullingBounds.width,
    cullingBounds.y + cullingBounds.height,
  );
  if ((candidateIds.length + unsafe.length) * 2 > stream.subtreeSpans.size)
    return fallback("viewportFallbackHalfRule");
  // page root 는 hit bounds 에 없을 수 있다 (조상이 없어 clip 대상 아님) — 바탕을 늘 싣는다.
  const sequence = buildDamageRenderCommandSequence(
    stream,
    [...rootIds, ...candidateIds, ...unsafe],
    true,
  );
  if (!sequence) return fallback("viewportFallbackNoSequence");
  if (process.env.NODE_ENV === "development")
    renderCounters.viewportSequences += 1;
  const executed = executeRenderCommands(
    ck,
    canvas,
    sequence.commands,
    cullingBounds,
    fontMgr,
    sequence.selfSpans,
  );
  if (!executed) reportFullyCulled?.();
  return true;
}

/**
 * ADR-263 — 마지막으로 그렸을 때 글자가 자기 상자 밖으로 나간 요소. 노드 picture 재생은 글자를
 * 다시 그리지 않으므로 기록 때의 상태가 남는다. damage 부분 재기록은 hit bounds 만 비우므로, 이전에
 * 넘쳤던 요소를 바꾸는 patch 는 full 로 간다 (`subtreeCommandPatch.ts` `unsafePaint`).
 */
const textPaintOverflowIds = new Set<string>();
/** 넘친 글자를 그린 횟수 — damage 재기록 중 늘면 새로 넘친 것이라 full 로 다시 그린다. */
let textPaintOverflowEvents = 0;

/**
 * ADR-266 Phase 4: 미리 기록 중이면 그 기록의 글자 넘침 (owner → 넘침) — 화면에 그리지 않은 기록이라 위
 * 표시 · 횟수에 넣지 않고 picture 에 보관했다가 첫 재생 때 반영한다 (`applyWarmTextPaint`). 바로 넣으면 화면
 * 밖 요소의 넘침이 편집의 옮기기 · patch 를 full 로 보낸다 (`app-pages` 편집 full 0 → 9).
 */
let warmTextPaint: Map<string, boolean> | null = null;

function applyWarmTextPaint(elementId: string, overflows: boolean): void {
  if (overflows) {
    textPaintOverflowIds.add(elementId);
    textPaintOverflowEvents += 1;
  } else textPaintOverflowIds.delete(elementId);
}

export function hasTextPaintOverflow(elementId: string): boolean {
  return textPaintOverflowIds.has(elementId);
}

export function getTextPaintOverflowEvents(): number {
  return textPaintOverflowEvents;
}

// ── executeRenderCommands ─────────────────────────────────────────────

/**
 * RenderCommand[] 플랫 배열을 선형 for 루프로 실행하여 CanvasKit 드로콜 발행.
 *
 * `selfSpans` 전달 시 (command stream 경로) 노드 Picture 캐시가 활성화된다 —
 * 내용이 바뀌지 않은 요소의 self-draw 블록은 record 된 SkPicture 재생으로 대체
 * (ADR-153 Phase 3). tree fallback 경로는 selfSpans 가 없어 종전과 동일하다.
 * false면 모든 명령이 실제 재생에서 컬링되어 Canvas를 건드리지 않았다.
 */
export function executeRenderCommands(
  ck: CanvasKit,
  canvas: Canvas,
  commands: RenderCommand[],
  cullingBounds: DOMRect,
  fontMgr?: FontMgr,
  selfSpans?: ReadonlyMap<string, SelfSpan>,
  pageRootPageIds?: ReadonlyMap<string, string>,
  pagePositionSnapshot: PagePositionPresentationSnapshot = getPagePositionPresentationSnapshot(),
  options: RenderCommandExecutionOptions = {},
): boolean {
  const start = Math.max(0, options.start ?? 0);
  const end = Math.min(commands.length, options.end ?? commands.length);
  if (end <= start) return false;
  if (process.env.NODE_ENV === "development") {
    addCommandCount(end - start);
    renderCounters.execCalls += 1;
    renderCounters.bufferSegmentsAtExec +=
      commandBufferStates.get(commands)?.segments.length ?? 0;
  }
  const spans =
    selfSpans && selfSpans.size > 0 && isNodePictureCacheEnabled()
      ? selfSpans
      : undefined;
  // 폰트 로딩으로 fontMgr 교체 시 record 글리프 stale — 전량 폐기 후 진행
  if (spans) ensureNodePictureFontGeneration(fontMgr ?? null);
  return executeCommandRange(
    ck,
    canvas,
    commands,
    start,
    end,
    cullingBounds,
    fontMgr,
    spans,
    pageRootPageIds,
    pagePositionSnapshot,
    options,
  );
}

/** A range whose first element opens the grid itself (a page root · a top-layer root). */
const GRID_ORIGIN = { x: 0, y: 0 } as const;

/**
 * 커맨드 배열의 [start, end) 구간을 실행한다.
 *
 * record 재진입: 노드 Picture miss 시 self-draw 구간을 PictureRecorder canvas 로
 * 본 함수 재호출해 기록한다 (spans=undefined → 중첩 캐시 없음, 무컬링 bounds).
 */
function executeCommandRange(
  ck: CanvasKit,
  canvas: Canvas,
  commands: RenderCommand[],
  start: number,
  end: number,
  cullingBounds: DOMRect,
  fontMgr?: FontMgr,
  selfSpans?: ReadonlyMap<string, SelfSpan>,
  pageRootPageIds?: ReadonlyMap<string, string>,
  pagePositionSnapshot?: PagePositionPresentationSnapshot,
  options: RenderCommandExecutionOptions = {},
  /** record 프레임 (self span 은 element 의 BEGIN 을 뺀 구간) 의 elementId 스택 base. */
  rootElementId = "",
  /**
   * record 프레임의 요소 원점이 page 의 layout 에서 놓인 자리 (`paintGrid.ts`) — 없으면 실행 범위의
   * 첫 요소가 격자를 연다 (page root · top layer root), `null` = 격자를 모른다 (transform 아래).
   */
  gridBase: { readonly x: number; readonly y: number } | null = GRID_ORIGIN,
): boolean {
  const panPaint = horizontalPanPaintFor(canvas);
  const cullLeft = cullingBounds.x;
  const cullTop = cullingBounds.y;
  const cullRight = cullLeft + cullingBounds.width;
  const cullBottom = cullTop + cullingBounds.height;

  // 절대좌표 추적 스택 (컬링용)
  const translateStack: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
  let stackTop = 0;
  // page 의 layout 자리 스택 (translateStack 과 같은 층 — 스크롤 · 끌기 · page 이동은 넣지 않는다):
  // 그리기가 page 의 device px 격자에 맞추는 기준 (`paintGrid.ts`). transform 아래는 꺼진다.
  const gridX: number[] = [gridBase?.x ?? 0];
  const gridY: number[] = [gridBase?.y ?? 0];
  const gridOn: boolean[] = [gridBase !== null];

  // 현재 요소 ID 스택 (편집 중 텍스트 숨김용)
  const elementIdStack: string[] = [rootElementId];
  let eidTop = 0;
  const editingId = getEditingElementId();
  // 요소 원점 스택 (elementIdStack 과 같은 층) — 텍스트 draw 원점을 element-local 로 환산
  // (ADR-027 D2). 실제 요소의 BEGIN 에서 그 translate 를 잡고 내부 자식은 물려받는다.
  // record 프레임은 base (0,0) 이 이미 element-local 이다.
  const elementOriginStack: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];

  // 비가시 요소 스킵 카운터
  let skipDepth = 0;
  let executed = false;

  // 드래그 반투명 레이어 추적 스택 (ELEMENT_BEGIN/END 쌍 대응)
  const dragAlphaStack: boolean[] = [];

  // ADR-269 (r1 H1): CHILDREN_BEGIN 이 실제로 연 것 (clip save · scroll translate) — CHILDREN_END 는
  // 이것만 닫는다. 스크롤 오프셋은 컬링 절대좌표 (translateStack) 복원에도 쓴다.
  const childrenFrameStack: Array<{
    clip: boolean;
    scroll: { dx: number; dy: number } | null;
  }> = [];

  // mask-image 레이어 스택: 요소별 마스크 정보 저장
  // ELEMENT_BEGIN에서 mask 있으면 push, ELEMENT_END에서 pop 후 합성
  interface MaskLayerEntry {
    /** mask를 실제로 적용하는 함수 (저장 시점의 canvas context 캡처) */
    apply: () => void;
  }
  const maskLayerStack: Array<MaskLayerEntry | null> = [];
  // 이 실행에서 글자를 그린 요소 · 그중 상자 밖으로 나간 요소 (끝에서 전역 표시를 갱신).
  let textDrawn: Set<string> | null = null;
  let textOverflowed: Set<string> | null = null;

  const countVisits = process.env.NODE_ENV === "development";
  const commandAtIndex = createCommandReader(commands);
  const subtreeSpans = options.subtreeSpans;
  /**
   * 건너뛸 요소 서브트리의 마지막 명령 index (루프의 i++ 가 그 다음으로 간다). 내부 자식 (id 없음) ·
   * span 이 없거나 이 위치와 맞지 않거나 실행 범위를 넘으면 null — 명령을 하나씩 소비한다.
   */
  const subtreeEndOf = (elementId: string, at: number): number | null => {
    if (!subtreeSpans || !elementId) return null;
    if (countVisits && renderDebug.linearOnly) return null;
    const span = subtreeSpans.get(elementId);
    if (!span || span.start !== at || span.end > end) return null;
    if (countVisits) renderCounters.execCulledJumped += span.end - 1 - at;
    return span.end - 1;
  };
  for (let i = start; i < end; i++) {
    const cmd = commandAtIndex(i)!;
    if (countVisits) renderCounters.execVisited += 1;

    // 비가시 요소 스킵
    if (skipDepth > 0) {
      if (countVisits) renderCounters.execSkipped += 1;
      if (cmd.type === CMD_ELEMENT_BEGIN) {
        skipDepth++;
      } else if (cmd.type === CMD_ELEMENT_END) {
        skipDepth--;
      }
      continue;
    }

    switch (cmd.type) {
      case CMD_ELEMENT_BEGIN: {
        if (!cmd.visible) {
          const jumpTo = subtreeEndOf(cmd.elementId, i);
          if (jumpTo === null) skipDepth = 1;
          else i = jumpTo;
          continue;
        }

        // Pencil deferred-drop: 드래그 대상/형제 오프셋은 culling에도 반영한다.
        const dragOff = getDragVisualOffset();
        const hasDragOffset =
          dragOff !== null && dragOff.elementIds.has(cmd.elementId);
        const sibOff = !hasDragOffset
          ? getSiblingOffset(cmd.elementId)
          : undefined;
        const pageId =
          stackTop === 0 ? pageRootPageIds?.get(cmd.elementId) : undefined;
        const pageDelta = pageId
          ? readPagePositionDelta(
              pageId,
              pagePositionSnapshot ?? getPagePositionPresentationSnapshot(),
            )
          : null;
        const dragDx = options.dragPresentationOverride
          ? options.dragPresentationOverride.dx
          : (dragOff?.dx ?? 0);
        const dragDy = options.dragPresentationOverride
          ? options.dragPresentationOverride.dy
          : (dragOff?.dy ?? 0);
        // ADR-275 Phase 7: a fixed box stays in the viewport while its page scrolls.
        const unscroll = cmd.unscrollOwnerId
          ? scrollOffsetOf(cmd.unscrollOwnerId)
          : undefined;
        const dox =
          (hasDragOffset ? dragDx : (sibOff?.dx ?? 0)) +
          (pageDelta?.dx ?? 0) +
          (unscroll?.scrollLeft ?? 0);
        const doy =
          (hasDragOffset ? dragDy : (sibOff?.dy ?? 0)) +
          (pageDelta?.dy ?? 0) +
          (unscroll?.scrollTop ?? 0);

        // AABB 컬링 (width/height=0 가상 컨테이너는 스킵)
        if (cmd.width > 0 || cmd.height > 0) {
          const parent = translateStack[stackTop];
          const nodeLeft = parent.x + cmd.x + dox;
          const nodeTop = parent.y + cmd.y + doy;
          const nodeRight = nodeLeft + cmd.width;
          const nodeBottom = nodeTop + cmd.height;
          if (
            cullLeft > nodeRight ||
            cullRight < nodeLeft ||
            cullTop > nodeBottom ||
            cullBottom < nodeTop
          ) {
            const jumpTo = subtreeEndOf(cmd.elementId, i);
            if (jumpTo === null) skipDepth = 1;
            else i = jumpTo;
            continue;
          }
        }

        if (
          panPaint &&
          (cmd.transform ||
            cmd.clipPath ||
            cmd.maskImage ||
            cmd.effects?.length ||
            (cmd.blendMode && cmd.blendMode !== "normal") ||
            cmd.isFixed ||
            dragOff ||
            sibOff ||
            pageDelta)
        )
          panPaint.valid = false;

        // elementId 스택 갱신 (편집 중 텍스트 숨김용)
        // 실제 element의 ELEMENT_BEGIN은 non-empty elementId를 가짐
        // 내부 자식(spec shapes)은 빈 문자열 → 부모 elementId를 유지
        eidTop++;
        if (eidTop >= elementIdStack.length) {
          elementIdStack.push(cmd.elementId || elementIdStack[eidTop - 1]);
        } else {
          elementIdStack[eidTop] = cmd.elementId || elementIdStack[eidTop - 1];
        }

        // translate 스택 갱신
        const parentPos = translateStack[stackTop];
        stackTop++;
        if (stackTop >= translateStack.length) {
          translateStack.push({
            x: parentPos.x + cmd.x + dox,
            y: parentPos.y + cmd.y + doy,
          });
        } else {
          translateStack[stackTop] = {
            x: parentPos.x + cmd.x + dox,
            y: parentPos.y + cmd.y + doy,
          };
        }
        elementOriginStack[eidTop] = cmd.elementId
          ? translateStack[stackTop]
          : elementOriginStack[eidTop - 1];
        gridOn[stackTop] = gridOn[stackTop - 1] && !cmd.transform;
        gridX[stackTop] =
          cmd.grid === "root"
            ? 0
            : cmd.grid === "scene"
              ? cmd.x
              : gridX[stackTop - 1] + (cmd.layoutX ?? cmd.x);
        gridY[stackTop] =
          cmd.grid === "root"
            ? 0
            : cmd.grid === "scene"
              ? cmd.y
              : gridY[stackTop - 1] + (cmd.layoutY ?? cmd.y);
        let layerX = 0;
        let layerY = 0;
        if (cmd.ownLayer && gridOn[stackTop - 1]) {
          layerX =
            layerOrigin(gridX[stackTop], LAYER_TEXT_SLACK) - gridX[stackTop];
          layerY = layerOrigin(gridY[stackTop]) - gridY[stackTop];
          gridX[stackTop] += layerX;
          gridY[stackTop] += layerY;
        }

        canvas.save();
        // position: fixed — camera 역보정 인프라 (TODO: cameraX/Y 파라미터 수신 후 활성화)
        // 현재는 buildRenderCommandStream에서 이미 보정된 좌표를 사용하므로
        // translate는 일반 경로와 동일하게 처리.
        // 향후: executeRenderCommands(ck, canvas, commands, bounds, fontMgr, cameraX, cameraY)
        // 로 시그니처 확장 후 isFixed 요소에 canvas.translate(-cameraX, -cameraY) 적용.
        canvas.translate(cmd.x + dox + layerX, cmd.y + doy + layerY);

        // A-8: 드래그 중인 요소 반투명 처리 (alpha 1 = 불투명 — layer 없음)
        const dragAlpha = dragOff?.alpha ?? DRAG_ELEMENT_ALPHA;
        if (
          hasDragOffset &&
          dragAlpha < 1 &&
          (options.dragPresentationOverride?.applyAlpha ?? true)
        ) {
          const alphaPaint = acquirePooledPaint(ck);
          alphaPaint.setAlphaf(dragAlpha);
          canvas.saveLayer(alphaPaint);
          releasePooledPaint(alphaPaint);
          dragAlphaStack.push(true);
        } else {
          dragAlphaStack.push(false);
        }

        if (cmd.transform) {
          canvas.concat(cmd.transform);
        }

        if (cmd.clipPath?.type === "inset" && cmd.clipPath.box) {
          // A clip box (a shape container's `clip`): its edges on the page's device px grid, where
          // the box drawn over the same place has its own (`renderBox`) — rounded apart, an off
          // day's hatch was cut a device px off its tint in a cell at a fractional place.
          if (gridOn[stackTop]) setPaintGrid(gridX[stackTop], gridY[stackTop]);
          else clearPaintGrid();
          const { top, right, bottom, left } = cmd.clipPath;
          if (cmd.width - left - right > 0 && cmd.height - top - bottom > 0)
            canvas.clipRect(
              ck.LTRBRect(
                gridEdgeX(left),
                gridEdgeY(top),
                gridEdgeX(cmd.width - right),
                gridEdgeY(cmd.height - bottom),
              ),
              ck.ClipOp.Intersect,
              true,
            );
        } else if (cmd.clipPath) {
          const clipP = buildClipPath(ck, cmd.clipPath, cmd.width, cmd.height);
          if (clipP) {
            canvas.clipPath(clipP, ck.ClipOp.Intersect, true);
            clipP.delete();
          }
        }

        if (cmd.blendMode && cmd.blendMode !== "normal") {
          const blendPaint = acquirePooledPaint(ck);
          blendPaint.setBlendMode(
            toSkiaBlendMode(ck, cmd.blendMode) as Parameters<
              typeof blendPaint.setBlendMode
            >[0],
          );
          canvas.saveLayer(blendPaint);
          releasePooledPaint(blendPaint);
        }

        if (cmd.effects) {
          beginRenderEffects(ck, canvas, cmd.effects);
        }

        // mask-image: 이 요소의 모든 드로콜을 별도 layer에 캡처한다.
        // ELEMENT_END에서 현재 layer에 DstIn mask를 적용한 뒤 restore.
        if (
          cmd.maskImage &&
          cmd.maskImage.type === "gradient" &&
          cmd.maskImage.gradient
        ) {
          const maskInfo = cmd.maskImage;
          const maskWidth = cmd.width;
          const maskHeight = cmd.height;
          canvas.saveLayer();
          maskLayerStack.push({
            apply: () => {
              // saveLayer로 캡처된 layer 위에 DstIn 블렌드로 gradient mask 그리기
              const maskShader = buildMaskGradientShader(
                ck,
                maskInfo.gradient!,
              );
              if (!maskShader) return;
              try {
                const mode = determineMaskMode(
                  undefined,
                  "gradient",
                  maskInfo.mode,
                );
                applyMaskImage(
                  ck,
                  canvas,
                  maskWidth,
                  maskHeight,
                  maskShader,
                  mode,
                );
              } finally {
                maskShader.delete();
              }
            },
          });
        } else if (
          cmd.maskImage &&
          cmd.maskImage.type === "image" &&
          cmd.maskImage.imageUrl
        ) {
          // image mask: imageCache에서 SkImage 조회
          const maskSkImage = getSkImage(cmd.maskImage.imageUrl);
          if (maskSkImage) {
            const maskInfo = cmd.maskImage;
            const maskWidth = cmd.width;
            const maskHeight = cmd.height;
            canvas.saveLayer();
            maskLayerStack.push({
              apply: () => {
                const imgShader = (
                  maskSkImage as {
                    makeShaderOptions(
                      tx: unknown,
                      ty: unknown,
                      fm: unknown,
                      mm: unknown,
                    ): { delete(): void };
                  }
                ).makeShaderOptions(
                  ck.TileMode.Clamp,
                  ck.TileMode.Clamp,
                  ck.FilterMode.Linear,
                  ck.MipmapMode.None,
                );
                try {
                  const mode = determineMaskMode(
                    maskInfo.imageUrl,
                    undefined,
                    maskInfo.mode,
                  );
                  applyMaskImage(
                    ck,
                    canvas,
                    maskWidth,
                    maskHeight,
                    imgShader,
                    mode,
                  );
                } finally {
                  imgShader.delete();
                }
              },
            });
          } else {
            // 이미지 미로딩 → 비동기 로드 트리거, 이번 프레임은 mask 없이
            loadSkImage(cmd.maskImage.imageUrl);
            maskLayerStack.push(null);
          }
        } else {
          maskLayerStack.push(null);
        }

        // 노드 Picture 캐시 (ADR-153 Phase 3): BEGIN 상태(translate/alpha/transform/
        // clip/blend/effects/mask)가 모두 적용된 뒤이므로, self-draw 구간을 record 된
        // Picture 재생으로 대체할 수 있다. 성공 시 구간을 건너뛴다.
        if (selfSpans) {
          const span = selfSpans.get(cmd.elementId);
          if (
            span &&
            drawSelfSpanViaPicture(
              ck,
              canvas,
              commands,
              span,
              cmd,
              fontMgr,
              editingId,
              panPaint,
              commandAtIndex,
              gridOn[stackTop],
              gridX[stackTop],
              gridY[stackTop],
            )
          ) {
            if (countVisits)
              renderCounters.execPictureJumped += span.end - 1 - i;
            i = span.end - 1; // 루프 i++ 로 구간 종료 지점에 도달
          }
        }
        break;
      }

      case CMD_DRAW: {
        if (gridOn[stackTop]) setPaintGrid(gridX[stackTop], gridY[stackTop]);
        else clearPaintGrid();
        if (panPaint?.valid) {
          if (cmd.nodeType === "box") {
            const placed = gridBox(cmd.width, cmd.height);
            panPaint.box(
              cmd.skiaData,
              panPaint.deviceRect(
                canvas,
                placed.x,
                placed.y,
                placed.width,
                placed.height,
              ),
            );
          } else if (cmd.nodeType !== "container") panPaint.valid = false;
        }
        if (process.env.NODE_ENV === "development") {
          incrementDrawCall();
        }
        // 타입별 렌더링 디스패치
        switch (cmd.nodeType) {
          case "box":
            renderBox(ck, canvas, cmd.skiaData);
            break;
          case "text":
            if (cmd.skiaData.box) renderBox(ck, canvas, cmd.skiaData);
            // Pencil hideText: 편집 중인 요소의 텍스트만 숨김 (배경/보더 유지)
            if (
              fontMgr &&
              !(editingId && elementIdStack[eidTop] === editingId)
            ) {
              const drawn = renderText(ck, canvas, cmd.skiaData, fontMgr);
              if (drawn) {
                const owner = elementIdStack[eidTop];
                (textDrawn ??= new Set()).add(owner);
                if (drawn.overflows) {
                  (textOverflowed ??= new Set()).add(owner);
                  if (!warmTextPaint) textPaintOverflowEvents += 1;
                }
                const at = translateStack[stackTop];
                const origin = elementOriginStack[eidTop];
                recordTextDrawOrigin(
                  elementIdStack[eidTop],
                  at.x - origin.x + drawn.drawX,
                  at.y - origin.y + drawn.drawY,
                );
              }
            }
            break;
          case "image":
            renderImage(ck, canvas, cmd.skiaData);
            break;
          case "line":
            renderLine(ck, canvas, cmd.skiaData);
            break;
          case "icon_path":
            renderIconPath(ck, canvas, cmd.skiaData);
            break;
          case "path":
            renderPath(ck, canvas, cmd.skiaData);
            break;
          case "partial_border":
            renderPartialBorder(ck, canvas, cmd.skiaData);
            break;
          case "container":
            break;
        }
        break;
      }

      case CMD_CHILDREN_BEGIN: {
        const clip = cmd.clipChildren;
        if (clip) {
          canvas.save();
          const [top, right, bottom, left] = clipInsetSides(
            cmd.clipBorderInset,
          );
          // The clip's edges on the page's device px grid, as the box's own are (`renderBox` —
          // Blink snaps an overflow clip too): unsnapped, a box at a fractional place cut its
          // children half a device px inside its border on one side and let them over it on the
          // other (리뷰 2026-12-24).
          if (gridOn[stackTop]) setPaintGrid(gridX[stackTop], gridY[stackTop]);
          else clearPaintGrid();
          let clipRRect = cmd.clipRRect;
          const clipLeft = gridEdgeX(clipRRect ? clipRRect[0]! : left);
          const clipTop = gridEdgeY(clipRRect ? clipRRect[1]! : top);
          const clipRight = gridEdgeX(
            clipRRect ? clipRRect[2]! : Math.max(left, cmd.width - right),
          );
          const clipBottom = gridEdgeY(
            clipRRect ? clipRRect[3]! : Math.max(top, cmd.height - bottom),
          );
          if (
            clipRRect &&
            (clipLeft !== clipRRect[0] ||
              clipTop !== clipRRect[1] ||
              clipRight !== clipRRect[2] ||
              clipBottom !== clipRRect[3])
          ) {
            clipRRect = Float32Array.from(clipRRect);
            clipRRect[0] = clipLeft;
            clipRRect[1] = clipTop;
            clipRRect[2] = clipRight;
            clipRRect[3] = clipBottom;
          }
          if (clipRRect) canvas.clipRRect(clipRRect, ck.ClipOp.Intersect, true);
          else
            canvas.clipRect(
              ck.LTRBRect(clipLeft, clipTop, clipRight, clipBottom),
              ck.ClipOp.Intersect,
              true,
            );
          // (A rounded clip's corners change along the pan, as a rounded box's do.)
          if (panPaint && cmd.clipRRect) panPaint.valid = false;
          if (panPaint?.valid)
            panPaint.edge(
              panPaint.deviceRect(
                canvas,
                clipLeft,
                clipTop,
                clipRight - clipLeft,
                clipBottom - clipTop,
              ),
            );
        }

        const scroll = scrollNodeOf(cmd.ownerId);
        if (
          panPaint &&
          scroll &&
          (scroll.scrollLeft || scroll.scrollTop || scroll.bar)
        )
          panPaint.valid = false;
        if (countVisits && scroll) renderCounters.propertyNodeReads += 1;
        let scrolled: { dx: number; dy: number } | null = null;
        if (scroll && (scroll.scrollTop !== 0 || scroll.scrollLeft !== 0)) {
          canvas.save();
          canvas.translate(-scroll.scrollLeft, -scroll.scrollTop);
          // 컬링용 절대좌표 스택에도 동일 스크롤 반영 — 미반영 시 스크롤로
          // 뷰포트에 들어온 자식이 스크롤 전 좌표로 판정되어 오컬링된다.
          const top = translateStack[stackTop];
          translateStack[stackTop] = {
            x: top.x - scroll.scrollLeft,
            y: top.y - scroll.scrollTop,
          };
          scrolled = { dx: scroll.scrollLeft, dy: scroll.scrollTop };
        }
        childrenFrameStack.push({ clip, scroll: scrolled });
        break;
      }

      case CMD_CHILDREN_END: {
        const frame = childrenFrameStack.pop();
        if (!frame) {
          // A range runs whole subtree spans (culling and pictures jump over BEGIN … END pairs).
          if (process.env.NODE_ENV !== "production")
            throw new Error(
              `CHILDREN_END without its CHILDREN_BEGIN (${cmd.ownerId}) at ${i}`,
            );
          break;
        }
        if (frame.scroll) {
          canvas.restore();
          const top = translateStack[stackTop];
          translateStack[stackTop] = {
            x: top.x + frame.scroll.dx,
            y: top.y + frame.scroll.dy,
          };
        }

        // ADR-269: the thumb is the table's (offset · range now), not the one at record time —
        // an overlay scrollbar, in the table only while the box's scroll lingers.
        const bar = scrollNodeOf(cmd.ownerId)?.bar;
        if (bar) renderScrollbar(ck, canvas, bar);

        if (frame.clip) {
          canvas.restore();
        }
        break;
      }

      case CMD_ELEMENT_END: {
        // mask layer는 BEGIN에서 가장 안쪽에 열리므로 먼저 적용·복원해야 한다.
        // 이후 effects → blend → drag alpha → element save 순으로 LIFO를 유지한다.
        const maskEntry = maskLayerStack.pop();
        if (maskEntry) {
          try {
            maskEntry.apply();
          } finally {
            canvas.restore(); // mask layer(content) 복원
          }
        }
        endRenderEffects(canvas, cmd.effectLayerCount);
        if (cmd.hasBlend) canvas.restore();
        // A-8: 드래그 반투명 레이어 복원
        const hadDragAlpha = dragAlphaStack.pop();
        if (hadDragAlpha) canvas.restore();
        canvas.restore();
        if (stackTop > 0) stackTop--;
        if (eidTop > 0) eidTop--;
        break;
      }
    }
    // 숨김·AABB 탈락은 위에서 continue한다. 효과·마스크·독립 draw를 포함해 그 밖의 명령은 모두 보수적으로 취급한다.
    executed = true;
  }
  // (A draw outside the executor — an overlay, a measure — knows nothing of the page.)
  clearPaintGrid();
  if (childrenFrameStack.length && process.env.NODE_ENV !== "production")
    throw new Error(
      `CHILDREN_BEGIN without its CHILDREN_END (${childrenFrameStack.length} open)`,
    );
  if (textDrawn)
    for (const owner of textDrawn) {
      const overflows = textOverflowed?.has(owner) ?? false;
      if (warmTextPaint) warmTextPaint.set(owner, overflows);
      else if (overflows) textPaintOverflowIds.add(owner);
      else textPaintOverflowIds.delete(owner);
    }
  return executed;
}

// ── 장면 밖 그리기 ────────────────────────────────────────────────────

/** `drawDetachedNode` 의 조상 — 그 상자의 자식 구간 (자식 clip) 안, (`x`, `y`) 자리에 노드를 그린다. */
export interface DetachedClipParent {
  parent: SkiaNodeData;
  x: number;
  y: number;
}

/**
 * 장면에 없는 노드 하나의 명령 — `visitElement` 가 요소에 내는 것 (BEGIN → self draw → END) 을 같은
 * 함수로 만든다. `clip` 이 있으면 그 상자의 BEGIN · `CHILDREN_BEGIN` 안에 놓는다. 내부 자식 (`children`) 은
 * 넣지 않는다 — 부르는 쪽이 하나씩 넘긴다. 노드의 `x` · `y` 는 읽지 않는다 (조상이 없으면 원점).
 */
/** A node out of the scene has no page: its first box is its grid's origin, as a page root is. */
const DETACHED_GRID = { grid: "root" } as const;

export function detachedNodeCommands(
  node: SkiaNodeData,
  clip?: DetachedClipParent,
): RenderCommand[] {
  const commands: RenderCommand[] = [];
  if (clip) {
    const { parent } = clip;
    commands.push(
      elementBeginOf(
        parent,
        parent.x,
        parent.y,
        parent.width,
        parent.height,
        "",
        undefined,
        DETACHED_GRID,
      ),
      childrenBeginOf(parent, "", parent.width, parent.height),
    );
  }
  commands.push(
    elementBeginOf(
      node,
      clip?.x ?? 0,
      clip?.y ?? 0,
      node.width,
      node.height,
      "",
      undefined,
      clip ? undefined : DETACHED_GRID,
    ),
  );
  emitDrawCommands(node, undefined, node.width, node.height, commands);
  commands.push(elementEndOf(node));
  if (clip)
    commands.push(
      { type: CMD_CHILDREN_END, ownerId: "" },
      elementEndOf(clip.parent),
    );
  return commands;
}

/**
 * 장면에 없는 노드 하나를 실행기로 그린다 (`detachedNodeCommands`) — idle 셰이더 준비 (`shaderPrewarm.ts`)
 * 가 쓴다. 화면이 거치는 실행기를 그대로 거치므로, 실행기가 바뀌면 준비되는 GPU 프로그램도 같이 바뀐다.
 * 화면의 기록은 건드리지 않는다: picture 캐시를 쓰지 않고, 글자 넘침은 미리 기록 (`warmTextPaint`) 처럼
 * 따로 받아 버린다.
 */
export function drawDetachedNode(
  ck: CanvasKit,
  canvas: Canvas,
  node: SkiaNodeData,
  fontMgr: FontMgr,
  clip?: DetachedClipParent,
): void {
  const commands = detachedNodeCommands(node, clip);
  const previous = warmTextPaint;
  warmTextPaint = new Map();
  try {
    executeCommandRange(
      ck,
      canvas,
      commands,
      0,
      commands.length,
      RECORD_BOUNDS,
      fontMgr,
    );
  } finally {
    warmTextPaint = previous;
  }
}

// ── 노드 Picture 캐시 record/replay (ADR-153 Phase 3) ─────────────────

/**
 * record 는 무컬링 — cullRect/뷰포트 밖 op 이 유실되면 카메라 이동 후 replay 에서
 * 콘텐츠가 비므로, 충분히 큰 경계를 쓴다.
 */
const RECORD_CULL_EXTENT = 1_000_000;
const RECORD_BOUNDS = {
  x: -RECORD_CULL_EXTENT,
  y: -RECORD_CULL_EXTENT,
  width: RECORD_CULL_EXTENT * 2,
  height: RECORD_CULL_EXTENT * 2,
} as DOMRect;

/**
 * `RECORD_BOUNDS` 의 CanvasKit 표현. 상수값이라 한 번만 만든다 —
 * 캐시 전량 폐기 직후 프레임은 전 요소가 record 를 타므로 그 버스트에서
 * 같은 Float32Array 를 요소 수만큼 재할당하게 된다.
 */
let recordRect: ReturnType<CanvasKit["LTRBRect"]> | null = null;
function getRecordRect(ck: CanvasKit): ReturnType<CanvasKit["LTRBRect"]> {
  recordRect ??= ck.LTRBRect(
    -RECORD_CULL_EXTENT,
    -RECORD_CULL_EXTENT,
    RECORD_CULL_EXTENT,
    RECORD_CULL_EXTENT,
  );
  return recordRect;
}

/**
 * self-draw 구간을 Picture 재생으로 대체 시도한다.
 *
 * @returns true = replay 수행(구간 skip 가능) / false = direct 경로로 폴백
 */
function drawSelfSpanViaPicture(
  ck: CanvasKit,
  canvas: Canvas,
  commands: RenderCommand[],
  span: SelfSpan,
  cmd: ElementBeginCmd,
  fontMgr: FontMgr | undefined,
  editingId: string | null,
  panPaint: HorizontalPanPaint | undefined,
  commandAtIndex: ReturnType<typeof createCommandReader>,
  /** Whether the element is on its page's grid (`paintGrid.ts`), and its origin's place there. */
  onGrid: boolean,
  gridX: number,
  gridY: number,
): boolean {
  const elementId = cmd.elementId;

  // 텍스트 편집 중 숨김은 direct 경로 전용 로직 — 캐시 우회 (record 도 안 함)
  if (editingId === elementId) return false;

  // transition/animation tick 이 skiaData 를 in-place mutate 하는 구간 —
  // identity 키가 변경을 못 보므로 캐시 우회 + 기존 항목 폐기 (r1 M1 volatile 면제)
  if (isVolatileNode(elementId)) {
    invalidateNodePicture(elementId);
    return false;
  }

  const dataRef = getSkiaNode(elementId);
  if (!dataRef) return false;

  // (Numbers, not an object: this runs for every element of every content frame.)
  const phase = onGrid ? paintGridPhase(gridX, gridY) : NO_PAINT_GRID_PHASE;
  let picture = getCachedNodePicture(
    elementId,
    dataRef,
    cmd.width,
    cmd.height,
    phase,
  );
  if (process.env.NODE_ENV === "development") {
    countTouchedElement(!picture);
  }
  if (picture) {
    // 미리 기록한 picture 의 첫 재생 — 그 글자 넘침이 이제 화면에 그려진다
    const warmText = takeWarmTextPaint(elementId);
    if (warmText !== undefined) applyWarmTextPaint(elementId, warmText);
  } else {
    picture = recordSelfSpan(
      ck,
      commands,
      span,
      elementId,
      fontMgr,
      commandAtIndex,
      onGrid ? { x: gridX, y: gridY } : null,
    );
    if (!picture) return false; // record 실패 → direct draw 폴백
    storeNodePicture(
      elementId,
      dataRef,
      cmd.width,
      cmd.height,
      picture,
      collectSpanImageRefs(commands, span),
      phase,
    );
  }

  if (picture === EMPTY_NODE_PICTURE) return true;
  if (panPaint?.valid) {
    const draw =
      span.end === span.start + 1 ? commandAtIndex(span.start) : undefined;
    if (draw?.type === CMD_DRAW && draw.nodeType === "box") {
      // (The box the picture drew — on the page's device px grid, as the record placed it.)
      if (onGrid) setPaintGrid(gridX, gridY);
      else clearPaintGrid();
      const placed = gridBox(draw.width, draw.height);
      panPaint.box(
        draw.skiaData,
        panPaint.deviceRect(
          canvas,
          placed.x,
          placed.y,
          placed.width,
          placed.height,
        ),
      );
    } else if (draw?.type === CMD_DRAW && draw.nodeType === "text")
      panPaint.text(ck, picture, canvas);
    else panPaint.valid = false;
  }
  canvas.drawPicture(picture);
  if (process.env.NODE_ENV === "development") {
    incrementDrawCall();
  }
  return true;
}

/** ADR-266 Phase 0: content 기록 구간이 picture 로 지나간 요소 (working set) · 새로 record 한 요소. */
function countTouchedElement(recorded: boolean): void {
  if (renderScope.kind === "full") {
    renderScope.touched += 1;
    renderCounters.contentTouchedElements += 1;
    if (recorded) renderCounters.contentRecordedElements += 1;
  } else if (renderScope.kind === "damage")
    renderCounters.damageTouchedElements += 1;
}

/**
 * ADR-266 Phase 4 (사용자 결정 2): 프레임 밖에서 요소 하나의 picture 를 미리 기록한다 (`nodePictureWarmup`).
 * 프레임의 `drawSelfSpanViaPicture` 와 같은 키 (`dataRef` · BEGIN 의 width · height) 와 같은 record 라, 그
 * 요소가 화면에 들어오는 프레임은 재생만 한다. 편집 중 · volatile · 이미 있는 요소는 건너뛴다. true = 기록했다.
 */
export function warmNodePicture(
  ck: CanvasKit,
  stream: WarmStream,
  elementId: string,
  fontMgr: FontMgr,
): boolean {
  const target = warmTarget(stream, elementId);
  if (!target) return false;
  const { span, dataRef, begin, grid } = target;
  const textPaint = (warmTextPaint = new Map());
  let picture: CachedNodePicture | null;
  try {
    picture = recordSelfSpan(
      ck,
      stream.commands,
      span,
      elementId,
      fontMgr,
      target.commandAtIndex,
      grid,
    );
  } finally {
    warmTextPaint = null;
  }
  if (!picture) return false;
  storeWarmNodePicture(
    elementId,
    dataRef,
    begin.width,
    begin.height,
    picture,
    collectSpanImageRefs(stream.commands, span),
    textPaint.get(elementId),
    target.phase,
  );
  return picture !== EMPTY_NODE_PICTURE;
}

/**
 * ADR-272 Phase 2: 미리 기록할 수 있는가 — `warmNodePicture` 가 기록 없이 `false` 를 돌려줄 조건 (편집 중 ·
 * volatile · span 없음 · 지금 키로 유효한 picture) 을 미리 본다. 차례가 남은 자리 k 개를 고르기 **전에** 뺀다.
 */
export function isNodePictureWarmable(
  stream: WarmStream,
  elementId: string,
): boolean {
  return warmTarget(stream, elementId) !== null;
}

/** What a record outside a frame reads of the stream — the parents' spans · contexts for the grid. */
type WarmStream = Pick<RenderCommandStream, "commands" | "selfSpans"> &
  Partial<
    Pick<RenderCommandStream, "subtreeSpans" | "subtreeBuildContextByElement">
  >;

/**
 * The element origin's place in its page's layout, as the executor adds it up on its way down
 * (`executeCommandRange` `gridX` · `gridY`) — a record outside a frame takes the key its frame
 * will ask for. `null` = the element or an ancestor transforms (off the grid).
 */
function streamGridOf(
  stream: WarmStream,
  elementId: string,
  commandAtIndex: ReturnType<typeof createCommandReader>,
): { x: number; y: number } | null {
  const chain: ElementBeginCmd[] = [];
  for (let id: string | null | undefined = elementId; id;) {
    const span: SubtreeSpan | undefined = stream.subtreeSpans?.get(id);
    const begin: RenderCommand | undefined = span
      ? commandAtIndex(span.start)
      : undefined;
    if (begin?.type !== CMD_ELEMENT_BEGIN || begin.elementId !== id) break;
    if (begin.transform) return null;
    chain.push(begin);
    if (begin.grid) break;
    id = stream.subtreeBuildContextByElement?.get(id)?.parentElementId;
  }
  // (From the page down, as the executor adds them: a layer's origin is rounded on the way.)
  let x = 0;
  let y = 0;
  for (const begin of chain.reverse()) {
    if (begin.grid !== "root") {
      x += begin.grid === "scene" ? begin.x : (begin.layoutX ?? begin.x);
      y += begin.grid === "scene" ? begin.y : (begin.layoutY ?? begin.y);
    }
    if (begin.ownLayer) {
      x = layerOrigin(x, LAYER_TEXT_SLACK);
      y = layerOrigin(y);
    }
  }
  return { x, y };
}

function warmTarget(stream: WarmStream, elementId: string) {
  if (elementId === getEditingElementId() || isVolatileNode(elementId))
    return null;
  const span = stream.selfSpans.get(elementId);
  const dataRef = getSkiaNode(elementId);
  if (!span || !dataRef) return null;
  const commandAtIndex = createCommandReader(stream.commands);
  const begin = commandAtIndex(span.start - 1);
  if (begin?.type !== CMD_ELEMENT_BEGIN || begin.elementId !== elementId)
    return null;
  const grid = streamGridOf(stream, elementId, commandAtIndex);
  const phase = grid ? paintGridPhase(grid.x, grid.y) : NO_PAINT_GRID_PHASE;
  if (hasNodePicture(elementId, dataRef, begin.width, begin.height, phase))
    return null;
  return { span, dataRef, begin, commandAtIndex, grid, phase };
}

/** self-draw 구간을 노드-로컬 좌표로 record 한다. 실패 시 null (direct 폴백). */
function recordSelfSpan(
  ck: CanvasKit,
  commands: RenderCommand[],
  span: SelfSpan,
  elementId: string,
  fontMgr: FontMgr | undefined,
  commandAtIndex: ReturnType<typeof createCommandReader>,
  grid: { readonly x: number; readonly y: number } | null,
): CachedNodePicture | null {
  // Cache the empty self paint by node and size. Children still run after this span.
  if (span.end === span.start + 1) {
    const cmd = commandAtIndex(span.start);
    if (
      cmd?.type === CMD_DRAW &&
      cmd.nodeType === "box" &&
      isTransparentBoxPaint(cmd.skiaData)
    )
      return EMPTY_NODE_PICTURE;
  }
  const recorder = new ck.PictureRecorder();
  try {
    const recCanvas = recorder.beginRecording(getRecordRect(ck));
    // spans=undefined → record 중 중첩 캐시 없음 (구간 안은 내부 자식 wrapper 뿐)
    executeCommandRange(
      ck,
      recCanvas,
      commands,
      span.start,
      span.end,
      RECORD_BOUNDS,
      fontMgr,
      undefined,
      undefined,
      undefined,
      {},
      elementId,
      grid,
    );
    return recorder.finishRecordingAsPicture() ?? null;
  } catch (e) {
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[nodePictureCache] record 실패 — direct draw 폴백:",
        elementId,
        e,
      );
    }
    return null;
  } finally {
    recorder.delete();
  }
}

/** 구간이 참조하는 SkImage 수집 — imageCache 퇴거 역참조 인덱스용 (R2) */
function collectSpanImageRefs(
  commands: RenderCommand[],
  span: SelfSpan,
): SkImage[] | null {
  let refs: SkImage[] | null = null;
  const commandAtIndex = createCommandReader(commands);
  for (let i = span.start; i < span.end; i++) {
    const c = commandAtIndex(i)!;
    if (c.type !== CMD_DRAW) continue;
    const img = c.skiaData.image?.bitmap;
    if (img) (refs ??= []).push(img);
  }
  return refs;
}

// dev 전용 디버그 전역 — scene bounds (마지막 프레임의
// boundsMap). ADR-027 D3 파리티 하니스가 요소의 화면 rect 를 이 값 + 카메라로 만든다.
if (typeof window !== "undefined" && import.meta.env?.DEV) {
  (window as unknown as Record<string, unknown>).__composition_RENDER_DEBUG__ =
    { getSceneBounds, resolveTextLineMetrics, resolveTextNodeDebug };
}
