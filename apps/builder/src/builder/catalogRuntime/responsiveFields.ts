import type { BreakpointName } from "@composition/shared";
import {
  catalogNodeVisibleAt,
  catalogVisibilityAt,
} from "../../../../../packages/shared/src/catalog/resolution/resolver";
import type { OwnFields } from "../../../../../packages/shared/src/catalog/resolution/fieldSource";
import { catalogDropShadowedSize } from "../../../../../packages/shared/src/catalog/resolution/splitSize";
import {
  catalogAuthoredValues,
  catalogStyleView,
  catalogStyleWrites,
  type CatalogStyleFields,
} from "./styleFields";

/** The layers a breakpoint reads, bottom up (desktop-first: mobile reads tablet then mobile). */
const CASCADE: Record<BreakpointName, readonly ("tablet" | "mobile")[]> = {
  desktop: [],
  tablet: ["tablet"],
  mobile: ["tablet", "mobile"],
};

function layerValues(
  layer:
    | Pick<OwnFields, "visual" | "layout" | "sizing">
    | NonNullable<OwnFields["responsive"]>["tablet"]
    | undefined,
): CatalogStyleFields {
  return {
    visual: catalogAuthoredValues(layer?.visual),
    layout: catalogAuthoredValues(layer?.layout),
    sizing: catalogAuthoredValues(layer?.sizing),
  };
}

/**
 * A node's authored fields at a breakpoint: the base with each layer the breakpoint reads over
 * it (the resolver's cascade — mobile reads the tablet layer too).
 */
export function catalogFieldsAt(
  own: OwnFields,
  breakpoint: BreakpointName,
): CatalogStyleFields {
  const result = layerValues(own);
  const layers = CASCADE[breakpoint].map((name) => own.responsive?.[name]);
  for (const layer of layers.map(layerValues)) {
    Object.assign(result.visual, layer.visual);
    Object.assign(result.layout, layer.layout);
    Object.assign(result.sizing, layer.sizing);
  }
  // (A size is kept in two fields by its unit — px in `sizing`, `60%` · `100%` in `layout` (a maximum) or
  //  `visual` (a width · height · minimum): the resolver's one decision, over the same writes.)
  const sources = [own, ...layers];
  catalogDropShadowedSize(sources, "layout", result.sizing, [result.layout]);
  catalogDropShadowedSize(sources, "visual", result.sizing, [result.visual]);
  return result;
}

/** One tablet/mobile layer's own values as CSS (what that breakpoint overrides). */
export function catalogLayerStyle(
  own: OwnFields,
  breakpoint: "tablet" | "mobile",
  context: { fontSize?: number } = {},
): Record<string, string | number> {
  return catalogStyleView(layerValues(own.responsive?.[breakpoint]), context);
}

/** Summary the Responsive section shows (ADR-154 shape): the active layer and every layer. */
export interface CatalogResponsiveSummary {
  activeOverrideValues: Record<string, unknown>;
  totalOverrideCount: number;
  /** Whether the node is drawn at each width (what the Visibility switches show). */
  shown: Record<BreakpointName, boolean>;
}

/** The `display` a node's component gives it, before its own writes. */
export type CatalogDisplayLayers = Partial<Record<BreakpointName, unknown>>;

/** The resolver's order: the component's layers, then the node's own over them. */
function displayAt(
  own: OwnFields,
  inherited: CatalogDisplayLayers,
  breakpoint: BreakpointName,
): unknown {
  let display = inherited.desktop;
  for (const name of CASCADE[breakpoint]) display = inherited[name] ?? display;
  return catalogFieldsAt(own, breakpoint).layout.display ?? display;
}

/** The resolver's answer: a switch set at this width or above, else the component's `display`. */
const shownAt = (
  own: OwnFields,
  inherited: CatalogDisplayLayers,
  breakpoint: BreakpointName,
): boolean =>
  catalogVisibilityAt(own, breakpoint) ??
  displayAt(own, inherited, breakpoint) !== "none";

/**
 * One Visibility switch: the node's `visibility` after it. A width says nothing when it already
 * is as asked without it; off is written whenever a larger width does not already say it, so it
 * reaches the smaller ones.
 */
export function catalogVisibilityEdit(
  own: OwnFields,
  inherited: CatalogDisplayLayers,
  breakpoint: BreakpointName,
  visible: boolean,
): OwnFields["visibility"] {
  const next = { ...own.visibility };
  delete next[breakpoint];
  const rest = { ...own, visibility: next };
  const write = visible
    ? !shownAt(rest, inherited, breakpoint)
    : catalogNodeVisibleAt(rest, breakpoint);
  if (write) next[breakpoint] = visible;
  return Object.keys(next).length ? next : undefined;
}

export function catalogResponsiveSummary(
  own: OwnFields,
  breakpoint: BreakpointName,
  context: { fontSize?: number },
  inherited: CatalogDisplayLayers,
): CatalogResponsiveSummary {
  const layers = {
    tablet: catalogLayerStyle(own, "tablet", context),
    mobile: catalogLayerStyle(own, "mobile", context),
  };
  return {
    activeOverrideValues: breakpoint === "desktop" ? {} : layers[breakpoint],
    totalOverrideCount:
      Object.keys(layers.tablet).length +
      Object.keys(layers.mobile).length +
      Object.keys(own.visibility ?? {}).length,
    shown: {
      desktop: shownAt(own, inherited, "desktop"),
      tablet: shownAt(own, inherited, "tablet"),
      mobile: shownAt(own, inherited, "mobile"),
    },
  };
}

/**
 * Turning a breakpoint override on (ADR-154): the value each longhand shows now at that
 * breakpoint is copied into its layer, so nothing moves; a longhand the node does not author
 * takes `seed` (the type's default, else the CSS initial value). Returns the CSS to write there.
 */
export function catalogOverrideSeed(
  own: OwnFields,
  breakpoint: BreakpointName,
  longhands: readonly string[],
  seed: (longhand: string) => string,
  context: { fontSize?: number } = {},
): Record<string, string> {
  const current = catalogStyleView(catalogFieldsAt(own, breakpoint), context);
  const out: Record<string, string> = {};
  for (const key of longhands) {
    const value = current[key];
    out[key] = value === undefined || value === "" ? seed(key) : String(value);
    // A value the typed field cannot hold (a CSS initial keyword) is left to the base.
    try {
      catalogStyleWrites(key, out[key], context);
    } catch {
      delete out[key];
    }
  }
  return out;
}
