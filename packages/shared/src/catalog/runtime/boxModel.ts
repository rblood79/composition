import {
  catalogLineCenterPadding,
  type CatalogCenterPaddingKey,
} from "./lineCenterPadding";
import {
  BUTTON_ICON_ONLY_STYLES,
  resolveToken,
  type TokenRef,
} from "@composition/rendering";
import { pickerInvalidGlyph } from "../document/pickerTrigger";
import { CATALOG_AUTHORED_PAINT_KEYS } from "./authoredStyle";
import type { CatalogConsumerNode } from "./compositionRoot";
import { catalogTreeCellGlyph } from "./tableTreeCell";
import { catalogBreadcrumbCurrentWeight } from "../resolvers/resolveCatalogRuleCanvasBox";
import { installedBaseFontFamily } from "./themeMaps";
import { DEFAULT_FONT_FAMILY, GENERIC_FONT_FAMILIES } from "./fontDefaults";
import { evaluateConditionTree } from "../rule/conditionTree";
import { resolveComponentRule } from "../resolvers/resolveComponentRule";
import { catalogLengthPx } from "./lengthPx";

/**
 * A picker's list padding in its Popover — the ListBox rule's `stateStyles.padding.inPopover` (S2
 * Picker · ComboBox `padding: 8`), the value the DOM's sheet draws (2026-11-24 — the record kept the
 * standalone list's 4).
 */
function pickerListPadding(): number | undefined {
  const value = evaluateConditionTree(
    resolveComponentRule("ListBox")?.structure?.stateStyles?.padding,
    { inPopover: true },
  );
  const step =
    typeof value === "string" &&
    /^var\(--spacing-([a-z0-9]+)\)$/.exec(value.trim())?.[1];
  const resolved = step
    ? resolveToken(`{spacing.${step}}` as TokenRef, "light")
    : value;
  return typeof resolved === "number" ? resolved : undefined;
}

/**
 * ADR-248 — one box model per resolved catalog node. The Rust layout input (`compositionRoot`)
 * and the DOM binding (`domBinding`) both project from this, so Canvas geometry and DOM CSS read
 * the same resolved values. A number is CSS px; a string is a CSS length keyword/value.
 */
export type CatalogLength = number | string;

/**
 * A glyph's icon square (Icon · Illustration): an authored `fontSize` overrides the size scale's
 * `iconSize`, as the Preview `renderIcon` reads `style.fontSize` before the size map. Part rules
 * write `iconSize`, so a `fontSize` here is always the node's own authored value. The Rust input,
 * the Canvas icon paint and the DOM binding read this one value.
 */
export function catalogGlyphSize(
  node: CatalogConsumerNode,
): number | undefined {
  const box = catalogGlyphBoxSize(node);
  if (box !== undefined) return box;
  const authored = node.visual.fontSize;
  if (typeof authored === "number" && authored > 0) return authored;
  const scale = node.derivedProps?.iconSize ?? node.visual.iconSize;
  return typeof scale === "number" ? scale : undefined;
}

/**
 * 2026-11-07 (사용자 보고 「icon 은 Layout 탭의 width · height 로 변경되지 않는다」): a glyph whose
 * box the author sized in px (`sizing.width` · `height` — the Layout tab's fixed size) fills that box:
 * the smaller authored axis's content length (less padding and border — the box is border-box). It
 * wins over an authored font size and the size scale, on every consumer (`catalogGlyphSize` — the
 * layout input, the Canvas glyph; the DOM binding reads it before the device step). A percentage or
 * fill axis is not a glyph size (the glyph is the box's content — it would size itself).
 */
export function catalogGlyphBoxSize(
  node: CatalogConsumerNode,
): number | undefined {
  const width = node.sizing.width;
  const height = node.sizing.height;
  if (
    !(typeof width === "number" && width > 0) &&
    !(typeof height === "number" && height > 0)
  )
    return undefined;
  const box = catalogBoxModel(node);
  const border = catalogLengthPx(box.borderWidth ?? 0) * 2;
  const sides: number[] = [];
  if (typeof width === "number" && width > 0)
    sides.push(
      width -
        catalogLengthPx(box.padding?.left ?? 0) -
        catalogLengthPx(box.padding?.right ?? 0) -
        border,
    );
  if (typeof height === "number" && height > 0)
    sides.push(
      height -
        catalogLengthPx(box.padding?.top ?? 0) -
        catalogLengthPx(box.padding?.bottom ?? 0) -
        border,
    );
  const size = Math.min(...sides);
  return size > 0 ? size : undefined;
}
export interface CatalogBoxModel {
  display: string;
  flexDirection?: string;
  alignItems?: string;
  justifyContent?: string;
  flexWrap?: string;
  width?: CatalogLength;
  height?: CatalogLength;
  minWidth?: CatalogLength;
  minHeight?: CatalogLength;
  aspectRatio?: CatalogLength;
  gap?: CatalogLength;
  padding?: {
    top: CatalogLength;
    right: CatalogLength;
    bottom: CatalogLength;
    left: CatalogLength;
  };
  borderWidth?: CatalogLength;
}

/**
 * Visual keys the catalog Canvas and DOM bindings consume. Anything else on a resolved node is
 * an explicit binding error in both consumers (`CATALOG_CANVAS_/CATALOG_DOM_VISUAL_UNSUPPORTED`).
 */
export const CATALOG_BINDING_VISUAL_KEYS: ReadonlySet<string> = new Set([
  ...CATALOG_AUTHORED_PAINT_KEYS,
  // Typography (Phase 4a-3c): text bindings paint and measure it; other nodes pass the inherited
  // keys down (`CatalogConsumerNode.inheritedText`).
  "aspectRatio",
  "fontFamily",
  "fontStyle",
  "letterSpacing",
  "textAlign",
  "textTransform",
  "textDecoration",
  "whiteSpace",
  "wordBreak",
  "overflowWrap",
  "textOverflow",
  "fill",
  "borderColor",
  "borderWidth",
  "borderStyle",
  "fillAlpha",
  "minHeight",
  "radius",
  "overflow",
  "gap",
  "padding",
  "width",
  "height",
  "color",
  "fontSize",
  "fontWeight",
  "lineHeight",
  "iconGap",
  "iconSize",
  "paddingX",
  "paddingY",
  "minWidth",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "opacity",
]);

/** Bindings whose default display is block; every other binding is a flex container. */
const blockBindings = new Set([
  "frame",
  "rectangle",
  "slot",
  "text",
  "heading",
  "paragraph",
]);

/** S2 TableView checkbox column · cell `paddingEnd: 8` (rem — the same on a touch device). */
export const CATALOG_SELECTION_PART_PADDING_END = 8;

const length = (value: unknown): CatalogLength | undefined =>
  typeof value === "number" || typeof value === "string" ? value : undefined;

/** A group's tree cell's start: its own and the expand button's room (`catalogTreeCellGlyph`). */
function treeCellStart(
  node: CatalogConsumerNode,
  start: CatalogLength | undefined,
): CatalogLength | undefined {
  const glyph = catalogTreeCellGlyph(node);
  if (!glyph) return start;
  return typeof start === "number" || start === undefined
    ? (start ?? 0) + glyph.reserve + glyph.indent
    : start;
}

/**
 * Whether the rule's size block of this record states `paddingX` as the distance to the OUTER edge
 * (`paddingXEdge: "outer"` — a design system set's Button · LinkButton: the width stays the same between the fill
 * and the outline variant). The box model and the DOM's inline padding both take the record's border off it.
 */
export function catalogPaddingXOuter(node: {
  readonly ruleId?: string;
  readonly props: Readonly<Record<string, unknown>>;
}): boolean {
  if (!node.ruleId) return false;
  const rule = resolveComponentRule(node.ruleId);
  const sizes = rule?.sizes as
    Record<string, { paddingXEdge?: string }> | undefined;
  const size = String(node.props.size ?? rule?.defaultSize ?? "");
  return sizes?.[size]?.paddingXEdge === "outer";
}

export function catalogBoxModel(
  node: CatalogConsumerNode,
  authoredVisual: Readonly<Record<string, unknown>> = {},
): CatalogBoxModel {
  // Mirror the archetype selector without turning fit-content or authored dimensions into fixed sizes.
  if (node.derivedProps?._actionIconOnly === true) {
    const side = (key: string, axis: string) => {
      for (const candidate of [key, axis, "padding"])
        if (authoredVisual[candidate] !== undefined)
          return node.visual[candidate];
      return BUTTON_ICON_ONLY_STYLES.padding;
    };
    node = {
      ...node,
      visual: {
        ...node.visual,
        // (Not square in a vertical action group — S2 `btnStyles` fills the group's width there
        //  (`width: 100%`) at the control height; a square made each icon-only button as tall as
        //  the group was wide: Codex 종료 리뷰 2026-12-04, GanttNav vertical 200 × 200.)
        aspectRatio:
          node.visual.aspectRatio ??
          (node.derivedProps._inActionGroup === true &&
          node.derivedProps.orientation === "vertical"
            ? undefined
            : BUTTON_ICON_ONLY_STYLES.aspectRatio),
        paddingTop: side("paddingTop", "paddingY"),
        paddingRight: side("paddingRight", "paddingX"),
        paddingBottom: side("paddingBottom", "paddingY"),
        paddingLeft: side("paddingLeft", "paddingX"),
      },
    };
  }
  if (
    node.derivedProps?._pickerList === true &&
    ![
      "padding",
      "paddingX",
      "paddingY",
      "paddingTop",
      "paddingRight",
      "paddingBottom",
      "paddingLeft",
    ].some((key) => authoredVisual[key] !== undefined)
  ) {
    const padding = pickerListPadding();
    if (padding !== undefined)
      node = { ...node, visual: { ...node.visual, padding } };
  }
  if (
    node.derivedProps?._pickerTrigger === true &&
    node.derivedProps.isQuiet === true
  )
    node = {
      ...node,
      visual: { ...node.visual, paddingX: 0, paddingLeft: 0, paddingRight: 0 },
    };
  if (
    node.derivedProps?._pickerValue === true &&
    node.derivedProps._pickerInvalid === true
  )
    node = {
      ...node,
      visual: {
        ...node.visual,
        paddingRight: pickerInvalidGlyph(node.props.size).inset,
      },
    };
  if (
    node.derivedProps?._fieldPartWidth !== undefined ||
    node.derivedProps?._fieldPartHeight !== undefined
  )
    node = {
      ...node,
      visual: {
        ...node.visual,
        ...(node.derivedProps._fieldPartWidth !== undefined
          ? { width: node.derivedProps._fieldPartWidth }
          : {}),
        ...(node.derivedProps._fieldPartHeight !== undefined
          ? { height: node.derivedProps._fieldPartHeight }
          : {}),
      },
    };
  const layout = node.layout;
  // (`paddingXEdge: "outer"` — the rule states the distance to the outer edge: the record's border comes off it,
  //  the generated size block's `calc(paddingX − border)`. An authored padding is the author's.)
  const ruleX = length(node.visual.paddingX ?? node.visual.padding);
  const paddingX =
    typeof ruleX === "number" &&
    node.visual.paddingX !== undefined &&
    authoredVisual.paddingX === undefined &&
    authoredVisual.padding === undefined &&
    catalogPaddingXOuter(node)
      ? Math.max(0, ruleX - (Number(node.visual.borderWidth) || 0))
      : ruleX;
  // (S2 `centerPadding()` over the box's own line — a line written on a centered box, `lineCenterPadding.ts`.)
  const center = (key: CatalogCenterPaddingKey) =>
    catalogLineCenterPadding(node.visual, key, node.sizing)?.px;
  const paddingY =
    center("paddingY") ?? length(node.visual.paddingY ?? node.visual.padding);
  const model: CatalogBoxModel = {
    display:
      layout.display ??
      (blockBindings.has(node.bindingId ?? "") ? "block" : "flex"),
  };
  const flexDirection =
    layout.flexDirection ??
    (node.bindingId === "group"
      ? node.props.orientation === "horizontal"
        ? "row"
        : "column"
      : undefined);
  if (flexDirection) model.flexDirection = flexDirection;
  if (layout.alignItems) model.alignItems = layout.alignItems;
  if (layout.justifyContent) model.justifyContent = layout.justifyContent;
  if (layout.flexWrap) model.flexWrap = layout.flexWrap;
  const actionVertical =
    node.derivedProps?._inActionGroup === true &&
    node.derivedProps.orientation === "vertical";
  const width = length(
    node.sizing.width ?? (actionVertical ? "100%" : node.visual.width),
  );
  const height = length(node.sizing.height ?? node.visual.height);
  const minWidth = length(node.sizing.minWidth ?? node.visual.minWidth);
  const minHeight = length(node.sizing.minHeight ?? node.visual.minHeight);
  const gap = length(node.visual.gap);
  const borderWidth = length(node.visual.borderWidth);
  if (width !== undefined) model.width = width;
  if (height !== undefined) model.height = height;
  const aspectRatio = length(node.visual.aspectRatio);
  if (aspectRatio !== undefined) model.aspectRatio = aspectRatio;
  if (minWidth !== undefined) model.minWidth = minWidth;
  if (minHeight !== undefined) model.minHeight = minHeight;
  if (gap !== undefined) model.gap = gap;
  const side = (key: string, axis: CatalogLength | undefined) =>
    length(node.visual[key]) ?? axis;
  // (ADR-321: a Step keeps room for its visual · track — `catalogStepDerived`'s pads, under an
  //  authored side; the DOM reads the Step rule's same formulas.)
  // (ADR-323 Phase 2: a TimelineItem keeps room for its marker · connector the same way —
  //  `catalogTimelineItemDerived`'s pads.)
  // (An authored padding on that edge — its side, its axis or the shorthand — wins over them as in
  //  the DOM, where the inline authored style comes after the derived one: 판독 F6.)
  // Shared card padding belongs to the node, not to each edge.
  const cardPaddingValue = node.derivedProps?._cardPadding;
  const cardPadding =
    cardPaddingValue === undefined ? undefined : length(cardPaddingValue);
  const derivedPad = (edge: "Top" | "Right" | "Bottom" | "Left") => {
    const cardEdge = node.derivedProps?.[`_cardPadding${edge}`];
    return [
      `padding${edge}`,
      edge === "Top" || edge === "Bottom" ? "paddingY" : "paddingX",
      "padding",
    ].some((key) => authoredVisual[key] !== undefined)
      ? undefined
      : (length(node.derivedProps?.[`_stepPad${edge}`]) ??
          length(node.derivedProps?.[`_timelinePad${edge}`]) ??
          (cardEdge === undefined ? undefined : length(cardEdge)) ??
          cardPadding);
  };
  const padding = {
    top:
      center("paddingTop") ?? side("paddingTop", derivedPad("Top") ?? paddingY),
    // ADR-295 후속 C7 — S2's checkbox column (`TableView.tsx` `selectAllCheckboxColumn` ·
    //   `checkboxCellStyle` — `paddingStart: 16`, `paddingEnd: 8`): the Column · Cell holding the
    //   selection checkbox ends 8 in (`_tableSelectionPart`, `presence.ts`); an authored end wins.
    right:
      length(node.visual.paddingRight) ??
      (node.derivedProps?._tableSelectionPart === true
        ? CATALOG_SELECTION_PART_PADDING_END
        : (length(node.derivedProps?._toastPaddingRight) ??
          derivedPad("Right") ??
          paddingX)),
    // (S2 `renderActionBar`: while a CardView's · Table's · Tree's action bar shows, its bottom
    //  padding is the bar's room — `catalogActionBarSpace`, S2's inline `paddingBottom`.)
    bottom:
      length(node.derivedProps?._actionBarSpace) ??
      center("paddingBottom") ??
      side("paddingBottom", derivedPad("Bottom") ?? paddingY),
    // (295 후속 C9: S2 Toast's start · end hold its icon · close — `catalogToastEdges`.
    //  ADR-315 Phase 5: a group's tree cell keeps its expand button's room after its start —
    //  `catalogTreeCellGlyph`.)
    left: treeCellStart(
      node,
      side(
        "paddingLeft",
        length(node.derivedProps?._toastPaddingLeft) ??
          derivedPad("Left") ??
          paddingX,
      ),
    ),
  };
  if (Object.values(padding).some((value) => value !== undefined))
    model.padding = {
      top: padding.top ?? 0,
      right: padding.right ?? 0,
      bottom: padding.bottom ?? 0,
      left: padding.left ?? 0,
    };
  if (borderWidth !== undefined) model.borderWidth = borderWidth;
  return model;
}

/**
 * Authored typography of a text-painting node: its own value, else the nearest ancestor's
 * (`inheritedText`, CSS inherited properties — `textDecoration` propagates the same way). The font family
 * falls back to the theme's base family (the DOM root inherits it). Absent keys keep each
 * consumer's default. The Canvas paragraph, the layout measure and the DOM style read this.
 */
export interface CatalogTextTypography {
  locale?: string;
  fontFamily?: string;
  fontStyle?: string;
  letterSpacing?: number;
  textAlign?: string;
  textTransform?: string;
  textDecoration?: string;
  whiteSpace?: string;
  wordBreak?: string;
  overflowWrap?: string;
  textOverflow?: string;
}
/** A resolved text field, with the same visual-before-inherited precedence in both consumers. */
export function catalogTextString(
  node: Pick<CatalogConsumerNode, "visual" | "inheritedText">,
  key: string,
): string | undefined {
  const value = node.visual[key] ?? node.inheritedText?.[key];
  return value === undefined ? undefined : String(value);
}

export function catalogTextTypography(
  node: Pick<CatalogConsumerNode, "visual" | "inheritedText">,
): CatalogTextTypography {
  const letterSpacing =
    node.visual.letterSpacing ?? node.inheritedText?.letterSpacing;
  const typography: CatalogTextTypography = {};
  if (typeof node.inheritedText?.fontLocale === "string")
    typography.locale = node.inheritedText.fontLocale;
  for (const key of [
    "fontFamily",
    "fontStyle",
    "textAlign",
    "textTransform",
    "whiteSpace",
    "wordBreak",
    "overflowWrap",
  ] as const) {
    const value = catalogTextString(node, key);
    if (value !== undefined) typography[key] = value;
  }
  if (typography.fontFamily === undefined) {
    const base = installedBaseFontFamily();
    if (base !== undefined) typography.fontFamily = base;
  }
  if (letterSpacing !== undefined)
    typography.letterSpacing = Number(letterSpacing);
  const textDecoration = catalogTextString(node, "textDecoration");
  if (textDecoration !== undefined) typography.textDecoration = textDecoration;
  if (node.visual.textOverflow !== undefined)
    typography.textOverflow = String(node.visual.textOverflow);
  return typography;
}

/**
 * A CSS font-family list as Canvas paragraph families: named families in order, then the
 * catalog default (the Canvas cannot resolve a generic family; the DOM default is the same).
 */
export function catalogFontFamilies(fontFamily: string | undefined): string[] {
  const named = (fontFamily ?? "")
    .split(",")
    .map((family) => family.trim().replace(/^["']|["']$/g, ""))
    .filter(
      (family) => family && !GENERIC_FONT_FAMILIES.has(family.toLowerCase()),
    );
  return named.includes(DEFAULT_FONT_FAMILY)
    ? named
    : [...named, DEFAULT_FONT_FAMILY];
}

/**
 * How much wider than its box a line may be and still fit — Blink's layout unit (1/64 px). Chrome
 * breaks a line its box is narrower than by more (2026-11-28: StepList S 「단계 2」 30.80 px in a 30.33
 * share wraps in the DOM; a 0.5 slack kept it one line on the Canvas). Below it the two consumers'
 * shapers differ (≤ 0.015 measured) and f32 rects lose an ulp.
 */
export const CATALOG_LINE_FIT_SLACK = 1 / 64;

/**
 * The text may break inside a word wider than its box (CSS `overflow-wrap: break-word | anywhere`,
 * `word-break: break-all` and the legacy `break-word`): the layout wraps it at the box width, not
 * at the longest word.
 */
export function catalogTextBreaksWords(font: {
  overflowWrap?: string;
  wordBreak?: string;
}): boolean {
  return (
    font.overflowWrap === "break-word" ||
    font.overflowWrap === "anywhere" ||
    font.wordBreak === "break-all" ||
    font.wordBreak === "break-word"
  );
}

/** Resolved text paint shared by the Canvas paragraph and the DOM text style. */
export interface CatalogTextMetrics extends CatalogTextTypography {
  fontSize: number;
  /** Ratio to fontSize; undefined keeps the renderer's normal line height. */
  lineHeight?: number;
  fontWeight?: number;
  color: unknown;
}

/**
 * Text metrics of a text-painting node. A text node without its own fontSize inside a Slot uses
 * the Slot's fontSize/lineHeight (the Slot owns the placeholder/content text metric); otherwise
 * 16px is the default. Canvas and DOM both call this, so neither relies on CSS inheritance: a
 * current crumb's label Text (`presence` derives `_isLast`) takes the current crumb's weight
 * (catalog `Breadcrumb.currentTextWeight`) and `neutral` color, as the Preview's `.react-aria-Text`
 * inherits them; a Tab/Tag label takes its item's color the same way (`derivedProps.color`).
 */
export function catalogTextMetrics(
  node: CatalogConsumerNode,
  parent: CatalogConsumerNode | undefined,
): CatalogTextMetrics {
  const inheritsSlot =
    node.visual.fontSize === undefined && parent?.bindingId === "slot";
  // (An owner-derived type — a SideNav row's Text, ADR-300 — over its own.)
  const fontSize = Number(
    (inheritsSlot
      ? parent.visual.fontSize
      : (node.derivedProps?.fontSize ?? node.visual.fontSize)) ?? 16,
  );
  if (!Number.isFinite(fontSize) || fontSize <= 0)
    throw new Error(`CATALOG_TEXT_FONT_SIZE_UNSUPPORTED:${node.id}`);
  const lineHeight = inheritsSlot
    ? (parent.visual.lineHeight ?? parent.inheritedText?.lineHeight)
    : (node.derivedProps?.lineHeight ??
      node.visual.lineHeight ??
      node.inheritedText?.lineHeight);
  return {
    ...catalogTextTypography(node),
    fontSize,
    ...(lineHeight !== undefined ? { lineHeight: Number(lineHeight) } : {}),
    ...(node.derivedProps?._isLast === true
      ? { fontWeight: catalogBreadcrumbCurrentWeight() }
      : (node.derivedProps?.fontWeight ?? node.visual.fontWeight) !== undefined
        ? {
            // (An owner-derived weight — a current SideNav row's Text, ADR-300.)
            fontWeight: Number(
              node.derivedProps?.fontWeight ?? node.visual.fontWeight,
            ),
          }
        : {}),
    // The current crumb's `.breadcrumb-current { color: var(--fg) }` (S2 `currentStyles` `neutral`); a
    // Tab/Tag label's item color (`color: inherit` — the root derives it from the item's paint).
    // A disabled crumb's link label: S2 `linkStyles` `isDisabled: 'disabled'` (`{color.disabled-content}`).
    color:
      node.derivedProps?._isLast === true
        ? "var(--fg)"
        : node.derivedProps?._crumbDisabled === true
          ? "var(--fg-disabled)"
          : (node.derivedProps?.color ?? node.visual.color ?? "#000000"),
  };
}
