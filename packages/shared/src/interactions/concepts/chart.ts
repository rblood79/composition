import type { InteractionConcept } from "./types";

/**
 * ADR-327 Phase 4 (Decision 6) — a Chart's hidden legend items (React Spectrum Charts `hiddenSeries` ·
 * `onHiddenSeriesChange`-like — RSC changes it inside, the callback is a composition extension). The value is
 * the legend item's identity (`seriesIdentity()` · `["category", value]` JSON — `chartLegendToggleItems`). RAC has
 * no Chart, so the names are pinned on `RacPropsOf.Chart` (`ChartLegendStateProps`).
 */
export const chartSeriesVisibility = {
  id: "chartSeriesVisibility",
  racDoc: "ADR-327 Decision 6 — React Spectrum Charts `hiddenSeries`",
  racType: "composition Chart extension",
  events: ["onHiddenSeriesChange"],
  args: { onHiddenSeriesChange: ["keys"] },
  state: {
    prop: "hiddenSeries",
    defaultProp: "defaultHiddenSeries",
    callback: "onHiddenSeriesChange",
    valueType: "keys",
  },
  conditions: [],
  capabilities: {
    hideSeries: {
      labelKey: "capabilities.hideSeries",
      value: "!param",
      param: { kind: "legend-item", labelKey: "capabilities.paramSeries" },
      op: "add",
    },
    showSeries: {
      labelKey: "capabilities.showSeries",
      value: "!param",
      param: { kind: "legend-item", labelKey: "capabilities.paramSeries" },
      op: "remove",
    },
    showAllSeries: { labelKey: "capabilities.showAllSeries", value: [] },
  },
} as const satisfies InteractionConcept;

/**
 * ADR-352 Phase 3 — the value a Chart's viewer points at (or pinned) and the range it shows, as named states a Text · a
 * KPI reads (`{{ hovered.value }}`). Observed only: nothing writes them. While nothing is pointed at, a Chart with an axis
 * says its latest value.
 */
export const chartActive = {
  id: "chartActive",
  racDoc: "ADR-352 Phase 3 — 표 · 카드 연결",
  racType: "composition Chart extension",
  // (No When: the state says its value as the Chart is drawn — a rule on it would run on load.)
  events: [],
  state: {
    prop: "activeValue",
    callback: "onActiveChange",
    valueType: "numberRange",
  },
  conditions: [],
  capabilities: {},
} as const satisfies InteractionConcept;

export const chartRange = {
  id: "chartRange",
  racDoc: "ADR-352 Phase 3 — 구간",
  racType: "composition Chart extension",
  // (No When: the state says its value as the Chart is drawn — a rule on it would run on load.)
  events: [],
  state: {
    prop: "visibleRange",
    callback: "onVisibleRangeChange",
    valueType: "numberRange",
  },
  conditions: [],
  capabilities: {},
} as const satisfies InteractionConcept;

/**
 * ADR-352 G7 — the dimension values of the rows behind a Chart's chosen marks, for a list's condition. A selection key
 * names a mark (`["2026-03-10"]`, a row key), not a field value, so a list cannot compare it. Observed only.
 */
export const chartSelectedValues = {
  id: "chartSelectedValues",
  racDoc: "ADR-352 G7 — 고른 값",
  racType: "composition Chart extension",
  // (No When: the selection's own event says when — `onSelectionChange`.)
  events: [],
  state: {
    prop: "selectedValues",
    callback: "onSelectedValuesChange",
    valueType: "strings",
  },
  conditions: [],
  capabilities: {},
} as const satisfies InteractionConcept;

/**
 * ADR-327 Phase 4 (Decision 7) — a Chart's highlight (`highlight` — an item name or a mode: `max` · `min` ·
 * `first` · `last` · `none`). A state with no event: a rule sets it, nothing reports it.
 */
export const chartHighlight = {
  id: "chartHighlight",
  racDoc:
    "ADR-327 Decision 7 — Chart `highlight` (ztd-charts `resolveHighlight`)",
  racType: "composition Chart extension",
  events: [],
  state: { prop: "highlight", callback: "", valueType: "strings" },
  conditions: [],
  capabilities: {
    highlightItem: {
      labelKey: "capabilities.highlightItem",
      value: "!param",
      param: { kind: "text", labelKey: "capabilities.paramHighlight" },
    },
    clearHighlight: { labelKey: "capabilities.clearHighlight", value: [] },
  },
} as const satisfies InteractionConcept;
