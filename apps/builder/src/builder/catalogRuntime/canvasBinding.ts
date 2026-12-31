import { SCRIM_PART } from "@composition/rendering/illustrations/scene";
import { catalogHasOwnLayer } from "./ownLayer";
import { CATALOG_PICKER_SPINNER } from "../../../../../packages/shared/src/catalog/runtime/pickerSpinnerBox";
import { sameIds } from "./canvasRecord";
import {
  measureCarouselPages,
  carouselOwnerOfLayoutChange,
} from "./carouselIndicatorShapes";
import {
  isGanttPart,
  timelineOwner,
} from "../../../../../packages/shared/src/catalog/resolution/tableTimelineSource";
import { activeComponentRulesTable } from "../../../../../packages/shared/src/catalog/designSystem/active";
import { docCounters } from "../../../../../packages/shared/src/catalog/docCounters";
import type { SideWidths } from "../workspace/canvas/styleConversion/borderGeometry";
import { textFitsLine } from "../workspace/canvas/skia/textParagraphKey";
import { specShapesToSkia } from "../workspace/canvas/skia/specShapeConverter";
import {
  catalogEmptyDropSpot,
  catalogRuleElementless,
} from "../../../../../packages/shared/src/catalog/runtime/elementless";
import { catalogResolveFontRelativeText } from "../../../../../packages/shared/src/catalog/runtime/fontRelativeLengths";
import {
  CATALOG_SKELETON_LOOK,
  CATALOG_SKELETON_LOOK_OF,
} from "../../../../../packages/shared/src/catalog/rule/skeletonLook";
import type { CanvasSceneNode } from "../workspace/canvas/scene/canvasSceneNodeTypes";
import { catalogDisclosureBorders } from "../../../../../packages/shared/src/catalog/runtime/disclosureBorders";
import { catalogSideNavChevronItem } from "../../../../../packages/shared/src/catalog/runtime/sideNav";
import { catalogParticipatesInLayout } from "../../../../../packages/shared/src/catalog/runtime/layoutParticipation";
import {
  getIconData,
  getSkiaPrimitiveMode,
  isSkiaMarkPrimitive,
  chartPartsNeeded,
  resolveToken,
  snapBorderWidth,
  type TokenRef,
} from "@composition/rendering";
import {
  OWNER_DRAWN_PART_HOSTS,
  OWNER_DRAWN_PART_OWNERS,
} from "@composition/shared";
import type { ComputedLayout } from "../workspace/canvas/layout/engines/LayoutEngine";
import {
  buildRenderCommandStream,
  buildSubtreeCommandStream,
  createCommandReader,
  publishPatchedCommandStreamSnapshot,
  withStillNodes,
  type RenderCommandStream,
  type SubtreeBuildContext,
} from "../workspace/canvas/skia/renderCommands";
import {
  CMD_ELEMENT_BEGIN,
  CMD_ELEMENT_END,
} from "../workspace/canvas/skia/renderCommandKinds";
import { applyCommitSubtreeCommandPatch } from "../workspace/canvas/skia/subtreeCommandPatch";
import {
  enterDragLayer,
  exitDragLayer,
  type DragLayerState,
} from "../workspace/canvas/skia/dragLayerSplice";
import { getDragVisualOffset } from "../workspace/canvas/skia/nodeRendererTree";
import {
  applyPageMove,
  applyScrollDelta,
  placeRegion,
  planPageMove,
  type PageMovePlan,
  type PlaceRegionResult,
  type SubtreePatchOutcome,
  type SubtreeTranslateRejectReason,
} from "../workspace/canvas/skia/subtreeTranslate";
import {
  renderCounters,
  renderDebug,
} from "../workspace/canvas/skia/renderCounters";
import type { BoundingBox } from "../workspace/canvas/selection/types";
import {
  deleteScrollNode,
  notifyPropertyNodes,
  scrollNodeOf as scrollNodeAt,
  setScrollNode,
} from "../workspace/canvas/skia/propertyNodes";
import {
  readImagesOf,
  withPicturesUnread,
} from "../workspace/canvas/skia/imageCache";

import {
  getSkiaNode,
  registerMovedSkiaNode,
  registerSkiaNode,
  unregisterSkiaNode,
} from "../workspace/canvas/skia/useSkiaNode";
import type {
  SkiaNodeData,
  SkiaTextRun,
} from "../workspace/canvas/skia/nodeRendererTypes";
import {
  catalogTokenChip,
  catalogTokenRanges,
  type CatalogTokenChip,
} from "../../../../../packages/shared/src/catalog/runtime/tokenChip";
import type {
  StickyConstraints,
  LayoutResult,
} from "../../../../../packages/shared/src/catalog/runtime/engineTypes";
import { inlineTextContent } from "../../../../../packages/shared/src/catalog/runtime/inlineText";
import { CATALOG_BREADCRUMB_MENU } from "../../../../../packages/shared/src/catalog/runtime/breadcrumbsCollapse";
import {
  alignTextRuns,
  sliceTextRuns,
} from "../workspace/canvas/utils/textRunAlign";
import { catalogNodeState } from "../../../../../packages/shared/src/catalog/resolution/resolver";
import type {
  CatalogBreadcrumbMenu,
  CatalogConsumerNode,
  CatalogTagShowAll,
} from "./compositionRoot";
import { catalogTextRunStyles } from "../../../../../packages/shared/src/catalog/runtime/textRunStyles";
import {
  catalogCalendarGridPaintProps,
  catalogDateInputPaintProps,
  placeFlexWords,
  catalogRuleNodeData,
  skiaPrimitiveKeys,
  skiaFontSlant,
  skiaWordBreaks,
} from "./ruleShapes";
import {
  catalogItemRowContent,
  catalogPartParent,
  catalogTreeItemContent,
} from "./presence";
import {
  catalogFieldBox,
  catalogFieldBoxInputEnd,
  catalogFieldBoxInputStart,
  catalogFieldBoxOfInput,
} from "../../../../../packages/shared/src/catalog/runtime/fieldPrefix";
import { catalogQuietStyles } from "../../../../../packages/shared/src/catalog/runtime/quietStyles";
import {
  catalogOwnerPartShadowTree,
  catalogOwnerPartShadowTypes,
  catalogRuleTextColor,
  catalogStateBoxShadow,
  cssVarColor,
  type CatalogRuleShapeInput,
} from "./rulePaint";
import {
  resolveCatalogShadowSource,
  resolveEffectiveBoxShadow,
} from "../workspace/canvas/layout/engines/implicitStyles";
import {
  catalogAuthoredVisual,
  catalogDerivedConditionalVisual,
  catalogDerivedRestVisual,
  catalogWithoutPaintMemo,
} from "./libraryVisual";
import {
  CATALOG_NOWRAP_TEXT_BINDINGS,
  CATALOG_SORT_MARK_PART,
  CatalogCompositionRoot,
  catalogBindingKeepsOneLine,
  catalogSortMarkOf,
} from "./compositionRoot";
import {
  CATALOG_SORT_MARK,
  catalogFieldOfInput,
} from "../../../../../packages/shared/src/catalog/runtime/presence";
import type { SlotChromeInput } from "./slotChrome";
import {
  catalogOverflowClips,
  catalogOverflowScrolls,
  catalogScrollbar,
  catalogScrollExtent,
  catalogScrollRange,
  catalogSubtreeScrollExtent,
  catalogUpdatedScrollExtent,
  createCatalogScrollbarLinger,
  type CatalogScrollExtent,
  type CatalogOverflowTree,
} from "./canvasOverflow";
import {
  applyTextTransform,
  applyTransformOrigin,
  parseTextDecoration,
  parseTransform,
  shadowsReadTextColor,
} from "../workspace/canvas/styleConversion/styleConverter";
import {
  CATALOG_SIDE_WIDTH_KEYS,
  catalogVisualWithBackground,
  hasCatalogAuthoredPaint,
  isTypedCatalogColor,
} from "./authoredStyle";
import {
  applyCatalogAuthoredPaint,
  catalogCssColorRgba,
} from "./authoredPaintCanvas";
import {
  CATALOG_BINDING_VISUAL_KEYS,
  catalogFontFamilies,
  catalogBoxModel,
  catalogGlyphSize,
  catalogTextMetrics,
  edgePixels,
} from "./boxModel";
import {
  catalogButtonPending,
  catalogButtonPendingIndicator,
} from "../../../../../packages/shared/src/catalog/document/buttonPending";

/** DOM portal과 Sheet viewport는 일반 fixed보다 나중에 그리는 페이지 overlay다. */
function drawnAsOverlay(node: CatalogConsumerNode): boolean {
  return (
    node.derivedProps?._overlayPortal === true ||
    node.derivedProps?._sheetViewport === true
  );
}

/** Whether a record is drawn in its page's viewport: authored fixed, an open overlay portal or a Sheet viewport. */
function drawnInViewport(node: CatalogConsumerNode): boolean {
  return node.layout.position === "fixed" || drawnAsOverlay(node);
}

/** What places a record among its siblings' draw order (`sortChildElementsByZIndex`). */
const paintLayerOf = (node: CatalogConsumerNode) =>
  `${node.visual.zIndex ?? ""}|${drawnAsOverlay(node) ? "overlay" : drawnInViewport(node) ? "fixed" : node.layout.position === "sticky" ? "sticky" : ""}`;

/** ADR-266 Phase 0: the counter a page grid translate rejection adds to. */
const PAGE_GRID_TRANSLATE_NULL = {
  "subtree-context": "pageGridMoveNullSubtreeContext",
  "top-layer": "pageGridMoveNullTopLayer",
  "drag-offset": "pageGridMoveNullDragOffset",
  "missing-span": "pageGridMoveNullMissingSpan",
  "invalid-span": "pageGridMoveNullInvalidSpan",
  "fixed-or-sticky": "pageGridMoveNullFixedOrSticky",
} as const satisfies Record<
  SubtreeTranslateRejectReason,
  keyof typeof renderCounters
>;

/**
 * ADR-248 Canvas binding: resolved catalog inputs → existing CanvasKit render commands.
 * Product-path code (Phase 3 test entry assembles it; Phase 4 cutover uses it as is).
 * A binding id without an entry here, or a visual key a binding cannot paint or lay out,
 * fails explicitly — never a silent default.
 */
type Rect = LayoutResult;

function resized(before: Rect | undefined, after: Rect | undefined) {
  return (
    !!after &&
    (!before || before.width !== after.width || before.height !== after.height)
  );
}

/** One editable text node owns a union box; its paint children consume Rust's line fragments. */
function inlineTextPaint(data: SkiaNodeData, rect: Rect): SkiaNodeData {
  if (!rect.inlineFragments || !data.text) return data;
  const text = data.text;
  const content = inlineTextContent(text.content, text.whiteSpace);
  const runs = text.runs && alignTextRuns(text.content, text.runs, content);
  return {
    ...data,
    type: "box",
    // Preserve the source text box for the editor. Only the text children paint glyphs.
    text,
    children: rect.inlineFragments.map((fragment, index) => ({
      type: "text",
      elementId: `${data.elementId}:inline:${index}`,
      x: fragment.x,
      y: fragment.y,
      width: fragment.width,
      height: fragment.height,
      visible: data.visible,
      text: {
        ...text,
        // The engine has already placed this line; generic rule-text centering must not resize it.
        autoCenter: false,
        content: content.slice(fragment.start, fragment.end),
        ...(runs
          ? { runs: sliceTextRuns(runs, fragment.start, fragment.end) }
          : {}),
        whiteSpace: "pre",
        baseline: fragment.baseline,
        maxWidth: fragment.width,
        paddingLeft: 0,
        paddingTop: 0,
      },
    })),
  };
}
type Binding = (
  node: CatalogConsumerNode,
  rect: Rect,
  parent?: CatalogConsumerNode,
  /** The layout wrapped this text leaf (`CatalogCompositionRoot.textWraps`). */
  wraps?: boolean,
  /** Text the DOM appends (`CatalogCompositionRoot.labelSuffix`). */
  suffix?: string,
) => SkiaNodeData;
const supportedVisualKeys = CATALOG_BINDING_VISUAL_KEYS;

/**
 * Color mode of the bind/update in progress (the root's `colorMode`): theme CSS variables resolve
 * to that mode's token value, as the DOM consumer's `data-theme` scope resolves them. Set only for
 * the synchronous span of one bind or update (`withColorMode`).
 */
let colorMode: "light" | "dark" = "light";
function withColorMode<T>(mode: "light" | "dark", run: () => T): T {
  const previous = colorMode;
  colorMode = mode;
  try {
    return run();
  } finally {
    colorMode = previous;
  }
}
function rgba(value: unknown): Float32Array {
  if (value === undefined || value === null) return Float32Array.of(0, 0, 0, 0);
  // An authored CSS color (rgb(a), hsl(a), hex8 …) goes through the old app's CSS color parser.
  if (!isTypedCatalogColor(value) && typeof value === "string")
    return catalogCssColorRgba(value);
  value = cssVarColor(value, colorMode);
  if (value === "black") value = "#000000";
  if (value === "white") value = "#ffffff";
  if (value === "transparent") return Float32Array.of(0, 0, 0, 0);
  if (typeof value !== "string" || !/^#[0-9a-fA-F]{6}$/.test(value))
    throw new Error(`CATALOG_CANVAS_COLOR_UNSUPPORTED:${String(value)}`);
  return Float32Array.of(
    parseInt(value.slice(1, 3), 16) / 255,
    parseInt(value.slice(3, 5), 16) / 255,
    parseInt(value.slice(5, 7), 16) / 255,
    1,
  );
}

function assertSupportedVisual(node: CatalogConsumerNode): void {
  for (const key of Object.keys(node.visual))
    if (!supportedVisualKeys.has(key))
      throw new Error(`CATALOG_CANVAS_VISUAL_UNSUPPORTED:${node.id}:${key}`);
}

/**
 * A text leaf's inset from its box edge: the box model's padding sides plus the border
 * (`catalogBoxModel` — an authored side over `paddingX` · `paddingY` over `padding`).
 */
function textInset(node: CatalogConsumerNode): {
  readonly top: number;
  readonly right: number;
  readonly left: number;
} {
  const box = catalogBoxModel(node);
  const border = snapBorderWidth(edgePixels(box.borderWidth));
  return {
    top: border + edgePixels(box.padding?.top),
    right: border + edgePixels(box.padding?.right),
    left: border + edgePixels(box.padding?.left),
  };
}

function box(node: CatalogConsumerNode, rect: Rect): SkiaNodeData {
  assertSupportedVisual(node);
  const authoredWidth = Number(node.visual.borderWidth ?? 0);
  if (!Number.isFinite(authoredWidth) || authoredWidth < 0)
    throw new Error(`CATALOG_CANVAS_STROKE_UNSUPPORTED:${node.id}`);
  const strokeWidth = snapBorderWidth(authoredWidth);
  if (strokeWidth > 0 && node.visual.borderColor === undefined)
    throw new Error(`CATALOG_CANVAS_STROKE_COLOR_REQUIRED:${node.id}`);
  const fillAlpha = Number(node.visual.fillAlpha ?? 1);
  const radius = Number(node.visual.radius ?? 0);
  const borderStyle = node.visual.borderStyle ?? "solid";
  if (!Number.isFinite(fillAlpha) || fillAlpha < 0 || fillAlpha > 1)
    throw new Error(`CATALOG_CANVAS_FILL_ALPHA_UNSUPPORTED:${node.id}`);
  if (!Number.isFinite(radius) || radius < 0)
    throw new Error(`CATALOG_CANVAS_RADIUS_UNSUPPORTED:${node.id}`);
  if (!["solid", "dashed", "dotted"].includes(String(borderStyle)))
    throw new Error(`CATALOG_CANVAS_BORDER_STYLE_UNSUPPORTED:${node.id}`);
  const fillColor = rgba(node.visual.fill);
  fillColor[3] *= fillAlpha;
  return {
    type: "box",
    elementId: node.id,
    ...rect,
    visible: true,
    clipChildren: catalogOverflowClips(node.visual.overflow),
    box: {
      fillColor,
      borderRadius: radius,
      ...(node.visual.borderColor !== undefined
        ? {
            strokeColor: rgba(
              node.visual.borderColor === "currentColor"
                ? catalogTextMetrics(node, undefined).color
                : node.visual.borderColor,
            ),
            strokeWidth,
            strokeStyle: borderStyle as "solid" | "dashed" | "dotted",
          }
        : {}),
    },
  };
}

/**
 * A quiet field's box that the field's own rule styles (`catalogQuietStyles` `_quietOwner` — a
 * Select's trigger): the DOM sheet's `.react-aria-<Field>[data-quiet="true"]
 * <box>` — no fill or box border, square corners, a bottom border. Returns the box's visual for
 * that state and the bottom border as a strip on the box's bottom edge (inside it, as the CSS
 * border is); undefined when the box is not quiet.
 */
export function catalogQuietOwnerPaint(
  node: CatalogConsumerNode,
  rect: { width: number; height: number },
):
  | {
      visual: CatalogConsumerNode["visual"];
      underline: { y: number; height: number; color: string };
    }
  | undefined {
  const quiet = catalogQuietStyles(undefined, {
    ...node.props,
    ...node.derivedProps,
  });
  if (!quiet) return undefined;
  const border = /^(\d+(?:\.\d+)?)px solid (.+)$/.exec(
    quiet["border-bottom"] ?? "",
  );
  if (!border) throw new Error(`CATALOG_QUIET_BORDER_UNSUPPORTED:${node.id}`);
  const width = snapBorderWidth(Number(border[1]));
  const { borderColor: _borderColor, ...visual } = node.visual;
  return {
    visual: {
      ...visual,
      borderWidth: 0,
      radius: Number(quiet["border-radius"] ?? 0),
      ...(quiet.background !== undefined ? { fill: quiet.background } : {}),
    },
    underline: {
      y: rect.height - width,
      height: width,
      color: cssVarColor(
        quiet["border-bottom-color"] ?? border[2],
        colorMode,
      ) as string,
    },
  };
}

/** `paint` of a quiet owner-styled box (`catalogQuietOwnerPaint`), else `paint` of the node. */
function withQuietOwnerBox(
  node: CatalogConsumerNode,
  rect: Rect,
  paint: (node: CatalogConsumerNode) => SkiaNodeData,
): SkiaNodeData {
  const quiet = catalogQuietOwnerPaint(node, rect);
  if (!quiet) return paint(node);
  const data = paint({ ...node, visual: quiet.visual });
  return {
    ...data,
    children: [
      ...(data.children ?? []),
      {
        type: "box",
        x: 0,
        y: quiet.underline.y,
        width: rect.width,
        height: quiet.underline.height,
        visible: true,
        box: { fillColor: rgba(quiet.underline.color), borderRadius: 0 },
      },
    ],
  };
}

function container(node: CatalogConsumerNode, rect: Rect): SkiaNodeData {
  assertSupportedVisual(node);
  return {
    type: "container",
    elementId: node.id,
    ...rect,
    visible: true,
    clipChildren: catalogOverflowClips(node.visual.overflow),
  };
}

/** ADR-314 결정 3: an empty Skeleton's (· ImageCoordinator's) edit-only stand-in — a dashed outline, no fill. */
function emptyDropSpot(node: CatalogConsumerNode, rect: Rect): SkiaNodeData {
  return {
    type: "box",
    elementId: node.id,
    ...rect,
    visible: true,
    box: {
      fillColor: rgba(undefined),
      borderRadius: 4,
      strokeColor: rgba("#8f8f8f"),
      strokeWidth: 1,
      strokeStyle: "dashed",
    },
  };
}

/** A node's resolved `opacity` (`withOpacity`). */
function catalogNodeOpacity(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): number {
  // (An authored opacity wins; else the dimming an owner-derived state turns on — a Button in a
  // disabled ButtonGroup, as RAC's `[data-disabled]` does in the DOM.)
  const opacity = Number(
    node.visual.opacity ??
      catalogDerivedConditionalVisual(root, node).opacity ??
      // (A disabled Color control's thumb — its owner rule's `opacity`, ADR-258.)
      node.derivedProps?._opacity ??
      1,
  );
  if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1)
    throw new Error(`CATALOG_CANVAS_OPACITY_UNSUPPORTED:${node.id}`);
  return opacity;
}

/**
 * The node's resolved `opacity` (a disabled state rule, or authored) as the layer effect the old
 * Canvas put on a disabled catalog node (`{ type: "opacity", source: "state" }`); the DOM carries
 * the same value (`catalogDomStyle`, generated `[data-disabled]` CSS).
 */
function withOpacity(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  data: SkiaNodeData,
): SkiaNodeData {
  const opacity = catalogNodeOpacity(root, node);
  return opacity < 1 && data.visible
    ? {
        ...data,
        effects: [
          ...(data.effects ?? []),
          { type: "opacity" as const, value: opacity, source: "state" },
        ],
      }
    : data;
}

/** A node not shown at rest (`presence.ts`): the command stream skips it and its subtree. */
function hiddenNode(node: CatalogConsumerNode, rect: Rect): SkiaNodeData {
  return {
    type: "container",
    elementId: node.id,
    ...rect,
    visible: false,
    // 숨겨져도 portal의 page-level 소속은 유지한다. 종료 시 inline으로 바뀌면
    // 증분 splice가 이전 portal span을 남겨 idle warmup이 같은 구간을 되짚는다.
    ...(drawnInViewport(node) ? { isFixed: true } : {}),
    ...(drawnAsOverlay(node) ? { isOverlay: true } : {}),
  };
}

function containerWithAuthoredPaint(
  node: CatalogConsumerNode,
  rect: Rect,
): SkiaNodeData {
  return node.visual.fill != null ||
    node.visual.borderColor != null ||
    node.visual.borderWidth != null ||
    hasCatalogAuthoredPaint(node) ||
    // (Nothing to paint, but its corners round what it clips — the children clip reads the box.)
    (Number(node.visual.radius ?? 0) > 0 &&
      catalogOverflowClips(node.visual.overflow))
    ? box(node, rect)
    : container(node, rect);
}

/** (`glyph` reads its box model as `box`.) */
const boxOf = box;

const glyph: Binding = (node, rect) => {
  assertSupportedVisual(node);
  // A glyph the owner names (`catalogDerivedProps` — a Disclosure's open chevron) over its own value.
  const name = String(
    node.derivedProps?.iconName ??
      // (A crumb separator's glyph is its Breadcrumbs' `separatorIcon` — `presence.ts`.)
      node.derivedProps?._ownerIconName ??
      node.props.iconName ??
      (node.bindingId === "illustration" ? "image" : "circle"),
  );
  const data = getIconData(
    name,
    "lucide",
    String(node.derivedProps?._iconVariant ?? node.props.size ?? "M"),
  );
  if (!data)
    throw new Error(`CATALOG_CANVAS_GLYPH_REQUIRED:${node.id}:${name}`);
  const size = catalogGlyphSize(node) ?? Math.min(rect.width, rect.height);
  if (!Number.isFinite(size) || size <= 0)
    throw new Error(`CATALOG_CANVAS_GLYPH_SIZE_UNSUPPORTED:${node.id}`);
  // A glyph is the flex box's single SVG child, not always a centered mark.
  // Read the same resolved alignment as DOM (Icon defaults to row/start/center).
  const box = catalogBoxModel(node);
  const column = box.flexDirection?.startsWith("column") ?? false;
  const reverse = box.flexDirection?.endsWith("reverse") ?? false;
  const length = (value: unknown) => Number.parseFloat(String(value ?? 0)) || 0;
  const border = snapBorderWidth(length(box.borderWidth));
  const left = length(box.padding?.left) + border;
  const right = length(box.padding?.right) + border;
  const top = length(box.padding?.top) + border;
  const bottom = length(box.padding?.bottom) + border;
  const offset = (
    space: number,
    align: string | undefined,
    reversed = false,
  ) => {
    if (["center", "space-around", "space-evenly"].includes(align ?? ""))
      return space / 2;
    const end = align === "end" || align === "flex-end";
    return end !== reversed ? space : 0;
  };
  const xSpace = rect.width - left - right - size;
  const ySpace = rect.height - top - bottom - size;
  const cx =
    left +
    size / 2 +
    offset(
      xSpace,
      column ? box.alignItems : box.justifyContent,
      !column && reverse,
    );
  const cy =
    top +
    size / 2 +
    offset(
      ySpace,
      column ? box.justifyContent : box.alignItems,
      column && reverse,
    );
  const icon: SkiaNodeData = {
    type: "icon_path",
    elementId: node.id,
    ...rect,
    visible: true,
    iconPath: {
      paths: data.paths,
      circles: data.circles,
      viewBoxSize: data.viewBoxSize,
      filled: data.filled,
      cx,
      cy,
      size,
      // (An item's remove glyph takes the item color — `derivedOf`, ADR-256 Phase 5d.)
      strokeColor: rgba(
        (node.derivedProps?.color as string | undefined) ??
          node.visual.color ??
          "#000000",
      ),
      strokeWidth: Number(node.props.strokeWidth ?? 2),
    },
  };
  // (Its box is drawn only when it has one to draw — a background, border or shadow on the DOM's root.)
  const visual = node.visual;
  if (
    visual.fill === undefined &&
    visual.borderColor === undefined &&
    visual.boxShadow === undefined &&
    !node.fills?.length
  )
    return icon;
  const { elementId: _id, ...mark } = icon;
  return {
    ...boxOf(node, rect),
    children: [{ ...mark, x: 0, y: 0 }],
  };
};

/**
 * ADR-299 — a range-formatted text record's Canvas runs (`catalogTextRunStyles` — the reading the
 * layout measure and the DOM share) and its ancestor decoration, or undefined for a plain text.
 */
function canvasTextRuns(
  node: CatalogConsumerNode,
  textTransform: string | undefined,
  chipOf?: (start: number, end: number) => CatalogTokenChip | undefined,
):
  | Pick<NonNullable<SkiaNodeData["text"]>, "runs" | "ancestorDecoration">
  | undefined {
  if (typeof node.derivedProps?.children === "string") return undefined;
  const styles = catalogTextRunStyles(
    node.textRuns,
    textTransform,
    node.visual.textDecoration,
  );
  if (!styles) return undefined;
  // The decoration the element inherits (an ancestor's, written on the element when the node has
  // none of its own — `domBinding`): one line under every run, in the text's color and size.
  const inherited =
    node.visual.textDecoration === undefined
      ? node.inheritedText?.textDecoration
      : undefined;
  return {
    runs: styles.map((style) => ({
      ...canvasRunChip(chipOf?.(style.start, style.end)),
      start: style.start,
      end: style.end,
      ...(style.fontWeight !== undefined
        ? { fontWeight: style.fontWeight }
        : {}),
      ...(style.fontStyle !== undefined
        ? { fontStyle: skiaFontSlant(style.fontStyle) ?? 0 }
        : {}),
      ...(style.fontSize !== undefined ? { fontSize: style.fontSize } : {}),
      ...(style.color !== undefined ? { color: rgba(style.color) } : {}),
      ...(style.textDecoration !== undefined
        ? { decoration: parseTextDecoration(style.textDecoration) }
        : {}),
    })),
    ...(typeof inherited === "string" && parseTextDecoration(inherited)
      ? { ancestorDecoration: { decoration: parseTextDecoration(inherited) } }
      : {}),
  };
}

/** A token chip as the paint's run fields — the chip box and the token's text color · weight. */
function canvasRunChip(
  chip: CatalogTokenChip | undefined,
): Partial<SkiaTextRun> {
  if (!chip) return {};
  return {
    chip: {
      inset: chip.inset,
      borderWidth: chip.borderWidth,
      radius: chip.radius,
      ...(chip.background ? { fill: rgba(chip.background) } : {}),
      ...(chip.borderColor ? { stroke: rgba(chip.borderColor) } : {}),
    },
    ...(chip.color ? { color: rgba(chip.color) } : {}),
  };
}

/**
 * S2 체크리스트 §4.1 TokenField Phase 3 — a TokenInput's token runs → their chip (`catalogTokenChip`): the
 * TokenInput's size, its TokenField's disabled (the RAC Token's `data-disabled`), the color mode.
 */
function tokenInputChips(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): ((start: number, end: number) => CatalogTokenChip | undefined) | undefined {
  if (
    node.bindingId !== "tokeninput" ||
    typeof node.props.children !== "string"
  )
    return undefined;
  const tokens = catalogTokenRanges(node.props.children);
  if (tokens.length === 0) return undefined;
  let field = root.canvasInputs.get(node.parentId);
  while (field && root.typeOf(field) !== "TokenField")
    field = root.canvasInputs.get(field.parentId);
  const chip = catalogTokenChip(
    node.props.size,
    {
      isDisabled:
        field?.props.isDisabled === true ||
        field?.derivedProps?.isDisabled === true,
    },
    root.colorMode,
  );
  return (start, end) =>
    tokens.some((token) => token.start === start && token.end === end)
      ? chip
      : undefined;
}

/**
 * ADR-299 — a rule-drawn text (a Link) of range-formatted text: its runs on the rule's text node.
 * The rule's own line (the class CSS on the element — a span cannot remove it) draws under every run
 * like an ancestor's, unless the node's own decoration is `none` (written on the element, it turns
 * the rule's line off — `domBinding` keeps it there).
 */
function withRuleTextRuns(
  data: SkiaNodeData,
  node: CatalogConsumerNode,
  chipOf?: (start: number, end: number) => CatalogTokenChip | undefined,
): SkiaNodeData {
  if (!node.textRuns) return data;
  const attach = (item: SkiaNodeData): SkiaNodeData => {
    if (item.text) {
      const runs = canvasTextRuns(
        node,
        node.visual.textTransform as string,
        chipOf,
      );
      if (!runs) return item;
      const { decoration, ...text } = item.text;
      const ownOff = /^none\b/.test(String(node.visual.textDecoration ?? ""));
      return {
        ...item,
        text: {
          ...text,
          ...runs,
          ...(!runs.ancestorDecoration && decoration && !ownOff
            ? {
                ancestorDecoration: {
                  decoration,
                  color: text.decorationColor ?? text.color,
                  fontSize: text.fontSize,
                },
              }
            : {}),
        },
      };
    }
    return item.children
      ? { ...item, children: item.children.map(attach) }
      : item;
  };
  return attach(data);
}

/** A text leaf's text: the one RAC writes (the record's derived `children`), else its own. */
const textOf = (node: CatalogConsumerNode): unknown =>
  typeof node.derivedProps?.children === "string"
    ? node.derivedProps.children
    : node.props.children;

const bindings: Readonly<Record<string, Binding>> = {
  composite: containerWithAuthoredPaint,
  frame: containerWithAuthoredPaint,
  rectangle: box,
  group: containerWithAuthoredPaint,
  slot: containerWithAuthoredPaint,
  // ADR-251: a group's items wrapper — its DOM box is the group's own `div.*-items`, which takes
  // no authored paint, so the Canvas paints none either (layout box only).
  radioitems: container,
  checkboxitems: container,
  // ADR-256 Phase 3: a Checkbox's RAC button (`label` — its own element, the authored style inline):
  // a box for its indicator and text (the row is the Checkbox rule's).
  checkboxbutton: containerWithAuthoredPaint,
  colorswatchpickeritem: containerWithAuthoredPaint,
  // 열린 overlay 화살표는 withSticky에서 부모의 최종 placement로 그린다.
  overlayarrow: containerWithAuthoredPaint,
  // ADR-256 Phase 8c: a Disclosure's panel (its box = the content div — the Disclosure's part rule).
  disclosurepanel: containerWithAuthoredPaint,
  // ADR-256 Phase 9: a calendar's month block (`div.month`) and its header row are layout boxes
  // (no paint of their own — the calendar sheets give none); the cell template has no box (the grid
  // draws the cells); RAC's heading is its month's text (the record's derived `children`).
  calendarmonth: containerWithAuthoredPaint,
  calendarheader: containerWithAuthoredPaint,
  calendarcell: container,
  calendarheadercell: container,
  // (A date input's segment template: drawn by its DateInput — Decision 13.)
  datesegment: container,
  // (RAC's month · year pickers: no element — `display: contents`, their Select draws.)
  calendarmonthpicker: container,
  calendaryearpicker: container,
  // ADR-256 Phase 5g: RAC SubmenuTrigger has no element of its own (a layout box only — in a Menu
  // it rests in the closed popover).
  submenutrigger: container,
  // (S2 체크리스트 §9.3: S2 UnavailableMenuItemTrigger — the same: its help rests closed.)
  unavailablemenuitemtrigger: container,
  switchbutton: containerWithAuthoredPaint,
  radiobutton: containerWithAuthoredPaint,
  // A part its owner draws (toggle indicator, Disclosure chevron): painted from its
  // owner's rule (`ownerDrawnPartNodeData` — the binding stands for the record in the registration
  // loop only).
  checkboxindicator: container,
  radioindicator: container,
  switchindicator: container,
  // ADR-256 Phase 6g: RAC Autocomplete has no element — `display: contents` (its rule), so its
  // children are its parent's items; nothing of its own to paint.
  autocomplete: container,
  // ADR-314: S2 Skeleton has no element either (its rule's `display: contents`) — nothing to paint
  //   around its content. Empty, the Canvas alone shows its edit-only placeholder (사용자 결정 3 —
  //   `catalogEmptyDropSpot`; the DOM draws nothing).
  skeleton: (node, rect) =>
    catalogEmptyDropSpot("Skeleton", node.children.length)
      ? emptyDropSpot(node, rect)
      : container(node, rect),
  // S2 체크리스트 부록 D.2 (2026-11-24): S2 ImageCoordinator — no element either; the same drop spot
  //   empty. When its pictures show is the DOM's load behavior — the Canvas draws each as it has it.
  imagecoordinator: (node, rect) =>
    catalogEmptyDropSpot("ImageCoordinator", node.children.length)
      ? emptyDropSpot(node, rect)
      : container(node, rect),
  // ADR-314 Phase 4: S2 SkeletonCollection has no element (`display: contents`) — its Card template
  //   is the CardView's item, drawn once on the Canvas (the edit target; the Preview repeats it).
  skeletoncollection: container,
  // ADR-256 Phase 5h: RAC TreeItemContent has no element (a layout box for the row's flex line).
  treeitemcontent: container,
  box,
  icon: glyph,
  illustration: glyph,
  select: containerWithAuthoredPaint,
  combobox: containerWithAuthoredPaint,
  text: (node, rect, parent, wraps, suffix = "") => {
    const metrics = catalogTextMetrics(node, parent);
    const fontSize = metrics.fontSize;
    const inset = textInset(node);
    const slant = skiaFontSlant(metrics.fontStyle);
    const layoutWhiteSpace =
      wraps &&
      (!CATALOG_NOWRAP_TEXT_BINDINGS.has(node.bindingId ?? "") ||
        !catalogBindingKeepsOneLine(node))
        ? "normal"
        : "nowrap";
    return inlineTextPaint(
      {
        ...box(node, rect),
        type: "text",
        text: {
          // (A text RAC writes — a calendar's heading, a calendar picker's value — is the record's
          // derived `children`, ADR-256 Phase 9.)
          content: applyTextTransform(
            `${String(textOf(node) ?? "")}${textOf(node) ? suffix : ""}`,
            metrics.textTransform,
          ),
          fontFamilies: catalogFontFamilies(metrics.fontFamily),
          locale: metrics.locale,
          fontSize,
          ...(slant ? { fontStyle: slant } : {}),
          ...(metrics.letterSpacing !== undefined
            ? { letterSpacing: metrics.letterSpacing }
            : {}),
          ...(metrics.textAlign === "center" || metrics.textAlign === "right"
            ? { align: metrics.textAlign }
            : metrics.textAlign === "end"
              ? { align: "right" as const }
              : {}),
          // ADR-299 — a range-formatted text's runs carry the decoration (its own moves onto them;
          //  an ancestor's stays under every run).
          ...(canvasTextRuns(node, metrics.textTransform) ??
            (metrics.textDecoration !== undefined
              ? { decoration: parseTextDecoration(metrics.textDecoration) }
              : {})),
          ...skiaWordBreaks(metrics),
          // `text-overflow: ellipsis` shows on a box that clips its one line (CSS: overflow other
          // than visible + nowrap); the paragraph paints the ellipsis at the box width.
          ...(metrics.textOverflow === "ellipsis"
            ? {
                textOverflow: "ellipsis" as const,
                clipText: catalogOverflowClips(node.visual.overflow),
              }
            : {}),
          ...(metrics.fontWeight !== undefined
            ? { fontWeight: metrics.fontWeight }
            : {}),
          ...(metrics.lineHeight !== undefined
            ? { lineHeight: fontSize * metrics.lineHeight }
            : {}),
          color: rgba(metrics.color),
          // The text sits inside the box model's padding sides (and the border) — the sides the
          // layout (`styleOf`) and the DOM use. **Why (2026-10-14)**: inset 0 over the whole box drew a
          // padded Text's glyphs at the box edge while the Preview's sat `padding-left` in (the Button
          // label spill's sibling pattern).
          paddingLeft: inset.left,
          paddingTop: inset.top,
          maxWidth: Math.max(0, rect.width - inset.left - inset.right),
          // The layout's wrap decision: a leaf it kept on one line paints unwrapped; an authored
          // non-normal white-space (nowrap / pre …) is painted as declared.
          whiteSpace:
            metrics.whiteSpace === undefined || metrics.whiteSpace === "normal"
              ? layoutWhiteSpace
              : (metrics.whiteSpace as
                  "nowrap" | "pre" | "pre-wrap" | "pre-line"),
        },
      },
      rect,
    );
  },
  button: (node, rect, parent) => {
    // ADR-276: a Button's words are its Text child (`Button > Icon{icon} + Text{label}`, the
    // IconButton template) — the box draws no label of its own. (A quiet Select's trigger: the
    // Select rule's quiet box — `catalogQuietOwnerPaint`.)
    const painted = withQuietOwnerBox(node, rect, (own) =>
      bindings.text(own, rect, parent),
    );
    // S2 Button `isPending` (`buttonPending.ts`): the label stays laid out but is not shown, the
    // indeterminate circle sits at the centre in the label's color — the DOM's shared Button draws
    // the same after S2's delay; the Canvas shows the pending state at once.
    const pending = catalogButtonPending("Button", node.props);
    return {
      ...painted,
      text: { ...painted.text!, content: "" },
      ...(pending
        ? {
            children: [
              ...(painted.children ?? []),
              ...pendingCircleData(node, rect, painted.text!.color),
            ],
          }
        : {}),
    };
  },
  heading: (node, rect, parent, wraps) =>
    bindings.text(node, rect, parent, wraps),
  calendarheading: (node, rect, parent, wraps) =>
    bindings.text(node, rect, parent, wraps),
  label: (node, rect, parent, wraps, suffix) =>
    node.derivedProps?._fieldComposed === true
      ? container(node, rect)
      : bindings.text(node, rect, parent, wraps, suffix),
  description: (node, rect, parent, wraps) =>
    bindings.text(node, rect, parent, wraps),
  paragraph: (node, rect, parent, wraps) =>
    bindings.text(node, rect, parent, wraps),
  fielderror: (node, rect, parent, wraps) =>
    bindings.text(node, rect, parent, wraps),
  // (S2 체크리스트 §9.3: showing its value shape — S2 `renderValue` — it is the box of those nodes.)
  selectvalue: (node, rect, parent, wraps) =>
    node.derivedProps?._valueTemplate === true
      ? container(node, rect)
      : bindings.text(node, rect, parent, wraps),
};

/**
 * S2 Button `isPending`'s indeterminate circle as the button's internal children (`buttonPending.ts`
 * — the same two arcs the DOM's shared ProgressCircle draws): the track in the label's color at
 * S2's overlay alpha, the 270° indicator in the label's color, centred on the button box.
 */
function pendingCircleData(
  node: CatalogConsumerNode,
  rect: Rect,
  color: Float32Array,
): SkiaNodeData[] {
  const { diameter, strokeWidth, trackAlpha } = catalogButtonPendingIndicator(
    node.props.size,
  );
  const radius = diameter / 2 - strokeWidth / 2;
  const arc = (
    startAngle: number,
    sweepAngle: number,
    alpha: number,
    strokeCap: "butt" | "round",
  ): SkiaNodeData => ({
    type: "box",
    x: (rect.width - diameter) / 2,
    y: (rect.height - diameter) / 2,
    width: diameter,
    height: diameter,
    visible: true,
    box: { fillColor: Float32Array.of(0, 0, 0, 0), borderRadius: 0 },
    arc: {
      cx: diameter / 2,
      cy: diameter / 2,
      radius,
      startAngle,
      sweepAngle,
      strokeColor: Float32Array.of(
        color[0],
        color[1],
        color[2],
        color[3] * alpha,
      ),
      strokeWidth,
      strokeCap,
    },
  });
  return [arc(0, 360, trackAlpha, "butt"), arc(-90, 270, 1, "round")];
}

/** Binding ids with a product Canvas binding (census and consumers read this, not a copy). */
export const CATALOG_CANVAS_BINDING_IDS: ReadonlySet<string> = new Set(
  Object.keys(bindings),
);

/**
 * Part type → the owner rule primitive it paints in its own box (2026-10-04; the part relation
 * itself is `OWNER_DRAWN_PART_OWNERS`): a toggle's `*Indicator` runs the toggle's replace
 * primitive. (A Disclosure's chevron is its trigger's Icon node — ADR-256 Phase 8c.)
 */
const OWNER_DRAWN_PART_PRIMITIVES: Readonly<Record<string, string>> = {
  CheckboxIndicator: "checkbox",
  RadioIndicator: "radio",
  SwitchIndicator: "switch_toggle",
};
const OWNER_DRAWN_PART_OWNER_TYPES: ReadonlySet<string> = new Set(
  Object.values(OWNER_DRAWN_PART_OWNERS),
);

/**
 * The part child a node's rule paints in (an owned node saved before the part node has none:
 * the owner paints it itself) and the primitive it paints.
 */
function ownerDrawnPart(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): { readonly id: string; readonly primitive: string } | undefined {
  const type = root.typeOf(node);
  if (!OWNER_DRAWN_PART_OWNER_TYPES.has(type)) return undefined;
  // The part sits under the owner, or under the owner's RAC button (`OWNER_DRAWN_PART_HOSTS` —
  // ADR-256 Phase 3 `CheckboxField > CheckboxButton > indicator`).
  const visit = (
    ids: readonly string[],
    depth: number,
  ): { readonly id: string; readonly primitive: string } | undefined => {
    for (const id of ids) {
      const child = root.canvasInputs.get(id);
      if (!child) continue;
      const childType = root.typeOf(child);
      if (OWNER_DRAWN_PART_OWNERS[childType] === type)
        return { id, primitive: OWNER_DRAWN_PART_PRIMITIVES[childType] };
      // (A layout frame the author put around the part or the button passes it through — RAC's
      // contexts and the toggle's selectors reach through it, ADR-256 Phase 3 review m1.)
      const found =
        childType === "frame"
          ? visit(child.children, depth)
          : depth === 0 && OWNER_DRAWN_PART_HOSTS[childType] === type
            ? visit(child.children, 1)
            : undefined;
      if (found) return found;
    }
    return undefined;
  };
  return visit(node.children, 0);
}

/**
 * A part node its owner draws: the owner's rule primitive in the part's own box — the owner's
 * props, display state, variant and authored paint decide it, as they decide the DOM element. A
 * replace primitive (checkbox box · radio circle · switch track, `size.indicator`) is the owner's
 * whole rule paint.
 */
function ownerDrawnPartNodeData(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  rect: Rect,
): SkiaNodeData {
  // (Through the owner's RAC button — `OWNER_DRAWN_PART_HOSTS` — and the layout frames around the
  // part or the button: `catalogPartParent`.)
  const partParent = (record: CatalogConsumerNode) =>
    catalogPartParent(record, (id) => root.canvasInputs.get(id), root.typeOf);
  const parent = partParent(node);
  const owner =
    parent && OWNER_DRAWN_PART_HOSTS[root.typeOf(parent)]
      ? partParent(parent)
      : parent;
  if (!owner?.ruleId)
    throw new Error(`CATALOG_CANVAS_PART_OWNER_REQUIRED:${node.id}`);
  const primitive = OWNER_DRAWN_PART_PRIMITIVES[root.typeOf(node)];
  // The owner's input with every primitive (its part child is this node).
  const input = withoutOwnBox({
    ...ruleShapeInput(root, owner, rect),
    childPrimitive: undefined,
  });
  let data: SkiaNodeData;
  if (getSkiaPrimitiveMode(primitive) === "replace")
    data = catalogRuleNodeData(input);
  else
    throw new Error(`CATALOG_CANVAS_PART_PRIMITIVE_UNSUPPORTED:${primitive}`);
  return { ...data, elementId: node.id, x: rect.x, y: rect.y };
}

/**
 * A Gantt body cell's place in the Table's body (2026-12-05): its top from the body's top and the
 * body's height — the DOM draws the today line once down the body and the off days' hatch from the
 * body's top (`Table.css` `[data-gantt-body]`); a cell draws its slice (`tableTimelineShapes.ts`).
 * Layout boxes are parent-relative (a group row holds its child rows).
 */
function ganttBodyPlace(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): { bodyY: number; bodyHeight: number } | undefined {
  let y = 0;
  for (let at: CatalogConsumerNode | undefined = node; at;) {
    const parent = root.canvasInputs.get(at.parentId);
    const box = root.getGeometry([at.id]).get(at.id);
    if (!parent || !box) return undefined;
    y += box.y;
    if (root.typeOf(parent) === "TableBody") {
      const body = root.getGeometry([parent.id]).get(parent.id);
      return body ? { bodyY: y, bodyHeight: body.height } : undefined;
    }
    at = parent;
  }
  return undefined;
}

/**
 * A Gantt body part's list boundary handle (2026-12-06 — the Gantt root's 「Handle: Pill」): where the
 * list (the resizable task Column) ends, from the part's left — the DOM's pill on that boundary,
 * mid-body (`catalogGanttResizerSelectors`); the part draws its row's slice (`tableTimelineShapes.ts`).
 * None for a Line or a header part.
 */
function ganttHandlePlace(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  table: CatalogConsumerNode | undefined,
): { ganttHandleX: number } | undefined {
  // (The Gantt root's choice rides on its Table's view — `tableTimelineView` — so a change of it
  //  draws the cells again, as the other view values do.)
  const view = table?.props.catalogTimelineView;
  if (
    !table ||
    typeof view !== "string" ||
    !view.includes('"handleVariant":"pill"')
  )
    return undefined;
  const left = (id: string): number | undefined => {
    let x = 0;
    for (let at = root.canvasInputs.get(id); at;) {
      const box = root.getGeometry([at.id]).get(at.id);
      if (!box) return undefined;
      x += box.x;
      if (at.id === table.id) return x;
      at = root.canvasInputs.get(at.parentId);
    }
    return undefined;
  };
  const header = table.children
    .map((id) => root.canvasInputs.get(id))
    .find((child) => child && root.typeOf(child) === "TableHeader");
  const column = header?.children
    .map((id) => root.canvasInputs.get(id))
    .find(
      (child) =>
        child &&
        !child.hidden &&
        root.typeOf(child) === "Column" &&
        child.props.allowsResizing === true,
    );
  const columnBox = column && root.getGeometry([column.id]).get(column.id);
  const columnLeft = column && left(column.id);
  const partLeft = left(node.id);
  if (!columnBox || columnLeft === undefined || partLeft === undefined)
    return undefined;
  return { ganttHandleX: columnLeft + columnBox.width - partLeft };
}

/** The rule executor's input for a rule-backed node. */
function ruleShapeInput(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  rect: Rect,
): CatalogRuleShapeInput {
  const rule = root.runtime.graph.library.rules.get(node.ruleId!);
  if (!rule) throw new Error(`CATALOG_CANVAS_RULE_REQUIRED:${node.ruleId}`);
  const otpCode = node.derivedProps?._otpCode;
  const segments =
    node.bindingId === "dateinput"
      ? catalogDateInputPaintProps(root, node)
      : node.bindingId === "calendargrid"
        ? catalogCalendarGridPaintProps(root, node)
        : typeof otpCode === "string"
          ? {
              otpCode,
              otpLength: node.derivedProps?._otpLength,
              otpDisabled:
                node.derivedProps?._otpDisabled === true ||
                node.derivedProps?.isDisabled === true,
            }
          : undefined;
  // (A TreeItem whose row is its `TreeItemContent` — ADR-256 Phase 5h — leaves its chevron to the
  // content's `Button[slot=chevron]`, or to none.)
  const childPrimitive =
    ownerDrawnPart(root, node)?.primitive ??
    (catalogTreeItemContent(
      node,
      (id) => root.canvasInputs.get(id),
      root.typeOf,
    )
      ? "leading_icon"
      : undefined);
  // A TokenInput draws its own placeholder over its tag children: shown childless so its rule is
  // not a shell (`_hasChildren`). It takes no derived props.
  const shapeNode =
    node.bindingId === "tokeninput"
      ? { ...node, children: [] }
      : node.derivedProps
        ? { ...node, props: { ...node.props, ...node.derivedProps } }
        : node;
  const flexWords = segments ? undefined : root.flexWordsPlace(node.id, rect);
  return {
    node: shapeNode,
    ...(segments ? { paintProps: segments } : {}),
    ...(flexWords ? { paintProps: { _flexWords: flexWords } } : {}),
    ...(isGanttPart(node.props)
      ? (() => {
          const table = timelineOwner(node, (id) => root.canvasInputs.get(id));
          const body = ganttBodyPlace(root, node);
          return {
            paintProps: {
              table: table?.props,
              locale: root.environmentLocale,
              ...body,
              ...(body ? ganttHandlePlace(root, node, table) : {}),
            },
          };
        })()
      : {}),
    rect,
    rule,
    type: node.ruleId!,
    authoredVisual: catalogAuthoredVisual(root, node),
    state: catalogNodeState(node.displayState, root.state),
    theme: root.colorMode,
    ...(node.ruleId === "Chart" ? { locale: root.environmentLocale } : {}),
    singleLine: root.textKeptOnOneLine(node.id),
    truncates: inputTruncates(root, node, rule),
    ...(inputClips(root, node, rule) ? { clips: true } : {}),
    ...(childPrimitive ? { childPrimitive } : {}),
  };
}

/** The parts that hold a field's typed text. */
const ENTRY_TEXT_TYPES: ReadonlySet<string> = new Set(["Input", "TokenInput"]);

/**
 * A typed text painted at the width the layout measured for it: a Fit content field's box is exactly its
 * text, so a paint that measured again (SkParagraph rounds the width down, the line breaker's Canvas 2D reads
 * up to 1px wider) cut it to "…" or broke its line. A text that fits is one run; a wider one is cut or wraps.
 */
function withEntryTextWidth(
  data: SkiaNodeData,
  width: number | undefined,
): SkiaNodeData {
  if (width === undefined) return data;
  const text = data.text;
  if (text?.textOverflow === "ellipsis")
    data = { ...data, text: { ...text, intrinsicWidth: width } };
  else if (
    text?.whiteSpace === "pre-wrap" &&
    textFitsLine(width, text.maxWidth)
  )
    data = { ...data, text: { ...text, whiteSpace: "pre" } };
  return {
    ...data,
    ...(data.children
      ? {
          children: data.children.map((child) =>
            withEntryTextWidth(child, width),
          ),
        }
      : {}),
  };
}

/**
 * Whether a field's Input cuts its text with an ellipsis: the Input rule's `<input>` block says so (the
 * generated sheet's `text-overflow`). A TextArea's Input is a `<textarea>` — it wraps.
 */
function inputTruncates(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  rule: CatalogRuleShapeInput["rule"],
): boolean {
  if (root.typeOf(node) !== "Input") return false;
  const field = catalogFieldOfInput(
    node,
    (id) => root.canvasInputs.get(id),
    root.typeOf,
  );
  if (field && root.typeOf(field) === "TextArea") return false;
  const selectors = rule.structure?.composition?.rootSelectors as
    | Readonly<Record<string, { styles?: Readonly<Record<string, string>> }>>
    | undefined;
  return selectors?.["&:is(input)"]?.styles?.["text-overflow"] === "ellipsis";
}

/**
 * Whether a field's Input cuts its text at its box: a TextArea's — the Input rule's `<textarea>`
 * block says so (the generated sheet's `overflow`; the DOM scrolls what is cut, the Canvas draws
 * the top of it).
 */
function inputClips(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  rule: CatalogRuleShapeInput["rule"],
): boolean {
  if (root.typeOf(node) !== "Input") return false;
  const field = catalogFieldOfInput(
    node,
    (id) => root.canvasInputs.get(id),
    root.typeOf,
  );
  if (!field || root.typeOf(field) !== "TextArea") return false;
  const selectors = rule.structure?.composition?.rootSelectors as
    | Readonly<Record<string, { styles?: Readonly<Record<string, string>> }>>
    | undefined;
  const overflow = selectors?.["&:is(textarea)"]?.styles?.overflow;
  return overflow !== undefined && overflow !== "visible";
}

/**
 * ADR-259 Phase 2 — a prefix field's box (S2 `FieldGroup`): its control Group draws the Input rule's
 * box at the field's size and quiet state (the DOM: the Input rule's sheet on `.react-aria-FieldBox`);
 * the Input in it lays its own box down and starts its text at its edge (the DOM inlines the same,
 * `CATALOG_FIELD_BOX_INPUT_STYLE`). Any other node: its own rule input.
 */
function fieldBoxShapeInput(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  rect: Rect,
): CatalogRuleShapeInput {
  const get = (id: string) => root.canvasInputs.get(id);
  const box = catalogFieldBox(node, get, root.typeOf);
  if (box) {
    const rule = root.runtime.graph.library.rules.get("Input" as never);
    if (!rule) throw new Error("CATALOG_CANVAS_RULE_REQUIRED:Input");
    return {
      node: {
        ...node,
        props: {
          ...node.props,
          ...node.derivedProps,
          size: box.field.props.size ?? "M",
          variant: "default",
        },
      },
      rect,
      rule,
      type: "Input",
      authoredVisual: catalogAuthoredVisual(root, node),
      state: catalogNodeState(node.displayState, root.state),
      theme: root.colorMode,
    };
  }
  const input = ruleShapeInput(root, node, rect);
  if (!catalogFieldBoxOfInput(node, get, root.typeOf)) return input;
  // The Input laid into the box — its defaults there; what the author wrote on the Input wins (the
  // layout input and the DOM keep it too).
  const end = catalogFieldBoxInputEnd(node, get, root.typeOf);
  const start = catalogFieldBoxInputStart(node, get, root.typeOf);
  const authored = input.authoredVisual ?? {};
  const laid = Object.fromEntries(
    Object.entries({
      // (after a SearchField's glyph: S2 `text-to-visual`)
      paddingLeft: start ?? 0,
      paddingTop: 0,
      paddingBottom: 0,
      // (before a NumberField's steppers: `text-to-control` less the box's gap — S2)
      ...(end !== undefined ? { paddingRight: end } : {}),
      fill: "transparent",
      borderColor: "transparent",
      radius: 0,
      borderWidth: 0,
    }).filter(([key]) => authored[key] === undefined),
  );
  return {
    ...input,
    node: { ...input.node, visual: { ...input.node.visual, ...laid } },
    authoredVisual: { ...input.authoredVisual, ...laid },
  };
}

/** The node's box values a mark rule (`isSkiaMarkPrimitive`) must not take for its mark. */
const OWN_BOX_KEYS = [
  "fill",
  "backgroundColor",
  "borderColor",
  "borderWidth",
  "borderStyle",
  "radius",
] as const;

function withoutOwnBox(input: CatalogRuleShapeInput): CatalogRuleShapeInput {
  const authoredVisual = Object.fromEntries(
    Object.entries(input.authoredVisual).filter(
      ([key]) => !(OWN_BOX_KEYS as readonly string[]).includes(key),
    ),
  );
  return { ...input, authoredVisual };
}

/**
 * A mark (status dot · progress arc · checkbox · radio · switch) in the box its author painted: the DOM
 * puts an authored background · border on the root element and the mark keeps the rule's colors.
 */
function withOwnBox(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  rect: Rect,
  mark: SkiaNodeData,
): SkiaNodeData {
  const authored = catalogVisualWithBackground({
    visual: catalogAuthoredVisual(root, node),
  } as CatalogConsumerNode).visual;
  const own = Object.fromEntries(
    OWN_BOX_KEYS.filter((key) => authored[key] !== undefined).map((key) => [
      key,
      authored[key],
    ]),
  ) as CatalogConsumerNode["visual"];
  if (
    !Object.keys(own).length &&
    !node.fills?.length &&
    !CATALOG_SIDE_WIDTH_KEYS.some((key) => authored[key] !== undefined)
  )
    return mark;
  const {
    elementId: _id,
    presentationFillTargets: _fillTargets,
    ...inner
  } = mark;
  return {
    // (Its corner is the rule's where the author gave none — a Switch's `full`.)
    ...box({ ...node, visual: { radius: node.visual.radius, ...own } }, rect),
    clipChildren: mark.clipChildren,
    children: [{ ...inner, x: 0, y: 0 }],
  };
}

/** Canvas node data for a rule-backed node (`ruleShapes.ts`). */
function ruleNodeData(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  rect: Rect,
): SkiaNodeData {
  const input = fieldBoxShapeInput(root, node, rect);
  const isMark = skiaPrimitiveKeys(input.type).some(isSkiaMarkPrimitive);
  const mark = withRuleTextRuns(
    catalogRuleNodeData(isMark ? withoutOwnBox(input) : input),
    node,
    tokenInputChips(root, node),
  );
  const data = isMark ? withOwnBox(root, node, rect, mark) : mark;
  const content: SkiaNodeData[] = [];
  if (catalogButtonPending(root.typeOf(node), node.props))
    content.push(
      ...pendingCircleData(
        node,
        rect,
        rgba(catalogRuleTextColor(input) ?? "#000000"),
      ),
    );

  return {
    ...data,
    ...(content.length
      ? { children: [...(data.children ?? []), ...content] }
      : {}),
    x: rect.x,
    y: rect.y,
  };
}

/**
 * One node's Canvas data: its binding (or rule executor), the authored paint overlay
 * (`authoredStyle.ts`) and the resolved opacity — the same for the initial bind and a delta update.
 */
/**
 * ADR-297 후속 ⑥ — an authored background (fill · fill layers) is the box's background: the variant's
 * gradient (the definition's `backgroundImage` — S2 premium · genai) does not paint over it, as the
 * DOM writes `background-image: none` over the sheet (`domBinding.runtime.ts`). An authored image stays.
 */
function withoutCoveredGradient(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): CatalogConsumerNode {
  if (typeof node.visual.backgroundImage !== "string") return node;
  const authored = catalogAuthoredVisual(root, node, true);
  if (
    authored.backgroundImage !== undefined ||
    (authored.fill === undefined &&
      authored.backgroundColor === undefined &&
      !node.fills?.length)
  )
    return node;
  const { backgroundImage: _covered, ...visual } = node.visual;
  return { ...node, visual } as CatalogConsumerNode;
}

/**
 * A part whose paint its rule picks by a derived condition (`paintConditions.ts` — `isPicker` ·
 * `isSearchFieldPart`): a picker's trigger · value, a SearchField's clear button. The DOM reads
 * that branch from the sheet; the binding's own draw paints the record's resolved `visual` and
 * never meets it (2026-12-24: the clear button was the `primary` fill — a dark ellipse over its ×).
 */
function ruleDrawnPart(
  node: CatalogConsumerNode,
): "Button" | "SelectValue" | null {
  if (node.derivedProps?._pickerTrigger === true) return "Button";
  if (node.derivedProps?._pickerValue === true) return "SelectValue";
  // (The field marks its magnifier Icon too — the Button alone is the Button rule's.)
  return node.bindingId === "button" &&
    node.derivedProps?._searchFieldPart === true
    ? "Button"
    : null;
}

/** 파생 조건으로 칠하는 부품도 DOM과 같은 상태 트리를 읽고 Button pending 계약을 유지한다. */
function rulePartNodeData(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  original: CatalogConsumerNode,
  rect: Rect,
  type: "Button" | "SelectValue",
): SkiaNodeData {
  const input: CatalogRuleShapeInput = {
    node: { ...node, props: { ...node.props, ...node.derivedProps } },
    rule: activeComponentRulesTable()[type],
    type,
    rect,
    authoredVisual: catalogAuthoredVisual(root, original),
    state: catalogNodeState(node.displayState, root.state),
    theme: root.colorMode,
  };
  const data = catalogRuleNodeData(input);
  // The value's line height is the DOM's: its own, else its trigger's (`catalogTextMetrics` — the
  // `.react-aria-SelectValue` inherits the Button's). The rule shape carries none, so the
  // paragraph fell back to the font's natural height. Why (2026-11-09): since the picker draws
  // the value from its rule (71922bd0f), a trigger · value lineHeight edit reached the DOM only.
  const metrics =
    type === "SelectValue"
      ? catalogTextMetrics(original, root.canvasInputs.get(original.parentId))
      : undefined;
  const lineHeight =
    metrics?.lineHeight !== undefined
      ? metrics.fontSize * metrics.lineHeight
      : undefined;
  const children =
    lineHeight === undefined
      ? data.children
      : data.children?.map((child) =>
          child.text
            ? { ...child, text: { ...child.text, lineHeight } }
            : child,
        );
  return {
    ...data,
    ...(children ? { children } : {}),
    ...(catalogButtonPending(type, node.props)
      ? {
          children: [
            ...(children ?? []),
            ...pendingCircleData(
              node,
              rect,
              rgba(catalogRuleTextColor(input) ?? "#000000"),
            ),
          ],
        }
      : {}),
    x: rect.x,
    y: rect.y,
  };
}

function paintedNodeData(
  root: CatalogCompositionRoot,
  input: CatalogConsumerNode,
  layout: Rect,
  binding: Binding | undefined,
  parent: CatalogConsumerNode | undefined,
): SkiaNodeData {
  if (process.env.NODE_ENV === "development") docCounters.paintedNodeCalls += 1;
  // (The engine's box baseline is a layout output no painter reads — `sameRect` leaves it out, so a
  //  patch keeps a box whose baseline moved while its rect did not. Kept out of the node data, the
  //  patched scene is the fresh one: an ancestor of a header whose font size changed.)
  const { baseline: _baseline, ...rect } = layout;
  // ADR-314 Phase 3 — below a loading wrapped participant (a Badge's words, a Meter track's fill):
  //   S2 `visibility: hidden` — the box stays laid out, nothing drawn.
  if (input.derivedProps?._skeletonHidden === true)
    return hiddenNode(input, rect);
  // ADR-315 Phase 6 — inside a Cell its row above runs into (a merged Column): the box stays, nothing
  //   drawn (the DOM's `opacity: 0` — its text stays for a screen reader).
  if (input.derivedProps?._cellMergedContent === true)
    return hiddenNode(input, rect);
  // S2 체크리스트 §9.3 — S2 `EditableCell`'s edit button at rest: `visibility: hidden` (the row's
  //   hover · focus shows it in the DOM — the Canvas has no hover), its box laid out.
  if (input.derivedProps?._editButtonHidden === true)
    return hiddenNode(input, rect);
  // A tree item's paint is its row's (`catalogItemRowContent`): the column draws nothing — its
  //   opacity · transform would take the child rows along — and the row content draws the item's.
  const get = (id: string) => root.canvasInputs.get(id);
  if (catalogItemRowContent(input, get, root.typeOf))
    return {
      type: "container",
      elementId: input.id,
      ...rect,
      visible: true,
      clipChildren: catalogOverflowClips(input.visual.overflow),
    };
  if (
    parent &&
    catalogItemRowContent(parent, get, root.typeOf)?.id === input.id
  )
    return itemRowNodeData(root, input, rect, binding, parent);
  const row = catalogItemRowHeight(root, input);
  // (The box is painted as its row — its gradient · corner geometry too — and laid out whole.)
  const painted = row === undefined ? rect : { ...rect, height: row };
  const data = withSkeletonLook(
    root,
    input,
    painted,
    paintedNodeDataAtRest(root, input, painted, binding, parent),
  );
  return row === undefined
    ? data
    : { ...data, height: rect.height, paintHeight: row };
}

/** A tree item's row: the item's box paint and effects at the row's box, under what the row content
 *  draws itself (a SideNav row's current bar). */
function itemRowNodeData(
  root: CatalogCompositionRoot,
  content: CatalogConsumerNode,
  rect: Rect,
  binding: Binding | undefined,
  item: CatalogConsumerNode,
): SkiaNodeData {
  const own = paintedNodeDataAtRest(root, content, rect, binding, item);
  const itemBinding = bindingKey(item);
  const painted = withSkeletonLook(
    root,
    item,
    rect,
    paintedNodeDataAtRest(
      root,
      item,
      rect,
      itemBinding ? bindings[itemBinding] : undefined,
      root.canvasInputs.get(item.parentId),
    ),
  );
  return {
    ...painted,
    elementId: content.id,
    ...(own.children?.length
      ? { children: [...(painted.children ?? []), ...own.children] }
      : {}),
  };
}

/** A Table row holding child rows: they are laid out inside its box on the Canvas (RAC draws them
 *  as the next rows). A Tree's · SideNav's items draw through their row content instead. */
const ITEM_COLUMN_TYPES: ReadonlySet<string> = new Set(["Row"]);

/** The height of the row of an item that holds child items — the bottom of its other parts, plus the
 *  padding and border the engine lays below them (a Table row's line); undefined for any other node
 *  (its whole box is what it paints). */
export function catalogItemRowHeight(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): number | undefined {
  const type = root.typeOf(node);
  if (!ITEM_COLUMN_TYPES.has(type)) return undefined;
  const parts: string[] = [];
  let holdsItems = false;
  for (const id of node.children) {
    const child = root.canvasInputs.get(id);
    if (!child) continue;
    if (root.typeOf(child) === type) holdsItems = true;
    else parts.push(id);
  }
  if (!holdsItems || !parts.length) return undefined;
  const laid = JSON.parse(root.getAppliedLayoutInput(node.id) ?? "{}") as {
    paddingBottom?: string;
    borderBottom?: string;
  };
  // (A part's room under it is the row's too — a nested group row's cells keep their row line's
  //  pixel under them, `tableColumns.ts` `gap`: the row's paint covers it, as the DOM row's box.)
  const roomUnder = (id: string) =>
    parseFloat(
      (
        JSON.parse(root.getAppliedLayoutInput(id) ?? "{}") as {
          marginBottom?: string;
        }
      ).marginBottom ?? "",
    ) || 0;
  return (
    Math.max(
      ...[...root.getGeometry(parts)].map(
        ([id, part]) => part.y + part.height + roomUnder(id),
      ),
    ) +
    (parseFloat(laid.paddingBottom ?? "") || 0) +
    (parseFloat(laid.borderBottom ?? "") || 0)
  );
}

function paintedNodeDataAtRest(
  root: CatalogCompositionRoot,
  input: CatalogConsumerNode,
  rect: Rect,
  binding: Binding | undefined,
  parent: CatalogConsumerNode | undefined,
): SkiaNodeData {
  // (A value the generated sheet's `[data-*]` block draws for an owner-derived prop — a field's own
  //  Button at its size's corner over the S2 pill — under the authored writes:
  //  `catalogDerivedRestVisual`.)
  const rest = catalogDerivedRestVisual(root, input);
  const restored = Object.keys(rest).length
    ? ({
        ...input,
        visual: { ...input.visual, ...rest },
      } as CatalogConsumerNode)
    : input;
  const node = withoutCoveredGradient(
    root,
    catalogVisualWithBackground(restored),
  );
  const painted = paintedRestNode(root, node, input, rect, binding, parent);
  // (A rule-drawn box takes its corner from the rule's size and the authored layer — a derived
  //  block's corner reaches it here: a quiet Card's preview, S2 체크리스트 §9.3 (6-7).)
  return typeof rest.radius === "number" && painted.box
    ? { ...painted, box: { ...painted.box, borderRadius: rest.radius } }
    : painted;
}

function paintedRestNode(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  input: CatalogConsumerNode,
  rect: Rect,
  binding: Binding | undefined,
  parent: CatalogConsumerNode | undefined,
): SkiaNodeData {
  // (No element of its own in the DOM — a trigger wrapper, Autocomplete, Skeleton: a box paint, shadow
  //  or opacity written on it reaches nothing there.)
  const type = root.typeOf(node);
  if (catalogRuleElementless(type))
    return catalogEmptyDropSpot(type, node.children.length)
      ? emptyDropSpot(node, rect)
      : container({ ...node, visual: {} }, rect);
  const drawn = withOpacity(
    root,
    node,
    applyCatalogAuthoredPaint(
      withFontRelativeTransform(root, withStateBoxShadow(root, node, rect)),
      withDisclosureBorders(
        root,
        node,
        OWNER_DRAWN_PART_OWNERS[root.typeOf(node)]
          ? ownerDrawnPartNodeData(root, node, rect)
          : // (ADR-300: a SideNav row's chevron button is the `SideNavItem` rule's `all: unset`
            //  box — no Button paint; its glyph draws itself.)
            catalogSideNavChevronItem(
                node,
                (id) => root.canvasInputs.get(id),
                root.typeOf,
              )
            ? container(node, rect)
            : binding &&
                // (ADR-259 Phase 2: a prefix box Group draws the Input rule's box — not a Group's.)
                !catalogFieldBox(
                  node,
                  (id) => root.canvasInputs.get(id),
                  root.typeOf,
                )
              ? ruleDrawnPart(node)
                ? rulePartNodeData(
                    root,
                    node,
                    input,
                    rect,
                    ruleDrawnPart(node)!,
                  )
                : placeFlexWords(
                    binding(
                      node,
                      rect,
                      parent,
                      root.textWraps(node.id),
                      root.labelSuffix(node.id),
                    ),
                    root.flexWordsPlace(node.id, rect),
                    node,
                    rect.height,
                  )
              : ruleNodeData(root, node, rect),
      ),
      rect,
      root.colorMode,
      () => textColorOf(root, node),
    ),
  );
  return withOverflowClip(node, withPickerSpinner(root, node, rect, drawn));
}

/**
 * A loading picker's field spinner at rest (`pickerSpinner.ts`): before a Select trigger's chevron, or over a
 * ComboBox's input before its button — the ProgressCircle rule's own indeterminate mark.
 */
function withPickerSpinner(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  rect: Rect,
  data: SkiaNodeData,
): SkiaNodeData {
  if (
    typeof node.derivedProps?._pickerSpinner !== "number" ||
    node.derivedProps._pickerValue === true
  )
    return data;
  const rule = root.runtime.graph.library.rules.get("ProgressCircle" as never);
  if (!rule) return data;
  const { diameter, size, comboBoxEnd } = CATALOG_PICKER_SPINNER;
  const last = node.children[node.children.length - 1];
  const glyph =
    node.derivedProps._pickerTrigger === true && last !== undefined
      ? root.getGeometry([last]).get(last)
      : undefined;
  const mark = catalogRuleNodeData({
    node: {
      ...node,
      props: { size, isIndeterminate: true },
      derivedProps: undefined,
      visual: {},
      layout: {},
      sizing: {},
      children: [],
    } as unknown as CatalogConsumerNode,
    rect: { width: diameter, height: diameter },
    rule,
    type: "ProgressCircle",
    authoredVisual: {},
    theme: root.colorMode,
  });
  return {
    ...data,
    children: [
      ...(data.children ?? []),
      {
        ...mark,
        x: glyph
          ? glyph.x - node.derivedProps._pickerSpinner
          : rect.width -
            edgePixels(catalogBoxModel(node).borderWidth) -
            comboBoxEnd -
            diameter,
        y: (rect.height - diameter) / 2,
      },
    ],
  };
}

/** Boxes whose authored `color` the DOM does not write (`catalogDomStyle` — their Text carries its own). */
const COLORLESS_BOXES: ReadonlySet<string> = new Set([
  "frame",
  "group",
  "rectangle",
  "slot",
]);
const ownTextColor = (node: CatalogConsumerNode): unknown =>
  COLORLESS_BOXES.has(node.bindingId ?? "")
    ? undefined
    : (node.derivedProps?.color ?? node.visual.color);

/**
 * The node's CSS `color`: its own, else the nearest ancestor's (`color` inherits — the records hold
 * only a node's own), else the document's text color (`Body.css` `color: var(--fg)`).
 */
function textColorOf(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string {
  for (
    let at: CatalogConsumerNode | undefined = node;
    at;
    at = root.canvasInputs.get(at.parentId)
  ) {
    const color = ownTextColor(at);
    if (typeof color === "string" && color !== "inherit")
      return String(cssVarColor(color, root.colorMode));
  }
  return String(cssVarColor("var(--fg)", root.colorMode));
}

/** The descendants of `node` whose shadow draws in the text color they inherit from it. */
function inheritedColorShadows(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string[] {
  const found: string[] = [];
  const visit = (id: string) => {
    const child = root.canvasInputs.get(id);
    if (!child || ownTextColor(child) !== undefined) return;
    if (shadowsReadTextColor(child.visual)) found.push(id);
    child.children.forEach(visit);
  };
  node.children.forEach(visit);
  return found;
}

/**
 * ADR-314 Phase 3 — S2 Skeleton's loading look on the Canvas: the still frame (`rule/skeletonLook.ts`
 * — at rest the 300% gradient shows its `gray-100` end, one color). A text participant's words become
 * line boxes (`text.skeleton` — `nodeRendererText.ts`), a wrapped one (Icon · Badge · Meter track ·
 * Image · Avatar) a box of its own corner (an Icon's `sm`, an Avatar's circle) with its content
 * dropped, a StatusLight's dot `gray-200` and its words line boxes. The generated `CatalogSkeleton.css`
 * draws the same on the DOM.
 */
function withSkeletonLook(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  rect: Rect,
  data: SkiaNodeData,
): SkiaNodeData {
  if (node.derivedProps?.isSkeleton !== true || !data.visible) return data;
  const type = root.typeOf(node);
  const look = CATALOG_SKELETON_LOOK_OF[type];
  if (!look) return data;
  const tokenColor = (ref: TokenRef) => rgba(resolveToken(ref, root.colorMode));
  const fill = tokenColor(CATALOG_SKELETON_LOOK.fill);
  const radius = Number(resolveToken(CATALOG_SKELETON_LOOK.radius, "light"));
  const lines = (shape: SkiaNodeData): SkiaNodeData =>
    shape.text
      ? { ...shape, text: { ...shape.text, skeleton: { color: fill, radius } } }
      : shape;
  if (look === "text")
    return { ...lines(data), children: data.children?.map(lines) };
  if (look === "statusLight") {
    const dot = tokenColor(CATALOG_SKELETON_LOOK.statusLight);
    return {
      ...data,
      children: data.children?.map((shape) =>
        shape.text
          ? lines(shape)
          : shape.type === "box" && shape.box
            ? { ...shape, box: { ...shape.box, fillColor: dot } }
            : shape,
      ),
    };
  }
  const {
    text: _text,
    iconPath: _iconPath,
    image: _image,
    children: _children,
    presentationFillTargets: _fills,
    presentationTextTargets: _texts,
    presentationTextMetricTargets: _metrics,
    ...rest
  } = data;
  return {
    ...rest,
    type: "box",
    box: {
      ...data.box,
      fillColor: fill,
      borderRadius:
        look === "icon"
          ? radius
          : type === "Avatar"
            ? Math.min(rect.width, rect.height) / 2
            : (data.box?.borderRadius ?? 0),
    },
  };
}

/**
 * The rule's state-tree elevation (`catalogStateBoxShadow` — the generated sheet's `box-shadow` for
 * this node's state) as the record's shadow when the document wrote none, so the authored paint
 * draws it as it draws a `containerStyles` one. A `none` matters only over such a container shadow.
 */
/**
 * An authored transform's `em` · `ch` · `ex` at the node's own font size, as the DOM's element resolves
 * them (`fontRelativeLengths.ts` — the Canvas converter reads them against 16).
 */
function withFontRelativeTransform(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): CatalogConsumerNode {
  const transform = node.visual.transform;
  if (typeof transform !== "string") return node;
  const resolved = catalogResolveFontRelativeText(
    transform,
    root.fontSizeOf(node),
  );
  return resolved === transform
    ? node
    : { ...node, visual: { ...node.visual, transform: resolved } };
}

function withStateBoxShadow(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  rect: Rect,
): CatalogConsumerNode {
  if (node.visual.boxShadow !== undefined || !node.ruleId) return node;
  const rule = root.runtime.graph.library.rules.get(node.ruleId);
  const part =
    rule?.structure?.stateStyles?.boxShadow === undefined
      ? ownerPartShadow(root, node)
      : undefined;
  if (rule?.structure?.stateStyles?.boxShadow === undefined && !part)
    return node;
  const value = part
    ? catalogStateBoxShadow(ruleShapeInput(root, part.owner, rect), part.tree)
    : catalogStateBoxShadow(ruleShapeInput(root, node, rect));
  if (
    value === undefined ||
    (value === "none" &&
      resolveEffectiveBoxShadow(node.ruleId, undefined, root.colorMode) ===
        undefined)
  )
    return node;
  return {
    ...node,
    visual: {
      ...node.visual,
      boxShadow: resolveCatalogShadowSource(value, root.colorMode),
    },
  } as CatalogConsumerNode;
}

/**
 * ADR-303 (리뷰 round 3 m1) — the nearest ancestor whose rule gives `node` an owner-state shadow
 * (`catalogOwnerPartShadowTree` — the DOM's descendant rule under that owner's state).
 */
function ownerPartShadow(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): { owner: CatalogConsumerNode; tree: unknown } | undefined {
  const rules = root.runtime.graph.library.rules;
  const type = root.typeOf(node);
  if (!catalogOwnerPartShadowTypes(rules).has(type)) return undefined;
  for (
    let up = root.canvasInputs.get(node.parentId);
    up;
    up = root.canvasInputs.get(up.parentId)
  ) {
    const owner = up.ruleId ? rules.get(up.ruleId) : undefined;
    const tree = owner && catalogOwnerPartShadowTree(owner, type);
    if (tree !== undefined) return { owner: up, tree };
  }
  return undefined;
}

/** The parts under `owner` that take its state shadow (they repaint with it — their record is unchanged). */
function ownerPartShadowParts(
  root: CatalogCompositionRoot,
  owner: CatalogConsumerNode,
): string[] {
  const rule = owner.ruleId
    ? root.runtime.graph.library.rules.get(owner.ruleId)
    : undefined;
  if (!rule?.partStateStyles) return [];
  const types = [
    ...catalogOwnerPartShadowTypes(root.runtime.graph.library.rules),
  ].filter((type) => catalogOwnerPartShadowTree(rule, type) !== undefined);
  if (!types.length) return [];
  const parts: string[] = [];
  const visit = (id: string) => {
    const child = root.canvasInputs.get(id);
    if (!child) return;
    if (types.includes(root.typeOf(child))) parts.push(child.id);
    child.children.forEach(visit);
  };
  owner.children.forEach(visit);
  return parts;
}

/** The records under the drawn page roots (a page-filtered bind owns only these). */
function subtreeInputs(
  root: CatalogCompositionRoot,
  rootIds: readonly string[],
): ReadonlyMap<string, CatalogConsumerNode> {
  const inputs = new Map<string, CatalogConsumerNode>();
  const visit = (id: string) => {
    if (inputs.has(id)) return;
    const node = root.canvasInputs.get(id);
    if (!node) throw new Error(`CATALOG_CANVAS_ROOT_REQUIRED:${id}`);
    inputs.set(id, node);
    node.children.forEach(visit);
  };
  rootIds.forEach(visit);
  return inputs;
}

/**
 * An open modal's backdrop: the viewport-sized scrim under the overlay (the Modal rule's underlay —
 * `_modalUnderlay`, the DOM `ModalOverlay` paints the same), then the overlay itself.
 */
function withModalBackdrop(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  data: SkiaNodeData,
  given: SkiaNodeData,
): SkiaNodeData {
  const place = root.getOverlayPlacement(node.id);
  const underlay = node.derivedProps?._modalUnderlay;
  if (!place || typeof underlay !== "string") return data;
  const backdrop = specShapesToSkia(
    [
      {
        type: "rect",
        id: "bg",
        x: 0,
        y: 0,
        width: "auto",
        height: "auto",
        fill: underlay,
      },
    ],
    colorMode,
    root.viewport.width,
    root.viewport.height,
  );
  return {
    ...data,
    type: "container",
    box: undefined,
    effects: undefined,
    pointerBounds: {
      x: -place.x,
      y: -place.y,
      width: root.viewport.width,
      height: root.viewport.height,
    },
    children: [
      // (Named: an illustration is not measured by it — ADR-311.)
      { ...backdrop, x: -place.x, y: -place.y, part: SCRIM_PART },
      { ...given, x: 0, y: 0, elementId: undefined },
    ],
  };
}

/** The chevron path of an overlay arrow pointing back at its trigger, by the overlay's final placement. */
const OVERLAY_ARROW_PATH: Readonly<
  Record<string, (size: number, half: number) => string>
> = {
  bottom: (size, half) => `M0 ${size} L${half} ${half} L${size} ${size}`,
  left: (size, half) => `M0 0 L${half} ${half} L0 ${size}`,
  right: (size, half) => `M${size} 0 L${half} ${half} L${size} ${size}`,
};
const overlayArrowTop = (size: number, half: number) =>
  `M0 0 L${half} ${half} L${size} 0`;

/**
 * An open overlay's arrow, drawn at its parent overlay's final placement in its overlay's surface
 * paint (`catalogOverlayArrowPaint` — the DOM svg reads the same derived values).
 */
function withOverlayArrow(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  data: SkiaNodeData,
): SkiaNodeData {
  const place = root.getOverlayPlacement(node.parentId);
  const fill = node.derivedProps?._arrowFill;
  if (!place?.arrow || typeof fill !== "string") return data;
  const stroke = node.derivedProps?._arrowStroke;
  const size = place.arrow.size;
  const d = (OVERLAY_ARROW_PATH[place.placement] ?? overlayArrowTop)(
    size,
    size / 2,
  );
  const paint = specShapesToSkia(
    [
      {
        type: "path",
        id: "arrow",
        x: 0,
        y: 0,
        width: size,
        height: size,
        d,
        fill,
        ...(typeof stroke === "string"
          ? {
              stroke,
              strokeWidth: Number(node.derivedProps?._arrowStrokeWidth),
            }
          : {}),
      },
    ],
    colorMode,
    size,
    size,
  );
  return { ...data, children: [paint] };
}

/**
 * ADR-326 Phase 5 — a Cascader's open screen paint (판독 1 #2 · #7 · 수리 검증 #3 · Stop 판독):
 * - an open `tree` item (or a `drill` level's own row) paints nothing itself: its row is a scene node
 *   of its own (`cascaderRowNode` — its box, effects, opacity and transform, one layer over its row
 *   parts) and its items' rows stand beside that node, untouched by it (the DOM's RAC rows are flat).
 * - a `drill` path item (`pass` — `display: contents`) paints, dims and moves nothing: the DOM has no
 *   row for it.
 * - an open branch's glyph turns 90° about its centre (the rule's `[data-expanded]` turn) — unless
 *   the author wrote a transform (`none` too): the DOM's inline style wins over the sheet's turn.
 */
function withCascaderPaint(
  node: CatalogConsumerNode,
  data: SkiaNodeData,
): SkiaNodeData {
  const state = node.derivedProps?._cascaderRow;
  if (state === "pass" || cascaderRowOf(node))
    return {
      ...data,
      box: undefined,
      effects: undefined,
      transform: undefined,
      clipPath: undefined,
    };
  if (
    node.derivedProps?._glyphTurned === true &&
    node.visual.transform === undefined
  ) {
    const turn = parseTransform("rotate(90deg)");
    if (turn)
      return {
        ...data,
        transform: applyTransformOrigin(turn, data.width / 2, data.height / 2),
      };
  }
  return data;
}

/** The id suffix of an open Cascader item's row (`cascaderOpenSplit`'s composed part). */
const CASCADER_ROW_PART = "::part:cascader-row";

/** An open Cascader item's row scene node id — undefined for any other record. */
function cascaderRowOf(node: CatalogConsumerNode): string | undefined {
  return node.derivedProps?._cascaderRow === "open" && !node.hidden
    ? `${node.id}${CASCADER_ROW_PART}`
    : undefined;
}

/** A record's scene children: an open item's row node, then its items' rows (its parts are the row's). */
function catalogSceneChildIds(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): readonly string[] {
  const row = cascaderRowOf(node);
  if (!row) return node.children;
  return [
    row,
    ...node.children.filter((id) => {
      const child = root.canvasInputs.get(id);
      return !!child && root.typeOf(child) === "CascaderItem";
    }),
  ];
}

/** An open item's row parts — the row node's scene children. */
function cascaderRowParts(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): readonly string[] {
  return node.children.filter((id) => {
    const child = root.canvasInputs.get(id);
    return !!child && root.typeOf(child) !== "CascaderItem";
  });
}

/** The row node a record sits in (an open item's part) — undefined for any other record. */
function cascaderRowParent(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): string | undefined {
  if (root.typeOf(node) === "CascaderItem") return undefined;
  const item = root.canvasInputs.get(node.parentId);
  return item ? cascaderRowOf(item) : undefined;
}

/** A record's scene rect: a row part's is its row node's (the layout's adds the row's offset in the item). */
function catalogSceneRect<T extends { x: number; y: number }>(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  rect: T,
): T {
  const row = cascaderRowParent(root, node);
  if (!row) return rect;
  const box = root.getGeometry([row]).get(row);
  return box ? { ...rect, x: rect.x - box.x, y: rect.y - box.y } : rect;
}

/**
 * An open item's row node paint: the item's own box, effects (its opacity among them — one layer over
 * the row's parts, as the DOM's row element) and transform, at the row's place.
 */
export function catalogCascaderRowData(
  root: CatalogCompositionRoot,
  item: CatalogConsumerNode,
): SkiaNodeData | undefined {
  const row = cascaderRowOf(item);
  const box = row && root.getGeometry([row]).get(row);
  if (!row || !box) return undefined;
  const rect = root.getGeometry([item.id]).get(item.id);
  if (!rect) return undefined;
  const bindingId = bindingKey(item);
  const own = paintedNodeData(
    root,
    item,
    { ...rect, width: box.width, height: box.height },
    bindingId ? bindings[bindingId] : undefined,
    root.canvasInputs.get(item.parentId),
  );
  return {
    type: "box",
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    visible: own.visible,
    ...(own.box ? { box: own.box } : {}),
    ...(own.effects ? { effects: own.effects } : {}),
    ...(own.transform ? { transform: own.transform } : {}),
  } as SkiaNodeData;
}

/** Whether the scene draws a record as hidden (it and its subtree skipped). */
function catalogCanvasHidden(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  memo = new Map<string, boolean>(),
): boolean {
  const path: string[] = [];
  let hidden = false;
  for (
    let cursor: CatalogConsumerNode | undefined = node;
    cursor;
    cursor = root.canvasInputs.get(cursor.parentId)
  ) {
    const cached = memo.get(cursor.id);
    if (cached !== undefined) {
      hidden = cached;
      break;
    }
    path.push(cursor.id);
    if (
      // (Presence or `display: none` — a width's hidden part, the App header's phone menu. The
      //  engine gives it a 0 × 0 box, which still draws its glyphs and text.)
      !catalogParticipatesInLayout(cursor) ||
      cursor.derivedProps?._pendingHidden === true ||
      cursor.derivedProps?._selectionMarkHidden === true ||
      // (ADR-326 Phase 5 — a `tree` Cascader leaf's chevron: its room, undrawn.)
      cursor.derivedProps?._glyphRoomOnly === true ||
      root.tagRowCollapsed(cursor.id) ||
      root.breadcrumbCollapsed(cursor.id)
    ) {
      hidden = true;
      break;
    }
  }
  for (const id of path) memo.set(id, hidden);
  return hidden;
}

/**
 * A record's Canvas paint as the scene draws it at rest (`paintedNodeData` — its binding or its
 * rule), for the G3 harnesses that hold it against the Preview DOM (ADR-300): hidden (not drawn)
 * when it or an ancestor is hidden, as the scene skips that subtree. Unscrolled — no scrollbar
 * or sticky offset (the scene's scroll table adds those). Computed without the paint memo
 * (`catalogWithoutPaintMemo` — the independent oracle of ADR-319 G1).
 */
export function catalogCanvasNodeData(
  root: CatalogCompositionRoot,
  id: string,
): SkiaNodeData {
  const node = root.canvasInputs.get(id);
  const rect = root.getGeometry([id]).get(id);
  if (!node || !rect) throw new Error(`CATALOG_CANVAS_LAYOUT_REQUIRED:${id}`);
  if (catalogCanvasHidden(root, node)) return hiddenNode(node, rect);
  const bindingId = bindingKey(node);
  return catalogWithoutPaintMemo(() =>
    withCascaderPaint(
      node,
      paintedNodeData(
        root,
        node,
        rect,
        bindingId ? bindings[bindingId] : undefined,
        root.canvasInputs.get(node.parentId),
      ),
    ),
  );
}

/**
 * S2 Disclosure: its top · bottom border as the box's side strokes (`catalogDisclosureBorders` —
 * the sheet's `border-top` · `border-bottom`; the engine lays them out, `styleOf`). An authored
 * border paints over it (`applyCatalogAuthoredPaint`).
 */
function withDisclosureBorders(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  data: SkiaNodeData,
): SkiaNodeData {
  if (root.typeOf(node) !== "Disclosure") return data;
  const props = { ...node.props, ...node.derivedProps };
  const borders = catalogDisclosureBorders({
    quiet: props.isQuiet === true,
    inGroup: props._inGroup === true,
    last: props._lastChild === true,
  });
  if (!borders || (!borders.top && !borders.bottom)) return data;
  const authored = catalogAuthoredVisual(root, node);
  const all = authored.borderWidth;
  const [top, right, bottom, left] = (
    [borders.top, 0, borders.bottom, 0] as const
  ).map((rule, side) =>
    snapBorderWidth(
      Number(authored[CATALOG_SIDE_WIDTH_KEYS[side]] ?? all ?? rule),
    ),
  );
  return {
    ...data,
    box: {
      fillColor: Float32Array.of(0, 0, 0, 0),
      borderRadius: 0,
      ...data.box,
      strokeColor: rgba(
        cssVarColor(authored.borderColor ?? borders.color, root.colorMode),
      ),
      strokeWidth: Math.max(top, right, bottom, left),
      strokeWidths:
        top === right && right === bottom && bottom === left
          ? undefined
          : [top, right, bottom, left],
      strokeStyle: (authored.borderStyle ?? "solid") as "solid",
    },
  };
}

/**
 * Every overflow but `visible` clips the children (CSS) — a rule-backed node too (its definition
 * carries the rule box's overflow: ListBox, Menu …), to its padding box: inside the border the layout
 * gave each side (`styleOf`), painted or not — a primary Card's border is transparent, so no stroke
 * carries it. A Disclosure's own sides (`catalogDisclosureBorders`) are the painted ones.
 */
function withOverflowClip(
  node: CatalogConsumerNode,
  data: SkiaNodeData,
): SkiaNodeData {
  if (!data.visible || !catalogOverflowClips(node.visual.overflow)) return data;
  const uniform = catalogBoxModel(node).borderWidth;
  const own = uniform === undefined ? data.box?.strokeWidths : undefined;
  const [top, right, bottom, left] = CATALOG_SIDE_WIDTH_KEYS.map((key, side) =>
    snapBorderWidth(
      node.visual[key] !== undefined
        ? Number(node.visual[key])
        : (own?.[side] ?? edgePixels(uniform)),
    ),
  );
  const even = top === right && right === bottom && bottom === left;
  const inset =
    even && top === 0
      ? undefined
      : even
        ? top!
        : ([top, right, bottom, left] as SideWidths);
  // (The words the rule draws are the box's content as its child nodes are — a Select's value ran over
  //  its chevron: `text-overflow` moves nothing in a flex box, its `overflow` still cuts.)
  const clip = (item: SkiaNodeData) => {
    if (item.text) {
      item.text.clipText = true;
      if (inset !== undefined) item.text.clipTextInset = inset;
    }
    // (In this box: a Badge's words are cut at their own item — `placeFlexWords`.)
    for (const child of item.children ?? [])
      if (
        child.x === 0 &&
        child.y === 0 &&
        child.width === data.width &&
        child.height === data.height
      )
        clip(child);
  };
  clip(data);
  return {
    ...data,
    clipChildren: true,
    ...(inset === undefined ? {} : { clipBorderInset: inset }),
  };
}

/** The scroll/auto box's end padding and border: the scroll range reaches past them. */
function scrollEnd(node: CatalogConsumerNode): {
  right: number;
  bottom: number;
} {
  const model = catalogBoxModel(node);
  const px = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value) ? value : 0;
  const border = snapBorderWidth(px(model.borderWidth));
  return {
    right: px(model.padding?.right) + border,
    bottom: px(model.padding?.bottom) + border,
  };
}

function bindingKey(node: CatalogConsumerNode): string | undefined {
  return (
    node.bindingId ??
    (node.definitionMode === "composite" ? "composite" : undefined)
  );
}

function chromeText(
  id: string,
  rect: Rect,
  content: string,
  chrome: SlotChromeInput,
): SkiaNodeData {
  return {
    type: "text",
    elementId: id,
    ...rect,
    visible: true,
    box: { fillColor: rgba(undefined), borderRadius: 0 },
    text: {
      content,
      fontFamilies: ["Pretendard"],
      fontSize: chrome.fontSize,
      lineHeight: chrome.fontSize * chrome.lineHeight,
      color: rgba("#000000"),
      paddingLeft: 0,
      paddingTop: 0,
      maxWidth: rect.width,
      whiteSpace: id === chrome.descriptionId ? "pre" : "nowrap",
    },
  };
}

/**
 * A TagList's `ActionGroup` button box — a collapsed list's "Show all (N)" or its group's
 * `groupActionLabel` (`CatalogCompositionRoot.settleTagRows` — the DOM's quiet
 * `.react-aria-ActionButton`: S2's quiet ActionButton, `neutral-content` text, no fill at rest).
 */
function tagShowAllData(showAll: CatalogTagShowAll, rect: Rect): SkiaNodeData {
  const inset = (value: number) => value + showAll.borderWidth;
  return {
    type: "text",
    elementId: showAll.id,
    ...rect,
    visible: true,
    box: { fillColor: rgba(undefined), borderRadius: showAll.radius },
    text: {
      content: showAll.text,
      fontFamilies: catalogFontFamilies(showAll.typography.fontFamily),
      locale: showAll.typography.locale,
      fontSize: showAll.fontSize,
      fontWeight: showAll.fontWeight,
      lineHeight: showAll.fontSize * showAll.lineHeight,
      // (The ActionButton rule's resting quiet color in the bind's color mode — the sheet's
      // `var(--neutral-content)`.)
      color: rgba(
        resolveToken(
          "{color.neutral-content}" as TokenRef,
          colorMode,
        ) as string,
      ),
      paddingLeft: inset(showAll.paddingX),
      paddingTop: inset(showAll.paddingY),
      maxWidth: rect.width - 2 * inset(showAll.paddingX),
      whiteSpace: "nowrap",
    },
  };
}

/**
 * A collapsed Breadcrumbs' folder menu crumb (`CatalogCompositionRoot.settleBreadcrumbs` — S2
 * `BreadcrumbMenu`, the DOM's `.breadcrumb-menu`): the quiet ActionButton (no fill at rest) with the
 * folder glyph centered in its square (`neutral`), then the first crumb's separator glyph.
 */
function breadcrumbMenuData(
  menu: CatalogBreadcrumbMenu,
  rect: Rect,
): SkiaNodeData {
  const { button, glyph } = CATALOG_BREADCRUMB_MENU;
  const glyphOf = (name: string, frame: Rect, color: string): SkiaNodeData => {
    const data = getIconData(name, "lucide", "M");
    if (!data)
      throw new Error(`CATALOG_CANVAS_GLYPH_REQUIRED:${menu.id}:${name}`);
    return {
      type: "icon_path",
      ...frame,
      visible: true,
      iconPath: {
        paths: data.paths,
        circles: data.circles,
        viewBoxSize: data.viewBoxSize,
        filled: data.filled,
        cx: frame.width / 2,
        cy: frame.height / 2,
        size: frame.width,
        strokeColor: rgba(color),
        strokeWidth: 2,
      },
    };
  };
  const side = menu.separator.size;
  return {
    type: "box",
    elementId: menu.id,
    ...rect,
    visible: true,
    box: { fillColor: rgba(undefined), borderRadius: 0 },
    children: [
      glyphOf(
        menu.icon,
        {
          x: (button - glyph) / 2,
          y: (rect.height - glyph) / 2,
          width: glyph,
          height: glyph,
        },
        "var(--fg)",
      ),
      glyphOf(
        menu.separator.iconName,
        { x: button, y: (rect.height - side) / 2, width: side, height: side },
        menu.separator.color,
      ),
    ],
  };
}

/**
 * ADR-315 Phase 4 증분 6 — a sorted Column's sort mark in its content wrapper's mark part
 * (`catalogSortMarkOf` — the DOM's `CatalogSortIndicator`): S2's sort arrow (16, the header's
 * color) and, in a sort of several columns, the order mark after it (12px, its digits from the
 * start of the fixed advance — `CATALOG_SORT_MARK`).
 */
function sortMarkData(
  root: CatalogCompositionRoot,
  id: string,
  wrapper: CatalogConsumerNode,
  rect: Rect,
): SkiaNodeData {
  const mark = catalogSortMarkOf(wrapper)!;
  const { arrow, orderGap, orderFont: size } = CATALOG_SORT_MARK;
  // (The DOM's arrow is `currentColor` — the header's color, the one its name Text paints in.)
  const name = wrapper.children
    .map((child) => root.canvasInputs.get(child))
    .find((child) => child?.bindingId === "text");
  const color = rgba(
    wrapper.visual.color ??
      name?.visual.color ??
      wrapper.inheritedText?.color ??
      "#000000",
  );
  const glyph = getIconData(
    mark.direction === "ascending" ? "arrow-up" : "arrow-down",
    "lucide",
    "M",
  );
  if (!glyph) throw new Error(`CATALOG_CANVAS_GLYPH_REQUIRED:${id}`);
  const children: SkiaNodeData[] = [
    {
      type: "icon_path",
      x: 0,
      y: (rect.height - arrow) / 2,
      width: arrow,
      height: arrow,
      visible: true,
      iconPath: {
        paths: glyph.paths,
        circles: glyph.circles,
        viewBoxSize: glyph.viewBoxSize,
        filled: glyph.filled,
        cx: arrow / 2,
        cy: arrow / 2,
        size: arrow,
        strokeColor: color,
        strokeWidth: 2,
      },
    },
  ];
  if (mark.order !== undefined) {
    const width = rect.width - arrow - orderGap;
    const family =
      wrapper.visual.fontFamily ?? wrapper.inheritedText?.fontFamily;
    // (Placed by its padding in the mark's box, from its start as the DOM's — the internal text
    //  children's way, `specShapeConverter`. A centred `nowrap` child drew ~9px right of its band
    //  (live 2026-11-20) — the digit box is its advance, so the start is the DOM's place.)
    children.push({
      type: "text",
      x: 0,
      y: 0,
      width: rect.width,
      height: rect.height,
      visible: true,
      text: {
        content: String(mark.order),
        fontFamilies: catalogFontFamilies(
          typeof family === "string" ? family : undefined,
        ),
        fontSize: size,
        lineHeight: size,
        color,
        fontVariant: "tabular-nums",
        paddingLeft: arrow + orderGap,
        paddingTop: (rect.height - size) / 2,
        maxWidth: width,
        whiteSpace: "nowrap",
      },
    });
  }
  return {
    type: "box",
    elementId: id,
    ...rect,
    visible: true,
    box: { fillColor: rgba(undefined), borderRadius: 0 },
    children,
  };
}

/** Result of applying the subscribed per-node deltas to the bound command stream. */
export type CatalogCanvasUpdate =
  | {
      readonly status: "patched";
      /** Nodes whose Skia data was re-derived and re-registered. */
      readonly rebound: readonly string[];
      /** Nodes whose engine rect differs from the bound rect after the edit. */
      readonly geometryChanged: readonly string[];
      /** Layout results read from the engine (node ids) to find the changed region. */
      readonly geometryQueries: number;
      /** Top-most subtree roots whose commands were rebuilt and spliced. */
      readonly patchRoots: readonly string[];
      /** Subtree command builds (one per patch root; never the whole scene). */
      readonly subtreeBuilds: number;
      /** Scene nodes the subtree builds visited. */
      readonly subtreeNodeVisits: number;
      /** Commands spliced into the stream (and own commands of ancestors rewritten in place). */
      readonly commandWrites: number;
      /** ADR-264: subtrees placed without being recorded again (moved, or under a new context). */
      readonly translated: readonly string[];
      /**
       * ADR-269 (r1 H2): owners whose property node changed (a scroll position) since the last
       * update — nothing recorded again, the area still draws again.
       */
      readonly propertyChanged: readonly string[];
      /**
       * ADR-263 Phase 3: the scene area the splices changed (old ∪ new hit bounds of every patched
       * subtree) — absent when a patched subtree paints outside its hit bounds before or after
       * (a shadow, outline or transform) or nothing was spliced: the content draws in full.
       */
      readonly damage?: BoundingBox;
    }
  | {
      /**
       * The delta changes what the patch path does not own (structure, a geometry change that
       * reaches the scene root, Slot chrome/inheritance or Slot geometry, binding id, or a
       * rejected splice). The caller disposes and binds
       * again; the binding never silently keeps a stale stream.
       */
      readonly status: "rebind-required";
      readonly id: string;
      readonly reason: string;
    };

const unionBox = (
  left: BoundingBox | undefined,
  right: BoundingBox,
): BoundingBox => {
  if (!left) return { ...right };
  const x = Math.min(left.x, right.x);
  const y = Math.min(left.y, right.y);
  return {
    x,
    y,
    width: Math.max(left.x + left.width, right.x + right.width) - x,
    height: Math.max(left.y + left.height, right.y + right.height) - y,
  };
};
const sameRect = (left: Rect | undefined, right: Rect | undefined) =>
  !!left &&
  !!right &&
  left.x === right.x &&
  left.y === right.y &&
  left.width === right.width &&
  left.height === right.height &&
  JSON.stringify(left.inlineFragments) ===
    JSON.stringify(right.inlineFragments);

/**
 * Projection from resolved catalog inputs to existing CanvasKit commands. The initial bind walks
 * every input once; after that each node's `subscribeCanvas` delta marks it dirty and `update()`
 * re-derives only those nodes and splices their subtree commands into the same stream.
 */
export function bindCatalogCanvas(
  root: CatalogCompositionRoot,
  rootIds: readonly string[],
  pageShell?: { id: string; rect: Rect; fill: string },
  context: CatalogCanvasBindContext = {},
) {
  const bound = withColorMode(root.colorMode, () =>
    bindInColorMode(root, rootIds, pageShell, context),
  );
  // (Assigned in place: a spread would freeze the live `stream` getter into a value.)
  const { update } = bound;
  return Object.assign(bound, {
    update: () => withColorMode(root.colorMode, update),
  });
}

/** A scroll/auto box's scroll position (record id → px), kept by the owner across rebinds. */
export type CatalogScrollOffsets = Map<
  string,
  { scrollTop: number; scrollLeft: number }
>;

export interface CatalogCanvasBindContext {
  slotMode?: "edit" | "page";
  scrollOffsets?: CatalogScrollOffsets;
}

/**
 * What the scene adds to a record's paint (`paintedNodeData`): an entry's · an ellipsis text's own
 * width, its layer (own · fixed · overlay), an open modal's backdrop, an overlay's arrow and its
 * sticky constraints.
 */
function withSceneLayers(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
  given: SkiaNodeData,
  sticky: StickyConstraints<string | null> | undefined,
): SkiaNodeData {
  const textData = ENTRY_TEXT_TYPES.has(root.typeOf(node))
    ? withEntryTextWidth(given, root.textIntrinsicWidth(node.id))
    : given.text?.textOverflow === "ellipsis"
      ? {
          ...given,
          text: {
            ...given.text,
            intrinsicWidth: root.textIntrinsicWidth(node.id),
          },
        }
      : given;
  // ADR-275 Phase 7: a fixed box is drawn in its page's viewport (`renderCommands` — out of its
  // ancestors' clips and scrolls).
  const layered = catalogHasOwnLayer(node)
    ? { ...textData, ownLayer: true }
    : textData;
  const fixed = drawnInViewport(node)
    ? { ...layered, isFixed: true, isOverlay: drawnAsOverlay(node) }
    : layered;
  const backed =
    node.derivedProps?._overlayModal === true
      ? withModalBackdrop(root, node, fixed, given)
      : fixed;
  const data =
    node.bindingId === "overlayarrow"
      ? withOverlayArrow(root, node, backed)
      : backed;
  if (!sticky) return data;
  // A stuck header paints over the items under it (the rule's `z-index` — the DOM's positioned
  // paint order); an authored z-index wins.
  const zIndex = node.derivedProps?._stickyZIndex;
  return {
    ...data,
    sticky,
    ...(data.zIndex === undefined && typeof zIndex === "number"
      ? { zIndex }
      : {}),
  };
}

/** Where a scene's records go as they are collected (`collectCatalogScene`). */
interface CatalogSceneSink {
  readonly rootIds: readonly string[];
  readonly pageShell?: { id: string; rect: Rect; fill: string };
  readonly slotMode?: "edit" | "page";
  readonly sceneNodes: Map<string, CanvasSceneNode>;
  readonly childrenMap: Map<string, CanvasSceneNode[]>;
  readonly layoutMap: Map<string, ComputedLayout>;
  readonly bindingIds: Set<string>;
  readonly unpainted: Array<{ id: string; reason: string }>;
  /** A record's node data (made when asked: its image reads are the record's). */
  own(id: string, build: () => SkiaNodeData): void;
  /** A part the scene composes (Slot chrome, a sort mark, …). */
  register(id: string, data: SkiaNodeData): void;
  nodeData(
    node: CatalogConsumerNode,
    rect: Rect,
    binding: Binding | undefined,
    parent: CatalogConsumerNode | undefined,
  ): SkiaNodeData;
}

/**
 * The scene of a composed root — each record and composed part with its place, its node data and
 * its children in order — handed to `sink`. The Canvas binding registers what it is given; an
 * illustration (`catalogStillScene`) keeps it to itself.
 */
function collectCatalogScene(
  root: CatalogCompositionRoot,
  inputs: ReadonlyMap<string, CatalogConsumerNode>,
  geometry: ReadonlyMap<string, Rect>,
  sink: CatalogSceneSink,
): void {
  const {
    rootIds,
    pageShell,
    slotMode,
    sceneNodes,
    childrenMap,
    layoutMap,
    bindingIds,
    unpainted,
    own,
    register,
    nodeData,
  } = sink;
  for (const node of inputs.values()) {
    if (node.bindingId === "carousel") measureCarouselPages(root, node);
    const bindingId = bindingKey(node);
    const binding = bindingId ? bindings[bindingId] : undefined;
    if (!bindingId || (!binding && !node.ruleId))
      throw new Error(`CATALOG_CANVAS_BINDING_REQUIRED:${node.definitionId}`);
    bindingIds.add(bindingId);
    if (
      bindingId === "slot" &&
      slotMode !== "page" &&
      node.children.length === 0 &&
      !root.slotChromeInputs.has(node.id)
    )
      unpainted.push({
        id: node.id,
        reason:
          "SLOT_PLACEHOLDER_ICON_NAME_REQUIRED_DESCRIPTION_NOT_PAINTED; EDITOR_HATCH_USES_TRANSIENT_OVERLAY_TARGET",
      });
    const rect = geometry.get(node.id);
    if (!rect) throw new Error(`CATALOG_CANVAS_LAYOUT_REQUIRED:${node.id}`);
    const parent = root.canvasInputs.get(node.parentId);
    // renderCommands consumes these scene fields and registry data; its
    // required legacy source pointer is never read in that module.
    sceneNodes.set(node.id, {
      id: node.id,
      type: bindingId,
      props: {},
      // (ADR-326 Phase 5 — an open Cascader item's parts sit in its row node.)
      parentId:
        cascaderRowParent(root, node) || node.parentId || pageShell?.id || null,
      pageId: pageShell?.id ?? null,
      layoutId: node.id,
    } as CanvasSceneNode);
    layoutMap.set(node.id, {
      ...catalogSceneRect(root, node, rect),
      elementId: node.id,
    });
    own(node.id, () => nodeData(node, rect, binding, parent));
  }
  if (slotMode !== "page")
    for (const chrome of root.slotChromeInputs.values()) {
      if (!inputs.has(chrome.slotId)) continue;
      const rect = root.getGeometry([chrome.id]).get(chrome.id);
      if (!rect) throw new Error(`SLOT_CHROME_LAYOUT_REQUIRED:${chrome.id}`);
      const children: string[] = [];
      const add = (id: string, local: Rect, data: SkiaNodeData) => {
        sceneNodes.set(id, {
          id,
          type: data.type,
          props: {},
          parentId: chrome.id,
          pageId: pageShell?.id ?? null,
          layoutId: id,
        } as CanvasSceneNode);
        layoutMap.set(id, { ...local, elementId: id });
        register(id, data);
        childrenMap.set(id, []);
        children.push(id);
      };
      const textX = chrome.iconSize + chrome.iconGap;
      const textY =
        (chrome.height - chrome.nameHeight - chrome.descriptionHeight) / 2;
      const iconRect = {
        x: 0,
        // Chromium snaps the 24px SVG icon paint at half-pixel flex centers
        // to the DPR1 device grid; keep the transient Canvas paint aligned.
        y: Math.round((chrome.height - chrome.iconSize) / 2),
        width: chrome.iconSize,
        height: chrome.iconSize,
      };
      add(chrome.iconId, iconRect, {
        type: "icon_path",
        elementId: chrome.iconId,
        ...iconRect,
        visible: true,
        iconPath: {
          paths: [
            "M5 3H19Q21 3 21 5V19Q21 21 19 21H5Q3 21 3 19V5Q3 3 5 3Z",
            "M9 3V21",
            "M15 3V21",
            "M3 9H21",
            "M3 15H21",
          ],
          cx: chrome.iconSize / 2,
          cy: chrome.iconSize / 2,
          size: chrome.iconSize,
          strokeColor: rgba("#000000"),
          strokeWidth: 2,
        },
      });
      const nameRect = {
        x: textX,
        y: textY,
        width: Math.max(1, chrome.nameWidth),
        height: chrome.nameHeight,
      };
      add(
        chrome.nameId,
        nameRect,
        chromeText(chrome.nameId, nameRect, chrome.name, chrome),
      );
      if (chrome.requiredId && chrome.requiredLabel) {
        const requiredRect = {
          x: textX + chrome.nameWidth,
          y: textY,
          width: Math.max(1, chrome.textWidth - chrome.nameWidth),
          height: chrome.nameHeight,
        };
        add(
          chrome.requiredId,
          requiredRect,
          chromeText(
            chrome.requiredId,
            requiredRect,
            chrome.requiredLabel,
            chrome,
          ),
        );
      }
      if (chrome.descriptionId && chrome.description) {
        const descriptionRect = {
          x: textX,
          y: textY + chrome.nameHeight,
          width: chrome.textWidth,
          height: chrome.descriptionHeight,
        };
        add(
          chrome.descriptionId,
          descriptionRect,
          chromeText(
            chrome.descriptionId,
            descriptionRect,
            chrome.descriptionLines.join("\n"),
            chrome,
          ),
        );
      }
      sceneNodes.set(chrome.id, {
        id: chrome.id,
        type: "container",
        props: {},
        parentId: chrome.slotId,
        pageId: pageShell?.id ?? null,
        layoutId: chrome.id,
      } as CanvasSceneNode);
      layoutMap.set(chrome.id, { ...rect, elementId: chrome.id });
      register(chrome.id, {
        type: "container",
        elementId: chrome.id,
        ...rect,
        visible: true,
      });
      childrenMap.set(
        chrome.id,
        children.map((id) => sceneNodes.get(id)!),
      );
    }
  // (`tagActionInputs` builds a Map per read: read it once for the bind.)
  const tagActions = root.tagActionInputs;
  for (const showAll of [...tagActions.values()].flat()) {
    if (!inputs.has(showAll.listId)) continue;
    const rect = root.getGeometry([showAll.id]).get(showAll.id);
    if (!rect) throw new Error(`TAG_SHOW_ALL_LAYOUT_REQUIRED:${showAll.id}`);
    sceneNodes.set(showAll.id, {
      id: showAll.id,
      type: "text",
      props: {},
      parentId: showAll.listId,
      pageId: pageShell?.id ?? null,
      layoutId: showAll.id,
    } as CanvasSceneNode);
    layoutMap.set(showAll.id, { ...rect, elementId: showAll.id });
    register(showAll.id, tagShowAllData(showAll, rect));
    childrenMap.set(showAll.id, []);
  }
  const breadcrumbMenus = root.breadcrumbMenuInputs;
  for (const menu of breadcrumbMenus.values()) {
    if (!inputs.has(menu.listId)) continue;
    const rect = root.getGeometry([menu.id]).get(menu.id);
    if (!rect) throw new Error(`BREADCRUMB_MENU_LAYOUT_REQUIRED:${menu.id}`);
    sceneNodes.set(menu.id, {
      id: menu.id,
      type: "box",
      props: {},
      parentId: menu.listId,
      pageId: pageShell?.id ?? null,
      layoutId: menu.id,
    } as CanvasSceneNode);
    layoutMap.set(menu.id, { ...rect, elementId: menu.id });
    register(menu.id, breadcrumbMenuData(menu, rect));
    childrenMap.set(menu.id, []);
  }
  // (ADR-315 Phase 4 증분 6 — a sorted Column's sort mark: its content wrapper's part.)
  const sortMarks = new Map<string, string>();
  for (const node of inputs.values()) {
    if (!catalogSortMarkOf(node)) continue;
    const id = `${node.id}${CATALOG_SORT_MARK_PART}`;
    const rect = root.getGeometry([id]).get(id);
    if (!rect) throw new Error(`SORT_MARK_LAYOUT_REQUIRED:${id}`);
    sceneNodes.set(id, {
      id,
      type: "box",
      props: {},
      parentId: node.id,
      pageId: pageShell?.id ?? null,
      layoutId: id,
    } as CanvasSceneNode);
    layoutMap.set(id, { ...rect, elementId: id });
    register(id, sortMarkData(root, id, node, rect));
    childrenMap.set(id, []);
    sortMarks.set(node.id, id);
  }
  // (ADR-326 Phase 5 — an open Cascader item's row: a node of its own around its parts.)
  for (const node of inputs.values()) {
    const id = cascaderRowOf(node);
    if (!id) continue;
    const data = catalogCascaderRowData(root, node);
    if (!data) throw new Error(`CASCADER_ROW_LAYOUT_REQUIRED:${id}`);
    sceneNodes.set(id, {
      id,
      type: "box",
      props: {},
      parentId: node.id,
      pageId: pageShell?.id ?? null,
      layoutId: id,
    } as CanvasSceneNode);
    layoutMap.set(id, {
      x: data.x,
      y: data.y,
      width: data.width,
      height: data.height,
      elementId: id,
    });
    register(id, data);
  }
  for (const node of inputs.values()) {
    const chrome = root.slotChromeInputs.get(node.id);
    const actions = tagActions.get(node.id) ?? [];
    const menu = breadcrumbMenus.get(node.id);
    const sortMark = sortMarks.get(node.id);
    const ownIds = catalogSceneChildIds(root, node);
    const row = cascaderRowOf(node);
    if (row)
      childrenMap.set(
        row,
        cascaderRowParts(root, node).map((id) => {
          const child = sceneNodes.get(id);
          if (!child) throw new Error(`CATALOG_CANVAS_CHILD_REQUIRED:${row}`);
          return child;
        }),
      );
    const childIds = [
      ...(sortMark ? [sortMark] : []),
      ...(chrome && slotMode !== "page" ? [...ownIds, chrome.id] : ownIds),
      ...actions.map((action) => action.id),
      ...(menu ? [menu.id] : []),
    ];
    const children = childIds.map((id) => sceneNodes.get(id));
    if (children.some((child) => !child))
      throw new Error(`CATALOG_CANVAS_CHILD_REQUIRED:${node.id}`);
    childrenMap.set(node.id, children as CanvasSceneNode[]);
  }
  if (pageShell) {
    sceneNodes.set(pageShell.id, {
      id: pageShell.id,
      type: "body",
      props: {},
      parentId: null,
      pageId: pageShell.id,
      layoutId: pageShell.id,
    } as CanvasSceneNode);
    layoutMap.set(pageShell.id, {
      ...pageShell.rect,
      elementId: pageShell.id,
    });
    register(pageShell.id, {
      type: "box",
      elementId: pageShell.id,
      ...pageShell.rect,
      visible: true,
      box: { fillColor: rgba(pageShell.fill), borderRadius: 0 },
    });
    childrenMap.set(
      pageShell.id,
      rootIds.map((id) => {
        const child = sceneNodes.get(id);
        if (!child) throw new Error(`CATALOG_CANVAS_ROOT_REQUIRED:${id}`);
        return child;
      }),
    );
  }
}

/**
 * The command stream the Canvas would draw a composed root with, at rest, bound to nothing: no node
 * registry, scroll table, spatial index or subscription is read or written, so it can be made next
 * to a live Canvas (ADR-311). Slots draw no editor chrome, and no picture is looked up or loaded.
 */
export function catalogStillScene(
  root: CatalogCompositionRoot,
  rootIds: readonly string[],
): {
  readonly stream: RenderCommandStream;
  readonly nodes: ReadonlyMap<string, SkiaNodeData>;
} {
  return withColorMode(root.colorMode, () => {
    const inputs = subtreeInputs(root, rootIds);
    const geometry = root.getGeometry(inputs.keys());
    const stickyOf = root.getStickyConstraints();
    const nodes = new Map<string, SkiaNodeData>();
    const childrenMap = new Map<string, CanvasSceneNode[]>();
    const layoutMap = new Map<string, ComputedLayout>();
    const hidden = new Map<string, boolean>();
    collectCatalogScene(root, inputs, geometry, {
      rootIds,
      slotMode: "page",
      sceneNodes: new Map(),
      childrenMap,
      layoutMap,
      bindingIds: new Set(),
      unpainted: [],
      own: (id, build) => nodes.set(id, withPicturesUnread(build)),
      register: (id, data) => nodes.set(id, data),
      nodeData: (node, rect, binding, parent) =>
        catalogCanvasHidden(root, node, hidden)
          ? hiddenNode(node, rect)
          : bindingKey(node) === "slot"
            ? container(node, rect)
            : withSceneLayers(
                root,
                node,
                withCascaderPaint(
                  node,
                  paintedNodeData(root, node, rect, binding, parent),
                ),
                stickyOf.get(node.id),
              ),
    });
    return {
      nodes,
      stream: withStillNodes(
        (id) => nodes.get(id),
        () =>
          buildRenderCommandStream(
            [...rootIds],
            childrenMap,
            layoutMap,
            {},
            undefined,
            { syncSpatialIndexSnapshot: false, publishBoundsSnapshot: false },
          ),
      ),
    };
  });
}

function bindInColorMode(
  root: CatalogCompositionRoot,
  rootIds: readonly string[],
  pageShell?: { id: string; rect: Rect; fill: string },
  context: CatalogCanvasBindContext = {},
) {
  const drawnRootIds = new Set(rootIds);
  // A page filter is also an ownership boundary for geometry, Skia resources and subscriptions.
  // Keep the full-document fast path allocation-free; portals/fixed nodes remain descendants.
  const allRoots = root.pageRootRecords();
  const fullDocument =
    allRoots.length === rootIds.length &&
    allRoots.every((id) => drawnRootIds.has(id));
  const boundInputs = fullDocument
    ? root.canvasInputs
    : subtreeInputs(root, rootIds);
  const belongsToScene = (id: string): boolean => {
    if (fullDocument) return true;
    for (
      let cursor: string | undefined = id;
      cursor;
      cursor = root.canvasInputs.get(cursor)?.parentId
    )
      if (drawnRootIds.has(cursor)) return true;
    return false;
  };
  const sceneNodes = new Map<string, CanvasSceneNode>();
  const childrenMap = new Map<string, CanvasSceneNode[]>();
  const layoutMap = new Map<string, ComputedLayout>();
  const registeredIds = new Set<string>();
  /**
   * ADR-270 Phase 1: image URL → the records whose node data looked it up (hit or miss — a miss
   * drops the fill layer, so the data alone cannot name it), and each record's URLs. A finished
   * load seeds those records (`seedImageOwners`); internal children and owner-drawn parts are
   * built with their record, so their images are its own.
   */
  const imageOwners = new Map<string, Set<string>>();
  const ownedImages = new Map<string, readonly string[]>();
  const ownImages = (id: string, urls: ReadonlySet<string>) => {
    for (const url of ownedImages.get(id) ?? []) {
      const owners = imageOwners.get(url);
      owners?.delete(id);
      if (owners && !owners.size) imageOwners.delete(url);
    }
    if (!urls.size) {
      ownedImages.delete(id);
      return;
    }
    ownedImages.set(id, [...urls]);
    for (const url of urls) {
      let owners = imageOwners.get(url);
      if (!owners) imageOwners.set(url, (owners = new Set()));
      owners.add(id);
    }
  };
  /** Register a record's node data, keeping the images it looked up. */
  const registerOwned = (
    id: string,
    build: () => SkiaNodeData,
    register: (id: string, data: SkiaNodeData) => void = registerSkiaNode,
  ) => {
    const [data, urls] = readImagesOf(build);
    register(id, data);
    ownImages(id, urls);
  };
  // 한 번의 bind/update 동안만 조상 판정을 공유한다. 다음 갱신은 새 상태를 읽는다.
  const hiddenMemo = new Map<string, boolean>();
  const unpainted: Array<{ id: string; reason: string }> = [];
  const resolvedBindingIds = new Set<string>();
  // This root owns one live Map for its lifetime; a replacement root creates a new binding.
  const overflowInputs = root.canvasInputs;
  const tree: CatalogOverflowTree = {
    overflowOf: (id) => overflowInputs.get(id)?.visual.overflow,
    childrenOf: (id) => overflowInputs.get(id)?.children ?? [],
    parentOf: (id) => overflowInputs.get(id)?.parentId,
  };
  /** The scrollbar each scroll/auto box was registered with (an update compares against it). */
  const scrollbars = new Map<string, string>();
  /**
   * Overlay scrollbars: a box's thumb is in the table from a scroll until its linger ends — whole,
   * then fading — and a resting box has none (the DOM's is the browser's overlay bar) — an axis
   * each: the browser shows the bar of the axis that scrolled. `endScrollbar` writes a fading
   * thumb's step and clears an ended one — set once the stream exists.
   */
  let endScrollbar: (id: string) => void = () => {};
  const shownScrollbars = {
    x: createCatalogScrollbarLinger((id) => endScrollbar(id)),
    y: createCatalogScrollbarLinger((id) => endScrollbar(id)),
  };
  const forgetScrollbars = (id: string) => {
    shownScrollbars.x.forget(id);
    shownScrollbars.y.forget(id);
  };
  const offsets: CatalogScrollOffsets = context.scrollOffsets ?? new Map();
  /** ADR-269 Phase 0 (dev): boxes scrolled since the last update — their patch writes are counted. */
  const scrolled = new Set<string>();
  const ranges = new Map<
    string,
    { maxScrollTop: number; maxScrollLeft: number }
  >();
  /**
   * ADR-263 Phase 4: each scroll/auto box's descendant extent, kept between updates — an update
   * moves it by the changed subtrees only (`catalogUpdatedScrollExtent`) and drops it when it
   * cannot (structure, a descendant that starts or stops clipping, the far edge receding).
   */
  const extents = new Map<string, CatalogScrollExtent>();
  const extentOf = (id: string, rectOf: (id: string) => Rect | undefined) => {
    let extent = extents.get(id);
    if (!extent) {
      extent = catalogScrollExtent(id, tree, rectOf);
      extents.set(id, extent);
    }
    return extent;
  };
  /** The nearest clipping ancestor (the box whose scroll range a node's rect enters). */
  const clippingOwnerOf = (id: string): string | undefined => {
    let cursor = tree.parentOf(id);
    for (let depth = 0; cursor && depth <= 32; depth += 1) {
      if (catalogOverflowClips(tree.overflowOf(cursor))) return cursor;
      cursor = tree.parentOf(cursor);
    }
    return undefined;
  };
  /** The scroll range of a scroll/auto box, and its position clamped into it. */
  const scrollStateOf = (
    node: CatalogConsumerNode,
    rectOf: (id: string) => Rect | undefined,
  ) => {
    const range = catalogScrollRange(
      node.id,
      tree,
      rectOf,
      scrollEnd(node),
      extentOf(node.id, rectOf),
    );
    const current = offsets.get(node.id);
    const offset = {
      scrollTop: Math.min(
        Math.max(current?.scrollTop ?? 0, 0),
        range.maxScrollTop,
      ),
      scrollLeft: Math.min(
        Math.max(current?.scrollLeft ?? 0, 0),
        range.maxScrollLeft,
      ),
    };
    return { range, offset };
  };
  /** A hidden box draws no children: it keeps no scroll position in the table (ADR-269). */
  const hiddenScrollBox = (node: CatalogConsumerNode, rect: Rect) => {
    forgetScrollbars(node.id);
    deleteScrollNode(node.id);
    return hiddenNode(node, rect);
  };
  /**
   * A box's table entry: its position, and its thumbs while its scroll lingers — the browser's
   * overlay scrollbar over the box's padding box (inside its border), sized in the device px of
   * the window the Builder draws in (`catalogScrollbar`).
   */
  const scrollNodeOf = (
    id: string,
    box: Pick<SkiaNodeData, "width" | "height" | "clipBorderInset">,
    offset: { scrollTop: number; scrollLeft: number },
    range: { maxScrollTop: number; maxScrollLeft: number },
  ) => {
    const { scrollTop, scrollLeft } = offset;
    const axes = {
      x: shownScrollbars.x.shown(id),
      y: shownScrollbars.y.shown(id),
    };
    const scrollbar =
      axes.x || axes.y
        ? catalogScrollbar(box.width, box.height, range, offset, {
            border: box.clipBorderInset,
            deviceScale:
              typeof devicePixelRatio === "number" ? devicePixelRatio : 1,
            axes,
          })
        : undefined;
    if (!scrollbar) return { scrollTop, scrollLeft };
    // (A thumb past its hold fades: its share of the thumb's own alpha, an axis each.)
    const vertical = shownScrollbars.y.opacity(id);
    const horizontal = shownScrollbars.x.opacity(id);
    const fading =
      (scrollbar.vertical && vertical < 1) ||
      (scrollbar.horizontal && horizontal < 1);
    return {
      scrollTop,
      scrollLeft,
      bar: {
        scrollbar,
        colorMode: root.colorMode,
        ...(fading ? { opacity: { vertical, horizontal } } : {}),
      },
    };
  };
  const withScrollbar = (
    node: CatalogConsumerNode,
    data: SkiaNodeData,
    rectOf: (id: string) => Rect | undefined,
  ): SkiaNodeData => {
    if (
      node.hidden ||
      !data.visible ||
      !catalogOverflowScrolls(node.visual.overflow)
    ) {
      scrollbars.delete(node.id);
      ranges.delete(node.id);
      forgetScrollbars(node.id);
      deleteScrollNode(node.id);
      return data;
    }
    const { range, offset } = scrollStateOf(node, rectOf);
    ranges.set(node.id, range);
    // ADR-269: the registration key is the range — the thumb follows the position (the table), so
    // an edit after a scroll does not record the owner again for its moved thumb.
    scrollbars.set(node.id, JSON.stringify(range));
    const scrolled = offset.scrollTop !== 0 || offset.scrollLeft !== 0;
    if (scrolled) offsets.set(node.id, offset);
    else offsets.delete(node.id);
    // The children move by the position and the scrollbar draws from it: the property node, not
    // the node data (its picture stays across a scroll).
    setScrollNode(node.id, scrollNodeOf(node.id, data, offset, range));
    return data;
  };
  /**
   * ADR-267: each sticky record's engine constraints (its scroll container as a record id) — the
   * render moves it by that container's scroll position. Re-read every update: a sibling's or the
   * container's change moves the limits without the sticky box's own rect changing.
   */
  let stickyOf: ReadonlyMap<
    string,
    StickyConstraints<string | null>
  > = new Map();
  const withSticky = (node: CatalogConsumerNode, given: SkiaNodeData) =>
    withSceneLayers(root, node, given, stickyOf.get(node.id));
  try {
    const geometry = root.getGeometry(boundInputs.keys());
    stickyOf = root.getStickyConstraints();
    collectCatalogScene(root, boundInputs, geometry, {
      rootIds,
      pageShell,
      slotMode: context.slotMode,
      sceneNodes,
      childrenMap,
      layoutMap,
      bindingIds: resolvedBindingIds,
      unpainted,
      own: (id, build) => {
        registerOwned(id, build);
        registeredIds.add(id);
      },
      register: (id, data) => {
        registerSkiaNode(id, data);
        registeredIds.add(id);
      },
      nodeData: (node, rect, binding, parent) =>
        catalogCanvasHidden(root, node, hiddenMemo)
          ? hiddenScrollBox(node, rect)
          : bindingKey(node) === "slot" && context.slotMode === "page"
            ? container(node, rect)
            : withSticky(
                node,
                withScrollbar(
                  node,
                  withCascaderPaint(
                    node,
                    paintedNodeData(root, node, rect, binding, parent),
                  ),
                  (id) => geometry.get(id),
                ),
              ),
    });
    // (The bind is done with it: the binding's closure keeps the Map, so do not hold n entries.)
    hiddenMemo.clear();
    const buildStream = (
      revision: Parameters<typeof buildRenderCommandStream>[4],
    ) =>
      buildRenderCommandStream(
        pageShell ? [pageShell.id] : [...rootIds],
        childrenMap,
        layoutMap,
        {},
        revision,
        // The subtree splice publishes bounds and upserts the spatial index, so a full build
        // publishes its full snapshot too: both consumers read one scene state.
        { syncSpatialIndexSnapshot: true, publishBoundsSnapshot: true },
      );
    let stream = buildStream({
      presentationRevision: 0,
      baseCanonicalRevision: 0,
    });
    /** The drag layer a splice entered (exit puts it back), until the drag ends. */
    let dragLayer: DragLayerState | undefined;
    const bound = new Map<string, CatalogConsumerNode>();
    const boundLayoutInputs = new Map<string, string | undefined>();
    const boundParts = new Map<string, string | undefined>();
    const partInput = (id: string) => {
      const parts = root.composedPartInputs.get(id);
      return parts?.length ? JSON.stringify(parts) : undefined;
    };
    const dirty = new Set<string>();
    /**
     * ADR-269 (r1 H2): scroll owners placed since the last update (their children's maps moved,
     * nothing recorded) and the area that changed — `update()` hands them on once.
     */
    const pendingProperty = {
      owners: new Set<string>(),
      damage: undefined as BoundingBox | undefined,
      full: false,
    };
    /** Children a scroll could not place (a sticky box): recorded again at the next update. */
    const scrollSeeds = new Set<string>();
    const unsubscribe = new Map<string, () => void>();
    for (const node of boundInputs.values()) {
      bound.set(node.id, node);
      boundLayoutInputs.set(node.id, root.getAppliedLayoutInput(node.id));
      boundParts.set(node.id, partInput(node.id));
      unsubscribe.set(
        node.id,
        root.subscribeCanvas(node.id, () => dirty.add(node.id)),
      );
    }
    let revision = stream.presentationRevision;
    /**
     * The TagGroup `maxRows` collapse the stream was built with (`settleTagRows`): its Show all
     * boxes (text and rect) and collapsed tags. A change rebinds — the box is no record.
     */
    const tagRowsState = () =>
      JSON.stringify([
        [...root.tagActionInputs.values()]
          .flat()
          .filter((showAll) => belongsToScene(showAll.listId))
          .map((showAll) => [
            showAll.id,
            showAll.text,
            root.getGeometry([showAll.id]).get(showAll.id),
            root.canvasInputs
              .get(showAll.listId)
              ?.children.filter((id) => root.tagRowCollapsed(id)),
          ]),
        // (The S2 Breadcrumbs collapse — `settleBreadcrumbs`: its menu box and folded crumbs.)
        [...root.breadcrumbMenuInputs.values()]
          .filter((menu) => belongsToScene(menu.listId))
          .map((menu) => [
            menu,
            root.getGeometry([menu.id]).get(menu.id),
            root.canvasInputs
              .get(menu.listId)
              ?.children.filter((id) => root.breadcrumbCollapsed(id)),
          ]),
      ]);
    const boundTagRows = tagRowsState();
    /**
     * ADR-264 Phase 0 (dev): split the recorded commands by why they were written again — record
     * changed (seed), ancestor path · resized box (own commands), moved-only subtree, or an
     * unchanged sibling. Placed subtrees (Phase 2) wrote nothing and are not split. Classification only: `spans` = each element's subtree command count in
     * the replacements, read off their commands (the span maps resolve cursors per read — that
     * would add calls to the ratchet's call counts).
     */
    const countPatchRegions = (
      roots: readonly string[],
      spans: ReadonlyMap<string, number>,
      seeds: readonly string[],
      changedRects: ReadonlyMap<string, Rect>,
      oldRects: ReadonlyMap<string, Rect | undefined>,
    ) => {
      const length = (id: string) => spans.get(id) ?? 0;
      const seedSet = new Set(seeds);
      const top = new Set(roots);
      const onPath = new Set<string>();
      for (const id of [...seedSet, ...changedRects.keys()])
        for (
          let cursor: string | undefined = id;
          cursor && !onPath.has(cursor);
          cursor = top.has(cursor)
            ? undefined
            : root.canvasInputs.get(cursor)?.parentId
        )
          onPath.add(cursor);

      const children = (id: string) =>
        (childrenMap.get(id) ?? []).map((child) => child.id);
      const descendantsMoved = (id: string) => {
        const ids: string[] = [];
        const collect = (node: string) => {
          for (const child of children(node)) {
            ids.push(child);
            collect(child);
          }
        };
        collect(id);
        if (!ids.length) return false;
        const next = root.getGeometry(ids);
        return ids.some(
          (child) => !sameRect(next.get(child)!, layoutMap.get(child)),
        );
      };
      const nodeCount = (id: string): number =>
        children(id).reduce((sum, child) => sum + nodeCount(child), 1);
      const classify = (id: string, parentResized: boolean) => {
        const candidate =
          !seedSet.has(id) &&
          changedRects.has(id) &&
          !resized(oldRects.get(id), changedRects.get(id)) &&
          boundLayoutInputs.get(id) === root.getAppliedLayoutInput(id) &&
          boundParts.get(id) === partInput(id) &&
          !children(id).some((child) => onPath.has(child));
        // R3: a moved-only candidate whose descendants the engine moved (placed or recorded).
        const descendantChanged = candidate && descendantsMoved(id);
        if (descendantChanged) renderCounters.patchMovedDescendantChanged += 1;
        // ADR-264 Phase 2: only recorded subtrees are split — a placed subtree wrote nothing.
        if (!spans.has(id)) {
          if (onPath.has(id) && !candidate)
            for (const child of children(id))
              classify(child, resized(oldRects.get(id), changedRects.get(id)));
          return;
        }
        if (seedSet.has(id)) {
          renderCounters.patchSeedCommands += length(id);
          return;
        }
        if (!onPath.has(id)) {
          renderCounters.patchUnchangedCommands += length(id);
          return;
        }
        if (candidate && !descendantChanged) {
          renderCounters.patchMovedOnlyCommands += length(id);
          renderCounters.patchMovedOnlyNodes += nodeCount(id);
          if (parentResized)
            renderCounters.patchMovedUnderResizedCommands += length(id);
          return;
        }
        renderCounters.patchPathCommands +=
          length(id) -
          children(id).reduce((sum, child) => sum + length(child), 0);
        for (const child of children(id))
          classify(child, resized(oldRects.get(id), changedRects.get(id)));
      };
      for (const id of roots) classify(id, false);
    };
    /** Derive a record's Skia data from its bound rect and register it. */
    /** `moved`: the page grid moved it (same box and content) — its picture follows (ADR-266 Phase 4). */
    const registerNode = (id: string, moved = false) => {
      const node = root.canvasInputs.get(id)!;
      const binding = bindings[bindingKey(node)!];
      const rect = layoutMap.get(id)!;
      registerOwned(
        id,
        () =>
          catalogCanvasHidden(root, node, hiddenMemo)
            ? hiddenScrollBox(node, rect)
            : withSticky(
                node,
                withScrollbar(
                  node,
                  withCascaderPaint(
                    node,
                    paintedNodeData(
                      root,
                      node,
                      rect,
                      binding,
                      root.canvasInputs.get(node.parentId),
                    ),
                  ),
                  (n) => layoutMap.get(n),
                ),
              ),
        moved ? registerMovedSkiaNode : registerSkiaNode,
      );
      // (ADR-326 Phase 5 — an open Cascader item's row node: its paint · place with the item.)
      const rowId = cascaderRowOf(node);
      if (rowId && layoutMap.has(rowId)) {
        const rowData = catalogCascaderRowData(root, node);
        if (rowData) {
          layoutMap.set(rowId, {
            x: rowData.x,
            y: rowData.y,
            width: rowData.width,
            height: rowData.height,
            elementId: rowId,
          });
          registerSkiaNode(rowId, rowData);
        }
      }
      // (ADR-315 Phase 4 증분 6 — its sort mark paints with it: the header's color · font.)
      const markId = `${id}${CATALOG_SORT_MARK_PART}`;
      if (catalogSortMarkOf(node) && layoutMap.has(markId)) {
        const markRect = root.getGeometry([markId]).get(markId);
        if (markRect) {
          layoutMap.set(markId, { ...markRect, elementId: markId });
          registerSkiaNode(markId, sortMarkData(root, markId, node, markRect));
        }
      }
    };
    /** Record `id`'s subtree again under its stored context (the commit-lane splice). */
    const recordSubtree = (
      id: string,
      pageLayer = false,
      placed?: SubtreeBuildContext,
    ): {
      patch: SubtreePatchOutcome;
      replacement?: ReturnType<typeof buildSubtreeCommandStream>;
    } => {
      const context = placed ?? stream.subtreeBuildContextByElement.get(id);
      if (!context)
        return { patch: { applied: false, reason: "subtree-context" } };
      revision += 1;
      const replacement = buildSubtreeCommandStream({
        rootId: id,
        childrenMap,
        layoutMap,
        context,
        revision: {
          presentationRevision: revision,
          baseCanonicalRevision: stream.baseCanonicalRevision,
        },
      });
      return {
        patch: applyCommitSubtreeCommandPatch({
          current: stream,
          replacement,
          rootId: id,
          revision,
          canonicalRevision: stream.baseCanonicalRevision,
          pageLayer,
          placedContext: placed !== undefined,
        }),
        replacement,
      };
    };
    /**
     * ADR-264 Phase 3: the page grid moved page frames (auto columns at a zoom, a page grid edit)
     * and their contents kept their layout — move each moved page by its origin offset instead of
     * binding again (`planPageMove` — the stream stores each page's geometry page-local, so no
     * element entry is written). A page's fixed boxes and open overlays are drawn in its layer
     * relative to the page and move with it. A page with an element in a drag's top layer cannot: that
     * page is recorded again at its new place (as `update` does for such a region — ADR-307). Null
     * when it cannot: a pending record delta, a frame that resized, or a root that can be neither
     * placed nor recorded (the caller binds again).
     * **Why (2026-11-19)**: a page as tall as its content moves the pages below whenever it grows —
     * one page with a fixed bar bound all 22 pages again on each such edit. (2026-11-22: the pages
     * with a closed Select's Popover — fixed — were recorded again on each such edit, and every
     * moved page rewrote each element's bounds · hit · clip · context · index cell.)
     */
    const movePageRoots = (): string[] | null => {
      hiddenMemo.clear();
      const dev = process.env.NODE_ENV === "development";
      // ADR-266 Phase 0: why the page grid binds again instead of placing roots.
      const nullBecause = (reason: keyof typeof renderCounters): null => {
        if (dev) renderCounters[reason] += 1;
        return null;
      };
      if (dirty.size) return nullBecause("pageGridMoveNullDirty");
      const next = root.getGeometry(rootIds);
      const moves: Array<[string, Rect]> = [];
      for (const id of rootIds) {
        const before = layoutMap.get(id);
        const after = next.get(id);
        if (!before || !after) return nullBecause("pageGridMoveNullMissing");
        if (before.width !== after.width || before.height !== after.height)
          return nullBecause("pageGridMoveNullResized");
        if (before.x !== after.x || before.y !== after.y)
          moves.push([id, after]);
      }
      const contexts = moves.map(([id]) =>
        stream.subtreeBuildContextByElement.get(id),
      );
      // ADR-266 Phase 4: check every root once before writing any, then apply those checks.
      // (2026-11-22: a page moves by its origin offset — `planPageMove`, O(1) per page.)
      const plans = moves.map(([id], index) =>
        contexts[index]
          ? planPageMove(stream, id, contexts[index]!)
          : ({ reason: "subtree-context" } as const),
      );
      // (A drag's top layer rejects a page-layer splice — as in `update`.)
      const recordable = !getDragVisualOffset();
      const rejected = plans.filter(
        (plan) => plan.reason && !(recordable && plan.reason === "top-layer"),
      );
      if (rejected.length) {
        if (dev) {
          renderCounters.pageGridMoveBlockedRoots += rejected.length;
          renderCounters.pageGridMoveMovableRoots +=
            plans.length - rejected.length;
        }
        return nullBecause(PAGE_GRID_TRANSLATE_NULL[rejected[0]!.reason!]);
      }
      for (const [index, [id, rect]] of moves.entries()) {
        if (plans[index]!.reason) {
          layoutMap.set(id, { ...rect, elementId: id });
          registerNode(id, true);
          if (!recordSubtree(id, true).patch.applied)
            return nullBecause("pageGridMoveNullTopLayer");
          continue;
        }
        applyPageMove(
          {
            stream,
            rootId: id,
            x: rect.x,
            y: rect.y,
            context: contexts[index]!,
            publish: false,
          },
          plans[index] as PageMovePlan,
        );
        layoutMap.set(id, { ...rect, elementId: id });
        registerNode(id, true);
      }
      if (moves.length) publishPatchedCommandStreamSnapshot(stream);
      return moves.map(([id]) => id);
    };
    const update = (): CatalogCanvasUpdate => {
      hiddenMemo.clear();
      let geometryQueries = 0;
      const rebind = (id: string, reason: string): CatalogCanvasUpdate => ({
        status: "rebind-required",
        id,
        reason,
      });
      if (tagRowsState() !== boundTagRows)
        return rebind("tag-rows", "tag-rows");
      const input = (id: string) => root.canvasInputs.get(id);
      // A part node paints from its owner (`ownerDrawnPartNodeData`): it repaints with it, though
      // its own record is unchanged.
      for (const id of [...dirty]) {
        const owner = input(id);
        // (ADR-334 — its tasks and its view are apart: a view write — the scale, the tree's
        //  width — leaves the tasks' text as it was.)
        const was = bound.get(id)?.props;
        if (
          owner?.props.catalogTimelineSource &&
          (owner.props.catalogTimelineSource !== was?.catalogTimelineSource ||
            owner.props.catalogTimelineView !== was?.catalogTimelineView)
        ) {
          const visit = (entry: CatalogConsumerNode) => {
            if (isGanttPart(entry.props)) dirty.add(entry.id);
            else
              for (const childId of entry.children) {
                const child = input(childId);
                if (child) visit(child);
              }
          };
          visit(owner);
          // (ADR-334 — the Gantt's other parts draw its axis' period · scale: the root's
          //  projection, wherever they sit.)
          for (
            let at = input(owner.parentId), hops = 0;
            at && hops < 2;
            at = input(at.parentId), hops++
          )
            if (at.ruleId === "Gantt") {
              for (const sibling of at.children)
                if (sibling !== owner.id && sibling !== owner.parentId)
                  dirty.add(sibling);
              break;
            }
        }
        const part = owner && ownerDrawnPart(root, owner);
        if (part) dirty.add(part.id);
        // (A tree item's row draws the item's paint.)
        const row = owner && catalogItemRowContent(owner, input, root.typeOf);
        if (row) dirty.add(row.id);
        // (ADR-303: a part's owner-state shadow — quiet Card's CardPreview)
        if (owner)
          for (const shadowed of ownerPartShadowParts(root, owner))
            dirty.add(shadowed);
        if (owner && owner.visual.color !== bound.get(id)?.visual.color)
          for (const shadowed of inheritedColorShadows(root, owner))
            dirty.add(shadowed);
      }
      /** Changed engine results (parent-relative rects) against the bound layout map. */
      const changedRects = new Map<string, Rect>();
      // The layout is settled throughout this update. Structural regions and propagation may
      // overlap; each rect needs one engine read, including rects that did not change.
      const compared = new Set<string>();
      const compare = (ids: readonly string[]): string[] => {
        const pending = ids.filter((id) => {
          if (compared.has(id)) return false;
          compared.add(id);
          return true;
        });
        if (!pending.length) return [];
        geometryQueries += pending.length;
        const next = root.getGeometry(pending);
        const changed: string[] = [];
        for (const id of pending) {
          const rect = next.get(id);
          if (!rect) throw new Error(`CATALOG_CANVAS_LAYOUT_REQUIRED:${id}`);
          if (sameRect(rect, changedRects.get(id) ?? layoutMap.get(id)))
            continue;
          changedRects.set(id, rect);
          changed.push(id);
        }
        return changed;
      };
      const sizeChanged = (id: string) => {
        const before = layoutMap.get(id)!;
        const after = changedRects.get(id);
        return (
          !!after &&
          (!before ||
            after.width !== before.width ||
            after.height !== before.height)
        );
      };
      /** A resized box can move or resize its children; a moved box cannot (rects are local). */
      const descend = (id: string): void => {
        for (const child of compare(input(id)!.children))
          if (sizeChanged(child)) descend(child);
      };
      /**
       * Rust block flow (`block.rs` `block_layout` + `tree.rs` `solve_block`): a block-level
       * child's box comes from the container's content width, its own fields, and the running
       * y of the preceding siblings' heights and margins. A sibling's width enters only the
       * container's shrink-to-fit width — that rect is compared first. So when the container is
       * `display: block` with an unchanged rect, the changed child is an in-flow block-level box
       * (not an atomic inline in a line box, not absolute) and its height is unchanged, siblings
       * stay fixed only when its flow participation and vertical margins also stay unchanged.
       */
      const blockFlowSiblingsFixed = (
        id: string,
        parent: CatalogConsumerNode,
      ): boolean => {
        const before = JSON.parse(boundLayoutInputs.get(id) ?? "{}") as Record<
          string,
          unknown
        >;
        const after = JSON.parse(
          root.getAppliedLayoutInput(id) ?? "{}",
        ) as Record<string, unknown>;
        // (The box laying the child out: a wrapper part of the parent when one holds it — a page
        // body's content, a ToggleButton's content span.)
        const parentStyle = JSON.parse(
          root.getAppliedLayoutInput(root.wrapperPartOf(id)?.id ?? parent.id) ??
            "{}",
        ) as Record<string, unknown>;
        // An absolutely placed box is out of flow: with the parent's rect unchanged (checked by
        // the caller) no sibling reads its size, in any parent display.
        const out = (style: Record<string, unknown>) =>
          style.position === "absolute" || style.position === "fixed";
        if (out(before) && out(after)) return true;
        return (
          parentStyle.display === "block" &&
          !String(after.display ?? "").startsWith("inline") &&
          before.display === after.display &&
          before.position === after.position &&
          before.marginTop === after.marginTop &&
          before.marginBottom === after.marginBottom &&
          (changedRects.get(id) ?? layoutMap.get(id))?.height ===
            layoutMap.get(id)?.height
        );
      };
      /**
       * Geometry region of a layout edit: the seed's own box and descendants, then — while the
       * box on the ancestor path changed — its parent and (unless block flow proves them
       * fixed) its siblings. The region root is the
       * lowest node whose subtree holds every changed rect; its parent's render context is kept.
       * A change that reaches a scene root stops there (the root is the region).
       */
      const geometryRegion = (seed: string): string | CatalogCanvasUpdate => {
        compare([seed]);
        descend(seed);
        let regionRoot = seed;
        let cursor = seed;
        // An item's margin/placement can move siblings without resizing the item itself.
        // Always inspect the seed's parent; stop above it once geometry is unchanged.
        while (cursor === seed || changedRects.has(cursor)) {
          const parentId = input(cursor)!.parentId;
          const parent = input(parentId);
          if (!parent) {
            // A scene root (a page) whose box changed is its own region: it records its box again
            // under its stored context and its changed records follow. The other roots keep their
            // layout — a page's content does not read another page's — and the ones the page grid
            // moved are placed by `movePageRoots` (the scene's `pageGridChanged`, which binds again
            // if another root resized). **Why (2026-11-19)**: a page frame is as tall as its
            // content, so one card's height reached the root and bound every page again.
            if (changedRects.has(cursor)) regionRoot = cursor;
            break;
          }
          compare([parentId]);
          const parentChanged = changedRects.has(parentId);
          if (parentChanged) regionRoot = parentId;
          if (parentChanged || !blockFlowSiblingsFixed(cursor, parent)) {
            const siblings = parent.children.filter((id) => id !== cursor);
            for (const sibling of compare(siblings)) {
              regionRoot = parentId;
              if (sizeChanged(sibling)) descend(sibling);
            }
          }
          cursor = parentId;
        }
        return regionRoot;
      };
      const reRegister = new Set<string>();
      const patchRoots = new Set<string>();
      /** Scroll owners whose scrollbar changed: their own commands are recorded again (ADR-264). */
      const scrollRepaint = new Set<string>();
      const translated: string[] = [];
      // Structure is a commit-lane subtree splice. Reconcile only the changed parents' trees;
      // unrelated pages keep their registrations, subscriptions, geometry and command spans.
      const structural = new Set<string>();
      for (const id of dirty) {
        const before = bound.get(id);
        const node = input(id);
        if (!before) continue;
        if (!node || node.parentId !== before.parentId) {
          let parentId = before.parentId;
          while (!input(parentId) && bound.has(parentId))
            parentId = bound.get(parentId)!.parentId;
          if (!input(parentId))
            return rebind(id, "structure-reaches-scene-root");
          structural.add(parentId);
        }
        if (node && !sameIds(node.children, before.children))
          structural.add(id);
      }
      const regions = [...structural].filter((id) => {
        for (
          let parent = input(id)?.parentId;
          parent;
          parent = input(parent)?.parentId
        )
          if (structural.has(parent)) return false;
        return true;
      });
      const reconciled = new Set<string>();
      // The boxes a collapse lays among a record's children (a TagList's Show all, a Breadcrumbs'
      // folder menu — no records): a structural region keeps them in its child lists and scene, as
      // the bind put them (a collapse change rebinds above — `tagRowsState`).
      const synthetic = new Map<string, string[]>();
      if (regions.length) {
        for (const [listId, actions] of root.tagActionInputs) {
          const ids = actions
            .map((action) => action.id)
            .filter((id) => sceneNodes.has(id));
          if (ids.length) synthetic.set(listId, ids);
        }
        for (const menu of root.breadcrumbMenuInputs.values())
          if (sceneNodes.has(menu.id)) synthetic.set(menu.listId, [menu.id]);
        // (ADR-315 Phase 4 증분 6 — a Column content wrapper's sort mark: kept as bound.)
        for (const [id, node] of bound) {
          const mark = `${id}${CATALOG_SORT_MARK_PART}`;
          if (catalogSortMarkOf(node) && sceneNodes.has(mark))
            synthetic.set(id, [mark]);
        }
      }
      const syntheticIds = new Set([...synthetic.values()].flat());
      for (const region of regions) {
        const previous = new Set<string>();
        const collectPrevious = (id: string) => {
          if (previous.has(id)) return;
          previous.add(id);
          for (const child of childrenMap.get(id) ?? [])
            collectPrevious(child.id);
        };
        collectPrevious(region);
        const next = new Set<string>();
        const keptRows = new Set<string>();
        const collectNext = (id: string) => {
          if (next.has(id)) return;
          const node = input(id);
          if (
            !node ||
            node.bindingId === "slot" ||
            root.slotChromeInputs.has(id)
          )
            return false;
          next.add(id);
          // (ADR-326 Phase 5 — an open Cascader item's row node is no record: it stays with its
          //  item (Stop 판독 — a leaf removed took its branch's row node with it); one that is new
          //  binds again.)
          const row = cascaderRowOf(node);
          if (row) {
            if (!sceneNodes.has(row)) return false;
            keptRows.add(row);
          }
          for (const child of node.children)
            if (collectNext(child) === false) return false;
          return true;
        };
        if (collectNext(region) === false)
          return rebind(region, "slot-structure");
        // Materialize new scene positions before wiring the new child lists.
        for (const id of next) {
          const node = input(id)!;
          const before = bound.get(id);
          if (before && bindingKey(node) !== bindingKey(before))
            return rebind(id, "binding");
          // (ADR-315 Phase 4 증분 6 — a sort mark that comes, goes or turns: bind again, as below.)
          if (
            (before?.derivedProps?._sortMark ?? undefined) !==
            (node.derivedProps?._sortMark ?? undefined)
          )
            return rebind(id, "sort-mark");
          // (ADR-326 Phase 5 — an item's row node that comes or goes: bind again, as the sort mark.)
          if (before && cascaderRowOf(before) !== cascaderRowOf(node))
            return rebind(id, "cascader-row");
          if (!before) {
            // (A record that comes inside an open Cascader item's row, or as one: bind again.)
            if (cascaderRowOf(node) || cascaderRowParent(root, node))
              return rebind(id, "cascader-row");
            sceneNodes.set(id, {
              id,
              type: bindingKey(node),
              props: {},
              parentId: node.parentId,
              pageId: pageShell?.id ?? null,
              layoutId: id,
            } as CanvasSceneNode);
            unsubscribe.set(
              id,
              root.subscribeCanvas(id, () => dirty.add(id)),
            );
            registeredIds.add(id);
            reRegister.add(id);
          } else if (dirty.has(id)) reRegister.add(id);
          bound.set(id, node);
          reconciled.add(id);
        }
        compare([...next]);
        for (const id of next) {
          const node = input(id)!;
          childrenMap.set(
            id,
            [
              ...catalogSceneChildIds(root, node),
              ...(synthetic.get(id) ?? []),
            ].map((child) => sceneNodes.get(child)!),
          );
          const row = cascaderRowOf(node);
          if (row)
            childrenMap.set(
              row,
              cascaderRowParts(root, node).map((child) =>
                sceneNodes.get(child)!,
              ),
            );
        }
        for (const id of previous) {
          if (next.has(id) || syntheticIds.has(id) || keptRows.has(id))
            continue;
          unsubscribe.get(id)?.();
          unsubscribe.delete(id);
          unregisterSkiaNode(id);
          ownImages(id, new Set());
          registeredIds.delete(id);
          sceneNodes.delete(id);
          childrenMap.delete(id);
          layoutMap.delete(id);
          bound.delete(id);
          boundLayoutInputs.delete(id);
          boundParts.delete(id);
          ranges.delete(id);
          scrollbars.delete(id);
          forgetScrollbars(id);
          deleteScrollNode(id);
          extents.delete(id);
          reconciled.add(id);
        }
        const regionRoot = geometryRegion(region);
        if (typeof regionRoot !== "string") return regionRoot;
        patchRoots.add(regionRoot);
      }
      const clipChanged = new Set<string>();
      for (const id of dirty) {
        if (reconciled.has(id)) continue;
        const before = bound.get(id)!;
        const node = input(id);
        if (!node) return rebind(id, "removed");
        if (
          node.parentId !== before.parentId ||
          !sameIds(node.children, before.children)
        )
          return rebind(id, "structure");
        if (bindingKey(node) !== bindingKey(before))
          return rebind(id, "binding");
        // (ADR-315 Phase 4 증분 6 — a Column's sort mark is a node of its own beside the record's
        //  children: one that comes, goes or turns binds again — an author's sort edit.)
        if (before.derivedProps?._sortMark !== node.derivedProps?._sortMark)
          return rebind(id, "sort-mark");
        if (cascaderRowOf(before) !== cascaderRowOf(node))
          return rebind(id, "cascader-row");
        // Slot chrome and a child text's inherited metric are bound together with the Slot.
        if (node.bindingId === "slot") return rebind(id, "slot");
        // A box whose paint layer changes (its z-index, or sticky — the positioned layer) moves in
        // its siblings' draw order, which its parent records (ADR-275 Phase 6): splicing its own
        // subtree in place would keep the old order.
        if (paintLayerOf(before) !== paintLayerOf(node))
          return rebind(id, "paint-order");
        // A box that starts or stops clipping changes where its owner's descent stops.
        if (
          catalogOverflowClips(before.visual.overflow) !==
          catalogOverflowClips(node.visual.overflow)
        )
          clipChanged.add(id);
        reRegister.add(id);
        // A box that is shown or hidden again (an overlay body opening — its Modal) changes how
        // every descendant draws (`catalogCanvasHidden` reads the ancestors): they register
        // again though their rects may not change — a Text that measures 0 × 0 while shown kept
        // the hidden data its closed overlay gave it (2026-11-18, S2 Dialog `Content > Text`).
        // (The same for `display: none` — a width or a style edit.)
        if (
          catalogParticipatesInLayout(before) !==
          catalogParticipatesInLayout(node)
        )
          for (const stack = [...node.children]; stack.length;) {
            const child = stack.pop()!;
            if (!layoutMap.has(child)) continue;
            reRegister.add(child);
            stack.push(...(input(child)?.children ?? []));
          }
        bound.set(id, node);
        // Use the engine's complete, already measured input, including visual longhands and
        // derived Table tracks. Fixed container geometry does not imply fixed child geometry.
        const layoutInput =
          boundLayoutInputs.get(id) !== root.getAppliedLayoutInput(id) ||
          boundParts.get(id) !== partInput(id);
        if (!layoutInput && !compare([id]).length) {
          patchRoots.add(id);
          continue;
        }
        const region = geometryRegion(id);
        if (typeof region !== "string") return region;
        patchRoots.add(region);
      }
      // ADR-307: a box drawn in its page's layer (fixed · an open overlay) keeps the rect the
      // engine records from its direct parent, so an ancestor that moved or resized changes it —
      // the one case 「a moved box cannot move its children」 misses. Such a box is drawn outside
      // its ancestors' spans, so no translate reaches it either: whenever a rect changed, the
      // boxes of the page layers are compared and a changed one is recorded again (its page —
      // the splice below). **Why (2026-11-11 review)**: a full bind read every rect again and hid
      // this; a page recorded with the stale rect drew a fixed bar where its section had moved.
      if (changedRects.size)
        for (const id of compare(
          [...stream.topLayerElementIds].filter((id) => input(id)),
        ))
          patchRoots.add(id);
      // ADR-263 Phase 4: the top-most changed subtrees under each scroll owner whose extent is
      // kept, and the changed boxes' old rects (every other rect in a subtree is unchanged).
      const extentChanges = new Map<string, string[]>();
      const oldRects = new Map<string, Rect | undefined>();
      for (const id of changedRects.keys()) {
        oldRects.set(id, layoutMap.get(id));
        const owner = clippingOwnerOf(id);
        if (!owner || !extents.has(owner)) continue;
        let covered = false;
        for (let c = tree.parentOf(id); c && c !== owner; c = tree.parentOf(c))
          if (changedRects.has(c)) covered = true;
        if (covered) continue;
        extentChanges.set(owner, [...(extentChanges.get(owner) ?? []), id]);
      }
      for (const [id, rect] of changedRects) {
        // Slot chrome children are laid out from the Slot box; they are not re-derived here.
        if (input(id)!.bindingId === "slot") return rebind(id, "slot-geometry");
        // (A row part's rect is its row node's; its item re-registers the row node's place.)
        const node = input(id)!;
        layoutMap.set(id, {
          ...catalogSceneRect(root, node, rect),
          elementId: id,
        });
        reRegister.add(id);
        if (cascaderRowParent(root, node)) reRegister.add(node.parentId);
      }
      for (const [owner, ids] of extentChanges) {
        const previous = extents.get(owner)!;
        const after = ids.map((id) =>
          catalogSubtreeScrollExtent(owner, id, tree, (n) => layoutMap.get(n)),
        );
        // The old contributions matter only when the far edge may have receded.
        const reach = (key: "right" | "bottom") =>
          Math.max(0, ...after.map((e) => e?.[key] ?? 0));
        const before =
          reach("right") >= previous.right && reach("bottom") >= previous.bottom
            ? []
            : ids.map((id) =>
                catalogSubtreeScrollExtent(owner, id, tree, (n) =>
                  oldRects.has(n) ? oldRects.get(n) : layoutMap.get(n),
                ),
              );
        const next = catalogUpdatedScrollExtent(previous, before, after);
        if (next) extents.set(owner, next);
        else extents.delete(owner);
      }
      // Structure (children added, removed, moved) and a descendant that starts or stops
      // clipping change the descent itself: the owner measures it again when asked.
      for (const id of [...regions, ...clipChanged]) {
        extents.delete(id);
        const owner = clippingOwnerOf(id);
        if (owner) extents.delete(owner);
      }
      // A moved or resized box changes the scroll range of its nearest clipping ancestor: a
      // scroll/auto box draws again when its scrollbar changes (only then — a page body that
      // scrolls is not rebuilt for every edit inside it; a paint edit moves no range).
      const rectOf = (id: string) => layoutMap.get(id);
      // Removing/reordering a descendant can change the scroll extent even if every surviving
      // box kept its rect (a fixed-size inner container may have overflowed its scroll owner).
      for (const id of new Set([...changedRects.keys(), ...regions])) {
        let cursor = input(id)?.parentId;
        for (let depth = 0; cursor && depth <= 32; depth += 1) {
          const owner = input(cursor);
          if (!owner) break;
          if (catalogOverflowClips(owner.visual.overflow)) {
            if (
              !reRegister.has(cursor) &&
              catalogOverflowScrolls(owner.visual.overflow) &&
              JSON.stringify(scrollStateOf(owner, rectOf).range) !==
                scrollbars.get(cursor)
            ) {
              reRegister.add(cursor);
              patchRoots.add(cursor);
              scrollRepaint.add(cursor);
            }
            break;
          }
          cursor = owner.parentId;
        }
      }
      // ADR-267: a sticky box whose constraints changed (its section grew, an item moved the
      // containing block's end) draws again though its own rect did not change — a seed of the
      // placement below, or it would keep its old place (`placeRegion` records nothing off the
      // seed paths).
      const stickyChanged = new Set<string>();
      const nextSticky = root.getStickyConstraints();
      if (stickyOf.size || nextSticky.size) {
        const next = nextSticky;
        for (const id of new Set([...stickyOf.keys(), ...next.keys()])) {
          if (!input(id) || !layoutMap.has(id)) continue;
          if (JSON.stringify(stickyOf.get(id)) === JSON.stringify(next.get(id)))
            continue;
          reRegister.add(id);
          patchRoots.add(id);
          stickyChanged.add(id);
        }
        stickyOf = next;
      }
      for (const id of reRegister) registerNode(id);
      // ADR-269: a child a scroll could not place records again where its context now puts it.
      const scrollRecorded = new Set(
        [...scrollSeeds].filter((id) => input(id) && layoutMap.has(id)),
      );
      scrollSeeds.clear();
      for (const id of scrollRecorded) patchRoots.add(id);
      // Patch only the top-most roots: a root inside another root's subtree is rebuilt with it.
      const roots = [...patchRoots].filter((id) => {
        for (let cursor = input(id)?.parentId; cursor;) {
          if (patchRoots.has(cursor)) return false;
          cursor = input(cursor)?.parentId;
        }
        return true;
      });
      let subtreeNodeVisits = 0;
      let commandWrites = 0;
      // ADR-269 (r1 H2): the scrolls since the last update — nothing recorded, the area draws.
      const propertyChanged = [...pendingProperty.owners];
      let damage: BoundingBox | undefined = pendingProperty.damage;
      let damageComplete =
        (roots.length > 0 || propertyChanged.length > 0) &&
        !pendingProperty.full;
      pendingProperty.owners.clear();
      pendingProperty.damage = undefined;
      pendingProperty.full = false;
      const replacementSpans =
        process.env.NODE_ENV === "development"
          ? new Map<string, number>()
          : undefined;
      /** `recordSubtree` with this update's counts. */
      const patchSubtree = (
        id: string,
        pageLayer = false,
        placed?: SubtreeBuildContext,
      ): SubtreePatchOutcome => {
        const { patch, replacement } = recordSubtree(id, pageLayer, placed);
        if (!replacement) return patch;
        subtreeNodeVisits += replacement.subtreeSpans.size;
        if (!patch.applied) return patch;
        const span = replacement.subtreeSpans.get(id)!;
        commandWrites += span.end - span.start;
        if (replacementSpans) {
          const at = createCommandReader(replacement.commands);
          const open: Array<{ id: string; start: number }> = [];
          for (let index = span.start; index < span.end; index += 1) {
            const command = at(index)!;
            if (command.type === CMD_ELEMENT_BEGIN)
              open.push({ id: command.elementId, start: index });
            else if (command.type === CMD_ELEMENT_END) {
              const begin = open.pop()!;
              replacementSpans.set(begin.id, index + 1 - begin.start);
            }
          }
        }
        return patch;
      };
      // ADR-264 Phase 2: inside each region only changed records (and structure, scrollbars) are
      // recorded again; ancestors whose box changed record their own commands, subtrees that
      // only moved are placed (`placeRegion`). `translateOff` (dev) keeps the whole-region splice.
      const translateOn = !(
        process.env.NODE_ENV === "development" && renderDebug.translateOff
      );
      // A scroll owner whose scrollbar changed (not its record) records only its own commands.
      const carousels = new Set<CatalogConsumerNode>();
      for (const id of [...dirty, ...changedRects.keys(), ...regions]) {
        const record = input(id) ?? bound.get(id);
        const owner = record && carouselOwnerOfLayoutChange(record, input);
        if (owner) carousels.add(owner);
      }
      for (const carousel of carousels) measureCarouselPages(root, carousel);
      const seeds = new Set([
        ...dirty,
        ...regions,
        ...stickyChanged,
        ...scrollRecorded,
      ]);
      const top = new Set(roots);
      const onPath = new Set<string>();
      for (const id of [...seeds, ...changedRects.keys(), ...scrollRepaint])
        for (
          let cursor: string | undefined = id;
          cursor && !onPath.has(cursor);
          cursor = top.has(cursor) ? undefined : input(cursor)?.parentId
        )
          onPath.add(cursor);

      const movedOnly = (id: string) =>
        changedRects.has(id) &&
        !resized(oldRects.get(id), changedRects.get(id)) &&
        boundLayoutInputs.get(id) === root.getAppliedLayoutInput(id) &&
        boundParts.get(id) === partInput(id) &&
        !(childrenMap.get(id) ?? []).some((child) => onPath.has(child.id));
      // ADR-269 Phase 0: the writes of patch roots that cover a scrolled box (dev count).
      let scrollWrites = 0;
      const coversScrolled = (root: string) => {
        for (const id of scrolled)
          for (let c: string | undefined = id; c; c = input(c)?.parentId)
            if (c === root) return true;
        return false;
      };
      // ADR-307: a region that holds a fixed box or an overlay cannot be spliced on its own — the
      // box is drawn in its page's layer. The page is recorded again instead of the whole scene
      // (a page filled in units took a full bind per task otherwise).
      const pageOf = (id: string) => {
        let cursor = id;
        for (
          let parent = input(cursor)?.parentId;
          parent && input(parent);
          parent = input(cursor)?.parentId
        )
          cursor = parent;
        return cursor;
      };
      const pagesRecorded = new Set<string>();
      for (const id of roots) {
        if (pagesRecorded.size && pagesRecorded.has(pageOf(id))) continue;
        if (!stream.subtreeBuildContextByElement.get(id))
          return rebind(id, "subtree-context");
        const writesBefore = commandWrites;
        let placed: SubtreePatchOutcome & Partial<PlaceRegionResult> =
          translateOn
            ? placeRegion({
                stream,
                rootId: id,
                childrenMap,
                layoutMap,
                revision: {
                  presentationRevision: revision + 1,
                  baseCanonicalRevision: stream.baseCanonicalRevision,
                },
                isSeed: (node) => seeds.has(node),
                onPath: (node) => onPath.has(node),
                movedOnly,
                patchSubtree: (id, placed) => patchSubtree(id, false, placed),
              })
            : patchSubtree(id);
        if (
          !placed.applied &&
          placed.reason === "top-layer" &&
          !getDragVisualOffset()
        ) {
          const pageId = pageOf(id);
          placed = patchSubtree(pageId, true);
          if (placed.applied) pagesRecorded.add(pageId);
        }
        if (!placed.applied)
          return rebind(id, `splice-rejected:${placed.reason ?? "unknown"}`);
        // No hit bounds before or after: the subtree is clipped away entirely — nothing to redraw.
        if (placed.unsafePaint) damageComplete = false;
        else if (placed.damageBounds)
          damage = unionBox(damage, placed.damageBounds);
        translated.push(...(placed.translated ?? []));
        commandWrites += placed.selfWrites ?? 0;
        if (scrolled.size && (scrollRecorded.has(id) || coversScrolled(id)))
          scrollWrites += commandWrites - writesBefore;
      }
      if (process.env.NODE_ENV === "development" && scrolled.size) {
        if (scrollWrites) {
          renderCounters.scrollRecordCalls += 1;
          renderCounters.scrollRecordCommands += scrollWrites;
        }
        scrolled.clear();
      }
      if (replacementSpans)
        countPatchRegions(
          roots,
          replacementSpans,
          [...dirty, ...regions],
          changedRects,
          oldRects,
        );
      for (const id of new Set([...dirty, ...reconciled])) {
        if (input(id))
          boundLayoutInputs.set(id, root.getAppliedLayoutInput(id));
        boundParts.set(id, partInput(id));
      }
      dirty.clear();
      return {
        status: "patched",
        rebound: [...reRegister],
        geometryChanged: [...changedRects.keys()],
        geometryQueries,
        patchRoots: roots,
        subtreeBuilds: roots.length,
        translated,
        propertyChanged,
        subtreeNodeVisits,
        commandWrites,
        // An empty box = the splices changed nothing visible (the renderer draws nothing).
        ...(damageComplete
          ? { damage: damage ?? { x: 0, y: 0, width: 0, height: 0 } }
          : {}),
      };
    };
    /** Whether a record is a scroll/auto box with somewhere to scroll. */
    const scrollable = (id: string) => {
      const range = ranges.get(id);
      return !!range && (range.maxScrollTop > 0 || range.maxScrollLeft > 0);
    };
    /**
     * ADR-269 Phase 1: place a scroll — the owner's property node takes the new position (the
     * executor reads it; the scrollbar thumb follows it), the children's maps move by the delta
     * (`applyScrollDelta`), and the change waits in `pendingProperty` for the next update. Nothing
     * is recorded but the children a scroll cannot place (sticky). False = cannot (the caller
     * records the owner's subtree again).
     */
    const placeScroll = (
      id: string,
      before: { scrollTop: number; scrollLeft: number },
      after: { scrollTop: number; scrollLeft: number },
      range: { maxScrollTop: number; maxScrollLeft: number },
    ): boolean => {
      const data = getSkiaNode(id);
      if (!data || !stream.subtreeBuildContextByElement.has(id)) return false;
      const result = applyScrollDelta({
        stream,
        ownerId: id,
        dx: before.scrollLeft - after.scrollLeft,
        dy: before.scrollTop - after.scrollTop,
        layoutMap,
      });
      if (!result) return false;
      setScrollNode(id, scrollNodeOf(id, data, after, range));
      for (const child of result.rerecord) scrollSeeds.add(child);
      pendingProperty.owners.add(id);
      // The owner's box holds its scrollbar and its children's old and new places (they are
      // clipped to it) — unless one paints outside its hit area.
      if (result.unsafePaint) pendingProperty.full = true;
      const hit = stream.hitBoundsMap.get(id);
      if (hit) pendingProperty.damage = unionBox(pendingProperty.damage, hit);
      if (result.damageBounds)
        pendingProperty.damage = unionBox(
          pendingProperty.damage,
          result.damageBounds,
        );
      return true;
    };
    /**
     * Scroll a box by a wheel delta (clamped to its range). A change redraws the box at the next
     * `update` — placed (ADR-269), or its subtree recorded again when it cannot be placed or the
     * dev switch `propertyNodesOff` asks for the old way; false = no change.
     */
    const scrollBy = (id: string, deltaX: number, deltaY: number) => {
      const range = ranges.get(id);
      if (!range) return false;
      const current = offsets.get(id) ?? { scrollTop: 0, scrollLeft: 0 };
      const next = {
        scrollTop: Math.min(
          Math.max(current.scrollTop + deltaY, 0),
          range.maxScrollTop,
        ),
        scrollLeft: Math.min(
          Math.max(current.scrollLeft + deltaX, 0),
          range.maxScrollLeft,
        ),
      };
      if (
        next.scrollTop === current.scrollTop &&
        next.scrollLeft === current.scrollLeft
      )
        return false;
      offsets.set(id, next);
      // The box scrolled: the thumb of each axis that moved shows (placed below, or registered
      // again) until its linger ends.
      if (next.scrollLeft !== current.scrollLeft) shownScrollbars.x.show(id);
      if (next.scrollTop !== current.scrollTop) shownScrollbars.y.show(id);
      if (process.env.NODE_ENV === "development") scrolled.add(id);
      if (
        !(
          process.env.NODE_ENV === "development" && renderDebug.propertyNodesOff
        ) &&
        placeScroll(id, current, next, range)
      )
        return true;
      dirty.add(id);
      return true;
    };
    /**
     * An axis of a box's scrollbar faded a step or ended its linger (a timer, outside any update):
     * its entry takes that thumb's share, or drops it (the other axis's stays while it lingers),
     * and its box draws again at the update the Canvas is told to run — the path a scroll takes
     * (`pendingProperty`: nothing recorded). The thumb is drawn inside the box's clip.
     */
    endScrollbar = (id) => {
      const node = scrollNodeAt(id);
      const data = getSkiaNode(id);
      const range = ranges.get(id);
      if (!node?.bar || !data || !range) return;
      setScrollNode(id, scrollNodeOf(id, data, node, range));
      pendingProperty.owners.add(id);
      const hit = stream.hitBoundsMap.get(id);
      if (hit) pendingProperty.damage = unionBox(pendingProperty.damage, hit);
      notifyPropertyNodes();
    };
    /**
     * ADR-270 Phase 1: images finished loading — the live records that looked them up are dirty, so
     * the next `update()` derives their node data again (a cache hit now) and splices their
     * subtrees with the frame's other changes. Returns how many records were seeded.
     */
    const seedImageOwners = (urls: Iterable<string>): number => {
      let seeded = 0;
      for (const url of urls)
        // A copy: registering a record again rewrites its entries.
        for (const id of [...(imageOwners.get(url) ?? [])]) {
          // A record removed in the same frame goes with its parent's structure change.
          if (!bound.has(id) || !root.canvasInputs.has(id) || dirty.has(id))
            continue;
          dirty.add(id);
          seeded += 1;
        }
      return seeded;
    };
    /**
     * ADR-306 (R1): a Chart family finished loading — the bound Charts of a family type drew a
     * pending scene (`chart_scene` computes synchronously and never loads). They are dirty, so the
     * next `update()` derives their node data again with the family in place (no rebind).
     */
    const seedChartFamilyRecords = (
      type: "Chart" | "EventCalendarView" = "Chart",
    ): number => {
      let seeded = 0;
      for (const [id, node] of bound) {
        if (dirty.has(id) || !root.canvasInputs.has(id)) continue;
        if (
          root.typeOf(node) !== type &&
          !(type === "EventCalendarView" && isGanttPart(node.props))
        )
          continue;
        // (ADR-328 · 352 — 레이어 · 마지막 값 · 무늬를 켠 직교 Chart 도 그 chunk 를 기다린다.)
        // (ADR-352 Phase 7 — 데이터가 없는 Chart 는 종류와 상관없이 자리 모양의 chunk 를 기다린다.)
        const { data } = node.props;
        if (
          type === "Chart" &&
          chartPartsNeeded(node.props).length === 0 &&
          Array.isArray(data) &&
          data.length > 0 &&
          node.derivedProps?.isSkeleton !== true
        )
          continue;
        dirty.add(id);
        seeded += 1;
      }
      return seeded;
    };
    return {
      get stream() {
        return stream;
      },
      /**
       * Drag top-layer changes only command order/clip context; retain nodes and subscriptions.
       * The dragged subtrees move to and from the top layer by a splice (`dragLayerSplice.ts` —
       * the same stream a full build gives); what it refuses is built in full.
       */
      refreshPresentation: () => {
        const dragIds = getDragVisualOffset()?.elementIds;
        const splice = !(
          process.env.NODE_ENV === "development" && renderDebug.dragSpliceOff
        );
        const held = dragLayer;
        dragLayer = undefined;
        const scene = { childrenMap, layoutMap };
        let spliced = false;
        if (splice && held && !dragIds?.size) {
          spliced = exitDragLayer(stream, scene, held).ok;
        } else if (splice && !held && dragIds?.size) {
          const entered = enterDragLayer(stream, scene, dragIds);
          if (entered.ok) dragLayer = entered.value;
          spliced = entered.ok;
        }
        if (!spliced)
          stream = buildStream({
            presentationRevision: stream.presentationRevision + 1,
            baseCanonicalRevision: stream.baseCanonicalRevision,
            presentationRevisionByRootKey: stream.presentationRevisionByRootKey,
          });
        // The next patch's revision follows the presentation revision this raised (a patch at or
        // under the stream's revision is refused as stale — the scene binds again).
        revision = Math.max(revision, stream.presentationRevision);
      },
      bindingIds: [...resolvedBindingIds],
      unpainted,
      update,
      movePageRoots,
      scrollable,
      scrollBy,
      seedImageOwners,
      seedChartFamilyRecords,
      /** Verification (ADR-270): the records that looked up an image URL. */
      imageOwnersOf: (url: string): readonly string[] => [
        ...(imageOwners.get(url) ?? []),
      ],
      /**
       * Verification (ADR-263 G4): the extent a scroll/auto box keeps between updates (null when
       * dropped — measured again when asked) next to a fresh full descent.
       */
      scrollExtentCheck: (id: string) => ({
        kept: extents.get(id) ?? null,
        fresh: catalogScrollExtent(id, tree, (n) => layoutMap.get(n)),
      }),
      dispose: () => {
        // (A rebind · another root · the Canvas leaving: no timer reaches this scene again.)
        shownScrollbars.x.dispose();
        shownScrollbars.y.dispose();
        unsubscribe.forEach((off) => off());
        registeredIds.forEach(unregisterSkiaNode);
        ranges.forEach((_, id) => deleteScrollNode(id));
      },
    };
  } catch (error) {
    registeredIds.forEach(unregisterSkiaNode);
    throw error;
  }
}
