import { namePart } from "@composition/rendering/renderers/shapePart";
import { chartFileDrawing } from "./chartFileDrawing";
import { edgePixels } from "./boxModel";
import { catalogOtpInputShapes } from "./otpInputShapes";
import { isGanttPart } from "../../../../../packages/shared/src/catalog/resolution/tableTimelineSource";
import { calendarShapeRenderer } from "./eventCalendarShapeLoader";
import { activeComponentRulesTable } from "../../../../../packages/shared/src/catalog/designSystem/active";
import {
  catalogResizableGripRect,
  catalogResizablePillRect,
  RESIZABLE_GRIP,
  RESIZABLE_PILL,
} from "../../../../../packages/shared/src/catalog/document/resizableChrome";
import { CATALOG_FIELD_ERROR_ICON } from "../../../../../packages/shared/src/catalog/runtime/fieldPrefix";
import { catalogResizableHandleLook } from "../../../../../packages/shared/src/catalog/runtime/resizablePanels";
import {
  catalogStepChromeColors,
  catalogStepChromeRects,
  catalogStepGlyph,
  catalogStepSize,
  STEP_CHECK_ICON,
  STEP_CHECK_STROKE,
  STEP_GLYPH_SIZE,
  STEP_GLYPH_WEIGHT,
  STEP_TYPE,
  STEP_VISUAL_BORDER,
  type StepState,
} from "../../../../../packages/shared/src/catalog/rule/stepList";
import {
  catalogStepLineHeight,
  catalogStepTrackGap,
} from "../../../../../packages/shared/src/catalog/runtime/stepList";
import { catalogRadiusPx } from "../../../../../packages/shared/src/catalog/rule/themeRadius";
import {
  catalogTimelineChromeColors,
  catalogTimelineChromeRects,
  TIMELINE_ITEM_TYPE,
  TIMELINE_MARKER_BORDER,
} from "../../../../../packages/shared/src/catalog/rule/timeline";
import {
  catalogTimelineGeometryOf,
  catalogTimelineTrackGap,
} from "../../../../../packages/shared/src/catalog/runtime/timeline";
import {
  catalogRatingBox,
  catalogRatingScaledStarPaths,
  catalogRatingSize,
  catalogRatingStarColor,
  catalogRatingStarFills,
  catalogRatingStarPlaces,
  RATING_TYPE,
} from "../../../../../packages/shared/src/catalog/rule/rating";
import { catalogRatingStart } from "../../../../../packages/shared/src/catalog/runtime/rating";
import { catalogRatingFlexOf } from "../../../../../packages/shared/src/catalog/runtime/ratingFlex";
import {
  PICKER_INVALID_ICON,
  PICKER_INVALID_WIDTH,
  pickerInvalidGlyph,
} from "../../../../../packages/shared/src/catalog/document/pickerTrigger";
import {
  buildCatalogShapes,
  chartFamilyError,
  chartPartsMissing,
  chartSkeletonMissing,
  chartUnconnected,
  type ChartRow,
  composeCatalogShapes,
  cssVarToTokenRef,
  DEFAULT_SANS_STACK,
  getSkiaPrimitive,
  getSkiaPrimitiveMode,
  loadChartFamily,
  resolveToken,
  snapBorderWidth,
  type Shape,
  type SizeSpec,
  type TokenRef,
} from "@composition/rendering";
import { getPrimitiveBinding } from "@composition/shared";
import {
  evaluateConditionTree,
  type ConditionSet,
  type ConditionalValue,
} from "../../../../../packages/shared/src/catalog/rule/conditionTree";
import {
  catalogInvalidBorderColor,
  catalogQuietStyles,
} from "../../../../../packages/shared/src/catalog/runtime/quietStyles";
import type { SkiaNodeData } from "../workspace/canvas/skia/nodeRendererTypes";
import { ruleVariantToVisual } from "../workspace/canvas/skia/resolveSkiaVisualRule";
import {
  normalizeMiddleBaselineTextLineHeight,
  resolveLineHeightValue,
} from "../workspace/canvas/skia/specBuildHelpers";
import { specShapesToSkia } from "../workspace/canvas/skia/specShapeConverter";
import { resolveBorderGeometry } from "../workspace/canvas/styleConversion/borderGeometry";
import {
  alignShare,
  justifyShare,
  stacksItems,
  type CatalogCompositionRoot,
  type CatalogConsumerNode,
} from "./compositionRoot";
import {
  catalogItemTrailingIcon,
  catalogLinkOutCardEndInset,
  catalogLinkOutGlyph,
} from "../../../../../packages/shared/src/catalog/document/itemLinks";
import { chartStateText } from "../../../../../packages/shared/src/i18n/chartStateText";
import { catalogInlineAlertIcon } from "../../../../../packages/shared/src/catalog/document/inlineAlertIcon";
import {
  CATALOG_TOAST_CLOSE_GLYPH_SIZE,
  CATALOG_TOAST_CLOSE_ICON,
  catalogToastEdge,
  catalogToastIcon,
} from "../../../../../packages/shared/src/catalog/document/toastChrome";
import {
  CATALOG_DIALOG_CLOSE_GLYPH_SIZE,
  CATALOG_DIALOG_CLOSE_ICON,
  CATALOG_DIALOG_CLOSE_INSET,
} from "../../../../../packages/shared/src/catalog/document/dialogChrome";
import {
  colorIntToFloat32,
  cssColorToAlpha,
  cssColorToHex,
  parseTextDecoration,
} from "../workspace/canvas/styleConversion/styleConverter";
import {
  catalogBoxDisplay,
  catalogBoxModel,
  catalogTextTypography,
  type CatalogTextTypography,
} from "../../../../../packages/shared/src/catalog/runtime/boxModel";
import { applyTextTransform } from "../../../../../packages/shared/src/catalog/runtime/textTransform";
import { catalogOverflowClips } from "./canvasOverflow";
import { catalogTreeCellGlyph } from "../../../../../packages/shared/src/catalog/runtime/tableTreeCell";
import { catalogBorderSideWidths } from "../../../../../packages/shared/src/catalog/runtime/authoredStyle";
import {
  catalogGanttLine,
  catalogGanttListHeaderLine,
} from "../../../../../packages/shared/src/catalog/runtime/tableCellMerge";
import {
  SHEET_HANDLE,
  catalogSheetHandleRect,
} from "../../../../../packages/shared/src/catalog/document/sheetChrome";
import { catalogSideNavIndicator } from "../../../../../packages/shared/src/catalog/runtime/sideNav";
import { catalogToggleIndicatorMetrics } from "../../../../../packages/shared/src/catalog/document/rulePartRules";
import {
  CHILD_PROP_MERGE_TYPES,
  catalogRuleTextColor,
  catalogContainerOutline,
  catalogStateOutline,
  catalogToggleContentColor,
  catalogRulePaint,
  cssVarColor,
  type CatalogRuleShapeInput,
} from "./rulePaint";

/**
 * ADR-248 Canvas executor for rule-backed definitions (`LibraryDefinition.ruleId`): the node's
 * D3 rule (variant/state paint, sub-part structure) plus its resolved props and authored visual
 * writes → the catalog shape generators (`@composition/rendering`) → CanvasKit node data.
 *
 * Execution capability tables below are binding-level data (which types own their children,
 * merge child props, or need their box size); they are not visual values.
 */

/** Types whose shape generators lay out against the actual box size. */
const BOX_SIZE_TYPES: ReadonlySet<string> = new Set([
  // The avatar circle is its box (a Tag slot chip sizes it 16; `Avatar.tsx` inlines the same box).
  "Avatar",
  "ProgressCircle",
  // (The status dot centres on the row — its text line, S2 sets no height: ADR-295 후속 B3.)
  "StatusLight",
  // (Its `isDot` circle fills its box.)
  "Badge",
  "Tag",
  "Breadcrumbs",
  "Tabs",
  "TabList",
  "Tab",
  "Toast",
  "ProgressBar",
  "ProgressBarTrack",
  "Meter",
  "MeterTrack",
  "TextField",
  "TextArea",
  "Input",
  "TokenInput",
  "Select",
  "Cascader",
  "ComboBox",
  "SearchField",
  "NumberField",
  "GridList",
  "Image",
  "Slider",
  "SliderTrack",
  // (S2 thumb — a circle or the precise bar, drawn at its box: 2026-11-18.)
  "SliderThumb",
  // ADR-258 Phase 2: the Color controls' gradient · ring · handle are drawn at the box.
  "ColorArea",
  "ColorWheelTrack",
  "ColorThumb",
  // (A picker's selected swatch draws S2's selection ring at its box — `color_swatch`.)
  "ColorSwatch",
  "ListBox",
  // (An item's line is at its box's bottom and its text wraps in its box's width — `listbox_item`.)
  "ListBoxItem",
  "ColorField",
  "TagList",
  "CalendarHeader",
  // The calendar's day cells follow its grid's laid-out width (2026-10-13).
  "CalendarGrid",
  "DateInput",
  "Chart",
]);

function resolveSize(
  size: Record<string, unknown>,
  theme: "light" | "dark",
): Record<string, unknown> {
  const resolved: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(size))
    resolved[key] =
      typeof value === "string" && /^\{[\w]+\.[^{}]+\}$/.test(value)
        ? resolveToken(value as TokenRef, theme)
        : value;
  return resolved;
}

/**
 * The primitive context of a rule-backed node at its box (`ctx` — what a primitive draws from): its
 * rule paint (`catalogRulePaint`), the variant's visual meta, the size spec and the resolved size
 * values under the authored style.
 */
function ruleShapeContext(input: CatalogRuleShapeInput) {
  const painted = catalogRulePaint(input, input.rect);
  const { style, variant, size, paint, theme } = painted;
  // Text drawn from a rule inherits the document font like any DOM box: the node's, its ancestors',
  // the locale's or the theme's. A variant's own family (Code · Kbd) stays under an authored one.
  const family = catalogTextTypography(input.node).fontFamily;
  const authored = painted.props.style as Record<string, unknown> | undefined;
  const inherits =
    family !== undefined &&
    (variant?.fontFamily === undefined ||
      input.authoredVisual.fontFamily !== undefined) &&
    authored?.fontFamily === undefined;
  const props = inherits
    ? { ...painted.props, style: { ...authored, fontFamily: family } }
    : painted.props;
  // ADR-295 Phase 3c-2b: a toggle's indicator carries size-map tokens · the Switch track's font ratio
  //   — the primitive draws the px under the installed maps (`catalogToggleIndicatorMetrics`).
  const indicator =
    input.rule.structure?.archetype === "toggle-indicator"
      ? catalogToggleIndicatorMetrics(size as never)
      : undefined;
  const ctx = {
    props,
    size: (indicator ? { ...size, indicator } : size) as unknown as SizeSpec,
    visual: variant ? ruleVariantToVisual(variant) : undefined,
    paint,
    style: {
      ...resolveSize(size as Record<string, unknown>, theme),
      ...style,
      // (A primitive reads the family here or in `props.style` — an Avatar's initials, a Chart's words.)
      ...(inherits ? { fontFamily: family } : {}),
      indicatorColor: catalogToggleContentColor(input),
    } as Record<string, unknown>,
    theme,
  };
  return { ctx, theme };
}

/**
 * An invalid field's box border in the rule's `&[data-invalid]` color (`catalogInvalidBorderColor`
 * — the DOM sheet's same selector over RAC's `data-invalid`). A document's explicit state border
 * still wins.
 */
function invalidBorder(input: CatalogRuleShapeInput, shapes: Shape[]): Shape[] {
  const color = catalogInvalidBorderColor(
    input.rule,
    { ...input.node.props, ...input.node.derivedProps },
    input.state,
  );
  if (!color) return shapes;
  const state = input.state ? input.node.stateVisual?.[input.state] : undefined;
  if (
    state?.borderColor !== undefined ||
    input.authoredVisual.borderColor !== undefined
  )
    return shapes;
  const backgrounds = new Set(
    shapes
      .filter(
        (shape) =>
          "presentationRole" in shape &&
          shape.presentationRole === "background-fill" &&
          "id" in shape,
      )
      .map((shape) => (shape as { id: string }).id),
  );
  const theme = input.theme ?? "light";
  return shapes.map((shape) =>
    shape.type === "border" && shape.target && backgrounds.has(shape.target)
      ? { ...shape, color: cssVarColor(color, theme) as string }
      : shape,
  );
}

/** Shapes for one rule-backed node (before conversion; exposed for shape-level checks). */

/**
 * A border width token in px. ADR-345 2e: a set's width of 0 is a width (`|| 2` turned it into 2 —
 * the DOM wrote 0); only an unresolved token falls back.
 */
function borderTokenPx(ref: string, theme: "light" | "dark"): number {
  const px = Number(resolveToken(ref as TokenRef, theme));
  return Number.isFinite(px) ? px : 2;
}

export function catalogRuleShapes(input: CatalogRuleShapeInput): Shape[] {
  const base = ruleShapes(input);
  if (input.node.props.catalogGanttListHeader) {
    // (The label spans the header and draws its bottom line — the DOM's `[data-gantt-list-header]`;
    //  the cell has none, the Column rule's `gantt-list-header` block.)
    const bottom = input.rect.height;
    const line = catalogGanttListHeaderLine();
    for (const shape of base) {
      if (shape.type !== "text") continue;
      shape.baseline = "middle";
      shape.y = (bottom - line) / 2;
    }
    base.push({
      type: "rect",
      x: 0,
      y: bottom - line,
      width: input.rect.width,
      height: line,
      fill: resolveToken("{color.border}", input.theme ?? "light") as string,
    });
    // (The start side's edge column: its end line in its last pixel, where its body cells draw
    //  their pinned edge — the time axis right after it draws no start tick line,
    //  `tableTimelineShapes.ts`.)
    if (
      input.node.props._pinnedEdge === true &&
      input.node.props._pinned === "start"
    )
      base.push({
        type: "rect",
        x: input.rect.width - catalogGanttLine(),
        y: 0,
        width: catalogGanttLine(),
        height: bottom,
        fill: resolveToken("{color.border}", input.theme ?? "light") as string,
      });
  }
  const shapes = [
    ...base,
    ...linkOutShapes(input),
    ...inlineAlertIconShapes(input),
    ...catalogToastChromeShapes(input),
    ...catalogDialogChromeShapes(input),
    ...catalogSheetHandleShapes(input),
    ...catalogResizableHandleShapes(input),
    ...namePart([...catalogStepChromeShapes(input)], "marker"),
    ...catalogTimelineChromeShapes(input),
    ...namePart([...catalogRatingStarShapes(input)], "star"),
    ...pickerChromeShapes(input, base),
    ...fieldErrorIconShapes(input),
    ...sideNavIndicatorShapes(input),
    ...treeCellChevronShapes(input),
  ];
  const quiet = catalogQuietStyles(
    input.rule,
    { ...input.node.props, ...input.node.derivedProps },
    input.state,
  );
  if (!quiet) return invalidBorder(input, shapes);
  const border = /^(\d+(?:\.\d+)?)px solid (.+)$/.exec(
    quiet["border-bottom"] ?? "",
  );
  if (!border) throw new Error("CATALOG_QUIET_BORDER_UNSUPPORTED");
  const theme = input.theme ?? "light";
  const state = input.state ? input.node.stateVisual?.[input.state] : undefined;
  // Quiet releases rest box paint in both consumers. A document's explicit state write still
  // wins, just as the DOM state sheet wins over the quiet selector.
  const fill = state?.backgroundColor ?? state?.fill ?? quiet.background;
  const radius = Number(state?.radius ?? quiet["border-radius"]);
  const borderColor = state?.borderColor ?? quiet["border-color"];
  // (The underline is the bottom side: a state's bottom longhand, else its shorthand, else the
  // quiet rule's — read through the one border-geometry helper, ADR-219.)
  const width = snapBorderWidth(
    resolveBorderGeometry(state, { borderWidth: Number(border[1]) }).widths[2],
  );
  const color = cssVarColor(
    state?.borderColor ?? quiet["border-bottom-color"] ?? border[2],
    theme,
  ) as string;
  const backgrounds = new Set(
    shapes
      .filter(
        (shape) =>
          "presentationRole" in shape &&
          shape.presentationRole === "background-fill" &&
          "id" in shape,
      )
      .map((shape) => (shape as { id: string }).id),
  );
  const painted = shapes.flatMap((shape): Shape[] => {
    if (
      shape.type === "border" &&
      shape.target &&
      backgrounds.has(shape.target)
    )
      return borderColor === "transparent"
        ? []
        : [
            {
              ...shape,
              color: cssVarColor(borderColor, theme) as string,
              radius,
            },
          ];
    if (
      (shape.type === "roundRect" || shape.type === "rect") &&
      shape.id &&
      backgrounds.has(shape.id)
    )
      return [
        {
          ...shape,
          type: "roundRect",
          fill: cssVarColor(fill, theme) as string,
          radius,
        },
      ];
    return [shape];
  });
  painted.push({
    type: "line",
    x1: 0,
    x2: input.rect.width,
    y1: input.rect.height - width / 2,
    y2: input.rect.height - width / 2,
    stroke: color,
    strokeWidth: width,
  });
  return painted;
}

/**
 * ADR-259 Phase 1 — S2's link-out glyph of an item that opens a new tab (`catalogItemTrailingIcon`): in
 * the end padding the layout added (`catalogLinkOutPaddingRight`), its own right padding (and its
 * border) outside it, centred on the box — a card's in its bottom padding instead
 * (`catalogLinkOutCardEndInset`); the item's text color (S2 `currentColor`). The DOM draws the same glyph
 * box (`domBinding` — `catalogLinkOutGlyph`).
 */
/**
 * ADR-315 Phase 5 증분 5b-3 — a group's tree cell (`catalogTreeCellGlyph`): the DOM's RAC expand
 * button (`CatalogTableCell` — lucide chevron-right `1em`, centred in a `1lh` square at the
 * content's start, turned 90° when open) in the room the box keeps (`catalogBoxModel`), in the
 * cell's text color. The x is in the padding box, as `linkOutShapes`'.
 */
function treeCellChevronShapes(input: CatalogRuleShapeInput): Shape[] {
  const glyph = catalogTreeCellGlyph(input.node);
  if (!glyph || glyph.placeholder) return [];
  const start = Number(catalogBoxModel(input.node).padding?.left ?? 0);
  // (A cell carrying its row's line — a merged Table's, a nested group row's: the button is in the
  //  middle of the box above the line, as the DOM's content box. In the whole box it sat half a
  //  pixel low — 2026-12-24.)
  const sides = catalogBorderSideWidths(input.node.visual);
  const uneven = sides && sides[0] !== sides[2];
  return [
    {
      type: "icon_font",
      iconName: glyph.expanded ? "chevron-down" : "chevron-right",
      x: start - glyph.reserve + glyph.lineHeight / 2,
      ...(uneven
        ? { y: 0, baseline: "middle", contentInsetY: [sides[0], sides[2]] }
        : { y: input.rect.height / 2 }),
      fontSize: glyph.fontSize,
      fill:
        catalogRuleTextColor(input) ??
        (resolveToken(
          "{color.neutral}" as TokenRef,
          input.theme ?? "light",
        ) as string),
      strokeWidth: 2,
    } as Shape,
  ];
}

function linkOutShapes(input: CatalogRuleShapeInput): Shape[] {
  // (or a ListView item's chevron while it has child items — S2 `hasChildItems`, same place)
  const icon = catalogItemTrailingIcon(input.type, input.node.props);
  if (!icon) return [];
  const glyph = catalogLinkOutGlyph(input.type, input.node.props.size);
  const box = catalogBoxModel(input.node);
  // An icon's x is in the padding box (the shape converter shifts it past the border — the DOM
  // glyph is placed from the padding box too): the padding box width less the own right padding.
  const border = snapBorderWidth(edgePixels(box.borderWidth));
  const ownRight = edgePixels(box.padding?.right) + border * 2;
  const color =
    catalogRuleTextColor(input) ??
    (resolveToken(
      "{color.neutral}" as TokenRef,
      input.theme ?? "light",
    ) as string);
  // A card (`catalogLinkOutCardEndInset`): in its bottom padding, its end at the texts' end.
  const cardEnd = catalogLinkOutCardEndInset(input.type);
  return [
    {
      type: "icon_font",
      iconName: icon,
      x:
        input.rect.width -
        (cardEnd === undefined ? ownRight : border * 2 + cardEnd) -
        glyph.size / 2,
      y:
        cardEnd === undefined
          ? input.rect.height / 2
          : input.rect.height -
            border * 2 -
            edgePixels(box.padding?.bottom) / 2,
      fontSize: glyph.size,
      fill: color,
      strokeWidth: 2,
    } as Shape,
  ];
}

/**
 * S2 InlineAlert's variant icon (`catalogInlineAlertIcon`): at the padding box's top end (S2 floats
 * it inline-end — its top at the content box's, its end at the content box's end), in S2's
 * `--iconPrimary`. The DOM draws the same glyph box (`domBinding` — `InlineAlertIcon`).
 */
function inlineAlertIconShapes(input: CatalogRuleShapeInput): Shape[] {
  if (input.type !== "InlineAlert") return [];
  const icon = catalogInlineAlertIcon(input.node.props);
  if (!icon) return [];
  const box = catalogBoxModel(input.node);
  // (An icon's x · y are in the padding box — the shape converter shifts them past the border.)
  const border = snapBorderWidth(edgePixels(box.borderWidth));
  const ownRight = edgePixels(box.padding?.right) + border * 2;
  const color = icon.color.startsWith("{")
    ? (resolveToken(icon.color as TokenRef, input.theme ?? "light") as string)
    : icon.color;
  return [
    {
      type: "icon_font",
      iconName: icon.iconName,
      x: input.rect.width - ownRight - icon.size / 2,
      y: edgePixels(box.padding?.top) + icon.size / 2,
      fontSize: icon.size,
      fill: color,
      strokeWidth: 2,
    } as Shape,
  ];
}

/** RAC 예제의 장식 handle: DOM .sheet-handle과 같은 위치·크기·색. */
export function catalogSheetHandleShapes(
  input: Pick<CatalogRuleShapeInput, "type" | "node" | "rect" | "theme">,
): Shape[] {
  if (input.type !== "Sheet" || input.node.derivedProps?._sheetHandle !== true)
    return [];
  return [
    {
      type: "roundRect",
      ...catalogSheetHandleRect(
        String(input.node.derivedProps._sheetSwipeDirection ?? "bottom"),
        input.rect.width,
        input.rect.height,
      ),
      radius: SHEET_HANDLE.radius,
      fill: cssVarColor(SHEET_HANDLE.color, input.theme ?? "light") as string,
    } as Shape,
  ];
}

/**
 * ADR-318 Phase 4 — a Resizable Handle's pill (`variant: pill`) and grip (`withHandle`) on its line's
 * middle (`resizableChrome.ts` — the DOM's `::before` and `.resizable-grip`, the same values). The
 * Canvas draws a state's resting shape: rest, or the hover · pressed state card (R8).
 */
export function catalogResizableHandleShapes(
  input: Pick<
    CatalogRuleShapeInput,
    "type" | "node" | "rect" | "theme" | "state"
  >,
): Shape[] {
  if (input.type !== "ResizableHandle") return [];
  const theme = input.theme ?? "light";
  const axis =
    input.node.derivedProps?._resizableHandleAxis === "column"
      ? "column"
      : "row";
  const shapes: Shape[] = [];
  // (Its own `variant` · `withHandle`, else its Group's — the derived look the DOM reads too.)
  const look = catalogResizableHandleLook(input.node);
  if (look.variant === "pill") {
    const state =
      input.state === "pressed"
        ? "pressed"
        : input.state === "hover"
          ? "hover"
          : "rest";
    const box = catalogResizablePillRect(
      axis,
      state,
      input.rect.width,
      input.rect.height,
    );
    shapes.push({
      type: "roundRect",
      ...box,
      radius: Math.min(box.width, box.height) / 2,
      fill: cssVarColor(RESIZABLE_PILL.states[state].color, theme) as string,
    } as Shape);
  }
  if (look.withHandle) {
    const box = catalogResizableGripRect(
      axis,
      input.rect.width,
      input.rect.height,
    );
    shapes.push({
      type: "roundRect",
      ...box,
      radius: catalogRadiusPx(RESIZABLE_GRIP.radius),
      fill: cssVarColor(RESIZABLE_GRIP.color, theme) as string,
    } as Shape);
  }
  return shapes;
}

/**
 * ADR-321 — a Step's visual (the circle: filled when completed · current, a border when remaining —
 * its number, or a check once completed; a dot at S) and its track to the next step, in the room the
 * step keeps for them (`rule/stepList.ts` — the DOM's `span.step-visual` · `span.step-track` at the
 * same places and colors). The Canvas draws the start state (Decision 10).
 */
export function catalogStepChromeShapes(
  input: Pick<CatalogRuleShapeInput, "type" | "node" | "rect" | "theme">,
): Shape[] {
  if (input.type !== STEP_TYPE) return [];
  const derived = input.node.derivedProps;
  if (typeof derived?._stepState !== "string") return [];
  const theme = input.theme ?? "light";
  const size = catalogStepSize(derived._stepSize);
  const state = derived._stepState as StepState;
  const { visual, track } = catalogStepChromeRects({
    orientation:
      derived._stepOrientation === "vertical" ? "vertical" : "horizontal",
    size,
    last: derived._stepLast === true,
    lineHeight: catalogStepLineHeight(size),
    trackGap: catalogStepTrackGap(size),
    width: input.rect.width,
    height: input.rect.height,
  });
  const colors = catalogStepChromeColors({
    state,
    emphasized: derived._stepEmphasized === true,
    disabled: derived._stepDisabled === true,
  });
  const color = (ref: string) => resolveToken(ref as TokenRef, theme) as string;
  const radius = visual.width / 2;
  const shapes: Shape[] = [
    {
      type: "circle",
      x: visual.x + radius,
      y: visual.y + radius,
      radius,
      ...(colors.visualFill ? { fill: color(colors.visualFill) } : {}),
      ...(colors.visualBorder
        ? {
            stroke: color(colors.visualBorder),
            strokeWidth: borderTokenPx(STEP_VISUAL_BORDER, theme),
          }
        : {}),
    } as Shape,
  ];
  const glyph = catalogStepGlyph(size, state);
  if (glyph === "check")
    shapes.push({
      type: "icon_font",
      iconName: STEP_CHECK_ICON,
      x: visual.x + radius,
      y: visual.y + radius,
      fontSize: STEP_GLYPH_SIZE[size],
      fill: color(colors.glyph),
      strokeWidth: STEP_CHECK_STROKE,
    } as Shape);
  if (glyph === "number")
    shapes.push({
      type: "text",
      x: visual.x,
      y: visual.y + radius,
      maxWidth: visual.width,
      text: String(derived._stepNumber ?? ""),
      fontFamily:
        catalogTextTypography(input.node).fontFamily ?? DEFAULT_SANS_STACK,
      fontSize: STEP_GLYPH_SIZE[size],
      fontWeight: STEP_GLYPH_WEIGHT,
      fill: color(colors.glyph),
      align: "center",
      baseline: "middle",
      lineHeight: 1,
    } as Shape);
  if (track && track.width > 0 && track.height > 0)
    shapes.push({
      type: "rect",
      ...track,
      fill: color(colors.track),
    } as Shape);
  return shapes;
}

/**
 * ADR-321 Phase 4 — a Rating's five stars at its start value (Decision 10): the S2 star paths where the
 * box's flex row puts them (`catalogRatingStarPlaces` — the DOM's `span.rating-star`; by the rule from the
 * start, centred on its height, 4 apart). A half star (display only) is the filled star clipped to its left half over the
 * outline, as the DOM's `clip-path`.
 */
export function catalogRatingStarShapes(
  input: Pick<CatalogRuleShapeInput, "type" | "node" | "rect" | "theme">,
): Shape[] {
  if (input.type !== RATING_TYPE) return [];
  const props = { ...input.node.props, ...input.node.derivedProps };
  const { star } = catalogRatingBox(catalogRatingSize(props.size));
  const paths = catalogRatingScaledStarPaths(star);
  const fill = resolveToken(
    catalogRatingStarColor({
      emphasized: props.isEmphasized === true,
      disabled: props.isDisabled === true,
    }),
    input.theme ?? "light",
  ) as string;
  const [top, right, bottom, left] = contentInset(input.node);
  const places = catalogRatingStarPlaces(catalogRatingSize(props.size), {
    ...catalogRatingFlexOf(input.node),
    width: input.rect.width - left - right,
    height: input.rect.height - top - bottom,
  });
  const stars = catalogRatingStarFills(catalogRatingStart(props)).flatMap(
    (state, index) => {
      const place = places[index]!;
      const base = {
        type: "path",
        x: left + place.x,
        y: top + place.y,
        width: star,
        height: star,
        fill,
        fillRule: "evenodd",
      };
      if (state === "full") return [{ ...base, d: paths.filled } as Shape];
      const shapes = [{ ...base, d: paths.outline } as Shape];
      if (state === "half")
        shapes.push({
          ...base,
          d: paths.filled,
          clip: { x: 0, y: 0, width: star / 2, height: star },
        } as Shape);
      return shapes;
    },
  );
  // (The stars are the box's content: its `overflow` cuts them, as it cuts a child node.)
  return catalogOverflowClips(input.node.visual.overflow)
    ? [
        {
          type: "container",
          x: 0,
          y: 0,
          width: input.rect.width,
          height: input.rect.height,
          clip: true,
          children: stars,
        } as Shape,
      ]
    : stars;
}

/**
 * ADR-323 Phase 2 — a TimelineItem's marker (a filled circle — completed · in progress, a ring —
 * upcoming) and its connector to the next item, in the room the item keeps for them
 * (`rule/timeline.ts` — the DOM's `span.timeline-marker` · `span.timeline-connector` at the same
 * places and colors). A vertical `alternate` item's chrome straddles its box edge.
 */
export function catalogTimelineChromeShapes(
  input: Pick<CatalogRuleShapeInput, "type" | "node" | "rect" | "theme">,
): Shape[] {
  if (input.type !== TIMELINE_ITEM_TYPE) return [];
  const derived = input.node.derivedProps;
  if (typeof derived?._timelineItemStatus !== "string") return [];
  const theme = input.theme ?? "light";
  const geometry = catalogTimelineGeometryOf(derived);
  const { marker, connector } = catalogTimelineChromeRects({
    ...geometry,
    trackGap: catalogTimelineTrackGap(geometry.size),
    width: input.rect.width,
    height: input.rect.height,
  });
  const colors = catalogTimelineChromeColors(geometry.status);
  const color = (ref: string) => resolveToken(ref as TokenRef, theme) as string;
  const shapes: Shape[] = [];
  if (connector && connector.width > 0 && connector.height > 0)
    shapes.push({
      type: "rect",
      ...connector,
      fill: color(colors.connector),
    } as Shape);
  const border = colors.markerBorder
    ? borderTokenPx(TIMELINE_MARKER_BORDER, theme)
    : 0;
  // (A circle is a rounded box whose stroke is a border inside it — the DOM's `border-box` ring.)
  const radius = marker.width / 2;
  shapes.push({
    type: "circle",
    x: marker.x + radius,
    y: marker.y + radius,
    radius,
    ...(colors.markerFill ? { fill: color(colors.markerFill) } : {}),
    ...(colors.markerBorder
      ? { stroke: color(colors.markerBorder), strokeWidth: border }
      : {}),
  } as Shape);
  return shapes;
}

/**
 * ADR-300 — S2 SideNav's current-route bar on a current Canvas row (its SideNavItemContent): the
 * SideNavItem rule's `::before` (`catalogSideNavIndicator`), centred on the row, fully rounded.
 */
function sideNavIndicatorShapes(
  input: Pick<CatalogRuleShapeInput, "type" | "node" | "rect" | "theme">,
): Shape[] {
  if (input.type !== "SideNavItemContent") return [];
  const bar = catalogSideNavIndicator(input.node);
  if (!bar) return [];
  return [
    {
      type: "roundRect",
      x: bar.x,
      y: (input.rect.height - bar.height) / 2,
      width: bar.width,
      height: bar.height,
      radius: bar.width / 2,
      fill: cssVarColor(bar.color, input.theme ?? "light") as string,
    } as Shape,
  ];
}

/**
 * 295 후속 C9 — a placed S2 Toast's own glyphs (`toastChrome.ts`): its variant icon (Icon M) in the
 * start padding and its CloseButton's cross (12, centred in a control-M box at the end), at the rule's
 * `toastEdge` distances (S2: 16 · 8), both centred vertically, white (S2 `color: 'white'` · `staticColor="white"`). The DOM
 * draws the same boxes (`toast-variant-icon` · `toast-close-button` — the Toast rule's `rootSelectors`).
 */
export function catalogToastChromeShapes(
  input: CatalogRuleShapeInput,
): Shape[] {
  if (input.type !== "Toast") return [];
  const theme = input.theme ?? "light";
  const tokenPx = (ref: string) => {
    const value = resolveToken(ref as TokenRef, theme);
    return typeof value === "number"
      ? value
      : Number.parseFloat(String(value)) || 0;
  };
  // (The DOM's `color: inherit` — the rule's text color, or the one the author gave the Toast.)
  const fill = catalogRuleTextColor(input) ?? "transparent";
  const y = input.rect.height / 2;
  const shapes: Shape[] = [];
  const icon = catalogToastIcon(input.node.props);
  const edge = catalogToastEdge();
  if (icon) {
    const size = tokenPx("{size.icon.M}");
    shapes.push({
      type: "icon_font",
      iconName: icon,
      x: edge.iconStart + size / 2,
      y,
      fontSize: size,
      fill,
      strokeWidth: 2,
    } as Shape);
  }
  shapes.push({
    type: "icon_font",
    iconName: CATALOG_TOAST_CLOSE_ICON,
    // (From the padding box's end: the converter moves a glyph in by the start border alone.)
    x:
      input.rect.width -
      edge.end -
      tokenPx("{size.height.M}") / 2 -
      2 * snapBorderWidth(Number(input.node.visual.borderWidth ?? 0)),
    y,
    fontSize: CATALOG_TOAST_CLOSE_GLYPH_SIZE,
    fill,
    strokeWidth: 2,
  } as Shape);
  return shapes;
}

/**
 * S2 Dialog `isDismissible` (`dialogChrome.ts`): the CloseButton's cross — 12, centred in a control-M
 * box 12 from the top and end edges, in the Dialog's text color (`{color.neutral}`). The DOM draws
 * the same box (`dialog-close-button` — the Dialog rule's `rootSelectors`).
 */
export function catalogDialogChromeShapes(
  input: Pick<CatalogRuleShapeInput, "type" | "node" | "rect" | "theme">,
): Shape[] {
  if (input.type !== "Dialog" || input.node.props.isDismissible !== true)
    return [];
  const theme = input.theme ?? "light";
  const control = resolveToken("{size.height.M}" as TokenRef, theme);
  const box =
    typeof control === "number"
      ? control
      : Number.parseFloat(String(control)) || 32;
  return [
    {
      type: "icon_font",
      iconName: CATALOG_DIALOG_CLOSE_ICON,
      x: input.rect.width - CATALOG_DIALOG_CLOSE_INSET - box / 2,
      y: CATALOG_DIALOG_CLOSE_INSET + box / 2,
      fontSize: CATALOG_DIALOG_CLOSE_GLYPH_SIZE,
      fill: resolveToken("{color.neutral}" as TokenRef, theme) as string,
      strokeWidth: 2,
    } as Shape,
  ];
}

/**
 * S2 `FieldErrorIcon` — an invalid field's alert glyph in the room its input keeps at its end
 * (`fieldPrefix.ts` `catalogFieldErrorIcon`): `1lh` square, `_fieldErrorIconEnd` before the input's
 * end edge, centred on the line (a TextArea's first line), in the negative color. The DOM puts the
 * same glyph after the input in the box (`domBinding`).
 */
function fieldErrorIconShapes(input: CatalogRuleShapeInput): Shape[] {
  const size = input.node.derivedProps?._fieldErrorIcon;
  if (typeof size !== "number") return [];
  const end = Number(input.node.derivedProps?._fieldErrorIconEnd ?? 0);
  const multiline = input.node.derivedProps?._fieldErrorIconTop === true;
  return [
    {
      type: "icon_font",
      iconName: CATALOG_FIELD_ERROR_ICON,
      x: input.rect.width - end - size / 2,
      y: multiline ? size / 2 : input.rect.height / 2,
      fontSize: size,
      fill: resolveToken(
        "{color.negative}" as TokenRef,
        input.theme ?? "light",
      ) as string,
      strokeWidth: 2,
    } as Shape,
  ];
}

function pickerChromeShapes(
  input: CatalogRuleShapeInput,
  base: Shape[],
): Shape[] {
  const props = { ...input.node.props, ...input.node.derivedProps };
  const theme = input.theme ?? "light";
  const invalid = props._pickerInvalid === true;
  const disabled = props.isDisabled === true;
  const color = resolveToken(
    disabled ? "{color.picker-content-disabled}" : "{color.negative}",
    theme,
  ) as string;
  if (props._pickerValue === true && invalid) {
    const glyph = pickerInvalidGlyph(props.size);
    return [
      {
        type: "icon_font",
        iconName: PICKER_INVALID_ICON,
        x: input.rect.width - glyph.size / 2,
        y: input.rect.height / 2,
        fontSize: glyph.size,
        fill: color,
        strokeWidth: 2,
      } as Shape,
    ];
  }
  if (props._pickerTrigger !== true || disabled) return [];
  if (props.isQuiet === true)
    return input.state === "focusVisible"
      ? [
          {
            type: "line",
            x1: 0,
            x2: input.rect.width,
            y1: input.rect.height - PICKER_INVALID_WIDTH / 2,
            y2: input.rect.height - PICKER_INVALID_WIDTH / 2,
            stroke: resolveToken("{color.accent}", theme) as string,
            strokeWidth: PICKER_INVALID_WIDTH,
          },
        ]
      : [];
  if (!invalid) return [];
  const background = base.find(
    (shape) =>
      shape.type === "roundRect" &&
      shape.presentationRole === "background-fill",
  );
  if (!background || background.type !== "roundRect") return [];
  return [
    {
      type: "border",
      target: background.id,
      radius: background.radius,
      color,
      borderWidth: PICKER_INVALID_WIDTH,
    },
  ];
}

/**
 * An Image's picture (`src`) over its placeholder fill, under its border — covering the box with the
 * box's corners (the DOM `img` — `object-fit: cover`, `domBinding.runtime.ts` `imageElementProps`).
 * No source: the placeholder fill alone.
 */
function imageShape(
  shapes: Shape[],
  props: Readonly<Record<string, unknown>>,
  rect: { width: number; height: number },
): void {
  if (typeof props.src !== "string" || props.src === "") return;
  const bg = shapes.findIndex((shape) => "id" in shape && shape.id === "bg");
  shapes.splice(bg + 1, 0, {
    type: "image",
    x: 0,
    y: 0,
    width: rect.width,
    height: rect.height,
    src: props.src,
    fit: "cover",
    ...(bg >= 0 ? { radius: (shapes[bg] as { radius?: never }).radius } : {}),
  });
}

/**
 * ADR-306 (R1) — a Chart of a family type loads its family here, in the Builder scene-node layer:
 * `chart_scene` computes synchronously (a pending box until loaded) and the resolver is the shared
 * pure function Preview · Publish run too. The load's end seeds the bound Charts (`CatalogCanvas`
 * → `chartFamilyLoaded`). A failed load is tried again when that Chart is drawn again, once
 * `CHART_FAMILY_RETRY_MS` has passed since the failure (a failure seeds the Charts too, so an
 * immediate retry would draw and load in a loop while offline) — a palette insert loads at once.
 * The Preview iframe's Retry is another realm's registry and does not reach this one.
 */
export const CHART_FAMILY_RETRY_MS = 15_000;
const chartFamilyFailedAt = new Map<string, number>();

const chartRowsOf = (props: { data?: unknown }) =>
  Array.isArray(props.data) ? (props.data as ChartRow[]) : [];

export function ensureChartFamily(
  props: Parameters<typeof chartPartsMissing>[0],
  now: number = Date.now(),
  /** 데이터 대신 자리 모양을 그린다. */
  vacant = false,
): void {
  for (const family of vacant
    ? chartSkeletonMissing(props)
    : chartPartsMissing(props)) {
    if (chartFamilyError(family) !== undefined) {
      const failedAt = chartFamilyFailedAt.get(family) ?? now;
      chartFamilyFailedAt.set(family, failedAt);
      if (now - failedAt < CHART_FAMILY_RETRY_MS) continue;
    }
    chartFamilyFailedAt.delete(family);
    void loadChartFamily(family).catch(() => {
      chartFamilyFailedAt.set(family, Date.now());
    });
  }
}

/** The scene cut at the Chart's box, as the DOM's `<svg>` cuts it (the box's own shapes are not the scene's). */
function clippedChartScene(
  shapes: readonly Shape[],
  rect: CatalogRuleShapeInput["rect"],
): Shape[] {
  const isShell = (shape: Shape) =>
    ("id" in shape && shape.id === "chart-bg") ||
    ("target" in shape && shape.target === "chart-bg");
  const scene = shapes.filter((shape) => !isShell(shape));
  return [
    ...shapes.filter(isShell),
    ...(scene.length
      ? [
          {
            type: "container" as const,
            x: 0,
            y: 0,
            width: rect.width,
            height: rect.height,
            clip: true,
            children: scene,
          },
        ]
      : []),
  ];
}

function ruleShapes(input: CatalogRuleShapeInput): Shape[] {
  const { rect, rule, type } = input;
  const otpCode = input.paintProps?.otpCode;
  if (typeof otpCode === "string")
    return catalogOtpInputShapes(
      rect,
      otpCode,
      input.paintProps?.otpDisabled === true,
      typeof input.paintProps?.otpLength === "number"
        ? input.paintProps.otpLength
        : undefined,
    );
  const { ctx } = ruleShapeContext(input);
  const { props, visual, paint, size: sizeSpec } = ctx;
  if (BOX_SIZE_TYPES.has(type)) {
    props._containerWidth = rect.width;
    props._containerHeight = rect.height;
  }
  if (type === "Avatar") props._wordsAt = avatarWordsAt(input.node);
  if (type === "ProgressCircle") props._contentInset = contentInset(input.node);
  if (type === "Chart" && rule.chart) {
    props._chartRule = rule.chart;
    // 칸 안 이름표의 바탕 — 칸 아래 화면 색 (composition root 파생, `chartInkBase.ts`).
    const inkBase = input.node.derivedProps?._inkBase;
    if (typeof inkBase === "string") props._inkBase = inkBase;
    if (props.dataAsset)
      props._chartFile = chartFileDrawing(props, input.locale);
    props._chartStateText = (text: string) =>
      chartStateText(text, input.locale);
  }
  if (type === "EventCalendarView" || isGanttPart(input.node.props))
    return (
      calendarShapeRenderer(
        type === "EventCalendarView" ? "calendar" : "gantt",
      )?.(
        input,
        // (No family stated up the tree and none on the theme: the default stack the other rule
        //  texts fall back to — `buildCatalogShapes`.)
        catalogTextTypography(input.node).fontFamily ?? DEFAULT_SANS_STACK,
        (ref) => resolveToken(ref, input.theme ?? "light") as string,
      ) ?? []
    );
  if (type === "Chart") {
    // (ADR-352 Phase 7 — the vacant look's own chunk, only for a Chart that draws it.)
    const loading = input.node.derivedProps?.isSkeleton === true;
    if (loading) props._chartSkeleton = true;
    ensureChartFamily(
      props,
      undefined,
      loading || chartUnconnected(props, chartRowsOf(props)),
    );
    // (The scene's four paddings are the record's box — the DOM's inline ones: `resolveChartMetrics`.)
    const { padding } = catalogBoxModel(input.node);
    if (padding)
      props.style = ctx.style = {
        ...ctx.style,
        paddingTop: padding.top,
        paddingRight: padding.right,
        paddingBottom: padding.bottom,
        paddingLeft: padding.left,
      };
  }
  const keys = skiaPrimitiveKeys(type);
  for (const key of keys) {
    if (getSkiaPrimitiveMode(key) !== "replace") continue;
    if (key === input.childPrimitive) return [];
    const replaced = getSkiaPrimitive(key)?.(ctx);
    if (replaced)
      return type === "Chart" ? clippedChartScene(replaced, rect) : replaced;
  }
  let shellProps = CHILD_PROP_MERGE_TYPES.has(type)
    ? {
        ...props,
        children: undefined,
        text: undefined,
        label: undefined,
        placeholder: undefined,
      }
    : props;
  if (type === "Cell" && catalogTreeCellGlyph(input.node)) {
    // Direct cell text is painted by the rule shell. Child nodes already use the layout's inset.
    shellProps = {
      ...shellProps,
      style: {
        ...(shellProps.style as Record<string, unknown> | undefined),
        paddingLeft: catalogBoxModel(input.node).padding?.left,
      },
    };
  }
  const base = buildCatalogShapes(
    visual,
    paint,
    shellProps,
    lineHeightOfRecord(input, sizeSpec),
    // The node's own decoration (authored) over the rule's.
    catalogTextDecoration(props, input.node.visual, rule.textDecoration),
    type,
  );
  if (type === "Image") imageShape(base, props, rect);
  const prepend: Shape[] = [];
  const append: Shape[] = [];
  for (const key of keys) {
    const mode = getSkiaPrimitiveMode(key);
    if (mode === "replace" || key === input.childPrimitive) continue;
    const shapes = getSkiaPrimitive(key)?.(ctx);
    if (!shapes) continue;
    if (mode === "prepend") prepend.push(...shapes);
    else append.push(...shapes);
  }
  return composeCatalogShapes(base, prepend, append);
}

/**
 * The size block with the record's line height where it is another than the block's (a count badge's is
 * its height — its owner's part rule; an author's): the layout measured the words with it, and a line
 * taller than the box started at the box's top instead of its middle.
 */
function lineHeightOfRecord<T extends { lineHeight?: unknown }>(
  { node }: CatalogRuleShapeInput,
  size: T,
): T {
  // (Inherited where the record states none — a Meter's value takes its owner's, as its sheet leaves it.)
  const line =
    Number(node.visual.lineHeight ?? node.inheritedText?.lineHeight) *
    Number(node.visual.fontSize);
  if (!(line > 0) || size.lineHeight === undefined) return size;
  const block = resolveLineHeightValue(size.lineHeight);
  return block !== undefined &&
    Math.abs(
      line - (block <= 5 ? block * Number(node.visual.fontSize) : block),
    ) < 0.01
    ? size
    : { ...size, lineHeight: line };
}

/** A box's border and padding on each side (top · right · bottom · left) — its content box's inset. */
function contentInset(node: CatalogConsumerNode): number[] {
  const { borderWidth, padding } = catalogBoxModel(node);
  const px = (value: unknown) => Number.parseFloat(String(value ?? 0)) || 0;
  const border = snapBorderWidth(px(borderWidth));
  return (["top", "right", "bottom", "left"] as const).map(
    (side) => border + px(padding?.[side]),
  );
}

/** Where an Avatar's flex box puts its initials on each axis (0 start · 0.5 · 1 end) — centred by its rule. */
function avatarWordsAt(node: CatalogConsumerNode): { x: number; y: number } {
  const main = justifyShare(node.layout.justifyContent ?? "center");
  const cross = alignShare(node.layout.alignItems ?? "center");
  return stacksItems(node) ? { x: cross, y: main } : { x: main, y: cross };
}

/** The Skia primitives a component type draws with. */
export function skiaPrimitiveKeys(type: string) {
  const binding = getPrimitiveBinding(type)?.skiaPrimitive;
  return binding ? (Array.isArray(binding) ? binding : [binding]) : [];
}

function eachText(
  data: SkiaNodeData,
  visit: (text: NonNullable<SkiaNodeData["text"]>) => void,
): void {
  if (data.text) visit(data.text);
  for (const child of data.children ?? []) eachText(child, visit);
}

/** Every text of `data` paints an ellipsis at its box and clips there. */
function ellipsize(data: SkiaNodeData): void {
  eachText(data, (text) => {
    // (A label that clips in its own element has no ellipsis — a Gantt's axis tick.)
    if (text.clipBand !== undefined) return;
    text.textOverflow = "ellipsis";
    text.clipText = true;
  });
}

/** CSS `font-style` as the paragraph's slant; undefined for an upright one. */
export function skiaFontSlant(
  fontStyle: string | undefined,
): 1 | 2 | undefined {
  return fontStyle === "italic" ? 1 : fontStyle === "oblique" ? 2 : undefined;
}

/**
 * CSS word breaking as the paragraph takes it. `word-break: break-word` (legacy) breaks a long word
 * as `overflow-wrap` does; an authored `overflow-wrap` wins over it.
 */
export function skiaWordBreaks({
  wordBreak,
  overflowWrap,
}: Pick<CatalogTextTypography, "wordBreak" | "overflowWrap">): Pick<
  NonNullable<SkiaNodeData["text"]>,
  "wordBreak" | "overflowWrap"
> {
  return {
    ...(wordBreak === "break-all" || wordBreak === "keep-all"
      ? { wordBreak }
      : {}),
    ...(overflowWrap === "break-word" || overflowWrap === "anywhere"
      ? { overflowWrap }
      : overflowWrap === undefined && wordBreak === "break-word"
        ? { overflowWrap: "break-word" as const }
        : {}),
  };
}

/**
 * A rule node's typography on the words its rule draws — its own, else the nearest ancestor's, as CSS
 * inherits it (the layout measured the words with the same — `catalogTextTypography`). The family is
 * in the shapes already (`ruleShapeContext`). What a shape states for a part of its own (an empty date
 * segment's italic) stays.
 */
function applyRuleTypography(
  data: SkiaNodeData,
  input: CatalogRuleShapeInput,
): void {
  const { node } = input;
  // (A native `<input>` inherits none of these: the UA sheet resets them.)
  // (A decoration is not inherited but drawn through its in-flow blocks — an Input is an item of its
  //  field's box: the line runs under its value and placeholder. `stopsDecoration` cut the rest.)
  const line = node.inheritedText?.textDecoration;
  const type = catalogTextTypography(
    input.type === "Input"
      ? {
          visual: node.visual,
          ...(line !== undefined
            ? { inheritedText: { textDecoration: line } }
            : {}),
        }
      : node,
  );
  // (Text in a flex box is an item of its own size — the box's `justify-content` places it, and
  //  `text-align` · `text-overflow` move nothing.)
  const flex = /flex|grid/.test(catalogBoxDisplay(node));
  const { textAlign, textTransform } = type;
  // (A Link's own decoration is its rule's state — `catalogTextDecoration`.)
  const decoration =
    input.type === "Link" && node.visual.textDecoration !== undefined
      ? 0
      : parseTextDecoration(type.textDecoration);
  const slant = skiaFontSlant(type.fontStyle);
  const { locale } = catalogTextTypography(node);
  const breaks = skiaWordBreaks(type);
  const ellipsis =
    !flex &&
    type.textOverflow === "ellipsis" &&
    (type.whiteSpace === "nowrap" || type.whiteSpace === "pre") &&
    catalogOverflowClips(node.visual.overflow);
  // (A primitive that draws the whole component places its own words — a Chart's labels, a calendar's
  //  days; a table cell's are `alignTableText`'s.)
  // (An ancestor's `text-align` is inherited, unless the rule states one — the sheet's stops it.)
  const { rule } = input;
  const ownAlign =
    node.visual.textAlign ??
    rule.variants[String(node.props.variant ?? rule.defaultVariant)]?.textAlign;
  const aligns =
    !flex &&
    (node.visual.textAlign !== undefined || ownAlign === undefined) &&
    input.type !== "Cell" &&
    input.type !== "Column" &&
    !skiaPrimitiveKeys(input.type).some(
      (key) => getSkiaPrimitiveMode(key) === "replace",
    );
  eachText(data, (text) => {
    text.content = applyTextTransform(text.content, textTransform);
    if (slant) text.fontStyle ??= slant;
    // (The language picks the font of a character the text's own fonts miss — a Han one's.)
    if (locale) text.locale ??= locale;
    if (type.letterSpacing !== undefined)
      text.letterSpacing ??= type.letterSpacing;
    if (decoration) text.decoration ??= decoration;
    // (A calendar's weekday names · day numbers are centred by their own elements; a chip's words inherit.)
    const placed =
      input.type === "EventCalendarView" &&
      text.align !== undefined &&
      text.align !== "left";
    if (aligns && textAlign !== undefined && !placed)
      text.align =
        textAlign === "center"
          ? "center"
          : textAlign === "right" || textAlign === "end"
            ? "right"
            : "left";
    // (RAC ends the editable text with a zero-width space: a space before it takes its room in the line,
    //  where a paragraph's own trailing space hangs past the aligned end.)
    if (
      input.type === "TokenInput" &&
      text.align !== "left" &&
      /\s$/.test(text.content)
    )
      text.content += "\u200B";
    Object.assign(text, breaks);
  });
  if (ellipsis) ellipsize(data);
}

/**
 * A leaf's words in a flex row, where the row puts them (`flexWordsPlace` — the DOM's flex item): lines
 * as wide as the item, `text-align` inside it.
 */
export function placeFlexWords(
  data: SkiaNodeData,
  words: ReturnType<CatalogCompositionRoot["flexWordsPlace"]>,
  node: CatalogConsumerNode,
  height: number,
): SkiaNodeData {
  if (!words) return data;
  // (A Badge's words are centred and clipped in their item — its sheet's `.badge-text`.)
  const badge = node.bindingId === "badge";
  const textAlign = badge ? "center" : catalogTextTypography(node).textAlign;
  eachText(data, (text) => {
    // (An ellipsis is cut at the box.)
    if (text.textOverflow === "ellipsis") return;
    text.paddingLeft = words.x;
    text.paddingTop = words.y;
    text.paddingBottom = Math.max(0, height - words.y - words.height);
    // (The two paddings leave exactly the lines: the inline editor's field takes them all while they are typed.)
    text.verticalAlign = "top";
    text.maxWidth = words.width;
    // (The item is exactly its line: the paint does not measure it again.)
    if (words.oneLine && (text.whiteSpace ?? "normal") === "normal")
      text.whiteSpace = "nowrap";
    text.align =
      textAlign === "center"
        ? "center"
        : textAlign === "right" || textAlign === "end"
          ? "right"
          : "left";
  });
  // (Cut at the item, not at the Badge: its padding stays clear.)
  if (badge && !words.oneLine)
    for (const child of data.children ?? [])
      if (child.text && child.text.textOverflow !== "ellipsis") {
        child.x += words.x;
        child.width = words.width;
        child.text.paddingLeft = 0;
        child.text.clipText = true;
        child.text.ellipsisLines = true;
      }
  return data;
}

/** CanvasKit node data for one rule-backed node. */
export function catalogRuleNodeData(
  input: CatalogRuleShapeInput,
): SkiaNodeData {
  const shapes = catalogRuleShapes(input);
  const size = input.rule.sizes[
    (input.node.props.size as string | undefined) ??
      input.rule.defaultSize ??
      ""
  ] as Record<string, unknown> | undefined;
  normalizeMiddleBaselineTextLineHeight(
    shapes,
    lineHeightOfRecord(input, size ?? {}),
  );
  // Table cells and columns follow their Table's S2 `overflowMode` (ADR-257 Phase 3 — the rule's
  // block in the record: truncate = one line cut at the box with an ellipsis, wrap = `normal`); a
  // Badge its own (ADR-257 후속 — S2 default wrap). A leaf the layout kept on one line is one line
  // at its fractional max-content box.
  const tableText = input.type === "Cell" || input.type === "Column";
  const tableWraps = tableText && input.node.visual.whiteSpace === "normal";
  const badgeTruncates =
    input.type === "Badge" && input.node.visual.whiteSpace === "nowrap";
  // A one-line field input stays one line whatever `white-space` it carries, as the `<input>` does.
  if (input.truncates)
    for (const shape of shapes)
      if (shape.type === "text") shape.whiteSpace = "nowrap";
  // Rule text leaves use the resolved wrapping contract too (including progress values
  // and TextArea's Input). Preserve it before the layout's single-line fallback.
  if (input.node.visual.whiteSpace !== undefined && !input.truncates)
    for (const shape of shapes)
      if (shape.type === "text")
        shape.whiteSpace = input.node.visual.whiteSpace as
          "normal" | "nowrap" | "pre" | "pre-wrap" | "pre-line";
  if (
    input.singleLine ||
    input.type === "Tag" ||
    badgeTruncates ||
    (tableText && !tableWraps)
  )
    for (const shape of shapes)
      if (shape.type === "text" && shape.whiteSpace == null)
        shape.whiteSpace = "nowrap";
  const data = specShapesToSkia(
    shapes,
    input.theme ?? "light",
    input.rect.width,
    input.rect.height,
    input.node.id,
  );
  // A rule with no background shape (CarouselTrack · ResizablePanelGroup) leaves its box without the
  // corner its authored fill and its children clip take (the DOM's `border-radius`). A corner the
  // shapes gave stays (a Checkbox indicator's box is its rule's `boxRadius`, not the node's own).
  if (
    data.box &&
    !data.box.borderRadius &&
    typeof input.node.visual.radius === "number" &&
    input.node.visual.radius > 0 &&
    !shapes.some((shape) => "id" in shape && shape.id === "bg")
  )
    data.box.borderRadius = input.node.visual.radius;
  // Catalog의 기본 outline도 CSS처럼 상자 밖에 그린다 (레이아웃 border와 분리).
  const stateOutline =
    input.type === "ActionButton" ||
    input.type === "ToggleButton" ||
    input.node.derivedProps?._searchFieldPart === true ||
    input.rule.structure?.archetype === "input-base" ||
    (input.rule.structure?.archetype === "toggle-indicator" &&
      !input.childPrimitive)
      ? catalogStateOutline(input)
      : undefined;
  const outline = stateOutline ?? catalogContainerOutline(input.rule);
  if (data.box && outline) {
    const color = String(
      outline.color.startsWith("{")
        ? resolveToken(outline.color as TokenRef, input.theme ?? "light")
        : cssVarColor(outline.color, input.theme ?? "light"),
    );
    data.box.outlineWidth = outline.width;
    data.box.outlineOffset = stateOutline?.offset ?? 0;
    data.box.outlineColor = colorIntToFloat32(
      cssColorToHex(color),
      cssColorToAlpha(color),
    );
  }
  if ((tableText && !tableWraps) || badgeTruncates || input.truncates)
    ellipsize(data);
  applyRuleTypography(data, input);
  placeFlexWords(
    data,
    input.paintProps?._flexWords as Parameters<typeof placeFlexWords>[1],
    input.node,
    input.rect.height,
  );
  // (A `<textarea>`'s text is cut at its box.)
  if (input.clips)
    eachText(data, (text) => {
      text.clipText = true;
    });
  if (tableText) alignTableText(data, input.node.visual.textAlign);
  sliderValueText(data, input.node);
  return data;
}

/**
 * S2 1.8.2 Slider value text (the presence's `_valueChars` · `_valueAlign` — `Slider.tsx` `output`):
 * tabular digits in its `${n}ch` box, at its row's side (the label container's end, the start after
 * the track) — the DOM's `justify-content` on the flex box (`sliderValueStyle`).
 */
function sliderValueText(
  data: SkiaNodeData,
  node: CatalogRuleShapeInput["node"],
): void {
  if (typeof node.derivedProps?._valueChars !== "number") return;
  const align = node.derivedProps._valueAlign === "end" ? "right" : "left";
  const paint = (item: SkiaNodeData) => {
    if (item.text) {
      item.text.fontVariant = "tabular-nums";
      item.text.align = align;
      // (An item at its row's end runs out over the start: a value wider than its digits' box —
      //  letter spacing is not in `ch` — keeps its end.)
      if (align === "right") {
        item.text.paddingLeft -= item.text.maxWidth;
        item.text.maxWidth *= 2;
      }
    }
    for (const child of item.children ?? []) paint(child);
  };
  paint(data);
}

/** ADR-257 Phase 3 — a cell's own S2 `align` (the rule's `align` block: center · right). */
function alignTableText(data: SkiaNodeData, align: unknown): void {
  if (align !== "center" && align !== "right") return;
  if (data.text) data.text.align = align;
  for (const child of data.children ?? []) alignTableText(child, align);
}

/**
 * A DateInput's paint inputs beyond its props: its RAC segment runs (`dateSegmentPaint` — the row
 * the layout measured), the empty segments' paint (the owner's `[data-placeholder]` color at its
 * opacity in the canvas theme, its italic) and the node's resolved corner and border width (a
 * standalone field draws its own box — DateField `var(--border-radius)` at every size).
 */
export function catalogDateInputPaintProps(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): Record<string, unknown> | undefined {
  const { radius, borderWidth } = node.visual;
  // (The node's corner · border width reach the box whether or not the segment row is measured —
  // without them the primitive falls back to its own size table, 2026-10-30.)
  const box = {
    ...(typeof radius === "number" ? { _boxRadius: radius } : {}),
    ...(typeof borderWidth === "number"
      ? { _boxBorderWidth: snapBorderWidth(borderWidth) }
      : {}),
  };
  const paint = root.dateSegmentPaint(node.id);
  if (!paint) return Object.keys(box).length > 0 ? box : undefined;
  const { color, opacity, fontStyle } = paint.placeholder;
  const token = color ? cssVarToTokenRef(color) : null;
  const resolved = token ? resolveToken(token, root.colorMode) : color;
  const fill =
    typeof resolved === "string" && /^#[0-9a-f]{6}$/i.test(resolved)
      ? opacity !== undefined && opacity < 1
        ? `${resolved}${Math.round(Math.max(0, opacity) * 255)
            .toString(16)
            .padStart(2, "0")}`
        : resolved
      : undefined;
  return {
    ...box,
    _segmentRuns: paint.runs,
    ...(fill ? { _segmentPlaceholderFill: fill } : {}),
    ...(fontStyle === "italic" ? { _segmentPlaceholderItalic: true } : {}),
  };
}

/**
 * ADR-309 Decision 4 — a calendar grid's selected-cell paint, from the calendar rule's day-cell
 * state tree (`partStateStyles` — the generated sheet's `[data-selected]` blocks read the same):
 * a Calendar's selected cell (its background · text · today dot), a RangeCalendar's band (`td`
 * `::before` — background · border). A range's start · end take the Calendar's selected paint (the
 * shared `RangeCalendar.css` start · end circle — the same `--accent-fill` · `--fg-on-accent-fill`).
 */
export function catalogCalendarGridPaintProps(
  root: CatalogCompositionRoot,
  node: CatalogConsumerNode,
): Record<string, unknown> | undefined {
  const states = (type: string) =>
    ((
      activeComponentRulesTable() as Record<
        string,
        { partStateStyles?: unknown }
      >
    )[type]?.partStateStyles ?? {}) as Record<string, Record<string, unknown>>;
  // (The rule's state tree at those conditions — the generated sheet's cascade, `rulePaint`'s read.)
  const at = (tree: unknown, conditions: ConditionSet) =>
    evaluateConditionTree(tree as ConditionalValue<unknown>, conditions);
  const hex = (value: unknown) => {
    if (typeof value !== "string" || !value.startsWith("var("))
      return undefined;
    try {
      const resolved = cssVarColor(value, root.colorMode);
      return typeof resolved === "string" ? resolved : undefined;
    } catch {
      return undefined;
    }
  };
  const selected = { isSelected: true };
  const cell = states("Calendar")["& .react-aria-CalendarCell%"] ?? {};
  const after = states("Calendar")["& .react-aria-CalendarCell%::after"] ?? {};
  const band = Object.entries(states("RangeCalendar")).find(
    ([selector, decl]) =>
      selector.endsWith("::before") &&
      at(decl.background, selected) !== undefined &&
      at(decl.border, selected) !== undefined,
  )?.[1];
  const out = {
    _selectedFill: hex(at(cell.background, selected)),
    _selectedText: hex(at(cell.color, selected)),
    _disabledText: hex(at(cell.color, { isDisabled: true })),
    // (RAC's invalid value — its selected cells: the rule's invalid fill · the band's.)
    _invalidFill: hex(
      at(cell.background, { isSelected: true, isInvalid: true }),
    ),
    // ADR-344 — 선택 + invalid 의 글자 · 오늘 표시는 그 면의 글자 역할 (`on-negative`) 이다.
    _invalidText: hex(at(cell.color, { isSelected: true, isInvalid: true })),
    _selectedTodayDot: hex(
      at(after.background, { isToday: true, isSelected: true }),
    ),
    _disabledTodayDot: hex(
      at(after.background, { isToday: true, isDisabled: true }),
    ),
    _invalidTodayDot: hex(
      at(after.background, {
        isToday: true,
        isSelected: true,
        isInvalid: true,
      }),
    ),
    _bandFill: hex(at(band?.background, selected)),
    _bandBorder: hex(
      String(at(band?.border, selected) ?? "").replace(/^\S+\s+\S+\s+/, ""),
    ),
    _bandInvalidFill: hex(
      at(band?.background, { isSelected: true, isInvalid: true }),
    ),
    _bandInvalidBorder: hex(
      at(band?.borderColor, { isSelected: true, isInvalid: true }),
    ),
  };
  void node;
  return Object.fromEntries(
    Object.entries(out).filter(([, value]) => value !== undefined),
  );
}

/**
 * A rule node's text decoration: the node's own (the DOM writes it inline, over every state of the
 * sheet), else none for a Link that rests without its line, else the rule's.
 */
export function catalogTextDecoration(
  props: Readonly<Record<string, unknown>>,
  visual: unknown,
  ruleDecoration: string | undefined,
): string | undefined {
  const own = (visual as Record<string, unknown> | undefined)?.textDecoration;
  if (own !== undefined)
    return String(own) === "none" ? undefined : String(own);
  if (props._noUnderline === true) return undefined;
  // S2 Link: a standalone quiet Link rests without its underline (the Link rule's state tree — the
  // DOM's generated sheet; its hover · focus underline is the Preview's). An inline one keeps it.
  if (props.isQuiet === true && props.isStandalone === true) return undefined;
  return ruleDecoration;
}
