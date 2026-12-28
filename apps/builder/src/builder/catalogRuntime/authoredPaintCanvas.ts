import type { CanvasSceneNode } from "../workspace/canvas/scene/canvasSceneNodeTypes";
import type { SkiaNodeData } from "../workspace/canvas/skia/nodeRendererTypes";
import { buildBoxNodeData } from "../workspace/canvas/skia/buildBoxNodeData";
import { resolveEffectiveBoxShadow } from "../workspace/canvas/layout/engines/implicitStyles";
import {
  colorIntToFloat32,
  cssColorToAlpha,
  cssColorToHex,
  shadowsReadTextColor,
} from "../workspace/canvas/styleConversion/styleConverter";
import {
  CATALOG_RADIUS_CSS,
  CATALOG_SIDE_WIDTH_KEYS,
  catalogAuthoredPaintCss,
  catalogFillItems,
  hasCatalogAuthoredPaint,
} from "./authoredStyle";
import type { CatalogConsumerNode } from "./compositionRoot";
import { cssVarColor } from "./rulePaint";
import {
  cssCornerGradientLine,
  parsePaintGradientCss,
  type PaintLinearGradient,
} from "@composition/shared";

/**
 * ADR-248 Phase 4a-3: the Canvas half of the authored paint (`authoredStyle` is the CSS record both
 * consumers read). Split out for the G5 bundle gate: the Preview DOM path must not load the old
 * builder's Skia/layout converters.
 */

const px = (value: unknown): string => `${Number(value)}px`;

/** Any CSS color (hex3/4/6/8, rgb(a), hsl(a), keyword) as Skia RGBA floats. */
export function catalogCssColorRgba(value: string): Float32Array {
  return colorIntToFloat32(cssColorToHex(value), cssColorToAlpha(value));
}

/**
 * Canvas: overlay the authored paint on a binding's node data. The same CSS record (plus the
 * resolved fill/border that the old builder needs to place fills and per-side strokes) runs through
 * the old `buildBoxNodeData`; fill channels, radii, side widths, effects, transform and stacking
 * are taken from its result. `textColor` answers the node's text color — a shadow without a color is
 * CSS `currentColor` (read only for such a shadow).
 */
export function applyCatalogAuthoredPaint(
  input: Pick<CatalogConsumerNode, "id" | "visual" | "fills" | "ruleId">,
  data: SkiaNodeData,
  rect: { x: number; y: number; width: number; height: number },
  theme: "light" | "dark" = "light",
  textColor?: () => string,
): SkiaNodeData {
  // 생성 CSS와 같은 catalog elevation을 소비한다. 저작한 값(none 포함)이 우선한다.
  // rule shape에는 그림자가 없고 authored paint만 변환하면 기본 elevation이 빠진다.
  const shadow =
    input.visual.boxShadow === undefined
      ? resolveEffectiveBoxShadow(input.ruleId, undefined, theme)
      : undefined;
  // ADR-297 후속 ⑥: a rule gradient (`paintGradientCss` — S2 premium · genai, or `none`) lies over the
  //   background as CSS `background-image` over `background-color` does, below borders and content.
  const image = input.visual.backgroundImage;
  const gradient =
    typeof image === "string" ? parsePaintGradientCss(image) : undefined;
  const dropImage = gradient !== undefined || image === "none";
  const visual = dropImage
    ? withoutKey(input.visual, "backgroundImage")
    : input.visual;
  const node =
    shadow === undefined && !dropImage
      ? input
      : {
          ...input,
          visual:
            shadow === undefined ? visual : { ...visual, boxShadow: shadow },
        };
  const painted = hasCatalogAuthoredPaint(node)
    ? authoredPaint(node, data, rect, theme, textColor)
    : data;
  return gradient ? withGradientLayer(painted, gradient, rect) : painted;
}

function withoutKey<T extends object>(value: T, key: string): T {
  const { [key]: _drop, ...rest } = value as Record<string, unknown>;
  return rest as T;
}

/** Background layers share the box geometry and paint before its border, inset shadow and content. */
function withGradientLayer(
  data: SkiaNodeData,
  gradient: PaintLinearGradient,
  rect: { width: number; height: number },
): SkiaNodeData {
  const line = cssCornerGradientLine(rect.width, rect.height);
  const box = data.box ?? {
    fillColor: Float32Array.of(0, 0, 0, 0),
    borderRadius: 0,
  };
  const [r, g, b, a] = box.fillColor;
  return {
    ...data,
    box: {
      ...box,
      fillUnderlays: [
        ...(box.fillUnderlays ?? []),
        box.fill ?? { type: "color", rgba: [r, g, b, a] },
      ],
      fill: {
        type: "linear-gradient",
        start: line.start,
        end: line.end,
        colors: gradient.stops.map(([color]) => catalogCssColorRgba(color)),
        positions: gradient.stops.map(([, percent]) => percent / 100),
      },
    },
  };
}

/** A side line's color where neither the box nor the converter has one — the converter reads an
 *  unresolved `var()` and black alike as no color (0). */
function sideStrokeColor(
  value: unknown,
  theme: "light" | "dark",
): Float32Array | undefined {
  return typeof value === "string" && value !== "currentColor"
    ? catalogCssColorRgba(String(cssVarColor(value, theme)))
    : undefined;
}

function authoredPaint(
  node: Pick<CatalogConsumerNode, "id" | "visual" | "fills">,
  data: SkiaNodeData,
  rect: { x: number; y: number; width: number; height: number },
  theme: "light" | "dark",
  textColor: (() => string) | undefined,
): SkiaNodeData {
  const visual = node.visual;
  const style: Record<string, string | number> = {
    ...catalogAuthoredPaintCss(node),
    ...(visual.borderColor !== undefined &&
    typeof visual.borderColor === "string"
      ? { borderColor: visual.borderColor }
      : {}),
    ...(visual.borderWidth !== undefined
      ? { borderWidth: px(visual.borderWidth) }
      : {}),
    ...(visual.borderStyle !== undefined
      ? { borderStyle: String(visual.borderStyle) }
      : CATALOG_SIDE_WIDTH_KEYS.some((key) => visual[key] !== undefined) ||
          visual.borderWidth !== undefined
        ? { borderStyle: "solid" }
        : {}),
    ...(visual.radius !== undefined ? { borderRadius: px(visual.radius) } : {}),
  };
  if (textColor && shadowsReadTextColor(style)) style.color = textColor();
  // Per-corner radius longhands must follow the shorthand they refine.
  for (const cssKey of Object.values(CATALOG_RADIUS_CSS))
    if (cssKey in style) {
      const value = style[cssKey];
      delete style[cssKey];
      style[cssKey] = value;
    }
  const fills = catalogFillItems(node.fills);
  const built = buildBoxNodeData({
    element: {
      id: node.id,
      type: "div",
      props: { style },
      ...(fills ? { fills } : {}),
    } as unknown as CanvasSceneNode,
    layout: { ...rect, elementId: node.id } as never,
    theme,
  });
  if (!built) return data;
  const next: SkiaNodeData = { ...data };
  if (built.effects?.length)
    next.effects = [...(data.effects ?? []), ...built.effects];
  if (built.presentationShadowTargets?.length)
    next.presentationShadowTargets = built.presentationShadowTargets;
  if (built.transform) next.transform = built.transform;
  if (built.blendMode) next.blendMode = built.blendMode;
  if (built.zIndex !== undefined) next.zIndex = built.zIndex;
  if (built.isStackingContext) next.isStackingContext = true;
  if (data.box && built.box) {
    const box = { ...data.box };
    if (fills || visual.backgroundImage !== undefined) {
      box.fillColor = built.box.fillColor;
      if (built.box.fill) box.fill = built.box.fill;
      if (built.box.fillUnderlays) box.fillUnderlays = built.box.fillUnderlays;
      next.presentationFillTargets = built.presentationFillTargets;
    }
    if (Object.values(CATALOG_RADIUS_CSS).some((cssKey) => cssKey in style))
      box.borderRadius = built.box.borderRadius;
    if (built.box.strokeWidths) box.strokeWidths = built.box.strokeWidths;
    if (CATALOG_SIDE_WIDTH_KEYS.some((key) => visual[key] !== undefined)) {
      const color =
        box.strokeColor ??
        built.box.strokeColor ??
        sideStrokeColor(visual.borderColor, theme);
      if (color) {
        box.strokeColor = color;
        // The width goes with the side widths (CSS longhands over the shorthand): the binding's
        // own is the uniform `borderWidth` alone — a row's zero would draw none of its line.
        box.strokeWidth = built.box.strokeWidth;
        if (!built.box.strokeWidths) delete box.strokeWidths;
      }
    }
    // (Every side 0 — a merged Table's body Row, ADR-315 Phase 6: CSS draws no line. The uniform
    //  widths leave no side list, so the stroke the definition gave would stay — none.)
    if (
      CATALOG_SIDE_WIDTH_KEYS.every((key) => Number(visual[key]) === 0) &&
      Number(visual.borderWidth ?? 0) === 0
    ) {
      delete box.strokeWidths;
      box.strokeWidth = 0;
    }
    next.box = box;
  }
  return next;
}
