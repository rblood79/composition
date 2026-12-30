import { isNodeSource } from "./canvasRecord";
import {
  catalogResizablePanelAxis,
  catalogResizablePreviewGrow,
  RESIZABLE_HANDLE_TYPE,
  RESIZABLE_PANEL_TYPE,
} from "../../../../../packages/shared/src/catalog/runtime/resizablePanels";
import {
  catalogIsAuthoredFixed,
  catalogIsAuthoredPlaced,
  catalogIsOutOfFlow,
} from "../../../../../packages/shared/src/catalog/runtime/positioning";
import {
  catalogHasDisplayedLayout,
  catalogParticipatesInFlow,
} from "../../../../../packages/shared/src/catalog/runtime/layoutParticipation";
import { catalogHoldsItem } from "../../../../../packages/shared/src/catalog/document/collectionItems";
import { catalogElementlessType } from "../../../../../packages/shared/src/catalog/runtime/elementless";
import {
  containerTypeSet,
  getRatioDependentAxis,
  resolveNestingViolation,
  type FillAxes,
  type NestingViolation,
} from "@composition/shared";
import {
  copyNodes,
  inDocumentOrder,
  moveNodes,
  pasteNodes,
  setFields,
  setFillSizing,
} from "../../../../../packages/shared/src/catalog/commands";
import {
  composeCommands,
  composeOver,
  stageOver,
  type CatalogCommand,
  type CatalogCommandPlan,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import {
  childList,
  CommandDraft,
  definitionTypeName,
} from "../../../../../packages/shared/src/catalog/commands/context";
import { catalogColorWheelSizeOfBox } from "../../../../../packages/shared/src/catalog/resolvers/resolveCatalogRuleCanvasBox";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import {
  ownSlotChildren,
  slotTemplateChildren,
} from "../../../../../packages/shared/src/catalog/commands/slotOwnership";
import type {
  BreakpointName,
  CatalogReader,
  DefinitionId,
  EditTarget,
  LayoutField,
  NodeId,
  NodeParent,
  WriteValue,
} from "../../../../../packages/shared/src/catalog/document/types";
import { parseAspectRatio } from "../utils/aspectRatio";
import { catalogBoxModel } from "./boxModel";
import {
  catalogInsertParent,
  catalogListPlace,
  catalogPlaceAmong,
} from "./insertParent";
import {
  catalogClearPositionCommands,
  catalogPositionLayoutWrites,
  catalogReadPositionConstraint,
} from "./positionConstraint";
import {
  resolveResizeRequest,
  type ResizeRatioLockInput,
} from "../workspace/canvas/interaction/resizeGeometry";
import {
  applySpacingStep,
  hitTestSpacingBands,
  resolveSpacingSidesForModifiers,
  spacingDeltaFromPointer,
  type SpacingBand,
} from "../workspace/canvas/interaction/spacingGeometry";
import {
  SPACING_SIDES,
  type SpacingActiveTarget,
  type SpacingProperty,
} from "../workspace/canvas/interaction/spacingTypes";
import type { CatalogSpacingLive } from "./spacingLive";
import { panelTokenUse } from "./panelTokens";
import { SPACING_PRESET_OPTIONS } from "../components/property/propertyUnitPresets";
import {
  nearestPropertyUnitStep,
  propertyUnitSteps,
  type PropertyUnitStep,
} from "../components/property/propertyUnitSteps";

/**
 * ADR-298 D6 — the Canvas spacing handle walks the Spacing field's ladder (0 · XS ~ XL at the
 * active theme's px). Read per drag: a theme change moves the steps.
 */
const CANVAS_SPACING_STEPS = (): readonly PropertyUnitStep[] =>
  propertyUnitSteps(SPACING_PRESET_OPTIONS);
import { catalogSizingCommand } from "./sizing";
import {
  readOwnFields,
  type OwnFields,
} from "../../../../../packages/shared/src/catalog/resolution/fieldSource";
import {
  boxesIntersect,
  hitTestHandle,
  type BoundingBox,
  type HandleConfig,
  type HandlePosition,
} from "../workspace/canvas/selection/types";
import {
  catalogSpacingBands,
  type CatalogSpacingPreview,
} from "./canvasSpacing";
import {
  catalogPageBodyHeightAuthored,
  catalogInlineLevelDisplay,
  flowInnerDisplay,
  type CatalogConsumerNode,
  type CatalogRecordPreview,
} from "./compositionRoot";
import type { CatalogSelectionItem } from "./session";

import {
  SNAP_THRESHOLD_SCREEN_PX,
  resolveCentreGuides,
  resolveSnappedPosition,
  type SnapCandidateRect,
  type SnapGuide,
  type SnapGuideLines,
} from "../workspace/canvas/interaction/snapGuides";
import {
  coveredSpan,
  gridLayout,
  gridPlacement,
  lengthPx,
  lineSpan,
  type GridArea,
  type GridItemLines,
  type GridLayout,
} from "./canvasGridCells";
import {
  resolveDragDistanceGuides,
  type MeasureGuide,
} from "../workspace/canvas/interaction/measureGuides";
import {
  gridTrackList,
  gridTrackListTemplate,
} from "../panels/styles/utils/gridTracks";
import { DRAG_START_PX } from "../utils/dragStart";

/** The page grid's synthetic root: a record under it is a page root (the page body). */
const PAGE_GRID = "catalog:root";
const STRUCTURAL = containerTypeSet("structural", { lowercase: true });

/** A grid's tracks (scene) with its frame and content box — {@link CatalogCanvasGestures.gridTracksOfRecord}. */
export type CatalogGridTrackGeometry = GridLayout["tracks"] & {
  frame: BoundingBox;
  content: BoundingBox;
  /** Per cell (row-major, `columns.length` per row): whether an item takes it. */
  occupied: boolean[];
};

/** What Canvas gestures read and write (the open `CatalogWorkspace` and its Canvas scene). */
export interface CatalogGestureHost {
  readonly records: ReadonlyMap<string, CatalogConsumerNode>;
  readonly graph: CatalogReader;
  /** Scene box of a drawn record (the bound stream's `boundsMap`). */
  bounds(id: string): BoundingBox | undefined;
  /**
   * The visible part of a drawn record (the stream's `hitBoundsMap` — its box ∩ ancestor clips).
   * The spacing overlay is clipped to it, so handles outside it are not grabbed.
   */
  hitBounds?(id: string): BoundingBox | undefined;
  /** Topmost drawn record under a scene point. */
  pick(x: number, y: number): string | undefined;
  selection(): readonly CatalogSelectionItem[];
  /** 선택 표시는 owner를 유지하되 resize는 표시 중인 overlay 본체를 수정한다. */
  selectionTarget?(identity: string): string;
  /** The edit target of a drawn record (ADR-261 — drops write to it, not to its source node). */
  itemOfRecord(id: string): CatalogSelectionItem | undefined;
  /** The entered container (its direct children are the marquee's level). */
  editingContext(): string | undefined;
  selectRecords(ids: readonly string[], options?: { additive?: boolean }): void;
  breakpoint(): BreakpointName;
  execute(command: CatalogCommand): void;
  /**
   * A value edit with the writes set back to what showed removed in the same step (a handle
   * dragged back — 사용자 결정 2026-11-11). Absent = the command as it is.
   */
  withoutRestoredWrites?(
    command: CatalogCommand,
    items: readonly CatalogSelectionItem[],
  ): CatalogCommand;
  newId: NewId;
  /** The page of a page body record, when that page can move (not the home page). */
  movablePageOf?(record: string): string | undefined;
  /**
   * The command a page frame drop at a scene point commits, with the other selected pages dragged
   * by the same offset (`undefined` = refused/unchanged).
   */
  pageDropCommand?(
    page: string,
    topLeft: { x: number; y: number },
    followers?: readonly { page: string; topLeft: { x: number; y: number } }[],
  ): CatalogCommand | undefined;
  /** Laid-out page frames (page drags snap to the other pages). */
  pageFrames?(): ReadonlyMap<string, BoundingBox>;
  /**
   * A record's box model as drawn (`catalogDrawnBoxModel` — a field's box Group's padding · gap the
   * record does not hold). Absent = the record's own (`catalogBoxModel`).
   */
  boxModel?(record: CatalogConsumerNode): ReturnType<typeof catalogBoxModel>;
  /** Manual guides in scene coordinates, without those of `excludePages` (they move along). */
  guideLines?(excludePages?: ReadonlySet<string>): SnapGuideLines;
  /**
   * Live reflow: show a resize / spacing drag's values on its record while it moves (no `patch`
   * = put the record's own values back, before the release commits them).
   */
  reflow?(record: string, patch?: CatalogRecordPreview): void;
  /**
   * ADR-319 Phase 3 — a size preview keeps the text measure's paragraphs until the returned
   * release (`workspace.holdMeasureParagraphs`): opened by a resize / spacing drag's first reflow,
   * released when it ends (`finish` · `cancel`).
   */
  holdMeasure?(): () => void;
  /**
   * A drag the nesting rules refused at the container under the pointer: committed to the nearest
   * ancestor that accepts it (`relocated`, after the step), or cancelled (`rejected`).
   */
  notifyNesting?(notice: CatalogNestingNotice): void;
  /** The Styles box model's padding link: ON = any padding handle edits all four sides. */
  paddingLinked?(): boolean;
  /** The spacing drag the Styles panel follows (its value and sides); `null` when it ends. */
  spacingLive?(live: CatalogSpacingLive | null): void;
  /** A node's own fields (a grid child's handle release fills its cells — `catalogSizingCommand`). */
  ownFields?(target: EditTarget): OwnFields;
  /** The breakpoint's screen size — a fixed box's viewport (ADR-275 Phase 7). */
  viewport?(): { width: number; height: number };
}

export type CatalogNestingNotice =
  | { kind: "relocated"; violation: NestingViolation; target: string }
  | { kind: "rejected"; violation: NestingViolation };

const PADDING_KEY = {
  top: "paddingTop",
  right: "paddingRight",
  bottom: "paddingBottom",
  left: "paddingLeft",
} as const;

/** The Styles panel's view of a spacing drag: the properties it edits and their current value. */
function spacingLiveOf(
  gesture: Extract<Gesture, { kind: "spacing" }>,
): CatalogSpacingLive {
  const properties: SpacingProperty[] = gesture.band.side
    ? gesture.sides.map((side) => PADDING_KEY[side])
    : [gesture.band.property];
  return {
    identity: gesture.item.identity,
    properties,
    values: Object.fromEntries(
      properties.map((property) => [property, gesture.value]),
    ),
  };
}

/** What a drag snaps to, gathered once when it starts moving. */
interface SnapContext {
  candidates: SnapCandidateRect[];
  lines: SnapGuideLines;
}

interface FlowEntry {
  readonly id: string;
  readonly box: BoundingBox;
  /** It takes the container's whole line: beside it is above or below it. */
  readonly block?: true;
}

/** Whether each entry starts below the one before it: one column. */
const stacked = (entries: readonly FlowEntry[]): boolean =>
  entries.every(
    ({ box }, index) =>
      index === 0 ||
      box.y >= entries[index - 1]!.box.y + entries[index - 1]!.box.height - 0.5,
  );

/** Where a flow drag drops: the container record, its node and the index among the rest. */
export interface CatalogDropTarget {
  readonly container: string;
  /** Where the nodes go: an owned node, or an instance's slot position (its `fillSlot`). */
  readonly parent: NodeParent;
  readonly index: number;
  /** The place among the container's drawn children (the dragged out). */
  readonly at: number;
  /** The slot among the container's flow children (the dragged out) — the reflow's opened slot. */
  readonly slot: number;
  /** The container's flow: a row or a column reflows its siblings, a grid (lines) shows the line. */
  readonly axis: "row" | "column" | "grid";
  /** The insertion line (scene coordinates; zero width or height). */
  readonly line: BoundingBox;
  /** The container under the pointer refused the nodes: this is its nearest accepting ancestor. */
  readonly relocated?: NestingViolation;
  /** An absolute drag leaving for a page body: the nodes stay absolute there (no line). */
  readonly keepsAbsolute?: true;
  /** A grid container: every cell (outlined while dragging over it, Figma). */
  readonly cells?: readonly BoundingBox[];
  /** A drop into an empty grid cell: that cell (filled instead of a line, Figma). */
  readonly cell?: BoundingBox;
  /** That cell's row and column (0-based): the drop pins the nodes there (Figma). */
  readonly gridCell?: { readonly row: number; readonly column: number };
  /** Over the dragged item's own grid cell: the drop changes nothing. */
  readonly stays?: true;
  /**
   * The cell is taken (Figma): the dropped node goes there and the items in its way move to the
   * nearest empty cells — new rows when none is left.
   */
  readonly displace?: true;
  /** A place in a list that shows no other item (`hiddenPlace`): the line tells it, no reflow. */
  readonly hidden?: true;
}

/** A move as the Canvas draws it (`dragPresentation`). */
export interface CatalogDragPresentation {
  /** The dragged records, drawn at the pointer offset (none for a copy). */
  readonly records: readonly string[];
  readonly dx: number;
  readonly dy: number;
  /** The siblings' target offsets (the reflow around the drop). */
  readonly siblings: ReadonlyMap<string, { dx: number; dy: number }>;
  /** Over another container than its own (Figma draws it translucent there). */
  readonly outside: boolean;
}

const EMPTY_BOX: BoundingBox = { x: 0, y: 0, width: 0, height: 0 };

/**
 * An authored absolute node in a move (ADR-275): its start box and containing block (scene,
 * padding box) and its layout — the release writes the insets of its constraint at the moved box.
 */
interface MovingAbsolute {
  readonly record: string;
  readonly id: NodeId;
  readonly box: BoundingBox;
  readonly cb: BoundingBox;
  readonly layout: Readonly<Record<string, string>>;
}

/** A spacing handle pressed without a drag (the inline number input edits its value). */
export type CatalogSpacingClick = Readonly<
  Extract<Gesture, { kind: "spacing" }>
>;

/** A move's plan with the moved nodes selected in the order they were. */
const selectingInOrder =
  (command: CatalogCommand, selected: readonly NodeId[]): CatalogCommand =>
  (reader) => {
    const plan = command(reader);
    const { selectAfter } = plan;
    return selectAfter
      ? {
          ...plan,
          selectAfter: selected.filter((id) => selectAfter.includes(id)),
        }
      : plan;
  };

/** A slot whose template children a drop makes the instance's nodes before it moves one (`owningSlot`). */
interface OwningSlot {
  plan: CatalogCommandPlan;
  /** The document as the plan leaves it. */
  reader: CatalogReader;
  /** The slot's position. */
  parent: string;
  /** Template child → the node it becomes, in order. */
  nodes: ReadonlyMap<string, NodeId>;
  /** The dragged child's place among them. */
  index: number;
}

/** The template child of `children` that an instance address goes through. */
const templateChildOf = (
  target: EditTarget | undefined,
  children: Iterable<string>,
): string | undefined => {
  if (target?.kind !== "descendant") return undefined;
  const steps = new Set<string>([
    ...target.address.instances,
    ...target.address.templatePath,
  ]);
  for (const child of children) if (steps.has(child)) return child;
  return undefined;
};

type Gesture =
  | {
      kind: "move";
      startX: number;
      startY: number;
      leader: string;
      /** The dragged document nodes (the selection's node targets), in document order. */
      ids: NodeId[];
      records: string[];
      /** `ids` as they were selected (the panels edit the first). */
      selected: NodeId[];
      startBox: BoundingBox;
      /** The leader was a library slot's template child: the drop makes the slot's children nodes first. */
      owning?: OwningSlot;
      /** The leader is an authored absolute box (ADR-275): it moves by offset. */
      absolute?: true;
      /** Every absolutely placed node of the selection (the leader's included). */
      absolutes: MovingAbsolute[];
      active: boolean;
      dx: number;
      dy: number;
      drop?: CatalogDropTarget;
      /** Alt held at the press: the release drops copies (the originals stay). */
      copy: boolean;
      /** ⌘ held (Figma): a container smaller than the dragged box takes it too. */
      bypassSize?: boolean;
      /** Control held (Figma Ignore auto layout · Framer ⌃ drag): the drop places it absolutely. */
      placeAbsolute?: boolean;
      /** The nesting rules refused the container under the pointer and every ancestor. */
      refusal?: NestingViolation;
      snap?: SnapContext;
      snapGuides?: readonly SnapGuide[];
      /** The zoom of the last update (the centre line's threshold is screen px). */
      zoom: number;
    }
  | {
      kind: "spacing";
      startX: number;
      startY: number;
      item: CatalogSelectionItem;
      band: SpacingBand;
      /** The bands that move together (Alt: both sides of the axis, Alt+Shift: all four). */
      bandIds: string[];
      sides: ("top" | "right" | "bottom" | "left")[];
      start: number;
      active: boolean;
      /** The token step the value snapped to (its variable · chip) — ADR-298 D6; none when free. */
      step?: { value: string; label?: string };
      value: number;
    }
  | {
      kind: "page";
      startX: number;
      startY: number;
      page: string;
      startBox: BoundingBox;
      /** The other selected movable pages: they follow the leader's offset. */
      followers: { page: string; startBox: BoundingBox }[];
      active: boolean;
      dx: number;
      dy: number;
      snap?: SnapContext;
      snapGuides?: readonly SnapGuide[];
    }
  | {
      kind: "marquee";
      startX: number;
      startY: number;
      additive: boolean;
      /** The records of the current level (page body children, or the context's children). */
      candidates: string[];
      active: boolean;
      rect: BoundingBox;
      hits: string[];
    }
  | {
      kind: "resize";
      startX: number;
      startY: number;
      handle: HandlePosition;
      item: CatalogSelectionItem;
      startBox: BoundingBox;
      /** An authored absolute box (ADR-275): its start offset in its containing block (`left` ·
       * `top` — what the resize request moves) and the box's constraint inputs. */
      position?: { left: number; top: number };
      absolute?: MovingAbsolute;
      /** A ratio with one dependent axis: the drag writes only the driving axis. */
      lock: ResizeRatioLockInput | null;
      /**
       * A page body (its frame — 2026-11-13): the drag writes its width and its height axis
       * (`pageBodySizing`) at the active breakpoint.
       */
      pageBody: boolean;
      active: boolean;
      request: { width?: number; height?: number; left?: number; top?: number };
      /** The grid cell line each moving edge snapped to (scene coordinate) — a span on release. */
      cellLines?: { x?: number; y?: number };
    };

/**
 * A page body's resize as its sizing — the axes the drag changed (a corner dragged straight down
 * keeps its width; the request carries both): its width, and its Height when it authored one
 * (`catalogPageBodyHeightAuthored` — the frame is that tall), else its Min H (the body grows with
 * its content from it — the frame follows).
 */
function pageBodySizing(
  gesture: {
    startBox: BoundingBox;
    request: { width?: number; height?: number };
  },
  record: CatalogConsumerNode | undefined,
): { width?: number; height?: number; minHeight?: number } {
  const { width, height } = gesture.request;
  const heightKey =
    record && catalogPageBodyHeightAuthored(record) ? "height" : "minHeight";
  return {
    ...(width !== undefined &&
    Math.round(width) !== Math.round(gesture.startBox.width)
      ? { width }
      : {}),
    ...(height !== undefined &&
    Math.round(height) !== Math.round(gesture.startBox.height)
      ? { [heightKey]: height }
      : {}),
  };
}

/**
 * The resize ratio lock of a record (the old Canvas's `resolveResizeRatioLock`): a ratio with one
 * dependent axis (the other fixed or fill) — the drag drives the independent axis only, so the
 * ratio keeps the other.
 */
function ratioLockOf(record: CatalogConsumerNode): ResizeRatioLockInput | null {
  const { visual, sizing } = record;
  const style = {
    aspectRatio: visual.aspectRatio,
    width: sizing.width ?? visual.width,
    height: sizing.height ?? visual.height,
  };
  const dependent = getRatioDependentAxis(
    style,
    record.fillSizing as FillAxes | undefined,
  );
  if (!dependent) return null;
  const ratio = parseAspectRatio(style.aspectRatio);
  return ratio
    ? { driver: dependent === "height" ? "width" : "height", ratio }
    : null;
}

/** What the overlay draws for the gesture in progress. */
export interface CatalogGesturePreview {
  readonly ghost?: BoundingBox;
  /** The other dragged boxes (selected pages, absolutely placed nodes) at the same offset. */
  readonly ghosts?: readonly BoundingBox[];
  readonly line?: BoundingBox;
  /** A grid drop target's cells (outlined) and the empty cell an append fills. */
  readonly cells?: readonly BoundingBox[];
  readonly cell?: BoundingBox;
  /** A resize: the resized element's grid's cells (dashed, as while it is selected — Figma). */
  readonly gridGuides?: readonly BoundingBox[];
  /**
   * A reorder in its own row / column: the siblings reflow (`dragPresentation`) and the opened
   * slot shows the drop — no line, no container frame. Into another container the siblings stay
   * and the line and the container frame show it (Figma · pen.dev, measured 2026-10-15).
   */
  readonly reflow?: boolean;
  /** A resize: the box whose size label stays under the selection while the handle drags. */
  readonly sizeLabel?: BoundingBox;
  /** Records drawn at the pointer offset: their selection boxes stay off their old place. */
  readonly moving?: readonly string[];
  readonly container?: BoundingBox;
  /** Marquee: the rectangle and the boxes it would select. */
  readonly marquee?: BoundingBox;
  readonly highlights?: readonly BoundingBox[];
  /** Spacing bands of the dragged container, with the preview values. */
  readonly spacing?: {
    readonly bands: readonly SpacingBand[];
    readonly active: SpacingActiveTarget;
  };
  /** Alignment lines and equal spacing the dragged box snapped to (a flow drag: the centre line). */
  readonly snapGuides?: readonly SnapGuide[];
  /** An absolute drop: the distances to the nearest sibling or parent edge on each side. */
  readonly distances?: readonly MeasureGuide[];
}

/**
 * ADR-248 Phase 4e-3b: Canvas drag gestures over the open project — move (a flow element reorders
 * among its siblings or moves into another structural container; an absolutely placed one moves by
 * offset) and resize by the selection handles (fixed width/height at the current breakpoint). The
 * document does not change during the drag: the overlay draws the preview (a resize / spacing drag
 * also reflows its record on the Canvas, `host.reflow`) and one command commits on release (one
 * history step). Points are scene coordinates; `zoom` converts the threshold.
 */
export class CatalogCanvasGestures {
  private gesture: Gesture | undefined;

  constructor(private readonly host: CatalogGestureHost) {}

  get active(): boolean {
    return !!this.gesture?.active;
  }
  get pending(): boolean {
    return !!this.gesture;
  }

  /**
   * The single selected element's resize handle under the point. A selected page body resizes its
   * frame from the right · bottom edges only (its top-left is the page's place on the canvas —
   * the page drag moves it).
   */
  handleAt(x: number, y: number, zoom: number): HandleConfig | null {
    const element = this.resizable();
    if (!element) return null;
    const handle = hitTestHandle(
      { x, y },
      this.host.bounds(element.item.identity) ?? null,
      zoom,
    );
    return handle && this.handleAccepted(handle.position) ? handle : null;
  }
  /**
   * Whether the single selection resizes from this handle — the overlay draws the corners this
   * accepts: a page body only its right · bottom (its top-left is the page's place on the canvas).
   */
  handleAccepted(position: HandlePosition): boolean {
    const element = this.resizable();
    if (!element) return false;
    // ADR-318 Phase 6 (사용자 결정 3): a Resizable Panel takes its main axis edges only — the drag
    // writes its `defaultSize` (its Group sets the cross axis).
    const axis = this.resizablePanelAxis(element.item.identity);
    if (axis)
      return axis === "row"
        ? position === "middle-left" || position === "middle-right"
        : position === "top-center" || position === "bottom-center";
    return (
      !element.pageBody ||
      (!position.includes("left") && !position.includes("top"))
    );
  }
  /** A Resizable Panel's main axis (its derived `_panelAxis`); undefined for any other record. */
  private resizablePanelAxis(identity: string): "row" | "column" | undefined {
    if (this.typeOf(identity) !== RESIZABLE_PANEL_TYPE) return undefined;
    return catalogResizablePanelAxis(
      this.host.records.get(identity)?.derivedProps,
    );
  }
  /**
   * A Resizable Panel resize as its share (% of its Group's Panels' main size — the Handles left
   * out) and the grow that previews it (its siblings keep theirs: grow g over their sum O shows
   * g / (g + O) = the share).
   */
  private resizablePanelShareOf(
    gesture: Extract<Gesture, { kind: "resize" }>,
  ): { share: number; grow: number } | undefined {
    const identity = gesture.item.identity;
    const axis = this.resizablePanelAxis(identity);
    if (!axis) return undefined;
    const size =
      axis === "row" ? gesture.request.width : gesture.request.height;
    const record = this.host.records.get(identity);
    const group = record?.parentId
      ? this.host.records.get(record.parentId)
      : undefined;
    if (size === undefined || !group) return undefined;
    const main = (id: string) => {
      const box = this.host.bounds(id);
      return box ? (axis === "row" ? box.width : box.height) : 0;
    };
    const panels = group.children.filter(
      (id) => this.typeOf(id) === RESIZABLE_PANEL_TYPE,
    );
    const space = panels.reduce((sum, id) => sum + main(id), 0);
    if (space <= 0) return undefined;
    const share = Math.min(100, Math.max(0, (size / space) * 100));
    return {
      share: Math.round(share * 10) / 10,
      grow: catalogResizablePreviewGrow(
        share,
        panels
          .filter((id) => id !== identity)
          .map((id) => this.host.records.get(id)?.derivedProps),
      ),
    };
  }

  beginResize(x: number, y: number, zoom: number): boolean {
    const handle = this.handleAt(x, y, zoom);
    const element = this.resizable();
    if (!handle || !element) return false;
    const { item, pageBody } = element;
    const startBox = this.host.bounds(item.identity)!;
    const record = this.host.records.get(item.identity)!;
    const absolute =
      item.target.kind === "node" && !pageBody
        ? this.movingAbsolute(item.identity, item.target.id)
        : undefined;
    this.gesture = {
      kind: "resize",
      startX: x,
      startY: y,
      handle: handle.position,
      item,
      startBox,
      lock: pageBody ? null : ratioLockOf(record),
      pageBody,
      ...(absolute
        ? {
            absolute,
            position: {
              left: startBox.x - absolute.cb.x,
              top: startBox.y - absolute.cb.y,
            },
          }
        : {}),
      active: false,
      request: {},
    };
    return true;
  }

  /**
   * A press on a selected element: it drags the selection's document nodes past the threshold
   * (`copy`: Alt held — the release drops copies, the old Canvas's Alt drag duplicate).
   */
  beginMove(
    x: number,
    y: number,
    leader: string,
    options: { copy?: boolean } = {},
  ): boolean {
    // portal 표시를 잡아 흐름 안의 트리거를 재배치하지 않는다. 본체의 명시적
    // 선택/배치는 기존 하위 요소 편집 계약을 따른다. 혼합 선택도 잘못 이동하지 않는다.
    const selection = this.host.selection();
    if (
      selection.some((item) => this.surfaceOf(item.identity) !== item.identity)
    )
      return false;
    const records = this.host.records;
    const leaderRecord = records.get(leader);
    const startBox = this.host.bounds(leader);
    if (!leaderRecord || !startBox || leaderRecord.parentId === PAGE_GRID)
      return false;
    const owning = isNodeSource(leaderRecord.sourceId)
      ? undefined
      : this.owningSlot(leaderRecord);
    if (!owning && !isNodeSource(leaderRecord.sourceId)) return false;
    const picked = owning
      ? [{ identity: leader, id: [...owning.nodes.values()][owning.index]! }]
      : selection.flatMap((item) =>
          item.target.kind === "node" &&
          records.get(item.identity)?.parentId !== PAGE_GRID
            ? [{ identity: item.identity, id: item.target.id }]
            : [],
        );
    if (!picked.some((item) => item.identity === leader)) return false;
    // (They land — and take grid cells — in the order the page shows them.)
    const order = inDocumentOrder(
      owning?.reader ?? this.host.graph,
      picked.map(({ id }) => id),
    );
    const moving = [...picked].sort(
      (a, b) => order.indexOf(a.id) - order.indexOf(b.id),
    );
    const authored = catalogIsAuthoredPlaced(leaderRecord);
    // A stylesheet-placed sub-part (out of flow by its rule, not authored — ADR-275) does not move.
    if (!authored && catalogIsOutOfFlow(leaderRecord)) return false;
    if (owning && authored) return false;
    this.gesture = {
      kind: "move",
      ...(owning ? { owning } : {}),
      startX: x,
      startY: y,
      leader,
      ids: moving.map(({ id }) => id),
      records: moving.map(({ identity }) => identity),
      selected: picked.map(({ id }) => id),
      startBox,
      zoom: 1,
      ...(authored ? { absolute: true as const } : {}),
      absolutes: moving.flatMap((item) => {
        const absolute = this.movingAbsolute(item.identity, item.id);
        return absolute ? [absolute] : [];
      }),
      active: false,
      dx: 0,
      dy: 0,
      copy: !!options.copy,
    };
    return true;
  }

  /**
   * The slot of a selected library template child (an AssetCard's menu, a ProductCard's button) as the drop would
   * own it: its children become the instance's nodes and the drag moves the leader's — one step with the move.
   */
  private owningSlot(leader: CatalogConsumerNode): OwningSlot | undefined {
    const { graph, newId } = this.host;
    if (this.host.selection().length !== 1) return undefined;
    const parent = this.host.itemOfRecord(leader.parentId)?.target;
    const children = parent && slotTemplateChildren(graph, parent);
    if (!children) return undefined;
    const child = templateChildOf(
      this.host.itemOfRecord(leader.id)?.target,
      children,
    );
    if (child === undefined) return undefined;
    const at = parent as NodeParent;
    const plan = ownSlotChildren({ parent: at, newId })(graph);
    const reader = stageOver(graph);
    reader.apply(plan.ops);
    // (What the origin keeps — `catalogOriginKeepsChild` — is no child here.)
    const owned = childList(new CommandDraft(reader), at) ?? [];
    if (owned.length !== children.length) return undefined;
    return {
      plan,
      reader,
      parent: JSON.stringify(at),
      nodes: new Map(children.map((id, index) => [id, owned[index]!])),
      index: children.indexOf(child),
    };
  }

  /** A record's drawn box model (the host's, else the record's own). */
  private boxOf(record: CatalogConsumerNode) {
    const held = this.heldForMove()?.models;
    const known = held?.get(record);
    if (known) return known;
    const model = this.host.boxModel?.(record) ?? catalogBoxModel(record);
    held?.set(record, model);
    return model;
  }
  /**
   * The box models of a move drag, read once a record: each pointer move asks for the container's and
   * every inline child's several times, and one styles its record anew (`catalogDrawnBoxModel` —
   * ADR-246 count). A drag commits at its end, so they hold until a step or another root. The line
   * room of a container and the widths of what is dragged onto it are kept with them.
   */
  private heldForMove() {
    if (this.gesture?.kind !== "move") {
      this.heldBoxes = undefined;
      return undefined;
    }
    const { records } = this.host;
    const { revision } = this.host.graph;
    if (
      this.heldBoxes?.records !== records ||
      this.heldBoxes.revision !== revision
    )
      this.heldBoxes = {
        records,
        revision,
        models: new Map(),
        lines: new Map(),
      };
    return this.heldBoxes;
  }
  private heldBoxes?: {
    readonly records: unknown;
    readonly revision: number;
    readonly models: Map<
      CatalogConsumerNode,
      ReturnType<typeof catalogBoxModel>
    >;
    readonly lines: Map<
      CatalogConsumerNode,
      { readonly room: number | undefined; joining?: readonly number[] }
    >;
  };
  /**
   * The single selected box whose spacing handles show: a structural container, or any element that
   * lays children out in its box (a Button's glyph · label, a field trigger's value · chevron —
   * 2026-11-13, 사용자 「select 의 button 은 Layout 탭 값은 반영되지만 overlay 가 없다」; ADR-222's
   * first scope was the structural containers). Not a page body.
   */
  spacingOwner(): CatalogConsumerNode | undefined {
    const item = this.singleElement();
    const record = item && this.host.records.get(item.identity);
    if (!record) return undefined;
    // (No element of its own — MenuTrigger · TreeItemContent …: a write reaches no box.)
    if (catalogElementlessType(this.typeOf(record.id))) return undefined;
    if (this.structural(record)) return record;
    return record.children.some((id) => {
      const child = this.host.records.get(id);
      return !!child && catalogParticipatesInFlow(child);
    })
      ? record
      : undefined;
  }
  spacingBands(preview?: CatalogSpacingPreview): readonly SpacingBand[] {
    const owner = this.spacingOwner();
    return owner
      ? catalogSpacingBands(
          owner,
          this.host.records,
          (id) => this.host.bounds(id),
          preview,
          (record) => this.boxOf(record),
        )
      : [];
  }
  /** The spacing band under the point (`onHandle`: its handle, which starts a drag). */
  spacingAt(x: number, y: number, zoom: number) {
    const owner = this.spacingOwner();
    // ADR-318 Phase 6: a Resizable Panel's main axis edge is its size handle — its padding handle
    // on that edge (padding 0 sits on the edge) does not take the press.
    if (owner && this.resizablePanelAxis(owner.id) && this.handleAt(x, y, zoom))
      return null;
    return owner
      ? hitTestSpacingBands(
          { x, y },
          this.spacingBands(),
          zoom,
          this.host.hitBounds?.(owner.id) ?? null,
        )
      : null;
  }
  /** A press on a spacing handle of the selected container. */
  beginSpacing(
    x: number,
    y: number,
    zoom: number,
    modifiers: { alt?: boolean; shift?: boolean } = {},
  ): boolean {
    const hit = this.spacingAt(x, y, zoom);
    const item = this.singleElement();
    if (!hit?.onHandle || !item) return false;
    const bands = this.spacingBands();
    // The panel's padding link ON: any side edits all four (over the modifiers), as the old
    // spacing interaction did.
    const sides = hit.band.side
      ? this.host.paddingLinked?.()
        ? [...SPACING_SIDES]
        : [
            ...resolveSpacingSidesForModifiers(
              hit.band.side,
              !!modifiers.alt,
              !!modifiers.shift,
            ),
          ]
      : [];
    this.gesture = {
      kind: "spacing",
      startX: x,
      startY: y,
      item,
      band: hit.band,
      bandIds: hit.band.side
        ? bands
            .filter((band) => band.side && sides.includes(band.side))
            .map((band) => band.id)
        : bands.filter((band) => band.kind === "gap").map((band) => band.id),
      sides,
      start: hit.band.value,
      active: false,
      value: hit.band.value,
    };
    return true;
  }

  /** A press on a selected page body of a movable page: past the threshold the frame moves. */
  beginPageDrag(x: number, y: number, record: string): boolean {
    const page = this.host.movablePageOf?.(record);
    const startBox = this.host.bounds(record);
    if (!page || !startBox) return false;
    // The other selected page bodies move with it (the old Canvas's multi page drag).
    const followers = this.host.selection().flatMap((item) => {
      if (item.identity === record) return [];
      if (this.host.records.get(item.identity)?.parentId !== PAGE_GRID)
        return [];
      const other = this.host.movablePageOf?.(item.identity);
      const box = this.host.bounds(item.identity);
      return other && box && other !== page
        ? [{ page: other, startBox: box }]
        : [];
    });
    this.gesture = {
      kind: "page",
      startX: x,
      startY: y,
      page,
      startBox,
      followers,
      active: false,
      dx: 0,
      dy: 0,
    };
    return true;
  }

  /**
   * A press on the page background (a page body or off every page): past the threshold it draws a
   * marquee and selects the elements of the current level it intersects (shift adds to them).
   */
  beginMarquee(x: number, y: number, additive: boolean): void {
    const { records } = this.host;
    const context = this.host.editingContext();
    const candidates: string[] = [];
    for (const record of records.values()) {
      const parent = records.get(record.parentId);
      if (
        context
          ? parent?.sourceId === context || parent?.id === context
          : parent?.parentId === PAGE_GRID
      )
        candidates.push(record.id);
    }
    this.gesture = {
      kind: "marquee",
      startX: x,
      startY: y,
      additive,
      candidates,
      active: false,
      rect: { x, y, width: 0, height: 0 },
      hits: [],
    };
  }

  /** Follow the pointer; returns whether the preview changed. */
  update(
    x: number,
    y: number,
    zoom: number,
    options: {
      axisLock?: boolean;
      /** Snap to other boxes and manual guides (the host's setting; ⌘/Ctrl turns it off). */
      snap?: boolean;
      /** ⌘ held: skip the size rule (a container smaller than the dragged box takes it). */
      bypassSize?: boolean;
      /** Control held: a flow drag drops the nodes absolutely at the dropped position. */
      absolute?: boolean;
      /**
       * ⌘/Ctrl held: a spacing drag takes free 1px values (Shift 10) instead of the token steps
       * (ADR-298 D6 — ⌥ is the both-sides modifier here, so the snap-off key is the Canvas's ⌘).
       */
      free?: boolean;
    } = {},
  ): boolean {
    const gesture = this.gesture;
    if (!gesture) return false;
    let dx = x - gesture.startX;
    let dy = y - gesture.startY;
    if (!gesture.active && Math.hypot(dx, dy) * zoom < DRAG_START_PX)
      return false;
    gesture.active = true;
    if (gesture.kind === "spacing") {
      const delta = spacingDeltaFromPointer(gesture.band, dx, dy);
      const step = options.free
        ? undefined
        : nearestPropertyUnitStep(
            CANVAS_SPACING_STEPS(),
            Math.max(0, gesture.start + delta),
          );
      gesture.step = step?.preset
        ? { value: step.value, label: step.preset.label }
        : undefined;
      gesture.value = step
        ? step.px
        : Math.max(
            0,
            gesture.start + applySpacingStep(delta, !!options.axisLock),
          );
      this.showReflow(gesture);
      return true;
    }
    if (gesture.kind === "page") {
      if (options.axisLock) {
        if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
        else dx = 0;
      }
      gesture.dx = dx;
      gesture.dy = dy;
      this.snap(gesture, zoom, !!options.snap);
      return true;
    }
    if (gesture.kind === "marquee") {
      const rect = {
        x: Math.min(x, gesture.startX),
        y: Math.min(y, gesture.startY),
        width: Math.abs(dx),
        height: Math.abs(dy),
      };
      gesture.rect = rect;
      gesture.hits = gesture.candidates.filter((id) => {
        const box = this.host.bounds(id);
        return !!box && boxesIntersect(rect, box);
      });
      return true;
    }
    if (gesture.kind === "resize") {
      const request = resolveResizeRequest({
        handle: gesture.handle,
        startBounds: gesture.startBox,
        dx,
        dy,
        lock: gesture.lock,
        position: gesture.position ?? null,
      });
      gesture.cellLines = undefined;
      gesture.request =
        gesture.lock || gesture.pageBody || options.snap === false
          ? request
          : this.snapResizeToCells(gesture, request, zoom);
      this.showReflow(gesture);
      return true;
    }
    if (options.axisLock) {
      if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    gesture.dx = dx;
    gesture.dy = dy;
    gesture.zoom = zoom;
    // An absolutely placed element snaps (a flow drag reorders; the old Canvas never snapped it).
    if (gesture.absolute) this.snap(gesture, zoom, !!options.snap);
    gesture.bypassSize = !!options.bypassSize;
    gesture.placeAbsolute =
      !gesture.absolute && !gesture.copy && !!options.absolute;
    gesture.drop = gesture.absolute
      ? this.absoluteReparent(x, y, gesture)
      : this.dropTarget(x, y, gesture);
    if (gesture.placeAbsolute && gesture.drop)
      gesture.drop = { ...gesture.drop, keepsAbsolute: true };
    return true;
  }

  /**
   * Snap the dragged box (the old Canvas's `resolveSnappedPosition`, stateless: it lets go once
   * the pointer leaves the threshold). A page snaps to the other page frames and the guides of
   * the other pages; an absolute element to its parent's box, its siblings and every guide.
   */
  private snap(
    gesture: Extract<Gesture, { kind: "move" | "page" }>,
    zoom: number,
    enabled: boolean,
  ): void {
    gesture.snapGuides = undefined;
    if (!enabled) return;
    const context = (gesture.snap ??= this.snapContext(gesture));
    if (
      !context.candidates.length &&
      !context.lines.x.length &&
      !context.lines.y.length
    )
      return;
    const box = gesture.startBox;
    const snapped = resolveSnappedPosition(
      { x: box.x + gesture.dx, y: box.y + gesture.dy },
      { width: box.width, height: box.height },
      context.candidates,
      SNAP_THRESHOLD_SCREEN_PX / Math.max(zoom, 0.001),
      context.lines,
    );
    gesture.dx = snapped.position.x - box.x;
    gesture.dy = snapped.position.y - box.y;
    gesture.snapGuides = snapped.guides;
  }
  /**
   * A grid child's handle resize snaps its moving edges to the grid's cell lines (Figma — the
   * cells are snap targets; 2026-10-16 사용자 보고 「세로 2칸은 snap 이 안 된다」 — a resize had no
   * snap at all, a column edge only met a sibling's edge by chance). The line an edge snapped to
   * is kept: the release takes the cells up to it (`cellSpanCommand`).
   */
  private snapResizeToCells(
    gesture: Extract<Gesture, { kind: "resize" }>,
    request: Extract<Gesture, { kind: "resize" }>["request"],
    zoom: number,
  ): Extract<Gesture, { kind: "resize" }>["request"] {
    const records = this.host.records;
    const record = records.get(gesture.item.identity);
    const parent = record && records.get(record.parentId);
    if (!record || !parent || catalogIsOutOfFlow(record)) return request;
    const cells = this.gridLayoutOf(parent, 0, false)?.cells;
    if (!cells?.length) return request;
    const xs = cells.flatMap((cell) => [cell.x, cell.x + cell.width]);
    const ys = cells.flatMap((cell) => [cell.y, cell.y + cell.height]);
    const threshold = SNAP_THRESHOLD_SCREEN_PX / Math.max(zoom, 0.001);
    const near = (value: number, lines: readonly number[]) => {
      let best: number | undefined;
      for (const line of lines)
        if (
          Math.abs(line - value) <= threshold &&
          (best === undefined ||
            Math.abs(line - value) < Math.abs(best - value))
        )
          best = line;
      return best;
    };
    const box = gesture.startBox;
    const { handle } = gesture;
    const out = { ...request };
    const lines: { x?: number; y?: number } = {};
    if (out.width !== undefined) {
      if (handle.includes("right")) {
        const line = near(box.x + out.width, xs);
        if (line !== undefined && line > box.x) {
          out.width = line - box.x;
          lines.x = line;
        }
      } else if (handle.includes("left")) {
        const right = box.x + box.width;
        const line = near(right - out.width, xs);
        if (line !== undefined && line < right) {
          out.width = right - line;
          lines.x = line;
        }
      }
    }
    if (out.height !== undefined) {
      if (handle.includes("bottom")) {
        const line = near(box.y + out.height, ys);
        if (line !== undefined && line > box.y) {
          out.height = line - box.y;
          lines.y = line;
        }
      } else if (handle.includes("top")) {
        const bottom = box.y + box.height;
        const line = near(bottom - out.height, ys);
        if (line !== undefined && line < bottom) {
          out.height = bottom - line;
          lines.y = line;
        }
      }
    }
    if (lines.x !== undefined || lines.y !== undefined)
      gesture.cellLines = lines;
    return out;
  }

  /**
   * A grid child's handle released on a cell line (Figma — 사용자 결정 2026-10-16 「Figma 방식으로
   * 진행해」): it takes the cells from its start up to that line (`span`), pinned where it is, and
   * fills them on that axis (Fill container — the cells' size at every breakpoint, not a fixed px).
   * An axis whose edge did not snap keeps the dragged size.
   */
  private cellSpanCommand(
    gesture: Extract<Gesture, { kind: "resize" }>,
  ): CatalogCommand | undefined {
    const snapped = gesture.cellLines;
    const own = this.host.ownFields;
    if (!snapped || !own || gesture.position) return undefined;
    const records = this.host.records;
    const record = records.get(gesture.item.identity);
    const parent = record && records.get(record.parentId);
    const layout = parent && this.gridLayoutOf(parent, 0, false);
    if (!record || !parent || !layout) return undefined;
    const at = this.flowEntries(parent, new Set()).findIndex(
      ({ id }) => id === record.id,
    );
    const area = layout.areas[at];
    if (!area) return undefined;
    const { cells, columns } = layout;
    const near = (a: number, b: number) => Math.abs(a - b) < 0.5;
    const { handle } = gesture;
    // The tracks the node takes on an axis: the snapped edge moves its start or its end.
    const span = (
      axis: "x" | "y",
      start: number,
      count: number,
      tracks: number,
      cellAt: (track: number) => BoundingBox | undefined,
    ) => {
      const line = snapped[axis];
      if (line === undefined) return undefined;
      const end = start + count - 1;
      const size = axis === "x" ? "width" : "height";
      const moved = handle.includes(axis === "x" ? "left" : "top");
      for (let track = 0; track < tracks; track++) {
        const cell = cellAt(track);
        if (!cell) continue;
        if (!moved && track >= start && near(cell[axis] + cell[size], line))
          return { start, span: track - start + 1 };
        if (moved && track <= end && near(cell[axis], line))
          return { start: track, span: end - track + 1 };
      }
      return undefined;
    };
    const column = span(
      "x",
      area.column,
      area.columnSpan,
      columns,
      (c) => cells[area.row * columns + c],
    );
    const rows = Math.ceil(cells.length / columns);
    const row = span(
      "y",
      area.row,
      area.rowSpan,
      rows,
      (r) => cells[r * columns + area.column],
    );
    if (!column && !row) return undefined;
    const breakpoint = this.host.breakpoint();
    const target = gesture.item.target;
    const lines = this.gridLines(record.id);
    const clear: WriteValue<string> =
      breakpoint === "desktop"
        ? { kind: "remove" }
        : { kind: "set", value: "auto" };
    const end = (
      count: number,
      had: unknown,
    ): WriteValue<string> | undefined =>
      count > 1
        ? { kind: "set", value: `span ${count}` }
        : hasGridLine(had)
          ? clear
          : undefined;
    const layoutWrites: Partial<Record<LayoutField, WriteValue<string>>> = {
      gridColumnStart: {
        kind: "set",
        value: String((column?.start ?? area.column) + 1),
      },
      gridRowStart: {
        kind: "set",
        value: String((row?.start ?? area.row) + 1),
      },
    };
    const columnEnd = column && end(column.span, lines.columnEnd);
    const rowEnd = row && end(row.span, lines.rowEnd);
    if (columnEnd) layoutWrites.gridColumnEnd = columnEnd;
    if (rowEnd) layoutWrites.gridRowEnd = rowEnd;
    const commands: CatalogCommand[] = [];
    for (const [axis, filled] of [
      ["width", column],
      ["height", row],
    ] as const) {
      if (filled)
        commands.push(
          catalogSizingCommand({
            targets: [target],
            own,
            breakpoint,
            edit: { axis, mode: "fill" },
          }),
        );
    }
    const { width, height } = gesture.request;
    const fixed = {
      ...(!column && width !== undefined
        ? { width: { kind: "set" as const, value: width } }
        : {}),
      ...(!row && height !== undefined
        ? { height: { kind: "set" as const, value: height } }
        : {}),
    };
    commands.push(
      setFields({
        targets: [target],
        breakpoint,
        layout: layoutWrites,
        ...(Object.keys(fixed).length ? { sizing: fixed } : {}),
      }),
    );
    return (reader) => {
      // Each write plans on the ones before it (a breakpoint fill is a whole-layer put).
      const stage = stageOver(reader);
      const ops = commands.flatMap((command) => {
        const plan = command(stage);
        stage.apply(plan.ops);
        return plan.ops;
      });
      return { label: "Resize", ops };
    };
  }

  private snapContext(
    gesture: Extract<Gesture, { kind: "move" | "page" }>,
  ): SnapContext {
    const candidates: SnapCandidateRect[] = [];
    if (gesture.kind === "page") {
      for (const [id, rect] of this.host.pageFrames?.() ?? [])
        if (id !== gesture.page) candidates.push({ id, ...rect });
      return {
        candidates,
        lines: this.host.guideLines?.(new Set([gesture.page])) ?? {
          x: [],
          y: [],
        },
      };
    }
    const parentId = this.host.records.get(gesture.leader)?.parentId;
    const parent = parentId ? this.host.records.get(parentId) : undefined;
    const moving = new Set(gesture.records);
    const parentBox = parentId ? this.host.bounds(parentId) : undefined;
    if (parentId && parentBox) candidates.push({ id: parentId, ...parentBox });
    for (const id of parent?.children ?? []) {
      if (moving.has(id)) continue;
      const box = this.host.bounds(id);
      if (box) candidates.push({ id, ...box });
    }
    return {
      candidates,
      lines: this.host.guideLines?.() ?? { x: [], y: [] },
    };
  }

  preview(): CatalogGesturePreview | undefined {
    const gesture = this.gesture;
    if (!gesture?.active) return undefined;
    if (gesture.kind === "spacing")
      return {
        spacing: {
          bands: this.spacingBands(
            gesture.band.side
              ? {
                  padding: Object.fromEntries(
                    gesture.sides.map((side) => [side, gesture.value]),
                  ),
                }
              : { gap: gesture.value },
          ),
          active: {
            bandId: gesture.band.id,
            bandIds: gesture.bandIds,
            mode: "drag",
            ...(gesture.step?.label ? { label: gesture.step.label } : {}),
          },
        },
      };
    if (gesture.kind === "page")
      return {
        ghost: {
          ...gesture.startBox,
          x: gesture.startBox.x + gesture.dx,
          y: gesture.startBox.y + gesture.dy,
        },
        ghosts: gesture.followers.map(({ startBox }) => ({
          ...startBox,
          x: startBox.x + gesture.dx,
          y: startBox.y + gesture.dy,
        })),
        snapGuides: gesture.snapGuides,
      };
    if (gesture.kind === "marquee")
      return {
        marquee: gesture.rect,
        highlights: gesture.hits
          .map((id) => this.host.bounds(id))
          .filter((box): box is BoundingBox => !!box),
      };
    if (gesture.kind === "resize") {
      const box = gesture.startBox;
      const { width = box.width, height = box.height } = gesture.request;
      const x =
        gesture.absolute && gesture.handle.includes("left")
          ? box.x + box.width - width
          : box.x;
      const y =
        gesture.absolute && gesture.handle.includes("top")
          ? box.y + box.height - height
          : box.y;
      const parentId = this.host.records.get(gesture.item.identity)?.parentId;
      const gridGuides = parentId ? this.gridCellsOfRecord(parentId) : [];
      // Live reflow owns the box: flow placement, ratio and size constraints may differ from
      // the requested rectangle. The selection and resize preview must use the same scene box.
      const liveBox = this.host.reflow
        ? this.host.bounds(gesture.item.identity)
        : undefined;
      const resized = liveBox ?? { x, y, width, height };
      return {
        ghost: resized,
        sizeLabel: resized,
        ...(gridGuides.length ? { gridGuides } : {}),
      };
    }
    const ghost = {
      ...gesture.startBox,
      x: gesture.startBox.x + gesture.dx,
      y: gesture.startBox.y + gesture.dy,
    };
    // The other absolutely placed nodes move by the same offset (not into a flow container).
    const ghosts =
      gesture.absolute && (!gesture.drop || gesture.drop.keepsAbsolute)
        ? gesture.absolutes
            .filter((item) => item.record !== gesture.leader)
            .map((item) => this.host.bounds(item.record))
            .filter((box): box is BoundingBox => !!box)
            .map((box) => ({
              ...box,
              x: box.x + gesture.dx,
              y: box.y + gesture.dy,
            }))
        : [];
    const moving = gesture.copy ? {} : { moving: gesture.records };
    const guides = this.dragGuides(gesture, ghost);
    if (!gesture.drop) return { ghost, ghosts, ...guides, ...moving };
    return {
      ghost,
      ghosts,
      ...guides,
      ...moving,
      ...(gesture.drop.keepsAbsolute
        ? {}
        : gesture.drop.cell
          ? { cell: gesture.drop.cell }
          : { line: gesture.drop.line }),
      ...(gesture.drop.cells && !gesture.drop.keepsAbsolute
        ? { cells: gesture.drop.cells }
        : {}),
      ...(this.reflows(gesture)
        ? { reflow: true }
        : { container: this.host.bounds(gesture.drop.container) }),
    };
  }

  /**
   * The guides of a move (2026-10-15 사용자 결정 — no key: Alt starts a copy). An absolute drop
   * measures each side to the nearest sibling or the container's edge (with the snap lines); a flow
   * drop shows the container's centre line when the dragged box's centre meets it (no snap).
   */
  private dragGuides(
    gesture: Extract<Gesture, { kind: "move" }>,
    ghost: BoundingBox,
  ): Pick<CatalogGesturePreview, "snapGuides" | "distances"> {
    const drop = gesture.drop;
    const container =
      drop?.container ?? this.host.records.get(gesture.leader)?.parentId;
    const box = container ? this.host.bounds(container) : undefined;
    if (!container || !box) return {};
    if (drop ? drop.keepsAbsolute : gesture.absolute) {
      const moving = new Set(gesture.records);
      const siblings = (this.host.records.get(container)?.children ?? [])
        .filter((id) => !moving.has(id))
        .map((id) => this.host.bounds(id))
        .filter((sibling): sibling is BoundingBox => !!sibling);
      return {
        snapGuides: gesture.snapGuides,
        distances: resolveDragDistanceGuides(ghost, box, siblings),
      };
    }
    if (!drop) return {};
    return {
      snapGuides: resolveCentreGuides(
        ghost,
        box,
        SNAP_THRESHOLD_SCREEN_PX / Math.max(gesture.zoom, 0.001),
      ),
    };
  }

  /**
   * The drag as the Canvas draws it (Figma · Pen.dev): the dragged records at the pointer offset
   * (none for a copy — the originals stay) and the siblings' target offsets of a flow drop — the
   * source closes up behind the dragged, the target opens its slot. A grid keeps its line.
   */
  dragPresentation(): CatalogDragPresentation | undefined {
    const gesture = this.gesture;
    if (gesture?.kind !== "move" || !gesture.active) return undefined;
    const siblings = new Map<string, { dx: number; dy: number }>();
    if (!gesture.copy && !gesture.absolute)
      this.reflowSiblings(gesture, siblings);
    const drop = gesture.drop;
    return {
      records: gesture.copy ? [] : [...gesture.records],
      dx: gesture.dx,
      dy: gesture.dy,
      siblings,
      outside:
        !!drop &&
        drop.container !== this.host.records.get(gesture.leader)?.parentId,
    };
  }

  /** A reorder within the dragged nodes' own row / column flow (its siblings open the slot). */
  private reflows(gesture: Extract<Gesture, { kind: "move" }>): boolean {
    const drop = gesture.drop;
    return (
      !!drop &&
      !gesture.copy &&
      !gesture.absolute &&
      !drop.keepsAbsolute &&
      drop.axis !== "grid" &&
      // (Its list shows no neighbour to open the slot: the line tells the place.)
      !drop.hidden &&
      drop.container === this.host.records.get(gesture.leader)?.parentId
    );
  }

  private reflowSiblings(
    gesture: Extract<Gesture, { kind: "move" }>,
    out: Map<string, { dx: number; dy: number }>,
  ): void {
    const records = this.host.records;
    const drop = gesture.drop;
    if (!drop) return;
    const dragged = new Set(gesture.records);
    const source = records.get(records.get(gesture.leader)?.parentId ?? "");
    const target = records.get(drop.container);
    const sameFlow = source?.id === drop.container && !drop.keepsAbsolute;
    // The source closes up behind the dragged (it leaves that flow).
    if (source && !sameFlow && this.flowKind(source) !== "grid")
      this.layoutFlow(source, dragged, undefined, out);
    // A reorder opens the slot in its own flow; another container keeps its siblings (the line).
    if (target && this.reflows(gesture))
      this.layoutFlow(target, dragged, drop.slot, out);
  }

  /**
   * Lay a row / column flow out again along its axis (the measured gap between its first boxes):
   * the dragged out, and — with `slot` — a hole of the dragged boxes' size at that slot. Each
   * child's offset from where it is drawn goes into `out`.
   */
  private layoutFlow(
    container: CatalogConsumerNode,
    dragged: ReadonlySet<string>,
    slot: number | undefined,
    out: Map<string, { dx: number; dy: number }>,
  ): void {
    const kind = this.flowKind(container);
    if (kind === "grid") return;
    const row = kind === "row";
    const start = (box: BoundingBox) => (row ? box.x : box.y);
    const size = (box: BoundingBox) => (row ? box.width : box.height);
    const all = this.flowEntries(container, new Set());
    if (!all.length) return;
    const gap = this.flowGap(
      container,
      kind,
      all.map(({ box }) => box),
    );
    const moving = all.filter(({ id }) => dragged.has(id));
    const rest = all.filter(({ id }) => !dragged.has(id));
    const hole =
      slot === undefined
        ? 0
        : (moving.length
            ? moving.reduce((sum, { box }) => sum + size(box), 0) +
              gap * (moving.length - 1)
            : dragged.size
              ? [...dragged].reduce(
                  (sum, id) => sum + size(this.host.bounds(id) ?? EMPTY_BOX),
                  0,
                ) +
                gap * (dragged.size - 1)
              : 0) + gap;
    let cursor = start(all[0]!.box);
    rest.forEach(({ id, box }, index) => {
      if (index === slot) cursor += hole;
      const delta = cursor - start(box);
      if (delta) out.set(id, row ? { dx: delta, dy: 0 } : { dx: 0, dy: delta });
      cursor += size(box) + gap;
    });
  }

  /**
   * Release: commit the gesture as one command (nothing when it never started or would not move);
   * a marquee selects its hits instead (no command). Returns whether a command ran.
   */
  finish(): boolean {
    const gesture = this.gesture;
    this.gesture = undefined;
    this.endReflow();
    if (gesture?.kind === "spacing") this.host.spacingLive?.(null);
    // A spacing handle pressed and released without a drag opens the inline number input.
    this.spacingClick =
      gesture?.kind === "spacing" && !gesture.active ? gesture : undefined;
    if (!gesture?.active) return false;
    if (gesture.kind === "marquee") {
      if (gesture.additive)
        this.host.selectRecords(
          gesture.hits.filter(
            (id) => !this.host.selection().some((item) => item.identity === id),
          ),
          { additive: true },
        );
      else this.host.selectRecords(gesture.hits);
      return false;
    }
    const asked = this.commandOf(gesture);
    const owning = gesture.kind === "move" ? gesture.owning : undefined;
    const planned: CatalogCommand | undefined =
      asked && owning
        ? (reader) =>
            composeOver(reader, asked(owning.reader).label, [
              () => owning.plan,
              asked,
            ])
        : asked;
    const command =
      planned && gesture.kind === "move" && !gesture.copy
        ? selectingInOrder(planned, gesture.selected)
        : planned;
    if (!command) {
      // Refused everywhere, or the accepting ancestor is where it already is: nothing moves.
      const violation =
        gesture.kind === "move"
          ? (gesture.drop?.relocated ?? gesture.refusal)
          : undefined;
      if (violation) this.host.notifyNesting?.({ kind: "rejected", violation });
      return false;
    }
    const valueEdit = gesture.kind === "spacing" || gesture.kind === "resize";
    this.host.execute(
      (valueEdit &&
        this.host.withoutRestoredWrites?.(command, [gesture.item])) ||
        command,
    );
    const relocated = gesture.kind === "move" ? gesture.drop : undefined;
    if (relocated?.relocated)
      this.host.notifyNesting?.({
        kind: "relocated",
        violation: relocated.relocated,
        target: this.typeOf(relocated.container) ?? "",
      });
    return true;
  }
  cancel(): void {
    if (this.gesture?.kind === "spacing") this.host.spacingLive?.(null);
    this.gesture = undefined;
    this.spacingClick = undefined;
    this.endReflow();
  }

  /** The record a drag shows its values on (`host.reflow`). */
  private reflowed: string | undefined;
  /**
   * The old Canvas's resize / spacing presentation: the record takes the drag's values while it
   * moves, so its siblings and children reflow live; the document changes only on release.
   */
  private showReflow(
    gesture: Extract<Gesture, { kind: "spacing" | "resize" }>,
  ): void {
    if (!this.host.reflow) return;
    this.reflowed = gesture.item.identity;
    this.releaseMeasure ??= this.host.holdMeasure?.();
    if (gesture.kind === "spacing") {
      this.host.reflow(this.reflowed, {
        visual: gesture.band.side
          ? Object.fromEntries(
              gesture.sides.map((side) => [PADDING_KEY[side], gesture.value]),
            )
          : { gap: gesture.value },
      });
      this.host.spacingLive?.(spacingLiveOf(gesture));
      return;
    }
    const { width, height } = gesture.request;
    if (gesture.pageBody) {
      this.host.reflow(this.reflowed, {
        sizing: pageBodySizing(
          gesture,
          this.host.records.get(gesture.item.identity),
        ),
      });
      return;
    }
    // ADR-318 Phase 6: a Resizable Panel previews its share as its grow (`resizablePanelShareOf`).
    const panel = this.resizablePanelShareOf(gesture);
    if (panel) {
      this.host.reflow(this.reflowed, {
        layout: { flexGrow: String(panel.grow) },
      });
      return;
    }
    // A ColorWheel previews its diameter square (the release writes `size` — `commandOf`).
    const wheel = this.colorWheelSizeOf(gesture);
    const position = this.resizePositionWrites(gesture);
    this.host.reflow(this.reflowed, {
      sizing:
        wheel !== undefined
          ? { width: wheel, height: wheel }
          : {
              ...(width !== undefined ? { width } : {}),
              ...(height !== undefined ? { height } : {}),
            },
      ...(position
        ? {
            layout: Object.fromEntries(
              Object.entries(position).flatMap(([key, write]) =>
                write?.kind === "set" ? [[key, write.value]] : [],
              ),
            ),
          }
        : {}),
    });
  }
  /** The release of the drag's paragraph hold (`host.holdMeasure`). */
  private releaseMeasure: (() => void) | undefined;
  private endReflow(): void {
    const record = this.reflowed;
    this.reflowed = undefined;
    const release = this.releaseMeasure;
    this.releaseMeasure = undefined;
    try {
      if (record) this.host.reflow?.(record);
    } finally {
      release?.();
    }
  }

  private spacingClick: CatalogSpacingClick | undefined;
  /** The spacing handle the last release clicked (once: taking it clears it). */
  takeSpacingClick(): CatalogSpacingClick | undefined {
    const click = this.spacingClick;
    this.spacingClick = undefined;
    return click;
  }
  /**
   * The inline input's value as one step — the same command a drag to that value commits
   * (every moving side gets it); nothing when it is unchanged or not a length.
   */
  spacingValueCommand(
    click: CatalogSpacingClick,
    value: number,
  ): CatalogCommand | undefined {
    if (!Number.isFinite(value) || value < 0) return undefined;
    return this.commandOf({ ...click, active: true, value });
  }

  /** A structural container (drop target, spacing owner): body, frame, Group, Section, Card… */
  private structural(record: CatalogConsumerNode): boolean {
    try {
      return STRUCTURAL.has(
        definitionTypeName(
          this.host.graph,
          record.definitionId as DefinitionId,
        ).toLowerCase(),
      );
    } catch {
      return false;
    }
  }

  /**
   * A container that is no layout box of its own but takes the dragged item: its parent now, or a
   * list of its kind (`catalogHoldsItem` — a Tag over another TagGroup).
   */
  private takesBack(record: CatalogConsumerNode, leaderId: string): boolean {
    const leader = this.host.records.get(leaderId);
    if (!leader) return false;
    if (record.id === leader.parentId) return true;
    const item = this.typeOf(leaderId);
    const holder = this.typeOf(record.id);
    return !!item && !!holder && catalogHoldsItem(holder, item);
  }

  /**
   * The slot of a list item still under the pointer's own start box: its place. (Two columns of
   * Cards: the nearest other card is the one below — a move of a few px sent the first one last.)
   */
  private heldSlot(
    gesture: Extract<Gesture, { kind: "move" }>,
    x: number,
    y: number,
    drawn: readonly FlowEntry[],
    excluded: ReadonlySet<string>,
  ): number | undefined {
    const box = gesture.copy
      ? undefined
      : drawn.find(({ id }) => id === gesture.leader)?.box;
    if (
      !box ||
      x < box.x ||
      x > box.x + box.width ||
      y < box.y ||
      y > box.y + box.height
    )
      return undefined;
    const at = drawn.findIndex(({ id }) => id === gesture.leader);
    return drawn.slice(0, at).filter(({ id }) => !excluded.has(id)).length;
  }

  /**
   * The leader's own list where it shows no other item: a Carousel, one slide at a time. There is no
   * neighbour to drop beside, so the list's length stands for its order (`hiddenPlace`).
   */
  private hiddenList(leaderId: string): CatalogConsumerNode | undefined {
    const { records } = this.host;
    const list = records.get(records.get(leaderId)?.parentId ?? "");
    if (!list || !this.host.hitBounds || !this.takesBack(list, leaderId))
      return undefined;
    // (Only a list shown a page at a time: any other may be cut to one item by its height, and its
    //  items keep their own rule there.)
    if (this.typeOf(list.id) !== "CarouselTrack") return undefined;
    if (this.flowKind(list) === "grid") return undefined;
    const others = this.flowEntries(list, new Set([leaderId]));
    const seen = others.some(({ id }) => {
      const box = this.host.hitBounds!(id);
      return !!box && box.width >= 1 && box.height >= 1;
    });
    return others.length && !seen ? list : undefined;
  }

  /**
   * Whether that list keeps the item at the pointer: past its ends too (the item is as long as the
   * list), unless another list of its kind is there.
   */
  private keepsHidden(
    list: CatalogConsumerNode,
    picked: CatalogConsumerNode | undefined,
    leaderId: string,
    x: number,
    y: number,
  ): boolean {
    const box = this.host.bounds(list.id);
    if (!box) return false;
    const beside =
      this.flowKind(list) === "row"
        ? y >= box.y && y <= box.y + box.height
        : x >= box.x && x <= box.x + box.width;
    if (!beside) return false;
    for (let over = picked; over; over = this.host.records.get(over.parentId))
      if (!this.structural(over) && this.takesBack(over, leaderId))
        // (Its own Carousel around it — over the buttons beside the track — keeps it too.)
        return over === list || over.id === list.parentId;
    return true;
  }

  /**
   * An item's place in such a list: the list's length is divided among its items, and each part the
   * item is dragged moves it one place. `line`: where that place is along the list.
   */
  private hiddenPlace(
    gesture: Extract<Gesture, { kind: "move" }>,
    list: CatalogConsumerNode,
    drawn: readonly FlowEntry[],
    entries: readonly FlowEntry[],
  ): { slot: number; line: BoundingBox } | undefined {
    const frame = this.host.bounds(list.id);
    if (!frame) return undefined;
    const { x, y, width, height } = this.contentBox(list, frame);
    const row = this.flowKind(list, drawn) === "row";
    const part = (row ? width : height) / drawn.length;
    if (!(part > 0)) return undefined;
    const moved = Math.round((row ? gesture.dx : gesture.dy) / part);
    const kept = new Set(entries.map(({ id }) => id));
    const at = drawn.findIndex(({ id }) => id === gesture.leader);
    const before = drawn.slice(0, at).filter(({ id }) => kept.has(id)).length;
    // (A copy's original stays: past it is one place on.)
    const from = before + (kept.has(gesture.leader) && moved >= 0 ? 1 : 0);
    const slot = Math.min(entries.length, Math.max(0, from + moved));
    // (In front of the item it goes before, as the list stands now; the last place after the last.)
    const next = entries[slot] ?? entries.at(-1);
    const index = drawn.findIndex(({ id }) => id === next?.id);
    const line =
      (moved || kept.has(gesture.leader)
        ? index + (slot < entries.length ? 0 : 1)
        : at) * part;
    return {
      slot,
      line: row
        ? { x: x + line, y, width: 0, height }
        : { x, y: y + line, width, height: 0 },
    };
  }

  /**
   * Another item of the leader's list (a Card over the next Card of its CardView): the drop orders
   * the two in the list, it does not put one in the other.
   */
  private siblingItem(record: CatalogConsumerNode, leaderId: string): boolean {
    const leader = this.host.records.get(leaderId);
    const type = this.typeOf(record.id);
    const holder = this.typeOf(record.parentId);
    return (
      !!leader &&
      !!type &&
      !!holder &&
      type === this.typeOf(leaderId) &&
      catalogHoldsItem(holder, type)
    );
  }

  /** The record a selected identity edits (an open overlay owner's shown body — `selectionTarget`). */
  private surfaceOf(identity: string): string {
    return this.host.selectionTarget?.(identity) ?? identity;
  }

  private singleElement(): CatalogSelectionItem | undefined {
    const element = this.resizable();
    return element && !element.pageBody ? element.item : undefined;
  }
  /** The single selection's surface item, and whether it is a page body (`pageBody`). */
  private resizable():
    { item: CatalogSelectionItem; pageBody: boolean } | undefined {
    const selection = this.host.selection();
    if (selection.length !== 1) return undefined;
    const identity = this.surfaceOf(selection[0].identity);
    const item =
      identity === selection[0].identity
        ? selection[0]
        : this.host.itemOfRecord(identity);
    const record = this.host.records.get(identity);
    // (ADR-318 Phase 6 — a Resizable Handle is chosen, never resized.)
    if (this.typeOf(identity) === RESIZABLE_HANDLE_TYPE) return undefined;
    return record && item
      ? { item, pageBody: record.parentId === PAGE_GRID }
      : undefined;
  }

  private commandOf(
    gesture: Exclude<Gesture, { kind: "marquee" }>,
  ): CatalogCommand | undefined {
    const breakpoint = this.host.breakpoint();
    if (gesture.kind === "page")
      return gesture.dx || gesture.dy
        ? this.host.pageDropCommand?.(
            gesture.page,
            {
              x: gesture.startBox.x + gesture.dx,
              y: gesture.startBox.y + gesture.dy,
            },
            gesture.followers.map(({ page, startBox }) => ({
              page,
              topLeft: {
                x: startBox.x + gesture.dx,
                y: startBox.y + gesture.dy,
              },
            })),
          )
        : undefined;
    if (gesture.kind === "spacing") {
      // A token step commits the token (ADR-298 D6 — the node keeps the reference). Back at the
      //   start value is no edit (a literal start stays the literal).
      if (gesture.value === gesture.start) return undefined;
      const token = gesture.step
        ? panelTokenUse(gesture.step.value)
        : undefined;
      const value = token ?? gesture.value;
      // (A one-line flex's Gap field writes its main-axis longhand, which beats `visual.gap` in the
      //  layout — a handle's `visual.gap` drops the longhand the author wrote in the same step, as the
      //  panel's token Gap does (style-ssot §2). 2026-11-13 전수 감사.)
      const authoredLayout = (this.host.records.get(gesture.item.identity)
        ?.authoredLayout ?? {}) as Record<string, unknown>;
      const longhands = gesture.band.side
        ? []
        : (["rowGap", "columnGap"] as const).filter(
            (key) => authoredLayout[key] !== undefined,
          );
      return setFields({
        targets: [gesture.item.target],
        breakpoint,
        ...(longhands.length
          ? {
              layout: Object.fromEntries(
                longhands.map((key) => [key, { kind: "remove" as const }]),
              ),
            }
          : {}),
        visual: gesture.band.side
          ? Object.fromEntries(
              gesture.sides.map((side) => [
                PADDING_KEY[side],
                { kind: "set", value },
              ]),
            )
          : { gap: { kind: "set", value } },
        label: gesture.band.side ? "Padding" : "Gap",
      });
    }
    if (gesture.kind === "resize") {
      const { width, height, left, top } = gesture.request;
      if (width === undefined && height === undefined) return undefined;
      if (gesture.pageBody)
        return this.pageBodyResizeCommand(gesture, breakpoint);
      // ADR-318 Phase 6 (사용자 결정 3): a Resizable Panel's drag writes its `defaultSize` (%).
      const panel = this.resizablePanelShareOf(gesture);
      if (panel)
        return setFields({
          targets: [gesture.item.target],
          breakpoint,
          props: { defaultSize: { kind: "set", value: panel.share } },
          label: "Resize",
        });
      // ADR-258 후속: a ColorWheel is its S2 `size` square (S2 sizes the wheel from it over any
      // style) — a handle drag edits the diameter, so the track and thumb follow the box.
      const wheel = this.colorWheelSizeOf(gesture);
      const cells =
        wheel === undefined ? this.cellSpanCommand(gesture) : undefined;
      if (cells) return cells;
      // ADR-275: a stretched axis (Left+Right) has no size of its own — its insets take the resize.
      const constraint = gesture.absolute
        ? catalogReadPositionConstraint(gesture.absolute.layout)
        : undefined;
      // ADR-257: a table Cell's width is its Column's (the transaction refuses a Cell width — F3).
      const cellWidth = this.typeOf(gesture.item.identity) === "Cell";
      const sizing = {
        ...(width !== undefined && constraint?.x !== "both" && !cellWidth
          ? { width: { kind: "set" as const, value: width } }
          : {}),
        ...(height !== undefined && constraint?.y !== "both"
          ? { height: { kind: "set" as const, value: height } }
          : {}),
      };
      const size =
        wheel !== undefined
          ? setFields({
              targets: [gesture.item.target],
              props: { size: { kind: "set", value: wheel } },
              label: "Resize",
            })
          : Object.keys(sizing).length
            ? setFields({
                targets: [gesture.item.target],
                breakpoint,
                sizing,
                label: "Resize",
              })
            : undefined;
      // An authored absolute box keeps its constraint at the resized box (a right-pinned box's
      // right inset follows its right handle; the opposite edge of a left/top handle stays).
      const position =
        left !== undefined || top !== undefined || constraint
          ? this.resizePositionWrites(gesture)
          : undefined;
      const place = position
        ? setFields({
            targets: [gesture.item.target],
            breakpoint,
            layout: position,
          })
        : undefined;
      if (!place) return size;
      return (reader) => ({
        label: "Resize",
        ops: [...(size?.(reader).ops ?? []), ...place(reader).ops],
      });
    }
    if (gesture.absolute) return this.absoluteMoveCommand(gesture);
    if (gesture.placeAbsolute) return this.placeAbsoluteCommand(gesture);
    const drop = gesture.drop;
    if (!drop) return undefined;
    if (gesture.copy)
      return this.copyCommand(gesture.ids, gesture.records, drop);
    if (drop.stays) return undefined;
    const leader = this.host.records.get(gesture.leader)!;
    const lines = this.gridLineCommands(
      gesture.ids,
      gesture.records,
      drop,
      gesture.owning,
    );
    const commands: CatalogCommand[] = [];
    if (
      gesture.ids.length !== 1 ||
      leader.parentId !== drop.container ||
      this.siblingIndex(drop.container, gesture.records) !== drop.at
    )
      commands.push(
        moveNodes({
          ids: gesture.ids,
          parent: drop.parent,
          index: drop.index,
          newId: this.host.newId,
        }),
      );
    if (!commands.length && !lines.length) return undefined;
    if (!lines.length) return commands[0];
    return (reader) => composeOver(reader, "Move", [...commands, ...lines]);
  }

  /** A page body's resize: its width and height axis (`pageBodySizing`), one step. */
  private pageBodyResizeCommand(
    gesture: Extract<Gesture, { kind: "resize" }>,
    breakpoint: BreakpointName,
  ): CatalogCommand | undefined {
    const sizing = Object.entries(
      pageBodySizing(gesture, this.host.records.get(gesture.item.identity)),
    );
    if (!sizing.length) return undefined;
    return setFields({
      targets: [gesture.item.target],
      breakpoint,
      sizing: Object.fromEntries(
        sizing.map(([key, value]) => [key, { kind: "set" as const, value }]),
      ),
      label: "Resize",
    });
  }

  /**
   * Alt drop: copies at the drop, selected; into an empty grid cell the copies are pinned there
   * (their ids come from the paste).
   */
  private copyCommand(
    ids: readonly NodeId[],
    records: readonly string[],
    drop: CatalogDropTarget,
  ): CatalogCommand {
    const newId = this.host.newId;
    const place = drop.gridCell && drop.cell;
    return (reader) => {
      const paste = pasteNodes({
        clipboard: copyNodes(reader, ids),
        parent: drop.parent,
        index: drop.index,
        newId,
        label: "Duplicate",
      });
      if (!place) return paste(reader);
      const stage = stageOver(reader);
      const plan = paste(stage);
      stage.apply(plan.ops);
      const copies = plan.selectAfter ?? [];
      // The copies take the originals' spans.
      const lines = this.gridLineCommands(copies, records, drop);
      const ops = [...plan.ops];
      for (const command of lines) {
        const next = command(stage);
        stage.apply(next.ops);
        ops.push(...next.ops);
      }
      return { ...plan, ops };
    };
  }

  /**
   * Control drag of flow nodes (Figma Ignore auto layout · Framer ⌃ drag): the nodes go to the front
   * of the drop container (the end of its children, as the Position toggle) and keep where they
   * were dropped as their placement (from its padding box); a fill axis becomes its drawn px. One
   * step.
   */
  private placeAbsoluteCommand(
    gesture: Extract<Gesture, { kind: "move" }>,
  ): CatalogCommand | undefined {
    const { records, graph, newId } = this.host;
    const drop = gesture.drop;
    const container = drop && records.get(drop.container);
    const frame = drop && this.host.bounds(drop.container);
    if (!drop || !container || !frame) return undefined;
    const border = this.boxOf(container).borderWidth;
    const inset = typeof border === "number" ? border : 0;
    const commands: CatalogCommand[] = [];
    const trailing = container.children.slice(-gesture.records.length);
    if (!gesture.records.every((record, index) => trailing[index] === record))
      commands.push(
        moveNodes({ ids: gesture.ids, parent: drop.parent, newId }),
      );
    gesture.records.forEach((record, index) => {
      const box = this.host.bounds(record);
      const id = gesture.ids[index];
      if (!box || !id) return;
      const layout = records.get(record)?.layout ?? {};
      commands.push(
        setFields({
          targets: [{ kind: "node", id }],
          breakpoint: this.host.breakpoint(),
          layout: {
            position: { kind: "set", value: "absolute" },
            ...this.positionWrites(
              layout,
              { ...box, x: box.x + gesture.dx, y: box.y + gesture.dy },
              {
                x: frame.x + inset,
                y: frame.y + inset,
                width: frame.width - 2 * inset,
                height: frame.height - 2 * inset,
              },
            ),
          },
        }),
      );
      const entry = (gesture.owning?.reader ?? graph).getEntry(id);
      const fill = entry?.kind === "node" ? entry.fillSizing : undefined;
      for (const axis of ["width", "height"] as const) {
        if (!fill?.[axis]) continue;
        commands.push(
          setFillSizing({
            targets: [{ kind: "node", id }],
            axis,
            value: undefined,
          }),
          setFields({
            targets: [{ kind: "node", id }],
            sizing: { [axis]: { kind: "set", value: Math.round(box[axis]) } },
          }),
        );
      }
    });
    return (reader) => composeOver(reader, "Absolute position", commands);
  }

  /**
   * An absolute leader's drop (the old Canvas's manual position drop): over a structural container
   * other than its parent the selection reparents — into a flow container it joins the flow (its
   * placement goes), into a page body (another page's too) it stays absolute at the front. Over its
   * own parent (or nowhere) it only moves by the offset.
   */
  private absoluteReparent(
    x: number,
    y: number,
    gesture: Extract<Gesture, { kind: "move" }>,
  ): CatalogDropTarget | undefined {
    const drop = this.dropTarget(x, y, gesture);
    const leader = this.host.records.get(gesture.leader);
    if (!drop || !leader || drop.container === leader.parentId) {
      gesture.refusal = undefined;
      return undefined;
    }
    if (this.host.records.get(drop.container)?.parentId !== PAGE_GRID)
      return drop;
    return { ...drop, index: 0, keepsAbsolute: true };
  }

  /**
   * The release of an absolute leader's drag: the nodes leaving for another container move there
   * (one step), and every absolutely placed node gets its placement — the offset in place, the
   * position in the new page body, none in a flow container. Alt: copies instead.
   */
  private absoluteMoveCommand(
    gesture: Extract<Gesture, { kind: "move" }>,
  ): CatalogCommand | undefined {
    const { records, newId } = this.host;
    const drop = gesture.drop;
    if (!drop && !gesture.dx && !gesture.dy) return undefined;
    if (gesture.copy) {
      if (drop) return this.copyCommand(gesture.ids, gesture.records, drop);
      return this.absoluteCopy(gesture.absolutes, gesture.dx, gesture.dy);
    }
    const commands: CatalogCommand[] = [];
    const leaving = new Set(
      drop
        ? gesture.records.filter(
            (record) => records.get(record)?.parentId !== drop.container,
          )
        : [],
    );
    if (drop && leaving.size) {
      const moved = gesture.records.flatMap((record, index) =>
        leaving.has(record) ? [index] : [],
      );
      commands.push(
        moveNodes({
          ids: moved.map((index) => gesture.ids[index]!),
          parent: drop.parent,
          index: drop.index,
          newId,
        }),
      );
      if (drop.gridCell)
        commands.push(
          ...this.gridLineCommands(
            moved.map((index) => gesture.ids[index]!),
            moved.map((index) => gesture.records[index]!),
            drop,
          ),
        );
    }
    // ADR-275: each authored absolute box keeps its constraint at the moved box — in its own
    // containing block, or the new page body's; into a flow container its position goes.
    const container = drop ? this.containingBlockOf(drop.container) : undefined;
    const breakpoint = this.host.breakpoint();
    for (const item of gesture.absolutes) {
      const target = { kind: "node" as const, id: item.id };
      const leaves = leaving.has(item.record);
      if (leaves && !(drop?.keepsAbsolute && container)) {
        commands.push(
          ...catalogClearPositionCommands(
            readOwnFields(this.host.graph, target),
            target,
          ),
        );
        continue;
      }
      const moved = {
        ...item.box,
        x: item.box.x + gesture.dx,
        y: item.box.y + gesture.dy,
      };
      commands.push(
        setFields({
          targets: [target],
          breakpoint,
          layout: this.positionWrites(
            item.layout,
            moved,
            !leaves || !container
              ? item.cb
              : item.layout.position === "fixed"
                ? (this.viewportOf(drop!.container) ?? item.cb)
                : container,
          ),
        }),
      );
    }
    const graph = this.host.graph as CatalogGraph;
    return () => composeCommands(graph, "Move", commands);
  }

  /**
   * Alt drag of absolutely placed nodes: a copy right after each in the same parent, at the
   * dragged offset (the originals stay).
   */
  private absoluteCopy(
    items: readonly MovingAbsolute[],
    dx: number,
    dy: number,
  ): CatalogCommand | undefined {
    const { records, newId } = this.host;
    const commands: CatalogCommand[] = [];
    for (const item of items) {
      const record = records.get(item.record);
      const parentRecord = record ? records.get(record.parentId) : undefined;
      const target =
        parentRecord && this.host.itemOfRecord(parentRecord.id)?.target;
      const parent = target && catalogInsertParent(this.host.graph, target);
      if (!record || !parentRecord || !parent) continue;
      // The copy's insets move by the drag (its constraint kept — `shiftAbsoluteLayout`).
      const placement = {
        offset: { x: Math.round(dx), y: Math.round(dy) },
      };
      commands.push((reader) => {
        // (Read now: the copies before it moved it on.)
        const place = catalogListPlace(reader, item.id);
        return pasteNodes({
          clipboard: copyNodes(reader, [item.id]),
          ...(place
            ? { parent: place.parent, index: place.index + 1 }
            : { parent }),
          newId,
          placement,
          label: "Duplicate",
        })(reader);
      });
    }
    if (!commands.length) return undefined;
    const graph = this.host.graph as CatalogGraph;
    return () => composeCommands(graph, "Duplicate", commands);
  }

  /** A container's padding box (scene) — the containing block of its absolute children. */
  private containingBlockOf(containerId: string): BoundingBox | undefined {
    const container = this.host.records.get(containerId);
    const box = this.host.bounds(containerId);
    if (!container || !box) return undefined;
    const border = this.boxOf(container).borderWidth;
    const inset = typeof border === "number" ? border : 0;
    return {
      x: box.x + inset,
      y: box.y + inset,
      width: box.width - 2 * inset,
      height: box.height - 2 * inset,
    };
  }

  /**
   * A fixed box's viewport (scene): its page root's origin, the breakpoint's screen size
   * (ADR-275 Phase 7).
   */
  private viewportOf(identity: string): BoundingBox | undefined {
    let page = this.host.records.get(identity);
    while (page && page.parentId !== PAGE_GRID)
      page = this.host.records.get(page.parentId);
    const box = page && this.host.bounds(page.id);
    const size = this.host.viewport?.();
    return box && size ? { x: box.x, y: box.y, ...size } : undefined;
  }

  /** An authored absolute · fixed node's move inputs (ADR-275); undefined for any other record. */
  private movingAbsolute(
    identity: string,
    id: NodeId,
  ): MovingAbsolute | undefined {
    const record = this.host.records.get(identity);
    const box = this.host.bounds(identity);
    const cb =
      record &&
      (catalogIsAuthoredFixed(record)
        ? this.viewportOf(identity)
        : this.containingBlockOf(record.parentId));
    if (!record || !box || !cb || !catalogIsAuthoredPlaced(record))
      return undefined;
    return { record: identity, id, box, cb, layout: record.layout };
  }

  /** The inset writes that put a box (scene) at its place in `cb` under its constraint. */
  private positionWrites(
    layout: Readonly<Record<string, string>>,
    box: BoundingBox,
    cb: BoundingBox,
  ) {
    return catalogPositionLayoutWrites({
      layout,
      constraint: catalogReadPositionConstraint(layout),
      box: {
        x: box.x - cb.x,
        y: box.y - cb.y,
        width: box.width,
        height: box.height,
      },
      cb,
      breakpoint: this.host.breakpoint(),
    });
  }

  /** A resize's inset writes for an authored absolute box at its resized box. */
  private resizePositionWrites(gesture: Extract<Gesture, { kind: "resize" }>) {
    const absolute = gesture.absolute;
    const start = gesture.position;
    if (!absolute || !start) return undefined;
    const { width, height, left, top } = gesture.request;
    return this.positionWrites(
      absolute.layout,
      {
        x: absolute.cb.x + (left ?? start.left),
        y: absolute.cb.y + (top ?? start.top),
        width: width ?? gesture.startBox.width,
        height: height ?? gesture.startBox.height,
      },
      absolute.cb,
    );
  }

  /** A ColorWheel resize's diameter (its S2 `size`); undefined for any other record. */
  private colorWheelSizeOf(
    gesture: Extract<Gesture, { kind: "resize" }>,
  ): number | undefined {
    if (this.typeOf(gesture.item.identity) !== "ColorWheel") return undefined;
    return catalogColorWheelSizeOfBox(
      gesture.request.width,
      gesture.request.height,
    );
  }

  /** A record's definition type name (the nesting rules' vocabulary). */
  private typeOf(id: string): string | undefined {
    const record = this.host.records.get(id);
    if (!record) return undefined;
    try {
      return definitionTypeName(
        this.host.graph,
        record.definitionId as DefinitionId,
      );
    } catch {
      return undefined;
    }
  }

  /** Why the nesting rules refuse the dragged leader inside `container` (for the notice). */
  private nestingViolation(
    container: string,
    leader: string,
  ): NestingViolation | undefined {
    const childType = this.typeOf(leader);
    if (!childType) return undefined;
    const ancestorTypes: string[] = [];
    for (
      let record = this.host.records.get(container);
      record && record.id !== PAGE_GRID;
      record = this.host.records.get(record.parentId)
    ) {
      const type = this.typeOf(record.id);
      if (type) ancestorTypes.push(type);
    }
    return (
      resolveNestingViolation({
        parentType: ancestorTypes[0] ?? null,
        childType,
        ancestorTypes,
      }) ?? undefined
    );
  }

  /** The leader's index among its parent's children without the dragged records. */
  private siblingIndex(container: string, dragged: readonly string[]): number {
    const children = this.host.records.get(container)?.children ?? [];
    const rest = children.filter(
      (id) => !dragged.includes(id) || id === dragged[0],
    );
    return rest.indexOf(dragged[0]);
  }

  /**
   * The container under the point (the dragged records are transparent: over its own box the drop
   * stays in its parent) that accepts the dragged nodes, and the insertion index along the
   * container's flow axis: a structural container, the leader's own parent (whatever it is — a
   * Checkbox moved a little stays in its group), or another list that holds such items.
   */
  private dropTarget(
    x: number,
    y: number,
    gesture: Extract<Gesture, { kind: "move" }>,
  ): CatalogDropTarget | undefined {
    const { records, graph } = this.host;
    const dragged = new Set(gesture.records);
    // A copy leaves the originals in place: they count for the insertion index and line.
    const excluded = gesture.copy ? new Set<string>() : dragged;
    const within = (id: string) => {
      for (
        let record = records.get(id);
        record;
        record = records.get(record.parentId)
      )
        if (dragged.has(record.id)) return true;
      return false;
    };
    gesture.refusal = undefined;
    let refused: NestingViolation | undefined;
    const hiddenList = this.hiddenList(gesture.leader);
    const picked = records.get(this.host.pick(x, y) ?? "");
    for (
      let record =
        hiddenList && this.keepsHidden(hiddenList, picked, gesture.leader, x, y)
          ? hiddenList
          : picked;
      record;
      record = records.get(record.parentId)
    ) {
      if (within(record.id)) continue;
      // ADR-261: the record's edit target — an instance's slot position fills that instance, a
      // template position without a slot takes nothing (the origin and the layout stay as they are).
      const target = this.host.itemOfRecord(record.id)?.target;
      const parent = target && catalogInsertParent(graph, target);
      if (!parent) continue;
      const list = !this.structural(record);
      if (
        list
          ? !this.takesBack(record, gesture.leader)
          : this.siblingItem(record, gesture.leader)
      )
        continue;
      // Figma: an object larger than a container (either side) does not enter it — ⌘ bypasses.
      // Its own parent always takes it back (a reorder).
      if (
        !gesture.bypassSize &&
        record.id !== records.get(gesture.leader)?.parentId
      ) {
        const frame = this.host.bounds(record.id);
        if (
          frame &&
          (gesture.startBox.width > frame.width ||
            gesture.startBox.height > frame.height)
        )
          continue;
      }
      // Past a refused container the nodes go to the end of the accepting ancestor (the old
      // Canvas's nearest droppable ancestor).
      // The synchronous command probe below does not commit: all three consumers see this same flow.
      const drawn = this.flowEntries(record, new Set());
      const entries = drawn.filter(({ id }) => !excluded.has(id));
      // (A list's items follow its order — none is put in a grid cell of its own: a GridList ·
      //  SelectBoxGroup laid out as a grid too.)
      const grid =
        refused || list
          ? undefined
          : this.gridTarget(record, excluded, x, y, gesture);
      const hidden =
        record === hiddenList
          ? this.hiddenPlace(gesture, record, drawn, entries)
          : undefined;
      const slot = refused
        ? entries.length
        : (hidden?.slot ??
          grid?.slot ??
          (list ? this.heldSlot(gesture, x, y, drawn, excluded) : undefined) ??
          this.flowSlot(record, excluded, x, y, entries));
      const at = this.drawnIndex(record, excluded, slot, entries);
      // The place in the document's list there, read from the neighbour the drop is beside.
      const { owning } = gesture;
      const among = catalogPlaceAmong(
        graph,
        parent,
        record.children.filter((id) => !excluded.has(id)),
        (id) => this.host.itemOfRecord(id)?.target,
        at,
        gesture.copy ? [] : gesture.ids,
      );
      // (Within the slot the drop owns, the place counts the dragged child still in the template's list.)
      const place =
        owning &&
        !gesture.copy &&
        among.index !== undefined &&
        among.index > owning.index &&
        JSON.stringify(among.parent) === owning.parent
          ? { ...among, index: among.index - 1 }
          : among;
      try {
        // The command's own checks (nesting, not into itself) decide whether the drop is allowed.
        moveNodes({
          ids: gesture.ids,
          ...place,
          newId: this.host.newId,
        })(owning?.reader ?? graph);
      } catch (error) {
        if ((error as { code?: unknown })?.code !== "NESTING_NOT_ALLOWED")
          return undefined;
        // (A list that does not take them is passed as before: no refusal to tell of.)
        if (list) continue;
        refused ??=
          this.nestingViolation(record.id, gesture.leader) ??
          ({
            layer: "rac-composition",
            parentType: this.typeOf(record.id) ?? "",
            childType: this.typeOf(gesture.leader) ?? "",
            reason: "",
          } as NestingViolation);
        continue;
      }
      return {
        container: record.id,
        ...place,
        at,
        slot,
        axis: this.flowKind(record, entries),
        line:
          hidden?.line ??
          this.insertionLine(record, slot, gesture.startBox, y, entries, drawn),
        ...(hidden ? { hidden: true as const } : {}),
        ...(grid?.cells ? { cells: grid.cells } : {}),
        ...(grid?.cell ? { cell: grid.cell, gridCell: grid.gridCell } : {}),
        ...(grid?.displace ? { displace: true as const } : {}),
        ...(grid?.stays ? { stays: true as const } : {}),
        ...(refused ? { relocated: refused } : {}),
      };
    }
    gesture.refusal = refused;
    return undefined;
  }

  /**
   * The flow axis of a container: a grid (wrapped rows, and the lines a block's inline-level children
   * sit on — a page body's Buttons) is two-dimensional — Figma's grid drop between the cells nearest
   * the cursor.
   */
  private flowKind(
    container: CatalogConsumerNode,
    entries: readonly FlowEntry[] = this.flowEntries(container, new Set()),
  ): "row" | "column" | "grid" {
    const { display, flexDirection, flexWrap } = container.layout;
    if (this.inlineLines(container, entries)) return "grid";
    if (display === "grid" || display === "inline-grid")
      // (A list laid out as a grid of one column — a GridList — is ordered down the column:
      //  read with the dragged item, which leaves one other of two side by side.)
      return !this.structural(container) &&
        stacked(this.flowEntries(container, new Set()))
        ? "column"
        : "grid";
    const flex = display === "flex" || display === "inline-flex";
    const row = flex && !String(flexDirection ?? "row").startsWith("column");
    if (row && String(flexWrap ?? "nowrap").startsWith("wrap")) return "grid";
    // (A list turned by its `orientation` prop — a vertical Carousel's track — has its direction in
    //  its layout, not in its record: read from its items as drawn.)
    if (row && !this.structural(container)) {
      const items = this.flowEntries(container, new Set());
      if (items.length > 1 && stacked(items)) return "column";
    }
    return row ? "row" : "column";
  }

  /** The width of the lines a flow container's inline-level children sit on; none in another. */
  private lineRoom(container: CatalogConsumerNode): number | undefined {
    const held = this.heldForMove()?.lines;
    const known = held?.get(container);
    if (known) return known.room;
    const frame = flowInnerDisplay(this.boxOf(container).display)
      ? this.host.bounds(container.id)
      : undefined;
    const room = frame && this.contentBox(container, frame).width;
    held?.set(container, { room });
    return room;
  }

  /** The widths of the dragged records that can join a line of the container. */
  private joiningWidths(
    container: CatalogConsumerNode,
    moving: readonly string[],
    room: number,
  ): readonly number[] {
    const line = this.heldForMove()?.lines.get(container);
    if (line?.joining) return line.joining;
    const joining = moving.flatMap((id) => {
      const box = this.host.bounds(id);
      return box && this.onLine(id, box, room) ? [box.width] : [];
    });
    if (line) line.joining = joining;
    return joining;
  }

  /** Whether a record sits on such a line beside others — a block or a full-width Button has its own. */
  private onLine(id: string, box: BoundingBox, room: number): boolean {
    const record = this.host.records.get(id);
    return (
      !!record &&
      box.width < room &&
      catalogInlineLevelDisplay(this.boxOf(record).display)
    );
  }

  /** Whether two children of a flow container — or a child and what is dragged — can share a line. */
  private inlineLines(
    container: CatalogConsumerNode,
    entries: readonly FlowEntry[],
  ): boolean {
    const room = this.lineRoom(container);
    if (room === undefined) return false;
    const moving = this.gesture?.kind === "move" ? this.gesture.records : [];
    const joining = this.joiningWidths(container, moving, room);
    return entries.some(({ id, box, block }, index) => {
      if (block) return false;
      const before = entries[index - 1];
      return (
        (!!before && !before.block && before.box.width + box.width <= room) ||
        (!moving.includes(id) &&
          joining.some((width) => width + box.width <= room))
      );
    });
  }

  /** 레이아웃에 참여하는 자식만 포함한다. 숨긴 part의 0 크기 상자는 flow 슬롯이 아니다. */
  private flowEntries(
    container: CatalogConsumerNode,
    dragged: ReadonlySet<string>,
  ): FlowEntry[] {
    const records = this.host.records;
    const room = this.lineRoom(container);
    return container.children.flatMap((id) => {
      const child = records.get(id);
      if (dragged.has(id) || !child || !catalogParticipatesInFlow(child))
        return [];
      const box = this.host.bounds(id);
      if (!box) return [];
      return [
        {
          id,
          box,
          ...(room !== undefined && !this.onLine(id, box, room)
            ? { block: true as const }
            : {}),
        },
      ];
    });
  }

  /** The slot among the flow children the point drops into. */
  private flowSlot(
    container: CatalogConsumerNode,
    dragged: ReadonlySet<string>,
    x: number,
    y: number,
    entries: readonly FlowEntry[] = this.flowEntries(container, dragged),
  ): number {
    const kind = this.flowKind(container, entries);
    if (kind !== "grid") {
      let slot = 0;
      for (const { box } of entries)
        if (
          kind === "row"
            ? box.x + box.width / 2 < x
            : box.y + box.height / 2 < y
        )
          slot++;
      return slot;
    }
    // A wrapped row: between the boxes nearest the cursor, in their order. (On a line of a flow box
    // the nearest of that line: a block right above it is not beside the cursor.)
    let nearest = -1;
    let best = Infinity;
    const inLine = ({ box, block }: FlowEntry) =>
      !block && y >= box.y && y <= box.y + box.height;
    const onLine =
      flowInnerDisplay(this.boxOf(container).display) && entries.some(inLine);
    entries.forEach((entry, index) => {
      if (onLine && !inLine(entry)) return;
      const { box, block } = entry;
      // (A block takes the line whatever its width.)
      const dx = block ? 0 : Math.max(box.x - x, 0, x - (box.x + box.width));
      const dy = Math.max(box.y - y, 0, y - (box.y + box.height));
      const distance = Math.hypot(dx, dy);
      if (distance < best) {
        best = distance;
        nearest = index;
      }
    });
    if (nearest < 0) return 0;
    const { box, block } = entries[nearest]!;
    const sameRow = !block && y >= box.y && y <= box.y + box.height;
    const after = sameRow
      ? x > box.x + box.width / 2
      : y > box.y + box.height / 2;
    return nearest + (after ? 1 : 0);
  }

  /** A flow slot as the index among the container's drawn children (the dragged out). */
  private drawnIndex(
    container: CatalogConsumerNode,
    dragged: ReadonlySet<string>,
    slot: number,
    entries: readonly FlowEntry[] = this.flowEntries(container, dragged),
  ): number {
    const rest = container.children.filter((id) => !dragged.has(id));
    if (slot < entries.length) return rest.indexOf(entries[slot]!.id);
    const last = entries.at(-1);
    return last ? rest.indexOf(last.id) + 1 : rest.length;
  }

  /**
   * The insertion line of a slot: halfway across the gap between the flow neighbours (the old
   * Canvas's gap-centred line), at the edge when there is one neighbour; vertical in a grid row.
   */
  private insertionLine(
    container: CatalogConsumerNode,
    slot: number,
    draggedBox: BoundingBox,
    pointerY: number,
    entries: readonly FlowEntry[],
    drawn: readonly FlowEntry[],
  ): BoundingBox {
    const kind = this.flowKind(container, entries);
    const boxes = entries.map(({ box }) => box);
    // The gap is read with the dragged in place (as `layoutFlow`): the hole one leaves is no gap.
    const placed = drawn.map(({ box }) => box);
    const frame = this.host.bounds(container.id)!;
    const content = this.contentBox(container, frame);
    // Above or below a block of a flow box, off the line beside it: as in a column.
    const beside = (entry: FlowEntry | undefined) =>
      !!entry &&
      !entry.block &&
      pointerY >= entry.box.y &&
      pointerY <= entry.box.y + entry.box.height;
    const stacked =
      kind === "grid" &&
      (entries[slot - 1]?.block || entries[slot]?.block) &&
      !beside(entries[slot - 1]) &&
      !beside(entries[slot]);
    const vertical = kind !== "column" && !stacked;
    if (kind !== "grid" || stacked || !boxes.length) {
      // Figma (measured 2026-10-15, padding 40 · gap 30): the line starts at the content start
      // (inside the padding) and is as long as the dragged box; along the flow it sits half a gap
      // before the first child, in the middle of a gap, half a gap after the last — at the content
      // start in an empty container.
      const gap = boxes.length
        ? this.flowGap(container, stacked ? "column" : kind, placed)
        : 0;
      const start = (box: BoundingBox) => (vertical ? box.x : box.y);
      const end = (box: BoundingBox) =>
        vertical ? box.x + box.width : box.y + box.height;
      const prev = boxes[slot - 1];
      const next = boxes[slot];
      const at = !boxes.length
        ? start(content)
        : prev && next
          ? (end(prev) + start(next)) / 2
          : next
            ? start(next) - gap / 2
            : end(prev!) + gap / 2;
      return vertical
        ? {
            x: at,
            y: content.y,
            width: 0,
            height: Math.min(draggedBox.height, content.height),
          }
        : {
            x: content.x,
            y: at,
            width: Math.min(draggedBox.width, content.width),
            height: 0,
          };
    }
    // A grid (Figma): a vertical line as tall as the cell — mid-gap between two cells of a row,
    // mid-padding at a row's start or end; the pointer's row decides an index at a row break.
    const prev = boxes[slot - 1];
    const next = boxes[slot];
    const inRow = (box: BoundingBox | undefined) =>
      !!box && pointerY >= box.y && pointerY <= box.y + box.height;
    const sameRow = (a: BoundingBox, b: BoundingBox) =>
      a.y < b.y + b.height && b.y < a.y + a.height;
    const right = frame.x + frame.width;
    if (prev && next && sameRow(prev, next))
      return {
        x: (prev.x + prev.width + next.x) / 2,
        y: next.y,
        width: 0,
        height: next.height,
      };
    if (prev && (!next || inRow(prev) || !inRow(next))) {
      const gap = this.flowGap(container, "row", placed);
      const end = prev.x + prev.width;
      // Another column to its right: mid-gap; the last column: mid-padding.
      const x =
        end + gap < content.x + content.width
          ? end + gap / 2
          : (end + right) / 2;
      return { x, y: prev.y, width: 0, height: prev.height };
    }
    return {
      x: (frame.x + next!.x) / 2,
      y: next!.y,
      width: 0,
      height: next!.height,
    };
  }

  /**
   * A grid drop target (`display: grid`, not a wrapped row — Figma): every cell, and the empty cell
   * nearest the dragged box (its cells free, the dragged items' own counting as free). An empty one
   * takes the nodes there (pinned, in reading order among the children; the dragged item's own
   * start cell stays); an item's cell under the pointer drops before or after that item by which
   * side of its own centre the pointer is (the object, as Figma — not the cell).
   */
  private gridTarget(
    container: CatalogConsumerNode,
    dragged: ReadonlySet<string>,
    x: number,
    y: number,
    gesture: Extract<Gesture, { kind: "move" }>,
  ):
    | {
        slot: number;
        cells: readonly BoundingBox[];
        cell?: BoundingBox;
        gridCell?: { row: number; column: number };
        stays?: true;
        displace?: true;
      }
    | undefined {
    const layout = this.gridLayoutOf(container, gesture.startBox.height);
    if (!layout?.cells.length) return undefined;
    const { cells, occupant, columns } = layout;
    const all = this.flowEntries(container, new Set());
    // The leader takes the cells its size covers: an empty cell is offered only where all are free.
    const spanAt = (cell: number) =>
      this.itemSpan(
        gesture.leader,
        container,
        layout,
        cell % columns,
        Math.floor(cell / columns),
        gesture.startBox,
      );
    // A cell past the drawn rows is not free: a node taller than the rows left would hang below
    // the grid in a 0-high implicit row (2026-10-16 사용자 보고 「배치는 되지만 1칸 이상 그려지지
    // 않음」 — a 2-row node dropped on the last row).
    const free = (cell: number) => {
      const at = occupant[cell];
      return at !== undefined && (at < 0 || dragged.has(all[at]!.id));
    };
    const fits = (cell: number) => {
      const row = Math.floor(cell / columns);
      const column = cell % columns;
      const { columnSpan, rowSpan } = spanAt(cell);
      if (column + columnSpan > columns) return false;
      for (let r = row; r < row + rowSpan; r++)
        for (let c = column; c < column + columnSpan; c++)
          if (!free(r * columns + c)) return false;
      return true;
    };
    // The cells a drop at `cell` takes (those drawn — an implicit row past the last is the first
    // cell's height).
    const footprint = (cell: number): BoundingBox => {
      const row = Math.floor(cell / columns);
      const column = cell % columns;
      const { columnSpan, rowSpan } = spanAt(cell);
      const first = cells[cell]!;
      const last =
        cells[(row + rowSpan - 1) * columns + column + columnSpan - 1] ??
        cells[row * columns + column + columnSpan - 1] ??
        first;
      const bottom =
        last.y +
        last.height +
        (cells[(row + rowSpan - 1) * columns]
          ? 0
          : (rowSpan - 1) * first.height);
      return {
        x: first.x,
        y: first.y,
        width: last.x + last.width - first.x,
        height: Math.max(first.height, bottom - first.y),
      };
    };
    // Where the pointer would be over a drop at `cell` (2026-10-16 사용자 보고 「col span, row span
    // 이 1 × 1 이상일 때 일부 가이드 배경을 잘 못 찾는다」): the grab point's offset in the dragged
    // box, kept half a cell inside the cells it takes — the cells follow the dragged box (the
    // object, as Figma); one cell: its centre, the cell under the pointer.
    const grab = {
      x: gesture.startX - gesture.startBox.x,
      y: gesture.startY - gesture.startBox.y,
    };
    const held = (cell: number) => {
      const area = footprint(cell);
      const first = cells[cell]!;
      const within = (offset: number, size: number, extent: number) =>
        Math.min(Math.max(offset, size / 2), extent - size / 2);
      return {
        x: area.x + within(grab.x, first.width, area.width),
        y: area.y + within(grab.y, first.height, area.height),
      };
    };
    const inside = (cell: BoundingBox) =>
      x >= cell.x &&
      x <= cell.x + cell.width &&
      y >= cell.y &&
      y <= cell.y + cell.height;
    // Another item's cell under the pointer (Figma): one node takes it there — the cell its
    // dragged box lands on — and the items in its way move (`displace`); more nodes reorder.
    const over = cells.findIndex((cell, i) => !free(i) && inside(cell));
    if (over >= 0 && dragged.size === 1) {
      let best = Infinity;
      let at = -1;
      cells.forEach((_, i) => {
        const { columnSpan } = spanAt(i);
        if ((i % columns) + columnSpan > columns) return;
        const point = held(i);
        const distance = Math.hypot(point.x - x, point.y - y);
        if (distance < best) {
          best = distance;
          at = i;
        }
      });
      if (at >= 0) {
        const row = Math.floor(at / columns);
        const column = at % columns;
        const slot = all.filter(({ id }, i) => {
          const area = layout.areas[i];
          return (
            !dragged.has(id) && !!area && area.row * columns + area.column < at
          );
        }).length;
        return {
          slot,
          cells,
          cell: footprint(at),
          gridCell: { row, column },
          displace: true,
        };
      }
    }
    // Another item's cell under the pointer: a reorder around that item.
    let index = cells.findIndex((cell, i) => !free(i) && inside(cell));
    if (index < 0) {
      // Else the empty cells (the dragged items' own count as empty) where the node fits.
      let best = Infinity;
      cells.forEach((_, i) => {
        if (!free(i) || !fits(i)) return;
        const point = held(i);
        const distance = Math.hypot(point.x - x, point.y - y);
        if (distance < best) {
          best = distance;
          index = i;
        }
      });
    }
    if (index < 0) {
      // None fits: the item cell nearest the pointer.
      let best = Infinity;
      cells.forEach((cell, i) => {
        if (free(i) || occupant[i] === undefined) return;
        const distance = Math.hypot(
          Math.max(cell.x - x, 0, x - (cell.x + cell.width)),
          Math.max(cell.y - y, 0, y - (cell.y + cell.height)),
        );
        if (distance < best) {
          best = distance;
          index = i;
        }
      });
    }
    if (index < 0)
      return { slot: this.flowEntries(container, dragged).length, cells };
    const item = free(index) ? -1 : occupant[index]!;
    if (item < 0) {
      const row = Math.floor(index / columns);
      const column = index % columns;
      // Reading order: after every other item whose area starts in an earlier cell.
      const slot = all.filter(({ id }, at) => {
        const area = layout.areas[at];
        return (
          !dragged.has(id) && !!area && area.row * columns + area.column < index
        );
      }).length;
      // The dragged item's own cells: shown, and the drop stays (no command).
      const own =
        layout.areas[all.findIndex(({ id }) => id === gesture.leader)];
      const stays =
        dragged.has(gesture.leader) &&
        !!own &&
        own.row === row &&
        own.column === column;
      return {
        slot,
        cells,
        cell: footprint(index),
        gridCell: { row, column },
        ...(stays ? { stays: true as const } : {}),
      };
    }
    const before = all
      .slice(0, item)
      .filter(({ id }) => !dragged.has(id)).length;
    const entry = all[item]!;
    return {
      slot: before + (x > entry.box.x + entry.box.width / 2 ? 1 : 0),
      cells,
    };
  }

  /**
   * A grid container's cells as they are (no append row) — the overlay outlines them while the
   * grid is selected or hovered (Figma). None for any other record.
   */
  gridCellsOfRecord(record: string): BoundingBox[] {
    const container = this.host.records.get(record);
    return (container && this.gridLayoutOf(container, 0, false)?.cells) ?? [];
  }

  /**
   * A grid container's tracks as the overlay draws them (scene starts · sizes, gaps) and its
   * content box — the track headers on its top · left edges (Figma). None for any other record.
   */
  gridTracksOfRecord(record: string): CatalogGridTrackGeometry | undefined {
    const container = this.host.records.get(record);
    const frame = container && this.host.bounds(record);
    const layout = container && this.gridLayoutOf(container, 0, false);
    if (!container || !frame || !layout) return undefined;
    return {
      ...layout.tracks,
      frame,
      content: this.contentBox(container, frame),
      occupied: layout.occupant.map((item) => item >= 0),
    };
  }

  /** A flow child's authored grid lines (the record's resolved layout). */
  private gridLines(id: string): GridItemLines {
    const layout = this.host.records.get(id)?.layout;
    return {
      column: layout?.gridColumnStart,
      row: layout?.gridRowStart,
      columnEnd: layout?.gridColumnEnd,
      rowEnd: layout?.gridRowEnd,
    };
  }

  /** A `display: grid` container's cells (`gridLayout`); none for any other container. */
  private gridLayoutOf(
    container: CatalogConsumerNode,
    fallbackHeight: number,
    appendRow = true,
  ): GridLayout | undefined {
    const display = container.layout.display;
    if (display !== "grid" && display !== "inline-grid") return undefined;
    if (!catalogHasDisplayedLayout(container, this.host.records))
      return undefined;
    const frame = this.host.bounds(container.id);
    if (!frame) return undefined;
    const entries = this.flowEntries(container, new Set());
    const gap = lengthPx(this.boxOf(container).gap) ?? 0;
    return gridLayout({
      content: this.contentBox(container, frame),
      columns: container.layout.gridTemplateColumns as string | undefined,
      columnGap: lengthPx(container.layout.columnGap) ?? gap,
      rowGap: lengthPx(container.layout.rowGap) ?? gap,
      items: entries.map(({ box }) => box),
      lines: entries.map(({ id }) => this.gridLines(id)),
      fallbackHeight,
      rows: container.layout.gridTemplateRows as string | undefined,
      autoRows: container.layout.gridAutoRows as string | undefined,
      appendRow,
    });
  }

  /**
   * The cells a grid item takes from (`column`, `row`) — Figma: as many as its fixed size covers
   * (the cells keep their size; a CSS `1fr` track would grow to the item instead). In its own grid
   * an item keeps a wider authored span (a hugging item in a wider area).
   */
  private itemSpan(
    record: string,
    container: CatalogConsumerNode,
    layout: GridLayout,
    column: number,
    row: number,
    box: BoundingBox | undefined = this.host.bounds(record),
  ): { columnSpan: number; rowSpan: number } {
    const { tracks } = layout;
    // Only a fixed size says how many cells: a fill or hugging axis follows its cell.
    const node = this.host.records.get(record);
    const fixed = (axis: "width" | "height") =>
      typeof node?.sizing?.[axis] === "number" && !node.fillSizing?.[axis];
    let columnSpan =
      box && fixed("width")
        ? coveredSpan(tracks.columns, column, tracks.columnGap, box.width)
        : 1;
    let rowSpan =
      box && fixed("height")
        ? coveredSpan(tracks.rows, row, tracks.rowGap, box.height)
        : 1;
    if (this.host.records.get(record)?.parentId === container.id) {
      const lines = this.gridLines(record);
      columnSpan = Math.max(
        columnSpan,
        lineSpan(lines.columnEnd) ?? lineSpan(lines.column) ?? 1,
      );
      rowSpan = Math.max(
        rowSpan,
        lineSpan(lines.rowEnd) ?? lineSpan(lines.row) ?? 1,
      );
    }
    return { columnSpan: Math.min(columnSpan, layout.columns), rowSpan };
  }

  /**
   * The grid lines a drop writes (Figma — a grid child keeps its cell and takes the cells its size
   * covers). Into an empty cell: the nodes are pinned there (more nodes: the next empty cells in
   * reading order), and an auto-placed sibling the move would shift is pinned where it is — the
   * others stay, the source cell stays empty. Any other drop into a grid unpins a pinned node (it
   * joins the order it was dropped at) and sets its span; out of a grid its lines go.
   */
  private gridLineCommands(
    ids: readonly NodeId[],
    records: readonly string[],
    drop: CatalogDropTarget,
    owning?: OwningSlot,
  ): CatalogCommand[] {
    const breakpoint = this.host.breakpoint();
    const clear: WriteValue<string> =
      breakpoint === "desktop"
        ? { kind: "remove" }
        : { kind: "set", value: "auto" };
    /** Starts: a cell (1-based) or `null` = unpin; spans: the cells taken (1 = none). */
    const write = (
      drawn: EditTarget,
      record: string | undefined,
      starts: { column: number; row: number } | null | undefined,
      spans?: { columnSpan: number; rowSpan: number },
    ) => {
      // (A slot sibling the drop makes a node: the write is the node's.)
      const sibling =
        owning &&
        owning.nodes.get(templateChildOf(drawn, owning.nodes.keys()) ?? "");
      const target: EditTarget = sibling
        ? { kind: "node", id: sibling }
        : drawn;
      const lines = record ? this.gridLines(record) : {};
      const layout: Partial<Record<LayoutField, WriteValue<string>>> = {};
      if (starts)
        Object.assign(layout, {
          gridColumnStart: { kind: "set", value: String(starts.column) },
          gridRowStart: { kind: "set", value: String(starts.row) },
        });
      else if (starts === null) {
        if (hasGridLine(lines.column)) layout.gridColumnStart = clear;
        if (hasGridLine(lines.row)) layout.gridRowStart = clear;
      }
      if (spans) {
        const end = (span: number, had: unknown) =>
          span > 1
            ? ({ kind: "set", value: `span ${span}` } as const)
            : hasGridLine(had)
              ? clear
              : undefined;
        const column = end(spans.columnSpan, lines.columnEnd);
        const row = end(spans.rowSpan, lines.rowEnd);
        if (column) layout.gridColumnEnd = column;
        if (row) layout.gridRowEnd = row;
      }
      return Object.keys(layout).length
        ? [setFields({ targets: [target], breakpoint, layout })]
        : [];
    };
    const container = this.host.records.get(drop.container);
    const layout = container && this.gridLayoutOf(container, 0);
    const target = drop.gridCell;
    if (!target || !container || !layout)
      return records.flatMap((record, index) => {
        const node: EditTarget = { kind: "node", id: ids[index]! };
        if (!container || !layout) {
          // Out of a grid: no cell, no span.
          const lines = this.gridLines(record);
          return [lines.column, lines.row, lines.columnEnd, lines.rowEnd].some(
            hasGridLine,
          )
            ? write(node, record, null, { columnSpan: 1, rowSpan: 1 })
            : [];
        }
        return write(
          node,
          record,
          null,
          this.itemSpan(record, container, layout, 0, 0),
        );
      });
    const dragged = new Set(records);
    const entries = this.flowEntries(container, new Set());
    const lines = entries.map(({ id }) => this.gridLines(id));
    const before = gridPlacement(lines, layout.columns).cells;
    const columns = layout.columns;
    // The dragged nodes: the target cell, then the next cells where each one's span fits among
    // the cells no sibling takes (reading order).
    const taken = new Set<string>();
    const cover = (area: GridArea) => {
      for (let r = area.row; r < area.row + area.rowSpan; r++)
        for (let c = area.column; c < area.column + area.columnSpan; c++)
          taken.add(`${r}:${c}`);
    };
    entries.forEach(({ id }, at) => {
      if (!dragged.has(id)) cover(before[at]!);
    });
    const placed: GridArea[] = [];
    let cell = target.row * columns + target.column;
    for (const record of records) {
      for (; ; cell++) {
        const row = Math.floor(cell / columns);
        const column = cell % columns;
        const { columnSpan, rowSpan } = this.itemSpan(
          record,
          container,
          layout,
          column,
          row,
        );
        if (column + columnSpan > columns) continue;
        let free = true;
        for (let r = row; free && r < row + rowSpan; r++)
          for (let c = column; c < column + columnSpan; c++)
            if (taken.has(`${r}:${c}`)) free = false;
        if (!free) continue;
        const area = { row, column, rowSpan, columnSpan };
        placed.push(area);
        cover(area);
        cell += columnSpan;
        break;
      }
    }
    // A taken cell (Figma): the node goes exactly there and the items in its way move to the
    // nearest empty cells where they fit — past the last row (new rows) when none is left.
    const moves = new Map<number, GridArea>();
    if (drop.displace && records.length === 1) {
      const spans = this.itemSpan(
        records[0]!,
        container,
        layout,
        target.column,
        target.row,
      );
      const area: GridArea = {
        row: target.row,
        column: target.column,
        rowSpan: spans.rowSpan,
        columnSpan: Math.min(spans.columnSpan, columns - target.column),
      };
      placed.splice(0, placed.length, area);
      const overlaps = (a: GridArea, b: GridArea) =>
        a.row < b.row + b.rowSpan &&
        b.row < a.row + a.rowSpan &&
        a.column < b.column + b.columnSpan &&
        b.column < a.column + a.columnSpan;
      const inWay = new Set(
        entries.flatMap(({ id }, at) =>
          !dragged.has(id) && overlaps(before[at]!, area) ? [at] : [],
        ),
      );
      taken.clear();
      entries.forEach(({ id }, at) => {
        if (!dragged.has(id) && !inWay.has(at)) cover(before[at]!);
      });
      cover(area);
      const rows = Math.max(
        1,
        Math.ceil(layout.cells.length / columns),
        ...before.map((cell) => cell.row + cell.rowSpan),
      );
      const fitsAt = (row: number, column: number, item: GridArea) => {
        if (column + item.columnSpan > columns) return false;
        for (let r = row; r < row + item.rowSpan; r++)
          for (let c = column; c < column + item.columnSpan; c++)
            if (taken.has(`${r}:${c}`)) return false;
        return true;
      };
      for (const at of [...inWay].sort(
        (a, b) =>
          before[a]!.row * columns +
          before[a]!.column -
          (before[b]!.row * columns + before[b]!.column),
      )) {
        const item = before[at]!;
        let best: GridArea | undefined;
        let distance = Infinity;
        // The rows there are first; then new rows below (the first cell that fits).
        for (let row = 0; row + item.rowSpan <= rows; row++)
          for (let column = 0; column < columns; column++) {
            if (!fitsAt(row, column, item)) continue;
            const d = Math.abs(row - item.row) + Math.abs(column - item.column);
            if (d < distance) {
              distance = d;
              best = { ...item, row, column };
            }
          }
        for (let row = rows; !best && row < rows + 64; row++)
          for (let column = 0; column < columns && !best; column++)
            if (fitsAt(row, column, item)) best = { ...item, row, column };
        if (!best) continue;
        moves.set(at, best);
        cover(best);
      }
    }
    const at1 = (area: GridArea) => ({
      column: String(area.column + 1),
      row: String(area.row + 1),
    });
    const spanLines = (area: GridArea) => ({
      columnEnd: area.columnSpan > 1 ? `span ${area.columnSpan}` : undefined,
      rowEnd: area.rowSpan > 1 ? `span ${area.rowSpan}` : undefined,
    });
    // Siblings the move would shift: pinned where they are, until none moves.
    const rest = entries
      .map(({ id }, at) => ({ id, at }))
      .filter(({ id }) => !dragged.has(id));
    const pins = new Set<number>();
    for (;;) {
      const next = gridPlacement(
        [
          ...rest.map(({ at }) => {
            const moved = moves.get(at);
            if (moved) return { ...at1(moved), ...spanLines(moved) };
            return pins.has(at)
              ? { ...lines[at], ...at1(before[at]!) }
              : lines[at];
          }),
          ...placed.map((area) => ({ ...at1(area), ...spanLines(area) })),
        ],
        columns,
      ).cells;
      const moved = rest.filter(
        ({ at }, index) =>
          !pins.has(at) &&
          !moves.has(at) &&
          (next[index]!.row !== before[at]!.row ||
            next[index]!.column !== before[at]!.column),
      );
      if (!moved.length) break;
      for (const { at } of moved) pins.add(at);
    }
    return [
      ...records.flatMap((record, index) =>
        write(
          { kind: "node", id: ids[index]! },
          record,
          {
            column: placed[index]!.column + 1,
            row: placed[index]!.row + 1,
          },
          placed[index],
        ),
      ),
      ...[...pins].flatMap((at) => {
        const node = this.host.itemOfRecord(entries[at]!.id)?.target;
        return node
          ? write(node, undefined, {
              column: before[at]!.column + 1,
              row: before[at]!.row + 1,
            })
          : [];
      }),
      ...[...moves].flatMap(([at, area]) => {
        const node = this.host.itemOfRecord(entries[at]!.id)?.target;
        return node
          ? write(
              node,
              entries[at]!.id,
              { column: area.column + 1, row: area.row + 1 },
              area,
            )
          : [];
      }),
      ...this.gridRowsFor(
        container,
        [...placed, ...moves.values()],
        breakpoint,
      ),
    ];
  }

  /**
   * An explicit row template too short for the areas (Figma — a displaced item makes new rows):
   * more rows like its last one. None for an Auto (implicit) row template.
   */
  private gridRowsFor(
    container: CatalogConsumerNode,
    areas: readonly GridArea[],
    breakpoint: ReturnType<CatalogGestureHost["breakpoint"]>,
  ): CatalogCommand[] {
    const rows = gridTrackList(String(container.layout.gridTemplateRows ?? ""));
    if (!rows?.length) return [];
    const needed = Math.max(0, ...areas.map((area) => area.row + area.rowSpan));
    if (needed <= rows.length) return [];
    const target = this.host.itemOfRecord(container.id)?.target;
    if (!target) return [];
    const last = rows[rows.length - 1]!;
    return [
      setFields({
        targets: [target],
        breakpoint,
        layout: {
          gridTemplateRows: {
            kind: "set",
            value: gridTrackListTemplate([
              ...rows,
              ...Array.from({ length: needed - rows.length }, () => last),
            ]),
          },
        },
      }),
    ];
  }

  /** A container's content box (inside its border and padding). */
  private contentBox(
    container: CatalogConsumerNode,
    frame: BoundingBox,
  ): BoundingBox {
    const model = this.boxOf(container);
    const n = (value: unknown) => (typeof value === "number" ? value : 0);
    const border = n(model.borderWidth);
    const top = border + n(model.padding?.top);
    const left = border + n(model.padding?.left);
    const right = border + n(model.padding?.right);
    const bottom = border + n(model.padding?.bottom);
    return {
      x: frame.x + left,
      y: frame.y + top,
      width: Math.max(0, frame.width - left - right),
      height: Math.max(0, frame.height - top - bottom),
    };
  }

  /**
   * The gap along a row / column flow: the authored one (the axis longhand over `gap`, as the
   * layout input reads them), else the space measured between its first two boxes.
   */
  private flowGap(
    container: CatalogConsumerNode,
    kind: "row" | "column" | "grid",
    boxes: readonly BoundingBox[],
  ): number {
    const authored =
      lengthPx(
        kind === "column"
          ? container.layout.rowGap
          : container.layout.columnGap,
      ) ?? lengthPx(this.boxOf(container).gap);
    if (authored !== undefined) return Math.max(0, authored);
    if (boxes.length < 2) return 0;
    const [a, b] = boxes as [BoundingBox, BoundingBox];
    // (Boxes on two lines have no gap between them along the line.)
    if (kind === "row" && (b.y >= a.y + a.height || a.y >= b.y + b.height))
      return 0;
    return Math.max(
      0,
      kind === "column" ? b.y - a.y - a.height : b.x - a.x - a.width,
    );
  }
}

function hasGridLine(value: unknown): boolean {
  return String(value ?? "").trim() !== "";
}
