/**
 * ADR-328 — a Chart's `layers` (the `chartLayers` value type): a list of records with an `id`, a `type`
 * and a `value` field reference; cells are scalars, but for `radius` (two finite numbers) and `derive`
 * (one flat record). This is the stored shape only — which types fit a chart, duplicate ids and missing
 * value fields are the scene's diagnostics (`resolveChartLayers` drops that layer and draws the rest).
 *
 * The keys are a closed list (HC5): a key outside it fails — the document and Code view (whose inverse
 * writes through this check) take no free keys. The list is the union of every layer type's keys in
 * rendering (`chartLayerKeys`), kept here so the document check does not pull the layer module into the
 * first screen (HC4); `adr328ChartLayersContract.test.ts` compares the two.
 */
const SCALAR_KEYS = new Set([
  "label",
  "colorToken",
  "axis",
  "format",
  "valueLow",
  "barRadius",
  "curve",
  "lineWidth",
  "showDots",
  "dotPosition",
  "connectNulls",
  "lineGradient",
  "dotRadius",
  "dotRing",
  "glow",
  "shapeGradient",
  "curvedBars",
  "fillArea",
  "showLine",
  "edgeFade",
  "bandFill",
  "bandUpperLine",
  "bandLowerLine",
  "lineType",
  "stack",
  "behind",
  "pattern",
]);
export const CHART_LAYER_VALUE_KEYS: ReadonlySet<string> = new Set([
  "id",
  "type",
  "value",
  "radius",
  "derive",
  ...SCALAR_KEYS,
]);

const isScalar = (value: unknown) =>
  typeof value === "string" ||
  typeof value === "boolean" ||
  (typeof value === "number" && Number.isFinite(value));

export function catalogChartLayersFit(value: unknown): boolean {
  if (!Array.isArray(value)) return false;
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    const {
      id,
      type,
      value: field,
      radius,
      derive,
      ...rest
    } = item as Record<string, unknown>;
    if (typeof id !== "string" || !id) return false;
    if (typeof type !== "string" || typeof field !== "string") return false;
    if (
      radius !== undefined &&
      !(
        Array.isArray(radius) &&
        radius.length === 2 &&
        radius.every((v) => typeof v === "number" && Number.isFinite(v))
      )
    )
      return false;
    if (
      derive !== undefined &&
      !(
        !!derive &&
        typeof derive === "object" &&
        !Array.isArray(derive) &&
        Object.values(derive).every(isScalar)
      )
    )
      return false;
    for (const [key, cell] of Object.entries(rest))
      if (!SCALAR_KEYS.has(key) || !isScalar(cell)) return false;
  }
  return true;
}
