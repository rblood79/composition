import { trackHorizontalPanPaint } from "../workspace/canvas/skia/horizontalPanPaint";
import type { CanvasKit, FontMgr } from "canvaskit-wasm";
import { orderPagesForPaint } from "../workspace/canvas/scene/pagePaintOrder";
import { beginImageEpoch } from "../workspace/canvas/skia/imageCache";
import {
  commandBufferSegmentCount,
  compactCommandStream,
  executeDamageRenderCommands,
  executeRenderCommands,
  executeViewportRenderCommands,
  type RenderCommandStream,
} from "../workspace/canvas/skia/renderCommands";
import {
  beginContentScope,
  endContentScope,
  renderCounters,
  renderDebug,
} from "../workspace/canvas/skia/renderCounters";
import {
  beginRebindRelease,
  endRebindRelease,
} from "../workspace/canvas/skia/useSkiaNode";
import {
  beginNodePictureFullRecord,
  endNodePictureFullRecord,
} from "../workspace/canvas/skia/nodePictureCache";
import { requestNodePictureWarmup } from "../workspace/canvas/skia/nodePictureWarmup";
import {
  intersectBoxes,
  type BoundingBox,
} from "../workspace/canvas/selection/types";
import type { SkiaRenderable } from "../workspace/canvas/skia/types";
import {
  bindCatalogCanvas,
  type CatalogCanvasUpdate,
  type CatalogScrollOffsets,
} from "./canvasBinding";
import type { CatalogCompositionRoot } from "./compositionRoot";
import { catalogSelectionSurface } from "./canvasSelectionGeometry";
import { catalogHasDisplayedLayout } from "../../../../../packages/shared/src/catalog/runtime/layoutParticipation";

export type CatalogCanvasSceneSync =
  | { readonly kind: "unchanged" }
  /** Command ordering/clip context changed while node bindings remain. Full repaint. */
  | { readonly kind: "presented" }
  | {
      readonly kind: "patched";
      readonly update: Extract<CatalogCanvasUpdate, { status: "patched" }>;
    }
  /** The whole scene was bound again (`reason`: what the patch path does not own). */
  | { readonly kind: "rebound"; readonly reason: string }
  /** ADR-264 Phase 3: page roots placed where the page grid moved them (nothing recorded again). */
  | { readonly kind: "placed"; readonly roots: readonly string[] };

/**
 * ADR-263 Phase 3: the content area a sync changed — a patch's old ∪ new hit bounds. Undefined
 * (draw in full) for a rebind, or a patch that paints outside its hit bounds before or after.
 */
export function catalogSyncDamage(
  sync: CatalogCanvasSceneSync,
): BoundingBox | undefined {
  return sync.kind === "patched" ? sync.update.damage : undefined;
}

const sameIds = (left: readonly string[], right: readonly string[]) =>
  left.length === right.length &&
  left.every((id, index) => id === right[index]);

/**
 * The fewest pieces a patched command buffer may stay in before the scene joins it
 * (`compactFragmented`). Every index read is a search over the pieces and a span cursor walks
 * them. A drag's splice adds two pieces per dragged subtree (measured 2026-11-12); a drop that
 * moves binds the scene again (one piece), so the pieces that stay are those of drags that changed
 * nothing — in a small document, 16 = one join per eight of them.
 */
export const CANVAS_BUFFER_PIECE_LIMIT = 16;

/** Span entries one more piece of headroom pays for — see `canvasBufferPieceLimit`. */
const SPANS_PER_PIECE = 64;

/**
 * How many pieces this stream may stay in. A join copies the commands and reads every span again
 * (two cursor searches each), so a fixed limit made a large document pay that every eight splices:
 * the 22 image loads of a 30,000-span document took `spanCursorSteps` 59,915 → 650,099 (ADR-246
 * ratchet, 2026-11-13). Spans / 64 keeps a join's cost per splice constant (about 64 cursor reads).
 */
export function canvasBufferPieceLimit(stream: RenderCommandStream): number {
  const spans =
    stream.selfSpans.size +
    stream.subtreeSpans.size +
    stream.childrenSpans.size;
  return Math.max(
    CANVAS_BUFFER_PIECE_LIMIT,
    Math.ceil(spans / SPANS_PER_PIECE),
  );
}

/**
 * ADR-248 Phase 4e-2: the Builder Canvas scene of one open project — every page root bound through
 * `bindCatalogCanvas` into one command stream. Once a step is delivered (after `execute` / `undo`
 * / `redo` returns — a step listener runs before the root's subscribers) `sync()` applies the
 * subscribed per-node and parent-structure deltas (subtree splice). Unsupported Slot structure,
 * geometry reaching a page frame, or a changed page-root set binds the scene again.
 */
export class CatalogCanvasScene {
  private binding: ReturnType<typeof bindCatalogCanvas>;
  private rootIds: string[];
  /** Scroll positions of scroll/auto boxes: they outlive a rebind (an edit keeps the position). */
  private readonly scrollOffsets: CatalogScrollOffsets = new Map();
  /** ADR-270 Phase 1: images finished loading since the last sync (their owners record again). */
  private readonly loadedImages = new Set<string>();
  /** ADR-306: a Chart family loaded since the last sync — its Charts draw again. */
  private calendarShapesLoaded = false;
  private chartFamiliesLoaded = false;

  constructor(
    private root: CatalogCompositionRoot,
    /** Which page roots are drawn (default: all — Compare Mode's current-page filter narrows it). */
    private rootFilter: (roots: string[]) => string[] = (roots) => roots,
    /**
     * The active page's root: drawn last when it overlaps another page, so it paints on top and
     * takes the overlap's pointer (picking follows the stream order). The document order stays —
     * page z-order is a workspace display axis (`scene/pagePaintOrder.ts`, the header DOM layer).
     */
    private activeRoot: () => string | undefined = () => undefined,
  ) {
    this.rootIds = this.drawnRoots();
    this.binding = this.bind();
  }

  private drawnRoots(): string[] {
    const roots = this.rootFilter(this.root.pageRootRecords());
    const active = this.activeRoot();
    if (!active || roots.length < 2 || !roots.includes(active)) return roots;
    // The order only shows where the active page overlaps another: elsewhere the document order
    // stays, so switching pages on the page grid binds nothing (no picture is drawn again).
    const boxes = this.root.getGeometry(roots);
    const own = boxes.get(active);
    const overlaps =
      !!own &&
      roots.some((id) => {
        const other = id === active ? undefined : boxes.get(id);
        return (
          !!other &&
          own.x < other.x + other.width &&
          other.x < own.x + own.width &&
          own.y < other.y + other.height &&
          other.y < own.y + own.height
        );
      });
    return overlaps
      ? orderPagesForPaint(
          roots.map((id) => ({ id })),
          active,
        ).map((root) => root.id)
      : roots;
  }

  private bind() {
    // A full bind reads every drawn image again: images unseen for two binds may be evicted.
    beginImageEpoch();
    return bindCatalogCanvas(this.root, this.rootIds, undefined, {
      scrollOffsets: this.scrollOffsets,
    });
  }

  /** Whether a record is a scroll/auto box with somewhere to scroll. */
  scrollable(id: string): boolean {
    return this.binding.scrollable(id);
  }
  /** Scroll a box by a wheel delta; it redraws at the next `sync()` (false = nothing moved). */
  scrollBy(id: string, deltaX: number, deltaY: number): boolean {
    return this.binding.scrollBy(id, deltaX, deltaY);
  }

  /** Verification (ADR-270): the records that looked up an image URL. */
  imageOwnersOf(url: string): readonly string[] {
    return this.binding.imageOwnersOf(url);
  }

  get stream() {
    return this.binding.stream;
  }
  selectionTarget(identity: string): string {
    return catalogSelectionSurface(this.root, identity);
  }
  /** A record this width does not show stays selected, with no box to draw a mark on. */
  private shownSelectionTarget(identity: string): string | undefined {
    const target = this.selectionTarget(identity);
    const record = this.root.canvasInputs.get(target);
    return record && !catalogHasDisplayedLayout(record, this.root.canvasInputs)
      ? undefined
      : target;
  }
  selectionBounds(identity: string): BoundingBox | undefined {
    const target = this.shownSelectionTarget(identity);
    return target ? this.stream.boundsMap.get(target) : undefined;
  }
  selectionHitBounds(identity: string): BoundingBox | undefined {
    const target = this.shownSelectionTarget(identity);
    if (!target) return undefined;
    const bounds = this.stream.boundsMap.get(target);
    const hit = this.stream.hitBoundsMap.get(target);
    // 모달 배경막은 pointer를 받지만 hover 테두리는 본체의 보이는 영역이다.
    return bounds && hit ? (intersectBoxes(bounds, hit) ?? undefined) : hit;
  }
  get pageRootIds(): readonly string[] {
    return this.rootIds;
  }

  /**
   * `holdImages`: loaded images wait (a drag in progress — its top layer rejects a splice, and the
   * drag's end refreshes its presentation, then consumes them).
   */
  sync(options: { holdImages?: boolean } = {}): CatalogCanvasSceneSync {
    const dev = process.env.NODE_ENV === "development";
    if (
      this.loadedImages.size &&
      !options.holdImages &&
      dev &&
      renderDebug.imagePartialOff
    )
      return this.rebind("image-loaded");
    if (!sameIds(this.drawnRoots(), this.rootIds))
      return this.rebind("page-roots");
    let seeded = 0;
    if (this.calendarShapesLoaded) {
      this.calendarShapesLoaded = false;
      this.binding.seedChartFamilyRecords("EventCalendarView");
    }
    if (this.chartFamiliesLoaded) {
      this.chartFamiliesLoaded = false;
      this.binding.seedChartFamilyRecords();
    }
    if (this.loadedImages.size && !options.holdImages) {
      seeded = this.binding.seedImageOwners(this.loadedImages);
      this.loadedImages.clear();
      if (dev) renderCounters.imageSeedOwners += seeded;
    }
    const update = this.binding.update();
    if (dev && seeded) {
      if (update.status === "rebind-required")
        renderCounters.imagePatchFallbackRebind += 1;
      else renderCounters.imagePatchSyncs += 1;
    }
    if (update.status === "rebind-required") return this.rebind(update.reason);
    // ADR-269 (r1 H2): a scroll records nothing but draws again — `propertyChanged` is a change.
    return update.rebound.length ||
      update.patchRoots.length ||
      update.propertyChanged.length
      ? { kind: "patched", update }
      : { kind: "unchanged" };
  }

  /**
   * Another active page: bind again only when the drawn order changes (the active page overlaps
   * another). No record diff — a page switch changes no record, and the scene's records stay.
   */
  reorder(): CatalogCanvasSceneSync {
    return sameIds(this.drawnRoots(), this.rootIds)
      ? { kind: "unchanged" }
      : this.rebind("page-roots");
  }

  /**
   * ADR-307: join the patched stream's command buffer into one piece (after the last fill task —
   * `compactCommandStream`). Nothing is recorded again; false = nothing to join.
   */
  compact(): boolean {
    return compactCommandStream(this.binding.stream);
  }

  /**
   * Join the command buffer when it is in more pieces than `canvasBufferPieceLimit` (a drag's
   * splice adds two and nothing else joins them until a bind). False = within the limit.
   */
  compactFragmented(): boolean {
    const stream = this.binding.stream;
    return (
      commandBufferSegmentCount(stream.commands) >
        canvasBufferPieceLimit(stream) && compactCommandStream(stream)
    );
  }

  /** Live verification (ADR-264): bind again from the records — the oracle for a patched stream. */
  rebuild(): CatalogCanvasSceneSync {
    return this.rebind("verify");
  }

  /**
   * Bind again outside a step — the drag layer starting or ending (its subtree moves to and from
   * the stream's top layer).
   */
  refresh(): CatalogCanvasSceneSync {
    return this.rebind("page-grid");
  }

  /** Rebuild drag ordering from kept scene data, then consume pending records/images normally. */
  refreshPresentation(
    options: { holdImages?: boolean } = {},
  ): CatalogCanvasSceneSync {
    if (!sameIds(this.drawnRoots(), this.rootIds))
      return this.rebind("page-roots");
    this.binding.refreshPresentation();
    const update = this.sync(options);
    return update.kind === "rebound" ? update : { kind: "presented" };
  }

  /**
   * ADR-264 Phase 3: the page grid moved page frames outside a step (the auto column count at a
   * zoom, a page grid edit). Page contents keep their layout, so moved roots are placed; a frame
   * that resized, another root set or order, or a root that cannot be placed binds again.
   */
  pageGridChanged(): CatalogCanvasSceneSync {
    if (!sameIds(this.drawnRoots(), this.rootIds))
      return this.rebind("page-roots");
    if (!(process.env.NODE_ENV === "development" && renderDebug.translateOff)) {
      const roots = this.binding.movePageRoots();
      if (roots)
        return roots.length ? { kind: "placed", roots } : { kind: "unchanged" };
    }
    return this.rebind("page-grid");
  }

  /**
   * ADR-270 Phase 1: an image a record draws finished loading. The records that looked it up
   * (the node data read the cache at bind time — a miss drew the placeholder) are seeded at the
   * next `sync()`, in the same update as the frame's other changes (no rebind).
   */
  imageLoaded(url: string): void {
    this.loadedImages.add(url);
  }

  /**
   * ADR-306: a Chart family finished loading (`subscribeChartFamilies`). The bound Charts of a
   * family type are seeded at the next `sync()` with the frame's other changes.
   */
  eventCalendarLoaded(): void {
    this.calendarShapesLoaded = true;
  }

  chartFamilyLoaded(): void {
    this.chartFamiliesLoaded = true;
  }

  /** Draw another root of the same runtime (a breakpoint switch). */
  replaceRoot(root: CatalogCompositionRoot): CatalogCanvasSceneSync {
    this.root = root;
    return this.rebind("root");
  }

  private rebind(reason: string): CatalogCanvasSceneSync {
    const before =
      process.env.NODE_ENV === "development" && reason === "page-grid"
        ? new Map(
            this.rootIds.map((id) => [
              id,
              this.binding.stream.boundsMap.get(id),
            ]),
          )
        : undefined;
    // ADR-266 Phase 0: count what the release drops and what the new bind registers again.
    beginRebindRelease(reason);
    try {
      this.binding.dispose();
      this.rootIds = this.drawnRoots();
      this.binding = this.bind();
      // A full bind reads every image from the cache: nothing is left to seed.
      this.loadedImages.clear();
      this.chartFamiliesLoaded = false;
    } finally {
      endRebindRelease();
    }
    if (process.env.NODE_ENV === "development") {
      // ADR-269 Phase 0: a rejected splice by its reason (the context a patch could not keep).
      if (reason === "splice-rejected:clip-context-changed")
        renderCounters.rebindSpliceRejectedClipContext += 1;
      else if (reason === "splice-rejected:scroll-context-changed")
        renderCounters.rebindSpliceRejectedScrollContext += 1;
      else if (reason.startsWith("splice-rejected:"))
        renderCounters.rebindSpliceRejectedOther += 1;
      if (reason !== "page-grid") renderCounters.rebindOther += 1;
      // ADR-270 Phase 0: an image finished loading (part of `rebindOther`).
      if (reason === "image-loaded") renderCounters.rebindImageLoaded += 1;
      else {
        // ADR-264 Phase 0: whether the page roots only moved (R4) — compare the bound boxes.
        renderCounters.rebindPageGrid += 1;
        let resized = false;
        for (const id of this.rootIds) {
          const old = before?.get(id);
          const next = this.binding.stream.boundsMap.get(id);
          if (!old || !next) {
            resized = true;
            continue;
          }
          if (old.width !== next.width || old.height !== next.height)
            resized = true;
          else if (old.x !== next.x || old.y !== next.y)
            renderCounters.pageGridMovedRoots += 1;
        }
        if (resized) renderCounters.pageGridResized += 1;
      }
    }
    return { kind: "rebound", reason };
  }

  /**
   * Renderer content: draws the current stream (a rebind replaces it; the node reads it per frame).
   * ADR-263 Phase 2: the viewport's SpatialIndex candidates when it can (visits follow what is on
   * screen), else the whole stream with culled subtrees jumped over.
   */
  contentNode(
    ck: CanvasKit,
    fontMgr: () => FontMgr | undefined,
  ): SkiaRenderable {
    return trackHorizontalPanPaint({
      renderSkia: (canvas, bounds, reportFullyCulled) => {
        const stream = this.binding.stream;
        // ADR-266 Phase 2: the picture cache sizes itself to what a full record touches.
        beginNodePictureFullRecord();
        if (process.env.NODE_ENV === "development") beginContentScope("full");
        try {
          if (
            executeViewportRenderCommands(
              ck,
              canvas,
              stream,
              bounds,
              this.rootIds,
              fontMgr(),
              reportFullyCulled,
            )
          )
            return;
          const executed = executeRenderCommands(
            ck,
            canvas,
            stream.commands,
            bounds,
            fontMgr(),
            stream.selfSpans,
            undefined,
            undefined,
            { subtreeSpans: stream.subtreeSpans },
          );
          if (!executed) reportFullyCulled?.();
        } finally {
          endNodePictureFullRecord();
          if (process.env.NODE_ENV === "development") endContentScope();
          // ADR-266 Phase 4: 화면 밖 요소는 쉬는 시간에 미리 기록한다 (처음 줌아웃의 cold 기록).
          // ADR-272 Phase 2: 후보는 page root ∪ 화면 주변의 공간 질의 결과.
          requestNodePictureWarmup(ck, stream, bounds, fontMgr, this.rootIds);
        }
      },
      // Phase 3: only the damage's SpatialIndex contributors (null → the renderer draws in full).
      renderDamageSkia: (canvas, bounds) => {
        if (process.env.NODE_ENV !== "development")
          return executeDamageRenderCommands(
            ck,
            canvas,
            this.binding.stream,
            bounds,
            fontMgr(),
          );
        if (renderDebug.damageOff) return null;
        beginContentScope("damage");
        try {
          return executeDamageRenderCommands(
            ck,
            canvas,
            this.binding.stream,
            bounds,
            fontMgr(),
          );
        } finally {
          endContentScope();
        }
      },
    });
  }

  dispose(): void {
    this.binding.dispose();
  }
}
